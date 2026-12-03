from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import desc

from models.farm import Farm, Plot
from models.irrigation import IrrigationRule, IrrigationRecommendation, EnvironmentalAlert

# Cooldown window (minutes) to prevent duplicate repeated alerts per plot & type
ALERT_COOLDOWN_MINUTES = 15

# Demonstration default rules (configurable per user/crop/soil via UI or API)
DEFAULT_CROP_RULES: List[Dict[str, Any]] = [
    {
        "crop_type": "Tomato",
        "soil_type": "Any",
        "critical_soil_moisture": 15.0,
        "min_soil_moisture": 25.0,
        "optimal_soil_moisture": 40.0,
        "max_temperature": 35.0,
        "min_humidity": 40.0,
        "max_humidity": 85.0,
        "recommended_duration_mins": 30,
    },
    {
        "crop_type": "Potato",
        "soil_type": "Any",
        "critical_soil_moisture": 18.0,
        "min_soil_moisture": 28.0,
        "optimal_soil_moisture": 45.0,
        "max_temperature": 32.0,
        "min_humidity": 45.0,
        "max_humidity": 85.0,
        "recommended_duration_mins": 35,
    },
    {
        "crop_type": "Pepper",
        "soil_type": "Any",
        "critical_soil_moisture": 16.0,
        "min_soil_moisture": 26.0,
        "optimal_soil_moisture": 42.0,
        "max_temperature": 34.0,
        "min_humidity": 40.0,
        "max_humidity": 80.0,
        "recommended_duration_mins": 25,
    },
]


def ensure_default_rules(db: Session, user_id: int) -> List[IrrigationRule]:
    """
    Ensures the user has initial configurable crop rules seeded in the database.
    Idempotent: only inserts missing default crop entries if user has zero rules.
    """
    existing = db.query(IrrigationRule).filter(IrrigationRule.user_id == user_id).all()
    if existing:
        return existing

    created: List[IrrigationRule] = []
    for template in DEFAULT_CROP_RULES:
        rule = IrrigationRule(user_id=user_id, **template)
        db.add(rule)
        created.append(rule)
    db.commit()
    for r in created:
        db.refresh(r)
    return created


def resolve_rule_for_plot(db: Session, user_id: int, plot: Plot) -> IrrigationRule:
    """
    Resolves the most specific active rule for a plot:
    1. Plot-specific rule (plot_id == plot.id)
    2. Exact (crop_type, soil_type) rule
    3. Crop default (crop_type, 'Any') rule
    4. Any active rule for the user, or fallback default object
    """
    rules = ensure_default_rules(db, user_id)
    active_rules = [r for r in rules if r.is_active]

    crop_lower = (plot.crop_type or "").strip().lower()
    soil_lower = (plot.soil_type or "").strip().lower()

    # 1. Plot-specific
    for r in active_rules:
        if r.plot_id == plot.id:
            return r

    # 2. Crop + Soil match
    for r in active_rules:
        if r.plot_id is None and r.crop_type.lower() == crop_lower and r.soil_type.lower() == soil_lower:
            return r

    # 3. Crop + Any soil match
    for r in active_rules:
        if r.plot_id is None and r.crop_type.lower() == crop_lower and r.soil_type.lower() == "any":
            return r

    # 4. Partial crop match (e.g. "Bell Pepper" matches "Pepper")
    for r in active_rules:
        if r.plot_id is None and (r.crop_type.lower() in crop_lower or crop_lower in r.crop_type.lower()):
            return r

    if active_rules:
        return active_rules[0]

    # Non-persisted safety fallback if user disabled all rules
    return IrrigationRule(
        user_id=user_id,
        crop_type=plot.crop_type or "Tomato",
        soil_type=plot.soil_type or "Any",
        critical_soil_moisture=15.0,
        min_soil_moisture=25.0,
        optimal_soil_moisture=40.0,
        max_temperature=35.0,
        min_humidity=40.0,
        max_humidity=85.0,
        recommended_duration_mins=30,
    )


