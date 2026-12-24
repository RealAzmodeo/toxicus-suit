@echo off
title Toxicus Harvester (Port 3004)
color 0A
cls
echo ========================================================
echo   Toxicus Harvester - Web Scraper (Port 3004)
echo ========================================================
start http://localhost:3004
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3004"
