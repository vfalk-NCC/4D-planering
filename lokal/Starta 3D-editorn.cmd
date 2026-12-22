@echo off
title 3D-editor
echo Startar 3D-editorn. Lat det har fonstret vara oppet medan du arbetar.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
if errorlevel 1 pause
