// The things on the track: obstacles, sparks and the runner.

import { CAM_H, FAR, PW, PH, COL, INK } from './config.js';
import { clamp } from './util.js';
import { S } from './state.js';
import { ctx, near, proj, quad, roundRect, glow, ink, hatch } from './camera.js';
import { drawRunner, runnerHeight } from './runner.js';

// A block in the comic-book manner: flat colour, ink outlines, hatched sides and a band of shadow.
function drawBox(b) {
  const zn = Math.max(b.z, near), zf = b.z + b.d;
  if (zf <= zn) return;
  const c = COL[b.kind];
  ctx.globalAlpha = clamp((FAR - b.z) / 30, 0, 1);
  if (b.y0 > 0) {
    quad(proj(b.x0, 0, zn), proj(b.x1, 0, zn), proj(b.x1, 0, zf), proj(b.x0, 0, zf), 'rgba(13,7,24,0.45)');
  }
  const bl = proj(b.x0, b.y0, zn), br = proj(b.x1, b.y0, zn), tr = proj(b.x1, b.y1, zn), tl = proj(b.x0, b.y1, zn);
  const lw = clamp(tl.s * 0.045, 1, 4.5);
  for (const x of [b.x0 > S.camX ? b.x0 : null, b.x1 < S.camX ? b.x1 : null]) {
    if (x === null) continue;
    const p0 = proj(x, b.y0, zn), p1 = proj(x, b.y1, zn), p2 = proj(x, b.y1, zf), p3 = proj(x, b.y0, zf);
    quad(p0, p1, p2, p3, c.side); ink([p0, p1, p2, p3], lw);
    hatch(p0, p1, p2, p3, 4, lw * 0.5);
  }
  if (b.y1 < CAM_H) {
    const f0 = proj(b.x0, b.y1, zf), f1 = proj(b.x1, b.y1, zf);
    quad(tl, tr, f1, f0, c.top); ink([tl, tr, f1, f0], lw);
  }
  if (b.z >= near) {
    quad(bl, br, tr, tl, c.front);
    const y = b.y0 + (b.y1 - b.y0) * 0.28, sl = proj(b.x0, y, zn), sr = proj(b.x1, y, zn);
    quad(bl, br, sr, sl, c.side);                                  // shadow along the foot
    if (b.x1 - b.x0 > 0.6) hatch(sl, proj(b.x0, y + (b.y1 - b.y0) * 0.2, zn), proj(b.x1, y + (b.y1 - b.y0) * 0.2, zn), sr, Math.round((b.x1 - b.x0) * 2.5), lw * 0.45);
    ink([bl, br, tr, tl], lw);
  }
  ctx.globalAlpha = 1;
}

function drawSpark(s) {
  const p = proj(s.x, s.y + Math.sin(S.t * 5 + s.ph) * 0.06, s.z);
  const r = Math.max(1.5, p.s * 0.16);
  ctx.globalAlpha = clamp((FAR - s.z) / 30, 0, 1);
  glow(p.x, p.y, r * 3.2, '255,220,90', 0.6);
  // a four-point sparkle
  const R = r * 1.7, q = r * 0.5;
  ctx.fillStyle = '#fff2a8';
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - R); ctx.lineTo(p.x + q, p.y - q); ctx.lineTo(p.x + R, p.y); ctx.lineTo(p.x + q, p.y + q);
  ctx.lineTo(p.x, p.y + R); ctx.lineTo(p.x - q, p.y + q); ctx.lineTo(p.x - R, p.y); ctx.lineTo(p.x - q, p.y - q);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, r * 0.22); ctx.stroke();
  ctx.globalAlpha = 1;
}

const POWER = {
  ram:    { rgb: '255,122,61',  fill: '#ff7a3d' },
  shield: { rgb: '95,212,255',  fill: '#5fd4ff' },
  magnet: { rgb: '199,125,255', fill: '#c77dff' },
};

