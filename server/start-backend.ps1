$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $scriptPath

# Activate virtual environment
& ".\python\venv\Scripts\Activate.ps1"

# Change to src directory and run the server
Set-Location "python\src"
python main.py 