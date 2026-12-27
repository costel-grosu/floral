param([Parameter(Mandatory=$true)][string]$InputSvg,[Parameter(Mandatory=$true)][string]$OutputPng,[float]$Scale=6.153846)
# Rasterize our line/polygon-only SVG exports for offline visual regression review.
# This does not automate a browser or interact with the desktop.
Add-Type -AssemblyName System.Drawing
[xml]$svg = Get-Content -LiteralPath $InputSvg -Raw -Encoding UTF8
$bounds = $svg.DocumentElement.GetAttribute('viewBox').Split(' ') | ForEach-Object { [float]::Parse($_,[cultureinfo]::InvariantCulture) }
$bitmap = New-Object System.Drawing.Bitmap ([int]($bounds[2]*$scale)),([int]($bounds[3]*$scale))
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.Clear([System.Drawing.ColorTranslator]::FromHtml('#faf8ee'))
$graphics.ScaleTransform($scale,$scale)
$graphics.TranslateTransform(-$bounds[0],-$bounds[1])
foreach ($element in $svg.DocumentElement.ChildNodes) {
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    if ($element.LocalName -eq 'path') {
        $matches = [regex]::Matches($element.GetAttribute('d'),'[ML](-?[\d.]+),(-?[\d.]+)')
        if ($matches.Count -lt 2) { $path.Dispose(); continue }
        $points = New-Object 'System.Drawing.PointF[]' $matches.Count
        for ($i=0; $i -lt $matches.Count; $i++) {
            $points[$i] = New-Object System.Drawing.PointF ([float]::Parse($matches[$i].Groups[1].Value,[cultureinfo]::InvariantCulture)),([float]::Parse($matches[$i].Groups[2].Value,[cultureinfo]::InvariantCulture))
        }
        $path.AddLines($points)
        if ($element.GetAttribute('d').TrimEnd().EndsWith('Z')) { $path.CloseFigure() }
    } elseif ($element.LocalName -eq 'circle') {
        $r = [float]$element.GetAttribute('r')
        $path.AddEllipse(([float]$element.GetAttribute('cx')-$r),([float]$element.GetAttribute('cy')-$r),2*$r,2*$r)
    } else { $path.Dispose(); continue }
    $fill = $element.GetAttribute('fill')
    if ($fill -and $fill -ne 'none') {
        $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($fill))
        $graphics.FillPath($brush,$path)
        $brush.Dispose()
    }
    $stroke = $element.GetAttribute('stroke')
    if ($stroke -and $stroke -ne 'none') {
        $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($stroke)),([float]$element.GetAttribute('stroke-width'))
        $graphics.DrawPath($pen,$path)
        $pen.Dispose()
    }
    $path.Dispose()
}
$bitmap.Save([System.IO.Path]::GetFullPath($OutputPng),[System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bitmap.Dispose()
