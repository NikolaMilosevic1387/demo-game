import * as THREE from 'three';
import {
  mulberry32,
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeConePart,
} from '../utils/geo.js';

/**
 * Populates Belgrade with authentic urban atmosphere using InstancedMesh + batched city blocks:
 * - Warm Balkan / Austro-Hungarian / Socialist-Modernist Belgrade street facades (clearance-checked!)
 * - New Belgrade Brutalist Blokovi across the Sava River
 * - Iconic Red Yugoslav K67 Modular Kiosks!
 * - Animated Yellow/Red Belgrade GSP Trams (Tatra KT4 "Katica") along Nemanjina!
 * - Stylized Linden Trees, Gooseneck Streetlamps, Sidewalk Café Umbrellas, & Cyrillic/Latin Road Signs!
 */
export function buildBelgradeProps(track, options = {}) {
  const isMobile = !!options.isMobile;
  const group = new THREE.Group();
  const rng = mulberry32(198045);
  const samples = track.samples;
  const N = samples.length;

  // ========================================================================
  // 1. CLEARANCE-VERIFIED BELGRADE CITY FACADES & NEW BELGRADE BLOKOVI
  // ========================================================================
  const buildingParts = [];
  const warmFacades = ['#e4d6be', '#d8b792', '#cc8e6c', '#dfd5c3', '#c8bfa9', '#d2c29d', '#b8c2b4', '#d6a485'];
  const roofColors = ['#9c4635', '#874032', '#645d56', '#7d4b3b', '#555c63'];
  const brutalistColors = ['#b4b0a7', '#a6a29a', '#c2beb4', '#98948c'];

  // Avoid overlapping any named hero landmark!
  const heroKeepouts = [
    track.landmarks.slavijaCenter,
    track.landmarks.stSavaPos,
    track.landmarks.cerakCenter,
    track.landmarks.kosutnjakSkiPos,
    track.landmarks.hajduckaCesmaPos,
    track.landmarks.hotelMoskvaPos,
    track.landmarks.palataAlbanijaPos,
    track.landmarks.beogradjankaPos,
    track.landmarks.nationalTheatrePos,
    track.landmarks.princeMihailoPos,
    track.landmarks.pobednikPos,
  ];

  const isClearForBuilding = (wx, wz, radius) => {
    // Keep Kosutnjak forest park free of apartment buildings (pure wooded off-road rally!)
    if (wz > 500 && wx < -190) return false;
    // Keep Cerak Vinogradi hero corridor clear for dedicated stepped blocks, court & archways
    if (wx > -225 && wx < 5 && wz > 635 && wz < 805) return false;
    // Keep away from Sava River water channel
    const southBend = Math.max(0, wz - 420) * 0.48;
    const riverCenter = -370 - southBend + Math.sin(wz * 0.0035) * 30;
    if (Math.abs(wx - riverCenter) < 118 + radius) return false;
    // Keep away from every hero landmark
    for (const kp of heroKeepouts) {
      if (Math.hypot(wx - kp.x, wz - kp.z) < 36 + radius) return false;
    }
    // Keep strictly outside road + sidewalk + rally barrier everywhere on the entire loop!
    const proj = track.projectPoint(wx, wz, null);
    if (proj.dist < proj.barrierHalfWidth + radius + 5.0) return false;
    // Keep tram side-street turnouts completely clear of buildings!
    if (track.isNearTramJunction?.(wx, wz, radius + 1.5)) return false;
    return true;
  };

  // Place Belgrade street-lining facades along the Old Town / Terazije / Nemanjina / Savamala / Kaldrma!
  for (let i = 0; i < N; i += 14) {
    const pt = samples[i];
    if (pt.surface === 'bridge' || pt.surface === 'dirt' || pt.isCerak) continue;
    // Keep Kalemegdan north side open park & Usce river park open!
    const isUsce = pt.x < -450;
    const isKalemegdan = pt.z < -310 && pt.x > -170;

    for (const side of [-1, 1]) {
      if (isUsce && side === -1) continue;
      if (isKalemegdan && side === -1) continue;

      const w = 12 + rng() * 14;
      const d = 11 + rng() * 10;
      const isKaldrma = pt.surface === 'kaldrma';
      const isSavamala = pt.x < -150 && pt.z > 200;
      const h = isKaldrma
        ? 8 + rng() * 7 // intimate 2-3 story 19th-c Kosancicev Venac townhouses
        : isSavamala
        ? 10 + rng() * 9 // warm brick Savamala warehouses
        : 14 + rng() * 19; // grand 4-7 story central Belgrade facades

      const offset = pt.barrierHalfWidth + d * 0.5 + 3.6 + rng() * 3.0;
      const bx = pt.x + pt.rightX * side * offset;
      const bz = pt.z + pt.rightZ * side * offset;
      const rad = Math.hypot(w, d) * 0.52;

      if (!isClearForBuilding(bx, bz, rad)) continue;

      const groundY = track.getTerrainHeight(bx, bz) - 1.5;
      const col = isSavamala
        ? '#b8684b'
        : warmFacades[Math.floor(rng() * warmFacades.length)];
      const roofCol = roofColors[Math.floor(rng() * roofColors.length)];

      const local = [
        makeBoxPart(w, h, d, 0, h * 0.5, 0, col, 0, 0, 0, 0.02),
        // Ground-floor storefront / stone rustication
        makeBoxPart(w + 0.3, 3.2, d + 0.3, 0, 1.6, 0, '#5a554e', 0, 0, 0, 0.01),
        // Cornice lip
        makeBoxPart(w + 0.6, 0.7, d + 0.6, 0, h + 0.25, 0, '#e8e0d2', 0, 0, 0, 0),
      ];

      // Pitched terracotta Belgrade roof OR flat modernist roof
      if (rng() > 0.28) {
        local.push(makeConePart(Math.max(w, d) * 0.68, 3.6 + rng() * 2.4, 4, 0, h + 2.1, 0, roofCol, 0, Math.PI / 4, 0));
      }

      // Stylized recessed dark window bands facing the street
      const floors = Math.max(2, Math.floor((h - 4) / 3.4));
      for (let f = 0; f < floors; f++) {
        local.push(makeBoxPart(w * 0.84, 1.35, d + 0.24, 0, 4.8 + f * 3.3, 0, '#2c3a47', 0, 0, 0, 0));
      }

      const mat = new THREE.Matrix4()
        .makeTranslation(bx, groundY, bz)
        .multiply(new THREE.Matrix4().makeRotationY(pt.yaw + Math.PI * 0.5));
      for (const g of local) {
        g.applyMatrix4(mat);
        buildingParts.push(g);
      }
    }
  }

  // New Belgrade Brutalist Concrete Blokovi skyline across the Sava (west bank x in [-760, -545])
  for (let k = 0; k < 28; k++) {
    const bx = -565 - rng() * 220;
    const bz = -240 + rng() * 760;
    if (Math.hypot(bx - track.landmarks.genexPos.x, bz - track.landmarks.genexPos.z) < 62) continue;
    if (!isClearForBuilding(bx, bz, 22)) continue;

    const w = 16 + rng() * 24;
    const d = 14 + rng() * 14;
    const h = 26 + rng() * 38;
    const col = brutalistColors[Math.floor(rng() * brutalistColors.length)];
    const gy = track.getTerrainHeight(bx, bz) - 1.5;

    const local = [
      makeBoxPart(w, h, d, 0, h * 0.5, 0, col, 0, 0, 0, 0.02),
      makeBoxPart(w + 0.6, 1.4, d + 0.6, 0, h + 0.5, 0, '#78746d'),
    ];
    for (let f = 0; f < Math.floor(h / 5.5); f++) {
      local.push(makeBoxPart(w + 0.25, 1.6, d + 0.25, 0, 4 + f * 5.2, 0, '#3a434d', 0, 0, 0, 0));
    }
    const mat = new THREE.Matrix4()
      .makeTranslation(bx, gy, bz)
      .multiply(new THREE.Matrix4().makeRotationY((rng() > 0.5 ? 0 : Math.PI * 0.5)));
    for (const g of local) {
      g.applyMatrix4(mat);
      buildingParts.push(g);
    }
  }

  // Dense Mid-Ground Old Belgrade Urban Blocks (Dorcol, Vracar, Palilula, Savamala infill!)
  // Gives every sightline a rich, vibrant stylized Belgrade capital skyline while strictly clear of the track!
  for (let k = 0; k < 115; k++) {
    const bx = -220 + rng() * 720;
    const bz = -280 + rng() * 1160;
    const w = 14 + rng() * 18;
    const d = 12 + rng() * 16;
    const rad = Math.hypot(w, d) * 0.55;
    if (!isClearForBuilding(bx, bz, rad + 4)) continue;

    const h = 12 + rng() * 22;
    const col = warmFacades[Math.floor(rng() * warmFacades.length)];
    const roofCol = roofColors[Math.floor(rng() * roofColors.length)];
    const gy = track.getTerrainHeight(bx, bz) - 1.8;

    const local = [
      makeBoxPart(w, h, d, 0, h * 0.5, 0, col, 0, 0, 0, 0.02),
      makeBoxPart(w + 0.5, 0.65, d + 0.5, 0, h + 0.25, 0, '#e5ddd0'),
    ];
    if (rng() > 0.22) {
      local.push(makeConePart(Math.max(w, d) * 0.65, 3.2 + rng() * 2.5, 4, 0, h + 1.9, 0, roofCol, 0, Math.PI / 4, 0));
    }
    const floors = Math.max(2, Math.floor((h - 3) / 3.8));
    for (let f = 0; f < floors; f++) {
      local.push(makeBoxPart(w + 0.2, 1.3, d + 0.2, 0, 4.2 + f * 3.6, 0, '#2e3c4a', 0, 0, 0, 0));
    }
    const mat = new THREE.Matrix4()
      .makeTranslation(bx, gy, bz)
      .multiply(new THREE.Matrix4().makeRotationY(Math.floor(rng() * 4) * (Math.PI * 0.5) + 0.22));
    for (const g of local) {
      g.applyMatrix4(mat);
      buildingParts.push(g);
    }
  }

  const cityMesh = new THREE.Mesh(
    mergeColoredGeometries(buildingParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.86 })
  );
  // Skip shadow-casting on massive merged distant city mesh -> huge GPU win (~80% fewer shadow verts!)
  cityMesh.castShadow = false;
  cityMesh.receiveShadow = false;
  group.add(cityMesh);

  // ========================================================================
  // 2. INSTANCED BELGRADE LINDEN TREES (Kalemegdan, Usce, Boulevards!)
  // ========================================================================
  const treeMatrices = [];
  const dummy = new THREE.Object3D();

  // Roadside trees along boulevards, parkways & DENSE KOŠUTNJAK OFF-ROAD FOREST!
  for (let i = 0; i < N; i += 6) {
    const pt = samples[i];
    if (pt.surface === 'bridge') continue;
    const isForest = pt.surface === 'dirt';
    if (!isForest && i % 12 !== 0) continue;
    for (const side of [-1, 1]) {
      const wantTree = isForest || pt.z < -260 || pt.x < -440 || rng() < 0.42;
      if (!wantTree) continue;
      const off = pt.barrierHalfWidth + (isForest ? 2.2 + rng() * 5.0 : 2.6 + rng() * 3.5);
      const tx = pt.x + pt.rightX * side * off;
      const tz = pt.z + pt.rightZ * side * off;
      const proj = track.projectPoint(tx, tz, pt.s);
      if (proj.dist < proj.barrierHalfWidth + 1.7) continue;
      if (track.isNearTramJunction?.(tx, tz, 2.0)) continue;
      const ty = track.getTerrainHeight(tx, tz);
      if (ty < 2.2) continue;

      const s = isForest ? 1.05 + rng() * 0.95 : 0.82 + rng() * 0.65;
      dummy.position.set(tx, ty - 0.1, tz);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(s, s * (0.95 + rng() * 0.35), s);
      dummy.updateMatrix();
      treeMatrices.push(dummy.matrix.clone());
    }
  }

  // Extra Kalemegdan, Usce & KOŠUTNJAK dense deep-forest clusters!
  for (let k = 0; k < 155; k++) {
    let tx, tz;
    if (k < 38) {
      tx = -180 + rng() * 240;
      tz = -420 + rng() * 140;
    } else if (k < 70) {
      tx = -540 + rng() * 85;
      tz = -120 + rng() * 260;
    } else {
      // Dense Kosutnjak wooded mountain park!
      tx = -415 + rng() * 230;
      tz = 495 + rng() * 355;
    }
    const proj = track.projectPoint(tx, tz, null);
    if (proj.dist < proj.barrierHalfWidth + 4.5) continue;
    if (track.isNearTramJunction?.(tx, tz, 2.5)) continue;
    const ty = track.getTerrainHeight(tx, tz);
    if (ty < 3.5) continue;
    const s = 1.0 + rng() * 1.0;
    dummy.position.set(tx, ty - 0.2, tz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(s, s * 1.1, s);
    dummy.updateMatrix();
    treeMatrices.push(dummy.matrix.clone());
  }

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.24, 0.36, 3.2, 6),
    new THREE.MeshStandardMaterial({ color: '#6b4c35', flatShading: true, roughness: 0.92 }),
    treeMatrices.length
  );
  const crownGeom = mergeColoredGeometries([
    makeConePart(2.7, 3.8, 7, 0, 4.3, 0, '#4f8545', 0, 0, 0, 0.04),
    makeConePart(2.2, 3.4, 7, 0.3, 6.2, -0.2, '#629c52', 0, 0.4, 0, 0.04),
    makeConePart(1.5, 2.5, 6, -0.2, 7.8, 0.2, '#78b360', 0, 0.9, 0, 0.04),
  ]);
  const crownInst = new THREE.InstancedMesh(
    crownGeom,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.84 }),
    treeMatrices.length
  );
  treeMatrices.forEach((m, idx) => {
    const tm = m.clone();
    const pos = new THREE.Vector3();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    tm.decompose(pos, q, sc);
    const trunkM = new THREE.Matrix4().compose(
      new THREE.Vector3(pos.x, pos.y + 1.5 * sc.y, pos.z),
      q,
      sc
    );
    trunkInst.setMatrixAt(idx, trunkM);
    crownInst.setMatrixAt(idx, m);
  });
  crownInst.castShadow = false;
  group.add(trunkInst, crownInst);

  // ========================================================================
  // 3. ICONIC RED YUGOSLAV K67 MODULAR KIOSKS & SIDEWALK CAFÉ UMBRELLAS!
  // ========================================================================
  const kioskGeom = mergeColoredGeometries([
    // Signature rounded-edge red fiberglass K67 pod
    makeBoxPart(3.1, 2.75, 2.7, 0, 1.45, 0, '#d92824', 0, 0, 0, 0.01),
    makeBoxPart(3.3, 0.35, 2.9, 0, 2.88, 0, '#c2201c', 0, 0, 0, 0),
    makeBoxPart(2.9, 0.25, 2.5, 0, 0.14, 0, '#2a2827', 0, 0, 0, 0),
    // Recessed dark glass display window + white counter shelf
    makeBoxPart(2.3, 1.35, 2.78, 0, 1.65, 0, '#22313f', 0, 0, 0, 0),
    makeBoxPart(2.5, 0.14, 0.45, 0, 0.95, 1.55, '#f2ede4', 0, 0, 0, 0),
    // White awning visor
    makeBoxPart(2.7, 0.12, 0.8, 0, 2.48, 1.55, '#f2ede4', 0.22, 0, 0, 0),
  ]);

  const kioskSpots = [45, 185, 310, 560, 740, 1180, 1460, 2860, 3120];
  const kioskMatrices = [];
  for (let k = 0; k < kioskSpots.length; k++) {
    const pt = track.sampleAt(kioskSpots[k] % track.totalLength);
    if (pt.surface === 'bridge' || pt.surface === 'dirt') continue;
    const side = k % 2 === 0 ? 1 : -1;
    const off = pt.barrierHalfWidth + 2.5;
    const kx = pt.x + pt.rightX * side * off;
    const kz = pt.z + pt.rightZ * side * off;
    const proj = track.projectPoint(kx, kz, null);
    if (proj.dist < proj.barrierHalfWidth + 1.8) continue;
    if (track.isNearTramJunction?.(kx, kz, 2.5)) continue;
    dummy.position.set(kx, pt.y + 0.15, kz);
    dummy.rotation.set(0, pt.yaw + (side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    kioskMatrices.push(dummy.matrix.clone());
  }
  const kioskInst = new THREE.InstancedMesh(
    kioskGeom,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.45 }),
    kioskMatrices.length
  );
  kioskMatrices.forEach((m, idx) => kioskInst.setMatrixAt(idx, m));
  kioskInst.castShadow = !isMobile;
  group.add(kioskInst);

  // Sidewalk Café Umbrellas (Belgrade kafić culture along Terazije, Beton Hala, Kosancicev Venac!)
  const umbrellaGeom = mergeColoredGeometries([
    makeCylinderPart(0.06, 0.06, 2.6, 6, 0, 1.3, 0, '#44403c'),
    makeConePart(1.65, 0.72, 8, 0, 2.65, 0, '#f4efe6', 0, 0, 0, 0.02),
    makeCylinderPart(0.65, 0.65, 0.12, 8, 0, 0.85, 0, '#d6cfc2'),
  ]);
  const umbMatrices = [];
  const umbColors = [new THREE.Color('#e6332a'), new THREE.Color('#f4efe6'), new THREE.Color('#2a7ea6'), new THREE.Color('#f5c518')];
  for (let i = 0; i < N; i += 22) {
    const pt = samples[i];
    if (pt.surface === 'bridge' || pt.surface === 'dirt') continue;
    if (rng() > 0.45) continue;
    const side = rng() > 0.5 ? 1 : -1;
    const off = pt.barrierHalfWidth + 2.3;
    const ux = pt.x + pt.rightX * side * off;
    const uz = pt.z + pt.rightZ * side * off;
    const proj = track.projectPoint(ux, uz, null);
    if (proj.dist < proj.barrierHalfWidth + 1.7) continue;
    if (track.isNearTramJunction?.(ux, uz, 2.0)) continue;
    dummy.position.set(ux, pt.y + pt.curbHeight, uz);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    umbMatrices.push(dummy.matrix.clone());
  }
  if (umbMatrices.length) {
    const umbInst = new THREE.InstancedMesh(
      umbrellaGeom,
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.75 }),
      umbMatrices.length
    );
    umbMatrices.forEach((m, idx) => {
      umbInst.setMatrixAt(idx, m);
      umbInst.setColorAt(idx, umbColors[idx % umbColors.length]);
    });
    umbInst.castShadow = !isMobile;
    group.add(umbInst);
  }

  // ========================================================================
  // 4. INSTANCED BELGRADE STREETLAMPS (Glow warmly at Golden Hour & Dusk!)
  // ========================================================================
  const lampPoleMatrices = [];
  const lampBulbMatrices = [];
  for (let i = 0; i < N; i += 16) {
    const pt = samples[i];
    const side = (Math.floor(i / 16) % 2 === 0) ? 1 : -1;
    const off = pt.barrierHalfWidth + 0.55;
    const lx = pt.x + pt.rightX * side * off;
    const lz = pt.z + pt.rightZ * side * off;
    if (track.isNearTramJunction?.(lx, lz, 1.5)) continue;
    // Local +X rotated by pt.yaw is (-rightX, -rightZ) = inward from side=+1
    const yaw = pt.yaw + (side > 0 ? 0 : Math.PI);

    dummy.position.set(lx, pt.y + pt.curbHeight, lz);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampPoleMatrices.push(dummy.matrix.clone());

    // Bulb hangs slightly inward over the road edge
    const bx = lx - pt.rightX * side * 1.45;
    const bz = lz - pt.rightZ * side * 1.45;
    dummy.position.set(bx, pt.y + 6.9, bz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampBulbMatrices.push(dummy.matrix.clone());
  }

  const poleGeom = mergeColoredGeometries([
    makeCylinderPart(0.11, 0.16, 7.0, 6, 0, 3.5, 0, '#363b40'),
    makeBoxPart(1.8, 0.14, 0.14, 0.85, 6.95, 0, '#363b40'),
  ]);
  const poleInst = new THREE.InstancedMesh(
    poleGeom,
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.65 }),
    lampPoleMatrices.length
  );
  lampPoleMatrices.forEach((m, idx) => poleInst.setMatrixAt(idx, m));
  group.add(poleInst);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#fff4cc',
    emissive: '#ffb84d',
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const bulbInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.32, 7, 6),
    bulbMat,
    lampBulbMatrices.length
  );
  lampBulbMatrices.forEach((m, idx) => bulbInst.setMatrixAt(idx, m));
  group.add(bulbInst);

  // ========================================================================
  // 5. ANIMATED BELGRADE GSP TRAMS (Yellow/Red Tatra KT4 "Katica"!)
  //    Gliding smoothly along a parallel scenic track beside Nemanjina!
  // ========================================================================
  const buildTram = (primaryHex) => {
    const tramParts = [
      makeBoxPart(2.45, 3.0, 13.5, 0, 1.85, 0, primaryHex, 0, 0, 0, 0.01),
      makeBoxPart(2.55, 0.55, 13.7, 0, 0.55, 0, '#2a2826'),
      makeBoxPart(2.52, 0.32, 13.6, 0, 3.35, 0, '#e8e4dc'),
      // Large wraparound tram windows
      makeBoxPart(2.52, 1.15, 11.4, 0, 2.25, 0, '#243442'),
      makeBoxPart(2.1, 1.15, 13.6, 0, 2.25, 0, '#243442'),
      // Iconic Belgrade roof pantograph diamond
      makeBoxPart(1.1, 0.12, 1.6, 0, 4.45, 0.5, '#3b3e42'),
      makeBoxPart(0.1, 1.1, 0.1, 0, 3.9, 0.1, '#3b3e42', 0.4),
      makeBoxPart(0.1, 1.1, 0.1, 0, 3.9, 0.9, '#3b3e42', -0.4),
      // Round headlights & route number box ("2" - iconic Belgrade Circle of Two!)
      makeBoxPart(0.9, 0.45, 0.15, 0, 3.05, 6.78, '#141312'),
      makeCylinderPart(0.22, 0.22, 0.12, 8, -0.75, 1.15, 6.76, '#fff5cc', Math.PI / 2),
      makeCylinderPart(0.22, 0.22, 0.12, 8, 0.75, 1.15, 6.76, '#fff5cc', Math.PI / 2),
    ];
    const m = new THREE.Mesh(
      mergeColoredGeometries(tramParts),
      new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.5 })
    );
    m.castShadow = true;
    return m;
  };

  // Exact Nemanjina tram section s-range (strictly between Slavija and Cerak — NEVER Košutnjak!)
  const tramRange = {
    sStart: track.nemanjinaRange.start + 10,
    sEnd: Math.max(track.nemanjinaRange.start + 60, track.nemanjinaRange.end - 10),
  };
  let tramSeed = 198045;
  const trams = [
    { mesh: buildTram('#e6332a'), phase: 0.18, speed: 0.044 },
    { mesh: buildTram('#f5c518'), phase: 0.72, speed: 0.041 },
  ];
  for (const tr of trams) group.add(tr.mesh);

  const seedTrams = (seed) => {
    tramSeed = (Number(seed) >>> 0) || 198045;
    const trRng = mulberry32(tramSeed ^ 0x51a7);
    trams[0].phase = 0.08 + trRng() * 0.40;
    trams[0].speed = 0.038 + trRng() * 0.018;
    trams[1].phase = 0.52 + trRng() * 0.40;
    trams[1].speed = 0.036 + trRng() * 0.018;
  };
  seedTrams(tramSeed);

  // ========================================================================
  // 6. AUTHENTIC BELGRADE BLUE DIRECTIONAL ROAD SIGNS (Cyrillic + Latin!)
  // ========================================================================
  const addRoadSign = (sPos, side, line1, line2) => {
    const pt = track.sampleAt(sPos % track.totalLength);
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18569c';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#f4f0e8';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 176);
    ctx.fillStyle = '#f4f0e8';
    ctx.font = '900 48px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(line1, 256, 82, 464);
    ctx.fillStyle = '#f5c518';
    ctx.font = '800 34px Consolas, monospace';
    ctx.fillText(line2, 256, 146, 464);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;

    const signGrp = new THREE.Group();
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 2.0, 0.18),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })
    );
    board.position.y = 4.2;
    const postL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 4.2, 6),
      new THREE.MeshStandardMaterial({ color: '#6b7280', flatShading: true })
    );
    postL.position.set(-1.8, 2.1, 0);
    const postR = postL.clone();
    postR.position.x = 1.8;
    signGrp.add(board, postL, postR);

    const off = pt.barrierHalfWidth + 1.4;
    signGrp.position.set(pt.x + pt.rightX * side * off, pt.y, pt.z + pt.rightZ * side * off);
    signGrp.rotation.y = pt.yaw + Math.PI;
    group.add(signGrp);
  };

  addRoadSign(130, 1, 'ТЕРАЗИЈЕ · СЛАВИЈА', 'TERAZIJE → SLAVIJA');
  addRoadSign(track.sector1End + 35, -1, 'ТРГ СЛАВИЈА ↺', 'PAZI GUŽVA · TAKSISTI');
  addRoadSign(track.cerakRange.start - 18, 1, 'ЦЕРАК ВИНОГРАДИ', 'CRNI CERAK · CC #2');
  addRoadSign(track.kosutnjakRange.start - 14, -1, 'КОШУТЊАК · OFF-ROAD', 'SKI STAZA · HAJDUČKA ČESMA');
  addRoadSign(track.sector2End - 50, 1, 'БРАНКОВ МОСТ →', 'NOVI BEOGRAD · GENEX');
  addRoadSign(track.totalLength * 0.80, -1, 'КОСАНЧИЋЕВ ВЕНАЦ', 'KALDRMA · KALEMEGDAN');

  return {
    group,
    reset(seed) {
      if (seed !== undefined && seed !== null) {
        seedTrams(seed);
      } else {
        seedTrams(((Math.random() * 0x7fffffff) | 0) || 198045);
      }
    },
    setMood(mood) {
      bulbMat.emissiveIntensity = mood === 'dusk' ? 3.2 : mood === 'golden' ? 0.9 : 0.12;
    },
    update(dt, worldTime = 0) {
      // Deterministically glide Belgrade GSP trams along parallel median strip beside Nemanjina!
      const span = 0.92; // [0.04, 0.96]
      const period = span * 2;
      for (const tr of trams) {
        const raw = ((tr.phase + worldTime * tr.speed) % period + period) % period;
        const goingForward = raw <= span;
        const t = goingForward ? (0.04 + raw) : (0.96 - (raw - span));
        const s = tramRange.sStart + (tramRange.sEnd - tramRange.sStart) * t;
        const pt = track.sampleAt(s);
        // Safely outside the rally barrier on the right sidewalk tram lane!
        const off = pt.barrierHalfWidth + 2.8;
        tr.mesh.position.set(pt.x + pt.rightX * off, pt.y + 0.25, pt.z + pt.rightZ * off);
        tr.mesh.rotation.y = pt.yaw + (goingForward ? 0 : Math.PI);
      }
    },
  };
}
