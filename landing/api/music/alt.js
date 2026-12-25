const ALT_REJECT_WORDS = ['remix', 'cover', 'orchestral', 'slowed', 'reverb', 'sped up', 'speed up', 'nightcore', '8d', 'mashup', 'drill', 'stutter', 'metal', 'bootleg', 'karaoke', 'parody', "but it's", 'but its'];

function parseDuration(str) {
  if (!str) return 0;
  const parts = String(str).trim().split(':').map(n => parseInt(n, 10));
  if (!parts.length || parts.some(n => !Number.isFinite(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

function isUnwantedAlt(title, q) {
  const t = String(title || '').toLowerCase();
  const ql = String(q || '').toLowerCase();
  return ALT_REJECT_WORDS.some(w => t.includes(w) && !ql.includes(w));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const rawId = String(req.query?.id || '').trim();
  const q = String(req.query?.q || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  const exclude = new Set(String(req.query?.exclude || '').split(',').concat(rawId).filter(x => /^[A-Za-z0-9_-]{11}$/.test(x)));
  if (!q) { res.status(200).json({ results: [] }); return; }

  try {
    const response = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9'
      },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'en', gl: 'IN' } },
        query: q + ' official audio'
      }),
      signal: AbortSignal.timeout(9000)
    });
    if (!response.ok) { res.status(200).json({ results: [] }); return; }
    const data = await response.json();
    const results = [];
    const seen = new Set();
    const walk = node => {
      if (!node || typeof node !== 'object' || results.length >= 16) return;
      if (node.videoRenderer?.videoId) {
        const v = node.videoRenderer;
        const id = String(v.videoId);
        if (/^[A-Za-z0-9_-]{11}$/.test(id) && !seen.has(id) && !exclude.has(id)) {
          const title = (v.title?.runs || []).map(x => x.text).join('') || 'Song';
          const channel = (v.ownerText?.runs || v.longBylineText?.runs || []).map(x => x.text).join('') || 'YouTube';
          const seconds = parseDuration(v.lengthText?.simpleText || '');
          if (seconds > 0 && seconds <= 720 && !isUnwantedAlt(title, q)) {
            seen.add(id);
            results.push({ id, title: title.slice(0, 220), channel: channel.slice(0, 120), seconds, art: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' });
          }
        }
        return;
      }
      if (Array.isArray(node)) { for (const x of node) walk(x); }
      else { for (const k of Object.keys(node)) walk(node[k]); }
    };
    walk(data);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ results: results.slice(0, 8) });
  } catch {
    res.status(200).json({ results: [] });
  }
}
