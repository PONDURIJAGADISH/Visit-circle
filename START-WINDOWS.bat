@echo off
title Visit Circle
cd /d "%~dp0"
where py >nul 2>nul && (py server.py & goto :end)
where python >nul 2>nul && (python server.py & goto :end)
echo.
echo  Python is not installed on this computer.
echo  1. Download it from https://www.python.org/downloads/
echo  2. In the installer, tick "Add Python to PATH".
echo  3. Double-click START-WINDOWS.bat again.
echo.
:end
pause
