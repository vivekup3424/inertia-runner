// Tuning numbers and the data that defines each level's look.

const TRACK = 3;            // track half-width (world units)
const CAM_H = 2.3;          // camera height
const CAM_D = 5.2;          // camera distance behind the player
const NEAR = -CAM_D + 0.7;  // nearest z we draw
const FAR = 130;            // spawn / draw distance
const PW = 0.8, PH = 1.0;   // player size at full scale
const SMALL = 0.45;         // scale while shrunk
const STEP = 1 / 120;       // fixed physics step
const MAX_SPEED = 30;       // top running speed
const BUMP_SPEED = 8;       // below this, walking into something only stops you
const MAX_LEAD = 60;        // furthest you can get ahead of the dark
const LEVEL_LEN = 700;      // distance per level

// Each level has its own look and its own music; both blend into the next.
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const THEMES = [
  { name: 'Dusk', pal: { sky0: '#1b1440', sky1: '#5b2a6e', sky2: '#f0895a', sun: '#ffd27a', hillA: '#4a2a66', hillB: '#2f1d52', g0: '#2a1a4a', g1: '#120d2b', track: '#2a2350', band: '#342c63', rail: '#8f7dff', fog: '#f0895a' } },
  { name: 'Neon Night', pal: { sky0: '#05010f', sky1: '#1a0b3d', sky2: '#3b1a7a', sun: '#ff4fd8', hillA: '#1b1050', hillB: '#100a30', g0: '#0d0828', g1: '#050312', track: '#14103a', band: '#1e1856', rail: '#00e5ff', fog: '#3b1a7a' } },
  { name: 'Ember', pal: { sky0: '#1a0505', sky1: '#5a1410', sky2: '#ff7a2a', sun: '#ffe08a', hillA: '#4a1512', hillB: '#2e0c0c', g0: '#2a0d0d', g1: '#120505', track: '#2a1414', band: '#381b1b', rail: '#ff9b54', fog: '#ff7a2a' } },
  { name: 'Glacier', pal: { sky0: '#0a1a3a', sky1: '#2b5c9e', sky2: '#bfe6ff', sun: '#ffffff', hillA: '#2a4f86', hillB: '#1b3663', g0: '#16284d', g1: '#0a1430', track: '#1a2d55', band: '#233a6b', rail: '#bfe6ff', fog: '#bfe6ff' } },
  { name: 'Dawn', pal: { sky0: '#2a1a4a', sky1: '#c85a7c', sky2: '#ffd9a0', sun: '#fff3c4', hillA: '#7a3d6e', hillB: '#4f2a5a', g0: '#3a2350', g1: '#1c1230', track: '#33254f', band: '#40305f', rail: '#ffc9de', fog: '#ffd9a0' } },
];
for (const t of THEMES) for (const k in t.pal) t.pal[k] = hex(t.pal[k]);

const COL = {
  wall:   { front: '#2fc9b4', top: '#7be6d6', side: '#1c8f80' },
  hurdle: { front: '#ffb347', top: '#ffd596', side: '#c47f1e' },
  beam:   { front: '#ff5fa2', top: '#ff9cc6', side: '#b93a70' },
  post:   { front: '#8a3a66', top: '#b05585', side: '#5e2545' },
};

export {
  TRACK, CAM_H, CAM_D, NEAR, FAR, PW, PH, SMALL, STEP, MAX_SPEED, BUMP_SPEED, MAX_LEAD, LEVEL_LEN,
  THEMES, COL,
};
