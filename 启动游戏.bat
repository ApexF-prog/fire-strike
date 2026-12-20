@echo off
cd /d "%~dp0"
echo ============================================
echo   火线突击 FIRE STRIKE 启动中...
echo   浏览器将自动打开，如未打开请手动访问：
echo   http://127.0.0.1:8123/
echo ============================================
start "" "http://127.0.0.1:8123/"
node server.js
pause