// A spinning gem with a simple mark: chevrons (ram), ring (shield), horseshoe (magnet).
function drawPickup(k) {
  const p = proj(k.x, k.y + Math.sin(S.t * 3 + k.z) * 0.08, k.z), c = POWER[k.kind];
  const r = Math.max(4, p.s * 0.42), spin = 0.35 + 0.65 * Math.abs(Math.cos(S.t * 2.4));   // turns, but never edge-on
  ctx.globalAlpha = clamp((FAR - k.z) / 30, 0, 1);
  glow(p.x, p.y, r * 3, c.rgb, 0.7);
  ctx.fillStyle = c.fill;
  ctx.beginPath(); ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x + r * spin, p.y); ctx.lineTo(p.x, p.y + r); ctx.lineTo(p.x - r * spin, p.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * 0.16); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, r * 0.14); ctx.lineCap = 'round';
  const m = r * 0.34 * Math.abs(spin);
  ctx.beginPath();
  if (k.kind === 'ram') { for (const o of [-0.5, 0.5]) { ctx.moveTo(p.x - m + o * m, p.y - m); ctx.lineTo(p.x + o * m, p.y); ctx.lineTo(p.x - m + o * m, p.y + m); } }
  else if (k.kind === 'shield') ctx.ellipse(p.x, p.y, m, r * 0.34, 0, 0, Math.PI * 2);
  else { ctx.ellipse(p.x, p.y, m, r * 0.34, 0, Math.PI, 0); ctx.moveTo(p.x - m, p.y); ctx.lineTo(p.x - m, p.y + r * 0.3); ctx.moveTo(p.x + m, p.y); ctx.lineTo(p.x + m, p.y + r * 0.3); }
  ctx.stroke();
  ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
}

// A ribbon of where the runner has just been, stronger the faster it goes. w is in track units.
function drawTrail(w) {
  const n = S.trail.length;
  if (n < 2 || S.sv < 0.25) return;
  const rgb = S.ram > 0 ? POWER.ram.rgb : '246,241,255';
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n - 1; i++) {
    const z0 = -i * 0.42, z1 = -(i + 1) * 0.42;
    if (z1 < near + 0.2) break;
    const a = proj(S.trail[i], 0.02, z0), b = proj(S.trail[i + 1], 0.02, z1);
    const k = (1 - i / n) * (1 - i / n) * Math.min(1, S.sv) * (S.ram > 0 ? 0.4 : 0.13);
    const wa = w * (1 - i / n) * a.s, wb = w * (1 - (i + 1) / n) * b.s;
    ctx.fillStyle = 'rgba(' + rgb + ',' + k.toFixed(3) + ')';
    ctx.beginPath(); ctx.moveTo(a.x - wa, a.y); ctx.lineTo(a.x + wa, a.y); ctx.lineTo(b.x + wb, b.y); ctx.lineTo(b.x - wb, b.y); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
}

function drawPlayer() {
  const g = proj(S.px, 0, 0), p = proj(S.px, S.py, 0);
  const st = S.grounded ? 0 : clamp(S.vy * 0.02, -0.15, 0.2);
  const sx = (1 + S.squash * 0.3) * (1 - st * 0.6), sy = (1 - S.squash * 0.3) * (1 + st);
  const h = runnerHeight() * p.s * sy, w = Math.min(h, 0.75 * p.s) * 0.7;

  drawTrail(PW * S.scale * 0.4);   // half-width in track units
  const sh = clamp(1 - S.py * 0.3, 0.4, 1);
  ctx.fillStyle = 'rgba(13,7,24,' + (0.7 * sh).toFixed(3) + ')';
  ctx.beginPath(); ctx.ellipse(g.x, g.y, p.s * 0.34 * sh, p.s * 0.09 * sh, 0, 0, Math.PI * 2); ctx.fill();

  // the body leans: its top lags behind the sideways motion
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.transform(1, 0, clamp(S.vx * 0.03, -0.35, 0.35), 1, 0, 0);
  ctx.scale(p.s * sx, p.s * sy);
  drawRunner();
  ctx.restore();

  // power-ups in effect: a hot glow (ram), a bubble (shield), a pulsing ring (magnet)
  const cy = p.y - h / 2, R = Math.max(w, h) * 0.78;
  if (S.ram > 0) glow(p.x, cy, R * 2.2, POWER.ram.rgb, 0.55);
  if (S.shield) {
    glow(p.x, cy, R * 1.6, POWER.shield.rgb, 0.3);
    ctx.strokeStyle = POWER.shield.fill; ctx.lineWidth = 3; ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.arc(p.x, cy, R, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (S.magnet > 0) {
    const u = (S.t * 1.5) % 1;
    ctx.strokeStyle = POWER.magnet.fill; ctx.lineWidth = 2; ctx.globalAlpha = 0.7 * (1 - u);
    ctx.beginPath(); ctx.arc(p.x, cy, R * (2.2 - 1.2 * u), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
}

export { drawBox, drawSpark, drawPickup, drawPlayer };
