@echo off
setlocal enabledelayedexpansion

echo.
echo --- Web -> TXT -> PDF kerääjä ---
echo.

set URLS=

:loop
set /p URL=Anna lahdeosoite (tyhja lopettaa):

if "%URL%"=="" goto done

set URLS=!URLS! "%URL%"

set /p MORE=Haetaanko lisa osoitteita (k/e):
if /i "%MORE%"=="k" goto loop

:done

echo.
echo Suoritetaan haku...
python fetch_to_pdf.py %URLS%

echo.
echo Valmis. Paina jotain nappainta.
pause
