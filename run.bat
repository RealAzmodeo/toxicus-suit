@echo off
title Toxicus Suite - Master Ecosystem Launcher
color 0A
:start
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
title Toxicus Hub (Port 3000)
cls
echo [Iniciando Toxicus Hub en puerto 3000...]
cd /d "%~dp0apps\hub"
start http://localhost:3000
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3000"
exit

:launch_all
title Toxicus Suite (All Ecosystem)
cls
echo [Iniciando todo el ecosistema modular en consola unificada...]
start http://localhost:3000
npm run dev:all
exit

:launch_fileops
title Toxicus FileOps (Port 3001)
cls
echo [Iniciando Toxicus FileOps en puerto 3001...]
cd /d "%~dp0apps\fileops"
start http://localhost:3001
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3001"
exit

:launch_pixel
title Toxicus Pixel (Port 3002)
cls
echo [Iniciando Toxicus Pixel en puerto 3002...]
cd /d "%~dp0apps\pixel"
start http://localhost:3002
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3002"
exit

:launch_pdf
title Toxicus PDF Studio (Port 3003)
cls
echo [Iniciando Toxicus PDF Studio en puerto 3003...]
cd /d "%~dp0apps\pdf-studio"
start http://localhost:3003
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3003"
exit

:launch_harvester
title Toxicus Harvester (Port 3004)
cls
echo [Iniciando Toxicus Harvester en puerto 3004...]
cd /d "%~dp0apps\harvester"
start http://localhost:3004
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3004"
exit

:launch_cleanai
title Toxicus Clean AI (Port 3005)
cls
echo [Iniciando Toxicus Clean AI en puerto 3005...]
cd /d "%~dp0apps\clean-ai"
start http://localhost:3005
npx concurrently -n "API,UI" -c "green,cyan" "node server.js" "npx vite --port 3005"
exit

:invalid
echo.
echo Opcion no valida. Presiona cualquier tecla para reintentar.
pause >nul
goto start
