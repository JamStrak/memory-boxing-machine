param(
  [int]$Port = 47831
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Test-Port([int]$Candidate) {
  $listener = Get-NetTCPConnection -LocalPort $Candidate -State Listen -ErrorAction SilentlyContinue
  return $null -ne $listener
}

$selectedPort = $Port
while (Test-Port $selectedPort) {
  $selectedPort += 1
}

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
  $python = Get-Command py -ErrorAction SilentlyContinue
}

if (-not $python) {
  Start-Process (Join-Path $Root "index.html")
  exit 0
}

$args = "-m http.server $selectedPort --bind 127.0.0.1 --directory `"$Root`""
Start-Process -FilePath $python.Source -ArgumentList $args -WorkingDirectory $Root -WindowStyle Hidden
Start-Sleep -Milliseconds 800
Start-Process "http://127.0.0.1:$selectedPort/"
