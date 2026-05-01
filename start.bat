@echo off
setlocal

cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [AI Playground Launcher] npm was not found. Install Node.js and try again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [AI Playground Launcher] Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo [Toon Launcher] npm install failed.
    pause
    exit /b 1
  )
)

echo [AI Playground Launcher] Starting AI Playground...
call npm start
if errorlevel 1 (
  echo [AI Playground Launcher] App exited with an error.
  pause
  exit /b 1
)

endlocal
