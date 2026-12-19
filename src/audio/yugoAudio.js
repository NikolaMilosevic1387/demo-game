import { clamp } from '../utils/geo.js';

/**
 * 100% Procedural WebAudio Yugo 45 Sound Engine:
 * - Authentic raspy 903cc OHV 4-cylinder exhaust synth (dual oscillators + resonant bandpass bark)
 * - Dynamic tire screech on asphalt drift & crunchy granular rumble on Belgrade kaldrma cobbles
 * - Gear-shift exhaust pop / backfire, barrier thud, countdown beeps, & sector split chime
 */
export function createYugoAudio() {
  let ctx = null;
  let masterGain = null;
  let enabled = true;
  let started = false;

  // Engine synth nodes
  let osc1 = null;
  let osc2 = null;
  let subOsc = null;
  let engFilter = null;
  let engGain = null;

  // Tire screech + road surface noise nodes
  let screechFilter = null;
  let screechGain = null;
  let roadFilter = null;
  let roadGain = null;

  function init() {
    if (started) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? 0.38 : 0.0;
    masterGain.connect(ctx.destination);

    // ---- 1. Yugo 45 903cc Inline-4 Exhaust Synth ----
    engGain = ctx.createGain();
    engGain.gain.value = 0.0;

    engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 340;
    engFilter.Q.value = 3.2;

    const barkFilter = ctx.createBiquadFilter();
    barkFilter.type = 'peaking';
    barkFilter.frequency.value = 260;
    barkFilter.Q.value = 2.0;
    barkFilter.gain.value = 7.5;

    osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 54;

    osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 108;

    subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.value = 27;

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.value = 0.55;
    const subGain = ctx.createGain();
    subGain.gain.value = 0.4;

    osc1.connect(engFilter);
    osc2.connect(osc2Gain);
    osc2Gain.connect(engFilter);
    subOsc.connect(subGain);
    subGain.connect(engFilter);

    engFilter.connect(barkFilter);
    barkFilter.connect(engGain);
    engGain.connect(masterGain);

    osc1.start();
    osc2.start();
    subOsc.start();

    // ---- 2. Shared Noise Buffer for Tire Screech & Kaldrma Cobble Rumble ----
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const makeLoopNoise = () => {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;
      src.start();
      return src;
    };

    screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.value = 1550;
    screechFilter.Q.value = 5.5;
    screechGain = ctx.createGain();
    screechGain.gain.value = 0;
    makeLoopNoise().connect(screechFilter);
    screechFilter.connect(screechGain);
    screechGain.connect(masterGain);

    roadFilter = ctx.createBiquadFilter();
    roadFilter.type = 'bandpass';
    roadFilter.frequency.value = 210;
    roadFilter.Q.value = 1.6;
    roadGain = ctx.createGain();
    roadGain.gain.value = 0;
    makeLoopNoise().connect(roadFilter);
    roadFilter.connect(roadGain);
    roadGain.connect(masterGain);

    started = true;
  }

  function playTone(freq, duration = 0.14, type = 'triangle', vol = 0.25) {
    if (!started || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + duration + 0.02);
  }

  function playPop(strength = 0.8) {
    if (!started || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(165 + Math.random() * 55, now);
    o.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    g.gain.setValueAtTime(0.32 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + 0.11);
  }

  function playImpact(strength = 0.5) {
    if (!started || !enabled || !ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(115, now);
    o.frequency.exponentialRampToValueAtTime(32, now + 0.16);
    g.gain.setValueAtTime(0.45 * strength, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g);
    g.connect(masterGain);
    o.start(now);
    o.stop(now + 0.19);
  }

  return {
    unlock: init,
    setEnabled(val) {
      enabled = !!val;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(enabled ? 0.38 : 0.0, ctx.currentTime, 0.04);
      }
    },
    isEnabled: () => enabled,
    playCountdown(isGo) {
      playTone(isGo ? 1046 : 523, isGo ? 0.32 : 0.14, 'square', isGo ? 0.24 : 0.18);
    },
    playSector() {
      playTone(659, 0.12, 'triangle', 0.22);
      setTimeout(() => playTone(880, 0.18, 'triangle', 0.24), 95);
    },
    playFinish() {
      playTone(523, 0.14, 'triangle', 0.22);
      setTimeout(() => playTone(659, 0.14, 'triangle', 0.22), 110);
      setTimeout(() => playTone(784, 0.18, 'triangle', 0.24), 220);
      setTimeout(() => playTone(1046, 0.36, 'triangle', 0.28), 340);
    },
    playPop,
    playImpact,
    update(state, active) {
      if (!started || !ctx) return;
      const now = ctx.currentTime;

      if (!active || !enabled) {
        engGain.gain.setTargetAtTime(0.0, now, 0.08);
        screechGain.gain.setTargetAtTime(0.0, now, 0.06);
        roadGain.gain.setTargetAtTime(0.0, now, 0.06);
        return;
      }

      // Yugo 903cc raspy 4-cylinder pitch curve (idle ~52Hz -> redline ~245Hz)
      const rpm = clamp(state.rpm, 0.15, 1.08);
      const baseFreq = 46 + rpm * 192;
      osc1.frequency.setTargetAtTime(baseFreq, now, 0.03);
      osc2.frequency.setTargetAtTime(baseFreq * 2.01, now, 0.03);
      subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);

      const load = 0.28 + state.throttle * 0.72;
      engFilter.frequency.setTargetAtTime(220 + rpm * 1350 * load, now, 0.04);
      engGain.gain.setTargetAtTime(0.16 + load * 0.14, now, 0.05);

      // Tire screech on asphalt, granular crunch on Kaldrma, loose gravel spray on Košutnjak Off-Road!
      const slipAmt = clamp(
        (state.driftIntensity * 0.95 + (state.handbrake && state.speed > 6 ? 0.55 : 0)) * clamp(state.speed / 14, 0, 1),
        0,
        1
      );
      const isKaldrma = state.surface === 'kaldrma';
      const isDirt = state.surface === 'dirt';
      screechFilter.frequency.setTargetAtTime(
        isDirt ? 460 + slipAmt * 310 : isKaldrma ? 620 + slipAmt * 380 : 1420 + slipAmt * 620,
        now,
        0.04
      );
      screechFilter.Q.setTargetAtTime(isDirt ? 1.25 : isKaldrma ? 1.8 : 6.0, now, 0.05);
      screechGain.gain.setTargetAtTime(slipAmt * (isDirt ? 0.26 : isKaldrma ? 0.22 : 0.18), now, 0.04);

      // Road rolling noise (deep gravel rumble on Košutnjak dirt, cobblestone rattle on Kaldrma!)
      const spdFrac = clamp(state.speed / 42, 0, 1);
      roadFilter.frequency.setTargetAtTime(
        isDirt ? 130 + spdFrac * 145 : isKaldrma ? 155 + spdFrac * 180 : 280 + spdFrac * 240,
        now,
        0.06
      );
      roadGain.gain.setTargetAtTime(spdFrac * (isDirt ? 0.28 : isKaldrma ? 0.24 : 0.07), now, 0.06);
    },
  };
}
