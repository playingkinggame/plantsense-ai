from fastapi import APIRouter, Depends, Request
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session
from app.db.session import get_db, utcnow
from app.models.orm import Alert, PredictionRecord, SensorReading
from app.services.alert_service import hardware_alert
from app.services.settings_service import get_settings_model

router = APIRouter(tags=["system"])


def device_status(db: Session) -> dict:
    last = db.scalars(select(SensorReading).where(SensorReading.source == "ESP32")
                      .order_by(SensorReading.received_at.desc())).first()
    if last is None:
        return {"state": "NOT_CONNECTED", "last_seen": None, "device_id": None,
                "note": "No ESP32 has sent data yet."}
    limit = get_settings_model(db).device_offline_after_s
    age = (utcnow() - last.received_at).total_seconds()
    state = "ONLINE" if age <= limit else "OFFLINE"
    if state == "OFFLINE":
        hardware_alert(db, "DEVICE_OFFLINE", f"Device {last.device_id} has sent no data for {round(age)} s "
                       f"(limit {limit} s).", "ESP32", "critical")
    return {"state": state, "last_seen": last.received_at,
            "device_id": last.device_id, "seconds_since_last": round(age)}


@router.get("/health")
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok"}


@router.get("/status")
def status(request: Request, db: Session = Depends(get_db)):
    model = request.app.state.registry.active(db)
    st = request.app.state.settings
    return {
        "app": st.app_name, "version": st.version, "database": "ok",
        "device": device_status(db),
        "model": {"trained": model is not None, "version": model.version if model else None,
                  "algorithm": model.meta["algorithm"] if model else None,
                  "is_synthetic": model.meta.get("is_synthetic") if model else None},
        "counts": {"readings": db.scalar(select(func.count(SensorReading.id))),
                   "predictions": db.scalar(select(func.count(PredictionRecord.id))),
                   "open_alerts": db.scalar(select(func.count(Alert.id)).where(Alert.acknowledged.is_(False)))},
        "validation_status": {"hardware_validated": False, "scientifically_validated": False},
    }
