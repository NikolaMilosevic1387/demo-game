import * as THREE from 'three';
import {
  mulberry32,
  colorizeGeometry,
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  clamp,
} from '../utils/geo.js';

/**
 * Generates crisp stylized procedural 2D canvas textures for realistic Belgrade streets:
 *  - Multi-lane Belgrade boulevard asphalt (dashed white lanes, double yellow center, GSP yellow bus edge!)
 *  - Tram boulevard (embedded steel tram rails along Nemanjina / Karađorđeva / Savski trg!)
 *  - Brankov Most steel river crossing deck
 *  - Kosančićev Venac historic granite kaldrma cobblestones
 *  - Surrounding Belgrade side-street asphalt & Knez Mihailova stone pedestrian promenade
 */
function createRoadTexture(surfaceType) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(surfaceType.charCodeAt(0) * 1009 + surfaceType.length * 37 + 1337);

  if (surfaceType === 'pedestrian') {
    // Knez Mihailova & Trg Republike warm Belgrade limestone paving tiles!
    ctx.fillStyle = '#c8bfb0';
    ctx.fillRect(0, 0, size, size);
    const tile = 32;
    const cols = ['#d4cbbd', '#c3b9a8', '#ddd4c5', '#b9afa0'];
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        ctx.fillStyle = cols[Math.floor(rng() * cols.length)];
        ctx.fillRect(x + 1, y + 1, tile - 2, tile - 2);
      }
    }
    // Decorative dark granite accent bands (classic Knez Mihailova street pattern!)
    ctx.fillStyle = '#6f6960';
    ctx.fillRect(0, 0, 22, size);
    ctx.fillRect(size - 22, 0, 22, size);
    ctx.fillRect(size * 0.5 - 8, 0, 16, size);
  } else if (surfaceType === 'kaldrma') {
    // Authentic Kosančićev Venac / Skadarlija granite kaldrma cobblestones!
    ctx.fillStyle = '#534d44';
    ctx.fillRect(0, 0, size, size);
    const rows = 16;
    const cols = 12;
    const rh = size / rows;
    const cw = size / cols;
    const stones = ['#91887a', '#7d7569', '#9f9484', '#6d665c', '#a89d8b'];
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + off + 2;
        const y = r * rh + 2;
        ctx.fillStyle = stones[Math.floor(rng() * stones.length)];
        ctx.fillRect(x, y, cw - 4, rh - 4);
        ctx.fillStyle = 'rgba(255,248,232,0.14)';
        ctx.fillRect(x, y, cw - 4, 3);
      }
    }
    ctx.fillStyle = '#dcd5c7';
    ctx.fillRect(0, 0, 18, size);
    ctx.fillRect(size - 18, 0, 18, size);
  } else if (surfaceType === 'bridge') {
    // Brankov Most 3-lane steel-deck asphalt with expansion joints & crisp white lane dashes!
    ctx.fillStyle = '#4a4f55';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(rng() * size, rng() * size, 6 + rng() * 14, 4 + rng() * 12);
    }
    // Steel bridge expansion joint seam
    ctx.fillStyle = '#282d33';
    ctx.fillRect(0, size * 0.48, size, 10);
    ctx.fillStyle = '#7c8691';
    ctx.fillRect(0, size * 0.48 + 3, size, 3);

    // 3-lane dashes + Belgrade yellow bus-lane (ŽUTA TRAKA) on outer right lane!
    ctx.fillStyle = '#f0eee8';
    for (const lx of [size * 0.34, size * 0.67]) {
      ctx.fillRect(lx - 4, size * 0.08, 8, size * 0.34);
      ctx.fillRect(lx - 4, size * 0.58, 8, size * 0.34);
    }
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(size * 0.67 - 5, 0, 10, size); // Iconic Brankov Most yellow bus lane!
    ctx.fillStyle = '#eceae4';
    ctx.fillRect(16, 0, 10, size);
    ctx.fillRect(size - 26, 0, 10, size);
  } else if (surfaceType === 'side_street') {
    // Classic 2-lane Belgrade side street (Dorćol, Vračar, Stari Grad)
    ctx.fillStyle = '#5c5a57';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,250,242,0.038)' : 'rgba(18,16,14,0.055)';
      ctx.fillRect(rng() * size, rng() * size, 3 + rng() * 6, 3 + rng() * 6);
    }
    ctx.fillStyle = 'rgba(238,235,228,0.82)';
    ctx.fillRect(size * 0.5 - 4, size * 0.12, 8, size * 0.28);
    ctx.fillRect(size * 0.5 - 4, size * 0.62, 8, size * 0.28);
    ctx.fillStyle = '#dbd7ce';
    ctx.fillRect(10, 0, 8, size);
    ctx.fillRect(size - 18, 0, 8, size);
  } else {
    // Primary Belgrade Boulevard Asphalt (Terazije, Kralja Milana, Bulevar Mihajla Pupina, Nemanjina!)
    ctx.fillStyle = '#555452';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 1800; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const s = 2 + rng() * 5;
      ctx.fillStyle = i % 2 ? 'rgba(255,250,242,0.042)' : 'rgba(18,16,14,0.068)';
      ctx.fillRect(px, py, s, s);
    }

    // Subtle tire wear tracks across 4 Belgrade lanes
    ctx.fillStyle = 'rgba(24,22,20,0.095)';
    for (const lx of [0.14, 0.36, 0.62, 0.84]) {
      ctx.fillRect(size * lx - 18, 0, 36, size);
    }

    // Occasional Belgrade round cast-iron manhole cover (šaht)
    ctx.fillStyle = '#3c3b39';
    ctx.beginPath();
    ctx.arc(size * 0.27, size * 0.31, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#73706a';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (surfaceType === 'tram') {
      // Iconic Nemanjina / Karađorđeva inlaid double steel tram tracks!
      ctx.fillStyle = '#3b3a38';
      ctx.fillRect(size * 0.56, 0, size * 0.30, size);
      for (const rx of [0.60, 0.70, 0.76, 0.86]) {
        ctx.fillStyle = '#252422';
        ctx.fillRect(size * rx - 4, 0, 8, size);
        ctx.fillStyle = '#c5ccd4';
        ctx.fillRect(size * rx - 1.5, 0, 3, size);
      }
      // Solid yellow tram corridor line
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(size * 0.53, 0, 8, size);
      // Dashed white car lane divider on left
      ctx.fillStyle = '#eceae4';
      ctx.fillRect(size * 0.28 - 4, size * 0.08, 8, size * 0.34);
      ctx.fillRect(size * 0.28 - 4, size * 0.58, 8, size * 0.34);
    } else {
      // Realistic 4-lane Belgrade boulevard: double solid white/yellow center + dashed lane dividers!
      ctx.fillStyle = '#eceae4';
      ctx.fillRect(size * 0.5 - 9, 0, 5, size);
      ctx.fillRect(size * 0.5 + 4, 0, 5, size);

      // Left & right lane dashes
      for (const lx of [size * 0.26, size * 0.74]) {
        ctx.fillRect(lx - 4, size * 0.08, 8, size * 0.34);
        ctx.fillRect(lx - 4, size * 0.58, 8, size * 0.34);
      }
      // Subtle yellow GSP bus edge accent on right shoulder
      ctx.fillStyle = 'rgba(245, 197, 24, 0.78)';
      ctx.fillRect(size - 28, 0, 7, size);
    }

    // Crisp outer gutter lines
    ctx.fillStyle = '#eceae4';
    ctx.fillRect(14, 0, 9, size);
    ctx.fillRect(size - 20, 0, 7, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates crisp white Belgrade zebra crosswalk ("pešački prelaz") decal texture.
 */
function createCrosswalkTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  ctx.fillStyle = '#f2efe7';
  const stripes = 7;
  const sw = 256 / (stripes * 2);
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * sw * 2 + sw * 0.3, 14, sw * 1.15, 100);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBannerTexture(topText, subText, accentHex = '#e6332a') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#eceae4';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = accentHex;
  for (let x = -256; x < 1280; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 32, 0); ctx.lineTo(x + 4, 34); ctx.lineTo(x - 28, 34);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x, 222); ctx.lineTo(x + 32, 222); ctx.lineTo(x + 4, 256); ctx.lineTo(x - 28, 256);
    ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = '#141312';
  ctx.fillRect(36, 40, 952, 176);

  ctx.fillStyle = '#eceae4';
  ctx.font = '900 84px Impact, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, 512, 106, 910);

  ctx.fillStyle = '#f5c518';
  ctx.font = '800 32px Consolas, monospace';
  ctx.fillText(subText, 512, 182, 910);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createStartLineTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  const sq = 32;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#f4f1ea' : '#181716';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper to create a textured road mesh from a flat [x,y,z, nx,ny,nz, u,v] float array.
 */
