@echo off
setlocal EnableDelayedExpansion
pushd "%~dp0"

echo ====================================================
echo          DRIVEGO INITIAL PROJECT SETUP
echo ====================================================

where git >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Git is not installed or not in PATH.
  goto :fail
)

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js is not installed or not in PATH.
  goto :fail
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm is not installed or not in PATH.
  goto :fail
)

for /f "tokens=*" %%v in ('node -v') do set NODE_VER=%%v
for /f "tokens=*" %%v in ('npm -v') do set NPM_VER=%%v
for /f "tokens=*" %%v in ('git --version') do set GIT_VER=%%v
echo [OK] Detected Node.js %NODE_VER%, npm %NPM_VER%, %GIT_VER%

echo.
echo [1/5] Installing workspace dependencies...
if exist "package-lock.json" (
  call npm ci
) else (
  call npm install
)
if errorlevel 1 goto :fail

echo.
echo [2/5] Configuring local .env and secrets...
call node scripts\windows\setup-env.mjs
if errorlevel 1 goto :fail

echo.
echo [3/5] Building shared contracts and generating Prisma client...
call npm run build:shared
if errorlevel 1 goto :fail
call npm run prisma:generate
if errorlevel 1 goto :fail

echo.
echo [4/5] Applying SQLite database migrations...
call npm run prisma:migrate
if errorlevel 1 goto :fail

echo.
echo [5/5] Seeding demonstration data...
call npm run prisma:seed
if errorlevel 1 goto :fail

echo.
echo ====================================================
echo   [SUCCESS] DriveGo setup completed!
echo   - Demo credentials: .local\demo-accounts.txt
echo   - Start services  : double-click START.bat
echo   - Team workflow   : double-click TEAM-MENU.bat
echo ====================================================
popd
if /i not "%~1"=="--no-pause" pause
exit /b 0

:fail
echo.
echo [FAILED] Setup encountered an error. Review messages above.
popd
if /i not "%~1"=="--no-pause" pause
exit /b 1
