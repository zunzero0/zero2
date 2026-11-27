@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 18 이상이 필요합니다. Node.js 설치 후 다시 실행해 주세요.
  pause
  exit /b 1
)
echo 색길: 브라우저에서 http://localhost:5173 을 열어 주세요.
echo 이 창을 닫으면 앱 서버가 종료됩니다.
node server.mjs
pause
