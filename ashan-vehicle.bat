@echo off
setlocal
pushd "%~dp0"
call .\scripts\members\03-ashan-vehicles.bat %*
set EXIT_CODE=%errorlevel%
popd
exit /b %EXIT_CODE%
