import json
import logging
from pathlib import Path

import joblib
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.orm import TrainingRun

log = logging.getLogger("plantsense.registry")


class LoadedModel:
    def __init__(self, pipeline, meta: dict):
        self.pipeline, self.meta = pipeline, meta

    @property
    def version(self): return self.meta["model_version"]


class ModelRegistry:
    """Loads models only from application-generated artifacts (trusted). Caches by version."""
    def __init__(self, artifacts_dir: Path):
        self.dir = Path(artifacts_dir)
        self._cache: dict[str, LoadedModel] = {}

    def active(self, db: Session) -> LoadedModel | None:
        run = db.scalars(select(TrainingRun).where(TrainingRun.is_active.is_(True))
                         .order_by(TrainingRun.id.desc())).first()
        if run is None:
            return None
        if run.model_version in self._cache:
            return self._cache[run.model_version]
        path = self.dir / "models" / run.model_version / "model.joblib"
        if not path.is_file():
            log.error("Active model artifact missing: %s", path)
            return None
        try:
            model = LoadedModel(joblib.load(path), run.metadata_json)
        except Exception:
            log.exception("Failed to load model %s", run.model_version)
            return None
        self._cache[run.model_version] = model
        return model

    def invalidate(self):
        self._cache.clear()
