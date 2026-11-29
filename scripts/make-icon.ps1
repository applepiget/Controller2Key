# 生成 windows 图标（把 512/1536 的 png 转成含 256 尺寸的 ico）
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$png = Join-Path $root 'resources\icon.png'
$ico = Join-Path $root 'resources\icon.ico'

Add-Type -AssemblyName System.Drawing
$img = [System.Drawing.Image]::FromFile($png)
$bmp = New-Object System.Drawing.Bitmap 256, 256
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.DrawImage($img, 0, 0, 256, 256)
$pngBytes = New-Object System.IO.MemoryStream
$bmp.Save($pngBytes, [System.Drawing.Imaging.ImageFormat]::Png)
$data = $pngBytes.ToArray()
$img.Dispose()
$bmp.Dispose()
$g.Dispose()

$header = [byte[]](0, 0, 1, 0, 1, 0)
$entry = [byte[]](0, 0, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0)
$sizeBytes = [BitConverter]::GetBytes([int]$data.Length)
$offsetBytes = [BitConverter]::GetBytes([int]22)
$bytes = $header + $entry + $sizeBytes + $offsetBytes + $data
[System.IO.File]::WriteAllBytes($ico, $bytes)
Write-Output "icon.ico -> $ico ($($data.Length) bytes png payload)"
