import * as THREE from 'three';
import {
  mulberry32,
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeSpherePart,
  clamp,
  wrapAngle,
} from '../utils/geo.js';

const TAXI_HECKLES = [
  'GDE ĆEŠ BRE S TIM JUGOM?!',
  'ALOOO, ŽMIGAVAC JE BESPLATAN!',
  'SLAVIJA STOJI OD JUTROS, BRATE!',
  'ČUVAJ RETROVIZOR, KRALJU!',
  'KUD SI NAVALIO, NISAM TI JA RELI!',
  'POŽURI MALO, TAKSIMETAR KUCA!',
  'SVAKI DAN ISTI HAOS NA SLAVIJI...',
  'KO TI DADE DOZVOLU, MAJSTORE?!',
  'EJ BRE, POLAKO, ODE MI BRANIK!',
  'NE MOŽE OVDE NI PEŠKE, BRATE!',
];

const COURIER_CALLOUTS = {
  wolt: ['PAZI WOLT! 🛵', 'IZLETEO WOLT DOSTAVLJAČ!', 'HLADI SE PLJESKAVICA!'],
  glovo: ['PAZI GLOVO! 🛵', 'IZLETEO GLOVO KURIR!', 'STIGLA DOSTAVA U TRAKU!'],
};

function createPotholeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Outer cracked asphalt ring
  ctx.fillStyle = 'rgba(42, 40, 38, 0.72)';
  ctx.beginPath();
  ctx.moveTo(64, 14);
  ctx.lineTo(96, 24);
  ctx.lineTo(114, 58);
  ctx.lineTo(104, 96);
  ctx.lineTo(66, 114);
  ctx.lineTo(28, 102);
  ctx.lineTo(14, 66);
  ctx.lineTo(26, 28);
  ctx.closePath();
  ctx.fill();

  // Inner deep dark crater
  ctx.fillStyle = '#181716';
  ctx.beginPath();
  ctx.moveTo(64, 28);
  ctx.lineTo(88, 36);
  ctx.lineTo(98, 62);
  ctx.lineTo(86, 88);
  ctx.lineTo(58, 96);
  ctx.lineTo(34, 84);
  ctx.lineTo(28, 56);
  ctx.lineTo(40, 36);
  ctx.closePath();
  ctx.fill();

  // Broken gravel bottom + edge cracks
  ctx.fillStyle = '#3d3934';
  ctx.beginPath();
  ctx.arc(62, 64, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of [
    [16, 60, 4, 54],
    [98, 28, 118, 16],
    [104, 92, 120, 106],
    [32, 98, 18, 116],
  ]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBusSignTexture(lineNum, dest) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121110';
  ctx.fillRect(0, 0, 256, 64);
  // Glowing amber LED Belgrade GSP route display
  ctx.fillStyle = '#ffb81c';
  ctx.font = '900 40px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(lineNum, 10, 34);
  ctx.font = '800 24px Consolas, monospace';
  ctx.fillText(dest, 78, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCourierLogoTexture(brand) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (brand === 'wolt') {
    ctx.fillStyle = '#00c2e8';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#0c1d24';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('WOLT', 64, 66);
  } else {
    ctx.fillStyle = '#ffc244';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = '#00a082';
    ctx.fillRect(0, 92, 128, 36);
    ctx.strokeStyle = '#141312';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 120, 120);
    ctx.fillStyle = '#00a082';
    ctx.font = '900 36px Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GLOVO', 64, 54);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds stylized low-poly Belgrade Taxi Sedan (Yellow or White with glowing TAXI roof sign).
 */
function buildTaxiMesh(bodyColor) {
  const parts = [
    // Lower sedan body
    makeBoxPart(1.80, 0.58, 4.15, 0, 0.58, 0, bodyColor, 0, 0, 0, 0.01),
    // Tapered cabin
    makeBoxPart(1.54, 0.54, 2.05, 0, 1.12, -0.15, bodyColor, 0, 0, 0, 0.01),
    // Windows band
    makeBoxPart(1.57, 0.40, 1.84, 0, 1.12, -0.15, '#2b3e4f', 0, 0, 0, 0),
    makeBoxPart(1.42, 0.40, 2.08, 0, 1.12, -0.15, '#2b3e4f', 0, 0, 0, 0),
    // Bumpers & grille
    makeBoxPart(1.86, 0.18, 0.24, 0, 0.38, 2.08, '#1d1c1b', 0, 0, 0, 0),
    makeBoxPart(1.86, 0.18, 0.24, 0, 0.38, -2.08, '#1d1c1b', 0, 0, 0, 0),
    makeBoxPart(1.20, 0.20, 0.08, 0, 0.62, 2.08, '#1c1b1a', 0, 0, 0, 0),
    // Headlights & Taillights
    makeBoxPart(0.32, 0.18, 0.08, -0.64, 0.63, 2.09, '#fff5cc', 0, 0, 0, 0),
    makeBoxPart(0.32, 0.18, 0.08,  0.64, 0.63, 2.09, '#fff5cc', 0, 0, 0, 0),
    makeBoxPart(0.38, 0.16, 0.08, -0.62, 0.65, -2.09, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.38, 0.16, 0.08,  0.62, 0.65, -2.09, '#e62222', 0, 0, 0, 0),
    // Iconic glowing yellow TAXI BG roof sign!
    makeBoxPart(0.68, 0.22, 0.26, 0, 1.50, -0.10, '#f5c518', 0, 0, 0, 0),
    // 4 wheels
    makeCylinderPart(0.32, 0.32, 0.24, 10, -0.84, 0.32,  1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10,  0.84, 0.32,  1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10, -0.84, 0.32, -1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10,  0.84, 0.32, -1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
  ];
  const mesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })
  );
  return mesh;
}

