@echo off
title Toxicus Suite Master Launcher
color 0A
echo ========================================================
echo        TOXICUS SUITE - MASTER ECOSYSTEM LAUNCHER
echo          Dark Vintage Laboratory Architecture
echo ========================================================
echo.
echo  [1] Iniciar TODO el Ecosistema (Hub + Todas las Apps)
echo  [2] Iniciar Toxicus Hub (Centro de Mando - Puerto 3000)
echo  [3] Iniciar Toxicus FileOps (Namer & Sorter - Puerto 3001)
echo  [4] Iniciar Toxicus Pixel (Size Reducer - Puerto 3002)
echo  [5] Iniciar Toxicus PDF Studio (PDF Studio - Puerto 3003)
echo  [6] Iniciar Toxicus Harvester (Web Scraper - Puerto 3004)
echo  [7] Iniciar Toxicus Clean AI (Watermark Eraser - Puerto 3005)
echo.
set /p opt="Selecciona una opcion [1-7]: "

if "%opt%"=="1" (
    echo Iniciando Ecosistema Completo...
    cd /d "apps\hub" && start run.bat
    cd /d "..\fileops" && start run.bat
    cd /d "..\pixel" && start run.bat
    cd /d "..\pdf-studio" && start run.bat
    cd /d "..\harvester" && start run.bat
    cd /d "..\clean-ai" && start run.bat
    exit
)
if "%opt%"=="2" (
    cd /d "apps\hub" && start run.bat
    exit
)
if "%opt%"=="3" (
    cd /d "apps\fileops" && start run.bat
    exit
)
if "%opt%"=="4" (
    cd /d "apps\pixel" && start run.bat
    exit
)
if "%opt%"=="5" (
    cd /d "apps\pdf-studio" && start run.bat
    exit
)
if "%opt%"=="6" (
    cd /d "apps\harvester" && start run.bat
    exit
)
if "%opt%"=="7" (
    cd /d "apps\clean-ai" && start run.bat
    exit
)

echo Opcion no valida.
pause
