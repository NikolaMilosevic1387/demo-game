import { clamp, lerp, smoothstep } from '../utils/geo.js';

/**
 * Authentic Belgrade Taxi Road-Rage Shout Catalog
 * Each entry binds a comic speech-bubble line 1:1 to a pre-generated Serbian neural voice clip
 * played through WebAudio AudioBufferSourceNode with real-time frame-by-frame Doppler playbackRate!
 */
export const TAXI_SHOUT_CATALOG = [
  { id: 'taxi_01', url: './assets/audio/taxi/taxi_01.mp3', text: 'GDE ĆEŠ BRE S TIM JUGOM?!',          voice: 'male',   kind: 'heckle' },
  { id: 'taxi_02', url: './assets/audio/taxi/taxi_02.mp3', text: 'ALOOO, ŽMIGAVAC JE BESPLATAN!',      voice: 'male',   kind: 'heckle' },
  { id: 'taxi_03', url: './assets/audio/taxi/taxi_03.mp3', text: 'KO TI DADE DOZVOLU, MAJSTORE?!',     voice: 'male',   kind: 'heckle' },
  { id: 'taxi_04', url: './assets/audio/taxi/taxi_04.mp3', text: 'EJ BRE, POLAKO, ODE MI BRANIK!',     voice: 'female', kind: 'heckle' },
  { id: 'taxi_05', url: './assets/audio/taxi/taxi_05.mp3', text: 'ČUVAJ RETROVIZOR, KRALJU!',          voice: 'male',   kind: 'heckle' },
  { id: 'taxi_06', url: './assets/audio/taxi/taxi_06.mp3', text: 'KUD SI NAVALIO, NISAM TI JA RELI!',  voice: 'male',   kind: 'heckle' },
  { id: 'taxi_07', url: './assets/audio/taxi/taxi_07.mp3', text: 'ŠTA SE GURAŠ BRE?!',                  voice: 'male',   kind: 'heckle' },
  { id: 'taxi_08', url: './assets/audio/taxi/taxi_08.mp3', text: 'PAZI BRANIK, NA LIZING MI JE!',      voice: 'male',   kind: 'heckle' },
  { id: 'taxi_09', url: './assets/audio/taxi/taxi_09.mp3', text: 'EJ, ODNESE MI VRATA!',               voice: 'female', kind: 'heckle' },
  { id: 'taxi_10', url: './assets/audio/taxi/taxi_10.mp3', text: 'NISI SAM NA ULICI, MAJSTORE!',       voice: 'male',   kind: 'heckle' },
  { id: 'taxi_11', url: './assets/audio/taxi/taxi_11.mp3', text: 'ALOO MAJSTORE, POLAKO MALO!',        voice: 'male',   kind: 'heckle' },
  { id: 'taxi_12', url: './assets/audio/taxi/taxi_12.mp3', text: 'BRE ŠTA VOZIŠ TO, LETI KO RAKETA!',  voice: 'male',   kind: 'heckle' },
  { id: 'taxi_13', url: './assets/audio/taxi/taxi_13.mp3', text: 'OTKUD JUGO OVAKO BRZ, BRATE?!',      voice: 'male',   kind: 'heckle' },
  { id: 'taxi_14', url: './assets/audio/taxi/taxi_14.mp3', text: 'JEL TI RADI SIRENA IL SAMO GAS?!',   voice: 'male',   kind: 'heckle' },
  { id: 'taxi_15', url: './assets/audio/taxi/taxi_15.mp3', text: 'SLAVIJA STOJI OD JUTROS, BRATE!',    voice: 'male',   kind: 'heckle' },
  { id: 'taxi_16', url: './assets/audio/taxi/taxi_16.mp3', text: 'ČEKAJ RED KO SVI NORMALNI LJUDI!',   voice: 'male',   kind: 'heckle' },
  { id: 'taxi_17', url: './assets/audio/taxi/taxi_17.mp3', text: 'AJDE BRE PROLAZI VEĆ JEDNOM!',       voice: 'female', kind: 'heckle' },
  { id: 'taxi_18', url: './assets/audio/taxi/taxi_18.mp3', text: 'KOJI TI JE OVO PRILAZ, BRATE?!',     voice: 'male',   kind: 'heckle' },
  { id: 'taxi_19', url: './assets/audio/taxi/taxi_19.mp3', text: 'ALOOO BRE, UDARI ME!!',              voice: 'male',   kind: 'bump' },
  { id: 'taxi_20', url: './assets/audio/taxi/taxi_20.mp3', text: 'STANI BRE! KO ĆE OVO DA PLATI?!',    voice: 'male',   kind: 'bump' },
];

