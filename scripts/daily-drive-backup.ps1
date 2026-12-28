$ErrorActionPreference = "Stop"
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$runner = Join-Path $projectRoot "node_modules\.bin\tsx.cmd"
$script = Join-Path $PSScriptRoot "daily-drive-backup.ts"
$logFolder = Join-Path $env:LOCALAPPDATA "Agackabugu\logs"
$logFile = Join-Path $logFolder "drive-backup.log"
New-Item -ItemType Directory -Path $logFolder -Force | Out-Null
Set-Location $projectRoot
"[$(Get-Date -Format o)] Drive yedeği başlatılıyor." | Add-Content -LiteralPath $logFile -Encoding utf8
& $runner $script *>> $logFile
if ($LASTEXITCODE -ne 0) {
  "[$(Get-Date -Format o)] Drive yedeği başarısız. Çıkış kodu: $LASTEXITCODE" | Add-Content -LiteralPath $logFile -Encoding utf8
  exit $LASTEXITCODE
}
"[$(Get-Date -Format o)] Drive yedeği tamamlandı." | Add-Content -LiteralPath $logFile -Encoding utf8
