@echo off
cd /d "%~dp0"
echo Starting Node + Ubuntu WSL + MPI. When ready, open http://127.0.0.1:8789
node server.cjs 8789 4 64 10
pause
