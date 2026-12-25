// The runner, seen from behind: an original character in a cream jacket and a long red scarf.
// Full size it is a lanky sprinter with its arms swept back. Shrunk it is the same person as a
// baby: huge head, chubby cheeks, stubby arms out sideways and tiny feet going twice as fast.
// Everything is drawn in track units, feet at the origin, and blends between the two as it changes.

import { SMALL, INK } from './config.js';
import { clamp, lerp } from './util.js';
import { S } from './state.js';
import { ctx } from './camera.js';
import { drawFace } from './faces.js';

const SKIN = '#ffcf9e', JACKET = '#fdfaf0', JACKET_SH = '#cfc6e6', HAIR = '#2b2350', HAIR_HI = '#6a5ad0';
const SCARF = '#ff2d55', LEGS = '#2b2350', SHOE = '#ff2d55', O = 0.03;

const grown = () => clamp((S.scale - SMALL) / (1 - SMALL), 0, 1);   // 0 baby .. 1 full size
const runnerHeight = () => lerp(0.58, 1.3, grown());

// a limb: a thick rounded line with an ink edge
function limb(pts, w, col) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = INK; ctx.lineWidth = w + O * 2; ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
}
function blob(x, y, rx, ry, col) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = col; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = O; ctx.stroke();
}
// hair from behind: the back of the head with spikes over the top (one tall tuft in the middle)
function hair(cy, R, a) {
  const n = 5, A0 = -170 * Math.PI / 180, span = 160 * Math.PI / 180;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const b = A0 + span * i / n, m = b + span / n / 2;
    const tip = R * (i === 2 ? lerp(1.6, 1.5, a) : lerp(1.1, 1.4, a));
    if (i === 0) ctx.moveTo(Math.cos(b) * R, cy + Math.sin(b) * R); else ctx.lineTo(Math.cos(b) * R, cy + Math.sin(b) * R);
    ctx.lineTo(Math.cos(m) * tip, cy + Math.sin(m) * tip);
  }
  ctx.arc(0, cy, R, A0 + span, A0 + Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = HAIR; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = O; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = HAIR_HI; ctx.lineWidth = O; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(0, cy, R * 0.68, -2.7, -1.9); ctx.stroke();
}

function drawRunner() {
  const a = grown(), air = !S.grounded;
  const hh = lerp(0.58, 1.3, a), R = lerp(0.19, 0.14, a), legLen = lerp(0.1, 0.6, a);
  const torso = hh - R * 2 - legLen, shW = lerp(0.26, 0.44, a), hipW = lerp(0.22, 0.28, a);
  const amp = Math.min(1, S.speed / 6);            // how hard it is running
  const ph = S.dist * lerp(1.3, 0.6, a);           // the baby's legs go twice as fast
  const bob = air ? 0 : Math.abs(Math.sin(ph)) * 0.04 * amp * lerp(0.5, 1, a);
  const hipY = -legLen - bob, shY = hipY - torso, headY = shY - R * 0.85;

  // legs: one planted, one kicked up behind (we see the sole)
  for (const sg of [-1, 1]) {
    const t = Math.sin(ph + (sg > 0 ? Math.PI : 0));
    const lift = air ? legLen * 0.4 : Math.max(0, -t) * legLen * 0.5 * amp;
    const hx = sg * hipW * 0.3, fx = hx + sg * 0.03, fy = -lift - 0.035;
    limb([[hx, hipY], [hx + sg * 0.06 * amp * (lift > 0 ? 1 : 0.3), (hipY + fy) / 2 - lift * 0.2], [fx, fy]], lerp(0.09, 0.12, a), LEGS);
    blob(fx, fy, lerp(0.06, 0.075, a), 0.04 + lift * 0.12, SHOE);
  }

  // jacket: flat cream, the right side in shadow, a red chevron on the back
  const hem = hipY + 0.04;
  const body = [[-hipW / 2, hem], [-shW / 2, shY + 0.04], [-shW / 2 + 0.05, shY], [shW / 2 - 0.05, shY], [shW / 2, shY + 0.04], [hipW / 2, hem]];
  const path = (pts) => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
  path(body); ctx.fillStyle = JACKET; ctx.fill();
  path([[shW * 0.14, shY], [shW / 2 - 0.05, shY], [shW / 2, shY + 0.04], [hipW / 2, hem], [hipW * 0.14, hem]]); ctx.fillStyle = JACKET_SH; ctx.fill();
  path(body); ctx.strokeStyle = INK; ctx.lineWidth = O; ctx.lineJoin = 'round'; ctx.stroke();
  const my = (shY + hem) / 2, cw = shW * 0.2;
  ctx.strokeStyle = SCARF; ctx.lineWidth = lerp(0.025, 0.045, a); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-cw, my + cw * 0.5); ctx.lineTo(0, my - cw * 0.5); ctx.lineTo(cw, my + cw * 0.5); ctx.stroke();

  // head: neck, ears, the baby's cheeks showing round the sides, then hair
  limb([[0, shY + 0.01], [0, shY - 0.05]], 0.08, SKIN);
  if (a < 0.95) for (const sg of [-1, 1]) blob(sg * R * 0.82, headY + R * 0.42, R * 0.36 * (1 - a), R * 0.3 * (1 - a), SKIN);
  for (const sg of [-1, 1]) blob(sg * R * 0.97, headY + R * 0.1, 0.035, 0.045, SKIN);
  hair(headY, R, a);

  // arms: swept back and low when grown, stubby and flapping out sideways as a baby
  for (const sg of [-1, 1]) {
    const sx = sg * shW / 2, sy = shY + 0.05, lift = air ? 0.1 : 0;
    const gx = sx + sg * 0.2, gy = sy + 0.36 + Math.sin(ph + (sg > 0 ? 0 : Math.PI)) * 0.03 * amp - lift;
    const bx = sx + sg * 0.13, by = sy - 0.02 + Math.sin(ph * 2 + sg) * 0.05 * amp - lift;
    const hx = lerp(bx, gx, a), hy = lerp(by, gy, a);
    limb([[sx, sy], [(sx + hx) / 2 + sg * 0.04 * a, (sy + hy) / 2], [hx, hy]], lerp(0.07, 0.1, a), JACKET);
    blob(hx, hy, lerp(0.04, 0.05, a), lerp(0.04, 0.05, a), SKIN);
  }

  // scarf: hangs down the back at rest, streams out as speed builds. Far too long for the baby.
  const sv = Math.min(1, S.sv), wv = Math.sin(S.t * 11) * 0.05 * (0.3 + sv), dir = -clamp(S.vx * 0.03, -0.3, 0.3);
  const ny = shY - 0.02;
  limb([[-R * 0.5, ny], [R * 0.5, ny]], 0.08, SCARF);
  ctx.beginPath(); ctx.moveTo(0.05, ny);
  ctx.quadraticCurveTo(0.2 + 0.1 * sv + dir, ny + 0.02 + 0.1 * (1 - sv), 0.3 + 0.32 * sv + dir * 1.5 + wv, ny + 0.06 + 0.32 * (1 - sv) + wv);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.09 + O * 2; ctx.stroke();
  ctx.strokeStyle = SCARF; ctx.lineWidth = 0.09; ctx.stroke();
}

