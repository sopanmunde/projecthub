param()

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

$PgService = "postgresql-x64-19"
$PgPort = 5435
$PgBin = "C:\Program Files\PostgreSQL\19\bin"
$PgData = "C:\Program Files\PostgreSQL\19\data"

Write-Host "==> Starting Prakalp (PostgreSQL 19 + FastAPI + Next.js)" -ForegroundColor Cyan

# 1. Ensure .env exists with strong local dev secrets
if (-not (Test-Path ".env")) {
  $bytes1 = New-Object byte[] 32
  $bytes2 = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes1)
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes2)
  $jwtSecret = [System.BitConverter]::ToString($bytes1).Replace("-", "").ToLower()
  $authSecret = [System.BitConverter]::ToString($bytes2).Replace("-", "").ToLower()

  @"
POSTGRES_USER=prakalp
POSTGRES_PASSWORD=prakalp_dev
POSTGRES_DB=prakalp
POSTGRES_PORT=$PgPort
DATABASE_URL=postgresql+psycopg://prakalp:prakalp_dev@localhost:$PgPort/prakalp
JWT_SECRET=$jwtSecret
JWT_ALGORITHM=HS256
JWT_EXPIRE_MINUTES=1440
CORS_ORIGINS=http://localhost:3000
AUTH_SECRET=$authSecret
AUTH_URL=http://localhost:3000
FASTAPI_URL=http://localhost:8000
NEXT_PUBLIC_API_URL=http://localhost:8000
GOOGLE_GENAI_API_KEY=
"@ | Set-Content -Path ".env" -Encoding UTF8
  Write-Host "    Created .env with generated local secrets." -ForegroundColor Green
}

# 1b. Next.js loads .env from its own project root (frontend/)
$frontendDir = Join-Path $Root "frontend"
if (Test-Path $frontendDir) {
  $frontendEnv = Join-Path $frontendDir ".env"
  if ((-not (Test-Path $frontendEnv)) -and (Test-Path ".env")) {
    Copy-Item -LiteralPath ".env" -Destination $frontendEnv
    Write-Host "    Created frontend/.env from root .env." -ForegroundColor Green
  }
}

# 2. Ensure system PostgreSQL 19 is running on port 5435
$pgReady = (Test-NetConnection -ComputerName 127.0.0.1 -Port $PgPort -WarningAction SilentlyContinue).TcpTestSucceeded
if (-not $pgReady) {
  Write-Host "==> Starting PostgreSQL 19..." -ForegroundColor Cyan
  try {
    Start-Service $PgService -ErrorAction Stop
  } catch {
    Write-Host "    Service start needs admin; trying pg_ctl fallback..." -ForegroundColor Yellow
    $pgLog = "$env:TEMP\pg19-manual.log"
    Start-Process -FilePath (Join-Path $PgBin "pg_ctl.exe") `
      -ArgumentList "-D `"$PgData`" -l `"$pgLog`" -w start" -WindowStyle Hidden
  }
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 1
    if ((Test-NetConnection -ComputerName 127.0.0.1 -Port $PgPort -WarningAction SilentlyContinue).TcpTestSucceeded) { $pgReady = $true; break }
  }
}
if (-not $pgReady) {
  throw "PostgreSQL 19 is not reachable on port $PgPort. Start the '$PgService' service (as admin) or run: `"$PgBin\pg_ctl.exe`" -D `"$PgData`" start"
}
Write-Host "    PostgreSQL 19 is healthy on port $PgPort." -ForegroundColor Green

# 3. Run migrations and start FastAPI locally
Write-Host "==> Running Alembic migrations and starting FastAPI (port 8000)..." -ForegroundColor Cyan
uv run --directory backend alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw "Alembic migrations failed." }

$backendProc = Start-Process -FilePath "uv" `
  -ArgumentList "run","--directory","backend","uvicorn","app.main:app","--reload","--host","0.0.0.0","--port","8000" `
  -NoNewWindow -PassThru

try {
  $apiReady = $false
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri "http://localhost:8000/health" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) { $apiReady = $true; break }
    } catch {}
    Start-Sleep -Seconds 1
  }
  if (-not $apiReady) {
    Write-Warning "FastAPI health check did not respond within 30s; continuing to Next.js..."
  } else {
    Write-Host "    FastAPI is healthy at http://localhost:8000" -ForegroundColor Green
  }

  # 4. Start Next.js frontend
  Write-Host "==> Starting Next.js frontend at http://localhost:3000 ..." -ForegroundColor Cyan
  if ($env:AUTO_SEED_DEMO -eq "true") { Write-Host "    Demo login password: Password123!" -ForegroundColor DarkGray }
  if ($env:AUTO_SEED_DEMO -eq "true") { Write-Host "    Accounts: admin@prakalp.edu | principal@prakalp.edu | mentor@prakalp.edu | student@prakalp.edu" -ForegroundColor DarkGray }
  Push-Location (Join-Path $Root "frontend")
  try { bun run dev } finally { Pop-Location }
}
finally {
  if ($backendProc -and -not $backendProc.HasExited) {
    Write-Host "==> Stopping local FastAPI process..." -ForegroundColor Yellow
    Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
  }
}
