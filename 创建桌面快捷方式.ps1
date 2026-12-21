# 穿越火线 — 创建桌面快捷方式
$ErrorActionPreference = 'Stop'
$brand = '穿越火线'
$exe = Join-Path $env:USERPROFILE "Desktop\开发游戏\FireStrike\release\$brand-桌面版\$brand.exe"
$ico = Join-Path $env:USERPROFILE 'Desktop\开发游戏\FireStrike\assets\icon.ico'
$desktop = [Environment]::GetFolderPath('Desktop')
$link = Join-Path $desktop "$brand.lnk"

if (-not (Test-Path $exe)) { throw "找不到游戏主程序: $exe" }

$old = Join-Path $desktop '火线突击.lnk'
if (Test-Path $old) { Remove-Item $old -Force -ErrorAction SilentlyContinue }

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($link)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path $exe
$sc.Description = "$brand CROSSFIRE — 原创FPS桌面游戏"
if (Test-Path $ico) { $sc.IconLocation = "$ico,0" } else { $sc.IconLocation = "$exe,0" }
$sc.Save()

Write-Output "桌面快捷方式已创建: $link"
