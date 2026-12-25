/* axvolun — Zen Glide v2
 * Handcrafted Alto's Odyssey / Journey-inspired alpine endless glider.
 * Zero fail states, smooth flow physics, tapered Bezier scarf, layered snow ridges,
 * timber cabins, prayer flags, stone arches, soaring birds, grain texture & pentatonic chimes.
 */
(() => {
  const GLIDE_CHARACTERS = [
    { id: 'nomad', name: 'Nomad', cloak: '#1b1d2e', cloakEdge: '#3e3954', scarf: '#e85d54', scarfGold: '#ffd37d', unlocked: true }
  ];
  const GLIDE_EQUIPMENT = [
    { id: 'cedar-board', name: 'Cedar Board', accent: '#f3e5cc', trim: '#c78c5d', speedMul: 1.0, flipMul: 1.0, unlocked: true }
  ];
  window.GLIDE_REGISTRY = { characters: GLIDE_CHARACTERS, equipment: GLIDE_EQUIPMENT };

  // Art-directed atmospheric palettes (inspired by painted alpine dusk/dawn posters)
  const MOODS = [
    {
      name: 'Golden Dusk',
      cycle: false,
      skyTop: [29, 34, 68],
      skyMid: [118, 76, 114],
      skyLow: [241, 152, 116],
      skyHor: [255, 214, 162],
      sun: [255, 241, 206],
      cloudLit: [255, 224, 194],
      cloudShd: [128, 92, 128],
      ridges: [
        [152, 108, 134],
        [112, 82, 116],
        [76, 62, 98],
        [49, 46, 78],
        [30, 34, 60]
      ],
      ridgeLit: [244, 178, 150],
      fog: [232, 166, 144],
      snowTop: [255, 242, 228],
      snowMid: [224, 194, 198],
      snowDeep: [72, 64, 98],
      snowRim: [255, 251, 242],
      pine: [26, 30, 52],
      pineSnow: [246, 220, 214],
      starAlpha: 0.34,
      lantern: [255, 218, 138],
      scarf: '#eb6556'
    },
    {
      name: 'Sapphire Dawn',
      cycle: false,
      skyTop: [14, 28, 56],
      skyMid: [42, 74, 122],
      skyLow: [126, 156, 192],
      skyHor: [218, 228, 238],
      sun: [248, 250, 255],
      cloudLit: [242, 246, 255],
      cloudShd: [96, 122, 162],
      ridges: [
        [116, 142, 178],
        [82, 108, 146],
        [52, 76, 112],
        [32, 50, 82],
        [18, 30, 54]
      ],
      ridgeLit: [192, 214, 240],
      fog: [176, 198, 224],
      snowTop: [246, 251, 255],
      snowMid: [188, 208, 232],
      snowDeep: [44, 68, 106],
      snowRim: [255, 255, 255],
      pine: [15, 26, 46],
      pineSnow: [232, 242, 252],
      starAlpha: 0.55,
      lantern: [255, 222, 156],
      scarf: '#6fb6ff'
    },
    {
      name: 'Midnight Aurora',
      cycle: false,
      skyTop: [6, 12, 26],
      skyMid: [14, 34, 58],
      skyLow: [28, 72, 92],
      skyHor: [76, 138, 142],
      sun: [222, 246, 255],
      cloudLit: [110, 178, 178],
      cloudShd: [18, 36, 58],
      ridges: [
        [34, 68, 86],
        [24, 48, 68],
        [16, 34, 52],
        [12, 24, 40],
        [8, 16, 28]
      ],
      ridgeLit: [92, 182, 178],
      fog: [58, 128, 132],
      snowTop: [212, 238, 242],
      snowMid: [98, 142, 158],
      snowDeep: [16, 32, 48],
      snowRim: [232, 252, 250],
      pine: [8, 18, 30],
      pineSnow: [182, 222, 226],
      starAlpha: 0.96,
      lantern: [255, 214, 132],
      scarf: '#5de6c8'
    }
  ];

  const MILESTONES = [
    { at: 100, text: 'First Ridge · 100 m' },
    { at: 250, text: 'Finding Your Rhythm · 250 m' },
    { at: 500, text: 'Golden Horizon · 500 m' },
    { at: 800, text: 'Carried by the Wind · 800 m' },
    { at: 1200, text: 'Summit Calm · 1,200 m' },
    { at: 1800, text: 'Quiet Mastery · 1,800 m' },
    { at: 2500, text: 'Endless Sky · 2,500 m' }
  ];

  const FLIP_PHRASES = [
    'Smooth Flip',
    'Graceful Arc',
    'Pure Flow',
    'Weightless',
    'Clean Landing'
  ];

  let canvas = null;
  let ctx = null;
  let grainPattern = null;
  let rafId = null;
  let running = false;
  let paused = false;
  let lastTs = 0;
  let moodIdx = 0;
  let soundOn = true;
  let audioCtx = null;
  let tipFaded = false;

  try {
    moodIdx = Number(localStorage.getItem('axvolun-glide-mood') || '0') % MOODS.length;
    if (!Number.isFinite(moodIdx) || moodIdx < 0) moodIdx = 0;
    soundOn = localStorage.getItem('axvolun-glide-sound') !== '0';
  } catch {}

  const char = GLIDE_CHARACTERS[0];
  const equip = GLIDE_EQUIPMENT[0];

  const state = {
    time: 0,
    camX: 0,
    camY: 0,
    zoom: 1,
    speed: 245,
    baseSpeed: 245,
    riderX: 0,
    riderY: 0,
    vy: 0,
    angle: 0,
    rotVel: 0,
    spinAccum: 0,
    grounded: true,
    holding: false,
    coyote: 0,
    jumpBuffer: 0,
    squash: 0, // >0 = landing crouch, <0 = launch stretch
    airTime: 0,
    distance: 0,
    bestDistance: 0,
    flips: 0,
    orbs: 0,
    flow: 0, // 0..1 smooth motivating aura
    streak: 0,
    milestoneIdx: 0,
    popups: [], // floating serif messages
    trail: [], // carved snow ribbon behind board
    scarf: Array.from({ length: 18 }, () => ({ x: 0, y: 0 })),
    particles: [],
    snow: [],
    windLines: [],
    stars: [],
    shootingStars: [],
    birds: [],
    smoke: [],
    props: [],
    buntings: [],
    collectibles: [],
    nextPropX: 0,
    nextBuntingX: 420,
    nextOrbX: 480
  };

  try {
    state.bestDistance = Number(localStorage.getItem('axvolun-glide-best') || '0') || 0;
  } catch {}

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const rgb = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
  const lerpC = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

  // Smooth analytic rolling alpine slope (zero jagged artifacts)
  function terrainY(x) {
    return (
      x * 0.205 +
      Math.sin(x * 0.00175) * 112 +
      Math.sin(x * 0.0041 + 1.3) * 42 +
      Math.cos(x * 0.00072 - 0.6) * 168
    );
  }
  function terrainSlope(x) {
    const e = 4;
    return Math.atan2(terrainY(x + e) - terrainY(x - e), e * 2);
  }

  // Deterministic ridged noise for sharp sculpted mountain peaks
  function ridgeNoise(x, freq, seed) {
    const a = 1 - Math.abs(Math.sin(x * freq + seed));
    const b = 1 - Math.abs(Math.sin(x * freq * 2.13 + seed * 1.7 + 0.8));
    const c = 1 - Math.abs(Math.sin(x * freq * 4.41 + seed * 0.9 - 1.2));
    return Math.pow(a, 1.55) * 0.62 + Math.pow(b, 1.4) * 0.26 + c * 0.12;
  }

  // Soft Web Audio pentatonic chimes (C major / A minor warm bell tone)
  const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  function playChime(idx = 0, vol = 0.065) {
    if (!soundOn) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const freq = PENTATONIC[Math.abs(idx) % PENTATONIC.length];
      const osc = audioCtx.createOscillator();
      const over = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      over.frequency.setValueAtTime(freq * 2, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
      osc.connect(gain);
      const overGain = audioCtx.createGain();
      overGain.gain.setValueAtTime(0.18, now);
      over.connect(overGain);
      overGain.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now); over.start(now);
      osc.stop(now + 1.0); over.stop(now + 1.0);
    } catch {}
  }

  function buildGrainPattern() {
    const g = document.createElement('canvas');
    g.width = g.height = 128;
    const gctx = g.getContext('2d');
    const img = gctx.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 90;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 9;
    }
    gctx.putImageData(img, 0, 0);
    grainPattern = ctx.createPattern(g, 'repeat');
  }

  function pushPopup(text, sub = '', warm = false) {
    state.popups.push({ text, sub, warm, life: 1.0, age: 0 });
    if (state.popups.length > 3) state.popups.shift();
  }

  function resize() {
    if (!canvas) return;
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(260, Math.floor(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedWorld() {
    state.stars = Array.from({ length: 110 }, () => ({
      x: Math.random(), y: Math.random() * 0.54,
      r: 0.45 + Math.random() * 1.35, tw: Math.random() * Math.PI * 2
    }));
    state.snow = Array.from({ length: 58 }, () => ({
      x: Math.random(), y: Math.random(),
      r: 0.7 + Math.random() * 1.9,
      vx: -0.04 - Math.random() * 0.11,
      vy: 0.025 + Math.random() * 0.055,
      a: 0.18 + Math.random() * 0.5
    }));
    state.windLines = Array.from({ length: 7 }, () => ({
      x: Math.random(), y: 0.15 + Math.random() * 0.62,
      len: 70 + Math.random() * 130, spd: 0.25 + Math.random() * 0.35, a: 0.1 + Math.random() * 0.16
    }));
    state.birds = Array.from({ length: 5 }, (_, i) => ({
      x: 0.3 + i * 0.045 + Math.random() * 0.02,
      y: 0.24 + (i % 3) * 0.032 + Math.random() * 0.02,
      ph: i * 1.1, spd: 0.012 + Math.random() * 0.008, sz: 0.75 + Math.random() * 0.4
    }));
    state.riderX = 0;
    state.riderY = terrainY(0);
    state.camX = 0;
    state.camY = state.riderY;
    state.scarf.forEach((p, i) => { p.x = -i * 5.2; p.y = state.riderY - 26; });
    state.props = [];
    state.buntings = [];
    state.collectibles = [];
    state.trail = [];
    state.nextPropX = 160;
    state.nextBuntingX = 560;
    state.nextOrbX = 480;
    spawnAhead(2400);
  }

  function spawnAhead(targetX) {
    while (state.nextPropX < targetX) {
      const r = Math.random();
      if (r < 0.09) {
        state.props.push({ x: state.nextPropX, kind: 'cabin', scale: 0.95 + Math.random() * 0.2, layer: 0 });
        state.nextPropX += 340 + Math.random() * 180;
      } else if (r < 0.18) {
        state.props.push({ x: state.nextPropX, kind: 'arch', scale: 1.0, passed: false, layer: 1 });
        state.nextPropX += 240 + Math.random() * 160;
      } else if (r < 0.32) {
        state.props.push({ x: state.nextPropX, kind: 'lantern', scale: 0.9 + Math.random() * 0.25, sway: Math.random() * 6, layer: 1 });
        state.nextPropX += 150 + Math.random() * 150;
      } else if (r < 0.42) {
        state.props.push({ x: state.nextPropX, kind: 'rock', scale: 0.75 + Math.random() * 0.7, layer: 1 });
        state.nextPropX += 110 + Math.random() * 130;
      } else {
        const layer = Math.random() < 0.45 ? 0 : 1;
        state.props.push({ x: state.nextPropX, kind: 'pine', scale: 0.65 + Math.random() * 0.85, tiers: 3 + Math.floor(Math.random() * 2), layer });
        state.nextPropX += 78 + Math.random() * 130;
      }
    }
    while (state.nextBuntingX < targetX) {
      state.buntings.push({ x1: state.nextBuntingX, x2: state.nextBuntingX + 185 + Math.random() * 90 });
      state.nextBuntingX += 860 + Math.random() * 620;
    }
    while (state.nextOrbX < targetX) {
      const base = state.nextOrbX;
      const count = 4 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        const ox = base + i * 54;
        const arch = Math.sin((i / Math.max(1, count - 1)) * Math.PI) * 64;
        state.collectibles.push({ x: ox, y: terrainY(ox) - 48 - arch, got: false, bob: i * 0.55 });
      }
      state.nextOrbX += 760 + Math.random() * 560;
    }
  }

  function spawnSpray(wx, wy, count, gold = false, spread = 1) {
    for (let i = 0; i < count; i++) {
      state.particles.push({
        x: wx + (Math.random() - 0.5) * 12,
        y: wy - 2 - Math.random() * 4,
        vx: (-60 - Math.random() * 160 + (gold ? 90 : 0)) * spread,
        vy: (-35 - Math.random() * 130) * spread,
        life: 0.42 + Math.random() * 0.5,
        max: 0.92,
        r: gold ? 1.8 + Math.random() * 2.4 : 1.4 + Math.random() * 2.6,
        gold
      });
    }
  }

  function doJump() {
    state.vy = Math.min(state.vy, 0) - 425;
    state.grounded = false;
    state.coyote = 0;
    state.jumpBuffer = 0;
    state.spinAccum = 0;
    state.squash = -0.34;
    state.airTime = 0;
    spawnSpray(state.riderX, state.riderY, 12, state.flow > 0.55);
    if (!tipFaded) {
      tipFaded = true;
      const tip = $('glideTip');
      if (tip) tip.classList.add('is-faded');
    }
  }

  function triggerJumpInput() {
    if (!running || paused) return;
    if (state.grounded || state.coyote > 0) doJump();
    else state.jumpBuffer = 0.14;
  }

  function updateHud() {
    const d = $('glideDist'), f = $('glideFlips'), o = $('glideOrbs'), b = $('glideBest');
    const fill = $('glideFlowFill'), flbl = $('glideFlowLabel');
    if (d) d.textContent = Math.floor(state.distance) + ' m';
    if (f) f.textContent = String(state.flips);
    if (o) o.textContent = String(state.orbs);
    if (b) b.textContent = 'Best ' + Math.floor(state.bestDistance) + ' m';
    if (fill) fill.style.width = Math.round(state.flow * 100) + '%';
    if (flbl) flbl.textContent = state.flow > 0.7 ? 'Radiant' : state.flow > 0.35 ? 'Flow' : 'Calm';
  }

  function step(dt) {
    state.time += dt;
    const slope = terrainSlope(state.riderX);
    const downFactor = Math.sin(slope);

    const targetSpeed = (state.baseSpeed + downFactor * 205 + state.flow * 145) * equip.speedMul;
    state.speed = lerp(state.speed, clamp(targetSpeed, 185, 510), clamp(dt * 2.4, 0, 1));
    state.flow = Math.max(0, state.flow - dt * 0.055);
    state.squash = lerp(state.squash, 0, clamp(dt * 9.5, 0, 1));

    state.riderX += state.speed * dt;
    state.distance += (state.speed * dt) / 26;
    if (state.distance > state.bestDistance) {
      state.bestDistance = state.distance;
      if (Math.floor(state.distance) % 15 === 0) {
        try { localStorage.setItem('axvolun-glide-best', String(Math.floor(state.bestDistance))); } catch {}
      }
    }

    // Check serene milestones
    const ms = MILESTONES[state.milestoneIdx];
    if (ms && state.distance >= ms.at) {
      state.milestoneIdx++;
      state.flow = Math.min(1, state.flow + 0.45);
      pushPopup(ms.text, 'Keep gliding', true);
      playChime(state.milestoneIdx + 2, 0.075);
    }

    const groundY = terrainY(state.riderX);
    if (state.grounded) {
      state.riderY = groundY;
      state.vy = Math.tan(slope) * state.speed;
      state.angle = lerp(state.angle, slope, clamp(dt * 14, 0, 1));
      state.rotVel = 0;
      state.coyote = 0.16;
      state.airTime = 0;

      // Etch curved snow trail
      state.trail.push({ x: state.riderX - Math.cos(state.angle) * 14, y: state.riderY + 1, a: 1 });
      if (state.trail.length > 42) state.trail.shift();

      if (Math.random() < 0.6) spawnSpray(state.riderX - 10, state.riderY, 1, state.flow > 0.72 && Math.random() < 0.3, 0.75);
      if (state.jumpBuffer > 0) { doJump(); }
      else {
        const ahead = terrainSlope(state.riderX + 26);
        if (ahead - slope > 0.085 && state.speed > 320) {
          state.grounded = false;
          state.vy -= 130;
          state.squash = -0.22;
        }
      }
    } else {
      state.coyote = Math.max(0, state.coyote - dt);
      state.jumpBuffer = Math.max(0, state.jumpBuffer - dt);
      state.airTime += dt;
      // Slight gentle hang-time float when holding jump on rise
      const grav = state.holding && state.vy < 0 ? 740 : 880;
      state.vy += grav * dt;
      state.riderY += state.vy * dt;

      if (state.holding && state.airTime > 0.06) {
        const spin = -5.15 * equip.flipMul;
        state.rotVel = lerp(state.rotVel, spin, clamp(dt * 9.5, 0, 1));
        state.angle += state.rotVel * dt;
        state.spinAccum += Math.abs(state.rotVel * dt);
      } else {
        state.rotVel = lerp(state.rotVel, 0, clamp(dt * 6, 0, 1));
        const norm = Math.atan2(Math.sin(state.angle - slope), Math.cos(state.angle - slope));
        state.angle = slope + lerp(norm, 0, clamp(dt * 4.5, 0, 1));
      }

      if (state.riderY >= groundY) {
        state.riderY = groundY;
        state.grounded = true;
        state.angle = slope;
        state.squash = clamp(state.vy / 820, 0.16, 0.42);
        if (state.spinAccum >= Math.PI * 1.62) {
          const gained = Math.max(1, Math.floor((state.spinAccum + 0.58) / (Math.PI * 2)));
          state.flips += gained;
          state.streak = Math.min(5, state.streak + gained);
          state.flow = Math.min(1, state.flow + 0.34 * gained);
          const msg = gained >= 3 ? `Triple Flip` : gained === 2 ? `Double Flip` : FLIP_PHRASES[state.flips % FLIP_PHRASES.length];
          pushPopup(msg, state.flow > 0.7 ? 'Radiant Flow' : `+${gained} flip`, true);
          playChime(state.flips + 1, 0.075);
          spawnSpray(state.riderX, state.riderY, 20, true, 1.2);
        } else {
          spawnSpray(state.riderX, state.riderY, 10, false, 0.85);
        }
        state.spinAccum = 0;
        state.rotVel = 0;
      }
    }

    // Fade carved snow trail smoothly
    for (let i = state.trail.length - 1; i >= 0; i--) {
      state.trail[i].a -= dt * 0.72;
      if (state.trail[i].a <= 0) state.trail.splice(i, 1);
    }

    // Soft spring Verlet scarf anchored right beneath the hood collar
    const neckX = state.riderX - Math.sin(state.angle) * 26 - Math.cos(state.angle) * 5;
    const neckY = state.riderY - Math.cos(state.angle) * 26 + Math.sin(state.angle) * 5;
    state.scarf[0].x = neckX;
    state.scarf[0].y = neckY;
    for (let i = 1; i < state.scarf.length; i++) {
      const prev = state.scarf[i - 1];
      const cur = state.scarf[i];
      const flutter = Math.sin(state.time * 9.5 + i * 0.58) * (18 + state.flow * 26);
      cur.x -= state.speed * (0.28 + state.flow * 0.08) * dt;
      cur.y += flutter * dt;
      const dx = cur.x - prev.x, dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const seg = 5.4;
      if (dist > seg) { cur.x = prev.x + (dx / dist) * seg; cur.y = prev.y + (dy / dist) * seg; }
    }

    // Collect floating lights
    for (const o of state.collectibles) {
      if (!o.got && Math.hypot(o.x - state.riderX, o.y - (state.riderY - 18)) < 38) {
        o.got = true;
        state.orbs++;
        state.flow = Math.min(1, state.flow + 0.14);
        playChime(state.orbs, 0.055);
        spawnSpray(o.x, o.y, 12, true, 0.9);
      }
    }

    // Pass through stone arches for a gentle glow boost
    for (const p of state.props) {
      if (p.kind === 'arch' && !p.passed && state.riderX > p.x) {
        p.passed = true;
        state.flow = Math.min(1, state.flow + 0.25);
        playChime(4, 0.068);
        spawnSpray(p.x, terrainY(p.x) - 52, 16, true, 1.0);
      }
      if (p.kind === 'cabin' && Math.random() < dt * 2.6) {
        const sy = terrainY(p.x) - 62 * p.scale;
        state.smoke.push({ x: p.x + 18 * p.scale, y: sy, vx: -12 - Math.random() * 14, vy: -18 - Math.random() * 14, r: 4, life: 1 });
      }
    }

    // Update particles, smoke, popups, shooting stars, birds
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 220 * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.smoke.length - 1; i >= 0; i--) {
      const s = state.smoke[i];
      s.life -= dt * 0.42; s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * 11;
      if (s.life <= 0) state.smoke.splice(i, 1);
    }
    for (let i = state.popups.length - 1; i >= 0; i--) {
      const m = state.popups[i];
      m.age += dt; m.life = clamp(1 - (m.age - 1.1) / 1.1, 0, 1);
      if (m.age > 2.2) state.popups.splice(i, 1);
    }
    if (Math.random() < dt * 0.16) state.shootingStars.push({ x: 0.35 + Math.random() * 0.65, y: Math.random() * 0.25, life: 1 });
    for (let i = state.shootingStars.length - 1; i >= 0; i--) {
      const ss = state.shootingStars[i];
      ss.x -= dt * 0.42; ss.y += dt * 0.19; ss.life -= dt * 1.15;
      if (ss.life <= 0) state.shootingStars.splice(i, 1);
    }
    for (const b of state.birds) {
      b.x -= b.spd * dt;
      if (b.x < -0.05) { b.x = 1.06 + Math.random() * 0.1; b.y = 0.2 + Math.random() * 0.18; }
    }

    spawnAhead(state.riderX + 2200);
    state.props = state.props.filter(p => p.x > state.riderX - 700);
    state.buntings = state.buntings.filter(b => b.x2 > state.riderX - 700);
    state.collectibles = state.collectibles.filter(o => o.x > state.riderX - 500 && !o.got);

    // Smooth look-ahead camera + airy zoom-out when jumping high!
    const heightAbove = Math.max(0, groundY - state.riderY);
    const targetZoom = clamp(1 - heightAbove / 900 - state.flow * 0.055, 0.84, 1.0);
    state.zoom = lerp(state.zoom, targetZoom, clamp(dt * 3.4, 0, 1));
    state.camX = lerp(state.camX, state.riderX + state.speed * 0.18, clamp(dt * 9, 0, 1));
    state.camY = lerp(state.camY, terrainY(state.camX) * 0.78 + state.riderY * 0.22, clamp(dt * 6, 0, 1));
  }

  function drawOrganicClouds(w, h, mood) {
    for (let i = 0; i < 4; i++) {
      const span = w + 520;
      const cx = ((i * 390 - state.camX * (0.025 + (i % 2) * 0.015)) % span + span) % span - 260;
      const cy = h * (0.16 + (i % 3) * 0.085);
      const cw = 150 + (i % 2) * 65;
      const ch = 26 + (i % 3) * 7;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx - cw, cy + ch);
      ctx.quadraticCurveTo(cx - cw * 0.8, cy - ch * 0.4, cx - cw * 0.35, cy - ch * 0.3);
      ctx.quadraticCurveTo(cx - cw * 0.1, cy - ch * 1.45, cx + cw * 0.25, cy - ch * 0.55);
      ctx.quadraticCurveTo(cx + cw * 0.65, cy - ch * 0.9, cx + cw * 0.9, cy + ch * 0.2);
      ctx.lineTo(cx + cw, cy + ch);
      ctx.closePath();
      const cg = ctx.createLinearGradient(cx, cy - ch * 1.4, cx, cy + ch);
      cg.addColorStop(0, rgb(mood.cloudLit, 0.42));
      cg.addColorStop(0.55, rgb(mood.cloudLit, 0.18));
      cg.addColorStop(1, rgb(mood.cloudShd, 0.04));
      ctx.fillStyle = cg;
      ctx.fill();
      ctx.restore();
    }
  }

  function drawRidgedMountains(w, h, mood) {
    const configs = [
      { sf: 0.05, bf: 0.56, amp: 122, freq: 0.0022, seed: 1.1, col: mood.ridges[0] },
      { sf: 0.09, bf: 0.62, amp: 102, freq: 0.0031, seed: 2.7, col: mood.ridges[1] },
      { sf: 0.15, bf: 0.68, amp: 84,  freq: 0.0042, seed: 4.3, col: mood.ridges[2] },
      { sf: 0.23, bf: 0.74, amp: 66,  freq: 0.0056, seed: 5.9, col: mood.ridges[3] },
      { sf: 0.33, bf: 0.80, amp: 48,  freq: 0.0072, seed: 7.4, col: mood.ridges[4] }
    ];
    configs.forEach((cfg, idx) => {
      const stepX = 16;
      const pts = [];
      for (let x = -stepX; x <= w + stepX; x += stepX) {
        const wx = x + state.camX * cfg.sf;
        const n = ridgeNoise(wx, cfg.freq, cfg.seed);
        pts.push({ x, y: h * cfg.bf - n * cfg.amp });
      }
      // Mountain fill with soft bottom mist blend
      ctx.beginPath();
      ctx.moveTo(0, h);
      pts.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(w, h);
      ctx.closePath();
      const mg = ctx.createLinearGradient(0, h * (cfg.bf - 0.18), 0, h * (cfg.bf + 0.18));
      mg.addColorStop(0, rgb(cfg.col, 0.98));
      mg.addColorStop(0.75, rgb(lerpC(cfg.col, mood.fog, 0.28), 0.96));
      mg.addColorStop(1, rgb(mood.fog, 0.32));
      ctx.fillStyle = mg;
      ctx.fill();

      // Sunward rim highlight along slopes facing right toward the sun
      ctx.beginPath();
      for (let i = 1; i < pts.length; i++) {
        if (pts[i].y > pts[i - 1].y) {
          ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
          ctx.lineTo(pts[i].x, pts[i].y);
        }
      }
      ctx.strokeStyle = rgb(mood.ridgeLit, 0.22 - idx * 0.025);
      ctx.lineWidth = idx < 2 ? 1.8 : 1.3;
      ctx.stroke();

      // Delicate atmospheric mist band between layers
      if (idx < 4) {
        const fogG = ctx.createLinearGradient(0, h * (cfg.bf - 0.02), 0, h * (cfg.bf + 0.12));
        fogG.addColorStop(0, rgb(mood.fog, 0));
        fogG.addColorStop(0.55, rgb(mood.fog, 0.11));
        fogG.addColorStop(1, rgb(mood.fog, 0));
        ctx.fillStyle = fogG;
        ctx.fillRect(0, h * (cfg.bf - 0.02), w, h * 0.14);
      }
    });
  }

  function drawPine(sx, sy, scale, tiers, mood, backLayer) {
    const col = backLayer ? lerpC(mood.pine, mood.fog, 0.34) : mood.pine;
    const capCol = backLayer ? lerpC(mood.pineSnow, mood.fog, 0.35) : mood.pineSnow;
    const trunkH = 18 * scale;
    const totalH = (44 + tiers * 15) * scale;

    // Tapered curved trunk
    ctx.fillStyle = rgb(col, backLayer ? 0.85 : 0.96);
    ctx.fillRect(sx - 2.6 * scale, sy - trunkH, 5.2 * scale, trunkH + 6);

    // Layered scalloped evergreen boughs with sunlit snow caps
    for (let t = 0; t < tiers; t++) {
      const frac = t / Math.max(1, tiers - 1);
      const topY = sy - totalH + frac * totalH * 0.56;
      const botY = topY + (28 + (1 - frac) * 4) * scale + frac * 14 * scale;
      const halfW = (13 + frac * 20) * scale;

      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.quadraticCurveTo(sx + halfW * 0.52, botY - 8 * scale, sx + halfW, botY);
      ctx.quadraticCurveTo(sx, botY - 5 * scale, sx - halfW, botY);
      ctx.quadraticCurveTo(sx - halfW * 0.52, botY - 8 * scale, sx, topY);
      ctx.closePath();
      ctx.fillStyle = rgb(col, backLayer ? 0.82 : 0.95);
      ctx.fill();

      // Sunlit snow cap along upper-right drooping branch edge
      ctx.beginPath();
      ctx.moveTo(sx, topY);
      ctx.quadraticCurveTo(sx + halfW * 0.5, botY - 9 * scale, sx + halfW * 0.88, botY - 3 * scale);
      ctx.quadraticCurveTo(sx + halfW * 0.28, topY + (botY - topY) * 0.44, sx, topY + 7 * scale);
      ctx.closePath();
      ctx.fillStyle = rgb(capCol, backLayer ? 0.42 : 0.72);
      ctx.fill();
    }
  }

  function drawCabin(sx, sy, scale, mood) {
    const w = 54 * scale, h = 28 * scale;
    // Soft shadow grounding cabin into snow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 2, w * 0.65, 6 * scale, 0, 0, Math.PI * 2); ctx.fill();

    // Stone chimney
    ctx.fillStyle = rgb(lerpC(mood.pine, mood.snowDeep, 0.35), 0.95);
    ctx.fillRect(sx + w * 0.22, sy - h - 28 * scale, 9 * scale, 24 * scale);

    // Timber wall
    ctx.fillStyle = rgb(mood.pine, 0.96);
    ctx.fillRect(sx - w / 2, sy - h, w, h + 4);

    // Pitched roof + thick snow blanket
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.66, sy - h + 2);
    ctx.lineTo(sx, sy - h - 22 * scale);
    ctx.lineTo(sx + w * 0.66, sy - h + 2);
    ctx.closePath();
    ctx.fillStyle = rgb(mood.pine, 0.98);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.67, sy - h);
    ctx.lineTo(sx, sy - h - 24 * scale);
    ctx.lineTo(sx + w * 0.67, sy - h);
    ctx.lineTo(sx + w * 0.56, sy - h + 4 * scale);
    ctx.lineTo(sx, sy - h - 15 * scale);
    ctx.lineTo(sx - w * 0.56, sy - h + 4 * scale);
    ctx.closePath();
    ctx.fillStyle = rgb(mood.snowTop, 0.92);
    ctx.fill();

    // Glowing warm amber windows + snow spill
    const wg = ctx.createRadialGradient(sx - 8 * scale, sy - 13 * scale, 2, sx - 8 * scale, sy - 13 * scale, 34 * scale);
    wg.addColorStop(0, 'rgba(255,210,120,0.65)');
    wg.addColorStop(1, 'rgba(255,180,90,0)');
    ctx.fillStyle = wg;
    ctx.beginPath(); ctx.arc(sx - 8 * scale, sy - 13 * scale, 34 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe29c';
    ctx.fillRect(sx - 15 * scale, sy - 18 * scale, 9 * scale, 9 * scale);
    ctx.fillRect(sx - 2 * scale, sy - 18 * scale, 9 * scale, 9 * scale);
  }

  function drawArch(sx, sy, passed, mood) {
    const h = 88, hw = 34;
    ctx.fillStyle = rgb(mood.pine, 0.95);
    ctx.fillRect(sx - hw - 5, sy - h, 8, h + 10);
    ctx.fillRect(sx + hw - 3, sy - h, 8, h + 10);
    // Double lintel beams
    ctx.fillRect(sx - hw - 14, sy - h - 6, (hw + 14) * 2, 7);
    ctx.fillRect(sx - hw - 8, sy - h + 10, (hw + 8) * 2, 5);
    // Soft sunlit snow cap along top beam
    ctx.fillStyle = rgb(passed ? [255, 226, 152] : mood.snowTop, passed ? 0.9 : 0.85);
    ctx.fillRect(sx - hw - 14, sy - h - 9, (hw + 14) * 2, 4);
    if (passed) {
      const ag = ctx.createRadialGradient(sx, sy - h / 2, 6, sx, sy - h / 2, 66);
      ag.addColorStop(0, 'rgba(255,222,140,0.28)');
      ag.addColorStop(1, 'rgba(255,222,140,0)');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(sx, sy - h / 2, 66, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawBunting(toSX, toSY, b, mood) {
    const x1 = b.x1, y1 = terrainY(x1) - 56;
    const x2 = b.x2, y2 = terrainY(x2) - 56;
    const sx1 = toSX(x1), sy1 = toSY(y1);
    const sx2 = toSX(x2), sy2 = toSY(y2);
    if (sx2 < -40 || sx1 > canvas.clientWidth + 40) return;

    // Poles
    ctx.strokeStyle = rgb(mood.pine, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx1, sy1); ctx.lineTo(sx1, sy1 + 64);
    ctx.moveTo(sx2, sy2); ctx.lineTo(sx2, sy2 + 64);
    ctx.stroke();

    // Catenary rope + fluttering flags
    const midX = (sx1 + sx2) / 2;
    const midY = (sy1 + sy2) / 2 + 22;
    ctx.strokeStyle = 'rgba(28,32,48,0.65)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.quadraticCurveTo(midX, midY, sx2, sy2); ctx.stroke();

    const flagCols = ['#e86f60', '#f4c272', '#82c0e0', '#f7efe3', '#c87ca0'];
    const n = 9;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const fx = (1 - t) * (1 - t) * sx1 + 2 * (1 - t) * t * midX + t * t * sx2;
      const fy = (1 - t) * (1 - t) * sy1 + 2 * (1 - t) * t * midY + t * t * sy2;
      const wave = Math.sin(state.time * 6 + i * 0.9) * 5;
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.beginPath();
      ctx.moveTo(fx - 4, fy);
      ctx.lineTo(fx + 5, fy);
      ctx.lineTo(fx + wave - 1, fy + 13);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawTaperedScarf(toSX, toSY, mood) {
    const pts = state.scarf.map(p => ({ x: toSX(p.x), y: toSY(p.y) }));
    if (pts.length < 3) return;
    const upper = [], lower = [];
    for (let i = 0; i < pts.length; i++) {
      const frac = i / (pts.length - 1);
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(pts.length - 1, i + 1)];
      const dx = p1.x - p0.x, dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const halfW = lerp(4.8, 0.9, frac) * (1 + state.flow * 0.35);
      upper.push({ x: pts[i].x + nx * halfW, y: pts[i].y + ny * halfW });
      lower.push({ x: pts[i].x - nx * halfW, y: pts[i].y - ny * halfW });
    }
    ctx.beginPath();
    ctx.moveTo(upper[0].x, upper[0].y);
    for (let i = 1; i < upper.length; i++) ctx.lineTo(upper[i].x, upper[i].y);
    for (let i = lower.length - 1; i >= 0; i--) ctx.lineTo(lower[i].x, lower[i].y);
    ctx.closePath();
    ctx.fillStyle = state.flow > 0.6 ? char.scarfGold : mood.scarf;
    ctx.fill();

    // Subtle soft glow during high Flow
    if (state.flow > 0.5) {
      ctx.strokeStyle = `rgba(255,222,140,${(state.flow - 0.5) * 0.9})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  function drawRider(rx, ry, mood) {
    ctx.save();
    ctx.translate(rx, ry);

    // Subtle golden Flow aura behind traveler
    if (state.flow > 0.25) {
      const ar = ctx.createRadialGradient(0, -18, 4, 0, -18, 38 + state.flow * 24);
      ar.addColorStop(0, `rgba(255,222,150,${state.flow * 0.32})`);
      ar.addColorStop(1, 'rgba(255,222,150,0)');
      ctx.fillStyle = ar;
      ctx.beginPath(); ctx.arc(0, -18, 38 + state.flow * 24, 0, Math.PI * 2); ctx.fill();
    }

    ctx.rotate(state.angle);
    const sx = 1 + state.squash * 0.45;
    const sy = 1 - state.squash * 0.55;
    ctx.scale(sx, sy);

    const tuck = !state.grounded && state.holding ? 1 : 0;

    // Carved wooden snowboard with upturned tip
    ctx.lineCap = 'round';
    ctx.strokeStyle = equip.trim;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-21, 0); ctx.lineTo(15, 0); ctx.quadraticCurveTo(23, -1, 25, -8);
    ctx.stroke();
    ctx.strokeStyle = equip.accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-19, -1.5); ctx.lineTo(15, -1.5); ctx.quadraticCurveTo(21, -2.2, 23.5, -7);
    ctx.stroke();

    // Boots & bent articulated knees
    ctx.strokeStyle = char.cloak;
    ctx.lineWidth = 4.2;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    if (tuck) {
      ctx.moveTo(-7, -3); ctx.quadraticCurveTo(-2, -11, 2, -10);
      ctx.moveTo(7, -3); ctx.quadraticCurveTo(6, -11, 3, -10);
    } else {
      ctx.moveTo(-8, -3); ctx.lineTo(-4, -14);
      ctx.moveTo(7, -3); ctx.lineTo(4, -14);
    }
    ctx.stroke();

    // Billowing hooded poncho/cloak silhouette
    const billow = Math.sin(state.time * 12) * 2.5 + clamp(state.speed / 120, 1.5, 4.5);
    ctx.fillStyle = char.cloak;
    ctx.beginPath();
    ctx.moveTo(5, -28 + tuck * 7);
    ctx.quadraticCurveTo(10, -18 + tuck * 6, 8, -11 + tuck * 3);
    ctx.quadraticCurveTo(-4, -9 + tuck * 3, -15 - billow, -12 + tuck * 2);
    ctx.quadraticCurveTo(-11, -22 + tuck * 4, -4, -29 + tuck * 7);
    ctx.closePath();
    ctx.fill();

    // Subtle sunlit cloak edge highlight
    ctx.strokeStyle = rgb(mood.snowRim, 0.28);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(3, -33 + tuck * 8);
    ctx.quadraticCurveTo(9, -22 + tuck * 6, 8, -12 + tuck * 3);
    ctx.stroke();

    // Hooded head with gentle pointed hood trailing into scarf
    const hy = -33 + tuck * 8;
    ctx.fillStyle = char.cloak;
    ctx.beginPath();
    ctx.arc(1.5, hy, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, hy - 5.5);
    ctx.quadraticCurveTo(-9, hy - 3, -12 - billow * 0.6, hy + 2);
    ctx.lineTo(-2, hy + 3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function render() {
    if (!canvas || !ctx) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const mood = MOODS[moodIdx];

    // Multi-stop luminous sky
    const sg = ctx.createLinearGradient(0, 0, 0, h);
    sg.addColorStop(0, rgb(mood.skyTop));
    sg.addColorStop(0.38, rgb(mood.skyMid));
    sg.addColorStop(0.72, rgb(mood.skyLow));
    sg.addColorStop(1, rgb(mood.skyHor));
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling stars
    if (mood.starAlpha > 0.05) {
      for (const s of state.stars) {
        const a = mood.starAlpha * (0.45 + 0.55 * Math.sin(state.time * 1.9 + s.tw));
        ctx.fillStyle = `rgba(248,250,255,${a})`;
        ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2); ctx.fill();
      }
      for (const ss of state.shootingStars) {
        const tg = ctx.createLinearGradient(ss.x * w, ss.y * h, ss.x * w + 64, ss.y * h - 28);
        tg.addColorStop(0, `rgba(255,248,236,${ss.life * mood.starAlpha})`);
        tg.addColorStop(1, 'rgba(255,248,236,0)');
        ctx.strokeStyle = tg; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(ss.x * w, ss.y * h); ctx.lineTo(ss.x * w + 64, ss.y * h - 28); ctx.stroke();
      }
    }

    // Subtle Nordic Aurora in Midnight Aurora mood
    if (mood.name === 'Midnight Aurora') {
      for (let b = 0; b < 2; b++) {
        ctx.beginPath();
        for (let x = 0; x <= w + 20; x += 20) {
          const y = h * (0.20 + b * 0.09) + Math.sin(x * 0.004 + state.time * 0.38 + b * 2) * 34;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h * 0.55); ctx.lineTo(0, h * 0.55); ctx.closePath();
        const ag = ctx.createLinearGradient(0, h * 0.14, 0, h * 0.55);
        ag.addColorStop(0, 'rgba(62,238,192,0)');
        ag.addColorStop(0.32, b === 0 ? 'rgba(62,238,192,0.20)' : 'rgba(116,162,255,0.16)');
        ag.addColorStop(1, 'rgba(62,238,192,0)');
        ctx.fillStyle = ag; ctx.fill();
      }
    }

    // Celestial sun/moon + soft radial scatter + subtle angled light shafts
    const sx0 = w * 0.72, sy0 = h * 0.28;
    const halo = ctx.createRadialGradient(sx0, sy0, 8, sx0, sy0, Math.min(w, h) * 0.42);
    halo.addColorStop(0, rgb(mood.sun, 0.72));
    halo.addColorStop(0.22, rgb(mood.sun, 0.28));
    halo.addColorStop(0.55, rgb(mood.skyHor, 0.12));
    halo.addColorStop(1, rgb(mood.skyHor, 0));
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(sx0, sy0, Math.min(w, h) * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgb(mood.sun, 0.96);
    ctx.beginPath(); ctx.arc(sx0, sy0, 26, 0, Math.PI * 2); ctx.fill();

    // Organic drifting clouds
    drawOrganicClouds(w, h, mood);

    // Distant soaring birds
    ctx.strokeStyle = rgb(mood.ridges[2], 0.72);
    ctx.lineWidth = 1.5;
    for (const b of state.birds) {
      const bx = b.x * w, by = b.y * h;
      const flap = Math.sin(state.time * 6.2 + b.ph) * 4.2 * b.sz;
      const ws = 7.5 * b.sz;
      ctx.beginPath();
      ctx.moveTo(bx - ws, by + flap);
      ctx.quadraticCurveTo(bx - ws * 0.35, by - 3 * b.sz, bx, by);
      ctx.quadraticCurveTo(bx + ws * 0.35, by - 3 * b.sz, bx + ws, by + flap);
      ctx.stroke();
    }

    // 5 Sculpted ridged alpine mountain layers
    drawRidgedMountains(w, h, mood);

    // World space transform with airy jump zoom!
    ctx.save();
    const camScreenX = w * 0.27;
    const camScreenY = h * 0.61;
    ctx.translate(camScreenX, camScreenY);
    ctx.scale(state.zoom, state.zoom);
    const toSX = wx => wx - state.camX;
    const toSY = wy => wy - state.camY;
    const visLeft = state.camX - camScreenX / state.zoom - 90;
    const visRight = state.camX + (w - camScreenX) / state.zoom + 90;

    // Background cabins & pines behind slope crest
    for (const p of state.props) {
      if (p.layer !== 0 || p.x < visLeft || p.x > visRight) continue;
      const px = toSX(p.x), py = toSY(terrainY(p.x));
      if (p.kind === 'cabin') drawCabin(px, py, p.scale, mood);
      else if (p.kind === 'pine') drawPine(px, py, p.scale, p.tiers || 3, mood, true);
    }
    // Chimney smoke
    for (const sm of state.smoke) {
      ctx.fillStyle = rgb(mood.snowTop, sm.life * 0.28);
      ctx.beginPath(); ctx.arc(toSX(sm.x), toSY(sm.y), sm.r, 0, Math.PI * 2); ctx.fill();
    }

    // Bunting prayer flags behind rider
    for (const b of state.buntings) drawBunting(toSX, toSY, b, mood);

    // Smooth foreground snow slope with painterly multi-stop shading
    const slopeGrad = ctx.createLinearGradient(0, -60, 0, h / state.zoom);
    slopeGrad.addColorStop(0, rgb(mood.snowTop));
    slopeGrad.addColorStop(0.14, rgb(mood.snowMid));
    slopeGrad.addColorStop(0.55, rgb(lerpC(mood.snowMid, mood.snowDeep, 0.72)));
    slopeGrad.addColorStop(1, rgb(mood.snowDeep));
    ctx.beginPath();
    ctx.moveTo(visLeft - state.camX, h / state.zoom + 300);
    for (let wx = Math.floor(visLeft / 12) * 12; wx <= visRight; wx += 12) {
      ctx.lineTo(toSX(wx), toSY(terrainY(wx)));
    }
    ctx.lineTo(visRight - state.camX, h / state.zoom + 300);
    ctx.closePath();
    ctx.fillStyle = slopeGrad;
    ctx.fill();

    // Crisp luminous snow rim
    ctx.strokeStyle = rgb(mood.snowRim, 0.85);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    let started = false;
    for (let wx = Math.floor(visLeft / 10) * 10; wx <= visRight; wx += 10) {
      const px = toSX(wx), py = toSY(terrainY(wx));
      if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Carved snowboard track etched behind rider
    if (state.trail.length > 1) {
      for (let i = 1; i < state.trail.length; i++) {
        ctx.strokeStyle = rgb(mood.snowDeep, state.trail[i].a * 0.28);
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(toSX(state.trail[i - 1].x), toSY(state.trail[i - 1].y));
        ctx.lineTo(toSX(state.trail[i].x), toSY(state.trail[i].y));
        ctx.stroke();
      }
    }

    // Foreground arches, pines, swaying lanterns, boulders
    for (const p of state.props) {
      if (p.layer !== 1 || p.x < visLeft || p.x > visRight) continue;
      const px = toSX(p.x), py = toSY(terrainY(p.x));
      if (p.kind === 'arch') drawArch(px, py, p.passed, mood);
      else if (p.kind === 'pine') drawPine(px, py, p.scale, p.tiers || 3, mood, false);
      else if (p.kind === 'lantern') {
        const sw = Math.sin(state.time * 2.2 + (p.sway || 0)) * 3.5;
        ctx.strokeStyle = rgb(mood.pine, 0.9); ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(px, py + 4); ctx.lineTo(px, py - 44 * p.scale); ctx.lineTo(px + 9, py - 44 * p.scale); ctx.stroke();
        const lx = px + 9 + sw, ly = py - 35 * p.scale;
        const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 36);
        lg.addColorStop(0, rgb(mood.lantern, 0.9)); lg.addColorStop(0.45, rgb(mood.lantern, 0.22)); lg.addColorStop(1, rgb(mood.lantern, 0));
        ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 36, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5d8'; ctx.beginPath(); ctx.ellipse(lx, ly, 4.2, 5.6, 0, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'rock') {
        ctx.fillStyle = rgb(mood.snowDeep, 0.86);
        ctx.beginPath(); ctx.ellipse(px, py + 3, 18 * p.scale, 10 * p.scale, -0.08, Math.PI, 0); ctx.fill();
        ctx.fillStyle = rgb(mood.snowTop, 0.65);
        ctx.beginPath(); ctx.ellipse(px + 3 * p.scale, py - 3 * p.scale, 11 * p.scale, 4 * p.scale, -0.1, Math.PI, 0); ctx.fill();
      }
    }

    // Floating warm collectible lights
    for (const o of state.collectibles) {
      if (o.x < visLeft || o.x > visRight) continue;
      const ox = toSX(o.x), oy = toSY(o.y) + Math.sin(state.time * 3.8 + o.bob) * 5;
      const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, 22);
      og.addColorStop(0, 'rgba(255,244,214,0.96)');
      og.addColorStop(0.45, rgb(mood.lantern, 0.36));
      og.addColorStop(1, rgb(mood.lantern, 0));
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ox, oy, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(ox, oy, 4.2, 0, Math.PI * 2); ctx.fill();
    }

    // Tapered Verlet scarf + articulated hooded rider
    drawTaperedScarf(toSX, toSY, mood);
    drawRider(toSX(state.riderX), toSY(state.riderY), mood);

    // Spray & golden flip sparks
    for (const p of state.particles) {
      const a = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.gold ? `rgba(255,226,140,${a})` : rgb(mood.snowTop, a * 0.9);
      ctx.beginPath(); ctx.arc(toSX(p.x), toSY(p.y), p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Subtle flowing speed wind ribbons (grow brighter during Flow)
    for (const wl of state.windLines) {
      wl.x -= (wl.spd + state.flow * 0.4) * 0.016;
      if (wl.x < -0.2) { wl.x = 1.15; wl.y = 0.14 + Math.random() * 0.65; }
      const wa = wl.a * (0.35 + state.flow * 1.1);
      ctx.strokeStyle = `rgba(255,248,236,${wa})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(wl.x * w, wl.y * h); ctx.lineTo(wl.x * w + wl.len, wl.y * h); ctx.stroke();
    }

    // Soft foreground drifting snow
    for (const f of state.snow) {
      f.x = (f.x + f.vx * 0.016 + 1) % 1;
      f.y = (f.y + f.vy * 0.016 + 1) % 1;
      ctx.fillStyle = `rgba(255,250,245,${f.a})`;
      ctx.beginPath(); ctx.arc(f.x * w, f.y * h, f.r, 0, Math.PI * 2); ctx.fill();
    }

    // Painted paper grain + gentle cinema vignette
    if (grainPattern) { ctx.fillStyle = grainPattern; ctx.fillRect(0, 0, w, h); }
    const vig = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(8,10,22,0.34)');
    ctx.fillStyle = vig; ctx.fillRect(0, 0, w, h);

    // Floating editorial serif messages (milestones & flips)
    state.popups.forEach((m, i) => {
      const y = h * 0.24 + i * 38 - m.age * 16;
      ctx.save();
      ctx.globalAlpha = m.life;
      ctx.textAlign = 'center';
      ctx.font = 'italic 400 26px Georgia, "Times New Roman", serif';
      ctx.fillStyle = m.warm ? '#fff3d6' : '#f4f8ff';
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14;
      ctx.fillText(m.text, w * 0.5, y);
      if (m.sub) {
        ctx.font = '600 11px "Segoe UI", Inter, sans-serif';
        ctx.fillStyle = 'rgba(255,232,188,0.88)';
        ctx.fillText(m.sub.toUpperCase(), w * 0.5, y + 18);
      }
      ctx.restore();
    });
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000 || 0.016));
    lastTs = ts;
    if (!paused) { step(dt); updateHud(); }
    render();
    rafId = requestAnimationFrame(loop);
  }

  function startGlide() {
    if (!canvas) initGlide();
    if (!canvas) return;
    resize();
    if (!running) {
      running = true; paused = false;
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    }
  }

  function stopGlide() {
    running = false; state.holding = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = null;
  }

  function initGlide() {
    canvas = $('glideCanvas');
    if (!canvas) return;
    ctx = canvas.getContext('2d');
    buildGrainPattern();
    seedWorld();
    resize();
    window.addEventListener('resize', () => { if (running) resize(); });

    canvas.addEventListener('pointerdown', e => {
      if (!running || e.target.closest('button')) return;
      state.holding = true; triggerJumpInput();
    });
    window.addEventListener('pointerup', () => { state.holding = false; });
    window.addEventListener('pointercancel', () => { state.holding = false; });

    document.addEventListener('keydown', e => {
      if (!running) return;
      if (e.target?.tagName === 'INPUT' || e.target?.tagName === 'TEXTAREA') return;
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) triggerJumpInput();
        state.holding = true;
      }
    });
    document.addEventListener('keyup', e => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') state.holding = false;
    });

    const moodBtn = $('glideMood');
    if (moodBtn) {
      moodBtn.textContent = MOODS[moodIdx].name;
      moodBtn.onclick = () => {
        moodIdx = (moodIdx + 1) % MOODS.length;
        moodBtn.textContent = MOODS[moodIdx].name;
        try { localStorage.setItem('axvolun-glide-mood', String(moodIdx)); } catch {}
        playChime(3, 0.055);
      };
    }
    const sndBtn = $('glideSound');
    if (sndBtn) {
      const syncSnd = () => {
        sndBtn.textContent = soundOn ? 'Chimes · On' : 'Chimes · Off';
        sndBtn.setAttribute('aria-pressed', String(soundOn));
        sndBtn.classList.toggle('active-toggle', soundOn);
      };
      syncSnd();
      sndBtn.onclick = () => { soundOn = !soundOn; try { localStorage.setItem('axvolun-glide-sound', soundOn ? '1' : '0'); } catch {} syncSnd(); if (soundOn) playChime(0, 0.06); };
    }
    if ($('glidePause')) $('glidePause').onclick = () => {
      paused = !paused;
      $('glidePause').textContent = paused ? 'Resume' : 'Pause';
    };
    const stage = $('glideStage');
    const exitFsBtn = $('glideExitFs');
    const fullBtn = $('glideFull');
    let pseudoFs = false;

    function applyFsState(on) {
      pseudoFs = !!on;
      if (stage) stage.classList.toggle('is-fullscreen', pseudoFs);
      if (exitFsBtn) exitFsBtn.hidden = !pseudoFs;
      if (fullBtn) fullBtn.textContent = pseudoFs ? 'Exit' : 'Fullscreen';
      document.documentElement.classList.toggle('glide-fs-open', pseudoFs);
      setTimeout(() => { if (running) resize(); }, 60);
      requestAnimationFrame(() => { if (running) resize(); });
    }
    function enterFullscreen() {
      if (!stage) return;
      applyFsState(true);
      try {
        const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
        if (req) Promise.resolve(req.call(stage)).catch(() => {});
      } catch {}
      try { screen.orientation?.lock?.('landscape')?.catch?.(() => {}); } catch {}
    }
    function exitFullscreen() {
      applyFsState(false);
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {});
        }
      } catch {}
      try { screen.orientation?.unlock?.(); } catch {}
    }
    if (fullBtn) fullBtn.onclick = () => (pseudoFs ? exitFullscreen() : enterFullscreen());
    if (exitFsBtn) exitFsBtn.onclick = e => { e.stopPropagation(); exitFullscreen(); };
    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && pseudoFs) applyFsState(false);
      else if (running) resize();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && pseudoFs) exitFullscreen();
    });
    window.addEventListener('orientationchange', () => {
      setTimeout(() => { if (running) resize(); }, 180);
    });
    updateHud();
  }

  window.startGlideGame = startGlide;
  window.stopGlideGame = stopGlide;
  window.isGlideRunning = () => running;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initGlide);
  else initGlide();
})();
