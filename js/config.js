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
// Ink: the outline and hatching colour of the comic-book look.
const INK = '#0d0718';

// Saturated, slightly unnatural colour pairs: the ink lines need mid-tones to sit on.
const THEMES = [
  { name: 'Dusk', pal: { sky0: '#2a1670', sky1: '#b0308f', sky2: '#ffb03a', sun: '#fff27a', hillA: '#6a35c0', hillB: '#4a2496', g0: '#4f2a9c', g1: '#2d1766', track: '#3b2a8a', band: '#4a36a6', rail: '#ffe14d', fog: '#ffb03a' } },
  { name: 'Neon Night', pal: { sky0: '#0a0440', sky1: '#3a12a0', sky2: '#e0309a', sun: '#39ffb6', hillA: '#2a1a9a', hillB: '#1c1070', g0: '#1f1480', g1: '#0f0848', track: '#1a1470', band: '#261e90', rail: '#00f0ff', fog: '#e0309a' } },
  { name: 'Ember', pal: { sky0: '#5a0a1a', sky1: '#c8281a', sky2: '#ffd23a', sun: '#fff6b0', hillA: '#9a2418', hillB: '#6e1414', g0: '#7a1c18', g1: '#400c0c', track: '#5a1a22', band: '#701f28', rail: '#ffd23a', fog: '#ffb02a' } },
  { name: 'Glacier', pal: { sky0: '#0e3a8a', sky1: '#2f9ad0', sky2: '#d8fff0', sun: '#ffffff', hillA: '#2f78c8', hillB: '#1f549e', g0: '#2463b0', g1: '#123468', track: '#1c4a94', band: '#2459ac', rail: '#eaffff', fog: '#d8fff0' } },
  { name: 'Dawn', pal: { sky0: '#6a2a9a', sky1: '#ff6a8a', sky2: '#ffe07a', sun: '#ffffe0', hillA: '#b04ab0', hillB: '#7e3492', g0: '#8a3aa0', g1: '#4c1f66', track: '#5e2f8a', band: '#7139a2', rail: '#b8ff5a', fog: '#ffe07a' } },
];
for (const t of THEMES) for (const k in t.pal) t.pal[k] = hex(t.pal[k]);

const COL = {
  wall:   { front: '#19e0b0', top: '#8dffe4', side: '#0e8f78' },
  hurdle: { front: '#ffb400', top: '#ffe07a', side: '#b86e00' },
  beam:   { front: '#ff3d9a', top: '#ff9cc6', side: '#a81c62' },
  post:   { front: '#8a3a66', top: '#b05585', side: '#5e2545' },
  arch:   { front: '#f6f1ff', top: '#ffffff', side: '#b9b0d6' },
};

export {
  TRACK, CAM_H, CAM_D, NEAR, FAR, PW, PH, SMALL, STEP, MAX_SPEED, BUMP_SPEED, MAX_LEAD, LEVEL_LEN,
  THEMES, COL, INK,
};
