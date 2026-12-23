param([switch]$Quiet)
. (Join-Path $PSScriptRoot 'common.ps1')
try {
    $runtime = Get-WanwenRuntime
    $state = Get-WanwenState $runtime
    if (Test-WanwenState $state $runtime) {
        Invoke-WebRequest -Uri ($state.Url + '__wanwen/stop') -Method Post -Headers @{ 'X-Wanwen-Token' = $state.Instance } -UseBasicParsing -TimeoutSec 3 | Out-Null
    }
    if (-not $Quiet) { Write-Output 'Wanwen offline service stopped. Saved browser progress is retained.' }
} catch {
    if ($Quiet) { throw }
    Show-WanwenError $_.Exception.Message
    exit 1
}
