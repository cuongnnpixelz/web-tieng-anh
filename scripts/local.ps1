param(
  [Parameter(Mandatory, Position=0)]
  [ValidateSet('Setup','Start','Stop','Health','Backup')]
  [string]$Action,
  [Parameter(Position=1)][string]$Destination,
  [switch]$NoBrowser,
  [switch]$UseRunningServices,
  [switch]$StopDatabase
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$stateDir = Join-Path $root '.local-run'
$stateFile = Join-Path $stateDir 'processes.json'
$cliVersion = 'supabase@3.5.0'
$projectId = 'toeic-practice-local'

function Invoke-Checked([string]$Program, [string[]]$Arguments, [string]$Message) {
  & $Program @Arguments
  if ($LASTEXITCODE -ne 0) { throw $Message }
}
function Assert-Node {
  if (!(Get-Command node -ErrorAction SilentlyContinue) -or (node -p "process.versions.node.split('.')[0]") -ne '24') {
    throw 'Install Node.js 24 and reopen this window.'
  }
}
function Assert-Npm {
  if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue) -or ((npm.cmd --version) -split '\.')[0] -ne '11') {
    throw 'Install npm 11 and reopen this window.'
  }
}
function Read-ProcessState {
  if (Test-Path -LiteralPath $stateFile) {
    Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
  }
}
function Find-Process($Entry) {
  $candidate = Get-Process -Id $Entry.pid -ErrorAction SilentlyContinue
  if ($candidate -and $candidate.ProcessName -eq 'node' -and $candidate.StartTime.ToUniversalTime().Ticks.ToString() -eq $Entry.started) {
    return $candidate
  }
}
function Stop-RecordedProcesses($Entries) {
  foreach ($entry in $Entries) {
    $candidate = Find-Process $entry
    if ($candidate) { Stop-Process -InputObject $candidate }
  }
}
function Start-Node([string]$Name, [string[]]$Arguments) {
  $process = Start-Process -FilePath (Get-Command node).Source -ArgumentList $Arguments -WorkingDirectory $root -WindowStyle Hidden -PassThru `
    -RedirectStandardOutput (Join-Path $stateDir "$Name.log") -RedirectStandardError (Join-Path $stateDir "$Name.error.log")
  return @{ pid = $process.Id; started = $process.StartTime.ToUniversalTime().Ticks.ToString() }
}

$lock = $null
$startedSupabase = $false
try {
  if ($Action -in @('Setup','Start','Stop')) {
    New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
    $lock = [IO.File]::Open((Join-Path $stateDir 'operation.lock'), 'OpenOrCreate', 'ReadWrite', 'None')
  }
  if ($Action -eq 'Stop') {
    Stop-RecordedProcesses (Read-ProcessState)
    if (Test-Path -LiteralPath $stateFile) { Remove-Item -LiteralPath $stateFile }
    if ($StopDatabase) {
      Assert-Npm
      & npm.cmd exec --yes "--package=$cliVersion" -- supabase stop --project-id $projectId *> $null
      if ($LASTEXITCODE -ne 0) { throw "Could not stop local Supabase project $projectId." }
    }
    Write-Host 'Website and worker stop complete. Supabase is stopped only with -StopDatabase.'
    return
  }
  Assert-Node
  $envArgs = @()
  if (Test-Path -LiteralPath '.env.local') { $envArgs += '--env-file=.env.local' }
  if ($Action -eq 'Backup') {
    if (!$Destination) { throw 'Usage: backup.bat "D:\TOEIC-BACKUPS\reading-date"' }
    Invoke-Checked 'node' ($envArgs + @('scripts/personal-backup.mjs','backup',$Destination)) 'Backup failed. Check the local PostgreSQL settings and backup folder.'
    return
  }
  if ($Action -eq 'Setup') {
    Assert-Npm
    if (Read-ProcessState | Where-Object { Find-Process $_ }) { throw 'Run stop.bat before setup.' }
    if (!(Test-Path -LiteralPath '.env.local')) {
      $template = Get-Content -LiteralPath '.env.example' -Raw
      $secret = node -p "require('node:crypto').randomBytes(32).toString('hex')"
      if ($LASTEXITCODE -ne 0 -or $secret -notmatch '^[a-f0-9]{64}$') { throw 'Could not generate the CSRF secret.' }
      [IO.File]::WriteAllText((Join-Path $root '.env.local'), ($template -replace '(?m)^CSRF_SECRET=\s*$', "CSRF_SECRET=$secret"))
      Write-Host 'Created .env.local. Configure the local database and media as described in START_HERE.md.'
    }
    Invoke-Checked 'npm.cmd' @('ci','--strict-peer-deps') 'Dependency installation failed.'
    Invoke-Checked 'npm.cmd' @('run','build') 'Production build failed.'
    return
  }
  if (!(Test-Path -LiteralPath 'node_modules/next/dist/bin/next')) { throw 'Run setup.bat first.' }
  $config = & node @envArgs 'scripts/local-health.mjs' config
  if ($LASTEXITCODE -ne 0) { throw 'Complete the settings in START_HERE.md.' }
  $config = $config | ConvertFrom-Json
  if ($Action -eq 'Health') {
    Invoke-Checked 'node' ($envArgs + @('scripts/local-health.mjs','site')) 'Local readiness check failed.'
    Write-Host "PostgreSQL and the personal workspace responding at $($config.origin)."
    return
  }

  $previous = @(Read-ProcessState | Where-Object { Find-Process $_ })
  if ($previous.Count) { throw 'A recorded project process is active. Use health-check.bat or stop.bat.' }
  $listener = Get-NetTCPConnection -LocalPort ([int]$config.port) -State Listen -ErrorAction SilentlyContinue
  if ($listener) { throw "Port $($config.port) is already in use. The other process was left running." }
  & node @envArgs 'scripts/local-health.mjs' services *> $null
  if ($LASTEXITCODE -ne 0 -and !$UseRunningServices -and $config.autoStartSupabase) {
    Assert-Npm
    & npm.cmd exec --yes "--package=$cliVersion" -- supabase status *> $null
    if ($LASTEXITCODE -ne 0) {
      $runtime = Get-Command docker,podman -ErrorAction SilentlyContinue
      if (!$runtime) { throw 'Install and start Docker Desktop or Podman for Supabase local.' }
      & npm.cmd run db:start *> $null
      if ($LASTEXITCODE -ne 0) { throw 'Could not start Supabase local. Check the container runtime and run npm.cmd run db:start for diagnostics.' }
      $startedSupabase = $true
    }
  }
  Invoke-Checked 'node' ($envArgs + @('scripts/local-health.mjs','services')) 'Service readiness failed.'
  if (!(Test-Path -LiteralPath '.next/BUILD_ID')) {
    Assert-Npm
    Invoke-Checked 'npm.cmd' @('run','build') 'Production build failed.'
  }
  $started = @()
  try {
    $started += Start-Node 'website' ($envArgs + @('node_modules/next/dist/bin/next','start','--hostname',$config.host,'--port',$config.port))
    $ready = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
      if (!(Find-Process $started[0])) { break }
      try {
        $profile = Invoke-RestMethod -Uri ($config.origin + '/api/v1/me') -TimeoutSec 2
        if ($profile.actorId) { $ready = $true; break }
      } catch { Start-Sleep -Milliseconds 500 }
    }
    if (!$ready) { throw 'Personal workspace readiness failed. Check the local database and .local-run/website.error.log.' }
    Invoke-Checked 'node' ($envArgs + @('scripts/local-health.mjs','site')) 'Local readiness check failed.'
    if ($config.worker) {
      $started += Start-Node 'worker' ($envArgs + @('scripts/reading-expiry-worker.mjs'))
      Start-Sleep -Milliseconds 500
      if (!(Find-Process $started[-1])) { throw 'Worker failed. See .local-run/worker.error.log.' }
    }
    ConvertTo-Json -InputObject @($started) | Set-Content -LiteralPath $stateFile -Encoding UTF8
  } catch {
    Stop-RecordedProcesses $started
    throw
  }
  $startedSupabase = $false
  Write-Host "Website ready at $($config.origin)"
  if (!$NoBrowser) { Start-Process -FilePath $config.origin }
} catch {
  Write-Host $_.Exception.Message -ForegroundColor Red
  if ($startedSupabase) {
    & npm.cmd exec --yes "--package=$cliVersion" -- supabase stop --project-id $projectId *> $null
    if ($LASTEXITCODE -ne 0) { Write-Host 'Check the running Supabase stack. Automatic stop after startup failure did not succeed.' -ForegroundColor Red }
  }
  exit 1
} finally {
  if ($lock) { $lock.Dispose() }
}
