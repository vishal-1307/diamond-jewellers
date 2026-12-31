@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 and follow README.md to build the website.
  pause
  exit /b 1
)
if not exist ".vercel\output\functions\_render.func\.vercel\output\server\entry.mjs" (
  echo Building the local site...
  call npm.cmd run build
  if errorlevel 1 (
    echo See the setup steps in README.md.
    pause
    exit /b 1
  )
)
set DJ_PREVIEW_PORT=4322
echo Open http://127.0.0.1:4322/ in your browser. Keep this window open.
node scripts\preview-site.mjs
if errorlevel 1 (
  echo If the preview is already running, open http://127.0.0.1:4322/
  pause
)
