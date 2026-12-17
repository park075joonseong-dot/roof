@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
if not exist node_modules\three\build\three.module.min.js call npm.cmd ci --omit=dev --no-audit --no-fund
node server.js --open
pause
