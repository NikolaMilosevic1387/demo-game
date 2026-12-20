/**
 * YUGO RUN: BEOGRAD — Cloudflare Worker + Durable Object Multiplayer Server
 *
 * Uses WebSocket Hibernation inside a RaceRoom Durable Object so rooms scale
 * cleanly, support zero-idle cost, and work both on Cloudflare Workers and
 * locally via `npx wrangler dev`.
 */

const MAX_PLAYERS_PER_ROOM = 16;
const ROOM_RE = /^[A-Z0-9_-]{2,16}$/;
const VALID_PAINTS = new Set(['crvena', 'zuta', 'plava', 'bela', 'zelena']);
const VALID_ROOFS = new Set(['rally', 'taxi', 'clean']);
const VALID_SPECS = new Set(['rally', 'stock']);
const VALID_MOODS = new Set(['golden', 'midday', 'dusk']);
const DEFAULT_ROOM_SETTINGS = {
  mood: 'golden',
  traffic: true,
  collisions: true,
};
const LOLA_STATION_COUNT = 4;
const CERAK_TRACK_COUNT = 20;

function sanitizeName(raw) {
  if (typeof raw !== 'string') return 'VOZAC';
  const cleaned = raw.replace(/[^a-zA-Z0-9čćžšđČĆŽŠĐ_\- ]/g, '').trim().slice(0, 14);
  return cleaned || 'VOZAC';
}

function sanitizeRoom(raw) {
  const up = String(raw || 'BEOGRAD').toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
  return ROOM_RE.test(up) ? up : 'BEOGRAD';
}

function clampNum(v, min, max, fallback = 0) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeJson(obj) {
  return JSON.stringify(obj);
}

