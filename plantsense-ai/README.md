# PlantSense AI — AI-Based Plant Stress Detection Using IoT Sensors
#this is project for my MPD.

A camera-free plant stress detection platform: four environmental sensor features go in, a **locally trained scikit-learn model** classifies the plant as **Healthy / Water Stress / Heat Stress**. No paid or external AI API is used.

> **Honest status.** The software is implemented and tested. The demo dataset and demo model are **synthetic**; their metrics demonstrate the workflow only. The ESP32 firmware is **not tested on real hardware**. Nothing here is scientifically validated until you train and test on real, labelled plant data.

## Problem & objectives
Plant stress is usually noticed only after visible damage. Manual scouting is slow and camera systems are costly. Objectives: (1) sense soil moisture, temperature, humidity and light continuously, (2) classify stress automatically, (3) alert the user, (4) stay low-cost and local.

## Features
- **Mode A – IoT:** ESP32 ingestion endpoint, device status (Not Connected / Online / Offline), live charts, and a separate **SIMULATED DATA** simulator (start/pause/resume/stop, drying soil, rising temperature, sensor disconnection, invalid readings).
- **Mode B – Manual:** single-reading form (validated on client and server) and dataset upload (CSV / XLSX / JSON) → preview → column mapping → validation report → batch analysis → CSV download.
- **ML Laboratory:** trains Random Forest, SVM, KNN; real metrics (accuracy, precision, recall, macro-F1, per-class, confusion matrix), permutation feature importance, training history.
- **Analytics, Alerts, Settings:** stored history with filters and CSV export; threshold / ML / hardware alerts with acknowledgement; configurable thresholds persisted in the database.
- Dark/light theme, responsive layout, empty/error/loading states, offline-backend handling.

## Architecture
```mermaid
flowchart LR
  S[Sensors: soil, DHT22, LDR] --> E[ESP32]
  E -- HTTP JSON --> API[FastAPI]
  UI[React dashboard] <--> API
  SIM[Browser simulator] -- source=SIMULATION --> API
  API --> DB[(SQLite)]
  API --> ML[scikit-learn pipeline - joblib]
  UP[CSV/XLSX/JSON upload] --> API
```
One shared prediction service (`backend/app/services/prediction_service.py`) is used by manual input, uploads and ESP32/simulation readings. The frontend contains **no** classifier.

## Folder structure
```
plantsense-ai/
  backend/app/{api,core,db,models,schemas,services,ml}  backend/tests
  frontend/src/{app,components,features,hooks,layouts,pages,services,types,utils}
  esp32/plantsense_esp32.ino  esp32/secrets.h.example
  ml/{data,scripts,artifacts}   docs/   setup.ps1 run_backend.ps1 run_frontend.ps1 train_model.ps1 run_tests.ps1
```
Generated locally and not committed: `backend/plantsense.db`, `ml/artifacts/*` (models, datasets, uploads).

## Install and run (Windows, PowerShell)
Prerequisites: **Python 3.10+** (3.12 tested) and **Node.js 18+** (22 tested). Both must be on PATH.
```powershell
cd plantsense-ai
Set-ExecutionPolicy -Scope Process Bypass     # allows the .ps1 scripts for this window only
.\setup.ps1          # venv, pip install, npm install, copies .env.example -> .env
.\train_model.ps1    # trains the demo model on SYNTHETIC data
.\run_backend.ps1    # window 1 -> http://localhost:8000  (API docs: /docs)
.\run_frontend.ps1   # window 2 -> http://localhost:5173
```
Open http://localhost:5173. Tests: `.\run_tests.ps1`.
Docker is not required.

## Using the app
- **Manual analysis:** *Manual Analysis → Enter readings*. Without a trained model you will see "ML model not trained yet" (no fake prediction).
- **Upload:** *Manual Analysis → Upload dataset* (or *Dataset Manager*). Map columns → validate → *Analyze* (needs a model) or *Train* (needs a mapped label column, ≥90 valid rows, ≥20 per class). Uploading never trains automatically.
- **Training:** *ML Laboratory → Train models*. Choose the synthetic demo dataset or a mapped uploaded dataset. The best model by **macro-F1 on the held-out test split** becomes active.
- **Simulation:** *IoT Monitoring → Start*. Data is stored with `source=SIMULATION` and labelled everywhere.
- **Label column values must be exactly:** `Healthy`, `Water Stress`, `Heat Stress`. Light intensity is a **relative 0–100 index**, not lux.

## ML notes
Features: `soil_moisture, temperature, humidity, light_intensity`. Scaling lives inside the sklearn pipeline (fit on training data only). Stratified 75/25 split, 5-fold CV on the training part, fixed seeds. Probabilities are model estimates, not calibrated. Random splits can leak between correlated readings from one plant; for real data prefer splitting by plant/session.

## ESP32
See `docs/ESP32_SETUP.md` (wiring table, calibration, setup). **Untested on hardware.**

## API
See `docs/API.md` and the live docs at http://localhost:8000/docs.

## Troubleshooting
- *Scripts are blocked:* run `Set-ExecutionPolicy -Scope Process Bypass` first.
- *Frontend says "Backend not reachable":* start `.\run_backend.ps1`; check `frontend\.env` (`VITE_API_URL`) and CORS (`PLANTSENSE_CORS_ORIGINS` in `backend\.env`).
- *"ML model not trained yet":* run `.\train_model.ps1` or train in the ML Laboratory.
- *Port in use:* change `--port` in `run_backend.ps1` and `VITE_API_URL`.
- *ESP32 cannot reach the PC:* same Wi-Fi network, use the PC's LAN IP, allow port 8000 in Windows Firewall.

## Limitations
Synthetic demo model; no real dataset; hardware untested; training/ingestion endpoints unauthenticated (local use only); SQLite single-user; optional email/SMS not implemented.

## Future improvements
Collect real labelled data (with plant-level splits); calibrate sensors; authentication; email/SMS provider; LoRaWAN; irrigation integration; pH sensor.
