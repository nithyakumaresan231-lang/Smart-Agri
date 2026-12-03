from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database.connection import get_db
from models.user import User
from models.farm import Farm, Plot
from models.sensor_reading import SensorReadingRecord
from models.irrigation import IrrigationRecommendation, EnvironmentalAlert
from schemas.farm import (
    FarmCreate,
    FarmUpdate,
    FarmResponse,
    PlotCreate,
    PlotUpdate,
    PlotResponse,
)
from services.auth_service import get_current_user

router = APIRouter(prefix="/farms", tags=["Farms & Plots"])


@router.get("", response_model=List[FarmResponse])
def list_farms(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Farm)
        .filter(Farm.user_id == current_user.id)
        .order_by(desc(Farm.created_at))
        .all()
    )


@router.post("", response_model=FarmResponse, status_code=status.HTTP_201_CREATED)
def create_farm(
    farm_in: FarmCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = Farm(
        user_id=current_user.id,
        name=farm_in.name.strip(),
        location=farm_in.location.strip(),
        total_area=farm_in.total_area,
        area_unit=farm_in.area_unit.strip(),
        owner_name=(farm_in.owner_name.strip() if farm_in.owner_name else current_user.name),
        notes=farm_in.notes.strip() if farm_in.notes else None,
    )
    db.add(farm)
    db.commit()
    db.refresh(farm)
    return farm


@router.put("/{farm_id}", response_model=FarmResponse)
def update_farm(
    farm_id: int,
    farm_in: FarmUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == current_user.id).first()
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found.")

    if farm_in.name is not None:
        farm.name = farm_in.name.strip()
    if farm_in.location is not None:
        farm.location = farm_in.location.strip()
    if farm_in.total_area is not None:
        farm.total_area = farm_in.total_area
    if farm_in.area_unit is not None:
        farm.area_unit = farm_in.area_unit.strip()
    if farm_in.owner_name is not None:
        farm.owner_name = farm_in.owner_name.strip() if farm_in.owner_name.strip() else None
    if farm_in.notes is not None:
        farm.notes = farm_in.notes.strip() if farm_in.notes.strip() else None

    db.commit()
    db.refresh(farm)
    return farm


@router.delete("/{farm_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_farm(
    farm_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == current_user.id).first()
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found.")

    db.delete(farm)
    db.commit()
    return None


@router.get("/plots/all", response_model=List[PlotResponse])
def list_all_plots(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return (
        db.query(Plot)
        .filter(Plot.user_id == current_user.id)
        .order_by(Plot.farm_id, Plot.id)
        .all()
    )


@router.post("/{farm_id}/plots", response_model=PlotResponse, status_code=status.HTTP_201_CREATED)
def create_plot(
    farm_id: int,
    plot_in: PlotCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.id == farm_id, Farm.user_id == current_user.id).first()
    if not farm:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parent farm not found.")

    plot = Plot(
        farm_id=farm.id,
        user_id=current_user.id,
        name=plot_in.name.strip(),
        area=plot_in.area,
        soil_type=plot_in.soil_type.strip(),
        crop_type=plot_in.crop_type.strip(),
        growth_stage=plot_in.growth_stage.strip(),
        cultivation_date=plot_in.cultivation_date.strip() if plot_in.cultivation_date else None,
        irrigation_method=plot_in.irrigation_method.strip(),
        sensor_mode=plot_in.sensor_mode,
    )
    db.add(plot)
    db.commit()
    db.refresh(plot)
    return plot


@router.put("/plots/{plot_id}", response_model=PlotResponse)
def update_plot(
    plot_id: int,
    plot_in: PlotUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plot = db.query(Plot).filter(Plot.id == plot_id, Plot.user_id == current_user.id).first()
    if not plot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plot not found.")

    for field in ("name", "soil_type", "crop_type", "growth_stage", "irrigation_method", "sensor_mode"):
        val = getattr(plot_in, field)
        if val is not None:
            setattr(plot, field, val.strip())

    if plot_in.area is not None:
        plot.area = plot_in.area
    if plot_in.cultivation_date is not None:
        plot.cultivation_date = plot_in.cultivation_date.strip() if plot_in.cultivation_date.strip() else None

    db.commit()
    db.refresh(plot)
    return plot


@router.delete("/plots/{plot_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_plot(
    plot_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plot = db.query(Plot).filter(Plot.id == plot_id, Plot.user_id == current_user.id).first()
    if not plot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Plot not found.")

    db.delete(plot)
    db.commit()
    return None


@router.get("/dashboard/summary")
def get_farm_dashboard_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farms = db.query(Farm).filter(Farm.user_id == current_user.id).all()
    plots = db.query(Plot).filter(Plot.user_id == current_user.id).all()
    farm_map = {f.id: f.name for f in farms}

    latest_readings = []
    latest_recs = []
    plots_requiring_irrigation = 0
    water_stress_count = 0

    for p in plots:
        lr = (
            db.query(SensorReadingRecord)
            .filter(SensorReadingRecord.plot_id == p.id, SensorReadingRecord.user_id == current_user.id)
            .order_by(desc(SensorReadingRecord.recorded_at))
            .first()
        )
        if lr:
            latest_readings.append(lr)

        rec = (
            db.query(IrrigationRecommendation)
            .filter(IrrigationRecommendation.plot_id == p.id, IrrigationRecommendation.user_id == current_user.id)
            .order_by(desc(IrrigationRecommendation.created_at))
            .first()
        )
        if rec:
            if rec.irrigation_status == "Irrigation Required":
                plots_requiring_irrigation += 1
            if rec.water_stress_level in ("Moderate Stress", "Severe Stress"):
                water_stress_count += 1
            latest_recs.append({
                "id": rec.id,
                "plot_id": p.id,
                "plot_name": p.name,
                "farm_name": farm_map.get(p.farm_id, ""),
                "crop_type": rec.crop_type,
                "soil_type": rec.soil_type,
                "irrigation_status": rec.irrigation_status,
                "water_stress_level": rec.water_stress_level,
                "soil_moisture": rec.soil_moisture,
                "temperature": rec.temperature,
                "humidity": rec.humidity,
                "reason": rec.reason,
                "recommendation_text": rec.recommendation_text,
                "source_mode": rec.source_mode,
                "created_at": rec.created_at.isoformat() if rec.created_at else None,
            })

    moisture_vals = [r.soil_moisture for r in latest_readings if r.soil_moisture is not None]
    temp_vals = [r.temperature for r in latest_readings if r.temperature is not None]
    hum_vals = [r.humidity for r in latest_readings if r.humidity is not None]

    active_alerts_rows = (
        db.query(EnvironmentalAlert)
        .filter(
            EnvironmentalAlert.user_id == current_user.id,
            EnvironmentalAlert.acknowledged.is_(False),
        )
        .order_by(desc(EnvironmentalAlert.created_at))
        .all()
    )
    plot_map = {p.id: p.name for p in plots}
    active_alerts = [
        {
            "id": a.id,
            "plot_id": a.plot_id,
            "plot_name": plot_map.get(a.plot_id, "Plot") if a.plot_id else "General",
            "alert_type": a.alert_type,
            "severity": a.severity,
            "current_value": a.current_value,
            "threshold_value": a.threshold_value,
            "unit": a.unit,
            "message": a.message,
            "recommended_action": a.recommended_action,
            "created_at": a.created_at.isoformat() if a.created_at else None,
        }
        for a in active_alerts_rows[:10]
    ]

    modes = {p.sensor_mode for p in plots}
    if not modes:
        operating_mode = "none"
    elif modes == {"live"}:
        operating_mode = "live"
    elif modes == {"simulated"}:
        operating_mode = "simulated"
    else:
        operating_mode = "hybrid"

    return {
        "total_farms": len(farms),
        "total_plots": len(plots),
        "avg_soil_moisture": round(sum(moisture_vals) / len(moisture_vals), 1) if moisture_vals else None,
        "current_temperature": round(sum(temp_vals) / len(temp_vals), 1) if temp_vals else None,
        "current_humidity": round(sum(hum_vals) / len(hum_vals), 1) if hum_vals else None,
        "plots_requiring_irrigation": plots_requiring_irrigation,
        "water_stress_alerts": water_stress_count,
        "active_alerts_count": len(active_alerts_rows),
        "operating_mode": operating_mode,
        "latest_recommendations": latest_recs,
        "active_alerts": active_alerts,
    }
