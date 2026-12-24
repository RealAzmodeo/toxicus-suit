@echo off
title Toxicus PDF Studio (Port 3003)
color 0A
cls
echo ========================================================
echo   Toxicus PDF Studio - AcroForms ^& Tools (Port 3003)
echo ========================================================
start http://localhost:3003
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3003"
