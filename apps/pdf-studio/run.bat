@echo off
title Toxicus PDF Studio (Port 3003)
echo ========================================================
echo   Iniciando Toxicus PDF Studio - Viewer, Editor & Signatures
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3003"
timeout /t 2 >nul
start http://localhost:3003
