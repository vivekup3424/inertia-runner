// Builds the obstacle rows, spark lines and finish arches the route asks for.

import { TRACK } from './config.js';
import { clamp, lerp, rand } from './util.js';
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
  const reach = lerp(1.8, 3.2, clamp(S.dist / 6000, 0, 1));   // early gaps stay close to the last one
  const g = clamp(S.lastGap + rand(-reach, reach), -lim, lim);
  S.lastGap = g;
  return g;
}
function posts(z) {
  addBox(-TRACK - 0.3, -TRACK, 0, 1.5, z, 0.5, 'post', true);
  addBox(TRACK, TRACK + 0.3, 0, 1.5, z, 0.5, 'post', true);
}

// Builds one row at distance z ahead. The route decides which type goes where (see path.js).
function spawnRow(z, row) {
  const d = clamp(S.dist / 6000, 0, 1);   // how hard the run has become: gaps narrow with it
  const type = row.type;
  if (type === 'gate') {
    const gw = lerp(3.0, 1.8, d);
    wallWithGap(z, pickGap(gw), gw);
  } else if (type === 'hurdle') {
    addBox(-TRACK, TRACK, 0, 0.55, z, 0.5, 'hurdle');
  } else if (type === 'beam') {
    addBox(-TRACK, TRACK, 0.62, 1.5, z, 0.5, 'beam');
    posts(z);
  } else if (type === 'pillar') {
    const w = rand(1.2, lerp(1.8, 2.4, d));
    const x = clamp(S.lastGap + rand(-0.8, 0.8), -TRACK + w / 2, TRACK - w / 2);
    addBox(x - w / 2, x + w / 2, 0, 2.4, z, 0.6, 'wall');
    const leftRoom = x - w / 2 + TRACK, rightRoom = TRACK - (x + w / 2);
    S.lastGap = leftRoom > rightRoom ? -TRACK + leftRoom / 2 : TRACK - rightRoom / 2;
  } else if (type === 'split') {
    // one half to jump, the other to shrink under
    const beamLeft = Math.random() < 0.5;
    const bx0 = beamLeft ? -TRACK : 0, hx0 = beamLeft ? 0 : -TRACK;
    addBox(bx0, bx0 + TRACK, 0.62, 1.5, z, 0.5, 'beam');
    addBox(hx0, hx0 + TRACK, 0, 0.55, z, 0.5, 'hurdle');
    posts(z);
  } else if (type === 'gatehurdle') {
    // a gap with a hurdle in it
    const gw = 2.4, gc = pickGap(gw);
    wallWithGap(z, gc, gw);
    addBox(gc - gw / 2, gc + gw / 2, 0, 0.55, z, 0.6, 'hurdle');
  } else if (type === 'power') {
    S.pickups.push({ x: row.x, y: 0.75, z, kind: row.kind });
  } else if (type === 'sparks') {
    addSparks(row.x, 0.5, z, row.n, 4);
  } else if (type === 'arch') {
    // the finish of a level: nothing to hit, just something to run through
    addBox(-TRACK - 0.7, -TRACK - 0.2, 0, 4.2, z, 0.5, 'arch', true);
    addBox(TRACK + 0.2, TRACK + 0.7, 0, 4.2, z, 0.5, 'arch', true);
    addBox(-TRACK - 0.7, TRACK + 0.7, 4.2, 4.8, z, 0.5, 'arch', true);
  }
}

export { spawnRow };
