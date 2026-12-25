// The things on the track: obstacles, sparks and the runner.

import { CAM_H, FAR, PW, PH, COL } from './config.js';
import { clamp } from './util.js';
import { S } from './state.js';
import { ctx, near, proj, quad, roundRect } from './camera.js';
import { drawFace } from './faces.js';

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

export { drawBox, drawSpark, drawPlayer };
