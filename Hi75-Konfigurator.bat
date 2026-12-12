@echo off
rem Startet den Hi75 Konfigurator lokal (nur auf diesem PC erreichbar) und oeffnet ihn im Browser.
cd /d "%~dp0web"
start "" "http://127.0.0.1:8075/"
python -m http.server 8075 --bind 127.0.0.1
