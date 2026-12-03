from datetime import datetime, timezone
from pathlib import Path
import random
from typing import Optional, Dict, Any
from sqlalchemy.orm import Session
from sqlalchemy import desc

from models.farm import Plot
from models.sensor_reading import SensorReadingRecord
from schemas.sensor import SensorReading
from services.sensor_logger_service import SensorLoggerService, BACKEND_DIR
from services.irrigation_service import evaluate_and_record_for_plot

# Separate CSV log for simulated telemetry so live hardware log stays strictly real hardware data
SIMULATED_CSV_PATH = BACKEND_DIR / "data" / "sensor_readings_simulated.csv"
sim_sensor_logger = SensorLoggerService(csv_path=SIMULATED_CSV_PATH)


SCENARIO_BOUNDS = {
    "normal": {
        "soil_moisture": (32.0, 48.0),
        "temperature": (23.0, 30.0),
        "humidity": (52.0, 72.0),
    },
    "moderate_stress": {
        "soil_moisture": (18.0, 24.0),
        "temperature": (30.5, 34.5),
        "humidity": (38.0, 48.0),
    },
    "severe_stress": {
        "soil_moisture": (9.0, 14.5),
        "temperature": (36.0, 41.0),
        "humidity": (22.0, 35.0),
    },
    "over_irrigated": {
        "soil_moisture": (54.0, 72.0),
        "temperature": (20.0, 26.0),
        "humidity": (78.0, 92.0),
    },
}


class SensorSimulatorService:
    """
    Generates realistic agricultural sensor telemetry (soil moisture, temperature, humidity)
    for Simulation Mode without interfering with Live Sensor Gateway readings.
    """

    def generate_reading_values(
        self,
        db: Session,
        user_id: int,
        plot: Optional[Plot] = None,
        scenario: str = "auto",
    ) -> Dict[str, Any]:
        scenario_key = (scenario or "auto").lower().strip()

        if scenario_key in SCENARIO_BOUNDS:
            bounds = SCENARIO_BOUNDS[scenario_key]
            soil_moisture = round(random.uniform(*bounds["soil_moisture"]), 1)
            temperature = round(random.uniform(*bounds["temperature"]), 1)
            humidity = round(random.uniform(*bounds["humidity"]), 1)
        else:
            # Smooth progressive simulation anchored on previous simulated reading
            query = db.query(SensorReadingRecord).filter(
                SensorReadingRecord.user_id == user_id,
                SensorReadingRecord.source_mode == "simulated",
            )
            if plot:
                query = query.filter(SensorReadingRecord.plot_id == plot.id)
            prev = query.order_by(desc(SensorReadingRecord.recorded_at)).first()

            if prev and prev.soil_moisture is not None:
                # Gradual moisture evaporation drift (-2.5% to +0.5%), wraps back after irrigation simulation
                next_moisture = prev.soil_moisture + random.uniform(-2.6, 0.8)
                if next_moisture < 11.0:
                    next_moisture = random.uniform(38.0, 46.0)  # simulated irrigation cycle reset
                soil_moisture = round(max(8.0, min(75.0, next_moisture)), 1)

                prev_temp = prev.temperature if prev.temperature is not None else 28.5
                temperature = round(max(14.0, min(43.0, prev_temp + random.uniform(-0.9, 1.1))), 1)

                prev_hum = prev.humidity if prev.humidity is not None else 60.0
                humidity = round(max(20.0, min(95.0, prev_hum + random.uniform(-2.5, 2.2))), 1)
            else:
                # Initial realistic field baseline
                soil_moisture = round(random.uniform(28.0, 44.0), 1)
                temperature = round(random.uniform(25.0, 32.0), 1)
                humidity = round(random.uniform(48.0, 68.0), 1)

        soil_temperature = round(max(10.0, temperature - random.uniform(1.5, 3.5)), 1)
        now_utc = datetime.now(timezone.utc)

        return {
            "device_id": f"SIM-PLOT-{plot.id}" if plot else "SIM-NODE-1",
            "timestamp": now_utc.strftime("%Y-%m-%d %H:%M:%S"),
            "soil_moisture": soil_moisture,
            "soil_temperature": soil_temperature,
            "temperature": temperature,
            "humidity": humidity,
            "recorded_at": now_utc,
        }

    def simulate_and_persist(
        self,
        db: Session,
        user_id: int,
        plot: Optional[Plot] = None,
        scenario: str = "auto",
    ) -> Dict[str, Any]:
        vals = self.generate_reading_values(db=db, user_id=user_id, plot=plot, scenario=scenario)

        record = SensorReadingRecord(
            user_id=user_id,
            plot_id=plot.id if plot else None,
            source_mode="simulated",
            device_id=vals["device_id"],
            soil_moisture=vals["soil_moisture"],
            soil_temperature=vals["soil_temperature"],
            temperature=vals["temperature"],
            humidity=vals["humidity"],
            recorded_at=vals["recorded_at"],
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        # Log to existing CSV logging mechanism (dedicated simulated CSV file)
        sensor_obj = SensorReading(
            device_id=vals["device_id"],
            timestamp=vals["timestamp"],
            temp_avg=vals["temperature"],
            humidity_avg=vals["humidity"],
            soil_moisture=vals["soil_moisture"],
            soil_temperature=vals["soil_temperature"],
            plot_id=plot.id if plot else None,
            source_mode="simulated",
            device_online=True,
            is_stale=False,
            is_demo=False,
        )
        try:
            sim_sensor_logger.log_reading(
                sensor_obj,
                raw_payload={
                    "soil_moisture": vals["soil_moisture"],
                    "soil_temperature": vals["soil_temperature"],
                    "timestamp": vals["timestamp"],
                },
                data_source="simulated",
            )
        except Exception:
            pass

        evaluation = None
        if plot:
            evaluation = evaluate_and_record_for_plot(
                db=db,
                user_id=user_id,
                plot=plot,
                soil_moisture=vals["soil_moisture"],
                temperature=vals["temperature"],
                humidity=vals["humidity"],
                source_mode="simulated",
                persist=True,
            )

        return {
            "record": record,
            "reading": sensor_obj,
            "evaluation": evaluation,
        }


sensor_simulator_service = SensorSimulatorService()
