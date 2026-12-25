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
  function tone(freq, dur, type, vol, slide) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const t = ac.currentTime;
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

  // ---------- view ----------
  let W = 0, H = 0, f = 0, horizon = 0, cx = 0, skyGrad = null, groundGrad = null, fogGrad = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    f = Math.min(H * 0.9, W * 0.75);
    horizon = clamp(H * 0.74 - CAM_H * f / CAM_D, H * 0.3, H * 0.48);
    cx = W / 2;

    skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, '#1b1440');
    skyGrad.addColorStop(0.6, '#5b2a6e');
    skyGrad.addColorStop(1, '#f0895a');
    groundGrad = ctx.createLinearGradient(0, horizon, 0, H);
    groundGrad.addColorStop(0, '#2a1a4a');
    groundGrad.addColorStop(1, '#120d2b');
    fogGrad = ctx.createLinearGradient(0, horizon, 0, horizon + H * 0.1);
    fogGrad.addColorStop(0, 'rgba(240,137,90,0.55)');
    fogGrad.addColorStop(1, 'rgba(240,137,90,0)');
  }

  // ---------- state ----------
  const S = {
    mode: 'menu',          // menu | play | dead
    paused: false,
    t: 0, dist: 0, speed: 10, bonus: 0, best: loadBest(),
    px: 0, vx: 0, py: 0, vy: 0, scale: 1, grounded: true, squash: 0, jumpBuf: 0,
    camX: 0, shake: 0, deadT: 0,
    boxes: [], sparks: [], parts: [],
    nextRow: 40, lastGap: 0, lastType: '', rows: 0,
  };
  const inp = { left: false, right: false, shrink: false };
  let shownScore = -1;

  function reset() {
    S.t = 0; S.dist = 0; S.bonus = 0; S.speed = 13;
    S.px = 0; S.vx = 0; S.py = 0; S.vy = 0; S.scale = 1; S.grounded = true; S.squash = 0; S.jumpBuf = 0;
    S.shake = 0; S.deadT = 0;
    S.boxes.length = 0; S.sparks.length = 0; S.parts.length = 0;
    S.nextRow = 45; S.lastGap = 0; S.lastType = ''; S.rows = 0;
  }

  function start() {
    reset();
    S.mode = 'play'; S.paused = false;
    elOverlay.classList.add('hidden');
    tone(440, 0.12, 'triangle', 0.06, 220);
  }

  function die() {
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
    elTitle.textContent = isBest ? 'New best!' : 'Crashed';
    elSub.textContent = 'Score ' + score + (isBest ? '' : ' · Best ' + S.best);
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
    // Next row arrives a reaction-time later; tighter as the run goes on.
    return lerp(1.15, 0.72, d) * S.speed + rand(0, 4);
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

    if (S.mode === 'dead') { S.deadT += dt; return; }

    const playing = S.mode === 'play';
    S.speed = playing ? 13 + 21 * (1 - Math.exp(-S.dist / 2600)) : 10;
    const dz = S.speed * dt;
    S.dist += dz;

    // size: small is light, so it steers harder and falls faster
    S.scale += ((inp.shrink ? SMALL : 1) - S.scale) * Math.min(1, dt * 14);
    const agile = 1 + (1 - S.scale) * 0.9;

    // sideways inertia: thrust plus drag, little control in the air
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    let acc = 26 * agile, drag = dir ? 2.2 : 3.0;
    if (!S.grounded) { acc *= 0.35; drag = 0.5; }
    S.vx += dir * acc * dt;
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

    if (!playing) return;

    // world scroll
    for (let i = S.boxes.length - 1; i >= 0; i--) {
      const b = S.boxes[i];
      b.z -= dz;
      if (b.z + b.d < NEAR - 1) S.boxes.splice(i, 1);
    }
    S.nextRow -= dz;
    while (S.nextRow < FAR) S.nextRow += spawnRow(S.nextRow);

    // collisions (slightly forgiving hitbox)
    const hw = PW * S.scale * 0.43, top = S.py + PH * S.scale * 0.92, bot = S.py + 0.03;
    for (const b of S.boxes) {
      if (b.deco || b.z > 0.35 || b.z + b.d < -0.35) continue;
      if (b.x0 < S.px + hw && b.x1 > S.px - hw && b.y0 < top && b.y1 > bot) { die(); return; }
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
  let shX = 0, shY = 0;
  function proj(x, y, z) {
    const s = f / (z + CAM_D);
    return { x: cx + (x - S.camX) * s + shX, y: horizon + (CAM_H - y) * s + shY, s };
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
      const u = (x + S.camX * par) * 0.004 + seed;
      ctx.lineTo(x, horizon - base - amp * (0.5 + 0.5 * Math.sin(u * 1.7) * Math.cos(u * 0.61 + seed) + 0.25 * Math.sin(u * 4.3)));
    }
    ctx.lineTo(W + 20, horizon + 2);
    ctx.fill();
  }

  function drawWorld() {
    ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, horizon + 1);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath(); ctx.arc(cx + W * 0.16 - S.camX * 4, horizon - H * 0.035, H * 0.075, 0, Math.PI * 2); ctx.fill();
    hills(H * 0.01, H * 0.07, 1.3, '#4a2a66', 6);
    hills(0, H * 0.04, 4.1, '#2f1d52', 14);
    ctx.fillStyle = groundGrad; ctx.fillRect(0, horizon, W, H - horizon);

    // track
    quad(proj(-TRACK, 0, FAR), proj(TRACK, 0, FAR), proj(TRACK, 0, NEAR), proj(-TRACK, 0, NEAR), '#2a2350');
    const off = S.dist % 8;
    for (let zA = -off - 8; zA < FAR; zA += 8) {
      const a = Math.max(zA, NEAR), b = Math.min(zA + 4, FAR);
      if (b > a) quad(proj(-TRACK, 0, b), proj(TRACK, 0, b), proj(TRACK, 0, a), proj(-TRACK, 0, a), '#342c63');
    }
    ctx.strokeStyle = '#8f7dff'; ctx.lineWidth = 3;
    for (const side of [-1, 1]) {
      const a = proj(side * TRACK, 0, NEAR), b = proj(side * TRACK, 0, FAR);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.fillStyle = fogGrad; ctx.fillRect(0, horizon, W, H * 0.1);
  }

  function drawBox(b) {
    const zn = Math.max(b.z, NEAR), zf = b.z + b.d;
    if (zf <= zn) return;
    const c = COL[b.kind];
    ctx.globalAlpha = clamp((FAR - b.z) / 30, 0, 1);
    if (b.y0 > 0) {
      quad(proj(b.x0, 0, zn), proj(b.x1, 0, zn), proj(b.x1, 0, zf), proj(b.x0, 0, zf), 'rgba(10,6,30,0.35)');
    }
    if (b.x0 > S.camX) quad(proj(b.x0, b.y0, zn), proj(b.x0, b.y1, zn), proj(b.x0, b.y1, zf), proj(b.x0, b.y0, zf), c.side);
    if (b.x1 < S.camX) quad(proj(b.x1, b.y0, zn), proj(b.x1, b.y1, zn), proj(b.x1, b.y1, zf), proj(b.x1, b.y0, zf), c.side);
    if (b.y1 < CAM_H) quad(proj(b.x0, b.y1, zn), proj(b.x1, b.y1, zn), proj(b.x1, b.y1, zf), proj(b.x0, b.y1, zf), c.top);
    if (b.z >= NEAR) quad(proj(b.x0, b.y0, zn), proj(b.x1, b.y0, zn), proj(b.x1, b.y1, zn), proj(b.x0, b.y1, zn), c.front);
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
    const look = clamp(S.vx / 10, -1, 1) * w * 0.1, ey = -h * 0.62, er = w * 0.1;
    ctx.fillStyle = '#1b1440';
    for (const ex of [-0.2, 0.2]) {
      ctx.beginPath(); ctx.ellipse(ex * w + look, ey, er, er * (inp.shrink ? 0.55 : 1.15), 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  const drawList = [];
  function render() {
    const k = S.shake * 22;
    shX = k ? rand(-k, k) : 0; shY = k ? rand(-k, k) : 0;
    drawWorld();

    drawList.length = 0;
    for (const b of S.boxes) drawList.push({ z: b.z + b.d / 2, b });
    for (const s of S.sparks) drawList.push({ z: s.z, s });
    if (S.mode !== 'dead') drawList.push({ z: 0, player: true });
    drawList.sort((a, b) => b.z - a.z);
    for (const it of drawList) {
      if (it.b) drawBox(it.b); else if (it.s) drawSpark(it.s); else drawPlayer();
    }

    for (const p of S.parts) {
      if (p.z + CAM_D < 0.7) continue;
      const q = proj(p.x, p.y, p.z), r = Math.max(2, q.s * 0.07);
      ctx.globalAlpha = clamp(p.life * 3, 0, 1);
      ctx.fillStyle = p.col;
      ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r);
    }
    ctx.globalAlpha = 1;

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
    ArrowDown: 'shrink', KeyS: 'shrink', ShiftLeft: 'shrink', ShiftRight: 'shrink',
  };
  const JUMP = { Space: 1, ArrowUp: 1, KeyW: 1 };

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
    else if (e.code === 'KeyM') muted = !muted;
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEYS) inp[KEYS[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    inp.left = inp.right = inp.shrink = false;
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
