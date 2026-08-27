@echo off
title Toxicus Harvester (Port 3004)
echo ========================================================
echo   Iniciando Toxicus Harvester - Web Scraper
echo ========================================================
start cmd /k "node server.js"
start cmd /k "npx vite --port 3004"
timeout /t 2 >nul
start http://localhost:3004
