import { clamp } from '../utils/geo.js';

/**
 * REAL LIVE BELGRADE RADIO & FFT BEAT ENGINE!
 *
 * Streams REAL live Serbian HTTPS radio stations (both verified 200 OK + CORS Access-Control-Allow-Origin: *):
 *  1. RADIO LOLA 90.2 FM BEOGRAD (Pravi domaći narodnjaci!):
 *     Primary:  https://streaming.tdiradio.com/radiolola.mp3
 *     Fallback: https://stream.radios.rs:9016/;*.mp3 (Radio S Narodni / Folk)
 *  2. CERAK RAP / TRAP (Pravi domaći rep & trep — auto-switches čim uđeš u CERAK!):
 *     Primary:  https://stream.radios.rs:9030/stream (Radio S Trap & Rap — domaći rep/trep!)
 *     Fallback: https://stream.radios.rs:9030/;
 *
 * Connects BOTH streams via WebAudio `MediaElementAudioSourceNode` -> `GainNode` (smooth crossfade!)
 * -> `AnalyserNode` (256-bin real-time FFT!) so the Yugo 45 suspension, headlights, EQ bars, and
 * floating ♪ ♫ comic notes physically bounce in EXACT SYNC with the REAL bass & kick drums playing live!
 */

const STATIONS = {
  lola: {
    id: 'lola',
    label: 'RADIO LOLA · 90.2 FM',
    urls: [
      'https://streaming.tdiradio.com/radiolola.mp3',
      'https://stream.radios.rs:9016/;*.mp3',
    ],
  },
  cerak: {
    id: 'cerak',
    label: 'CERAK · DOMAĆI RAP/TRAP',
    urls: [
      'https://stream.radios.rs:9030/stream',
      'https://stream.radios.rs:9030/;',
    ],
  },
};

