// The route. A level is a sequence of named sections (a sweep, a tight bend, a crest...), each
// with its own shape and its own obstacles placed where that shape makes them interesting.
// Sections are generated a level at a time, well ahead of the runner, and sampled once per unit
// of distance into the centre line (sideways X, height Y) that the camera and physics read.

import { LEVEL_LEN } from './config.js';
import { rand, weighted } from './util.js';

// bend(u) is curvature and grade(u) is slope along the section, u running 0..1.
// Both start and end at zero so sections join smoothly.
const SECTIONS = {
  straight: { len: [50, 80] },
  sweep:    { len: [90, 120],  bend: (u) => 0.0035 * Math.sin(Math.PI * u) },
  hairpin:  { len: [55, 70],   bend: (u) => 0.009 * Math.sin(Math.PI * u), cue: 'Tight bend', hard: true },
  sbend:    { len: [100, 120], bend: (u) => 0.006 * Math.sin(2 * Math.PI * u), cue: 'S-bends', hard: true },
  crest:    { len: [70, 90],   grade: (u) => 0.1 * Math.sin(2 * Math.PI * u), cue: 'Crest' },
  descent:  { len: [100, 120], grade: (u) => -0.07 * Math.sin(Math.PI * u) },
  climb:    { len: [80, 100],  grade: (u) => 0.06 * Math.sin(Math.PI * u) },
  gauntlet: { len: [120, 140], cue: 'Gauntlet', hard: true },
};

// What each level is made of, and which obstacles it is allowed to use. Each level is about something.
const ALL_KINDS = ['gate', 'hurdle', 'beam', 'pillar'];
const LEVELS = [
  // Dusk: gentle bends and hurdles - learn to carry speed
  { mix: [['sweep', 4], ['straight', 2], ['crest', 2], ['climb', 1], ['descent', 1]], kinds: ['gate', 'hurdle'] },
  // Neon Night: tight and twisting - learn to go small to turn
  { mix: [['sbend', 4], ['hairpin', 3], ['sweep', 2], ['straight', 1]], kinds: ['gate', 'hurdle', 'beam'] },
  // Ember: hills - weight gains on the way down and pays on the way up
  { mix: [['crest', 4], ['descent', 3], ['climb', 3], ['sweep', 2]], kinds: ALL_KINDS },
  // Glacier: long fast bends and gauntlets
  { mix: [['sweep', 3], ['sbend', 2], ['gauntlet', 3], ['straight', 1]], kinds: ALL_KINDS },
  // Dawn: everything
  { mix: [['sweep', 2], ['sbend', 2], ['hairpin', 2], ['crest', 2], ['descent', 1], ['climb', 1], ['gauntlet', 2]], kinds: ALL_KINDS },
];

let X, Y, K, G;          // centre line, curvature and grade, one sample per unit of distance
let heading, planned;    // running heading while generating; number of levels generated
let rows, cues;          // obstacle rows and on-screen warnings still to come, in distance order
let lastPower;           // where the last power-up was placed
const POWERS = ['ram', 'shield', 'magnet'];

function resetPath() {
  X = [0]; Y = [0]; K = []; G = [];
  heading = 0; planned = 0; rows = []; cues = []; lastPower = -120;
  ensurePath(500);
}

