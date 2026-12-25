// The one shared game state object, the input flags, and the saved best score.

import { MAX_LEAD } from './config.js';

function loadBest() {
  try { return +localStorage.getItem('inertia-runner-best') || 0; } catch (e) { return 0; }
}
function saveBest(v) {
  try { localStorage.setItem('inertia-runner-best', String(v)); } catch (e) { /* storage unavailable */ }
}

const S = {
  mode: 'menu',          // menu | play | dead
  paused: false,
  t: 0, dist: 0, speed: 0, bonus: 0, best: loadBest(), lead: MAX_LEAD, chaseSp: 0, level: 0, sv: 0,
  px: 0, vx: 0, py: 0, vy: 0, scale: 1, grounded: true, squash: 0, jumpBuf: 0,
  camX: 0, shake: 0, deadT: 0,
  boxes: [], sparks: [], parts: [], pops: [], closeT: 0,
  face: 'neutral', faceT: 2, blinkT: 3, side: 1,
  nextRow: 40, lastGap: 0, lastType: '', rows: 0,
  pathOff: 0,            // where on the route this run started
  freeRun: true,         // sightseeing: no obstacles and no dark. Toggle with O.
};
const inp = { left: false, right: false, shrink: false, run: false, brake: false };

const currentScore = () => Math.floor(S.dist / 2) + S.bonus;

export { S, inp, saveBest, currentScore };
