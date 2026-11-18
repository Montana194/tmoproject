@echo off
title TMDA TrafficGuard - Online Cloudflare Tunnel
echo ========================================================
echo         TMDA TrafficGuard - Auto Cloudflare Tunnel
echo ========================================================
echo.

:: 1. Check Laravel Backend (Port 8000)
netstat -ano | findstr ":8000 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [*] Starting Laravel Backend on port 8000...
    start "TrafficGuard Backend" /min cmd /c "cd /d c:\laragon\www\projectfinal\backend && php artisan serve --host=0.0.0.0 --port=8000"
    timeout /t 3 /nobreak >nul
) else (
    echo [OK] Laravel Backend is running on port 8000.
)

:: 2. Check React Frontend (Port 3000)
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul
if errorlevel 1 (
    echo [*] Starting React Frontend on port 3000 (Please wait 10s)...
    start "TrafficGuard Frontend" /min cmd /c "cd /d c:\laragon\www\projectfinal\react-frontend && npm start"
    timeout /t 10 /nobreak >nul
) else (
    echo [OK] React Frontend is running on port 3000.
)

echo.
echo ========================================================
echo   Connecting Cloudflare Tunnel...
echo   (Keep this window OPEN while using/sharing the link)
echo ========================================================
echo.

c:\laragon\bin\cloudflared.exe tunnel --url http://localhost:3000
pause
