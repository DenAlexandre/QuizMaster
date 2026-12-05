<#
  QuizMaster - deploiement de la stack (PostgreSQL + backend) via Docker Compose.
  Les migrations Prisma sont appliquees automatiquement au demarrage du backend
  (voir la commande du service `backend` dans docker-compose.yml).

  Usage :
    scripts\deploy.ps1                # build + up + attente sante
    scripts\deploy.ps1 -Seed          # idem puis insere les questions d'exemple
    scripts\deploy.ps1 down           # arrete la stack
    scripts\deploy.ps1 logs           # suit les logs du backend
    scripts\deploy.ps1 seed           # (re)lance uniquement le seed
#>
param(
  [ValidateSet('up', 'down', 'logs', 'seed')]
  [string]$Action = 'up',
  [switch]$Seed
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

# Choisit `docker compose` (v2) ou `docker-compose` (v1).
docker compose version *> $null
if ($?) { $Dc = @('docker', 'compose') } else { $Dc = @('docker-compose') }
function Dc { & $Dc[0] $Dc[1..($Dc.Length - 1)] @args }

if ($env:QM_SEED -eq '1') { $Seed = $true }

function Wait-Healthy {
  Write-Host "Attente du backend (http://localhost:3000/health)..." -ForegroundColor Cyan
  $ProgressPreference = 'SilentlyContinue'
  for ($i = 0; $i -lt 30; $i++) {
    try {
      Invoke-WebRequest 'http://localhost:3000/health' -UseBasicParsing -TimeoutSec 2 *> $null
      Write-Host "OK Backend operationnel" -ForegroundColor Green
      return
    } catch { Start-Sleep -Seconds 2 }
  }
  Write-Host "ERREUR: le backend n'a pas repondu a temps. Logs :" -ForegroundColor Red
  Dc logs --tail=40 backend
  exit 1
}

function Invoke-Seed {
  Write-Host "Seed des donnees d'exemple..." -ForegroundColor Cyan
  Dc exec -T backend npm run seed
}

switch ($Action) {
  'up' {
    Write-Host "Build + demarrage de la stack..." -ForegroundColor Cyan
    Dc up -d --build
    if ($LASTEXITCODE -ne 0) { throw "docker compose up a echoue" }
    Wait-Healthy
    if ($Seed) { Invoke-Seed }
    Write-Host "DEPLOYE. API: http://localhost:3000  -  BDD: localhost:5432" -ForegroundColor Green
  }
  'down' {
    Write-Host "Arret de la stack..." -ForegroundColor Cyan
    Dc down
  }
  'logs' { Dc logs -f backend }
  'seed' { Invoke-Seed }
}
