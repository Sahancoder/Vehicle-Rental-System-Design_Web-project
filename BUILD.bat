@echo off
setlocal
pushd "%~dp0"

echo ====================================================
echo          DRIVEGO PRODUCTION BUILD
echo ====================================================

call npm run build
if errorlevel 1 (
  echo [FAILED] Build failed. Review errors above.
  popd
  if /i not "%~1"=="--no-pause" pause
  exit /b 1
)

echo.
echo [SUCCESS] Shared, SOAP, Backend, and Frontend builds succeeded!
popd
if /i not "%~1"=="--no-pause" pause
exit /b 0
