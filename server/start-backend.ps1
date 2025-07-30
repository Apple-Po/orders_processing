# Change to the server directory
Set-Location -Path $PSScriptRoot

# Create Python virtual environment if it doesn't exist
if (-not (Test-Path "python\venv")) {
    Write-Host "Creating Python virtual environment..."
    python -m venv python\venv
}

# Activate virtual environment
$activateScript = "python\venv\Scripts\Activate.ps1"
if (Test-Path $activateScript) {
    . $activateScript
} else {
    Write-Error "Virtual environment activation script not found. Please ensure Python is installed correctly."
    exit 1
}

# Install requirements if needed
Write-Host "Installing/Updating Python dependencies..."
pip install -r python\requirements.txt

# Start the Flask application
Write-Host "Starting Flask server..."
python python\src\main.py 