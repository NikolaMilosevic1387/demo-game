# Launch YUGO RUN: BEOGRAD local dev server
$port = 8080
Write-Host "Starting YUGO RUN: BEOGRAD at http://localhost:$port ..." -ForegroundColor Yellow
Start-Process "http://localhost:$port"
python -m http.server $port
