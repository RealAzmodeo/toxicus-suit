@echo off
title Toxicus Clean AI (Port 3005)
color 0A
cls
echo ========================================================
echo   Toxicus Clean AI - Inpainting IA Cleaner (Port 3005)
echo ========================================================
start http://localhost:3005
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3005"
