# common/download-ut3.ps1
# Скачивает сборку UT3 с archive.org и разворачивает её в $GameDir.
#
# Логика:
#   1. Запрашивает metadata API айтема и выбирает самый большой файл
#      (.iso / .zip / .7z / .rar) — не хардкодим имя файла.
#   2. Качает через BITS (с докачкой), фолбэк — curl.exe.
#   3. Разворачивает: ISO -> монтируем и копируем/ставим; архив -> распаковываем.
#   4. Находит UT3.exe и сообщает путь.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'config.ps1')

New-Item -ItemType Directory -Force -Path $DownloadDir | Out-Null
New-Item -ItemType Directory -Force -Path $GameDir     | Out-Null

# --- уже установлено? ---------------------------------------------------------
$exe = Get-Ut3Exe
if ($exe) { Write-Step "UT3 уже установлен: $exe"; return }

# --- 1. выбираем файл через metadata API -------------------------------------
Write-Step "Запрашиваю список файлов archive.org ($Ut3ArchiveItem)..."
$meta = Invoke-RestMethod -Uri $ArchiveMetaUrl -UseBasicParsing
if (-not $meta.files) { throw "Не удалось получить метадату айтема $Ut3ArchiveItem" }

$candidate = $meta.files |
    Where-Object { $_.name -match '\.(iso|zip|7z|rar)$' } |
    Sort-Object { [int64]($_.size) } -Descending |
    Select-Object -First 1

if (-not $candidate) { throw "В айтеме нет ISO/ZIP/7z/RAR файла для скачивания." }

$fileName = $candidate.name
$fileUrl  = "$ArchiveDlBase/$([uri]::EscapeDataString($fileName))"
$dest     = Join-Path $DownloadDir $fileName
$sizeGb   = [math]::Round([int64]$candidate.size / 1GB, 2)
Write-Step "Файл: $fileName (~$sizeGb ГБ)"

# --- 2. скачиваем (BITS с докачкой, фолбэк curl) ------------------------------
$needDownload = $true
if (Test-Path $dest) {
    $have = (Get-Item $dest).Length
    if ($have -eq [int64]$candidate.size) { $needDownload = $false; Write-Step "Файл уже скачан." }
    else { Write-Warn2 "Частичный файл ($have Б) — докачиваю." }
}

if ($needDownload) {
    $ok = $false
    try {
        Write-Step "Качаю через BITS (можно прервать и продолжить позже)..."
        Import-Module BitsTransfer -ErrorAction Stop
        Start-BitsTransfer -Source $fileUrl -Destination $dest -DisplayName 'UT3' -Description $fileName
        $ok = $true
    } catch {
        Write-Warn2 "BITS не сработал ($($_.Exception.Message)). Пробую curl.exe..."
    }
    if (-not $ok) {
        # curl.exe есть в Windows 10+; -C - = докачка.
        & curl.exe -L --retry 5 --retry-delay 5 -C - -o $dest $fileUrl
        if ($LASTEXITCODE -ne 0) { throw "Скачивание не удалось (curl код $LASTEXITCODE)." }
    }
}

# --- 3. разворачиваем ---------------------------------------------------------
$ext = [IO.Path]::GetExtension($dest).ToLower()
switch ($ext) {
    '.iso' {
        Write-Step "Монтирую ISO..."
        $img = Mount-DiskImage -ImagePath $dest -PassThru
        try {
            $drive = ($img | Get-Volume).DriveLetter + ':\'
            $portable = Get-ChildItem -Path $drive -Filter 'UT3.exe' -Recurse -File -ErrorAction SilentlyContinue |
                        Select-Object -First 1
            if ($portable) {
                # Portable-рип: копируем содержимое диска в $GameDir.
                Write-Step "Portable-сборка — копирую файлы игры в $GameDir ..."
                Copy-Item -Path (Join-Path $drive '*') -Destination $GameDir -Recurse -Force
            } else {
                # Установочный диск: запускаем Setup вручную.
                $setup = Get-ChildItem -Path $drive -Filter 'Setup*.exe' -Recurse -File -ErrorAction SilentlyContinue |
                         Select-Object -First 1
                Write-Warn2 "Это установочный диск, а не portable-сборка."
                Write-Warn2 "Запускаю установщик — доведите установку до конца ВРУЧНУЮ,"
                Write-Warn2 "указав папку установки: $GameDir"
                if ($setup) { Start-Process -FilePath $setup.FullName -Wait }
                else { Start-Process $drive }
            }
        } finally {
            Dismount-DiskImage -ImagePath $dest | Out-Null
        }
    }
    '.zip' {
        Write-Step "Распаковываю ZIP в $GameDir ..."
        Expand-Archive -Path $dest -DestinationPath $GameDir -Force
    }
    default {
        # .7z / .rar — нужен 7-Zip.
        $sevenZip = @(
            "$env:ProgramFiles\7-Zip\7z.exe",
            "${env:ProgramFiles(x86)}\7-Zip\7z.exe"
        ) | Where-Object { Test-Path $_ } | Select-Object -First 1
        if (-not $sevenZip) {
            throw "Для $ext нужен 7-Zip (https://www.7-zip.org/). Установите и запустите скрипт снова."
        }
        Write-Step "Распаковываю $ext через 7-Zip в $GameDir ..."
        & $sevenZip x $dest "-o$GameDir" -y | Out-Null
    }
}

# --- 4. проверка --------------------------------------------------------------
$exe = Get-Ut3Exe
if ($exe) { Write-Step "Готово. UT3.exe: $exe" }
else {
    Write-Warn2 "UT3.exe не найден в $GameDir."
    Write-Warn2 "Если это был установочный диск — доустановите игру и укажите путь"
    Write-Warn2 "к папке игры в переменной \$GameDir внутри common\config.ps1."
}
