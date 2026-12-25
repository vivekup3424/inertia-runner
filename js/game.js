// The rules: starting and ending a run, and the fixed-step simulation.

import { TRACK, NEAR, FAR, PW, PH, SMALL, MAX_SPEED, BUMP_SPEED, MAX_LEAD, LEVEL_LEN, THEMES, COL } from './config.js';
import { clamp, rand } from './util.js';
import { S, inp, saveBest, currentScore } from './state.js';
import { curvature, slope, resetPath, ensurePath, takeRows, takeCues } from './path.js';
import { tone, buzz, startMusic, setTrack } from './audio.js';
import { setTheme, stepPalette } from './palette.js';
import { showLevel, banner, setOverlayText, showOverlay, hideOverlay } from './ui.js';
import { spawnRow } from './spawn.js';
import { FACE_NAMES } from './faces.js';
import { botThink } from './bot.js';

function reset() {
  S.t = 0; S.dist = 0; S.bonus = 0; S.speed = 0; S.lead = 30; S.chaseSp = 0; S.level = 0; S.sv = 0;
  setTheme(0, true); showLevel();
  resetPath();   // a freshly generated route each run
  S.px = 0; S.vx = 0; S.py = 0; S.vy = 0; S.scale = 1; S.grounded = true; S.squash = 0; S.jumpBuf = 0;
  S.shake = 0; S.deadT = 0;
  S.boxes.length = 0; S.sparks.length = 0; S.parts.length = 0; S.pops.length = 0; S.closeT = 0;
  S.lastGap = 0; S.levelT = 0;
  S.pickups.length = 0; S.ram = 0; S.shield = 0; S.magnet = 0; S.safeT = 0;
  S.combo = 0; S.comboT = 0; S.flash = 0; S.shift = 0; S.trail.length = 0;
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
  if (reason === 'crash') { S.shift = 0.22; S.shiftCol = '#ffffff'; }   // an impact frame
  S.mode = 'dead'; S.deadT = 0; S.shake = 0.5;
  const h = PH * S.scale;
  for (let i = 0; i < 46; i++) {
    S.parts.push({
      x: S.px + rand(-0.3, 0.3), y: S.py + rand(0, h), z: rand(-0.2, 0.2),
      vx: S.vx * 0.4 + rand(-4, 4), vy: rand(1, 8), vz: rand(2, 12),
      life: rand(0.6, 1.4), col: i % 3 ? '#f6f1ff' : '#ffd27a',
    });
  }
  tone(180, 0.45, 'sawtooth', 0.09, -140); buzz(80);
  const score = currentScore();
  const isBest = !S.bot && score > S.best;   // the autopilot's runs do not count
  if (isBest) { S.best = score; saveBest(score); }
  setOverlayText(
    isBest ? 'New best!' : reason === 'caught' ? 'Caught' : 'Crashed',
    (reason === 'caught' ? 'The dark caught up. ' : '') + 'Level ' + (S.level + 1) + ' · Score ' + score + (isBest ? '' : ' · Best ' + S.best),
    'Run again');
}

function pressJump() { S.jumpBuf = 0.12; }

// Points for something done well. Keep them coming and they are worth more: every five in a row
// adds one to the multiplier, up to x5, until three seconds pass without one.
function award(points) {
  S.combo++; S.comboT = 3;
  const got = points * (1 + Math.min(4, Math.floor(S.combo / 5)));
  S.bonus += got;
  return got;
}

// Breaks an obstacle apart (ram, or a shield taking the hit).
function smash(i, points) {
  const b = S.boxes[i], col = COL[b.kind].front;
  for (let k = 0; k < 16; k++) {
    S.parts.push({ x: clamp(S.px + rand(-0.8, 0.8), b.x0, b.x1), y: rand(b.y0, b.y1), z: rand(0, 0.5), vx: rand(-5, 5), vy: rand(2, 8), vz: rand(4, 16), life: rand(0.4, 0.9), col });
  }
  S.boxes.splice(i, 1);
  S.shake = Math.max(S.shake, 0.18);
  tone(90, 0.18, 'sawtooth', 0.08, -40); buzz(25);
  if (points) S.pops.push({ text: 'Smash! +' + award(points), life: 0.9 });
}

const POWER_NAME = { ram: 'Ram!', shield: 'Shield', magnet: 'Magnet' };
function grab(kind) {
  if (kind === 'ram') S.ram = 4; else if (kind === 'shield') S.shield = 1; else S.magnet = 8;
  S.flash = 0.5; S.shift = 0.16; S.shiftCol = '#ffa000';
  S.pops.push({ text: POWER_NAME[kind], life: 1.2 });
  tone(520, 0.3, 'square', 0.05, 900); buzz(30);
}

