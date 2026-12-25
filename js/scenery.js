// The world around the track: sky, far hills, the land and track slices, roadside scenery,
// the dark, and the speed streaks.

import { TRACK, FAR, LEVEL_LEN, INK } from './config.js';
import { clamp, lerp, hash } from './util.js';
import { S } from './state.js';
import { ctx, W, H, f, horizon, cx, near, pX1, proj, quad, poly, glow, ink } from './camera.js';
import { beat } from './audio.js';
import { C, P, dots, skyGrad, groundGrad, fogGrad } from './palette.js';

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
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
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

const SHADE = 'rgba(13,7,24,0.3)';
function drawSceneryItem(it) {
  const z = it.z;
  if (it.ridge) {
    // a mountain: flat colour, the right flank in shadow, an ink outline and a few hatch strokes
    const { x, w, h, peak } = it;
    ctx.globalAlpha = clamp((400 - z) / 120, 0, 1);
    const pts = [proj(x - w / 2, 0, z), proj(peak - w * 0.12, h * 0.8, z), proj(peak, h, z), proj(peak + w * 0.15, h * 0.7, z), proj(x + w / 2, 0, z)];
    poly(pts, C.hillA);
    poly([pts[2], pts[3], pts[4], proj(peak + w * 0.05, 0, z)], SHADE);
    ink(pts, 2.5);
    ctx.beginPath();
    for (let i = 1; i <= 3; i++) {
      const a = proj(peak + w * (0.05 + 0.09 * i), h * (0.62 - 0.14 * i), z), b = proj(peak + w * (0.01 + 0.09 * i), h * (0.3 - 0.09 * i), z);
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    }
    ctx.lineWidth = 1.5; ctx.stroke();
  } else if (it.prop) {
    const { r, u, x } = it;
    ctx.globalAlpha = clamp((FAR - z) / 40, 0, 1);
    const lw = clamp(proj(x, 0, z).s * 0.05, 1.5, 4);
    if (r < 0.75) {
      const w = 0.8 + u * 1.2, h = 2 + u * 3.5;
      const pts = [proj(x - w / 2, 0, z), proj(x, h, z), proj(x + w / 2, 0, z)];
      poly(pts, C.prop); poly([pts[1], pts[2], proj(x + w * 0.08, 0, z)], SHADE); ink(pts, lw);
    } else if (r < 0.9) {
      const w = 1.2 + u * 1.6, h = 0.5 + u * 0.9;
      const pts = [proj(x - w / 2, 0, z), proj(x - w * 0.2, h, z), proj(x + w * 0.3, h * 0.8, z), proj(x + w / 2, 0, z)];
      poly(pts, C.prop); poly([pts[2], pts[3], proj(x + w * 0.15, 0, z)], SHADE); ink(pts, lw);
    } else {
      const h = 3 + u * 3, top = proj(x, h, z);
      const pts = [proj(x - 0.45, 0, z), proj(x - 0.3, h, z), proj(x + 0.3, h, z), proj(x + 0.45, 0, z)];
      poly(pts, C.prop); ink(pts, lw);
      ctx.fillStyle = C.rail;
      ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(1.5, top.s * 0.16), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = lw * 0.8; ctx.stroke();
    }
  } else {
    ctx.globalAlpha = clamp((FAR - z) / 40, 0, 1);
    ctx.fillStyle = C.rail; ctx.strokeStyle = C.rail;
    for (const side of [-1, 1]) {
      const a = proj(side * (TRACK + 1.4), 0, z), b = proj(side * (TRACK + 1.4), 1.9, z);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, a.s * 0.13); ctx.stroke();
      ctx.strokeStyle = C.rail; ctx.lineWidth = Math.max(1, a.s * 0.06); ctx.stroke();
      ctx.beginPath(); ctx.arc(b.x, b.y, Math.max(1.5, a.s * 0.13), 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, a.s * 0.035); ctx.stroke();
      glow(b.x, b.y, a.s * (0.55 + 0.5 * beat), C.railRGB, 0.55);
      ctx.fillStyle = C.rail;
    }
  }
  ctx.globalAlpha = 1;
}

