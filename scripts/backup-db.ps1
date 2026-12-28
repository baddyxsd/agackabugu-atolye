$ErrorActionPreference = "Stop"
$scriptPath = Join-Path $PSScriptRoot "backup_db.py"
$pythonCommand = Get-Command python -ErrorAction Stop
& $pythonCommand.Source $scriptPath
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
