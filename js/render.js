// Draws one frame.

import { FAR } from './config.js';
import { clamp } from './util.js';
import { S } from './state.js';
import { ctx, W, H, camD, near, updateCamera, proj } from './camera.js';
import { syncPalette } from './palette.js';
import { collectScenery, drawSceneryItem, drawBackdrop, drawSegment, drawDark, drawStreaks } from './scenery.js';
import { drawBox, drawSpark, drawPlayer } from './entities.js';
import { updateHud } from './ui.js';

function drawItem(it) {
  if (it.b) drawBox(it.b);
  else if (it.s) drawSpark(it.s);
  else if (it.player) drawPlayer();
  else drawSceneryItem(it);
}

const drawList = [];
function render() {
  updateCamera();
  syncPalette();
  drawBackdrop();

  drawList.length = 0;
  collectScenery(drawList);
  for (const b of S.boxes) drawList.push({ z: b.z + b.d / 2, b });
  for (const s of S.sparks) drawList.push({ z: s.z, s });
  if (S.mode !== 'dead') drawList.push({ z: 0, player: true });
  drawList.sort((a, b) => b.z - a.z);

  // far to near: each slice of ground, then whatever stands on it
  let i = 0;
  while (i < drawList.length && drawList[i].z >= FAR) drawItem(drawList[i++]);
  for (let k = Math.floor((S.dist + FAR) / 4); k >= Math.floor((S.dist + near) / 4); k--) {
    const z0 = Math.max(k * 4 - S.dist, near), z1 = Math.min((k + 1) * 4 - S.dist, FAR);
    if (z1 <= z0) continue;
    drawSegment(k, z0, z1);
    while (i < drawList.length && drawList[i].z >= z0) drawItem(drawList[i++]);
  }
  while (i < drawList.length) drawItem(drawList[i++]);
  drawDark();

  if (S.pops.length) {
    ctx.font = '800 22px ui-rounded, "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffe66b';
    for (const pop of S.pops) {
      const q = proj(S.px, S.py + 1.5 + (0.9 - pop.life) * 0.9, 0);
      ctx.globalAlpha = clamp(pop.life * 2.5, 0, 1);
      ctx.fillText(pop.text, q.x, q.y);
    }
  }

  for (const p of S.parts) {
    if (p.z + camD < 0.7) continue;
    const q = proj(p.x, p.y, p.z), r = Math.max(2, q.s * 0.07);
    ctx.globalAlpha = clamp(p.life * 3, 0, 1);
    ctx.fillStyle = p.col;
    ctx.fillRect(q.x - r / 2, q.y - r / 2, r, r);
  }
  ctx.globalAlpha = 1;
  drawStreaks();

  // warning glow from behind as the lead runs out
  const danger = S.mode === 'menu' ? 0 : clamp(1 - S.lead / 20, 0, 1);
  if (danger > 0) {
    const g = ctx.createLinearGradient(0, H * 0.5, 0, H);
    g.addColorStop(0, 'rgba(255,59,92,0)');
    g.addColorStop(1, 'rgba(255,59,92,' + (0.6 * danger * (0.75 + 0.25 * Math.sin(S.t * 9))).toFixed(3) + ')');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.5, W, H * 0.5);
  }
  updateHud();
}

export { render };
