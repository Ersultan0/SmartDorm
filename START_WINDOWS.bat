@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24 LTS, then run this file again.
  pause
  exit /b 1
)
echo SmartDorm v3 - http://localhost:4000
echo Open the address in your browser when the server is ready.
node --env-file-if-exists=.env server/index.js
pause
