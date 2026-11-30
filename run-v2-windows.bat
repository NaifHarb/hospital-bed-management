@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    py -3 -m venv .venv || goto fail
)
".venv\Scripts\python.exe" -m pip install -r requirements-v2.txt || goto fail
".venv\Scripts\python.exe" -m hospital --open %*
if errorlevel 1 goto fail
exit /b 0
:fail
echo Install Python 3.11+ and ensure pip can download the dependencies.
pause
exit /b 1
