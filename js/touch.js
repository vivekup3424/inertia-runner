// Touch controls: no buttons. Wherever a thumb lands becomes its centre.
//
// Landscape, two thumbs:
//   left half  - drag sideways to steer; flick up to jump; flick down and hold to shrink
//   right half - slide up to run (further is faster); slide below where you started to ease off
//
// Portrait, one thumb anywhere:
//   drag sideways to steer, slide up to run, slide below the start to ease off,
//   and a fast flick up or down to jump or shrink. A flick is told from a slide by its speed,
//   and the thumb's centre moves with it so the flick does not also change your speed.

import { clamp } from './util.js';
import { S, inp } from './state.js';
import { canvas, ctx, W, H } from './camera.js';
import { pressJump } from './game.js';

const STEER_PX = 70;      // sideways drag for full steering
const THROTTLE_PX = 120;  // upward slide for full speed
const EASE_PX = 30;       // slide this far below the start point to ease off
const FLICK_PX = 45;      // a flick is at least this far...
const FLICK_MS = 120;     // ...within this time
const FLICK_PX_ONE = 60;  // one-thumb play shares the axis with the throttle, so flicks must be sharper
const UNSHRINK_PX = 30;   // come back up this far to stop shrinking

const thumbs = new Map();  // pointerId -> { side, ox, oy, x, y, trail, shrink, lowY, quiet }
const isTouch = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

// Turns the thumbs' positions into the same inputs the keyboard sets.
function apply() {
  let steer = 0, throttle = 0, brake = false, shrink = false;
  for (const t of thumbs.values()) {
    if (t.side !== 'throttle') {
      steer = clamp((t.x - t.ox) / STEER_PX, -1, 1);
      shrink = t.shrink;
    }
    if (t.side !== 'steer') {
      throttle = clamp((t.oy - t.y) / THROTTLE_PX, 0, 1);
      brake = !t.shrink && t.y - t.oy > EASE_PX;
    }
  }
  inp.steer = steer; inp.throttle = throttle; inp.brake = brake; inp.shrink = shrink;
}

function down(e) {
  if (S.mode !== 'play' || S.paused) return;
  const side = H > W ? 'both' : e.clientX < W / 2 ? 'steer' : 'throttle';
  for (const t of thumbs.values()) if (t.side === side || t.side === 'both' || side === 'both') return;   // one thumb per job
  thumbs.set(e.pointerId, {
    side, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY,
    trail: [{ t: e.timeStamp, x: e.clientX, y: e.clientY }], shrink: false, lowY: 0, quiet: 0,
  });
  if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  apply();
}

function move(e) {
  const t = thumbs.get(e.pointerId);
  if (!t) return;
  // for a moment after a flick the centre keeps following the thumb, so the flick's
  // follow-through does not leak into the throttle
  if (e.timeStamp <= t.quiet) t.oy += e.clientY - t.y;
  t.x = e.clientX; t.y = e.clientY;
  if (t.side !== 'throttle') {
    // flicks are read from the steering thumb; in two-thumb play its up and down mean nothing else
    const now = e.timeStamp, one = t.side === 'both';
    t.trail.push({ t: now, x: t.x, y: t.y });
    // keep one sample from before the window: where the thumb was resting when the flick began
    while (t.trail.length > 2 && now - t.trail[1].t > FLICK_MS) t.trail.shift();
    const dx = t.x - t.trail[0].x, dy = t.y - t.trail[0].y;
    if (now > t.quiet && Math.abs(dy) >= (one ? FLICK_PX_ONE : FLICK_PX) && Math.abs(dy) > 1.5 * Math.abs(dx)) {
      t.oy += dy;   // the centre follows the flick, so one-thumb speed is left as it was
      t.trail.length = 0; t.trail.push({ t: now, x: t.x, y: t.y });
      t.quiet = now + 150;
      if (dy > 0) { t.shrink = true; t.lowY = t.y; }
      else if (t.shrink) t.shrink = false;   // flicking up out of a shrink just stands you back up
      else pressJump();
    }
    if (t.shrink) {
      t.lowY = Math.max(t.lowY, t.y);
      if (t.y < t.lowY - UNSHRINK_PX) { t.shrink = false; t.oy += t.y - t.lowY; }
    }
  }
  apply();
}

function up(e) {
  if (thumbs.delete(e.pointerId)) apply();
}

function clearTouches() {
  thumbs.clear();
  apply();
}

function initTouch() {
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
}

// A faint guide under each thumb, and a hint on a side that is not being used yet.
function drawTouchUI() {
  if (S.mode !== 'play') return;
  let steering = false, running = false;
  ctx.lineCap = 'round';
  for (const t of thumbs.values()) {
    ctx.strokeStyle = '#f6f1ff'; ctx.lineWidth = 3; ctx.globalAlpha = 0.25;
    ctx.beginPath();
    if (t.side !== 'throttle') { steering = true; ctx.moveTo(t.ox - STEER_PX, t.oy); ctx.lineTo(t.ox + STEER_PX, t.oy); }
    if (t.side !== 'steer') { running = true; ctx.moveTo(t.ox, t.oy); ctx.lineTo(t.ox, t.oy - THROTTLE_PX); }
    ctx.stroke();
    const kx = t.side === 'throttle' ? t.ox : t.ox + inp.steer * STEER_PX;
    const ky = t.side === 'steer' ? t.oy : t.oy - inp.throttle * THROTTLE_PX + (inp.brake ? EASE_PX : 0);
    ctx.globalAlpha = 0.55; ctx.fillStyle = t.shrink ? '#ff5fa2' : inp.brake ? '#ffb347' : '#f6f1ff';
    ctx.beginPath(); ctx.arc(kx, ky, 18, 0, Math.PI * 2); ctx.fill();
  }
  ctx.lineCap = 'butt';
  if (isTouch) {
    ctx.font = '600 14px ui-rounded, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#f6f1ff'; ctx.globalAlpha = 0.75;
    if (H > W) {
      if (!running && (S.speed < 1 || S.t < 12)) {
        ctx.fillText('slide up to run · drag to steer', W * 0.5, H * 0.86 - 20);
        ctx.fillText('flick up to jump · flick down, hold to shrink', W * 0.5, H * 0.86);
      }
    } else {
      if (!running && S.speed < 1) ctx.fillText('right thumb: slide up to run', W * 0.75, H * 0.82);
      if (!steering && S.t < 12) {
        ctx.fillText('left thumb: drag to steer', W * 0.25, H * 0.82 - 20);
        ctx.fillText('flick up to jump · flick down, hold to shrink', W * 0.25, H * 0.82);
      }
    }
  }
  ctx.globalAlpha = 1;
}

export { initTouch, clearTouches, drawTouchUI };
