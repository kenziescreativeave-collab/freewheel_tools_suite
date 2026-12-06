// Web Audio sound effects. Synthesized in code, no asset files needed.

let ctx = null;
let volume = 0.5;
let lastTickAt = 0;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

/** Master volume for all app sounds, 0..1. */
export function setSoundVolume(v) {
  volume = Math.max(0, Math.min(1, Number(v) || 0));
}

export function getSoundVolume() {
  return volume;
}

function tone({ freq, duration = 0.08, type = 'square', gain = 0.2, when = 0, sweepTo }) {
  const c = getCtx();
  if (!c || volume <= 0) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (sweepTo) osc.frequency.exponentialRampToValueAtTime(sweepTo, t0 + duration);
  g.gain.setValueAtTime(gain * volume, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

function noiseBurst({ duration = 0.15, gain = 0.2, when = 0, highpass = 800 }) {
  const c = getCtx();
  if (!c || volume <= 0) return;
  const t0 = c.currentTime + when;
  const len = Math.floor(c.sampleRate * duration);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filter = c.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = highpass;
  const g = c.createGain();
  g.gain.value = gain * volume;
  src.connect(filter).connect(g).connect(c.destination);
  src.start(t0);
}

/** Short wheel tick. Throttled so fast spins do not stack into noise. */
export function playTick() {
  const now = performance.now();
  if (now - lastTickAt < 35) return;
  lastTickAt = now;
  tone({ freq: 1200, duration: 0.03, type: 'square', gain: 0.12 });
}

/** Ascending arpeggio for a win. */
export function playWin() {
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone({ freq: f, duration: 0.25, type: 'triangle', gain: 0.25, when: i * 0.09 }),
  );
}

/** Button click. */
export function playClick() {
  tone({ freq: 660, duration: 0.05, type: 'sine', gain: 0.15 });
}

/** Coin flip: noisy whoosh followed by a metallic clink. */
export function playCoinFlip() {
  noiseBurst({ duration: 0.4, gain: 0.15, highpass: 1500 });
  tone({ freq: 2400, duration: 0.15, type: 'triangle', gain: 0.2, when: 0.42, sweepTo: 1800 });
}

/** Dice rattle: a burst of short clicks. */
export function playDiceRoll() {
  for (let i = 0; i < 8; i++) {
    noiseBurst({ duration: 0.04, gain: 0.25, when: i * 0.06, highpass: 2000 });
  }
}

/** Drumroll: accelerating taps over a duration in seconds. */
export function playDrumroll(duration = 2) {
  let t = 0;
  let interval = 0.12;
  while (t < duration) {
    tone({ freq: 180, duration: 0.05, type: 'triangle', gain: 0.25, when: t });
    t += interval;
    interval = Math.max(0.035, interval * 0.93);
  }
}
