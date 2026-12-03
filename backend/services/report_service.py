import csv
import io
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import desc

from models.farm import Farm, Plot
from models.sensor_reading import SensorReadingRecord
from models.irrigation import IrrigationRecommendation, EnvironmentalAlert
from models.analysis import Analysis


def _parse_date_bound(date_str: Optional[str], end_of_day: bool = False) -> Optional[datetime]:
    if not date_str:
        return None
    try:
        dt = datetime.strptime(date_str.strip(), "%Y-%m-%d")
        if end_of_day:
            dt = dt + timedelta(hours=23, minutes=59, seconds=59)
        return dt
    except ValueError:
        return None


def generate_farm_report(
    db: Session,
    user_id: int,
    farm_id: Optional[int] = None,
    plot_id: Optional[int] = None,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    start_dt = _parse_date_bound(start_date, end_of_day=False)
    end_dt = _parse_date_bound(end_date, end_of_day=True)

    # Farms & Plots
    farm_q = db.query(Farm).filter(Farm.user_id == user_id)
    if farm_id:
        farm_q = farm_q.filter(Farm.id == farm_id)
    farms = farm_q.all()

    plot_q = db.query(Plot).filter(Plot.user_id == user_id)
    if farm_id:
        plot_q = plot_q.filter(Plot.farm_id == farm_id)
    if plot_id:
        plot_q = plot_q.filter(Plot.id == plot_id)
    plots = plot_q.all()
    plot_ids = [p.id for p in plots]

    # Sensor Readings
    readings: List[SensorReadingRecord] = []
    if plot_ids or not (farm_id or plot_id):
        sr_q = db.query(SensorReadingRecord).filter(SensorReadingRecord.user_id == user_id)
        if farm_id or plot_id:
            sr_q = sr_q.filter(SensorReadingRecord.plot_id.in_(plot_ids)) if plot_ids else sr_q.filter(False)
        if start_dt:
            sr_q = sr_q.filter(SensorReadingRecord.recorded_at >= start_dt)
        if end_dt:
            sr_q = sr_q.filter(SensorReadingRecord.recorded_at <= end_dt)
        readings = sr_q.order_by(desc(SensorReadingRecord.recorded_at)).limit(500).all()

    moisture_vals = [r.soil_moisture for r in readings if r.soil_moisture is not None]
    temp_vals = [r.temperature for r in readings if r.temperature is not None]
    hum_vals = [r.humidity for r in readings if r.humidity is not None]

    # Irrigation Recommendations
    rec_q = db.query(IrrigationRecommendation).filter(IrrigationRecommendation.user_id == user_id)
    if farm_id or plot_id:
        rec_q = rec_q.filter(IrrigationRecommendation.plot_id.in_(plot_ids)) if plot_ids else rec_q.filter(False)
    if start_dt:
        rec_q = rec_q.filter(IrrigationRecommendation.created_at >= start_dt)
    if end_dt:
        rec_q = rec_q.filter(IrrigationRecommendation.created_at <= end_dt)
    recommendations = rec_q.order_by(desc(IrrigationRecommendation.created_at)).limit(100).all()

    water_stress_events = [
        r for r in recommendations if r.water_stress_level in ("Moderate Stress", "Severe Stress")
    ]

    # Alerts
    alert_q = db.query(EnvironmentalAlert).filter(EnvironmentalAlert.user_id == user_id)
    if farm_id or plot_id:
        alert_q = alert_q.filter(EnvironmentalAlert.plot_id.in_(plot_ids)) if plot_ids else alert_q.filter(False)
    if start_dt:
        alert_q = alert_q.filter(EnvironmentalAlert.created_at >= start_dt)
    if end_dt:
        alert_q = alert_q.filter(EnvironmentalAlert.created_at <= end_dt)
    alerts = alert_q.order_by(desc(EnvironmentalAlert.created_at)).limit(100).all()

    # Disease Analyses
    an_q = db.query(Analysis).filter(Analysis.user_id == user_id)
    if start_dt:
        an_q = an_q.filter(Analysis.created_at >= start_dt)
    if end_dt:
        an_q = an_q.filter(Analysis.created_at <= end_dt)
    analyses = an_q.order_by(desc(Analysis.created_at)).limit(50).all()

    plot_map = {p.id: p.name for p in plots}
    farm_map = {f.id: f.name for f in farms}

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "filters": {
            "farm_id": farm_id,
            "plot_id": plot_id,
            "start_date": start_date,
            "end_date": end_date,
        },
        "farms": [
            {
                "id": f.id,
                "name": f.name,
                "location": f.location,
                "total_area": f.total_area,
                "area_unit": f.area_unit,
                "owner_name": f.owner_name,
            }
            for f in farms
        ],
        "plots": [
            {
                "id": p.id,
                "farm_id": p.farm_id,
                "farm_name": farm_map.get(p.farm_id, ""),
                "name": p.name,
                "area": p.area,
                "soil_type": p.soil_type,
                "crop_type": p.crop_type,
                "growth_stage": p.growth_stage,
                "cultivation_date": p.cultivation_date,
                "irrigation_method": p.irrigation_method,
                "sensor_mode": p.sensor_mode,
            }
            for p in plots
        ],
        "metrics": {
            "total_readings": len(readings),
            "avg_soil_moisture": round(sum(moisture_vals) / len(moisture_vals), 2) if moisture_vals else None,
            "avg_temperature": round(sum(temp_vals) / len(temp_vals), 2) if temp_vals else None,
            "avg_humidity": round(sum(hum_vals) / len(hum_vals), 2) if hum_vals else None,
            "irrigation_events_count": sum(1 for r in recommendations if r.irrigation_status == "Irrigation Required"),
            "water_stress_events_count": len(water_stress_events),
            "alerts_count": len(alerts),
            "disease_scans_count": len(analyses),
        },
        "recommendations": [
            {
                "id": r.id,
                "plot_id": r.plot_id,
                "plot_name": plot_map.get(r.plot_id, f"Plot #{r.plot_id}"),
                "crop_type": r.crop_type,
                "soil_type": r.soil_type,
                "irrigation_status": r.irrigation_status,
                "water_stress_level": r.water_stress_level,
                "soil_moisture": r.soil_moisture,
                "temperature": r.temperature,
                "humidity": r.humidity,
                "reason": r.reason,
                "recommendation_text": r.recommendation_text,
                "source_mode": r.source_mode,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in recommendations[:30]
        ],
        "water_stress_events": [
            {
                "id": w.id,
                "plot_id": w.plot_id,
                "plot_name": plot_map.get(w.plot_id, f"Plot #{w.plot_id}"),
                "crop_type": w.crop_type,
                "water_stress_level": w.water_stress_level,
                "soil_moisture": w.soil_moisture,
                "temperature": w.temperature,
                "humidity": w.humidity,
                "reason": w.reason,
                "created_at": w.created_at.isoformat() if w.created_at else None,
            }
            for w in water_stress_events[:30]
        ],
        "alerts": [
            {
                "id": a.id,
                "plot_id": a.plot_id,
                "plot_name": plot_map.get(a.plot_id, f"Plot #{a.plot_id}") if a.plot_id else "General",
                "alert_type": a.alert_type,
                "severity": a.severity,
                "current_value": a.current_value,
                "threshold_value": a.threshold_value,
                "unit": a.unit,
                "message": a.message,
                "recommended_action": a.recommended_action,
                "acknowledged": a.acknowledged,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in alerts[:30]
        ],
        "disease_analyses": [
            {
                "id": a.id,
                "crop": a.crop,
                "disease": a.disease,
                "confidence": a.confidence,
                "status": a.status,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in analyses[:20]
        ],
    }


def export_report_csv(report_data: Dict[str, Any]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)

    writer.writerow(["SMART AGRICULTURE CROP & IRRIGATION REPORT"])
    writer.writerow(["Generated At", report_data["generated_at"]])
    writer.writerow([])

    writer.writerow(["SUMMARY METRICS"])
    m = report_data["metrics"]
    writer.writerow([
        "Total Readings", "Avg Soil Moisture (%)", "Avg Temperature (C)", "Avg Humidity (%)",
        "Irrigation Required Events", "Water Stress Events", "Total Alerts", "Disease Scans"
    ])
    writer.writerow([
        m["total_readings"], m["avg_soil_moisture"], m["avg_temperature"], m["avg_humidity"],
        m["irrigation_events_count"], m["water_stress_events_count"], m["alerts_count"], m["disease_scans_count"]
    ])
    writer.writerow([])

    writer.writerow(["REGISTERED PLOTS"])
    writer.writerow(["Plot ID", "Farm", "Plot Name", "Area", "Soil Type", "Crop Type", "Growth Stage", "Cultivation Date", "Irrigation Method"])
    for p in report_data["plots"]:
        writer.writerow([
            p["id"], p["farm_name"], p["name"], p["area"], p["soil_type"],
            p["crop_type"], p["growth_stage"], p["cultivation_date"] or "", p["irrigation_method"]
        ])
    writer.writerow([])

    writer.writerow(["IRRIGATION RECOMMENDATIONS & WATER STRESS LOG"])
    writer.writerow(["Timestamp", "Plot", "Crop", "Soil", "Status", "Water Stress", "Soil Moisture (%)", "Temp (C)", "Humidity (%)", "Reason", "Recommendation"])
    for r in report_data["recommendations"]:
        writer.writerow([
            r["created_at"], r["plot_name"], r["crop_type"], r["soil_type"],
            r["irrigation_status"], r["water_stress_level"], r["soil_moisture"],
            r["temperature"], r["humidity"], r["reason"], r["recommendation_text"]
        ])
    writer.writerow([])

    writer.writerow(["ENVIRONMENTAL ALERTS"])
    writer.writerow(["Timestamp", "Plot", "Alert Type", "Severity", "Current Value", "Threshold", "Acknowledged", "Message", "Recommended Action"])
    for a in report_data["alerts"]:
        writer.writerow([
            a["created_at"], a["plot_name"], a["alert_type"], a["severity"],
            f"{a['current_value']} {a['unit'] or ''}", a["threshold_value"],
            a["acknowledged"], a["message"], a["recommended_action"]
        ])

    return output.getvalue()
