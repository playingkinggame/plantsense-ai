import pandas as pd
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.ml.data_validation import validate_dataframe
from app.ml.synthetic import generate_synthetic_dataset
from app.ml.training import train_and_evaluate
from app.models.orm import Dataset, TrainingRun
from app.services.model_registry import ModelRegistry


def run_training(db: Session, settings: Settings, registry: ModelRegistry,
                 dataset_id: int | None, n_synthetic: int, seed: int) -> TrainingRun:
    if dataset_id is None:
        df = generate_synthetic_dataset(n_synthetic, seed)
        clean, report = validate_dataframe(df, require_label=True)
        ds = Dataset(name=f"Synthetic demo ({n_synthetic} rows, seed {seed})", source="SYNTHETIC",
                     is_synthetic=True, row_count=len(clean), report=report)
        db.add(ds)
        db.flush()
        rel = f"datasets/dataset_{ds.id}.csv"
        path = settings.artifacts_dir / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        clean.to_csv(path, index=False)
        ds.storage_path = rel
    else:
        ds = db.get(Dataset, dataset_id)
        if ds is None or not ds.storage_path:
            raise AppError(404, "DATASET_NOT_FOUND", "Dataset not found.")
        path = (settings.artifacts_dir / ds.storage_path).resolve()
        if settings.artifacts_dir.resolve() not in path.parents or not path.is_file():
            raise AppError(404, "DATASET_FILE_MISSING", "Dataset file is missing.")
        clean, report = validate_dataframe(pd.read_csv(path), require_label=True)
        if report["missing_columns"]:
            raise AppError(422, "DATASET_INVALID", f"Missing columns: {report['missing_columns']}")
    try:
        meta = train_and_evaluate(clean, settings.artifacts_dir, ds.name, len(clean), ds.is_synthetic, seed)
    except ValueError as e:
        db.rollback()
        raise AppError(422, "TRAINING_NOT_POSSIBLE", str(e)) from e
    meta["dataset_report"] = report
    db.execute(update(TrainingRun).values(is_active=False))
    run = TrainingRun(model_version=meta["model_version"], algorithm=meta["algorithm"], dataset_id=ds.id,
                      is_synthetic=ds.is_synthetic, metadata_json=meta, is_active=True)
    db.add(run)
    db.commit()
    registry.invalidate()
    return run
