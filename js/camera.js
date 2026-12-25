// The canvas, the camera and the projection from track coordinates to the screen,
// plus the few drawing primitives everything else is built from.

import { CAM_H, CAM_D, NEAR } from './config.js';
import { clamp, rand } from './util.js';
import { S } from './state.js';
import { pathX, pathY, slope } from './path.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// screen metrics, set by resize()
let W = 0, H = 0, f = 0, horizon = 0, cx = 0;
// per-frame camera, set by updateCamera()
let camD = CAM_D, near = NEAR, fK = 1, shX = 0, shY = 0;
let pX0 = 0, pX1 = 0, pY0 = 0, pY1 = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  f = Math.min(H * 0.9, W * 0.75);
  horizon = clamp(H * 0.74 - CAM_H * f / CAM_D, H * 0.3, H * 0.48);
  cx = W / 2;
}

function updateCamera() {
  const k = S.shake * 22;
  shX = k ? rand(-k, k) : 0; shY = k ? rand(-k, k) : 0;
  // dolly zoom: the faster you go, the closer and wider the camera, so the world stretches away
  fK = 1 - 0.4 * S.sv; camD = CAM_D * fK; near = -camD + 0.7;
  // The camera looks along the route where the player stands, so the track ahead swings and
  // rises relative to that heading. pX1 is the heading, used to pan the far backdrop.
  const d = S.dist + S.pathOff;
  pX0 = pathX(d); pX1 = pathX(d + 0.5) - pathX(d - 0.5);
  pY0 = pathY(d); pY1 = slope(d);
}

function proj(x, y, z) {
  const s = f * fK / (z + camD), d = S.dist + S.pathOff + z;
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
function poly(pts, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fill();
}

export { canvas, ctx, W, H, f, horizon, cx, camD, near, pX1, resize, updateCamera, proj, quad, roundRect, poly };
