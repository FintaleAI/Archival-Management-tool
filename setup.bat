@echo off
setlocal enabledelayedexpansion

:: ============================================================
:: Archival Management Tool - Windows Setup & Launch Script
:: ============================================================
:: This script:
::   1. Checks Node.js is installed
::   2. Installs backend dependencies
::   3. Installs frontend dependencies
::   4. Copies .env if not present
::   5. Seeds the database with demo data
::   6. Starts backend (port 5000) in a new window
::   7. Starts frontend (port 3000) in a new window
::   8. Opens the browser
:: ============================================================

title Archival Management Tool - Setup

echo.
echo ============================================================
echo   ARCHIVAL MANAGEMENT TOOL
echo   Local Setup ^& Launch Script
echo ============================================================
echo.

:: ── Check Node.js ────────────────────────────────────────────
echo [1/7] Checking Node.js installation...
node --version >nul 2>&1
if errorlevel 1 (
    echo.
    echo  ERROR: Node.js is NOT installed.
    echo  Please download and install Node.js v18+ from:
    echo  https://nodejs.org
    echo.
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
echo  OK  Node.js %NODE_VER% found.

npm --version >nul 2>&1
if errorlevel 1 (
    echo  ERROR: npm not found. Please reinstall Node.js.
    pause
    exit /b 1
)
for /f "tokens=*" %%v in ('npm --version') do set NPM_VER=%%v
echo  OK  npm %NPM_VER% found.
echo.

:: ── Setup Backend ────────────────────────────────────────────
echo [2/7] Installing backend dependencies...
echo  (This may take a minute on first run)
echo.
cd /d "%~dp0backend"
if not exist "node_modules" (
    call npm install
    if errorlevel 1 (
        echo  ERROR: Backend npm install failed.
        pause
        exit /b 1
    )
    echo  OK  Backend dependencies installed.
) else (
    echo  OK  Backend node_modules already present. Skipping install.
)
echo.

:: ── Setup .env ───────────────────────────────────────────────
echo [3/7] Setting up environment configuration...
if not exist ".env" (
    if exist ".env.example" (
        copy ".env.example" ".env" >nul
        echo  OK  Created .env from .env.example
    ) else (
        echo  WARN: .env.example not found. Skipping.
    )
) else (
    echo  OK  .env already exists. Skipping.
)
echo.

:: ── Seed Database ────────────────────────────────────────────
echo [4/7] Initializing database and seeding demo data...
node database/seed.js
if errorlevel 1 (
    echo  ERROR: Database seed failed. Check the error above.
    pause
    exit /b 1
)
echo.

:: ── Generate Sample Excel ─────────────────────────────────────
echo [4b] Generating sample Excel master file...
node "%~dp0sample-data\generate_sample.js" >nul 2>&1
if not errorlevel 1 (
    echo  OK  sample-data\sample_master.xlsx created.
) else (
    echo  INFO: Sample Excel generation skipped (will work after first npm install).
)
echo.

:: ── Setup Frontend ───────────────────────────────────────────
echo [5/7] Installing frontend dependencies...
echo  (This may take a minute on first run)
echo.
cd /d "%~dp0frontend"
if not exist "node_modules" (
    call npm install
    if errorlevel 1 (
        echo  ERROR: Frontend npm install failed.
        pause
        exit /b 1
    )
    echo  OK  Frontend dependencies installed.
) else (
    echo  OK  Frontend node_modules already present. Skipping install.
)
echo.

:: ── Start Backend ────────────────────────────────────────────
echo [6/7] Starting backend server (port 5000)...
cd /d "%~dp0backend"
start "AMT Backend - Port 5000" cmd /k "echo Starting Archival Tool Backend... && node server.js"
echo  OK  Backend launched in new window.
echo.

:: Wait a moment for backend to start
timeout /t 3 /nobreak >nul

:: ── Start Frontend ───────────────────────────────────────────
echo [7/7] Starting frontend dev server (port 3000)...
cd /d "%~dp0frontend"
start "AMT Frontend - Port 3000" cmd /k "echo Starting Archival Tool Frontend... && npm run dev"
echo  OK  Frontend launched in new window.
echo.

:: Wait for frontend to compile
timeout /t 5 /nobreak >nul

:: ── Open Browser ─────────────────────────────────────────────
echo Opening browser...
start "" "http://localhost:3000"
echo.

:: ── Summary ──────────────────────────────────────────────────
echo ============================================================
echo   ARCHIVAL MANAGEMENT TOOL IS RUNNING
echo ============================================================
echo.
echo   Frontend:  http://localhost:3000
echo   Backend:   http://localhost:5000
echo   API Docs:  http://localhost:5000/api/health
echo.
echo   TEST CREDENTIALS:
echo   -------------------------------------------------
echo   Super Admin     : admin         / Admin@123
echo   Controller Admin: finance_ctrl  / Test@1234
echo   Archival User   : john_arch     / Test@1234
echo   HOD Viewer      : hod_finance   / Test@1234
echo   -------------------------------------------------
echo.
echo   Two new windows have opened (Backend + Frontend).
echo   Keep them running while using the application.
echo   Close them to stop the servers.
echo.
echo ============================================================
echo.
pause
