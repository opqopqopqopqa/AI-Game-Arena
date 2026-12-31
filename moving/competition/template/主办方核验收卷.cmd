@echo off
chcp 65001 >nul
node "%~dp0计时与收卷\verify.cjs"
set "rc=%errorlevel%"
pause
exit /b %rc%
