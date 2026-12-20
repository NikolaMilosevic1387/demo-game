import { createYugo45, YUGO_PAINTS } from '../scene/yugoModel.js';
import { clamp, lerp, wrapAngle } from '../utils/geo.js';

const STORAGE_NAME_KEY = 'yugorun_mp_name_v1';
const STORAGE_ROOM_KEY = 'yugorun_mp_room_v1';

const PAINT_HEX = Object.fromEntries(YUGO_PAINTS.map((p) => [p.id, p.hex]));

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

/**
 * Real-time WebSocket multiplayer manager for YUGO RUN: BEOGRAD.
 * - Connects to `/ws?room=<CODE>` (Cloudflare Workers Durable Object `RaceRoom`).
 * - Gracefully degrades to offline/solo mode on static-only servers (e.g. `python -m http.server`).
 * - Spawns & smoothly interpolates remote Yugo 45 rivals with matching paint & roof accessories.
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

  let status = 'offline'; // 'offline' | 'connecting' | 'online'
  let pingMs = null;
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
      myId,
    });
  }

  function getWsUrl(roomCode) {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${proto}//${window.location.host}/ws?room=${encodeURIComponent(roomCode)}`;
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

    const peer = {
      id: data.id,
      name: sanitizeName(data.name || 'VOZAC'),
      paint: pPaint,
      colorHex: PAINT_HEX[pPaint] || '#e6332a',
      roof: pRoof,
      car,
      // Current rendered pose
      x: data.x || 0,
      y: data.y || 0,
      z: data.z || 0,
      yaw: data.yaw || 0,
      // Target pose from network
      tx: data.x || 0,
      ty: data.y || 0,
      tz: data.z || 0,
      tyaw: data.yaw || 0,
      spd: data.spd || 0,
      fwd: data.fwd || 0,
      steer: data.steer || 0,
      brk: !!data.brk,
      rev: !!data.rev,
      drf: data.drf || 0,
      progress: data.p || 0,
      lapTime: data.lap || 0,
      racing: !!data.racing,
      finished: !!data.fin,
      finishTime: data.lapTime || null,
      hasPose: Number.isFinite(data.x) && (data.x !== 0 || data.z !== 0),
      lastSeen: performance.now(),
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

  function sendJson(obj) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  function scheduleReconnect() {
    if (manuallyClosed || reconnectTimer) return;
    // After initial failure on a static server, back off gently so we don't spam console/network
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
      sendJson({ type: 'hello', name, paint, roof, spec });
      sendJson({ type: 'ping', t: performance.now() });
    };

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'welcome') {
        myId = msg.id;
        room = sanitizeRoom(msg.room || room);
        clearPeers();
        if (Array.isArray(msg.players)) {
          for (const p of msg.players) createPeer(p);
        }
        setStatus('online');
        emitStatus();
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

      if (msg.type === 'state' && msg.id && msg.s) {
        const peer = peers.get(msg.id);
        if (!peer) return;
        const s = msg.s;
        peer.tx = s.x;
        peer.ty = s.y;
        peer.tz = s.z;
        peer.tyaw = s.yaw;
        peer.spd = s.spd || 0;
        peer.fwd = s.fwd || 0;
        peer.steer = s.steer || 0;
        peer.brk = !!s.brk;
        peer.rev = !!s.rev;
        peer.drf = s.drf || 0;
        peer.progress = s.p || 0;
        peer.lapTime = s.lap || 0;
        peer.racing = !!s.racing;
        if (peer.racing && peer.lapTime < 1.0 && peer.finished) {
          peer.finished = false;
          peer.finishTime = null;
        }
        peer.lastSeen = performance.now();
        if (!peer.hasPose) {
          peer.hasPose = true;
          peer.x = peer.tx;
          peer.y = peer.ty;
          peer.z = peer.tz;
          peer.yaw = peer.tyaw;
          peer.car.root.visible = true;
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
        return;
      }

      if (msg.type === 'pong') {
        const rtt = performance.now() - Number(msg.t || 0);
        if (rtt >= 0 && rtt < 5000) {
          pingMs = Math.round(rtt);
          emitStatus();
        }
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

  function update(localState, phase, dt, elapsed) {
    // 1. Send local state at ~18 Hz when connected
    if (status === 'online') {
      sendAccum += dt;
      if (sendAccum >= 1 / 18) {
        sendAccum = 0;
        sendJson({
          type: 'u',
          x: Math.round(localState.x * 100) / 100,
          y: Math.round(localState.y * 100) / 100,
          z: Math.round(localState.z * 100) / 100,
          yaw: Math.round(localState.yaw * 1000) / 1000,
          spd: Math.round((localState.speedKmh || 0) * 10) / 10,
          fwd: Math.round((localState.forwardSpeed || 0) * 10) / 10,
          steer: Math.round((localState.steerAngle || 0) * 100) / 100,
          brk: localState.braking ? 1 : 0,
          rev: localState.reversing ? 1 : 0,
          drf: Math.round((localState.driftIntensity || 0) * 100) / 100,
          p: Math.round((localState.totalProgress || 0) * 10) / 10,
          lap: Math.round((localState.lapTime || 0) * 100) / 100,
          racing: phase === 'race' ? 1 : 0,
        });
      }

      pingAccum += dt;
      if (pingAccum >= 4.0) {
        pingAccum = 0;
        sendJson({ type: 'ping', t: performance.now() });
      }
    }

    // 2. Smoothly interpolate remote Yugo 45 cars & collect floating name labels
    const smooth = 1 - Math.exp(-12 * dt);
    labelEntries.length = 0;
    const now = performance.now();

    for (const peer of peers.values()) {
      if (!peer.hasPose) continue;
      // Snap on huge teleports (restart/respawn)
      const distSq = (peer.tx - peer.x) ** 2 + (peer.tz - peer.z) ** 2;
      if (distSq > 400) {
        peer.x = peer.tx;
        peer.y = peer.ty;
        peer.z = peer.tz;
        peer.yaw = peer.tyaw;
      } else {
        peer.x = lerp(peer.x, peer.tx, smooth);
        peer.y = lerp(peer.y, peer.ty, smooth);
        peer.z = lerp(peer.z, peer.tz, smooth);
        peer.yaw = wrapAngle(peer.yaw + wrapAngle(peer.tyaw - peer.yaw) * smooth);
      }

      peer.car.root.position.set(peer.x, peer.y, peer.z);
      peer.car.root.rotation.y = peer.yaw;

      const vs = peer.visualState;
      vs.forwardSpeed = peer.fwd;
      vs.speed = peer.spd / 3.6;
      vs.steerAngle = peer.steer;
      vs.braking = peer.brk;
      vs.reversing = peer.rev;
      vs.roll = clamp(-peer.steer * clamp(peer.spd / 90, 0, 1) * 0.08, -0.1, 0.1);
      peer.car.updateVisuals(vs, dt, elapsed, null);

      // Hide stale peers briefly if silent for >12s
      const stale = now - peer.lastSeen > 12000;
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
    getMiniMapPeers,
    getStandings,
    getLabels: () => labelEntries,
    getShareUrl,
    getPrefs: () => ({ name, room, status, online: status === 'online' ? peers.size + 1 : 0, pingMs }),
  };
}
