const DEFAULT_TOP_QUERY = 'top trending hindi punjabi songs';

function parseDuration(str) {
  if (!str) return 0;
  const parts = String(str).trim().split(':').map(n => parseInt(n, 10));
  if (!parts.length || parts.some(n => !Number.isFinite(n))) return 0;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

async function searchYouTubeMusic(term) {
  const response = await fetch('https://music.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Origin': 'https://music.youtube.com',
      'Referer': 'https://music.youtube.com/',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-IN,en;q=0.9'
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB_REMIX', clientVersion: '1.20250101.01.00', hl: 'en', gl: 'IN' } },
      query: term,
      params: 'EgWKAQIIAWoKEAMQBBAJEAoQBQ=='
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('YTM HTTP ' + response.status);
  const data = await response.json();
  const results = [];
  const seen = new Set();

  const walk = node => {
    if (!node || typeof node !== 'object' || results.length >= 20) return;
    if (node.musicResponsiveListItemRenderer) {
      const m = node.musicResponsiveListItemRenderer;
      const vid = m.playlistItemData?.videoId
        || m.overlay?.musicItemThumbnailOverlayRenderer?.content?.musicPlayButtonRenderer?.playNavigationEndpoint?.watchEndpoint?.videoId
        || m.flexColumns?.[0]?.musicResponsiveListItemFlexColumnRenderer?.text?.runs?.[0]?.navigationEndpoint?.watchEndpoint?.videoId;
      if (vid && /^[A-Za-z0-9_-]{11}$/.test(vid) && !seen.has(vid)) {
        const cols = (m.flexColumns || []).map(c => (c.musicResponsiveListItemFlexColumnRenderer?.text?.runs || []).map(x => x.text).join(''));
        const title = (cols[0] || 'Song').trim();
        const metaParts = (cols[1] || '').split('•').map(s => s.trim()).filter(Boolean);
        let durText = '';
        if (metaParts.length && /^\d+:\d{2}(?::\d{2})?$/.test(metaParts[metaParts.length - 1])) {
          durText = metaParts.pop();
        }
        const channel = metaParts.slice(0, 2).join(' · ') || 'YouTube Music';
        const thumbs = m.thumbnail?.musicThumbnailRenderer?.thumbnail?.thumbnails || [];
        const art = (thumbs.length ? thumbs[thumbs.length - 1].url : '') || ('https://i.ytimg.com/vi/' + vid + '/hqdefault.jpg');
        seen.add(vid);
        results.push({ id: vid, title: title.slice(0, 220), channel: channel.slice(0, 120), seconds: parseDuration(durText), art, isSquare: art.includes('googleusercontent.com') });
      }
      return;
    }
    if (Array.isArray(node)) { for (const x of node) walk(x); }
    else { for (const k of Object.keys(node)) walk(node[k]); }
  };
  walk(data);
  return results;
}

async function searchYouTubeVideoFallback(term) {
  const response = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept-Language': 'en-IN,en;q=0.9'
    },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20250101.00.00', hl: 'en', gl: 'IN' } },
      query: term + ' song'
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error('YT HTTP ' + response.status);
  const data = await response.json();
  const results = [];
  const seen = new Set();
  const walk = node => {
    if (!node || typeof node !== 'object' || results.length >= 20) return;
    if (node.videoRenderer?.videoId) {
      const v = node.videoRenderer, id = String(v.videoId);
      if (/^[A-Za-z0-9_-]{11}$/.test(id) && !seen.has(id)) {
        const title = (v.title?.runs || []).map(x => x.text).join('') || 'Song';
        const channel = (v.ownerText?.runs || v.longBylineText?.runs || []).map(x => x.text).join('') || 'YouTube';
        const seconds = parseDuration(v.lengthText?.simpleText || '');
        if (seconds <= 14400) { seen.add(id); results.push({ id, title: title.slice(0, 220), channel: channel.slice(0, 120), seconds, art: 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg' }); }
      }
      return;
    }
    if (Array.isArray(node)) { for (const x of node) walk(x); }
    else { for (const k of Object.keys(node)) walk(node[k]); }
  };
  walk(data);
  return results;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const rawQ = String(req.query?.q || '').replace(/\s+/g, ' ').trim().slice(0, 150);
  const searched = rawQ.length > 0;
  const term = searched ? rawQ : DEFAULT_TOP_QUERY;
  try {
    let results = await searchYouTubeMusic(term).catch(() => []);
    let source = 'youtube-music';
    if (!results.length) {
      results = await searchYouTubeVideoFallback(term);
      source = 'youtube';
    }
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json({ results, searched, few: results.length < 4, source });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: err?.message || 'Search is temporarily unavailable.', results: [], searched, few: true });
  }
}
