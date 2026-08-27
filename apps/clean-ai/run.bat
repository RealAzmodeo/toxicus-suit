@echo off
title Toxicus Clean AI (Port 3005)
echo ========================================================
echo   Iniciando Toxicus Clean AI - Watermark Eraser
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3005"
timeout /t 2 >nul
start http://localhost:3005
