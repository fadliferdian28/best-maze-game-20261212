// audio.js — every sound is synthesized with WebAudio: no files, no
// network. The context wakes on the first key press or click, as
// browsers require, and M mutes the whole cavern.

let ctx = null;
let muted = false;
let master = null;

export function wakeAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = "sine", gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.12, freq = 900) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start();
}

export const sfx = {
  step: () => noiseBurst(0.05, 0.035, 420),
  bump: () => tone(90, 0.09, "triangle", 0.10, 60),
  ember: () => { tone(880, 0.14, "sine", 0.12); tone(1320, 0.18, "sine", 0.08, null, 0.05); },
  key: () => {
    tone(660, 0.16, "triangle", 0.16);
    tone(990, 0.22, "triangle", 0.16, null, 0.09);
    tone(1320, 0.34, "sine", 0.14, null, 0.18);
  },
  unlock: () => {
    noiseBurst(0.25, 0.10, 2400);
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.13, null, i * 0.09));
  },
  flare: () => { noiseBurst(0.5, 0.16, 1600); tone(300, 0.5, "sawtooth", 0.03, 900); },
  chalk: () => noiseBurst(0.07, 0.06, 3000),
  thorn: () => tone(220, 0.16, "square", 0.07, 140),
  hurt: () => { tone(392, 0.3, "sawtooth", 0.10, 196); noiseBurst(0.2, 0.10, 700); },
  wispNear: () => tone(1568, 0.35, "sine", 0.025, 1175),
  portal: () => [392, 587, 880, 1175].forEach((f, i) => tone(f, 0.55, "sine", 0.12, null, i * 0.11)),
  victory: () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.7, "triangle", 0.14, null, i * 0.14)),
  gameOver: () => [330, 262, 196, 131].forEach((f, i) => tone(f, 0.65, "triangle", 0.13, null, i * 0.2)),
  click: () => tone(740, 0.06, "triangle", 0.07),
};
