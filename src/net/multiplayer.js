import { createYugo45, YUGO_PAINTS } from '../scene/yugoModel.js';
import { clamp, lerp, wrapAngle } from '../utils/geo.js';

const STORAGE_NAME_KEY = 'yugorun_mp_name_v1';
const STORAGE_ROOM_KEY = 'yugorun_mp_room_v1';

const PAINT_HEX = Object.fromEntries(YUGO_PAINTS.map((p) => [p.id, p.hex]));

const ACTIVE_SEND_INTERVAL = 1 / 20; // 20 Hz when driving / racing / countdown
const IDLE_SEND_INTERVAL = 0.5;      // 2 Hz idle heartbeat when stationary in menu
const MAX_BUFFERED_BYTES = 16384;    // Drop pose frames under send backpressure (prevents ping bloat)
const BASE_INTERP_DELAY_MS = 78;
const MIN_INTERP_DELAY_MS = 68;
const MAX_INTERP_DELAY_MS = 190;
const MAX_EXTRAPOLATE_MS = 160;
const MAX_SNAPSHOTS = 16;
const PING_INTERVAL_SEC = 2.0;
const STARTUP_PING_INTERVAL_SEC = 0.5;
const WATCHDOG_TIMEOUT_MS = 12000;

function sanitizeName(raw) {
  const cleaned = String(raw || '').replace(/[^a-zA-Z0-9čćžšđČĆŽŠĐ_\- ]/g, '').trim().slice(0, 14);
  return cleaned || 'VOZAC';
}

function sanitizeRoom(raw) {
  const up = String(raw || 'BEOGRAD').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
  return up.length >= 2 ? up : 'BEOGRAD';
}

function defaultName() {
  const saved = (() => {
    try { return localStorage.getItem(STORAGE_NAME_KEY); } catch { return null; }
  })();
  if (saved) return sanitizeName(saved);
  const num = 10 + Math.floor(Math.random() * 89);
  return `YUGO_${num}`;
}

function initialRoom() {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('room');
    if (fromUrl) return sanitizeRoom(fromUrl);
    const saved = localStorage.getItem(STORAGE_ROOM_KEY);
    if (saved) return sanitizeRoom(saved);
  } catch {
    // ignore
  }
  return 'BEOGRAD';
}

function median(arr) {
  if (!arr.length) return 0;
  const sorted = arr.slice().sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
}

/**
 * Real-time WebSocket multiplayer manager for YUGO RUN: BEOGRAD.
 * - Connects to `/ws?room=<CODE>` (Cloudflare Workers Durable Object `RaceRoom`).
 * - NTP-style min-RTT filtered clock sync with monotonic slew (zero traffic/countdown stutters).
 * - Adaptive jitter buffer + Cubic Hermite snapshot interpolation + damped extrapolation.
 * - Backpressure-aware 20 Hz active / 2 Hz idle send cadence to keep ping rock-steady.
 */
