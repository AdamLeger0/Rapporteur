@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
mode con: cols=120 lines=38 2>nul
title Rapporteur DOS - MUN Committee Console

if not exist "dist-exe\Rapporteur-DOS.exe" (
    echo Building Rapporteur-DOS.exe...
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\build-dos.ps1"
    if %errorlevel% neq 0 (
        echo Failed to build Rapporteur-DOS.exe.
        pause
        exit /b 1
    )
)

"dist-exe\Rapporteur-DOS.exe" %*
endlocal
