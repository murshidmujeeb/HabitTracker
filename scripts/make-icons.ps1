# Draws the app icons into public/icons. Run with:
#   powershell -ExecutionPolicy Bypass -File scripts/make-icons.ps1
Add-Type -AssemblyName System.Drawing
$out = Join-Path $PSScriptRoot '..\public\icons'
New-Item -ItemType Directory -Force -Path $out | Out-Null

$top = [System.Drawing.Color]::FromArgb(214, 249, 110)    # light lime
$bottom = [System.Drawing.Color]::FromArgb(180, 230, 52)  # lime
$ink = [System.Drawing.Color]::FromArgb(17, 21, 10)       # near-black checkmark

function New-RoundedPath([float]$size, [float]$radius) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $p.AddArc(0, 0, $d, $d, 180, 90)
  $p.AddArc($size - $d, 0, $d, $d, 270, 90)
  $p.AddArc($size - $d, $size - $d, $d, $d, 0, 90)
  $p.AddArc(0, $size - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

# $rounded: transparent rounded corners (normal icons). $glyph: checkmark size relative to the icon.
function New-Icon([int]$size, [string]$file, [bool]$rounded, [float]$glyph) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  $rect = [System.Drawing.RectangleF]::new(0, 0, $size, $size)
  $brush = [System.Drawing.Drawing2D.LinearGradientBrush]::new($rect, $top, $bottom, [single]90)
  if ($rounded) { $g.FillPath($brush, (New-RoundedPath $size ($size * 0.23))) } else { $g.FillRectangle($brush, $rect) }

  $s = $size * $glyph
  $o = ($size - $s) / 2
  $pen = [System.Drawing.Pen]::new($ink, [single]($s * 0.14))
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $pts = [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new([single]($o + $s * 0.16), [single]($o + $s * 0.54)),
    [System.Drawing.PointF]::new([single]($o + $s * 0.40), [single]($o + $s * 0.77)),
    [System.Drawing.PointF]::new([single]($o + $s * 0.86), [single]($o + $s * 0.27))
  )
  $g.DrawLines($pen, $pts)

  $bmp.Save((Join-Path $out $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $pen.Dispose(); $brush.Dispose(); $g.Dispose(); $bmp.Dispose()
}

New-Icon 192 'icon-192.png' $true 0.56
New-Icon 512 'icon-512.png' $true 0.56
New-Icon 512 'icon-maskable-512.png' $false 0.46   # Android crops these, so keep the mark small
New-Icon 180 'apple-touch-icon.png' $false 0.56    # iOS rounds the corners itself
Get-ChildItem $out | ForEach-Object { "{0}  {1} bytes" -f $_.Name, $_.Length }
