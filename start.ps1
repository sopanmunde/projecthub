param(
  [switch]$DockerBackend
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $Root

Write-Host "==> Starting ProjectHub (PostgreSQL + FastAPI + Next.js)" -ForegroundColor Cyan

# 1. Ensure .env exists with strong local dev secrets
if (-not (Test-Path ".env")) {
  $bytes1 = New-Object byte[] 32
  $bytes2 = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes1)
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes2)
  $jwtSecret = [System.BitConverter]::ToString($bytes1).Replace("-", "").ToLower()
  $authSecret = [System.BitConverter]::ToString($bytes2).Replace("-", "").ToLower()

  @"
POSTGRES_USER=projecthub
POSTGRES_PASSWORD=projecthub_dev
POSTGRES_DB=projecthub
POSTGRES_PORT=5432
DATABASE_URL=postgresql+psycopg://projecthub:projecthub_dev@localhost:5432/projecthub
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

# 2. Ensure Docker Engine is running
$dockerReady = $false
if (Get-Process -Name "Docker Desktop" -ErrorAction SilentlyContinue) {
  try {
    docker info --format "{{.ServerVersion}}" *> $null
    if ($LASTEXITCODE -eq 0) { $dockerReady = $true }
  } catch {}
}

if (-not $dockerReady) {
  $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  if (Test-Path $dockerDesktop) {
    Write-Host "==> Starting Docker Desktop..." -ForegroundColor Yellow
    Start-Process $dockerDesktop
    for ($i = 0; $i -lt 30; $i++) {
      Start-Sleep -Seconds 2
      try {
        docker info --format "{{.ServerVersion}}" *> $null
        if ($LASTEXITCODE -eq 0) { $dockerReady = $true; break }
      } catch {}
    }
  }
}

if (-not $dockerReady) {
  throw "Docker Engine is not running. Start Docker Desktop and re-run .\start.ps1."
}

# 3. Start PostgreSQL and wait for healthcheck
Write-Host "==> Starting PostgreSQL container..." -ForegroundColor Cyan
docker compose up -d postgres
if ($LASTEXITCODE -ne 0) { throw "Failed to start PostgreSQL container." }

$pgHealthy = $false
for ($i = 0; $i -lt 30; $i++) {
  $health = docker inspect --format "{{.State.Health.Status}}" projecthub-postgres 2>$null
  if ($health -eq "healthy") { $pgHealthy = $true; break }
  Start-Sleep -Seconds 1
}
if (-not $pgHealthy) {
  throw "PostgreSQL did not become healthy in time. Check 'docker compose logs postgres'."
}
Write-Host "    PostgreSQL is healthy on port 5432." -ForegroundColor Green

# 4. Start FastAPI backend (prefer local uv; fallback to Docker if Windows App Control blocks .pyd)
$backendProc = $null
$useDockerBackend = $DockerBackend.IsPresent

if (-not $useDockerBackend) {
  try {
    uv run --directory backend python -c "import fastapi, sqlalchemy, psycopg" *> $null
    if ($LASTEXITCODE -ne 0) { $useDockerBackend = $true }
  } catch {
    $useDockerBackend = $true
  }
}

try {
  if ($useDockerBackend) {
    Write-Host "==> Starting FastAPI backend via Docker Compose (port 8000)..." -ForegroundColor Cyan
    docker compose --profile full up -d --build backend
    if ($LASTEXITCODE -ne 0) { throw "Failed to start FastAPI backend container." }
  } else {
    Write-Host "==> Running Alembic migrations and starting local FastAPI (port 8000)..." -ForegroundColor Cyan
    uv run --directory backend alembic upgrade head
    $backendProc = Start-Process -FilePath "uv" `
      -ArgumentList "run","--directory","backend","uvicorn","app.main:app","--reload","--host","0.0.0.0","--port","8000" `
      -NoNewWindow -PassThru
  }

  # Wait for FastAPI health endpoint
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

  # 5. Start Next.js frontend
  Write-Host "==> Starting Next.js frontend at http://localhost:3000 ..." -ForegroundColor Cyan
  Write-Host "    Demo login password: Password123!" -ForegroundColor DarkGray
  Write-Host "    Accounts: admin@projecthub.edu | principal@projecthub.edu | mentor@projecthub.edu | student@projecthub.edu" -ForegroundColor DarkGray
  bun run dev
}
finally {
  if ($backendProc -and -not $backendProc.HasExited) {
    Write-Host "==> Stopping local FastAPI process..." -ForegroundColor Yellow
    Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
  }
}
