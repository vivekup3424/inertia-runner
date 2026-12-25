// Keyboard and touch.

import { S, inp } from './state.js';
import { pressJump, confirmStart, togglePause, toggleFreeRun } from './game.js';
import { toggleMute } from './audio.js';
import { onStartClick } from './ui.js';

const KEYS = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'run', KeyW: 'run', ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'shrink', ShiftRight: 'shrink', KeyC: 'shrink',
};
const JUMP = { Space: 1 };

function initInput() {
  window.addEventListener('keydown', (e) => {
    if (e.code in KEYS) { inp[KEYS[e.code]] = true; e.preventDefault(); return; }
    if (e.code in JUMP) {
      e.preventDefault();
      if (e.repeat) return;
      if (S.paused) togglePause();
      else if (S.mode === 'play') pressJump();
      else if (e.code === 'Space') confirmStart();
      return;
    }
    if (e.repeat) return;
    if (e.code === 'Enter') { if (S.paused) togglePause(); else confirmStart(); }
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyO') toggleFreeRun();
    else if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEYS) inp[KEYS[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    inp.left = inp.right = inp.shrink = inp.run = inp.brake = false;
    if (S.mode === 'play' && !S.paused) togglePause();
  });

  onStartClick(() => { if (S.paused) togglePause(); else confirmStart(); });

  for (const btn of document.querySelectorAll('#touch button')) {
    const act = btn.dataset.act;
    const set = (on) => (e) => {
      e.preventDefault();
      btn.classList.toggle('on', on);
      if (act === 'jump') { if (on && S.mode === 'play') pressJump(); }
      else inp[act] = on;
    };
    btn.addEventListener('pointerdown', set(true));
    btn.addEventListener('pointerup', set(false));
    btn.addEventListener('pointercancel', set(false));
    btn.addEventListener('pointerleave', set(false));
  }
}

export { initInput };
