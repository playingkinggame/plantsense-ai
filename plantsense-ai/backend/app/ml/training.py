import json
import uuid
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import (accuracy_score, classification_report, confusion_matrix,
                             precision_recall_fscore_support)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

from .constants import CLASSES, FEATURES

MIN_ROWS = 90
MIN_PER_CLASS = 20


def build_candidates(seed: int) -> dict[str, Pipeline]:
    # Scaler lives INSIDE the pipeline so it is fitted on training folds only (no leakage).
    return {
        "Random Forest": Pipeline([("clf", RandomForestClassifier(n_estimators=200, random_state=seed, n_jobs=1))]),
        "SVM": Pipeline([("scale", StandardScaler()), ("clf", SVC(kernel="rbf", probability=True, random_state=seed))]),
        "KNN": Pipeline([("scale", StandardScaler()), ("clf", KNeighborsClassifier(n_neighbors=7))]),
    }


def _evaluate(pipe: Pipeline, X_te, y_te) -> dict:
    pred = pipe.predict(X_te)
    p, r, f, s = precision_recall_fscore_support(y_te, pred, labels=CLASSES, average=None, zero_division=0)
    mp, mr, mf, _ = precision_recall_fscore_support(y_te, pred, labels=CLASSES, average="macro", zero_division=0)
    return {
        "accuracy": float(accuracy_score(y_te, pred)),
        "precision_macro": float(mp), "recall_macro": float(mr), "f1_macro": float(mf),
        "per_class": {c: {"precision": float(p[i]), "recall": float(r[i]), "f1": float(f[i]), "support": int(s[i])}
                      for i, c in enumerate(CLASSES)},
        "confusion_matrix": {"labels": CLASSES, "matrix": confusion_matrix(y_te, pred, labels=CLASSES).tolist()},
        "classification_report": classification_report(y_te, pred, labels=CLASSES, zero_division=0),
    }


def train_and_evaluate(df: pd.DataFrame, artifacts_dir: Path, dataset_source: str, dataset_rows: int,
                       is_synthetic: bool, seed: int = 42, test_size: float = 0.25) -> dict:
    """df must be validated: FEATURES + 'label'. Returns metadata dict (also saved to disk)."""
    if len(df) < MIN_ROWS:
        raise ValueError(f"Need at least {MIN_ROWS} valid labelled rows to train (got {len(df)}).")
    counts = df["label"].value_counts()
    short = [c for c in CLASSES if counts.get(c, 0) < MIN_PER_CLASS]
    if short:
        raise ValueError(f"Each class needs at least {MIN_PER_CLASS} rows; too few for: {', '.join(short)}.")

    X, y = df[FEATURES], df["label"]
    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=test_size, stratify=y, random_state=seed)
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=seed)

    results, fitted = {}, {}
    for name, pipe in build_candidates(seed).items():
        cv_scores = cross_val_score(pipe, X_tr, y_tr, cv=cv, scoring="f1_macro")  # CV on TRAIN split only
        pipe.fit(X_tr, y_tr)
        m = _evaluate(pipe, X_te, y_te)
        m["cv_f1_macro_mean"] = float(cv_scores.mean())
        m["cv_f1_macro_std"] = float(cv_scores.std())
        results[name], fitted[name] = m, pipe

    # Selection by MEASURED macro-F1 on the shared held-out test split (ties: worst-class recall, then accuracy).
    best = max(results, key=lambda n: (round(results[n]["f1_macro"], 6),
                                       round(min(v["recall"] for v in results[n]["per_class"].values()), 6),
                                       results[n]["accuracy"]))
    imp = permutation_importance(fitted[best], X_te, y_te, scoring="f1_macro", n_repeats=10, random_state=seed)
    importance = {"method": "permutation importance on held-out test split (macro-F1 drop); not causal",
                  "values": {f: float(v) for f, v in zip(FEATURES, imp.importances_mean)}}

    version = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S") + "-" + uuid.uuid4().hex[:6]
    out = Path(artifacts_dir) / "models" / version
    out.mkdir(parents=True, exist_ok=True)
    joblib.dump(fitted[best], out / "model.joblib")
    meta = {
        "model_version": version, "algorithm": best, "features": FEATURES, "classes": CLASSES,
        "dataset_source": dataset_source, "dataset_rows": int(dataset_rows), "is_synthetic": bool(is_synthetic),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "config": {"seed": seed, "test_size": test_size, "cv_folds": 5, "split": "stratified random",
                   "selection": "max macro-F1 on held-out test split",
                   "train_rows": int(len(X_tr)), "test_rows": int(len(X_te))},
        "train_feature_ranges": {f: [float(X_tr[f].min()), float(X_tr[f].max())] for f in FEATURES},
        "metrics": {"selected": best, "candidates": results, "feature_importance": importance},
        "disclaimer": ("Trained on SYNTHETIC data; metrics describe the software demo only, not real-world accuracy."
                       if is_synthetic else
                       "Metrics are from a random split of one dataset; repeated readings from the same plant "
                       "may inflate scores. Validate on independent real experiments."),
    }
    (out / "metadata.json").write_text(json.dumps(meta, indent=2))
    return meta
