@echo off
cd /d "%~dp0"
call python\venv\Scripts\activate
cd python\src
python main.py 