// Obstacles for one section. dir is which way it bends (+1 right), so the inside of the bend is x = dir.
// Each section has a signature placement, then the rest of it is filled at the level's cadence.
function layout(name, start, len, dir, kinds, level) {
  const out = [], placed = [];
  const pick = (want) => (kinds.includes(want) ? want : 'hurdle');
  const any = () => kinds[Math.floor(Math.random() * kinds.length)];
  const row = (p, type) => { placed.push(p); out.push({ dist: start + p, type }); };
  // a line of sparks along the inside of a bend: the fast line, and the hard one to hold
  const line = (u0, u1) => out.push({ dist: start + len * u0, type: 'sparks', x: dir * 1.9, n: Math.floor(len * (u1 - u0) / 4) });
  const gap = Math.max(24, 34 - level * 1.5) * (name === 'gauntlet' ? 0.75 : 1);
  // fills the stretch between fractions a and b, keeping clear of what is already placed
  const fill = (a, b, types) => {
    for (let p = len * a + rand(8, 16); p < len * b - 6; p += gap + rand(0, 6)) {
      if (placed.some((q) => Math.abs(q - p) < 16)) continue;
      row(p, types ? types[Math.floor(Math.random() * types.length)] : any());
    }
  };
  if (name === 'straight' || name === 'gauntlet') fill(0, 1);
  else if (name === 'sweep') { line(0.25, 0.7); row(len * 0.92, 'gate'); fill(0, 0.8); }   // a gap on the way out: your line through the bend matters
  else if (name === 'hairpin') line(0.3, 0.7);                                             // being thrown wide is enough here
  else if (name === 'sbend') { row(len * 0.5, 'gate'); fill(0, 1, ['hurdle', pick('beam')]); }   // the gap sits where the bend changes direction
  else if (name === 'crest') { row(len * 0.62, 'hurdle'); fill(0, 0.4); fill(0.8, 1); }    // a hurdle just over the top, where you arrive half-blind
  else if (name === 'descent') { row(len * 0.4, 'gate'); row(len * 0.85, pick('pillar')); fill(0, 1); }
  else if (name === 'climb') { row(len * 0.5, pick('beam')); fill(0, 1); }
  else if (name === 'runin') fill(0, Math.max(0, (len - 30) / len));                        // the last stretch before the arch is clear
  else if (name === 'breather') {
    // a quiet straight after something hard, with a reward on it: a power-up if one is due, else sparks
    if (start - lastPower > 240) {
      lastPower = start;
      out.push({ dist: start + len * 0.5, type: 'power', kind: POWERS[Math.floor(Math.random() * POWERS.length)], x: [-1.6, 0, 1.6][Math.floor(Math.random() * 3)] });
    } else {
      out.push({ dist: start + 6, type: 'sparks', x: [-1.6, 0, 1.6][Math.floor(Math.random() * 3)], n: Math.floor((len - 12) / 4) });
    }
  }
  out.sort((a, b) => a.dist - b.dist);
  for (const r of out) rows.push(r);
}

function add(name, len, kinds, level) {
  const sec = SECTIONS[name] || SECTIONS.straight, start = X.length - 1;
  len = Math.max(1, Math.round(len));
  // bends alternate so the route does not wind up into a spiral
  const dir = heading > 0.25 ? -1 : heading < -0.25 ? 1 : Math.random() < 0.5 ? -1 : 1;
  for (let i = 0; i < len; i++) {
    const u = (i + 0.5) / len;
    const k = sec.bend ? dir * sec.bend(u) : 0, g = sec.grade ? sec.grade(u) : 0;
    X.push(X[X.length - 1] + heading + k / 2); heading += k;
    Y.push(Y[Y.length - 1] + g);
    K.push(k); G.push(g);
  }
  if (sec.cue && start > 60) cues.push({ dist: start - 45, text: sec.cue + (name === 'hairpin' ? (dir > 0 ? '  ›››' : '  ‹‹‹') : '') });
  if (name !== 'empty') layout(name, start, len, dir, kinds, level);
}

// A level opens and closes on a quiet straight, and every hard section is followed by a breather.
function planLevel(level) {
  const lv = LEVELS[level % LEVELS.length], end = (level + 1) * LEVEL_LEN;
  // from Glacier on, the two-way rows join in: jump one half or shrink under the other
  const kinds = level >= 3 ? [...ALL_KINDS, 'split', 'gatehurdle'] : lv.kinds;
  const left = () => end - (X.length - 1);
  add(level === 0 ? 'empty' : 'breather', level === 0 ? 60 : 40, kinds, level);
  let last = '';
  while (left() > 160) {
    let name = weighted(lv.mix);
    if (name === last) name = weighted(lv.mix);
    last = name;
    add(name, rand(SECTIONS[name].len[0], SECTIONS[name].len[1]), kinds, level);
    if (SECTIONS[name].hard && left() > 160) add('breather', 40, kinds, level);
  }
  add('runin', left(), kinds, level);       // the run-in to the finish
  rows.push({ dist: end, type: 'arch' });
}

function ensurePath(upTo) {
  while (X.length - 1 < upTo) planLevel(planned++);
}

function sample(arr, d) {
  if (d <= 0) return arr[0];
  const i = Math.floor(d);
  if (i >= arr.length - 1) return arr[arr.length - 1];
  return arr[i] + (arr[i + 1] - arr[i]) * (d - i);
}
const pathX = (d) => sample(X, d);
const pathY = (d) => sample(Y, d);
const curvature = (d) => (d <= 0 ? 0 : K[Math.min(K.length - 1, Math.floor(d))]);
const slope = (d) => (d <= 0 ? 0 : G[Math.min(G.length - 1, Math.floor(d))]);

// Hands over the rows / warnings that have come within range.
function take(list, upTo) {
  const out = [];
  while (list.length && list[0].dist <= upTo) out.push(list.shift());
  return out;
}
const takeRows = (upTo) => take(rows, upTo);
const takeCues = (upTo) => take(cues, upTo);

resetPath();

export { resetPath, ensurePath, pathX, pathY, curvature, slope, takeRows, takeCues };