// The runner's face, shown in a panel in the corner (the runner itself has its back to us).
function drawPortrait(x, y, s) {
  const a = grown(), R = s * lerp(0.43, 0.33, a), cy = -s * lerp(0.47, 0.5, a);
  ctx.save();
  ctx.translate(x + s / 2, y + s);
  ctx.beginPath(); ctx.rect(-s / 2, -s, s, s); ctx.fillStyle = '#ffe14d'; ctx.fill(); ctx.clip();
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  // shoulders and scarf
  ctx.beginPath(); ctx.ellipse(0, 0, s * lerp(0.3, 0.46, a), s * 0.2, 0, 0, Math.PI * 2); ctx.fillStyle = JACKET; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, -s * 0.16, s * 0.22, s * 0.07, 0, 0, Math.PI * 2); ctx.fillStyle = SCARF; ctx.fill(); ctx.stroke();
  // face
  ctx.beginPath(); ctx.ellipse(0, cy, R, R * lerp(0.92, 1.06, a), 0, 0, Math.PI * 2); ctx.fillStyle = SKIN; ctx.fill(); ctx.stroke();
  if (a < 0.9) {   // baby blush
    ctx.fillStyle = 'rgba(255,90,120,' + (0.5 * (1 - a)).toFixed(2) + ')';
    for (const sg of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sg * R * 0.6, cy + R * 0.3, R * 0.2, R * 0.13, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  const fw = R * lerp(2.5, 1.9, a), fh = R * 2;   // the baby's eyes are bigger and wider apart
  ctx.save(); ctx.translate(0, cy + fh * 0.56); drawFace(fw, fh); ctx.restore();
  // fringe: spikes over the forehead, just a wisp on the baby
  const valley = cy - R * lerp(0.72, 0.5, a), tip = cy - R * lerp(0.55, 0.12, a);
  ctx.beginPath(); ctx.arc(0, cy, R * 1.05, Math.PI, Math.PI * 2);
  for (let i = 0; i <= 4; i++) {
    const xv = R * 1.05 - i * (R * 2.1 / 4);
    ctx.lineTo(xv, valley);
    if (i < 4) ctx.lineTo(xv - R * 0.3, tip);
  }
  ctx.closePath(); ctx.fillStyle = HAIR; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeRect(x, y, s, s);
}

export { drawRunner, drawPortrait, runnerHeight };
