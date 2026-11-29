# One-time setup (PowerShell). Run from the plantsense-ai folder:  .\setup.ps1
$ErrorActionPreference = "Stop"
Write-Host "== Backend ==" -ForegroundColor Green
Set-Location "$PSScriptRoot\backend"
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
Write-Host "== Frontend ==" -ForegroundColor Green
Set-Location "$PSScriptRoot\frontend"
npm install
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }
Write-Host "Setup finished. Next: .\train_model.ps1, then .\run_backend.ps1 and .\run_frontend.ps1 (two windows)." -ForegroundColor Green
