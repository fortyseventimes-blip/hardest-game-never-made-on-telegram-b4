@echo off
REM deploy-host.bat — развёртывание на машине ХОСТА (Франкфурт).
REM Ставит Radmin VPN, качает/распаковывает UT3, запускает listen-сервер с ботами.
setlocal
set DIR=%~dp0

REM common\ лежит рядом (в собранном архиве) или на уровень выше (в репозитории).
set COMMON=%DIR%common
if not exist "%COMMON%\config.ps1" set COMMON=%DIR%..\common

set PS=powershell -NoProfile -ExecutionPolicy Bypass -File

echo ===^> [1/3] Radmin VPN
%PS% "%COMMON%\radmin.ps1"
if errorlevel 1 goto :err

echo ===^> [2/3] Установка UT3 (может занять время — скачивается ~7 ГБ)
%PS% "%COMMON%\download-ut3.ps1"
if errorlevel 1 goto :err

echo ===^> [3/3] Запуск listen-сервера с ботами
%PS% "%DIR%host-game.ps1"
if errorlevel 1 goto :err

echo Готово.
pause
exit /b 0

:err
echo.
echo Произошла ошибка. Прокрутите вывод выше. См. также host\notes.md.
pause
exit /b 1
