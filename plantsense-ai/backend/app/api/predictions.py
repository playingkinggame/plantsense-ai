from fastapi import APIRouter, Depends, Query, Request
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.db.session import get_db, utcnow
from app.models.orm import PredictionRecord, SensorReading
from app.schemas.api import BatchPredictRequest, Features, PredictionOut, PredictionRecordOut, PredictRequest
from app.services import alert_service, prediction_service as ps
from app.services.settings_service import get_settings_model

router = APIRouter(tags=["predict"])


@router.post("/predict", response_model=PredictionOut)
def predict(body: PredictRequest, request: Request, db: Session = Depends(get_db)):
    model = ps.require_model(request.app.state.registry, db)
    f = Features(**body.model_dump(include=set(Features.model_fields)))
    reading = None
    if body.save_reading:
        now = utcnow()
        reading = SensorReading(device_id="manual-entry" if body.source == "MANUAL" else "simulator",
                                source=body.source, recorded_at=now, received_at=now, **f.model_dump())
        db.add(reading)
        db.flush()
    out = ps.predict_and_record(db, model, f, body.source, reading.id if reading else None, commit=False)
    db.commit()
    if reading:
        alert_service.raise_alerts(db, reading, out.predicted_class, get_settings_model(db))
    return out


@router.post("/predict/batch")
def predict_batch(body: BatchPredictRequest, request: Request, db: Session = Depends(get_db)):
    """Row-level results: invalid rows are reported with errors, not silently dropped."""
    model = ps.require_model(request.app.state.registry, db)
    valid, errors = [], []
    for i, row in enumerate(body.rows):
        try:
            valid.append((i, Features(**{k: row.get(k) for k in Features.model_fields})))
        except ValidationError as e:
            errors.append({"row": i, "errors": [{"field": ".".join(map(str, x["loc"])), "message": x["msg"]} for x in e.errors()]})
    results = []
    if valid:
        raws = ps.predict_rows(model, [f for _, f in valid])
        for (i, f), raw in zip(valid, raws):
            results.append({"row": i, **f.model_dump(), **raw})
            if body.persist:
                db.add(PredictionRecord(reading_id=None, source="UPLOAD", **f.model_dump(),
                                        predicted_class=raw["predicted_class"], probabilities=raw["probabilities"],
                                        model_version=model.version))
        if body.persist:
            db.commit()
    return {"total": len(body.rows), "processed": len(results), "failed": len(errors), "model_version": model.version,
            "trained_on_synthetic": bool(model.meta.get("is_synthetic")), "probability_note": ps.PROB_NOTE,
            "results": results, "errors": errors}


@router.get("/predictions", response_model=list[PredictionRecordOut])
def list_predictions(limit: int = Query(50, ge=1, le=500), offset: int = Query(0, ge=0), db: Session = Depends(get_db)):
    return db.scalars(select(PredictionRecord).order_by(PredictionRecord.id.desc()).limit(limit).offset(offset)).all()
