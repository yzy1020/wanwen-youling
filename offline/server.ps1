param(
    [Parameter(Mandatory=$true)][string]$Root,
    [Parameter(Mandatory=$true)][string]$StatePath,
    [Parameter(Mandatory=$true)][string]$LogPath,
    [Parameter(Mandatory=$true)][string]$ProjectHash,
    [Parameter(Mandatory=$true)][string]$Instance,
    [int]$PreferredPort = 4876
)
Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'
$utf8 = New-Object Text.UTF8Encoding($false)
$rootPath = [IO.Path]::GetFullPath($Root).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
$running = $true
$listener = $null
$clients = New-Object 'System.Collections.Generic.List[object]'

function Write-Log([string]$Text) {
    [IO.File]::AppendAllText($LogPath, ([DateTime]::UtcNow.ToString('o') + ' ' + $Text + [Environment]::NewLine), $utf8)
}

function Send-Response($Stream, [int]$Status, [string]$Reason, [string]$ContentType, [byte[]]$Body, [bool]$HeadOnly = $false) {
    $header = "HTTP/1.1 $Status $Reason`r`nContent-Type: $ContentType`r`nContent-Length: $($Body.Length)`r`nConnection: close`r`nCache-Control: no-store`r`nX-Content-Type-Options: nosniff`r`n`r`n"
    $bytes = [Text.Encoding]::ASCII.GetBytes($header)
    $Stream.Write($bytes, 0, $bytes.Length)
    if (-not $HeadOnly -and $Body.Length -gt 0) { $Stream.Write($Body, 0, $Body.Length) }
    $Stream.Flush()
}

