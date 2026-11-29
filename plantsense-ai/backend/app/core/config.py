from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="PLANTSENSE_", env_file=".env", extra="ignore")

    app_name: str = "PlantSense AI"
    version: str = "0.1.0"
    database_url: str = "sqlite:///./plantsense.db"
    artifacts_dir: Path = Path("../ml/artifacts")
    cors_origins: str = "http://localhost:5173"
    max_upload_mb: int = 5
    random_seed: int = 42

    @property
    def cors_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
