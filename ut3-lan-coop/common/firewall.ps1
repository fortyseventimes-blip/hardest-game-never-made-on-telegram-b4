# common/firewall.ps1
# Открывает Windows Firewall под UT3-сервер, чтобы напарник по сети Radmin
# смог подключиться. Требует прав администратора (deploy-host.bat поднимает их).
#
# Открываем И саму программу UT3.exe (все порты этого процесса), И явные UDP-порты
# из PortInfo.txt тула UT3ServerManager — для надёжности.
# Файл дот-сорсится из host-game.ps1 или запускается напрямую.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'config.ps1')

function Test-Admin {
    $id = [Security.Principal.WindowsIdentity]::GetCurrent()
    (New-Object Security.Principal.WindowsPrincipal($id)).IsInRole(
        [Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Add-Ut3FirewallRules {
    if (-not (Test-Admin)) {
        Write-Warn2 "Нет прав администратора — правило брандмауэра не создано."
        Write-Warn2 "Запустите deploy-host.bat от имени администратора (он поднимает права)."
        return
    }

    $exe = Get-Ut3Exe
    if ($exe) {
        if (-not (Get-NetFirewallRule -DisplayName 'UT3 Server (program)' -ErrorAction SilentlyContinue)) {
            New-NetFirewallRule -DisplayName 'UT3 Server (program)' -Direction Inbound `
                -Program $exe -Action Allow -Profile Any -Protocol Any | Out-Null
            Write-Step "Правило для UT3.exe добавлено."
        } else { Write-Step "Правило для UT3.exe уже есть." }
    }

    if (-not (Get-NetFirewallRule -DisplayName 'UT3 Server (UDP ports)' -ErrorAction SilentlyContinue)) {
        New-NetFirewallRule -DisplayName 'UT3 Server (UDP ports)' -Direction Inbound `
            -Action Allow -Profile Any -Protocol UDP -LocalPort $Ut3UdpPorts | Out-Null
        Write-Step "Правило для UDP-портов ($($Ut3UdpPorts -join ', ')) добавлено."
    } else { Write-Step "Правило для UDP-портов уже есть." }
}

Add-Ut3FirewallRules
