from api.auth import router as auth_router
from api.prediction import router as prediction_router
from api.history import router as history_router
from api.profile import router as profile_router
from api.sensor import router as sensor_router
from api.farms import router as farms_router
from api.irrigation import router as irrigation_router
from api.reports import router as reports_router

__all__ = [
    "auth_router",
    "prediction_router",
    "history_router",
    "profile_router",
    "sensor_router",
    "farms_router",
    "irrigation_router",
    "reports_router",
]
