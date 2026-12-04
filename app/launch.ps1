# Silky Studio launcher: starts the editor server (hidden), opens the editor in its own app window,
# and stops the server again when that window is closed (only if THIS launcher started it).
param([int]$Port = 5180, [switch]$Test)
$ErrorActionPreference = 'Stop'
$pilot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)   # ...\longform\pilot
$url   = "http://127.0.0.1:$Port"
$data  = Join-Path $env:LOCALAPPDATA 'SilkyStudio'
New-Item -ItemType Directory -Force $data | Out-Null
$log   = Join-Path $data 'server.log'

function Test-Up { try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 $url).StatusCode -eq 200 } catch { $false } }
function Show-Error([string]$m) { Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.MessageBox]::Show($m, 'Silky Studio', 'OK', 'Error') }

$server = $null
if (-not (Test-Up)) {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Show-Error 'Node.js was not found. Install Node.js, then start Silky Studio again.'; exit 1 }
  $server = Start-Process -FilePath 'cmd.exe' -ArgumentList "/c npm run editor -- --port $Port --strictPort > `"$log`" 2>&1" -WorkingDirectory $pilot -WindowStyle Hidden -PassThru
  $t0 = Get-Date
  while (-not (Test-Up)) {
    if ($server.HasExited -or ((Get-Date) - $t0).TotalSeconds -gt 90) {
      Show-Error "The editor server did not start.`nLog: $log"; if (-not $server.HasExited) { taskkill /PID $server.Id /T /F | Out-Null }; exit 1 }
    Start-Sleep -Milliseconds 400
  }
}
if ($Test) { 'server up'; if ($server) { taskkill /PID $server.Id /T /F | Out-Null; 'server stopped' }; exit 0 }

$browser = @("$env:ProgramFiles (x86)\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
             "$env:ProgramFiles\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $browser) { Start-Process $url; exit 0 }   # no Edge/Chrome: normal browser tab, server keeps running

$profile = Join-Path $data 'window-profile'   # own profile => own process, so we can tell when the window is closed
$app = Start-Process -FilePath $browser -ArgumentList "--app=$url", "--user-data-dir=`"$profile`"", '--window-size=1600,940', '--no-first-run', '--no-default-browser-check', '--disable-features=Translate' -PassThru
$app.WaitForExit()
if ($server) { Start-Sleep -Seconds 1; taskkill /PID $server.Id /T /F | Out-Null }   # stop the server we started
