@echo off
title Chess Coach
cd /d "%~dp0"

rem Look for the Python environment inside the project first, then two folders up.
set "PY=%~dp0.venv\Scripts\python.exe"
if not exist "%PY%" set "PY=%~dp0..\..\.venv\Scripts\python.exe"
if not exist "%PY%" (
    echo Could not find a Python environment.
    echo Create one in this folder with:
    echo   python -m venv .venv
    echo   .venv\Scripts\python -m pip install -r requirements.txt
    pause
    exit /b 1
)

echo Starting Chess Coach. Your browser opens in a moment.
echo Keep this window open while you use the app. Close it to stop the app.
echo.
"%PY%" -m streamlit run app.py

echo.
echo Chess Coach has stopped.
pause
