@echo off
title Toxicus Hub (Port 3000)
color 0A
cls
echo ========================================================
echo   Toxicus Hub - Central Command (Port 3000)
echo ========================================================
start http://localhost:3000
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3000"
