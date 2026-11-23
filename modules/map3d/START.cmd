@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto missing
node -e "require('node:sqlite')" >nul 2>nul
if errorlevel 1 goto missing
node server.mjs "%LOCALAPPDATA%\FacilityPortalTrials\WORK03-A"
if errorlevel 1 pause
exit /b
:missing
echo Node.js 24.18 or later is required for the server.
echo Open WORK03_map_preview.html for the offline trial.
pause
exit /b 1