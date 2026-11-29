from fastapi import APIRouter, Depends, Request
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.core.errors import AppError
from app.db.session import get_db
from app.models.orm import TrainingRun
from app.schemas.api import TrainRequest
from app.services.training_service import run_training

router = APIRouter(tags=["model"])


def _summary(run: TrainingRun) -> dict:
    m = run.metadata_json
    return {"model_version": run.model_version, "algorithm": run.algorithm, "is_active": run.is_active,
            "trained_at": m["trained_at"], "dataset_source": m["dataset_source"], "dataset_rows": m["dataset_rows"],
            "is_synthetic": run.is_synthetic, "f1_macro": m["metrics"]["candidates"][run.algorithm]["f1_macro"],
            "disclaimer": m["disclaimer"]}


@router.get("/model/status")
def model_status(request: Request, db: Session = Depends(get_db)):
    model = request.app.state.registry.active(db)
    if model is None:
        return {"trained": False, "message": "ML model not trained yet.", "active": None}
    m = model.meta
    return {"trained": True, "active": {k: m[k] for k in ("model_version", "algorithm", "features", "classes",
            "dataset_source", "dataset_rows", "is_synthetic", "trained_at", "config", "disclaimer")}}


@router.post("/model/train", status_code=201)
def train(body: TrainRequest, request: Request, db: Session = Depends(get_db)):
    """Local demo only: unauthenticated. Do not expose this endpoint on a public network."""
    run = run_training(db, request.app.state.settings, request.app.state.registry,
                       body.dataset_id, body.n_synthetic_samples, body.seed)
    return {"summary": _summary(run), "metrics": run.metadata_json["metrics"]}


@router.get("/model/metrics")
def model_metrics(request: Request, db: Session = Depends(get_db)):
    model = request.app.state.registry.active(db)
    if model is None:
        return {"trained": False, "message": "ML model not trained yet."}
    return {"trained": True, "model_version": model.version, "disclaimer": model.meta["disclaimer"],
            "dataset_report": model.meta.get("dataset_report"), "metrics": model.meta["metrics"]}


@router.get("/model/history")
def model_history(db: Session = Depends(get_db)):
    runs = db.scalars(select(TrainingRun).order_by(TrainingRun.id.desc())).all()
    return [_summary(r) for r in runs]
