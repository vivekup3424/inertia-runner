// Sound effects and the generated soundtrack.

import { MAX_SPEED } from './config.js';
import { S } from './state.js';

let ac = null, muted = false;
function audio() {
  if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(freq, dur, type, vol, slide) {
  if (muted) return;
  try {
    const t = audio().currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol || 0.07, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ac.destination);
    o.start(t); o.stop(t + dur);
  } catch (e) { /* audio unavailable */ }
}

// ---------- music ----------
// A generated techno loop: nothing is loaded, every hit is synthesised and scheduled
// a moment ahead. Layers come in as you run faster.
const N = null;
// bass / arp: one entry per 16th note, in semitones above the bar's root (N = rest)
const TRACKS = [
  { bpm: 126, root: 110.0, roots: [0, 0, -4, -2], bassWave: 'sawtooth', leadWave: 'square', q: 7, gate: 0.8,
    bass: [N, 0, 0, 12, N, 0, 0, 0, N, 0, 0, 12, N, 0, 0, 0],
    arp: [0, 7, 12, 3, 7, 15, 12, 7, 0, 7, 10, 3, 7, 12, 10, 7] },
  { bpm: 128, root: 92.5, roots: [0, 0, 0, 3], bassWave: 'sawtooth', leadWave: 'sawtooth', q: 14, gate: 0.6,
    bass: [0, N, 12, 0, N, 0, N, 10, 0, N, 12, 0, N, 3, N, 7],
    arp: [12, N, 12, 15, N, 12, 19, N, 12, N, 15, 12, N, 22, 19, N] },
  { bpm: 130, root: 98.0, roots: [0, -2, -4, -2], bassWave: 'square', leadWave: 'triangle', q: 4, gate: 1.6,
    bass: [N, N, 0, N, N, N, 0, 0, N, N, 0, N, N, N, 0, 12],
    arp: [0, N, N, 7, N, N, 3, N, 0, N, N, 7, N, 10, N, N] },
  { bpm: 132, root: 82.4, roots: [0, 0, 1, 0], bassWave: 'sawtooth', leadWave: 'square', q: 10, gate: 0.5,
    bass: [N, 0, 12, 0, N, 0, 12, 0, N, 0, 12, 0, N, 0, 12, 12],
    arp: [0, 12, 0, 12, 3, 15, 3, 15, 7, 19, 7, 19, 10, 22, 10, 22] },
  { bpm: 134, root: 116.5, roots: [0, 5, -3, -5], bassWave: 'sawtooth', leadWave: 'triangle', q: 5, gate: 0.9,
    bass: [N, 0, 0, 7, N, 0, 12, 0, N, 0, 0, 7, N, 12, 0, 7],
    arp: [0, 4, 7, 12, 16, 12, 7, 4, 0, 4, 7, 12, 19, 16, 12, 7] },
];
let musicBus = null, noiseBuf = null, nextStep = 0, stepIdx = 0, intensity = 0;
let curTrack = 0, wantTrack = 0, fill = false;
// beat: 1 on each kick drum, fading to 0 - lets the picture pulse with the music
let beat = 0, lastKick = -1;
const kicks = [];

