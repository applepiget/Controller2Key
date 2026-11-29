# 生成构建所需的图标资源
# 优先使用 resources/icon.png（有就用，画质更好）；
# 仓库未附带 png 时，用 System.Drawing 画一个等价兜底图标（深色底 + 橙色键帽 + 白色手柄轮廓），
# 保证 `npm run dist` 在没有原始图标的机器上也能出包。
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$png = Join-Path $root 'resources\icon.png'
New-Item -ItemType Directory -Force -Path (Join-Path $root 'resources') | Out-Null

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $png)) {
  Write-Output 'resources\icon.png 不存在，绘制兜底图标'
  $size = 512
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(20, 22, 29))

  # 橙色键帽（右下）
  $orange = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(255, 106, 61))
  $g.FillEllipse($orange, 290, 290, 160, 160)

  # 白色手柄轮廓：圆角机身 + 双摇杆 + 十字键
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 14
  $rect = New-Object System.Drawing.Rectangle 86, 170, 340, 156
  $radius = 46
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddArc($rect.X, $rect.Y, $radius, $radius, 180, 90)
  $path.AddArc($rect.Right - $radius, $rect.Y, $radius, $radius, 270, 90)
  $path.AddArc($rect.Right - $radius, $rect.Bottom - $radius, $radius, $radius, 0, 90)
  $path.AddArc($rect.X, $rect.Bottom - $radius, $radius, $radius, 90, 90)
  $path.CloseFigure()
  $g.DrawPath($pen, $path)
  $g.DrawEllipse($pen, 140, 214, 56, 56)
  $g.DrawEllipse($pen, 310, 214, 56, 56)
  $g.DrawLine($pen, 236, 226, 236, 258)
  $g.DrawLine($pen, 220, 242, 252, 242)

  $bmp.Save($png, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  Write-Output "fallback icon.png -> $png"
}

& (Join-Path $PSScriptRoot 'make-icon.ps1')
