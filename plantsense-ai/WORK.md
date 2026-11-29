# WORK.md — project log and honest status

## Initial status
No existing code, no hardware, no real dataset, no trained model. Everything was built from scratch.

## Legend
`[x]` implemented and tested · `[~]` implemented, limited · `[S]` simulated only · `[ ]` not done · **HW** = needs real hardware · **SCI** = needs scientific validation

## Checklist
### Backend / database
- [x] FastAPI app factory, config via env, CORS, structured errors, logging
- [x] SQLite + SQLAlchemy tables: readings, predictions, datasets, training runs, alerts, settings; UTC timestamps; indexes
- [x] Endpoints: health, status, sensors (ingest/latest/history), predict, predict/batch, predictions, model (status/train/metrics/history), datasets (upload/mapping/preview/download/predict), alerts, settings
- [x] Data persists across restarts (tested)
- [x] Alerts: threshold, ML-prediction, hardware (device offline, invalid reading); de-duplication; acknowledgement
- [ ] Authentication (training/ingestion endpoints are open: local demo only)
- [ ] Email/SMS delivery (settings toggles exist; nothing is sent)
### Data
- [x] Reproducible synthetic generator (rules documented in `ml/synthetic.py`, overlap + label noise, `is_synthetic` flag)
- [x] CSV / XLSX / JSON upload with content checks, size limit, safe server-generated filenames, column mapping, validation report
- [x] Batch prediction + CSV download; no labels are invented
### ML
- [x] Random Forest, SVM, KNN; scaling inside pipeline; stratified split; 5-fold CV on training part; seeds
- [x] Accuracy, precision, recall, macro-F1, per-class, confusion matrix, permutation importance (labelled as such)
- [x] Model selected by measured macro-F1; saved with metadata via joblib; missing-model state handled
- [ ] Grouped / time-aware split (needs plant or session ids in real data) — **SCI**
- [ ] Probability calibration
### Frontend
- [x] Landing page, responsive layout, dark/light theme, routing, reusable UI kit
- [x] Overview, IoT Monitoring, Manual Analysis, Dataset Manager, ML Laboratory, Historical Analytics, Alerts, Settings, About
- [x] Typed API layer; loading / empty / error / offline states; confirmation before training
- [S] IoT simulator (continuous values, scenarios, pause/resume, disconnection, invalid reading) — labelled SIMULATED everywhere
- [~] Accessibility: labels, roles, focus ring, reduced-motion; **no formal audit (axe/screen-reader) was run**
- [~] Visual polish: designed by code only; **not reviewed in a real browser by me** (see below)
### Hardware
- [~] ESP32 firmware, wiring, calibration guide written — **HW: UNTESTED**
- [ ] Wiring verified, calibration measured, long-run stability — **HW**
### Science
- [ ] Real labelled plant data, independent validation, real-world accuracy — **SCI**

## Testing actually performed
- Backend: `pytest` — **27 passed** (validation, dataset processing, ML training, model loading, predictions, uploads incl. unsafe files, persistence across restart, settings, alerts, hardware alerts).
- Frontend: `vitest` — **6 passed** (field validation, manual form errors, prediction display, not-trained state, reset, offline handling). `tsc --noEmit` clean; `vite build` succeeds.
- Live check: backend started with uvicorn and exercised with curl (health, predict-without-model 409, train, ingest + prediction); CORS preflight verified for `http://localhost:5173`.
- **Not done:** no browser/E2E run of the React UI against the running backend, no visual/screenshot review, no Windows run of the `.ps1` scripts (developed and tested on Linux), no hardware test.

## Technical decisions
- `light_intensity` is a relative 0–100 index (not lux) so the feature means the same for the ESP32, forms and uploads.
- Simulator runs in the browser but only generates values; **all prediction happens in the backend**.
- Model files are loaded only from app-generated artifacts via joblib (trusted); uploads are parsed in memory and re-saved under server-generated names.
- Synthetic classes deliberately overlap (and 3 % label noise) so demo metrics are not trivially perfect.

## Known limitations
Synthetic demo model only; random split can overstate accuracy on correlated readings; unauthenticated local endpoints; single-user SQLite; DHT22/ADC/soil readings need calibration.

## Next steps
1. Run the app on Windows (`setup.ps1` → `train_model.ps1` → run both servers) and click through every page; report any UI bug.
2. Build the prototype, calibrate sensors, verify with a reference thermometer / soil weighing.
3. Run controlled stress experiments, log labelled data with plant/session ids, upload it, retrain with a grouped split.
4. Add authentication before any network exposure.
