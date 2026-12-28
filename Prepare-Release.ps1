$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    node scripts/verify.mjs --source
    if ($LASTEXITCODE -ne 0) { throw 'Source checks failed.' }
    corepack.cmd yarn install --immutable
    if ($LASTEXITCODE -ne 0) { throw 'Yarn dependencies were not installed. Check registry access.' }
    corepack.cmd yarn release
    if ($LASTEXITCODE -ne 0) { throw 'Release checks failed. Do not submit dist.' }
    Write-Output "Build verified: $PSScriptRoot\dist\track-preview"
    Write-Output 'Complete manual checks in PUBLICATION.md before submission.'
} finally {
    Pop-Location
}
