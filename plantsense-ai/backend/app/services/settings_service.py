from sqlalchemy.orm import Session
from app.models.orm import AppSetting
from app.schemas.api import SettingsModel, SettingsUpdate


def get_settings_model(db: Session) -> SettingsModel:
    row = db.get(AppSetting, "app")
    return SettingsModel(**(row.value if row else {}))


def update_settings(db: Session, upd: SettingsUpdate) -> SettingsModel:
    current = get_settings_model(db).model_dump()
    current.update(upd.model_dump(exclude_none=True))
    new = SettingsModel(**current)
    row = db.get(AppSetting, "app")
    if row is None:
        db.add(AppSetting(key="app", value=new.model_dump()))
    else:
        row.value = new.model_dump()
    db.commit()
    return new
