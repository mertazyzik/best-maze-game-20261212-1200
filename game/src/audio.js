// Synthesised WebAudio sounds — no audio files, no network.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  return ctx;
}
export const toggleMute = () => { muted = !muted; return muted; };
export const isMuted = () => muted;
export const unlockAudio = () => ensure();

function tone(freq, dur, { type = 'sine', gain = 0.12, slide = 0, delay = 0 } = {}) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  step:   () => tone(140 + Math.random() * 40, 0.07, { type: 'triangle', gain: 0.025, slide: -50 }),
  bump:   () => tone(90, 0.09, { type: 'triangle', gain: 0.05, slide: -30 }),
  lantern:() => { tone(880, 0.5, { gain: 0.1 }); tone(1318, 0.7, { gain: 0.08, delay: 0.09 }); tone(1760, 0.9, { gain: 0.05, delay: 0.18 }); },
  flare:  () => tone(320, 0.45, { type: 'sawtooth', gain: 0.035, slide: 900 }),
  hurt:   () => { tone(220, 0.35, { type: 'sawtooth', gain: 0.09, slide: -140 }); tone(147, 0.45, { gain: 0.08, delay: 0.08 }); },
  locked: () => { tone(196, 0.18, { type: 'square', gain: 0.045 }); tone(185, 0.28, { type: 'square', gain: 0.045, delay: 0.14 }); },
  unlock: () => { tone(523, 0.4, { gain: 0.09 }); tone(659, 0.4, { gain: 0.09, delay: 0.12 }); tone(784, 0.8, { gain: 0.1, delay: 0.24 }); },
  win:    () => [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.9, { gain: 0.09, delay: i * 0.13 })),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.8, { type: 'triangle', gain: 0.09, delay: i * 0.18 })),
  click:  () => tone(660, 0.08, { gain: 0.04 }),
};
