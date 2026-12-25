/* axvolun — Fliqlo-style matte-black flip clock screensaver with music controls & side songs */
(() => {
  let active = false;
  let use24h = false;
  let sideTab = 'queue';
  let sideOpen = true;
  let tickTimer = null;
  let idleTimer = null;
  let lastH = '';
  let lastM = '';
  let lastAmp = '';
  let lastSideKey = '';

  try {
    use24h = localStorage.getItem('axvolun-ss-24h') === '1';
    sideOpen = localStorage.getItem('axvolun-ss-side') !== '0';
  } catch {}

  function setFlipCard(id, value, force = false) {
    const card = $(id);
    if (!card) return;
    const top = card.querySelector('.flip-top span');
    const bottom = card.querySelector('.flip-bottom span');
    const flapFront = card.querySelector('.flip-flap-front span');
    const flapBack = card.querySelector('.flip-flap-back span');
    const prev = card.dataset.val || value;
    if (prev === value && !force) return;
    card.dataset.val = value;
    if (force || !card.classList.contains('flip-ready')) {
      top.textContent = bottom.textContent = flapFront.textContent = flapBack.textContent = value;
      card.classList.add('flip-ready');
      return;
    }
    flapFront.textContent = prev;
    bottom.textContent = prev;
    top.textContent = value;
    flapBack.textContent = value;
    card.classList.remove('is-flipping');
    void card.offsetWidth;
    card.classList.add('is-flipping');
    setTimeout(() => {
      bottom.textContent = value;
      flapFront.textContent = value;
      card.classList.remove('is-flipping');
    }, 620);
  }

  function updateClock(force = false) {
    const now = new Date();
    let h = now.getHours();
    const m = String(now.getMinutes()).padStart(2, '0');
    const amp = h >= 12 ? 'PM' : 'AM';
    if (!use24h) h = h % 12 || 12;
    const hStr = use24h ? String(h).padStart(2, '0') : String(h);
    if (hStr !== lastH || force) { setFlipCard('ssHour', hStr, force); lastH = hStr; }
    if (m !== lastM || force) { setFlipCard('ssMin', m, force); lastM = m; }
    const ampEl = $('ssAmp');
    if (ampEl && (amp !== lastAmp || force)) {
      ampEl.textContent = use24h ? '' : amp;
      ampEl.hidden = use24h;
      lastAmp = amp;
    }
    const dateEl = $('ssDate');
    if (dateEl) {
      dateEl.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
    }
  }

  function syncPlayer() {
    if (!active) return;
    const t = typeof queue !== 'undefined' && typeof index !== 'undefined' ? queue[index] : null;
    $('ssTitle').textContent = t ? cleanTitle(t.title) : 'Nothing playing';
    $('ssArtist').textContent = t ? (t.artist || 'Audio') : 'Pick a song from the side panel';
    const art = $('ssArt');
    if (t && t.art) {
      art.style.backgroundImage = 'url(' + JSON.stringify(t.art) + ')';
      art.classList.add('has-art');
    } else {
      art.style.backgroundImage = '';
      art.classList.remove('has-art');
    }
    const isPlaying = typeof playing !== 'undefined' && playing;
    const ssPlay = $('ssPlay');
    if (ssPlay && ssPlay.dataset.state !== String(isPlaying)) {
      ssPlay.dataset.state = String(isPlaying);
      ssPlay.innerHTML = icon(isPlaying ? 'pause' : 'play');
      ssPlay.setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
    }
    $('ssEq').classList.toggle('is-paused', !isPlaying);
    $('ssEq').hidden = !t;
    const d = typeof duration === 'function' ? (duration() || 0) : 0;
    const c = typeof currentTime === 'function' ? (currentTime() || 0) : 0;
    $('ssProg').style.width = (d > 0 ? Math.min(100, (c / d) * 100) : 0) + '%';
    $('ssTimeCur').textContent = format(c);
    $('ssTimeDur').textContent = format(d);
    renderSideSongs();
  }

  function renderSideSongs(force = false) {
    const list = $('ssSongList');
    if (!list) return;
    document.querySelectorAll('#screensaver [data-sstar]').forEach(b => b.classList.toggle('active', b.dataset.sstar === sideTab));
    let items = [];
    if (sideTab === 'queue') items = typeof queue !== 'undefined' ? queue : [];
    else if (sideTab === 'liked') items = typeof likedSongs !== 'undefined' ? likedSongs : [];
    else if (sideTab === 'recent') items = typeof recentSongs !== 'undefined' ? recentSongs : [];

    const cur = typeof queue !== 'undefined' && typeof index !== 'undefined' ? queue[index] : null;
    const curKey = cur ? trackKey(cur) : '';
    const isPlaying = typeof playing !== 'undefined' && playing;
    const sideKey = sideTab + '|' + curKey + '|' + items.slice(0, 40).map(trackKey).join(',');
    if (!force && sideKey === lastSideKey) {
      list.querySelectorAll('.eq-bars').forEach(eq => eq.classList.toggle('is-paused', !isPlaying));
      return;
    }
    lastSideKey = sideKey;
    list.replaceChildren();

    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'ss-empty';
      p.textContent = sideTab === 'queue' ? 'Queue is empty. Play a song or switch to Liked / Recent.'
        : sideTab === 'liked' ? 'No liked songs yet.' : 'No listening history yet.';
      list.append(p);
      return;
    }
    items.slice(0, 40).forEach((t, i) => {
      const isCur = cur && curKey === trackKey(t);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ss-song' + (isCur ? ' is-current' : '');
      if (t.art) {
        const img = document.createElement('img');
        img.src = t.art;
        img.alt = '';
        btn.append(img);
      } else {
        const ph = document.createElement('span');
        ph.className = 'ss-ph';
        ph.textContent = '♫';
        btn.append(ph);
      }
      const copy = document.createElement('span');
      copy.className = 'ss-song-copy';
      const title = document.createElement('strong');
      title.textContent = cleanTitle(t.title);
      const artist = document.createElement('small');
      artist.textContent = t.artist || 'Audio';
      copy.append(title, artist);
      btn.append(copy);
      if (isCur) {
        const eq = document.createElement('span');
        eq.className = 'eq-bars' + (isPlaying ? '' : ' is-paused');
        eq.innerHTML = '<i></i><i></i><i></i>';
        btn.append(eq);
      } else if (t.seconds > 0) {
        const dur = document.createElement('span');
        dur.className = 'ss-song-dur';
        dur.textContent = format(t.seconds);
        btn.append(dur);
      }
      btn.onclick = () => {
        if (sideTab === 'queue') loadTrack(i);
        else setQueueAndPlay(items, i);
        syncPlayer();
      };
      list.append(btn);
    });
  }

  function resetIdle() {
    const el = $('screensaver');
    if (!el) return;
    el.classList.remove('is-idle');
    clearTimeout(idleTimer);
    if (active) idleTimer = setTimeout(() => el.classList.add('is-idle'), 4500);
  }

  function openScreensaver(wantFullscreen = false) {
    const el = $('screensaver');
    if (!el) return;
    active = true;
    el.hidden = false;
    el.classList.toggle('hide-side', !sideOpen);
    $('ssSideToggle').textContent = sideOpen ? 'Hide songs' : 'Songs';
    $('ssFmtToggle').textContent = use24h ? '24H' : '12H';
    updateClock(true);
    syncPlayer();
    clearInterval(tickTimer);
    tickTimer = setInterval(() => { updateClock(false); syncPlayer(); }, 500);
    resetIdle();
    if (wantFullscreen && el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }
  }

  function closeScreensaver() {
    const el = $('screensaver');
    if (!el) return;
    active = false;
    el.hidden = true;
    clearInterval(tickTimer);
    clearTimeout(idleTimer);
    if (document.fullscreenElement === el) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function initScreensaver() {
    const el = $('screensaver');
    if (!el) return;
    $('ssPrev').innerHTML = icon('prev');
    $('ssPlay').innerHTML = icon('play');
    $('ssNext').innerHTML = icon('next');
    $('ssPrev').onclick = () => { prevTrack(); syncPlayer(); };
    $('ssPlay').onclick = () => {
      if (typeof togglePlayPause === 'function') togglePlayPause();
      else playing ? pause() : start();
      syncPlayer();
    };
    $('ssNext').onclick = () => { move(1); syncPlayer(); };
    const ssBar = el.querySelector('.ss-bar');
    if (ssBar) {
      ssBar.onclick = e => {
        const d = typeof duration === 'function' ? (duration() || 0) : 0;
        if (d <= 0) return;
        const r = ssBar.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
        if (typeof seekTo === 'function') seekTo(d * frac);
        syncPlayer();
      };
    }
    $('ssExit').onclick = closeScreensaver;
    $('ssFull').onclick = () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else el.requestFullscreen?.().catch(() => {});
    };
    $('ssFmtToggle').onclick = () => {
      use24h = !use24h;
      try { localStorage.setItem('axvolun-ss-24h', use24h ? '1' : '0'); } catch {}
      $('ssFmtToggle').textContent = use24h ? '24H' : '12H';
      updateClock(true);
    };
    $('ssSideToggle').onclick = () => {
      sideOpen = !sideOpen;
      try { localStorage.setItem('axvolun-ss-side', sideOpen ? '1' : '0'); } catch {}
      el.classList.toggle('hide-side', !sideOpen);
      $('ssSideToggle').textContent = sideOpen ? 'Hide songs' : 'Songs';
    };
    $('ssGlideBtn').onclick = () => {
      closeScreensaver();
      if (window.showMusicView) window.showMusicView('glide');
    };
    document.querySelectorAll('#screensaver [data-sstar]').forEach(b => {
      b.onclick = () => { sideTab = b.dataset.sstar; renderSideSongs(true); };
    });
    el.addEventListener('pointermove', resetIdle);
    el.addEventListener('pointerdown', resetIdle);
    document.addEventListener('keydown', e => {
      if (!active) return;
      resetIdle();
      if (e.key === 'Escape') closeScreensaver();
    });
    if ($('screensaverToggle')) $('screensaverToggle').onclick = () => openScreensaver(false);
    if ($('screensaverNav')) $('screensaverNav').onclick = () => openScreensaver(false);

    // Check URL query param (?mode=screensaver) used by Windows Electron --screensaver
    if (new URLSearchParams(location.search).get('mode') === 'screensaver') {
      setTimeout(() => openScreensaver(false), 120);
    }
  }

  window.openAxvolunScreensaver = openScreensaver;
  window.closeAxvolunScreensaver = closeScreensaver;
  window.isScreensaverOpen = () => active;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initScreensaver);
  else initScreensaver();
})();
