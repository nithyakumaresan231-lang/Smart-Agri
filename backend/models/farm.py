from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from database.connection import Base


class Farm(Base):
    __tablename__ = "farms"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    location = Column(String(180), nullable=False)
    total_area = Column(Float, nullable=False, default=1.0)
    area_unit = Column(String(30), nullable=False, default="acres")
    owner_name = Column(String(120), nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    plots = relationship(
        "Plot",
        back_populates="farm",
        cascade="all, delete-orphan",
        order_by="Plot.id"
    )


class Plot(Base):
    __tablename__ = "plots"

    id = Column(Integer, primary_key=True, index=True)
    farm_id = Column(Integer, ForeignKey("farms.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    area = Column(Float, nullable=False, default=0.5)
    soil_type = Column(String(60), nullable=False, default="Loam")
    crop_type = Column(String(80), nullable=False, default="Tomato")
    growth_stage = Column(String(60), nullable=False, default="Vegetative")
    cultivation_date = Column(String(30), nullable=True)
    irrigation_method = Column(String(60), nullable=False, default="Drip")
    sensor_mode = Column(String(30), nullable=False, default="simulated")  # "simulated" | "live"
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    farm = relationship("Farm", back_populates="plots")
    sensor_readings = relationship(
        "SensorReadingRecord",
        back_populates="plot",
        cascade="all, delete-orphan"
    )
    recommendations = relationship(
        "IrrigationRecommendation",
        back_populates="plot",
        cascade="all, delete-orphan"
    )
    alerts = relationship(
        "EnvironmentalAlert",
        back_populates="plot",
        cascade="all, delete-orphan"
    )
