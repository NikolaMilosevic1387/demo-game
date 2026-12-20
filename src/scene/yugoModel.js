import * as THREE from 'three';
import { clamp } from '../utils/geo.js';

export const YUGO_PAINTS = [
  { id: 'crvena',  name: 'MARS RED',    hex: '#e02924', stripe: '#f4f0e6', num: '45' },
  { id: 'zuta',    name: 'SAFARI YLW',  hex: '#f0be24', stripe: '#181716', num: '45' },
  { id: 'plava',   name: 'ADRIATIC',    hex: '#2e86c8', stripe: '#f5c518', num: '45' },
  { id: 'bela',    name: 'ALPINE WHT',  hex: '#f0ede5', stripe: '#d92626', num: '45' },
  { id: 'zelena',  name: 'ZASTAVA GRN', hex: '#2f8252', stripe: '#f4f0e6', num: '45' },
];

// ---------------------------------------------------------------------------
// High-detail procedural CanvasTextures for authentic 1980s Yugo 45 details
// ---------------------------------------------------------------------------

function createPlateTexture(text = 'BG·045-YU') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f6f5f0';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(6, 6, 34, 52);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SRB', 23, 50);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(16, 13, 14, 17);
  ctx.fillStyle = '#121212';
  ctx.font = '900 33px Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 146, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHeadlightTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 80;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 40, 6, 64, 40, 62);
  g.addColorStop(0, '#fffef5');
  g.addColorStop(0.52, '#eae5d8');
  g.addColorStop(1, '#9ba2a8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 80);
  // 1980s fluted glass lens ridges
  ctx.strokeStyle = 'rgba(255,255,255,0.48)';
  ctx.lineWidth = 2;
  for (let x = 8; x < 128; x += 10) {
    ctx.beginPath();
    ctx.moveTo(x, 4);
    ctx.lineTo(x, 76);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(20,20,20,0.5)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 76);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGrilleTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 80;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#151413';
  ctx.fillRect(0, 0, 256, 80);
  for (let y = 10; y < 74; y += 11) {
    ctx.fillStyle = '#2e2c2a';
    ctx.fillRect(6, y, 244, 5);
    ctx.fillStyle = '#4e4b46';
    ctx.fillRect(6, y, 244, 1.5);
  }
  ctx.fillStyle = '#201f1e';
  for (let x = 28; x < 240; x += 28) {
    ctx.fillRect(x, 6, 3, 68);
  }
  // Classic centered YUGO emblem badge
  ctx.fillStyle = '#111111';
  ctx.fillRect(90, 22, 76, 34);
  ctx.strokeStyle = '#dce0e5';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(91, 23, 74, 32);
  ctx.fillStyle = '#e6332a';
  ctx.fillRect(94, 26, 13, 26);
  ctx.fillStyle = '#f5f3ed';
  ctx.font = '900 18px Impact, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('YUGO', 112, 40);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowGlassTexture({ defroster = false, sunStrip = false, headrests = false } = {}) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');

  // Glossy 1980s automotive sky-reflective glass gradient
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#6a8da8');
  g.addColorStop(0.45, '#425d74');
  g.addColorStop(1, '#243544');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);

  if (sunStrip) {
    ctx.fillStyle = 'rgba(14, 24, 34, 0.42)';
    ctx.fillRect(0, 0, 256, 18);
  }

  // Subtle silhouetted 1980s headrests + rearview mirror inside the cabin!
  if (headrests) {
    ctx.fillStyle = 'rgba(14, 18, 22, 0.52)';
    // Left & right seat headrests
    ctx.fillRect(54, 62, 42, 46);
    ctx.fillRect(160, 62, 42, 46);
    // Interior rearview mirror
    ctx.fillRect(108, 22, 40, 11);
  }

  // Crisp comic-stylized diagonal window reflection stripes
  ctx.fillStyle = 'rgba(255, 252, 244, 0.17)';
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.lineTo(94, 0);
  ctx.lineTo(54, 128);
  ctx.lineTo(14, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 252, 244, 0.11)';
  ctx.beginPath();
  ctx.moveTo(108, 0);
  ctx.lineTo(126, 0);
  ctx.lineTo(86, 128);
  ctx.lineTo(72, 128);
  ctx.closePath();
  ctx.fill();

  // Authentic Yugo horizontal amber-brown rear defroster heater wires!
  if (defroster) {
    ctx.strokeStyle = 'rgba(220, 138, 72, 0.48)';
    ctx.lineWidth = 1.6;
    for (let y = 26; y <= 104; y += 11) {
      ctx.beginPath();
      ctx.moveTo(18, y);
      ctx.lineTo(238, y);
      ctx.stroke();
    }
  }

  // Crisp 1980s black rubber weatherstrip gasket border around glass
  ctx.strokeStyle = '#171615';
  ctx.lineWidth = 11;
  ctx.strokeRect(4, 4, 248, 120);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWheelRimTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1e1d1c';
  ctx.fillRect(0, 0, 128, 128);
  // Classic 13" stamped silver steel Yugo wheel dish!
  ctx.fillStyle = '#d2d7dc';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8b9298';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 44, 0, Math.PI * 2);
  ctx.stroke();
  // 8 authentic oval radial cooling slots
  ctx.fillStyle = '#202020';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(64 + Math.cos(a) * 32, 64 + Math.sin(a) * 32);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Black Zastava center hub cap + 4 lug bolts + red center emblem
  ctx.fillStyle = '#222120';
  ctx.beginPath();
  ctx.arc(64, 64, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b4bac0';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * 19, 64 + Math.sin(a) * 19, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#e6332a';
  ctx.beginPath();
  ctx.arc(64, 64, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBadgeTexture(text, redAccent = false) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 44;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#181716';
  ctx.fillRect(0, 0, 192, 44);
  ctx.strokeStyle = '#b8bcc0';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 188, 40);
  if (redAccent) {
    ctx.fillStyle = '#e6332a';
    ctx.fillRect(6, 6, 14, 32);
  }
  ctx.fillStyle = '#f0f2f4';
  ctx.font = '900 26px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, redAccent ? 106 : 96, 23);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDoorRoundelTexture(num = '45') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.fillStyle = '#f5f2ea';
  ctx.beginPath();
  ctx.arc(64, 64, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#181716';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = '#181716';
  ctx.font = '900 62px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(num, 64, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTaxiSignTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5c518';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#141312' : '#f5c518';
    ctx.fillRect(8 + i * 20, 70, 20, 18);
  }
  ctx.fillStyle = '#141312';
  ctx.font = '900 50px Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TAXI BG', 128, 39);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlobShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 16, 64, 64, 60);
  g.addColorStop(0, 'rgba(10, 9, 8, 0.68)');
  g.addColorStop(0.6, 'rgba(10, 9, 8, 0.34)');
  g.addColorStop(1, 'rgba(10, 9, 8, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function createHeadlightPoolTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  // Soft twin feathered elliptical headlight pools that reach ZERO alpha well before canvas edges!
  for (const cx of [92, 164]) {
    ctx.save();
    ctx.translate(cx, 152);
    ctx.scale(0.68, 1.0);
    const g = ctx.createRadialGradient(0, 55, 6, 0, 10, 102);
    g.addColorStop(0.0, 'rgba(255, 240, 185, 0.55)');
    g.addColorStop(0.45, 'rgba(255, 224, 145, 0.22)');
    g.addColorStop(0.82, 'rgba(255, 210, 125, 0.04)');
    g.addColorStop(1.0, 'rgba(255, 210, 125, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 10, 102, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Watertight lofted hull generator with verified outward normals.
 * Ring order: CW from +Z (right-bottom -> right-top -> left-top -> left-bottom).
 */
function buildLoftedHull(stations) {
  const verts = [];
  const pushTri = (a, b, c) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  const rings = stations.map((st) => st.pts.map(([x, y]) => [x, y, st.z]));
  const M = rings[0].length;

  for (let s = 0; s < rings.length - 1; s++) {
    const r0 = rings[s];
    const r1 = rings[s + 1];
    for (let i = 0; i < M; i++) {
      const j = (i + 1) % M;
      pushTri(r0[i], r1[i], r0[j]);
      pushTri(r0[j], r1[i], r1[j]);
    }
  }

  // Rear cap (-Z)
  const rear = rings[0];
  const rCenter = [0, rear.reduce((acc, p) => acc + p[1], 0) / M, stations[0].z];
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    pushTri(rCenter, rear[i], rear[j]);
  }

  // Front cap (+Z)
  const front = rings[rings.length - 1];
  const fCenter = [0, front.reduce((acc, p) => acc + p[1], 0) / M, stations[stations.length - 1].z];
  for (let i = 0; i < M; i++) {
    const j = (i + 1) % M;
    pushTri(fCenter, front[j], front[i]);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  return g;
}

// 6-point crisp automotive lower body section (STRICTLY flat top across [-wTop..+wTop] -> ZERO hood stripe z-clip!)
function makeLowerSection(z, wBot, yBot, wBelt, yBelt, wTop, yTop) {
  return {
    z,
    pts: [
      [-wBot,  yBot],
      [-wBelt, yBelt],
      [-wTop,  yTop],
      [ wTop,  yTop],
      [ wBelt, yBelt],
      [ wBot,  yBot],
    ],
  };
}

// 4-point STRICTLY PLANAR trapezoid cabin section -> ZERO mid-side bulge, ZERO windshield/rear-glass poke-through!
function makeCabinSection(z, wBot, yBot, wTop, yTop) {
  return {
    z,
    pts: [
      [-wBot, yBot],
      [-wTop, yTop],
      [ wTop, yTop],
      [ wBot, yBot],
    ],
  };
}

/**
 * Helper: clean flat quad with exact outward normals.
 */
function makeQuad(pBL, pBR, pTR, pTL, mat) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array([
    ...pBL, ...pBR, ...pTR,
    ...pBL, ...pTR, ...pTL,
  ]);
  const uvs = new Float32Array([
    0, 0, 1, 0, 1, 1,
    0, 0, 1, 1, 0, 1,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

/**
 * Precision-crafted, zero-bug 1980s Yugo 45 (Zastava Koral) stylized for YUGO RUN: BEOGRAD.
 */
export function createYugo45({ isGhost = false } = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const paintMat = new THREE.MeshStandardMaterial({
    color: YUGO_PAINTS[0].hex,
    flatShading: true,
    roughness: 0.36,
    metalness: 0.16,
    transparent: isGhost,
    opacity: isGhost ? 0.36 : 1.0,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: '#1e1d1c',
    flatShading: true,
    roughness: 0.85,
    metalness: 0.06,
    transparent: isGhost,
    opacity: isGhost ? 0.32 : 1.0,
  });

  const darkUnderMat = new THREE.MeshStandardMaterial({
    color: '#151414',
    flatShading: true,
    roughness: 0.92,
    transparent: isGhost,
    opacity: isGhost ? 0.25 : 1.0,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: '#d8dee4',
    flatShading: true,
    roughness: 0.22,
    metalness: 0.78,
    transparent: isGhost,
    opacity: isGhost ? 0.3 : 1.0,
  });

  const stripeMat = new THREE.MeshStandardMaterial({
    color: YUGO_PAINTS[0].stripe,
    flatShading: true,
    roughness: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    transparent: isGhost,
    opacity: isGhost ? 0.3 : 1.0,
  });

  // =========================================================================
  // 1. LOFTED LOWER BODY SHELL (Strictly flat hood top -> ZERO stripe clipping!)
  // =========================================================================
  const lowerHullGeom = buildLoftedHull([
    makeLowerSection(-1.78, 0.72, 0.44, 0.80, 0.74, 0.77, 0.92),
    makeLowerSection(-1.42, 0.79, 0.39, 0.86, 0.74, 0.81, 0.935),
    makeLowerSection(-0.60, 0.80, 0.38, 0.86, 0.74, 0.81, 0.94),
    makeLowerSection( 0.78, 0.80, 0.38, 0.86, 0.74, 0.81, 0.935),
    makeLowerSection( 1.76, 0.71, 0.43, 0.79, 0.69, 0.75, 0.835),
  ]);
  const lowerHull = new THREE.Mesh(lowerHullGeom, paintMat);
  lowerHull.castShadow = !isGhost;
  lowerHull.receiveShadow = !isGhost;
  bodyPivot.add(lowerHull);

  // =========================================================================
  // 2. STRICTLY PLANAR TRAPEZOID GREENHOUSE CABIN (Real Tumblehome, ZERO Bleed!)
  //    - Rear hatch plane: (-1.64, y=0.96, w=0.77) -> (-1.04, y=1.46, w=0.63)
  //    - Side planes:      (w=0.80 at y=0.92)      -> (w=0.63 at y=1.46)
  //    - Windshield plane: (+0.32, y=1.46, w=0.63) -> (+0.80, y=0.95, w=0.77)
  // =========================================================================
  const cabinGeom = buildLoftedHull([
    makeCabinSection(-1.64, 0.79, 0.92, 0.77, 0.96),
    makeCabinSection(-1.04, 0.80, 0.92, 0.63, 1.46),
    makeCabinSection( 0.32, 0.80, 0.92, 0.63, 1.46),
    makeCabinSection( 0.80, 0.79, 0.92, 0.77, 0.95),
  ]);
  const cabinMesh = new THREE.Mesh(cabinGeom, paintMat);
  cabinMesh.castShadow = !isGhost;
  cabinMesh.receiveShadow = !isGhost;
  bodyPivot.add(cabinMesh);

  // Authentic 1980s thin black roof drip-rail gutters along roof edges
  for (const side of [-1, 1]) {
    const gutter = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 1.40), trimMat);
    gutter.position.set(side * 0.64, 1.465, -0.36);
    bodyPivot.add(gutter);
  }

  // Dark underbody chassis pan + rear muffler + slanted chrome tailpipe
  const underPan = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 3.10), darkUnderMat);
  underPan.position.set(0, 0.36, 0);
  bodyPivot.add(underPan);

  const muffler = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.54, 8), darkUnderMat);
  muffler.rotation.z = Math.PI / 2;
  muffler.position.set(-0.34, 0.32, -1.56);
  bodyPivot.add(muffler);

  const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.38, 8), chromeMat);
  exhaustPipe.rotation.x = Math.PI / 2;
  exhaustPipe.position.set(-0.48, 0.31, -1.78);
  bodyPivot.add(exhaustPipe);

  // Wheel-Well Cavities + Clean 3-Piece Trapezoidal 1980s Wheel Arch Flares + Rear Mudflaps!
  const wheelCoords = [
    { x:  0.80, z:  1.12, front: true },
    { x: -0.80, z:  1.12, front: true },
    { x:  0.80, z: -1.12, front: false },
    { x: -0.80, z: -1.12, front: false },
  ];
  for (const wc of wheelCoords) {
    const sgn = Math.sign(wc.x);
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.24, 14), darkUnderMat);
    well.rotation.z = Math.PI / 2;
    well.position.set(sgn * 0.72, 0.36, wc.z);
    bodyPivot.add(well);

    // 3-segment trapezoidal black wheel-arch flare (front leg, top brow, rear leg)
    const archGroup = new THREE.Group();
    archGroup.position.set(sgn * 0.845, 0.34, wc.z);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.05, 0.44), trimMat);
    brow.position.set(0, 0.36, 0);
    const legF = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.32, 0.05), trimMat);
    legF.position.set(0, 0.22, 0.31);
    legF.rotation.x = -0.56;
    const legR = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.32, 0.05), trimMat);
    legR.position.set(0, 0.22, -0.31);
    legR.rotation.x = 0.56;
    archGroup.add(brow, legF, legR);
    bodyPivot.add(archGroup);

    if (!wc.front) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.23, 0.035), trimMat);
      flap.position.set(sgn * 0.76, 0.26, wc.z - 0.36);
      flap.rotation.x = 0.14;
      bodyPivot.add(flap);
    }
  }

  // =========================================================================
  // 3. RAZOR-CLEAN FLUSH WINDOWS (Strictly +16mm outside planar cabin faces!)
  // =========================================================================
  const frontGlassMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createWindowGlassTexture({ sunStrip: true, headrests: true }),
    color: isGhost ? '#4b6880' : '#ffffff',
    roughness: 0.14,
    metalness: 0.32,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const rearGlassMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createWindowGlassTexture({ defroster: true, headrests: true }),
    color: isGhost ? '#4b6880' : '#ffffff',
    roughness: 0.14,
    metalness: 0.32,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  const sideGlassMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createWindowGlassTexture({}),
    color: isGhost ? '#4b6880' : '#ffffff',
    roughness: 0.16,
    metalness: 0.32,
    transparent: isGhost,
    opacity: isGhost ? 0.32 : 1.0,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });

  // Exact windshield surface: z(t)=0.32+0.48t, y(t)=1.46-0.51t; outward normal=(0, 0.685, 0.728)
  // Offset +0.018m outward along normal -> (+0.0123 in Y, +0.0131 in Z): 0% bleed mathematically guaranteed!
  const wsT0 = 0.07; // top near roof
  const wsT1 = 0.91; // bottom near cowl
  const wsTopY = 1.46 - 0.51 * wsT0 + 0.014;
  const wsTopZ = 0.32 + 0.48 * wsT0 + 0.015;
  const wsBotY = 1.46 - 0.51 * wsT1 + 0.014;
  const wsBotZ = 0.32 + 0.48 * wsT1 + 0.015;
  bodyPivot.add(
    makeQuad(
      [-0.65, wsBotY, wsBotZ],
      [ 0.65, wsBotY, wsBotZ],
      [ 0.54, wsTopY, wsTopZ],
      [-0.54, wsTopY, wsTopZ],
      frontGlassMat
    )
  );

  // Exact rear hatch surface: z(t)=-1.64+0.60t, y(t)=0.96+0.50t; outward normal=(0, 0.768, -0.640)
  // Offset +0.018m outward along normal -> (+0.014 in Y, -0.012 in Z): 0% bleed mathematically guaranteed!
  const rwT0 = 0.11; // bottom near hatch sill
  const rwT1 = 0.92; // top near roof
  const rwBotY = 0.96 + 0.50 * rwT0 + 0.015;
  const rwBotZ = -1.64 + 0.60 * rwT0 - 0.013;
  const rwTopY = 0.96 + 0.50 * rwT1 + 0.015;
  const rwTopZ = -1.64 + 0.60 * rwT1 - 0.013;
  bodyPivot.add(
    makeQuad(
      [ 0.62, rwBotY, rwBotZ],
      [-0.62, rwBotY, rwBotZ],
      [-0.52, rwTopY, rwTopZ],
      [ 0.52, rwTopY, rwTopZ],
      rearGlassMat
    )
  );

  // Authentic black plastic cowl fresh-air intake grille right below windshield + twin wipers!
  const cowlVent = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.04, 0.13), trimMat);
  cowlVent.position.set(0, 0.955, 0.86);
  cowlVent.rotation.x = 0.12;
  bodyPivot.add(cowlVent);

  for (const wx of [-0.26, 0.26]) {
    const fWiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.022), trimMat);
    fWiper.position.set(wx, wsBotY + 0.025, wsBotZ + 0.02);
    fWiper.rotation.z = 0.07;
    bodyPivot.add(fWiper);
  }

  // Rear hatch wiper neatly seated on the bottom gasket of the rear window
  const rwBase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.035, 6), trimMat);
  rwBase.rotation.x = Math.PI / 2;
  rwBase.position.set(0.0, rwBotY + 0.02, rwBotZ - 0.015);
  bodyPivot.add(rwBase);
  const rwArm = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.022, 0.022), trimMat);
  rwArm.position.set(0.18, rwBotY + 0.055, rwBotZ + 0.025);
  rwArm.rotation.z = 0.14;
  bodyPivot.add(rwArm);

  // Exact planar side cabin wall: x_surf(y) = 0.80 - 0.17 * ((y - 0.92) / 0.54)
  // Place side glass strictly +0.018m outward along X -> ZERO red horizontal bar bleed!
  const sideXAt = (y) => 0.80 - 0.17 * ((y - 0.92) / 0.54) + 0.018;
  const syB = 0.975;
  const syT = 1.415;
  const sxB = sideXAt(syB);
  const sxT = sideXAt(syT);

  for (const side of [-1, 1]) {
    const xb = side * sxB;
    const xt = side * sxT;

    // Front door window (cleanly angled parallel to A-pillar!)
    const fPts = side > 0
      ? [[xb, syB, 0.62], [xb, syB, -0.22], [xt, syT, -0.22], [xt, syT, 0.29]]
      : [[xb, syB, -0.22], [xb, syB, 0.62], [xt, syT, 0.29], [xt, syT, -0.22]];
    bodyPivot.add(makeQuad(fPts[0], fPts[1], fPts[2], fPts[3], sideGlassMat));

    // Rear quarter window (ending cleanly before the iconic broad painted Yugo C-pillar!)
    const rPts = side > 0
      ? [[xb, syB, -0.32], [xb, syB, -1.04], [xt, syT, -0.96], [xt, syT, -0.32]]
      : [[xb, syB, -1.04], [xb, syB, -0.32], [xt, syT, -0.32], [xt, syT, -0.96]];
    bodyPivot.add(makeQuad(rPts[0], rPts[1], rPts[2], rPts[3], sideGlassMat));

    // Sleek flush triple C-pillar air-extractor louver slats (tilted exactly to tumblehome 0.305 rad!)
    const cAngle = Math.atan2(0.17, 0.54);
    for (let lv = 0; lv < 3; lv++) {
      const ly = 1.07 + lv * 0.068;
      const lx = side * (sideXAt(ly) - 0.004);
      const lz = -1.24 + lv * 0.045;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.17), trimMat);
      slat.position.set(lx, ly, lz);
      slat.rotation.z = side * cAngle;
      bodyPivot.add(slat);
    }

    // Crisp bottom window weatherstrip trim
    const sill = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.03, 1.72), trimMat);
    sill.position.set(side * (sxB - 0.005), 0.96, -0.21);
    bodyPivot.add(sill);

    // Horizontal black protective side rub-strip molding along doors
    const rubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.072, 1.56), trimMat);
    rubStrip.position.set(side * 0.855, 0.63, -0.02);
    bodyPivot.add(rubStrip);

    // Small orange rectangular Yugo front fender side-repeater blinker
    const sideRep = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.044, 0.09),
      new THREE.MeshStandardMaterial({ color: '#ff8c14', emissive: '#ff6a00', emissiveIntensity: 0.25 })
    );
    sideRep.position.set(side * 0.85, 0.72, 0.78);
    bodyPivot.add(sideRep);

    // Recessed black door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.044, 0.16), trimMat);
    handle.position.set(side * 0.85, 0.84, -0.18);
    bodyPivot.add(handle);

    // Classic 1980s rectangular black side mirror on angled stalk
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.038, 0.048), trimMat);
    stalk.position.set(side * 0.84, 0.97, 0.50);
    bodyPivot.add(stalk);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.10, 0.078), trimMat);
    mirror.position.set(side * 0.94, 1.00, 0.49);
    bodyPivot.add(mirror);
  }

  // =========================================================================
  // 4. AUTHENTIC FRONT FASCIA (+Z): Slatted Grille + Rectangular Headlights + Bumper Signals
  // =========================================================================
  const grilleMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createGrilleTexture(),
    color: isGhost ? '#1e1d1c' : '#ffffff',
    roughness: 0.65,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createHeadlightTexture(),
    color: '#ffffff',
    emissive: '#ffe4a8',
    emissiveIntensity: 0.42,
    roughness: 0.18,
  });

  const amberMat = new THREE.MeshStandardMaterial({
    color: '#ff9618',
    emissive: '#ff7700',
    emissiveIntensity: 0.32,
    roughness: 0.3,
  });

  // Unified dark fascia recess across nose
  const frontBezel = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.25, 0.07), trimMat);
  frontBezel.position.set(0, 0.67, 1.755);
  bodyPivot.add(frontBezel);

  // Slatted black Yugo grille with centered YUGO emblem
  const grilleFace = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.21), grilleMat);
  grilleFace.position.set(0, 0.67, 1.796);
  bodyPivot.add(grilleFace);

  // Flanking large rectangular glass halogen headlights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.20, 0.05), headlightMat);
    hl.position.set(side * 0.585, 0.67, 1.78);
    bodyPivot.add(hl);
  }

  // Sculpted wrap-around 1980s black front bumper with integrated amber/white turn signals!
  const frontBumperMain = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.19), trimMat);
  frontBumperMain.position.set(0, 0.45, 1.83);
  frontBumperMain.castShadow = !isGhost;
  bodyPivot.add(frontBumperMain);

  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.42), trimMat);
    wing.position.set(side * 0.80, 0.45, 1.66);
    bodyPivot.add(wing);

    const bTurn = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.085, 0.05), amberMat);
    bTurn.position.set(side * 0.62, 0.46, 1.915);
    bodyPivot.add(bTurn);
    const bPark = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.085, 0.05),
      new THREE.MeshStandardMaterial({ color: '#f2f0ea', emissive: '#fff4d4', emissiveIntensity: 0.35 })
    );
    bPark.position.set(side * 0.47, 0.46, 1.915);
    bodyPivot.add(bPark);
  }

  // =========================================================================
  // 5. AUTHENTIC REAR FASCIA (-Z): Multi-Chamber Tail Lights, Plate Bay, Badges, Bumper
  // =========================================================================
  const tailRedMat = new THREE.MeshStandardMaterial({
    color: '#d41c1c',
    emissive: '#ff1f1f',
    emissiveIntensity: 0.42,
    roughness: 0.25,
  });
  const reverseMat = new THREE.MeshStandardMaterial({
    color: '#f0eee8',
    emissive: '#ffffff',
    emissiveIntensity: 0.0,
    roughness: 0.25,
  });

  const plateBay = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.23, 0.04), trimMat);
  plateBay.position.set(0, 0.65, -1.785);
  bodyPivot.add(plateBay);

  const lockBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 8), chromeMat);
  lockBtn.rotation.x = Math.PI / 2;
  lockBtn.position.set(0, 0.83, -1.79);
  bodyPivot.add(lockBtn);

  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.19, 0.06), trimMat);
    bezel.position.set(side * 0.56, 0.67, -1.78);
    bodyPivot.add(bezel);

    // Authentic Yugo 45 order: Inner = White Reverse, Middle = Red Brake/Tail, Outer = Amber Turn
    const lRev = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.145, 0.04), reverseMat);
    lRev.position.set(side * 0.39, 0.67, -1.805);
    bodyPivot.add(lRev);

    const lRed = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.145, 0.04), tailRedMat);
    lRed.position.set(side * 0.55, 0.67, -1.805);
    bodyPivot.add(lRed);

    const lAmb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.145, 0.04), amberMat);
    lAmb.position.set(side * 0.72, 0.67, -1.805);
    bodyPivot.add(lAmb);
  }

  const rearBumperMain = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.19), trimMat);
  rearBumperMain.position.set(0, 0.46, -1.84);
  rearBumperMain.castShadow = !isGhost;
  bodyPivot.add(rearBumperMain);

  for (const side of [-1, 1]) {
    const rWing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.42), trimMat);
    rWing.position.set(side * 0.80, 0.46, -1.67);
    bodyPivot.add(rWing);
  }

  if (!isGhost) {
    const plateTex = createPlateTexture('BG·045-YU');
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.48 });

    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), plateMat);
    rearPlate.position.set(0, 0.65, -1.812);
    rearPlate.rotation.y = Math.PI;
    bodyPivot.add(rearPlate);

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.13), plateMat);
    frontPlate.position.set(0, 0.34, 1.90);
    bodyPivot.add(frontPlate);

    // Authentic ZASTAVA (left = +X) & YUGO 45 (right = -X) tailgate badges
    const zastavaBadge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.075),
      new THREE.MeshStandardMaterial({ map: createBadgeTexture('ZASTAVA', false), roughness: 0.45 })
    );
    zastavaBadge.position.set(0.54, 0.84, -1.788);
    zastavaBadge.rotation.y = Math.PI;
    bodyPivot.add(zastavaBadge);

    const yugo45Badge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.075),
      new THREE.MeshStandardMaterial({ map: createBadgeTexture('YUGO 45', true), roughness: 0.45 })
    );
    yugo45Badge.position.set(-0.54, 0.84, -1.788);
    yugo45Badge.rotation.y = Math.PI;
    bodyPivot.add(yugo45Badge);

    // Crisp centered rally stripe strictly +12mm above the strictly flat hood & roof -> ZERO poke-through!
    // Hood runs linearly from (z=0.78, y=0.935) to (z=1.76, y=0.835)
    const hoodY = (z) => 0.935 + (0.835 - 0.935) * ((z - 0.78) / (1.76 - 0.78)) + 0.012;
    bodyPivot.add(
      makeQuad(
        [ 0.13, hoodY(0.92), 0.92],
        [-0.13, hoodY(0.92), 0.92],
        [-0.13, hoodY(1.74), 1.74],
        [ 0.13, hoodY(1.74), 1.74],
        stripeMat
      )
    );

    // Roof is strictly flat at y=1.46 from z=-1.04 to z=+0.32
    bodyPivot.add(
      makeQuad(
        [ 0.13, 1.472, -1.02],
        [-0.13, 1.472, -1.02],
        [-0.13, 1.472,  0.30],
        [ 0.13, 1.472,  0.30],
        stripeMat
      )
    );

    // Flush zero-clip door roundels "45"
    const roundelMat = new THREE.MeshStandardMaterial({
      map: createDoorRoundelTexture('45'),
      transparent: true,
      roughness: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    for (const side of [-1, 1]) {
      const rnd = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), roundelMat);
      rnd.position.set(side * 0.873, 0.64, 0.12);
      rnd.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      bodyPivot.add(rnd);
    }
  }

  // =========================================================================
  // 6. GARAGE ACCESSORIES (Wide-set Rally Fog Lamps leaving YUGO badge 100% clear!)
  // =========================================================================
  const rallyAccGroup = new THREE.Group();
  const fogLensMat = new THREE.MeshStandardMaterial({
    color: '#ffea75',
    emissive: '#ffd22e',
    emissiveIntensity: 0.72,
    roughness: 0.18,
  });
  for (const fx of [-0.36, 0.36]) {
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.07, 0.07), trimMat);
    bracket.position.set(fx, 0.54, 1.88);
    rallyAccGroup.add(bracket);
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.09, 12), trimMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(fx, 0.60, 1.89);
    rallyAccGroup.add(housing);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.025, 12), fogLensMat);
    lens.rotation.x = Math.PI / 2;
    lens.position.set(fx, 0.60, 1.94);
    rallyAccGroup.add(lens);
  }
  const roofLip = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.055, 0.15), trimMat);
  roofLip.position.set(0, 1.48, -1.07);
  roofLip.rotation.x = -0.14;
  rallyAccGroup.add(roofLip);
  bodyPivot.add(rallyAccGroup);

  const taxiAccGroup = new THREE.Group();
  taxiAccGroup.visible = false;
  if (!isGhost) {
    const taxiMat = new THREE.MeshStandardMaterial({
      map: createTaxiSignTexture(),
      emissive: '#f5c518',
      emissiveIntensity: 0.28,
      roughness: 0.38,
    });
    const taxiBox = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.24), taxiMat);
    taxiBox.position.set(0, 1.57, -0.22);
    taxiAccGroup.add(taxiBox);
  }
  bodyPivot.add(taxiAccGroup);

  // =========================================================================
  // 7. ANIMATED EXHAUST BACKFIRE FLAME
  // =========================================================================
  const flameGroup = new THREE.Group();
  flameGroup.position.set(-0.48, 0.31, -2.0);
  flameGroup.visible = false;
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.13, 0.62, 6),
    new THREE.MeshBasicMaterial({ color: '#ff5d1a', transparent: true, opacity: 0.92 })
  );
  flameOuter.rotation.x = -Math.PI / 2;
  flameOuter.position.z = -0.26;
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.075, 0.40, 5),
    new THREE.MeshBasicMaterial({ color: '#ffe066', transparent: true, opacity: 0.95 })
  );
  flameInner.rotation.x = -Math.PI / 2;
  flameInner.position.z = -0.16;
  flameGroup.add(flameOuter, flameInner);
  bodyPivot.add(flameGroup);

  // =========================================================================
  // 8. 4 DETAILED 13" YUGO STAMPED STEEL WHEELS
  // =========================================================================
  const tireMat = new THREE.MeshStandardMaterial({
    color: '#1f1e1d',
    flatShading: true,
    roughness: 0.9,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    map: isGhost ? null : createWheelRimTexture(),
    color: isGhost ? '#cfd4d8' : '#ffffff',
    roughness: 0.45,
    metalness: 0.38,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1.0,
  });

  const tireGeom = new THREE.CylinderGeometry(0.33, 0.33, 0.26, 16);
  tireGeom.rotateZ(Math.PI / 2);
  const rimDiscGeom = new THREE.CircleGeometry(0.27, 16);

  const wheels = [];
  for (const wc of wheelCoords) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wc.x, 0.33, wc.z);

    const spinGroup = new THREE.Group();
    const tireMesh = new THREE.Mesh(tireGeom, tireMat);
    tireMesh.castShadow = !isGhost;
    spinGroup.add(tireMesh);

    const sgn = Math.sign(wc.x);
    const rimFace = new THREE.Mesh(rimDiscGeom, rimMat);
    rimFace.position.x = sgn * 0.134;
    rimFace.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
    spinGroup.add(rimFace);

    steerPivot.add(spinGroup);
    root.add(steerPivot);
    wheels.push({ steerPivot, spinMesh: spinGroup, front: wc.front });
  }

  // =========================================================================
  // 9. GROUNDED CONTACT SHADOW & FEATHERED DUSK HEADLIGHT GROUND POOL
  // =========================================================================
  if (!isGhost) {
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.45, 4.45),
      new THREE.MeshBasicMaterial({
        map: createBlobShadowTexture(),
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.06, 0);
    root.add(shadowPlane);
  }

  const beamGroup = new THREE.Group();
  beamGroup.visible = false;
  if (!isGhost) {
    const poolMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.5, 19.0),
      new THREE.MeshBasicMaterial({
        map: createHeadlightPoolTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        polygonOffset: true,
        polygonOffsetFactor: -3,
      })
    );
    poolMesh.rotation.x = -Math.PI / 2;
    poolMesh.position.set(0, 0.09, 10.6);
    beamGroup.add(poolMesh);

    const headPointLight = new THREE.PointLight('#ffdca0', 22, 28, 1.6);
    headPointLight.position.set(0, 1.35, 3.8);
    beamGroup.add(headPointLight);
    root.add(beamGroup);
  }

  let backfireTimer = 0;
  let beatSpringPos = 0;
  let beatSpringVel = 0;
  let lastBeatCount = -1;

  return {
    root,
    bodyPivot,
    setPaint(paintId) {
      const p = YUGO_PAINTS.find((x) => x.id === paintId) || YUGO_PAINTS[0];
      paintMat.color.set(p.hex);
      stripeMat.color.set(p.stripe);
    },
    setRoofMode(mode) {
      rallyAccGroup.visible = mode === 'rally';
      taxiAccGroup.visible = mode === 'taxi';
    },
    setMood(mood) {
      const isDusk = mood === 'dusk';
      beamGroup.visible = isDusk;
      headlightMat.emissiveIntensity = isDusk ? 1.85 : 0.42;
    },
    triggerBackfire(strength = 1) {
      backfireTimer = 0.16 + strength * 0.08;
    },
    updateVisuals(state, dt, timeSec, beat = null) {
      const wheelRotDelta = (state.forwardSpeed / 0.33) * dt;
      for (const w of wheels) {
        w.spinMesh.rotation.x += wheelRotDelta;
        if (w.front) {
          w.steerPivot.rotation.y = -state.steerAngle * 0.82;
        }
      }

      const isOffroad = state.surface === 'dirt';
      const chatter = isOffroad && state.speed > 5
        ? Math.sin(timeSec * 16) * 0.008 * clamp(state.speed / 24, 0, 1)
        : 0;

      // Pothole suspension bounce decay!
      if (state.potholeJolt > 0) {
        state.potholeJolt = Math.max(0, state.potholeJolt - dt * 5.2);
      }
      const potholeLift = state.potholeJolt ? Math.sin(state.potholeJolt * Math.PI * 2.5) * 0.14 * state.potholeJolt : 0;

      // LIVE MUSIC SQUASH & STRETCH: Yugo body stretches tall & narrow on kick/808 hits, then squashes wide & low on rebound!
      const stepDt = Math.min(dt, 0.05);
      if (beat?.enabled) {
        if (beat.beatCount !== lastBeatCount && beat.beatPulse > 0.5) {
          lastBeatCount = beat.beatCount;
          const strength = beat.isCerak ? 1.0 : 0.84;
          beatSpringVel = Math.min(beatSpringVel + 2.5 * strength, 3.6);
        }
      } else {
        lastBeatCount = beat?.beatCount ?? -1;
      }

      const omega = 19.0;
      const zeta = 0.34;
      const springAcc = -omega * omega * beatSpringPos - 2 * zeta * omega * beatSpringVel;
      beatSpringVel += springAcc * stepDt;
      beatSpringPos += beatSpringVel * stepDt;

      const flux = beat?.enabled ? (beat.bassFlux || 0) : 0;
      const stretch = clamp(beatSpringPos + flux * (beat?.isCerak ? 0.055 : 0.04), -0.11, 0.17);
      const scaleY = 1 + stretch;
      const scaleX = 1 - stretch * 0.52;
      const scaleZ = 1 - stretch * 0.36;
      const beatLift = Math.max(0, stretch) * 0.42;

      bodyPivot.position.y = chatter + potholeLift + beatLift;
      bodyPivot.scale.set(scaleX, scaleY, scaleZ);
      bodyPivot.rotation.x = clamp(state.pitch - stretch * 0.16, -0.11, 0.11);
      bodyPivot.rotation.z = clamp(state.roll, -0.16, 0.16);

      tailRedMat.emissiveIntensity = state.braking ? 2.2 : 0.42;
      reverseMat.emissiveIntensity = state.reversing ? 1.6 : 0.0;

      if (backfireTimer > 0) {
        backfireTimer -= dt;
        flameGroup.visible = true;
        const t = clamp(backfireTimer / 0.22, 0, 1);
        const jitter = 0.8 + Math.random() * 0.45;
        flameGroup.scale.set(0.75 + t * 0.5, 0.75 + t * 0.5, (0.55 + t * 1.1) * jitter);
        flameGroup.rotation.z += dt * 28;
      } else {
        flameGroup.visible = false;
      }
    },
  };
}

