# Хост (Франкфурт) — как это работает и ручные пути

## Что делает `deploy-host.bat`
1. Поднимает права администратора (нужны для правила брандмауэра и монтирования ISO).
2. Ставит **Radmin VPN** и напоминает **создать сеть** (имя/пароль из `common/config.ps1`).
3. `install-from-iso.ps1`: если игра не установлена — монтирует ISO из `Downloads`
   и ставит её **один раз** в `$GameDir`. Если игра уже стоит (напр.
   `C:\Program Files (x86)\Unreal Tournament 3`) — шаг пропускается.
4. `host-game.ps1`: открывает брандмауэр, поднимает **dedicated LAN-сервер** с ботами,
   печатает твой **Radmin-IP** и команду `open <ip>:7777`, затем заводит тебя на
   сервер вторым окном (`$Ut3JoinSelf`).

## Команда запуска сервера
Строка параметров повторяет то, что формирует **UT3ServerManager** (`Form1.cs`),
поэтому собирать C#-приложение не нужно. Итоговое:
```
UT3.exe server DM-Deck?numplay=6?maxplayers=8?vsbots=1?botskill=4?timelimit=20
        ?goalscore=0?game=UTGame.UTDeathmatch?bIsDedicated=true?bIsLanMatch=true
        ?bShouldAdvertise=true?bAllowJoinInProgress=true?AdminPassword=admin
        -port=7777 -nohomedir -unattended -log
```
Всё правится в `common/config.ps1`: карта, режим, `numplay`, `vsbots`, `botskill`,
порт, пароль админа. `bIsLanMatch=true` = LAN-режим без GameSpy/мастер-сервера.

## Файловая система UT3 (куда смотреть)
- **Игра / exe:** `<папка_игры>\Binaries\UT3.exe` (скрипт ищет автоматически;
  если не нашёл — впишите `$GameDir` в `common/config.ps1`).
- **Пользовательские конфиги/сейвы:**
  `%USERPROFILE%\Documents\My Games\Unreal Tournament 3\UTGame\Config\`
  — тут `UTEngine.ini`, `UTGame.ini`, `UTInput.ini`. Их можно править Блокнотом;
  удалить = пересоздадутся из шаблонов в `<папка_игры>\...\Config`.
- **UDP-порты** (из PortInfo.txt тула): главный **7777**, плюс 6500/6515/13000/
  13139/27900. Правило брандмауэра под них создаёт `common/firewall.ps1`.

## Если авто-запуск капризничает — руками через меню (без GameSpy)
1. Запусти `UT3.exe`, **Host Game** → тип **LAN** (не Internet).
2. Режим + карта, число и сложность ботов → **Start**. Ты сразу в игре как хост.
3. Напарник заходит со своей стороны по твоему Radmin-IP.

## Хочешь GUI вместо скрипта — собери UT3ServerManager
Это исходники C#/WinForms (нет готового .exe). Нужен Visual Studio 2019+ или
Build Tools с .NET Framework 4.7.2:
```
git clone https://github.com/thereisnotime/UT3ServerManager
```
Открой `UT3ServerManager.sln` → Build, или из «Developer Command Prompt»:
`msbuild UT3ServerManager.sln /p:Configuration=Release`. Запусти собранный
`UT3ServerManager.exe`, укажи папку игры, включи **LAN**, задай ботов/порт → Start.
Сетевую часть (Radmin) и брандмауэр всё равно делает мой проект.

Наши скрипты и GUI дают один и тот же результат — выбирай, что удобнее.
