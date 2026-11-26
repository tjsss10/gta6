# Removes the old TiDB settings (no longer used) and deploys to production. Writes a short log to deploy.log.
Set-Location (Split-Path $PSScriptRoot -Parent)
function Invoke-Vercel { & "C:\Program Files\nodejs\npx.cmd" --yes vercel@67.0.0 @args }
$log = @()
foreach ($k in 'DB_HOST', 'DB_PORT', 'DB_USER', 'DB_NAME', 'DB_SSL') {
  Invoke-Vercel env rm $k production --yes 2>&1 | Out-Null
  $log += "removed $k (exit $LASTEXITCODE)"
}
$out = Invoke-Vercel deploy --prod --yes 2>&1 | Out-String
$log += ($out -split "`n" | Where-Object { $_ -match 'Production|Aliased|Ready|Error|error' })
$log += 'DEPLOY-DONE'
$log | Set-Content -Path deploy.log -Encoding ascii
