import * as THREE from 'three';
import {
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeSpherePart,
  clamp,
} from '../utils/geo.js';
import {
  TAXI_SHOUT_CATALOG,
  TAXI_HORN_PROFILES,
} from '../audio/dopplerTrafficAudio.js';

const TAXI_MALE_HECKLES = TAXI_SHOUT_CATALOG.filter((s) => s.kind === 'heckle' && s.voice === 'male');
const TAXI_FEMALE_HECKLES = TAXI_SHOUT_CATALOG.filter((s) => s.kind === 'heckle' && s.voice === 'female');
const TAXI_BUMP_SHOUTS = TAXI_SHOUT_CATALOG.filter((s) => s.kind === 'bump');

const BUS_CALLOUTS = [
  'NAMASTE BRATE, PAZI NA AUTOBUS!',
  'YALLA HABIBI, NE SECI 31-ICU!',
  'POLAKO BRATE, PUN MI JE 53!',
  'AČA BRATE, GDE ŽURIŠ TOLIKO?!',
  'SHUKRAN BRATE, DOBRO SI PROŠAO!',
  'BRATE, PUTNICI POPADAŠE PO BUSU!',
  'GDE ĆEŠ POD AUTOBUS, MAJSTORE?!',
  'PAZI NA MRTVI UGAO, BRATE!',
  'NE MOŽEŠ KROZ GSP, KRALJU!',
  'LAKŠE MALO, STAJEMO NA STANICI!',
  'HABIBI POLAKO, KLIZAV JE ASFALT!',
  'BHAI POLAKO, VOZIM PUN BUS ZA CERAK!',
];

const COURIER_CALLOUTS = {
  wolt: [
    'PAZI WOLT! 🛵',
    'IZLETEO WOLT DOSTAVLJAČ!',
    'HLADI SE GIROS, SKLANJAJ SE!',
    'PAZI TORBU, UNUTRA SU ĆEVAPI!',
    'ŽURIM NA BANOVO BRDO! 🛵',
    'WOLT NEMA VREMENA ZA KOČENJE!',
    'IZVINI BRATE, DUPLA PORUDŽBINA!',
    'PAZI WOLT, PREČICA KROZ TRAKU!',
  ],
  glovo: [
    'PAZI GLOVO! 🛵',
    'IZLETEO GLOVO KURIR!',
    'HLADI SE PLJESKAVICA SA LUKOM!',
    'STIGLA DOSTAVA U KRUŽNI TOK!',
    'GLOVO IDE KROZ CRVENO! 🛵',
    'ČEKA ME MUŠTERIJA NA VRAČARU!',
    'PAZI SKUTER, PUNA MI JE TORBA!',
    'IZVINI MAJSTORE, KASNI PICA!',
  ],
};

const POTHOLE_LINES = [
  'ODOŠE AMORTIZERI!',
  'PUČE FELNA NA JUGU!',
  'KLASIČNA BEOGRADSKA RUPA!',
  'ODE TRAP U DELOVE!',
  'POZDRAV ZA MAJSTOR MILETA!',
  'JUGO SKOČIO KO KENGUR!',
  'ZALJULJA SE KARBURATOR!',
  'DUBOK KRATER NA ASFALTU!',
];

const GSP_ROUTES = [
  { col: '#d92626', line: '31', dest: 'SLAVIJA' },
  { col: '#1d5da8', line: '53', dest: 'CERAK' },
  { col: '#d92626', line: '23', dest: 'VIDIKOVAC' },
  { col: '#1d5da8', line: '37', dest: 'KNEŽEVAC' },
  { col: '#d92626', line: '26', dest: 'DORĆOL' },
  { col: '#1d5da8', line: '16', dest: 'KARABURMA' },
  { col: '#d92626', line: '95', dest: 'BORČA' },
  { col: '#1d5da8', line: '78', dest: 'BANJICA' },
  { col: '#d92626', line: '83', dest: 'ZEMUN' },
  { col: '#1d5da8', line: 'EKO1', dest: 'VUKOV SP.' },
];

const GSP_DRIVERS = [
  { origin: 'India',     name: 'Rajesh',  skin: '#8d5524', hair: '#141210', shirt: '#2b6cb0', beard: true },
  { origin: 'Syria',     name: 'Tariq',   skin: '#b8845a', hair: '#181512', shirt: '#1e4e8c', beard: true },
  { origin: 'India',     name: 'Vikram',  skin: '#7c4a21', hair: '#12100e', shirt: '#3182ce', beard: false },
  { origin: 'Syria',     name: 'Omar',    skin: '#c49269', hair: '#1c1814', shirt: '#2b6cb0', beard: true },
  { origin: 'India',     name: 'Arjun',   skin: '#854f23', hair: '#141210', shirt: '#2c5282', beard: true },
  { origin: 'Syria',     name: 'Karim',   skin: '#ba885e', hair: '#161412', shirt: '#2b6cb0', beard: false },
  { origin: 'Sri Lanka', name: 'Kasun',   skin: '#76451e', hair: '#100e0d', shirt: '#3182ce', beard: true },
  { origin: 'Syria',     name: 'Sami',    skin: '#bf8d64', hair: '#1a1612', shirt: '#1e4e8c', beard: true },
  { origin: 'India',     name: 'Deepak',  skin: '#8b5222', hair: '#13110f', shirt: '#2b6cb0', beard: false },
  { origin: 'Belgrade',  name: 'Dragan',  skin: '#ddb492', hair: '#4a433d', shirt: '#2c5282', beard: false },
];

const TAXI_PALETTE = [
  '#f5c518', // Klasični žuti BG Taxi
  '#f0ede4', // Beli Beogradski Taxi
  '#f5c518',
  '#cbd5e1', // Srebrni Naxis / Gold
  '#ece8df',
  '#e39ab4', // Pink Taxi
  '#2d2c2b', // Crni Lux BG Taxi
];

function createShuffleBag(items) {
  let bag = [];
  let last = null;
  return () => {
    if (bag.length === 0) {
      bag = items.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      if (bag.length > 1 && bag[bag.length - 1] === last) {
        const swap = Math.floor(Math.random() * (bag.length - 1));
        const tmp = bag[bag.length - 1];
        bag[bag.length - 1] = bag[swap];
        bag[swap] = tmp;
      }
    }
    last = bag.pop();
    return last;
  };
}

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function createPotholeTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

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
  ctx.fillStyle = '#ffb81c';
  ctx.font = '900 38px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(lineNum, 10, 34, 72);
  ctx.font = '800 22px Consolas, monospace';
  ctx.fillText(dest, 88, 34, 160);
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
 * Builds stylized low-poly Belgrade Taxi Sedan (Yellow, White, Silver, Pink, or Lux Black)
 * with animated angry driver leaning out the left window waving a fist when yelling,
 * plus flashing high-beam headlights ("ablendovanje") synced to horn blasts!
 */
