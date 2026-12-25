export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const q = String(req.query?.q || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  if (!q) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ suggestions: [] });
    return;
  }
  try {
    const r = await fetch('https://music.youtube.com/youtubei/v1/music/get_search_suggestions?prettyPrint=false', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': 'https://music.youtube.com',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-IN,en;q=0.9'
      },
      body: JSON.stringify({
        context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: 'en', gl: 'IN' } },
        input: q
      }),
      signal: AbortSignal.timeout(6000)
    });
    if (!r.ok) throw Error('YTM suggest HTTP ' + r.status);
    const data = await r.json();
    const list = [];
    const walk = o => {
      if (!o || typeof o !== 'object' || list.length >= 7) return;
      if (o.searchSuggestionRenderer?.suggestion?.runs) {
        const s = o.searchSuggestionRenderer.suggestion.runs.map(x => x.text).join('').trim();
        if (s && !list.includes(s)) list.push(s);
      }
      if (Array.isArray(o)) o.forEach(walk);
      else for (const k of Object.keys(o)) walk(o[k]);
    };
    walk(data);
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');
    res.status(200).json({ suggestions: list.slice(0, 7) });
  } catch {
    res.status(200).json({ suggestions: [] });
  }
}
