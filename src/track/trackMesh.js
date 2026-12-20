import * as THREE from 'three';
import {
  mulberry32,
  colorizeGeometry,
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
} from '../utils/geo.js';

/**
 * Generates crisp RallyRun-style procedural 2D canvas textures for Belgrade's
 * 4 road surfaces (asphalt, tram corridor, steel bridge deck, kaldrma cobblestones).
 */
function createRoadTexture(surfaceType) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(surfaceType.charCodeAt(0) * 997 + 1337);

  if (surfaceType === 'dirt') {
    // Authentic Kosutnjak Forest Off-Road Dirt & Mud Rally Stage!
    ctx.fillStyle = '#856244';
    ctx.fillRect(0, 0, size, size);

    // Rich muddy forest soil mottling & gravel pebbles
    for (let i = 0; i < 1800; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const s = 3 + rng() * 11;
      const tone = i % 3 === 0 ? 'rgba(62,42,24,0.16)' : i % 3 === 1 ? 'rgba(176,136,94,0.18)' : 'rgba(92,70,48,0.14)';
      ctx.fillStyle = tone;
      ctx.fillRect(px, py, s, s * 0.8);
    }

    // Deep compacted muddy twin rally tire ruts down the trail
    ctx.fillStyle = 'rgba(54,36,21,0.34)';
    ctx.fillRect(size * 0.21, 0, size * 0.17, size);
    ctx.fillRect(size * 0.62, 0, size * 0.17, size);

    // Loose gravel stones & fallen leaves scattered across the dirt
    for (let i = 0; i < 240; i++) {
      ctx.fillStyle = i % 2 ? '#b89b7a' : '#4a3520';
      ctx.fillRect(rng() * size, rng() * size, 4 + rng() * 4, 3 + rng() * 4);
    }

    // Lush mossy forest grass encroaching along both dirt edges (NO urban lane stripes!)
    ctx.fillStyle = '#58783f';
    ctx.fillRect(0, 0, 22, size);
    ctx.fillRect(size - 22, 0, 22, size);
    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle = '#6b8e4e';
      ctx.fillRect(16, y, 8 + rng() * 14, 12);
      ctx.fillRect(size - 24 - rng() * 14, y, 12 + rng() * 10, 12);
    }
  } else if (surfaceType === 'kaldrma') {
    // Historic Belgrade granite cobblestones (Kosancicev Venac / Skadarlija)
    ctx.fillStyle = '#5c554c';
    ctx.fillRect(0, 0, size, size);
    const rows = 16;
    const cols = 12;
    const rh = size / rows;
    const cw = size / cols;
    const stonePalette = ['#8f877a', '#7e766b', '#9c9282', '#6f685e', '#a59a89'];
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let c = -1; c <= cols; c++) {
        const x = c * cw + offset + 2;
        const y = r * rh + 2;
        ctx.fillStyle = stonePalette[Math.floor(rng() * stonePalette.length)];
        ctx.fillRect(x, y, cw - 4, rh - 4);
        // Subtle top highlight for stylized facet read
        ctx.fillStyle = 'rgba(255,248,232,0.12)';
        ctx.fillRect(x, y, cw - 4, 3);
      }
    }
    // Edge curb gutters
    ctx.fillStyle = '#dcd5c7';
    ctx.fillRect(0, 0, 16, size);
    ctx.fillRect(size - 16, 0, 16, size);
  } else if (surfaceType === 'bridge') {
    // Brankov Most steel deck asphalt with expansion joints & double yellow centerline
    ctx.fillStyle = '#474c52';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
      ctx.fillRect(rng() * size, rng() * size, 8 + rng() * 20, 4 + rng() * 14);
    }
    // Steel expansion joint strip
    ctx.fillStyle = '#2d3238';
    ctx.fillRect(0, size * 0.48, size, 12);
    ctx.fillStyle = '#737d87';
    ctx.fillRect(0, size * 0.48 + 3, size, 3);

    // Double yellow centerlines
    ctx.fillStyle = '#f5c518';
    ctx.fillRect(size * 0.5 - 10, 0, 6, size);
    ctx.fillRect(size * 0.5 + 4, 0, 6, size);

    // Crisp white edges (pixel-aligned with asphalt & tram edge markings!)
    ctx.fillStyle = '#eceae4';
    ctx.fillRect(16, 0, 10, size);
    ctx.fillRect(size - 26, 0, 10, size);
  } else {
    // Belgrade City Asphalt (clean matte warm slate-grey like RallyRun for crisp contrast!)
    ctx.fillStyle = '#5c5a57';
    ctx.fillRect(0, 0, size, size);

    // Fine aggregate grain specks (no blurry circles)
    for (let i = 0; i < 1600; i++) {
      const px = rng() * size;
      const py = rng() * size;
      const s = 2 + rng() * 5;
      ctx.fillStyle = i % 2 ? 'rgba(255,250,242,0.045)' : 'rgba(20,18,16,0.065)';
      ctx.fillRect(px, py, s, s);
    }

    // Subtle matte tire-wear lane strips
    ctx.fillStyle = 'rgba(28,26,24,0.10)';
    ctx.fillRect(size * 0.22, 0, size * 0.14, size);
    ctx.fillRect(size * 0.64, 0, size * 0.14, size);

    if (surfaceType === 'tram') {
      // Embedded steel tram rails along the right-center corridor (iconic Nemanjina!)
      ctx.fillStyle = '#2d2c2a';
      ctx.fillRect(size * 0.62, 0, 10, size);
      ctx.fillRect(size * 0.78, 0, 10, size);
      ctx.fillStyle = '#b9c0c7';
      ctx.fillRect(size * 0.62 + 3, 0, 4, size);
      ctx.fillRect(size * 0.78 + 3, 0, 4, size);
      // Yellow tram lane divider
      ctx.fillStyle = '#f5c518';
      ctx.fillRect(size * 0.55, 0, 8, size);
    } else {
      // Crisp dashed white boulevard centerline
      ctx.fillStyle = '#eceae4';
      ctx.fillRect(size * 0.5 - 5, size * 0.08, 10, size * 0.36);
      ctx.fillRect(size * 0.5 - 5, size * 0.58, 10, size * 0.36);
    }

    // Road edge lines
    ctx.fillStyle = '#eceae4';
    ctx.fillRect(16, 0, 10, size);
    ctx.fillRect(size - 26, 0, 10, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates crisp overhead gantry banner texture (Start/Finish & Sector Splits).
 */
function createBannerTexture(topText, subText, accentHex = '#e6332a') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  // Red/white diagonal rally stripe border
  ctx.fillStyle = '#eceae4';
  ctx.fillRect(0, 0, 1024, 256);

  ctx.fillStyle = accentHex;
  for (let x = -256; x < 1280; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 32, 0);
    ctx.lineTo(x + 4, 34);
    ctx.lineTo(x - 28, 34);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(x, 222);
    ctx.lineTo(x + 32, 222);
    ctx.lineTo(x + 4, 256);
    ctx.lineTo(x - 28, 256);
    ctx.closePath();
    ctx.fill();
  }

  // Dark inner plaque
  ctx.fillStyle = '#141312';
  ctx.fillRect(36, 40, 952, 176);

  ctx.fillStyle = '#eceae4';
  ctx.font = '900 92px Impact, "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, 512, 108);

  ctx.fillStyle = '#f5c518';
  ctx.font = '800 34px Consolas, monospace';
  ctx.fillText(subText, 512, 182);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a checkered start/finish line decal texture on the Trg Republike asphalt.
 */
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
 * Builds the entire Belgrade road network, curbs, sidewalks, embankments,
 * Brankov Most steel structure, RallyRun red-white instanced guardrails,
 * chevron turn markers, and sculpted Belgrade terrain + Sava River.
 */
export function buildBelgradeTrackScene(track, options = {}) {
  const isMobile = !!options.isMobile;
  const group = new THREE.Group();
  const samples = track.samples;
  const N = samples.length;

  // ------------------------------------------------------------------------
  // 1. ROAD RIBBON MESHES (Grouped by surface so each gets its crisp texture)
  // ------------------------------------------------------------------------
  const surfaceBuckets = { asphalt: [], tram: [], bridge: [], kaldrma: [], dirt: [] };
  const curbGeoms = [];
  const bridgeStructGeoms = [];
  const skirtGeoms = [];

  // Helper: check if a point on the right-hand boulevard falls inside a tram side-street throat
  const tramJunctions = track.tramJunctions || [];
  const isInTramThroat = (wx, wz, pad = 2.0) => {
    for (let j = 0; j < tramJunctions.length; j++) {
      const jc = tramJunctions[j];
      const clearR = jc.sideStreetHalfWidth + pad;
      const clearR2 = clearR * clearR;
      const endK = Math.min(jc.pts.length, 16);
      for (let k = 2; k < endK; k++) {
        const p = jc.pts[k];
        const dx = wx - p.x;
        const dz = wz - p.z;
        if (dx * dx + dz * dz < clearR2) return true;
      }
    }
    return false;
  };

  // Build smooth quad strips for EVERY spline segment (stride = 1, ~3m each)
  // and 4 lateral strips across the road width so the centerline (u = 0.5) is
  // pinned directly to the spline with zero diagonal UV zig-zagging on hairpins!
  const vScale = Math.round(track.totalLength / 10) / track.totalLength;
  const latU = [0, 0.25, 0.5, 0.75, 1];
  const stride = 1;
  for (let i = 0; i < N; i += stride) {
    const iNext = (i + stride) % N;
    const a = samples[i];
    const b = samples[iNext];
    const surf = a.surface;

    // Exact continuous V coordinates with integer wrap at Start/Finish (iNext === 0)
    const v0 = a.s * vScale;
    const v1 = (iNext === 0 ? track.totalLength : b.s) * vScale;

    // True surface normals tilted with road slope
    const aNy = Math.sqrt(Math.max(0.01, 1 - a.slope * a.slope));
    const aNx = -a.tanX * a.slope;
    const aNz = -a.tanZ * a.slope;
    const bNy = Math.sqrt(Math.max(0.01, 1 - b.slope * b.slope));
    const bNx = -b.tanX * b.slope;
    const bNz = -b.tanZ * b.slope;

    const bucket = surfaceBuckets[surf];
    for (let sIdx = 0; sIdx < latU.length - 1; sIdx++) {
      const u0 = latU[sIdx];
      const u1 = latU[sIdx + 1];
      const f0 = u0 * 2 - 1; // -1 .. +1
      const f1 = u1 * 2 - 1;

      const a0x = a.x + a.rightX * f0 * a.roadHalfWidth;
      const a0z = a.z + a.rightZ * f0 * a.roadHalfWidth;
      const a1x = a.x + a.rightX * f1 * a.roadHalfWidth;
      const a1z = a.z + a.rightZ * f1 * a.roadHalfWidth;

      const b0x = b.x + b.rightX * f0 * b.roadHalfWidth;
      const b0z = b.z + b.rightZ * f0 * b.roadHalfWidth;
      const b1x = b.x + b.rightX * f1 * b.roadHalfWidth;
      const b1z = b.z + b.rightZ * f1 * b.roadHalfWidth;

      // Triangle 1: a0, a1, b0 | Triangle 2: a1, b1, b0 (CCW facing +Y)
      bucket.push(
        a0x, a.y + 0.03, a0z, aNx, aNy, aNz, u0, v0,
        a1x, a.y + 0.03, a1z, aNx, aNy, aNz, u1, v0,
        b0x, b.y + 0.03, b0z, bNx, bNy, bNz, u0, v1,
        a1x, a.y + 0.03, a1z, aNx, aNy, aNz, u1, v0,
        b1x, b.y + 0.03, b1z, bNx, bNy, bNz, u1, v1,
        b0x, b.y + 0.03, b0z, bNx, bNy, bNz, u0, v1
      );
    }

    // Sidewalks + Curbs + Embankment skirts on both sides
    const curbHA = a.curbHeight;
    const curbHB = b.curbHeight;
    for (const side of [-1, 1]) {
      const innerA = side * a.roadHalfWidth;
      const outerA = side * (a.barrierHalfWidth + 0.8);
      const innerB = side * b.roadHalfWidth;
      const outerB = side * (b.barrierHalfWidth + 0.8);

      const ax0 = a.x + a.rightX * innerA;
      const az0 = a.z + a.rightZ * innerA;
      const ax1 = a.x + a.rightX * outerA;
      const az1 = a.z + a.rightZ * outerA;

      const bx0 = b.x + b.rightX * innerB;
      const bz0 = b.z + b.rightZ * innerB;
      const bx1 = b.x + b.rightX * outerB;
      const bz1 = b.z + b.rightZ * outerB;

      // Leave a clean curb/sidewalk opening where a tram side street joins the right side!
      if (side === 1 && isInTramThroat((ax1 + bx1) * 0.5, (az1 + bz1) * 0.5, 0.4)) {
        continue;
      }

      const swColor = surf === 'dirt' ? '#5e7e44' : surf === 'bridge' ? '#8c949c' : surf === 'kaldrma' ? '#b7aa95' : '#cbc4b8';
      const curbColor = surf === 'dirt'
        ? '#785a3d'
        : Math.floor(i / 6) % 2 === 0 && Math.abs(a.curvature) > 0.014
        ? '#e6332a'
        : '#dfd8cc';

      // Sidewalk top face (facing +Y)
      const swGeom = new THREE.BufferGeometry();
      const swPos = side > 0
        ? new Float32Array([
            ax0, a.y + curbHA, az0,
            ax1, a.y + curbHA, az1,
            bx0, b.y + curbHB, bz0,
            ax1, a.y + curbHA, az1,
            bx1, b.y + curbHB, bz1,
            bx0, b.y + curbHB, bz0,
          ])
        : new Float32Array([
            ax1, a.y + curbHA, az1,
            ax0, a.y + curbHA, az0,
            bx1, b.y + curbHB, bz1,
            ax0, a.y + curbHA, az0,
            bx0, b.y + curbHB, bz0,
            bx1, b.y + curbHB, bz1,
          ]);
      swGeom.setAttribute('position', new THREE.BufferAttribute(swPos, 3));
      curbGeoms.push(colorizeGeometry(swGeom, swColor, 0.015));
      swGeom.dispose();

      // Inner curb riser face
      const riseGeom = new THREE.BufferGeometry();
      const rPos = side > 0
        ? new Float32Array([
            ax0, a.y, az0,
            ax0, a.y + curbHA, az0,
            bx0, b.y, bz0,
            ax0, a.y + curbHA, az0,
            bx0, b.y + curbHB, bz0,
            bx0, b.y, bz0,
          ])
        : new Float32Array([
            ax0, a.y + curbHA, az0,
            ax0, a.y, az0,
            bx0, b.y + curbHB, bz0,
            ax0, a.y, az0,
            bx0, b.y, bz0,
            bx0, b.y + curbHB, bz0,
          ]);
      riseGeom.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
      curbGeoms.push(colorizeGeometry(riseGeom, curbColor, 0.0));
      riseGeom.dispose();

      // Outer embankment / retaining wall skirt so road NEVER floats above Belgrade hills!
      const dropDepth = surf === 'bridge' ? 2.2 : 8.5;
      const wallCol = surf === 'dirt' ? '#637a46' : surf === 'bridge' ? '#3d4c5c' : '#8d8476';
      const skirtGeom = new THREE.BufferGeometry();
      const sPos = side > 0
        ? new Float32Array([
            ax1, a.y + curbHA, az1,
            ax1, a.y - dropDepth, az1,
            bx1, b.y + curbHB, bz1,
            ax1, a.y - dropDepth, az1,
            bx1, b.y - dropDepth, bz1,
            bx1, b.y + curbHB, bz1,
          ])
        : new Float32Array([
            ax1, a.y - dropDepth, az1,
            ax1, a.y + curbHA, az1,
            bx1, b.y - dropDepth, bz1,
            ax1, a.y + curbHA, az1,
            bx1, b.y + curbHB, bz1,
            bx1, b.y - dropDepth, bz1,
          ]);
      skirtGeom.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
      skirtGeoms.push(colorizeGeometry(skirtGeom, wallCol, 0.02));
      skirtGeom.dispose();
    }

    // Brankov Most solid underside box-girder soffit (so bridge casts a grounded shadow onto Sava River!)
    // + concrete river piers every 24 segments
    if (surf === 'bridge') {
      const aOut = a.barrierHalfWidth + 0.8;
      const bOut = b.barrierHalfWidth + 0.8;
      const alx = a.x - a.rightX * aOut;
      const alz = a.z - a.rightZ * aOut;
      const arx = a.x + a.rightX * aOut;
      const arz = a.z + a.rightZ * aOut;
      const blx = b.x - b.rightX * bOut;
      const blz = b.z - b.rightZ * bOut;
      const brx = b.x + b.rightX * bOut;
      const brz = b.z + b.rightZ * bOut;

      const soffitGeom = new THREE.BufferGeometry();
      soffitGeom.setAttribute(
        'position',
        new THREE.BufferAttribute(
          new Float32Array([
            alx, a.y - 0.16, alz,
            arx, a.y - 0.16, arz,
            blx, b.y - 0.16, blz,
            arx, a.y - 0.16, arz,
            brx, b.y - 0.16, brz,
            blx, b.y - 0.16, blz,
          ]),
          3
        )
      );
      bridgeStructGeoms.push(colorizeGeometry(soffitGeom, '#3d4c5c', 0.01));
      soffitGeom.dispose();

      if (i % 24 === 0) {
        const pierH = Math.max(4, a.y + 4);
        bridgeStructGeoms.push(
          makeBoxPart(3.8, pierH, 16.0, a.x, a.y - pierH * 0.5 - 1.2, a.z, '#707880', 0, a.yaw, 0, 0.02),
          makeBoxPart(4.6, 1.4, 18.0, a.x, a.y - 1.5, a.z, '#515b66', 0, a.yaw, 0, 0.01)
        );
      }
    }
  }

  // Create one textured Mesh per surface type (4 draw calls total for 3.3km road!)
  for (const [surf, data] of Object.entries(surfaceBuckets)) {
    if (!data.length) continue;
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

    const mat = new THREE.MeshStandardMaterial({
      map: createRoadTexture(surf),
      roughness: surf === 'kaldrma' ? 0.88 : 0.82,
      metalness: surf === 'bridge' ? 0.14 : 0.04,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // ------------------------------------------------------------------------
  // 1B. SIDE-STREET TRAM TURNOUTS & CURVED STEEL RAILS
  //     Every tram corridor begins & ends by curving smoothly into a real
  //     Belgrade side street instead of rails appearing/ending out of nowhere!
  // ------------------------------------------------------------------------
  const tramTurnoutGeoms = [];
  for (const jc of tramJunctions) {
    const pts = jc.pts;
    const hw = jc.sideStreetHalfWidth;
    const swW = 2.1;

    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k];
      const b = pts[k + 1];

      // 1) Curved steel tram rails (groove + bright steel top) starting right at k=0 on the main street!
      for (const rSide of [-1, 1]) {
        const off = rSide * jc.railHalfGauge;
        for (const [halfW, yOff, col] of [
          [0.13, 0.052, '#2d2c2a'],
          [0.05, 0.058, '#b9c0c7'],
        ]) {
          const ax0 = a.x + a.rightX * (off - halfW);
          const az0 = a.z + a.rightZ * (off - halfW);
          const ax1 = a.x + a.rightX * (off + halfW);
          const az1 = a.z + a.rightZ * (off + halfW);
          const bx0 = b.x + b.rightX * (off - halfW);
          const bz0 = b.z + b.rightZ * (off - halfW);
          const bx1 = b.x + b.rightX * (off + halfW);
          const bz1 = b.z + b.rightZ * (off + halfW);

          const rg = new THREE.BufferGeometry();
          rg.setAttribute(
            'position',
            new THREE.BufferAttribute(
              new Float32Array([
                ax0, a.y + yOff, az0,
                ax1, a.y + yOff, az1,
                bx0, b.y + yOff, bz0,
                ax1, a.y + yOff, az1,
                bx1, b.y + yOff, bz1,
                bx0, b.y + yOff, bz0,
              ]),
              3
            )
          );
          tramTurnoutGeoms.push(colorizeGeometry(rg, col, 0.0));
          rg.dispose();
        }
      }

      // 2) Side-street asphalt deck (tucked cleanly at y + 0.022 so main boulevard asphalt stays crisp on top)
      if (k >= 2) {
        const ax0 = a.x - a.rightX * hw;
        const az0 = a.z - a.rightZ * hw;
        const ax1 = a.x + a.rightX * hw;
        const az1 = a.z + a.rightZ * hw;
        const bx0 = b.x - b.rightX * hw;
        const bz0 = b.z - b.rightZ * hw;
        const bx1 = b.x + b.rightX * hw;
        const bz1 = b.z + b.rightZ * hw;

        const ag = new THREE.BufferGeometry();
        ag.setAttribute(
          'position',
          new THREE.BufferAttribute(
            new Float32Array([
              ax0, a.y + 0.022, az0,
              ax1, a.y + 0.022, az1,
              bx0, b.y + 0.022, bz0,
              ax1, a.y + 0.022, az1,
              bx1, b.y + 0.022, bz1,
              bx0, b.y + 0.022, bz0,
            ]),
            3
          )
        );
        tramTurnoutGeoms.push(colorizeGeometry(ag, '#5c5a57', 0.01));
        ag.dispose();
      }

      // 3) Side-street sidewalks, curbs & embankment skirts (once clear of main boulevard barrier)
      if (k >= 9) {
        for (const side of [-1, 1]) {
          const inA = side * hw;
          const outA = side * (hw + swW);
          const ax0 = a.x + a.rightX * inA;
          const az0 = a.z + a.rightZ * inA;
          const ax1 = a.x + a.rightX * outA;
          const az1 = a.z + a.rightZ * outA;
          const bx0 = b.x + b.rightX * inA;
          const bz0 = b.z + b.rightZ * inA;
          const bx1 = b.x + b.rightX * outA;
          const bz1 = b.z + b.rightZ * outA;
          const ch = 0.22;

          // Sidewalk top
          const sg = new THREE.BufferGeometry();
          sg.setAttribute(
            'position',
            new THREE.BufferAttribute(
              side > 0
                ? new Float32Array([
                    ax0, a.y + ch, az0, ax1, a.y + ch, az1, bx0, b.y + ch, bz0,
                    ax1, a.y + ch, az1, bx1, b.y + ch, bz1, bx0, b.y + ch, bz0,
                  ])
                : new Float32Array([
                    ax1, a.y + ch, az1, ax0, a.y + ch, az0, bx1, b.y + ch, bz1,
                    ax0, a.y + ch, az0, bx0, b.y + ch, bz0, bx1, b.y + ch, bz1,
                  ]),
              3
            )
          );
          curbGeoms.push(colorizeGeometry(sg, '#cbc4b8', 0.015));
          sg.dispose();

          // Outer skirt
          const skg = new THREE.BufferGeometry();
          skg.setAttribute(
            'position',
            new THREE.BufferAttribute(
              side > 0
                ? new Float32Array([
                    ax1, a.y + ch, az1, ax1, a.y - 8.5, az1, bx1, b.y + ch, bz1,
                    ax1, a.y - 8.5, az1, bx1, b.y - 8.5, bz1, bx1, b.y + ch, bz1,
                  ])
                : new Float32Array([
                    ax1, a.y - 8.5, az1, ax1, a.y + ch, az1, bx1, b.y - 8.5, bz1,
                    ax1, a.y + ch, az1, bx1, b.y + ch, bz1, bx1, b.y - 8.5, bz1,
                  ]),
              3
            )
          );
          skirtGeoms.push(colorizeGeometry(skg, '#8d8476', 0.02));
          skg.dispose();
        }
      }
    }

    // Overhead Belgrade tram catenary portal at the side-street mouth!
    const mouth = pts[13];
    if (mouth) {
      const span = hw + 1.1;
      for (const s of [-1, 1]) {
        const px = mouth.x + mouth.rightX * s * span;
        const pz = mouth.z + mouth.rightZ * s * span;
        tramTurnoutGeoms.push(
          makeCylinderPart(0.14, 0.19, 6.8, 6, px, mouth.y + 3.4, pz, '#3c434a', 0, 0, 0, 0.01)
        );
      }
      tramTurnoutGeoms.push(
        makeBoxPart(span * 2 + 0.3, 0.16, 0.16, mouth.x, mouth.y + 6.4, mouth.z, '#3c434a', 0, mouth.yaw, 0, 0),
        makeBoxPart(2.6, 0.55, 0.18, mouth.x, mouth.y + 6.0, mouth.z, '#f5c518', 0, mouth.yaw, 0, 0)
      );
    }
  }

  if (tramTurnoutGeoms.length) {
    const tramTurnoutMesh = new THREE.Mesh(
      mergeColoredGeometries(tramTurnoutGeoms),
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        flatShading: true,
        roughness: 0.72,
        metalness: 0.12,
        side: THREE.DoubleSide,
      })
    );
    tramTurnoutMesh.receiveShadow = true;
    group.add(tramTurnoutMesh);
  }

  // Merged curbs/sidewalks + embankments + bridge piers (2 draw calls!)
  const curbMesh = new THREE.Mesh(
    mergeColoredGeometries(curbGeoms),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide })
  );
  curbMesh.receiveShadow = true;
  group.add(curbMesh);

  const skirtMesh = new THREE.Mesh(
    mergeColoredGeometries(skirtGeoms),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide })
  );
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);

  // Separate Brankov Most structural mesh (underside deck + concrete piers) with castShadow = true
  // so the bridge casts a crisp shadow on the Sava River and cars never look like they float over water!
  if (bridgeStructGeoms.length) {
    const bridgeStructMesh = new THREE.Mesh(
      mergeColoredGeometries(bridgeStructGeoms),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, side: THREE.DoubleSide })
    );
    bridgeStructMesh.castShadow = true;
    bridgeStructMesh.receiveShadow = true;
    group.add(bridgeStructMesh);
  }

  // Checkered Start/Finish Line Decal at s = 0 (Trg Republike)
  const sfPt = track.sampleAt(0);
  const startLineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(sfPt.roadHalfWidth * 1.92, 3.2),
    new THREE.MeshStandardMaterial({
      map: createStartLineTexture(),
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  startLineMesh.rotation.order = 'YXZ';
  startLineMesh.rotation.y = sfPt.yaw;
  startLineMesh.rotation.x = -Math.PI / 2 - Math.asin(Math.max(-0.5, Math.min(0.5, sfPt.slope)));
  startLineMesh.position.set(sfPt.x, sfPt.y + 0.055, sfPt.z);
  startLineMesh.receiveShadow = true;
  group.add(startLineMesh);

  // ------------------------------------------------------------------------
  // 2. INSTANCED RALLYRUN RED/WHITE GUARDRAILS & POSTS (3 Draw Calls Total!)
  // ------------------------------------------------------------------------
  const postPositions = [];
  const redRailTransforms = [];
  const whiteRailTransforms = [];
  const chevronTransforms = [];
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);

  const railStep = 2; // every ~6m (exact divisor of N=1280 -> seamless loop closure & crisp corners!)
  for (const side of [-1, 1]) {
    let railIdx = 0;
    for (let i = 0; i < N; i += railStep) {
      const a = samples[i];
      const b = samples[(i + railStep) % N];
      const offA = side * (a.barrierHalfWidth + 0.15);
      const offB = side * (b.barrierHalfWidth + 0.15);

      const p1 = new THREE.Vector3(a.x + a.rightX * offA, a.y + a.curbHeight, a.z + a.rightZ * offA);
      const p2 = new THREE.Vector3(b.x + b.rightX * offB, b.y + b.curbHeight, b.z + b.rightZ * offB);
      const mid = p1.clone().add(p2).multiplyScalar(0.5);

      // Leave a clean opening in the right-side guardrail where tram side streets branch off!
      if (side === 1 && (isInTramThroat(mid.x, mid.z, 1.4) || isInTramThroat(p1.x, p1.z, 0.8))) {
        railIdx++;
        continue;
      }

      const segVec = p2.clone().sub(p1);
      const segLen = segVec.length();

      // Post
      dummy.position.set(p1.x, p1.y + 0.52, p1.z);
      dummy.rotation.set(0, a.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postPositions.push(dummy.matrix.clone());

      // Two parallel rally rails (top & lower bar, just like rallyrun.io!)
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        segVec.clone().normalize()
      );
      for (const railY of [0.46, 0.84]) {
        dummy.position.set(mid.x, mid.y + railY, mid.z);
        dummy.quaternion.copy(q);
        dummy.scale.set(1, 1, segLen + 0.18);
        dummy.updateMatrix();
        if (railIdx % 2 === 0) {
          redRailTransforms.push(dummy.matrix.clone());
        } else {
          whiteRailTransforms.push(dummy.matrix.clone());
        }
      }

      // Sharp-corner warning chevron boards on the OUTSIDE of tight corners!
      const isOuter = (a.curvature > 0.015 && side === 1) || (a.curvature < -0.015 && side === -1);
      if (isOuter && i % 6 === 0) {
        dummy.position.set(p1.x, p1.y + 1.55, p1.z);
        dummy.quaternion.setFromAxisAngle(upVec, a.yaw + (side > 0 ? Math.PI * 0.5 : -Math.PI * 0.5));
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        chevronTransforms.push(dummy.matrix.clone());
      }

      railIdx++;
    }
  }

  const postInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.28, 1.08, 0.28),
    new THREE.MeshStandardMaterial({ color: '#f2ede4', flatShading: true, roughness: 0.75 }),
    postPositions.length
  );
  postPositions.forEach((m, idx) => postInst.setMatrixAt(idx, m));
  postInst.castShadow = false;
  group.add(postInst);

  const redRailInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.20, 1.0),
    new THREE.MeshStandardMaterial({ color: '#e6332a', flatShading: true, roughness: 0.55 }),
    redRailTransforms.length
  );
  redRailTransforms.forEach((m, idx) => redRailInst.setMatrixAt(idx, m));
  group.add(redRailInst);

  const whiteRailInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.16, 0.20, 1.0),
    new THREE.MeshStandardMaterial({ color: '#f4f0e8', flatShading: true, roughness: 0.65 }),
    whiteRailTransforms.length
  );
  whiteRailTransforms.forEach((m, idx) => whiteRailInst.setMatrixAt(idx, m));
  group.add(whiteRailInst);

  // Corner Chevron Boards (bold red/white arrows on hairpins & Slavija!)
  if (chevronTransforms.length) {
    const chevCanvas = document.createElement('canvas');
    chevCanvas.width = 128;
    chevCanvas.height = 128;
    const cctx = chevCanvas.getContext('2d');
    cctx.fillStyle = '#e6332a';
    cctx.fillRect(0, 0, 128, 128);
    cctx.fillStyle = '#f4f0e8';
    cctx.beginPath();
    cctx.moveTo(32, 16);
    cctx.lineTo(74, 16);
    cctx.lineTo(106, 64);
    cctx.lineTo(74, 112);
    cctx.lineTo(32, 112);
    cctx.lineTo(64, 64);
    cctx.closePath();
    cctx.fill();
    cctx.strokeStyle = '#121212';
    cctx.lineWidth = 8;
    cctx.strokeRect(4, 4, 120, 120);
    const chevTex = new THREE.CanvasTexture(chevCanvas);
    chevTex.colorSpace = THREE.SRGBColorSpace;

    const chevInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.5, 1.25, 0.16),
      new THREE.MeshStandardMaterial({ map: chevTex, roughness: 0.55 }),
      chevronTransforms.length
    );
    chevronTransforms.forEach((m, idx) => chevInst.setMatrixAt(idx, m));
    chevInst.castShadow = !isMobile;
    group.add(chevInst);
  }

  // ------------------------------------------------------------------------
  // 3. OVERHEAD START/FINISH & SECTOR GATES (Candy-striped RallyRun Arches!)
  // ------------------------------------------------------------------------
  const buildGantry = (sPos, topText, subText, accentHex, hasStartLights = false) => {
    const pt = track.sampleAt(sPos);
    const g = new THREE.Group();
    g.position.set(pt.x, pt.y, pt.z);
    g.rotation.y = pt.yaw;

    const span = pt.barrierHalfWidth + 0.6;
    const h = 8.4;
    const parts = [];
    // Candy-striped red & white cylindrical pillars (6 bands each)
    for (const side of [-1, 1]) {
      for (let b = 0; b < 6; b++) {
        parts.push(
          makeCylinderPart(
            0.62, 0.68, h / 6, 8,
            side * span, (b + 0.5) * (h / 6), 0,
            b % 2 === 0 ? accentHex : '#f4f0e8', 0, 0, 0, 0.0
          )
        );
      }
      // Corner cap
      parts.push(makeBoxPart(1.6, 1.4, 1.6, side * span, h + 0.4, 0, '#1b1a19', 0, 0, 0, 0));
    }
    // Overhead truss beam
    parts.push(makeBoxPart(span * 2 + 1.2, 2.35, 1.1, 0, h + 0.25, 0, '#181716', 0, 0, 0, 0));

    const frameMesh = new THREE.Mesh(
      mergeColoredGeometries(parts),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.65 })
    );
    frameMesh.castShadow = true;
    g.add(frameMesh);

    // Front & back banner planes
    const bTex = createBannerTexture(topText, subText, accentHex);
    const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.6 });
    const frontBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 1.92, 2.15), bMat);
    frontBanner.position.set(0, h + 0.25, -0.58);
    frontBanner.rotation.y = Math.PI;
    g.add(frontBanner);

    const backBanner = new THREE.Mesh(new THREE.PlaneGeometry(span * 1.92, 2.15), bMat);
    backBanner.position.set(0, h + 0.25, 0.58);
    g.add(backBanner);

    // Hanging 3-light rally start box on Start/Finish gantry
    let gantryLights = [];
    if (hasStartLights) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 1.0, 0.6),
        new THREE.MeshStandardMaterial({ color: '#141312', flatShading: true })
      );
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

    group.add(g);
    return gantryLights;
  };

  const gantryLights = buildGantry(0, 'BEOGRAD GP · YUGO RUN', 'TRG REPUBLIKE · START / FINISH', '#e6332a', true);
  buildGantry(track.sector1End, 'SECTOR 1 · SLAVIJA', 'TERAZIJE → GUŽVA NA SLAVIJI', '#f59e0b', false);
  buildGantry(track.kosutnjakRange.start, 'KOŠUTNJAK · OFF-ROAD', 'ŠUMSKA ETAPA · BLATO I SKOKOVI', '#b45309', false);
  buildGantry(track.sector2End, 'SECTOR 2 · BRANKOV MOST', 'KOŠUTNJAK → SAVA CROSSING', '#2a7ea6', false);

  // ------------------------------------------------------------------------
  // 4. SCULPTED BELGRADE HILLS & SAVA RIVER WATER PLANE
  // ------------------------------------------------------------------------
  const terrainW = 1950;
  const terrainD = 1950;
  const segX = 240; // ~8.1m cells so terrain hugs curves/hills cleanly without bridging across streets!
  const segZ = 240;
  const terrGeom = new THREE.PlaneGeometry(terrainW, terrainD, segX, segZ);
  terrGeom.rotateX(-Math.PI / 2);

  // Center around Belgrade loop centroid (~-70, 180)
  const centerX = -70;
  const centerZ = 180;
  const posAttr = terrGeom.attributes.position;
  const terrColors = new Float32Array(posAttr.count * 3);

  const cGrass = new THREE.Color('#6f8e56');
  const cPark = new THREE.Color('#7ca159');
  const cUrban = new THREE.Color('#9c9689');
  const cRiverbed = new THREE.Color('#4a666c');
  const tmpCol = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const wx = posAttr.getX(i) + centerX;
    const wz = posAttr.getZ(i) + centerZ;
    const wy = track.getTerrainHeight(wx, wz);
    posAttr.setXYZ(i, wx, wy, wz);

    // Color terrain by Belgrade district (riverbed / lush Kosutnjak & Kalemegdan & Usce forests / warm urban)
    const inKosutnjakHill = wz > 520 && wx < -170 && wx > -440;
    if (wy < 1.8) {
      tmpCol.copy(cRiverbed);
    } else if (inKosutnjakHill || wx < -465 || wz < -290) {
      tmpCol.copy(cPark);
    } else if (wy > 18 && wx > -160) {
      tmpCol.copy(cUrban);
    } else {
      tmpCol.copy(cGrass);
    }
    const n = ((Math.sin(wx * 0.04) * Math.cos(wz * 0.04)) * 0.04);
    terrColors[i * 3] = Math.min(1, Math.max(0, tmpCol.r + n));
    terrColors[i * 3 + 1] = Math.min(1, Math.max(0, tmpCol.g + n));
    terrColors[i * 3 + 2] = Math.min(1, Math.max(0, tmpCol.b + n));
  }

  // Zero-intrusion safety pass: clamp every terrain vertex whose adjacent triangles
  // overlap any road or sidewalk footprint so hills can NEVER poke through the street!
  const cols = segX + 1;
  const cellW = terrainW / segX;
  const cellD = terrainD / segZ;
  const cellPad = Math.hypot(cellW, cellD) + 1.2;
  for (let s = 0; s < N; s++) {
    const p = samples[s];
    const clearR = p.barrierHalfWidth + 0.8 + cellPad;
    const maxAllowedY = p.y - (p.surface === 'bridge' ? 2.4 : 0.45);
    const minIx = Math.max(0, Math.floor((p.x - clearR - centerX + terrainW * 0.5) / cellW));
    const maxIx = Math.min(segX, Math.ceil((p.x + clearR - centerX + terrainW * 0.5) / cellW));
    const minIz = Math.max(0, Math.floor((p.z - clearR - centerZ + terrainD * 0.5) / cellD));
    const maxIz = Math.min(segZ, Math.ceil((p.z + clearR - centerZ + terrainD * 0.5) / cellD));
    for (let iz = minIz; iz <= maxIz; iz++) {
      for (let ix = minIx; ix <= maxIx; ix++) {
        const idx = iz * cols + ix;
        const vx = posAttr.getX(idx);
        const vz = posAttr.getZ(idx);
        if (Math.hypot(vx - p.x, vz - p.z) <= clearR) {
          const vy = posAttr.getY(idx);
          if (vy > maxAllowedY) {
            posAttr.setY(idx, maxAllowedY);
          }
        }
      }
    }
  }

  // Also clamp terrain cleanly beneath every tram side-street branch!
  for (const jc of tramJunctions) {
    for (let k = 2; k < jc.pts.length; k++) {
      const p = jc.pts[k];
      const clearR = jc.sideStreetHalfWidth + 2.4 + cellPad;
      const maxAllowedY = p.y - 0.45;
      const minIx = Math.max(0, Math.floor((p.x - clearR - centerX + terrainW * 0.5) / cellW));
      const maxIx = Math.min(segX, Math.ceil((p.x + clearR - centerX + terrainW * 0.5) / cellW));
      const minIz = Math.max(0, Math.floor((p.z - clearR - centerZ + terrainD * 0.5) / cellD));
      const maxIz = Math.min(segZ, Math.ceil((p.z + clearR - centerZ + terrainD * 0.5) / cellD));
      for (let iz = minIz; iz <= maxIz; iz++) {
        for (let ix = minIx; ix <= maxIx; ix++) {
          const idx = iz * cols + ix;
          const vx = posAttr.getX(idx);
          const vz = posAttr.getZ(idx);
          if (Math.hypot(vx - p.x, vz - p.z) <= clearR) {
            const vy = posAttr.getY(idx);
            if (vy > maxAllowedY) {
              posAttr.setY(idx, maxAllowedY);
            }
          }
        }
      }
    }
  }

  terrGeom.setAttribute('color', new THREE.BufferAttribute(terrColors, 3));
  terrGeom.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(
    terrGeom,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 0.94,
      metalness: 0.0,
    })
  );
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // Shimmering Sava River Water Plane (y = 0.0)
  const waterGeom = new THREE.PlaneGeometry(1800, 2200, 24, 24);
  waterGeom.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#2e7d9b',
    roughness: 0.24,
    metalness: 0.28,
    flatShading: true,
  });
  const waterMesh = new THREE.Mesh(waterGeom, waterMat);
  waterMesh.position.set(-420, 0.0, 180);
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  return {
    group,
    gantryLights,
    waterMesh,
    setGantryLights(state) {
      // state: 'off' | 'r1' | 'r2' | 'r3' | 'go'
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
