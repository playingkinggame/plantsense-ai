import io
import uuid
from pathlib import Path

import pandas as pd
from fastapi import APIRouter, Depends, File, Query, Request, UploadFile
from fastapi.responses import Response
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.session import get_db
from app.ml.constants import FEATURES
from app.models.orm import Dataset
from app.schemas.api import Features
from app.services import dataset_service as ds
from app.services import prediction_service as ps

router = APIRouter(prefix="/datasets", tags=["datasets"])


class MappingBody(BaseModel):
    soil_moisture: str
    temperature: str
    humidity: str
    light_intensity: str
    label: str | None = None


def _get(db: Session, dataset_id: int) -> Dataset:
    d = db.get(Dataset, dataset_id)
    if d is None:
        raise AppError(404, "DATASET_NOT_FOUND", "Dataset not found.")
    return d


def _safe_path(request: Request, rel: str) -> Path:
    base = request.app.state.settings.artifacts_dir.resolve()
    p = (base / rel).resolve()
    if base not in p.parents or not p.is_file():
        raise AppError(404, "DATASET_FILE_MISSING", "Dataset file is missing.")
    return p


@router.post("/upload", status_code=201)
async def upload(request: Request, file: UploadFile = File(...), db: Session = Depends(get_db)):
    st = request.app.state.settings
    limit = st.max_upload_mb * 1024 * 1024
    data = await file.read(limit + 1)
    raw = ds.parse_upload(file.filename or "", data, limit)
    d = Dataset(name=Path(file.filename or "upload").name[:120], source="UPLOAD", is_synthetic=False,
                row_count=len(raw), report={})
    db.add(d)
    db.flush()
    rel = f"uploads/raw_{d.id}_{uuid.uuid4().hex[:8]}.csv"  # server-generated name; user filename never used on disk
    p = st.artifacts_dir / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    raw.to_csv(p, index=False)
    d.report = {"raw_path": rel, "status": "AWAITING_MAPPING"}
    db.commit()
    return {"dataset_id": d.id, "rows": len(raw), "columns": list(raw.columns),
            "suggested_mapping": ds.suggest_mapping(list(raw.columns)),
            "preview": raw.head(10).where(raw.head(10).notna(), None).to_dict(orient="records")}


@router.post("/{dataset_id}/mapping")
def confirm_mapping(dataset_id: int, body: MappingBody, request: Request, db: Session = Depends(get_db)):
    d = _get(db, dataset_id)
    if d.source != "UPLOAD" or not d.report or "raw_path" not in d.report:
        raise AppError(409, "NOT_AN_UPLOAD", "Only uploaded datasets can be mapped.")
    raw = pd.read_csv(_safe_path(request, d.report["raw_path"]))
    mapped = ds.apply_mapping(raw, body.model_dump())
    clean, report = ds.clean_mapped(mapped)
    st = request.app.state.settings
    rel = f"uploads/clean_{d.id}.csv"
    clean.to_csv(st.artifacts_dir / rel, index=False)
    report.update({"raw_path": d.report["raw_path"], "mapping": body.model_dump(), "status": "MAPPED"})
    d.report, d.row_count, d.storage_path = report, len(clean), rel
    db.commit()
    return {"dataset_id": d.id, "report": report,
            "can_train": bool(report["has_labels"]) and report["valid_rows"] >= 90,
            "can_analyze": report["valid_rows"] > 0}


@router.get("/{dataset_id}/preview")
def preview(dataset_id: int, request: Request, rows: int = Query(20, ge=1, le=200), db: Session = Depends(get_db)):
    d = _get(db, dataset_id)
    rel = d.storage_path or (d.report or {}).get("raw_path")
    if not rel:
        raise AppError(404, "DATASET_FILE_MISSING", "No file for this dataset.")
    df = pd.read_csv(_safe_path(request, rel), nrows=rows)
    return {"columns": list(df.columns), "rows": df.where(df.notna(), None).to_dict(orient="records")}


@router.get("/{dataset_id}/download")
def download(dataset_id: int, request: Request, db: Session = Depends(get_db)):
    d = _get(db, dataset_id)
    if not d.storage_path:
        raise AppError(409, "NOT_MAPPED", "Confirm the column mapping first.")
    p = _safe_path(request, d.storage_path)
    return Response(p.read_bytes(), media_type="text/csv",
                    headers={"Content-Disposition": f'attachment; filename="cleaned_dataset_{d.id}.csv"'})


@router.post("/{dataset_id}/predict")
def predict_dataset(dataset_id: int, request: Request, format: str = Query("json", pattern="^(json|csv)$"),
                    db: Session = Depends(get_db)):
    """Batch analysis of a mapped dataset with the ACTIVE model. Never invents labels."""
    d = _get(db, dataset_id)
    if not d.storage_path:
        raise AppError(409, "NOT_MAPPED", "Confirm the column mapping first.")
    model = ps.require_model(request.app.state.registry, db)
    df = pd.read_csv(_safe_path(request, d.storage_path))
    rows = [Features(**{f: r[f] for f in FEATURES}) for r in df.to_dict(orient="records")]
    raws = ps.predict_rows(model, rows)
    out = df[FEATURES].copy()
    out["predicted_class"] = [r["predicted_class"] for r in raws]
    out["confidence"] = [None if r["confidence"] is None else round(r["confidence"], 4) for r in raws]
    out["model_version"] = model.version
    if format == "csv":
        buf = io.StringIO()
        out.to_csv(buf, index=False)
        return Response(buf.getvalue(), media_type="text/csv",
                        headers={"Content-Disposition": f'attachment; filename="predictions_{d.id}.csv"'})
    return {"total": len(df), "processed": len(out), "failed": d.report.get("invalid_rows", 0),
            "model_version": model.version, "trained_on_synthetic": bool(model.meta.get("is_synthetic")),
            "probability_note": ps.PROB_NOTE,
            "results": out.head(1000).where(out.head(1000).notna(), None).to_dict(orient="records"),
            "truncated": len(out) > 1000}


@router.get("")
def list_datasets(db: Session = Depends(get_db)):
    from sqlalchemy import select
    return [{"id": d.id, "name": d.name, "source": d.source, "is_synthetic": d.is_synthetic, "row_count": d.row_count,
             "status": (d.report or {}).get("status"), "created_at": d.created_at}
            for d in db.scalars(select(Dataset).order_by(Dataset.id.desc())).all()]


@router.get("/{dataset_id}")
def get_dataset(dataset_id: int, db: Session = Depends(get_db)):
    d = _get(db, dataset_id)
    return {"id": d.id, "name": d.name, "source": d.source, "is_synthetic": d.is_synthetic,
            "row_count": d.row_count, "report": d.report, "created_at": d.created_at}
