@echo off
cd /d "%~dp0"
echo === MTG_deckeditor data update ===
call node tools\download_data.js
if errorlevel 1 goto end
if exist tools\build_card_info.js call node tools\build_card_info.js
:end
pause
