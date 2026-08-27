@echo off
title Toxicus FileOps (Port 3001)
echo ========================================================
echo   Iniciando Toxicus FileOps - Batch Namer & Smart Sorter
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3001"
timeout /t 2 >nul
start http://localhost:3001
