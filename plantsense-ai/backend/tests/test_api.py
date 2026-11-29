import io
import pandas as pd
from tests.conftest import GOOD, make_client


def test_health_and_initial_status(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    s = client.get("/api/status").json()
    assert s["device"]["state"] == "NOT_CONNECTED"
    assert s["model"]["trained"] is False
    assert s["validation_status"] == {"hardware_validated": False, "scientifically_validated": False}


def test_predict_without_model_is_409_not_fabricated(client):
    r = client.post("/api/predict", json=GOOD)
    assert r.status_code == 409 and r.json()["error"]["code"] == "MODEL_NOT_TRAINED"
    assert client.get("/api/model/status").json()["trained"] is False


def test_ingest_stores_reading_without_model(client):
    r = client.post("/api/sensors/readings", json={"device_id": "esp32-01", **GOOD})
    assert r.status_code == 201
    body = r.json()
    assert body["prediction"] is None and body["model_available"] is False
    assert client.get("/api/sensors/history").json()["total"] == 1
    assert client.get("/api/status").json()["device"]["state"] == "ONLINE"


def test_validation_rejects_bad_input(client):
    for bad in [{**GOOD, "soil_moisture": 150}, {**GOOD, "temperature": "hot"}, {**GOOD, "humidity": -1}]:
        r = client.post("/api/sensors/readings", json={"device_id": "d", **bad})
        assert r.status_code == 422 and r.json()["error"]["code"] == "VALIDATION_ERROR"
    missing = {k: v for k, v in GOOD.items() if k != "light_intensity"}
    assert client.post("/api/predict", json=missing).status_code == 422
    assert client.post("/api/sensors/readings", json={"device_id": "bad id!", **GOOD}).status_code == 422
    assert client.get("/api/sensors/history").json()["total"] == 0


def test_train_then_predict_and_record(trained):
    r = trained.post("/api/predict", json=GOOD)
    assert r.status_code == 200
    p = r.json()
    assert p["predicted_class"] in {"Healthy", "Water Stress", "Heat Stress"}
    assert abs(sum(p["probabilities"].values()) - 1) < 1e-6
    assert p["trained_on_synthetic"] is True and any("SYNTHETIC" in w for w in p["warnings"])
    assert trained.get("/api/predictions").json()[0]["predicted_class"] == p["predicted_class"]
    assert trained.get("/api/sensors/history?source=MANUAL").json()["total"] == 1


def test_predict_out_of_training_range_warns(trained):
    p = trained.post("/api/predict", json={**GOOD, "light_intensity": 0, "temperature": -9}).json()
    assert any("outside the range" in w for w in p["warnings"])


def test_batch_row_level_errors(trained):
    rows = [GOOD, {**GOOD, "soil_moisture": 999}, {"soil_moisture": 50}, {**GOOD, "temperature": 40, "humidity": 30}]
    r = trained.post("/api/predict/batch", json={"rows": rows}).json()
    assert (r["total"], r["processed"], r["failed"]) == (4, 2, 2)
    assert {e["row"] for e in r["errors"]} == {1, 2}
    assert [x["row"] for x in r["results"]] == [0, 3]


def test_ingest_with_model_predicts_and_alerts(trained):
    r = trained.post("/api/sensors/readings", json={"device_id": "esp32-01", "soil_moisture": 10, "temperature": 40,
                                                    "humidity": 20, "light_intensity": 90}).json()
    assert r["model_available"] and r["prediction"]["source"] == "ESP32"
    alerts = trained.get("/api/alerts").json()
    cats = {a["category"] for a in alerts}
    codes = {a["code"] for a in alerts}
    assert {"SOIL_MOISTURE_LOW", "TEMPERATURE_HIGH", "HUMIDITY_LOW"} <= codes
    assert "THRESHOLD" in cats
    # duplicate unacknowledged alert within window is not repeated
    n = len(alerts)
    trained.post("/api/sensors/readings", json={"device_id": "esp32-01", "soil_moisture": 10, "temperature": 40,
                                                "humidity": 20, "light_intensity": 90})
    codes_after = [a["code"] for a in trained.get("/api/alerts").json() if a["category"] == "THRESHOLD"]
    assert len(codes_after) == len(set(codes_after))
    # acknowledge
    aid = alerts[0]["id"]
    assert trained.patch(f"/api/alerts/{aid}", json={"acknowledged": True}).json()["acknowledged"] is True
    assert trained.get("/api/alerts?acknowledged=false").json() != alerts
    assert trained.patch("/api/alerts/99999", json={"acknowledged": True}).status_code == 404


def test_simulation_source_is_recorded(client):
    client.post("/api/sensors/readings", json={"device_id": "sim", "source": "SIMULATION", **GOOD})
    assert client.get("/api/sensors/history?source=SIMULATION").json()["total"] == 1
    assert client.get("/api/status").json()["device"]["state"] == "NOT_CONNECTED"  # sim never counts as hardware


def test_history_filters_and_pagination(client):
    for i in range(5):
        client.post("/api/sensors/readings", json={"device_id": "d", **GOOD, "timestamp": f"2026-01-0{i+1}T00:00:00Z"})
    h = client.get("/api/sensors/history?limit=2&offset=1").json()
    assert h["total"] == 5 and len(h["items"]) == 2
    assert client.get("/api/sensors/history?since=2026-01-04T00:00:00Z").json()["total"] == 2
    assert client.get("/api/sensors/history?limit=0").status_code == 422
    assert client.get("/api/sensors/latest").json()["reading"]["recorded_at"].startswith("2026-01-05")


def test_persistence_across_restart(tmp_path):
    c1, _ = make_client(tmp_path)
    c1.post("/api/model/train", json={"n_synthetic_samples": 300})
    c1.post("/api/sensors/readings", json={"device_id": "d", **GOOD})
    version = c1.get("/api/model/status").json()["active"]["model_version"]
    c2, _ = make_client(tmp_path)  # fresh app + registry, same DB/artifacts
    assert c2.get("/api/sensors/history").json()["total"] == 1
    assert c2.get("/api/model/status").json()["active"]["model_version"] == version
    assert c2.post("/api/predict", json=GOOD).status_code == 200


def test_settings_persist_and_validate(tmp_path):
    c1, _ = make_client(tmp_path)
    assert c1.put("/api/settings", json={"temperature_high": 33.5, "theme": "dark"}).json()["temperature_high"] == 33.5
    assert c1.put("/api/settings", json={"soil_moisture_low": 500}).status_code == 422
    c2, _ = make_client(tmp_path)
    s = c2.get("/api/settings").json()
    assert s["temperature_high"] == 33.5 and s["theme"] == "dark" and s["soil_moisture_low"] == 30


def test_model_metrics_and_history(trained):
    m = trained.get("/api/model/metrics").json()
    assert m["trained"] and set(m["metrics"]["candidates"]) == {"Random Forest", "SVM", "KNN"}
    assert m["metrics"]["feature_importance"]["method"].startswith("permutation")
    trained.post("/api/model/train", json={"n_synthetic_samples": 300})
    hist = trained.get("/api/model/history").json()
    assert len(hist) == 2 and sum(h["is_active"] for h in hist) == 1


# ---------- dataset upload workflow ----------
def _csv(df): return ("data.csv", io.BytesIO(df.to_csv(index=False).encode()), "text/csv")


def _labelled_df(n=300):
    from app.ml.synthetic import generate_synthetic_dataset
    d = generate_synthetic_dataset(n).drop(columns="is_synthetic")
    return d.rename(columns={"soil_moisture": "Soil", "temperature": "Temp", "humidity": "RH",
                             "light_intensity": "LDR", "label": "Condition"})


def test_upload_map_train_predict_download(client):
    up = client.post("/api/datasets/upload", files={"file": _csv(_labelled_df())})
    assert up.status_code == 201
    j = up.json()
    assert j["suggested_mapping"]["soil_moisture"] == "Soil" and j["suggested_mapping"]["label"] == "Condition"
    assert len(j["preview"]) == 10
    did = j["dataset_id"]
    m = client.post(f"/api/datasets/{did}/mapping", json={**j["suggested_mapping"]}).json()
    assert m["can_train"] and m["report"]["valid_rows"] == 300
    assert client.post(f"/api/datasets/{did}/predict").status_code == 409  # no model yet
    t = client.post("/api/model/train", json={"dataset_id": did})
    assert t.status_code == 201 and t.json()["summary"]["is_synthetic"] is False
    p = client.post(f"/api/datasets/{did}/predict").json()
    assert p["processed"] == 300
    csv = client.post(f"/api/datasets/{did}/predict?format=csv")
    assert csv.headers["content-type"].startswith("text/csv") and "predicted_class" in csv.text
    dl = client.get(f"/api/datasets/{did}/download")
    assert list(pd.read_csv(io.StringIO(dl.text)).columns)[:4] == ["soil_moisture", "temperature", "humidity", "light_intensity"]


def test_upload_without_labels_cannot_train(client):
    df = _labelled_df().drop(columns="Condition")
    j = client.post("/api/datasets/upload", files={"file": _csv(df)}).json()
    m = client.post(f"/api/datasets/{j['dataset_id']}/mapping", json={**{k: v for k, v in j["suggested_mapping"].items() if v}}).json()
    assert m["can_train"] is False and m["can_analyze"] is True
    r = client.post("/api/model/train", json={"dataset_id": j["dataset_id"]})
    assert r.status_code == 422


def test_upload_reports_invalid_rows(client):
    df = _labelled_df(120)
    df.loc[0, "Soil"] = 500
    df["Temp"] = df["Temp"].astype(object)
    df.loc[1, "Temp"] = "abc"
    j = client.post("/api/datasets/upload", files={"file": _csv(df)}).json()
    m = client.post(f"/api/datasets/{j['dataset_id']}/mapping", json=j["suggested_mapping"]).json()
    assert m["report"]["invalid_rows"] == 2 and m["report"]["valid_rows"] == 118


def test_upload_safety(tmp_path):
    c, s = make_client(tmp_path, max_upload_mb=1)
    assert c.post("/api/datasets/upload", files={"file": ("a.exe", io.BytesIO(b"MZ..."), "x")}).status_code == 415
    assert c.post("/api/datasets/upload", files={"file": ("a.csv", io.BytesIO(b""), "x")}).status_code == 422
    assert c.post("/api/datasets/upload", files={"file": ("a.xlsx", io.BytesIO(b"not a zip"), "x")}).status_code == 422
    assert c.post("/api/datasets/upload", files={"file": ("a.csv", io.BytesIO(b"a,b\n" + b"1,2\n" * 400000), "x")}).status_code == 413
    assert c.post("/api/datasets/upload", files={"file": ("a.json", io.BytesIO(b'{"x": 1}'), "x")}).status_code == 422
    assert c.post("/api/datasets/upload", files={"file": ("a.csv", io.BytesIO(b"\x00\x01\x02\x03,\x00"), "x")}).status_code == 422
    # path traversal in filename never reaches disk
    ok = c.post("/api/datasets/upload", files={"file": ("../../evil.csv", io.BytesIO(b"soil,temp\n1,2\n"), "x")})
    assert ok.status_code == 201
    files = [p.name for p in (s.artifacts_dir / "uploads").iterdir()]
    assert all(n.startswith("raw_") for n in files)
    assert not (tmp_path.parent / "evil.csv").exists()


def test_json_and_xlsx_upload(client):
    df = _labelled_df(100)
    j = client.post("/api/datasets/upload", files={"file": ("d.json", io.BytesIO(df.to_json(orient="records").encode()), "x")})
    assert j.status_code == 201 and j.json()["rows"] == 100
    buf = io.BytesIO()
    df.to_excel(buf, index=False)
    buf.seek(0)
    x = client.post("/api/datasets/upload", files={"file": ("d.xlsx", buf, "x")})
    assert x.status_code == 201 and x.json()["rows"] == 100


def test_mapping_errors(client):
    j = client.post("/api/datasets/upload", files={"file": _csv(_labelled_df(100))}).json()
    bad = {**j["suggested_mapping"], "soil_moisture": "NoSuchColumn"}
    assert client.post(f"/api/datasets/{j['dataset_id']}/mapping", json=bad).status_code == 422
    assert client.get("/api/datasets/9999").status_code == 404
    assert client.get(f"/api/datasets/{j['dataset_id']}/download").status_code == 409


def test_invalid_reading_creates_hardware_alert(client):
    r = client.post("/api/sensors/readings", json={"device_id": "esp32-01", **GOOD, "temperature": 999})
    assert r.status_code == 422
    alerts = client.get("/api/alerts?category=HARDWARE").json()
    assert [a["code"] for a in alerts] == ["INVALID_READING"]
    client.post("/api/sensors/readings", json={"device_id": "esp32-01", **GOOD, "temperature": 999})
    assert len(client.get("/api/alerts?category=HARDWARE").json()) == 1  # de-duplicated


def test_device_offline_creates_hardware_alert(tmp_path):
    c, _ = make_client(tmp_path)
    c.put("/api/settings", json={"device_offline_after_s": 10})
    c.post("/api/sensors/readings", json={"device_id": "esp32-01", **GOOD, "timestamp": "2026-01-01T00:00:00Z"})
    from datetime import datetime, timedelta, timezone
    from app.models.orm import SensorReading
    with c.app.state.session_factory() as db:  # age the reading so the device looks silent
        r = db.query(SensorReading).first()
        r.received_at = datetime.now(timezone.utc) - timedelta(minutes=5)
        db.commit()
    assert c.get("/api/status").json()["device"]["state"] == "OFFLINE"
    codes = [a["code"] for a in c.get("/api/alerts?category=HARDWARE").json()]
    assert codes == ["DEVICE_OFFLINE"]
