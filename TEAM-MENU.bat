@echo off
setlocal EnableDelayedExpansion
pushd "%~dp0"

:menu
cls
echo ========================================
echo         DRIVEGO TEAM AUTOMATION
echo ========================================
echo.
echo [01] Setup Project
echo [02] Select Team Member
echo [03] Start Localhost
echo [04] Stop Localhost
echo [05] Current Branch
echo [06] Review Changes
echo [07] Commit ^& Push
echo [08] Sync Branch
echo [09] Run Tests
echo [10] Build Project
echo [11] Service URLs
echo [12] Open Pull Request
echo [13] Contribution Guide
echo [14] Reset Demo Database
echo.
echo [00] Exit
echo.
set /p CHOICE="Select an option: "

if "%CHOICE%"=="01" ( call SETUP.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="1"  ( call SETUP.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="02" goto :select_member
if "%CHOICE%"=="2"  goto :select_member
if "%CHOICE%"=="03" ( call START.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="3"  ( call START.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="04" ( call STOP.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="4"  ( call STOP.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="05" ( git branch -vv & pause & goto :menu )
if "%CHOICE%"=="5"  ( git branch -vv & pause & goto :menu )
if "%CHOICE%"=="06" ( git status & git diff --stat & pause & goto :menu )
if "%CHOICE%"=="6"  ( git status & git diff --stat & pause & goto :menu )
if "%CHOICE%"=="07" ( call COMMIT.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="7"  ( call COMMIT.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="08" ( call SYNC.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="8"  ( call SYNC.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="09" ( call TEST.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="9"  ( call TEST.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="10" ( call BUILD.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="11" goto :urls
if "%CHOICE%"=="12" goto :open_pr
if "%CHOICE%"=="13" ( type docs\TEAM_CONTRIBUTION_GUIDE.md | more & pause & goto :menu )
if "%CHOICE%"=="14" ( call RESET-DEMO.bat --no-pause & pause & goto :menu )
if "%CHOICE%"=="00" goto :eof
if "%CHOICE%"=="0"  goto :eof

echo Invalid option.
pause
goto :menu

:select_member
echo.
echo 01 - Sahan     (Core Leader - feature/core)
echo 02 - Pasandhi  (feature/auth)
echo 03 - Ashan     (feature/vehicles)
echo 04 - Dasini    (feature/search)
echo 05 - Dilini    (feature/availability)
echo 06 - Kaumadi   (feature/bookings)
echo 07 - Maneka    (feature/pricing)
echo 08 - Narmada   (feature/payments)
echo 09 - Naveen    (feature/admin)
echo 10 - Yeshika   (feature/customer)
echo.
set /p MID="Enter Member ID (01-10): "
call node scripts\windows\select-member.mjs %MID%
pause
goto :menu

:urls
echo.
echo ====================================================
echo   Website         : http://localhost:5173
echo   REST API        : http://localhost:5000/api/v1
echo   Swagger Docs    : http://localhost:5000/api/docs
echo   SOAP Service    : http://localhost:5001/soap/rental
echo   SOAP WSDL       : http://localhost:5001/soap/rental?wsdl
echo   Demo Accounts   : .local\demo-accounts.txt
echo ====================================================
pause
goto :menu

:open_pr
for /f "tokens=*" %%b in ('git rev-parse --abbrev-ref HEAD 2^>nul') do set CUR_BRANCH=%%b
for /f "tokens=*" %%u in ('git remote get-url origin 2^>nul') do set REM_URL=%%u
echo Current Branch: %CUR_BRANCH%
echo Remote URL    : %REM_URL%
echo Open your GitHub repository and create a Pull Request from %CUR_BRANCH% into develop.
pause
goto :menu

:eof
popd
exit /b 0
