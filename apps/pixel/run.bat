@echo off
title Toxicus Pixel (Port 3002)
echo ========================================================
echo   Iniciando Toxicus Pixel - Size Reducer & Image Lab
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3002"
timeout /t 2 >nul
start http://localhost:3002
