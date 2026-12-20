import { clamp } from '../utils/geo.js';

/**
 * REAL LIVE BELGRADE RADIO & SHUFFLED CRNI CERAK AUDIO ENGINE!
 *
 *  1. LIVE SERBIAN NARODNJACI STATIONS (All verified HTTP 200 + CORS Access-Control-Allow-Origin: *):
 *     - RADIO LOLA · 90.2 FM   (https://streaming.tdiradio.com/radiolola.mp3)
 *     - RADIO S NARODNI        (https://stream.radios.rs:9016/;*.mp3)
 *     - RADIO S3 · FOLK        (https://stream.radios.rs:9006/stream)
 *     - RADIO S3 NARODNA       (https://stream.radios.rs:9024/stream)
 *
 *  2. 20 REAL CRNI CERAK HITS (Direct HTTPS studio AAC with CORS *, Fisher-Yates shuffled — NEVER the same order!):
 *     CC #1, CC #2, CC #3, CC #4, Dlan, Na Noge, Prva Klasa, Na Granici, Ko je Crni Cerak?,
 *     Dan i Noć (ft. Coby), Slušaj Priču (ft. THCF), Motosport, Žrla Frla, Sloboda, 30CC,
 *     Rolex, Čikago, Paris Flow #5, Dark Side, Viva La Geng!
 *
 * BOTH city folk radio AND Crni Cerak pass through a live 256-bin WebAudio AnalyserNode FFT
 * so the Yugo 45 suspension, headlights, HUD EQ bars, and ♪ ♫ notes bounce to the REAL live bass!
 */

const LOLA_STATIONS = [
  { label: 'RADIO LOLA · 90.2 FM', url: 'https://streaming.tdiradio.com/radiolola.mp3' },
  { label: 'RADIO S NARODNI',      url: 'https://stream.radios.rs:9016/;*.mp3' },
  { label: 'RADIO S3 · FOLK',      url: 'https://stream.radios.rs:9006/stream' },
  { label: 'RADIO S3 NARODNA',     url: 'https://stream.radios.rs:9024/stream' },
];