// Authentic European / Belgrade taxi dual-tone snail horn frequency pairs (major 3rd intervals)
export const TAXI_HORN_PROFILES = [
  { f1: 400, f2: 500, bite: 1.50 }, // Classic Škoda Octavia / VW Passat Belgrade taxi
  { f1: 375, f2: 472, bite: 1.50 }, // Warm older Zastava / Renault taxi
  { f1: 425, f2: 535, bite: 1.49 }, // Punchy Dacia Logan / Fiat Tipo taxi
  { f1: 390, f2: 492, bite: 1.51 }, // Raspy Slavija veteran taxi
  { f1: 445, f2: 558, bite: 1.50 }, // Sharp modern Pink / Lux taxi
];

// Effective speed of sound in m/s (~2.17x physical Doppler factor vs 343 m/s)
// Tuned so urban Yugo speeds (70-130 km/h) and oncoming Belgrade taxis produce an unmistakable,
// thrilling automotive Doppler sweep (~5 to 10 semitones) without breaking voice intelligibility.
const DOPPLER_C_EFF = 158;
const DOPPLER_MIN = 0.56;
const DOPPLER_MAX = 1.58;

function makeSoftClipCurve(drive = 1.8, asym = 0.0, samples = 1024) {
  const curve = new Float32Array(samples);
  const norm = Math.tanh(drive) || 1;
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive + asym * x * x) / norm;
  }
  return curve;
}

/**
 * Real-Time 3D Spatial + Physical Doppler Audio Engine for Belgrade Traffic:
 * - True frame-by-frame Doppler shift on EVERY active car horn, bus air horn, scooter beep,
 *   AND angry Serbian taxi driver yell (via live oscillator frequency & AudioBuffer playbackRate!)
 * - Camera-oriented stereo L/R panning + smooth inverse-distance rolloff + air-absorption lowpass
 * - Car-window shouting projection EQ + dynamics compressor so yells cut cleanly over Radio Lola
 * - Automatic procedural formant-shout fallback if an MP3 clip is still decoding or offline
 */
