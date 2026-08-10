@echo off
REM deploy-client.bat — развёртывание на машине второго игрока (Красногорск).
REM Ставит Radmin VPN, качает/распаковывает UT3, запускает игру для подключения.
REM
REM Можно передать IP хоста:  deploy-client.bat 26.12.34.56
setlocal
set DIR=%~dp0
set HOSTIP=%~1

set COMMON=%DIR%common
if not exist "%COMMON%\config.ps1" set COMMON=%DIR%..\common

set PS=powershell -NoProfile -ExecutionPolicy Bypass -File

echo ===^> [1/3] Radmin VPN
%PS% "%COMMON%\radmin.ps1"
if errorlevel 1 goto :err

echo ===^> [2/3] Установка UT3 (может занять время — скачивается ~7 ГБ)
%PS% "%COMMON%\download-ut3.ps1"
if errorlevel 1 goto :err

echo ===^> [3/3] Запуск игры и подключение
if "%HOSTIP%"=="" (
  %PS% "%DIR%join-game.ps1"
) else (
  %PS% "%DIR%join-game.ps1" -HostIp %HOSTIP%
)
if errorlevel 1 goto :err

echo Готово.
pause
exit /b 0

:err
echo.
echo Произошла ошибка. Прокрутите вывод выше.
pause
exit /b 1
