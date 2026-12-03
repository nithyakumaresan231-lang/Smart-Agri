from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from sqlalchemy import desc

from database.connection import get_db
from models.user import User
from models.farm import Farm, Plot
from models.sensor_reading import SensorReadingRecord
from models.irrigation import IrrigationRule, IrrigationRecommendation, EnvironmentalAlert
from schemas.irrigation import (
    IrrigationRuleCreate,
    IrrigationRuleUpdate,
    IrrigationRuleResponse,
    EvaluateIrrigationRequest,
    IrrigationRecommendationResponse,
    EnvironmentalAlertResponse,
)
from services.auth_service import get_current_user
from services.irrigation_service import (
    ensure_default_rules,
    DEFAULT_CROP_RULES,
    evaluate_and_record_for_plot,
)

router = APIRouter(tags=["Irrigation & Environmental Alerts"])


@router.get("/irrigation/rules", response_model=List[IrrigationRuleResponse])
def get_irrigation_rules(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ensure_default_rules(db, current_user.id)


@router.post("/irrigation/rules", response_model=IrrigationRuleResponse, status_code=status.HTTP_201_CREATED)
def create_irrigation_rule(
    rule_in: IrrigationRuleCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if rule_in.plot_id is not None:
        plot = db.query(Plot).filter(Plot.id == rule_in.plot_id, Plot.user_id == current_user.id).first()
        if not plot:
            raise HTTPException(status_code=404, detail="Target plot not found.")

    rule = IrrigationRule(
        user_id=current_user.id,
        plot_id=rule_in.plot_id,
        crop_type=rule_in.crop_type.strip(),
        soil_type=rule_in.soil_type.strip(),
        critical_soil_moisture=rule_in.critical_soil_moisture,
        min_soil_moisture=rule_in.min_soil_moisture,
        optimal_soil_moisture=rule_in.optimal_soil_moisture,
        max_temperature=rule_in.max_temperature,
        min_humidity=rule_in.min_humidity,
        max_humidity=rule_in.max_humidity,
        recommended_duration_mins=rule_in.recommended_duration_mins,
        is_active=rule_in.is_active,
    )
    db.add(rule)
    db.commit()
    db.refresh(rule)
    return rule


@router.put("/irrigation/rules/{rule_id}", response_model=IrrigationRuleResponse)
def update_irrigation_rule(
    rule_id: int,
    rule_in: IrrigationRuleUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rule = (
        db.query(IrrigationRule)
        .filter(IrrigationRule.id == rule_id, IrrigationRule.user_id == current_user.id)
        .first()
    )
    if not rule:
        raise HTTPException(status_code=404, detail="Irrigation rule not found.")

    for field in (
        "critical_soil_moisture",
        "min_soil_moisture",
        "optimal_soil_moisture",
        "max_temperature",
        "min_humidity",
        "max_humidity",
        "recommended_duration_mins",
        "is_active",
    ):
        val = getattr(rule_in, field)
        if val is not None:
            setattr(rule, field, val)

    if rule_in.crop_type is not None:
        rule.crop_type = rule_in.crop_type.strip()
    if rule_in.soil_type is not None:
        rule.soil_type = rule_in.soil_type.strip()

    if rule.critical_soil_moisture >= rule.min_soil_moisture:
        raise HTTPException(status_code=400, detail="critical_soil_moisture must be less than min_soil_moisture.")
    if rule.min_soil_moisture >= rule.optimal_soil_moisture:
        raise HTTPException(status_code=400, detail="min_soil_moisture must be less than optimal_soil_moisture.")
    if rule.min_humidity >= rule.max_humidity:
        raise HTTPException(status_code=400, detail="min_humidity must be less than max_humidity.")

    db.commit()
    db.refresh(rule)
    return rule


@router.delete("/irrigation/rules/{rule_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_irrigation_rule(
    rule_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rule = (
        db.query(IrrigationRule)
        .filter(IrrigationRule.id == rule_id, IrrigationRule.user_id == current_user.id)
        .first()
    )
    if not rule:
        raise HTTPException(status_code=404, detail="Irrigation rule not found.")
    db.delete(rule)
    db.commit()
    return None


@router.post("/irrigation/rules/reset", response_model=List[IrrigationRuleResponse])
def reset_default_rules(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing_crops = {
        r.crop_type.lower()
        for r in db.query(IrrigationRule).filter(
            IrrigationRule.user_id == current_user.id,
            IrrigationRule.plot_id.is_(None),
        ).all()
    }
    for template in DEFAULT_CROP_RULES:
        if template["crop_type"].lower() not in existing_crops:
            db.add(IrrigationRule(user_id=current_user.id, **template))
    db.commit()
    return db.query(IrrigationRule).filter(IrrigationRule.user_id == current_user.id).all()


@router.post("/irrigation/evaluate/{plot_id}", response_model=IrrigationRecommendationResponse)
def evaluate_plot_irrigation(
    plot_id: int,
    req: EvaluateIrrigationRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plot = db.query(Plot).filter(Plot.id == plot_id, Plot.user_id == current_user.id).first()
    if not plot:
        raise HTTPException(status_code=404, detail="Plot not found.")

    soil_m = req.soil_moisture
    temp = req.temperature
    hum = req.humidity
    mode = req.source_mode

    if soil_m is None and temp is None and hum is None:
        latest = (
            db.query(SensorReadingRecord)
            .filter(SensorReadingRecord.plot_id == plot.id, SensorReadingRecord.user_id == current_user.id)
            .order_by(desc(SensorReadingRecord.recorded_at))
            .first()
        )
        if latest:
            soil_m = latest.soil_moisture
            temp = latest.temperature
            hum = latest.humidity
            mode = latest.source_mode

    result = evaluate_and_record_for_plot(
        db=db,
        user_id=current_user.id,
        plot=plot,
        soil_moisture=soil_m,
        temperature=temp,
        humidity=hum,
        source_mode=mode,
        persist=True,
    )
    return IrrigationRecommendationResponse(**result)


@router.get("/irrigation/recommendations", response_model=List[IrrigationRecommendationResponse])
def list_irrigation_recommendations(
    plot_id: Optional[int] = Query(None),
    limit: int = Query(30, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(IrrigationRecommendation).filter(IrrigationRecommendation.user_id == current_user.id)
    if plot_id is not None:
        q = q.filter(IrrigationRecommendation.plot_id == plot_id)
    rows = q.order_by(desc(IrrigationRecommendation.created_at)).limit(limit).all()

    plots = {p.id: p for p in db.query(Plot).filter(Plot.user_id == current_user.id).all()}
    farms = {f.id: f.name for f in db.query(Farm).filter(Farm.user_id == current_user.id).all()}

    results = []
    for r in rows:
        p = plots.get(r.plot_id)
        results.append(
            IrrigationRecommendationResponse(
                id=r.id,
                plot_id=r.plot_id,
                plot_name=p.name if p else f"Plot #{r.plot_id}",
                farm_id=p.farm_id if p else None,
                farm_name=farms.get(p.farm_id) if p else None,
                rule_id=r.rule_id,
                source_mode=r.source_mode,
                irrigation_status=r.irrigation_status,
                water_stress_level=r.water_stress_level,
                reason=r.reason,
                recommendation_text=r.recommendation_text,
                crop_type=r.crop_type,
                soil_type=r.soil_type,
                soil_moisture=r.soil_moisture,
                temperature=r.temperature,
                humidity=r.humidity,
                warnings=[],
                created_at=r.created_at,
            )
        )
    return results


@router.get("/alerts", response_model=List[EnvironmentalAlertResponse])
def list_alerts(
    plot_id: Optional[int] = Query(None),
    acknowledged: Optional[bool] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(EnvironmentalAlert).filter(EnvironmentalAlert.user_id == current_user.id)
    if plot_id is not None:
        q = q.filter(EnvironmentalAlert.plot_id == plot_id)
    if acknowledged is not None:
        q = q.filter(EnvironmentalAlert.acknowledged.is_(acknowledged))
    rows = q.order_by(desc(EnvironmentalAlert.created_at)).limit(limit).all()

    plots = {p.id: p for p in db.query(Plot).filter(Plot.user_id == current_user.id).all()}
    farms = {f.id: f.name for f in db.query(Farm).filter(Farm.user_id == current_user.id).all()}

    output = []
    for a in rows:
        p = plots.get(a.plot_id) if a.plot_id else None
        output.append(
            EnvironmentalAlertResponse(
                id=a.id,
                user_id=a.user_id,
                plot_id=a.plot_id,
                plot_name=p.name if p else "General",
                farm_name=farms.get(p.farm_id) if p else None,
                alert_type=a.alert_type,
                severity=a.severity,
                current_value=a.current_value,
                threshold_value=a.threshold_value,
                unit=a.unit,
                message=a.message,
                recommended_action=a.recommended_action,
                acknowledged=a.acknowledged,
                acknowledged_at=a.acknowledged_at,
                created_at=a.created_at,
            )
        )
    return output


@router.post("/alerts/{alert_id}/acknowledge", response_model=EnvironmentalAlertResponse)
def acknowledge_alert(
    alert_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(EnvironmentalAlert)
        .filter(EnvironmentalAlert.id == alert_id, EnvironmentalAlert.user_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    alert.acknowledged = True
    alert.acknowledged_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)

    p = db.query(Plot).filter(Plot.id == alert.plot_id).first() if alert.plot_id else None
    f = db.query(Farm).filter(Farm.id == p.farm_id).first() if p else None

    return EnvironmentalAlertResponse(
        id=alert.id,
        user_id=alert.user_id,
        plot_id=alert.plot_id,
        plot_name=p.name if p else "General",
        farm_name=f.name if f else None,
        alert_type=alert.alert_type,
        severity=alert.severity,
        current_value=alert.current_value,
        threshold_value=alert.threshold_value,
        unit=alert.unit,
        message=alert.message,
        recommended_action=alert.recommended_action,
        acknowledged=alert.acknowledged,
        acknowledged_at=alert.acknowledged_at,
        created_at=alert.created_at,
    )
