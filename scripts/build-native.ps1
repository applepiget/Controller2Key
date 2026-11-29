# 编译全局键盘监听组件（用 Windows 自带的 .NET Framework 编译器，无需额外装工具链）
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$outDir = Join-Path $root 'native\build'
$source = Join-Path $root 'native\KeyHook.cs'

if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir -Force | Out-Null }

$candidates = @(
  "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
  "$env:WINDIR\Microsoft.NET\Framework\v4.0.30319\csc.exe",
  "$env:WINDIR\Microsoft.NET\Framework64\v3.5\csc.exe"
)
$csc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $csc) { throw '找不到 csc.exe（.NET Framework 编译器），无法编译 KeyHook' }

& $csc /nologo /target:winexe /optimize+ "/out:$outDir\KeyHook.exe" $source
if ($LASTEXITCODE -ne 0) { throw "编译失败，退出码 $LASTEXITCODE" }

Write-Output "KeyHook.exe -> $outDir\KeyHook.exe"
