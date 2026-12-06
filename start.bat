@echo off
setlocal
cd /d "%~dp0"
if "%APP_PORT%"=="" set APP_PORT=5173
if not exist node_modules call npm install
call npm run dev -- --port %APP_PORT%