function buildTaxiMesh(bodyColor) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const parts = [
    makeBoxPart(1.80, 0.58, 4.15, 0, 0.58, 0, bodyColor, 0, 0, 0, 0.01),
    makeBoxPart(1.54, 0.54, 2.05, 0, 1.12, -0.15, bodyColor, 0, 0, 0, 0.01),
    makeBoxPart(1.57, 0.40, 1.84, 0, 1.12, -0.15, '#2b3e4f', 0, 0, 0, 0),
    makeBoxPart(1.42, 0.40, 2.08, 0, 1.12, -0.15, '#2b3e4f', 0, 0, 0, 0),
    makeBoxPart(1.86, 0.18, 0.24, 0, 0.38, 2.08, '#1d1c1b', 0, 0, 0, 0),
    makeBoxPart(1.86, 0.18, 0.24, 0, 0.38, -2.08, '#1d1c1b', 0, 0, 0, 0),
    makeBoxPart(1.20, 0.20, 0.08, 0, 0.62, 2.08, '#1c1b1a', 0, 0, 0, 0),
    makeBoxPart(0.32, 0.18, 0.08, -0.64, 0.63, 2.09, '#fff5cc', 0, 0, 0, 0),
    makeBoxPart(0.32, 0.18, 0.08,  0.64, 0.63, 2.09, '#fff5cc', 0, 0, 0, 0),
    makeBoxPart(0.38, 0.16, 0.08, -0.62, 0.65, -2.09, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.38, 0.16, 0.08,  0.62, 0.65, -2.09, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.68, 0.22, 0.26, 0, 1.50, -0.10, '#f5c518', 0, 0, 0, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10, -0.84, 0.32,  1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10,  0.84, 0.32,  1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10, -0.84, 0.32, -1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.32, 0.32, 0.24, 10,  0.84, 0.32, -1.26, '#1c1b1a', 0, 0, Math.PI / 2, 0),
  ];
  const bodyMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })
  );
  bodyPivot.add(bodyMesh);

  // High-beam headlight flash overlay (lights up bright when honking / ablendovanje!)
  const flashMat = new THREE.MeshBasicMaterial({
    color: '#fffbeb',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const flashGeom = new THREE.PlaneGeometry(0.46, 0.28);
  const flashL = new THREE.Mesh(flashGeom, flashMat);
  flashL.position.set(0.64, 0.63, 2.15);
  const flashR = new THREE.Mesh(flashGeom, flashMat);
  flashR.position.set(-0.64, 0.63, 2.15);
  bodyPivot.add(flashL, flashR);

  // Angry taxi driver leaning out the left (LHD, +X) window shaking his fist when yelling!
  const isPink = bodyColor === '#e39ab4';
  const driverParts = [
    // Head poking slightly out of driver window
    makeSpherePart(0.15, 7, 6, 0.08, 0.08, 0.0, '#ddb492', 1, 1.08, 1, 0),
    makeSpherePart(0.155, 7, 5, 0.08, 0.14, -0.02, isPink ? '#4a2511' : '#262320', 1.02, 0.72, 1.02, 0),
    // Raised yelling arm + clenched fist
    makeBoxPart(0.32, 0.11, 0.11, 0.22, 0.02, 0.12, isPink ? '#be185d' : '#1f2937', 0, 0, 0.38, 0),
    makeBoxPart(0.11, 0.24, 0.11, 0.36, 0.14, 0.14, '#ddb492', 0, 0, -0.18, 0),
    makeSpherePart(0.085, 6, 5, 0.39, 0.27, 0.15, '#d4a37c', 1, 1, 1, 0),
  ];
  const driverMesh = new THREE.Mesh(
    mergeColoredGeometries(driverParts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 })
  );
  const armPivot = new THREE.Group();
  armPivot.position.set(0.74, 1.08, 0.04);
  armPivot.visible = false;
  armPivot.add(driverMesh);
  bodyPivot.add(armPivot);

  group.userData = { bodyPivot, armPivot, flashMat };
  return group;
}

/**
 * Builds an authentic Belgrade GSP City Bus with panoramic front windshield showing
 * Belgrade's international GSP driver roster (Indian, Syrian, Sri Lankan & local drivers).
 */
function buildGspBusMesh(bodyColor, lineNum, dest, driverProfile) {
  const group = new THREE.Group();
  const parts = [
    makeBoxPart(2.48, 2.55, 10.2, 0, 1.65, 0, bodyColor, 0, 0, 0, 0.012),
    makeBoxPart(2.54, 0.42, 10.35, 0, 0.48, 0, '#222120', 0, 0, 0, 0),
    makeBoxPart(1.85, 0.36, 4.6, 0, 3.08, -0.4, '#dcd8cf', 0, 0, 0, 0),
    makeBoxPart(2.53, 1.05, 8.6, 0, 2.05, -0.3, '#263848', 0, 0, 0, 0),
    makeBoxPart(2.05, 0.95, 0.08, 0, 2.05, -5.12, '#243544', 0, 0, 0, 0),
    makeBoxPart(0.24, 0.72, 0.10, -1.04, 1.05, -5.12, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.24, 0.72, 0.10,  1.04, 1.05, -5.12, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.36, 0.22, 0.10, -0.92, 0.82, 5.14, '#fff6cc', 0, 0, 0, 0),
    makeBoxPart(0.36, 0.22, 0.10,  0.92, 0.82, 5.14, '#fff6cc', 0, 0, 0, 0),
    makeBoxPart(2.12, 1.15, 0.65, 0, 1.92, 4.82, '#1d2228', 0, 0, 0, 0),
    makeBoxPart(0.52, 0.56, 0.34, 0.58, 1.66, 4.78, driverProfile.shirt || '#2b6cb0', 0, 0, 0, 0),
    makeSpherePart(0.20, 8, 6, 0.58, 2.12, 4.80, driverProfile.skin, 1, 1.08, 1, 0),
    makeSpherePart(0.21, 8, 6, 0.58, 2.20, 4.77, driverProfile.hair, 1.02, 0.75, 1.02, 0),
    makeCylinderPart(0.24, 0.24, 0.06, 10, 0.58, 1.66, 4.98, '#161616', 0.45, 0, 0, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12, -1.18, 0.46,  3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12,  1.18, 0.46,  3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12, -1.18, 0.46, -3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.46, 0.46, 0.32, 12,  1.18, 0.46, -3.15, '#1a1918', 0, 0, Math.PI / 2, 0),
  ];

  if (driverProfile.beard) {
    parts.push(makeBoxPart(0.24, 0.14, 0.14, 0.58, 2.00, 4.93, driverProfile.hair, 0, 0, 0, 0));
  }

  const busMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })
  );
  group.add(busMesh);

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
    makeBoxPart(0.55, 0.42, 1.68, 0, 0.48, 0, scooterCol, 0, 0, 0, 0.01),
    makeBoxPart(0.56, 0.85, 0.24, 0, 0.82, 0.62, isWolt ? '#0096c7' : '#eab308', -0.15, 0, 0, 0),
    makeBoxPart(0.76, 0.08, 0.08, 0, 1.24, 0.56, '#222120', 0, 0, 0, 0),
    makeCylinderPart(0.10, 0.10, 0.08, 8, 0, 1.15, 0.74, '#fff8cc', Math.PI / 2, 0, 0, 0),
    makeBoxPart(0.46, 0.62, 0.36, 0, 1.12, -0.05, jacketCol, 0.14, 0, 0, 0),
    makeSpherePart(0.21, 8, 6, 0, 1.62, 0.04, '#181716', 1, 1, 1.05, 0),
    makeCylinderPart(0.24, 0.24, 0.14, 10, 0, 0.24,  0.66, '#1a1918', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.24, 0.24, 0.14, 10, 0, 0.24, -0.66, '#1a1918', 0, 0, Math.PI / 2, 0),
  ];

  const baseMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.6 })
  );
  group.add(baseMesh);

  const boxMat = new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.45 });
  const bagMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.56), boxMat);
  bagMesh.position.set(0, 1.28, -0.58);
  group.add(bagMesh);

  return group;
}

