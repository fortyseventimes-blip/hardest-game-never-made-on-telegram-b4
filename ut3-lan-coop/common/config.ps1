# common/config.ps1
# Общие настройки host/client. Дот-сорсится другими скриптами.
# Игра предполагается УЖЕ УСТАНОВЛЕННОЙ локально (сборка ut3-ce).
#
# Значения параметров сервера совпадают с тем, что формирует UT3ServerManager
# (Form1.cs), поэтому результат тот же, но без сборки C#-приложения.

# --- где лежит игра -----------------------------------------------------------
# Впишите папку установки UT3 (в ней есть подпапка Binaries\UT3.exe).
# Пусто -> скрипт попробует найти игру в стандартных местах автоматически.
$GameDir = ''      # напр. 'D:\Games\Unreal Tournament 3'

# Куда UT3 пишет пользовательские конфиги/сейвы (INI: UTEngine.ini, UTGame.ini):
$Ut3UserConfigDir = Join-Path $env:USERPROFILE 'Documents\My Games\Unreal Tournament 3\UTGame\Config'

# --- ISO с игрой (устанавливается на диск один раз) ---------------------------
# Если игра ещё не установлена, скрипт смонтирует ISO и поставит её в $GameDir.
$Ut3IsoPath = ''                                   # явный путь к .iso (необязат.)
$Ut3IsoDir  = Join-Path $env:USERPROFILE 'Downloads'  # где искать .iso, если путь пуст

# --- Radmin VPN (виртуальная LAN между Франкфуртом и Красногорском) -----------
# Имя и пароль ОДНОЙ общей сети — одинаковые у хоста и клиента.
$RadminNetworkName  = 'ut3-coop'
$RadminNetworkPass  = 'change-me-please'
$RadminSiteUrl      = 'https://www.radmin-vpn.com/'
$RadminInstallerUrl = ''                       # прямой URL инсталлятора (необязат.)
$RadminWingetId     = 'Radmin.RadminVPN'

# --- параметры сервера (как в UT3ServerManager) -------------------------------
$Ut3Map        = 'DM-Deck'                # карта
$Ut3GameMode   = 'UTGame.UTDeathmatch'    # режим (UTDeathmatch, UTTeamGame, ...)
$Ut3NumPlay    = 6                         # желаемое число участников (боты добирают)
$Ut3MaxPlayers = 8                         # потолок слотов
$Ut3VsBots     = 1                         # соотношение ботов (0 = без ботов)
$Ut3BotSkill   = 4                         # сложность ботов 0..7
$Ut3TimeLimit  = 20                        # лимит времени (мин), 0 = без лимита
$Ut3GoalScore  = 0                         # лимит фрагов, 0 = без лимита
$Ut3ServerPort = 7777                      # UDP-порт сервера
$Ut3AdminPass  = 'admin'                   # пароль администратора сервера
$Ut3LanMatch   = $true                     # LAN-режим (без GameSpy/мастер-сервера)
$Ut3JoinSelf   = $true                     # хосту: сразу зайти на свой сервер вторым окном

# UDP-порты UT3, которые нужно открыть в брандмауэре (из PortInfo.txt тула):
$Ut3UdpPorts = @(6500, 6515, 7777, 13000, 13139, 27900)

# --- вспомогательные функции --------------------------------------------------
function Write-Step  { param([string]$Msg) Write-Host "==> $Msg" -ForegroundColor Cyan }
function Write-Warn2 { param([string]$Msg) Write-Host "!!  $Msg" -ForegroundColor Yellow }

function Get-Ut3Exe {
    <#  Находит Binaries\UT3.exe в локальной установке. Возвращает путь или $null. #>
    $roots = @()
    if ($GameDir) { $roots += $GameDir }
    $roots += @(
        (Join-Path ${env:ProgramFiles(x86)} 'Steam\steamapps\common\Unreal Tournament 3'),
        (Join-Path $env:ProgramFiles 'Unreal Tournament 3'),
        (Join-Path ${env:ProgramFiles(x86)} 'Unreal Tournament 3'),
        (Join-Path $env:USERPROFILE 'UT3-LAN\UT3')
    )
    foreach ($r in $roots) {
        if (-not $r) { continue }
        $direct = Join-Path $r 'Binaries\UT3.exe'
        if (Test-Path $direct) { return $direct }
        if (Test-Path $r) {
            $hit = Get-ChildItem -Path $r -Filter 'UT3.exe' -Recurse -File -ErrorAction SilentlyContinue |
                   Where-Object { $_.DirectoryName -match '\\Binaries' } | Select-Object -First 1
            if ($hit) { return $hit.FullName }
        }
    }
    return $null
}

function Get-RadminIPv4 {
    <#  IPv4-адрес адаптера Radmin VPN (диапазон 26.x/25.x) или $null. #>
    try {
        $ad = Get-NetAdapter -ErrorAction Stop |
              Where-Object { $_.InterfaceDescription -match 'Radmin' -or $_.Name -match 'Radmin' }
        foreach ($a in $ad) {
            $ip = Get-NetIPAddress -InterfaceIndex $a.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
                  Select-Object -First 1
            if ($ip) { return $ip.IPAddress }
        }
    } catch { }
    $m = (ipconfig) | Select-String -Pattern '2[56]\.\d+\.\d+\.\d+' | Select-Object -First 1
    if ($m) { return $m.Matches[0].Value }
    return $null
}