function initMusic() {
  try {
    const a = audio();
    if (musicBus) return;
    const comp = a.createDynamicsCompressor();
    musicBus = a.createGain();
    musicBus.gain.value = muted ? 0 : 0.8;
    musicBus.connect(comp); comp.connect(a.destination);
    noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate), a.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  } catch (e) { musicBus = null; }
}
function noiseHit(t, type, freq, vol, dur) {
  const src = ac.createBufferSource(), flt = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = noiseBuf;
  flt.type = type; flt.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(flt); flt.connect(g); g.connect(musicBus);
  src.start(t); src.stop(t + dur + 0.02);
}
function kick(t) {
  kicks.push(t);
  const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.setValueAtTime(260, t);
  o.frequency.exponentialRampToValueAtTime(55, t + 0.14);
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
  o.connect(g); g.connect(musicBus);
  o.start(t); o.stop(t + 0.32);
  noiseHit(t, 'bandpass', 2500, 0.25, 0.02);   // click, so the kick reads on small speakers
}
function synth(t, freq, type, vol, dur, cutoff, q) {
  const o = ac.createOscillator(), flt = ac.createBiquadFilter(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  flt.type = 'lowpass'; flt.Q.value = q;
  flt.frequency.setValueAtTime(cutoff, t);
  flt.frequency.exponentialRampToValueAtTime(Math.max(120, cutoff * 0.35), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(flt); flt.connect(g); g.connect(musicBus);
  o.start(t); o.stop(t + dur + 0.02);
}
// Schedules one 16th note and returns its length. A new track never cuts in mid-bar:
// the current one plays a one-bar fill (snare roll, dropped kick) and the next lands on the downbeat.
function scheduleStep(t) {
  const s = stepIdx % 16;
  if (s === 0) {
    if (fill) { curTrack = wantTrack; fill = false; stepIdx = 0; noiseHit(t, 'highpass', 5000, 0.3, 0.9); }
    else if (wantTrack !== curTrack) fill = true;
  }
  const T = TRACKS[curTrack], x = intensity, stepT = 60 / T.bpm / 4;
  const root = T.root * Math.pow(2, T.roots[Math.floor(stepIdx / 16) % 4] / 12);
  if (s % 4 === 0 && !(fill && s === 12)) kick(t);
  if (s % 4 === 2) noiseHit(t, 'highpass', 7000, 0.14, 0.05);                        // off-beat hat
  if (x > 0.55 && s % 2 === 1) noiseHit(t, 'highpass', 9000, 0.04, 0.03);            // 16th hats
  if (x > 0.25 && (s === 4 || s === 12)) noiseHit(t, 'bandpass', 1600, 0.22, 0.14);  // clap
  const b = T.bass[s], a = T.arp[s];
  if (b !== N) synth(t, root * Math.pow(2, b / 12), T.bassWave, 0.26, stepT * 0.9, 900 + 2600 * x, T.q);
  if (a !== N && x > 0.3) synth(t, root * 4 * Math.pow(2, a / 12), T.leadWave, 0.06, stepT * T.gate, 1200 + 3000 * x, T.q);
  if (fill && s >= 8) {
    noiseHit(t, 'bandpass', 1800 + (s - 8) * 250, 0.1 + (s - 8) * 0.02, 0.06);
    if (s >= 12) noiseHit(t + stepT / 2, 'bandpass', 1800 + (s - 8) * 250, 0.12, 0.05);
  }
  stepIdx++;
  return stepT;
}
function musicTick() {
  beat = 0;
  if (!musicBus || S.mode !== 'play' || S.paused) return;
  try {
    intensity += (S.speed / MAX_SPEED - intensity) * 0.05;
    const now = ac.currentTime;
    if (nextStep < now) nextStep = now + 0.03;
    while (nextStep < now + 0.15) nextStep += scheduleStep(nextStep);
    while (kicks.length && kicks[0] <= now) lastKick = kicks.shift();
    if (lastKick >= 0) beat = Math.exp(-(now - lastKick) * 7);
  } catch (e) { /* audio unavailable */ }
}

function startMusic() {
  initMusic();
  stepIdx = 0; nextStep = 0; intensity = 0; curTrack = wantTrack = 0; fill = false;
  kicks.length = 0; lastKick = -1;
}
// Asks for a level's track; the switch itself happens on the next bar line.
function setTrack(i) { wantTrack = i % TRACKS.length; }
function toggleMute() {
  muted = !muted;
  if (musicBus) musicBus.gain.value = muted ? 0 : 0.8;
}

// A short vibration on phones that support it.
function buzz(ms) {
  try { if (typeof navigator !== 'undefined' && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no haptics */ }
}

export { beat, tone, buzz, startMusic, setTrack, musicTick, toggleMute };