/**
 * Living, Truly Randomized Belgrade Traffic, Dynamic Slavija Jam, Roaming GSP Buses & Taxis,
 * Unpredictable Wolt/Glovo Couriers, and Re-Scattered Potholes ("Rupe po putu")!
 * Everything re-randomizes on boot AND every race restart so no two laps ever feel repetitive!
 */
export function buildBelgradeTraffic(track, callbacks = {}) {
  const group = new THREE.Group();

  const nextMaleTaxiShout = createShuffleBag(TAXI_MALE_HECKLES);
  const nextFemaleTaxiShout = createShuffleBag(TAXI_FEMALE_HECKLES);
  const nextBumpShout = createShuffleBag(TAXI_BUMP_SHOUTS);
  const nextBusCallout = createShuffleBag(BUS_CALLOUTS);
  const nextWoltCallout = createShuffleBag(COURIER_CALLOUTS.wolt);
  const nextGlovoCallout = createShuffleBag(COURIER_CALLOUTS.glovo);
  const nextPotholeLine = createShuffleBag(POTHOLE_LINES);
  const nextDriver = createShuffleBag(GSP_DRIVERS);
  const nextRoute = createShuffleBag(GSP_ROUTES);

  const pickTaxiShout = (vehicle, isBump = false) => {
    if (isBump) return nextBumpShout();
    if (vehicle.isFemale && Math.random() < 0.78) return nextFemaleTaxiShout();
    return nextMaleTaxiShout();
  };

  const makeHornProfile = () => {
    const base = TAXI_HORN_PROFILES[Math.floor(Math.random() * TAXI_HORN_PROFILES.length)];
    const jitter = 0.96 + Math.random() * 0.08;
    return { f1: base.f1 * jitter, f2: base.f2 * jitter, bite: base.bite };
  };

  const slStart = track.slavijaRange.start + 95;
  const slEnd = track.slavijaRange.end - 35;
  const slLen = Math.max(180, slEnd - slStart);
  const kosStart = (track.kosutnjakRange?.start ?? 99999) - 18;
  const kosEnd = (track.kosutnjakRange?.end ?? -1) + 18;

  const isRestricted = (s) => (s > slStart && s < slEnd) || (s > kosStart && s < kosEnd);
  const avoidRestricted = (sVal) => {
    let s = track.wrapS(sVal);
    if (s > slStart && s < slEnd) s = slEnd + 6;
    if (s > kosStart && s < kosEnd) s = kosEnd + 6;
    return track.wrapS(s);
  };

  // Wide city avenues safe for oncoming left-lane Belgrade taxis (skip grid, Slavija jam, forest dirt & narrow kaldrma!)
  const isOncomingAllowed = (s) => {
    const w = track.wrapS(s);
    if (w < 115 || w > track.totalLength - 85) return false;
    if (w > slStart - 28 && w < slEnd + 28) return false;
    if (w > kosStart - 28 && w < kosEnd + 28) return false;
    const pt = track.sampleAt(w);
    return pt.surface !== 'kaldrma' && pt.surface !== 'dirt' && pt.roadHalfWidth >= 5.0;
  };

  const stepOncomingS = (sVal) => {
    let s = track.wrapS(sVal);
    // Walk backward cleanly out of any restricted / narrow section
    if (!isOncomingAllowed(s)) {
      for (let step = 0; step < 36; step++) {
        s = track.wrapS(s - 32);
        if (isOncomingAllowed(s)) break;
      }
    }
    return s;
  };

  const pickRandomOncomingS = () => {
    for (let tries = 0; tries < 50; tries++) {
      const s = 140 + Math.random() * (track.totalLength - 240);
      if (isOncomingAllowed(s)) return s;
    }
    return 240;
  };

  // Pick a random city s position (avoiding start grid, Slavija jam, and Košutnjak forest!)
  const pickRandomCityS = (minStartClear = 80) => {
    for (let tries = 0; tries < 40; tries++) {
      const s = minStartClear + Math.random() * (track.totalLength - minStartClear - 45);
      if (!isRestricted(s)) return s;
    }
    return avoidRestricted(track.totalLength * 0.18);
  };

  const vehicles = [];
  const slavijaPool = [];
  const roamingPool = [];
  const oncomingPool = [];

  // ========================================================================
  // 1. SLAVIJA-ONLY TRAFFIC JAM POOL (15 varied Belgrade taxis + 3 GSP buses)
  // ========================================================================
  for (let i = 0; i < 18; i++) {
    const isBus = i < 3;
    let mesh, label;
    let isFemale = false;
    if (isBus) {
      const rt = nextRoute();
      const drv = nextDriver();
      mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv);
      label = `GSP ${rt.line} (${drv.name})`;
    } else {
      const col = TAXI_PALETTE[Math.floor(Math.random() * TAXI_PALETTE.length)];
      isFemale = col === '#e39ab4';
      mesh = buildTaxiMesh(col);
      label = isFemale ? 'PINK TAXI BG' : 'TAXI BG';
    }
    group.add(mesh);

    const v = {
      kind: isBus ? 'bus' : 'taxi',
      slavijaOnly: true,
      oncoming: false,
      isFemale,
      hornProfile: isBus ? null : makeHornProfile(),
      voicePitch: 0.94 + Math.random() * 0.14,
      mesh,
      s: slStart,
      lat: 0,
      baseLat: 0,
      targetLat: 0,
      speed: isBus ? 3.2 : 4.0,
      surgeAmp: 1.0,
      surgePhase: 0,
      laneTimer: 5,
      halfW: isBus ? 1.32 : 0.96,
      halfL: isBus ? 5.15 : 2.12,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label,
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    slavijaPool.push(v);
  }

  // ========================================================================
  // 2. ROAMING BELGRADE GSP BUSES (5) & TAXIS (5) OUTSIDE SLAVIJA & KOŠUTNJAK
  // ========================================================================
  for (let i = 0; i < 5; i++) {
    const rt = nextRoute();
    const drv = nextDriver();
    const mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv);
    group.add(mesh);
    const v = {
      kind: 'bus',
      slavijaOnly: false,
      oncoming: false,
      isFemale: false,
      hornProfile: null,
      voicePitch: 1.0,
      mesh,
      s: 0,
      lat: 2.3,
      baseLat: 2.3,
      targetLat: 2.3,
      speed: 13.5,
      surgeAmp: 1.2,
      surgePhase: Math.random() * 6.28,
      laneTimer: 6 + Math.random() * 6,
      halfW: 1.30,
      halfL: 5.15,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label: `GSP ${rt.line} (${drv.name})`,
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    roamingPool.push(v);
  }

  for (let i = 0; i < 5; i++) {
    const col = TAXI_PALETTE[Math.floor(Math.random() * TAXI_PALETTE.length)];
    const isFemale = col === '#e39ab4';
    const mesh = buildTaxiMesh(col);
    group.add(mesh);
    const v = {
      kind: 'taxi',
      slavijaOnly: false,
      oncoming: false,
      isFemale,
      hornProfile: makeHornProfile(),
      voicePitch: 0.94 + Math.random() * 0.14,
      mesh,
      s: 0,
      lat: 2.1,
      baseLat: 2.1,
      targetLat: 2.1,
      speed: 16.0,
      surgeAmp: 2.0,
      surgePhase: Math.random() * 6.28,
      laneTimer: 3.5 + Math.random() * 5.5,
      halfW: 0.96,
      halfL: 2.12,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label: isFemale ? 'PINK TAXI BG' : 'TAXI BG',
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    roamingPool.push(v);
  }

  // ========================================================================
  // 2B. ONCOMING BELGRADE TAXIS (4) IN LEFT AVENUE LANE — HUGE DOPPLER FLYBY!
  // ========================================================================
  for (let i = 0; i < 4; i++) {
    const col = TAXI_PALETTE[i % TAXI_PALETTE.length];
    const isFemale = col === '#e39ab4';
    const mesh = buildTaxiMesh(col);
    group.add(mesh);
    const v = {
      kind: 'taxi',
      slavijaOnly: false,
      oncoming: true,
      isFemale,
      hornProfile: makeHornProfile(),
      voicePitch: 0.94 + Math.random() * 0.14,
      mesh,
      s: 0,
      lat: -3.2,
      baseLat: -3.2,
      targetLat: -3.2,
      speed: 13.5,
      surgeAmp: 1.4,
      surgePhase: Math.random() * 6.28,
      laneTimer: 999,
      halfW: 0.96,
      halfL: 2.12,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label: isFemale ? 'PINK TAXI BG' : 'TAXI BG',
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    oncomingPool.push(v);
  }

  // ========================================================================
  // 3. WOLT & GLOVO DELIVERY RIDERS (10 randomized darters, weavers & zippers!)
  // ========================================================================
  const woltTex = createCourierLogoTexture('wolt');
  const glovoTex = createCourierLogoTexture('glovo');
  const couriers = [];

  for (let i = 0; i < 10; i++) {
    const brand = i % 2 === 0 ? 'wolt' : 'glovo';
    const mesh = buildCourierMesh(brand, brand === 'wolt' ? woltTex : glovoTex);
    group.add(mesh);
    couriers.push({
      brand,
      mode: 'weaver',
      mesh,
      s: 0,
      homeS: 0,
      lat: 0,
      startSide: 1,
      speed: 12,
      dartState: 'waiting',
      dartTimer: 0,
      triggerDist: 32,
      weaveFreq: 1.1,
      phase: 0,
      warnCooldown: 0,
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    });
  }

  // ========================================================================
  // 4. BELGRADE ROAD POTHOLES ("Rupe po putu" — dynamically re-scattered!)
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
  group.add(phInst);

  const activeBubbles = [];
  let globalHeckleCooldown = 0;
  let globalHonkCooldown = 0;
  let slavijaAmbientTimer = 0.8;
  let globalPotholeCooldown = 0;
  let globalCourierCooldown = 0;

  function placeOnSpline(obj, s, lat, extraYaw = 0, dt = 0, nominalSpeed = 0) {
    const pt = track.sampleAt(s);
    const wx = pt.x + pt.rightX * lat;
    const wz = pt.z + pt.rightZ * lat;
    const wy = pt.y;
    const yaw = pt.yaw + extraYaw;

    if (dt > 0.0005 && obj.hasPrevPos) {
      const dx = wx - obj.prevX;
      const dy = wy - obj.prevY;
      const dz = wz - obj.prevZ;
      // Guard against spline-wrap / respawn teleports so Doppler never gets a spike!
      if (dx * dx + dz * dz < 144) {
        obj.vx = dx / dt;
        obj.vy = dy / dt;
        obj.vz = dz / dt;
      } else {
        obj.vx = Math.sin(yaw) * nominalSpeed;
        obj.vy = 0;
        obj.vz = Math.cos(yaw) * nominalSpeed;
      }
    } else {
      obj.vx = Math.sin(yaw) * nominalSpeed;
      obj.vy = 0;
      obj.vz = Math.cos(yaw) * nominalSpeed;
    }

    obj.prevX = wx;
    obj.prevY = wy;
    obj.prevZ = wz;
    obj.hasPrevPos = true;

    obj.x = wx;
    obj.y = wy;
    obj.z = wz;
    obj.yaw = yaw;
    obj.mesh.position.set(wx, wy, wz);
    obj.mesh.rotation.y = yaw;
  }

  function triggerTaxiHorn(v, pattern = 'flyby', volumeMul = 1.0) {
    const dur = callbacks.onTaxiHorn?.(v, pattern, volumeMul) || 1.25;
    v.hornFlashTimer = Math.max(v.hornFlashTimer, dur);
    return dur;
  }

  function triggerTaxiYell(v, isBump = false) {
    const shout = pickTaxiShout(v, isBump);
    const dur = callbacks.onTaxiYell?.(v, shout, { isBump }) || 2.1;
    v.yellAnimTimer = Math.max(v.yellAnimTimer, Math.max(2.0, dur + 0.35));
    // Replace any existing bubble on this exact taxi so bubbles stay clean
    for (let i = activeBubbles.length - 1; i >= 0; i--) {
      if (activeBubbles[i].vehicle === v) activeBubbles.splice(i, 1);
    }
    activeBubbles.push({
      vehicle: v,
      text: shout.text,
      ttl: Math.max(2.4, dur + 0.55),
      kind: 'taxi',
      angry: true,
      honking: v.hornFlashTimer > 0.1,
    });
    return shout;
  }

  /**
   * Re-randomizes ALL Belgrade characters, traffic jam slalom gaps, roaming vehicles,
   * oncoming taxis, Wolt/Glovo rider behaviors & spawns, and road potholes!
   */
  function randomizeAll() {
    activeBubbles.length = 0;
    globalHeckleCooldown = 0;
    globalHonkCooldown = 0;
    slavijaAmbientTimer = 0.7;
    globalPotholeCooldown = 0;
    globalCourierCooldown = 0;

    // A. Shuffle Slavija Traffic Jam order + generate a fresh passable slalom lane pattern!
    shuffleInPlace(slavijaPool);
    const laneChoices = [-3.35, 0.0, 3.35];
    let prevLane = Math.floor(Math.random() * 3);
    for (let i = 0; i < slavijaPool.length; i++) {
      const v = slavijaPool[i];
      // Ensure adjacent cars pick different lanes so there is ALWAYS a tight ~2.8m slalom gap!
      const candidates = v.kind === 'bus' ? [0, 2] : [0, 1, 2];
      let laneIdx = candidates[Math.floor(Math.random() * candidates.length)];
      if (laneIdx === prevLane) laneIdx = (laneIdx + 1 + Math.floor(Math.random() * 2)) % 3;
      if (v.kind === 'bus' && laneIdx === 1) laneIdx = prevLane === 0 ? 2 : 0;
      prevLane = laneIdx;

      const jitterFrac = (Math.random() - 0.5) * 0.018;
      const frac = clamp((i + 0.35) / slavijaPool.length + jitterFrac, 0.01, 0.97);
      v.s = slStart + frac * slLen;
      v.baseLat = laneChoices[laneIdx] + (Math.random() - 0.5) * 0.45;
      v.lat = v.baseLat;
      v.targetLat = v.baseLat;
      v.speed = v.kind === 'bus' ? 2.6 + Math.random() * 1.4 : 3.0 + Math.random() * 2.1;
      v.surgeAmp = 0.7 + Math.random() * 1.1;
      v.surgePhase = Math.random() * Math.PI * 2;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      placeOnSpline(v, v.s, v.lat, 0, 0, v.speed);
    }

    // B. Scatter Roaming Belgrade Buses & Taxis randomly across city streets (non-overlapping!)
    const usedS = [];
    const pickSpacedCityS = (minGap = 95) => {
      for (let t = 0; t < 45; t++) {
        const s = pickRandomCityS(95);
        if (usedS.every((u) => Math.abs(u - s) > minGap)) {
          usedS.push(s);
          return s;
        }
      }
      const fallback = pickRandomCityS(95);
      usedS.push(fallback);
      return fallback;
    };

    for (const v of roamingPool) {
      v.s = pickSpacedCityS(105);
      // Keep right-hand traffic predominantly in right lane (+lat) so oncoming taxis stay clean on left (-lat)
      const laneSign = Math.random() > 0.25 ? 1 : -1;
      v.baseLat = laneSign * (v.kind === 'bus' ? 2.35 : 1.95 + Math.random() * 0.65);
      v.lat = v.baseLat;
      v.targetLat = v.baseLat;
      v.speed = v.kind === 'bus' ? 11.5 + Math.random() * 4.5 : 13.5 + Math.random() * 5.5;
      v.surgeAmp = 0.9 + Math.random() * 1.6;
      v.surgePhase = Math.random() * Math.PI * 2;
      v.laneTimer = 3.5 + Math.random() * 6.5;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      placeOnSpline(v, v.s, v.lat, 0, 0, v.speed);
    }

    // B2. Place 4 Oncoming Belgrade Taxis along wide boulevards (Terazije, Nemanjina, Brankov Most, Vasina)!
    // First taxi sits ~240-360m ahead on Terazije so players experience an iconic Doppler flyby within seconds of launch!
    const preferredOncomingS = [
      250 + Math.random() * 110,
      slEnd + 160 + Math.random() * 120,
      track.totalLength * 0.68 + Math.random() * 140,
      track.totalLength * 0.89 + Math.random() * 90,
    ];
    for (let i = 0; i < oncomingPool.length; i++) {
      const v = oncomingPool[i];
      const cand = preferredOncomingS[i];
      v.s = isOncomingAllowed(cand) ? cand : pickRandomOncomingS();
      const pt = track.sampleAt(v.s);
      v.baseLat = -(pt.roadHalfWidth - 1.55);
      v.lat = v.baseLat;
      v.targetLat = v.baseLat;
      v.speed = 11.5 + Math.random() * 4.5;
      v.surgeAmp = 0.8 + Math.random() * 1.0;
      v.surgePhase = Math.random() * Math.PI * 2;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      placeOnSpline(v, v.s, v.lat, Math.PI, 0, v.speed);
    }

    // C. Randomize Wolt & Glovo Couriers (modes, sides, spawn spots, trigger distances, speeds!)
    const modeBag = shuffleInPlace([
      'darter', 'darter', 'darter', 'darter',
      'weaver', 'weaver', 'weaver',
      'zipper', 'zipper', 'darter',
    ]);
    for (let i = 0; i < couriers.length; i++) {
      const c = couriers[i];
      c.mode = modeBag[i];
      c.startSide = Math.random() > 0.5 ? 1 : -1;
      c.s = pickRandomCityS(75);
      c.homeS = c.s;
      c.speed =
        c.mode === 'darter'
          ? 8.5 + Math.random() * 3.5
          : c.mode === 'zipper'
          ? 15.0 + Math.random() * 4.8
          : 11.5 + Math.random() * 4.2;
      c.lat = c.mode === 'darter' ? c.startSide * 4.3 : (Math.random() * 2 - 1) * 2.4;
      c.dartState = 'waiting';
      c.dartTimer = 0;
      c.triggerDist = 18 + Math.random() * 34;
      c.weaveFreq = 0.75 + Math.random() * 0.9;
      c.phase = Math.random() * Math.PI * 2;
      c.warnCooldown = 0;
      c.hasPrevPos = false;
      placeOnSpline(c, c.s, c.lat, 0, 0, c.speed);
    }

    // D. Re-scatter all 40 Belgrade Potholes ("Rupe po putu") across the full 3.8km circuit!
    potholes.length = 0;
    for (let i = 0; i < potholeCount; i++) {
      const bandMin = 0.025 + (i / potholeCount) * 0.94;
      const bandSpan = 0.94 / potholeCount;
      const frac = bandMin + Math.random() * bandSpan;
      const s = track.totalLength * frac;
      const pt = track.sampleAt(s);
      const maxOff = Math.max(1.4, pt.roadHalfWidth - 1.45);
      const lat = (Math.random() * 2 - 1) * maxOff;
      const px = pt.x + pt.rightX * lat;
      const pz = pt.z + pt.rightZ * lat;
      const py = pt.y + 0.055;
      const sc = 0.78 + Math.random() * 0.58;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      phInst.setMatrixAt(i, dummy.matrix);

      potholes.push({ x: px, y: py, z: pz, r: 1.06 * sc, cooldown: 0 });
    }
    phInst.instanceMatrix.needsUpdate = true;
  }

  function resolvePlayerBump(carState, vx, vz, halfW, halfL, isLight = false) {
    const dx = carState.x - vx;
    const dz = carState.z - vz;
    const hitR = halfW + 0.88;
    const dist2 = dx * dx + dz * dz;
    const maxR = halfL + 2.0;
    if (dist2 > maxR * maxR) return false;

    const dist = Math.sqrt(dist2) || 0.01;
    if (dist < hitR + (halfL > 3 ? 1.4 : 0.45)) {
      const nx = dx / dist;
      const nz = dz / dist;
      const push = hitR + (halfL > 3 ? 1.4 : 0.45) - dist + 0.12;
      carState.x += nx * push;
      carState.z += nz * push;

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

  // Initial randomized Belgrade world!
  randomizeAll();

  return {
    group,
    activeBubbles,
    vehicles,
    reset: randomizeAll,
    getSnapshot() {
      return {
        slavijaFirst3: slavijaPool.slice(0, 3).map((v) => ({ kind: v.kind, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        roamingFirst3: roamingPool.slice(0, 3).map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        oncomingFirst3: oncomingPool.slice(0, 3).map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.lat * 10) / 10, vx: Math.round(v.vx), vz: Math.round(v.vz) })),
        couriersFirst3: couriers.slice(0, 3).map((c) => ({ brand: c.brand, mode: c.mode, s: Math.round(c.s), side: c.startSide })),
        pothole0: potholes[0] ? { x: Math.round(potholes[0].x), z: Math.round(potholes[0].z) } : null,
      };
    },
    update(carState, dt, timeSec, isRacing) {
      globalHeckleCooldown = Math.max(0, globalHeckleCooldown - dt);
      globalHonkCooldown = Math.max(0, globalHonkCooldown - dt);
      globalPotholeCooldown = Math.max(0, globalPotholeCooldown - dt);
      globalCourierCooldown = Math.max(0, globalCourierCooldown - dt);

      for (let i = activeBubbles.length - 1; i >= 0; i--) {
        activeBubbles[i].ttl -= dt;
        if (activeBubbles[i].ttl <= 0) activeBubbles.splice(i, 1);
      }

      const carVx = carState.vx || 0;
      const carVz = carState.vz || 0;

      // 1. Update Belgrade Taxis & GSP Buses (Slavija jam, roaming & oncoming boulevards)
      const nearbySlavijaTaxis = [];

      for (const v of vehicles) {
        v.heckleCooldown = Math.max(0, v.heckleCooldown - dt);
        v.honkCooldown = Math.max(0, v.honkCooldown - dt);
        v.whooshCooldown = Math.max(0, v.whooshCooldown - dt);
        v.hornFlashTimer = Math.max(0, v.hornFlashTimer - dt);
        v.yellAnimTimer = Math.max(0, v.yellAnimTimer - dt);

        let curSpeed = v.speed;
        if (v.slavijaOnly) {
          // Organic stop-and-go Slavija traffic jam waves!
          curSpeed = Math.max(0.7, v.speed + Math.sin(timeSec * 0.95 + v.surgePhase) * v.surgeAmp);
          v.s += curSpeed * dt;
          if (v.s > slEnd) {
            v.s = slStart + (v.s - slEnd);
            v.hasPrevPos = false;
          }
          v.lat = v.baseLat + Math.sin(timeSec * 0.72 + v.surgePhase) * 0.32;
          placeOnSpline(v, v.s, v.lat, 0, dt, curSpeed);
        } else if (v.oncoming) {
          // Oncoming Belgrade taxi in outer left lane — massive high-closing-speed Doppler flyby!
          curSpeed = Math.max(9.0, v.speed + Math.sin(timeSec * 0.55 + v.surgePhase) * v.surgeAmp);
          const nextS = stepOncomingS(v.s - curSpeed * dt);
          if (Math.abs(nextS - v.s) > 25) v.hasPrevPos = false;
          v.s = nextS;
          const pt = track.sampleAt(v.s);
          const desiredLat = -(pt.roadHalfWidth - 1.55);
          v.lat += (desiredLat - v.lat) * clamp(dt * 3.0, 0, 1);
          placeOnSpline(v, v.s, v.lat, Math.PI, dt, curSpeed);
        } else {
          // Dynamic roaming Belgrade traffic with organic lane changes & speed modulation!
          curSpeed = Math.max(8.0, v.speed + Math.sin(timeSec * 0.45 + v.surgePhase) * v.surgeAmp);
          const nextS = avoidRestricted(v.s + curSpeed * dt);
          if (Math.abs(nextS - v.s) > 25) v.hasPrevPos = false;
          v.s = nextS;
          const pt = track.sampleAt(v.s);
          const maxLat = Math.max(1.5, pt.roadHalfWidth - 1.55);

          v.laneTimer -= dt;
          if (v.laneTimer <= 0) {
            v.laneTimer = 4.5 + Math.random() * 6.5;
            // Keep mostly in right/center lanes so oncoming traffic has room on the left
            if (v.kind === 'taxi' || Math.random() < 0.35) {
              const target = Math.random() > 0.28 ? clamp(1.85 + Math.random() * 0.85, 1.3, maxLat) : -0.4 + Math.random() * 0.9;
              v.targetLat = target;
            }
          }
          const clampedTarget = clamp(v.targetLat, -maxLat, maxLat);
          const dLat = (clampedTarget - v.lat) * clamp(dt * 1.8, 0, 1);
          v.lat += dLat;
          placeOnSpline(v, v.s, v.lat, 0, dt, curSpeed);
        }

        // Animate angry taxi driver leaning out the window + flashing high-beams + horn rumble!
        if (v.kind === 'taxi' && v.mesh.userData) {
          const { bodyPivot, armPivot, flashMat } = v.mesh.userData;
          if (armPivot) {
            if (v.yellAnimTimer > 0) {
              armPivot.visible = true;
              const env = clamp(v.yellAnimTimer * 2.5, 0, 1);
              armPivot.scale.setScalar(env);
              armPivot.rotation.z = Math.sin(timeSec * 20 + v.surgePhase) * 0.34;
              armPivot.rotation.x = Math.cos(timeSec * 15 + v.surgePhase) * 0.16;
            } else {
              armPivot.visible = false;
            }
          }
          if (flashMat) {
            if (v.hornFlashTimer > 0) {
              const blink = Math.sin(timeSec * 28 + v.surgePhase) > -0.25 ? 0.95 : 0.25;
              flashMat.opacity = blink;
            } else {
              flashMat.opacity = 0.0;
            }
          }
          if (bodyPivot) {
            if (v.hornFlashTimer > 0 || v.yellAnimTimer > 0) {
              bodyPivot.position.y = Math.abs(Math.sin(timeSec * 26 + v.surgePhase)) * 0.032;
              bodyPivot.rotation.z = Math.sin(timeSec * 18 + v.surgePhase) * 0.022;
            } else {
              bodyPivot.position.y = 0;
              bodyPivot.rotation.z = 0;
            }
          }
        }

        if (!isRacing) continue;

        const dx = v.x - carState.x;
        const dz = v.z - carState.z;
        const dCar = Math.hypot(dx, dz);
        const safeD = Math.max(dCar, 0.1);
        const ux = dx / safeD;
        const uz = dz / safeD;
        // Positive closingSpeed = player and vehicle are rapidly approaching each other!
        const closingSpeed = (carVx - v.vx) * ux + (carVz - v.vz) * uz;
        const relSpeed = Math.hypot(carVx - v.vx, carVz - v.vz);

        if (v.kind === 'taxi' && v.slavijaOnly && dCar < 78) {
          nearbySlavijaTaxis.push({ v, dCar });
        }

        // ---- A. EARLY APPROACH HORN BLAST (Starts 18-56m ahead so the LONG blast sweeps right through the Doppler flyby!) ----
        if (
          v.kind === 'taxi' &&
          v.honkCooldown <= 0 &&
          globalHonkCooldown <= 0 &&
          dCar > 14 &&
          dCar < (v.oncoming ? 58 : 44) &&
          closingSpeed > (v.oncoming ? 14 : 9.5)
        ) {
          v.honkCooldown = v.oncoming ? 5.5 : 6.5 + Math.random() * 3.0;
          globalHonkCooldown = 0.75 + Math.random() * 0.55;
          const pattern = v.oncoming
            ? 'flyby'
            : closingSpeed > 18
            ? (Math.random() < 0.65 ? 'flyby' : 'rage')
            : (Math.random() < 0.5 ? 'rage' : 'double');
          triggerTaxiHorn(v, pattern, 1.0);
        }

        // ---- B. ANGRY TAXI DRIVER YELLING OUT THE WINDOW (Synced Serbian voice + Doppler + Fist wave + Bubble!) ----
        // Triggers slightly ahead (~24-38m) when closing fast so the 1.8s shout bends pitch as you fly past,
        // OR immediately when passing close (< 18m) in Slavija jam / side-by-side!
        const yellClosingTrigger = dCar < (v.oncoming ? 40 : 32) && closingSpeed > 12.5;
        const yellCloseTrigger = dCar < 17.5;
        if (
          v.kind === 'taxi' &&
          (yellClosingTrigger || yellCloseTrigger) &&
          v.heckleCooldown <= 0 &&
          globalHeckleCooldown <= 0
        ) {
          v.heckleCooldown = 6.5 + Math.random() * 3.0;
          globalHeckleCooldown = 2.0 + Math.random() * 0.9;
          if (v.honkCooldown <= 0 && v.hornFlashTimer <= 0.08 && Math.random() < 0.75) {
            v.honkCooldown = 5.5;
            triggerTaxiHorn(v, closingSpeed > 12 ? 'flyby' : 'rage', 0.95);
          }
          triggerTaxiYell(v, false);
        }

        // ---- C. HIGH-SPEED FLYBY AERODYNAMIC WHOOSH ----
        if (dCar < 8.8 && relSpeed > 19.0 && v.whooshCooldown <= 0) {
          v.whooshCooldown = 4.5;
          callbacks.onFlybyWhoosh?.(v, clamp(relSpeed / 42, 0.35, 1.0));
        }

        // ---- D. GSP BUS APPROACH HORN & CALLOUT ----
        if (v.kind === 'bus' && dCar < 36 && closingSpeed > 10 && v.honkCooldown <= 0) {
          v.honkCooldown = 9.0 + Math.random() * 3.0;
          callbacks.onBusNear?.(v, v.label, null);
        }
        if (v.kind === 'bus' && dCar < 15.5 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 9.5 + Math.random() * 3.5;
          globalHeckleCooldown = 2.8 + Math.random() * 1.0;
          const line = nextBusCallout();
          activeBubbles.push({ vehicle: v, text: line, ttl: 2.6, kind: 'bus' });
          if (v.honkCooldown <= 6.0) {
            v.honkCooldown = 8.5;
            callbacks.onBusNear?.(v, v.label, line);
          }
        }

        if (v.kind === 'bus') {
          const sinB = Math.sin(v.yaw);
          const cosB = Math.cos(v.yaw);
          for (const off of [-3.1, 0, 3.1]) {
            if (resolvePlayerBump(carState, v.x + sinB * off, v.z + cosB * off, 1.32, 1.9, false)) {
              callbacks.onVehicleBump?.('bus', v);
              if (v.heckleCooldown <= 6.5) {
                v.heckleCooldown = 8.0;
                const line = nextBusCallout();
                activeBubbles.push({ vehicle: v, text: line, ttl: 2.5, kind: 'bus' });
              }
              break;
            }
          }
        } else {
          if (resolvePlayerBump(carState, v.x, v.z, v.halfW, v.halfL, false)) {
            callbacks.onVehicleBump?.('taxi', v);
            if (v.honkCooldown <= 4.0) {
              v.honkCooldown = 5.0;
              triggerTaxiHorn(v, 'bump', 1.1);
            }
            if (v.heckleCooldown <= 4.5) {
              v.heckleCooldown = 6.0;
              globalHeckleCooldown = Math.max(globalHeckleCooldown, 1.6);
              triggerTaxiYell(v, true);
            }
          }
        }
      }

      // ---- E. LIVING SLAVIJA ROUNDABOUT IMPATIENT HONKING CHORUS (3D Spatial + Doppler!) ----
      if (isRacing && nearbySlavijaTaxis.length > 0) {
        slavijaAmbientTimer -= dt;
        if (slavijaAmbientTimer <= 0) {
          slavijaAmbientTimer = 1.2 + Math.random() * 1.4;
          const ready = nearbySlavijaTaxis.filter((x) => x.v.honkCooldown <= 0 && x.dCar > 7);
          if (ready.length > 0) {
            const pick = ready[Math.floor(Math.random() * ready.length)].v;
            pick.honkCooldown = 4.5 + Math.random() * 3.0;
            triggerTaxiHorn(pick, Math.random() < 0.55 ? 'double' : 'short', 0.85);
          }
        }
      }

      // 2. Update Wolt & Glovo Delivery Riders (darters, weavers & lane-splitters!)
      for (const c of couriers) {
        c.warnCooldown = Math.max(0, c.warnCooldown - dt);
        const ptC = track.sampleAt(c.s);
        const maxLat = Math.max(2.0, ptC.roadHalfWidth - 0.8);

        if (c.mode === 'weaver') {
          const prevS = c.s;
          c.s = track.wrapS(c.s + c.speed * dt);
          if (c.s > kosStart && c.s < kosEnd) c.s = kosEnd + 6;
          if (Math.abs(c.s - prevS) > 25) c.hasPrevPos = false;
          const targetLat = Math.sin(timeSec * c.weaveFreq + c.phase) * (maxLat * 0.76);
          const dLat = (targetLat - c.lat) * dt * 2.6;
          c.lat += dLat;
          placeOnSpline(c, c.s, c.lat, -dLat * 1.6, dt, c.speed);
        } else if (c.mode === 'zipper') {
          // Fast Belgrade lane-splitter cutting near center & darting slightly left/right!
          const prevS = c.s;
          c.s = track.wrapS(c.s + c.speed * dt);
          if (c.s > kosStart && c.s < kosEnd) c.s = kosEnd + 6;
          if (Math.abs(c.s - prevS) > 25) c.hasPrevPos = false;
          const targetLat = Math.sin(timeSec * (c.weaveFreq * 1.45) + c.phase) * 1.35;
          const dLat = (targetLat - c.lat) * dt * 3.4;
          c.lat += dLat;
          placeOnSpline(c, c.s, c.lat, -dLat * 1.9, dt, c.speed);
        } else {
          // DARTER: hides near curb, suddenly jumps out at randomized distance!
          let dsAhead = c.s - carState.s;
          if (dsAhead < -track.totalLength * 0.5) dsAhead += track.totalLength;
          if (dsAhead > track.totalLength * 0.5) dsAhead -= track.totalLength;

          if (c.dartState === 'waiting') {
            placeOnSpline(c, c.s, c.startSide * (maxLat + 0.35), -c.startSide * 0.65, dt, 0);
            if (isRacing && dsAhead > 14 && dsAhead < c.triggerDist && carState.speed > 10) {
              c.dartState = 'darting';
              c.dartTimer = 0;
              if (globalCourierCooldown <= 0) {
                globalCourierCooldown = 2.4 + Math.random() * 1.0;
                const txt = c.brand === 'wolt' ? nextWoltCallout() : nextGlovoCallout();
                activeBubbles.push({ vehicle: c, text: txt, ttl: 2.3, kind: c.brand });
                callbacks.onCourierDart?.(c, c.brand, txt);
              }
            }
          } else if (c.dartState === 'darting') {
            c.dartTimer += dt;
            c.s = track.wrapS(c.s + c.speed * dt);
            const targetLat = -c.startSide * (maxLat * (0.28 + (c.phase % 0.45)));
            const stepLat = (targetLat - c.lat) * clamp(dt * 3.0, 0, 1);
            c.lat += stepLat;
            placeOnSpline(c, c.s, c.lat, clamp(-stepLat * 3.0, -0.55, 0.55), dt, c.speed);
            if (c.dartTimer > 4.5) {
              c.dartState = 'done';
            }
          } else {
            c.s = track.wrapS(c.s + c.speed * 0.8 * dt);
            placeOnSpline(c, c.s, c.lat, 0, dt, c.speed * 0.8);
            // Once passed far behind, re-spawn at a BRAND NEW random Belgrade location & side!
            if (Math.abs(dsAhead) > 190) {
              c.s = pickRandomCityS(90);
              c.homeS = c.s;
              c.startSide = Math.random() > 0.5 ? 1 : -1;
              c.triggerDist = 18 + Math.random() * 34;
              c.lat = c.startSide * 4.3;
              c.dartState = 'waiting';
              c.hasPrevPos = false;
            }
          }
        }

        if (isRacing && resolvePlayerBump(carState, c.x, c.z, 0.55, 0.95, true)) {
          if (c.warnCooldown <= 0) {
            c.warnCooldown = 3.0;
            const txt = c.brand === 'wolt' ? nextWoltCallout() : nextGlovoCallout();
            activeBubbles.push({ vehicle: c, text: txt, ttl: 2.2, kind: c.brand });
            callbacks.onCourierDart?.(c, c.brand, txt);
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
            carState.impactShake = Math.max(carState.impactShake, 0.75);
            carState.pitch = -0.095;
            carState.roll += (Math.random() > 0.5 ? 1 : -1) * 0.11;
            carState.vx *= 0.93;
            carState.vz *= 0.93;
            carState.potholeJolt = 1.0;

            if (globalPotholeCooldown <= 0) {
              globalPotholeCooldown = 1.2;
              callbacks.onPotholeHit?.(nextPotholeLine());
            }
            break;
          }
        }
      }
    },
  };
}
