@echo off
title Toxicus FileOps (Port 3001)
color 0A
cls
echo ========================================================
echo   Toxicus FileOps - Namer ^& Sorter (Port 3001)
echo ========================================================
start http://localhost:3001
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3001"
