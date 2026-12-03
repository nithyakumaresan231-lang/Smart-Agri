from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey
from sqlalchemy.orm import relationship

from database.connection import Base


class SensorReadingRecord(Base):
    __tablename__ = "sensor_readings"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    plot_id = Column(Integer, ForeignKey("plots.id", ondelete="CASCADE"), nullable=True, index=True)
    source_mode = Column(String(30), nullable=False, default="simulated", index=True)  # "simulated" | "live"
    device_id = Column(String(64), nullable=True)

    soil_moisture = Column(Float, nullable=True)
    soil_temperature = Column(Float, nullable=True)
    temperature = Column(Float, nullable=True)
    humidity = Column(Float, nullable=True)

    ph = Column(Float, nullable=True)
    tds = Column(Float, nullable=True)
    ec = Column(Float, nullable=True)
    salinity = Column(Float, nullable=True)
    ldr1 = Column(Float, nullable=True)

    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)

    plot = relationship("Plot", back_populates="sensor_readings")