export function createMultiplayerManager(scene, callbacks = {}) {
  let ws = null;
  let myId = null;
  let room = initialRoom();
  let name = defaultName();
  let paint = 'crvena';
  let roof = 'rally';
  let spec = 'rally';
  let mood = 'golden';
  let roomSettings = {
    mood: 'golden',
    traffic: true,
    collisions: true,
  };

  let status = 'offline'; // 'offline' | 'connecting' | 'online'
  let pingMs = null;
  let jitterMs = 0;
  let rttSamples = [];
  let lastRawRtt = null;
  let pendingPingSentAt = 0;
  let startupPingsLeft = 0;
  let lastServerRxPerf = 0;

  let serverOffsetMs = 0;       // active smoothed (serverNow - Date.now())
  let targetServerOffsetMs = 0; // min-RTT filtered target offset
  let hasClockSync = false;
  let interpDelayMs = 90;       // adaptive snapshot interpolation delay

  let roomSeed = null;
  let raceGoAt = 0;
  let raceEpoch = 0;
  let lastSimTime = 0;
  let mySlot = 0;
  let isReady = false;
  let lobby = [];
  let reconnectTimer = null;
  let reconnectAttempts = 0;
  let manuallyClosed = false;
  let sendAccum = 0;
  let pingAccum = 0;
  let hasFailedOnce = false;

  /** @type {Map<string, object>} */
  const peers = new Map();
  const labelEntries = [];

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_NAME_KEY, name);
      localStorage.setItem(STORAGE_ROOM_KEY, room);
    } catch {
      // ignore storage errors
    }
  }

  function setStatus(next) {
    if (status === next) return;
    status = next;
    emitStatus();
  }

  function emitStatus() {
    callbacks.onStatusChange?.({
      status,
      room,
      online: status === 'online' ? peers.size + 1 : 0,
      pingMs,
      jitterMs: Math.round(jitterMs),
      interpDelayMs: Math.round(interpDelayMs),
      myId,
      mySlot,
      ready: isReady,
      roomSeed,
      lobby,
      settings: { ...roomSettings },
    });
  }

  function getServerNow() {
    return Date.now() + serverOffsetMs;
  }

  function getSimTime() {
    if (!raceEpoch) return performance.now() * 0.001;
    const raw = Math.max(0, (getServerNow() - raceEpoch) * 0.001);
    // Keep world sim time monotonic so traffic/fountain animations never stutter backward
    if (raw > lastSimTime) {
      lastSimTime = raw;
    }
    return lastSimTime;
  }

  function getWsUrl(roomCode) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws?room=${encodeURIComponent(roomCode)}`;
  }

  function resetPingState() {
    pingMs = null;
    jitterMs = 0;
    rttSamples = [];
    lastRawRtt = null;
    pendingPingSentAt = 0;
    startupPingsLeft = 3;
    hasClockSync = false;
    interpDelayMs = 90;
    pingAccum = 0;
  }

  function pushPeerSnapshot(peer, s, snapTime) {
    const snaps = peer.snapshots;
    const last = snaps.length ? snaps[snaps.length - 1] : null;
    if (last && snapTime <= last.t) {
      // Drop out-of-order or duplicate timestamp packets
      if (snapTime < last.t - 5) return;
      snapTime = last.t + 1;
    }

    let vx = Number.isFinite(s.vx) ? s.vx : 0;
    let vz = Number.isFinite(s.vz) ? s.vz : 0;
    if (!Number.isFinite(s.vx) && last) {
      const dtSec = (snapTime - last.t) * 0.001;
      if (dtSec > 0.01 && dtSec < 0.5) {
        vx = clamp((s.x - last.x) / dtSec, -90, 90);
        vz = clamp((s.z - last.z) / dtSec, -90, 90);
      }
    }

    snaps.push({
      t: snapTime,
      x: s.x,
      y: s.y,
      z: s.z,
      vx,
      vz,
      yaw: s.yaw,
      yr: Number.isFinite(s.yr) ? s.yr : 0,
      spd: s.spd || 0,
      fwd: s.fwd || 0,
      steer: s.steer || 0,
      brk: !!s.brk,
      rev: !!s.rev,
      drf: s.drf || 0,
    });
    if (snaps.length > MAX_SNAPSHOTS) {
      snaps.splice(0, snaps.length - MAX_SNAPSHOTS);
    }
  }

  function createPeer(data) {
    if (!data || !data.id || data.id === myId) return null;
    if (peers.has(data.id)) {
      const existing = peers.get(data.id);
      updatePeerProfile(existing, data);
      return existing;
    }

    const car = createYugo45({ isGhost: false });
    const pPaint = PAINT_HEX[data.paint] ? data.paint : 'crvena';
    const pRoof = ['rally', 'taxi', 'clean'].includes(data.roof) ? data.roof : 'rally';
    car.setPaint(pPaint);
    car.setRoofMode(pRoof);
    car.setMood(mood);
    car.root.position.set(data.x || 0, data.y || 0, data.z || 0);
    car.root.rotation.y = data.yaw || 0;
    car.root.visible = false; // Show after first valid pose update
    scene.add(car.root);

    const hasInitialPose = Number.isFinite(data.x) && (data.x !== 0 || data.z !== 0);
    const nowPerf = performance.now();

    const peer = {
      id: data.id,
      name: sanitizeName(data.name || 'VOZAC'),
      paint: pPaint,
      colorHex: PAINT_HEX[pPaint] || '#e6332a',
      roof: pRoof,
      car,
      // Current rendered pose & velocity
      x: data.x || 0,
      y: data.y || 0,
      z: data.z || 0,
      vx: data.vx || 0,
      vz: data.vz || 0,
      yaw: data.yaw || 0,
      spd: data.spd || 0,
      fwd: data.fwd || 0,
      prevFwd: data.fwd || 0,
      steer: data.steer || 0,
      brk: !!data.brk,
      rev: !!data.rev,
      drf: data.drf || 0,
      progress: data.p || 0,
      lapTime: data.lap || 0,
      racing: !!data.racing,
      finished: !!data.fin,
      finishTime: data.lapTime || null,
      hasPose: hasInitialPose,
      firstPoseAt: hasInitialPose ? nowPerf : 0,
      bumpCooldown: 0,
      lastSeen: nowPerf,
      snapshots: [],
      visualState: {
        forwardSpeed: 0,
        speed: 0,
        steerAngle: 0,
        surface: 'asphalt',
        potholeJolt: 0,
        pitch: 0,
        roll: 0,
        braking: false,
        reversing: false,
      },
    };
    if (peer.hasPose) {
      car.root.visible = true;
      pushPeerSnapshot(peer, data, data.ts || getServerNow());
    }
    peers.set(peer.id, peer);
    return peer;
  }

  function updatePeerProfile(peer, data) {
    if (data.name !== undefined) peer.name = sanitizeName(data.name);
    if (data.paint && PAINT_HEX[data.paint]) {
      peer.paint = data.paint;
      peer.colorHex = PAINT_HEX[data.paint];
      peer.car.setPaint(data.paint);
    }
    if (data.roof && ['rally', 'taxi', 'clean'].includes(data.roof)) {
      peer.roof = data.roof;
      peer.car.setRoofMode(data.roof);
    }
  }

  function removePeer(id) {
    const peer = peers.get(id);
    if (!peer) return;
    scene.remove(peer.car.root);
    peers.delete(id);
    return peer;
  }

  function clearPeers() {
    for (const peer of peers.values()) {
      scene.remove(peer.car.root);
    }
    peers.clear();
  }

  function sendJson(obj, checkBackpressure = false) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    if (checkBackpressure && ws.bufferedAmount > MAX_BUFFERED_BYTES) {
      return false;
    }
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  function sendPing() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    pendingPingSentAt = performance.now();
    sendJson({ type: 'ping', t: pendingPingSentAt });
  }

  function handlePong(msg) {
    const nowPerf = performance.now();
    const sentT = Number(msg.t || 0);
    // Discard pings invalidated by tab sleep or huge garbage values
    if (!sentT || (pendingPingSentAt && Math.abs(sentT - pendingPingSentAt) > 10000)) return;
    const rtt = nowPerf - sentT;
    if (rtt < 0 || rtt > 3500) return;

    // Update jitter (RFC 3550-style smoothed inter-sample variation)
    if (lastRawRtt !== null) {
      const diff = Math.abs(rtt - lastRawRtt);
      jitterMs = jitterMs * 0.78 + Math.min(diff, 250) * 0.22;
    }
    lastRawRtt = rtt;

    rttSamples.push(rtt);
    if (rttSamples.length > 8) rttSamples.shift();

    // Stable display ping: blend median of recent window with current EWMA (filters 1-packet spikes)
    const medRtt = median(rttSamples);
    const filteredRtt = rttSamples.length >= 3 ? (medRtt * 0.65 + rtt * 0.35) : rtt;
    pingMs = pingMs === null
      ? Math.round(filteredRtt)
      : Math.round(pingMs * 0.62 + filteredRtt * 0.38);

    // NTP-style min-RTT clock offset update: ignore high-latency spikes so server clock stays rock-steady
    if (Number.isFinite(msg.serverNow)) {
      const minRtt = Math.min(...rttSamples);
      const sampleOffset = msg.serverNow - (Date.now() - rtt * 0.5);
      const acceptThreshold = minRtt + Math.max(18, jitterMs * 1.6);

      if (!hasClockSync) {
        serverOffsetMs = sampleOffset;
        targetServerOffsetMs = sampleOffset;
        hasClockSync = true;
      } else if (rtt <= acceptThreshold || rttSamples.length <= 3) {
        targetServerOffsetMs = targetServerOffsetMs * 0.7 + sampleOffset * 0.3;
      }
    }

    emitStatus();
  }

  function scheduleReconnect() {
    if (manuallyClosed || reconnectTimer) return;
    const delay = Math.min(hasFailedOnce ? 15000 : 8000, 1200 * Math.pow(1.6, reconnectAttempts));
    reconnectAttempts++;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, delay);
  }

  function connect(targetRoom) {
    if (targetRoom !== undefined) {
      room = sanitizeRoom(targetRoom);
      savePrefs();
    }
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    manuallyClosed = false;

    if (ws) {
      try {
        ws.onclose = null;
        ws.onerror = null;
        ws.onmessage = null;
        ws.close();
      } catch {
        // ignore
      }
      ws = null;
    }
    clearPeers();
    resetPingState();
    myId = null;

    if (typeof WebSocket === 'undefined') {
      setStatus('offline');
      return;
    }

    setStatus('connecting');
    try {
      ws = new WebSocket(getWsUrl(room));
    } catch {
      hasFailedOnce = true;
      setStatus('offline');
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      reconnectAttempts = 0;
      hasFailedOnce = false;
      lastServerRxPerf = performance.now();
      sendJson({ type: 'hello', name, paint, roof, spec });
      sendPing();
      startupPingsLeft = 3;
      pingAccum = 0;
    };

    ws.onmessage = (ev) => {
      lastServerRxPerf = performance.now();
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'pong') {
        handlePong(msg);
        return;
      }

      if (msg.type === 'state' && msg.id && msg.s) {
        const peer = peers.get(msg.id);
        if (!peer) return;
        const s = msg.s;
        const snapTime = Number.isFinite(s.t) ? s.t : getServerNow();
        pushPeerSnapshot(peer, s, snapTime);

        peer.progress = s.p || 0;
        peer.lapTime = s.lap || 0;
        peer.racing = !!s.racing;
        if (peer.racing && peer.lapTime < 1.0 && peer.finished) {
          peer.finished = false;
          peer.finishTime = null;
        }
        peer.lastSeen = lastServerRxPerf;
        if (!peer.hasPose) {
          peer.hasPose = true;
          peer.firstPoseAt = lastServerRxPerf;
          peer.x = s.x;
          peer.y = s.y;
          peer.z = s.z;
          peer.vx = s.vx || 0;
          peer.vz = s.vz || 0;
          peer.yaw = s.yaw;
          peer.car.root.visible = true;
        }
        return;
      }

      if (msg.type === 'welcome') {
        myId = msg.id;
        mySlot = Number.isInteger(msg.slot) ? msg.slot : 0;
        room = sanitizeRoom(msg.room || room);
        roomSeed = Number.isFinite(msg.seed) ? msg.seed : roomSeed;
        raceGoAt = Number(msg.raceGoAt) || 0;
        const nextEpoch = Number(msg.raceEpoch) || Date.now();
        if (nextEpoch !== raceEpoch) {
          raceEpoch = nextEpoch;
          lastSimTime = 0;
        }
        if (Number.isFinite(msg.serverNow) && !hasClockSync) {
          serverOffsetMs = msg.serverNow - Date.now();
          targetServerOffsetMs = serverOffsetMs;
        }
        isReady = false;
        clearPeers();
        if (Array.isArray(msg.players)) {
          for (const p of msg.players) createPeer(p);
        }
        setStatus('online');
        emitStatus();
        callbacks.onWelcome?.({
          id: myId,
          slot: mySlot,
          room,
          seed: roomSeed,
          raceState: msg.raceState,
          raceGoAt,
          raceEpoch,
        });
        if (msg.radio) {
          callbacks.onRadioSync?.(msg.radio, msg.serverNow, { isWelcome: true });
        }
        if (msg.settings && typeof msg.settings === 'object') {
          roomSettings = {
            mood: ['golden', 'midday', 'dusk'].includes(msg.settings.mood) ? msg.settings.mood : roomSettings.mood,
            traffic: typeof msg.settings.traffic === 'boolean' ? msg.settings.traffic : roomSettings.traffic,
            collisions: typeof msg.settings.collisions === 'boolean' ? msg.settings.collisions : roomSettings.collisions,
          };
          mood = roomSettings.mood;
          callbacks.onSettingsChange?.({ ...roomSettings }, null, { isWelcome: true });
        }
        return;
      }

      if (msg.type === 'settings' && msg.settings && typeof msg.settings === 'object') {
        roomSettings = {
          mood: ['golden', 'midday', 'dusk'].includes(msg.settings.mood) ? msg.settings.mood : roomSettings.mood,
          traffic: typeof msg.settings.traffic === 'boolean' ? msg.settings.traffic : roomSettings.traffic,
          collisions: typeof msg.settings.collisions === 'boolean' ? msg.settings.collisions : roomSettings.collisions,
        };
        mood = roomSettings.mood;
        emitStatus();
        callbacks.onSettingsChange?.({ ...roomSettings }, msg.changedBy || null, { isWelcome: false });
        return;
      }

      if (msg.type === 'radio' && msg.radio) {
        callbacks.onRadioSync?.(msg.radio, msg.serverNow, { isWelcome: false });
        return;
      }

      if (msg.type === 'lobby' && Array.isArray(msg.lobby)) {
        lobby = msg.lobby;
        const me = lobby.find((x) => x.id === myId);
        if (me) {
          mySlot = me.slot;
          isReady = !!me.ready;
        }
        emitStatus();
        callbacks.onLobbyChange?.(lobby);
        return;
      }

      if (msg.type === 'race_start') {
        roomSeed = Number.isFinite(msg.seed) ? msg.seed : roomSeed;
        raceGoAt = Number(msg.goAt) || Date.now() + 3400;
        raceEpoch = Number(msg.epoch) || raceGoAt;
        lastSimTime = 0;
        if (Number.isFinite(msg.serverNow) && !hasClockSync) {
          serverOffsetMs = msg.serverNow - Date.now();
          targetServerOffsetMs = serverOffsetMs;
        }
        isReady = false;
        const grid = Array.isArray(msg.grid) ? msg.grid : [];
        const myEntry = grid.find((g) => g.id === myId);
        if (myEntry) mySlot = myEntry.slot;
        for (const p of peers.values()) {
          p.finished = false;
          p.finishTime = null;
          p.progress = 0;
          p.lapTime = 0;
          p.snapshots.length = 0;
        }
        emitStatus();
        callbacks.onRaceStart?.({
          seed: roomSeed,
          goAt: raceGoAt,
          epoch: raceEpoch,
          mySlot,
          grid,
        });
        return;
      }

      if (msg.type === 'join' && msg.player) {
        const peer = createPeer(msg.player);
        emitStatus();
        if (peer) callbacks.onPlayerJoin?.(peer.name);
        return;
      }

      if (msg.type === 'prof' && msg.id) {
        const peer = peers.get(msg.id);
        if (peer) {
          updatePeerProfile(peer, msg);
        }
        return;
      }

      if (msg.type === 'fin' && msg.id) {
        const peer = peers.get(msg.id);
        if (peer) {
          peer.finished = true;
          peer.finishTime = msg.lapTime;
          peer.racing = false;
          callbacks.onPlayerFinish?.(peer.name, msg.lapTime);
        }
        return;
      }

      if (msg.type === 'leave' && msg.id) {
        const removed = removePeer(msg.id);
        emitStatus();
        if (removed) callbacks.onPlayerLeave?.(removed.name);
      }
    };

    ws.onclose = () => {
      ws = null;
      myId = null;
      clearPeers();
      setStatus('offline');
      scheduleReconnect();
    };

    ws.onerror = () => {
      hasFailedOnce = true;
      // onclose will handle state + reconnect
    };
  }

  // Handle background tab suspension cleanly (prevents bogus 5000ms ping spikes & rubberbanding)
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        pendingPingSentAt = 0;
      } else if (status === 'online') {
        lastServerRxPerf = performance.now();
        pingAccum = PING_INTERVAL_SEC - 0.25;
        // Trim stale snapshots so peers snap cleanly to current positions
        for (const peer of peers.values()) {
          if (peer.snapshots.length > 2) {
            peer.snapshots.splice(0, peer.snapshots.length - 2);
          }
        }
      }
    });
  }

  function disconnect() {
    manuallyClosed = true;
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
    if (ws) {
      try { ws.close(); } catch { /* ignore */ }
      ws = null;
    }
    myId = null;
    clearPeers();
    resetPingState();
    setStatus('offline');
  }

  function updateProfile(partial = {}) {
    if (partial.name !== undefined) name = sanitizeName(partial.name);
    if (partial.paint && PAINT_HEX[partial.paint]) paint = partial.paint;
    if (partial.roof && ['rally', 'taxi', 'clean'].includes(partial.roof)) roof = partial.roof;
    if (partial.spec && ['rally', 'stock'].includes(partial.spec)) spec = partial.spec;
    savePrefs();
    sendJson({ type: 'prof', name, paint, roof, spec });
  }

  function setMood(nextMood) {
    mood = nextMood;
    for (const peer of peers.values()) {
      peer.car.setMood(mood);
    }
  }

  function sendFinish(lapTime) {
    sendJson({ type: 'fin', lapTime });
  }

  function sendRadioState({ mode, lolaIdx, cerakIdx }) {
    return sendJson({ type: 'radio', mode, lolaIdx, cerakIdx });
  }

  function sendRadioNext(seq) {
    return sendJson({ type: 'radio_next', seq });
  }

  function sendSettings(partial = {}) {
    roomSettings = {
      mood: ['golden', 'midday', 'dusk'].includes(partial.mood) ? partial.mood : roomSettings.mood,
      traffic: typeof partial.traffic === 'boolean' ? partial.traffic : roomSettings.traffic,
      collisions: typeof partial.collisions === 'boolean' ? partial.collisions : roomSettings.collisions,
    };
    emitStatus();
    return sendJson({ type: 'settings', settings: roomSettings });
  }

  function setReady(readyFlag) {
    isReady = !!readyFlag;
    sendJson({ type: 'ready', ready: isReady });
    emitStatus();
  }

  function forceStartRace() {
    sendJson({ type: 'force_start' });
  }

  /**
   * Smooth door-to-door arcade Yugo 45 collision (front/rear dual-sphere check).
   * Uses actual interpolated peer velocity (vx, vz) and proportional closing impulse
   * so side-by-side rubs feel fair instead of pinball-y over online latency.
   */
  function resolveCarCollisions(localState, dt, onBump) {
    if (status !== 'online' || !roomSettings.collisions) return;
    const minDist = 1.9; // Yugo body ~1.72m wide with clean door-to-door clearance
    const minDistSq = minDist * minDist;
    const nowPerf = performance.now();

    for (const peer of peers.values()) {
      if (peer.bumpCooldown > 0) peer.bumpCooldown -= dt;
      if (!peer.hasPose || !peer.car.root.visible) continue;
      // Grace period on initial spawn/join & ignore non-racing parked ghosts
      if (nowPerf - peer.firstPoseAt < 700) continue;
      if (!peer.racing && peer.spd < 2) continue;

      const lSin = Math.sin(localState.yaw);
      const lCos = Math.cos(localState.yaw);
      const rSin = Math.sin(peer.yaw);
      const rCos = Math.cos(peer.yaw);

      let deepest = 0;
      let bestNx = 0;
      let bestNz = 0;
      const offsets = [-0.92, 0.92];

      for (let i = 0; i < 2; i++) {
        const ax = localState.x + lSin * offsets[i];
        const az = localState.z + lCos * offsets[i];
        for (let j = 0; j < 2; j++) {
          const bx = peer.x + rSin * offsets[j];
          const bz = peer.z + rCos * offsets[j];
          const dx = ax - bx;
          const dz = az - bz;
          const dSq = dx * dx + dz * dz;
          if (dSq < minDistSq && dSq > 0.0001) {
            const d = Math.sqrt(dSq);
            const pen = minDist - d;
            if (pen > deepest) {
              deepest = pen;
              bestNx = dx / d;
              bestNz = dz / d;
            }
          }
        }
      }

      if (deepest > 0.002) {
        // Soft positional separation (clamped so lag overlap never teleports the car)
        const push = Math.min(0.42, deepest * 0.52);
        localState.x += bestNx * push;
        localState.z += bestNz * push;

        // Relative velocity along contact normal using real interpolated peer velocity
        const rvx = (localState.vx || 0) - peer.vx;
        const rvz = (localState.vz || 0) - peer.vz;
        const vn = rvx * bestNx + rvz * bestNz;

        if (vn < -0.25) {
          // Proportional touring-car bounce (no harsh minimum kick on gentle door rubs!)
          const impulse = clamp(-vn * 0.92, 0.35, 16.0);
          localState.vx += bestNx * impulse;
          localState.vz += bestNz * impulse;
          if (impulse > 1.2) {
            localState.impactShake = Math.max(localState.impactShake || 0, clamp(impulse / 15, 0.12, 0.85));
            localState.roll += (bestNx * lCos - bestNz * lSin) * clamp(impulse * 0.015, 0.02, 0.08);
          }
          if (peer.bumpCooldown <= 0 && impulse > 1.4) {
            peer.bumpCooldown = 0.3;
            onBump?.(peer, clamp(impulse / 13, 0.2, 0.95));
          }
        } else if (vn < 0) {
          // Gentle side-by-side rub: slight separation damping without jarring bounce
          localState.vx += bestNx * (-vn * 0.55 + 0.18);
          localState.vz += bestNz * (-vn * 0.55 + 0.18);
        }
      }
    }
  }

  /**
   * Sample a peer's pose at `renderTime` using Cubic Hermite spline interpolation
   * between bracketing snapshots, or smoothly damped velocity extrapolation past newest.
   */
  function samplePeerPose(peer, renderTime) {
    const snaps = peer.snapshots;
    const count = snaps.length;
    if (count === 0) return null;

    // Discard snapshots older than needed (keep 1 snapshot before renderTime for bracketing)
    while (snaps.length > 2 && snaps[1].t <= renderTime) {
      snaps.shift();
    }

    const first = snaps[0];
    const last = snaps[snaps.length - 1];

    // Case 1: renderTime is before oldest buffered snapshot
    if (renderTime <= first.t || snaps.length === 1) {
      if (renderTime <= last.t) {
        return {
          x: first.x, y: first.y, z: first.z,
          vx: first.vx, vz: first.vz, yaw: first.yaw,
          spd: first.spd, fwd: first.fwd, steer: first.steer,
          brk: first.brk, rev: first.rev, drf: first.drf,
          teleport: false,
        };
      }
    }

    // Case 2: Interpolate between bracketing snapshots A <= renderTime <= B
    if (renderTime <= last.t) {
      let a = first;
      let b = snaps[1];
      for (let i = 0; i < snaps.length - 1; i++) {
        if (snaps[i].t <= renderTime && renderTime <= snaps[i + 1].t) {
          a = snaps[i];
          b = snaps[i + 1];
          break;
        }
      }
      const spanMs = Math.max(1, b.t - a.t);
      const spanSec = spanMs * 0.001;
      const u = clamp((renderTime - a.t) / spanMs, 0, 1);

      const jumpSq = (b.x - a.x) ** 2 + (b.z - a.z) ** 2;
      if (jumpSq > 400) {
        return {
          x: b.x, y: b.y, z: b.z,
          vx: b.vx, vz: b.vz, yaw: b.yaw,
          spd: b.spd, fwd: b.fwd, steer: b.steer,
          brk: b.brk, rev: b.rev, drf: b.drf,
          teleport: true,
        };
      }

      let x, z;
      if (spanSec <= 0.35) {
        // Cubic Hermite spline matches both position & velocity for silky cornering!
        const u2 = u * u;
        const u3 = u2 * u;
        const h00 = 2 * u3 - 3 * u2 + 1;
        const h10 = u3 - 2 * u2 + u;
        const h01 = -2 * u3 + 3 * u2;
        const h11 = u3 - u2;
        x = h00 * a.x + h10 * (a.vx * spanSec) + h01 * b.x + h11 * (b.vx * spanSec);
        z = h00 * a.z + h10 * (a.vz * spanSec) + h01 * b.z + h11 * (b.vz * spanSec);
      } else {
        x = lerp(a.x, b.x, u);
        z = lerp(a.z, b.z, u);
      }

      return {
        x,
        y: lerp(a.y, b.y, u),
        z,
        vx: lerp(a.vx, b.vx, u),
        vz: lerp(a.vz, b.vz, u),
        yaw: wrapAngle(a.yaw + wrapAngle(b.yaw - a.yaw) * u),
        spd: lerp(a.spd, b.spd, u),
        fwd: lerp(a.fwd, b.fwd, u),
        steer: lerp(a.steer, b.steer, u),
        brk: u < 0.5 ? a.brk : b.brk,
        rev: u < 0.5 ? a.rev : b.rev,
        drf: lerp(a.drf, b.drf, u),
        teleport: false,
      };
    }

    // Case 3: Bounded smoothly-damped dead-reckoning past newest snapshot
    const extrapSec = clamp((renderTime - last.t) * 0.001, 0, MAX_EXTRAPOLATE_MS * 0.001);
    const decay = 3.5;
    const damp = Math.exp(-decay * extrapSec);
    const effT = (1 - damp) / decay; // exact integral of e^(-decay*t), C1 continuous at 0

    return {
      x: last.x + last.vx * effT,
      y: last.y,
      z: last.z + last.vz * effT,
      vx: last.vx * damp,
      vz: last.vz * damp,
      yaw: wrapAngle(last.yaw + last.yr * effT * 0.7),
      spd: last.spd * damp,
      fwd: last.fwd * damp,
      steer: last.steer,
      brk: last.brk,
      rev: last.rev,
      drf: last.drf * damp,
      teleport: false,
    };
  }

  function update(localState, phase, dt, elapsed) {
    const nowPerf = performance.now();

    // 1. Gently slew clock offset & adaptive interpolation delay (zero visible jumps!)
    if (hasClockSync) {
      const offsetDiff = targetServerOffsetMs - serverOffsetMs;
      if (Math.abs(offsetDiff) > 400) {
        serverOffsetMs = targetServerOffsetMs;
      } else {
        const maxSlew = 25 * dt; // max 25ms/sec smooth drift adjustment
        serverOffsetMs += clamp(offsetDiff, -maxSlew, maxSlew);
      }
    }
    const targetDelay = clamp(
      BASE_INTERP_DELAY_MS + jitterMs * 2.2,
      MIN_INTERP_DELAY_MS,
      MAX_INTERP_DELAY_MS
    );
    interpDelayMs += (targetDelay - interpDelayMs) * (1 - Math.exp(-1.5 * dt));

    // 2. Send local state (20 Hz active, 2 Hz idle heartbeat) with backpressure protection
    if (status === 'online') {
      const isActive = phase === 'race' || phase === 'countdown' || (localState.speedKmh || 0) > 1.0;
      const sendInterval = isActive ? ACTIVE_SEND_INTERVAL : IDLE_SEND_INTERVAL;
      sendAccum += dt;
      if (sendAccum >= sendInterval) {
        sendAccum = Math.min(sendAccum - sendInterval, sendInterval);
        sendJson({
          type: 'u',
          x: Math.round(localState.x * 100) / 100,
          y: Math.round(localState.y * 100) / 100,
          z: Math.round(localState.z * 100) / 100,
          vx: Math.round((localState.vx || 0) * 100) / 100,
          vz: Math.round((localState.vz || 0) * 100) / 100,
          yaw: Math.round(localState.yaw * 1000) / 1000,
          yr: Math.round((localState.yawRate || 0) * 100) / 100,
          spd: Math.round((localState.speedKmh || 0) * 10) / 10,
          fwd: Math.round((localState.forwardSpeed || 0) * 10) / 10,
          steer: Math.round((localState.steerAngle || 0) * 100) / 100,
          brk: localState.braking ? 1 : 0,
          rev: localState.reversing ? 1 : 0,
          drf: Math.round((localState.driftIntensity || 0) * 100) / 100,
          p: Math.round((localState.totalProgress || 0) * 10) / 10,
          lap: Math.round((localState.lapTime || 0) * 100) / 100,
          racing: phase === 'race' ? 1 : 0,
        }, true);
      }

      // Fast startup ping burst for rapid clock lock, then steady 2s cadence
      const pingInterval = startupPingsLeft > 0 ? STARTUP_PING_INTERVAL_SEC : PING_INTERVAL_SEC;
      pingAccum += dt;
      if (pingAccum >= pingInterval) {
        pingAccum = 0;
        if (startupPingsLeft > 0) startupPingsLeft--;
        sendPing();
      }

      // Watchdog: recover from silent/zombie WebSocket connections
      const tabVisible = typeof document === 'undefined' || !document.hidden;
      if (tabVisible && lastServerRxPerf > 0 && nowPerf - lastServerRxPerf > WATCHDOG_TIMEOUT_MS) {
        lastServerRxPerf = nowPerf;
        try { ws?.close(); } catch { /* ignore */ }
      }
    }

    // 3. Interpolate remote Yugo 45 cars via snapshot buffer & collect floating name labels
    const renderTime = getServerNow() - interpDelayMs;
    const microBlend = 1 - Math.exp(-26 * dt); // Tight seam-smoothing (<4ms) between extrap & interp
    labelEntries.length = 0;

    for (const peer of peers.values()) {
      if (!peer.hasPose) continue;
      const sampled = samplePeerPose(peer, renderTime);
      if (sampled) {
        const distSq = (sampled.x - peer.x) ** 2 + (sampled.z - peer.z) ** 2;
        if (sampled.teleport || distSq > 400) {
          peer.x = sampled.x;
          peer.y = sampled.y;
          peer.z = sampled.z;
          peer.yaw = sampled.yaw;
        } else {
          peer.x = lerp(peer.x, sampled.x, microBlend);
          peer.y = lerp(peer.y, sampled.y, microBlend);
          peer.z = lerp(peer.z, sampled.z, microBlend);
          peer.yaw = wrapAngle(peer.yaw + wrapAngle(sampled.yaw - peer.yaw) * microBlend);
        }
        peer.vx = sampled.vx;
        peer.vz = sampled.vz;
        peer.spd = sampled.spd;
        peer.prevFwd = peer.fwd;
        peer.fwd = sampled.fwd;
        peer.steer = sampled.steer;
        peer.brk = sampled.brk;
        peer.rev = sampled.rev;
        peer.drf = sampled.drf;
      }

      peer.car.root.position.set(peer.x, peer.y, peer.z);
      peer.car.root.rotation.y = peer.yaw;

      const vs = peer.visualState;
      vs.forwardSpeed = peer.fwd;
      vs.speed = peer.spd / 3.6;
      vs.steerAngle = peer.steer;
      vs.braking = peer.brk;
      vs.reversing = peer.rev;
      const targetRoll = clamp(
        (-peer.steer * clamp(peer.spd / 85, 0, 1) * 0.085) - (peer.drf * Math.sign(peer.steer || 0) * 0.03),
        -0.12,
        0.12
      );
      const accel = dt > 0.001 ? clamp((peer.fwd - peer.prevFwd) / dt, -20, 20) : 0;
      const targetPitch = peer.brk ? 0.045 : clamp(-accel * 0.0028, -0.04, 0.045);
      const suspBlend = 1 - Math.exp(-10 * dt);
      vs.roll = lerp(vs.roll, targetRoll, suspBlend);
      vs.pitch = lerp(vs.pitch, targetPitch, suspBlend);
      peer.car.updateVisuals(vs, dt, elapsed, null);

      // Hide stale peers if silent for >12s
      const stale = nowPerf - peer.lastSeen > 12000;
      peer.car.root.visible = !stale;
      if (!stale) {
        const dist = Math.hypot(peer.x - localState.x, peer.z - localState.z);
        labelEntries.push({
          id: peer.id,
          name: peer.name,
          colorHex: peer.colorHex,
          x: peer.x,
          y: peer.y + 2.05,
          z: peer.z,
          dist,
        });
      }
    }
  }

  function getMiniMapPeers() {
    const out = [];
    for (const peer of peers.values()) {
      if (!peer.hasPose || !peer.car.root.visible) continue;
      out.push({ x: peer.x, z: peer.z, colorHex: peer.colorHex, name: peer.name });
    }
    return out;
  }

  function getStandings(localState, phase, totalLength) {
    if (status !== 'online') return [];
    const list = [{
      id: myId || 'me',
      name,
      isSelf: true,
      colorHex: PAINT_HEX[paint] || '#e6332a',
      progress: localState.totalProgress || 0,
      pct: clamp(Math.round(((localState.totalProgress || 0) / totalLength) * 100), 0, 100),
      finished: phase === 'finish',
      finishTime: phase === 'finish' ? localState.lapTime : null,
      racing: phase === 'race',
    }];
    for (const peer of peers.values()) {
      list.push({
        id: peer.id,
        name: peer.name,
        isSelf: false,
        colorHex: peer.colorHex,
        progress: peer.progress || 0,
        pct: clamp(Math.round(((peer.progress || 0) / totalLength) * 100), 0, 100),
        finished: peer.finished,
        finishTime: peer.finishTime,
        racing: peer.racing,
      });
    }
    list.sort((a, b) => {
      if (a.finished && b.finished) return (a.finishTime || 9999) - (b.finishTime || 9999);
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return list;
  }

  function getShareUrl() {
    const u = new URL(window.location.href);
    u.searchParams.set('room', room);
    return u.toString();
  }

  return {
    connect,
    disconnect,
    update,
    updateProfile,
    setMood,
    sendFinish,
    sendRadioState,
    sendRadioNext,
    sendSettings,
    isOnline: () => status === 'online',
    hasPeers: () => status === 'online' && peers.size > 0,
    setReady,
    forceStartRace,
    resolveCarCollisions,
    getServerNow,
    getSimTime,
    getMiniMapPeers,
    getStandings,
    getLabels: () => labelEntries,
    getShareUrl,
    getPrefs: () => ({
      name,
      room,
      status,
      online: status === 'online' ? peers.size + 1 : 0,
      pingMs,
      jitterMs: Math.round(jitterMs),
      interpDelayMs: Math.round(interpDelayMs),
      mySlot,
      ready: isReady,
      roomSeed,
      raceGoAt,
      lobby,
      settings: { ...roomSettings },
    }),
  };
}
