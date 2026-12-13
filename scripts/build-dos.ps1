$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$dosDir = Join-Path $rootDir 'dos'
$outDir = Join-Path $rootDir 'dist-exe'
$outExe = Join-Path $outDir 'Rapporteur-DOS.exe'
$oldExe = Join-Path $outDir 'Rapporteur-DOS.old.exe'

$cscCandidates = @(
  'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe',
  'C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe'
)
$csc = $cscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $csc) {
  Write-Error 'Could not locate .NET Framework csc.exe compiler.'
  exit 1
}

New-Item -ItemType Directory -Force -Path $outDir | Out-Null

if (Test-Path $oldExe) {
  Remove-Item -Force $oldExe -ErrorAction SilentlyContinue
}
if (Test-Path $outExe) {
  try {
    Remove-Item -Force $outExe -ErrorAction Stop
  } catch {
    # If Rapporteur-DOS.exe is currently running, rename it out of the way on NTFS
    Rename-Item -Path $outExe -NewName 'Rapporteur-DOS.old.exe' -Force -ErrorAction SilentlyContinue
  }
}

$sources = Get-ChildItem -Path $dosDir -Filter '*.cs' | ForEach-Object { $_.FullName }
if (-not $sources -or $sources.Count -eq 0) {
  Write-Error "No C# source files found in $dosDir."
  exit 1
}

$cscArgs = @(
  '/nologo',
  '/optimize+',
  '/target:exe',
  "/out:$outExe",
  '/r:System.dll',
  '/r:System.Web.Extensions.dll'
) + $sources

& $csc @cscArgs
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$sizeKb = [Math]::Round((Get-Item $outExe).Length / 1KB, 1)
Write-Host "Built DOS Terminal executable: $outExe ($sizeKb KB)" -ForegroundColor Green
