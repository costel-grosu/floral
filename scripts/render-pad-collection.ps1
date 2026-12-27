param([string]$Family='')
$ErrorActionPreference='Stop'
Add-Type -Path (Join-Path $PSScriptRoot 'BorderSvgRaster.cs') -ReferencedAssemblies System.Drawing,System.Xml,System.Core
$workspace=Split-Path -Parent $PSScriptRoot
$collection=Join-Path $workspace 'exports/oneplus-pad-2000x2800-lapis-terracotta'
$work=Join-Path $workspace 'tmp/pad-collection'
$manifest=Get-Content -LiteralPath (Join-Path $collection 'manifest.json') -Raw -Encoding UTF8 | ConvertFrom-Json
foreach ($entry in $manifest.entries) {
    if ($Family -and $entry.motif -ne $Family) { continue }
    $timer=[System.Diagnostics.Stopwatch]::StartNew()
    [BorderSvgRaster]::Render((Join-Path $work $entry.svg),(Join-Path $work $entry.raw),$manifest.width,$manifest.height,$manifest.borderPixels)
    [PSCustomObject]@{File=$entry.raw;Seconds=[math]::Round($timer.Elapsed.TotalSeconds,2)} | ConvertTo-Json -Compress
}
