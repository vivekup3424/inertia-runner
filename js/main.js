// Entry point: wires the modules together and runs the loop.

import { STEP } from './config.js';
import { S } from './state.js';
import { resize } from './camera.js';
import { markPaletteDirty } from './palette.js';
import { showOverlay } from './ui.js';
import { musicTick } from './audio.js';
import { step } from './game.js';
import { render } from './render.js';
import { initInput } from './input.js';
import { initTouch, clearTouches } from './touch.js';

// also drops any held touches: turning the phone switches between one- and two-thumb play
function onResize() { resize(); markPaletteDirty(); clearTouches(); }

let last = 0, accum = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0);
  last = now;
  if (!S.paused) {
    accum += dt;
    while (accum >= STEP) { step(STEP); accum -= STEP; }
  }
  if (S.mode === 'dead' && S.deadT > 0.55) showOverlay();
  musicTick();
  render();
  requestAnimationFrame(frame);
}

window.addEventListener('resize', onResize);
initInput();
initTouch();
onResize();
requestAnimationFrame(frame);
