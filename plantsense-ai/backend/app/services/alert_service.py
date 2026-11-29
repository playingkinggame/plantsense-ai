from datetime import timedelta
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.db.session import utcnow
from app.models.orm import Alert, SensorReading
from app.schemas.api import SettingsModel

DEDUPE_MINUTES = 10


def _candidates(r: SensorReading, predicted: str | None, s: SettingsModel):
    if r.soil_moisture < s.soil_moisture_low:
        yield ("THRESHOLD", "SOIL_MOISTURE_LOW", "warning",
               f"Soil moisture {r.soil_moisture:.1f}% is below the configured limit of {s.soil_moisture_low:.0f}%.")
    if r.temperature > s.temperature_high:
        yield ("THRESHOLD", "TEMPERATURE_HIGH", "warning",
               f"Temperature {r.temperature:.1f}°C is above the configured limit of {s.temperature_high:.0f}°C.")
    if r.humidity < s.humidity_low:
        yield ("THRESHOLD", "HUMIDITY_LOW", "info",
               f"Humidity {r.humidity:.1f}% is below the configured limit of {s.humidity_low:.0f}%.")
    if predicted == "Water Stress":
        yield ("ML_PREDICTION", "ML_WATER_STRESS", "warning", "Model suggests potential water stress (a prediction, not a measurement).")
    if predicted == "Heat Stress":
        yield ("ML_PREDICTION", "ML_HEAT_STRESS", "warning", "Model suggests potential heat stress (a prediction, not a measurement).")


def raise_alerts(db: Session, reading: SensorReading, predicted: str | None, s: SettingsModel) -> int:
    """Creates alerts, skipping an identical unacknowledged alert from the same source in the last 10 min."""
    since = utcnow() - timedelta(minutes=DEDUPE_MINUTES)
    created = 0
    for cat, code, sev, msg in _candidates(reading, predicted, s):
        dup = db.scalars(select(Alert.id).where(Alert.code == code, Alert.source == reading.source,
                                                Alert.acknowledged.is_(False), Alert.created_at >= since)).first()
        if dup:
            continue
        db.add(Alert(category=cat, code=code, severity=sev, message=msg, source=reading.source, reading_id=reading.id))
        created += 1
    db.commit()
    return created


def _open_recent(db: Session, code: str, source: str) -> bool:
    since = utcnow() - timedelta(minutes=DEDUPE_MINUTES)
    return db.scalars(select(Alert.id).where(Alert.code == code, Alert.source == source, Alert.acknowledged.is_(False),
                                             Alert.created_at >= since)).first() is not None


def hardware_alert(db: Session, code: str, message: str, source: str = "ESP32", severity: str = "warning") -> bool:
    """HARDWARE-category alert (device offline / invalid readings). De-duplicated like other alerts."""
    if _open_recent(db, code, source):
        return False
    db.add(Alert(category="HARDWARE", code=code, severity=severity, message=message, source=source))
    db.commit()
    return True
