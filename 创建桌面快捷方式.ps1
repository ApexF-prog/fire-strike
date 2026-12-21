# 火线突击 — 创建桌面快捷方式
$ErrorActionPreference = 'Stop'
$exe = 'C:\Users\18776\Desktop\开发游戏\FireStrike\release\火线突击-桌面版\火线突击.exe'
$icon = 'C:\Users\18776\Desktop\开发游戏\FireStrike\assets\icon.png'
$desktop = [Environment]::GetFolderPath('Desktop')
$link = Join-Path $desktop '火线突击.lnk'

if (-not (Test-Path $exe)) { throw "找不到游戏主程序: $exe" }

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($link)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path $exe
$sc.Description = '火线突击 FIRE STRIKE — 原创FPS桌面游戏'
if (Test-Path $icon) { $sc.IconLocation = $icon }
$sc.Save()

Write-Output "桌面快捷方式已创建: $link"