function Handle-Request($Client, [string]$HeaderText) {
    $stream = $Client.Stream
    $lines = $HeaderText.Split(@("`r`n"), [StringSplitOptions]::None)
    if ($lines[0] -notmatch '^(GET|HEAD|POST) (/\S*) HTTP/1\.[01]$') {
        Send-Response $stream 400 'Bad Request' 'text/plain; charset=utf-8' ($utf8.GetBytes('Bad request'))
        return
    }
    $method = $Matches[1]
    $target = $Matches[2].Split('?')[0]
    if ($target -eq '/__wanwen/status' -and $method -eq 'GET') {
        $status = @{ Name='wanwen-offline'; ProjectHash=$ProjectHash; Instance=$Instance; ProcessId=$PID } | ConvertTo-Json -Compress
        Send-Response $stream 200 'OK' 'application/json; charset=utf-8' ($utf8.GetBytes($status))
        return
    }
    if ($target -eq '/__wanwen/stop' -and $method -eq 'POST') {
        $validToken = $false
        foreach ($line in $lines) { if ($line -match '^X-Wanwen-Token:\s*(\S+)\s*$' -and $Matches[1] -ceq $Instance) { $validToken=$true } }
        if (-not $validToken) { Send-Response $stream 403 'Forbidden' 'text/plain; charset=utf-8' ($utf8.GetBytes('Forbidden')); return }
        Send-Response $stream 200 'OK' 'application/json; charset=utf-8' ($utf8.GetBytes('{"stopped":true}'))
        $script:running = $false
        return
    }
    if ($method -notin @('GET', 'HEAD')) { Send-Response $stream 405 'Method Not Allowed' 'text/plain; charset=utf-8' ($utf8.GetBytes('GET or HEAD required')); return }
    try {
        $relative = [Uri]::UnescapeDataString($target).TrimStart('/')
        if ($relative.IndexOf('\') -ge 0 -or $relative.IndexOf([char]0) -ge 0 -or $relative.IndexOf(':') -ge 0) { throw 'Invalid path' }
        if (-not $relative) { $relative = 'index.html' }
        $file = [IO.Path]::GetFullPath((Join-Path $rootPath $relative))
        if (-not $file.StartsWith($rootPath, [StringComparison]::OrdinalIgnoreCase)) { throw 'Invalid path' }
    } catch { Send-Response $stream 403 'Forbidden' 'text/plain; charset=utf-8' ($utf8.GetBytes('Forbidden')); return }
    $types = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.mjs'='text/javascript; charset=utf-8'; '.json'='application/json; charset=utf-8'; '.webp'='image/webp'; '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'; '.svg'='image/svg+xml'; '.woff'='font/woff'; '.woff2'='font/woff2'; '.txt'='text/plain; charset=utf-8' }
    $extension = [IO.Path]::GetExtension($file).ToLowerInvariant()
    if (-not $types.ContainsKey($extension) -or -not [IO.File]::Exists($file)) { Send-Response $stream 404 'Not Found' 'text/plain; charset=utf-8' ($utf8.GetBytes('Not found')) ($method -eq 'HEAD'); return }
    Send-Response $stream 200 'OK' $types[$extension] ([IO.File]::ReadAllBytes($file)) ($method -eq 'HEAD')
}

try {
    for ($port=$PreferredPort; $port -lt $PreferredPort+20; $port++) {
        $candidate = New-Object Net.Sockets.TcpListener([Net.IPAddress]::Loopback, $port)
        try { $candidate.Start(); $listener=$candidate; break } catch { $candidate.Stop() }
    }
    if (-not $listener) { throw 'No available loopback port in the startup range.' }
    $state = @{ Url=('http://127.0.0.1:' + $port + '/'); ProcessId=$PID; ProjectHash=$ProjectHash; Instance=$Instance; StartedAt=[DateTime]::UtcNow.ToString('o') } | ConvertTo-Json -Compress
    [IO.File]::WriteAllText($StatePath, $state, $utf8)
    Write-Log ('Ready on loopback port ' + $port)
    while ($running) {
        while ($listener.Pending() -and $clients.Count -lt 40) {
            $tcp = $listener.AcceptTcpClient()
            $stream = $tcp.GetStream()
            $stream.ReadTimeout=2000; $stream.WriteTimeout=5000
            $clients.Add(@{ Tcp=$tcp; Stream=$stream; Header=(New-Object IO.MemoryStream); Since=[DateTime]::UtcNow })
        }
        foreach ($client in $clients.ToArray()) {
            $done = $false
            try {
                if ($client.Stream.DataAvailable) {
                    $buffer = New-Object byte[] 8192
                    $count = $client.Stream.Read($buffer, 0, $buffer.Length)
                    if ($count -eq 0) { $done=$true }
                    else {
                        $client.Header.Write($buffer, 0, $count)
                        if ($client.Header.Length -gt 16384) { Send-Response $client.Stream 431 'Request Header Fields Too Large' 'text/plain; charset=utf-8' ($utf8.GetBytes('Header too large')); $done=$true }
                        else {
                            $header = [Text.Encoding]::ASCII.GetString($client.Header.ToArray())
                            $end = $header.IndexOf("`r`n`r`n")
                            if ($end -ge 0) { Handle-Request $client ($header.Substring(0,$end)); $done=$true }
                        }
                    }
                } elseif ($client.Tcp.Client.Poll(0, [Net.Sockets.SelectMode]::SelectRead) -and $client.Tcp.Available -eq 0) { $done=$true }
                if (([DateTime]::UtcNow-$client.Since).TotalSeconds -gt 5) { $done=$true }
            } catch { Write-Log ('Request failed: ' + $_.Exception.Message); $done=$true }
            if ($done) { $client.Header.Dispose(); $client.Stream.Dispose(); $client.Tcp.Close(); $clients.Remove($client) | Out-Null }
        }
        [Threading.Thread]::Sleep(10)
    }
} catch { Write-Log ('Server failed: ' + $_.Exception.Message); exit 1 }
finally {
    foreach ($client in $clients) { $client.Header.Dispose(); $client.Stream.Dispose(); $client.Tcp.Close() }
    if ($listener) { $listener.Stop() }
    Write-Log 'Server stopped'
}
