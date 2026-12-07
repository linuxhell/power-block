# Power Block Lite — atualizador para Windows (instalação "sem empacotar")
#   powershell -ExecutionPolicy Bypass -File pb-update.ps1               (atualiza)
#   powershell -ExecutionPolicy Bypass -File pb-update.ps1 -InstallTask  (agenda a cada 3 h)
param([string]$Dir = "$env:LOCALAPPDATA\PowerBlockLite", [switch]$InstallTask)
$ErrorActionPreference = 'Stop'
if ($InstallTask) {
    $action = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Dir `"$Dir`""
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 3)
    Register-ScheduledTask -TaskName 'PowerBlockLiteUpdate' -Action $action -Trigger $trigger -Force | Out-Null
    Write-Host 'Tarefa agendada: PowerBlockLiteUpdate'
    exit 0
}
$rels = Invoke-RestMethod 'https://api.github.com/repos/linuxhell/power-block/releases?per_page=30'
$rel = $rels | Where-Object { -not $_.draft -and -not $_.prerelease -and $_.tag_name -like 'lite-v*' } |
    Sort-Object { [version](($_.tag_name -replace '^lite-v','') -replace '^(\d+\.\d+\.\d+\.\d+).*','$1') } -Descending | Select-Object -First 1
$new = $rel.tag_name -replace '^lite-v',''
$cur = if (Test-Path "$Dir\manifest.json") { (Get-Content "$Dir\manifest.json" -Raw | ConvertFrom-Json).version } else { '' }
if ($new -eq $cur) { Write-Host "Power Block Lite $cur já está atualizado."; exit 0 }
$asset = $rel.assets | Where-Object { $_.name -like '*.chromium.zip' } | Select-Object -First 1
$tmp = Join-Path $env:TEMP ("pb-" + [guid]::NewGuid())
New-Item -ItemType Directory $tmp | Out-Null
Invoke-WebRequest $asset.browser_download_url -OutFile "$tmp\pb.zip"
Expand-Archive "$tmp\pb.zip" "$tmp\x"
New-Item -ItemType Directory -Force $Dir | Out-Null
robocopy "$tmp\x" $Dir /MIR /XF manifest.json /NJH /NJS /NFL /NDL | Out-Null
Copy-Item "$tmp\x\manifest.json" "$Dir\manifest.json" -Force
Remove-Item $tmp -Recurse -Force
Write-Host "Power Block Lite atualizado: $cur -> $new em $Dir"
