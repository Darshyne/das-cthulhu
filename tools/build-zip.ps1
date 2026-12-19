# Build dist/das-cthulhu.zip and dist/module.json for a GitHub release: module files at the zip's root, forward
# slashes in entry names (Compress-Archive of Windows PowerShell 5.1 writes backslashes), plus LICENSE.
# Same result as tools/build-zip.py, for a PC without Python.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$root = Split-Path $PSScriptRoot -Parent
$module = Join-Path $root "module"
$dist = Join-Path $root "dist"
New-Item -ItemType Directory -Force $dist | Out-Null
$target = Join-Path $dist "das-cthulhu.zip"
if (Test-Path $target) { Remove-Item $target }
$zip = [System.IO.Compression.ZipFile]::Open($target, "Create")
try {
  Get-ChildItem $module -Recurse -File | Sort-Object FullName | ForEach-Object {
    $name = $_.FullName.Substring($module.Length + 1).Replace("\", "/")
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $name, "Optimal")
  }
  [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, (Join-Path $root "LICENSE"), "LICENSE", "Optimal")
} finally { $zip.Dispose() }
Copy-Item (Join-Path $module "module.json") (Join-Path $dist "module.json") -Force
$version = (Get-Content (Join-Path $module "module.json") -Raw | ConvertFrom-Json).version
"$version $target $((Get-Item $target).Length)"
