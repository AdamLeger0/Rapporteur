@echo off
setlocal
cd /d "%~dp0"
title Rapporteur - MUN Committee Console (Web Edition)

if not exist "dist\index.html" (
    where npm >nul 2>&1
    if %errorlevel%==0 (
        if not exist "node_modules" (
            echo First-time setup: installing dependencies...
            call npm install
        )
        echo Building Rapporteur...
        call npm run build
    )
)

where node >nul 2>&1
if %errorlevel%==0 (
    if exist "dist\index.html" (
        node "scripts\serve.mjs"
        goto :end
    )
    if exist "dist-portable\index.html" (
        node "scripts\serve.mjs"
        goto :end
    )
)

if exist "dist-exe\Rapporteur.exe" (
    "dist-exe\Rapporteur.exe"
    goto :end
)

if exist "dist\index.html" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\serve.ps1"
    goto :end
)

if exist "dist-portable\index.html" (
    powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\serve.ps1"
    goto :end
)

echo Could not find a built copy of Rapporteur or Node.js.
pause

:end
endlocal
