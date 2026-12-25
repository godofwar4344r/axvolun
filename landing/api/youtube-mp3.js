export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  res.status(501).json({
    code: 'desktop_required',
    error: 'YouTube 320 kbps MP3 conversion requires the axvolun Windows desktop app (yt-dlp + FFmpeg). Connect a Companion PC Server URL or download the Windows app.'
  });
}
