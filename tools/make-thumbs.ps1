# Уменьшенные копии фото для карточек, обложек альбомов и миниатюр (assets/thumb/...).
# Запускать из папки сайта после добавления или замены фото:
#   powershell -ExecutionPolicy Bypass -File tools\make-thumbs.ps1
# Делает копии только для новых и изменённых фото и удаляет копии фото, которых больше нет.
# Если копию не сделать, сайт всё равно работает — просто грузит оригинал.

param([int]$Width = 600, [long]$Quality = 80)

Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$assets = Join-Path $root 'assets'
$thumbRoot = Join-Path $assets 'thumb'

# Какие фото: личные (models), кадры с показа (cards) и снимки с показа в корне assets
$sources = @()
$sources += Get-ChildItem (Join-Path $assets 'models') -File -Filter *.jpg
$sources += Get-ChildItem (Join-Path $assets 'cards') -File -Filter *.jpg
$sources += Get-ChildItem $assets -File -Filter 'photo_*_2026-10-10_*.jpg'

$codec = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), $Quality

$made = 0; $kept = 0; $expected = @{}
foreach ($src in $sources) {
  $rel = $src.FullName.Substring($assets.Length + 1)
  $dst = Join-Path $thumbRoot $rel
  $expected[$dst.ToLower()] = $true
  if ((Test-Path $dst) -and (Get-Item $dst).LastWriteTime -ge $src.LastWriteTime) { $kept++; continue }

  New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
  $img = [System.Drawing.Image]::FromFile($src.FullName)
  try {
    # Поворот по EXIF, чтобы копия не легла боком
    if ($img.PropertyIdList -contains 0x0112) {
      switch ($img.GetPropertyItem(0x0112).Value[0]) {
        3 { $img.RotateFlip('Rotate180FlipNone') }
        6 { $img.RotateFlip('Rotate90FlipNone') }
        8 { $img.RotateFlip('Rotate270FlipNone') }
      }
    }
    $w = [Math]::Min($Width, $img.Width)
    $h = [int][Math]::Round($img.Height * $w / $img.Width)
    $out = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($out)
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $g.DrawImage($img, 0, 0, $w, $h)
    $out.Save($dst, $codec, $ep)
    $g.Dispose(); $out.Dispose()
    $made++
  } finally { $img.Dispose() }
}

# Копии удалённых фото больше не нужны
$removed = 0
if (Test-Path $thumbRoot) {
  Get-ChildItem $thumbRoot -Recurse -File | Where-Object { -not $expected.ContainsKey($_.FullName.ToLower()) } | ForEach-Object {
    Remove-Item $_.FullName; $removed++
  }
}

"Готово: новых копий $made, без изменений $kept, удалено лишних $removed"
