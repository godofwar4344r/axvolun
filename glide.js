/* axvolun — Endless relaxing Alto's Adventure-inspired Glide canvas game (zero game-over) */
(() => {
  // Extensible registries for future characters & equipment updates
  const GLIDE_CHARACTERS = [
    { id: 'nomad', name: 'Nomad', cloak: '#0f1624', scarf: '#80b9ff', unlocked: true }
    // Future: { id: 'drifter', name: 'Drifter', cloak: '#251a2e', scarf: '#f4a261', unlocked: false }
  ];
  const GLIDE_EQUIPMENT = [
    { id: 'sapphire-board', name: 'Sapphire Board', accent: '#c9e1ff', speedMul: 1.0, flipMul: 1.0, unlocked: true }
    // Future: { id: 'silver-wing', name: 'Silver Wing', accent: '#e5e7eb', speedMul: 1.08, flipMul: 1.15, unlocked: false }
  ];

  window.GLIDE_REGISTRY = { characters: GLIDE_CHARACTERS, equipment: GLIDE_EQUIPMENT };

  let canvas = null;
  let ctx = null;
  let rafId = null;
  let running = false;
  let paused = false;
  let lastTs = 0;

  // World & rider state
  const state = {
    camX: 0,
    speed: 255,
    baseSpeed: 255,
    riderX: 0,
    riderY: 0,
    vy: 0,
    angle: 0,
    rotVel: 0,
    spinAccum: 0,
    grounded: true,
    holding: false,
    coyote: 0,
    skyPhase: 0.42, // Start at luminous sapphire twilight!
    distance: 0,
    bestDistance: 0,
    flips: 0,
    orbs: 0,
    boostGlow: 0,
    comboFlash: 0,
    scarf: Array.from({ length: 14 }, () => ({ x: 0, y: 0 })),
    particles: [],
    snow: [],
    stars: [],
    shootingStars: [],
    props: [],
    collectibles: [],
    nextPropX: 0,
    nextOrbX: 480
  };

  try {
    state.bestDistance = Number(localStorage.getItem('axvolun-glide-best') || '0') || 0;
  } catch {}

  const char = GLIDE_CHARACTERS[0];
  const equip = GLIDE_EQUIPMENT[0];

  // Smooth analytic rolling alpine slope (zero jagged edges)
  function terrainY(x) {
    return (
      x * 0.215 +
      Math.sin(x * 0.0021) * 95 +
      Math.sin(x * 0.0049 + 1.4) * 38 +
      Math.cos(x * 0.00085 - 0.5) * 145
    );
  }
  function terrainSlope(x) {
    const eps = 3;
    return Math.atan2(terrainY(x + eps) - terrainY(x - eps), eps * 2);
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRGB(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }
  function rgb(c, a = 1) { return `rgba(${c[0]},${c[1]},${c[2]},${a})`; }

  // Serene 4-keyframe sky cycle (Sapphire Night -> Dawn Peach -> Soft Alpine Day -> Golden Dusk)
  const SKY_KEYS = [
    { top: [11, 20, 40],  mid: [24, 46, 84],  bot: [54, 88, 138], sun: [215, 232, 255], m1: [29, 49, 82],  m2: [18, 33, 58],  m3: [12, 23, 41],  snowTop: [210, 226, 248], snowBody: [31, 49, 78],  starAlpha: 0.95 },
    { top: [34, 46, 92],  mid: [118, 92, 138], bot: [242, 173, 142], sun: [255, 226, 186], m1: [96, 84, 128], m2: [58, 56, 96],  m3: [30, 34, 62],  snowTop: [252, 228, 220], snowBody: [68, 72, 112], starAlpha: 0.25 },
    { top: [72, 116, 178], mid: [138, 178, 218], bot: [212, 230, 244], sun: [255, 248, 228], m1: [118, 150, 192], m2: [78, 112, 154], m3: [48, 76, 114], snowTop: [246, 251, 255], snowBody: [122, 154, 192], starAlpha: 0.0 },
    { top: [26, 38, 78],  mid: [108, 74, 118], bot: [236, 142, 112], sun: [255, 200, 145], m1: [76, 62, 102], m2: [44, 42, 74],  m3: [22, 25, 48],  snowTop: [248, 216, 210], snowBody: [54, 54, 88],  starAlpha: 0.45 }
  ];

  function sampleSky(phase) {
    const scaled = ((phase % 1) + 1) % 1 * SKY_KEYS.length;
    const i0 = Math.floor(scaled) % SKY_KEYS.length;
    const i1 = (i0 + 1) % SKY_KEYS.length;
    const f = scaled - Math.floor(scaled);
    const s = f * f * (3 - 2 * f);
    const out = {};
    for (const k of Object.keys(SKY_KEYS[0])) {
      out[k] = typeof SKY_KEYS[0][k] === 'number'
        ? lerp(SKY_KEYS[i0][k], SKY_KEYS[i1][k], s)
        : lerpRGB(SKY_KEYS[i0][k], SKY_KEYS[i1][k], s);
    }
    return out;
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(280, Math.floor(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedAtmosphere() {
    state.stars = Array.from({ length: 65 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.56,
      r: 0.6 + Math.random() * 1.4,
      tw: Math.random() * Math.PI * 2
    }));
    state.snow = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + Math.random() * 2.1,
      vx: -0.05 - Math.random() * 0.09,
      vy: 0.04 + Math.random() * 0.06,
      a: 0.25 + Math.random() * 0.45
    }));
    state.riderX = 0;
    state.riderY = terrainY(0);
    state.scarf.forEach((p, i) => { p.x = -i * 6; p.y = state.riderY - 22; });
    state.props = [];
    state.collectibles = [];
    state.nextPropX = 120;
    state.nextOrbX = 520;
    spawnAhead(1800);
  }

  function spawnAhead(targetX) {
    while (state.nextPropX < targetX) {
      const kind = Math.random() < 0.72 ? 'pine' : Math.random() < 0.55 ? 'lantern' : 'rock';
      state.props.push({
        x: state.nextPropX,
        kind,
        scale: 0.68 + Math.random() * 0.72,
        layer: kind === 'pine' && Math.random() < 0.4 ? 0 : 1
      });
      state.nextPropX += 110 + Math.random() * 170;
    }
    while (state.nextOrbX < targetX) {
      const base = state.nextOrbX;
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const ox = base + i * 56;
        const arch = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 58;
        state.collectibles.push({ x: ox, y: terrainY(ox) - 46 - arch, got: false, bob: Math.random() * 6 });
      }
      state.nextOrbX += 680 + Math.random() * 520;
    }
  }

  function jump() {
    if (!running || paused) return;
    if (state.grounded || state.coyote > 0) {
      state.vy = -410;
      state.grounded = false;
      state.coyote = 0;
      state.spinAccum = 0;
      spawnPowder(state.riderX, state.riderY, 10);
    }
  }

  function spawnPowder(wx, wy, n, gold = false) {
    for (let i = 0; i < n; i++) {
      state.particles.push({
        x: wx, y: wy - 2,
        vx: -80 - Math.random() * 140 + (gold ? 110 : 0),
        vy: -30 - Math.random() * 110,
        life: 0.45 + Math.random() * 0.45,
        max: 0.9,
        r: 1.5 + Math.random() * 2.5,
        gold
      });
    }
  }

  function updateHud() {
    const d = $('glideDist'), f = $('glideFlips'), o = $('glideOrbs'), b = $('glideBest');
    if (d) d.textContent = Math.floor(state.distance) + ' m';
    if (f) f.textContent = String(state.flips);
    if (o) o.textContent = String(state.orbs);
    if (b) b.textContent = 'Best ' + Math.floor(state.bestDistance) + ' m';
  }

  function step(dt) {
    state.skyPhase = (state.skyPhase + dt / 95) % 1;
    const slope = terrainSlope(state.riderX);

    // Relaxing flow speed (gentle acceleration downhill, soft boost after flips)
    const targetSpeed = (state.baseSpeed + Math.sin(slope) * 195 + state.boostGlow * 140) * equip.speedMul;
    state.speed = lerp(state.speed, Math.max(190, Math.min(480, targetSpeed)), Math.min(1, dt * 2.5));
    state.boostGlow = Math.max(0, state.boostGlow - dt * 0.55);
    state.comboFlash = Math.max(0, state.comboFlash - dt * 1.4);

    state.riderX += state.speed * dt;
    state.distance += (state.speed * dt) / 28;
    if (state.distance > state.bestDistance) {
      state.bestDistance = state.distance;
      if (Math.floor(state.distance) % 10 === 0) {
        try { localStorage.setItem('axvolun-glide-best', String(Math.floor(state.bestDistance))); } catch {}
      }
    }

    const groundY = terrainY(state.riderX);
    if (state.grounded) {
      state.riderY = groundY;
      state.vy = Math.tan(slope) * state.speed;
      state.angle = lerp(state.angle, slope, Math.min(1, dt * 14));
      state.rotVel = 0;
      state.coyote = 0.14;
      if (Math.random() < 0.55) spawnPowder(state.riderX - 8, state.riderY, 1);
      // Natural launch over steep crests
      const aheadSlope = terrainSlope(state.riderX + 24);
      if (aheadSlope - slope > 0.08 && state.speed > 330) {
        state.grounded = false;
        state.vy -= 120;
      }
    } else {
      state.coyote = Math.max(0, state.coyote - dt);
      state.vy += 880 * dt;
      state.riderY += state.vy * dt;
      if (state.holding) {
        const spin = -4.9 * equip.flipMul;
        state.rotVel = lerp(state.rotVel, spin, Math.min(1, dt * 9));
        state.angle += state.rotVel * dt;
        state.spinAccum += Math.abs(state.rotVel * dt);
      } else {
        state.rotVel = lerp(state.rotVel, 0, Math.min(1, dt * 6));
        const norm = Math.atan2(Math.sin(state.angle - slope), Math.cos(state.angle - slope));
        state.angle = slope + lerp(norm, 0, Math.min(1, dt * 3.8));
      }
      if (state.riderY >= groundY) {
        state.riderY = groundY;
        state.grounded = true;
        state.angle = slope;
        if (state.spinAccum >= Math.PI * 1.65) {
          const gained = Math.max(1, Math.floor((state.spinAccum + 0.5) / (Math.PI * 2)));
          state.flips += gained;
          state.boostGlow = 1;
          state.comboFlash = 1;
          spawnPowder(state.riderX, state.riderY, 18, true);
        } else {
          spawnPowder(state.riderX, state.riderY, 8);
        }
        state.spinAccum = 0;
        state.rotVel = 0;
      }
    }

    // Smooth scarf physics trailing behind shoulder
    const shoulderX = state.riderX - Math.sin(state.angle) * 24 - Math.cos(state.angle) * 4;
    const shoulderY = state.riderY - Math.cos(state.angle) * 24 + Math.sin(state.angle) * 4;
    state.scarf[0].x = shoulderX;
    state.scarf[0].y = shoulderY;
    for (let i = 1; i < state.scarf.length; i++) {
      const prev = state.scarf[i - 1];
      const cur = state.scarf[i];
      cur.x -= state.speed * 0.22 * dt;
      cur.y += Math.sin(performance.now() * 0.011 + i * 0.7) * 26 * dt;
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const seg = 6.2;
      if (dist > seg) {
        cur.x = prev.x + (dx / dist) * seg;
        cur.y = prev.y + (dy / dist) * seg;
      }
    }

    // Luminous orbs collection (pure relaxing chime glow, zero fail!)
    for (const orb of state.collectibles) {
      if (!orb.got && Math.hypot(orb.x - state.riderX, orb.y - (state.riderY - 18)) < 36) {
        orb.got = true;
        state.orbs++;
        state.boostGlow = Math.min(1, state.boostGlow + 0.35);
        spawnPowder(orb.x, orb.y, 10, true);
      }
    }

    // Particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Shooting star occasionally during twilight/night
    if (Math.random() < dt * 0.14) {
      state.shootingStars.push({ x: 0.35 + Math.random() * 0.65, y: Math.random() * 0.28, life: 1 });
    }
    for (let i = state.shootingStars.length - 1; i >= 0; i--) {
      state.shootingStars[i].x -= dt * 0.45;
      state.shootingStars[i].y += dt * 0.22;
      state.shootingStars[i].life -= dt * 1.1;
      if (state.shootingStars[i].life <= 0) state.shootingStars.splice(i, 1);
    }

    // Cull behind & spawn ahead
    spawnAhead(state.riderX + 1800);
    state.props = state.props.filter(p => p.x > state.riderX - 600);
    state.collectibles = state.collectibles.filter(o => o.x > state.riderX - 500 && !o.got);

    // Smooth camera tracking
    const targetCamX = state.riderX;
    state.camX = lerp(state.camX, targetCamX, Math.min(1, dt * 12));
  }

  function drawMountainLayer(w, h, scrollFactor, baseFrac, amp, freq, color) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 24; x += 24) {
      const wx = x + state.camX * scrollFactor;
      const y = h * baseFrac + Math.sin(wx * freq) * amp + Math.cos(wx * freq * 2.13 + 1.2) * (amp * 0.38);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function render() {
    if (!canvas || !ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const sky = sampleSky(state.skyPhase);

    // Sky gradient
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgb(sky.top));
    g.addColorStop(0.54, rgb(sky.mid));
    g.addColorStop(1, rgb(sky.bot));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    if (sky.starAlpha > 0.04) {
      const t = performance.now() * 0.002;
      for (const s of state.stars) {
        const a = sky.starAlpha * (0.55 + 0.45 * Math.sin(t + s.tw));
        ctx.fillStyle = `rgba(235,244,255,${a})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const ss of state.shootingStars) {
        ctx.strokeStyle = `rgba(220,238,255,${ss.life * sky.starAlpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(ss.x * w, ss.y * h);
        ctx.lineTo(ss.x * w + 55, ss.y * h - 26);
        ctx.stroke();
      }
    }

    // Moon / Sun disc with atmospheric halo
    const sunX = w * 0.72;
    const sunY = h * (0.26 + Math.sin(state.skyPhase * Math.PI * 2) * 0.08);
    const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    halo.addColorStop(0, rgb(sky.sun, 0.55));
    halo.addColorStop(1, rgb(sky.sun, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = rgb(sky.sun, 0.94);
    ctx.beginPath();
    ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
    ctx.fill();

    // Soft parallax clouds
    ctx.fillStyle = rgb(sky.sun, 0.14);
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 - state.camX * 0.05) % (w + 300) + w + 300) % (w + 300) - 150;
      const cy = h * (0.16 + (i % 3) * 0.09);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 88 + (i % 2) * 32, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 Parallax alpine ridges
    drawMountainLayer(w, h, 0.07, 0.56, 56, 0.0026, rgb(sky.m1, 0.85));
    drawMountainLayer(w, h, 0.16, 0.67, 46, 0.0038, rgb(sky.m2, 0.92));
    drawMountainLayer(w, h, 0.30, 0.77, 34, 0.0052, rgb(sky.m3, 0.96));

    // Camera coordinate transform centered cleanly on rider
    const camScreenX = w * 0.28;
    const camScreenY = h * 0.60;
    const camY = terrainY(state.camX) * 0.9 + state.riderY * 0.1;
    const toSX = wx => wx - state.camX + camScreenX;
    const toSY = wy => wy - camY + camScreenY;

    // Background pine silhouettes behind slope crest
    ctx.fillStyle = rgb(sky.m3, 0.78);
    for (const p of state.props) {
      if (p.kind !== 'pine' || p.layer !== 0) continue;
      const sx = toSX(p.x), sy = toSY(terrainY(p.x));
      if (sx < -60 || sx > w + 60) continue;
      const th = 52 * p.scale, tw = 22 * p.scale;
      ctx.beginPath();
      ctx.moveTo(sx, sy - th);
      ctx.lineTo(sx - tw, sy + 6);
      ctx.lineTo(sx + tw, sy + 6);
      ctx.closePath();
      ctx.fill();
    }

    // Smooth foreground snow slope fill
    const slopeGrad = ctx.createLinearGradient(0, camScreenY - 40, 0, h);
    slopeGrad.addColorStop(0, rgb(sky.snowTop));
    slopeGrad.addColorStop(0.14, rgb(lerpRGB(sky.snowTop, sky.snowBody, 0.45)));
    slopeGrad.addColorStop(1, rgb(sky.snowBody));
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 16; x += 12) {
      const wx = x - camScreenX + state.camX;
      ctx.lineTo(x, toSY(terrainY(wx)));
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = slopeGrad;
    ctx.fill();

    // Crisp rim light along snow surface
    ctx.strokeStyle = 'rgba(255,255,255,0.68)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= w + 16; x += 12) {
      const wx = x - camScreenX + state.camX;
      const sy = toSY(terrainY(wx));
      if (x === 0) ctx.moveTo(x, sy); else ctx.lineTo(x, sy);
    }
    ctx.stroke();

    // Foreground lanterns, pines, soft rocks
    for (const p of state.props) {
      if (p.layer === 0 && p.kind === 'pine') continue;
      const sx = toSX(p.x), sy = toSY(terrainY(p.x));
      if (sx < -60 || sx > w + 60) continue;
      if (p.kind === 'lantern') {
        ctx.strokeStyle = 'rgba(18,24,38,0.8)';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 38); ctx.stroke();
        const lg = ctx.createRadialGradient(sx, sy - 40, 2, sx, sy - 40, 26);
        lg.addColorStop(0, 'rgba(255,222,150,0.92)');
        lg.addColorStop(1, 'rgba(255,210,120,0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(sx, sy - 40, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff3d0';
        ctx.beginPath(); ctx.arc(sx, sy - 40, 3.6, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'pine') {
        const th = 62 * p.scale, tw = 24 * p.scale;
        ctx.fillStyle = rgb(lerpRGB(sky.m3, [10, 16, 28], 0.35), 0.92);
        ctx.beginPath();
        ctx.moveTo(sx, sy - th);
        ctx.lineTo(sx - tw, sy + 4);
        ctx.lineTo(sx + tw, sy + 4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = rgb(lerpRGB(sky.snowBody, [12, 18, 30], 0.45), 0.72);
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 16 * p.scale, 8 * p.scale, 0, Math.PI, 0);
        ctx.fill();
      }
    }

    // Floating luminous orbs
    const nowT = performance.now() * 0.004;
    for (const o of state.collectibles) {
      const sx = toSX(o.x), sy = toSY(o.y) + Math.sin(nowT + o.bob) * 5;
      if (sx < -40 || sx > w + 40) continue;
      const og = ctx.createRadialGradient(sx, sy, 1, sx, sy, 18);
      og.addColorStop(0, 'rgba(255,244,210,0.95)');
      og.addColorStop(0.5, 'rgba(128,185,255,0.4)');
      og.addColorStop(1, 'rgba(128,185,255,0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(sx, sy, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff9e6';
      ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // Flowing scarf ribbon
    ctx.beginPath();
    state.scarf.forEach((pt, i) => {
      const sx = toSX(pt.x), sy = toSY(pt.y);
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    });
    ctx.strokeStyle = state.boostGlow > 0.15 ? '#ffd27d' : char.scarf;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Articulated minimalist silhouetted rider & board
    const rx = toSX(state.riderX), ry = toSY(state.riderY);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(state.angle);
    // Board
    ctx.strokeStyle = equip.accent;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-17, -1); ctx.lineTo(16, -1); ctx.quadraticCurveTo(22, -2, 23, -7);
    ctx.stroke();
    // Legs
    ctx.strokeStyle = char.cloak;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-6, -2); ctx.lineTo(-2, -13);
    ctx.moveTo(6, -2); ctx.lineTo(3, -13);
    ctx.stroke();
    // Cloak torso
    ctx.fillStyle = char.cloak;
    ctx.beginPath();
    ctx.moveTo(-11, -11); ctx.lineTo(9, -11); ctx.lineTo(4, -27); ctx.lineTo(-5, -27);
    ctx.closePath();
    ctx.fill();
    // Head
    ctx.beginPath(); ctx.arc(1, -32, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Snow / golden flip particles
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.gold ? `rgba(255,222,130,${a})` : `rgba(240,248,255,${a})`;
      ctx.beginPath(); ctx.arc(toSX(p.x), toSY(p.y), p.r, 0, Math.PI * 2); ctx.fill();
    }

    // Gentle wind-blown snow foreground
    const dtNow = 0.016;
    ctx.fillStyle = 'rgba(240,248,255,0.55)';
    for (const f of state.snow) {
      f.x = (f.x + f.vx * dtNow + 1) % 1;
      f.y = (f.y + f.vy * dtNow + 1) % 1;
      ctx.globalAlpha = f.a;
      ctx.beginPath();
      ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Subtle shimmer message on smooth backflip
    if (state.comboFlash > 0.05) {
      ctx.fillStyle = `rgba(255,232,165,${state.comboFlash})`;
      ctx.font = '600 18px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('Smooth Flip', w * 0.5, h * 0.22 - (1 - state.comboFlash) * 18);
    }
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
    lastTs = ts;
    if (!paused) {
      step(dt);
      updateHud();
    }
    render();
    rafId = requestAnimationFrame(loop);
  }

  function startGlide() {
    if (!canvas) initGlide();
    if (!canvas) return;
    resize();
    if (!running) {
      running = true;
      paused = false;
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function stopGlide() {
    running = false;
    state.holding = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function initGlide() {
    canvas = $('glideCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    seedAtmosphere();
    resize();
    window.addEventListener('resize', () => { if (running) resize(); });

    const down = e => {
      if (!running || e.target.closest('button')) return;
      state.holding = true;
      jump();
    };
    const up = () => { state.holding = false; };
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);

    document.addEventListener('keydown', e => {
      if (!running) return;
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) jump();
        state.holding = true;
      }
    });
    document.addEventListener('keyup', e => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') state.holding = false;
    });

    if ($('glidePause')) $('glidePause').onclick = () => {
      paused = !paused;
      $('glidePause').textContent = paused ? 'Resume' : 'Pause';
    };
    if ($('glideFull')) $('glideFull').onclick = () => {
      const stage = $('glideStage');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else stage.requestFullscreen?.().catch(() => {});
    };
    updateHud();
  }

  window.startGlideGame = startGlide;
  window.stopGlideGame = stopGlide;
  window.isGlideRunning = () => running;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGlide);
  else initGlide();
})();
