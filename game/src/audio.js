// PASANG sound: every effect is synthesised with WebAudio — no audio files,
// no network. A soft gamelan-ish pluck scale keeps it in the archipelago.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

const SCALE = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

function pluck(freq, when, dur, gain, type = 'triangle') {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  amp.gain.setValueAtTime(gain, ac.currentTime + when);
  amp.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + when + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(ac.currentTime + when);
  osc.stop(ac.currentTime + when + dur + 0.05);
}

function noiseBurst(when, dur, gain, lowpass) {
  const ac = ensureCtx();
  if (!ac || muted) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(ac.currentTime + when);
}

export const sfx = {
  select() { pluck(SCALE[4], 0, 0.12, 0.05); },
  move() { noiseBurst(0, 0.16, 0.05, 900); pluck(SCALE[2], 0, 0.1, 0.03); },
  swing() { noiseBurst(0, 0.12, 0.09, 2400); },
  shoot() { pluck(SCALE[7], 0, 0.16, 0.06, 'sine'); noiseBurst(0, 0.08, 0.04, 3200); },
  hit() { noiseBurst(0, 0.18, 0.14, 700); pluck(98, 0, 0.22, 0.12, 'sine'); },
  crit() { pluck(SCALE[7], 0, 0.3, 0.1); pluck(SCALE[5], 0.07, 0.34, 0.1); noiseBurst(0, 0.2, 0.12, 1200); },
  miss() { noiseBurst(0, 0.14, 0.05, 3800); },
  heal() { pluck(SCALE[3], 0, 0.35, 0.06, 'sine'); pluck(SCALE[5], 0.12, 0.4, 0.06, 'sine'); },
  shield() { pluck(SCALE[1], 0, 0.3, 0.07, 'sine'); pluck(SCALE[4], 0.08, 0.3, 0.05, 'sine'); },
  thunder() { noiseBurst(0, 0.4, 0.16, 500); pluck(65.4, 0, 0.45, 0.12, 'sawtooth'); },
  fall() { pluck(SCALE[3], 0, 0.4, 0.08); pluck(SCALE[1], 0.16, 0.55, 0.08); },
  turn() { pluck(SCALE[0], 0, 0.25, 0.06, 'sine'); pluck(SCALE[2], 0.1, 0.3, 0.05, 'sine'); },
  victory() { [0, 2, 4, 5, 7].forEach((n, i) => pluck(SCALE[n], i * 0.14, 0.6, 0.08)); },
  defeat() { [4, 3, 2, 0].forEach((n, i) => pluck(SCALE[n], i * 0.2, 0.6, 0.07)); },
};
