@echo off
setlocal
cd /d "%~dp0"
title Explore China Trip - Operations
node scripts/ops/server.mjs --open
if errorlevel 1 pause
