@echo off
REM deploy-client.bat — машина второго игрока (Красногорск). Игра уже установлена.
REM Ставит Radmin VPN и запускает игру для подключения к серверу хоста.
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

echo ===^> [2/3] Установка UT3 из ISO (пропустится, если игра уже стоит)
%PS% "%COMMON%\install-from-iso.ps1"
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
echo Ошибка — прокрутите вывод выше.
pause
exit /b 1
