from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field
from app.ml.constants import BOUNDS

Source = Literal["MANUAL", "ESP32", "SIMULATION", "UPLOAD"]


class Features(BaseModel):
    soil_moisture: float = Field(ge=BOUNDS["soil_moisture"][0], le=BOUNDS["soil_moisture"][1], description="%")
    temperature: float = Field(ge=BOUNDS["temperature"][0], le=BOUNDS["temperature"][1], description="°C")
    humidity: float = Field(ge=BOUNDS["humidity"][0], le=BOUNDS["humidity"][1], description="% RH")
    light_intensity: float = Field(ge=BOUNDS["light_intensity"][0], le=BOUNDS["light_intensity"][1],
                                   description="relative light index, 0-100 (not lux)")


class PredictRequest(Features):
    source: Literal["MANUAL", "SIMULATION"] = "MANUAL"
    save_reading: bool = True


class BatchPredictRequest(BaseModel):
    rows: list[dict[str, Any]] = Field(min_length=1, max_length=5000)
    persist: bool = False


class SensorReadingIn(Features):
    device_id: str = Field(min_length=1, max_length=64, pattern=r"^[A-Za-z0-9_\-:.]+$")
    source: Literal["ESP32", "SIMULATION"] = "ESP32"
    timestamp: datetime | None = None
    metadata: dict[str, Any] | None = None


class PredictionOut(BaseModel):
    predicted_class: str
    probabilities: dict[str, float] | None
    confidence: float | None
    probability_note: str | None
    model_version: str
    model_algorithm: str
    trained_on_synthetic: bool
    interpretation: str
    warnings: list[str]
    input: Features
    timestamp: datetime
    source: str


class ReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    device_id: str
    source: str
    soil_moisture: float
    temperature: float
    humidity: float
    light_intensity: float
    recorded_at: datetime
    received_at: datetime


class PredictionRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    reading_id: int | None
    source: str
    predicted_class: str
    probabilities: dict[str, float] | None
    model_version: str
    created_at: datetime


class IngestResponse(BaseModel):
    reading: ReadingOut
    prediction: PredictionOut | None
    model_available: bool
    alerts_created: int


class HistoryResponse(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[ReadingOut]


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    category: str
    code: str
    severity: str
    message: str
    source: str
    reading_id: int | None
    acknowledged: bool
    created_at: datetime


class AlertPatch(BaseModel):
    acknowledged: bool


class TrainRequest(BaseModel):
    dataset_id: int | None = Field(default=None, description="Omit to use a freshly generated SYNTHETIC demo dataset")
    n_synthetic_samples: int = Field(default=1500, ge=90, le=20000)
    seed: int = 42


class SettingsModel(BaseModel):
    soil_moisture_low: float = Field(default=30, ge=0, le=100)
    temperature_high: float = Field(default=35, ge=-10, le=60)
    humidity_low: float = Field(default=35, ge=0, le=100)
    refresh_interval_s: int = Field(default=5, ge=1, le=3600)
    device_offline_after_s: int = Field(default=120, ge=10, le=86400)
    theme: Literal["light", "dark", "system"] = "system"
    email_notifications: bool = False
    sms_notifications: bool = False


class SettingsUpdate(BaseModel):
    soil_moisture_low: float | None = Field(default=None, ge=0, le=100)
    temperature_high: float | None = Field(default=None, ge=-10, le=60)
    humidity_low: float | None = Field(default=None, ge=0, le=100)
    refresh_interval_s: int | None = Field(default=None, ge=1, le=3600)
    device_offline_after_s: int | None = Field(default=None, ge=10, le=86400)
    theme: Literal["light", "dark", "system"] | None = None
    email_notifications: bool | None = None
    sms_notifications: bool | None = None
