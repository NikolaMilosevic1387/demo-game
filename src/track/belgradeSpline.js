import * as THREE from 'three';
import { clamp, lerp } from '../utils/geo.js';

/**
 * Full Closed Belgrade Urban Rally Circuit (~3.0 km)
 *
 * Compass: -Z = North (Danube / Kalemegdan), +Z = South (Slavija / St. Sava),
 *          +X = East (Vracar / Bulevar),     -X = West (Sava River / New Belgrade)
 *
 * Surface types:
 *  - 'asphalt': Smooth Belgrade boulevard asphalt (grip 1.12)
 *  - 'tram':    Nemanjina boulevard with parallel GSP tram corridor (grip 1.08)
 *  - 'bridge':  Brankov Most steel river crossing (grip 1.05)
 *  - 'kaldrma': Kosancicev Venac historic Belgrade cobblestones (grip 0.93, dusty/bumpy)
 */
const RAW_CONTROL_POINTS = [
  // ---- SECTOR 1: Trg Republike -> Terazije -> Hotel Moskva -> Kralja Milana -> Beogradjanka ----
  { x: 0,    y: 23.0, z: -20,  hw: 5.8,  surf: 'asphalt', zone: 'TRG REPUBLIKE',      kicker: 'START / FINISH' },
  { x: 6,    y: 23.5, z: 65,   hw: 5.6,  surf: 'asphalt', zone: 'KOLARCEVA',          kicker: 'SECTOR 1 · CENTAR' },
  { x: 24,   y: 25.0, z: 155,  hw: 5.5,  surf: 'asphalt', zone: 'PALATA ALBANIJA',    kicker: 'TERAZIJE RIDGE' },
  { x: 56,   y: 26.5, z: 245,  hw: 5.6,  surf: 'asphalt', zone: 'HOTEL MOSKVA',       kicker: 'TERAZIJE' },
  { x: 96,   y: 27.0, z: 335,  hw: 5.4,  surf: 'asphalt', zone: 'KRALJA MILANA',      kicker: 'FAST SWEEPER' },
  { x: 122,  y: 26.8, z: 430,  hw: 5.4,  surf: 'asphalt', zone: 'BEOGRADJANKA',       kicker: 'PALACE OF BELGRADE' },
  { x: 175,  y: 25.5, z: 520,  hw: 5.5,  surf: 'asphalt', zone: 'KRALJA MILANA',      kicker: 'BRAKING ZONE' },
  { x: 242,  y: 24.5, z: 605,  hw: 6.0,  surf: 'asphalt', zone: 'SLAVIJA APPROACH',   kicker: 'SECTOR 2 · SLAVIJA' },

  // ---- SECTOR 2: Slavija Roundabout (TRAFFIC JAM!) -> Nemanjina -> CERAK VINOGRADI -> Savamala ----
  { x: 320,  y: 24.2, z: 650,  hw: 6.8,  surf: 'asphalt', zone: 'SLAVIJA ROUNDABOUT', kicker: 'GUŽVA NA SLAVIJI!' },
  { x: 356,  y: 24.2, z: 718,  hw: 7.0,  surf: 'asphalt', zone: 'SLAVIJA FOUNTAIN',   kicker: 'JEDVA SE PROLAZI!' },
  { x: 312,  y: 24.2, z: 782,  hw: 7.0,  surf: 'asphalt', zone: 'SLAVIJA FOUNTAIN',   kicker: 'PAZI TAKSISTE!' },
  { x: 235,  y: 24.0, z: 760,  hw: 6.4,  surf: 'asphalt', zone: 'SLAVIJA EXIT',       kicker: 'IZLAZ KA CERAKU' },
  { x: 162,  y: 21.8, z: 710,  hw: 5.6,  surf: 'tram',    zone: 'NEMANJINA DESCENT',  kicker: 'TRAM CORRIDOR' },
  { x: 75,   y: 19.0, z: 668,  hw: 5.5,  surf: 'tram',    zone: 'NEMANJINA BLVD',     kicker: 'WATCH THE TRAMS' },

  // CERAK VINOGRADI (Dedicated iconic Belgrade blocks — triggers REAL CRNI CERAK music!)
  { x: -18,  y: 18.2, z: 685,  hw: 5.3,  surf: 'asphalt', zone: 'CERAK VINOGRADI',    kicker: 'CRNI CERAK ZONA', cerak: true },
  { x: -115, y: 18.0, z: 725,  hw: 5.2,  surf: 'asphalt', zone: 'CERAK BLOKOVI',      kicker: 'CRNI CERAK · CC #2', cerak: true },
  { x: -195, y: 19.8, z: 760,  hw: 5.1,  surf: 'asphalt', zone: 'CERAK TEREN',        kicker: 'KA KOŠUTNJAKU', cerak: true },

  // KOŠUTNJAK OFF-ROAD FOREST RALLY STAGE (Loose dirt, pine woods, Ski Staza, Hajducka Cesma!)
  { x: -278, y: 24.8, z: 795,  hw: 4.8,  surf: 'dirt',    zone: 'KOŠUTNJAK OFF-ROAD', kicker: 'ULAZ U ŠUMU · ZEMLJA', kosutnjak: true },
  { x: -338, y: 29.5, z: 740,  hw: 4.6,  surf: 'dirt',    zone: 'KOŠUTNJAK SKI STAZA',kicker: 'DRIFT PO BLATU!', kosutnjak: true },
  { x: -265, y: 25.8, z: 665,  hw: 4.6,  surf: 'dirt',    zone: 'HAJDUČKA ČESMA',     kicker: 'ŠUMSKA UKOSNICA', kosutnjak: true },
  { x: -322, y: 19.2, z: 585,  hw: 4.7,  surf: 'dirt',    zone: 'KOŠUTNJAK SPUST',    kicker: 'BRZ OFF-ROAD SPUST!', kosutnjak: true },
  { x: -262, y: 11.5, z: 500,  hw: 4.8,  surf: 'dirt',    zone: 'TOPČIDER IZLAZ',     kicker: 'NAZAD NA ASFALT', kosutnjak: true },

  { x: -218, y: 7.8,  z: 420,  hw: 4.9,  surf: 'tram',    zone: 'SAVAMALA',           kicker: 'RIVERFRONT CHICANE' },
  { x: -228, y: 7.3,  z: 335,  hw: 4.9,  surf: 'tram',    zone: 'SAVAMALA',           kicker: 'KARADJORDJEVA ST' },
  { x: -215, y: 7.5,  z: 268,  hw: 5.0,  surf: 'tram',    zone: 'BETON HALA',         kicker: 'SAVA WATERFRONT' },
  { x: -268, y: 9.8,  z: 205,  hw: 5.3,  surf: 'asphalt', zone: 'BRANKOV RAMP',       kicker: 'SECTOR 3 · MOST' },

  // ---- SECTOR 3: Brankov Most -> Usce Loop (Genex / Ada View) -> Kosancicev Venac Kaldrma -> Kalemegdan ----
  { x: -355, y: 15.2, z: 162,  hw: 5.5,  surf: 'bridge',  zone: 'BRANKOV MOST',       kicker: 'CROSSING THE SAVA' },
  { x: -450, y: 16.5, z: 112,  hw: 5.6,  surf: 'bridge',  zone: 'BRANKOV MOST',       kicker: 'GENEX & ADA SKYLINE' },
  { x: -515, y: 12.5, z: 38,   hw: 5.8,  surf: 'asphalt', zone: 'USCE PARK LOOP',     kicker: 'NEW BELGRADE BANK' },
  { x: -488, y: 11.2, z: -48,  hw: 5.8,  surf: 'asphalt', zone: 'USCE HAIRPIN',       kicker: 'SAVA-DANUBE CONFLUENCE' },
  { x: -405, y: 15.0, z: -88,  hw: 5.5,  surf: 'bridge',  zone: 'BRANKOV RETURN',     kicker: 'BACK TO OLD TOWN' },
  { x: -305, y: 14.5, z: -98,  hw: 5.2,  surf: 'bridge',  zone: 'OLD TOWN APPROACH',  kicker: 'BRAKE FOR KALDRMA' },

  // Kosancicev Venac Cobblestone Hairpin Climb (Tight Historic Kaldrma!)
  { x: -222, y: 14.2, z: -125, hw: 4.7,  surf: 'kaldrma', zone: 'KOSANCICEV VENAC',   kicker: 'KALDRMA COBBLESTONES' },
  { x: -162, y: 17.0, z: -178, hw: 4.6,  surf: 'kaldrma', zone: 'KALDRMA HAIRPIN 1',  kicker: 'USE HANDBRAKE!' },
  { x: -232, y: 20.5, z: -242, hw: 4.6,  surf: 'kaldrma', zone: 'KALDRMA CLIMB',      kicker: 'STEEP COBBLES' },
  { x: -226, y: 24.0, z: -318, hw: 4.7,  surf: 'kaldrma', zone: 'KALDRMA HAIRPIN 2',  kicker: 'TOWARD KALEMEGDAN' },
  { x: -148, y: 26.8, z: -362, hw: 5.0,  surf: 'kaldrma', zone: 'PARISKA STREET',     kicker: 'FORTRESS APPROACH' },

  // Kalemegdan Fortress Ramparts -> Pobednik Overlook -> Vasina Sprint -> Trg Republike Finish
  { x: -58,  y: 28.0, z: -365, hw: 5.4,  surf: 'asphalt', zone: 'KALEMEGDAN',         kicker: 'POBEDNIK OVERLOOK' },
  { x: 32,   y: 27.6, z: -322, hw: 5.5,  surf: 'asphalt', zone: 'BELGRADE FORTRESS',  kicker: '1939 GP HERITAGE' },
  { x: 74,   y: 26.4, z: -238, hw: 5.6,  surf: 'asphalt', zone: 'STUDENTSKI TRG',     kicker: 'FINAL SPRINT' },
  { x: 46,   y: 24.8, z: -148, hw: 5.6,  surf: 'asphalt', zone: 'VASINA AVENUE',      kicker: 'FLAT OUT TO FINISH' },
  { x: 8,    y: 23.4, z: -78,  hw: 5.8,  surf: 'asphalt', zone: 'TRG REPUBLIKE',      kicker: 'FINISH LINE AHEAD' },
];

