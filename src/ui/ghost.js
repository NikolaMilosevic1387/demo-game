import { lerp, wrapAngle } from '../utils/geo.js';

const STORAGE_KEY = 'yugorun_beograd_pb_v2';
const LEGACY_STORAGE_KEY = 'yugorun_beograd_pb_v1';
const ENABLED_STORAGE_KEY = 'yugorun_ghost_enabled_v1';

/**
 * Local Personal-Best & Ghost Yugo Recorder/Replayer (15 Hz keyframes)
 */
export function createGhostManager() {
  clearLegacyKey();
  let saved = loadSaved();
  let recording = [];
  let accum = 0;
  let enabled = loadEnabled();

  function clearLegacyKey() {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  function loadEnabled() {
    try {
      const raw = localStorage.getItem(ENABLED_STORAGE_KEY);
      if (raw === '0' || raw === 'false') return false;
      if (raw === '1' || raw === 'true') return true;
    } catch {
      // Ignore storage errors
    }
    return true;
  }

  function loadSaved() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && Number.isFinite(parsed.lapTime)) return parsed;
    } catch {
      // Ignore storage errors
    }
    return null;
  }

  function persist(record) {
    saved = record;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore quota errors
    }
  }

  return {
    getBest: () => saved,
    isEnabled: () => enabled,
    setEnabled(val) {
      enabled = !!val;
      try {
        localStorage.setItem(ENABLED_STORAGE_KEY, enabled ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    },
    resetBest() {
      saved = null;
      recording = [];
      accum = 0;
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    },
    startRecording() {
      recording = [];
      accum = 0;
    },
    recordStep(state, dt) {
      accum += dt;
      if (accum >= 1 / 15 || recording.length === 0) {
        accum = 0;
        // Compact rounded array: [t, x, y, z, yaw, steer, s]
        recording.push([
          Math.round(state.lapTime * 1000) / 1000,
          Math.round(state.x * 100) / 100,
          Math.round(state.y * 100) / 100,
          Math.round(state.z * 100) / 100,
          Math.round(state.yaw * 1000) / 1000,
          Math.round(state.steerAngle * 100) / 100,
          Math.round(state.totalProgress * 10) / 10,
        ]);
      }
    },
    finishLap(stats) {
      const isNewBest = !saved || stats.lapTime < saved.lapTime;
      const prevBest = saved ? saved.lapTime : null;
      const bestSectors = saved?.bestSectors ? [...saved.bestSectors] : [null, null, null];
      for (let i = 0; i < 3; i++) {
        const s = stats.sectorTimes[i];
        if (Number.isFinite(s) && (bestSectors[i] === null || s < bestSectors[i])) {
          bestSectors[i] = s;
        }
      }

      if (isNewBest) {
        persist({
          lapTime: stats.lapTime,
          sectorTimes: stats.sectorTimes,
          bestSectors,
          frames: recording,
        });
      } else if (saved) {
        persist({
          ...saved,
          bestSectors,
        });
      }

      return { isNewBest, prevBest };
    },
    sampleGhost(lapTime) {
      if (!enabled || !saved?.frames?.length) return null;
      const frames = saved.frames;
      if (lapTime <= frames[0][0]) {
        const f = frames[0];
        return { x: f[1], y: f[2], z: f[3], yaw: f[4], steerAngle: f[5], progress: f[6] };
      }
      const last = frames[frames.length - 1];
      if (lapTime >= last[0]) {
        return { x: last[1], y: last[2], z: last[3], yaw: last[4], steerAngle: last[5], progress: last[6] };
      }

      // Binary search for current time interval
      let lo = 0;
      let hi = frames.length - 1;
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (frames[mid][0] <= lapTime) lo = mid;
        else hi = mid;
      }
      const a = frames[lo];
      const b = frames[hi];
      const span = Math.max(0.0001, b[0] - a[0]);
      const t = (lapTime - a[0]) / span;
      const dyaw = wrapAngle(b[4] - a[4]);

      return {
        x: lerp(a[1], b[1], t),
        y: lerp(a[2], b[2], t),
        z: lerp(a[3], b[3], t),
        yaw: a[4] + dyaw * t,
        steerAngle: lerp(a[5], b[5], t),
        progress: lerp(a[6], b[6], t),
      };
    },
  };
}
