from typing import Optional
from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.orm import Session

from database.connection import get_db
from models.user import User
from services.auth_service import get_current_user
from services.report_service import generate_farm_report, export_report_csv

router = APIRouter(prefix="/reports", tags=["Crop & Irrigation Reports"])


@router.get("/summary")
def get_crop_irrigation_report(
    farm_id: Optional[int] = Query(None),
    plot_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    end_date: Optional[str] = Query(None, description="YYYY-MM-DD"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return generate_farm_report(
        db=db,
        user_id=current_user.id,
        farm_id=farm_id,
        plot_id=plot_id,
        start_date=start_date,
        end_date=end_date,
    )


@router.get("/export")
def export_crop_irrigation_report_csv(
    farm_id: Optional[int] = Query(None),
    plot_id: Optional[int] = Query(None),
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    report = generate_farm_report(
        db=db,
        user_id=current_user.id,
        farm_id=farm_id,
        plot_id=plot_id,
        start_date=start_date,
        end_date=end_date,
    )
    csv_text = export_report_csv(report)
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="crop_irrigation_report.csv"'},
    )