function drawBackdrop() {
  const pan = pX1 * f;   // the far backdrop slides sideways as the route turns
  ctx.fillStyle = skyGrad; ctx.fillRect(0, 0, W, horizon + 1);
  ctx.fillStyle = C.sun;
  const sunY = horizon - H * (0.035 + 0.03 * Math.sin(S.dist / LEVEL_LEN * Math.PI));
  if (dots) {   // halftone across the upper sky
    ctx.save(); ctx.translate(-((pan * 0.3) % 24), horizon * 0.3);
    ctx.globalAlpha = 0.55; ctx.fillStyle = dots; ctx.fillRect(-24, 0, W + 48, 120);
    ctx.restore();
  }
  ctx.fillStyle = C.sun;
  ctx.beginPath(); ctx.arc(cx + W * 0.16 - S.camX * 4 - pan * 0.9, sunY, H * 0.075, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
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
    ctx.globalAlpha = fade * 0.4; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, nl.s * 0.04);
    ctx.beginPath(); ctx.moveTo(nl.x, nl.y); ctx.lineTo(nr.x, nr.y); ctx.stroke();
    ctx.globalAlpha = fade;
  }
  const fl = proj(-TRACK, 0, zf), fr = proj(TRACK, 0, zf), bl = proj(-TRACK, 0, z0), br = proj(TRACK, 0, z0);
  quad(fl, fr, br, bl, k % 2 === 0 ? C.band : C.track);
  // rails: a wide soft glow that pulses with the kick drum, then the bright line itself
  ctx.strokeStyle = C.rail;
  ctx.beginPath(); ctx.moveTo(fl.x, fl.y); ctx.lineTo(bl.x, bl.y); ctx.moveTo(fr.x, fr.y); ctx.lineTo(br.x, br.y);
  ctx.globalAlpha = fade * (0.16 + 0.3 * beat); ctx.lineWidth = clamp(bl.s * 0.1, 5, 12); ctx.stroke();
  // then the rail itself, bright on an ink line
  const rw = clamp(bl.s * 0.07, 2.5, 8);
  ctx.globalAlpha = fade; ctx.strokeStyle = INK; ctx.lineWidth = rw; ctx.stroke();
  ctx.strokeStyle = C.rail; ctx.lineWidth = rw * 0.45; ctx.stroke();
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

// Focus lines: ink wedges that close in on the vanishing point from the edges of the frame as
// speed builds, redrawn in new places several times a second like hand-drawn frames.
const rnd = (n) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
function drawStreaks() {
  const k = S.ram > 0 ? 1 : clamp((S.sv - 0.4) / 0.6, 0, 1);
  if (k <= 0) return;
  const tick = Math.floor(S.t * 14), N = 44;
  for (let i = 0; i < N; i++) {
    const h1 = rnd(i * 7.13 + tick * 3.7), h2 = rnd(i * 1.7 + tick * 0.61);
    const ang = (i + h1) / N * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
    // distance from the vanishing point to the edge of the frame along this direction
    const edge = Math.min((c > 0 ? W - cx : cx) / Math.max(1e-3, Math.abs(c)), (s > 0 ? H - horizon : horizon) / Math.max(1e-3, Math.abs(s)));
    const tip = edge * (1 - (0.08 + 0.3 * h2) * k), base = edge * 1.25, half = 0.004 + 0.011 * h1;
    const white = i % 5 === 0;
    ctx.fillStyle = white ? '#ffffff' : INK;
    ctx.globalAlpha = (white ? 0.55 : 0.8) * k;
    ctx.beginPath();
    ctx.moveTo(cx + c * tip, horizon + s * tip);
    ctx.lineTo(cx + Math.cos(ang - half) * base, horizon + Math.sin(ang - half) * base);
    ctx.lineTo(cx + Math.cos(ang + half) * base, horizon + Math.sin(ang + half) * base);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export { collectScenery, drawSceneryItem, drawBackdrop, drawSegment, drawDark, drawStreaks };
