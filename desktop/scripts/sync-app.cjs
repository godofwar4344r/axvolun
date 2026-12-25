/* Copies single-source-of-truth axvolun app files into desktop/app and landing/app */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const webFiles = [
  'index.html', 'style.css', 'app.js', 'library.js', 'ui.js',
  'screensaver.js', 'glide.js', 'version.json', 'manifest.webmanifest', 'sw.js'
];
const assetFiles = [
  'axvolun-logo.png', 'axvolun-mark.png', 'axvolun-icon-512.png',
  'axvolun-icon-192.png', 'axvolun-favicon.png', 'axvolun-icon.ico',
  'midnight-tides.jpg',
  ...Array.from({ length: 8 }, (_, i) => `cover-${i}.jpg`)
];

function syncTarget(dest, includeServer) {
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(path.join(dest, 'assets'), { recursive: true });
  const files = includeServer ? [...webFiles, 'server.js'] : webFiles;
  for (const f of files) {
    fs.copyFileSync(path.join(root, f), path.join(dest, f));
  }
  for (const a of assetFiles) {
    fs.copyFileSync(path.join(root, 'assets', a), path.join(dest, 'assets', a));
  }
  console.log('Synced', dest, `(${files.length} files, ${assetFiles.length} assets)`);
}

syncTarget(path.join(root, 'desktop', 'app'), true);
syncTarget(path.join(root, 'landing', 'app'), false);
syncTarget(path.join(root, 'mobile', 'www'), false);
