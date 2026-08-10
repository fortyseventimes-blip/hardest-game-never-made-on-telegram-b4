# client/join-game.ps1
# Запускает UT3 у второго игрока (Красногорск) и подключает к серверу хоста.
#   .\join-game.ps1 -HostIp 26.x.x.x         — подключение по Radmin-IP хоста.
#   .\join-game.ps1 -HostIp 26.x.x.x -Port 7777
#   .\join-game.ps1                          — просто запуск: искать во вкладке LAN.

param(
    [string]$HostIp,
    [int]$Port
)

$ErrorActionPreference = 'Stop'
$common = Join-Path $PSScriptRoot 'common'
if (-not (Test-Path (Join-Path $common 'config.ps1'))) { $common = Join-Path $PSScriptRoot '..\common' }
. (Join-Path $common 'config.ps1')

if (-not $Port) { $Port = $Ut3ServerPort }

$exe = Get-Ut3Exe
if (-not $exe) {
    throw "Не найден Binaries\UT3.exe. Впишите папку игры в `$GameDir внутри common\config.ps1."
}
$workDir = Split-Path $exe

if ($HostIp) {
    Write-Step "Подключаюсь к серверу $HostIp`:$Port ..."
    Start-Process -FilePath $exe -ArgumentList "$HostIp`:$Port" -WorkingDirectory $workDir
} else {
    Write-Step "Запускаю UT3. Найдите сервер во вкладке LAN (Join Game -> LAN)."
    Write-Host  "    Если хост не виден — консоль (~):  open <IP-хоста>:$Port"
    Start-Process -FilePath $exe -WorkingDirectory $workDir
}
