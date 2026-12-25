// Keyboard, and the menu button. Touch controls are in touch.js.

import { S, inp } from './state.js';
import { pressJump, confirmStart, togglePause, toggleFreeRun, toggleBot } from './game.js';
import { toggleMute } from './audio.js';
import { onStartClick, onWatchClick } from './ui.js';
import { clearTouches } from './touch.js';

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
    else if (e.code === 'KeyB') toggleBot();
    else if (e.code === 'KeyM') toggleMute();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code in KEYS) inp[KEYS[e.code]] = false;
  });
  window.addEventListener('blur', () => {
    inp.left = inp.right = inp.shrink = inp.run = inp.brake = false;
    clearTouches();
    if (S.mode === 'play' && !S.paused) togglePause();
  });

  onStartClick(() => { if (S.paused) togglePause(); else confirmStart(); });
  onWatchClick(toggleBot);
}

export { initInput };
