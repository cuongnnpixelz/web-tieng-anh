$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

$url = 'http://127.0.0.1:3000'
try {
  $envArgs = @()
  if (Test-Path -LiteralPath '.env.local') { $envArgs += '--env-file=.env.local' }
  $configJson = & node @envArgs 'scripts/local-health.mjs' config 2>$null
  if ($LASTEXITCODE -eq 0 -and $configJson) {
    $config = $configJson | ConvertFrom-Json
    if ($config.origin) { $url = $config.origin }
  }
} catch {
  # Fallback to default loopback origin
}

# Neu website da dang chay san thi mo trinh duyet ngay
$alreadyRunning = $false
try {
  $profile = Invoke-RestMethod -Uri ($url + '/api/v1/me') -TimeoutSec 2
  if ($profile.actorId) { $alreadyRunning = $true }
} catch {
  $alreadyRunning = $false
}

if ($alreadyRunning) {
  Write-Host "TOEIC Practice dang chay tai $url. Dang mo trinh duyet..." -ForegroundColor Green
  Start-Process -FilePath $url
  exit 0
}

Write-Host "Dang khoi dong TOEIC Practice..." -ForegroundColor Cyan
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'local.ps1') Start
if ($LASTEXITCODE -ne 0) {
  Write-Host ''
  Write-Host 'Khoi dong khong thanh cong. Nhan phim bat ky de dong cua so...' -ForegroundColor Yellow
  $null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown')
  exit 1
}
