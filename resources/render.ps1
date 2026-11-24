<#
    Renders the vector launcher art in this folder to the PNGs Capacitor needs.

    Usage:  powershell -File resources/render.ps1
            npx capacitor-assets generate --android

    Chrome is used as the rasteriser because it is already installed and renders
    the same SVG the app itself uses, so there is no second image toolchain to
    keep in sync.
#>
$ErrorActionPreference = 'Stop'

$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$chrome = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $chrome) {
    throw 'Google Chrome not found - it is used to rasterise the launcher art.'
}

$temp = Join-Path $env:TEMP "charlie-icons-$(Get-Random)"
New-Item -ItemType Directory -Path $temp | Out-Null

function Convert-Png([string]$svgName, [string]$outName, [int]$size) {
    $html = Join-Path $temp "$outName.html"
    $svg = 'file:///' + ((Join-Path $here $svgName) -replace '\\', '/')
    @"
<!doctype html>
<html><head><meta charset="utf-8"><style>
  html, body { margin: 0; padding: 0; overflow: hidden; background: transparent; }
  img { display: block; width: ${size}px; height: ${size}px; }
</style></head>
<body><img src="$svg"></body></html>
"@ | Set-Content -Path $html -Encoding UTF8

    $png = Join-Path $here $outName
    # Chrome prints "N bytes written" on stderr; with Stop that would look like a
    # failure, so stderr is quiet for this call only.
    $ErrorActionPreference = 'SilentlyContinue'
    & $chrome --headless --disable-gpu --no-sandbox --hide-scrollbars `
        --default-background-color=00000000 `
        --user-data-dir="$temp\profile-$outName" `
        --window-size=$size,$size --virtual-time-budget=4000 `
        --screenshot="$png" "file:///$($html -replace '\\', '/')" 2>&1 | Out-Null
    $ErrorActionPreference = 'Stop'

    if (-not (Test-Path $png)) { throw "failed to render $outName" }
    Write-Output ("{0}  {1}x{2}  {3:n0} KB" -f $outName, $size, $size, ((Get-Item $png).Length / 1KB))
}

Convert-Png 'icon-art.svg' 'icon-only.png' 1024
Convert-Png 'splash-art.svg' 'splash.png' 2732
Convert-Png 'splash-art.svg' 'splash-dark.png' 2732

Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue
Write-Output 'Now run:  npx capacitor-assets generate --android'
