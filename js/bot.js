// An autopilot that plays by the same rules as you: it only sets the inputs.
// Each step it looks at the next row, picks the cheapest way through, and drives there.

import { TRACK, MAX_SPEED } from './config.js';
import { clamp } from './util.js';
import { S, inp } from './state.js';
import { curvature } from './path.js';

const HALF = 0.5;   // half-width of the corridor the bot wants clear
const LOOK = 70;    // how far ahead it reads
const ROW = 7;      // boxes this close together are treated as one row

// What it takes to pass the row at sideways position x, and how far off the first thing in that lane is.
function wayThrough(row, x) {
  let need = 'free', z = Infinity;
  for (const b of row) {
    if (b.x1 <= x - HALF || b.x0 >= x + HALF) continue;
    const n = b.y0 >= 0.6 ? 'shrink' : b.y1 <= 0.6 ? 'jump' : 'blocked';
    if (n === 'blocked' || (need !== 'free' && need !== n)) return { need: 'blocked', z: 0 };
    need = n; z = Math.min(z, b.z);
  }
  return { need, z };
}

function botThink() {
  let z0 = Infinity;
  for (const b of S.boxes) if (!b.deco && b.z + b.d > -0.45 && b.z < z0) z0 = b.z;

  let tx = 0, need = 'free', zLane = Infinity;
  const ahead = z0 < LOOK;
  if (ahead) {
    const row = S.boxes.filter((b) => !b.deco && b.z + b.d > -0.45 && b.z < z0 + ROW);
    let best = Infinity;
    tx = S.px;
    for (let x = -TRACK + 0.6; x <= TRACK - 0.59; x += 0.2) {
      const w = wayThrough(row, x);
      if (w.need === 'blocked') continue;
      // prefer the nearest lane, then a clear one over a jump or a shrink
      const cost = Math.abs(x - S.px) + (w.need === 'jump' ? 0.8 : w.need === 'shrink' ? 0.5 : 0) + Math.abs(x) * 0.05;
      if (cost < best) { best = cost; tx = x; need = w.need; zLane = w.z; }
    }
  }

  // steer: aim for a sideways speed that closes the gap, and lean into the bend before it throws us
  const wantVx = clamp((tx - S.px) * 5, -9, 9);
  const lean = curvature(S.dist) * S.speed * S.speed * 1.3 / 26;
  inp.steer = clamp((wantVx - S.vx) / 5 + lean, -1, 1);

  // speed: a little faster than the dark, more if it is close; ease off if we cannot get across in time
  let cruise = clamp(S.chaseSp + 7, 13, 24);
  if (S.lead < 20) cruise = Math.min(MAX_SPEED, cruise + 5);
  const off = Math.abs(tx - S.px), tRow = z0 / Math.max(S.speed, 1);
  const late = ahead && off > 0.4 && tRow < off / 4 + 0.35;
  inp.brake = late && S.speed > 6;
  inp.throttle = late ? 0 : cruise / MAX_SPEED;

  if (need === 'jump' && S.grounded && zLane > 0 && zLane - 0.35 < S.speed * 0.26) S.jumpBuf = 0.12;
  inp.shrink = need === 'shrink' && zLane - 0.35 < S.speed * 0.4 + 0.5;
}

export { botThink };
