# AUTOBAZAR — lokal ishga tushirish (Redis + Backend + Admin)
# Foydalanish: PowerShell'da  ./start.ps1
$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot

Write-Host "=== AUTOBAZAR ishga tushmoqda ===" -ForegroundColor Cyan

# 1) Redis (WSL) — ishlayotganini tekshirib, kerak bo'lsa ko'tarish
Write-Host "[1/4] Redis tekshirilmoqda..." -ForegroundColor Yellow
$redisPing = wsl -e bash -c "redis-cli ping 2>/dev/null"
if ($redisPing -ne 'PONG') {
  Write-Host "  Redis ko'tarilmoqda (WSL)..." -ForegroundColor Gray
  wsl -e bash -c "redis-server --daemonize yes --port 6379 2>/dev/null; sleep 1"
  $redisPing = wsl -e bash -c "redis-cli ping 2>/dev/null"
}
if ($redisPing -eq 'PONG') { Write-Host "  Redis: OK" -ForegroundColor Green }
else { Write-Host "  Redis: ISHGA TUSHMADI!" -ForegroundColor Red }

# 2) Postgres (Windows service) tekshirish
Write-Host "[2/4] PostgreSQL tekshirilmoqda..." -ForegroundColor Yellow
$pg = Get-Service postgresql-x64-16 -ErrorAction SilentlyContinue
if ($pg -and $pg.Status -ne 'Running') { Start-Service postgresql-x64-16 }
Write-Host "  Postgres: $($pg.Status)" -ForegroundColor Green

# 3) Backend (dist) — build bo'lmasa quriladi
Write-Host "[3/4] Backend ishga tushmoqda (http://localhost:3000)..." -ForegroundColor Yellow
if (-not (Test-Path "$root\backend\dist\main.js")) {
  Push-Location "$root\backend"; pnpm build; Pop-Location
}
Start-Process pnpm -ArgumentList 'start' -WorkingDirectory "$root\backend" -WindowStyle Minimized

# 4) Admin (dev)
Write-Host "[4/4] Admin ishga tushmoqda (http://localhost:5173)..." -ForegroundColor Yellow
Start-Process pnpm -ArgumentList 'dev' -WorkingDirectory "$root\admin" -WindowStyle Minimized

Start-Sleep -Seconds 6
Write-Host ""
Write-Host "=== TAYYOR ===" -ForegroundColor Cyan
Write-Host "  Admin:   http://localhost:5173  (admin@autobazar.uz / Admin12345!)" -ForegroundColor White
Write-Host "  API:     http://localhost:3000/api/v1" -ForegroundColor White
Write-Host "  Swagger: http://localhost:3000/api/v1/docs" -ForegroundColor White