/**
 * High-Performance Instanced Low-Poly Drift Smoke & Tire Skidmark Manager:
 * - Single InstancedMesh for ALL 44 painted comic smoke puffs (1 draw call, zero alpha overdraw!)
 * - Single InstancedMesh for ALL 240 tire skidmarks (1 draw call!)
 */
export function createYugoVFX(scene) {
  const SMOKE_COUNT = 44;
  const smokeGeom = new THREE.IcosahedronGeometry(0.42, 0);
  const smokeMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    flatShading: true,
    roughness: 0.95,
    metalness: 0.0,
  });
  const smokeInst = new THREE.InstancedMesh(smokeGeom, smokeMat, SMOKE_COUNT);
  smokeInst.frustumCulled = false;
  const zeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
  const smokePool = [];
  const cWhite = new THREE.Color('#ece8df');
  for (let i = 0; i < SMOKE_COUNT; i++) {
    smokeInst.setMatrixAt(i, zeroMat);
    smokeInst.setColorAt(i, cWhite);
    smokePool.push({
      life: 0, maxLife: 0.55, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, spin: 0, baseScale: 1,
    });
  }
  smokeInst.instanceMatrix.needsUpdate = true;
  if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  scene.add(smokeInst);

  let smokeIdx = 0;
  let smokeEmitAccum = 0;

  const SKID_COUNT = 240;
  const skidGeom = new THREE.PlaneGeometry(0.26, 1.0);
  skidGeom.rotateX(-Math.PI / 2);
  const skidMat = new THREE.MeshBasicMaterial({
    color: '#1b1a18',
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const skidInst = new THREE.InstancedMesh(skidGeom, skidMat, SKID_COUNT);
  skidInst.frustumCulled = false;
  for (let i = 0; i < SKID_COUNT; i++) skidInst.setMatrixAt(i, zeroMat);
  skidInst.instanceMatrix.needsUpdate = true;
  scene.add(skidInst);

  let skidIdx = 0;
  let lastRearL = null;
  let lastRearR = null;
  const dummy = new THREE.Object3D();
  const tmpCol = new THREE.Color();

  function spawnSmoke(x, y, z, colorHex, intensity) {
    const p = smokePool[smokeIdx];
    const idx = smokeIdx;
    smokeIdx = (smokeIdx + 1) % SMOKE_COUNT;
    p.life = 0.001;
    p.maxLife = 0.36 + Math.random() * 0.24;
    p.baseScale = 0.30 + intensity * 0.34;
    p.x = x;
    p.y = y + 0.18;
    p.z = z;
    p.vx = (Math.random() - 0.5) * 1.4;
    p.vy = 0.85 + Math.random() * 0.85;
    p.vz = (Math.random() - 0.5) * 1.4;
    p.rx = Math.random() * 6;
    p.ry = Math.random() * 6;
    p.spin = (Math.random() - 0.5) * 5;
    tmpCol.set(colorHex);
    smokeInst.setColorAt(idx, tmpCol);
    if (smokeInst.instanceColor) smokeInst.instanceColor.needsUpdate = true;
  }

  function addSkidQuad(x0, y0, z0, x1, y1, z1) {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.25 || len > 5.0) return;
    dummy.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 + 0.055, (z0 + z1) * 0.5);
    dummy.rotation.set(0, Math.atan2(dx, dz), 0);
    dummy.scale.set(1, 1, len + 0.08);
    dummy.updateMatrix();
    skidInst.setMatrixAt(skidIdx, dummy.matrix);
    skidIdx = (skidIdx + 1) % SKID_COUNT;
    skidInst.instanceMatrix.needsUpdate = true;
  }

  return {
    reset() {
      lastRearL = null;
      lastRearR = null;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        smokePool[i].life = 0;
        smokeInst.setMatrixAt(i, zeroMat);
      }
      smokeInst.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < SKID_COUNT; i++) skidInst.setMatrixAt(i, zeroMat);
      skidInst.instanceMatrix.needsUpdate = true;
    },
    update(state, dt) {
      const sinY = Math.sin(state.yaw);
      const cosY = Math.cos(state.yaw);
      const rx = -cosY;
      const rz = sinY;

      const rearCenterX = state.x - sinY * 1.12;
      const rearCenterZ = state.z - cosY * 1.12;
      const rLx = rearCenterX - rx * 0.80;
      const rLz = rearCenterZ - rz * 0.80;
      const rRx = rearCenterX + rx * 0.80;
      const rRz = rearCenterZ + rz * 0.80;

      const slipping = (state.driftIntensity > 0.22 || state.handbrake || state.wheelspin > 0.35) && state.speed > 5.0;
      const offroadDust = state.surface === 'dirt' && state.speed > 6.5;
      const kaldrmaDust = state.surface === 'kaldrma' && state.speed > 15;

      if (slipping || offroadDust || kaldrmaDust) {
        const rate = offroadDust ? 20 + state.driftIntensity * 16 : slipping ? 22 + state.driftIntensity * 22 : 12;
        smokeEmitAccum += dt * rate;
        const puffColor = state.surface === 'dirt'
          ? '#b58454'
          : state.surface === 'kaldrma'
          ? '#cbb292'
          : '#ece8e0';
        while (smokeEmitAccum >= 1) {
          smokeEmitAccum -= 1;
          const useLeft = Math.random() > 0.5;
          spawnSmoke(
            useLeft ? rLx : rRx,
            state.y,
            useLeft ? rLz : rRz,
            puffColor,
            offroadDust ? clamp(0.45 + state.driftIntensity * 0.48, 0.38, 0.92) : slipping ? clamp(state.driftIntensity + 0.3, 0.3, 1.0) : 0.35
          );
        }
      }

      if (slipping) {
        if (lastRearL && lastRearR) {
          addSkidQuad(lastRearL.x, lastRearL.y, lastRearL.z, rLx, state.y, rLz);
          addSkidQuad(lastRearR.x, lastRearR.y, lastRearR.z, rRx, state.y, rRz);
        }
        lastRearL = { x: rLx, y: state.y, z: rLz };
        lastRearR = { x: rRx, y: state.y, z: rRz };
      } else {
        lastRearL = null;
        lastRearR = null;
      }

      let smokeDirty = false;
      for (let i = 0; i < SMOKE_COUNT; i++) {
        const p = smokePool[i];
        if (p.life <= 0) continue;
        smokeDirty = true;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.life = 0;
          smokeInst.setMatrixAt(i, zeroMat);
          continue;
        }
        const t = p.life / p.maxLife;
        p.x += p.vx * dt;
        p.y += p.vy * dt * (1 - t * 0.5);
        p.z += p.vz * dt;
        p.ry += p.spin * dt;
        p.rx += p.spin * 0.6 * dt;
        // Comic puff pops up quickly then shrinks cleanly out of existence (zero alpha overdraw!)
        const envelope = Math.sin(t * Math.PI);
        const sc = p.baseScale * (0.45 + envelope * 1.45);
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        smokeInst.setMatrixAt(i, dummy.matrix);
      }
      if (smokeDirty) smokeInst.instanceMatrix.needsUpdate = true;
    },
  };
}
