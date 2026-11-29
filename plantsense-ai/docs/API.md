# API reference (base `http://localhost:8000/api`; interactive docs at `/docs`)
Errors: `{"error":{"code","message","details"}}`. Validation failures → 422 `VALIDATION_ERROR`. No model → 409 `MODEL_NOT_TRAINED`.

| Method & path | Purpose |
|---|---|
| GET `/health` | liveness + DB check |
| GET `/status` | device state, model state, counts, validation flags |
| POST `/sensors/readings` | ESP32/simulator ingestion (always stores; predicts only if a model exists). Body: `device_id, source(ESP32\|SIMULATION), soil_moisture, temperature, humidity, light_intensity, timestamp?, metadata?` |
| GET `/sensors/latest?source=` | newest reading + its prediction |
| GET `/sensors/history?source&since&until&limit&offset` | paginated history |
| POST `/predict` | single prediction (manual); stores reading + prediction |
| POST `/predict/batch` | `{rows:[...], persist}` → row-level results and errors |
| GET `/predictions` | stored predictions |
| GET `/model/status` · `/model/metrics` · `/model/history` | model info and real evaluation metrics |
| POST `/model/train` | `{dataset_id?}`; omit for a fresh SYNTHETIC demo dataset (unauthenticated: local use only) |
| POST `/datasets/upload` (multipart `file`) | parse CSV/XLSX/JSON; returns preview + suggested mapping |
| POST `/datasets/{id}/mapping` | confirm mapping; returns validation report |
| GET `/datasets` · `/datasets/{id}` · `/datasets/{id}/preview` · `/datasets/{id}/download` | dataset info / cleaned CSV |
| POST `/datasets/{id}/predict?format=json\|csv` | batch analysis with the active model |
| GET `/alerts` · PATCH `/alerts/{id}` | list / acknowledge |
| GET/PUT `/settings` | thresholds, intervals, preferences |

Alert categories: `THRESHOLD` (your limits), `ML_PREDICTION` (model estimate), `HARDWARE`. Identical unacknowledged alerts from one source are de-duplicated for 10 minutes.
