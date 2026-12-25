export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  res.status(501).json({
    code: 'desktop_required',
    error: 'Server-side FFmpeg conversion runs on the axvolun Windows desktop app. On Web/Android your original audio file downloads directly.'
  });
}
