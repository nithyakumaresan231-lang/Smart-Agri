from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field, model_validator


class IrrigationRuleCreate(BaseModel):
    plot_id: Optional[int] = None
    crop_type: str = Field(..., min_length=1, max_length=80)
    soil_type: str = Field(default="Any", min_length=1, max_length=60)
    critical_soil_moisture: float = Field(default=15.0, ge=0, le=100)
    min_soil_moisture: float = Field(default=25.0, ge=0, le=100)
    optimal_soil_moisture: float = Field(default=40.0, ge=0, le=100)
    max_temperature: float = Field(default=35.0, ge=-10, le=70)
    min_humidity: float = Field(default=40.0, ge=0, le=100)
    max_humidity: float = Field(default=85.0, ge=0, le=100)
    recommended_duration_mins: int = Field(default=30, ge=1, le=600)
    is_active: bool = True

    @model_validator(mode="after")
    def check_moisture_ordering(self):
        if self.critical_soil_moisture >= self.min_soil_moisture:
            raise ValueError("critical_soil_moisture must be less than min_soil_moisture")
        if self.min_soil_moisture >= self.optimal_soil_moisture:
            raise ValueError("min_soil_moisture must be less than optimal_soil_moisture")
        if self.min_humidity >= self.max_humidity:
            raise ValueError("min_humidity must be less than max_humidity")
        return self


class IrrigationRuleUpdate(BaseModel):
    crop_type: Optional[str] = Field(None, min_length=1, max_length=80)
    soil_type: Optional[str] = Field(None, min_length=1, max_length=60)
    critical_soil_moisture: Optional[float] = Field(None, ge=0, le=100)
    min_soil_moisture: Optional[float] = Field(None, ge=0, le=100)
    optimal_soil_moisture: Optional[float] = Field(None, ge=0, le=100)
    max_temperature: Optional[float] = Field(None, ge=-10, le=70)
    min_humidity: Optional[float] = Field(None, ge=0, le=100)
    max_humidity: Optional[float] = Field(None, ge=0, le=100)
    recommended_duration_mins: Optional[int] = Field(None, ge=1, le=600)
    is_active: Optional[bool] = None


class IrrigationRuleResponse(BaseModel):
    id: int
    user_id: int
    plot_id: Optional[int] = None
    crop_type: str
    soil_type: str
    critical_soil_moisture: float
    min_soil_moisture: float
    optimal_soil_moisture: float
    max_temperature: float
    min_humidity: float
    max_humidity: float
    recommended_duration_mins: int
    is_active: bool
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class EvaluateIrrigationRequest(BaseModel):
    soil_moisture: Optional[float] = Field(None, ge=0, le=100)
    temperature: Optional[float] = Field(None, ge=-20, le=80)
    humidity: Optional[float] = Field(None, ge=0, le=100)
    source_mode: str = Field(default="simulated", pattern="^(simulated|live|manual)$")


class IrrigationRecommendationResponse(BaseModel):
    id: Optional[int] = None
    plot_id: int
    plot_name: Optional[str] = None
    farm_id: Optional[int] = None
    farm_name: Optional[str] = None
    rule_id: Optional[int] = None
    source_mode: str
    irrigation_status: str
    water_stress_level: str
    reason: str
    recommendation_text: str
    crop_type: str
    soil_type: str
    soil_moisture: Optional[float] = None
    temperature: Optional[float] = None
    humidity: Optional[float] = None
    warnings: List[str] = []
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class EnvironmentalAlertResponse(BaseModel):
    id: int
    user_id: int
    plot_id: Optional[int] = None
    plot_name: Optional[str] = None
    farm_name: Optional[str] = None
    alert_type: str
    severity: str
    current_value: Optional[float] = None
    threshold_value: Optional[float] = None
    unit: Optional[str] = None
    message: str
    recommended_action: str
    acknowledged: bool
    acknowledged_at: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