const CERAK_PLAYLIST = [
  { label: 'CRNI CERAK · CC #2',        url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview116/v4/a7/62/d6/a762d68b-5921-cf7d-9449-0c1af7935ecd/mzaf_6588478297435717651.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · CC #1',        url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/91/35/bf/9135bf41-efb0-7dff-231a-500f2d169bb4/mzaf_11904158578515614421.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · CC #3',        url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/cd/28/80/cd2880ca-f641-acb6-b417-13e1c5cf34dc/mzaf_6824533953993433010.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · CC #4',        url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/15/03/6e/15036eee-f383-9952-c476-45b0197249c4/mzaf_15500726684835135462.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · DLAN',         url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/c3/3a/39/c33a395c-49ac-56a2-e93a-44c3ae460095/mzaf_12462627594800321163.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · NA NOGE',      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/3a/86/be/3a86be6e-c264-4d2b-bcfe-cbcea24090c4/mzaf_17964976103301829007.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · PRVA KLASA',   url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/2b/46/7b/2b467b41-d0ab-025b-e2ab-fd3bcf6ec977/mzaf_14598054775485299022.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · NA GRANICI',   url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/43/bb/e2/43bbe208-6da6-6846-eec9-4d808a6f46c0/mzaf_6508508111711146347.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · KO JE CC?',    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/2c/d1/30/2cd130f0-dfe0-b6e5-0798-3efbe2841a07/mzaf_14964129575912637341.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · DAN I NOĆ',    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/14/0b/e7/140be70a-5456-9ba6-a1fe-fd0cc23c2934/mzaf_13960451097983723360.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · SLUŠAJ PRIČU', url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/ca/ce/00/cace002e-fac7-a84a-dee6-fcc7345e68df/mzaf_3809701332621527234.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · MOTOSPORT',    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/24/55/54/2455542f-7a73-6e97-6009-dc13f0240343/mzaf_5961836828289892405.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · ŽRLA FRLA',    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/bc/28/df/bc28df51-68b0-bdeb-2526-5a49e0552128/mzaf_4436644112224471256.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · SLOBODA',      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/f7/8a/fb/f78afb0b-f5b8-2e5d-04c0-a84a440e8d21/mzaf_16143026941366970071.plus.aac.p.m4a' },
  { label: '30ZONA & CC · 30CC',        url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/36/85/b5/3685b515-4a06-8828-468b-810975a66b71/mzaf_13830107680098098060.plus.aac.p.m4a' },
  { label: 'DEVITO ft. CC · ROLEX',     url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/f2/e3/ab/f2e3abd1-401c-62aa-ede1-238957c1a031/mzaf_8885195777360931815.plus.aac.p.m4a' },
  { label: 'CC & INDIGO · ČIKAGO',      url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/cf/c6/8f/cfc68ffb-dca9-fec3-6c65-a0fe28ba820a/mzaf_12479544587592834436.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · PARIS FLOW 5', url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/3e/6a/27/3e6a276b-1b21-d2fb-37c9-42a419e4a293/mzaf_14394266989646589.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · DARK SIDE',    url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/52/1b/22/521b220a-fbd3-104a-0d8c-40182afe4835/mzaf_10166177475429760727.plus.aac.p.m4a' },
  { label: 'CRNI CERAK · VIVA LA GENG', url: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/9a/1f/52/9a1f524f-d987-8f68-c8f8-a87b2a9504c9/mzaf_14484649230447967793.plus.aac.p.m4a' },
];

const CERAK_FALLBACK_URL = 'https://stream.radios.rs:9030/stream';

/**
 * No-repeat Fisher-Yates Shuffle Bag: guarantees fresh random order on every cycle
 * and never plays the same item twice in a row across bag boundaries!
 */
function createShuffleBag(count) {
  let bag = [];
  let lastIdx = -1;

  const refill = () => {
    bag = Array.from({ length: count }, (_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    // Avoid immediate repeat across bag boundary
    if (count > 1 && bag[bag.length - 1] === lastIdx) {
      const swap = Math.floor(Math.random() * (count - 1));
      const tmp = bag[bag.length - 1];
      bag[bag.length - 1] = bag[swap];
      bag[swap] = tmp;
    }
  };

  return {
    next() {
      if (bag.length === 0) refill();
      lastIdx = bag.pop();
      return lastIdx;
    },
  };
}

export function createYugoRadio(callbacks = {}) {
  let ctx = null;
  let masterRadioGain = null;
  let sfxGain = null;
  let analyser = null;
  let freqData = null;
  let noiseBuf = null;
  let crackleGain = null;
  let unlocked = false;

  let enabled = true;
  let sfxEnabled = true;
  let zoneMode = 'lola';     // 'lola' | 'cerak'
  let manualStation = null;  // null (auto) | 'lola' | 'cerak'
  let duckRestoreTimer = null;

  // True random shuffle bags for BOTH Crni Cerak tracks AND Serbian Narodnjaci stations!
  const cerakBag = createShuffleBag(CERAK_PLAYLIST.length);
  const lolaBag = createShuffleBag(LOLA_STATIONS.length);

  let lolaStationIdx = lolaBag.next();
  let cerakTrackIdx = cerakBag.next();
  let cerakFailedCount = 0;
  let cerakUsingFallback = false;
  let manualPressCount = 0;
  let roomSeq = 0;
  let roomSyncedMode = null;
  let pendingCerakSeekSec = null;
  let clockOffsetMs = 0;
  let pendingRemoteState = null; // applied once decks are unlocked/created

  const decks = {
    lola: { audio: null, gain: null, playing: false, connected: false },
    cerak: { audio: null, gain: null, playing: false, connected: false },
  };

  // Real-time FFT bass-transient detector state
  let rollingBass = 0.25;
  let beatPulse = 0;
  let bassEnergy = 0;
  let bassFlux = 0;
  let beatCount = 0;
  let lastBeatMs = 0;
  const eqBars = [0.2, 0.2, 0.2, 0.2];

  const activeStationId = () => manualStation || zoneMode;

  function loadLolaStation(idx, autoPlay = false) {
    const d = decks.lola;
    lolaStationIdx = ((idx % LOLA_STATIONS.length) + LOLA_STATIONS.length) % LOLA_STATIONS.length;
    if (!d.audio) return;
    d.audio.src = LOLA_STATIONS[lolaStationIdx].url;
    if (autoPlay && unlocked && enabled) {
      d.audio.play().catch(() => {});
    }
  }

  function seekCerakTo(sec) {
    const d = decks.cerak;
    if (!Number.isFinite(sec) || sec < 0) return;
    if (!d.audio) {
      pendingCerakSeekSec = sec;
      return;
    }
    if (d.audio.readyState >= 1) {
      const dur = Number.isFinite(d.audio.duration) && d.audio.duration > 0 ? d.audio.duration : null;
      const target = dur ? (sec % Math.max(1, dur)) : sec;
      if (Math.abs((d.audio.currentTime || 0) - target) > 1.5) {
        try {
          d.audio.currentTime = target;
        } catch {
          pendingCerakSeekSec = target;
        }
      }
      pendingCerakSeekSec = null;
    } else {
      pendingCerakSeekSec = sec;
    }
  }

  function loadCerakTrack(idx, autoPlay = false, startAtSec = 0) {
    const d = decks.cerak;
    const nextIdx = ((idx % CERAK_PLAYLIST.length) + CERAK_PLAYLIST.length) % CERAK_PLAYLIST.length;
    const sameTrack = nextIdx === cerakTrackIdx && !cerakUsingFallback && d.audio && d.audio.getAttribute('src') === CERAK_PLAYLIST[nextIdx].url;
    cerakTrackIdx = nextIdx;
    cerakUsingFallback = false;
    if (!d.audio) {
      pendingCerakSeekSec = startAtSec > 0 ? startAtSec : null;
      return;
    }
    if (!sameTrack) {
      d.audio.src = CERAK_PLAYLIST[cerakTrackIdx].url;
      pendingCerakSeekSec = startAtSec > 0 ? startAtSec : null;
      try { d.audio.currentTime = 0; } catch { /* ignore until loadedmetadata */ }
    } else if (startAtSec > 0) {
      seekCerakTo(startAtSec);
    }
    if (autoPlay && unlocked && enabled) {
      d.audio.play().catch(() => {});
    }
  }

  function setupLolaDeck() {
    const d = decks.lola;
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'none';
    audio.src = LOLA_STATIONS[lolaStationIdx].url;
    audio.volume = 1.0;

    let failCount = 0;
    audio.addEventListener('error', () => {
      failCount++;
      if (failCount <= LOLA_STATIONS.length) {
        loadLolaStation(lolaBag.next(), unlocked && enabled && activeStationId() === 'lola');
      }
    });

    const gain = ctx.createGain();
    gain.gain.value = activeStationId() === 'lola' ? 1.0 : 0.0;

    try {
      const srcNode = ctx.createMediaElementSource(audio);
      srcNode.connect(gain);
      gain.connect(analyser);
      d.connected = true;
    } catch (err) {
      console.warn('WebAudio MediaElementSource fallback for lola:', err);
    }

    d.audio = audio;
    d.gain = gain;
  }

  function setupCerakDeck() {
    const d = decks.cerak;
    const audio = new Audio();
    audio.crossOrigin = 'anonymous';
    audio.preload = 'metadata';
    audio.src = CERAK_PLAYLIST[cerakTrackIdx].url;
    audio.volume = 1.0;

    // Apply pending seek once track metadata is ready (for synced multiplayer playback!)
    audio.addEventListener('loadedmetadata', () => {
      if (pendingCerakSeekSec !== null) {
        const target = pendingCerakSeekSec;
        pendingCerakSeekSec = null;
        seekCerakTo(target);
      }
    });

    // Seamless SHUFFLED Crni Cerak playlist: if playing room-synced Cerak, let server advance;
    // if playing local Cerak zone music, advance locally so Crni Cerak NEVER stops after 1 track!
    audio.addEventListener('ended', () => {
      if (enabled && activeStationId() === 'cerak' && !cerakUsingFallback) {
        if (roomSyncedMode === 'cerak' && manualStation === 'cerak' && callbacks.onTrackEnded?.(roomSeq)) {
          return;
        }
        loadCerakTrack(cerakBag.next(), true);
      }
    });

    audio.addEventListener('error', () => {
      cerakFailedCount++;
      if (cerakFailedCount < 5) {
        loadCerakTrack(cerakBag.next(), enabled && activeStationId() === 'cerak');
      } else if (!cerakUsingFallback) {
        cerakUsingFallback = true;
        audio.src = CERAK_FALLBACK_URL;
        if (unlocked && enabled && activeStationId() === 'cerak') {
          audio.play().catch(() => {});
        }
      }
    });

    const gain = ctx.createGain();
    gain.gain.value = activeStationId() === 'cerak' ? 1.0 : 0.0;

    try {
      const srcNode = ctx.createMediaElementSource(audio);
      srcNode.connect(gain);
      gain.connect(analyser);
      d.connected = true;
    } catch (err) {
      console.warn('WebAudio MediaElementSource fallback for cerak:', err);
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

  function applyCrossfade(fadeSec = 0.4) {
    if (!unlocked || !ctx) return;
    const now = ctx.currentTime;
    const target = activeStationId();

    masterRadioGain.gain.cancelScheduledValues(now);
    masterRadioGain.gain.setTargetAtTime(enabled ? 0.62 : 0.0, now, 0.08);

    for (const key of ['lola', 'cerak']) {
      const d = decks[key];
      if (!d.gain) continue;
      const on = enabled && key === target;
      d.gain.gain.cancelScheduledValues(now);
      d.gain.gain.setTargetAtTime(on ? (key === 'cerak' ? 1.12 : 1.0) : 0.0, now, fadeSec * 0.35);
      if (on) {
        startDeckPlayback(key);
      } else if (d.audio && !d.audio.paused) {
        setTimeout(() => {
          if ((!enabled || activeStationId() !== key) && d.audio && !d.audio.paused) {
            d.audio.pause();
          }
        }, 420);
      }
    }
  }

  function makeVintageRadioCurve(drive = 1.65, samples = 1024) {
    const curve = new Float32Array(samples);
    const norm = Math.tanh(drive) || 1;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      // Subtle asymmetric warm transistor/paper-cone saturation
      curve[i] = Math.tanh(x * drive + 0.08 * x * x) / norm;
    }
    return curve;
  }

  /**
   * Builds a 4-second seamless buffer of authentic 1980s Yugo FM radio hiss + sparse crackles & pops!
   */
  function createRadioCrackleBuffer(audioCtx) {
    const seconds = 4.0;
    const len = Math.floor(audioCtx.sampleRate * seconds);
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);

    // 1. Soft continuous analog FM tuner hiss bed (filtered slightly warm)
    let lpState = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lpState = lpState * 0.55 + white * 0.45;
      data[i] = lpState * 0.045;
    }

    // 2. Organic sparse crackles, static ticks & tiny loose-antenna bursts
    const tickCount = 115;
    for (let k = 0; k < tickCount; k++) {
      const pos = Math.floor(Math.random() * (len - 40));
      const amp = (0.14 + Math.random() * 0.46) * (Math.random() > 0.5 ? 1 : -1);
      const decayLen = 2 + Math.floor(Math.random() * 14);
      for (let j = 0; j < decayLen && pos + j < len; j++) {
        const env = Math.exp(-j / (decayLen * 0.32));
        data[pos + j] += amp * env * (0.6 + Math.random() * 0.4);
      }
      // Occasional tiny double-crackle cluster (classic dusty volume knob / FM interference)
      if (Math.random() < 0.28) {
        const pos2 = pos + 18 + Math.floor(Math.random() * 55);
        if (pos2 + 6 < len) {
          for (let j = 0; j < 6; j++) {
            data[pos2 + j] += amp * 0.55 * Math.exp(-j * 0.45);
          }
        }
      }
    }

    return buf;
  }

  /**
   * Short analog FM tuning static burst ("kshh-krk!") when changing stations or hitting a pothole!
   */
  function playTuningStatic(dur = 0.24, level = 0.22) {
    if (!unlocked || !enabled || !ctx || !noiseBuf || !masterRadioGain) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1600 + Math.random() * 900, now);
    bp.frequency.exponentialRampToValueAtTime(3400, now + dur * 0.6);
    bp.Q.value = 1.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(level, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(masterRadioGain);
    src.start(now);
    src.stop(now + dur + 0.02);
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

    analyser = ctx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.65;
    freqData = new Uint8Array(analyser.frequencyBinCount);

    masterRadioGain = ctx.createGain();
    masterRadioGain.gain.value = enabled ? 0.62 : 0.0;

    // ---- Vintage 1980s Yugo 45 Dashboard FM Radio Filter Chain (Ei Niš / Iskra vibe!) ----
    // Kept AFTER analyser so full deep bass still drives the Yugo bounce & HUD EQ!
    const radioHP = ctx.createBiquadFilter();
    radioHP.type = 'highpass';
    radioHP.frequency.value = 215;
    radioHP.Q.value = 0.78;

    const radioMid = ctx.createBiquadFilter();
    radioMid.type = 'peaking';
    radioMid.frequency.value = 1380;
    radioMid.Q.value = 1.05;
    radioMid.gain.value = 4.2;

    const radioLP = ctx.createBiquadFilter();
    radioLP.type = 'lowpass';
    radioLP.frequency.value = 4500;
    radioLP.Q.value = 0.92;

    const radioSat = ctx.createWaveShaper();
    radioSat.curve = makeVintageRadioCurve(1.62);
    radioSat.oversample = '2x';

    analyser.connect(radioHP);
    radioHP.connect(radioMid);
    radioMid.connect(radioLP);
    radioLP.connect(radioSat);
    radioSat.connect(masterRadioGain);
    masterRadioGain.connect(ctx.destination);

    // ---- Continuous Old-Radio Crackle & FM Tuner Hiss Layer ----
    const crackleSrc = ctx.createBufferSource();
    crackleSrc.buffer = createRadioCrackleBuffer(ctx);
    crackleSrc.loop = true;

    const crackleBP = ctx.createBiquadFilter();
    crackleBP.type = 'bandpass';
    crackleBP.frequency.value = 2650;
    crackleBP.Q.value = 0.85;

    crackleGain = ctx.createGain();
    crackleGain.gain.value = 0.24;

    crackleSrc.connect(crackleBP);
    crackleBP.connect(crackleGain);
    crackleGain.connect(masterRadioGain);
    crackleSrc.start();

    sfxGain = ctx.createGain();
    sfxGain.gain.value = sfxEnabled ? 0.38 : 0.0;
    sfxGain.connect(ctx.destination);

    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const arr = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) arr[i] = Math.random() * 2 - 1;

    setupLolaDeck();
    setupCerakDeck();
    unlocked = true;

    if (pendingRemoteState) {
      const { radioState, serverNow } = pendingRemoteState;
      pendingRemoteState = null;
      applyRemoteStateInternal(radioState, serverNow, true);
    }

    applyCrossfade(0.4);
  }

  function getSyncState() {
    return {
      mode: activeStationId(),
      lolaIdx: lolaStationIdx,
      cerakIdx: cerakTrackIdx,
      seq: roomSeq,
    };
  }

  function applyRemoteStateInternal(radioState, serverNow, silent = false) {
    if (!radioState || (radioState.mode !== 'lola' && radioState.mode !== 'cerak')) return false;
    if (Number.isFinite(serverNow)) {
      clockOffsetMs = serverNow - Date.now();
    }
    const prevMode = activeStationId();
    const prevLola = lolaStationIdx;
    const prevCerak = cerakTrackIdx;

    const nextMode = radioState.mode === 'cerak' ? 'cerak' : 'lola';
    const nextLola = ((Number(radioState.lolaIdx) || 0) % LOLA_STATIONS.length + LOLA_STATIONS.length) % LOLA_STATIONS.length;
    const nextCerak = ((Number(radioState.cerakIdx) || 0) % CERAK_PLAYLIST.length + CERAK_PLAYLIST.length) % CERAK_PLAYLIST.length;

    roomSeq = Number(radioState.seq) || roomSeq;
    roomSyncedMode = nextMode;
    manualStation = nextMode;
    manualPressCount = 0;

    const elapsedSec = Number.isFinite(radioState.trackStartedAt)
      ? Math.max(0, (Date.now() + clockOffsetMs - radioState.trackStartedAt) / 1000)
      : 0;

    const changed = nextMode !== prevMode || (nextMode === 'cerak' ? nextCerak !== prevCerak : nextLola !== prevLola);

    if (nextMode === 'lola') {
      if (nextLola !== prevLola || !decks.lola.audio?.src) {
        loadLolaStation(nextLola, unlocked && enabled);
      }
      cerakTrackIdx = nextCerak;
    } else {
      lolaStationIdx = nextLola;
      loadCerakTrack(nextCerak, unlocked && enabled, elapsedSec);
    }

    if (changed && !silent && enabled) {
      playTuningStatic(0.24, 0.2);
    }
    applyCrossfade(0.32);
    return changed;
  }

  // ---- Belgrade Street SFX (Taxi Horn, Bus Air Horn, Scooter Bell, Pothole Thud) ----
  function playTaxiHorn() {
    if (!unlocked || !sfxEnabled || !ctx) return;
    const now = ctx.currentTime;
    // Slight random pitch variance so every Belgrade taxi horn has its own character!
    const detune = 0.92 + Math.random() * 0.16;
    for (const off of [0, 0.16 + Math.random() * 0.04]) {
      for (const freq of [405 * detune, 510 * detune]) {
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
    const detune = 0.93 + Math.random() * 0.14;
    for (const freq of [175 * detune, 222 * detune]) {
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
    const base = 790 + Math.random() * 180;
    for (const off of [0, 0.09]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(base + off * 400, now + off);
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
    o.frequency.setValueAtTime(135 + Math.random() * 25, now);
    o.frequency.exponentialRampToValueAtTime(32, now + 0.16);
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
    f.frequency.value = 460 + Math.random() * 90;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(f);
    f.connect(ng);
    ng.connect(sfxGain);
    src.start(now);
    src.stop(now + 0.12);

    // Loose Yugo dashboard radio wiring crackles briefly on pothole jolt!
    playTuningStatic(0.18, 0.28);
  }

  return {
    unlock,
    /**
     * Applies authoritative multiplayer room radio state so everyone in the room hears the same music.
     */
    applyRemoteState(radioState, serverNow, { silent = false } = {}) {
      if (!radioState) return false;
      if (!unlocked) {
        // Store so it applies seamlessly the instant audio unlocks
        pendingRemoteState = { radioState, serverNow };
        const nextMode = radioState.mode === 'cerak' ? 'cerak' : 'lola';
        roomSyncedMode = nextMode;
        manualStation = nextMode;
        lolaStationIdx = ((Number(radioState.lolaIdx) || 0) % LOLA_STATIONS.length + LOLA_STATIONS.length) % LOLA_STATIONS.length;
        cerakTrackIdx = ((Number(radioState.cerakIdx) || 0) % CERAK_PLAYLIST.length + CERAK_PLAYLIST.length) % CERAK_PLAYLIST.length;
        roomSeq = Number(radioState.seq) || roomSeq;
        return true;
      }
      return applyRemoteStateInternal(radioState, serverNow, silent);
    },
    getSyncState,
    /**
     * Picks a brand-new random Crni Cerak song & random live Serbian Narodnjaci station
     * on each new race / restart so every run feels completely fresh!
     */
    shuffleForNewRun() {
      manualStation = null;
      manualPressCount = 0;
      zoneMode = 'lola';
      loadCerakTrack(cerakBag.next(), false);
      loadLolaStation(lolaBag.next(), unlocked && enabled);
      applyCrossfade(0.35);
      callbacks.onStationChange?.(getSyncState());
    },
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
    /**
     * Press M or click Radio HUD pill to shuffle/skip stations & tracks!
     * (Use the dedicated ON/OFF button or N key to turn the radio on/off.)
     */
    cycleStation() {
      unlock();
      if (!enabled) {
        enabled = true;
      } else {
        manualPressCount++;
        if (activeStationId() === 'lola') {
          if (manualPressCount === 1) {
            manualStation = 'lola';
            loadLolaStation(lolaBag.next(), true);
          } else {
            manualStation = 'cerak';
            loadCerakTrack(cerakBag.next(), true);
          }
        } else if (manualPressCount < 5) {
          manualStation = 'cerak';
          loadCerakTrack(cerakBag.next(), true);
        } else {
          manualStation = 'lola';
          manualPressCount = 0;
          loadLolaStation(lolaBag.next(), true);
        }
      }
      if (enabled) playTuningStatic(0.24, 0.22);
      applyCrossfade(0.3);
      callbacks.onStationChange?.(getSyncState());
      return this.getStationInfo();
    },
    setZone(isCerak) {
      const next = isCerak ? 'cerak' : 'lola';
      if (next !== zoneMode) {
        zoneMode = next;
        manualStation = null;
        manualPressCount = 0;
        // Every time you cross into Cerak, cue a FRESH random Crni Cerak banger!
        if (next === 'cerak') {
          loadCerakTrack(cerakBag.next(), true);
        }
        if (enabled) playTuningStatic(0.28, 0.24);
        applyCrossfade(0.42);
        return true;
      }
      return false;
    },
    getStationInfo() {
      const stId = activeStationId();
      let label = 'RADIO: OFF';
      if (enabled) {
        if (stId === 'cerak') {
          label = cerakUsingFallback ? 'CERAK · RAP/TRAP LIVE' : CERAK_PLAYLIST[cerakTrackIdx].label;
        } else {
          label = LOLA_STATIONS[lolaStationIdx].label;
        }
      }
      return {
        enabled,
        id: stId,
        isCerak: stId === 'cerak',
        label,
        lolaStationIdx,
        cerakTrackIdx,
        cerakTotal: CERAK_PLAYLIST.length,
        usingFallback: cerakUsingFallback,
        lolaReady: decks.lola.audio?.readyState ?? 0,
        cerakReady: decks.cerak.audio?.readyState ?? 0,
        cerakPaused: decks.cerak.audio?.paused ?? true,
        cerakTime: Math.round((decks.cerak.audio?.currentTime ?? 0) * 10) / 10,
        bass: Math.round(bassEnergy * 100) / 100,
        beats: beatCount,
      };
    },
    updateVisualBeat(dt) {
      const isCerak = activeStationId() === 'cerak';

      if (unlocked && enabled && analyser && freqData) {
        analyser.getByteFrequencyData(freqData);
        const b0 = (freqData[0] + freqData[1] + freqData[2]) / (3 * 255);
        const b1 = (freqData[3] + freqData[4] + freqData[5] + freqData[6]) / (4 * 255);
        const b2 = (freqData[8] + freqData[10] + freqData[12] + freqData[14]) / (4 * 255);
        const b3 = (freqData[20] + freqData[24] + freqData[28] + freqData[34]) / (4 * 255);

        const hasRealSignal = (b0 + b1 + b2) > 0.03;

        if (hasRealSignal) {
          eqBars[0] = clamp(b0 * 1.22, 0.14, 1.0);
          eqBars[1] = clamp(b1 * 1.28, 0.14, 1.0);
          eqBars[2] = clamp(b2 * 1.36, 0.14, 1.0);
          eqBars[3] = clamp(b3 * 1.68, 0.14, 1.0);

          const rollAlpha = 1 - Math.exp(-Math.min(dt, 0.05) * 5.5);
          rollingBass += (b0 - rollingBass) * rollAlpha;
          const flux = Math.max(0, b0 - rollingBass * 1.03);
          const nowMs = performance.now();

          if (flux > 0.032 && b0 > 0.26 && nowMs - lastBeatMs > 210) {
            lastBeatMs = nowMs;
            beatCount++;
            beatPulse = 1.0;
          } else {
            beatPulse *= Math.exp(-dt * 9.0);
          }

          const targetFlux = clamp(flux * (isCerak ? 6.2 : 5.0), 0, 1.0);
          bassFlux += (targetFlux - bassFlux) * clamp(dt * 22, 0, 1);

          const targetBass = clamp((b0 * 0.68 + flux * 4.0) * (isCerak ? 1.38 : 1.08), 0, 1.48);
          bassEnergy += (targetBass - bassEnergy) * clamp(dt * 18, 0, 1);
        } else {
          beatPulse *= Math.exp(-dt * 6.0);
          bassEnergy *= Math.exp(-dt * 6.0);
          bassFlux *= Math.exp(-dt * 8.0);
          for (let i = 0; i < 4; i++) eqBars[i] = 0.18 + Math.sin(performance.now() * 0.006 + i) * 0.08;
        }
      } else {
        beatPulse = 0;
        bassEnergy = 0;
        bassFlux = 0;
        for (let i = 0; i < 4; i++) eqBars[i] = 0.14;
      }

      return {
        beatPulse: enabled ? clamp(beatPulse, 0, 1) : 0,
        bassEnergy: enabled ? clamp(bassEnergy, 0, 1.48) : 0,
        bassFlux: enabled ? clamp(bassFlux, 0, 1) : 0,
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
    /**
     * Briefly dips radio volume when an angry Belgrade taxi driver yells right beside the Yugo
     * so every Serbian insult and Doppler pitch bend cuts through clearly!
     */
    duckForShout(durationSec = 1.6, strength = 1.0) {
      if (!unlocked || !enabled || !ctx || !masterRadioGain) return;
      const now = ctx.currentTime;
      const duckGain = clamp(0.62 * (1 - 0.18 * clamp(strength, 0.2, 1.0)), 0.48, 0.62);
      masterRadioGain.gain.cancelScheduledValues(now);
      masterRadioGain.gain.setTargetAtTime(duckGain, now, 0.08);
      clearTimeout(duckRestoreTimer);
      duckRestoreTimer = setTimeout(() => {
        if (ctx && masterRadioGain && enabled) {
          masterRadioGain.gain.setTargetAtTime(0.62, ctx.currentTime, 0.25);
        }
      }, Math.max(350, Math.round(durationSec * 800)));
    },
  };
}
