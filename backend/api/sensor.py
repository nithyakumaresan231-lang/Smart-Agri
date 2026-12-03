from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database.connection import get_db
from models.user import User
from models.farm import Plot
from models.sensor_reading import SensorReadingRecord
from schemas.sensor import SensorStatusResponse, SensorDataResponse
from services.auth_service import get_current_user
from services.sensor_service import sensor_service
from services.sensor_logger_service import sensor_logger
from services.sensor_simulator_service import sensor_simulator_service, sim_sensor_logger
from services.irrigation_service import evaluate_and_record_for_plot

router = APIRouter(prefix="/sensor", tags=["IoT Sensor Monitoring"])


class SimulateRequest(BaseModel):
    plot_id: Optional[int] = None
    scenario: str = "auto"


@router.get("/status", response_model=SensorStatusResponse)
async def get_sensor_status():
    """
    Checks if the physical sensor cloud server is reachable and whether
    telemetry data has been received.
    """
    return await sensor_service.get_status()


@router.get("/latest", response_model=SensorDataResponse)
async def get_latest_sensor_reading():
    """
    Retrieves the latest verified sensor telemetry from the active sensor server.
    Returns status='offline' gracefully if the sensor server cannot be reached.
    """
    return await sensor_service.get_latest_reading()


@router.get("/sample", response_model=SensorDataResponse)
def get_sample_sensor_reading():
    """
    Returns verified historical sample data from sensor_data.csv for demonstration
    and UI evaluation. Explicitly tagged as is_demo=True.
    """
    return sensor_service.get_sample_reading()


@router.get("/history")
def get_sensor_history(
    limit: int = Query(50, ge=1, le=500),
    mode: str = Query("live", pattern="^(live|simulated|all)$"),
):
    """
    Returns recent chronological sensor readings logged to CSV.
    Preserves live telemetry history by default; supports simulated/all views.
    """
    if mode == "simulated":
        readings = sim_sensor_logger.get_recent_readings(limit=limit)
    elif mode == "all":
        live_rows = sensor_logger.get_recent_readings(limit=limit)
        sim_rows = sim_sensor_logger.get_recent_readings(limit=limit)
        combined = live_rows + sim_rows
        combined.sort(key=lambda r: r.get("recorded_at") or "")
        readings = combined[-limit:]
    else:
        readings = sensor_logger.get_recent_readings(limit=limit)

    return {
        "status": "ok",
        "mode": mode,
        "count": len(readings),
        "limit": limit,
        "readings": readings,
    }


@router.post("/simulate")
def simulate_sensor_reading(
    req: SimulateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Generates a simulated reading (soil moisture, temperature, humidity), stores it
    in SQLite + CSV history, and triggers rule-based irrigation & alert evaluation if plot_id is set.
    """
    plot = None
    if req.plot_id is not None:
        plot = db.query(Plot).filter(Plot.id == req.plot_id, Plot.user_id == current_user.id).first()
        if not plot:
            raise HTTPException(status_code=404, detail="Plot not found.")

    sim_result = sensor_simulator_service.simulate_and_persist(
        db=db,
        user_id=current_user.id,
        plot=plot,
        scenario=req.scenario,
    )
    reading = sim_result["reading"]
    return {
        "status": "simulated",
        "is_demo": False,
        "server_url": "simulation_engine",
        "reading": reading,
        "evaluation": sim_result["evaluation"],
        "message": f"Simulated telemetry recorded (scenario: {req.scenario})",
    }


@router.get("/plots/{plot_id}/latest")
async def get_plot_latest_telemetry(
    plot_id: int,
    mode_override: Optional[str] = Query(None, pattern="^(live|simulated)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Retrieves telemetry for a specific plot using either Live Sensor Mode or Simulation Mode.
    Never generates fake readings in Live Sensor Mode.
    """
    plot = db.query(Plot).filter(Plot.id == plot_id, Plot.user_id == current_user.id).first()
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found.")

    active_mode = mode_override or plot.sensor_mode or "simulated"

    if active_mode == "simulated":
        sim_result = sensor_simulator_service.simulate_and_persist(
            db=db,
            user_id=current_user.id,
            plot=plot,
            scenario="auto",
        )
        return {
            "status": "simulated",
            "mode": "simulated",
            "plot_id": plot.id,
            "plot_name": plot.name,
            "reading": sim_result["reading"],
            "evaluation": sim_result["evaluation"],
            "message": "Simulated telemetry generated for plot.",
        }

    # Live Sensor Mode (never fabricates fake readings)
    live_res = await sensor_service.get_latest_reading()
    if live_res.status not in ("connected", "stale") or not live_res.reading:
        return {
            "status": live_res.status,
            "mode": "live",
            "plot_id": plot.id,
            "plot_name": plot.name,
            "reading": None,
            "evaluation": None,
            "message": live_res.message,
        }

    r = live_res.reading
    temp_val = r.temp_avg if r.temp_avg is not None else r.temperature1
    hum_val = r.humidity_avg if r.humidity_avg is not None else r.humidity1

    db_rec = SensorReadingRecord(
        user_id=current_user.id,
        plot_id=plot.id,
        source_mode="live",
        device_id=r.device_id,
        soil_moisture=r.soil_moisture,
        soil_temperature=r.soil_temperature,
        temperature=temp_val,
        humidity=hum_val,
        ph=r.ph,
        tds=r.tds,
        ec=r.ec,
        salinity=r.salinity,
        ldr1=r.ldr1,
    )
    db.add(db_rec)
    db.commit()

    evaluation = evaluate_and_record_for_plot(
        db=db,
        user_id=current_user.id,
        plot=plot,
        soil_moisture=r.soil_moisture,
        temperature=temp_val,
        humidity=hum_val,
        source_mode="live",
        persist=True,
    )

    return {
        "status": live_res.status,
        "mode": "live",
        "plot_id": plot.id,
        "plot_name": plot.name,
        "reading": r,
        "evaluation": evaluation,
        "message": live_res.message,
    }


@router.get("/plots/{plot_id}/history")
def get_plot_sensor_history(
    plot_id: int,
    limit: int = Query(50, ge=1, le=500),
    mode: str = Query("all", pattern="^(all|live|simulated)$"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plot = db.query(Plot).filter(Plot.id == plot_id, Plot.user_id == current_user.id).first()
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found.")

    q = db.query(SensorReadingRecord).filter(
        SensorReadingRecord.plot_id == plot.id,
        SensorReadingRecord.user_id == current_user.id,
    )
    if mode != "all":
        q = q.filter(SensorReadingRecord.source_mode == mode)

    rows = q.order_by(desc(SensorReadingRecord.recorded_at)).limit(limit).all()
    rows.reverse()  # chronological

    return {
        "status": "ok",
        "plot_id": plot.id,
        "plot_name": plot.name,
        "count": len(rows),
        "readings": [
            {
                "id": row.id,
                "recorded_at": row.recorded_at.isoformat() if row.recorded_at else None,
                "source_mode": row.source_mode,
                "device_id": row.device_id,
                "soil_moisture": row.soil_moisture,
                "soil_temperature": row.soil_temperature,
                "temperature": row.temperature,
                "humidity": row.humidity,
                "ph": row.ph,
                "ec": row.ec,
            }
            for row in rows
        ],
    }
