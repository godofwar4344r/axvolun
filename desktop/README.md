# axvolun Windows Desktop App (Electron)

Wraps the local **axvolun** server (preserving zero-key `yt-dlp` search and 320 kbps `ffmpeg` MP3 export), adds a system tray, single-instance lock, and native `--screensaver` launch mode.

## Run in development
```powershell
cd D:\projects\quizspace-music\desktop
npm install
npm start
```

Launch straight into the Fliqlo-style fullscreen black flip clock screensaver:
```powershell
npm run screensaver
```

## Build Windows Installer (`.exe` NSIS + Portable)
```powershell
npm run build:win
```
Installers are emitted to `desktop/dist/`.

> Note: Users who want local MP3 conversion / zero-key YouTube search should have `yt-dlp` and `ffmpeg` available on `PATH` (or bundle their binaries alongside the installer).
