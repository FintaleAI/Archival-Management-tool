@echo off
:: ============================================================
:: Creates a clean deployable ZIP of the Archival Management Tool
::
:: Excluded from ZIP:
::   - node_modules/            (recipient runs npm install)
::   - .env files               (recipient copies from .env.example)
::   - *.db / *.db-shm / *.db-wal  (Neon PostgreSQL — no local DB)
::   - dist/ coverage/ logs/    (generated artifacts)
::   - uploads/                 (created at runtime)
::   - .git/                    (not needed for deployment)
::
:: Requires: robocopy (built-in Windows) + PowerShell 5+
:: ============================================================

setlocal EnableDelayedExpansion
set "SRC=%~dp0"
set "DEST=%~dp0archival-management-tool.zip"
set "TMP=%TEMP%\archival_zip_%RANDOM%"

echo.
echo  Archival Management Tool — Deployment ZIP Creator
echo  ===================================================
echo.

:: Remove old ZIP if it exists
if exist "%DEST%" (
  echo  Removing old ZIP...
  del /f "%DEST%"
)

:: Create staging directory
mkdir "%TMP%"

:: ── Copy backend (excludes node_modules, .env files, db files, etc.) ─────────
echo  Copying backend...
robocopy "%SRC%backend" "%TMP%\backend" /E ^
  /XD node_modules .git dist coverage logs uploads ^
  /XF .env .env.local .env.development .env.production .env.test ^
      *.db *.db-shm *.db-wal ^
  /NFL /NDL /NJH /NJS /NC /NS /NP >nul

:: ── Copy frontend (excludes node_modules, dist, .env files) ──────────────────
echo  Copying frontend...
robocopy "%SRC%frontend" "%TMP%\frontend" /E ^
  /XD node_modules .git dist coverage ^
  /XF .env .env.local .env.development .env.production .env.test ^
  /NFL /NDL /NJH /NJS /NC /NS /NP >nul

:: ── Copy sample-data if it exists ────────────────────────────────────────────
if exist "%SRC%sample-data" (
  echo  Copying sample-data...
  robocopy "%SRC%sample-data" "%TMP%\sample-data" /E ^
    /NFL /NDL /NJH /NJS /NC /NS /NP >nul
)

:: ── Copy root-level files ─────────────────────────────────────────────────────
echo  Copying root files...
for %%F in (README.md RUN_GUIDE.md setup.bat create_zip.bat) do (
  if exist "%SRC%%%F" copy /Y "%SRC%%%F" "%TMP%\%%F" >nul
)

:: ── Create the ZIP from the clean staging folder ─────────────────────────────
echo  Creating ZIP archive...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "Compress-Archive -Path '%TMP%\*' -DestinationPath '%DEST%' -Force"
set "EXIT_CODE=%ERRORLEVEL%"

:: ── Clean up staging folder ───────────────────────────────────────────────────
rd /s /q "%TMP%"

:: ── Result ────────────────────────────────────────────────────────────────────
echo.
if %EXIT_CODE% neq 0 (
  echo  ERROR: ZIP creation failed ^(PowerShell exit code: %EXIT_CODE%^)
  echo  Check that PowerShell execution policy allows scripts.
  echo.
  pause
  exit /b 1
)

echo  Done!
echo.
echo  ZIP created:  %DEST%
echo.
echo  What the recipient needs to do:
echo    1. Extract the ZIP
echo    2. cd backend  ^&^&  copy .env.example .env  ^(fill in Neon credentials^)
echo    3. cd backend  ^&^&  npm install  ^&^&  npx prisma migrate deploy
echo    4. cd frontend ^&^&  copy .env.example .env  ^(set VITE_API_URL^)
echo    5. cd frontend ^&^&  npm install  ^&^&  npm run build
echo    6. Start the backend:  npm start
echo.
pause
endlocal
