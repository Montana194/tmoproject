@echo off
title TMDA TrafficGuard - Custom Domain (tmda-trafficguard.loca.lt)
echo ================================================================
echo   Starting TMDA TrafficGuard Custom Subdomain Online...
echo   Domain: https://tmda-trafficguard.loca.lt
echo   (Keep this window OPEN while using/sharing the link)
echo ================================================================
echo.
npx localtunnel --port 3000 --subdomain tmda-trafficguard
pause
