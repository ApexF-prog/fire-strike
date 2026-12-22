# 穿越火线1 — 创建桌面快捷方式
$ErrorActionPreference = 'Stop'
$brand = '穿越火线1'
$exe = Join-Path $env:USERPROFILE "Desktop\开发游戏\FireStrike\release\$brand-桌面版\$brand.exe"
$ico = Join-Path $env:USERPROFILE 'Desktop\开发游戏\FireStrike\assets\icon1.ico'
if (-not (Test-Path $ico)) { $ico = Join-Path $env:USERPROFILE 'Desktop\开发游戏\FireStrike\assets\icon.ico' }
$desktop = [Environment]::GetFolderPath('Desktop')
$link = Join-Path $desktop "$brand.lnk"

if (-not (Test-Path $exe)) { throw "找不到游戏主程序: $exe" }

# 保留桌面上原有的「穿越火线.lnk」（那是旧版游戏），不再删除

$ws = New-Object -ComObject WScript.Shell
$sc = $ws.CreateShortcut($link)
$sc.TargetPath = $exe
$sc.WorkingDirectory = Split-Path $exe
$sc.Description = "$brand CROSSFIRE — 原创FPS桌面游戏"
if (Test-Path $ico) { $sc.IconLocation = "$ico,0" } else { $sc.IconLocation = "$exe,0" }
$sc.Save()

Write-Output "桌面快捷方式已创建: $link"