function step(dt) {
  S.shift = Math.max(0, S.shift - dt);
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

  if (S.mode === 'dead') {
    S.deadT += dt;
    if (S.bot && S.deadT > 1.6) start();   // the autopilot keeps going, so you can keep watching
    return;
  }
  if (S.bot && S.mode === 'play') botThink();

  // timers: power-ups, the combo window, the flash, and the trail behind the runner
  S.ram = Math.max(0, S.ram - dt); S.magnet = Math.max(0, S.magnet - dt); S.safeT = Math.max(0, S.safeT - dt);
  S.flash = Math.max(0, S.flash - dt * 2);
  if (S.combo && (S.comboT -= dt) <= 0) S.combo = 0;
  if ((S.trailT += dt) >= 0.03) { S.trailT = 0; S.trail.unshift(S.px); if (S.trail.length > 14) S.trail.length = 14; }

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

  // size is weight. Small is light: quick to speed up, slow down and turn, but it sheds speed
  // the moment you let go and bends throw it wide. Full size is heavy: slow to get going, but
  // it carries its speed and holds its line.
  S.scale += ((inp.shrink ? SMALL : 1) - S.scale) * Math.min(1, dt * 14);
  const light = (1 - S.scale) / (1 - SMALL);   // 0 = full size, 1 = fully shrunk

  // forward: hold to build speed, let go to coast, ease off to slow sooner (never instantly)
  const grip = S.grounded ? 1 : 0.2;
  const push = (11 * (1 - S.speed / MAX_SPEED) + 2) * (1 + 0.9 * light) * grip * dt;
  const coast = (S.speed * 0.45 + 1.5) * (1 + 1.4 * light) * grip * dt;
  if (inp.brake) S.speed -= (S.speed * 1.6 + 6) * (1 + 0.5 * light) * grip * dt;
  else if (inp.run) S.speed += push;
  else if (inp.throttle > 0) {
    // analogue throttle: build up to, or coast down to, the speed the thumb is asking for
    const want = inp.throttle * MAX_SPEED;
    if (S.speed < want) S.speed = Math.min(want, S.speed + push);
    else S.speed = Math.max(want, S.speed - coast);
  }
  else S.speed -= coast;
  // climbs cost speed and descents give it back; the heavier you are, the more both count
  S.speed -= 25 * slope(S.dist) * (1 - 0.5 * light) * grip * dt;
  if (S.ram > 0) S.speed += (MAX_SPEED * 1.2 - S.speed) * Math.min(1, 4 * dt);   // ram: flat out, and then some
  const topSpeed = S.ram > 0 ? MAX_SPEED * 1.2 : MAX_SPEED * (1 - 0.15 * light);   // light things top out sooner
  if (S.speed > topSpeed) S.speed -= (S.speed - topSpeed) * Math.min(1, 3 * dt);
  S.speed = clamp(S.speed, 0, MAX_SPEED * 1.25);
  S.sv += (S.speed / MAX_SPEED - S.sv) * Math.min(1, dt * 3);
  stepPalette(dt);

  // sideways inertia: thrust plus drag, little control in the air
  const dir = clamp((inp.right ? 1 : 0) - (inp.left ? 1 : 0) + inp.steer, -1, 1);
  let acc = 26 * (1 + 0.9 * light), drag = (dir ? 2.2 : 3.0) * (1 + 0.5 * light);
  if (!S.grounded) { acc *= 0.35; drag = 0.5; }
  S.vx += dir * acc * dt;
  S.vx -= curvature(S.dist) * S.speed * S.speed * 1.3 * (1 + light) * dt;   // bends throw you outward, the light twice as hard
  S.vx -= S.vx * drag * dt;
  S.px += S.vx * dt;
  const lim = TRACK - PW * S.scale / 2;
  if (Math.abs(S.px) > lim) {
    const side = Math.sign(S.px);
    S.px = side * lim;
    if (S.vx * side > 0) {
      if (Math.abs(S.vx) > 3) { S.shake = Math.max(S.shake, 0.12); tone(140, 0.08, 'square', 0.04); buzz(15); }
      S.vx *= -(0.5 + 0.3 * light);   // the light bounce further off the edge
    }
  }

  // jump
  S.jumpBuf -= dt;
  if (S.grounded && S.jumpBuf > 0) {
    S.vy = 7.6; S.grounded = false; S.jumpBuf = 0;
    tone(520, 0.14, 'triangle', 0.06, 300);
  }
  if (!S.grounded) {
    S.vy -= (22 - 6 * light) * dt;   // the light hang in the air longer
    S.py += S.vy * dt;
    if (S.py <= 0) {
      S.squash = clamp(-S.vy / 14, 0.2, 0.8);
      S.py = 0; S.vy = 0; S.grounded = true; buzz(8);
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
      if (S.speed > 1.5) { S.squash = 0.3; tone(120, 0.08, 'square', 0.04); buzz(15); }
      S.speed = 0;
    }
  }
  S.dist += dz;
  ensurePath(S.dist + 500);

  if (!playing) return;

  // a new level: new look, new music, and a little breathing room
  const lvl = Math.floor(S.dist / LEVEL_LEN);
  if (lvl !== S.level) {
    S.pops.push({ text: THEMES[S.level % THEMES.length].name + ' cleared in ' + Math.round(S.t - S.levelT) + 's', life: 2.4 });
    S.level = lvl; S.levelT = S.t;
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
        S.closeT = S.t;
        S.pops.push({ text: 'Close! +' + award(15), life: 0.9 });
        tone(1200, 0.08, 'triangle', 0.05, 600); buzz(10);
      }
    }
    if (b.z + b.d < NEAR - 1) S.boxes.splice(i, 1);
  }
  // the route hands over what it has placed as it comes into view
  for (const row of takeRows(S.dist + FAR)) {
    if (!S.freeRun || row.type === 'arch') spawnRow(row.dist - S.dist, row);
  }
  for (const cue of takeCues(S.dist)) S.pops.push({ text: cue.text, life: 1.8 });

  for (let i = S.boxes.length - 1; i >= 0; i--) {
    const b = S.boxes[i];
    if (b.deco || b.z > 0.35 || b.z + b.d < -0.35 || !hitsXY(b)) continue;
    if (S.ram > 0) { smash(i, 50); continue; }                 // ram goes straight through
    if (S.safeT > 0) continue;
    if (S.shield) {                                            // the shield takes one hit for you
      S.shield = 0; S.safeT = 0.7; S.flash = 0.6; S.shift = 0.16; S.shiftCol = '#00c8ff';
      smash(i, 0); S.pops.push({ text: 'Shield broke', life: 1 });
      continue;
    }
    die('crash'); return;
  }

  const midY = S.py + PH * S.scale / 2;
  for (let i = S.pickups.length - 1; i >= 0; i--) {
    const k = S.pickups[i];
    k.z -= dz;
    if (k.z < NEAR) { S.pickups.splice(i, 1); continue; }
    if (Math.abs(k.z) < 0.7 && Math.abs(k.x - S.px) < 0.85 && Math.abs(k.y - midY) < 1.3) { S.pickups.splice(i, 1); grab(k.kind); }
  }
  for (let i = S.sparks.length - 1; i >= 0; i--) {
    const s = S.sparks[i];
    s.z -= dz;
    if (s.z < NEAR) { S.sparks.splice(i, 1); continue; }
    if (S.magnet > 0 && s.z < 14) {   // the magnet draws sparks in from across the track
      s.x += (S.px - s.x) * Math.min(1, dt * 7); s.y += (midY - s.y) * Math.min(1, dt * 7);
    }
    if (Math.abs(s.z) < 0.6 && Math.abs(s.x - S.px) < 0.65 && Math.abs(s.y - midY) < 0.8) {
      S.sparks.splice(i, 1);
      award(25);
      tone(880, 0.1, 'sine', 0.05, 500);
      for (let k = 0; k < 5; k++) {
        S.parts.push({ x: s.x, y: s.y, z: 0, vx: rand(-3, 3), vy: rand(1, 5), vz: rand(0, 4), life: 0.35, col: '#ffe66b' });
      }
    }
  }
}

// Space / Enter / the button: start from the menu, or again once the crash has played out.
function confirmStart() {
  if (S.mode === 'menu' || (S.mode === 'dead' && S.deadT > 0.55)) { S.bot = false; start(); }
}
function togglePause() {
  if (S.mode !== 'play') return;
  S.paused = !S.paused;
  if (S.paused) { setOverlayText('Paused', 'Press P to carry on.', 'Resume'); showOverlay(); }
  else hideOverlay();
}
function toggleFreeRun() {
  S.freeRun = !S.freeRun;
  if (S.freeRun) { S.boxes.length = 0; S.sparks.length = 0; S.pickups.length = 0; }
  banner(S.freeRun ? 'Free run' : 'Obstacles on');
}

// Hands the controls to the autopilot, or takes them back mid-run.
function toggleBot() {
  if (S.paused) return;
  S.bot = !S.bot;
  inp.steer = 0; inp.throttle = 0; inp.brake = false; inp.shrink = false;
  if (S.bot && S.mode !== 'play') start();
  else banner(S.bot ? 'Autopilot' : 'You have control');
  showLevel();
}

export { step, pressJump, confirmStart, togglePause, toggleFreeRun, toggleBot };
