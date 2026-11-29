@echo off
rem Renames this folder to Navira (rename-to-navira.ps1 does it). Close VS Code first.
rem The script runs from a copy in %TEMP%, so nothing of it holds this folder open.
copy /y "%~dp0rename-to-navira.ps1" "%TEMP%\rename-to-navira.ps1" >nul
cd /d "%TEMP%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%TEMP%\rename-to-navira.ps1" -Old "%~dp0."
