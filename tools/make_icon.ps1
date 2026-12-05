# Generates pixel-art PWA icons (192x192, 512x512) and Windows installer/app icon.ico
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force -Path (Join-Path $root "assets"), (Join-Path $root "installer") | Out-Null

# 16x16 pixel-art cowboy hat + golden sheriff star on warm dusk background
$rows = @(
  "................"
  "................"
  ".....hhhhhh....."
  "....hhhhhhhh...."
  "....hbbbbbbh...."
  "..hhhhhhhhhhhh.."
  ".dddddddddddddd."
  "................"
  ".......gg......."
  "......gsgg......"
  "...ggggsggggg..."
  "....gggggggg...."
  ".....gggggg....."
  "....ggg..ggg...."
  "...dd......dd..."
  "................"
)
$pal = @{
  'h' = [System.Drawing.Color]::FromArgb(217, 177, 110)
  'd' = [System.Drawing.Color]::FromArgb(148, 102, 46)
  'b' = [System.Drawing.Color]::FromArgb(217, 56, 41)
  'g' = [System.Drawing.Color]::FromArgb(255, 232, 96)
  's' = [System.Drawing.Color]::FromArgb(255, 255, 255)
}

function Make-IconBitmap([int]$size) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::Half
  $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
    (New-Object System.Drawing.Point(0, 0)),
    (New-Object System.Drawing.Point(0, $size)),
    [System.Drawing.Color]::FromArgb(62, 30, 26),
    [System.Drawing.Color]::FromArgb(24, 16, 28)
  )
  $g.FillRectangle($bg, 0, 0, $size, $size)
  $bg.Dispose()

  $cell = $size / 16.0
  # Dark outline + fill
  $outBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(18, 12, 22))
  for ($y = 0; $y -lt 16; $y++) {
    for ($x = 0; $x -lt 16; $x++) {
      $ch = $rows[$y][$x]
      if ($ch -ne '.') {
        $g.FillRectangle($outBrush, [float](($x - 0.35) * $cell), [float](($y - 0.35) * $cell), [float]($cell * 1.7), [float]($cell * 1.7))
      }
    }
  }
  $outBrush.Dispose()
  for ($y = 0; $y -lt 16; $y++) {
    for ($x = 0; $x -lt 16; $x++) {
      $ch = $rows[$y][$x]
      if ($ch -ne '.' -and $pal.ContainsKey([string]$ch)) {
        $br = New-Object System.Drawing.SolidBrush($pal[[string]$ch])
        $g.FillRectangle($br, [float]($x * $cell), [float]($y * $cell), [float]($cell + 0.5), [float]($cell + 0.5))
        $br.Dispose()
      }
    }
  }
  $g.Dispose()
  return $bmp
}

foreach ($sz in @(192, 512)) {
  $b = Make-IconBitmap $sz
  $b.Save((Join-Path $root "assets\icon-$sz.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $b.Dispose()
}

# Write multi-size ICO (32x32 + 64x64 + 256x256 PNG-in-ICO)
$sizes = @(32, 64, 256)
$pngs = @()
foreach ($sz in $sizes) {
  $b = Make-IconBitmap $sz
  $ms = New-Object System.IO.MemoryStream
  $b.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
  $pngs += ,@($sz, $ms.ToArray())
  $ms.Dispose(); $b.Dispose()
}

$fs = [System.IO.File]::Create((Join-Path $root "installer\icon.ico"))
$bw = New-Object System.IO.BinaryWriter($fs)
$bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]$pngs.Count)
$offset = 6 + 16 * $pngs.Count
foreach ($item in $pngs) {
  $sz = $item[0]; $bytes = $item[1]
  $bw.Write([byte]($sz % 256))
  $bw.Write([byte]($sz % 256))
  $bw.Write([byte]0); $bw.Write([byte]0)
  $bw.Write([uint16]1); $bw.Write([uint16]32)
  $bw.Write([uint32]$bytes.Length)
  $bw.Write([uint32]$offset)
  $offset += $bytes.Length
}
foreach ($item in $pngs) { $bw.Write($item[1]) }
$bw.Dispose(); $fs.Dispose()
Write-Output "Generated icon-192.png, icon-512.png, and installer/icon.ico"
