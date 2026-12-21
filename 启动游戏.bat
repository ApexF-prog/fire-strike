@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ============================================
echo   火线突击 FIRE STRIKE 启动中...
echo ============================================

rem 启动本地服务器（后台）
start /b "" node server.js
timeout /t 1 /nobreak >nul

rem 用 Edge 无边框应用模式打开（像独立游戏客户端，无地址栏/菜单）
set "EDGE="
if exist "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if exist "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
if exist "%LocalAppData%\Microsoft\Edge\Application\msedge.exe" set "EDGE=%LocalAppData%\Microsoft\Edge\Application\msedge.exe"

if defined EDGE (
  start "" "%EDGE%" --app=http://127.0.0.1:8123/ --window-size=1440,900
) else (
  start "" "http://127.0.0.1:8123/"
)

echo.
echo   游戏已启动！点击画面锁定鼠标视角，按 Esc 暂停。
echo   关闭此窗口不会结束游戏。
pause
