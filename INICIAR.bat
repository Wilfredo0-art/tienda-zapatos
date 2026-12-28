@echo off
cd /d "%~dp0"
title Tienda de zapatos
where node >nul 2>nul
if errorlevel 1 (
  echo No se encontro Node.js. Instala la version LTS desde https://nodejs.org
  pause
  exit /b 1
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 (
  echo Tu Node.js es antiguo. Se necesita 22.13 o superior: https://nodejs.org
  node -v
  pause
  exit /b 1
)
if not exist node_modules\express (
  echo Instalando dependencias, solo la primera vez...
  call npm install
  if errorlevel 1 (
    echo No se pudo instalar. Revisa tu conexion a internet.
    pause
    exit /b 1
  )
)
start "" /min cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3200 & start http://localhost:3200/dueno & start http://localhost:3200/simulador"
call npm start
pause
