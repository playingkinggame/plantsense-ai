from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.errors import AppError
from app.db.session import get_db
from app.models.orm import Alert
from app.schemas.api import AlertOut, AlertPatch, SettingsModel, SettingsUpdate
from app.services.settings_service import get_settings_model, update_settings

router = APIRouter(tags=["alerts", "settings"])


@router.get("/alerts", response_model=list[AlertOut])
def list_alerts(acknowledged: bool | None = None, category: str | None = None,
                limit: int = Query(50, ge=1, le=500), offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    q = select(Alert)
    if acknowledged is not None:
        q = q.where(Alert.acknowledged.is_(acknowledged))
    if category:
        q = q.where(Alert.category == category)
    return db.scalars(q.order_by(Alert.id.desc()).limit(limit).offset(offset)).all()


@router.patch("/alerts/{alert_id}", response_model=AlertOut)
def patch_alert(alert_id: int, body: AlertPatch, db: Session = Depends(get_db)):
    a = db.get(Alert, alert_id)
    if a is None:
        raise AppError(404, "ALERT_NOT_FOUND", "Alert not found.")
    a.acknowledged = body.acknowledged
    db.commit()
    return a


@router.get("/settings", response_model=SettingsModel)
def read_settings(db: Session = Depends(get_db)):
    return get_settings_model(db)


@router.put("/settings", response_model=SettingsModel)
def write_settings(body: SettingsUpdate, db: Session = Depends(get_db)):
    return update_settings(db, body)
