import pandas as pd
import pytest
from app.ml.constants import CLASSES, FEATURES
from app.ml.data_validation import validate_dataframe
from app.ml.synthetic import generate_synthetic_dataset
from app.ml.training import train_and_evaluate


def test_synthetic_is_reproducible_and_labelled():
    a, b = generate_synthetic_dataset(300, seed=1), generate_synthetic_dataset(300, seed=1)
    pd.testing.assert_frame_equal(a, b)
    assert set(a["label"]) == set(CLASSES)
    assert a["is_synthetic"].all()
    assert not a.equals(generate_synthetic_dataset(300, seed=2))


def test_synthetic_classes_overlap_not_trivial():
    df = generate_synthetic_dataset(1500, seed=3)
    # soil moisture alone must NOT separate the classes perfectly
    h = df[df.label == "Healthy"].soil_moisture
    w = df[df.label == "Water Stress"].soil_moisture
    assert h.min() < w.max()


def test_validation_report_counts_bad_rows():
    df = pd.DataFrame({"soil_moisture": [10, 120, None, 40, 40], "temperature": [20, 20, 20, "x", 25],
                       "humidity": [50, 50, 50, 50, 50], "light_intensity": [5, 5, 5, 5, 5],
                       "label": ["Healthy", "Healthy", "Healthy", "Healthy", "Bogus"]})
    clean, rep = validate_dataframe(df, require_label=True)
    assert rep["total_rows"] == 5 and rep["valid_rows"] == 1
    assert rep["out_of_range"]["soil_moisture"] == 1
    assert rep["missing_values"]["soil_moisture"] == 1


def test_validation_missing_columns():
    _, rep = validate_dataframe(pd.DataFrame({"soil_moisture": [1]}))
    assert "temperature" in rep["missing_columns"]


def test_training_produces_real_metrics_and_artifacts(tmp_path):
    df, _ = validate_dataframe(generate_synthetic_dataset(600, seed=5), True)
    meta = train_and_evaluate(df, tmp_path, "synthetic", len(df), True, seed=5)
    assert set(meta["metrics"]["candidates"]) == {"Random Forest", "SVM", "KNN"}
    best = meta["metrics"]["candidates"][meta["algorithm"]]
    assert 0.5 < best["f1_macro"] < 1.0
    assert len(best["confusion_matrix"]["matrix"]) == 3
    cfg = meta["config"]
    assert cfg["train_rows"] + cfg["test_rows"] == len(df)  # disjoint split covers all rows
    assert (tmp_path / "models" / meta["model_version"] / "model.joblib").is_file()
    assert "SYNTHETIC" in meta["disclaimer"]
    # selected model has the highest measured macro-F1
    assert best["f1_macro"] == max(c["f1_macro"] for c in meta["metrics"]["candidates"].values())


def test_training_refuses_tiny_or_single_class_data(tmp_path):
    df = generate_synthetic_dataset(60)
    with pytest.raises(ValueError):
        train_and_evaluate(df, tmp_path, "x", 60, True)
    big = generate_synthetic_dataset(300)
    big["label"] = "Healthy"
    with pytest.raises(ValueError):
        train_and_evaluate(big, tmp_path, "x", 300, True)
