@echo off
:: ============================================================
:: Creates a deployable ZIP of the Archival Management Tool
:: Excludes node_modules, .env, database files, uploads
:: Requires PowerShell (available on Windows 7+)
:: ============================================================

set "SRC=%~dp0"
set "DEST=%~dp0archival-management-tool.zip"

echo Creating deployment ZIP...

if exist "%DEST%" del /f "%DEST%"

powershell -Command ^
  "Compress-Archive -Path '%SRC%backend','%SRC%frontend','%SRC%sample-data','%SRC%setup.bat','%SRC%create_zip.bat','%SRC%README.md' ^
  -DestinationPath '%DEST%' -Force"

:: Note: node_modules, .env, archival.db are intentionally excluded

echo.
echo Done! ZIP created: %DEST%
echo.
echo The zip excludes:
echo   - node_modules (install with npm install)
echo   - .env files (copy from .env.example)
echo   - archival.db (created on first run)
echo   - uploads folder contents
echo.
pause
