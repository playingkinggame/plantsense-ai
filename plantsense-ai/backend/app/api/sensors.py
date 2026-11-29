from datetime import datetime
from fastapi import APIRouter, Depends, Query, Request
from sqlalchemy import func, select
from sqlalchemy.orm import Session
from app.db.session import get_db, utcnow
from app.models.orm import PredictionRecord, SensorReading
from app.schemas.api import (Features, HistoryResponse, IngestResponse, PredictionRecordOut, ReadingOut,
                             SensorReadingIn)
from app.services import alert_service, prediction_service as ps
from app.services.settings_service import get_settings_model

router = APIRouter(prefix="/sensors", tags=["sensors"])


@router.post("/readings", response_model=IngestResponse, status_code=201)
def ingest(body: SensorReadingIn, request: Request, db: Session = Depends(get_db)):
    """Used by the ESP32 (and the simulator). The reading is ALWAYS stored; a prediction only exists if a model is trained."""
    now = utcnow()
    reading = SensorReading(device_id=body.device_id, source=body.source, recorded_at=body.timestamp or now,
                            received_at=now, extra=body.metadata, **Features(**body.model_dump()).model_dump())
    db.add(reading)
    db.flush()
    model = request.app.state.registry.active(db)
    pred = ps.predict_and_record(db, model, Features(**body.model_dump()), body.source, reading.id,
                                 commit=False) if model else None
    db.commit()
    n = alert_service.raise_alerts(db, reading, pred.predicted_class if pred else None, get_settings_model(db))
    return IngestResponse(reading=ReadingOut.model_validate(reading), prediction=pred,
                          model_available=model is not None, alerts_created=n)


@router.get("/latest")
def latest(source: str | None = Query(None, pattern="^(MANUAL|ESP32|SIMULATION|UPLOAD)$"), db: Session = Depends(get_db)):
    q = select(SensorReading).order_by(SensorReading.recorded_at.desc(), SensorReading.id.desc())
    if source:
        q = q.where(SensorReading.source == source)
    r = db.scalars(q).first()
    if r is None:
        return {"reading": None, "prediction": None}
    p = db.scalars(select(PredictionRecord).where(PredictionRecord.reading_id == r.id)
                   .order_by(PredictionRecord.id.desc())).first()
    return {"reading": ReadingOut.model_validate(r),
            "prediction": PredictionRecordOut.model_validate(p) if p else None}


@router.get("/history", response_model=HistoryResponse)
def history(source: str | None = Query(None, pattern="^(MANUAL|ESP32|SIMULATION|UPLOAD)$"),
            since: datetime | None = None, until: datetime | None = None,
            limit: int = Query(100, ge=1, le=1000), offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    q = select(SensorReading)
    if source:
        q = q.where(SensorReading.source == source)
    if since:
        q = q.where(SensorReading.recorded_at >= since)
    if until:
        q = q.where(SensorReading.recorded_at <= until)
    total = db.scalar(select(func.count()).select_from(q.subquery()))
    items = db.scalars(q.order_by(SensorReading.recorded_at.desc(), SensorReading.id.desc())
                       .limit(limit).offset(offset)).all()
    return HistoryResponse(total=total, limit=limit, offset=offset, items=[ReadingOut.model_validate(i) for i in items])
