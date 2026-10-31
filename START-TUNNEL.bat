@echo off
title TMDA TrafficGuard - Online Cloudflare Tunnel
echo ========================================================
echo   Starting TMDA TrafficGuard Cloudflare Tunnel...
echo   (Keep this window OPEN while sharing the link)
echo ========================================================
echo.
c:\laragon\bin\cloudflared.exe tunnel --url http://localhost:3000
pause
