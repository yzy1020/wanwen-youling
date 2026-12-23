param([switch]$NoBrowser)
. (Join-Path $PSScriptRoot 'common.ps1')
try {
    $runtime = Get-WanwenRuntime
    if (-not [IO.File]::Exists((Join-Path $runtime.Root 'dist\index.html'))) { throw 'The dist folder is missing. Extract the complete ZIP before starting.' }
    $state = Get-WanwenState $runtime
    if (-not (Test-WanwenState $state $runtime)) {
        $instance = [Guid]::NewGuid().ToString('N')
        $server = Join-Path $PSScriptRoot 'server.ps1'
        $powershellPath = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
        $arguments = @('-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $server + '"'), '-Root', ('"' + (Join-Path $runtime.Root 'dist') + '"'), '-StatePath', ('"' + $runtime.State + '"'), '-LogPath', ('"' + $runtime.Log + '"'), '-ProjectHash', $runtime.Hash, '-Instance', $instance)
        $serverProcess = Start-Process -FilePath $powershellPath -ArgumentList $arguments -WorkingDirectory $runtime.Root -WindowStyle Hidden -PassThru
        $ready = $false
        for ($attempt = 0; $attempt -lt 40; $attempt++) {
            $state = Get-WanwenState $runtime
            if ($state -and $state.Instance -eq $instance -and (Test-WanwenState $state $runtime)) { $ready = $true; break }
            if ($serverProcess.HasExited) { break }
            [Threading.Thread]::Sleep(250)
        }
        if (-not $ready) { throw ('Offline startup failed. Log: ' + $runtime.Log) }
    }
    if (-not $NoBrowser) { Start-Process -FilePath ($state.Url + '#home') }
    [pscustomobject]@{ Url = $state.Url; ProcessId = $state.ProcessId; Reusable = $true } | ConvertTo-Json -Compress
} catch {
    if ($NoBrowser) { throw }
    Show-WanwenError $_.Exception.Message
    exit 1
}
