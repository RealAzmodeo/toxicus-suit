@echo off
title Toxicus Suite - Master Ecosystem Launcher
color 0A
cls
echo ========================================================================
echo        TOXICUS SUITE - MASTER ECOSYSTEM ^& COMMAND LAUNCHER
echo              Dark Vintage Laboratory Desktop Suite
echo ========================================================================
echo.
echo   [1] Iniciar Toxicus Hub (Centro de Mando General) [RECOMENDADO]
echo   [2] Iniciar TODO el Ecosistema Completo (Hub + 5 Aplicaciones)
echo   ----------------------------------------------------------------------
echo   [3] Iniciar Toxicus FileOps (Renombrador ^& Clasificador - :3001)
echo   [4] Iniciar Toxicus Pixel (Compresor, 9-Slice ^& POT - :3002)
echo   [5] Iniciar Toxicus PDF Studio (Visor, AcroForms ^& Firmas - :3003)
echo   [6] Iniciar Toxicus Harvester (Extractor Web Universal - :3004)
echo   [7] Iniciar Toxicus Clean AI (Limpiador con Inpainting IA - :3005)
echo   ----------------------------------------------------------------------
echo   [0] Salir
echo.
set /p opt="Selecciona una opcion [0-7]: "

if "%opt%"=="1" goto launch_hub
if "%opt%"=="2" goto launch_all
if "%opt%"=="3" goto launch_fileops
if "%opt%"=="4" goto launch_pixel
if "%opt%"=="5" goto launch_pdf
if "%opt%"=="6" goto launch_harvester
if "%opt%"=="7" goto launch_cleanai
if "%opt%"=="0" exit
goto invalid

:launch_hub
echo.
echo [Iniciando Toxicus Hub en puerto 3000...]
cd /d "%~dp0apps\hub"
start cmd /k "node server.js"
start cmd /k "npx vite --port 3000"
timeout /t 2 >nul
start http://localhost:3000
exit

:launch_all
echo.
echo [Iniciando todo el ecosistema modular...]
cd /d "%~dp0apps\hub" && start run.bat
cd /d "%~dp0apps\fileops" && start run.bat
cd /d "%~dp0apps\pixel" && start run.bat
cd /d "%~dp0apps\pdf-studio" && start run.bat
cd /d "%~dp0apps\harvester" && start run.bat
cd /d "%~dp0apps\clean-ai" && start run.bat
timeout /t 2 >nul
start http://localhost:3000
exit

:launch_fileops
echo.
echo [Iniciando Toxicus FileOps en puerto 3001...]
cd /d "%~dp0apps\fileops"
start run.bat
exit

:launch_pixel
echo.
echo [Iniciando Toxicus Pixel en puerto 3002...]
cd /d "%~dp0apps\pixel"
start run.bat
exit

:launch_pdf
echo.
echo [Iniciando Toxicus PDF Studio en puerto 3003...]
cd /d "%~dp0apps\pdf-studio"
start run.bat
exit

:launch_harvester
echo.
echo [Iniciando Toxicus Harvester en puerto 3004...]
cd /d "%~dp0apps\harvester"
start run.bat
exit

:launch_cleanai
echo.
echo [Iniciando Toxicus Clean AI en puerto 3005...]
cd /d "%~dp0apps\clean-ai"
start run.bat
exit

:invalid
echo.
echo Opcion no valida. Presiona cualquier tecla para reintentar.
pause >nul
goto start
