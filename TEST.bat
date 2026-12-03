@echo off
setlocal
pushd "%~dp0"

echo ====================================================
echo          DRIVEGO AUTOMATED TEST SUITE
echo ====================================================

echo [1/3] Running ESLint...
call npm run lint
if errorlevel 1 goto :fail

echo [2/3] Running TypeScript type checks...
call npm run typecheck
if errorlevel 1 goto :fail

echo [3/3] Running Vitest unit, REST, SOAP, and concurrency tests...
call npm test
if errorlevel 1 goto :fail

echo.
echo [SUCCESS] All DriveGo checks and tests passed!
popd
if /i not "%~1"=="--no-pause" pause
exit /b 0

:fail
echo.
echo [FAILED] One or more checks failed.
popd
if /i not "%~1"=="--no-pause" pause
exit /b 1
