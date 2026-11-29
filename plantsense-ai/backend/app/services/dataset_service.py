import io
import json
from pathlib import Path

import pandas as pd

from app.core.errors import AppError
from app.ml.constants import CLASSES, FEATURES
from app.ml.data_validation import validate_dataframe

ALLOWED = {".csv", ".xlsx", ".json"}
MAX_ROWS = 100_000
ALIASES = {
    "soil_moisture": ["soil_moisture", "soil", "moisture", "soilmoisture", "soil_moisture_pct"],
    "temperature": ["temperature", "temp", "temp_c", "temperature_c"],
    "humidity": ["humidity", "hum", "rh", "relative_humidity"],
    "light_intensity": ["light_intensity", "light", "ldr", "lux", "light_level"],
    "label": ["label", "class", "target", "status", "condition"],
}


def parse_upload(filename: str, data: bytes, max_bytes: int) -> pd.DataFrame:
    """Parse by CONTENT, not just extension. Nothing is executed or written under the user's filename."""
    if len(data) == 0:
        raise AppError(422, "EMPTY_FILE", "The uploaded file is empty.")
    if len(data) > max_bytes:
        raise AppError(413, "FILE_TOO_LARGE", f"File exceeds the {max_bytes // (1024 * 1024)} MB limit.")
    ext = Path(filename or "").suffix.lower()
    if ext not in ALLOWED:
        raise AppError(415, "UNSUPPORTED_TYPE", "Only .csv, .xlsx and .json files are supported.")
    try:
        if ext == ".xlsx":
            if not data.startswith(b"PK"):
                raise AppError(422, "BAD_CONTENT", "File content is not a valid XLSX workbook.")
            df = pd.read_excel(io.BytesIO(data), engine="openpyxl")
        elif ext == ".json":
            obj = json.loads(data.decode("utf-8"))
            if isinstance(obj, dict):
                obj = obj.get("records") or obj.get("data") or obj.get("rows")
            if not isinstance(obj, list) or not all(isinstance(x, dict) for x in obj):
                raise AppError(422, "BAD_CONTENT", "JSON must be a list of records (objects).")
            df = pd.DataFrame(obj)
        else:
            if b"\x00" in data[:2048]:
                raise AppError(422, "BAD_CONTENT", "File content does not look like CSV text.")
            df = pd.read_csv(io.BytesIO(data), encoding="utf-8-sig")
    except AppError:
        raise
    except Exception as e:
        raise AppError(422, "PARSE_FAILED", "Could not parse the file as structured sensor data.") from e
    if df.empty or len(df.columns) < 2:
        raise AppError(422, "NO_DATA", "The file has no usable rows or columns.")
    if len(df) > MAX_ROWS:
        raise AppError(413, "TOO_MANY_ROWS", f"At most {MAX_ROWS} rows are supported.")
    df.columns = [str(c).strip() for c in df.columns]
    return df


def suggest_mapping(columns: list[str]) -> dict[str, str | None]:
    norm = {c: c.lower().replace(" ", "_").replace("-", "_") for c in columns}
    out: dict[str, str | None] = {}
    for target, names in ALIASES.items():
        out[target] = next((c for c, n in norm.items() if n in names), None)
    return out


def apply_mapping(raw: pd.DataFrame, mapping: dict[str, str | None]) -> pd.DataFrame:
    missing = [f for f in FEATURES if not mapping.get(f)]
    if missing:
        raise AppError(422, "MAPPING_INCOMPLETE", f"Map a column for: {', '.join(missing)}.")
    cols = {}
    for target, src in mapping.items():
        if src:
            if src not in raw.columns:
                raise AppError(422, "MAPPING_INVALID", f"Column '{src}' does not exist in the file.")
            cols[target] = raw[src]
    return pd.DataFrame(cols)


def clean_mapped(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    clean, report = validate_dataframe(df, require_label=False)
    report["has_labels"] = "label" in df.columns
    if "label" in df.columns and "label" in clean.columns:
        report["unknown_label_values"] = sorted(set(map(str, df["label"].dropna().unique())) - set(CLASSES))
    return clean, report
