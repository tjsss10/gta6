# Turns on "forgot password" emails. You type the Gmail address and the 16-letter App Password (hidden).
# Make the App Password at https://myaccount.google.com/apppasswords (needs 2-Step Verification).
# Run from the project folder:  powershell -ExecutionPolicy Bypass -File scripts\set-gmail.ps1
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Vercel { & "C:\Program Files\nodejs\npx.cmd" --yes vercel@67.0.0 @args }
$user = (Read-Host "Gmail address that sends reset emails").Trim()
$s = Read-Host "Gmail App Password, 16 letters (hidden)" -AsSecureString
$b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s)
try { $p = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) }
if (-not $user -or -not $p) { Write-Host "Both values are needed. Run this again." -ForegroundColor Yellow; exit 1 }
Invoke-Vercel env add SMTP_USER --environment production --value $user --yes --force --no-sensitive 2>&1 | Out-Null
$p | Invoke-Vercel env add SMTP_PASS --environment production --yes --force --sensitive 2>&1 | Out-Null
$p = $null
Invoke-Vercel deploy --prod --yes 2>&1 | Out-Null
Write-Host "Done. Forgot-password emails are on." -ForegroundColor Green
