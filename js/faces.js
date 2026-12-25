// The runner's expressions.

import { clamp } from './util.js';
import { S } from './state.js';
import { ctx } from './camera.js';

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

export { FACE_NAMES, drawFace };
