from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Boolean, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from database.connection import Base


class IrrigationRule(Base):
    __tablename__ = "irrigation_rules"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plot_id = Column(Integer, ForeignKey("plots.id", ondelete="CASCADE"), nullable=True, index=True)
    crop_type = Column(String(80), nullable=False, index=True)
    soil_type = Column(String(60), nullable=False, default="Any")

    # Configurable thresholds
    critical_soil_moisture = Column(Float, nullable=False, default=15.0)  # Below this => Severe Water Stress
    min_soil_moisture = Column(Float, nullable=False, default=25.0)       # Below this => Irrigation Required / Moderate Stress
    optimal_soil_moisture = Column(Float, nullable=False, default=40.0)   # 25-40 => Monitor; >40 => No immediate irrigation
    max_temperature = Column(Float, nullable=False, default=35.0)         # Above this => High temperature warning
    min_humidity = Column(Float, nullable=False, default=40.0)            # Below this => Low humidity warning
    max_humidity = Column(Float, nullable=False, default=85.0)            # Above this => High humidity warning
    recommended_duration_mins = Column(Integer, nullable=False, default=30)

    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc)
    )


class IrrigationRecommendation(Base):
    __tablename__ = "irrigation_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plot_id = Column(Integer, ForeignKey("plots.id", ondelete="CASCADE"), nullable=False, index=True)
    rule_id = Column(Integer, ForeignKey("irrigation_rules.id", ondelete="SET NULL"), nullable=True)
    source_mode = Column(String(30), nullable=False, default="simulated")

    irrigation_status = Column(String(60), nullable=False)  # Irrigation Required / Monitor Moisture / No Immediate Irrigation
    water_stress_level = Column(String(40), nullable=False)  # Normal / Moderate Stress / Severe Stress
    reason = Column(Text, nullable=False)
    recommendation_text = Column(Text, nullable=False)

    crop_type = Column(String(80), nullable=False)
    soil_type = Column(String(60), nullable=False)
    soil_moisture = Column(Float, nullable=True)
    temperature = Column(Float, nullable=True)
    humidity = Column(Float, nullable=True)

    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    plot = relationship("Plot", back_populates="recommendations")


class EnvironmentalAlert(Base):
    __tablename__ = "environmental_alerts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plot_id = Column(Integer, ForeignKey("plots.id", ondelete="CASCADE"), nullable=True, index=True)

    alert_type = Column(String(80), nullable=False, index=True)  # Low Soil Moisture, High Temperature, Low Humidity, Severe Water Stress
    severity = Column(String(20), nullable=False, default="warning")  # warning | critical
    current_value = Column(Float, nullable=True)
    threshold_value = Column(Float, nullable=True)
    unit = Column(String(20), nullable=True)

    message = Column(Text, nullable=False)
    recommended_action = Column(Text, nullable=False)

    acknowledged = Column(Boolean, nullable=False, default=False, index=True)
    acknowledged_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    plot = relationship("Plot", back_populates="alerts")