def evaluate_conditions(
    soil_moisture: Optional[float],
    temperature: Optional[float],
    humidity: Optional[float],
    crop_type: str,
    soil_type: str,
    rule: Optional[IrrigationRule] = None,
    irrigation_method: str = "Drip",
) -> Dict[str, Any]:
    """
    Pure rule-based evaluation engine for irrigation decisions, water-stress detection,
    and abnormal environmental condition alerts.
    """
    crit_m = rule.critical_soil_moisture if rule else 15.0
    min_m = rule.min_soil_moisture if rule else 25.0
    opt_m = rule.optimal_soil_moisture if rule else 40.0
    max_t = rule.max_temperature if rule else 35.0
    min_h = rule.min_humidity if rule else 40.0
    max_h = rule.max_humidity if rule else 85.0
    duration = rule.recommended_duration_mins if rule else 30

    reasons: List[str] = []
    warnings: List[str] = []
    triggered_alerts: List[Dict[str, Any]] = []

    # 1. Soil Moisture & Water-Stress Classification
    if soil_moisture is None:
        irrigation_status = "Monitor Moisture"
        water_stress_level = "Normal"
        reasons.append("Soil moisture telemetry is unavailable for this reading.")
        recommendation_text = (
            "Verify soil moisture sensor connection or run a simulated moisture reading "
            "before scheduling irrigation."
        )
    elif soil_moisture < crit_m:
        irrigation_status = "Irrigation Required"
        water_stress_level = "Severe Stress"
        reasons.append(
            f"Soil moisture ({soil_moisture:.1f}%) is critically below the severe stress threshold ({crit_m:.1f}%) for {crop_type} ({soil_type} soil)."
        )
        recommendation_text = (
            f"Immediate {irrigation_method.lower()} irrigation recommended for ~{duration} minutes "
            f"to relieve severe water stress. Recheck soil moisture 1–2 hours after watering."
        )
        triggered_alerts.append({
            "alert_type": "Severe Water Stress",
            "severity": "critical",
            "current_value": round(soil_moisture, 2),
            "threshold_value": crit_m,
            "unit": "%",
            "message": f"Severe water stress on {crop_type}: soil moisture dropped to {soil_moisture:.1f}% (critical < {crit_m:.1f}%).",
            "recommended_action": f"Start immediate {irrigation_method.lower()} irrigation (~{duration} mins) and inspect plants for wilting.",
        })
    elif soil_moisture < min_m:
        irrigation_status = "Irrigation Required"
        water_stress_level = "Moderate Stress"
        reasons.append(
            f"Soil moisture ({soil_moisture:.1f}%) is below the configured threshold ({min_m:.1f}%) for {crop_type}."
        )
        recommendation_text = (
            f"Irrigation is recommended via {irrigation_method.lower()} for ~{duration} minutes. "
            f"Recheck soil moisture after irrigation."
        )
        triggered_alerts.append({
            "alert_type": "Low Soil Moisture",
            "severity": "warning",
            "current_value": round(soil_moisture, 2),
            "threshold_value": min_m,
            "unit": "%",
            "message": f"Low soil moisture on {crop_type}: {soil_moisture:.1f}% (threshold < {min_m:.1f}%).",
            "recommended_action": f"Schedule {irrigation_method.lower()} irrigation (~{duration} mins) during cool morning or evening hours.",
        })
    elif soil_moisture <= opt_m:
        irrigation_status = "Monitor Moisture"
        water_stress_level = "Normal"
        reasons.append(
            f"Soil moisture ({soil_moisture:.1f}%) is within the watch band ({min_m:.1f}%–{opt_m:.1f}%) for {crop_type}."
        )
        recommendation_text = (
            "No urgent watering needed right now. Continue monitoring moisture levels; prepare to irrigate if moisture dips below "
            f"{min_m:.1f}%."
        )
    else:
        irrigation_status = "No Immediate Irrigation"
        water_stress_level = "Normal"
        reasons.append(
            f"Soil moisture ({soil_moisture:.1f}%) is above the optimal level ({opt_m:.1f}%)."
        )
        recommendation_text = (
            "Hold irrigation to conserve water and prevent root-zone waterlogging or fungal disease."
        )

    # 2. Temperature Rules
    if temperature is not None and temperature > max_t:
        msg = f"High ambient temperature ({temperature:.1f}°C > {max_t:.1f}°C threshold) increases evapotranspiration."
        warnings.append(msg)
        reasons.append(msg)
        if irrigation_status == "Monitor Moisture":
            recommendation_text += " Elevated heat may accelerate soil drying; monitor closely."
        severity = "critical" if temperature >= max_t + 5.0 else "warning"
        triggered_alerts.append({
            "alert_type": "High Temperature",
            "severity": severity,
            "current_value": round(temperature, 2),
            "threshold_value": max_t,
            "unit": "°C",
            "message": f"High temperature detected ({temperature:.1f}°C > {max_t:.1f}°C).",
            "recommended_action": "Ensure adequate shading/ventilation and avoid midday overhead watering to prevent leaf scorch.",
        })

    # 3. Humidity Rules
    if humidity is not None:
        if humidity < min_h:
            msg = f"Low relative humidity ({humidity:.1f}% < {min_h:.1f}% threshold) accelerates foliar water loss."
            warnings.append(msg)
            reasons.append(msg)
            triggered_alerts.append({
                "alert_type": "Low Humidity",
                "severity": "warning",
                "current_value": round(humidity, 2),
                "threshold_value": min_h,
                "unit": "%",
                "message": f"Dry air condition ({humidity:.1f}% RH < {min_h:.1f}%).",
                "recommended_action": "Increase root-zone moisture check frequency and consider polyhouse fogging/mulching if dry trend persists.",
            })
        elif humidity > max_h:
            msg = f"High relative humidity ({humidity:.1f}% > {max_h:.1f}% threshold) elevates fungal blight risk."
            warnings.append(msg)
            triggered_alerts.append({
                "alert_type": "High Humidity",
                "severity": "warning",
                "current_value": round(humidity, 2),
                "threshold_value": max_h,
                "unit": "%",
                "message": f"Excessive humidity ({humidity:.1f}% RH > {max_h:.1f}%) increases foliar pathogen risk.",
                "recommended_action": "Pause overhead watering, maximize ventilation, and run a leaf disease scan if spots appear.",
            })

    return {
        "irrigation_status": irrigation_status,
        "water_stress_level": water_stress_level,
        "reason": " ".join(reasons),
        "recommendation_text": recommendation_text,
        "warnings": warnings,
        "triggered_alerts": triggered_alerts,
        "rule_applied": {
            "id": getattr(rule, "id", None),
            "crop_type": crop_type,
            "soil_type": soil_type,
            "critical_soil_moisture": crit_m,
            "min_soil_moisture": min_m,
            "optimal_soil_moisture": opt_m,
            "max_temperature": max_t,
            "min_humidity": min_h,
            "max_humidity": max_h,
        },
    }


