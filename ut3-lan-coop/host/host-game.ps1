# host/host-game.ps1
# Поднимает UT3 DEDICATED-сервер в LAN-режиме с ботами и (по желанию) сразу
# заводит тебя на него вторым окном. Печатает Radmin-IP и команду подключения
# для напарника.
#
# Строка параметров повторяет то, что формирует UT3ServerManager (Form1.cs),
# поэтому GUI-приложение собирать не нужно.

$ErrorActionPreference = 'Stop'
$common = Join-Path $PSScriptRoot 'common'
if (-not (Test-Path (Join-Path $common 'config.ps1'))) { $common = Join-Path $PSScriptRoot '..\common' }
. (Join-Path $common 'config.ps1')

$exe = Get-Ut3Exe
if (-not $exe) {
    throw "Не найден Binaries\UT3.exe. Впишите папку игры в `$GameDir внутри common\config.ps1."
}
$workDir = Split-Path $exe
Write-Step "UT3: $exe"

# --- брандмауэр (чтобы напарник достучался по Radmin) -------------------------
try { . (Join-Path $common 'firewall.ps1') } catch { Write-Warn2 "Firewall: $($_.Exception.Message)" }

# --- строка запуска dedicated LAN-сервера (как в UT3ServerManager) ------------
$lan = $Ut3LanMatch.ToString().ToLower()      # true/false
$srv = "server $Ut3Map" +
       "?numplay=$Ut3NumPlay" +
       "?maxplayers=$Ut3MaxPlayers" +
       "?vsbots=$Ut3VsBots" +
       "?botskill=$Ut3BotSkill" +
       "?timelimit=$Ut3TimeLimit" +
       "?goalscore=$Ut3GoalScore" +
       "?game=$Ut3GameMode" +
       "?bIsDedicated=true" +
       "?bIsLanMatch=$lan" +
       "?bShouldAdvertise=true" +
       "?bAllowJoinInProgress=true" +
       "?AdminPassword=$Ut3AdminPass" +
       " -port=$Ut3ServerPort -nohomedir -unattended -log"

Write-Step "Запускаю dedicated LAN-сервер:"
Write-Host  "    $srv"
Start-Process -FilePath $exe -ArgumentList $srv -WorkingDirectory $workDir

# --- сведения для подключения -------------------------------------------------
$ip = Get-RadminIPv4
Write-Host ""
Write-Step "Сервер поднят. Данные для напарника (Красногорск):"
if ($ip) {
    Write-Host "    Твой Radmin-IP: $ip" -ForegroundColor Green
    Write-Host "    В игре консоль (~) и команда:  open $ip`:$Ut3ServerPort"
} else {
    Write-Warn2 "Адаптер Radmin не найден — запусти Radmin VPN и присоединись к сети."
}
Write-Host "    Либо: вкладка LAN в браузере серверов (Radmin даёт broadcast)."
Write-Host ""

# --- зайти на свой сервер вторым окном ----------------------------------------
if ($Ut3JoinSelf) {
    Start-Sleep -Seconds 6
    Write-Step "Захожу на свой сервер (127.0.0.1)..."
    Start-Process -FilePath $exe -ArgumentList "127.0.0.1:$Ut3ServerPort" -WorkingDirectory $workDir
}
