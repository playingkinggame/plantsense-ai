# Trains the demo model on SYNTHETIC data (needed before predictions work).
Set-Location "$PSScriptRoot\backend"
& .\.venv\Scripts\python.exe -m app.cli train
