@echo off
setlocal
pushd "%~dp0..\.."
call node scripts\windows\select-member.mjs 01
set EXIT_CODE=%errorlevel%
popd
if /i not "%~1"=="--no-pause" pause
exit /b %EXIT_CODE%
