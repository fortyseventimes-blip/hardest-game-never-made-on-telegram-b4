# client/join-game.ps1
# Запускает UT3 у второго игрока (Красногорск) и подключает к хосту.
#   .\join-game.ps1 -HostIp 26.x.x.x   — прямое подключение по IP хоста.
#   .\join-game.ps1                     — просто запуск: искать сервер во вкладке LAN.

param([string]$HostIp)

$ErrorActionPreference = 'Stop'
$common = Join-Path $PSScriptRoot 'common'
if (-not (Test-Path (Join-Path $common 'config.ps1'))) { $common = Join-Path $PSScriptRoot '..\common' }
. (Join-Path $common 'config.ps1')

$exe = Get-Ut3Exe
if (-not $exe) { throw "UT3 не найден. Сначала запустите установку (deploy-client.bat)." }

if ($HostIp) {
    Write-Step "Подключаюсь к хосту $HostIp ..."
    Start-Process -FilePath $exe -ArgumentList @($HostIp) -WorkingDirectory (Split-Path $exe)
} else {
    Write-Step "Запускаю UT3. Найдите сервер во вкладке LAN (Join Game -> LAN)."
    Write-Host  "    Если хост не виден — откройте консоль (~) и введите:  open <IP-хоста>"
    Start-Process -FilePath $exe -WorkingDirectory (Split-Path $exe)
}
