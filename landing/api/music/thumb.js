export default async function handler(req, res) {
  const id = String(req.query?.id || '');
  if (!/^[A-Za-z0-9_-]{11}$/.test(id)) {
    res.status(400).send('Invalid video ID.');
    return;
  }
  try {
    const response = await fetch('https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', {
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      res.status(response.status).send('Thumbnail unavailable.');
      return;
    }
    const buf = Buffer.from(await response.arrayBuffer());
    res.setHeader('Content-Type', response.headers.get('content-type') || 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.status(200).send(buf);
  } catch {
    res.status(502).send('Thumbnail unavailable.');
  }
}
