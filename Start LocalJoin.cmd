@echo off
setlocal
set "NODE_PATH="
cd /d "%~dp0" || exit /b 1
node.exe launch.cjs --check || exit /b 1
if /i "%~1"=="--check" exit /b 0
if /i "%~1"=="--headless" (
  node.exe --disable-proto=throw --disallow-code-generation-from-strings launch.cjs --headless
  exit /b
)
node.exe --disable-proto=throw --disallow-code-generation-from-strings launch.cjs