export const SURFACE_PROPS = {
  asphalt: { label: 'ASPHALT',            grip: 1.12, drag: 0.0,   bump: 0.0,  dustColor: '#d9d4cb' },
  tram:    { label: 'TRAM AVENUE',        grip: 1.07, drag: 0.01,  bump: 0.14, dustColor: '#cbc6bc' },
  bridge:  { label: 'BRANKOV MOST',       grip: 1.05, drag: 0.0,   bump: 0.18, dustColor: '#c7cfd6' },
  kaldrma: { label: 'KALDRMA COBBLES',    grip: 0.93, drag: 0.035, bump: 0.55, dustColor: '#d4b48c' },
  dirt:    { label: 'KOŠUTNJAK OFF-ROAD', grip: 0.82, drag: 0.045, bump: 0.72, dustColor: '#b58454' },
};

export function createBelgradeTrack() {
  const vecs = RAW_CONTROL_POINTS.map((p) => new THREE.Vector3(p.x, p.y, p.z));
  const curve = new THREE.CatmullRomCurve3(vecs, true, 'centripetal', 0.5);

  const rawLen = curve.getLength();
  const N = 1280; // ~2.5m per sample for silky precision
  const samples = new Array(N);
  const cpCount = RAW_CONTROL_POINTS.length;

  // Map control point metadata smoothly along uniform t
  const rawPts = curve.getSpacedPoints(N);

  let accumS = 0;
  for (let i = 0; i < N; i++) {
    const p = rawPts[i];
    const pPrev = rawPts[(i - 1 + N) % N];
    const pNext = rawPts[(i + 1) % N];

    if (i > 0) {
      accumS += p.distanceTo(pPrev);
    }

    const tx = pNext.x - pPrev.x;
    const ty = pNext.y - pPrev.y;
    const tz = pNext.z - pPrev.z;
    const horizLen = Math.hypot(tx, tz) || 1;
    const tanX = tx / horizLen;
    const tanZ = tz / horizLen;
    const slope = ty / Math.hypot(tx, ty, tz);

    // Right-hand perpendicular vector: tangent x up = (-tanZ, 0, tanX)
    const rightX = -tanZ;
    const rightZ = tanX;
    const yaw = Math.atan2(tanX, tanZ);

    // Nearest control point index (approx via parameter)
    const u = i / N;
    const cpF = u * cpCount;
    const cp0 = Math.floor(cpF) % cpCount;
    const cp1 = (cp0 + 1) % cpCount;
    const frac = cpF - Math.floor(cpF);

    const hw = lerp(RAW_CONTROL_POINTS[cp0].hw, RAW_CONTROL_POINTS[cp1].hw, frac);
    const meta = RAW_CONTROL_POINTS[Math.round(cpF) % cpCount];

    samples[i] = {
      i,
      s: accumS,
      u,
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
      barrierHalfWidth: hw + (meta.surf === 'bridge' ? 1.3 : 1.9),
      curbHeight: meta.surf === 'dirt' ? 0.12 : 0.22,
      surface: meta.surf,
      zone: meta.zone,
      kicker: meta.kicker,
      isCerak: !!meta.cerak,
      isKosutnjak: !!meta.kosutnjak,
      isSlavija: meta.zone.includes('SLAVIJA'),
      curvature: 0,
    };
  }

  const totalLength = accumS + rawPts[0].distanceTo(rawPts[N - 1]);

  // Smooth barrierHalfWidth and curbHeight across surface transitions (eliminates jagged steps at bridge/dirt edges)
  const rawBarrierHW = samples.map((sp) => sp.barrierHalfWidth);
  const rawCurbH = samples.map((sp) => sp.curbHeight);
  const smoothWin = 6;
  for (let i = 0; i < N; i++) {
    let bSum = 0;
    let cSum = 0;
    for (let k = -smoothWin; k <= smoothWin; k++) {
      const idx = (i + k + N) % N;
      bSum += rawBarrierHW[idx];
      cSum += rawCurbH[idx];
    }
    const count = smoothWin * 2 + 1;
    samples[i].barrierHalfWidth = bSum / count;
    samples[i].curbHeight = cSum / count;
  }

  // Smooth half-widths slightly & compute signed curvature (for chevron placement & radar)
  for (let i = 0; i < N; i++) {
    const a = samples[(i - 4 + N) % N];
    const b = samples[(i + 4) % N];
    let dYaw = b.yaw - a.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    const ds = Math.max(1, (8 / N) * totalLength);
    samples[i].curvature = dYaw / ds;
  }

  // Exact sector split distances + district S-ranges for authentic Belgrade traffic routing!
  const sector1End = totalLength * 0.22;
  const sector2End = totalLength * 0.635;
  const makeRange = () => ({ start: Infinity, end: -Infinity });
  const expandRange = (r, s) => {
    if (s < r.start) r.start = s;
    if (s > r.end) r.end = s;
  };
  const slavijaRange = makeRange();
  const nemanjinaRange = makeRange();
  const cerakRange = makeRange();
  const kosutnjakRange = makeRange();
  const savamalaRange = makeRange();
  const brankovRange = makeRange();
  const kaldraRange = makeRange();
  const kalemegdanRange = makeRange();
  for (const sp of samples) {
    if (sp.isSlavija) expandRange(slavijaRange, sp.s);
    if (sp.zone.includes('NEMANJINA')) expandRange(nemanjinaRange, sp.s);
    if (sp.isCerak) expandRange(cerakRange, sp.s);
    if (sp.isKosutnjak) expandRange(kosutnjakRange, sp.s);
    if (sp.zone === 'SAVAMALA' || sp.zone === 'BETON HALA') expandRange(savamalaRange, sp.s);
    if (sp.zone.includes('BRANKOV') || sp.zone.includes('USCE') || sp.zone === 'OLD TOWN APPROACH') {
      expandRange(brankovRange, sp.s);
    }
    if (sp.surface === 'kaldrma') expandRange(kaldraRange, sp.s);
    if (sp.zone === 'KALEMEGDAN' || sp.zone === 'BELGRADE FORTRESS') expandRange(kalemegdanRange, sp.s);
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
      curbHeight: lerp(a.curbHeight, b.curbHeight, t),
      surface: t < 0.5 ? a.surface : b.surface,
      zone: a.zone,
      kicker: a.kicker,
      isCerak: a.isCerak,
      isKosutnjak: a.isKosutnjak,
      isSlavija: a.isSlavija,
      sector: ws < sector1End ? 1 : ws < sector2End ? 2 : 3,
    };
  }

  /**
   * Fast projection of world (x, z) onto the Belgrade spline.
   * Uses a local search window around hintS if provided, falling back to full scan.
   */
  function projectPoint(x, z, hintS = null) {
    let bestI = 0;
    let bestD2 = Infinity;

    if (hintS !== null && Number.isFinite(hintS)) {
      const centerI = Math.floor((wrapS(hintS) / totalLength) * N) % N;
      const windowHalf = 48; // ~120m window each direction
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
      // If somehow far away (e.g., reset), do full scan
      if (bestD2 > 45 * 45) {
        hintS = null;
      }
    }

    if (hintS === null || !Number.isFinite(hintS)) {
      // Coarse-to-fine global search: scan every 16th sample, keep top 3 candidates, then refine ±16
      const stride = 16;
      let c0 = 0, d0 = Infinity;
      let c1 = 0, d1 = Infinity;
      let c2 = 0, d2 = Infinity;
      for (let i = 0; i < N; i += stride) {
        const p = samples[i];
        const dx = x - p.x;
        const dz = z - p.z;
        const d2v = dx * dx + dz * dz;
        if (d2v < d0) {
          c2 = c1; d2 = d1;
          c1 = c0; d1 = d0;
          c0 = i;  d0 = d2v;
        } else if (d2v < d1) {
          c2 = c1; d2 = d1;
          c1 = i;  d1 = d2v;
        } else if (d2v < d2) {
          c2 = i;  d2 = d2v;
        }
      }
      const candidates = [c0, c1, c2];
      for (let c = 0; c < 3; c++) {
        const center = candidates[c];
        for (let k = -stride; k <= stride; k++) {
          const idx = (center + k + N) % N;
          const p = samples[idx];
          const dx = x - p.x;
          const dz = z - p.z;
          const d2v = dx * dx + dz * dz;
          if (d2v < bestD2) {
            bestD2 = d2v;
            bestI = idx;
          }
        }
      }
    }

    // Sub-segment linear refinement between bestI-1, bestI, bestI+1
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

  /**
   * Approximate terrain height anywhere in Belgrade so ground smoothly kisses the road,
   * slopes down to the Sava River (x < -275) and rises on the historic Kalemegdan / Vracar ridge.
   */
  function getTerrainHeight(x, z) {
    // Sava River curves naturally west past Ada Ciganlija for z > 420, leaving Kosutnjak Hill solid forested land!
    const southBend = Math.max(0, z - 420) * 0.48;
    const riverCenterX = -370 - southBend + Math.sin(z * 0.0035) * 30;
    const riverHalfW = 102;
    const distRiver = Math.abs(x - riverCenterX);

    // Base Belgrade hill profile (east ridge & southern Kosutnjak hill higher, river valley lower)
    let baseH = 22.5 + Math.sin(x * 0.004 + 0.5) * 3.5 + Math.cos(z * 0.003) * 2.5;
    if (z > 540 && x < -180 && x > -410) {
      // Kosutnjak wooded hill massif!
      baseH = Math.max(baseH, 26.5 + Math.sin(x * 0.02) * 3.0);
    }
    if (x < riverCenterX + riverHalfW + 85) {
      const bankT = clamp((distRiver - riverHalfW) / 95, 0, 1);
      const smoothBank = bankT * bankT * (3 - 2 * bankT);
      if (x < riverCenterX) {
        baseH = lerp(-3.5, 9.5, smoothBank);
      } else {
        baseH = lerp(-3.5, baseH, smoothBank);
      }
    }

    const proj = projectPoint(x, z, null);
    if (proj.surface !== 'bridge') {
      // Keep a clean, generous roadbed depression under the street & sidewalks so hills never bleed onto asphalt
      const roadBlend = 1 - clamp((proj.dist - (proj.barrierHalfWidth + 4.0)) / 38, 0, 1);
      const sb = roadBlend * roadBlend * (3 - 2 * roadBlend);
      baseH = lerp(baseH, proj.y - 0.65, sb);
    } else if (proj.dist < proj.barrierHalfWidth + 14) {
      // Ensure riverbank terrain stays cleanly beneath the bridge deck & approaches
      const bridgeBlend = 1 - clamp((proj.dist - (proj.barrierHalfWidth + 4.0)) / 10, 0, 1);
      const sb = bridgeBlend * bridgeBlend * (3 - 2 * bridgeBlend);
      baseH = Math.min(baseH, lerp(baseH, proj.y - 2.4, sb));
    }

    return baseH;
  }

  // Build side-street tram turnout junctions at every start/end of a 'tram' surface segment
  // so tram rails curve naturally out of / into real Belgrade side streets instead of appearing abruptly!
  const tramJunctions = [];
  for (let i = 0; i < N; i++) {
    const cur = samples[i];
    if (cur.surface !== 'tram') continue;
    const prev = samples[(i - 1 + N) % N];
    const next = samples[(i + 1) % N];

    const addJunction = (pt, isStart) => {
      const dirSign = isStart ? -1 : 1;
      const latCenter = 0.418 * pt.roadHalfWidth; // exact center between rail 1 (u=0.629) & rail 2 (u=0.789)
      const railHalfGauge = 0.16 * pt.roadHalfWidth; // exact half-gauge matching canvas texture
      // Quadratic Bezier curve in local (along, lat) -> smooth C1 tangent join with main street
      const p0a = 0,              p0l = latCenter;
      const p1a = dirSign * 14.5, p1l = latCenter;
      const p2a = dirSign * 21.0, p2l = latCenter + 19.5;
      // Straight side-street continuation tangent from P1 -> P2
      const ea = p2a - p1a;
      const el = p2l - p1l;
      const eLen = Math.hypot(ea, el) || 1;
      const uea = ea / eLen;
      const uel = el / eLen;

      const pts = [];
      const curveSteps = 16;
      const straightSteps = 8;
      const straightLen = 32.0;

      const pushLocalPt = (along, lat, da, dl) => {
        const wx = pt.x + pt.tanX * along + pt.rightX * lat;
        const wz = pt.z + pt.tanZ * along + pt.rightZ * lat;
        // Tangent in world space pointing into the side street (away from boulevard)
        const wtx = pt.tanX * da + pt.rightX * dl;
        const wtz = pt.tanZ * da + pt.rightZ * dl;
        const wtLen = Math.hypot(wtx, wtz) || 1;
        const tx = wtx / wtLen;
        const tz = wtz / wtLen;
        // Right-hand perpendicular to turnout direction
        const rx = -tz;
        const rz = tx;
        const wy = pt.y;
        pts.push({ x: wx, y: wy, z: wz, tanX: tx, tanZ: tz, rightX: rx, rightZ: rz, yaw: Math.atan2(tx, tz) });
      };

      for (let k = 0; k <= curveSteps; k++) {
        const t = k / curveSteps;
        const omt = 1 - t;
        const along = omt * omt * p0a + 2 * omt * t * p1a + t * t * p2a;
        const lat = omt * omt * p0l + 2 * omt * t * p1l + t * t * p2l;
        const da = 2 * omt * (p1a - p0a) + 2 * t * (p2a - p1a);
        const dl = 2 * omt * (p1l - p0l) + 2 * t * (p2l - p1l);
        pushLocalPt(along, lat, da, dl);
      }
      for (let k = 1; k <= straightSteps; k++) {
        const d = (k / straightSteps) * straightLen;
        pushLocalPt(p2a + uea * d, p2l + uel * d, uea, uel);
      }

      // Compute cumulative arc length along turnout
      let acc = 0;
      pts[0].s = 0;
      for (let k = 1; k < pts.length; k++) {
        acc += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z);
        pts[k].s = acc;
      }

      tramJunctions.push({
        s: pt.s,
        sampleIdx: pt.i,
        isStart,
        side: 1,
        zone: pt.zone,
        roadHalfWidth: pt.roadHalfWidth,
        barrierHalfWidth: pt.barrierHalfWidth,
        railHalfGauge,
        sideStreetHalfWidth: 4.1,
        totalLen: acc,
        pts,
      });
    };

    if (prev.surface !== 'tram') addJunction(cur, true);
    if (next.surface !== 'tram') addJunction(cur, false);
  }

  function isNearTramJunction(x, z, extraRadius = 0) {
    for (let j = 0; j < tramJunctions.length; j++) {
      const jc = tramJunctions[j];
      const clearR = jc.sideStreetHalfWidth + 3.2 + extraRadius;
      const clearR2 = clearR * clearR;
      for (let k = 2; k < jc.pts.length; k += 2) {
        const p = jc.pts[k];
        const dx = x - p.x;
        const dz = z - p.z;
        if (dx * dx + dz * dz < clearR2) return true;
      }
    }
    return false;
  }

  return {
    samples,
    totalLength,
    sector1End,
    sector2End,
    slavijaRange,
    nemanjinaRange,
    cerakRange,
    kosutnjakRange,
    savamalaRange,
    brankovRange,
    kaldraRange,
    kalemegdanRange,
    tramJunctions,
    isNearTramJunction,
    wrapS,
    sampleAt,
    projectPoint,
    getTerrainHeight,
    landmarks: {
      startFinishS: 0,
      slavijaCenter: new THREE.Vector3(292, 24.2, 712),
      stSavaPos: new THREE.Vector3(445, 31.0, 815),
      cerakCenter: new THREE.Vector3(-115, 18.0, 680),
      kosutnjakSkiPos: new THREE.Vector3(-378, 29.0, 725),
      hajduckaCesmaPos: new THREE.Vector3(-232, 25.5, 650),
      hotelMoskvaPos: new THREE.Vector3(96, 26.5, 224),
      palataAlbanijaPos: new THREE.Vector3(-18, 25.0, 155),
      beogradjankaPos: new THREE.Vector3(78, 26.8, 442),
      nationalTheatrePos: new THREE.Vector3(-34, 23.0, -32),
      princeMihailoPos: new THREE.Vector3(-26, 23.0, 14),
      genexPos: new THREE.Vector3(-680, 10.0, 65),
      adaBridgePos: new THREE.Vector3(-640, 0.0, 595),
      pobednikPos: new THREE.Vector3(-72, 29.0, -408),
      kalemegdanCenter: new THREE.Vector3(-90, 27.5, -395),
    },
  };
}
