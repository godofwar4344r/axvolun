export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    platform: 'vercel-web',
    ytDlp: false,
    ffmpeg: false,
    mp3Ready: false,
    lanMode: false,
    version: '1.0.0'
  });
}
