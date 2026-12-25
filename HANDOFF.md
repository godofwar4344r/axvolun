# Aureon Music — project handoff

## Start here

This is a standalone desktop-style music web app built from the user's references. The selected visual direction is **Sapphire Noir**, branded **Aureon** in the current UI. Keep the navy palette, blue accents, serif headings, three-column layout and bottom player dock.

- Project folder: `quizspace-music/` (original location `D:\\projects\\quizspace-music`).
- Run from the project folder with `node server.js` or double-click `start.cmd` on Windows.
- Open <http://localhost:4173/>. Set `PORT` to use a different port.
- Node.js 24 was used on the original machine. No npm install is needed for the app.
- For MP3 conversion, install FFmpeg and yt-dlp and make them available on PATH. The original machine already had both.
- The server binds to 127.0.0.1. Browser storage is local to the browser and origin, so copying the project folder does not transfer saved playlists, likes, history or uploaded audio.

## User requests in order

1. Recreate only the music portion of the QuizSpace screenshot, with the visible controls and working playback. The user named the `awesome-reverse-engineer-anything` and `reverse-engineer-anything` skills and asked for analysis before building. The implementation was based on visible UI and ordinary app code.
2. Open the player and play “52 Bars” by Karan Aujla. Apple search initially returned a 30-second preview. The official YouTube video was then played in full.
3. Make searches lead to full songs rather than previews. Default search now opens YouTube results. An optional YouTube Data API key enables in-player search results. Direct YouTube links and local audio can play in the app.
4. Add downloads, playlists and migration by copying YouTube or Spotify song/playlist links.
5. Download actual high-quality MP3s rather than JSON. MP3 export targets 320 kbps, with a ZIP option for playlists. YouTube export uses yt-dlp and FFmpeg, and local/direct audio uses FFmpeg as needed. Existing MP3s are preserved where the MIME type identifies them. Quality cannot exceed the source.
6. Fix a Spotify album link that was rejected. Album URLs and Spotify URIs are now recognized. A token-free official Spotify embed can be saved and opened. A Spotify Web API token is needed to expand albums/playlists into individual tracks.
7. Show 2–3 improved visual concepts based on the competitor screenshot. Three initial concepts were rendered.
8. Make four more luxurious blue concepts. The user selected **1 — Sapphire Noir**.
9. Implement the selected design. The current Aureon UI follows that reference and retains the earlier music features.

## Reference images

All user-supplied screenshots have been copied into this folder for portability.

| Reference | File | Purpose |
| --- | --- | --- |
| Original QuizSpace screenshot | [references/01-quizspace-music-drawer.png](references/01-quizspace-music-drawer.png) | Original music drawer and controls |
| Spotify import failure | [references/02-spotify-album-import-error.png](references/02-spotify-album-import-error.png) | Album link rejected by the earlier importer |
| Competitor desktop | [references/03-competitor-desktop.png](references/03-competitor-desktop.png) | Library, discovery, now-playing and dock layout inspiration |
| Selected design | [references/04-selected-sapphire-noir.png](references/04-selected-sapphire-noir.png) | Primary visual reference for the implemented UI |

Generated concepts are in [design-concepts/](design-concepts/).

- Initial concepts — [Sonora Graphite](design-concepts/01-sonora-graphite.png), [Velvet Studio](design-concepts/02-velvet-studio.png), [Luma Light](design-concepts/03-luma-light.png), [Sonora Blue](design-concepts/04-sonora-blue.png).
- Luxury variants — [Sapphire Noir](design-concepts/luxury-blue-1.png), [Glacier Blue](design-concepts/luxury-blue-2.png), [Cobalt Lounge](design-concepts/luxury-blue-3.png), [Ocean Pearl](design-concepts/luxury-blue-4.png).
- Actual implementation screenshot — [output/playwright/sapphire-noir.png](output/playwright/sapphire-noir.png).
- Concept rendering scripts — `render.py`, `make-blue.py`, `luxury-blue.py` and `export-assets.py` in `design-concepts/`. They use Python, Pillow, NumPy and Windows Segoe UI/Georgia fonts. These scripts are optional for running the app.

## Code map

