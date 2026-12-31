@echo off
chcp 65001 >nul
cd /d "%~dp0"
title AI - Match Timer
node ".\计时与收卷\timer.cjs" watch
echo.
pause
