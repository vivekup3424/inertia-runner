// The current colours: one theme, or a blend from one theme to the next over a few seconds.

import { THEMES } from './config.js';
import { lerp } from './util.js';
import { ctx, horizon, H } from './camera.js';

let skyGrad = null, groundGrad = null, fogGrad = null;
let dots = null;   // halftone: rows of dots shrinking downward, in the colour of the upper sky
let palFrom = THEMES[0].pal, palTo = THEMES[0].pal, palT = 1, palDirty = true;
const C = {};
let P = null;
function currentPal() {
  const o = {};
  for (const k in palTo) o[k] = palTo[k].map((v, j) => lerp(palFrom[k][j], v, palT));
  return o;
}
function setTheme(i, instant) {
  const to = THEMES[i % THEMES.length].pal;
  palFrom = instant ? to : currentPal();
  palTo = to; palT = instant ? 1 : 0; palDirty = true;
}
function refreshPalette() {
  const p = currentPal();
  P = p;
  for (const k in p) C[k] = 'rgb(' + p[k].map(Math.round).join(',') + ')';
  C.railRGB = p.rail.map(Math.round).join(',');
  C.prop = 'rgb(' + p.hillB.map((v, j) => Math.round(lerp(v, p.rail[j], 0.16))).join(',') + ')';
  skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
  skyGrad.addColorStop(0, C.sky0); skyGrad.addColorStop(0.6, C.sky1); skyGrad.addColorStop(1, C.sky2);
  groundGrad = ctx.createLinearGradient(0, horizon, 0, H);
  groundGrad.addColorStop(0, C.g0); groundGrad.addColorStop(1, C.g1);
  const fog = p.fog.map(Math.round).join(',');
  fogGrad = ctx.createLinearGradient(0, horizon, 0, horizon + H * 0.1);
  fogGrad.addColorStop(0, 'rgba(' + fog + ',0.55)'); fogGrad.addColorStop(1, 'rgba(' + fog + ',0)');
  dots = null;
  try {
    const t = document.createElement('canvas'); t.width = 24; t.height = 120;
    const g = t.getContext('2d'); g.fillStyle = C.sky0;
    for (let r = 0; r < 10; r++) {
      for (const x of (r % 2 ? [0, 12, 24] : [6, 18])) { g.beginPath(); g.arc(x, r * 12 + 6, 5.4 * (1 - r / 10), 0, 7); g.fill(); }
    }
    dots = ctx.createPattern(t, 'repeat-x');
  } catch (e) { /* no halftone */ }
  palDirty = false;
}

function stepPalette(dt) {
  if (palT < 1) { palT = Math.min(1, palT + dt / 3.5); palDirty = true; }
}
function markPaletteDirty() { palDirty = true; }
function syncPalette() { if (palDirty) refreshPalette(); }

// C: css colour strings. P: the same colours as [r, g, b], for blending.
export { C, P, dots, skyGrad, groundGrad, fogGrad, setTheme, stepPalette, markPaletteDirty, syncPalette };
