<#
  QuizMaster - build des binaires natifs (Android/iOS) via EAS (cloud Expo).

  Prerequis :
    - Un compte Expo (https://expo.dev). Authentification :
        * CI / non-interactif : $env:EXPO_TOKEN = '...' (jeton expo.dev/settings/access-tokens)
        * Local : `npx eas-cli login` une fois
    - Un build iOS necessite un compte Apple Developer (gere par EAS a la 1re execution).

  Usage :
    scripts\eas-build.ps1                                   # both, android, preview (APK)
    scripts\eas-build.ps1 -App player -Platform android -Profile preview
    scripts\eas-build.ps1 -App master -Platform all -Profile production
    scripts\eas-build.ps1 -App both -Platform android -Local # build local (toolchains requis)
#>
param(
  [ValidateSet('player', 'master', 'both')]
  [string]$App = 'both',
  [ValidateSet('android', 'ios', 'all')]
  [string]$Platform = 'android',
  [ValidateSet('development', 'preview', 'production')]
  [string]$Profile = 'preview',
  [switch]$Local
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot

$NonInt = @()
if ($env:EXPO_TOKEN) {
  $NonInt = @('--non-interactive')
  Write-Host "EXPO_TOKEN detecte -> build non-interactif" -ForegroundColor Cyan
} else {
  Write-Host "EXPO_TOKEN absent -> EAS demandera une connexion interactive si besoin" -ForegroundColor Yellow
}
$LocalFlag = @(); if ($Local) { $LocalFlag = @('--local') }

function Build-One([string]$a) {
  Write-Host "> EAS build : app=$a platform=$Platform profile=$Profile $(if($Local){'(local)'})" -ForegroundColor Cyan
  Set-Location "$Root\apps\$a"
  npx eas-cli build --platform $Platform --profile $Profile @NonInt @LocalFlag
  if ($LASTEXITCODE -ne 0) { throw "eas build a echoue pour $a" }
  Write-Host "OK build lance/termine pour $a" -ForegroundColor Green
}

if ($App -eq 'both') { Build-One 'player'; Build-One 'master' } else { Build-One $App }

Set-Location $Root
Write-Host "EAS-BUILD TERMINE. Suivi des builds cloud : https://expo.dev" -ForegroundColor Green
