$ErrorActionPreference = 'Stop'

$rootDir = Split-Path -Parent $PSScriptRoot
$portableHtml = Join-Path $rootDir 'dist-portable\index.html'
$manifestFile = Join-Path $rootDir 'public\manifest.webmanifest'
$iconFile = Join-Path $rootDir 'public\icon.svg'
$swFile = Join-Path $rootDir 'public\sw.js'
$sourceCs = Join-Path $rootDir 'launcher\RapporteurLauncher.cs'
$outDir = Join-Path $rootDir 'dist-exe'
$outExe = Join-Path $outDir 'Rapporteur.exe'

if (-not (Test-Path $portableHtml)) {
  Write-Error "Missing $portableHtml. Run 'npm run build:portable' first."
  exit 1
}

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

$cscArgs = @(
  '/nologo',
  '/optimize+',
  '/target:exe',
  "/out:$outExe",
  '/r:System.dll',
  "/resource:$portableHtml,index.html",
  "/resource:$manifestFile,manifest.webmanifest",
  "/resource:$iconFile,icon.svg",
  "/resource:$swFile,sw.js",
  $sourceCs
)

& $csc @cscArgs
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

$sizeKb = [Math]::Round((Get-Item $outExe).Length / 1KB, 1)
Write-Host "Built standalone executable: $outExe ($sizeKb KB)" -ForegroundColor Green
