"""ONE prediction path used by manual input, uploaded rows and ESP32/simulation readings."""
from datetime import datetime
import pandas as pd
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.session import utcnow
from app.ml.constants import FEATURES
from app.models.orm import PredictionRecord
from app.schemas.api import Features, PredictionOut
from app.services.model_registry import LoadedModel, ModelRegistry

INTERPRETATION = {
    "Healthy": "The readings resemble conditions the model associates with a healthy plant.",
    "Water Stress": "The readings resemble conditions the model associates with water stress (e.g. dry soil). "
                    "Check the soil and plant directly before changing irrigation.",
    "Heat Stress": "The readings resemble conditions the model associates with heat stress (e.g. high temperature, "
                   "low humidity). Check the plant directly and consider shading or ventilation.",
}
PROB_NOTE = "Model-estimated probabilities; not necessarily calibrated."


def require_model(registry: ModelRegistry, db: Session) -> LoadedModel:
    model = registry.active(db)
    if model is None:
        raise AppError(409, "MODEL_NOT_TRAINED", "ML model not trained yet. Train a model in the ML Laboratory first.")
    return model


def _warnings(model: LoadedModel, f: Features) -> list[str]:
    w = []
    for name, (lo, hi) in model.meta.get("train_feature_ranges", {}).items():
        v = getattr(f, name)
        if v < lo or v > hi:
            w.append(f"{name}={v} is outside the range seen in training ({lo:.1f}–{hi:.1f}); treat the result with caution.")
    if model.meta.get("is_synthetic"):
        w.append("Model was trained on SYNTHETIC demo data; this is a software demonstration, not a validated diagnosis.")
    return w


def predict_rows(model: LoadedModel, rows: list[Features]) -> list[dict]:
    df = pd.DataFrame([r.model_dump() for r in rows])[FEATURES]
    pipe = model.pipeline
    labels = pipe.predict(df)
    proba = pipe.predict_proba(df) if hasattr(pipe, "predict_proba") else None
    out = []
    for i, lab in enumerate(labels):
        probs = {c: float(p) for c, p in zip(pipe.classes_, proba[i])} if proba is not None else None
        out.append({"predicted_class": str(lab), "probabilities": probs,
                    "confidence": max(probs.values()) if probs else None})
    return out


def build_output(model: LoadedModel, f: Features, raw: dict, source: str, ts: datetime) -> PredictionOut:
    return PredictionOut(
        predicted_class=raw["predicted_class"], probabilities=raw["probabilities"], confidence=raw["confidence"],
        probability_note=PROB_NOTE if raw["probabilities"] else None, model_version=model.version,
        model_algorithm=model.meta["algorithm"], trained_on_synthetic=bool(model.meta.get("is_synthetic")),
        interpretation=INTERPRETATION[raw["predicted_class"]], warnings=_warnings(model, f),
        input=f, timestamp=ts, source=source)


def predict_and_record(db: Session, model: LoadedModel, f: Features, source: str,
                       reading_id: int | None = None, commit: bool = True) -> PredictionOut:
    raw = predict_rows(model, [f])[0]
    ts = utcnow()
    db.add(PredictionRecord(reading_id=reading_id, source=source, **f.model_dump(),
                            predicted_class=raw["predicted_class"], probabilities=raw["probabilities"],
                            model_version=model.version, created_at=ts))
    if commit:
        db.commit()
    return build_output(model, f, raw, source, ts)
