/* axvolun landing page: live flip clock, Zen Glide preview, and /version.json hydration */
function tickClock() {
  const now = new Date();
  let h = now.getHours();
  const amp = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  const hEl = document.getElementById('landH');
  const mEl = document.getElementById('landM');
  const aEl = document.getElementById('landAmp');
  const dEl = document.getElementById('landDate');
  if (hEl) hEl.textContent = String(h);
  if (mEl) mEl.textContent = String(now.getMinutes()).padStart(2, '0');
  if (aEl) aEl.textContent = amp;
  if (dEl) dEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}
tickClock();
setInterval(tickClock, 1000);

async function hydrateVersion() {
  try {
    const res = await fetch('version.json', { cache: 'no-store' });
    if (!res.ok) return;
    const v = await res.json();
    if (!v || !v.version) return;
    const set = (id, text) => { const el = document.getElementById(id); if (el && text) el.textContent = text; };
    set('versionPill', 'v' + v.version + ' · Latest Release');
    set('relVersion', 'v' + v.version);
    set('relTitle', v.title || 'axvolun ' + v.version);
    set('relNotes', v.notes);
    set('relDate', v.updatedAt);
    if (v.windowsUrl) {
      document.getElementById('winDownloadBtn').href = v.windowsUrl;
      document.getElementById('heroWinBtn').href = v.windowsUrl;
    }
    if (v.androidUrl) {
      document.getElementById('andDownloadBtn').href = v.androidUrl;
      document.getElementById('heroAndBtn').href = v.androidUrl;
    }
  } catch {}
}
hydrateVersion();

/* Live Zen Glide preview canvas */
const canvas = document.getElementById('landGlideCanvas');
if (canvas) {
  const ctx = canvas.getContext('2d');
  let camX = 0;
  const scarf = Array.from({ length: 12 }, () => ({ x: 0, y: 0 }));
  const stars = Array.from({ length: 42 }, () => ({ x: Math.random(), y: Math.random() * 0.52, r: 0.7 + Math.random() * 1.2, tw: Math.random() * 6 }));
  const snow = Array.from({ length: 28 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 1.8, vx: -0.05 - Math.random() * 0.06, vy: 0.03 + Math.random() * 0.05 }));
  const terrainY = x => x * 0.16 + Math.sin(x * 0.004) * 42 + Math.cos(x * 0.0018) * 32;
  const slope = x => Math.atan2(terrainY(x + 3) - terrainY(x - 3), 6);

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 520, h = canvas.clientHeight || 320;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function draw() {
    const w = canvas.clientWidth || 520, h = canvas.clientHeight || 320;
    camX += 2.6;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0c1630'); g.addColorStop(0.55, '#273f6e'); g.addColorStop(1, '#5878a8');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);

    const t = performance.now() * 0.002;
    for (const s of stars) {
      ctx.fillStyle = `rgba(235,245,255,${0.4 + 0.5 * Math.sin(t + s.tw)})`;
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
    }
    const mg = ctx.createRadialGradient(w * 0.74, h * 0.25, 6, w * 0.74, h * 0.25, 92);
    mg.addColorStop(0, 'rgba(225,238,255,0.85)'); mg.addColorStop(1, 'rgba(180,210,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(w * 0.74, h * 0.25, 92, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#edf4ff'; ctx.beginPath(); ctx.arc(w * 0.74, h * 0.25, 18, 0, Math.PI * 2); ctx.fill();

    [[0.08, 0.58, 36, '#1f355c'], [0.18, 0.69, 28, '#142644'], [0.32, 0.80, 22, '#0d1a30']].forEach(([sf, bf, amp, col]) => {
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w + 18; x += 18) ctx.lineTo(x, h * bf + Math.sin((x + camX * sf) * 0.006) * amp + Math.cos((x + camX * sf) * 0.013) * amp * 0.35);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
    });

    const sx = w * 0.30, sy = h * 0.66, camY = terrainY(camX);
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w + 12; x += 12) ctx.lineTo(x, terrainY(x - sx + camX) - camY + sy);
    ctx.lineTo(w, h); ctx.closePath();
    const sg = ctx.createLinearGradient(0, sy - 20, 0, h);
    sg.addColorStop(0, '#dbe9ff'); sg.addColorStop(0.22, '#5c7ba8'); sg.addColorStop(1, '#1a2b4a');
    ctx.fillStyle = sg; ctx.fill();

    const ry = sy, ang = slope(camX);
    scarf[0].x = sx - 4; scarf[0].y = ry - 22;
    for (let i = 1; i < scarf.length; i++) {
      scarf[i].x = scarf[i - 1].x - 5.5;
      scarf[i].y = scarf[i - 1].y + Math.sin(t * 2.4 + i * 0.7) * 2.2 - ang * 1.4;
    }
    ctx.beginPath();
    scarf.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = '#80b9ff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.stroke();

    ctx.save(); ctx.translate(sx, ry); ctx.rotate(ang);
    ctx.strokeStyle = '#d4e4ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-14, -1); ctx.lineTo(14, -1); ctx.quadraticCurveTo(19, -2, 20, -6); ctx.stroke();
    ctx.fillStyle = '#0c1424';
    ctx.beginPath(); ctx.moveTo(-9, -10); ctx.lineTo(8, -10); ctx.lineTo(3, -25); ctx.lineTo(-4, -25); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(1, -29, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(240,248,255,0.5)';
    for (const f of snow) {
      f.x = (f.x + f.vx * 0.016 + 1) % 1; f.y = (f.y + f.vy * 0.016 + 1) % 1;
      ctx.beginPath(); ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  draw();
}
