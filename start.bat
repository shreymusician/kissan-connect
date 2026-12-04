@echo off
cd /d "%~dp0"
where pnpm >nul 2>nul || (echo pnpm is not installed. Run: npm install -g pnpm & pause & exit /b 1)
call pnpm install || (pause & exit /b 1)
call pnpm build || (pause & exit /b 1)
echo.
echo Open http://localhost:8080 in your browser. Press Ctrl+C to stop.
call pnpm start
pause
