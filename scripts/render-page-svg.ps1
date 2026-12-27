param(
    [Parameter(Mandatory=$true)][string]$InputSvg,
    [Parameter(Mandatory=$true)][string]$OutputPng,
    [float]$Scale=1.5
)
# Offline review of the manuscript's flat SVG exports. GDI uses local fonts;
# this is not browser automation or a substitute for browser typography checks.
Add-Type -AssemblyName System.Drawing
$culture = [cultureinfo]::InvariantCulture
function Number([string]$value, [float]$fallback=0) {
    if ([string]::IsNullOrWhiteSpace($value)) { return $fallback }
    return [float]::Parse($value,$culture)
}
function HtmlColor([string]$value) {
    return [System.Drawing.ColorTranslator]::FromHtml($value)
}
function FontFamily([string]$names) {
    foreach ($name in $names.Split(',')) {
        $candidate = $name.Trim().Trim([char]34,[char]39)
        if ($candidate -eq 'serif') { return [System.Drawing.FontFamily]::GenericSerif }
        try { return [System.Drawing.FontFamily]::new($candidate) } catch { }
    }
    return [System.Drawing.FontFamily]::GenericSerif
}
[xml]$svg = Get-Content -LiteralPath $InputSvg -Raw -Encoding UTF8
$bounds = $svg.DocumentElement.GetAttribute('viewBox').Split(' ') | ForEach-Object { Number $_ }
if ($bounds.Count -ne 4 -or $bounds[2] -le 0 -or $bounds[3] -le 0 -or $Scale -le 0) { throw 'A positive SVG viewBox and scale are required.' }
$bitmap = [System.Drawing.Bitmap]::new([int][math]::Ceiling($bounds[2]*$Scale),[int][math]::Ceiling($bounds[3]*$Scale))
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)
$graphics.PageUnit = [System.Drawing.GraphicsUnit]::Pixel
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$graphics.Clear((HtmlColor '#faf8ee'))
$graphics.ScaleTransform($Scale,$Scale)
$graphics.TranslateTransform(-$bounds[0],-$bounds[1])
$textCount=0
try {
    foreach ($element in $svg.DocumentElement.SelectNodes(".//*[local-name()='path' or local-name()='circle' or local-name()='rect' or local-name()='text']")) {
        if ($element.LocalName -eq 'text') {
            $content=$element.InnerText
            $family=FontFamily ($element.GetAttribute('font-family'))
            $size=Number ($element.GetAttribute('font-size')) 16
            $style=[System.Drawing.FontStyle]::Regular
            $weight=$element.GetAttribute('font-weight')
            if ($weight -eq 'bold' -or $weight -match '^[6-9]00$') { $style=$style -bor [System.Drawing.FontStyle]::Bold }
            if ($element.GetAttribute('font-style') -eq 'italic') { $style=$style -bor [System.Drawing.FontStyle]::Italic }
            $font=[System.Drawing.Font]::new($family,$size,$style,[System.Drawing.GraphicsUnit]::Pixel)
            $format=[System.Drawing.StringFormat]::GenericTypographic.Clone()
            $format.FormatFlags=$format.FormatFlags -bor [System.Drawing.StringFormatFlags]::MeasureTrailingSpaces
            $fill=$element.GetAttribute('fill'); if (-not $fill) { $fill='#202018' }
            $brush=[System.Drawing.SolidBrush]::new((HtmlColor $fill))
            try {
                $spacing=Number ($element.GetAttribute('word-spacing'))
                $chunks=[regex]::Split($content,'( +)')
                $width=0.0
                foreach ($chunk in $chunks) {
                    if ($chunk.Length -eq 0) { continue }
                    $width += $graphics.MeasureString($chunk,$font,100000,$format).Width
                    if ($chunk -match '^ +$') { $width += $spacing*$chunk.Length }
                }
                $x=Number ($element.GetAttribute('x'))
                switch ($element.GetAttribute('text-anchor')) { 'middle' { $x-=$width/2 } 'end' { $x-=$width } }
                $baseline=Number ($element.GetAttribute('y'))
                $ascent=$family.GetCellAscent($style)/$family.GetEmHeight($style)*$size
                $top=$baseline-$ascent
                if ($spacing -eq 0) {
                    $graphics.DrawString($content,$font,$brush,[System.Drawing.PointF]::new($x,$top),$format)
                } else {
                    foreach ($chunk in $chunks) {
                        if ($chunk.Length -eq 0) { continue }
                        if ($chunk -notmatch '^ +$') { $graphics.DrawString($chunk,$font,$brush,[System.Drawing.PointF]::new($x,$top),$format) }
                        $x += $graphics.MeasureString($chunk,$font,100000,$format).Width
                        if ($chunk -match '^ +$') { $x += $spacing*$chunk.Length }
                    }
                }
                $textCount++
            } finally { $brush.Dispose(); $format.Dispose(); $font.Dispose(); $family.Dispose() }
            continue
        }
        if ($element.LocalName -notin @('path','circle','rect')) { continue }
        $path=[System.Drawing.Drawing2D.GraphicsPath]::new()
        try {
            if ($element.LocalName -eq 'path') {
                $matches=[regex]::Matches($element.GetAttribute('d'),'[ML](-?[\d.]+),(-?[\d.]+)')
                if ($matches.Count -lt 2) { continue }
                $points=[System.Drawing.PointF[]]::new($matches.Count)
                for ($i=0;$i -lt $matches.Count;$i++) { $points[$i]=[System.Drawing.PointF]::new((Number $matches[$i].Groups[1].Value),(Number $matches[$i].Groups[2].Value)) }
                $path.AddLines($points)
                if ($element.GetAttribute('d').TrimEnd().EndsWith('Z')) { $path.CloseFigure() }
            } elseif ($element.LocalName -eq 'rect') {
                $rectangle=[System.Drawing.RectangleF]::new((Number ($element.GetAttribute('x'))),(Number ($element.GetAttribute('y'))),(Number ($element.GetAttribute('width'))),(Number ($element.GetAttribute('height'))))
                $path.AddRectangle($rectangle)
            } else {
                $r=Number ($element.GetAttribute('r'))
                $path.AddEllipse((Number ($element.GetAttribute('cx')))-$r,(Number ($element.GetAttribute('cy')))-$r,2*$r,2*$r)
            }
            $fill=$element.GetAttribute('fill')
            if ($fill -and $fill -ne 'none') {
                $alpha=[int][math]::Round(255*(Number ($element.GetAttribute('fill-opacity')) 1)*(Number ($element.GetAttribute('opacity')) 1))
                $brush=[System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb([math]::Max(0,[math]::Min(255,$alpha)),(HtmlColor $fill)))
                try { $graphics.FillPath($brush,$path) } finally { $brush.Dispose() }
            }
            $stroke=$element.GetAttribute('stroke')
            if ($stroke -and $stroke -ne 'none') {
                $alpha=[int][math]::Round(255*(Number ($element.GetAttribute('stroke-opacity')) 1)*(Number ($element.GetAttribute('opacity')) 1))
                $pen=[System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb([math]::Max(0,[math]::Min(255,$alpha)),(HtmlColor $stroke)),(Number ($element.GetAttribute('stroke-width')) 1))
                try { $graphics.DrawPath($pen,$path) } finally { $pen.Dispose() }
            }
        } finally { $path.Dispose() }
    }
    $target=[System.IO.Path]::GetFullPath($OutputPng)
    [System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($target)) | Out-Null
    $bitmap.Save($target,[System.Drawing.Imaging.ImageFormat]::Png)
    [PSCustomObject]@{Output=$target;TextElements=$textCount;Width=$bitmap.Width;Height=$bitmap.Height} | ConvertTo-Json -Compress
} finally { $graphics.Dispose(); $bitmap.Dispose() }
