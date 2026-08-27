@echo off
title Toxicus Hub (Port 3000)
echo ========================================================
echo   Iniciando Toxicus Hub - Master Command Center
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3000"
timeout /t 2 >nul
start http://localhost:3000
