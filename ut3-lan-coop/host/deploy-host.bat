@echo off
REM deploy-host.bat — машина ХОСТА (Франкфурт). Игра уже установлена локально.
REM Ставит Radmin VPN, открывает брандмауэр, поднимает dedicated LAN-сервер с ботами.
REM Требует прав администратора (для правила брандмауэра) — поднимает их сам.

REM --- самоподъём прав администратора ---
net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Требуются права администратора — запрашиваю...
  powershell -NoProfile -Command "Start-Process -Verb RunAs -FilePath '%~f0'"
  exit /b
)

setlocal
set DIR=%~dp0
set COMMON=%DIR%common
if not exist "%COMMON%\config.ps1" set COMMON=%DIR%..\common
set PS=powershell -NoProfile -ExecutionPolicy Bypass -File

echo ===^> [1/3] Radmin VPN
%PS% "%COMMON%\radmin.ps1"
if errorlevel 1 goto :err

echo ===^> [2/3] Установка UT3 из ISO (пропустится, если игра уже стоит)
%PS% "%COMMON%\install-from-iso.ps1"
if errorlevel 1 goto :err

echo ===^> [3/3] Брандмауэр + запуск LAN-сервера с ботами
%PS% "%DIR%host-game.ps1"
if errorlevel 1 goto :err

echo Готово. Сообщите напарнику свой Radmin-IP (см. вывод выше).
pause
exit /b 0

:err
echo.
echo Ошибка — прокрутите вывод выше. См. также host\notes.md.
pause
exit /b 1
