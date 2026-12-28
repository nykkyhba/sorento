@echo off
cd /d "%~dp0"
node mail-start.js
if errorlevel 1 pause
