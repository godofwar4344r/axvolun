export default async function handler(req, res) {
  const { type, id } = req.query || {};
  if (!['album', 'track', 'playlist'].includes(type) || !/^\w{22}$/.test(String(id || ''))) {
    res.status(400).send('Invalid Spotify link.');
    return;
  }
  try {
    const target = 'https://open.spotify.com/' + type + '/' + id;
    const response = await fetch('https://open.spotify.com/oembed?' + new URLSearchParams({ url: target }), {
      signal: AbortSignal.timeout(12000)
    });
    if (!response.ok) {
      res.status(response.status).send('Spotify could not find this link.');
      return;
    }
    const data = await response.json();
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.status(200).json({ title: data.title, art: data.thumbnail_url });
  } catch {
    res.status(502).send('Spotify is temporarily unavailable.');
  }
}
