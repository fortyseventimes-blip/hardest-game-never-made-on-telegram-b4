# common/install-from-iso.ps1
# Устанавливает UT3 из локального ISO — ОДИН РАЗ, только если игра ещё не найдена.
# Идемпотентно: если Get-Ut3Exe уже находит установленную игру (напр.
# C:\Program Files (x86)\Unreal Tournament 3) — сразу выходим, ничего не делаем.
#
# Сам определяет тип образа:
#   * portable-рип (есть Binaries\UT3.exe) -> копирует файлы игры в $GameDir;
#   * установочный диск (есть Setup*.exe)  -> запускает установщик (ставьте в $GameDir).

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'config.ps1')

function Get-Ut3Iso {
    <#  Возвращает путь к .iso: явный $Ut3IsoPath, иначе лучший кандидат в $Ut3IsoDir. #>
    if ($Ut3IsoPath -and (Test-Path $Ut3IsoPath)) { return $Ut3IsoPath }
    if (-not (Test-Path $Ut3IsoDir)) { return $null }
    $isos = Get-ChildItem -Path $Ut3IsoDir -Filter '*.iso' -File -ErrorAction SilentlyContinue
    if (-not $isos) { return $null }
    # Предпочитаем образ с "ut3"/"unreal" в имени, иначе — самый большой.
    $named = $isos | Where-Object { $_.Name -match '(?i)ut3|unreal' } |
             Sort-Object Length -Descending | Select-Object -First 1
    if ($named) { return $named.FullName }
    return ($isos | Sort-Object Length -Descending | Select-Object -First 1).FullName
}

function Install-Ut3FromIso {
    if (Get-Ut3Exe) { Write-Step "UT3 уже установлен — установка из ISO не нужна."; return }

    $iso = Get-Ut3Iso
    if (-not $iso) {
        Write-Warn2 "ISO не найден (искал: $Ut3IsoDir). Укажите путь в `$Ut3IsoPath (config.ps1)."
        Write-Warn2 "Либо установите игру вручную и впишите её папку в `$GameDir."
        return
    }
    Write-Step "Монтирую образ: $iso"
    New-Item -ItemType Directory -Force -Path $GameDir | Out-Null

    $img = Mount-DiskImage -ImagePath $iso -PassThru
    try {
        $drive = ($img | Get-Volume).DriveLetter + ':\'
        Write-Step "Смонтировано как $drive"

        $portable = Get-ChildItem -Path $drive -Filter 'UT3.exe' -Recurse -File -ErrorAction SilentlyContinue |
                    Where-Object { $_.DirectoryName -match '\\Binaries' } | Select-Object -First 1
        if ($portable) {
            Write-Step "Portable-сборка — копирую файлы игры в $GameDir (может занять пару минут)..."
            Copy-Item -Path (Join-Path $drive '*') -Destination $GameDir -Recurse -Force
        } else {
            $setup = Get-ChildItem -Path $drive -Filter 'Setup*.exe' -File -ErrorAction SilentlyContinue |
                     Select-Object -First 1
            Write-Warn2 "Это установочный диск (не portable)."
            Write-Warn2 "Запускаю установщик — доведите установку ВРУЧНУЮ (папка: $GameDir);"
            Write-Warn2 "розничный диск может спросить ключ продукта."
            if ($setup) { Start-Process -FilePath $setup.FullName -Wait }
            else { Start-Process $drive; Read-Host "Установите игру и нажмите Enter" }
        }
    } finally {
        Dismount-DiskImage -ImagePath $iso | Out-Null
        Write-Step "Образ размонтирован."
    }

    if (Get-Ut3Exe) { Write-Step "Готово: $(Get-Ut3Exe)" }
    else {
        Write-Warn2 "UT3.exe пока не найден. Если ставили розничный диск — впишите папку"
        Write-Warn2 "установки в `$GameDir внутри common\config.ps1."
    }
}

Install-Ut3FromIso
