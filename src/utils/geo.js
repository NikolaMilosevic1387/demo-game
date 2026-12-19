import * as THREE from 'three';

/**
 * Deterministic seeded PRNG (Mulberry32) so Belgrade layout & procedural textures
 * stay 100% consistent across runs.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Bake a flat vertex color onto a BufferGeometry (converting it to non-indexed
 * so flat-shaded low-poly facets stay crisp when merged with other meshes).
 */
export function colorizeGeometry(geom, hexColor, jitter = 0) {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  const pos = g.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color(hexColor);

  for (let i = 0; i < count; i += 3) {
    let r = c.r;
    let gr = c.g;
    let b = c.b;
    if (jitter > 0) {
      const h = Math.sin(i * 12.9898 + pos.getX(i) * 78.233) * 43758.5453;
      const d = ((h - Math.floor(h)) - 0.5) * jitter;
      r = Math.min(1, Math.max(0, r + d));
      gr = Math.min(1, Math.max(0, gr + d));
      b = Math.min(1, Math.max(0, b + d));
    }
    for (let k = 0; k < 3 && i + k < count; k++) {
      const idx = (i + k) * 3;
      colors[idx] = r;
      colors[idx + 1] = gr;
      colors[idx + 2] = b;
    }
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  // Strip unused UVs if inconsistent before merging
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}

/**
 * Merge an array of non-indexed BufferGeometries with matching position/normal/color attributes.
 * Lightweight & zero warnings (unlike BufferGeometryUtils on mixed interleaved buffers).
 */
export function mergeColoredGeometries(geoms) {
  if (!geoms.length) return new THREE.BufferGeometry();

  let totalVerts = 0;
  for (const g of geoms) {
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const g of geoms) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const col = g.attributes.color;
    const count = pos.count;
    positions.set(pos.array, offset * 3);
    normals.set(norm.array, offset * 3);
    colors.set(col.array, offset * 3);
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Helper to create a positioned, rotated, scaled, vertex-colored BoxGeometry ready to merge.
 */
export function makeBoxPart(w, h, d, x, y, z, color, rx = 0, ry = 0, rz = 0, jitter = 0.015) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx || ry || rz) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
  }
  g.translate(x, y, z);
  const cg = colorizeGeometry(g, color, jitter);
  g.dispose();
  return cg;
}

export function makeCylinderPart(rt, rb, h, segs, x, y, z, color, rx = 0, ry = 0, rz = 0, jitter = 0.012) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  if (rx || ry || rz) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
  }
  g.translate(x, y, z);
  const cg = colorizeGeometry(g, color, jitter);
  g.dispose();
  return cg;
}

export function makeConePart(r, h, segs, x, y, z, color, rx = 0, ry = 0, rz = 0, jitter = 0.015) {
  const g = new THREE.ConeGeometry(r, h, segs);
  if (rx || ry || rz) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz));
    g.applyMatrix4(m);
  }
  g.translate(x, y, z);
  const cg = colorizeGeometry(g, color, jitter);
  g.dispose();
  return cg;
}

export function makeSpherePart(r, ws, hs, x, y, z, color, sx = 1, sy = 1, sz = 1, jitter = 0.012) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  const cg = colorizeGeometry(g, color, jitter);
  g.dispose();
  return cg;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function wrapAngle(a) {
  let r = (a + Math.PI) % (Math.PI * 2);
  if (r < 0) r += Math.PI * 2;
  return r - Math.PI;
}

export function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '--:--.---';
  const mins = Math.floor(sec / 60);
  const rem = sec - mins * 60;
  const whole = Math.floor(rem);
  const ms = Math.floor((rem - whole) * 1000);
  return `${mins}:${String(whole).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}
