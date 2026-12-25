# Aureon Music

Standalone music player with the selected Sapphire Noir desktop design.

For the complete request history, reference images, architecture, limitations and transfer instructions, read [HANDOFF.md](HANDOFF.md).

## Run

Install Node.js if needed, then double-click `start.cmd` or run `node server.js` from this folder. Open [http://localhost:4173](http://localhost:4173).

## Playback

- Search opens YouTube results for full songs. Copy a video link and paste it into the player.
- Paste a YouTube video link or a direct audio-file URL.
- Add local audio files for full playback.
- Use the transport controls, waveform seeking, volume, shuffle, repeat, queue and sleep timer.
- For full-song YouTube search, expand **Music service settings** and enter a YouTube Data API key with the API enabled. The key is kept in the page’s memory and sent to Google when searching. YouTube playback depends on embedding availability and regional restrictions.

## Playlists and downloads

- Create, rename and delete local playlists. Add the current track to a playlist or save the queue as a playlist.
- Paste a YouTube song or playlist, or a Spotify track, album or playlist link into the import form.
- Spotify links can be saved and played through the official Spotify embed without a token. To expand an album or playlist into individual tracks, enter a Spotify Web API access token with access to the content. YouTube playlists need a Data API key.
- Spotify imports store track metadata and links. Playback finds a YouTube match using the YouTube key. Matching can select a different recording, so check the result.
- Download the current song as MP3, or download a playlist as a ZIP of MP3 files.
- MP3 conversion targets 320 kbps. Existing MP3 files are preserved without re-encoding. The original source determines the actual audio quality.
- YouTube MP3 export uses yt-dlp and FFmpeg. Download only audio you have permission to download. Availability depends on the video and provider.
- Spotify streams cannot be exported as MP3. Spotify playlists can still be imported for playback matching.

## MP3 requirements

Install FFmpeg and yt-dlp and ensure both are available on the server's PATH. Restart the server after installing them.

API-based imports require valid credentials and provider access. Private playlists and unavailable tracks may be inaccessible.

The project runs independently of QuizSpace and does not include its quiz interface. The original screenshots and selected design are in `references/`.
