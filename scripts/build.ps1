<#
  QuizMaster - build de tous les composants (backend + apps web + board).
  Produit :
    backend/dist         (API NestJS compilee)
    apps/player/dist     (bundle web Expo)
    apps/master/dist     (bundle web Expo)
    build/board          (copie statique du board)

  Usage :
    scripts\build.ps1                 # build complet
    scripts\build.ps1 backend         # un seul : backend|player|master|board
    scripts\build.ps1 -InsecureTls    # contourne l'interception SSL (reseau d'entreprise)
#>
param(
  [ValidateSet('all', 'backend', 'player', 'master', 'board')]
  [string]$Target = 'all',
  [switch]$InsecureTls
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

if ($InsecureTls) {
  $env:NODE_TLS_REJECT_UNAUTHORIZED = '0'
  Write-Host "WARN: NODE_TLS_REJECT_UNAUTHORIZED=0 (verification TLS desactivee)" -ForegroundColor Yellow
}

function Invoke-NpmInstall {
  if (Test-Path package-lock.json) { npm ci } else { npm install }
  if ($LASTEXITCODE -ne 0) { throw "npm install a echoue" }
}

function Build-Backend {
  Write-Host "> Build backend..." -ForegroundColor Cyan
  Set-Location "$Root\backend"
  Invoke-NpmInstall
  npx prisma generate; if ($LASTEXITCODE -ne 0) { throw "prisma generate a echoue" }
  npm run build;       if ($LASTEXITCODE -ne 0) { throw "nest build a echoue" }
  Write-Host "OK backend/dist" -ForegroundColor Green
}

function Build-Expo([string]$App) {
  Write-Host "> Build app $App (web)..." -ForegroundColor Cyan
  Set-Location "$Root\apps\$App"
  Invoke-NpmInstall
  npx expo export --platform web; if ($LASTEXITCODE -ne 0) { throw "expo export ($App) a echoue" }
  Write-Host "OK apps/$App/dist" -ForegroundColor Green
}

function Build-Board {
  Write-Host "> Build board (statique)..." -ForegroundColor Cyan
  $dest = "$Root\build\board"
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  Copy-Item "$Root\apps\board\*" -Include *.html, *.css, *.js -Destination $dest -Force
  Write-Host "OK build/board" -ForegroundColor Green
}

switch ($Target) {
  'all'     { Build-Backend; Build-Expo 'player'; Build-Expo 'master'; Build-Board }
  'backend' { Build-Backend }
  'player'  { Build-Expo 'player' }
  'master'  { Build-Expo 'master' }
  'board'   { Build-Board }
}

Set-Location $Root
Write-Host "BUILD TERMINE ($Target)" -ForegroundColor Green
