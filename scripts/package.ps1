param(
  [string]$OutputDirectory = "dist"
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content -Raw (Join-Path $projectRoot "manifest.json") | ConvertFrom-Json
$releaseDirectory = Join-Path $projectRoot $OutputDirectory
$archiveName = "YummyAnime-Random-Filter-$($manifest.version).zip"
$archivePath = Join-Path $releaseDirectory $archiveName

New-Item -ItemType Directory -Force -Path $releaseDirectory | Out-Null
Remove-Item -LiteralPath $archivePath -Force -ErrorAction SilentlyContinue

$stagingDirectory = Join-Path $releaseDirectory "_package"
Remove-Item -LiteralPath $stagingDirectory -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $stagingDirectory | Out-Null

$files = Get-ChildItem -LiteralPath $projectRoot -Recurse -File | Where-Object {
  $_.FullName -notlike "$releaseDirectory\*" -and
  $_.FullName -notlike "$projectRoot\.git\*" -and
  $_.FullName -notlike "$projectRoot\.playwright-mcp\*" -and
  $_.FullName -notlike "$projectRoot\.agents\*" -and
  $_.FullName -notlike "$projectRoot\.codex\*" -and
  $_.FullName -notlike "$projectRoot\.vscode\*" -and
  $_.FullName -notlike "$projectRoot\.idea\*" -and
  $_.Name -notin @("Thumbs.db", ".DS_Store")
}

foreach ($file in $files) {
  $relativePath = $file.FullName.Substring($projectRoot.Length).TrimStart('\')
  $destination = Join-Path $stagingDirectory $relativePath
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $destination) | Out-Null
  Copy-Item -LiteralPath $file.FullName -Destination $destination
}

Compress-Archive -Path (Join-Path $stagingDirectory '*') -DestinationPath $archivePath -CompressionLevel Optimal
Remove-Item -LiteralPath $stagingDirectory -Recurse -Force
Write-Host "Created $archivePath"
