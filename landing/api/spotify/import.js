export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const type = String(req.query?.type || '').trim();
  const id = String(req.query?.id || '').trim();
  if (!['album', 'track', 'playlist'].includes(type) || !/^[A-Za-z0-9]{22}$/.test(id)) {
    res.status(400).json({ error: 'Invalid Spotify link.' });
    return;
  }
  const isPersonalized = type === 'playlist' && id.startsWith('37i9dQZEVX');

  try {
    const response = await fetch('https://open.spotify.com/embed/' + type + '/' + id, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) throw Error('Spotify returned HTTP ' + response.status);
    const html = await response.text();
    const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
    let title = 'Spotify ' + type;
    let art = '';
    let tracks = [];

    if (match) {
      const data = JSON.parse(match[1]);
      const ent = data?.props?.pageProps?.state?.data?.entity || {};
      title = String(ent.name || ent.title || title).trim();
      art = ent.coverArt?.sources?.[0]?.url || ent.visualIdentity?.image?.[0]?.url || '';
      if (type === 'track') {
        const artist = Array.isArray(ent.artists)
          ? ent.artists.map(a => a.name).filter(Boolean).join(', ')
          : String(ent.subtitle || 'Spotify').replace(/\u00a0/g, ' ');
        tracks = [{ type: 'spotify', spotifyId: id, title, artist: artist || 'Spotify', seconds: Math.round((ent.duration || 0) / 1000), art, source: 'https://open.spotify.com/track/' + id }];
      } else if (Array.isArray(ent.trackList) && ent.trackList.length) {
        tracks = ent.trackList.map(item => {
          const uri = String(item.uri || '');
          const tid = (uri.match(/spotify:track:([A-Za-z0-9]{22})/) || [])[1] || '';
          const tTitle = String(item.title || '').trim();
          if (!tTitle) return null;
          const artist = String(item.subtitle || '').replace(/\u00a0/g, ' ').trim() || 'Spotify';
          return {
            type: 'spotify',
            spotifyId: tid || undefined,
            title: tTitle,
            artist,
            seconds: Math.round((item.duration || 0) / 1000),
            art,
            source: tid ? ('https://open.spotify.com/track/' + tid) : ('https://open.spotify.com/' + type + '/' + id)
          };
        }).filter(Boolean);
      }
    }

    if (!art) {
      try {
        const oe = await fetch('https://open.spotify.com/oembed?' + new URLSearchParams({ url: 'https://open.spotify.com/' + type + '/' + id }), { signal: AbortSignal.timeout(6000) });
        if (oe.ok) { const d = await oe.json(); title = title || d.title; art = d.thumbnail_url || art; }
      } catch {}
    }

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ title, art, type, id, isPersonalized, empty: tracks.length === 0, tracks });
  } catch (err) {
    res.status(502).json({ error: err?.message || 'Spotify import unavailable.' });
  }
}
