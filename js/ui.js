// Everything outside the canvas: score, level and lead in the HUD, the banner, the menu overlay.

import { THEMES, MAX_LEAD } from './config.js';
import { clamp } from './util.js';
import { S, currentScore } from './state.js';

const elScore = document.getElementById('score');
const elBest = document.getElementById('best');
const elOverlay = document.getElementById('overlay');
const elTitle = document.getElementById('title');
const elSub = document.getElementById('subtitle');
const elStart = document.getElementById('start');
const elLead = document.getElementById('lead');
const elLevel = document.getElementById('level');
const elBanner = document.getElementById('banner');
let shownScore = -1, shownLead = -1, shownPowers = '';
const elPowers = document.getElementById('powers');

function showLevel() {
  elLevel.textContent = 'Level ' + (S.level + 1) + ' · ' + THEMES[S.level % THEMES.length].name + (S.bot ? ' · autopilot' : '');
}
function banner(text) {
  elBanner.textContent = text;
  elBanner.classList.remove('show');
  void elBanner.offsetWidth;   // restart the animation
  elBanner.classList.add('show');
}

function setOverlayText(title, sub, button) {
  elTitle.textContent = title; elSub.textContent = sub; elStart.textContent = button;
}
function showOverlay() { elOverlay.classList.remove('hidden'); }
function hideOverlay() { elOverlay.classList.add('hidden'); }
function onWatchClick(fn) {
  const el = document.getElementById('watch');
  el.addEventListener('click', () => { fn(); el.blur(); });
}
function onStartClick(fn) {
  elStart.addEventListener('click', () => { fn(); elStart.blur(); });
}

function updateHud() {
  const leadPct = S.mode === 'menu' ? 100 : Math.round(clamp(S.lead / MAX_LEAD, 0, 1) * 100);
  if (leadPct !== shownLead) {
    shownLead = leadPct;
    elLead.style.width = leadPct + '%';
    elLead.classList.toggle('low', leadPct < 34);
  }

  const powers = (S.ram > 0 ? 'RAM ' + Math.ceil(S.ram) + '  ' : '') + (S.shield ? 'SHIELD  ' : '') + (S.magnet > 0 ? 'MAGNET ' + Math.ceil(S.magnet) : '');
  if (powers !== shownPowers) { shownPowers = powers; elPowers.textContent = powers; }

  const score = S.mode === 'menu' ? 0 : currentScore();
  if (score !== shownScore) { shownScore = score; elScore.textContent = score; }
  elBest.textContent = S.best;
}

export { showLevel, banner, setOverlayText, showOverlay, hideOverlay, onStartClick, onWatchClick, updateHud };
