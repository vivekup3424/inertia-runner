// The rules: starting and ending a run, and the fixed-step simulation.

import { TRACK, NEAR, FAR, PW, PH, SMALL, MAX_SPEED, BUMP_SPEED, MAX_LEAD, LEVEL_LEN, THEMES } from './config.js';
import { clamp, rand } from './util.js';
import { S, inp, saveBest, currentScore } from './state.js';
import { curvature, slope } from './path.js';
import { tone, startMusic, setTrack } from './audio.js';
import { setTheme, stepPalette } from './palette.js';
import { showLevel, banner, setOverlayText, showOverlay, hideOverlay } from './ui.js';
import { spawnRow } from './spawn.js';
import { FACE_NAMES } from './faces.js';

function reset() {
  S.t = 0; S.dist = 0; S.bonus = 0; S.speed = 0; S.lead = 30; S.chaseSp = 0; S.level = 0; S.sv = 0;
  setTheme(0, true); showLevel();
  S.pathOff = rand(0, 2000);   // a different stretch of the route each run
  S.px = 0; S.vx = 0; S.py = 0; S.vy = 0; S.scale = 1; S.grounded = true; S.squash = 0; S.jumpBuf = 0;
  S.shake = 0; S.deadT = 0;
  S.boxes.length = 0; S.sparks.length = 0; S.parts.length = 0; S.pops.length = 0; S.closeT = 0;
  S.nextRow = 45; S.lastGap = 0; S.lastType = ''; S.rows = 0;
}

function start() {
  reset();
  S.mode = 'play'; S.paused = false;
  startMusic();
  banner('Level 1 · ' + THEMES[0].name);
  hideOverlay();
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
  setOverlayText(
    isBest ? 'New best!' : reason === 'caught' ? 'Caught' : 'Crashed',
    (reason === 'caught' ? 'The dark caught up. ' : '') + 'Level ' + (S.level + 1) + ' · Score ' + score + (isBest ? '' : ' · Best ' + S.best),
    'Run again');
}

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
  S.speed -= 25 * slope(S.dist + S.pathOff) * grip * dt;   // climbs cost speed, descents give it back
  S.speed = clamp(S.speed, 0, MAX_SPEED);
  S.sv += (S.speed / MAX_SPEED - S.sv) * Math.min(1, dt * 3);
  stepPalette(dt);

  // size: small is light, so it steers harder and falls faster
  S.scale += ((inp.shrink ? SMALL : 1) - S.scale) * Math.min(1, dt * 14);
  const agile = 1 + (1 - S.scale) * 0.9;

  // sideways inertia: thrust plus drag, little control in the air
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  let acc = 26 * agile, drag = dir ? 2.2 : 3.0;
  if (!S.grounded) { acc *= 0.35; drag = 0.5; }
  S.vx += dir * acc * dt;
  S.vx -= curvature(S.dist + S.pathOff) * S.speed * S.speed * 1.3 * dt;   // bends throw you outward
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

  // a new level: new look, new music, and a little breathing room
  const lvl = Math.floor(S.dist / LEVEL_LEN);
  if (lvl !== S.level) {
    S.level = lvl;
    setTheme(lvl, false); showLevel();
    setTrack(lvl);
    S.lead = Math.min(MAX_LEAD, S.lead + 12);
    banner('Level ' + (lvl + 1) + ' · ' + THEMES[lvl % THEMES.length].name);
    tone(660, 0.25, 'triangle', 0.06, 660);
  }
  // the dark behind you keeps coming, a little faster each level
  S.chaseSp = Math.min(23, 7 + 2.8 * S.dist / LEVEL_LEN);
  if (S.freeRun) S.lead = MAX_LEAD;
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
  if (S.freeRun) S.nextRow = Math.max(S.nextRow, 60);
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

// Space / Enter / the button: start from the menu, or again once the crash has played out.
function confirmStart() {
  if (S.mode === 'menu' || (S.mode === 'dead' && S.deadT > 0.55)) start();
}
function togglePause() {
  if (S.mode !== 'play') return;
  S.paused = !S.paused;
  if (S.paused) { setOverlayText('Paused', 'Press P to carry on.', 'Resume'); showOverlay(); }
  else hideOverlay();
}
function toggleFreeRun() {
  S.freeRun = !S.freeRun;
  if (S.freeRun) { S.boxes.length = 0; S.sparks.length = 0; }
  banner(S.freeRun ? 'Free run' : 'Obstacles on');
}

export { step, pressJump, confirmStart, togglePause, toggleFreeRun };
