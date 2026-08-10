# host/host-game.ps1
# Запускает UT3 listen-сервером (хост + игрок в одном процессе) с ботами.
# Печатает ваш Radmin-IP, который нужно сообщить второму игроку.

$ErrorActionPreference = 'Stop'
$common = Join-Path $PSScriptRoot 'common'
if (-not (Test-Path (Join-Path $common 'config.ps1'))) { $common = Join-Path $PSScriptRoot '..\common' }
. (Join-Path $common 'config.ps1')

$exe = Get-Ut3Exe
if (-not $exe) { throw "UT3 не найден. Сначала запустите установку (deploy-host.bat)." }

$ip = Get-RadminIPv4
Write-Host ""
Write-Step "Ваш адрес в сети Radmin VPN: $(if($ip){$ip}else{'(адаптер Radmin не найден — запустите Radmin VPN)'})"
Write-Host "    Сообщите этот IP второму игроку — он введёт в консоли:  open $ip"
Write-Host ""

# URL listen-сервера: карта + режим + listen + число слотов (боты добирают).
$url = "$Ut3Map`?Game=$Ut3GameType`?listen`?numplay=$Ut3NumPlay"
Write-Step "Запускаю listen-сервер: $url"
Write-Host "    (Если авто-запуск капризничает — см. host\notes.md: Host Game -> LAN.)"
Start-Process -FilePath $exe -ArgumentList @($url, '-log') -WorkingDirectory (Split-Path $exe)
