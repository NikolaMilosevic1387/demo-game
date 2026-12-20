import { SURFACE_PROPS } from '../track/belgradeSpline.js';
import { YUGO_PAINTS } from '../scene/yugoModel.js';
import { clamp, formatTime } from '../utils/geo.js';

/**
 * Manages the RallyRun-inspired "Dust Riot" Belgrade HUD:
 * - Circular SVG speedometer + RPM bar + Gear badge
 * - Torn-paper Lap Timer, Sector split bars, & Ghost delta
 * - Live upward-facing "Track Ahead" corner radar (iconic RallyRun feel!)
 * - Title & HUD Belgrade circuit maps
 * - Garage paint swatches, spec/mood/roof selectors, countdown lights, landmark toasts
 */
export function createHUD(track, callbacks) {
  const el = (id) => document.getElementById(id);

  // ---- 1. Build Circular Speedometer SVG Geometry ----
  const polar = (cx, cy, r, deg) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const arcPath = (cx, cy, r, startDeg, endDeg) => {
    const [x1, y1] = polar(cx, cy, r, startDeg);
    const [x2, y2] = polar(cx, cy, r, endDeg);
    const large = endDeg - startDeg > 180 ? 1 : 0;
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  el('speedoArcBg').setAttribute('d', arcPath(80, 80, 61, -125, 125));
  el('speedoArcRed').setAttribute('d', arcPath(80, 80, 61, 80, 125));

  const ticksGroup = el('speedoTicks');
  for (let i = 0; i <= 18; i++) {
    const deg = -125 + (i / 18) * 250;
    const major = i % 3 === 0;
    const [x1, y1] = polar(80, 80, major ? 52 : 56, deg);
    const [x2, y2] = polar(80, 80, 66, deg);
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', x1.toFixed(1));
    line.setAttribute('y1', y1.toFixed(1));
    line.setAttribute('x2', x2.toFixed(1));
    line.setAttribute('y2', y2.toFixed(1));
    line.setAttribute('stroke', deg >= 80 ? '#ff483e' : '#eceae4');
    line.setAttribute('stroke-width', major ? '2.5' : '1.4');
    ticksGroup.appendChild(line);
  }

  // ---- 2. Populate Zastava Yugo 45 Paint Swatches & Bind Controls ----
  const swatchRow = el('paintSwatches');
  let activePaint = YUGO_PAINTS[0].id;
  for (const paint of YUGO_PAINTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn' + (paint.id === activePaint ? ' active' : '');
    btn.dataset.paint = paint.id;
    btn.innerHTML = `<span class="swatch-dot" style="background:${paint.hex}"></span>${paint.name}`;
    btn.addEventListener('click', () => {
      activePaint = paint.id;
      swatchRow.querySelectorAll('.swatch-btn').forEach((b) => b.classList.toggle('active', b.dataset.paint === paint.id));
      callbacks.onPaintChange?.(paint.id);
    });
    swatchRow.appendChild(btn);
  }

  const bindSegGroup = (groupId, attr, cb) => {
    const container = el(groupId);
    container?.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.seg-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        cb(btn.dataset[attr]);
      });
    });
  };

  bindSegGroup('specSelector', 'spec', (v) => callbacks.onSpecChange?.(v));
  bindSegGroup('moodSelector', 'mood', (v) => callbacks.onMoodChange?.(v));
  bindSegGroup('roofSelector', 'roof', (v) => callbacks.onRoofChange?.(v));
  bindSegGroup('ghostSelector', 'ghost', (v) => callbacks.onGhostToggle?.(v === 'on'));
  bindSegGroup('mpTrafficSelector', 'traffic', (v) => callbacks.onTrafficToggle?.(v === 'on'));
  bindSegGroup('mpCollisionSelector', 'collisions', (v) => callbacks.onCollisionsToggle?.(v === 'on'));
  bindSegGroup('mpMoodSelector', 'mpmood', (v) => callbacks.onMoodChange?.(v));

  const setSegActive = (groupId, attr, val) => {
    const container = el(groupId);
    container?.querySelectorAll('.seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset[attr] === val);
    });
  };

  const ghostResetBtn = el('ghostResetBtn');
  const hudGhostBtn = el('hudGhostBtn');

  const syncGhostUI = (isOn) => {
    setSegActive('ghostSelector', 'ghost', isOn ? 'on' : 'off');
    if (hudGhostBtn) {
      hudGhostBtn.textContent = isOn ? '👻 ON' : '👻 OFF';
      hudGhostBtn.classList.toggle('is-off', !isOn);
      hudGhostBtn.setAttribute('aria-pressed', String(!!isOn));
    }
  };

  const syncLobbySettingsUI = (settings = {}) => {
    if (settings.mood) {
      setSegActive('moodSelector', 'mood', settings.mood);
      setSegActive('mpMoodSelector', 'mpmood', settings.mood);
    }
    if (typeof settings.traffic === 'boolean') {
      setSegActive('mpTrafficSelector', 'traffic', settings.traffic ? 'on' : 'off');
    }
    if (typeof settings.collisions === 'boolean') {
      setSegActive('mpCollisionSelector', 'collisions', settings.collisions ? 'on' : 'off');
    }
  };

  const blurThen = (fn) => (ev) => { ev.currentTarget?.blur?.(); fn?.(); };
  el('playBtn').addEventListener('click', blurThen(() => callbacks.onPlay?.()));
  el('hudMenuBtn').addEventListener('click', blurThen(() => callbacks.onMenu?.()));
  el('hudRestartBtn').addEventListener('click', blurThen(() => callbacks.onRestart?.()));
  el('hudCamBtn').addEventListener('click', blurThen(() => callbacks.onCamera?.()));
  hudGhostBtn?.addEventListener('click', blurThen(() => callbacks.onGhostCycle?.()));
  ghostResetBtn?.addEventListener('click', blurThen(() => callbacks.onGhostReset?.()));
  el('hudRadioBtn')?.addEventListener('click', blurThen(() => callbacks.onRadio?.()));
  el('hudRadioToggleBtn')?.addEventListener('click', blurThen(() => callbacks.onRadioToggle?.()));
  el('radioToggleTitle')?.addEventListener('click', blurThen(() => callbacks.onRadioToggle?.()));
  el('finishRetryBtn').addEventListener('click', blurThen(() => callbacks.onRestart?.()));
  el('finishMenuBtn').addEventListener('click', blurThen(() => callbacks.onMenu?.()));

  // Multiplayer Lobby Controls
  const mpNameInput = el('mpNameInput');
  const mpRoomInput = el('mpRoomInput');
  const mpJoinBtn = el('mpJoinBtn');
  const mpCopyBtn = el('mpCopyBtn');
  const mpGridControls = el('mpGridControls');
  const mpReadyBtn = el('mpReadyBtn');
  const mpStartAllBtn = el('mpStartAllBtn');
  const mpLobbyHint = el('mpLobbyHint');
  const hudGridStartBtn = el('hudGridStartBtn');
  const mpStatusBadge = el('mpStatusBadge');
  const domMpLabelsLayer = el('mpLabelsLayer');
  const domMpBoard = el('hudMpBoard');
  const domMpRoom = el('hudMpRoom');
  const domMpPing = el('hudMpPing');
  const domMpList = el('hudMpList');

  const mpTagPool = [];
  if (domMpLabelsLayer) {
    for (let i = 0; i < 16; i++) {
      const tag = document.createElement('div');
      tag.className = 'mp-name-tag hidden';
      tag.innerHTML = '<span class="mp-name-dot"></span><span class="mp-name-txt"></span><span class="mp-name-dist"></span>';
      domMpLabelsLayer.appendChild(tag);
      mpTagPool.push({
        root: tag,
        dot: tag.children[0],
        txt: tag.children[1],
        dist: tag.children[2],
      });
    }
  }

  mpJoinBtn?.addEventListener('click', blurThen(() => {
    callbacks.onMpJoin?.(mpNameInput?.value || '', mpRoomInput?.value || 'BEOGRAD');
  }));
  mpRoomInput?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      mpRoomInput.blur();
      callbacks.onMpJoin?.(mpNameInput?.value || '', mpRoomInput.value || 'BEOGRAD');
    }
  });
  mpNameInput?.addEventListener('change', () => {
    callbacks.onMpNameChange?.(mpNameInput.value || '');
  });
  mpNameInput?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      mpNameInput.blur();
      callbacks.onMpNameChange?.(mpNameInput.value || '');
    }
  });
  mpCopyBtn?.addEventListener('click', blurThen(async () => {
    const url = callbacks.onMpCopyLink?.();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      showToast('INVITE LINK', 'KOPIRANO U CLIPBOARD!', 1800);
      mpCopyBtn.textContent = 'COPIED!';
      setTimeout(() => { mpCopyBtn.textContent = 'COPY LINK'; }, 1400);
    } catch {
      window.prompt('Kopiraj link sobe:', url);
    }
  }));

  mpReadyBtn?.addEventListener('click', blurThen(() => callbacks.onMpReadyToggle?.()));
  mpStartAllBtn?.addEventListener('click', blurThen(() => callbacks.onMpForceStart?.()));
  hudGridStartBtn?.addEventListener('click', blurThen(() => callbacks.onMpForceStart?.()));

  const soundBtn = el('soundToggleTitle');
  soundBtn.addEventListener('click', () => {
    const next = callbacks.onSoundToggle?.();
    soundBtn.textContent = next ? 'SFX: ON' : 'SFX: OFF';
  });

  // Cross-platform Fullscreen toggle (PC + Android + graceful iOS Safari fallback)
  const fsTitleBtn = el('fullscreenToggleTitle');
  const fsHudBtn = el('hudFullscreenBtn');
  const getFsElement = () => document.fullscreenElement || document.webkitFullscreenElement || null;

  const syncFullscreenButtons = () => {
    const active = !!getFsElement();
    if (fsTitleBtn) {
      fsTitleBtn.textContent = active ? '✕ EXIT FS' : '⛶ FULL';
      fsTitleBtn.classList.toggle('btn-active', active);
    }
    if (fsHudBtn) {
      fsHudBtn.textContent = active ? '✕' : '⛶';
      fsHudBtn.classList.toggle('btn-active', active);
    }
  };

  const toggleFullscreen = async () => {
    const docEl = document.documentElement;
    try {
      if (getFsElement()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
      } else if (docEl.requestFullscreen) {
        await docEl.requestFullscreen({ navigationUI: 'hide' });
      } else if (docEl.webkitRequestFullscreen) {
        docEl.webkitRequestFullscreen();
      } else {
        // iOS Safari does not support Element.requestFullscreen on non-video elements
        window.scrollTo(0, 1);
        showToast('FULLSCREEN', 'DODAJ NA POČETNI EKRAN (PWA)', 2400);
      }
    } catch (err) {
      console.warn('Fullscreen toggle blocked:', err);
    }
    syncFullscreenButtons();
  };

  fsTitleBtn?.addEventListener('click', blurThen(toggleFullscreen));
  fsHudBtn?.addEventListener('click', blurThen(toggleFullscreen));
  document.addEventListener('fullscreenchange', syncFullscreenButtons);
  document.addEventListener('webkitfullscreenchange', syncFullscreenButtons);
  syncFullscreenButtons();

  // ---- 3. Compute Circuit 2D Projection Bounds for Mini Maps ----
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const s of track.samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.z < minZ) minZ = s.z;
    if (s.z > maxZ) maxZ = s.z;
  }
  const mapW = maxX - minX;
  const mapH = maxZ - minZ;

  const projectToCanvas = (x, z, w, h, pad = 16) => {
    const scale = Math.min((w - pad * 2) / mapW, (h - pad * 2) / mapH);
    const ox = (w - mapW * scale) * 0.5;
    const oy = (h - mapH * scale) * 0.5;
    // Flip X or Z? Standard map: North (-Z) UP, East (+X) RIGHT!
    return [ox + (x - minX) * scale, oy + (z - minZ) * scale];
  };

  function drawTitleCircuitMap() {
    const canvas = el('titleCircuitCanvas');
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle Sava river blue swath on west side
    ctx.fillStyle = 'rgba(42, 126, 166, 0.25)';
    const [rx1] = projectToCanvas(-475, 0, w, h, 20);
    const [rx2] = projectToCanvas(-265, 0, w, h, 20);
    ctx.fillRect(rx1, 0, rx2 - rx1, h);

    // Draw sectors in distinct Belgrade colors
    const secColors = { 1: '#e6332a', 2: '#f59e0b', 3: '#2a7ea6' };
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Thick dark ink outline underneath
    ctx.beginPath();
    track.samples.forEach((p, idx) => {
      const [px, py] = projectToCanvas(p.x, p.z, w, h, 20);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = '#141312';
    ctx.lineWidth = 8.5;
    ctx.stroke();

    // Colored sector strokes
    for (let sec = 1; sec <= 3; sec++) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i < track.samples.length; i += 2) {
        const p = track.samples[i];
        const pSec = p.s < track.sector1End ? 1 : p.s < track.sector2End ? 2 : 3;
        if (pSec !== sec) {
          started = false;
          continue;
        }
        const [px, py] = projectToCanvas(p.x, p.z, w, h, 20);
        if (!started) { ctx.moveTo(px, py); started = true; }
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = secColors[sec];
      ctx.lineWidth = 4.5;
      ctx.stroke();
    }

    // Highlight Košutnjak Off-Road forest dirt segment in rally forest green!
    ctx.beginPath();
    let dirtStarted = false;
    for (let i = 0; i < track.samples.length; i += 2) {
      const p = track.samples[i];
      if (p.surface !== 'dirt') {
        dirtStarted = false;
        continue;
      }
      const [px, py] = projectToCanvas(p.x, p.z, w, h, 20);
      if (!dirtStarted) { ctx.moveTo(px, py); dirtStarted = true; }
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#65a30d';
    ctx.lineWidth = 5.0;
    ctx.stroke();

    // Start/Finish marker dot
    const sf = track.sampleAt(0);
    const [sfx, sfy] = projectToCanvas(sf.x, sf.z, w, h, 20);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#121212';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sfx, sfy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Key landmark pins (cleanly offset from track lines)
    const labels = [
      { txt: 'TRG REPUBLIKE', x: 0, z: -20, dx: 10, dy: -2 },
      { txt: 'SLAVIJA', x: 300, z: 718, dx: -52, dy: 14 },
      { txt: 'CERAK', x: -115, z: 725, dx: -14, dy: -12 },
      { txt: 'KOŠUTNJAK', x: -338, z: 740, dx: -60, dy: -2 },
      { txt: 'BRANKOV MOST', x: -450, z: 112, dx: 22, dy: 28 },
      { txt: 'KALEMEGDAN', x: -55, z: -365, dx: -32, dy: -10 },
    ];
    ctx.font = '800 9px Consolas, monospace';
    ctx.fillStyle = '#141312';
    for (const lb of labels) {
      const [lx, ly] = projectToCanvas(lb.x, lb.z, w, h, 24);
      ctx.fillText(lb.txt, clamp(lx + lb.dx, 6, w - 76), clamp(ly + lb.dy, 12, h - 6));
    }
  }
  drawTitleCircuitMap();

  // ---- 4. Live "Track Ahead" Radar (Signature RallyRun Pace-Note View!) ----
  const radarCanvas = el('trackAheadCanvas');
  const radarCtx = radarCanvas.getContext('2d');

  function drawTrackAheadRadar(state) {
    const w = radarCanvas.width;
    const h = radarCanvas.height;
    radarCtx.clearRect(0, 0, w, h);

    // Anchor car at bottom center (w/2, h - 22) facing UP!
    const anchorX = w * 0.5;
    const anchorY = h - 22;
    const scale = 0.56; // pixels per meter (~215m lookahead!)

    const fwdX = Math.sin(state.yaw);
    const fwdZ = Math.cos(state.yaw);
    const rgtX = -fwdZ;
    const rgtZ = fwdX;

    const pts = [];
    for (let dist = -14; dist <= 230; dist += 6) {
      const p = track.sampleAt(state.s + dist);
      const dx = p.x - state.x;
      const dz = p.z - state.z;
      const localRight = dx * rgtX + dz * rgtZ;
      const localFwd = dx * fwdX + dz * fwdZ;
      pts.push({
        px: anchorX + localRight * scale,
        py: anchorY - localFwd * scale,
        surf: p.surface,
        curv: Math.abs(p.curvature),
      });
    }

    radarCtx.save();
    radarCtx.lineCap = 'round';
    radarCtx.lineJoin = 'round';

    // Outer dark ink border
    radarCtx.beginPath();
    pts.forEach((pt, idx) => (idx === 0 ? radarCtx.moveTo(pt.px, pt.py) : radarCtx.lineTo(pt.px, pt.py)));
    radarCtx.strokeStyle = 'rgba(18, 18, 18, 0.9)';
    radarCtx.lineWidth = 11;
    radarCtx.stroke();

    // Inner road ribbon (white asphalt, warm brown for Košutnjak dirt, amber for kaldrma cobbles!)
    for (let i = 0; i < pts.length - 1; i++) {
      radarCtx.beginPath();
      radarCtx.moveTo(pts[i].px, pts[i].py);
      radarCtx.lineTo(pts[i + 1].px, pts[i + 1].py);
      if (pts[i].surf === 'dirt') radarCtx.strokeStyle = '#d97706';
      else if (pts[i].surf === 'kaldrma') radarCtx.strokeStyle = '#f5c518';
      else if (pts[i].curv > 0.018) radarCtx.strokeStyle = '#ff6b57';
      else radarCtx.strokeStyle = '#eceae4';
      radarCtx.lineWidth = 6.2;
      radarCtx.stroke();
    }

    // Crisp Red Car Chevron at bottom anchor
    radarCtx.fillStyle = '#e6332a';
    radarCtx.strokeStyle = '#121212';
    radarCtx.lineWidth = 2.2;
    radarCtx.beginPath();
    radarCtx.moveTo(anchorX, anchorY - 10);
    radarCtx.lineTo(anchorX + 7.5, anchorY + 6);
    radarCtx.lineTo(anchorX, anchorY + 2.5);
    radarCtx.lineTo(anchorX - 7.5, anchorY + 6);
    radarCtx.closePath();
    radarCtx.fill();
    radarCtx.stroke();
    radarCtx.restore();
  }

  // ---- 5. Compact Corner Mini-Map (Pre-render static Belgrade track once!) ----
  const miniCanvas = el('hudMiniMap');
  const miniCtx = miniCanvas.getContext('2d');
  const miniBg = document.createElement('canvas');
  miniBg.width = miniCanvas.width;
  miniBg.height = miniCanvas.height;
  {
    const bctx = miniBg.getContext('2d');
    bctx.beginPath();
    for (let i = 0; i < track.samples.length; i += 4) {
      const p = track.samples[i];
      const [px, py] = projectToCanvas(p.x, p.z, miniBg.width, miniBg.height, 10);
      if (i === 0) bctx.moveTo(px, py);
      else bctx.lineTo(px, py);
    }
    bctx.closePath();
    bctx.strokeStyle = 'rgba(236, 234, 228, 0.38)';
    bctx.lineWidth = 3.2;
    bctx.stroke();
  }

  function drawHudMiniMap(state, ghostPose, remotePeers = null) {
    const w = miniCanvas.width;
    const h = miniCanvas.height;
    miniCtx.clearRect(0, 0, w, h);
    miniCtx.drawImage(miniBg, 0, 0);

    if (ghostPose) {
      const [gx, gy] = projectToCanvas(ghostPose.x, ghostPose.z, w, h, 10);
      miniCtx.fillStyle = '#38bdf8';
      miniCtx.beginPath();
      miniCtx.arc(gx, gy, 3.2, 0, Math.PI * 2);
      miniCtx.fill();
    }

    if (remotePeers && remotePeers.length > 0) {
      for (const rp of remotePeers) {
        const [rx, ry] = projectToCanvas(rp.x, rp.z, w, h, 10);
        miniCtx.fillStyle = rp.colorHex || '#f5c518';
        miniCtx.strokeStyle = '#121212';
        miniCtx.lineWidth = 1.2;
        miniCtx.beginPath();
        miniCtx.arc(rx, ry, 3.4, 0, Math.PI * 2);
        miniCtx.fill();
        miniCtx.stroke();
      }
    }

    const [cx, cy] = projectToCanvas(state.x, state.z, w, h, 10);
    miniCtx.fillStyle = '#ff3b30';
    miniCtx.strokeStyle = '#ffffff';
    miniCtx.lineWidth = 1.6;
    miniCtx.beginPath();
    miniCtx.arc(cx, cy, 4.2, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.stroke();
  }

  // Cache hot-loop DOM refs once (zero getElementById lookups per frame!)
  const domLapTime = el('hudLapTime');
  const domFps = el('hudFps');
  const domDelta = el('hudDelta');
  const domSpeed = el('hudSpeed');
  const domNeedle = el('speedoNeedleGroup');
  const domArcFill = el('speedoArcFill');
  const domRpmFill = el('hudRpmFill');
  const domGear = el('hudGear');
  const domSurf = el('surfaceBadge');
  const domDrift = el('driftBadge');
  const domWrongWay = el('wrongWayBadge');
  const domProgPct = el('hudProgressPct');
  const domRadioBtn = el('hudRadioBtn');
  const domRadioToggleBtn = el('hudRadioToggleBtn');
  const domRadioToggleTitle = el('radioToggleTitle');
  const domRadioText = el('hudRadioText');
  const domEqBars = el('hudEqBars') ? Array.from(el('hudEqBars').children) : [];
  const domSpeechLayer = el('speechLayer');
  const domNotesLayer = el('musicNotesLayer');
  const bubblePool = [];
  for (let i = 0; i < 6; i++) {
    const d = document.createElement('div');
    d.className = 'comic-bubble hidden';
    domSpeechLayer.appendChild(d);
    bubblePool.push(d);
  }
  const NOTE_GLYPHS = ['♪', '♫', '♬', '♩'];
  let noteCounter = 0;
  let lastBeatSeen = -1;
  let hudTick = 0;
  let lastSurfKey = '';
  let lastGearStr = '';
  let lastKmh = -1;
  let lastFpsStr = '';
  let lastRpmPct = -1;
  let lastRadioLabel = '';
  let lastProgPct = -1;

  // Toast timer
  let toastTimeout = null;
  function showToast(kicker, title, duration = 2400) {
    const toast = el('landmarkToast');
    el('landmarkKicker').textContent = kicker;
    el('landmarkName').textContent = title;
    toast.classList.remove('hidden');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.add('hidden'), duration);
  }

  return {
    toggleFullscreen,
    syncGhostUI,
    syncLobbySettingsUI,
    setBackendBadge(label, isWebGPU) {
      const badge = el('backendBadge');
      badge.textContent = isWebGPU ? 'WEBGPU ACTIVE' : 'WEBGL2 FALLBACK';
      badge.className = 'badge-chip ' + (isWebGPU ? 'badge-webgpu' : 'badge-webgl');
    },
    setPhase(phase) {
      document.body.dataset.phase = phase;
      if (phase !== 'countdown') {
        el('countdownOverlay').classList.add('hidden');
      }
      if (phase === 'finish') {
        el('finishScreen').classList.remove('hidden');
      } else {
        el('finishScreen').classList.add('hidden');
      }
    },
    updateTitlePB(best) {
      el('titleBestLap').textContent = best ? formatTime(best.lapTime) : '--:--.---';
      el('titleBestS1').textContent = best?.bestSectors?.[0] ? best.bestSectors[0].toFixed(2) + 's' : '--.--';
      el('titleBestS2').textContent = best?.bestSectors?.[1] ? best.bestSectors[1].toFixed(2) + 's' : '--.--';
      el('titleBestS3').textContent = best?.bestSectors?.[2] ? best.bestSectors[2].toFixed(2) + 's' : '--.--';
    },
    setCountdown(step, text) {
      const ov = el('countdownOverlay');
      if (step === 'hide') {
        ov.classList.add('hidden');
        return;
      }
      ov.classList.remove('hidden');
      el('countdownText').textContent = text;
      const l1 = el('light1'), l2 = el('light2'), l3 = el('light3');
      [l1, l2, l3].forEach((l) => { l.className = 'start-light'; });
      if (step === 'r1') l1.classList.add('red');
      if (step === 'r2') { l1.classList.add('red'); l2.classList.add('red'); }
      if (step === 'r3') { l1.classList.add('red'); l2.classList.add('red'); l3.classList.add('red'); }
      if (step === 'go') { l1.classList.add('green'); l2.classList.add('green'); l3.classList.add('green'); }
    },
    resetSectorBars() {
      [1, 2, 3].forEach((i) => {
        el(`secBar${i}`).className = 'sec-bar' + (i === 1 ? ' active' : '');
      });
    },
    markSectorComplete(sectorIdx, secTime, bestSecTime) {
      const bar = el(`secBar${sectorIdx}`);
      if (!bar) return;
      if (bestSecTime === null || secTime <= bestSecTime) bar.className = 'sec-bar best';
      else if (secTime <= bestSecTime + 0.6) bar.className = 'sec-bar good';
      else bar.className = 'sec-bar done';

      if (sectorIdx < 3) {
        const next = el(`secBar${sectorIdx + 1}`);
        if (next) next.className = 'sec-bar active';
      }
      const deltaStr = bestSecTime !== null
        ? ` (${secTime <= bestSecTime ? '-' : '+'}${Math.abs(secTime - bestSecTime).toFixed(2)}s)`
        : '';
      showToast(`SECTOR ${sectorIdx} SPLIT`, `${secTime.toFixed(2)}s${deltaStr}`, 2200);
    },
    showLandmarkToast(kicker, name, dur = 2100) {
      showToast(kicker, name, dur);
    },
    setMpPrefs(name, room) {
      if (mpNameInput && document.activeElement !== mpNameInput) mpNameInput.value = name;
      if (mpRoomInput && document.activeElement !== mpRoomInput) mpRoomInput.value = room;
    },
    updateMultiplayerStatus(info) {
      if (!mpStatusBadge) return;
      const isOnline = info.status === 'online';
      if (isOnline) {
        mpStatusBadge.className = 'mp-status-pill online';
        const pingTxt = info.pingMs !== null ? ` · ${info.pingMs}ms` : '';
        mpStatusBadge.textContent = `ONLINE · ${info.online}${pingTxt}`;
      } else if (info.status === 'connecting') {
        mpStatusBadge.className = 'mp-status-pill connecting';
        mpStatusBadge.textContent = 'CONNECTING...';
      } else {
        mpStatusBadge.className = 'mp-status-pill offline';
        mpStatusBadge.textContent = 'OFFLINE · SOLO';
      }
      if (mpGridControls) mpGridControls.classList.toggle('hidden', !isOnline);
      if (hudGridStartBtn) hudGridStartBtn.classList.toggle('hidden', !isOnline);
      if (mpReadyBtn) {
        mpReadyBtn.classList.toggle('is-ready', !!info.ready);
        mpReadyBtn.textContent = info.ready ? 'READY ✓' : 'READY';
      }
      if (mpLobbyHint) {
        if (isOnline && Array.isArray(info.lobby) && info.lobby.length > 0) {
          mpLobbyHint.classList.remove('hidden');
          const readyCount = info.lobby.filter((p) => p.ready).length;
          mpLobbyHint.textContent = `GRID ${readyCount}/${info.lobby.length}: ` +
            info.lobby.map((p) => `P${p.slot + 1} ${p.name}${p.ready ? '✓' : ''}`).join(' · ');
        } else {
          mpLobbyHint.classList.add('hidden');
        }
      }
      if (domMpRoom) domMpRoom.textContent = info.room || 'BEOGRAD';
      if (domMpPing) {
        if (info.pingMs !== null) {
          domMpPing.textContent = `${info.pingMs}ms`;
          const tier = info.pingMs < 75 ? 'ping-good' : info.pingMs < 135 ? 'ping-warn' : 'ping-bad';
          domMpPing.className = `mono-val ${tier}`;
          const jitter = Number.isFinite(info.jitterMs) ? info.jitterMs : 0;
          const buf = Number.isFinite(info.interpDelayMs) ? info.interpDelayMs : 0;
          domMpPing.title = `Ping ${info.pingMs}ms · Jitter ±${jitter}ms · Buffer ${buf}ms`;
        } else {
          domMpPing.textContent = '--ms';
          domMpPing.className = 'mono-val';
          domMpPing.title = '';
        }
      }
      if (domMpBoard && !isOnline) {
        domMpBoard.classList.add('hidden');
      }
    },
    updateMpLabels(labels, projectToScreen) {
      for (let i = 0; i < mpTagPool.length; i++) {
        const slot = mpTagPool[i];
        const lb = labels[i];
        if (!lb || lb.dist > 450) {
          slot.root.classList.add('hidden');
          continue;
        }
        const pt = projectToScreen(lb.x, lb.y, lb.z);
        if (!pt || pt.x < -80 || pt.x > window.innerWidth + 80 || pt.y < -40 || pt.y > window.innerHeight + 40) {
          slot.root.classList.add('hidden');
          continue;
        }
        slot.dot.style.background = lb.colorHex || '#e6332a';
        slot.txt.textContent = lb.name;
        slot.dist.textContent = lb.dist > 8 ? `${Math.round(lb.dist)}m` : '';
        slot.root.style.borderBottomColor = lb.colorHex || '#121212';
        slot.root.style.left = `${clamp(pt.x, 60, window.innerWidth - 60).toFixed(0)}px`;
        slot.root.style.top = `${clamp(pt.y, 44, window.innerHeight - 36).toFixed(0)}px`;
        slot.root.classList.remove('hidden');
      }
    },
    updateMpStandings(standings) {
      if (!domMpBoard || !domMpList) return;
      if (!standings || standings.length === 0) {
        domMpBoard.classList.add('hidden');
        return;
      }
      domMpBoard.classList.remove('hidden');
      const top = standings.slice(0, 6);
      domMpList.innerHTML = '';
      for (let i = 0; i < top.length; i++) {
        const p = top[i];
        const row = document.createElement('div');
        row.className = 'mp-row' + (p.isSelf ? ' is-self' : '');
        const dot = document.createElement('span');
        dot.className = 'mp-row-dot';
        dot.style.background = p.colorHex;
        const nm = document.createElement('span');
        nm.className = 'mp-row-name';
        nm.textContent = `${i + 1}. ${p.name}`;
        const val = document.createElement('span');
        val.className = 'mp-row-val';
        val.textContent = p.finished && p.finishTime ? formatTime(p.finishTime) : `${p.pct}%`;
        row.appendChild(dot);
        row.appendChild(nm);
        row.appendChild(val);
        domMpList.appendChild(row);
      }
    },
    updateRadioToggleUI(isOn) {
      if (domRadioToggleBtn) {
        domRadioToggleBtn.textContent = isOn ? '🔊 ON' : '🔇 OFF';
        domRadioToggleBtn.classList.toggle('is-off', !isOn);
        domRadioToggleBtn.setAttribute('aria-pressed', String(!!isOn));
      }
      if (domRadioToggleTitle) {
        domRadioToggleTitle.textContent = isOn ? 'RADIO: ON' : 'RADIO: OFF';
        domRadioToggleTitle.classList.toggle('btn-active', !!isOn);
      }
    },
    updateRadioUI(stationInfo, beatState) {
      if (!domRadioBtn) return;
      if (stationInfo.label !== lastRadioLabel) {
        lastRadioLabel = stationInfo.label;
        domRadioText.textContent = stationInfo.label;
      }
      domRadioBtn.classList.toggle('cerak-mode', stationInfo.enabled && stationInfo.isCerak);
      domRadioBtn.classList.toggle('muted', !stationInfo.enabled);
      if (domRadioToggleBtn) {
        const expected = stationInfo.enabled ? '🔊 ON' : '🔇 OFF';
        if (domRadioToggleBtn.textContent !== expected) {
          domRadioToggleBtn.textContent = expected;
          domRadioToggleBtn.classList.toggle('is-off', !stationInfo.enabled);
          domRadioToggleBtn.setAttribute('aria-pressed', String(!!stationInfo.enabled));
        }
      }
      if ((hudTick & 1) === 0) {
        for (let i = 0; i < domEqBars.length; i++) {
          const h = stationInfo.enabled ? Math.round(3 + (beatState.eqBars[i] || 0.2) * 12) : 2;
          domEqBars[i].style.height = `${h}px`;
        }
      }
    },
    spawnBeatNote(screenX, screenY, isCerak, beatCount) {
      if (!domNotesLayer || beatCount === lastBeatSeen) return;
      lastBeatSeen = beatCount;
      // Keep DOM super clean (at most 5 live floating notes)
      if (domNotesLayer.childElementCount > 5) return;
      const span = document.createElement('span');
      const idx = noteCounter++;
      span.className = 'beat-note' + (isCerak ? ' cerak' : idx % 2 ? ' alt' : '');
      span.textContent = NOTE_GLYPHS[idx % NOTE_GLYPHS.length];
      const jitterX = (Math.random() - 0.5) * 48;
      span.style.left = `${(screenX + jitterX).toFixed(0)}px`;
      span.style.top = `${(screenY - 24).toFixed(0)}px`;
      span.style.setProperty('--nx', `${((Math.random() - 0.5) * 56).toFixed(0)}px`);
      domNotesLayer.appendChild(span);
      setTimeout(() => span.remove(), 960);
    },
    updateSpeechBubbles(activeBubbles, projectToScreen) {
      for (let i = 0; i < bubblePool.length; i++) {
        const div = bubblePool[i];
        const b = activeBubbles[i];
        if (!b) {
          div.classList.add('hidden');
          continue;
        }
        const yOff = b.kind === 'tram' ? 4.1 : b.kind === 'bus' ? 3.5 : b.kind === 'taxi' ? 2.55 : 2.3;
        const pt = projectToScreen(b.vehicle.x, b.vehicle.y + yOff, b.vehicle.z);
        if (!pt || pt.x < -120 || pt.x > window.innerWidth + 120 || pt.y < -80 || pt.y > window.innerHeight + 80) {
          div.classList.add('hidden');
          continue;
        }
        const prefix =
          b.kind === 'taxi'
            ? (b.vehicle.hornFlashTimer > 0.1 ? '📢 ' : '🗯️ ')
            : b.kind === 'tram'
            ? '🚋 '
            : '';
        div.textContent = prefix + b.text;
        const kindCls =
          b.kind === 'wolt'
            ? ' wolt'
            : b.kind === 'glovo'
            ? ' glovo'
            : b.kind === 'tram'
            ? ' tram'
            : b.kind === 'bus'
            ? ' bus'
            : b.kind === 'taxi'
            ? ' taxi'
            : '';
        div.className = 'comic-bubble' + kindCls;
        div.style.left = `${clamp(pt.x, 120, window.innerWidth - 120).toFixed(0)}px`;
        div.style.top = `${clamp(pt.y, 82, window.innerHeight - 56).toFixed(0)}px`;
      }
    },
    showFinish(stats, bestResult) {
      el('finishTime').textContent = formatTime(stats.lapTime);
      el('finS1').textContent = stats.sectorTimes[0] ? stats.sectorTimes[0].toFixed(3) + 's' : '--';
      el('finS2').textContent = stats.sectorTimes[1] ? stats.sectorTimes[1].toFixed(3) + 's' : '--';
      el('finS3').textContent = stats.sectorTimes[2] ? stats.sectorTimes[2].toFixed(3) + 's' : '--';
      el('finTopSpeed').textContent = `${stats.topSpeedKmh} KM/H`;
      el('finMaxDrift').textContent = `${stats.maxDriftDeg}°`;
      el('finSpec').textContent = stats.specName;

      const deltaEl = el('finishDelta');
      if (bestResult.isNewBest) {
        deltaEl.textContent = bestResult.prevBest
          ? `NEW BEST! -${(bestResult.prevBest - stats.lapTime).toFixed(3)}s`
          : 'FIRST BEOGRAD LAP SET!';
        deltaEl.style.background = '#16a34a';
        deltaEl.style.color = '#ffffff';
      } else {
        deltaEl.textContent = `+${(stats.lapTime - bestResult.prevBest).toFixed(3)}s OFF BEST`;
        deltaEl.style.background = '#121212';
        deltaEl.style.color = '#f5c518';
      }
    },
    updateRaceHUD(state, ghostPose, fps, backendLabel, remotePeers = null) {
      hudTick++;
      const isHalfTick = (hudTick & 1) === 0;
      if (isHalfTick || state.lapTime === 0) {
        domLapTime.textContent = formatTime(state.lapTime);
      }
      const fpsStr = `${fps} FPS · ${backendLabel}`;
      if (fpsStr !== lastFpsStr) {
        lastFpsStr = fpsStr;
        domFps.textContent = fpsStr;
      }

      // Live Ghost Delta (30 Hz)
      if (isHalfTick) {
        if (ghostPose && state.racing && state.lapTime > 1.0) {
          const diffMeters = state.totalProgress - ghostPose.progress;
          const estSec = -diffMeters / Math.max(18, state.speed || 26);
          domDelta.classList.remove('hidden', 'ahead', 'behind');
          domDelta.classList.add(estSec <= 0 ? 'ahead' : 'behind');
          domDelta.textContent = `${estSec <= 0 ? '' : '+'}${estSec.toFixed(2)}s`;
        } else {
          domDelta.classList.add('hidden');
        }
      }

      // Authentic Yugo 45 dashboard speedometer (0 -> 150 km/h across -125..+125 deg)
      const kmh = Math.round(state.speedKmh);
      if (kmh !== lastKmh) {
        lastKmh = kmh;
        domSpeed.textContent = String(kmh);
      }
      const frac = clamp(state.speedKmh / 150, 0, 1);
      const deg = -125 + frac * 250;
      domNeedle.setAttribute('transform', `rotate(${deg.toFixed(1)} 80 80)`);
      if ((hudTick & 3) === 0) {
        domArcFill.setAttribute(
          'd',
          frac > 0.01 ? arcPath(80, 80, 61, -125, -125 + frac * 250) : ''
        );
      }

      // RPM & Gear (only mutate DOM when value actually changes)
      const rpmPct = Math.round(clamp(state.rpm, 0.08, 1.0) * 100);
      if (rpmPct !== lastRpmPct) {
        lastRpmPct = rpmPct;
        domRpmFill.style.width = `${rpmPct}%`;
        domRpmFill.classList.toggle('redline', state.rpm > 0.88);
      }
      const gStr = state.reversing ? 'R' : String(state.gear);
      if (gStr !== lastGearStr) {
        lastGearStr = gStr;
        domGear.textContent = gStr;
      }

      // Surface pill (only update DOM when surface changes)
      if (state.surface !== lastSurfKey) {
        lastSurfKey = state.surface;
        const sp = SURFACE_PROPS[state.surface] || SURFACE_PROPS.asphalt;
        domSurf.textContent = sp.label;
        const cls =
          state.surface === 'dirt'
            ? 'dirt'
            : state.surface === 'kaldrma'
            ? 'kaldrma'
            : state.surface === 'bridge'
            ? 'bridge'
            : '';
        domSurf.className = 'surface-badge torn-box ' + cls;
      }

      const drifting = state.driftIntensity > 0.22 && state.speed > 10;
      domDrift.classList.toggle('hidden', !drifting);
      if (drifting && isHalfTick) {
        const degDrift = Math.round(Math.abs(state.slipAngle) * 57.3);
        domDrift.textContent = `DRIFT ${degDrift}°`;
      }

      domWrongWay.classList.toggle('hidden', !state.wrongWay);

      // Throttle 2D radar canvases to ~30 Hz (and skip drawing when hidden on compact mobile screens!)
      if (isHalfTick) {
        const pct = clamp(Math.round((state.totalProgress / track.totalLength) * 100), 0, 100);
        if (pct !== lastProgPct) {
          lastProgPct = pct;
          domProgPct.textContent = `${pct}%`;
        }
        if (radarCanvas.offsetParent !== null) {
          drawTrackAheadRadar(state);
        }
        if (miniCanvas.offsetParent !== null) {
          drawHudMiniMap(state, ghostPose, remotePeers);
        }
      }
    },
  };
}
