// Draws one frame.

import { FAR, INK } from './config.js';
import { clamp } from './util.js';
import { S } from './state.js';
import { ctx, W, H, cx, camD, near, updateCamera, proj } from './camera.js';
import { syncPalette } from './palette.js';
import { collectScenery, drawSceneryItem, drawBackdrop, drawSegment, drawDark, drawStreaks } from './scenery.js';
import { drawBox, drawSpark, drawPickup, drawPlayer } from './entities.js';
import { updateHud } from './ui.js';
import { drawTouchUI } from './touch.js';
import { drawPortrait } from './runner.js';

function drawItem(it) {
  if (it.b) drawBox(it.b);
  else if (it.s) drawSpark(it.s);
  else if (it.p) drawPickup(it.p);
  else if (it.player) drawPlayer();
  else drawSceneryItem(it);
}

// Comic lettering: heavy italic capitals, tilted, with an ink outline.
function letter(text, x, y, size, fill) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(-0.07);
  ctx.font = 'italic 900 ' + size + 'px Impact, "Arial Black", "Helvetica Neue", system-ui, sans-serif';
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = size * 0.26;
  ctx.strokeText(text, 0, 0);
  ctx.fillStyle = fill; ctx.fillText(text, 0, 0);
  ctx.restore();
}

const drawList = [];
function render() {
  updateCamera();
  syncPalette();
  ctx.lineJoin = 'round';
  drawBackdrop();

  drawList.length = 0;
  collectScenery(drawList);
  for (const b of S.boxes) drawList.push({ z: b.z + b.d / 2, b });
  for (const s of S.sparks) drawList.push({ z: s.z, s });
  for (const p of S.pickups) drawList.push({ z: p.z, p });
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
    // comic lettering: heavy, slanted, inked
    ctx.textAlign = 'center';
    S.pops.forEach((pop, n) => {
      const q = proj(S.px, S.py + 1.5 + (0.9 - pop.life) * 0.9, 0);
      ctx.globalAlpha = clamp(pop.life * 2.5, 0, 1);
      letter(pop.text, q.x, q.y - n * 34, pop.text.length > 14 ? 24 : 32, '#ffe14d');
    });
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

  // the dark is close: rumble lettering climbs the edges of the frame
  if (danger > 0) {
    ctx.textAlign = 'center';
    for (let i = 0; i < 6; i++) {
      const u = (S.t * 0.35 + i * 0.21) % 1;
      ctx.globalAlpha = danger * Math.sin(Math.PI * u);
      letter('ゴ', (i % 2 ? W * 0.88 : W * 0.08) + Math.sin(i * 2.1) * W * 0.04 + u * 18, H * (0.95 - 0.5 * u), 38 + 9 * (i % 3), '#ff3b6e');
    }
    ctx.globalAlpha = 1;
  }

  // combo: a multiplier that builds while you keep collecting and cutting it fine
  if (S.combo >= 5 && S.mode === 'play') {
    const m = 1 + Math.min(4, Math.floor(S.combo / 5)), left = clamp(S.comboT / 3, 0, 1);
    ctx.textAlign = 'center';
    letter('×' + m, cx, 108, Math.round(44 + 14 * Math.max(0, S.comboT - 2.6) / 0.4), '#ffe14d');
    ctx.fillStyle = INK; ctx.fillRect(cx - 32, 116, 64, 8);
    ctx.fillStyle = '#ffe14d'; ctx.fillRect(cx - 30 * left, 118, 60 * left, 4);
  }

  // a white flash on a pickup or a saved crash, and darkened corners to frame the picture
  if (S.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + (S.flash * 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
  const v = ctx.createRadialGradient(cx, H * 0.5, Math.min(W, H) * 0.45, cx, H * 0.5, Math.hypot(W, H) * 0.62);
  v.addColorStop(0, 'rgba(5,2,15,0)'); v.addColorStop(1, 'rgba(5,2,15,0.55)');
  ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);

  // a beat of swapped colours on a pickup, a broken shield or a crash
  if (S.shift > 0) {
    ctx.globalCompositeOperation = 'difference';
    ctx.fillStyle = S.shiftCol; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  }

  if (S.mode !== 'menu') drawPortrait(20, 72, W < 500 ? 48 : 60);   // the runner's face, since we only see its back

  drawTouchUI();
  updateHud();
}

export { render };