/**
 * Builds an authentic Belgrade GSP City Bus (Red or Belgrade Blue!) with panoramic front
 * windshield showing a realistic friendly GSP driver at the wheel (reflecting Belgrade's
 * real modern international GSP driver roster — Indian, Syrian/Middle Eastern & local drivers
 * in neat GSP uniform shirts!) + glowing amber LED route display (`53 CERAK`, `31 SLAVIJA`, etc.).
 */
function buildGspBusMesh(bodyColor, lineNum, dest, driverProfile) {
  const group = new THREE.Group();
  const parts = [
    // Main long Belgrade GSP bus hull (10.2m x 2.5m x 2.95m)
    makeBoxPart(2.48, 2.55, 10.2, 0, 1.65, 0, bodyColor, 0, 0, 0, 0.012),
    // Lower dark bumper skirt
    makeBoxPart(2.54, 0.42, 10.35, 0, 0.48, 0, '#222120', 0, 0, 0, 0),
    // Roof AC unit (classic Belgrade Solaris / BMC / Yutong bus AC pod!)
    makeBoxPart(1.85, 0.36, 4.6, 0, 3.08, -0.4, '#dcd8cf', 0, 0, 0, 0),
    // Side panoramic dark tinted windows
    makeBoxPart(2.53, 1.05, 8.6, 0, 2.05, -0.3, '#263848', 0, 0, 0, 0),
    // Rear window & vertical red tail light columns
    makeBoxPart(2.05, 0.95, 0.08, 0, 2.05, -5.12, '#243544', 0, 0, 0, 0),
    makeBoxPart(0.24, 0.72, 0.10, -1.04, 1.05, -5.12, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.24, 0.72, 0.10,  1.04, 1.05, -5.12, '#e62222', 0, 0, 0, 0),
    // Headlights
    makeBoxPart(0.36, 0.22, 0.10, -0.92, 0.82, 5.14, '#fff6cc', 0, 0, 0, 0),
    makeBoxPart(0.36, 0.22, 0.10,  0.92, 0.82, 5.14, '#fff6cc', 0, 0, 0, 0),
    // Recessed front driver cockpit bay (dark interior behind front windshield)
    makeBoxPart(2.12, 1.15, 0.65, 0, 1.92, 4.82, '#1d2228', 0, 0, 0, 0),
    // Friendly stylized GSP Bus Driver sitting on LHD left side (+X = +0.58) in neat GSP shirt!
    // Torso (neat blue GSP driver uniform shirt)
    makeBoxPart(0.52, 0.56, 0.34, 0.58, 1.66, 4.78, '#2b6cb0', 0, 0, 0, 0),
    // Driver head & hair/beard styling (varied authentic Indian / Syrian / Belgrade GSP drivers!)
    makeSpherePart(0.20, 8, 6, 0.58, 2.12, 4.80, driverProfile.skin, 1, 1.08, 1, 0),
    makeSpherePart(0.21, 8, 6, 0.58, 2.20, 4.77, driverProfile.hair, 1.02, 0.75, 1.02, 0),
    // Bus steering wheel in front of driver
    makeCylinderPart(0.24, 0.24, 0.06, 10, 0.58, 1.66, 4.98, '#161616', 0.45, 0, 0, 0),
    // 4 heavy bus wheels
    makeCylinderPart(0.46, 0.46, 0.32, 12, -1.18, 0.46,  3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12,  1.18, 0.46,  3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12, -1.18, 0.46, -3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12,  1.18, 0.46, -3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
  ];

  // Optional neat dark beard for Syrian/Indian drivers where applicable
  if (driverProfile.beard) {
    parts.push(makeBoxPart(0.24, 0.14, 0.14, 0.58, 2.00, 4.93, driverProfile.hair, 0, 0, 0, 0));
  }

  const busMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })
  );
  group.add(busMesh);

  // Translucent front windshield pane so you clearly see the GSP driver waving/driving inside!
  const frontGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(2.16, 1.12),
    new THREE.MeshStandardMaterial({
      color: '#9ec8e6',
      transparent: true,
      opacity: 0.32,
      roughness: 0.1,
      metalness: 0.4,
    })
  );
  frontGlass.position.set(0, 1.92, 5.14);
  group.add(frontGlass);

  // Glowing amber Belgrade GSP LED route display above windshield!
  const ledMat = new THREE.MeshBasicMaterial({ map: createBusSignTexture(lineNum, dest) });
  const frontLed = new THREE.Mesh(new THREE.PlaneGeometry(1.85, 0.38), ledMat);
  frontLed.position.set(0, 2.66, 5.13);
  group.add(frontLed);

  const rearLed = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.32), ledMat);
  rearLed.position.set(0, 2.66, -5.13);
  rearLed.rotation.y = Math.PI;
  group.add(rearLed);

  return group;
}

