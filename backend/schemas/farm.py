from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


class PlotCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    area: float = Field(..., gt=0)
    soil_type: str = Field(default="Loam", min_length=1, max_length=60)
    crop_type: str = Field(default="Tomato", min_length=1, max_length=80)
    growth_stage: str = Field(default="Vegetative", min_length=1, max_length=60)
    cultivation_date: Optional[str] = Field(None, max_length=30)
    irrigation_method: str = Field(default="Drip", min_length=1, max_length=60)
    sensor_mode: str = Field(default="simulated", pattern="^(simulated|live)$")


class PlotUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    area: Optional[float] = Field(None, gt=0)
    soil_type: Optional[str] = Field(None, min_length=1, max_length=60)
    crop_type: Optional[str] = Field(None, min_length=1, max_length=80)
    growth_stage: Optional[str] = Field(None, min_length=1, max_length=60)
    cultivation_date: Optional[str] = Field(None, max_length=30)
    irrigation_method: Optional[str] = Field(None, min_length=1, max_length=60)
    sensor_mode: Optional[str] = Field(None, pattern="^(simulated|live)$")


class PlotResponse(BaseModel):
    id: int
    farm_id: int
    user_id: int
    name: str
    area: float
    soil_type: str
    crop_type: str
    growth_stage: str
    cultivation_date: Optional[str] = None
    irrigation_method: str
    sensor_mode: str
    created_at: datetime

    class Config:
        from_attributes = True


class FarmCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    location: str = Field(..., min_length=1, max_length=180)
    total_area: float = Field(..., gt=0)
    area_unit: str = Field(default="acres", min_length=1, max_length=30)
    owner_name: Optional[str] = Field(None, max_length=120)
    notes: Optional[str] = None


class FarmUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=120)
    location: Optional[str] = Field(None, min_length=1, max_length=180)
    total_area: Optional[float] = Field(None, gt=0)
    area_unit: Optional[str] = Field(None, min_length=1, max_length=30)
    owner_name: Optional[str] = Field(None, max_length=120)
    notes: Optional[str] = None


class FarmResponse(BaseModel):
    id: int
    user_id: int
    name: str
    location: str
    total_area: float
    area_unit: str
    owner_name: Optional[str] = None
    notes: Optional[str] = None
    created_at: datetime
    plots: List[PlotResponse] = []

    class Config:
        from_attributes = True
