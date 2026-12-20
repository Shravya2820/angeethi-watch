param([switch]$Container)
$root = Split-Path $PSScriptRoot -Parent

# Bundle Cedar policies into the Lambda package
Remove-Item "$root/backend/policies" -Recurse -Force -ErrorAction SilentlyContinue
Copy-Item "$root/policies/cedar" "$root/backend/policies" -Recurse

Push-Location "$root/infra"
if ($Container) { sam build --use-container } else { sam build }
if ($LASTEXITCODE -eq 0) { sam deploy }
Pop-Location