function buildTexturedRibbonMesh(data, mat, polyOffset = -1) {
  if (!data.length) return null;
  const count = data.length / 8;
  const pos = new Float32Array(count * 3);
  const norm = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  for (let k = 0; k < count; k++) {
    pos[k * 3] = data[k * 8];
    pos[k * 3 + 1] = data[k * 8 + 1];
    pos[k * 3 + 2] = data[k * 8 + 2];
    norm[k * 3] = data[k * 8 + 3];
    norm[k * 3 + 1] = data[k * 8 + 4];
    norm[k * 3 + 2] = data[k * 8 + 5];
    uv[k * 2] = data[k * 8 + 6];
    uv[k * 2 + 1] = data[k * 8 + 7];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.computeBoundingSphere();

  mat.polygonOffset = true;
  mat.polygonOffsetFactor = polyOffset;
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds the complete realistic 1:1 Low-Poly Belgrade Street Layout:
 *  1. GP Circuit Road Ribbon (asphalt boulevards, Nemanjina tram corridor, Brankov Most, Kosančićev Venac kaldrma)
 *  2. ALL 1,786 Surrounding Real OpenStreetMap Belgrade Streets (Knez Mihailova, Kneza Miloša, Bulevar, Dorćol, Vračar, Novi Beograd!)
 *  3. Real Major Belgrade Intersections: Asphalt Junction Pads, Zebra Crosswalks & Instanced Traffic Lights (Semafori)!
 *  4. Realistic Belgrade Granite Curbs, Sidewalks, Bridge Balustrades & Toggleable GP Side-Street Barricades
 *  5. Real SRTM 30m Belgrade Topography + Exact Carved Sava & Danube Confluence + Veliko Ratno Ostrvo + 63 Real Parks!
 */
export function buildBelgradeTrackScene(track) {
  const group = new THREE.Group();
  const gpOnlyGroup = new THREE.Group(); // Start/sector gantries & corner chevrons/barricades hidden in Free Roam!
  group.add(gpOnlyGroup);

  const samples = track.samples;
  const N = samples.length;
  const cityData = track.cityData;

  const roadMats = {
    asphalt: new THREE.MeshStandardMaterial({ map: createRoadTexture('asphalt'), roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide }),
    tram: new THREE.MeshStandardMaterial({ map: createRoadTexture('tram'), roughness: 0.80, metalness: 0.12, side: THREE.DoubleSide }),
    bridge: new THREE.MeshStandardMaterial({ map: createRoadTexture('bridge'), roughness: 0.78, metalness: 0.15, side: THREE.DoubleSide }),
    kaldrma: new THREE.MeshStandardMaterial({ map: createRoadTexture('kaldrma'), roughness: 0.88, metalness: 0.04, side: THREE.DoubleSide }),
    side_street: new THREE.MeshStandardMaterial({ map: createRoadTexture('side_street'), roughness: 0.85, metalness: 0.03, side: THREE.DoubleSide }),
    pedestrian: new THREE.MeshStandardMaterial({ map: createRoadTexture('pedestrian'), roughness: 0.88, metalness: 0.02, side: THREE.DoubleSide }),
  };

  // ========================================================================
  // 1. GP CIRCUIT ROAD RIBBON, CURBS, SIDEWALKS & BRANKOV MOST PIERS
  // ========================================================================
  const gpBuckets = { asphalt: [], tram: [], bridge: [], kaldrma: [] };
  const curbGeoms = [];
  const bridgeStructGeoms = [];
  const skirtGeoms = [];

  const stride = 2;
  for (let i = 0; i < N; i += stride) {
    const iNext = (i + stride) % N;
    const a = samples[i];
    const b = samples[iNext];
    const segLen = Math.hypot(b.x - a.x, b.z - a.z);
    if (segLen < 0.05) continue;
    const surf = gpBuckets[a.surface] ? a.surface : 'asphalt';

    const aLx = a.x - a.rightX * a.roadHalfWidth;
    const aLz = a.z - a.rightZ * a.roadHalfWidth;
    const aRx = a.x + a.rightX * a.roadHalfWidth;
    const aRz = a.z + a.rightZ * a.roadHalfWidth;

    const bLx = b.x - b.rightX * b.roadHalfWidth;
    const bLz = b.z - b.rightZ * b.roadHalfWidth;
    const bRx = b.x + b.rightX * b.roadHalfWidth;
    const bRz = b.z + b.rightZ * b.roadHalfWidth;

    const v0 = a.s / 13.5;
    const v1 = (a.s + segLen) / 13.5;

    const bucket = gpBuckets[surf];
    const yA = a.y + 0.14;
    const yB = b.y + 0.14;
    bucket.push(
      aLx, yA, aLz, 0, 1, 0, 0, v0,
      aRx, yA, aRz, 0, 1, 0, 1, v0,
      bLx, yB, bLz, 0, 1, 0, 0, v1,
      aRx, yA, aRz, 0, 1, 0, 1, v0,
      bRx, yB, bRz, 0, 1, 0, 1, v1,
      bLx, yB, bLz, 0, 1, 0, 0, v1
    );

    // Granite curbs & wide Belgrade sidewalks (trotoari) + embankment skirts
    for (const side of [-1, 1]) {
      const innerA = side * a.roadHalfWidth;
      const outerA = side * (a.roadHalfWidth + (surf === 'bridge' ? 1.8 : 2.9));
      const innerB = side * b.roadHalfWidth;
      const outerB = side * (b.roadHalfWidth + (surf === 'bridge' ? 1.8 : 2.9));

      const ax0 = a.x + a.rightX * innerA, az0 = a.z + a.rightZ * innerA;
      const ax1 = a.x + a.rightX * outerA, az1 = a.z + a.rightZ * outerA;
      const bx0 = b.x + b.rightX * innerB, bz0 = b.z + b.rightZ * innerB;
      const bx1 = b.x + b.rightX * outerB, bz1 = b.z + b.rightZ * outerB;

      const curbH = surf === 'bridge' ? 0.28 : 0.18;
      const swColor = surf === 'bridge' ? '#8c959e' : surf === 'kaldrma' ? '#b8ac98' : '#cec7bb';
      const curbColor = surf === 'bridge' ? '#6b747e' : '#e0d9cc';

      const swGeom = new THREE.BufferGeometry();
      const swPos = side > 0
        ? new Float32Array([ax0, yA + curbH, az0, ax1, yA + curbH, az1, bx0, yB + curbH, bz0, ax1, yA + curbH, az1, bx1, yB + curbH, bz1, bx0, yB + curbH, bz0])
        : new Float32Array([ax1, yA + curbH, az1, ax0, yA + curbH, az0, bx1, yB + curbH, bz1, ax0, yA + curbH, az0, bx0, yB + curbH, bz0, bx1, yB + curbH, bz1]);
      swGeom.setAttribute('position', new THREE.BufferAttribute(swPos, 3));
      curbGeoms.push(colorizeGeometry(swGeom, swColor, 0.012));
      swGeom.dispose();

      const riseGeom = new THREE.BufferGeometry();
      const rPos = side > 0
        ? new Float32Array([ax0, yA, az0, ax0, yA + curbH, az0, bx0, yB, bz0, ax0, yA + curbH, az0, bx0, yB + curbH, bz0, bx0, yB, bz0])
        : new Float32Array([ax0, yA + curbH, az0, ax0, yA, az0, bx0, yB + curbH, bz0, ax0, yA, az0, bx0, yB, bz0, bx0, yB + curbH, bz0]);
      riseGeom.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      curbGeoms.push(colorizeGeometry(riseGeom, curbColor, 0));
      riseGeom.dispose();

      // Bridge steel girder side beams & hill retaining skirts
      const dropDepth = surf === 'bridge' ? 2.4 : 4.2;
      const wallCol = surf === 'bridge' ? '#415263' : '#968d7f';
      const skirtGeom = new THREE.BufferGeometry();
      const sPos = side > 0
        ? new Float32Array([ax1, yA + curbH, az1, ax1, yA - dropDepth, az1, bx1, yB + curbH, bz1, ax1, yA - dropDepth, az1, bx1, yB - dropDepth, bz1, bx1, yB + curbH, bz1])
        : new Float32Array([ax1, yA - dropDepth, az1, ax1, yA + curbH, az1, bx1, yB - dropDepth, bz1, ax1, yA + curbH, az1, bx1, yB + curbH, bz1, bx1, yB - dropDepth, bz1]);
      skirtGeom.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      skirtGeoms.push(colorizeGeometry(skirtGeom, wallCol, 0.015));
      skirtGeom.dispose();
    }

    // Brankov Most monumental concrete river piers standing cleanly in the Sava!
    if (surf === 'bridge' && i % 26 === 0 && a.x > -1260 && a.x < -780) {
      const pierH = Math.max(5, a.y + 4.5);
      bridgeStructGeoms.push(
        makeBoxPart(3.4, pierH, 14.5, a.x, a.y - pierH * 0.5 - 1.6, a.z, '#788088', 0, a.yaw, 0, 0.018),
        makeBoxPart(4.4, 1.5, 16.5, a.x, a.y - 1.8, a.z, '#495869', 0, a.yaw, 0, 0.01)
      );
    }
  }

  for (const [surf, data] of Object.entries(gpBuckets)) {
    const m = buildTexturedRibbonMesh(data, roadMats[surf], -2);
    if (m) group.add(m);
  }

  // ========================================================================
  // 2. ALL 1,786 REAL OPENSTREETMAP BELGRADE STREETS (THE REAL GOOGLE MAPS GRID!)
  // ========================================================================
  const cityRoadBuckets = { asphalt: [], tram: [], side_street: [], kaldrma: [], pedestrian: [], bridge: [] };
  const gazelaPiers = [];

  if (cityData?.roads) {
    for (const rd of cityData.roads) {
      const pts = rd.p;
      if (pts.length < 4) continue;
      const hw = (rd.w || 8.0) * 0.5;
      const isBridge = !!rd.br;
      let bucketKey = 'side_street';
      if (rd.c === 6) bucketKey = 'pedestrian';
      else if (rd.kb) bucketKey = 'kaldrma';
      else if (isBridge) bucketKey = 'bridge';
      else if (rd.tr && rd.c <= 3) bucketKey = 'tram';
      else if (rd.c <= 2) bucketKey = 'asphalt';

      const bucket = cityRoadBuckets[bucketKey];
      const vScale = bucketKey === 'pedestrian' ? 8.0 : 14.0;
      let distAcc = 0;

      // Blend surrounding street heights cleanly into GP spline within 30m (strictly below GP deck so zero overlap!)
      const sampleCityRoadY = (px, pz) => {
        if (isBridge) return track.getRoadSurfaceHeight(px, pz, true) + 0.04;
        const baseY = track.getRoadSurfaceHeight(px, pz, false) + 0.04;
        const gp = track.projectPoint(px, pz, null);
        if (gp.surface !== 'bridge' && gp.dist < 32) {
          const t = 1 - clamp((gp.dist - gp.roadHalfWidth) / 24, 0, 1);
          const sm = t * t * (3 - 2 * t);
          return baseY * (1 - sm) + (gp.y + 0.05) * sm;
        }
        return baseY;
      };

      for (let i = 0; i < pts.length - 2; i += 2) {
        const ax = pts[i], az = pts[i + 1];
        const bx = pts[i + 2], bz = pts[i + 3];
        const dx = bx - ax, dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 0.4) continue;
        // Skip riverside promenade segments that fall directly inside river water (unless a bridge!)
        if (!isBridge && track.isInRiverWater((ax + bx) * 0.5, (az + bz) * 0.5)) continue;

        const rightX = -dz / len;
        const rightZ = dx / len;
        // Extend ends slightly by 0.65m so street corners interlock seamlessly with zero micro-gaps!
        const ext = Math.min(0.85, hw * 0.35);
        const ex = (dx / len) * ext;
        const ez = (dz / len) * ext;

        const ay = sampleCityRoadY(ax, az);
        const by = sampleCityRoadY(bx, bz);

        const aLx = (ax - ex) - rightX * hw, aLz = (az - ez) - rightZ * hw;
        const aRx = (ax - ex) + rightX * hw, aRz = (az - ez) + rightZ * hw;
        const bLx = (bx + ex) - rightX * hw, bLz = (bz + ez) - rightZ * hw;
        const bRx = (bx + ex) + rightX * hw, bRz = (bz + ez) + rightZ * hw;

        const v0 = distAcc / vScale;
        const v1 = (distAcc + len) / vScale;
        distAcc += len;

        bucket.push(
          aLx, ay, aLz, 0, 1, 0, 0, v0,
          aRx, ay, aRz, 0, 1, 0, 1, v0,
          bLx, by, bLz, 0, 1, 0, 0, v1,
          aRx, ay, aRz, 0, 1, 0, 1, v0,
          bRx, by, bRz, 0, 1, 0, 1, v1,
          bLx, by, bLz, 0, 1, 0, 0, v1
        );

        // Support piers under Gazela Bridge & elevated highway viaducts over Sava!
        if (isBridge && len > 25 && track.isInRiverWater((ax + bx) * 0.5, (az + bz) * 0.5)) {
          const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
          const my = (ay + by) * 0.5;
          gazelaPiers.push(makeBoxPart(3.8, my + 3.5, hw * 1.9, mx, my * 0.5 - 1.5, mz, '#767e86', 0, Math.atan2(dx, dz), 0, 0.015));
        }
      }
    }
  }

  for (const [k, data] of Object.entries(cityRoadBuckets)) {
    const m = buildTexturedRibbonMesh(data, roadMats[k], -1);
    if (m) group.add(m);
  }

  const curbMesh = new THREE.Mesh(
    mergeColoredGeometries(curbGeoms),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86, side: THREE.DoubleSide })
  );
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  const skirtMesh = new THREE.Mesh(
    mergeColoredGeometries([...skirtGeoms, ...bridgeStructGeoms, ...gazelaPiers]),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide })
  );
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // Checkered Start/Finish Line at Trg Republike
  const sfPt = track.sampleAt(0);
  const startLineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(sfPt.roadHalfWidth * 1.92, 3.4),
    new THREE.MeshStandardMaterial({
      map: createStartLineTexture(),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    })
  );
  startLineMesh.rotation.order = 'YXZ';
  startLineMesh.rotation.y = sfPt.yaw;
  startLineMesh.rotation.x = -Math.PI / 2;
  startLineMesh.position.set(sfPt.x, sfPt.y + 0.19, sfPt.z);
  startLineMesh.receiveShadow = true;
  gpOnlyGroup.add(startLineMesh);

  // ========================================================================
  // 3. REAL BELGRADE INTERSECTIONS: ASPHALT JUNCTIONS, ZEBRA CROSSWALKS & TRAFFIC LIGHTS (SEMAFORI)!
  // ========================================================================
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);

  if (cityData?.intersections?.length) {
    const juncMats = [];
    const zebraMats = [];
    const semaforMats = [];

    for (const [ix, iz, deg] of cityData.intersections) {
      if (track.isInRiverWater(ix, iz)) continue;
      // Find accurate height (use GP spline height if close to GP route!)
      const proj = track.projectPoint(ix, iz, null);
      if (proj.surface === 'bridge' && proj.dist < 18) continue;
      const iy = proj.dist < 16 ? proj.y + 0.16 : track.getRoadSurfaceHeight(ix, iz, false) + 0.08;
      const rad = deg >= 4 ? 10.5 : 8.5;

      // Smooth intersection asphalt disc eliminating any diagonal lane-marking clashes!
      dummy.position.set(ix, iy, iz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(rad, rad, 1);
      dummy.updateMatrix();
      juncMats.push(dummy.matrix.clone());

      const baseYaw = proj.dist < 22 ? proj.yaw : 0.35;
      // Place 2 crisp zebra crosswalks ("pešački prelazi") across the primary street axis
      for (const dir of [-1, 1]) {
        const cx = ix + Math.sin(baseYaw) * dir * (rad * 0.92);
        const cz = iz + Math.cos(baseYaw) * dir * (rad * 0.92);
        dummy.position.set(cx, iy + 0.03, cz);
        dummy.rotation.order = 'YXZ';
        dummy.rotation.set(-Math.PI / 2, baseYaw, 0);
        dummy.scale.set(rad * 1.15, 3.2, 1);
        dummy.updateMatrix();
        zebraMats.push(dummy.matrix.clone());
      }

      // Place authentic Belgrade traffic lights ("semafori") on opposite corners of major junctions!
      for (const sgn of [-1, 1]) {
        const rightX = -Math.cos(baseYaw);
        const rightZ = Math.sin(baseYaw);
        const tx = ix + rightX * sgn * (rad + 0.9) + Math.sin(baseYaw) * sgn * (rad * 0.55);
        const tz = iz + rightZ * sgn * (rad + 0.9) + Math.cos(baseYaw) * sgn * (rad * 0.55);
        dummy.position.set(tx, iy, tz);
        dummy.rotation.set(0, baseYaw + (sgn > 0 ? 0 : Math.PI), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        semaforMats.push(dummy.matrix.clone());
      }
    }

    if (juncMats.length) {
      const jInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1.0, 12),
        new THREE.MeshStandardMaterial({ color: '#545351', roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -3 }),
        juncMats.length
      );
      juncMats.forEach((m, i) => jInst.setMatrixAt(i, m));
      jInst.receiveShadow = true;
      group.add(jInst);
    }

    if (zebraMats.length) {
      const zInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({
          map: createCrosswalkTexture(),
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -4,
        }),
        zebraMats.length
      );
      zebraMats.forEach((m, i) => zInst.setMatrixAt(i, m));
      group.add(zInst);
    }

    if (semaforMats.length) {
      // Low-poly Belgrade cantilevered traffic light pole with red/amber/green housing!
      const semGeom = mergeColoredGeometries([
        makeCylinderPart(0.12, 0.15, 5.4, 6, 0, 2.7, 0, '#2e3338'),
        makeBoxPart(2.8, 0.16, 0.16, -1.35, 5.3, 0, '#2e3338'),
        makeBoxPart(0.42, 1.15, 0.34, -2.1, 4.95, 0, '#161616'),
        makeBoxPart(0.24, 0.24, 0.38, -2.1, 5.30, 0, '#ef4444', 0, 0, 0, 0),
        makeBoxPart(0.24, 0.24, 0.38, -2.1, 4.95, 0, '#f59e0b', 0, 0, 0, 0),
        makeBoxPart(0.24, 0.24, 0.38, -2.1, 4.60, 0, '#22c55e', 0, 0, 0, 0),
        // Pedestrian signal box lower on pole
        makeBoxPart(0.32, 0.62, 0.26, 0, 2.8, 0.14, '#181818'),
      ]);
      const semInst = new THREE.InstancedMesh(
        semGeom,
        new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 }),
        semaforMats.length
      );
      semaforMats.forEach((m, i) => semInst.setMatrixAt(i, m));
      group.add(semInst);
    }
  }

  // ========================================================================
  // 4. REALISTIC BRIDGE BALUSTRADES + STRATEGIC GP CORNER CHEVRONS & SIDE-STREET BARRICADES
  //    (Open urban Belgrade curbs everywhere else — NO ugly continuous tunnel fence!)
  // ========================================================================
  const bridgeRailTransforms = [];
  const bridgePostTransforms = [];
  const chevronTransforms = [];
  const barricadeTransforms = [];

  const railStep = 3;
  for (const side of [-1, 1]) {
    for (let i = 0; i < N; i += railStep) {
      const a = samples[i];
      const b = samples[(i + railStep) % N];
      const offA = side * (a.roadHalfWidth + (a.surface === 'bridge' ? 1.55 : 2.35));
      const offB = side * (b.roadHalfWidth + (b.surface === 'bridge' ? 1.55 : 2.35));

      const p1 = new THREE.Vector3(a.x + a.rightX * offA, a.y + 0.34, a.z + a.rightZ * offA);
      const p2 = new THREE.Vector3(b.x + b.rightX * offB, b.y + 0.34, b.z + b.rightZ * offB);

      if (a.surface === 'bridge') {
        const segVec = p2.clone().sub(p1);
        const segLen = segVec.length();
        const mid = p1.clone().add(p2).multiplyScalar(0.5);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), segVec.clone().normalize());

        dummy.position.set(p1.x, p1.y + 0.55, p1.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bridgePostTransforms.push(dummy.matrix.clone());

        for (const ry of [0.50, 0.98]) {
          dummy.position.set(mid.x, mid.y + ry, mid.z);
          dummy.quaternion.copy(q);
          dummy.scale.set(1, 1, segLen + 0.15);
          dummy.updateMatrix();
          bridgeRailTransforms.push(dummy.matrix.clone());
        }
      } else {
        // Place bold red/white directional chevrons ONLY on outer apex of sharp Belgrade turns!
        const isOuter = (a.curvature > 0.013 && side === 1) || (a.curvature < -0.013 && side === -1);
        if (isOuter && i % 6 === 0) {
          dummy.position.set(p1.x, p1.y + 1.35, p1.z);
          dummy.quaternion.setFromAxisAngle(upVec, a.yaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5));
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          chevronTransforms.push(dummy.matrix.clone());
        }

        // Place low-poly Belgrade GP street barricades near intersecting side streets in Race Mode!
        if (i % 9 === 0 && Math.abs(a.curvature) > 0.011) {
          dummy.position.set(p1.x, p1.y + 0.35, p1.z);
          dummy.rotation.set(0, a.yaw, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          barricadeTransforms.push(dummy.matrix.clone());
        }
      }
    }
  }

  if (bridgePostTransforms.length) {
    const bpInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.24, 1.15, 0.24),
      new THREE.MeshStandardMaterial({ color: '#4c5c6b', flatShading: true, roughness: 0.6 }),
      bridgePostTransforms.length
    );
    bridgePostTransforms.forEach((m, idx) => bpInst.setMatrixAt(idx, m));
    group.add(bpInst);
  }

  if (bridgeRailTransforms.length) {
    const brInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.16, 1.0),
      new THREE.MeshStandardMaterial({ color: '#6b7e8f', flatShading: true, roughness: 0.55 }),
      bridgeRailTransforms.length
    );
    bridgeRailTransforms.forEach((m, idx) => brInst.setMatrixAt(idx, m));
    group.add(brInst);
  }

  if (chevronTransforms.length) {
    const chevCanvas = document.createElement('canvas');
    chevCanvas.width = 128;
    chevCanvas.height = 128;
    const cctx = chevCanvas.getContext('2d');
    cctx.fillStyle = '#e6332a';
    cctx.fillRect(0, 0, 128, 128);
    cctx.fillStyle = '#f4f0e8';
    cctx.beginPath();
    cctx.moveTo(32, 16); cctx.lineTo(74, 16); cctx.lineTo(106, 64);
    cctx.lineTo(74, 112); cctx.lineTo(32, 112); cctx.lineTo(64, 64);
    cctx.closePath(); cctx.fill();
    cctx.strokeStyle = '#121212';
    cctx.lineWidth = 8;
    cctx.strokeRect(4, 4, 120, 120);
    const chevTex = new THREE.CanvasTexture(chevCanvas);
    chevTex.colorSpace = THREE.SRGBColorSpace;

    const chevInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.45, 1.15, 0.16),
      new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.55 }),
      chevronTransforms.length
    );
    chevronTransforms.forEach((m, idx) => chevInst.setMatrixAt(idx, m));
    gpOnlyGroup.add(chevInst);
  }

  if (barricadeTransforms.length) {
    const barGeom = mergeColoredGeometries([
      makeBoxPart(0.32, 0.72, 3.2, 0, 0.36, 0, '#e6332a', 0, 0, 0, 0),
      makeBoxPart(0.34, 0.24, 1.1, 0, 0.45, 0, '#f4f0e8', 0, 0, 0, 0),
    ]);
    const barInst = new THREE.InstancedMesh(
      barGeom,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 }),
      barricadeTransforms.length
    );
    barricadeTransforms.forEach((m, idx) => barInst.setMatrixAt(idx, m));
    gpOnlyGroup.add(barInst);
  }

  // ========================================================================
  // 5. OVERHEAD START/FINISH & SECTOR GATES (Hidden in Free Roam!)
  // ========================================================================
  const buildGantry = (sPos, topText, subText, accentHex, hasStartLights = false) => {
    const pt = track.sampleAt(sPos);
    const g = new THREE.Group();
    g.position.set(pt.x, pt.y + 0.12, pt.z);
    g.rotation.y = pt.yaw;

    const span = pt.roadHalfWidth + 2.4;
    const h = 8.4;
    const parts = [];
    for (const side of [-1, 1]) {
      for (let b = 0; b < 6; b++) {
        parts.push(makeCylinderPart(0.56, 0.62, h / 6, 8, side * span, (b + 0.5) * (h / 6), 0, b % 2 === 0 ? accentHex : '#f4f0e8', 0, 0, 0, 0));
      }
      parts.push(makeBoxPart(1.5, 1.3, 1.5, side * span, h + 0.4, 0, '#1b1a19', 0, 0, 0, 0));
    }
    parts.push(makeBoxPart(span * 2 + 1.2, 2.35, 1.05, 0, h + 0.25, 0, '#181716', 0, 0, 0, 0));

    const frameMesh = new THREE.Mesh(
      mergeColoredGeometries(parts),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.65 })
    );
    frameMesh.castShadow = true;
    g.add(frameMesh);

    const bTex = createBannerTexture(topText, subText, accentHex);
    const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.6 });
    const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 1.92, 2.12), bMat);
    frontBanner.position.set(0, h + 0.25, -0.56);
    frontBanner.rotation.y = Math.PI;
    g.add(frontBanner);

    const backBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 1.92, 2.12), bMat);
    backBanner.position.set(0, h + 0.25, 0.56);
    g.add(backBanner);

    const gantryLights = [];
    if (hasStartLights) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.0, 0.6), new THREE.MeshStandardMaterial({ color: '#141312', flatShading: true }));
      box.position.set(0, h - 1.55, 0);
      g.add(box);
      for (let k = -1; k <= 1; k++) {
        const lMat = new THREE.MeshBasicMaterial({ color: '#332d2b' });
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), lMat);
        bulb.position.set(k * 1.05, h - 1.55, -0.26);
        g.add(bulb);
        gantryLights.push(lMat);
      }
    }

    gpOnlyGroup.add(g);
    return gantryLights;
  };

  const gantryLights = buildGantry(0, 'BEOGRAD GP · YUGO RUN', 'TRG REPUBLIKE · START / FINISH', '#e6332a', true);
  buildGantry(track.sector1End, 'SECTOR 2 · TRG SLAVIJA', 'TERAZIJE → GUŽVA NA SLAVIJI', '#f59e0b', false);
  buildGantry(track.nbgRange.start, 'NOVI BEOGRAD · STAZA UŠĆE', 'BRANKOV MOST → CRNI CERAK ZONA', '#9333ea', false);
  buildGantry(track.sector2End, 'SECTOR 3 · BRANKOV MOST', 'UŠĆE → KOSANČIĆEV VENAC KALDRMA', '#2a7ea6', false);

  // ========================================================================
  // 6. REAL SRTM30m BELGRADE TERRAIN + CARVED SAVA/DANUBE CHANNELS + 63 REAL PARKS!
  // ========================================================================
  const terrainW = 4800;
  const terrainD = 4800;
  const segX = 148;
  const segZ = 148;
  const terrGeom = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrGeom.rotateX(-Math.PI / 2);

  const centerX = -620;
  const centerZ = 420;
  const posAttr = terrGeom.attributes.position;
  const terrColors = new Float32Array(posAttr.count * 3);

  const cRiverbed = new THREE.Color('#3b5a63');
  const cPark = new THREE.Color('#709850');
  const cUrban = new THREE.Color('#bab3a6');
  const cNbgGrass = new THREE.Color('#839c68');
  const tmpCol = new THREE.Color();

  // Pre-build park bbox list for fast vertex park coloring
  const parkPolys = (cityData?.parks || []).map((pk) => {
    const p = pk.p;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let k = 0; k < p.length; k += 2) {
      if (p[k] < minX) minX = p[k];
      if (p[k] > maxX) maxX = p[k];
      if (p[k + 1] < minZ) minZ = p[k + 1];
      if (p[k + 1] > maxZ) maxZ = p[k + 1];
    }
    return { k: pk.k, p, minX, maxX, minZ, maxZ };
  });

  const isInsidePark = (wx, wz) => {
    for (let j = 0; j < parkPolys.length; j++) {
      const pk = parkPolys[j];
      if (wx < pk.minX || wx > pk.maxX || wz < pk.minZ || wz > pk.maxZ) continue;
      let inside = false;
      const flat = pk.p;
      const n = flat.length >> 1;
      for (let i = 0, prev = n - 1; i < n; prev = i++) {
        const xi = flat[i * 2], zi = flat[i * 2 + 1];
        const xj = flat[prev * 2], zj = flat[prev * 2 + 1];
        if (((zi > wz) !== (zj > wz)) && (wx < ((xj - xi) * (wz - zi)) / (zj - zi + 1e-12) + xi)) inside = !inside;
      }
      if (inside) return pk.k === 1 ? 2 : 1; // 2=fortress, 1=park
    }
    return 0;
  };

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) + centerX;
    const wz = posAttr.getZ(i) + centerZ;
    const wy = track.getTerrainHeight(wx, wz);
    posAttr.setXYZ(i, wx, wy, wz);

    if (wy < 0.4) {
      tmpCol.copy(cRiverbed);
    } else {
      const pkHit = isInsidePark(wx, wz);
      if (pkHit === 1) tmpCol.copy(cPark);
      else if (pkHit === 2) tmpCol.set('#969d75'); // Kalemegdan fortress stone-grass
      else if (wx < -1300) tmpCol.copy(cNbgGrass); // Novi Beograd green superblock lawns!
      else tmpCol.copy(cUrban); // Warm Belgrade city ground blocks
    }
    const n = Math.sin(wx * 0.025) * Math.cos(wz * 0.025) * 0.025;
    terrColors[i * 3] = clamp(tmpCol.r + n, 0, 1);
    terrColors[i * 3 + 1] = clamp(tmpCol.g + n, 0, 1);
    terrColors[i * 3 + 2] = clamp(tmpCol.b + n, 0, 1);
  }
  terrGeom.setAttribute('color', new THREE.BufferAttribute(terrColors, 3));
  terrGeom.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(
    terrGeom,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.94, metalness: 0.0 })
  );
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Crisp Belgrade Savski & Dunavski Kej Concrete Embankment Ribbon hugging the exact OSM shorelines!
  const quayGeoms = [];
  if (cityData?.water?.outers) {
    for (const poly of cityData.water.outers) {
      const n = poly.length >> 1;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const ax = poly[i * 2], az = poly[i * 2 + 1];
        const bx = poly[j * 2], bz = poly[j * 2 + 1];
        const len = Math.hypot(bx - ax, bz - az);
        if (len < 6 || len > 450) continue;
        // Keep only visible city shorelines
        if (Math.min(ax, bx) < -2450 || Math.max(ax, bx) > 1150 || Math.min(az, bz) < -1450 || Math.max(az, bz) > 2350) continue;
        const mx = (ax + bx) * 0.5, mz = (az + bz) * 0.5;
        const yaw = Math.atan2(bx - ax, bz - az);
        quayGeoms.push(makeBoxPart(3.8, 3.6, len + 1.2, mx, 0.35, mz, '#b8b2a5', 0, yaw, 0, 0.01));
      }
    }
  }
  if (quayGeoms.length) {
    const quayMesh = new THREE.Mesh(
      mergeColoredGeometries(quayGeoms),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88 })
    );
    group.add(quayMesh);
  }

  // Shimmering Sava & Danube Water Plane at y = 0.0 (shows ONLY through exact carved OSM river channels!)
  const waterGeom = new THREE.PlaneGeometry(5600, 5600, 32, 32);
  waterGeom.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2c7e9e',
    roughness: 0.22,
    metalness: 0.30,
    flatShading: true,
  });
  const waterMesh = new THREE.Mesh(waterGeom, waterMat);
  waterMesh.position.set(-620, 0.0, 420);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  return {
    group,
    gpOnlyGroup,
    gantryLights,
    waterMesh,
    setFreeRoam(isFree) {
      gpOnlyGroup.visible = !isFree;
    },
    setGantryLights(state) {
      const colors = {
        off: ['#2d2927', '#2d2927', '#2d2927'],
        r1: ['#ff2e24', '#2d2927', '#2d2927'],
        r2: ['#ff2e24', '#ff2e24', '#2d2927'],
        r3: ['#ff2e24', '#ff2e24', '#ff2e24'],
        go: ['#22e564', '#22e564', '#22e564'],
      }[state] || ['#2d2927', '#2d2927', '#2d2927'];
      gantryLights.forEach((m, idx) => m.color.set(colors[idx]));
    },
  };
}