export class RaceRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
    this.roomCode = 'BEOGRAD';
    this.roomSeed = null;
    this.raceState = 'lobby'; // 'lobby' | 'countdown' | 'racing'
    this.raceGoAt = 0;
    this.raceEpoch = 0;
    this.roomMetaLoaded = false;
    this.nextSlot = 0;
    this.radioState = null;
    this.roomSettings = { ...DEFAULT_ROOM_SETTINGS };
    // In-memory cache of socket metadata to avoid deserialize/serializeAttachment on every 20Hz tick
    this.peerMeta = new Map();
  }

  async ensureRoomMeta(hasExistingPlayers = true) {
    if (!this.roomMetaLoaded) {
      try {
        const saved = await this.ctx.storage.get('roomMeta');
        if (saved && typeof saved === 'object' && Number.isFinite(saved.roomSeed)) {
          this.roomSeed = saved.roomSeed;
          this.raceEpoch = Number(saved.raceEpoch) || Date.now();
          this.raceState = saved.raceState || 'lobby';
          this.raceGoAt = Number(saved.raceGoAt) || 0;
          if (saved.settings && typeof saved.settings === 'object') {
            this.roomSettings = {
              mood: VALID_MOODS.has(saved.settings.mood) ? saved.settings.mood : DEFAULT_ROOM_SETTINGS.mood,
              traffic: typeof saved.settings.traffic === 'boolean' ? saved.settings.traffic : DEFAULT_ROOM_SETTINGS.traffic,
              collisions: typeof saved.settings.collisions === 'boolean' ? saved.settings.collisions : DEFAULT_ROOM_SETTINGS.collisions,
            };
          }
        }
      } catch {
        // ignore storage read error
      }
      this.roomMetaLoaded = true;
    }

    const now = Date.now();
    // If no players are in the room and the epoch is missing or stale (>10 min), start a fresh short epoch
    // so late-joining players fast-forward in <2ms!
    if (!this.roomSeed || !this.raceEpoch || (!hasExistingPlayers && now - this.raceEpoch > 600000)) {
      this.roomSeed = ((Math.random() * 0x7fffffff) | 0) || 454545;
      this.raceEpoch = now;
      this.raceState = 'lobby';
      this.raceGoAt = 0;
      await this.saveRoomMeta();
    }
  }

  async saveRoomMeta() {
    try {
      await this.ctx.storage.put('roomMeta', {
        roomSeed: this.roomSeed,
        raceEpoch: this.raceEpoch,
        raceState: this.raceState,
        raceGoAt: this.raceGoAt,
        settings: this.roomSettings,
      });
    } catch {
      // ignore storage write error
    }
  }

  getMeta(ws) {
    let meta = this.peerMeta.get(ws);
    if (!meta) {
      meta = ws.deserializeAttachment();
      if (meta && meta.id) {
        this.peerMeta.set(ws, meta);
      }
    }
    return meta;
  }

  persistMeta(ws, meta) {
    this.peerMeta.set(ws, meta);
    try {
      ws.serializeAttachment(meta);
    } catch {
      // ignore closed socket
    }
  }

  async ensureRadioState() {
    if (this.radioState) return this.radioState;
    try {
      const saved = await this.ctx.storage.get('radio');
      if (saved && typeof saved === 'object' && (saved.mode === 'lola' || saved.mode === 'cerak')) {
        this.radioState = saved;
        return this.radioState;
      }
    } catch {
      // ignore storage read error
    }
    this.radioState = {
      mode: 'lola',
      lolaIdx: Math.floor(Math.random() * LOLA_STATION_COUNT),
      cerakIdx: Math.floor(Math.random() * CERAK_TRACK_COUNT),
      trackStartedAt: Date.now(),
      seq: 1,
      changedBy: null,
    };
    try {
      await this.ctx.storage.put('radio', this.radioState);
    } catch {
      // ignore storage write error
    }
    return this.radioState;
  }

  async saveRadioState(next) {
    this.radioState = next;
    try {
      await this.ctx.storage.put('radio', next);
    } catch {
      // ignore storage write error
    }
    return next;
  }

  assignFreeSlot(excludeId = null) {
    const used = new Set();
    for (const ws of this.ctx.getWebSockets()) {
      const m = this.getMeta(ws);
      if (m && m.id && m.id !== excludeId && Number.isInteger(m.slot)) {
        used.add(m.slot);
      }
    }
    let s = 0;
    while (used.has(s) && s < MAX_PLAYERS_PER_ROOM) s++;
    return s;
  }

  async startSynchronizedRace() {
    const sockets = this.ctx.getWebSockets();
    if (sockets.length === 0) return;

    const now = Date.now();
    this.roomSeed = ((Math.random() * 0x7fffffff) | 0) || 198045;
    this.raceState = 'countdown';
    this.raceGoAt = now + 3400; // 3.4s F2 grid countdown
    this.raceEpoch = this.raceGoAt;
    this.roomMetaLoaded = true;
    await this.saveRoomMeta();

    const grid = [];
    const metas = [];
    for (const ws of sockets) {
      const m = this.getMeta(ws);
      if (m && m.id) metas.push({ ws, m });
    }
    // Stable F2 grid order by existing slot (ties by id)
    metas.sort((a, b) => (a.m.slot ?? 99) - (b.m.slot ?? 99) || a.m.id.localeCompare(b.m.id));

    for (let i = 0; i < metas.length; i++) {
      const { ws, m } = metas[i];
      m.slot = i;
      m.ready = false;
      m.fin = 0;
      m.lapTime = null;
      m.racing = 0;
      m.p = 0;
      m.lap = 0;
      m.vx = 0;
      m.vz = 0;
      m.yr = 0;
      m.ts = now;
      this.persistMeta(ws, m);
      grid.push({ id: m.id, slot: i, name: m.name, paint: m.paint });
    }

    this.broadcast(null, safeJson({
      type: 'race_start',
      seed: this.roomSeed,
      goAt: this.raceGoAt,
      epoch: this.raceEpoch,
      serverNow: now,
      grid,
    }));
  }

  getLobbySummary() {
    const out = [];
    for (const ws of this.ctx.getWebSockets()) {
      const m = this.getMeta(ws);
      if (m && m.id) {
        out.push({ id: m.id, name: m.name, ready: !!m.ready, slot: m.slot ?? 0, paint: m.paint });
      }
    }
    out.sort((a, b) => a.slot - b.slot);
    return out;
  }

  async fetch(request) {
    const url = new URL(request.url);
    const roomParam = url.searchParams.get('room');
    if (roomParam) {
      this.roomCode = sanitizeRoom(roomParam);
    }

    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response(
        safeJson({ ok: true, room: this.roomCode, online: this.ctx.getWebSockets().length }),
        { headers: { 'content-type': 'application/json; charset=utf-8' } }
      );
    }

    const existing = this.ctx.getWebSockets();
    if (existing.length >= MAX_PLAYERS_PER_ROOM) {
      return new Response(safeJson({ error: 'ROOM_FULL', max: MAX_PLAYERS_PER_ROOM }), {
        status: 429,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const id = crypto.randomUUID().slice(0, 8);
    const slot = this.assignFreeSlot(id);
    const initialMeta = {
      id,
      name: 'VOZAC',
      paint: 'crvena',
      roof: 'rally',
      spec: 'rally',
      slot,
      ready: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vz: 0,
      yaw: 0,
      yr: 0,
      spd: 0,
      fwd: 0,
      steer: 0,
      brk: 0,
      rev: 0,
      drf: 0,
      p: 0,
      lap: 0,
      fin: 0,
      lapTime: null,
      racing: 0,
      ts: Date.now(),
    };

    // Accept using WebSocket Hibernation API
    this.ctx.acceptWebSocket(server, [id]);
    this.persistMeta(server, initialMeta);

    // Send welcome snapshot of all currently connected players
    const players = [];
    for (const ws of existing) {
      const meta = this.getMeta(ws);
      if (meta && meta.id && meta.id !== id) {
        players.push(meta);
      }
    }

    await this.ensureRoomMeta(existing.length > 0);
    const radio = await this.ensureRadioState();

    try {
      server.send(safeJson({
        type: 'welcome',
        id,
        slot,
        room: this.roomCode,
        seed: this.roomSeed,
        raceState: this.raceState,
        raceGoAt: this.raceGoAt,
        raceEpoch: this.raceEpoch,
        serverNow: Date.now(),
        settings: this.roomSettings,
        radio,
        players,
      }));
    } catch {
      // ignore closed socket
    }

    // Notify everyone else that a new player joined
    this.broadcast(server, safeJson({ type: 'join', player: initialMeta }));

    return new Response(null, { status: 101, webSocket: client });
  }

  broadcast(excludeWs, payload) {
    const sockets = this.ctx.getWebSockets();
    for (const ws of sockets) {
      if (ws === excludeWs) continue;
      try {
        ws.send(payload);
      } catch {
        // Stale socket will be cleaned up on close/error
      }
    }
  }

  async webSocketMessage(ws, rawMessage) {
    if (typeof rawMessage !== 'string' || rawMessage.length > 2048) return;
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    // Ultra-low-latency ping fast path (zero attachment/storage overhead)
    if (msg.type === 'ping') {
      try {
        ws.send(safeJson({ type: 'pong', t: Number(msg.t) || 0, serverNow: Date.now() }));
      } catch {
        // ignore
      }
      return;
    }

    const meta = this.getMeta(ws);
    if (!meta || !meta.id) return;

    if (msg.type === 'u') {
      const now = Date.now();
      const s = {
        t: now,
        x: Math.round(clampNum(msg.x, -4000, 4000, meta.x) * 100) / 100,
        y: Math.round(clampNum(msg.y, -200, 500, meta.y) * 100) / 100,
        z: Math.round(clampNum(msg.z, -4000, 4000, meta.z) * 100) / 100,
        vx: Math.round(clampNum(msg.vx, -90, 90, meta.vx || 0) * 100) / 100,
        vz: Math.round(clampNum(msg.vz, -90, 90, meta.vz || 0) * 100) / 100,
        yaw: Math.round(clampNum(msg.yaw, -10, 10, meta.yaw) * 1000) / 1000,
        yr: Math.round(clampNum(msg.yr, -12, 12, meta.yr || 0) * 100) / 100,
        spd: Math.round(clampNum(msg.spd, 0, 260, 0) * 10) / 10,
        fwd: Math.round(clampNum(msg.fwd, -40, 80, 0) * 10) / 10,
        steer: Math.round(clampNum(msg.steer, -1.5, 1.5, 0) * 100) / 100,
        brk: msg.brk ? 1 : 0,
        rev: msg.rev ? 1 : 0,
        drf: Math.round(clampNum(msg.drf, 0, 1, 0) * 100) / 100,
        p: Math.round(clampNum(msg.p, 0, 10000, 0) * 10) / 10,
        lap: Math.round(clampNum(msg.lap, 0, 3600, 0) * 100) / 100,
        racing: msg.racing ? 1 : 0,
      };
      // Reset finished flag when starting a new run
      let structuralChange = false;
      if (s.racing && s.lap < 1.0 && meta.fin) {
        meta.fin = 0;
        meta.lapTime = null;
        structuralChange = true;
      }
      meta.x = s.x;
      meta.y = s.y;
      meta.z = s.z;
      meta.vx = s.vx;
      meta.vz = s.vz;
      meta.yaw = s.yaw;
      meta.yr = s.yr;
      meta.spd = s.spd;
      meta.fwd = s.fwd;
      meta.steer = s.steer;
      meta.brk = s.brk;
      meta.rev = s.rev;
      meta.drf = s.drf;
      meta.p = s.p;
      meta.lap = s.lap;
      meta.racing = s.racing;
      meta.ts = now;
      if (structuralChange) {
        this.persistMeta(ws, meta);
      }

      this.broadcast(ws, safeJson({ type: 'state', id: meta.id, s }));
      return;
    }

    if (msg.type === 'radio') {
      const current = await this.ensureRadioState();
      const mode = msg.mode === 'cerak' ? 'cerak' : 'lola';
      const lolaIdx = Math.floor(clampNum(msg.lolaIdx, 0, LOLA_STATION_COUNT - 1, current.lolaIdx));
      const cerakIdx = Math.floor(clampNum(msg.cerakIdx, 0, CERAK_TRACK_COUNT - 1, current.cerakIdx));
      const trackChanged = mode !== current.mode || (mode === 'cerak' ? cerakIdx !== current.cerakIdx : lolaIdx !== current.lolaIdx);
      const next = await this.saveRadioState({
        mode,
        lolaIdx,
        cerakIdx,
        trackStartedAt: trackChanged ? Date.now() : current.trackStartedAt,
        seq: (current.seq || 0) + 1,
        changedBy: meta.name || 'VOZAC',
      });
      this.broadcast(null, safeJson({
        type: 'radio',
        radio: next,
        serverNow: Date.now(),
      }));
      return;
    }

    if (msg.type === 'radio_next') {
      const current = await this.ensureRadioState();
      if (Number(msg.seq) !== current.seq) return;
      if (current.mode !== 'cerak') return;
      let nextCerak = Math.floor(Math.random() * CERAK_TRACK_COUNT);
      if (CERAK_TRACK_COUNT > 1 && nextCerak === current.cerakIdx) {
        nextCerak = (nextCerak + 1) % CERAK_TRACK_COUNT;
      }
      const next = await this.saveRadioState({
        mode: 'cerak',
        lolaIdx: current.lolaIdx,
        cerakIdx: nextCerak,
        trackStartedAt: Date.now(),
        seq: (current.seq || 0) + 1,
        changedBy: null,
      });
      this.broadcast(null, safeJson({
        type: 'radio',
        radio: next,
        serverNow: Date.now(),
      }));
      return;
    }

    if (msg.type === 'ready') {
      meta.ready = !!msg.ready;
      meta.ts = Date.now();
      this.persistMeta(ws, meta);
      const lobby = this.getLobbySummary();
      this.broadcast(null, safeJson({ type: 'lobby', lobby }));

      // When ALL connected players are ready, launch the F2 grid countdown together!
      if (lobby.length >= 1 && lobby.every((p) => p.ready)) {
        await this.startSynchronizedRace();
      }
      return;
    }

    if (msg.type === 'force_start') {
      await this.startSynchronizedRace();
      return;
    }

    if (msg.type === 'settings' && msg.settings && typeof msg.settings === 'object') {
      await this.ensureRoomMeta(true);
      const next = { ...this.roomSettings };
      if (VALID_MOODS.has(msg.settings.mood)) next.mood = msg.settings.mood;
      if (typeof msg.settings.traffic === 'boolean') next.traffic = msg.settings.traffic;
      if (typeof msg.settings.collisions === 'boolean') next.collisions = msg.settings.collisions;
      this.roomSettings = next;
      await this.saveRoomMeta();
      this.broadcast(null, safeJson({
        type: 'settings',
        settings: this.roomSettings,
        changedBy: meta.name || 'VOZAC',
      }));
      return;
    }

    if (msg.type === 'hello' || msg.type === 'prof') {
      if (msg.name !== undefined) meta.name = sanitizeName(msg.name);
      if (VALID_PAINTS.has(msg.paint)) meta.paint = msg.paint;
      if (VALID_ROOFS.has(msg.roof)) meta.roof = msg.roof;
      if (VALID_SPECS.has(msg.spec)) meta.spec = msg.spec;
      meta.ts = Date.now();
      this.persistMeta(ws, meta);
      this.broadcast(ws, safeJson({
        type: 'prof',
        id: meta.id,
        name: meta.name,
        paint: meta.paint,
        roof: meta.roof,
        spec: meta.spec,
      }));
      return;
    }

    if (msg.type === 'fin') {
      const lapTime = clampNum(msg.lapTime, 1, 3600, 0);
      if (lapTime <= 0) return;
      meta.fin = 1;
      meta.lapTime = Math.round(lapTime * 1000) / 1000;
      meta.racing = 0;
      meta.ts = Date.now();
      this.persistMeta(ws, meta);
      this.broadcast(ws, safeJson({
        type: 'fin',
        id: meta.id,
        name: meta.name,
        lapTime: meta.lapTime,
      }));
    }
  }

  webSocketClose(ws, code, reason) {
    this.handleDisconnect(ws);
    try {
      ws.close(code, reason);
    } catch {
      // ignore already closed
    }
  }

  webSocketError(ws) {
    this.handleDisconnect(ws);
  }

  handleDisconnect(ws) {
    const meta = this.getMeta(ws);
    this.peerMeta.delete(ws);
    if (!meta || !meta.id || meta._left) return;
    meta._left = true;
    this.broadcast(ws, safeJson({ type: 'leave', id: meta.id }));
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return new Response(safeJson({ ok: true, service: 'yugo-run-beograd-mp' }), {
        headers: { 'content-type': 'application/json; charset=utf-8' },
      });
    }

    if (url.pathname === '/ws') {
      const roomCode = sanitizeRoom(url.searchParams.get('room'));
      const stubId = env.RACE_ROOM.idFromName(roomCode);
      const stub = env.RACE_ROOM.get(stubId);
      const fwdUrl = new URL(request.url);
      fwdUrl.searchParams.set('room', roomCode);
      return stub.fetch(new Request(fwdUrl.toString(), request));
    }

    return env.ASSETS.fetch(request);
  },
};