export function createYugoRadio() {
  let ctx = null;
  let masterRadioGain = null;
  let sfxGain = null;
  let analyser = null;
  let freqData = null;
  let noiseBuf = null;
  let unlocked = false;

  let enabled = true;
  let sfxEnabled = true;
  let zoneMode = 'lola';     // 'lola' | 'cerak'
  let manualStation = null;  // null = auto zone switch

  // Two persistent HTML5 <audio> decks so crossing into Cerak crossfades INSTANTLY without buffering lag!
  const decks = {
    lola: { audio: null, gain: null, urlIdx: 0, playing: false, connected: false },
    cerak: { audio: null, gain: null, urlIdx: 0, playing: false, connected: false },
  };

  // Real-time FFT bass-transient detector state
  let rollingBass = 0.25;
  let beatPulse = 0;
  let bassEnergy = 0;
  let beatCount = 0;
  let lastBeatMs = 0;
  const eqBars = [0.2, 0.2, 0.2, 0.2];

  const activeStationId = () => manualStation || zoneMode;

  function setupDeck(key) {
    const d = decks[key];
    const st = STATIONS[key];
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'none';
    audio.src = st.urls[0];
    audio.volume = 1.0;

    // Automatic fallback URL if primary stream hiccups
    audio.addEventListener('error', () => {
      if (d.urlIdx + 1 < st.urls.length) {
        d.urlIdx++;
        audio.src = st.urls[d.urlIdx];
        if (unlocked && enabled) {
          audio.play().catch(() => {});
        }
      }
    });

    const gain = ctx.createGain();
    gain.gain.value = key === activeStationId() ? 1.0 : 0.0;

    try {
      const srcNode = ctx.createMediaElementSource(audio);
      srcNode.connect(gain);
      gain.connect(analyser);
      d.connected = true;
    } catch (err) {
      console.warn('WebAudio MediaElementSource fallback for', key, err);
    }

    d.audio = audio;
    d.gain = gain;
  }

  function startDeckPlayback(key) {
    const d = decks[key];
    if (!d.audio) return;
    if (d.audio.paused) {
      const p = d.audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => { d.playing = true; }).catch(() => {});
      }
    }
  }

  function applyCrossfade(fadeSec = 0.45) {
    if (!unlocked || !ctx) return;
    const now = ctx.currentTime;
    const target = activeStationId();

    masterRadioGain.gain.cancelScheduledValues(now);
    masterRadioGain.gain.setTargetAtTime(enabled ? 0.58 : 0.0, now, 0.08);

    for (const key of ['lola', 'cerak']) {
      const d = decks[key];
      if (!d.gain) continue;
      const on = enabled && key === target;
      d.gain.gain.cancelScheduledValues(now);
      d.gain.gain.setTargetAtTime(on ? 1.0 : 0.0, now, fadeSec * 0.35);
      if (on) {
        startDeckPlayback(key);
      } else if (d.audio && !d.audio.paused) {
        // Pause inactive stream after fade completes so only 1 live stream decodes at a time (60 FPS!)
        setTimeout(() => {
          if (activeStationId() !== key && d.audio && !d.audio.paused) {
            d.audio.pause();
          }
        }, 420);
      }
    }
  }

  function unlock() {
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      applyCrossfade(0.35);
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();

    // Shared real-time FFT AnalyserNode for live bass beat detection!
    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    masterRadioGain = ctx.createGain();
    masterRadioGain.gain.value = enabled ? 0.58 : 0.0;
    analyser.connect(masterRadioGain);
    masterRadioGain.connect(ctx.destination);

    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxEnabled ? 0.38 : 0.0;
    sfxGain.connect(ctx.destination);

    // Noise buffer for pothole suspension clanks
    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const arr = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) arr[i] = Math.random() * 2 - 1;

    setupDeck('lola');
    setupDeck('cerak');
    unlocked = true;

    applyCrossfade(0.4);
  }

  // ---- Belgrade Street SFX (Taxi Horn, Bus Air Horn, Scooter Bell, Pothole Thud) ----
  function playTaxiHorn() {
    if (!unlocked || !sfxEnabled || !ctx) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.17]) {
      for (const freq of [405, 510]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(freq, now + off);
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1100;
        g.gain.setValueAtTime(0.14, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.12);
        o.connect(f);
        f.connect(g);
        g.connect(sfxGain);
        o.start(now + off);
        o.stop(now + off + 0.13);
      }
    }
  }

  function playBusHorn() {
    if (!unlocked || !sfxEnabled || !ctx) return;
    const now = ctx.currentTime;
    for (const freq of [175, 222]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now);
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 650;
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      o.connect(f);
      f.connect(g);
      g.connect(sfxGain);
      o.start(now);
      o.stop(now + 0.38);
    }
  }

  function playScooterBell() {
    if (!unlocked || !sfxEnabled || !ctx) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.09]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(860 + off * 400, now + off);
      g.gain.setValueAtTime(0.10, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.07);
      o.connect(g);
      g.connect(sfxGain);
      o.start(now + off);
      o.stop(now + off + 0.08);
    }
  }

  function playPotholeThud() {
    if (!unlocked || !sfxEnabled || !ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(145, now);
    o.frequency.exponentialRampToValueAtTime(34, now + 0.16);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    o.connect(g);
    g.connect(sfxGain);
    o.start(now);
    o.stop(now + 0.20);

    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 480;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(f);
    f.connect(ng);
    ng.connect(sfxGain);
    src.start(now);
    src.stop(now + 0.12);
  }

  return {
    unlock,
    setEnabled(val) {
      enabled = !!val;
      applyCrossfade(0.25);
    },
    setSfxEnabled(val) {
      sfxEnabled = !!val;
      if (sfxGain && ctx) {
        sfxGain.gain.setTargetAtTime(sfxEnabled ? 0.38 : 0.0, ctx.currentTime, 0.04);
      }
    },
    isEnabled: () => enabled,
    toggleRadio() {
      unlock();
      this.setEnabled(!enabled);
      return enabled;
    },
    cycleStation() {
      unlock();
      if (!enabled) {
        enabled = true;
        manualStation = null;
      } else if (manualStation === null) {
        manualStation = zoneMode === 'lola' ? 'cerak' : 'lola';
      } else if (manualStation === 'cerak') {
        manualStation = 'lola';
      } else {
        enabled = false;
        manualStation = null;
      }
      applyCrossfade(0.35);
      return this.getStationInfo();
    },
    setZone(isCerak) {
      const next = isCerak ? 'cerak' : 'lola';
      if (next !== zoneMode) {
        zoneMode = next;
        manualStation = null; // Always auto-switch when crossing Cerak border!
        applyCrossfade(0.45);
        return true;
      }
      return false;
    },
    getStationInfo() {
      const stId = activeStationId();
      const st = STATIONS[stId];
      return {
        enabled,
        id: stId,
        isCerak: stId === 'cerak',
        label: !enabled ? 'RADIO: OFF' : st.label,
        lolaReady: decks.lola.audio?.readyState ?? 0,
        cerakReady: decks.cerak.audio?.readyState ?? 0,
        bass: Math.round(bassEnergy * 100) / 100,
        beats: beatCount,
      };
    },
    /**
     * Reads REAL live FFT frequency spectrum from Radio Lola / Radio S Trap & Rap
     * to pump the Yugo 45 suspension & pop ♪ ♫ comic notes in sync with the REAL bass!
     */
    updateVisualBeat(dt) {
      const isCerak = activeStationId() === 'cerak';

      if (unlocked && enabled && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        // At 44.1/48 kHz & fftSize=256, each bin is ~180 Hz:
        // Bins 0..2 = Sub-bass & Kick (0 - 540 Hz)
        // Bins 3..7 = Low-mids / Harmonika / Vocals
        // Bins 8..18 = Mids
        // Bins 19..42 = Highs / Hi-hats
        const b0 = (freqData[0] + freqData[1] + freqData[2]) / (3 * 255);
        const b1 = (freqData[3] + freqData[4] + freqData[5] + freqData[6]) / (4 * 255);
        const b2 = (freqData[8] + freqData[10] + freqData[12] + freqData[14]) / (4 * 255);
        const b3 = (freqData[20] + freqData[24] + freqData[28] + freqData[34]) / (4 * 255);

        const hasRealSignal = (b0 + b1 + b2) > 0.03;

        if (hasRealSignal) {
          eqBars[0] = clamp(b0 * 1.18, 0.12, 1.0);
          eqBars[1] = clamp(b1 * 1.25, 0.12, 1.0);
          eqBars[2] = clamp(b2 * 1.35, 0.12, 1.0);
          eqBars[3] = clamp(b3 * 1.65, 0.12, 1.0);

          // Bass transient flux detector: detects actual kick / 808 hits cleanly!
          rollingBass = rollingBass * 0.92 + b0 * 0.08;
          const flux = Math.max(0, b0 - rollingBass * 1.06);
          const nowMs = performance.now();

          if (flux > 0.045 && b0 > 0.34 && nowMs - lastBeatMs > 230) {
            lastBeatMs = nowMs;
            beatCount++;
            beatPulse = 1.0;
          } else {
            beatPulse *= Math.exp(-dt * 9.0);
          }

          // Smooth reactive bass energy driving the Yugo 45 suspension bounce!
          const targetBass = clamp((b0 * 0.65 + flux * 3.8) * (isCerak ? 1.35 : 1.05), 0, 1.45);
          bassEnergy += (targetBass - bassEnergy) * clamp(dt * 18, 0, 1);
        } else {
          // Stream still buffering for 0.5s -> gentle decay
          beatPulse *= Math.exp(-dt * 6.0);
          bassEnergy *= Math.exp(-dt * 6.0);
          for (let i = 0; i < 4; i++) eqBars[i] = 0.18 + Math.sin(performance.now() * 0.006 + i) * 0.08;
        }
      } else {
        beatPulse = 0;
        bassEnergy = 0;
        for (let i = 0; i < 4; i++) eqBars[i] = 0.14;
      }

      return {
        beatPulse: enabled ? clamp(beatPulse, 0, 1) : 0,
        bassEnergy: enabled ? clamp(bassEnergy, 0, 1.45) : 0,
        beatCount,
        isCerak,
        enabled,
        eqBars,
      };
    },
    playTaxiHorn,
    playBusHorn,
    playScooterBell,
    playPotholeThud,
  };
}
