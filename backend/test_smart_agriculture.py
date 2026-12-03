import io
import os
import unittest
from unittest.mock import patch, AsyncMock

import cv2
import numpy as np
from fastapi.testclient import TestClient

from main import app
from database.connection import init_db, SessionLocal
from models.user import User
from models.farm import Farm, Plot
from models.irrigation import IrrigationRule, IrrigationRecommendation, EnvironmentalAlert
from models.sensor_reading import SensorReadingRecord

init_db()
client = TestClient(app)


class TestSmartAgricultureIntegration(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Use a dedicated test user so existing DB records stay untouched
        cls.test_email = "team10_smart_agri_test@agri.org"
        cls.test_password = "SmartAgriPassword123!"

        r_reg = client.post(
            "/auth/register",
            json={
                "name": "Team10 Test Farmer",
                "email": cls.test_email,
                "password": cls.test_password,
                "confirm_password": cls.test_password,
                "phone": "+91 9000011111",
                "location": "Coimbatore, Tamil Nadu",
            },
        )
        assert r_reg.status_code in (201, 400), r_reg.text

        r_login = client.post(
            "/auth/login",
            json={"email": cls.test_email, "password": cls.test_password},
        )
        assert r_login.status_code == 200, r_login.text
        cls.headers = {"Authorization": f"Bearer {r_login.json()['access_token']}"}
        cls.user_id = r_login.json()["user"]["id"]

    @classmethod
    def tearDownClass(cls):
        # Clean up only records created by our dedicated test user
        db = SessionLocal()
        try:
            user = db.query(User).filter(User.email == cls.test_email).first()
            if user:
                db.delete(user)
                db.commit()
        finally:
            db.close()

    def test_01_auth_and_existing_disease_detection_preserved(self):
        # Verify /auth/me
        me = client.get("/auth/me", headers=self.headers)
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.json()["email"], self.test_email)

        # Verify existing ML disease prediction with soil_moisture + temp + humidity
        valid_jpg = cv2.imencode(".jpg", np.zeros((64, 64, 3), dtype=np.uint8))[1].tobytes()
        files = {"file": ("leaf_check.jpg", io.BytesIO(valid_jpg), "image/jpeg")}
        data = {"temperature": "31.0", "humidity": "84.0", "soil_moisture": "20.0"}
        res = client.post("/predict", headers=self.headers, files=files, data=data)
        self.assertEqual(res.status_code, 200, res.text)
        body = res.json()
        self.assertIn("crop", body)
        self.assertIn("disease", body)
        self.assertGreater(body["confidence"], 0)
        self.assertEqual(body["soil_moisture"], 20.0)
        self.assertIn("Irrigation Status:", body["advisory"]["environmental_assessment"])

        # Verify history endpoint
        hist = client.get("/history", headers=self.headers)
        self.assertEqual(hist.status_code, 200)
        self.assertGreaterEqual(len(hist.json()), 1)

    def test_02_existing_live_sensor_endpoints_preserved(self):
        # Sample CSV endpoint
        sample = client.get("/sensor/sample")
        self.assertEqual(sample.status_code, 200)
        self.assertTrue(sample.json()["is_demo"])

        # Live endpoint mocked offline should never fabricate fake data
        from services.sensor_service import SensorService
        offline_svc = SensorService(server_url="http://127.0.0.1:59998")
        with patch("api.sensor.sensor_service", offline_svc):
            live_res = client.get("/sensor/latest")
            self.assertEqual(live_res.status_code, 200)
            self.assertEqual(live_res.json()["status"], "offline")
            self.assertIsNone(live_res.json()["reading"])

    def test_03_farm_plot_crop_and_rule_workflow(self):
        # 1. Register Farm
        r_farm = client.post(
            "/farms",
            headers=self.headers,
            json={
                "name": "Demo Polyhouse Farm",
                "location": "Salem, TN",
                "total_area": 3.5,
                "area_unit": "acres",
            },
        )
        self.assertEqual(r_farm.status_code, 201, r_farm.text)
        farm_id = r_farm.json()["id"]

        # 2. Register Plot with Crop & Soil
        r_plot = client.post(
            f"/farms/{farm_id}/plots",
            headers=self.headers,
            json={
                "name": "Tomato Plot 1",
                "area": 1.0,
                "soil_type": "Loam",
                "crop_type": "Tomato",
                "growth_stage": "Flowering",
                "cultivation_date": "2026-11-01",
                "irrigation_method": "Drip",
                "sensor_mode": "simulated",
            },
        )
        self.assertEqual(r_plot.status_code, 201, r_plot.text)
        plot_id = r_plot.json()["id"]

        # 3. Verify configurable rules seeded for Tomato, Potato, Pepper
        r_rules = client.get("/irrigation/rules", headers=self.headers)
        self.assertEqual(r_rules.status_code, 200)
        crops_seeded = {r["crop_type"] for r in r_rules.json()}
        self.assertTrue({"Tomato", "Potato", "Pepper"}.issubset(crops_seeded))

        # 4. Simulate reading for the plot
        r_sim = client.post(
            "/sensor/simulate",
            headers=self.headers,
            json={"plot_id": plot_id, "scenario": "normal"},
        )
        self.assertEqual(r_sim.status_code, 200, r_sim.text)
        sim_body = r_sim.json()
        self.assertEqual(sim_body["status"], "simulated")
        self.assertIsNotNone(sim_body["reading"]["soil_moisture"])
        self.assertIsNotNone(sim_body["evaluation"])
        self.assertEqual(sim_body["evaluation"]["water_stress_level"], "Normal")

        # 5. Evaluate Irrigation Required & Severe Water Stress + Alert Deduplication
        r_eval1 = client.post(
            f"/irrigation/evaluate/{plot_id}",
            headers=self.headers,
            json={
                "soil_moisture": 12.0,
                "temperature": 37.5,
                "humidity": 32.0,
                "source_mode": "manual",
            },
        )
        self.assertEqual(r_eval1.status_code, 200, r_eval1.text)
        ev1 = r_eval1.json()
        self.assertEqual(ev1["irrigation_status"], "Irrigation Required")
        self.assertEqual(ev1["water_stress_level"], "Severe Stress")

        # Check active alerts created: Severe Water Stress, High Temperature, Low Humidity
        r_alerts1 = client.get(f"/alerts?plot_id={plot_id}&acknowledged=false", headers=self.headers)
        self.assertEqual(r_alerts1.status_code, 200)
        alert_types = {a["alert_type"] for a in r_alerts1.json()}
        self.assertIn("Severe Water Stress", alert_types)
        self.assertIn("High Temperature", alert_types)
        self.assertIn("Low Humidity", alert_types)
        count_before = len(r_alerts1.json())

        # Trigger identical evaluation immediately -> deduplication must prevent duplicate rows
        r_eval2 = client.post(
            f"/irrigation/evaluate/{plot_id}",
            headers=self.headers,
            json={
                "soil_moisture": 11.5,
                "temperature": 38.0,
                "humidity": 31.0,
                "source_mode": "manual",
            },
        )
        self.assertEqual(r_eval2.status_code, 200)
        r_alerts2 = client.get(f"/alerts?plot_id={plot_id}&acknowledged=false", headers=self.headers)
        self.assertEqual(len(r_alerts2.json()), count_before)

        # Acknowledge an alert
        first_alert_id = r_alerts2.json()[0]["id"]
        r_ack = client.post(f"/alerts/{first_alert_id}/acknowledge", headers=self.headers)
        self.assertEqual(r_ack.status_code, 200)
        self.assertTrue(r_ack.json()["acknowledged"])

        # 6. Check Dashboard Summary
        r_dash = client.get("/farms/dashboard/summary", headers=self.headers)
        self.assertEqual(r_dash.status_code, 200)
        dash = r_dash.json()
        self.assertGreaterEqual(dash["total_farms"], 1)
        self.assertGreaterEqual(dash["total_plots"], 1)
        self.assertGreaterEqual(dash["plots_requiring_irrigation"], 1)
        self.assertGreaterEqual(dash["water_stress_alerts"], 1)

        # 7. Check Plot Sensor History & Simulated CSV History
        r_hist = client.get(f"/sensor/plots/{plot_id}/history", headers=self.headers)
        self.assertEqual(r_hist.status_code, 200)
        self.assertGreaterEqual(r_hist.json()["count"], 1)

        r_sim_csv = client.get("/sensor/history?mode=simulated&limit=10")
        self.assertEqual(r_sim_csv.status_code, 200)
        self.assertGreaterEqual(r_sim_csv.json()["count"], 1)

        # 8. Check Switch to Live Sensor Mode on Plot when live gateway offline -> NO fake reading
        from services.sensor_service import SensorService
        offline_svc = SensorService(server_url="http://127.0.0.1:59998")
        with patch("api.sensor.sensor_service", offline_svc):
            r_live_plot = client.get(f"/sensor/plots/{plot_id}/latest?mode_override=live", headers=self.headers)
            self.assertEqual(r_live_plot.status_code, 200)
            self.assertEqual(r_live_plot.json()["mode"], "live")
            self.assertEqual(r_live_plot.json()["status"], "offline")
            self.assertIsNone(r_live_plot.json()["reading"])

        # 9. Check Reports Summary & CSV Export
        r_rep = client.get(f"/reports/summary?farm_id={farm_id}", headers=self.headers)
        self.assertEqual(r_rep.status_code, 200)
        rep = r_rep.json()
        self.assertEqual(len(rep["farms"]), 1)
        self.assertEqual(len(rep["plots"]), 1)
        self.assertGreaterEqual(rep["metrics"]["irrigation_events_count"], 1)

        r_csv = client.get(f"/reports/export?farm_id={farm_id}", headers=self.headers)
        self.assertEqual(r_csv.status_code, 200)
        self.assertIn("text/csv", r_csv.headers["content-type"])
        self.assertIn("SMART AGRICULTURE CROP & IRRIGATION REPORT", r_csv.text)


if __name__ == "__main__":
    unittest.main()
