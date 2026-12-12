# Ruleaza toate portile de calitate. Compatibil cu PowerShell 5.1.
# Utilizare: powershell -ExecutionPolicy Bypass -File scripts\check-all.ps1 [-SkipE2E]
param([switch]$SkipE2E)

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$results = New-Object System.Collections.ArrayList

function Invoke-Gate {
    param([string]$Name, [string]$Dir, [scriptblock]$Cmd)
    Write-Host ""
    Write-Host "=== $Name ===" -ForegroundColor Cyan
    Push-Location $Dir
    $global:LASTEXITCODE = 0
    try {
        & $Cmd
        $code = $global:LASTEXITCODE
    } catch {
        Write-Host $_.Exception.Message -ForegroundColor Red
        $code = 1
    } finally {
        Pop-Location
    }
    [void]$results.Add([pscustomobject]@{ Name = $Name; Code = $code })
}

Invoke-Gate 'pytest' (Join-Path $root 'backend') {
    py -m pytest -q
    # Cod 5 = nicio suita de teste inca (backend/tests lipseste): nu e esec.
    if ($global:LASTEXITCODE -eq 5) { $global:LASTEXITCODE = 0 }
}
Invoke-Gate 'tsc -b'            (Join-Path $root 'Frontend')      { npx.cmd tsc -b }
Invoke-Gate 'build'             (Join-Path $root 'Frontend')      { npm.cmd run build }
Invoke-Gate 'lint'              (Join-Path $root 'Frontend')      { npm.cmd run lint }
if (-not $SkipE2E) {
    Invoke-Gate 'playwright'    (Join-Path $root 'Frontend\e2e')  { npx.cmd playwright test }
}
Invoke-Gate 'openspec validate' $root                             { openspec validate --all --strict }

Write-Host ""
Write-Host "=== Rezumat ===" -ForegroundColor Cyan
$failed = 0
foreach ($r in $results) {
    if ($r.Code -eq 0) {
        Write-Host ("  OK     {0}" -f $r.Name) -ForegroundColor Green
    } else {
        Write-Host ("  ESEC    {0} (cod {1})" -f $r.Name, $r.Code) -ForegroundColor Red
        $failed++
    }
}
if ($failed -gt 0) {
    Write-Host "$failed porti esuate." -ForegroundColor Red
    exit 1
}
Write-Host "Toate portile sunt verzi." -ForegroundColor Green
exit 0
