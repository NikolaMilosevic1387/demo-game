import * as THREE from 'three';
import { BELGRADE_TRACK_DATA } from '../data/belgradeTrackData.js';
import { clamp, lerp } from '../utils/geo.js';

/**
 * 100% Real-GPS OpenStreetMap Belgrade Urban Circuit + Real SRTM30m Elevation Field
 *
 * Coordinate System (1:1 real meters anchored at Trg Republike 44.81635°N, 20.46025°E):
 *   -Z = North (Kalemegdan / Danube / Dorćol)
 *   +Z = South (Terazije / Slavija / Hram Svetog Save)
 *   +X = East  (Vračar / Tašmajdan / Bulevar kralja Aleksandra)
 *   -X = West  (Sava River / Brankov Most / Novi Beograd / Ušće)
 */

export const SURFACE_PROPS = {
  asphalt: { label: 'BEOGRAD ASFALT',      grip: 1.12, drag: 0.0,   bump: 0.0,  dustColor: '#d9d4cb' },
  tram:    { label: 'TRAMVAJSKI KORIDOR',  grip: 1.06, drag: 0.01,  bump: 0.14, dustColor: '#cbc6bc' },
  bridge:  { label: 'BRANKOV MOST',        grip: 1.06, drag: 0.0,   bump: 0.16, dustColor: '#c7cfd6' },
  kaldrma: { label: 'KALDRMA · KOCKA',     grip: 0.92, drag: 0.03,  bump: 0.52, dustColor: '#d4b48c' },
  dirt:    { label: 'PARK / ŠLJUNAK',      grip: 0.84, drag: 0.04,  bump: 0.65, dustColor: '#b58454' },
};