| File | Responsibility |
| --- | --- |
| `index.html` | Aureon shell, navigation, library, search, now-playing panel and player dock |
| `style.css` | Sapphire Noir palette, responsive layouts, panels, typography and controls |
| `app.js` | Audio/YouTube playback, transport, seek, volume, shuffle, repeat, sleep timer, queue and search |
| `library.js` | Saved playlists, link parsing/import, Spotify embeds/API expansion, local file storage, MP3/ZIP exports |
| `ui.js` | Navigation, discovery cards, sidebar, likes, recent history, dock and now-playing synchronization |
| `server.js` | Local HTTP server, static assets, Spotify oEmbed proxy, FFmpeg conversion and yt-dlp export endpoints |
| `assets/` | Runtime artwork for the hero and eight collection covers |
| `start.cmd` | Windows launch shortcut |
| `test-import.cjs` | Import/parser tests with simulated API responses |
| `test-ui.cjs` | Headless browser navigation and playlist smoke tests |
| `verify-ui.cjs` | Headless screenshot capture against the running app |
| `README.md` | Basic operation and feature notes |

## Behavior and limitations

- Home shows suggested collections. Their cards and **Explore mix** open a music search. The generated cover art is illustrative, and the cards do not represent preloaded licensed tracks.
- Search without a YouTube API key opens YouTube results. Paste a selected video link into the player for in-app playback. With a key, search results appear in the app.
- YouTube playback depends on video embedding and regional availability. YouTube playlist import requires a YouTube Data API key and may skip deleted/private entries.
- Spotify track/album/playlist links can be saved without a token using official oEmbed metadata and an official Spotify player. Playback is governed by Spotify, including login and preview restrictions. The user must use the embedded Spotify controls.
- To expand Spotify albums or playlists into individual tracks, enter a valid Spotify Web API access token in **Library → Music service settings** and import again. Tokens expire and access varies by app and playlist.
- Expanded Spotify tracks can be matched to YouTube using a YouTube key for playback. A match may be a different recording. Without the key, the UI offers a YouTube search link.
- The app does not export Spotify streams as MP3. Spotify prohibits downloading its content through its API. Use the provider's own offline feature where available.
- MP3 downloads for YouTube use yt-dlp with FFmpeg at 320 kbps. Download only material you have permission to download. Availability depends on the provider. Direct audio downloads depend on the source allowing browser access.
- Playlists and likes are stored in localStorage; added local audio blobs are stored in IndexedDB. They are not included in the source folder. API keys and tokens are held in page inputs for the current session.
- The server is for local use. It is not a production deployment.

## Verification performed

- `node --test test-import.cjs` — 4 tests passed, including Spotify album URLs, URI handling, token-free embed construction, simulated paginated album expansion and invalid links.
- Live Spotify oEmbed requests returned successful metadata for an album, track and playlist. Real authenticated Spotify track expansion and embedded playback were not verified with a user token.
- A YouTube MP3 export for “52 Bars” returned HTTP 200 and approximately 8.9 MB of audio. This was a temporary test; the server cleans up its temporary files.
- `node test-ui.cjs` — passed home, collection cards, Discover navigation, Library navigation, playlist creation, sidebar update, queue navigation and return home.
- `node verify-ui.cjs` — captured the implemented desktop screenshot with installed Chrome or Edge. Start the server first.
- JavaScript syntax checks passed for the app, library, UI and server scripts.

## External references

- Original user-provided site shown in screenshot — `https://quizspacee.com/practice/3cd39dfd-4d01-493c-87cc-78173affc5a0`. The app is standalone and does not include the quiz interface.
- User-named skills — [awesome-reverse-engineer-anything](https://github.com/AIshihzong/awesome-reverse-engineer-anything), local `C:/Users/91975/.agents/skills/awesome-reverse-engineer-anything/SKILL.md` and `C:/Users/91975/.agents/skills/reverse-engineer-anything/SKILL.md`. The latter was supplied in the conversation.
- [YouTube playlistItems API](https://developers.google.com/youtube/v3/docs/playlistItems/list)
- [Spotify album API](https://developer.spotify.com/documentation/web-api/reference/get-an-album) and [album tracks API](https://developer.spotify.com/documentation/web-api/reference/get-an-albums-tracks)
- [Spotify playlist items API](https://developer.spotify.com/documentation/web-api/reference/get-playlists-items)
- [Spotify oEmbed](https://developer.spotify.com/documentation/embeds/reference/oembed) and [Spotify iFrame API](https://developer.spotify.com/documentation/embeds/references/iframe-api)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [FFmpeg](https://ffmpeg.org/)
- “52 Bars” official video used during playback testing — <https://www.youtube.com/watch?v=4DfVxVeqk2o>

## Prompt for the next agent

> Read HANDOFF.md and README.md first. This project is Aureon Music. The user chose Sapphire Noir, shown in references/04-selected-sapphire-noir.png. Preserve the implemented design and existing playback, playlist, import and MP3 features. Start the local server with node server.js, verify at http://localhost:4173, and run the import and UI tests. Treat provider credentials and availability as external requirements. Do not claim Spotify MP3 export or authenticated playback works without verification.
