@echo off
setlocal
pushd "%~dp0"
call node scripts\windows\start-services.mjs %*
set EXIT_CODE=%errorlevel%
popd
if not "%EXIT_CODE%"=="0" (
  if /i not "%~1"=="--no-pause" if /i not "%~2"=="--no-pause" pause
)
exit /b %EXIT_CODE%
