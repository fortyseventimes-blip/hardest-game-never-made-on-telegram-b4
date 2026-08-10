# common/radmin.ps1
# Устанавливает Radmin VPN (если ещё не установлен) и подсказывает, как
# создать / присоединиться к общей сети.
#
# Radmin VPN сам НЕ управляется из командной строки — сеть создаётся кликами
# в его окне. Скрипт лишь ставит клиент и печатает имя/пароль вашей сети.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'config.ps1')

function Test-RadminInstalled {
    if (Get-Process -Name 'RvControlSvc','RvRpcService','Radmin*' -ErrorAction SilentlyContinue) { return $true }
    $paths = @(
        "$env:ProgramFiles\Radmin VPN\RvControl.exe",
        "${env:ProgramFiles(x86)}\Radmin VPN\RvControl.exe"
    )
    return [bool]($paths | Where-Object { Test-Path $_ })
}

if (Test-RadminInstalled) {
    Write-Step "Radmin VPN уже установлен."
} else {
    Write-Step "Устанавливаю Radmin VPN..."
    $installed = $false

    # 1) пробуем winget (тихая установка).
    if (Get-Command winget -ErrorAction SilentlyContinue) {
        try {
            winget install --id $RadminWingetId -e --silent `
                --accept-package-agreements --accept-source-agreements
            if ($LASTEXITCODE -eq 0) { $installed = $true }
        } catch { }
    }

    # 2) прямой инсталлятор, если указан URL.
    if (-not $installed -and $RadminInstallerUrl) {
        try {
            $inst = Join-Path $env:TEMP 'Radmin_VPN_setup.exe'
            & curl.exe -L --retry 5 -o $inst $RadminInstallerUrl
            if (Test-Path $inst) { Start-Process -FilePath $inst -ArgumentList '/S' -Wait; $installed = $true }
        } catch { }
    }

    # 3) фолбэк — открыть сайт и попросить поставить вручную.
    if (-not $installed) {
        Write-Warn2 "Автоустановка не удалась. Открываю сайт Radmin VPN —"
        Write-Warn2 "скачайте и установите вручную, затем запустите скрипт снова."
        Start-Process $RadminSiteUrl
        Read-Host "Нажмите Enter, когда установите Radmin VPN"
    }
}

Write-Host ""
Write-Step "Настройка сети Radmin VPN (делается в окне Radmin VPN):"
Write-Host "  Хост   (Франкфурт): 'Создать сеть' -> Имя: $RadminNetworkName  Пароль: $RadminNetworkPass"
Write-Host "  Клиент (Красногорск): 'Присоединиться к сети' -> те же Имя и Пароль."
Write-Host "  После этого обе машины видят друг друга как в одной локалке."
Write-Host ""
