@echo off
setlocal
cd /d "%~dp0"
title Explore China Trip - Local development
node scripts/start-local.mjs %*
if errorlevel 1 pause
