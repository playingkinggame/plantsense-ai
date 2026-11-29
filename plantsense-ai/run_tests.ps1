Write-Host "== Backend tests ==" -ForegroundColor Green
Set-Location "$PSScriptRoot\backend"
& .\.venv\Scripts\python.exe -m pytest -q
Write-Host "== Frontend tests ==" -ForegroundColor Green
Set-Location "$PSScriptRoot\frontend"
npm test