/**
 * Builds an unmistakable Belgrade Wolt (Sky-Blue Cube) or Glovo (Yellow-Green Cube) Scooter Courier!
 */
function buildCourierMesh(brand, logoTex) {
  const group = new THREE.Group();
  const isWolt = brand === 'wolt';
  const jacketCol = isWolt ? '#00b4d8' : '#f5b82e';
  const scooterCol = isWolt ? '#1e293b' : '#262523';

  const parts = [
    // Scooter frame & floorboard
    makeBoxPart(0.55, 0.42, 1.68, 0, 0.48, 0, scooterCol, 0, 0, 0, 0.01),
    // Front leg shield & handlebar stem
    makeBoxPart(0.56, 0.85, 0.24, 0, 0.82, 0.62, isWolt ? '#0096c7' : '#eab308', -0.15, 0, 0, 0),
    makeBoxPart(0.76, 0.08, 0.08, 0, 1.24, 0.56, '#222120', 0, 0, 0, 0),
    // Headlight
    makeCylinderPart(0.10, 0.10, 0.08, 8, 0, 1.15, 0.74, '#fff8cc', Math.PI / 2, 0, 0, 0),
    // Rider legs, jacket torso & helmet
    makeBoxPart(0.46, 0.62, 0.36, 0, 1.12, -0.05, jacketCol, 0.14, 0, 0, 0),
    makeSpherePart(0.21, 8, 6, 0, 1.62, 0.04, '#181716', 1, 1, 1.05, 0),
    // Wheels
    makeCylinderPart(0.24, 0.24, 0.14, 10, 0, 0.24,  0.66, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.24, 0.24, 0.14, 10, 0, 0.24, -0.66, '#1a1918', 0, 0, Math.PI / 2, 0),
  ];

  const baseMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 })
  );
  group.add(baseMesh);

  // Iconic BIG insulated WOLT (cyan) or GLOVO (yellow/green) cube delivery backpack!
  const boxMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.45 });
  const bagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.56), boxMat);
  bagMesh.position.set(0, 1.28, -0.58);
  group.add(bagMesh);

  return group;
}

/**
 * Living Belgrade Traffic, Slavija-Only Traffic Jam, GSP Buses, Darting Wolt/Glovo Couriers,
 * and Belgrade Potholes ("Rupe po putu") Manager.
 */
