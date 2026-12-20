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
    const initialMeta = {
      id,
      name: 'VOZAC',
      paint: 'crvena',
      roof: 'rally',
      spec: 'rally',
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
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
    server.serializeAttachment(initialMeta);

    // Send welcome snapshot of all currently connected players
    const players = [];
    for (const ws of existing) {
      const meta = ws.deserializeAttachment();
      if (meta && meta.id && meta.id !== id) {
        players.push(meta);
      }
    }

    try {
      server.send(safeJson({
        type: 'welcome',
        id,
        room: this.roomCode,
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

  webSocketMessage(ws, rawMessage) {
    if (typeof rawMessage !== 'string' || rawMessage.length > 2048) return;
    let msg;
    try {
      msg = JSON.parse(rawMessage);
    } catch {
      return;
    }
    if (!msg || typeof msg !== 'object') return;

    const meta = ws.deserializeAttachment();
    if (!meta || !meta.id) return;

    if (msg.type === 'ping') {
      try {
        ws.send(safeJson({ type: 'pong', t: Number(msg.t) || 0 }));
      } catch {
        // ignore
      }
      return;
    }

    if (msg.type === 'hello' || msg.type === 'prof') {
      if (msg.name !== undefined) meta.name = sanitizeName(msg.name);
      if (VALID_PAINTS.has(msg.paint)) meta.paint = msg.paint;
      if (VALID_ROOFS.has(msg.roof)) meta.roof = msg.roof;
      if (VALID_SPECS.has(msg.spec)) meta.spec = msg.spec;
      meta.ts = Date.now();
      ws.serializeAttachment(meta);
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

    if (msg.type === 'u') {
      const s = {
        x: Math.round(clampNum(msg.x, -4000, 4000, meta.x) * 100) / 100,
        y: Math.round(clampNum(msg.y, -200, 500, meta.y) * 100) / 100,
        z: Math.round(clampNum(msg.z, -4000, 4000, meta.z) * 100) / 100,
        yaw: Math.round(clampNum(msg.yaw, -10, 10, meta.yaw) * 1000) / 1000,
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
      if (s.racing && s.lap < 1.0 && meta.fin) {
        meta.fin = 0;
        meta.lapTime = null;
      }
      Object.assign(meta, s);
      meta.ts = Date.now();
      ws.serializeAttachment(meta);

      this.broadcast(ws, safeJson({ type: 'state', id: meta.id, s }));
      return;
    }

    if (msg.type === 'fin') {
      const lapTime = clampNum(msg.lapTime, 1, 3600, 0);
      if (lapTime <= 0) return;
      meta.fin = 1;
      meta.lapTime = Math.round(lapTime * 1000) / 1000;
      meta.racing = 0;
      meta.ts = Date.now();
      ws.serializeAttachment(meta);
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
    const meta = ws.deserializeAttachment();
    if (!meta || !meta.id) return;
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