def _create_deduplicated_alerts(
    db: Session,
    user_id: int,
    plot_id: int,
    alerts_data: List[Dict[str, Any]],
) -> List[EnvironmentalAlert]:
    """
    Persists alerts unless an unacknowledged alert of the same type already exists for the plot
    or a matching alert was emitted within ALERT_COOLDOWN_MINUTES.
    """
    created: List[EnvironmentalAlert] = []
    now_utc = datetime.now(timezone.utc)
    cutoff = now_utc - timedelta(minutes=ALERT_COOLDOWN_MINUTES)

    for item in alerts_data:
        alert_type = item["alert_type"]
        # Check existing active unacknowledged alert for this plot & type
        existing_unack = (
            db.query(EnvironmentalAlert)
            .filter(
                EnvironmentalAlert.user_id == user_id,
                EnvironmentalAlert.plot_id == plot_id,
                EnvironmentalAlert.alert_type == alert_type,
                EnvironmentalAlert.acknowledged.is_(False),
            )
            .order_by(desc(EnvironmentalAlert.created_at))
            .first()
        )
        if existing_unack:
            # Update latest reading value in place rather than spamming duplicates
            existing_unack.current_value = item.get("current_value")
            existing_unack.message = item["message"]
            db.add(existing_unack)
            continue

        # Check recent cooldown even if acknowledged
        recent_alert = (
            db.query(EnvironmentalAlert)
            .filter(
                EnvironmentalAlert.user_id == user_id,
                EnvironmentalAlert.plot_id == plot_id,
                EnvironmentalAlert.alert_type == alert_type,
            )
            .order_by(desc(EnvironmentalAlert.created_at))
            .first()
        )
        if recent_alert and recent_alert.created_at:
            rec_time = recent_alert.created_at
            if rec_time.tzinfo is None:
                rec_time = rec_time.replace(tzinfo=timezone.utc)
            if rec_time > cutoff:
                continue

        new_alert = EnvironmentalAlert(
            user_id=user_id,
            plot_id=plot_id,
            alert_type=alert_type,
            severity=item["severity"],
            current_value=item.get("current_value"),
            threshold_value=item.get("threshold_value"),
            unit=item.get("unit"),
            message=item["message"],
            recommended_action=item["recommended_action"],
            acknowledged=False,
        )
        db.add(new_alert)
        created.append(new_alert)

    return created


