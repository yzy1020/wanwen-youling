Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

function Get-WanwenRuntime {
    $projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
    $sha = [Security.Cryptography.SHA256]::Create()
    try { $hash = [BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($projectRoot.ToLowerInvariant()))).Replace('-', '').Substring(0, 16) }
    finally { $sha.Dispose() }
    $directory = Join-Path ([IO.Path]::GetTempPath()) ('wanwen-offline-' + $hash)
    [IO.Directory]::CreateDirectory($directory) | Out-Null
    return @{ Root = $projectRoot; Hash = $hash; State = (Join-Path $directory 'runtime.json'); Log = (Join-Path $directory 'server.log') }
}

function Get-WanwenState($Runtime) {
    if (-not [IO.File]::Exists($Runtime.State)) { return $null }
    try { return ([IO.File]::ReadAllText($Runtime.State, [Text.Encoding]::UTF8) | ConvertFrom-Json) }
    catch { return $null }
}

function Test-WanwenState($State, $Runtime) {
    if (-not $State -or $State.ProjectHash -ne $Runtime.Hash -or $State.Url -notmatch '^http://127\.0\.0\.1:\d{4,5}/$') { return $false }
    try {
        $response = Invoke-WebRequest -Uri ($State.Url + '__wanwen/status') -UseBasicParsing -TimeoutSec 2
        $status = $response.Content | ConvertFrom-Json
        return ($status.Name -eq 'wanwen-offline' -and $status.ProjectHash -eq $Runtime.Hash -and $status.Instance -eq $State.Instance)
    } catch { return $false }
}

function Show-WanwenError([string]$Message) {
    Add-Type -AssemblyName System.Windows.Forms
    [Windows.Forms.MessageBox]::Show($Message, 'Wanwen Offline', [Windows.Forms.MessageBoxButtons]::OK, [Windows.Forms.MessageBoxIcon]::Error) | Out-Null
}
