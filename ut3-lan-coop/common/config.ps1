# common/config.ps1
# Общие настройки для host- и client-скриптов.
# Дот-сорсится: .  "$PSScriptRoot\..\common\config.ps1"
#
# Правьте значения под себя (имя/пароль сети, карта, число ботов).

# --- archive.org (сборка UT3) -------------------------------------------------
$Ut3ArchiveItem = 'ut3-ce-pc'                       # идентификатор айтема
$ArchiveMetaUrl = "https://archive.org/metadata/$Ut3ArchiveItem"
$ArchiveDlBase  = "https://archive.org/download/$Ut3ArchiveItem"

# --- пути установки -----------------------------------------------------------
$InstallRoot = Join-Path $env:USERPROFILE 'UT3-LAN'  # корень
$DownloadDir = Join-Path $InstallRoot 'download'     # куда качаем образ/архив
$GameDir     = Join-Path $InstallRoot 'UT3'          # распакованная игра

# --- Radmin VPN ---------------------------------------------------------------
# Имя и пароль ОДНОЙ общей сети — одинаковые у хоста и клиента.
$RadminNetworkName = 'ut3-coop'
$RadminNetworkPass = 'change-me-please'
# Официальная страница загрузки (прямой линк меняется от версии к версии,
# поэтому по умолчанию открываем сайт; при желании впишите прямой URL ниже).
$RadminSiteUrl      = 'https://www.radmin-vpn.com/'
$RadminInstallerUrl = ''                             # напр. '.../Radmin_VPN_x.x.exe'
$RadminWingetId     = 'Radmin.RadminVPN'             # для 'winget install'

# --- параметры матча ----------------------------------------------------------
$Ut3Map      = 'DM-Deck'                # карта (DM-Deck, DM-Sanctuary, ...)
$Ut3GameType = 'UTGame.UTDeathmatch'    # режим (UTDeathmatch, UTTeamGame, ...)
$Ut3NumPlay  = 6                        # всего слотов; боты добирают до этого числа

# --- вспомогательные функции --------------------------------------------------

function Write-Step { param([string]$Msg) Write-Host "==> $Msg" -ForegroundColor Cyan }
function Write-Warn2 { param([string]$Msg) Write-Host "!!  $Msg" -ForegroundColor Yellow }

function Get-Ut3Exe {
    <#  Ищет UT3.exe в установленной игре. Возвращает полный путь или $null. #>
    if (-not (Test-Path $GameDir)) { return $null }
    # Предпочитаем .../Binaries/UT3.exe (обычное расположение), иначе — любой UT3.exe.
    $all = Get-ChildItem -Path $GameDir -Filter 'UT3.exe' -Recurse -File -ErrorAction SilentlyContinue
    if (-not $all) { return $null }
    $bin = $all | Where-Object { $_.DirectoryName -match '\\Binaries' } | Select-Object -First 1
    if ($bin) { return $bin.FullName }
    return ($all | Select-Object -First 1).FullName
}

function Get-RadminIPv4 {
    <#  Возвращает IPv4-адрес адаптера Radmin VPN (диапазон 26.x/25.x) или $null. #>
    try {
        $ad = Get-NetAdapter -ErrorAction Stop |
              Where-Object { $_.InterfaceDescription -match 'Radmin' -or $_.Name -match 'Radmin' }
        foreach ($a in $ad) {
            $ip = Get-NetIPAddress -InterfaceIndex $a.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |
                  Select-Object -First 1
            if ($ip) { return $ip.IPAddress }
        }
    } catch { }
    # Фолбэк: ищем адрес из диапазона Radmin в выводе ipconfig.
    $m = (ipconfig) | Select-String -Pattern '2[56]\.\d+\.\d+\.\d+' | Select-Object -First 1
    if ($m) { return $m.Matches[0].Value }
    return $null
}
