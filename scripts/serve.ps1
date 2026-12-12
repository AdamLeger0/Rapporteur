param(
  [int]$Port = 4173,
  [switch]$NoOpen
)

$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $rootDir 'dist'
$portableDir = Join-Path $rootDir 'dist-portable'

if (Test-Path (Join-Path $distDir 'index.html')) {
  $serveDir = $distDir
} elseif (Test-Path (Join-Path $portableDir 'index.html')) {
  $serveDir = $portableDir
} else {
  Write-Error 'Neither dist/index.html nor dist-portable/index.html was found. Run "npm run build" first.'
  exit 1
}

$mimeTypes = @{
  '.html'        = 'text/html; charset=utf-8'
  '.js'          = 'application/javascript; charset=utf-8'
  '.mjs'         = 'application/javascript; charset=utf-8'
  '.css'         = 'text/css; charset=utf-8'
  '.svg'         = 'image/svg+xml'
  '.png'         = 'image/png'
  '.jpg'         = 'image/jpeg'
  '.ico'         = 'image/x-icon'
  '.json'        = 'application/json; charset=utf-8'
  '.webmanifest' = 'application/manifest+json; charset=utf-8'
}

$listener = $null
$boundPort = $Port
for ($p = $Port; $p -le ($Port + 30); $p++) {
  $candidate = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $p)
  try {
    $candidate.Start()
    $listener = $candidate
    $boundPort = $p
    break
  } catch {
    try { $candidate.Stop() } catch {}
  }
}

if (-not $listener) {
  Write-Error "Unable to bind any port from $Port to $($Port + 30)."
  exit 1
}

$localUrl = "http://localhost:$boundPort/"
Write-Host ''
Write-Host '==================================================' -ForegroundColor Cyan
Write-Host '  RAPPORTEUR - MUN Committee Console (PowerShell)' -ForegroundColor Cyan
Write-Host '==================================================' -ForegroundColor Cyan
Write-Host "  Local:   $localUrl"
Write-Host "  Serving: $serveDir"
Write-Host '  Close this window or press Ctrl+C to stop.'
Write-Host '==================================================' -ForegroundColor Cyan
Write-Host ''

if (-not $NoOpen) {
  Start-Process $localUrl
}

$serveDirFull = [System.IO.Path]::GetFullPath($serveDir)

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $client.ReceiveTimeout = 5000
      $client.SendTimeout = 10000
      $stream = $client.GetStream()
      $reader = New-Object System.IO.StreamReader($stream, [System.Text.Encoding]::ASCII, $false, 4096, $true)
      $requestLine = $reader.ReadLine()
      if ([string]::IsNullOrEmpty($requestLine)) {
        continue
      }

      while ($true) {
        $line = $reader.ReadLine()
        if ([string]::IsNullOrEmpty($line)) { break }
      }

      $parts = $requestLine.Split(' ')
      $method = if ($parts.Length -gt 0) { $parts[0].ToUpperInvariant() } else { 'GET' }
      $rawTarget = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
      $qIdx = $rawTarget.IndexOf('?')
      if ($qIdx -ge 0) { $rawTarget = $rawTarget.Substring(0, $qIdx) }

      $reqPath = [System.Uri]::UnescapeDataString($rawTarget)
      if ([string]::IsNullOrEmpty($reqPath) -or $reqPath -eq '/') { $reqPath = '/index.html' }

      $rel = $reqPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $target = [System.IO.Path]::GetFullPath((Join-Path $serveDirFull $rel))

      if (-not $target.StartsWith($serveDirFull, [System.StringComparison]::OrdinalIgnoreCase)) {
        $forbidden = [System.Text.Encoding]::ASCII.GetBytes("HTTP/1.1 403 Forbidden`r`nContent-Length: 9`r`nConnection: close`r`n`r`nForbidden")
        $stream.Write($forbidden, 0, $forbidden.Length)
        $stream.Flush()
        continue
      }

      if (-not (Test-Path $target -PathType Leaf)) {
        $target = Join-Path $serveDirFull 'index.html'
      }

      $ext = [System.IO.Path]::GetExtension($target).ToLowerInvariant()
      $mime = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
      $bytes = [System.IO.File]::ReadAllBytes($target)

      $headerStr = "HTTP/1.1 200 OK`r`nContent-Type: $mime`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
      $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($headerStr)
      $stream.Write($headerBytes, 0, $headerBytes.Length)
      if ($method -ne 'HEAD') {
        $stream.Write($bytes, 0, $bytes.Length)
      }
      $stream.Flush()
    } catch {
      # Ignore client disconnect
    } finally {
      try { $client.Close() } catch {}
    }
  }
} finally {
  if ($listener) {
    $listener.Stop()
  }
}
