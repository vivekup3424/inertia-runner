// Obstacle rows and the sparks that go with them.

import { TRACK } from './config.js';
import { clamp, lerp, rand, weighted } from './util.js';
import { S } from './state.js';

function addBox(x0, x1, y0, y1, z, d, kind, deco) {
  S.boxes.push({ x0, x1, y0, y1, z, d, kind, deco: !!deco });
}
function addSparks(x, y, z, n, dz) {
  for (let i = 0; i < n; i++) S.sparks.push({ x, y, z: z + i * dz, ph: Math.random() * 6 });
}
function wallWithGap(z, gc, gw) {
  const a = gc - gw / 2, b = gc + gw / 2;
  if (a > -TRACK + 0.05) addBox(-TRACK, a, 0, 2.4, z, 0.6, 'wall');
  if (b < TRACK - 0.05) addBox(b, TRACK, 0, 2.4, z, 0.6, 'wall');
}
// Keeps consecutive openings within sideways reach of each other.
function pickGap(gw) {
  const lim = TRACK - gw / 2;
  const g = clamp(S.lastGap + rand(-3.2, 3.2), -lim, lim);
  S.lastGap = g;
  return g;
}
function posts(z) {
  addBox(-TRACK - 0.3, -TRACK, 0, 1.5, z, 0.5, 'post', true);
  addBox(TRACK, TRACK + 0.3, 0, 1.5, z, 0.5, 'post', true);
}

function spawnRow(z) {
  const d = clamp(S.dist / 3200, 0, 1);
  S.rows++;
  const opts = [['gate', 3], ['hurdle', 3]];
  if (S.rows > 3) opts.push(['beam', 3], ['pillar', 2], ['blocks', 2]);
  if (d > 0.12) opts.push(['split', 2]);
  if (d > 0.25) opts.push(['slot', 2]);
  if (d > 0.4) opts.push(['gatehurdle', 2]);
  let type = weighted(opts);
  if (type === S.lastType) type = weighted(opts);
  S.lastType = type;
  const bonus = Math.random() < 0.55;

  if (type === 'gate') {
    const gw = lerp(2.1, 1.5, d), gc = pickGap(gw);
    wallWithGap(z, gc, gw);
    if (bonus) addSparks(gc, 0.5, z - 3, 3, 3);
  } else if (type === 'hurdle') {
    addBox(-TRACK, TRACK, 0, 0.55, z, 0.5, 'hurdle');
    if (bonus) addSparks(rand(-2, 2), 1.25, z - 1.5, 3, 1.6);
  } else if (type === 'beam') {
    addBox(-TRACK, TRACK, 0.62, 1.5, z, 0.5, 'beam');
    posts(z);
    if (bonus) addSparks(rand(-2, 2), 0.25, z - 2, 3, 2.2);
  } else if (type === 'pillar') {
    const w = rand(1.4, 2.4);
    const x = clamp(S.lastGap + rand(-0.8, 0.8), -TRACK + w / 2, TRACK - w / 2);
    addBox(x - w / 2, x + w / 2, 0, 2.4, z, 0.6, 'wall');
    const leftRoom = x - w / 2 + TRACK, rightRoom = TRACK - (x + w / 2);
    S.lastGap = leftRoom > rightRoom ? -TRACK + leftRoom / 2 : TRACK - rightRoom / 2;
    if (bonus) addSparks(S.lastGap, 0.5, z - 3, 3, 3);
  } else if (type === 'blocks') {
    const n = d > 0.5 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const x = rand(-TRACK + 0.55, TRACK - 0.55);
      addBox(x - 0.55, x + 0.55, 0, 0.55, z + i * rand(1.5, 3), 0.9, 'hurdle');
    }
  } else if (type === 'split') {
    const beamLeft = Math.random() < 0.5;
    const bx0 = beamLeft ? -TRACK : 0, hx0 = beamLeft ? 0 : -TRACK;
    addBox(bx0, bx0 + TRACK, 0.62, 1.5, z, 0.5, 'beam');
    addBox(hx0, hx0 + TRACK, 0, 0.55, z, 0.5, 'hurdle');
    posts(z);
  } else if (type === 'slot') {
    const gw = 1.5, gc = pickGap(gw);
    wallWithGap(z, gc, gw);
    addBox(gc - gw / 2, gc + gw / 2, 0.62, 1.5, z, 0.6, 'beam');
    if (bonus) addSparks(gc, 0.25, z - 3, 3, 3);
  } else {
    const gw = 2.1, gc = pickGap(gw);
    wallWithGap(z, gc, gw);
    addBox(gc - gw / 2, gc + gw / 2, 0, 0.55, z, 0.6, 'hurdle');
    if (bonus) addSparks(gc, 1.25, z - 1.5, 3, 1.6);
  }
  // Rows are spaced for the pace the run demands, not the pace you happen to be at.
  return lerp(1.15, 0.72, d) * lerp(16, 28, d) + rand(0, 4);
}

export { spawnRow };