def evaluate_and_record_for_plot(
    db: Session,
    user_id: int,
    plot: Plot,
    soil_moisture: Optional[float],
    temperature: Optional[float],
    humidity: Optional[float],
    source_mode: str = "simulated",
    persist: bool = True,
) -> Dict[str, Any]:
    """
    Runs rule evaluation for a plot, optionally saves recommendation + deduplicated alerts,
    and returns structured result.
    """
    rule = resolve_rule_for_plot(db, user_id, plot)
    eval_result = evaluate_conditions(
        soil_moisture=soil_moisture,
        temperature=temperature,
        humidity=humidity,
        crop_type=plot.crop_type,
        soil_type=plot.soil_type,
        rule=rule,
        irrigation_method=plot.irrigation_method or "Drip",
    )

    rec_id = None
    created_at = datetime.now(timezone.utc)

    if persist:
        rec = IrrigationRecommendation(
            user_id=user_id,
            plot_id=plot.id,
            rule_id=rule.id if getattr(rule, "id", None) else None,
            source_mode=source_mode,
            irrigation_status=eval_result["irrigation_status"],
            water_stress_level=eval_result["water_stress_level"],
            reason=eval_result["reason"],
            recommendation_text=eval_result["recommendation_text"],
            crop_type=plot.crop_type,
            soil_type=plot.soil_type,
            soil_moisture=soil_moisture,
            temperature=temperature,
            humidity=humidity,
        )
        db.add(rec)
        _create_deduplicated_alerts(
            db=db,
            user_id=user_id,
            plot_id=plot.id,
            alerts_data=eval_result["triggered_alerts"],
        )
        db.commit()
        db.refresh(rec)
        rec_id = rec.id
        created_at = rec.created_at

    farm = db.query(Farm).filter(Farm.id == plot.farm_id).first()

    return {
        "id": rec_id,
        "plot_id": plot.id,
        "plot_name": plot.name,
        "farm_id": plot.farm_id,
        "farm_name": farm.name if farm else None,
        "rule_id": rule.id if getattr(rule, "id", None) else None,
        "source_mode": source_mode,
        "irrigation_status": eval_result["irrigation_status"],
        "water_stress_level": eval_result["water_stress_level"],
        "reason": eval_result["reason"],
        "recommendation_text": eval_result["recommendation_text"],
        "crop_type": plot.crop_type,
        "soil_type": plot.soil_type,
        "soil_moisture": soil_moisture,
        "temperature": temperature,
        "humidity": humidity,
        "warnings": eval_result["warnings"],
        "created_at": created_at,
    }
