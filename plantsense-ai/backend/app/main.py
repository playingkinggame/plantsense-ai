import logging
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import alerts_settings, datasets, model_routes, predictions, sensors, system
from app.core.config import Settings, get_settings
from app.core.errors import install_handlers
from app.db.session import Base, make_engine, make_session_factory
from app.models import orm  # noqa: F401  (register tables)
from app.services.model_registry import ModelRegistry

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    Path(settings.artifacts_dir).mkdir(parents=True, exist_ok=True)
    engine = make_engine(settings.database_url)
    Base.metadata.create_all(engine)

    app = FastAPI(title=settings.app_name, version=settings.version,
                  description="PlantSense AI backend. Predictions come from a locally trained scikit-learn model; "
                              "no external AI APIs are used.")
    app.state.settings = settings
    app.state.engine = engine
    app.state.session_factory = make_session_factory(engine)
    app.state.registry = ModelRegistry(settings.artifacts_dir)

    app.add_middleware(CORSMiddleware, allow_origins=settings.cors_list, allow_methods=["*"], allow_headers=["*"])
    install_handlers(app)
    for r in (system.router, sensors.router, predictions.router, model_routes.router, datasets.router, alerts_settings.router):
        app.include_router(r, prefix="/api")
    return app


app = create_app()
