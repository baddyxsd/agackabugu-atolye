$ErrorActionPreference = "Stop"
$taskName = "AgackabuguAtolyeDbBackup"
$backupScript = Join-Path $PSScriptRoot "daily-drive-backup.ps1"
$action = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$backupScript`""
& schtasks.exe /Create /SC DAILY /ST 00:00 /TN $taskName /TR $action /F /RL LIMITED /IT
if ($LASTEXITCODE -ne 0) { throw "Günlük Drive yedekleme görevi oluşturulamadı." }
Write-Output "Günlük 00:00 Google Drive yedekleme görevi oluşturuldu: $taskName"