export function buildBelgradeTraffic(track, callbacks = {}) {
  const group = new THREE.Group();
  const rng = mulberry32(11000); // Belgrade postal code 11000!

  const vehicles = [];
  const slavijaTaxis = [];

  // ========================================================================
  // 1. SLAVIJA-ONLY TRAFFIC JAM ("da se jedva prolazi, AL SAMO NA SLAVIJI!")
  //    18 dense crawling taxis + 3 GSP buses packed tightly around the actual
  //    Slavija Roundabout (~290m) with narrow slalom gaps so you BARELY squeeze through!
  // ========================================================================
  const slStart = track.slavijaRange.start + 95;
  const slEnd = track.slavijaRange.end - 35;
  const slLen = Math.max(180, slEnd - slStart);

  const gspDrivers = [
    { origin: 'India',  name: 'Rajesh',  skin: '#8d5524', hair: '#141210', beard: true },
    { origin: 'Syria',  name: 'Tariq',   skin: '#b8845a', hair: '#181512', beard: true },
    { origin: 'India',  name: 'Vikram',  skin: '#7c4a21', hair: '#12100e', beard: false },
    { origin: 'Syria',  name: 'Omar',    skin: '#c49269', hair: '#1c1814', beard: true },
    { origin: 'India',  name: 'Arjun',   skin: '#854f23', hair: '#141210', beard: true },
    { origin: 'Syria',  name: 'Karim',   skin: '#ba885e', hair: '#161412', beard: false },
  ];

  // Tightly staggered 2-lane Slavija gridlock: alternating left/right/center with ~2.9m Yugo slalom gaps!
  const jamSlots = [
    { frac: 0.02, lat: -3.3, kind: 'taxi', col: '#f5c518' },
    { frac: 0.06, lat:  3.2, kind: 'taxi', col: '#f0ede4' },
    { frac: 0.11, lat: -0.2, kind: 'taxi', col: '#f5c518' },
    { frac: 0.16, lat: -3.5, kind: 'bus',  col: '#d92626', line: '31', dest: 'SLAVIJA' },
    { frac: 0.22, lat:  3.3, kind: 'taxi', col: '#f5c518' },
    { frac: 0.27, lat: -3.2, kind: 'taxi', col: '#ece8df' },
    { frac: 0.32, lat:  0.5, kind: 'taxi', col: '#f5c518' },
    { frac: 0.37, lat:  3.6, kind: 'taxi', col: '#f0ede4' },
    { frac: 0.43, lat: -3.4, kind: 'taxi', col: '#f5c518' },
    { frac: 0.48, lat:  3.0, kind: 'bus',  col: '#1d5da8', line: '23', dest: 'CERAK' },
    { frac: 0.55, lat: -3.3, kind: 'taxi', col: '#f5c518' },
    { frac: 0.60, lat:  0.1, kind: 'taxi', col: '#ece8df' },
    { frac: 0.65, lat:  3.5, kind: 'taxi', col: '#f5c518' },
    { frac: 0.71, lat: -3.2, kind: 'taxi', col: '#f0ede4' },
    { frac: 0.77, lat: -3.3, kind: 'bus',  col: '#d92626', line: '53', dest: 'CERAK' },
    { frac: 0.84, lat:  3.3, kind: 'taxi', col: '#f5c518' },
    { frac: 0.90, lat: -0.4, kind: 'taxi', col: '#f5c518' },
    { frac: 0.95, lat:  3.4, kind: 'taxi', col: '#ece8df' },
  ];

  let drvIdx = 0;
  for (const slot of jamSlots) {
    const isBus = slot.kind === 'bus';
    const drv = gspDrivers[drvIdx++ % gspDrivers.length];
    const mesh = isBus
      ? buildGspBusMesh(slot.col, slot.line, slot.dest, drv)
      : buildTaxiMesh(slot.col);
    group.add(mesh);

    const v = {
      kind: slot.kind,
      slavijaOnly: true,
      mesh,
      s: slStart + slot.frac * slLen,
      lat: slot.lat,
      baseLat: slot.lat,
      speed: isBus ? 3.2 : 3.8 + rng() * 1.1, // crawling 11-17 km/h Slavija jam!
      halfW: isBus ? 1.32 : 0.96,
      halfL: isBus ? 5.15 : 2.12,
      heckleCooldown: 0,
      label: isBus ? `GSP ${slot.line} (${drv.name})` : 'TAXI BG',
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
    };
    vehicles.push(v);
    if (!isBus) slavijaTaxis.push(v);
  }

  // ========================================================================
  // 2. REGULAR BELGRADE GSP BUSES & ROAMING TAXIS OUTSIDE SLAVIJA
  //    (Spaced cleanly across the rest of the 3.3 km lap — NO jams outside Slavija!)
  // ========================================================================
  const roamingBuses = [
    { frac: 0.12, col: '#d92626', line: '31', dest: 'STUD.TRG' },
    { frac: 0.44, col: '#1d5da8', line: '53', dest: 'CERAK' },     // Iconic Cerak 53 bus right inside Cerak!
    { frac: 0.54, col: '#d92626', line: '23', dest: 'VIDIKOVAC' },
    { frac: 0.71, col: '#1d5da8', line: '37', dest: 'KNEŽEVAC' },
    { frac: 0.91, col: '#d92626', line: '26', dest: 'DORĆOL' },
  ];

  for (const rb of roamingBuses) {
    const drv = gspDrivers[drvIdx++ % gspDrivers.length];
    const mesh = buildGspBusMesh(rb.col, rb.line, rb.dest, drv);
    group.add(mesh);
    vehicles.push({
      kind: 'bus',
      slavijaOnly: false,
      mesh,
      s: track.totalLength * rb.frac,
      lat: 2.35, // stays politely in right lane!
      baseLat: 2.35,
      speed: 13.5 + rng() * 2.5,
      halfW: 1.30,
      halfL: 5.15,
      heckleCooldown: 0,
      label: `GSP ${rb.line} (${drv.name})`,
      x: 0, y: 0, z: 0, yaw: 0,
    });
  }

  const roamingTaxis = [0.08, 0.48, 0.67, 0.87];
  for (let i = 0; i < roamingTaxis.length; i++) {
    const mesh = buildTaxiMesh(i % 2 === 0 ? '#f5c518' : '#f0ede4');
    group.add(mesh);
    const v = {
      kind: 'taxi',
      slavijaOnly: false,
      mesh,
      s: track.totalLength * roamingTaxis[i],
      lat: i % 2 === 0 ? 2.2 : -2.2,
      baseLat: i % 2 === 0 ? 2.2 : -2.2,
      speed: 15.5 + rng() * 3.0,
      halfW: 0.96,
      halfL: 2.12,
      heckleCooldown: 0,
      label: 'TAXI BG',
      x: 0, y: 0, z: 0, yaw: 0,
    };
    vehicles.push(v);
    slavijaTaxis.push(v);
  }

  // ========================================================================
  // 3. WOLT & GLOVO DELIVERY RIDERS (Weaving in streets & darting out from curbs!)
  // ========================================================================
  const woltTex = createCourierLogoTexture('wolt');
  const glovoTex = createCourierLogoTexture('glovo');
  const couriers = [];

  const courierSpecs = [
    { frac: 0.06, brand: 'wolt',  mode: 'darter', startSide:  1 },
    { frac: 0.16, brand: 'glovo', mode: 'weaver', startSide: -1 },
    { frac: 0.28, brand: 'wolt',  mode: 'weaver', startSide:  1 }, // weaving inside Slavija!
    { frac: 0.40, brand: 'glovo', mode: 'darter', startSide: -1 },
    { frac: 0.47, brand: 'wolt',  mode: 'darter', startSide:  1 }, // darting out in Cerak!
    { frac: 0.56, brand: 'glovo', mode: 'weaver', startSide:  1 },
    { frac: 0.68, brand: 'wolt',  mode: 'darter', startSide: -1 },
    { frac: 0.79, brand: 'glovo', mode: 'weaver', startSide:  1 }, // climbing Kaldrma!
    { frac: 0.89, brand: 'wolt',  mode: 'darter', startSide:  1 },
    { frac: 0.95, brand: 'glovo', mode: 'weaver', startSide: -1 },
  ];

  for (let i = 0; i < courierSpecs.length; i++) {
    const cs = courierSpecs[i];
    const mesh = buildCourierMesh(cs.brand, cs.brand === 'wolt' ? woltTex : glovoTex);
    group.add(mesh);
    couriers.push({
      brand: cs.brand,
      mode: cs.mode,
      mesh,
      s: track.totalLength * cs.frac,
      homeS: track.totalLength * cs.frac,
      lat: cs.mode === 'darter' ? cs.startSide * 4.4 : cs.startSide * 1.8,
      startSide: cs.startSide,
      speed: cs.mode === 'darter' ? 9.5 : 13.0 + rng() * 3.5,
      dartState: 'waiting', // 'waiting' | 'darting' | 'done'
      dartTimer: 0,
      phase: rng() * Math.PI * 2,
      warnCooldown: 0,
      x: 0, y: 0, z: 0, yaw: 0,
    });
  }

  // ========================================================================
  // 4. BELGRADE ROAD POTHOLES ("Rupe po putu" — 1 Single InstancedMesh!)
  // ========================================================================
  const potholes = [];
  const potholeCount = 40;
  const phGeom = new THREE.PlaneGeometry(2.05, 1.75);
  phGeom.rotateX(-Math.PI / 2);
  const phMat = new THREE.MeshBasicMaterial({
    map: createPotholeTexture(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
  });
  const phInst = new THREE.InstancedMesh(phGeom, phMat, potholeCount);
  const dummy = new THREE.Object3D();

  for (let i = 0; i < potholeCount; i++) {
    // Keep start/finish straight clean for first 35m; scatter generously through Cerak, Nemanjina, Kolarceva, Savamala!
    const frac = 0.025 + (i / potholeCount) * 0.955;
    const s = track.totalLength * frac;
    const pt = track.sampleAt(s);
    const maxOff = Math.max(1.5, pt.roadHalfWidth - 1.5);
    const lat = (rng() * 2 - 1) * maxOff;
    const px = pt.x + pt.rightX * lat;
    const pz = pt.z + pt.rightZ * lat;
    const py = pt.y + 0.055;
    const sc = 0.8 + rng() * 0.55;

    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(sc, 1, sc);
    dummy.updateMatrix();
    phInst.setMatrixAt(i, dummy.matrix);

    potholes.push({ x: px, y: py, z: pz, r: 1.08 * sc, cooldown: 0 });
  }
  phInst.instanceMatrix.needsUpdate = true;
  group.add(phInst);

  // Active floating taxi speech bubbles (projected to 2D in main loop!)
  const activeBubbles = [];
  let globalHeckleCooldown = 0;
  let globalPotholeCooldown = 0;
  let globalCourierCooldown = 0;

  function placeOnSpline(obj, s, lat, extraYaw = 0) {
    const pt = track.sampleAt(s);
    const wx = pt.x + pt.rightX * lat;
    const wz = pt.z + pt.rightZ * lat;
    const wy = pt.y;
    obj.x = wx;
    obj.y = wy;
    obj.z = wz;
    obj.yaw = pt.yaw + extraYaw;
    obj.mesh.position.set(wx, wy, wz);
    obj.mesh.rotation.y = obj.yaw;
  }

  function resolvePlayerBump(carState, vx, vz, halfW, halfL, isLight = false) {
    const dx = carState.x - vx;
    const dz = carState.z - vz;
    const hitR = (halfW + 0.88);
    const dist2 = dx * dx + dz * dz;
    // Fast radial broadphase first
    const maxR = halfL + 2.0;
    if (dist2 > maxR * maxR) return false;

    // Oriented box check in traffic vehicle's frame (approx with 2 spheres for buses, 1 circle for taxis/scooters!)
    const dist = Math.sqrt(dist2) || 0.01;
    if (dist < hitR + (halfL > 3 ? 1.4 : 0.45)) {
      const nx = dx / dist;
      const nz = dz / dist;
      const push = (hitR + (halfL > 3 ? 1.4 : 0.45) - dist) + 0.12;
      carState.x += nx * push;
      carState.z += nz * push;

      // Forgiving bump: keep forward momentum along open side, bounce gently outward!
      const vn = carState.vx * nx + carState.vz * nz;
      if (vn < 0) {
        const bounce = isLight ? 1.1 : 1.32;
        carState.vx -= nx * vn * bounce;
        carState.vz -= nz * vn * bounce;
        carState.vx *= isLight ? 0.94 : 0.84;
        carState.vz *= isLight ? 0.94 : 0.84;
        carState.impactShake = Math.max(carState.impactShake, isLight ? 0.35 : 0.65);
      }
      return true;
    }
    return false;
  }

  // Initial placement
  for (const v of vehicles) placeOnSpline(v, v.s, v.lat);
  for (const c of couriers) placeOnSpline(c, c.s, c.lat);

  return {
    group,
    activeBubbles,
    reset() {
      activeBubbles.length = 0;
      globalHeckleCooldown = 0;
      globalPotholeCooldown = 0;
      globalCourierCooldown = 0;
      for (const c of couriers) {
        if (c.mode === 'darter') {
          c.s = c.homeS;
          c.lat = c.startSide * 4.4;
          c.dartState = 'waiting';
          c.dartTimer = 0;
          placeOnSpline(c, c.s, c.lat);
        }
      }
    },
    update(carState, dt, timeSec, isRacing) {
      globalHeckleCooldown = Math.max(0, globalHeckleCooldown - dt);
      globalPotholeCooldown = Math.max(0, globalPotholeCooldown - dt);
      globalCourierCooldown = Math.max(0, globalCourierCooldown - dt);

      // Decay active speech bubbles
      for (let i = activeBubbles.length - 1; i >= 0; i--) {
        activeBubbles[i].ttl -= dt;
        if (activeBubbles[i].ttl <= 0) activeBubbles.splice(i, 1);
      }

      // 1. Update Belgrade Taxis & GSP Buses
      for (const v of vehicles) {
        v.heckleCooldown = Math.max(0, v.heckleCooldown - dt);

        if (v.slavijaOnly) {
          // Crawl slowly ONLY inside Slavija Roundabout, looping seamlessly around Slavija!
          v.s += v.speed * dt;
          if (v.s > slEnd) v.s = slStart + (v.s - slEnd);
          // Slight nervous traffic-jam creep weave
          v.lat = v.baseLat + Math.sin(timeSec * 0.7 + v.baseLat) * 0.25;
        } else {
          // Regular Belgrade traffic outside Slavija: skip past Slavija smoothly so Slavija jam stays controlled
          v.s = track.wrapS(v.s + v.speed * dt);
          if (v.s > slStart && v.s < slEnd) {
            v.s = slEnd + 4;
          }
          const pt = track.sampleAt(v.s);
          v.lat = clamp(v.baseLat, -(pt.roadHalfWidth - 1.5), pt.roadHalfWidth - 1.5);
        }

        placeOnSpline(v, v.s, v.lat);

        if (!isRacing) continue;

        // Check proximity for Belgrade Taxi heckling!
        const dCar = Math.hypot(carState.x - v.x, carState.z - v.z);
        if (v.kind === 'taxi' && dCar < 15.5 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 9.0;
          globalHeckleCooldown = 3.2;
          const line = TAXI_HECKLES[Math.floor(Math.random() * TAXI_HECKLES.length)];
          activeBubbles.push({
            vehicle: v,
            text: line,
            ttl: 2.8,
            kind: 'taxi',
          });
          callbacks.onTaxiHeckle?.(line);
        }

        // Friendly bus horn when squeezing right past a GSP Bus!
        if (v.kind === 'bus' && dCar < 11.5 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 10.0;
          globalHeckleCooldown = 3.5;
          callbacks.onBusNear?.(v.label);
        }

        // Physical bump check (multi-point along bus length so you can't clip bus rear/front!)
        if (v.kind === 'bus') {
          const sinB = Math.sin(v.yaw);
          const cosB = Math.cos(v.yaw);
          for (const off of [-3.1, 0, 3.1]) {
            if (resolvePlayerBump(carState, v.x + sinB * off, v.z + cosB * off, 1.32, 1.9, false)) {
              callbacks.onVehicleBump?.('bus');
              break;
            }
          }
        } else {
          if (resolvePlayerBump(carState, v.x, v.z, v.halfW, v.halfL, false)) {
            callbacks.onVehicleBump?.('taxi');
            if (v.heckleCooldown <= 6.5) {
              v.heckleCooldown = 7.5;
              const line = TAXI_HECKLES[Math.floor(Math.random() * TAXI_HECKLES.length)];
              activeBubbles.push({ vehicle: v, text: line, ttl: 2.6, kind: 'taxi' });
              callbacks.onTaxiHeckle?.(line);
            }
          }
        }
      }

      // 2. Update Wolt & Glovo Delivery Riders (street weavers & sudden curb darters!)
      for (const c of couriers) {
        c.warnCooldown = Math.max(0, c.warnCooldown - dt);
        const ptC = track.sampleAt(c.s);
        const maxLat = Math.max(2.0, ptC.roadHalfWidth - 0.8);

        if (c.mode === 'weaver') {
          c.s = track.wrapS(c.s + c.speed * dt);
          // Weaves playfully across the street like a real Belgrade Wolt/Glovo rider!
          const targetLat = Math.sin(timeSec * 1.15 + c.phase) * (maxLat * 0.72);
          const dLat = (targetLat - c.lat) * dt * 2.5;
          c.lat += dLat;
          placeOnSpline(c, c.s, c.lat, -dLat * 1.6);
        } else {
          // DARTER: waits along the curb, then SUDDENLY DARTS OUT into the street when you approach!
          let dsAhead = c.s - carState.s;
          if (dsAhead < -track.totalLength * 0.5) dsAhead += track.totalLength;
          if (dsAhead > track.totalLength * 0.5) dsAhead -= track.totalLength;

          if (c.dartState === 'waiting') {
            placeOnSpline(c, c.s, c.startSide * (maxLat + 0.35), -c.startSide * 0.65);
            if (isRacing && dsAhead > 16 && dsAhead < 48 && carState.speed > 12) {
              c.dartState = 'darting';
              c.dartTimer = 0;
              if (globalCourierCooldown <= 0) {
                globalCourierCooldown = 2.6;
                const lines = COURIER_CALLOUTS[c.brand];
                const txt = lines[Math.floor(Math.random() * lines.length)];
                activeBubbles.push({ vehicle: c, text: txt, ttl: 2.2, kind: c.brand });
                callbacks.onCourierDart?.(c.brand, txt);
              }
            }
          } else if (c.dartState === 'darting') {
            c.dartTimer += dt;
            // Swerves diagonally across into the road then accelerates along the lane!
            c.s = track.wrapS(c.s + c.speed * dt);
            const targetLat = -c.startSide * (maxLat * 0.45);
            const stepLat = (targetLat - c.lat) * clamp(dt * 3.0, 0, 1);
            c.lat += stepLat;
            placeOnSpline(c, c.s, c.lat, clamp(-stepLat * 3.0, -0.55, 0.55));
            if (c.dartTimer > 4.5) {
              c.dartState = 'done';
            }
          } else {
            // Reset once player is far past so next lap has fresh darters!
            c.s = track.wrapS(c.s + c.speed * 0.8 * dt);
            placeOnSpline(c, c.s, c.lat);
            if (Math.abs(dsAhead) > 180) {
              c.s = c.homeS;
              c.lat = c.startSide * 4.4;
              c.dartState = 'waiting';
            }
          }
        }

        if (isRacing && resolvePlayerBump(carState, c.x, c.z, 0.55, 0.95, true)) {
          if (c.warnCooldown <= 0) {
            c.warnCooldown = 3.0;
            const lines = COURIER_CALLOUTS[c.brand];
            const txt = lines[Math.floor(Math.random() * lines.length)];
            activeBubbles.push({ vehicle: c, text: txt, ttl: 2.2, kind: c.brand });
            callbacks.onCourierDart?.(c.brand, txt);
          }
        }
      }

      // 3. Belgrade Road Potholes ("Rupe po putu") Collision Check
      if (isRacing && carState.speed > 5) {
        for (const ph of potholes) {
          if (ph.cooldown > 0) {
            ph.cooldown -= dt;
            continue;
          }
          const dx = carState.x - ph.x;
          const dz = carState.z - ph.z;
          if (dx * dx + dz * dz < (ph.r + 0.62) * (ph.r + 0.62)) {
            ph.cooldown = 1.8;
            // Real suspension jolt + slight speed knock + camera punch!
            carState.impactShake = Math.max(carState.impactShake, 0.75);
            carState.pitch = -0.095;
            carState.roll += (Math.random() > 0.5 ? 1 : -1) * 0.11;
            carState.vx *= 0.93;
            carState.vz *= 0.93;
            carState.potholeJolt = 1.0;

            if (globalPotholeCooldown <= 0) {
              globalPotholeCooldown = 1.2;
              callbacks.onPotholeHit?.();
            }
            break;
          }
        }
      }
    },
  };
}