function pointInFlatPoly(x, z, flat) {
  let inside = false;
  const n = flat.length >> 1;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = flat[i * 2], zi = flat[i * 2 + 1];
    const xj = flat[j * 2], zj = flat[j * 2 + 1];
    const intersect = ((zi > z) !== (zj > z)) && (x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToFlatPolyEdges(x, z, flat) {
  let minD2 = Infinity;
  const n = flat.length >> 1;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const ax = flat[i * 2], az = flat[i * 2 + 1];
    const bx = flat[j * 2], bz = flat[j * 2 + 1];
    const abx = bx - ax, abz = bz - az;
    const ab2 = abx * abx + abz * abz;
    const t = ab2 > 1e-6 ? clamp(((x - ax) * abx + (z - az) * abz) / ab2, 0, 1) : 0;
    const dx = x - (ax + abx * t);
    const dz = z - (az + abz * t);
    const d2 = dx * dx + dz * dz;
    if (d2 < minD2) minD2 = d2;
  }
  return Math.sqrt(minD2);
}

/**
 * Creates the exact real-GPS Belgrade street circuit & city topography model.
 * Optionally attaches full OpenStreetMap cityData (water, roads, buildings, parks).
 */
export function createBelgradeTrack(cityData = null) {
  const { meta, elevation, controlPoints, landmarks: rawLm } = BELGRADE_TRACK_DATA;

  // ---- 1. Real SRTM 30m Belgrade Elevation Sampler ----
  function sampleSRTM(x, z) {
    const lat = meta.lat0 - z / meta.mlat;
    const lon = meta.lon0 + x / meta.mlon;
    const ny = elevation.ny;
    const nx = elevation.nx;
    const fy = clamp(((lat - elevation.latMin) / (elevation.latMax - elevation.latMin)) * (ny - 1), 0, ny - 1.0001);
    const fx = clamp(((lon - elevation.lonMin) / (elevation.lonMax - elevation.lonMin)) * (nx - 1), 0, nx - 1.0001);
    const iy = Math.floor(fy);
    const ix = Math.floor(fx);
    const ty = fy - iy;
    const tx = fx - ix;
    const vals = elevation.values;
    const v00 = vals[iy * nx + ix];
    const v10 = vals[iy * nx + ix + 1];
    const v01 = vals[(iy + 1) * nx + ix];
    const v11 = vals[(iy + 1) * nx + ix + 1];
    const v0 = v00 + (v10 - v00) * tx;
    const v1 = v01 + (v11 - v01) * tx;
    return v0 + (v1 - v0) * ty;
  }

  // ---- 2. Exact Sava & Danube Water Polygon Queries ----
  const waterOuters = cityData?.water?.outers || [];
  const waterInners = cityData?.water?.inners || [];
  const waterBBoxes = waterOuters.map((poly) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < poly.length; i += 2) {
      const px = poly[i], pz = poly[i + 1];
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    return { minX, maxX, minZ, maxZ };
  });

  function isInRiverWater(x, z) {
    let inOuter = false;
    for (let k = 0; k < waterOuters.length; k++) {
      const bb = waterBBoxes[k];
      if (x < bb.minX || x > bb.maxX || z < bb.minZ || z > bb.maxZ) continue;
      if (pointInFlatPoly(x, z, waterOuters[k])) {
        inOuter = true;
        break;
      }
    }
    if (!inOuter) return false;
    for (let k = 0; k < waterInners.length; k++) {
      if (pointInFlatPoly(x, z, waterInners[k])) return false;
    }
    return true;
  }

  // ---- 3. Build Closed Catmull-Rom Spline from Real OSM Belgrade Road Nodes ----
  const vecs = controlPoints.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  // Use centripetal Catmull-Rom with tight tension (0.28) so straight Belgrade boulevards
  // (Terazije, Kralja Milana, Nemanjina, Brankov Most) stay RAZOR STRAIGHT while corners flow cleanly!
  const curve = new THREE.CatmullRomCurve3(vecs, true, 'centripetal', 0.28);

  const cpCount = controlPoints.length;
  // Compute cumulative arc length of control points so metadata maps 1:1 with exact GPS street transitions!
  const cpCumLen = new Float64Array(cpCount + 1);
  for (let i = 0; i < cpCount; i++) {
    const a = controlPoints[i];
    const b = controlPoints[(i + 1) % cpCount];
    cpCumLen[i + 1] = cpCumLen[i] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
  }
  const approxTotal = cpCumLen[cpCount];

  const N = 2600; // ~4.1m per sample along the 10.8 km real Belgrade circuit
  const rawPts = curve.getSpacedPoints(N);
  const samples = new Array(N);

  // Map each spline sample back to exact control point segment by cumulative arc-length ratio
  let accumS = 0;
  let cpCursor = 0;
  for (let i = 0; i < N; i++) {
    const p = rawPts[i];
    const pPrev = rawPts[(i - 1 + N) % N];
    const pNext = rawPts[(i + 1) % N];
    if (i > 0) accumS += p.distanceTo(pPrev);

    const tx = pNext.x - pPrev.x;
    const ty = pNext.y - pPrev.y;
    const tz = pNext.z - pPrev.z;
    const horizLen = Math.hypot(tx, tz) || 1;
    const tanX = tx / horizLen;
    const tanZ = tz / horizLen;
    const slope = ty / Math.hypot(tx, ty, tz);
    const rightX = -tanZ;
    const rightZ = tanX;
    const yaw = Math.atan2(tanX, tanZ);

    const targetLen = (i / N) * approxTotal;
    while (cpCursor < cpCount - 1 && cpCumLen[cpCursor + 1] < targetLen) {
      cpCursor++;
    }
    const segSpan = Math.max(0.1, cpCumLen[cpCursor + 1] - cpCumLen[cpCursor]);
    const frac = clamp((targetLen - cpCumLen[cpCursor]) / segSpan, 0, 1);
    const c0 = controlPoints[cpCursor];
    const c1 = controlPoints[(cpCursor + 1) % cpCount];
    const meta = frac < 0.5 ? c0 : c1;
    const hw = lerp(c0.hw, c1.hw, frac);

    samples[i] = {
      i,
      s: accumS,
      u: i / N,
      x: p.x,
      y: p.y,
      z: p.z,
      tanX,
      tanZ,
      slope,
      rightX,
      rightZ,
      yaw,
      roadHalfWidth: hw,
      barrierHalfWidth: hw + (meta.surf === 'bridge' ? 1.4 : 2.1),
      surface: meta.surf,
      zone: meta.zone,
      kicker: meta.kicker,
      street: meta.street || meta.zone,
      isSlavija: !!meta.slavija,
      isNbg: !!meta.nbg,
      isCerak: !!meta.nbg, // Crni Cerak auto-zone across Novi Beograd / Staza Ušće!
      isKosutnjak: false,
      curvature: 0,
    };
  }

  const totalLength = accumS + rawPts[0].distanceTo(rawPts[N - 1]);

  // Curvature computation for chevron warnings & corner radar
  for (let i = 0; i < N; i++) {
    const a = samples[(i - 4 + N) % N];
    const b = samples[(i + 4) % N];
    let dYaw = b.yaw - a.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const ds = Math.max(1, (8 / N) * totalLength);
    samples[i].curvature = dYaw / ds;
  }

  // Exact sector split distances & zone ranges from real Belgrade geography:
  // Sector 1: Trg Republike -> Terazije -> Kralja Milana -> Slavija Entry (~1.67 km)
  // Sector 2: Slavija -> Nemanjina -> Savski Trg -> Savamala -> Brankov Most -> Staza Ušće -> Kružni tok Ušće
  // Sector 3: Brankov Most Return -> Kosančićev Venac Kaldrma -> Kalemegdan -> Studentski Trg -> Vasina -> Finish
  let slavijaRange = { start: Infinity, end: -Infinity };
  let nbgRange = { start: Infinity, end: -Infinity };
  let sector1End = totalLength * 0.16;
  let sector2End = totalLength * 0.72;

  for (const sp of samples) {
    if (sp.isSlavija) {
      if (sp.s < slavijaRange.start) slavijaRange.start = sp.s;
      if (sp.s > slavijaRange.end) slavijaRange.end = sp.s;
    }
    if (sp.isNbg) {
      if (sp.s < nbgRange.start) nbgRange.start = sp.s;
      if (sp.s > nbgRange.end) nbgRange.end = sp.s;
    }
  }
  if (Number.isFinite(slavijaRange.start)) {
    sector1End = Math.max(150, slavijaRange.start - 45);
  }
  if (Number.isFinite(nbgRange.end)) {
    sector2End = Math.min(totalLength - 300, nbgRange.end + 30);
  }

  const wrapS = (s) => {
    let r = s % totalLength;
    if (r < 0) r += totalLength;
    return r;
  };

  function sampleAt(s) {
    const ws = wrapS(s);
    const f = (ws / totalLength) * N;
    const i0 = Math.floor(f) % N;
    const i1 = (i0 + 1) % N;
    const t = f - Math.floor(f);
    const a = samples[i0];
    const b = samples[i1];

    let dyaw = b.yaw - a.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;

    const yaw = a.yaw + dyaw * t;
    const tanX = Math.sin(yaw);
    const tanZ = Math.cos(yaw);

    return {
      s: ws,
      x: lerp(a.x, b.x, t),
      y: lerp(a.y, b.y, t),
      z: lerp(a.z, b.z, t),
      tanX,
      tanZ,
      rightX: -tanZ,
      rightZ: tanX,
      yaw,
      slope: lerp(a.slope, b.slope, t),
      curvature: lerp(a.curvature, b.curvature, t),
      roadHalfWidth: lerp(a.roadHalfWidth, b.roadHalfWidth, t),
      barrierHalfWidth: lerp(a.barrierHalfWidth, b.barrierHalfWidth, t),
      surface: t < 0.5 ? a.surface : b.surface,
      zone: a.zone,
      kicker: a.kicker,
      street: a.street,
      isSlavija: a.isSlavija,
      isNbg: a.isNbg,
      isCerak: a.isCerak,
      isKosutnjak: false,
      sector: ws < sector1End ? 1 : ws < sector2End ? 2 : 3,
    };
  }

  // Coarse spatial hash for fast O(1) full-track lookup (needed for terrain mesh & free-roam street blend!)
  const SP_CELL = 64;
  const sampleHash = new Map();
  for (let i = 0; i < N; i += 2) {
    const sp = samples[i];
    const key = `${Math.floor(sp.x / SP_CELL)},${Math.floor(sp.z / SP_CELL)}`;
    let arr = sampleHash.get(key);
    if (!arr) {
      arr = [];
      sampleHash.set(key, arr);
    }
    arr.push(i);
  }

  function projectPoint(x, z, hintS = null) {
    let bestI = 0;
    let bestD2 = Infinity;

    if (hintS !== null && Number.isFinite(hintS)) {
      const centerI = Math.floor((wrapS(hintS) / totalLength) * N) % N;
      const windowHalf = 38; // ~155m tight window keeps parallel Brankov Most decks cleanly separated!
      for (let k = -windowHalf; k <= windowHalf; k++) {
        const idx = (centerI + k + N) % N;
        const p = samples[idx];
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = idx;
        }
      }
      if (bestD2 > 55 * 55) {
        hintS = null;
      }
    }

    if (hintS === null || !Number.isFinite(hintS)) {
      const gx = Math.floor(x / SP_CELL);
      const gz = Math.floor(z / SP_CELL);
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const arr = sampleHash.get(`${gx + ox},${gz + oz}`);
          if (!arr) continue;
          for (let k = 0; k < arr.length; k++) {
            const idx = arr[k];
            const p = samples[idx];
            const dx = x - p.x;
            const dz = z - p.z;
            const d2 = dx * dx + dz * dz;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestI = idx;
            }
          }
        }
      }
      if (!Number.isFinite(bestD2)) {
        for (let i = 0; i < N; i += 4) {
          const p = samples[i];
          const dx = x - p.x;
          const dz = z - p.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestI = i;
          }
        }
      }
      // Refine +-3 around coarse hit
      const baseBest = bestI;
      for (let k = -3; k <= 3; k++) {
        const idx = (baseBest + k + N) % N;
        const p = samples[idx];
        const dx = x - p.x;
        const dz = z - p.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          bestI = idx;
        }
      }
    }

    const base = samples[bestI];
    const dx = x - base.x;
    const dz = z - base.z;
    const along = dx * base.tanX + dz * base.tanZ;
    const refinedS = wrapS(base.s + along);
    const pt = sampleAt(refinedS);

    const rdx = x - pt.x;
    const rdz = z - pt.z;
    const signedLat = rdx * pt.rightX + rdz * pt.rightZ;
    const dist = Math.hypot(rdx, rdz);

    return {
      ...pt,
      signedLat,
      lateralAbs: Math.abs(signedLat),
      dist,
    };
  }

  // ---- 4. Spatial Index over ALL 1,786 Real OSM Belgrade Streets (for Free Roam & Elevation!) ----
  const RD_CELL = 80;
  const roadSegHash = new Map();
  const roadSegs = [];
  if (cityData?.roads) {
    for (const rd of cityData.roads) {
      const pts = rd.p;
      const halfW = (rd.w || 8) * 0.5;
      for (let i = 0; i < pts.length - 2; i += 2) {
        const ax = pts[i], az = pts[i + 1];
        const bx = pts[i + 2], bz = pts[i + 3];
        const segIdx = roadSegs.length;
        roadSegs.push({
          ax, az, bx, bz,
          hw: halfW,
          br: !!rd.br,
          tr: !!rd.tr,
          kb: !!rd.kb,
          cls: rd.c,
          name: rd.nm || '',
        });
        const minGX = Math.floor(Math.min(ax, bx) / RD_CELL);
        const maxGX = Math.floor(Math.max(ax, bx) / RD_CELL);
        const minGZ = Math.floor(Math.min(az, bz) / RD_CELL);
        const maxGZ = Math.floor(Math.max(az, bz) / RD_CELL);
        for (let gx = minGX; gx <= maxGX; gx++) {
          for (let gz = minGZ; gz <= maxGZ; gz++) {
            const key = `${gx},${gz}`;
            let arr = roadSegHash.get(key);
            if (!arr) { arr = []; roadSegHash.set(key, arr); }
            arr.push(segIdx);
          }
        }
      }
    }
  }

  function queryCityStreet(x, z) {
    const gx = Math.floor(x / RD_CELL);
    const gz = Math.floor(z / RD_CELL);
    let best = null;
    let bestD2 = 34 * 34;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const arr = roadSegHash.get(`${gx + ox},${gz + oz}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const s = roadSegs[arr[k]];
          const abx = s.bx - s.ax, abz = s.bz - s.az;
          const ab2 = abx * abx + abz * abz;
          const t = ab2 > 1e-4 ? clamp(((x - s.ax) * abx + (z - s.az) * abz) / ab2, 0, 1) : 0;
          const dx = x - (s.ax + abx * t);
          const dz = z - (s.az + abz * t);
          const d2 = dx * dx + dz * dz;
          // Prefer bridges slightly if directly on them
          if (d2 < bestD2) {
            bestD2 = d2;
            best = s;
          }
        }
      }
    }
    if (!best) return null;
    return { ...best, dist: Math.sqrt(bestD2) };
  }

  // ---- 5. Spatial Index over Real OSM Buildings (for Free Roam Collision!) ----
  const BLD_CELL = 64;
  const bldHash = new Map();
  const bldBoxes = [];
  if (cityData?.buildings) {
    for (const b of cityData.buildings) {
      const poly = b[2];
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < poly.length; i += 2) {
        const px = poly[i], pz = poly[i + 1];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
      const idx = bldBoxes.length;
      bldBoxes.push({ minX, maxX, minZ, maxZ, poly });
      const g0x = Math.floor(minX / BLD_CELL), g1x = Math.floor(maxX / BLD_CELL);
      const g0z = Math.floor(minZ / BLD_CELL), g1z = Math.floor(maxZ / BLD_CELL);
      for (let gx = g0x; gx <= g1x; gx++) {
        for (let gz = g0z; gz <= g1z; gz++) {
          const key = `${gx},${gz}`;
          let arr = bldHash.get(key);
          if (!arr) { arr = []; bldHash.set(key, arr); }
          arr.push(idx);
        }
      }
    }
  }

  function resolveBuildingCollision(x, z, radius = 1.25) {
    const gx = Math.floor(x / BLD_CELL);
    const gz = Math.floor(z / BLD_CELL);
    let hit = false;
    let pushX = 0, pushZ = 0;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const arr = bldHash.get(`${gx + ox},${gz + oz}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const bb = bldBoxes[arr[k]];
          if (x < bb.minX - radius || x > bb.maxX + radius || z < bb.minZ - radius || z > bb.maxZ + radius) continue;
          const inside = pointInFlatPoly(x, z, bb.poly);
          const edgeD = distToFlatPolyEdges(x, z, bb.poly);
          if (inside || edgeD < radius) {
            // Push cleanly away from building centroid or nearest edge
            const cx = (bb.minX + bb.maxX) * 0.5;
            const cz = (bb.minZ + bb.maxZ) * 0.5;
            const dx = x - cx, dz = z - cz;
            const len = Math.hypot(dx, dz) || 1;
            const amt = inside ? (edgeD + radius + 0.15) : (radius - edgeD + 0.1);
            pushX += (dx / len) * amt;
            pushZ += (dz / len) * amt;
            hit = true;
          }
        }
      }
    }
    return hit ? { pushX, pushZ } : null;
  }

  // ---- 6. Real Belgrade Terrain & Bridge Deck Elevation ----
  function getRoadSurfaceHeight(x, z, isBridge = false) {
    if (isBridge) {
      // Brankov Most (z ≈ 100..220) or Gazela (z ≈ 1250..1850) smoothly arch over Sava!
      if (z > -50 && z < 340 && x > -1360 && x < -740) {
        const t = clamp((x - (-1360)) / (-740 - (-1360)), 0, 1);
        return Math.max(sampleSRTM(x, z), 13.6 + Math.sin(t * Math.PI) * 2.4);
      }
      return Math.max(sampleSRTM(x, z), 13.0);
    }
    const base = sampleSRTM(x, z);
    // Keep embankment streets near Sava / Danube safely above waterline (y >= 2.2)
    return Math.max(2.2, base);
  }

  function getTerrainHeight(x, z) {
    if (isInRiverWater(x, z)) {
      return -3.2; // Submerged Sava / Danube riverbed below water plane y = 0!
    }
    let h = Math.max(1.8, sampleSRTM(x, z));

    // Gently kiss the GP road deck (except on bridges!) so terrain never pokes through asphalt!
    const gx = Math.floor(x / SP_CELL);
    const gz = Math.floor(z / SP_CELL);
    let bestIdx = -1;
    let bestD2 = 42 * 42;
    for (let ox = -1; ox <= 1; ox++) {
      for (let oz = -1; oz <= 1; oz++) {
        const arr = sampleHash.get(`${gx + ox},${gz + oz}`);
        if (!arr) continue;
        for (let k = 0; k < arr.length; k++) {
          const sp = samples[arr[k]];
          if (sp.surface === 'bridge') continue;
          const dx = x - sp.x, dz = z - sp.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) {
            bestD2 = d2;
            bestIdx = arr[k];
          }
        }
      }
    }
    if (bestIdx >= 0) {
      const sp = samples[bestIdx];
      const dist = Math.sqrt(bestD2);
      const blend = 1 - clamp((dist - (sp.barrierHalfWidth + 1.5)) / 30, 0, 1);
      const sb = blend * blend * (3 - 2 * blend);
      h = lerp(h, sp.y - 0.36, sb);
    }
    return h;
  }

  // Convert hero landmark [x,y,z] arrays to THREE.Vector3 for effortless scene placement
  const lm = {};
  for (const [k, v] of Object.entries(rawLm)) {
    lm[k] = new THREE.Vector3(v[0], v[1], v[2]);
  }
  // Backward-compatible aliases so existing systems work seamlessly
  lm.startFinishS = 0;
  lm.slavijaCenter = lm.slavijaFountain;
  lm.stSavaPos = lm.stSava;
  lm.hotelMoskvaPos = lm.hotelMoskva;
  lm.palataAlbanijaPos = lm.palataAlbanija;
  lm.beogradjankaPos = lm.beogradjanka;
  lm.nationalTheatrePos = lm.nationalTheatre;
  lm.princeMihailoPos = lm.princeMihailo;
  lm.genexPos = lm.genexTower;
  lm.adaBridgePos = lm.adaBridge;
  lm.pobednikPos = lm.pobednik;

  return {
    meta,
    cityData,
    samples,
    totalLength,
    sector1End,
    sector2End,
    slavijaRange,
    nbgRange,
    cerakRange: nbgRange,
    kosutnjakRange: { start: nbgRange.end, end: nbgRange.end },
    wrapS,
    sampleAt,
    projectPoint,
    sampleSRTM,
    isInRiverWater,
    getRoadSurfaceHeight,
    getTerrainHeight,
    queryCityStreet,
    resolveBuildingCollision,
    landmarks: lm,
  };
}
