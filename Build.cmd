@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || goto badpath
set "COREPACK_ENABLE_DOWNLOAD_PROMPT=0"
echo Track Preview - сборка и проверка
echo Установка зависимостей может занять несколько минут.
echo Ход сборки записывается в "%~dp0build.log"
echo.
call :build >"%~dp0build.log" 2>&1
set "result=%errorlevel%"
type "%~dp0build.log"
echo.
if "%result%"=="0" (
    echo Сборка готова. Папка "%~dp0dist\track-preview"
) else (
    echo Сборка не завершена. Код ошибки %result%.
    echo Журнал сохранён в "%~dp0build.log"
)
goto done
:badpath
set "result=1"
echo Не удалось открыть папку проекта.
:done
echo Нажмите любую клавишу, чтобы закрыть окно.
pause >nul
exit /b %result%

:build
echo [1/3] Проверка исходников
node scripts/verify.mjs --source
if errorlevel 1 exit /b 1
echo [2/3] Установка зависимостей
call corepack.cmd yarn install --immutable
if errorlevel 1 exit /b 1
echo [3/3] Тесты, сборка и проверка результата
call corepack.cmd yarn release
exit /b %errorlevel%
