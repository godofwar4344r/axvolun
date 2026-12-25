<div align="center">
  <img src="assets/axvolun-logo.png" alt="axvolun" width="320" />
  <br />
  <h3>Music, matte-black flip clock, and Zen Glide — in one space.</h3>
  <p>
    <a href="https://axvolun.vercel.app"><strong>Landing Page</strong></a> ·
    <a href="https://axvolun.vercel.app/app/"><strong>Launch Web App (PWA)</strong></a> ·
    <a href="https://github.com/godofwar4344r/axvolun/releases/latest"><strong>Downloads (v1.0.0)</strong></a>
  </p>
</div>

---

## Downloads

| Platform | File | Notes |
| --- | --- | --- |
| **Windows Installer** | [`axvolun-Setup-1.0.0.exe`](https://axvolun.vercel.app/downloads/axvolun-Setup-1.0.0.exe) | NSIS setup with Desktop & Start Menu shortcuts, system tray, `--screensaver` mode |
| **Windows Portable** | [GitHub Releases](https://github.com/godofwar4344r/axvolun/releases/latest) | Zero-install single executable |
| **Android APK** | [`axvolun-1.0.0.apk`](https://axvolun.vercel.app/downloads/axvolun-1.0.0.apk) | Native Capacitor 7 app (`app.axvolun.mobile`, target SDK 35) |
| **Browser / PWA** | [axvolun.vercel.app/app](https://axvolun.vercel.app/app/) | Works everywhere; installable from Chrome/Edge on Android & Desktop |

> Windows binaries are unsigned (SmartScreen: **More info → Run anyway**). Android APK is debug-signed (allow **Install unknown apps** for sideloading).

## Features

- **Sapphire Noir Music Player** — Three-column desktop deck, dynamic cover-art ambient tint, 52-bar seeded waveform scrubber, swipeable cover stack, draggable floating mini-player, 3-state repeat, non-destructive Fisher–Yates shuffle, and OS Media Session keys.
- **Zero-Key YouTube Music Search & Autocomplete** — Instant song search (`WEB_REMIX`) with square album covers, clean artist/album metadata, durations, and live music typeahead suggestions on **Web**, **Windows**, and **Android**.
- **320 kbps MP3 Downloads** — Download buttons in Now Playing, the bottom dock, every track row, and Playlist ZIP export (powered locally by `yt-dlp` & `FFmpeg` on Windows). Web & Android support direct local/URL downloads plus optional PC Companion Server pairing.
- **Fliqlo-Style Flip Clock Screensaver** — Pure matte-black `#000000` flip clock with 3D flip motion, `12H / 24H` toggle, AM/PM badge, auto-dimming toolbar/cursor, play/pause controls, and side songs panel (`Up next`, `Liked`, `Recent`). Launch straight into it on Windows with `--screensaver`.
- **Zen Glide Game** — Endless relaxing *Alto's Adventure*-inspired downhill canvas game with day/sunset/twilight/night sky cycle, twinkling stars, parallax ridges, lanterns, luminous orbs, and flowing scarf physics (zero game-over stress; extensible character/equipment registries).
- **Spotify Embeds & Local Audio** — Save Spotify tracks/albums/playlists via token-free official embeds (optional Spotify API token expands individual tracks) and store local audio offline in IndexedDB.
- **Live Update Alerts** — Checks [`version.json`](https://axvolun.vercel.app/version.json) automatically and displays an in-app update banner whenever a new version ships.

## Repository layout

```text
├── index.html, style.css, app.js, library.js, ui.js   # Core Sapphire Noir app
├── screensaver.js                                     # Fliqlo-style flip clock
├── glide.js                                           # Endless Zen Glide game
├── server.js                                          # Local Node server (search, thumb, MP3, oEmbed)
├── desktop/                                           # Electron Windows wrapper & NSIS/portable build
├── mobile/                                            # Capacitor 7 Android project
├── landing/                                           # Vercel landing page, /app/ PWA & serverless APIs
├── version.json                                       # Update feed manifest
└── assets/                                            # axvolun logo, icons & collection covers
```

## Run locally

```powershell
# Local web app (no npm install required)
node server.js
# -> http://localhost:4173

# Windows desktop app
cd desktop
npm install
npm start          # or npm run build:win

# Android APK
cd mobile
npm install
npm run build:apk

# Push landing page / web app / update feed to Vercel
cd landing
vercel --prod
```

For Windows YouTube 320 kbps MP3 conversion, install `yt-dlp` and `FFmpeg`:

```powershell
winget install yt-dlp.yt-dlp Gyan.FFmpeg
```

## Pushing updates to all users

Bump `"version"`, `"title"`, `"notes"`, `"windowsUrl"`, and `"androidUrl"` in `landing/version.json`, then run `vercel --prod` from `landing/`. Every installed desktop, Android, and browser copy automatically checks `https://axvolun.vercel.app/version.json` and alerts users.

## Tests

```powershell
node --test test-import.cjs
node test-ui.cjs
```
