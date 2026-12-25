(() => {
  'use strict';

  // ---------- constants ----------
  const TRACK = 3;            // track half-width (world units)
  const CAM_H = 2.3;          // camera height
  const CAM_D = 5.2;          // camera distance behind the player
  const NEAR = -CAM_D + 0.7;  // nearest z we draw
  const FAR = 130;            // spawn / draw distance
  const PW = 0.8, PH = 1.0;   // player size at full scale
  const SMALL = 0.45;         // scale while shrunk
  const STEP = 1 / 120;       // fixed physics step
  const MAX_SPEED = 30;       // top running speed
  const BUMP_SPEED = 8;       // below this, walking into something only stops you
  const MAX_LEAD = 60;        // furthest you can get ahead of the dark
  const LEVEL_LEN = 700;      // distance per level

  // Each level has its own look and its own music; both blend into the next.
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const THEMES = [
    { name: 'Dusk', pal: { sky0: '#1b1440', sky1: '#5b2a6e', sky2: '#f0895a', sun: '#ffd27a', hillA: '#4a2a66', hillB: '#2f1d52', g0: '#2a1a4a', g1: '#120d2b', track: '#2a2350', band: '#342c63', rail: '#8f7dff', fog: '#f0895a' } },
    { name: 'Neon Night', pal: { sky0: '#05010f', sky1: '#1a0b3d', sky2: '#3b1a7a', sun: '#ff4fd8', hillA: '#1b1050', hillB: '#100a30', g0: '#0d0828', g1: '#050312', track: '#14103a', band: '#1e1856', rail: '#00e5ff', fog: '#3b1a7a' } },
    { name: 'Ember', pal: { sky0: '#1a0505', sky1: '#5a1410', sky2: '#ff7a2a', sun: '#ffe08a', hillA: '#4a1512', hillB: '#2e0c0c', g0: '#2a0d0d', g1: '#120505', track: '#2a1414', band: '#381b1b', rail: '#ff9b54', fog: '#ff7a2a' } },
    { name: 'Glacier', pal: { sky0: '#0a1a3a', sky1: '#2b5c9e', sky2: '#bfe6ff', sun: '#ffffff', hillA: '#2a4f86', hillB: '#1b3663', g0: '#16284d', g1: '#0a1430', track: '#1a2d55', band: '#233a6b', rail: '#bfe6ff', fog: '#bfe6ff' } },
    { name: 'Dawn', pal: { sky0: '#2a1a4a', sky1: '#c85a7c', sky2: '#ffd9a0', sun: '#fff3c4', hillA: '#7a3d6e', hillB: '#4f2a5a', g0: '#3a2350', g1: '#1c1230', track: '#33254f', band: '#40305f', rail: '#ffc9de', fog: '#ffd9a0' } },
  ];
  for (const t of THEMES) for (const k in t.pal) t.pal[k] = hex(t.pal[k]);

  const COL = {
    wall:   { front: '#2fc9b4', top: '#7be6d6', side: '#1c8f80' },
    hurdle: { front: '#ffb347', top: '#ffd596', side: '#c47f1e' },
    beam:   { front: '#ff5fa2', top: '#ff9cc6', side: '#b93a70' },
    post:   { front: '#8a3a66', top: '#b05585', side: '#5e2545' },
  };

  // ---------- dom ----------
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const elScore = document.getElementById('score');
  const elBest = document.getElementById('best');
  const elOverlay = document.getElementById('overlay');
  const elTitle = document.getElementById('title');
  const elSub = document.getElementById('subtitle');
  const elStart = document.getElementById('start');
  const elLead = document.getElementById('lead');
  const elLevel = document.getElementById('level');
  const elBanner = document.getElementById('banner');

  // ---------- helpers ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a, b) => a + Math.random() * (b - a);

  function weighted(opts) {
    let total = 0;
    for (const o of opts) total += o[1];
    let r = Math.random() * total;
    for (const o of opts) { r -= o[1]; if (r <= 0) return o[0]; }
    return opts[0][0];
  }

  function loadBest() {
    try { return +localStorage.getItem('inertia-runner-best') || 0; } catch (e) { return 0; }
  }
  function saveBest(v) {
    try { localStorage.setItem('inertia-runner-best', String(v)); } catch (e) { /* storage unavailable */ }
  }

  // ---------- audio ----------
  let ac = null, muted = false;
  function audio() {
    if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    try {
      const t = audio().currentTime;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
      g.gain.setValueAtTime(vol || 0.07, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + dur);
    } catch (e) { /* audio unavailable */ }
  }

  // ---------- music ----------
  // A generated techno loop: nothing is loaded, every hit is synthesised and scheduled
  // a moment ahead. Layers come in as you run faster.
  const N = null;
  // bass / arp: one entry per 16th note, in semitones above the bar's root (N = rest)
  const TRACKS = [
    { bpm: 126, root: 110.0, roots: [0, 0, -4, -2], bassWave: 'sawtooth', leadWave: 'square', q: 7, gate: 0.8,
      bass: [N, 0, 0, 12, N, 0, 0, 0, N, 0, 0, 12, N, 0, 0, 0],
      arp: [0, 7, 12, 3, 7, 15, 12, 7, 0, 7, 10, 3, 7, 12, 10, 7] },
    { bpm: 128, root: 92.5, roots: [0, 0, 0, 3], bassWave: 'sawtooth', leadWave: 'sawtooth', q: 14, gate: 0.6,
      bass: [0, N, 12, 0, N, 0, N, 10, 0, N, 12, 0, N, 3, N, 7],
      arp: [12, N, 12, 15, N, 12, 19, N, 12, N, 15, 12, N, 22, 19, N] },
    { bpm: 130, root: 98.0, roots: [0, -2, -4, -2], bassWave: 'square', leadWave: 'triangle', q: 4, gate: 1.6,
      bass: [N, N, 0, N, N, N, 0, 0, N, N, 0, N, N, N, 0, 12],
      arp: [0, N, N, 7, N, N, 3, N, 0, N, N, 7, N, 10, N, N] },
    { bpm: 132, root: 82.4, roots: [0, 0, 1, 0], bassWave: 'sawtooth', leadWave: 'square', q: 10, gate: 0.5,
      bass: [N, 0, 12, 0, N, 0, 12, 0, N, 0, 12, 0, N, 0, 12, 12],
      arp: [0, 12, 0, 12, 3, 15, 3, 15, 7, 19, 7, 19, 10, 22, 10, 22] },
    { bpm: 134, root: 116.5, roots: [0, 5, -3, -5], bassWave: 'sawtooth', leadWave: 'triangle', q: 5, gate: 0.9,
      bass: [N, 0, 0, 7, N, 0, 12, 0, N, 0, 0, 7, N, 12, 0, 7],
      arp: [0, 4, 7, 12, 16, 12, 7, 4, 0, 4, 7, 12, 19, 16, 12, 7] },
  ];
  let musicBus = null, noiseBuf = null, nextStep = 0, stepIdx = 0, intensity = 0;
  let curTrack = 0, wantTrack = 0, fill = false;

  function initMusic() {
    try {
      const a = audio();
      if (musicBus) return;
      const comp = a.createDynamicsCompressor();
      musicBus = a.createGain();
      musicBus.gain.value = muted ? 0 : 0.8;
      musicBus.connect(comp); comp.connect(a.destination);
      noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate), a.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    } catch (e) { musicBus = null; }
  }
  function noiseHit(t, type, freq, vol, dur) {
    const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf;
    flt.type = type; flt.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(musicBus);
    src.start(t); src.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(260, t);
    o.frequency.exponentialRampToValueAtTime(55, t + 0.14);
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.32);
    noiseHit(t, 'bandpass', 2500, 0.25, 0.02);   // click, so the kick reads on small speakers
  }
  function synth(t, freq, type, vol, dur, cutoff, q) {
    const o = ac.createOscillator(), flt = ac.createBiquadFilter(), g = ac.createGain();
    o.type = type; o.frequency.value = freq;
    flt.type = 'lowpass'; flt.Q.value = q;
    flt.frequency.setValueAtTime(cutoff, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(flt); flt.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.02);
  }
  // Schedules one 16th note and returns its length. A new track never cuts in mid-bar:
  // the current one plays a one-bar fill (snare roll, dropped kick) and the next lands on the downbeat.
  function scheduleStep(t) {
    const s = stepIdx % 16;
    if (s === 0) {
      if (fill) { curTrack = wantTrack; fill = false; stepIdx = 0; noiseHit(t, 'highpass', 5000, 0.3, 0.9); }
      else if (wantTrack !== curTrack) fill = true;
    }
    const T = TRACKS[curTrack], x = intensity, stepT = 60 / T.bpm / 4;
    const root = T.root * Math.pow(2, T.roots[Math.floor(stepIdx / 16) % 4] / 12);
    if (s % 4 === 0 && !(fill && s === 12)) kick(t);
    if (s % 4 === 2) noiseHit(t, 'highpass', 7000, 0.14, 0.05);                        // off-beat hat
    if (x > 0.55 && s % 2 === 1) noiseHit(t, 'highpass', 9000, 0.04, 0.03);            // 16th hats
    if (x > 0.25 && (s === 4 || s === 12)) noiseHit(t, 'bandpass', 1600, 0.22, 0.14);  // clap
    const b = T.bass[s], a = T.arp[s];
    if (b !== N) synth(t, root * Math.pow(2, b / 12), T.bassWave, 0.26, stepT * 0.9, 900 + 2600 * x, T.q);
    if (a !== N && x > 0.3) synth(t, root * 4 * Math.pow(2, a / 12), T.leadWave, 0.06, stepT * T.gate, 1200 + 3000 * x, T.q);
    if (fill && s >= 8) {
      noiseHit(t, 'bandpass', 1800 + (s - 8) * 250, 0.1 + (s - 8) * 0.02, 0.06);
      if (s >= 12) noiseHit(t + stepT / 2, 'bandpass', 1800 + (s - 8) * 250, 0.12, 0.05);
    }
    stepIdx++;
    return stepT;
  }
  function musicTick() {
    if (!musicBus || S.mode !== 'play' || S.paused) return;
    try {
      intensity += (S.speed / MAX_SPEED - intensity) * 0.05;
      const now = ac.currentTime;
      if (nextStep < now) nextStep = now + 0.03;
      while (nextStep < now + 0.15) nextStep += scheduleStep(nextStep);
    } catch (e) { /* audio unavailable */ }
  }

  // ---------- view ----------
  let W = 0, H = 0, f = 0, horizon = 0, cx = 0, skyGrad = null, groundGrad = null, fogGrad = null;
  let camD = CAM_D, near = NEAR, fK = 1;   // camera pulls in and widens with speed

  // palette: blends from one theme to the next over a few seconds
  let palFrom = THEMES[0].pal, palTo = THEMES[0].pal, palT = 1, palDirty = true;
  const C = {};
  let P = null;
  function currentPal() {
    const o = {};
    for (const k in palTo) o[k] = palTo[k].map((v, j) => lerp(palFrom[k][j], v, palT));
    return o;
  }
  function setTheme(i, instant) {
    const to = THEMES[i % THEMES.length].pal;
    palFrom = instant ? to : currentPal();
    palTo = to; palT = instant ? 1 : 0; palDirty = true;
  }
  function refreshPalette() {
    const p = currentPal();
    P = p;
    for (const k in p) C[k] = 'rgb(' + p[k].map(Math.round).join(',') + ')';
    C.prop = 'rgb(' + p.hillB.map((v, j) => Math.round(lerp(v, p.rail[j], 0.16))).join(',') + ')';
    skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, C.sky0); skyGrad.addColorStop(0.6, C.sky1); skyGrad.addColorStop(1, C.sky2);
    groundGrad = ctx.createLinearGradient(0, horizon, 0, H);
    groundGrad.addColorStop(0, C.g0); groundGrad.addColorStop(1, C.g1);
    const fog = p.fog.map(Math.round).join(',');
    fogGrad = ctx.createLinearGradient(0, horizon, 0, horizon + H * 0.1);
    fogGrad.addColorStop(0, 'rgba(' + fog + ',0.55)'); fogGrad.addColorStop(1, 'rgba(' + fog + ',0)');
    palDirty = false;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    f = Math.min(H * 0.9, W * 0.75);
    horizon = clamp(H * 0.74 - CAM_H * f / CAM_D, H * 0.3, H * 0.48);
    cx = W / 2;
    palDirty = true;
  }

  // ---------- state ----------
  const S = {
    mode: 'menu',          // menu | play | dead
    paused: false,
    t: 0, dist: 0, speed: 0, bonus: 0, best: loadBest(), lead: MAX_LEAD, chaseSp: 0, level: 0, sv: 0,
    px: 0, vx: 0, py: 0, vy: 0, scale: 1, grounded: true, squash: 0, jumpBuf: 0,
    camX: 0, shake: 0, deadT: 0,
    boxes: [], sparks: [], parts: [], pops: [], closeT: 0,
    face: 'neutral', faceT: 2, blinkT: 3, side: 1,
    nextRow: 40, lastGap: 0, lastType: '', rows: 0,
  };
  let freeRun = true;   // sightseeing: no obstacles and no dark. Toggle with O.
  const inp = { left: false, right: false, shrink: false, run: false, brake: false };
  let shownScore = -1, shownLead = -1;

  function reset() {
    S.t = 0; S.dist = 0; S.bonus = 0; S.speed = 0; S.lead = 30; S.chaseSp = 0; S.level = 0; S.sv = 0;
    setTheme(0, true); showLevel();
    pathOff = rand(0, 2000);   // a different stretch of the route each run
    S.px = 0; S.vx = 0; S.py = 0; S.vy = 0; S.scale = 1; S.grounded = true; S.squash = 0; S.jumpBuf = 0;
    S.shake = 0; S.deadT = 0;
    S.boxes.length = 0; S.sparks.length = 0; S.parts.length = 0; S.pops.length = 0; S.closeT = 0;
    S.nextRow = 45; S.lastGap = 0; S.lastType = ''; S.rows = 0;
  }

  function showLevel() {
    elLevel.textContent = 'Level ' + (S.level + 1) + ' · ' + THEMES[S.level % THEMES.length].name;
  }
  function banner(text) {
    elBanner.textContent = text;
    elBanner.classList.remove('show');
    void elBanner.offsetWidth;   // restart the animation
    elBanner.classList.add('show');
  }

  function start() {
    reset();
    S.mode = 'play'; S.paused = false;
    initMusic(); stepIdx = 0; nextStep = 0; intensity = 0; curTrack = wantTrack = 0; fill = false;
    banner('Level 1 · ' + THEMES[0].name);
    elOverlay.classList.add('hidden');
    tone(440, 0.12, 'triangle', 0.06, 220);
  }

  function die(reason) {
    S.mode = 'dead'; S.deadT = 0; S.shake = 0.5;
    const h = PH * S.scale;
    for (let i = 0; i < 46; i++) {
      S.parts.push({
        x: S.px + rand(-0.3, 0.3), y: S.py + rand(0, h), z: rand(-0.2, 0.2),
        vx: S.vx * 0.4 + rand(-4, 4), vy: rand(1, 8), vz: rand(2, 12),
        life: rand(0.6, 1.4), col: i % 3 ? '#f6f1ff' : '#ffd27a',
      });
    }
    tone(180, 0.45, 'sawtooth', 0.09, -140);
    const score = currentScore();
    const isBest = score > S.best;
    if (isBest) { S.best = score; saveBest(score); }
    elTitle.textContent = isBest ? 'New best!' : reason === 'caught' ? 'Caught' : 'Crashed';
    elSub.textContent = (reason === 'caught' ? 'The dark caught up. ' : '') + 'Level ' + (S.level + 1) + ' · Score ' + score + (isBest ? '' : ' · Best ' + S.best);
    elStart.textContent = 'Run again';
  }

  const currentScore = () => Math.floor(S.dist / 2) + S.bonus;

  // ---------- spawning ----------
  function addBox(x0, x1, y0, y1, z, d, kind, deco) {
    S.boxes.push({ x0, x1, y0, y1, z, d, kind, deco: !!deco });
  }
  function addSparks(x, y, z, n, dz) {
    for (let i = 0; i < n; i++) S.sparks.push({ x, y, z: z + i * dz, ph: Math.random() * 6 });
  }
  function wallWithGap(z, gc, gw) {
    const a = gc - gw / 2, b = gc + gw / 2;
    if (a > -TRACK + 0.05) addBox(-TRACK, a, 0, 2.4, z, 0.6, 'wall');
    if (b < TRACK - 0.05) addBox(b, TRACK, 0, 2.4, z, 0.6, 'wall');
  }
  // Keeps consecutive openings within sideways reach of each other.
  function pickGap(gw) {
    const lim = TRACK - gw / 2;
    const g = clamp(S.lastGap + rand(-3.2, 3.2), -lim, lim);
    S.lastGap = g;
    return g;
  }
  function posts(z) {
    addBox(-TRACK - 0.3, -TRACK, 0, 1.5, z, 0.5, 'post', true);
    addBox(TRACK, TRACK + 0.3, 0, 1.5, z, 0.5, 'post', true);
  }

  function spawnRow(z) {
    const d = clamp(S.dist / 3200, 0, 1);
    S.rows++;
    const opts = [['gate', 3], ['hurdle', 3]];
    if (S.rows > 3) opts.push(['beam', 3], ['pillar', 2], ['blocks', 2]);
    if (d > 0.12) opts.push(['split', 2]);
    if (d > 0.25) opts.push(['slot', 2]);
    if (d > 0.4) opts.push(['gatehurdle', 2]);
    let type = weighted(opts);
    if (type === S.lastType) type = weighted(opts);
    S.lastType = type;
    const bonus = Math.random() < 0.55;

    if (type === 'gate') {
      const gw = lerp(2.1, 1.5, d), gc = pickGap(gw);
      wallWithGap(z, gc, gw);
      if (bonus) addSparks(gc, 0.5, z - 3, 3, 3);
    } else if (type === 'hurdle') {
      addBox(-TRACK, TRACK, 0, 0.55, z, 0.5, 'hurdle');
      if (bonus) addSparks(rand(-2, 2), 1.25, z - 1.5, 3, 1.6);
    } else if (type === 'beam') {
      addBox(-TRACK, TRACK, 0.62, 1.5, z, 0.5, 'beam');
      posts(z);
      if (bonus) addSparks(rand(-2, 2), 0.25, z - 2, 3, 2.2);
    } else if (type === 'pillar') {
      const w = rand(1.4, 2.4);
      const x = clamp(S.lastGap + rand(-0.8, 0.8), -TRACK + w / 2, TRACK - w / 2);
      addBox(x - w / 2, x + w / 2, 0, 2.4, z, 0.6, 'wall');
      const leftRoom = x - w / 2 + TRACK, rightRoom = TRACK - (x + w / 2);
      S.lastGap = leftRoom > rightRoom ? -TRACK + leftRoom / 2 : TRACK - rightRoom / 2;
      if (bonus) addSparks(S.lastGap, 0.5, z - 3, 3, 3);
    } else if (type === 'blocks') {
      const n = d > 0.5 ? 3 : 2;
      for (let i = 0; i < n; i++) {
        const x = rand(-TRACK + 0.55, TRACK - 0.55);
        addBox(x - 0.55, x + 0.55, 0, 0.55, z + i * rand(1.5, 3), 0.9, 'hurdle');
      }
    } else if (type === 'split') {
      const beamLeft = Math.random() < 0.5;
      const bx0 = beamLeft ? -TRACK : 0, hx0 = beamLeft ? 0 : -TRACK;
      addBox(bx0, bx0 + TRACK, 0.62, 1.5, z, 0.5, 'beam');
      addBox(hx0, hx0 + TRACK, 0, 0.55, z, 0.5, 'hurdle');
      posts(z);
    } else if (type === 'slot') {
      const gw = 1.5, gc = pickGap(gw);
      wallWithGap(z, gc, gw);
      addBox(gc - gw / 2, gc + gw / 2, 0.62, 1.5, z, 0.6, 'beam');
      if (bonus) addSparks(gc, 0.25, z - 3, 3, 3);
    } else {
      const gw = 2.1, gc = pickGap(gw);
      wallWithGap(z, gc, gw);
      addBox(gc - gw / 2, gc + gw / 2, 0, 0.55, z, 0.6, 'hurdle');
      if (bonus) addSparks(gc, 1.25, z - 1.5, 3, 1.6);
    }
    // Rows are spaced for the pace the run demands, not the pace you happen to be at.
    return lerp(1.15, 0.72, d) * lerp(16, 28, d) + rand(0, 4);
  }

  // ---------- simulation ----------
  function pressJump() { S.jumpBuf = 0.12; }

  function step(dt) {
    S.t += dt;
    if (S.shake > 0) S.shake = Math.max(0, S.shake - dt);

    // particles always run, so the crash burst plays out
    for (let i = S.parts.length - 1; i >= 0; i--) {
      const p = S.parts[i];
      p.life -= dt;
      if (p.life <= 0) { S.parts.splice(i, 1); continue; }
      p.vy -= 20 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0) { p.y = 0; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
    }

    for (let i = S.pops.length - 1; i >= 0; i--) {
      S.pops[i].life -= dt;
      if (S.pops[i].life <= 0) S.pops.splice(i, 1);
    }

    if (S.mode === 'dead') { S.deadT += dt; return; }

    // face: a new random expression every couple of seconds, and the odd blink
    S.faceT -= dt;
    if (S.faceT <= 0) {
      let next = S.face;
      while (next === S.face) next = FACE_NAMES[Math.floor(Math.random() * FACE_NAMES.length)];
      S.face = next; S.faceT = rand(1.2, 3.5); S.side = Math.random() < 0.5 ? -1 : 1;
    }
    S.blinkT -= dt;
    if (S.blinkT < -0.12) S.blinkT = rand(1.5, 4.5);

    const playing = S.mode === 'play';

    // forward: hold to build speed, let go to coast, brake to slow sooner (never instantly)
    const grip = S.grounded ? 1 : 0.2;
    if (inp.brake) S.speed -= (S.speed * 1.6 + 6) * grip * dt;
    else if (inp.run) S.speed += (11 * (1 - S.speed / MAX_SPEED) + 2) * grip * dt;
    else S.speed -= (S.speed * 0.45 + 1.5) * grip * dt;
    S.speed -= 25 * slope(S.dist + pathOff) * grip * dt;   // climbs cost speed, descents give it back
    S.speed = clamp(S.speed, 0, MAX_SPEED);
    S.sv += (S.speed / MAX_SPEED - S.sv) * Math.min(1, dt * 3);
    if (palT < 1) { palT = Math.min(1, palT + dt / 3.5); palDirty = true; }

    // size: small is light, so it steers harder and falls faster
    S.scale += ((inp.shrink ? SMALL : 1) - S.scale) * Math.min(1, dt * 14);
    const agile = 1 + (1 - S.scale) * 0.9;

    // sideways inertia: thrust plus drag, little control in the air
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let acc = 26 * agile, drag = dir ? 2.2 : 3.0;
    if (!S.grounded) { acc *= 0.35; drag = 0.5; }
    S.vx += dir * acc * dt;
    S.vx -= curvature(S.dist + pathOff) * S.speed * S.speed * 1.3 * dt;   // bends throw you outward
    S.vx -= S.vx * drag * dt;
    S.px += S.vx * dt;
    const lim = TRACK - PW * S.scale / 2;
    if (Math.abs(S.px) > lim) {
      const side = Math.sign(S.px);
      S.px = side * lim;
      if (S.vx * side > 0) {
        if (Math.abs(S.vx) > 3) { S.shake = Math.max(S.shake, 0.12); tone(140, 0.08, 'square', 0.04); }
        S.vx *= -0.5;
      }
    }

    // jump
    S.jumpBuf -= dt;
    if (S.grounded && S.jumpBuf > 0) {
      S.vy = 7.6; S.grounded = false; S.jumpBuf = 0;
      tone(520, 0.14, 'triangle', 0.06, 300);
    }
    if (!S.grounded) {
      S.vy -= (22 + (inp.shrink ? 26 : 0)) * dt;
      S.py += S.vy * dt;
      if (S.py <= 0) {
        S.squash = clamp(-S.vy / 14, 0.2, 0.8);
        S.py = 0; S.vy = 0; S.grounded = true;
        for (let i = 0; i < 6; i++) {
          S.parts.push({ x: S.px + rand(-0.3, 0.3), y: 0.05, z: 0, vx: rand(-2, 2), vy: rand(1, 3), vz: rand(-1, 3), life: rand(0.2, 0.45), col: '#8f7dff' });
        }
      }
    }
    S.squash += (0 - S.squash) * Math.min(1, dt * 10);
    S.camX += (S.px * 0.65 - S.camX) * Math.min(1, dt * 6);

    // slightly forgiving hitbox
    const hw = PW * S.scale * 0.43, top = S.py + PH * S.scale * 0.92, bot = S.py + 0.03;
    const hitsXY = (b) => b.x0 < S.px + hw && b.x1 > S.px - hw && b.y0 < top && b.y1 > bot;

    // a slow walk into something just stops you; hitting it at speed is a crash
    let dz = S.speed * dt;
    if (S.speed < BUMP_SPEED) {
      for (const b of S.boxes) {
        if (b.deco || b.z < 0.35 || b.z - 0.35 >= dz || !hitsXY(b)) continue;
        dz = Math.max(0, b.z - 0.351);
        if (S.speed > 1.5) { S.squash = 0.3; tone(120, 0.08, 'square', 0.04); }
        S.speed = 0;
      }
    }
    S.dist += dz;

    if (!playing) return;

    // the dark behind you keeps coming, a little faster all the time
    // a new level: new look, new music, and a little breathing room
    const lvl = Math.floor(S.dist / LEVEL_LEN);
    if (lvl !== S.level) {
      S.level = lvl;
      setTheme(lvl, false); showLevel();
      wantTrack = lvl % TRACKS.length;
      S.lead = Math.min(MAX_LEAD, S.lead + 12);
      banner('Level ' + (lvl + 1) + ' · ' + THEMES[lvl % THEMES.length].name);
      tone(660, 0.25, 'triangle', 0.06, 660);
    }
    S.chaseSp = Math.min(23, 7 + 2.8 * S.dist / LEVEL_LEN);
    if (freeRun) S.lead = MAX_LEAD;
    else S.lead = Math.min(MAX_LEAD, S.lead + (S.speed - S.chaseSp) * dt);
    if (S.lead <= 0) { die('caught'); return; }

    // world scroll
    for (let i = S.boxes.length - 1; i >= 0; i--) {
      const b = S.boxes[i];
      const wasAhead = b.z + b.d >= -0.35;
      b.z -= dz;
      // close call: the obstacle has just gone by, at speed, with almost no room to spare
      if (wasAhead && b.z + b.d < -0.35 && !b.deco && S.speed >= BUMP_SPEED && S.t - S.closeT > 0.3) {
        const gapX = Math.max(b.x0 - (S.px + hw), (S.px - hw) - b.x1);
        const level = b.y0 < top && b.y1 > bot;
        const over = gapX < 0 && bot >= b.y1 && bot - b.y1 < 0.3;
        if ((level && gapX >= 0 && gapX < 0.3) || over) {
          S.closeT = S.t; S.bonus += 15;
          S.pops.push({ text: 'Close! +15', life: 0.9 });
          tone(1200, 0.08, 'triangle', 0.05, 600);
        }
      }
      if (b.z + b.d < NEAR - 1) S.boxes.splice(i, 1);
    }
    S.nextRow -= dz;
    if (freeRun) S.nextRow = Math.max(S.nextRow, 60);
    else while (S.nextRow < FAR) S.nextRow += spawnRow(S.nextRow);

    for (const b of S.boxes) {
      if (b.deco || b.z > 0.35 || b.z + b.d < -0.35) continue;
      if (hitsXY(b)) { die('crash'); return; }
    }

    const midY = S.py + PH * S.scale / 2;
    for (let i = S.sparks.length - 1; i >= 0; i--) {
      const s = S.sparks[i];
      s.z -= dz;
      if (s.z < NEAR) { S.sparks.splice(i, 1); continue; }
      if (Math.abs(s.z) < 0.6 && Math.abs(s.x - S.px) < 0.65 && Math.abs(s.y - midY) < 0.8) {
        S.sparks.splice(i, 1);
        S.bonus += 25;
        tone(880, 0.1, 'sine', 0.05, 500);
        for (let k = 0; k < 5; k++) {
          S.parts.push({ x: s.x, y: s.y, z: 0, vx: rand(-3, 3), vy: rand(1, 5), vz: rand(0, 4), life: 0.35, col: '#ffe66b' });
        }
      }
    }
  }

  // ---------- rendering ----------
  // ---------- path ----------
  // The route's centre line, sideways (X) and in height (Y), as smooth functions of distance.
  // Everything else stays in track coordinates; only the projection bends.
  let pathOff = 0, pX0 = 0, pX1 = 0, pY0 = 0, pY1 = 0;
  const pathX = (d) => 40 * Math.sin(d / 95) * Math.sin(d / 310 + 1) + 6 * Math.sin(d / 47 + 2);
  const pathY = (d) => 4 * Math.sin(d / 85 + 1) * Math.sin(d / 260) + 0.8 * Math.sin(d / 37);
  const curvature = (d) => pathX(d + 1) - 2 * pathX(d) + pathX(d - 1);
  const slope = (d) => pathY(d + 0.5) - pathY(d - 0.5);
  // The camera looks along the route where the player stands, so the track ahead swings and rises
  // relative to that heading.
  function aimCamera() {
    const d = S.dist + pathOff;
    pX0 = pathX(d); pX1 = pathX(d + 0.5) - pathX(d - 0.5);
    pY0 = pathY(d); pY1 = slope(d);
  }

  let shX = 0, shY = 0;
  function proj(x, y, z) {
    const s = f * fK / (z + camD), d = S.dist + pathOff + z;
    const ox = pathX(d) - pX0 - pX1 * z, oy = pathY(d) - pY0 - pY1 * z;
    return { x: cx + (x + ox - S.camX) * s + shX, y: horizon + (CAM_H - y - oy) * s + shY, s };
  }
  function quad(a, b, c, d, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function hills(base, amp, seed, col, par) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, horizon + 2);
    for (let x = 0; x <= W + 20; x += 20) {
      const u = (x + S.camX * par + pX1 * f) * 0.004 + seed;   // pans as the route turns
      ctx.lineTo(x, horizon - base - amp * (0.5 + 0.5 * Math.sin(u * 1.7) * Math.cos(u * 0.61 + seed) + 0.25 * Math.sin(u * 4.3)));
    }
    ctx.lineTo(W + 20, horizon + 2);
    ctx.fill();
  }

  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function poly(pts, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fill();
  }

  // Scenery is placed by a hash of its slot along the route, so each piece stays put in the world:
  // it rises out of the haze, grows, and slides past. Collected into the depth-sorted draw list.
  function collectScenery(list) {
    const RS = 45, rb = Math.floor(S.dist / RS);          // ridges out on the plain
    for (let k = rb + 9; k >= rb; k--) {
      for (const side of [-1, 1]) {
        const id = k * 2 + (side > 0 ? 1 : 0);
        if (hash(id * 1.7 + 5) < 0.25) continue;
        const z = k * RS - S.dist + hash(id + 9) * RS * 0.6;
        if (z < near + 2) continue;
        const x = side * (22 + hash(id + 3) * 26), w = 16 + hash(id + 4) * 18;
        list.push({ z, ridge: true, x, w, h: 6 + hash(id + 7) * 10, peak: x + (hash(id + 11) - 0.5) * w * 0.4 });
      }
    }
    const PS = 7, pb = Math.floor(S.dist / PS);           // spires, rocks and beacons by the track
    for (let k = pb + Math.ceil(FAR / PS); k >= pb - 1; k--) {
      for (const side of [-1, 1]) {
        const id = k * 2 + (side > 0 ? 1 : 0), r = hash(id * 3.1 + 1);
        if (r < 0.45) continue;
        const z = k * PS - S.dist + hash(id + 2) * PS * 0.7;
        if (z < near + 0.4 || z > FAR) continue;
        list.push({ z, prop: true, r, u: hash(id + 6), x: side * (TRACK + 2.8 + hash(id + 4) * 10) });
      }
    }
    for (let z = FAR - (FAR % 12) - (S.dist % 12); z > near + 0.3; z -= 12) list.push({ z, lamp: true });
  }

  function drawItem(it) {
    const z = it.z;
    if (it.b) drawBox(it.b);
    else if (it.s) drawSpark(it.s);
    else if (it.player) drawPlayer();
    else if (it.ridge) {
      const { x, w, h, peak } = it;
      ctx.globalAlpha = clamp((400 - z) / 120, 0, 1);
      poly([proj(x - w / 2, 0, z), proj(peak - w * 0.12, h * 0.8, z), proj(peak, h, z), proj(peak + w * 0.15, h * 0.7, z), proj(x + w / 2, 0, z)], C.hillA);
    } else if (it.prop) {
      const { r, u, x } = it;
      ctx.globalAlpha = clamp((FAR - z) / 40, 0, 1);
      if (r < 0.75) {
        const w = 0.8 + u * 1.2, h = 2 + u * 3.5;
        poly([proj(x - w / 2, 0, z), proj(x, h, z), proj(x + w / 2, 0, z)], C.prop);
      } else if (r < 0.9) {
        const w = 1.2 + u * 1.6, h = 0.5 + u * 0.9;
        poly([proj(x - w / 2, 0, z), proj(x - w * 0.2, h, z), proj(x + w * 0.3, h * 0.8, z), proj(x + w / 2, 0, z)], C.prop);
      } else {
        const h = 3 + u * 3, top = proj(x, h, z);
        poly([proj(x - 0.45, 0, z), proj(x - 0.3, h, z), proj(x + 0.3, h, z), proj(x + 0.45, 0, z)], C.prop);
        ctx.fillStyle = C.rail;
        ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(1.5, top.s * 0.16), 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.globalAlpha = clamp((FAR - z) / 40, 0, 1);
      ctx.fillStyle = C.rail; ctx.strokeStyle = C.rail;
      for (const side of [-1, 1]) {
        const a = proj(side * (TRACK + 1.4), 0, z), b = proj(side * (TRACK + 1.4), 1.9, z);
        ctx.lineWidth = Math.max(1, a.s * 0.07);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1.5, a.s * 0.13), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawBackdrop() {
    const pan = pX1 * f;   // the far backdrop slides sideways as the route turns
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, horizon + 1);
    ctx.fillStyle = C.sun;
    const sunY = horizon - H * (0.035 + 0.03 * Math.sin(S.dist / LEVEL_LEN * Math.PI));
    ctx.beginPath(); ctx.arc(cx + W * 0.16 - S.camX * 4 - pan * 0.9, sunY, H * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    for (let i = 0; i < 6; i++) {   // clouds drift with time and with distance covered
      let u = (i * 0.19 + S.dist * 0.00012 * (1 + i % 3) + S.t * 0.003 - pan / (W + 400)) % 1;
      if (u < 0) u += 1;
      ctx.beginPath();
      ctx.ellipse(u * (W + 400) - 200, horizon * (0.18 + 0.11 * (i % 4)), 90 + 45 * (i % 3), 10 + 5 * (i % 2), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    hills(H * 0.01, H * 0.07, 1.3, C.hillA, 6);
    hills(0, H * 0.04, 4.1, C.hillB, 14);
    ctx.fillStyle = groundGrad; ctx.fillRect(0, horizon, W, H - horizon);
    ctx.fillStyle = fogGrad; ctx.fillRect(0, horizon, W, H * 0.1);
  }

  // One 4-unit slice of land and track. Slices are drawn far to near with the objects standing on
  // them, so a crest hides what is beyond it.
  function drawSegment(k, z0, z1) {
    const fade = clamp((FAR - z0) / 30, 0, 1), zf = z1 + 0.1, t = clamp((z0 + 5) / 60, 0, 1);
    ctx.globalAlpha = fade;
    const nl = proj(-300, 0, z0), nr = proj(300, 0, z0);
    quad(proj(-300, 0, zf), proj(300, 0, zf), nr, nl, 'rgb(' + P.g1.map((v, j) => Math.round(lerp(v, P.g0[j], t))).join(',') + ')');
    if (k % 3 === 0) {   // lines across the plain, so the ground itself is seen to move
      ctx.globalAlpha = fade * 0.12; ctx.strokeStyle = C.rail; ctx.lineWidth = Math.max(1, nl.s * 0.04);
      ctx.beginPath(); ctx.moveTo(nl.x, nl.y); ctx.lineTo(nr.x, nr.y); ctx.stroke();
      ctx.globalAlpha = fade;
    }
    const fl = proj(-TRACK, 0, zf), fr = proj(TRACK, 0, zf), bl = proj(-TRACK, 0, z0), br = proj(TRACK, 0, z0);
    quad(fl, fr, br, bl, k % 2 === 0 ? C.band : C.track);
    ctx.strokeStyle = C.rail; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(fl.x, fl.y); ctx.lineTo(bl.x, bl.y); ctx.moveTo(fr.x, fr.y); ctx.lineTo(br.x, br.y); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // the dark, once it is close enough to see
  function drawDark() {
    if (S.mode === 'menu' || -S.lead <= near) return;
    quad(proj(-TRACK - 4, 0, -S.lead), proj(TRACK + 4, 0, -S.lead), proj(TRACK + 4, 0, near), proj(-TRACK - 4, 0, near), '#0a0618');
    const a = proj(-TRACK - 4, 0, -S.lead), b = proj(TRACK + 4, 0, -S.lead);
    ctx.strokeStyle = '#ff3b5c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }

  // streaks flying out from the vanishing point at high speed
  function drawStreaks() {
    const k = clamp((S.sv - 0.45) / 0.55, 0, 1);
    if (k <= 0) return;
    const R = Math.hypot(W, H) * 0.6;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    for (let i = 0; i < 18; i++) {
      const ang = i * 2.399 + 0.5;
      const r = (S.t * (1.2 + (i % 5) * 0.25) + i * 0.173) % 1;
      const r0 = 0.3 + r * 0.7, r1 = r0 + 0.06 + 0.1 * k;
      ctx.globalAlpha = 0.22 * k * r;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * R * r0, horizon + Math.sin(ang) * R * r0);
      ctx.lineTo(cx + Math.cos(ang) * R * r1, horizon + Math.sin(ang) * R * r1);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function drawBox(b) {
    const zn = Math.max(b.z, near), zf = b.z + b.d;
    if (zf <= zn) return;
    const c = COL[b.kind];
    ctx.globalAlpha = clamp((FAR - b.z) / 30, 0, 1);
    if (b.y0 > 0) {
      quad(proj(b.x0, 0, zn), proj(b.x1, 0, zn), proj(b.x1, 0, zf), proj(b.x0, 0, zf), 'rgba(10,6,30,0.35)');
    }
    if (b.x0 > S.camX) quad(proj(b.x0, b.y0, zn), proj(b.x0, b.y1, zn), proj(b.x0, b.y1, zf), proj(b.x0, b.y0, zf), c.side);
    if (b.x1 < S.camX) quad(proj(b.x1, b.y0, zn), proj(b.x1, b.y1, zn), proj(b.x1, b.y1, zf), proj(b.x1, b.y0, zf), c.side);
    if (b.y1 < CAM_H) quad(proj(b.x0, b.y1, zn), proj(b.x1, b.y1, zn), proj(b.x1, b.y1, zf), proj(b.x0, b.y1, zf), c.top);
    if (b.z >= near) quad(proj(b.x0, b.y0, zn), proj(b.x1, b.y0, zn), proj(b.x1, b.y1, zn), proj(b.x0, b.y1, zn), c.front);
    ctx.globalAlpha = 1;
  }

  function drawSpark(s) {
    const p = proj(s.x, s.y + Math.sin(S.t * 5 + s.ph) * 0.06, s.z);
    const r = Math.max(1.5, p.s * 0.16);
    ctx.globalAlpha = clamp((FAR - s.z) / 30, 0, 1);
    ctx.fillStyle = 'rgba(255,230,107,0.25)';
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe66b';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Expressions are built from three parts, so new ones are a one-line addition.
  const FACES = {
    neutral: { eye: 'dot', mouth: 'flat' },
    happy:   { eye: 'arc', mouth: 'smile' },
    wow:     { eye: 'big', mouth: 'o' },
    fierce:  { eye: 'dot', brow: 'angry', mouth: 'grin' },
    worried: { eye: 'big', brow: 'worried', mouth: 'wavy' },
    sleepy:  { eye: 'half', mouth: 'flat' },
    wink:    { eye: 'wink', mouth: 'smile' },
    cheeky:  { eye: 'dot', mouth: 'tongue' },
    dizzy:   { eye: 'x', mouth: 'o' },
    grumpy:  { eye: 'half', brow: 'angry', mouth: 'frown' },
    shifty:  { eye: 'side', mouth: 'flat' },
    smug:    { eye: 'half', mouth: 'smile' },
  };
  const FACE_NAMES = Object.keys(FACES);

  // Drawn in the player's own leaning, squashing space: origin at the feet, w by h in pixels.
  function drawFace(w, h) {
    const F = FACES[S.face], INK = '#1b1440';
    const look = clamp(S.vx / 10, -1, 1) * w * 0.1 + (F.eye === 'side' ? S.side * w * 0.07 : 0);
    const ey = -h * 0.62, er = w * 0.1, blink = S.blinkT < 0;
    const line = (x0, y0, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
    ctx.fillStyle = INK; ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(1.5, w * 0.045); ctx.lineCap = 'round';

    for (const sx of [-1, 1]) {
      const ex = sx * w * 0.2 + look;
      let kind = F.eye;
      if (kind === 'wink') kind = sx > 0 ? 'arc' : 'dot';
      if (blink && kind !== 'arc' && kind !== 'x') kind = 'shut';
      if (kind === 'dot' || kind === 'side') {
        ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 1.15, 0, 0, Math.PI * 2); ctx.fill();
      } else if (kind === 'big') {
        ctx.beginPath(); ctx.ellipse(ex, ey, er * 1.45, er * 1.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex - er * 0.4, ey - er * 0.5, er * 0.45, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = INK;
      } else if (kind === 'arc') {
        ctx.beginPath(); ctx.arc(ex, ey + er * 0.4, er, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      } else if (kind === 'half') {
        ctx.beginPath(); ctx.ellipse(ex, ey, er, er * 1.15, 0, 0, Math.PI); ctx.fill();
        line(ex - er * 1.2, ey, ex + er * 1.2, ey);
      } else if (kind === 'x') {
        line(ex - er, ey - er, ex + er, ey + er); line(ex - er, ey + er, ex + er, ey - er);
      } else {
        line(ex - er, ey, ex + er, ey);
      }
      // brows slope down toward the nose when angry, up when worried
      if (F.brow) {
        const inner = F.brow === 'angry' ? -er * 1.4 : -er * 2.5, outer = F.brow === 'angry' ? -er * 2.5 : -er * 1.5;
        line(ex + sx * er * 1.4, ey + outer, ex - sx * er * 1.1, ey + inner);
      }
    }

    const mx = look * 0.5, my = -h * 0.4, mw = w * 0.15;
    if (F.mouth === 'flat') {
      line(mx - mw * 0.7, my, mx + mw * 0.7, my);
    } else if (F.mouth === 'smile' || F.mouth === 'tongue') {
      ctx.beginPath(); ctx.arc(mx, my - mw * 0.5, mw, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      if (F.mouth === 'tongue') {
        ctx.fillStyle = '#ff5fa2';
        ctx.beginPath(); ctx.ellipse(mx + mw * 0.3, my + mw * 0.75, mw * 0.38, mw * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      }
    } else if (F.mouth === 'frown') {
      ctx.beginPath(); ctx.arc(mx, my + mw * 1.1, mw, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
    } else if (F.mouth === 'o') {
      ctx.beginPath(); ctx.ellipse(mx, my, mw * 0.45, mw * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    } else if (F.mouth === 'grin') {
      ctx.beginPath(); ctx.arc(mx, my - mw * 0.3, mw, 0, Math.PI); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(mx - mw * 0.8, my - mw * 0.3, mw * 1.6, mw * 0.32);
    } else {
      ctx.beginPath(); ctx.moveTo(mx - mw, my);
      for (let i = 1; i <= 4; i++) ctx.lineTo(mx - mw + i * mw * 0.5, my + (i % 2 ? -1 : 1) * mw * 0.22);
      ctx.stroke();
    }
    ctx.lineCap = 'butt';
  }

  function drawPlayer() {
    const g = proj(S.px, 0, 0), p = proj(S.px, S.py, 0);
    let w = PW * S.scale * p.s, h = PH * S.scale * p.s;
    const st = S.grounded ? 0 : clamp(S.vy * 0.02, -0.15, 0.2);
    w *= (1 + S.squash * 0.3) * (1 - st * 0.6);
    h *= (1 - S.squash * 0.3) * (1 + st);

    const sh = clamp(1 - S.py * 0.3, 0.4, 1);
    ctx.fillStyle = 'rgba(10,6,30,' + (0.45 * sh).toFixed(3) + ')';
    ctx.beginPath(); ctx.ellipse(g.x, g.y, w * 0.6 * sh, w * 0.16 * sh, 0, 0, Math.PI * 2); ctx.fill();

    // the body leans: its top lags behind the sideways motion
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.transform(1, 0, clamp(S.vx * 0.03, -0.35, 0.35), 1, 0, 0);
    ctx.fillStyle = '#f6f1ff';
    roundRect(-w / 2, -h, w, h, w * 0.28); ctx.fill();
    ctx.fillStyle = 'rgba(143,125,255,0.35)';
    roundRect(-w / 2, -h * 0.3, w, h * 0.3, w * 0.28); ctx.fill();
    drawFace(w, h);
    ctx.restore();
  }

  const drawList = [];
  function render() {
    const k = S.shake * 22;
    shX = k ? rand(-k, k) : 0; shY = k ? rand(-k, k) : 0;
    // dolly zoom: the faster you go, the closer and wider the camera, so the world stretches away
    fK = 1 - 0.4 * S.sv; camD = CAM_D * fK; near = -camD + 0.7;
    if (palDirty) refreshPalette();
    aimCamera();
    drawBackdrop();

    drawList.length = 0;
    collectScenery(drawList);
    for (const b of S.boxes) drawList.push({ z: b.z + b.d / 2, b });
    for (const s of S.sparks) drawList.push({ z: s.z, s });
    if (S.mode !== 'dead') drawList.push({ z: 0, player: true });
    drawList.sort((a, b) => b.z - a.z);

    // far to near: each slice of ground, then whatever stands on it
    let i = 0;
    while (i < drawList.length && drawList[i].z >= FAR) drawItem(drawList[i++]);
    for (let k = Math.floor((S.dist + FAR) / 4); k >= Math.floor((S.dist + near) / 4); k--) {
      const z0 = Math.max(k * 4 - S.dist, near), z1 = Math.min((k + 1) * 4 - S.dist, FAR);
      if (z1 <= z0) continue;
      drawSegment(k, z0, z1);
      while (i < drawList.length && drawList[i].z >= z0) drawItem(drawList[i++]);
    }
    while (i < drawList.length) drawItem(drawList[i++]);
    drawDark();

    if (S.pops.length) {
      ctx.font = '800 22px ui-rounded, "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.fillStyle = '#ffe66b';
      for (const pop of S.pops) {
        const q = proj(S.px, S.py + 1.5 + (0.9 - pop.life) * 0.9, 0);
        ctx.globalAlpha = clamp(pop.life * 2.5, 0, 1);
        ctx.fillText(pop.text, q.x, q.y);
      }
    }

    for (const p of S.parts) {
      if (p.z + camD < 0.7) continue;
      const q = proj(p.x, p.y, p.z), r = Math.max(2, q.s * 0.07);
      ctx.globalAlpha = clamp(p.life * 3, 0, 1);
      ctx.fillStyle = p.col;
      ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r);
    }
    ctx.globalAlpha = 1;
    drawStreaks();

    // warning glow from behind as the lead runs out
    const danger = S.mode === 'menu' ? 0 : clamp(1 - S.lead / 20, 0, 1);
    if (danger > 0) {
      const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
      g.addColorStop(0, 'rgba(255,59,92,0)');
      g.addColorStop(1, 'rgba(255,59,92,' + (0.6 * danger * (0.75 + 0.25 * Math.sin(S.t * 9))).toFixed(3) + ')');
      ctx.fillStyle = g; ctx.fillRect(0, H * 0.5, W, H * 0.5);
    }
    const leadPct = S.mode === 'menu' ? 100 : Math.round(clamp(S.lead / MAX_LEAD, 0, 1) * 100);
    if (leadPct !== shownLead) {
      shownLead = leadPct;
      elLead.style.width = leadPct + '%';
      elLead.classList.toggle('low', leadPct < 34);
    }

    const score = S.mode === 'menu' ? 0 : currentScore();
    if (score !== shownScore) { shownScore = score; elScore.textContent = score; }
    elBest.textContent = S.best;
  }

  // ---------- loop ----------
  let last = 0, accum = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (!S.paused) {
      accum += dt;
      while (accum >= STEP) { step(STEP); accum -= STEP; }
    }
    if (S.mode === 'dead' && S.deadT > 0.55) elOverlay.classList.remove('hidden');
    musicTick();
    render();
    requestAnimationFrame(frame);
  }

  // ---------- input ----------
  function confirm() {
    if (S.mode === 'menu' || (S.mode === 'dead' && S.deadT > 0.55)) start();
  }
  function togglePause() {
    if (S.mode !== 'play') return;
    S.paused = !S.paused;
    if (S.paused) {
      elTitle.textContent = 'Paused'; elSub.textContent = 'Press P to carry on.'; elStart.textContent = 'Resume';
      elOverlay.classList.remove('hidden');
    } else {
      elOverlay.classList.add('hidden');
    }
  }

  const KEYS = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'run', KeyW: 'run', ArrowDown: 'brake', KeyS: 'brake',
    ShiftLeft: 'shrink', ShiftRight: 'shrink', KeyC: 'shrink',
  };
  const JUMP = { Space: 1 };

  window.addEventListener('keydown', (e) => {
    if (e.code in KEYS) { inp[KEYS[e.code]] = true; e.preventDefault(); return; }
    if (e.code in JUMP) {
      e.preventDefault();
      if (e.repeat) return;
      if (S.paused) togglePause();
      else if (S.mode === 'play') pressJump();
      else if (e.code === 'Space') confirm();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Enter') { if (S.paused) togglePause(); else confirm(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyO') {
      freeRun = !freeRun;
      if (freeRun) { S.boxes.length = 0; S.sparks.length = 0; }
      banner(freeRun ? 'Free run' : 'Obstacles on');
    }
    else if (e.code === 'KeyM') {
      muted = !muted;
      if (musicBus) musicBus.gain.value = muted ? 0 : 0.8;
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEYS) inp[KEYS[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    inp.left = inp.right = inp.shrink = inp.run = inp.brake = false;
    if (S.mode === 'play' && !S.paused) togglePause();
  });
  window.addEventListener('resize', resize);

  elStart.addEventListener('click', () => {
    if (S.paused) togglePause(); else confirm();
    elStart.blur();
  });

  for (const btn of document.querySelectorAll('#touch button')) {
    const act = btn.dataset.act;
    const set = (on) => (e) => {
      e.preventDefault();
      btn.classList.toggle('on', on);
      if (act === 'jump') { if (on && S.mode === 'play') pressJump(); }
      else inp[act] = on;
    };
    btn.addEventListener('pointerdown', set(true));
    btn.addEventListener('pointerup', set(false));
    btn.addEventListener('pointercancel', set(false));
    btn.addEventListener('pointerleave', set(false));
  }

  resize();
  requestAnimationFrame(frame);
})();
