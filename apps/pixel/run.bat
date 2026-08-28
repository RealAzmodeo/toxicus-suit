@echo off
title Toxicus Pixel (Port 3002)
color 0A
cls
echo ========================================================
echo   Toxicus Pixel - Image Optimizer ^& POT (Port 3002)
echo ========================================================
start http://localhost:3002
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3002"