export function createDopplerTrafficAudio(options = {}) {
  const { onShoutStart = null } = options;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let hornBus = null;
  let voiceBus = null;
  let hornClipCurve = null;
  let voiceClipCurve = null;
  let noiseBuf = null;
  let unlocked = false;
  let enabled = true;

  // Prefetched raw bytes & decoded WebAudio buffers keyed by shout ID
  const rawBuffers = new Map();
  const decodedBuffers = new Map();
  let prefetchStarted = false;
  let decodingStarted = false;

  // Live listener state (updated every render frame from camera + carState)
  const listener = {
    x: 0,
    y: 25,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    rightX: -1,
    rightY: 0,
    rightZ: 0,
  };

  // Active 3D Doppler-tracked voices (horns & shouts)
  const activeVoices = [];
  const lastEventLog = [];

  function recordTelemetryEvent(entry) {
    lastEventLog.push(entry);
    if (lastEventLog.length > 16) lastEventLog.shift();
  }

  /**
   * Start fetching tiny MP3 clips immediately (before user gesture) so decoding is instant on Play!
   */
  function preload() {
    if (prefetchStarted) return;
    prefetchStarted = true;

    for (const item of TAXI_SHOUT_CATALOG) {
      fetch(item.url)
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((ab) => {
          if (!ab) return;
          rawBuffers.set(item.id, ab);
          if (ctx && unlocked) decodeSingle(item.id, ab);
        })
        .catch(() => {
          // Graceful fallback to procedural formant shout if offline
        });
    }
  }

  function decodeSingle(id, arrayBuf) {
    if (!ctx || decodedBuffers.has(id)) return;
    // Clone slice because decodeAudioData detaches the ArrayBuffer
    const copy = arrayBuf.slice(0);
    ctx.decodeAudioData(
      copy,
      (audioBuf) => {
        decodedBuffers.set(id, audioBuf);
      },
      () => {
        // Ignore decode failure; fallback synth handles it
      }
    );
  }

  function decodeAllReady() {
    if (!ctx || decodingStarted) return;
    decodingStarted = true;
    for (const [id, ab] of rawBuffers.entries()) {
      decodeSingle(id, ab);
    }
  }

  function unlock() {
    preload();
    if (unlocked) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      decodeAllReady();
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    ctx = new AudioCtx();

    // Master limiter/compressor so Slavija traffic jams stay loud, punchy & distortion-free
    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -13;
    compressor.knee.value = 18;
    compressor.ratio.value = 5.5;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.14;

    masterGain = ctx.createGain();
    masterGain.gain.value = enabled ? 0.92 : 0.0;
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // ---- 1. Horn Bus ----
    hornBus = ctx.createGain();
    hornBus.gain.value = 0.92;
    hornBus.connect(compressor);

    // ---- 2. Outdoor Belgrade Street / Car-Window Acoustic Voice Bus ----
    // Strips dry studio lows & synthetic AI top-end sibilance, adds warm hoarse grit
    // and subtle concrete-facade street slapback echo so voices sit organically in traffic!
    voiceBus = ctx.createGain();
    voiceBus.gain.value = 0.94;

    const voiceHP = ctx.createBiquadFilter();
    voiceHP.type = 'highpass';
    voiceHP.frequency.value = 320;
    voiceHP.Q.value = 0.75;

    const voiceLP = ctx.createBiquadFilter();
    voiceLP.type = 'lowpass';
    voiceLP.frequency.value = 3300;
    voiceLP.Q.value = 0.85;

    const voiceBody = ctx.createBiquadFilter();
    voiceBody.type = 'peaking';
    voiceBody.frequency.value = 1150;
    voiceBody.Q.value = 1.05;
    voiceBody.gain.value = 3.2;

    const voicePresence = ctx.createBiquadFilter();
    voicePresence.type = 'peaking';
    voicePresence.frequency.value = 2150;
    voicePresence.Q.value = 1.25;
    voicePresence.gain.value = 3.8;

    const voiceComp = ctx.createDynamicsCompressor();
    voiceComp.threshold.value = -22;
    voiceComp.knee.value = 16;
    voiceComp.ratio.value = 4.5;
    voiceComp.attack.value = 0.006;
    voiceComp.release.value = 0.11;

    voiceClipCurve = makeSoftClipCurve(1.95, 0.14);
    const voiceSat = ctx.createWaveShaper();
    voiceSat.curve = voiceClipCurve;
    voiceSat.oversample = '2x';

    hornClipCurve = makeSoftClipCurve(2.15, 0.0);

    // Subtle Belgrade building-facade street slapback (breaks dry studio TTS feel!)
    const slapLP = ctx.createBiquadFilter();
    slapLP.type = 'lowpass';
    slapLP.frequency.value = 1950;

    const slap1 = ctx.createDelay(0.1);
    slap1.delayTime.value = 0.019;
    const slap1Gain = ctx.createGain();
    slap1Gain.gain.value = 0.18;

    const slap2 = ctx.createDelay(0.1);
    slap2.delayTime.value = 0.044;
    const slap2Gain = ctx.createGain();
    slap2Gain.gain.value = 0.11;

    voiceBus.connect(voiceHP);
    voiceHP.connect(voiceLP);
    voiceLP.connect(voiceBody);
    voiceBody.connect(voicePresence);
    voicePresence.connect(voiceComp);
    voiceComp.connect(voiceSat);

    // Dry street signal + short urban facade reflections
    voiceSat.connect(compressor);
    voiceSat.connect(slapLP);
    slapLP.connect(slap1);
    slap1.connect(slap1Gain);
    slap1Gain.connect(compressor);
    slapLP.connect(slap2);
    slap2.connect(slap2Gain);
    slap2Gain.connect(compressor);

    // Shared white noise buffer for air whoosh / formant consonant breath
    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;

    unlocked = true;
    decodeAllReady();
  }

  /**
   * Classical 3D acoustic Doppler + stereo pan + distance rolloff + air-absorption calculation.
   */
  function computeSpatial(source, maxDist = 115, refDist = 8.0) {
    const sx = Number.isFinite(source?.x) ? source.x : listener.x;
    const sy = (Number.isFinite(source?.y) ? source.y : listener.y) + 1.25;
    const sz = Number.isFinite(source?.z) ? source.z : listener.z;
    const svx = Number.isFinite(source?.vx) ? source.vx : 0;
    const svy = Number.isFinite(source?.vy) ? source.vy : 0;
    const svz = Number.isFinite(source?.vz) ? source.vz : 0;

    const dx = sx - listener.x;
    const dy = sy - listener.y;
    const dz = sz - listener.z;
    const dist = Math.hypot(dx, dy, dz);
    const safeDist = Math.max(dist, 0.45);

    // Unit vector pointing from Listener -> Source
    const ux = dx / safeDist;
    const uy = dy / safeDist;
    const uz = dz / safeDist;

    // Radial velocity components along line of sight:
    // vListenerToward > 0 when listener moves TOWARD source
    // vSourceAway     > 0 when source moves AWAY from listener
    const vListenerToward = listener.vx * ux + listener.vy * uy + listener.vz * uz;
    const vSourceAway = svx * ux + svy * uy + svz * uz;

    const num = clamp(DOPPLER_C_EFF + vListenerToward, DOPPLER_C_EFF * 0.42, DOPPLER_C_EFF * 1.65);
    const den = clamp(DOPPLER_C_EFF + vSourceAway, DOPPLER_C_EFF * 0.42, DOPPLER_C_EFF * 1.65);
    const doppler = clamp(num / den, DOPPLER_MIN, DOPPLER_MAX);

    // Distance attenuation (full punch beside car, clearly audible down the street)
    const distTerm = Math.max(0, dist - 3.6) / refDist;
    const rolloff = 1 / (1 + Math.pow(distTerm, 1.28));
    const tailFade = smoothstep(maxDist, maxDist * 0.70, dist);
    const gain = clamp(rolloff * tailFade, 0, 1);

    // Camera-aligned stereo pan
    const rightDot = dx * listener.rightX + dy * listener.rightY + dz * listener.rightZ;
    const pan = clamp(rightDot / Math.max(dist, 4.0), -0.92, 0.92);

    // Air absorption lowpass filter cutoff (crisp nearby -> muffled in distance)
    const airCutoff = lerp(7400, 920, clamp((dist - 5) / 72, 0, 1));

    return {
      dist,
      doppler,
      gain,
      pan,
      airCutoff,
      closingSpeed: vListenerToward - vSourceAway,
    };
  }

  function createSpatialStage(destBus, initialSpatial, baseGain = 1.0) {
    const now = ctx.currentTime;

    const airFilter = ctx.createBiquadFilter();
    airFilter.type = 'lowpass';
    airFilter.frequency.setValueAtTime(initialSpatial.airCutoff, now);
    airFilter.Q.value = 0.65;

    const distGain = ctx.createGain();
    distGain.gain.setValueAtTime(initialSpatial.gain * baseGain, now);

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(initialSpatial.pan, now);

    airFilter.connect(distGain);
    distGain.connect(panner);
    panner.connect(destBus);

    return { airFilter, distGain, panner };
  }

  function cleanupVoice(voice) {
    if (voice.stopped) return;
    voice.stopped = true;
    try {
      voice.onCleanup?.();
    } catch {
      // ignore
    }
    try {
      voice.stage?.airFilter.disconnect();
      voice.stage?.distGain.disconnect();
      voice.stage?.panner.disconnect();
    } catch {
      // ignore
    }
  }

  function enforcePolyphony(category, maxCount) {
    const matching = activeVoices.filter((v) => !v.stopped && v.category === category);
    while (matching.length >= maxCount) {
      // Drop the quietest / farthest existing voice
      matching.sort((a, b) => a.lastGain - b.lastGain);
      const oldest = matching.shift();
      cleanupVoice(oldest);
      const idx = activeVoices.indexOf(oldest);
      if (idx >= 0) activeVoices.splice(idx, 1);
    }
  }

  /**
   * Builds horn blast envelope segments: [startOffset, duration, peakLevel]
   */
  function getTaxiHornPattern(patternName) {
    switch (patternName) {
      case 'flyby': {
        // Long sustained Belgrade flyby blast — showcases the continuous Doppler pitch drop!
        const dur = 1.35 + Math.random() * 0.55;
        return { segments: [[0.0, dur, 1.0]], totalDur: dur + 0.08 };
      }
      case 'rage': {
        // Furious Belgrade double-tap + LOOOONG enraged horn hold!
        const hold = 1.05 + Math.random() * 0.50;
        return {
          segments: [
            [0.0, 0.13, 0.92],
            [0.21, 0.13, 0.96],
            [0.42, hold, 1.0],
          ],
          totalDur: 0.42 + hold + 0.08,
        };
      }
      case 'bump': {
        // Immediate maxed-out angry blast after collision/graze
        return {
          segments: [
            [0.0, 0.18, 1.0],
            [0.24, 1.35, 1.05],
          ],
          totalDur: 1.66,
        };
      }
      case 'short': {
        // Quick impatient Slavija jam double-toot
        return {
          segments: [
            [0.0, 0.22, 0.72],
            [0.32, 0.34, 0.78],
          ],
          totalDur: 0.74,
        };
      }
      case 'double':
      default: {
        // Expressive angry double-blast
        const second = 0.65 + Math.random() * 0.35;
        return {
          segments: [
            [0.0, 0.26, 0.90],
            [0.38, second, 0.98],
          ],
          totalDur: 0.38 + second + 0.08,
        };
      }
    }
  }

  /**
   * Plays a rich, brassy dual-tone European Belgrade taxi horn tied 1:1 to a moving 3D vehicle
   * with continuous frame-by-frame Doppler frequency shifting, stereo panning & air absorption!
   */
  function playTaxiHorn(vehicle, pattern = 'flyby', volumeMul = 1.0) {
    if (!unlocked || !enabled || !ctx || !vehicle) return 0;

    const spatial = computeSpatial(vehicle, 125, 9.0);
    if (spatial.dist > 120) return 0;

    enforcePolyphony('horn', 6);

    const now = ctx.currentTime;
    const prof = vehicle.hornProfile || TAXI_HORN_PROFILES[0];
    const { segments, totalDur } = getTaxiHornPattern(pattern);
    const endTime = now + totalDur;

    const stage = createSpatialStage(hornBus, spatial, 0.42 * volumeMul);

    // Horn bell shaping: metallic midrange ring + warm brass saturation
    const bellFilter = ctx.createBiquadFilter();
    bellFilter.type = 'peaking';
    bellFilter.frequency.setValueAtTime(1080 * spatial.doppler, now);
    bellFilter.Q.value = 1.45;
    bellFilter.gain.value = 5.5;

    const hornLP = ctx.createBiquadFilter();
    hornLP.type = 'lowpass';
    hornLP.frequency.setValueAtTime(2950 * spatial.doppler, now);
    hornLP.Q.value = 0.9;

    const sat = ctx.createWaveShaper();
    sat.curve = hornClipCurve;

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);

    // Schedule blast envelope segments with crisp mechanical horn relay attack/release
    for (const [off, dur, amp] of segments) {
      const t0 = now + off;
      const tEnd = t0 + dur;
      envGain.gain.setValueAtTime(0.0001, t0);
      envGain.gain.linearRampToValueAtTime(amp, t0 + 0.014);
      envGain.gain.setValueAtTime(amp * 0.95, Math.max(t0 + 0.02, tEnd - 0.03));
      envGain.gain.exponentialRampToValueAtTime(0.0001, tEnd + 0.035);
    }

    const baseF1 = prof.f1;
    const baseF2 = prof.f2;
    const baseF3 = prof.f1 * (prof.bite || 1.5);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(baseF1 * spatial.doppler, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(baseF2 * spatial.doppler, now);

    const osc3 = ctx.createOscillator();
    osc3.type = 'square';
    osc3.frequency.setValueAtTime(baseF3 * spatial.doppler, now);

    const g1 = ctx.createGain();
    g1.gain.value = 0.44;
    const g2 = ctx.createGain();
    g2.gain.value = 0.41;
    const g3 = ctx.createGain();
    g3.gain.value = 0.13;

    osc1.connect(g1);
    osc2.connect(g2);
    osc3.connect(g3);
    g1.connect(bellFilter);
    g2.connect(bellFilter);
    g3.connect(bellFilter);

    bellFilter.connect(sat);
    sat.connect(hornLP);
    hornLP.connect(envGain);
    envGain.connect(stage.airFilter);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(endTime + 0.04);
    osc2.stop(endTime + 0.04);
    osc3.stop(endTime + 0.04);

    const voice = {
      category: 'horn',
      kind: 'taxi_horn',
      pattern,
      source: vehicle,
      stage,
      maxDist: 125,
      refDist: 9.0,
      baseGain: 0.42 * volumeMul,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        osc1.frequency.setTargetAtTime(baseF1 * d, t, 0.02);
        osc2.frequency.setTargetAtTime(baseF2 * d, t, 0.02);
        osc3.frequency.setTargetAtTime(baseF3 * d, t, 0.02);
        bellFilter.frequency.setTargetAtTime(clamp(1080 * d, 420, 2600), t, 0.03);
        hornLP.frequency.setTargetAtTime(clamp(2950 * d, 1100, 6200), t, 0.03);
      },
      onCleanup() {
        try { osc1.stop(); osc2.stop(); osc3.stop(); } catch { /* ended */ }
        try { osc1.disconnect(); osc2.disconnect(); osc3.disconnect(); } catch { /* ignore */ }
        try { bellFilter.disconnect(); sat.disconnect(); hornLP.disconnect(); envGain.disconnect(); } catch { /* ignore */ }
      },
    };

    activeVoices.push(voice);
    recordTelemetryEvent({
      t: Number(now.toFixed(2)),
      kind: 'taxi_horn',
      pattern,
      dist: Number(spatial.dist.toFixed(1)),
      startDoppler: Number(spatial.doppler.toFixed(3)),
    });

    return totalDur;
  }

  /**
   * Plays an authentic Serbian taxi driver YELLING out the window with REAL-TIME Doppler pitch shifting!
   * Uses pre-generated native Serbian neural voice MP3 decoded into AudioBuffer, with live
   * AudioBufferSourceNode.playbackRate modulation every frame + automatic formant-synth fallback.
   */
  function playTaxiYell(vehicle, shoutEntry, opts = {}) {
    if (!unlocked || !enabled || !ctx || !vehicle) return 0;

    const spatial = computeSpatial(vehicle, 72, 7.6);
    if (spatial.dist > 68) return 0;

    enforcePolyphony('yell', 2);

    const now = ctx.currentTime;
    const clipId = shoutEntry?.id || 'taxi_01';
    const audioBuf = decodedBuffers.get(clipId);
    const pitchVar = opts.pitchVar ?? (vehicle.voicePitch || 1.0);

    // Gently duck Yugo radio briefly when an angry taxi driver yells right near you
    const estimatedDur = audioBuf ? audioBuf.duration / Math.max(0.7, pitchVar) : 1.25;
    if (spatial.dist < 34) {
      onShoutStart?.(estimatedDur, spatial.gain);
    }

    if (audioBuf) {
      const stage = createSpatialStage(voiceBus, spatial, 0.92);
      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.playbackRate.setValueAtTime(clamp(pitchVar * spatial.doppler, 0.52, 1.68), now);
      src.connect(stage.airFilter);
      src.start(now);

      const endTime = now + estimatedDur * 1.45 + 0.15;
      const voice = {
        category: 'yell',
        kind: 'taxi_yell',
        clipId,
        text: shoutEntry?.text || '',
        source: vehicle,
        stage,
        maxDist: 72,
        refDist: 7.6,
        baseGain: 0.92,
        endTime,
        doppler: spatial.doppler,
        minDoppler: spatial.doppler,
        maxDoppler: spatial.doppler,
        lastDist: spatial.dist,
        lastGain: spatial.gain,
        lastPan: spatial.pan,
        stopped: false,
        applyDoppler(d, t) {
          src.playbackRate.setTargetAtTime(clamp(pitchVar * d, 0.52, 1.72), t, 0.022);
        },
        onCleanup() {
          try { src.stop(); } catch { /* ended */ }
          try { src.disconnect(); } catch { /* ignore */ }
        },
      };

      src.onended = () => {
        cleanupVoice(voice);
      };

      activeVoices.push(voice);
      recordTelemetryEvent({
        t: Number(now.toFixed(2)),
        kind: 'taxi_yell',
        clipId,
        text: shoutEntry?.text || '',
        dist: Number(spatial.dist.toFixed(1)),
        startDoppler: Number(spatial.doppler.toFixed(3)),
      });
      return estimatedDur;
    }

    // ---- Procedural Formant Angry Shout Fallback (if MP3 still loading / offline) ----
    return playProceduralYellFallback(vehicle, spatial, pitchVar, shoutEntry?.text || 'ALOOO BRE!');
  }

  function playProceduralYellFallback(vehicle, spatial, pitchVar, text) {
    const now = ctx.currentTime;
    const dur = 1.25;
    const endTime = now + dur;
    const stage = createSpatialStage(voiceBus, spatial, 0.65);

    const baseF0 = (158 + Math.random() * 28) * pitchVar;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseF0 * spatial.doppler, now);

    // Two vocal formant resonators ("A-LOOO BRE!")
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(740 * spatial.doppler, now);
    f1.Q.value = 4.2;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(1420 * spatial.doppler, now);
    f2.Q.value = 4.8;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    // 3 angry shouting syllables ("A - LOOO - BRE!")
    const syls = [
      [0.0, 0.22, 0.85, 1.05, 760, 1250],
      [0.26, 0.44, 1.0, 1.18, 560, 1020],
      [0.76, 0.38, 0.95, 0.96, 680, 1780],
    ];
    for (const [off, sd, amp, , f1v, f2v] of syls) {
      env.gain.setValueAtTime(0.0001, now + off);
      env.gain.linearRampToValueAtTime(amp, now + off + 0.03);
      env.gain.setValueAtTime(amp * 0.88, now + off + sd - 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + off + sd);
      f1.frequency.setValueAtTime(f1v * spatial.doppler, now + off);
      f2.frequency.setValueAtTime(f2v * spatial.doppler, now + off);
    }

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(env);
    f2.connect(env);
    env.connect(stage.airFilter);

    osc.start(now);
    osc.stop(endTime + 0.05);

    const voice = {
      category: 'yell',
      kind: 'taxi_yell_synth',
      text,
      source: vehicle,
      stage,
      maxDist: 88,
      refDist: 9.5,
      baseGain: 0.65,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        osc.frequency.setTargetAtTime(baseF0 * d, t, 0.025);
      },
      onCleanup() {
        try { osc.stop(); osc.disconnect(); f1.disconnect(); f2.disconnect(); env.disconnect(); } catch { /* ignore */ }
      },
    };
    activeVoices.push(voice);
    return dur;
  }

  /**
   * Deep Belgrade GSP Bus Dual-Tone Air Horn with full 3D Doppler shift!
   */
  function playBusHorn(vehicle) {
    if (!unlocked || !enabled || !ctx || !vehicle) return 0;
    const spatial = computeSpatial(vehicle, 130, 10.5);
    if (spatial.dist > 125) return 0;

    enforcePolyphony('horn', 6);

    const now = ctx.currentTime;
    const dur = 1.15 + Math.random() * 0.45;
    const endTime = now + dur + 0.08;
    const detune = 0.94 + Math.random() * 0.12;
    const baseF1 = 166 * detune;
    const baseF2 = 209 * detune;

    const stage = createSpatialStage(hornBus, spatial, 0.50);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(760 * spatial.doppler, now);
    lp.Q.value = 1.3;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(1.0, now + 0.045);
    env.gain.setValueAtTime(0.92, now + dur - 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const o1 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.setValueAtTime(baseF1 * spatial.doppler, now);

    const o2 = ctx.createOscillator();
    o2.type = 'sawtooth';
    o2.frequency.setValueAtTime(baseF2 * spatial.doppler, now);

    o1.connect(lp);
    o2.connect(lp);
    lp.connect(env);
    env.connect(stage.airFilter);

    o1.start(now);
    o2.start(now);
    o1.stop(endTime + 0.04);
    o2.stop(endTime + 0.04);

    const voice = {
      category: 'horn',
      kind: 'bus_horn',
      source: vehicle,
      stage,
      maxDist: 130,
      refDist: 10.5,
      baseGain: 0.50,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        o1.frequency.setTargetAtTime(baseF1 * d, t, 0.022);
        o2.frequency.setTargetAtTime(baseF2 * d, t, 0.022);
        lp.frequency.setTargetAtTime(clamp(760 * d, 320, 1800), t, 0.03);
      },
      onCleanup() {
        try { o1.stop(); o2.stop(); o1.disconnect(); o2.disconnect(); lp.disconnect(); env.disconnect(); } catch { /* ignore */ }
      },
    };
    activeVoices.push(voice);
    return dur;
  }

  /**
   * Authentic Belgrade GSP Tram Metallic Bell ("CING-CING!" / "ZVR-ZVR!") with 3D Doppler shift!
   */
  function playTramBell(vehicle) {
    if (!unlocked || !enabled || !ctx || !vehicle) return 0;
    const spatial = computeSpatial(vehicle, 125, 9.5);
    if (spatial.dist > 120) return 0;

    const now = ctx.currentTime;
    const dur = 0.92;
    const endTime = now + dur;
    const stage = createSpatialStage(hornBus, spatial, 0.42);

    const baseF1 = 1140 + Math.random() * 60;
    const baseF2 = baseF1 * 2.18; // metallic inharmonic bell overtone
    const baseF3 = baseF1 * 3.42;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    // Double ring: CING-CING!
    const strikes = [0.0, 0.22, 0.46];
    for (const st of strikes) {
      env.gain.setValueAtTime(0.0001, now + st);
      env.gain.linearRampToValueAtTime(1.0, now + st + 0.008);
      env.gain.exponentialRampToValueAtTime(0.04, now + st + 0.20);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const o1 = ctx.createOscillator();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(baseF1 * spatial.doppler, now);

    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(baseF2 * spatial.doppler, now);

    const o3 = ctx.createOscillator();
    o3.type = 'sine';
    o3.frequency.setValueAtTime(baseF3 * spatial.doppler, now);

    const g2 = ctx.createGain();
    g2.gain.value = 0.45;
    const g3 = ctx.createGain();
    g3.gain.value = 0.22;

    o1.connect(env);
    o2.connect(g2);
    g2.connect(env);
    o3.connect(g3);
    g3.connect(env);
    env.connect(stage.airFilter);

    o1.start(now);
    o2.start(now);
    o3.start(now);
    o1.stop(endTime + 0.03);
    o2.stop(endTime + 0.03);
    o3.stop(endTime + 0.03);

    const voice = {
      category: 'horn',
      kind: 'tram_bell',
      source: vehicle,
      stage,
      maxDist: 125,
      refDist: 9.5,
      baseGain: 0.42,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        o1.frequency.setTargetAtTime(baseF1 * d, t, 0.02);
        o2.frequency.setTargetAtTime(baseF2 * d, t, 0.02);
        o3.frequency.setTargetAtTime(baseF3 * d, t, 0.02);
      },
      onCleanup() {
        try {
          o1.stop(); o2.stop(); o3.stop();
          o1.disconnect(); o2.disconnect(); o3.disconnect();
          g2.disconnect(); g3.disconnect(); env.disconnect();
        } catch { /* ignore */ }
      },
    };
    activeVoices.push(voice);
    return dur;
  }

  /**
   * Wolt / Glovo Scooter High-Pitched Horn Beep with 3D Doppler shift!
   */
  function playScooterHorn(vehicle) {
    if (!unlocked || !enabled || !ctx || !vehicle) return 0;
    const spatial = computeSpatial(vehicle, 75, 7.0);
    if (spatial.dist > 72) return 0;

    const now = ctx.currentTime;
    const baseF = 790 + Math.random() * 160;
    const endTime = now + 0.42;
    const stage = createSpatialStage(hornBus, spatial, 0.28);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.9, now + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    env.gain.setValueAtTime(0.0001, now + 0.19);
    env.gain.linearRampToValueAtTime(1.0, now + 0.20);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.39);

    const o = ctx.createOscillator();
    o.type = 'square';
    o.frequency.setValueAtTime(baseF * spatial.doppler, now);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1500;
    bp.Q.value = 1.4;

    o.connect(bp);
    bp.connect(env);
    env.connect(stage.airFilter);

    o.start(now);
    o.stop(endTime + 0.03);

    const voice = {
      category: 'horn',
      kind: 'scooter_horn',
      source: vehicle,
      stage,
      maxDist: 75,
      refDist: 7.0,
      baseGain: 0.28,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        o.frequency.setTargetAtTime(baseF * d, t, 0.02);
      },
      onCleanup() {
        try { o.stop(); o.disconnect(); bp.disconnect(); env.disconnect(); } catch { /* ignore */ }
      },
    };
    activeVoices.push(voice);
    return 0.42;
  }

  /**
   * Subtle aerodynamic car flyby WHOOSH when blasting past a taxi/bus at high relative speed!
   */
  function playFlybyWhoosh(vehicle, intensity = 0.7) {
    if (!unlocked || !enabled || !ctx || !noiseBuf || !vehicle) return;
    const spatial = computeSpatial(vehicle, 55, 6.0);
    const now = ctx.currentTime;
    const dur = 0.46;
    const endTime = now + dur;

    const stage = createSpatialStage(hornBus, spatial, 0.22 * intensity);
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 * spatial.doppler, now);
    bp.Q.value = 1.6;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(1.0, now + 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, endTime);

    src.connect(bp);
    bp.connect(env);
    env.connect(stage.airFilter);

    src.start(now);
    src.stop(endTime + 0.03);

    const voice = {
      category: 'whoosh',
      kind: 'flyby_whoosh',
      source: vehicle,
      stage,
      maxDist: 55,
      refDist: 6.0,
      baseGain: 0.22 * intensity,
      endTime,
      doppler: spatial.doppler,
      minDoppler: spatial.doppler,
      maxDoppler: spatial.doppler,
      lastDist: spatial.dist,
      lastGain: spatial.gain,
      lastPan: spatial.pan,
      stopped: false,
      applyDoppler(d, t) {
        bp.frequency.setTargetAtTime(clamp(520 * d, 180, 1400), t, 0.025);
      },
      onCleanup() {
        try { src.stop(); src.disconnect(); bp.disconnect(); env.disconnect(); } catch { /* ignore */ }
      },
    };
    activeVoices.push(voice);
  }

  /**
   * Must be called every animation frame AFTER camera & traffic positions update!
   * Recalculates real-time 3D Doppler shift, stereo pan, distance gain, and air absorption
   * for EVERY active horn and yelling taxi driver!
   */
  function update(camera, carState, dt) {
    if (camera) {
      camera.updateMatrixWorld();
      listener.x = camera.position.x;
      listener.y = camera.position.y;
      listener.z = camera.position.z;
      const e = camera.matrixWorld.elements;
      const rLen = Math.hypot(e[0], e[1], e[2]) || 1;
      listener.rightX = e[0] / rLen;
      listener.rightY = e[1] / rLen;
      listener.rightZ = e[2] / rLen;
    }
    if (carState) {
      listener.vx = Number.isFinite(carState.vx) ? carState.vx : 0;
      listener.vy = 0;
      listener.vz = Number.isFinite(carState.vz) ? carState.vz : 0;
    }

    if (!unlocked || !ctx) return;

    const now = ctx.currentTime;
    const smoothAlpha = clamp(dt * 28, 0.08, 1);

    for (let i = activeVoices.length - 1; i >= 0; i--) {
      const v = activeVoices[i];
      if (v.stopped || now >= v.endTime) {
        cleanupVoice(v);
        activeVoices.splice(i, 1);
        continue;
      }

      const sp = computeSpatial(v.source, v.maxDist, v.refDist);
      v.doppler = lerp(v.doppler, sp.doppler, smoothAlpha);
      if (v.doppler < v.minDoppler) v.minDoppler = v.doppler;
      if (v.doppler > v.maxDoppler) v.maxDoppler = v.doppler;
      v.lastDist = sp.dist;
      v.lastGain = sp.gain;
      v.lastPan = sp.pan;

      v.applyDoppler(v.doppler, now);
      v.stage.distGain.gain.setTargetAtTime(sp.gain * v.baseGain, now, 0.025);
      v.stage.panner.pan.setTargetAtTime(sp.pan, now, 0.025);
      v.stage.airFilter.frequency.setTargetAtTime(sp.airCutoff, now, 0.035);
    }
  }

  function stopAll() {
    for (const v of activeVoices) cleanupVoice(v);
    activeVoices.length = 0;
  }

  return {
    preload,
    unlock,
    setEnabled(val) {
      enabled = !!val;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(enabled ? 0.92 : 0.0, ctx.currentTime, 0.04);
      }
      if (!enabled) stopAll();
    },
    isEnabled: () => enabled,
    playTaxiHorn,
    playTaxiYell,
    playBusHorn,
    playTramBell,
    playScooterHorn,
    playFlybyWhoosh,
    update,
    stopAll,
    getTelemetry() {
      return {
        unlocked,
        enabled,
        decodedClips: decodedBuffers.size,
        totalClips: TAXI_SHOUT_CATALOG.length,
        activeCount: activeVoices.length,
        active: activeVoices.map((v) => ({
          kind: v.kind,
          pattern: v.pattern || v.clipId || '',
          dist: Number(v.lastDist.toFixed(1)),
          doppler: Number(v.doppler.toFixed(3)),
          minDoppler: Number(v.minDoppler.toFixed(3)),
          maxDoppler: Number(v.maxDoppler.toFixed(3)),
          pan: Number(v.lastPan.toFixed(2)),
          gain: Number(v.lastGain.toFixed(2)),
        })),
        recentEvents: lastEventLog.slice(-6),
      };
    },
  };
}
