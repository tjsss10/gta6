# Adds the secret settings to your Vercel project. You type each value; nothing is saved in this folder.
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File scripts\setup-vercel-env.ps1
$ErrorActionPreference = 'Stop'
$env:Path = "C:\Program Files\nodejs;" + $env:Path + ";" + $env:APPDATA + "\npm"
Set-Location (Split-Path $PSScriptRoot -Parent)

function Read-Plain([string]$prompt, [string]$default) {
  $v = Read-Host ($(if ($default) { "$prompt [$default]" } else { $prompt }))
  if (-not $v) { $v = $default }
  return $v.Trim()
}
function Read-Secret([string]$prompt) {
  $s = Read-Host $prompt -AsSecureString
  $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
  try { return [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
}
function Invoke-Vercel { & "C:\Program Files\nodejs\npx.cmd" --yes vercel@67.0.0 @args }
function Set-VercelEnv([string]$name, [string]$value) {
  if (-not $value) { Write-Host "  skipped $name (empty)" -ForegroundColor Yellow; return }
  Invoke-Vercel env rm $name production --yes 2>$null | Out-Null
  $value | Invoke-Vercel env add $name production | Out-Null
  Write-Host "  saved $name" -ForegroundColor Green
}

Write-Host ""
Write-Host "GTA VI Fan Hub - Vercel settings" -ForegroundColor Magenta
Write-Host "TiDB Cloud: open your cluster > Connect > 'General' to see host, port and user." -ForegroundColor Gray
Write-Host ""

$dbHost = Read-Plain "TiDB host (e.g. gateway01.ap-southeast-1.prod.aws.tidbcloud.com)" ""
$dbPort = Read-Plain "TiDB port" "4000"
$dbUser = Read-Plain "TiDB user (looks like xxxxxxxx.root)" ""
$dbPass = Read-Secret "TiDB password (hidden)"
$dbName = Read-Plain "Database name" "gta6"
Write-Host ""
Write-Host "Gmail: create an App Password at https://myaccount.google.com/apppasswords (needs 2-Step Verification)." -ForegroundColor Gray
$smtpUser = Read-Plain "Gmail address that sends reset emails" ""
$smtpPass = Read-Secret "Gmail App Password, 16 letters (hidden)"
$appUrl = Read-Plain "Public site address" "https://gta6-fanhub.vercel.app"

Write-Host ""
Write-Host "Saving to Vercel (production)..." -ForegroundColor Magenta
Set-VercelEnv "DB_HOST" $dbHost
Set-VercelEnv "DB_PORT" $dbPort
Set-VercelEnv "DB_USER" $dbUser
Set-VercelEnv "DB_PASSWORD" $dbPass
Set-VercelEnv "DB_NAME" $dbName
Set-VercelEnv "DB_SSL" "true"
Set-VercelEnv "SMTP_USER" $smtpUser
Set-VercelEnv "SMTP_PASS" $smtpPass
Set-VercelEnv "MAIL_FROM_NAME" "GTA VI Fan Hub"
Set-VercelEnv "APP_URL" $appUrl
$dbPass = $null; $smtpPass = $null
Write-Host ""
Write-Host "Done. Tell Claude 'env is set' and it will deploy." -ForegroundColor Green
