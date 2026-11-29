import pandas as pd
from .constants import BOUNDS, CLASSES, FEATURES


def validate_dataframe(df: pd.DataFrame, require_label: bool = False) -> tuple[pd.DataFrame, dict]:
    """Return (clean_df, report). Nothing is dropped silently: removed rows are counted.
    Only impossible / non-numeric / missing rows are removed; unusual-but-possible ones are kept."""
    report = {"total_rows": int(len(df)), "missing_columns": [], "invalid_rows": 0, "duplicate_rows": 0,
              "missing_values": {}, "out_of_range": {}, "class_distribution": {}, "valid_rows": 0}
    cols = FEATURES + (["label"] if require_label else [])
    missing = [c for c in cols if c not in df.columns]
    if missing:
        report["missing_columns"] = missing
        return df.iloc[0:0], report
    work = df.copy()
    for f in FEATURES:
        work[f] = pd.to_numeric(work[f], errors="coerce")
    report["missing_values"] = {f: int(work[f].isna().sum()) for f in FEATURES}
    bad = work[FEATURES].isna().any(axis=1)
    for f, (lo, hi) in BOUNDS.items():
        oob = (work[f] < lo) | (work[f] > hi)
        report["out_of_range"][f] = int(oob.sum())
        bad = bad | oob
    if "label" in work.columns:
        bad = bad | ~work["label"].isin(CLASSES)
    report["invalid_rows"] = int(bad.sum())
    clean = work[~bad]
    key = FEATURES + (["label"] if "label" in clean.columns else [])
    report["duplicate_rows"] = int(clean.duplicated(subset=key).sum())  # reported, not removed
    report["valid_rows"] = int(len(clean))
    if "label" in clean.columns:
        report["class_distribution"] = {c: int((clean["label"] == c).sum()) for c in CLASSES}
    return clean.reset_index(drop=True), report
