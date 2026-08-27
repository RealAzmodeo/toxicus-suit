@echo off
title File-Sorter Studio Server
echo ===================================================
echo             File-Sorter Studio Server               
echo ===================================================
echo.
echo Starting the Express backend...
echo Opening browser to http://localhost:3003 ...
echo.
start "" "http://localhost:3003"
node server.js
pause
