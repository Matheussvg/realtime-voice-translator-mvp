@echo off
cd /d C:\Users\Matheus\Downloads\Codexx
set PATH=C:\Program Files\nodejs;%PATH%
"C:\Program Files\nodejs\npm.cmd" run dev > C:\Users\Matheus\Downloads\Codexx\.codex-dev.log 2>&1
