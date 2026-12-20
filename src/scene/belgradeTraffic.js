import * as THREE from 'three';
import {
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeSpherePart,
  clamp,
  lerp,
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
  'NE MOŽEŠ KROZ PLAVI GSP, KRALJU!',
  'LAKŠE MALO, STAJEMO NA STANICI!',
  'HABIBI POLAKO, KLIZAV JE ASFALT!',
  'BHAI POLAKO, VOZIM PUN BUS ZA CERAK!',
];

const TRAM_CALLOUTS = [
  'CING-CING! PAZI ŠINE, MAJSTORE!',
  'KRUG DVOJKE IMA PREDNOST, BRATE!',
  'NE MOŽEŠ KROZ TRAMVAJ, KRALJU!',
  'SKLONI SE SA ŠINA, KASNI SEDMICA!',
  'ZVR-ZVR! TEŽAK SAM 20 TONA, BRATE!',
  'PAZI TRAMVAJ, NE MOGU DA SKRENEM!',
  'ALOOO, NISAM NA GUMAMA NEGO NA ŠINAMA!',
  'POLAKO S TIM JUGOM, ODE PANTOGRAF!',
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

// Authentic Belgrade GSP Bus Fleet grouped by real Belgrade corridors!
const GSP_SLAVIJA_ROUTES = [
  { col: '#135cc9', stripe: '#f2f5fa', line: '31', dest: 'SLAVIJA',    isBlue: true },
  { col: '#1868db', stripe: '#f2f5fa', line: '78', dest: 'BANJICA',    isBlue: true },
  { col: '#d92626', stripe: '#ece8df', line: '83', dest: 'ZEMUN',      isBlue: false },
  { col: '#1665d8', stripe: '#f2f5fa', line: '48', dest: 'MILJAKOVAC', isBlue: true },
];

const GSP_CORRIDOR_BUS_SPECS = [
  // Centar: Kolarčeva -> Terazije -> Kralja Milana & Studentski Trg -> Vasina
  { corridorKey: 'centar',  col: '#135cc9', stripe: '#f2f5fa', line: '31',   dest: 'KONJARNIK',       isBlue: true },
  { corridorKey: 'centar',  col: '#1665d8', stripe: '#f2f5fa', line: '26',   dest: 'DORĆOL',          isBlue: true },
  // Cerak Vinogradi (strictly before Košutnjak Off-Road!)
  { corridorKey: 'cerak',   col: '#135cc9', stripe: '#f2f5fa', line: '52',   dest: 'CERAK VINOGRADI', isBlue: true },
  { corridorKey: 'cerak',   col: '#1665d8', stripe: '#f2f5fa', line: '53',   dest: 'VIDIKOVAC',       isBlue: true },
  // Brankov Most & Ušće (strictly before Kosančićev Venac kaldrma!)
  { corridorKey: 'brankov', col: '#1665d8', stripe: '#f2f5fa', line: '16',   dest: 'KARABURMA',       isBlue: true },
  { corridorKey: 'brankov', col: '#135cc9', stripe: '#f2f5fa', line: '95',   dest: 'BORČA',           isBlue: true },
  { corridorKey: 'brankov', col: '#1868db', stripe: '#f2f5fa', line: 'EKO1', dest: 'VUKOV SP.',       isBlue: true },
];

// Iconic Belgrade GSP Tram Specs — strictly on real Belgrade tram streets (Nemanjina, Savamala/Karađorđeva, Kalemegdan)!
// NEVER in Košutnjak, Cerak, Terazije, Kralja Milana, Brankov Most, Ušće, or Kosančićev Venac kaldrma!
const TRAM_CORRIDOR_SPECS = [
  { corridorKey: 'nemanjina',  col: '#135cc9', stripe: '#f2f5fa', line: '7',  dest: 'BLOK 45' },
  { corridorKey: 'nemanjina',  col: '#1665d8', stripe: '#f2f5fa', line: '12', dest: 'BANOVO BRDO' },
  { corridorKey: 'savamala',   col: '#d92626', stripe: '#f2ede4', line: '2',  dest: 'KRUG DVOJKE' },
  { corridorKey: 'savamala',   col: '#eab308', stripe: '#1e293b', line: '11', dest: 'KALEMEGDAN' },
  { corridorKey: 'kalemegdan', col: '#d92626', stripe: '#f2ede4', line: '2',  dest: 'KRUG DVOJKE' },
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

function shuffleInPlace(arr, rand = Math.random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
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
 * Builds an authentic Belgrade GSP City Bus ("Beogradska plava" Blue or Classic Red)
 * with crisp white roof/stripe trim and panoramic front windshield showing Belgrade's GSP drivers.
 */
function buildGspBusMesh(bodyColor, lineNum, dest, driverProfile, stripeColor = '#f2f5fa') {
  const group = new THREE.Group();
  const parts = [
    makeBoxPart(2.48, 2.55, 10.2, 0, 1.65, 0, bodyColor, 0, 0, 0, 0.012),
    // Crisp white/cream Belgrade GSP upper & lower livery stripes
    makeBoxPart(2.52, 0.22, 10.24, 0, 2.86, 0, stripeColor, 0, 0, 0, 0),
    makeBoxPart(2.52, 0.14, 10.24, 0, 1.32, 0, stripeColor, 0, 0, 0, 0),
    makeBoxPart(2.54, 0.42, 10.35, 0, 0.48, 0, '#222120', 0, 0, 0, 0),
    makeBoxPart(1.85, 0.36, 4.6, 0, 3.10, -0.4, '#e6e4de', 0, 0, 0, 0),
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
 * Builds an articulated 2-section Belgrade GSP Tram (Red/Cream Tatra KT4 "Katica",
 * Belgrade Blue modern tram, or Yellow Basel "Švajcarac") with roof pantograph & LED route sign!
 */
function buildTramMesh(bodyColor, stripeColor, lineNum, dest) {
  const group = new THREE.Group();
  const parts = [
    // Front & rear articulated car sections
    makeBoxPart(2.40, 2.75, 6.4, 0, 1.78,  3.55, bodyColor, 0, 0, 0, 0.012),
    makeBoxPart(2.40, 2.75, 6.4, 0, 1.78, -3.55, bodyColor, 0, 0, 0, 0.012),
    // Dark accordion bellows joint in the middle
    makeBoxPart(2.16, 2.58, 0.85, 0, 1.75, 0, '#1e1d1c', 0, 0, 0, 0),
    // Crisp livery stripe along both sections
    makeBoxPart(2.44, 0.34, 6.44, 0, 1.24,  3.55, stripeColor, 0, 0, 0, 0),
    makeBoxPart(2.44, 0.34, 6.44, 0, 1.24, -3.55, stripeColor, 0, 0, 0, 0),
    // Lower skirt & steel bogies
    makeBoxPart(2.46, 0.44, 13.7, 0, 0.50, 0, '#262524', 0, 0, 0, 0),
    // Roof cap
    makeBoxPart(2.36, 0.24, 13.5, 0, 3.24, 0, '#e8e4dc', 0, 0, 0, 0),
    // Large wraparound dark tram windows (front & rear sections)
    makeBoxPart(2.45, 1.08, 5.4, 0, 2.18,  3.55, '#223342', 0, 0, 0, 0),
    makeBoxPart(2.45, 1.08, 5.4, 0, 2.18, -3.55, '#223342', 0, 0, 0, 0),
    makeBoxPart(2.05, 1.08, 0.12, 0, 2.18,  6.76, '#26394a', 0, 0, 0, 0),
    makeBoxPart(2.05, 1.08, 0.12, 0, 2.18, -6.76, '#26394a', 0, 0, 0, 0),
    // Iconic diamond roof pantograph
    makeBoxPart(1.15, 0.10, 1.55, 0, 4.35, 2.2, '#3a3e44', 0, 0, 0, 0),
    makeBoxPart(0.10, 1.08, 0.10, 0, 3.82, 1.75, '#3a3e44', 0.42, 0, 0, 0),
    makeBoxPart(0.10, 1.08, 0.10, 0, 3.82, 2.65, '#3a3e44', -0.42, 0, 0, 0),
    // Round tram headlights & red tail lamps
    makeCylinderPart(0.20, 0.20, 0.10, 8, -0.76, 1.02,  6.78, '#fff5cc', Math.PI / 2, 0, 0, 0),
    makeCylinderPart(0.20, 0.20, 0.10, 8,  0.76, 1.02,  6.78, '#fff5cc', Math.PI / 2, 0, 0, 0),
    makeBoxPart(0.26, 0.54, 0.10, -0.92, 1.05, -6.78, '#e62222', 0, 0, 0, 0),
    makeBoxPart(0.26, 0.54, 0.10,  0.92, 1.05, -6.78, '#e62222', 0, 0, 0, 0),
    // Steel tram wheels under bogies
    makeCylinderPart(0.36, 0.36, 0.22, 10, -1.06, 0.36,  4.4, '#181818', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.36, 0.36, 0.22, 10,  1.06, 0.36,  4.4, '#181818', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.36, 0.36, 0.22, 10, -1.06, 0.36, -4.4, '#181818', 0, 0, Math.PI / 2, 0),
    makeCylinderPart(0.36, 0.36, 0.22, 10,  1.06, 0.36, -4.4, '#181818', 0, 0, Math.PI / 2, 0),
  ];

  const tramMesh = new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.50 })
  );
  group.add(tramMesh);

  const ledMat = new THREE.MeshBasicMaterial({ map: createBusSignTexture(lineNum, dest) });
  const frontLed = new THREE.Mesh(new THREE.PlaneGeometry(1.90, 0.40), ledMat);
  frontLed.position.set(0, 2.94, 6.77);
  group.add(frontLed);

  const rearLed = new THREE.Mesh(new THREE.PlaneGeometry(1.30, 0.34), ledMat);
  rearLed.position.set(0, 2.94, -6.77);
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
  const isMobile = !!callbacks.isMobile;
  const cullDistSq = isMobile ? 360 * 360 : 520 * 520;

  // Deterministic seeded PRNG (mulberry32) so everyone in the same multiplayer
  // room shares the EXACT same buses, taxis, trams, couriers, and potholes!
  const DET_SIM_DT = 1 / 30;
  let rngState = (Date.now() & 0x7fffffff) || 198045;
  let deterministicMode = false;
  let currentSeed = rngState;
  let simTimeCursor = 0;
  const rng = () => {
    let t = (rngState += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const seedRng = (seed) => {
    currentSeed = (Number(seed) >>> 0) || 198045;
    rngState = currentSeed;
  };

  const nextMaleTaxiShout = createShuffleBag(TAXI_MALE_HECKLES);
  const nextFemaleTaxiShout = createShuffleBag(TAXI_FEMALE_HECKLES);
  const nextBumpShout = createShuffleBag(TAXI_BUMP_SHOUTS);
  const nextBusCallout = createShuffleBag(BUS_CALLOUTS);
  const nextTramCallout = createShuffleBag(TRAM_CALLOUTS);
  const nextWoltCallout = createShuffleBag(COURIER_CALLOUTS.wolt);
  const nextGlovoCallout = createShuffleBag(COURIER_CALLOUTS.glovo);
  const nextPotholeLine = createShuffleBag(POTHOLE_LINES);
  const nextDriver = createShuffleBag(GSP_DRIVERS);

  // ========================================================================
  // ANTI-GRIDLOCK / GUARANTEED PASSABLE CORRIDOR ALGORITHM CONSTANTS
  // Ensures the street NEVER fills wall-to-wall (e.g., 3 cars side-by-side)!
  // Yugo width is ~1.72m -> we guarantee >= 3.55m uninterrupted lateral gap
  // AND never allow 3+ vehicles in the same longitudinal slalom slice.
  // ========================================================================
  const MIN_PASSABLE_GAP = 3.55;
  const SLALOM_LONG_MARGIN = 6.5;
  const SAME_LANE_FOLLOW_MARGIN = 4.6;

  const signedDeltaS = (fromS, toS) => {
    let d = toS - fromS;
    const half = track.totalLength * 0.5;
    if (d > half) d -= track.totalLength;
    if (d < -half) d += track.totalLength;
    return d;
  };

  /**
   * Computes the widest uninterrupted lateral corridor (in meters) across
   * [-roadHalfWidth, +roadHalfWidth] given a list of lateral intervals [start, end].
   */
  const computeMaxLateralGap = (roadHalfWidth, intervals) => {
    if (intervals.length === 0) return roadHalfWidth * 2;
    intervals.sort((a, b) => a[0] - b[0]);
    let maxGap = Math.max(0, intervals[0][0] - (-roadHalfWidth));
    let curEnd = intervals[0][1];
    for (let i = 1; i < intervals.length; i++) {
      const [s0, e0] = intervals[i];
      if (s0 > curEnd) {
        const g = s0 - curEnd;
        if (g > maxGap) maxGap = g;
        curEnd = e0;
      } else if (e0 > curEnd) {
        curEnd = e0;
      }
    }
    const rightGap = Math.max(0, roadHalfWidth - curEnd);
    if (rightGap > maxGap) maxGap = rightGap;
    return maxGap;
  };

  const getVehiclePriority = (v) => {
    if (v.kind === 'tram') return 4;
    if (v.oncoming) return 3;
    if (v.kind === 'bus') return 2;
    return 1;
  };

  /**
   * Checks whether placing or moving `candidate` at (candS, candLat) leaves
   * a guaranteed passable corridor (>= MIN_PASSABLE_GAP) and avoids 3-wide walls!
   */
  const checkSlicePassable = (candS, candLat, candHalfW, candHalfL, ignoreVehicle = null, activeList = vehicles) => {
    const pt = track.sampleAt(candS);
    const rhw = pt.roadHalfWidth;
    const intervals = [[clamp(candLat - candHalfW, -rhw, rhw), clamp(candLat + candHalfW, -rhw, rhw)]];
    let overlapCount = 0;

    for (let i = 0; i < activeList.length; i++) {
      const u = activeList[i];
      if (!u || u === ignoreVehicle || !u.placed) continue;
      if ((u.turnoutPhase === 'exiting' || u.turnoutPhase === 'entering') && u.turnoutDist > 12) continue;
      const ds = Math.abs(signedDeltaS(candS, u.s));
      if (ds < candHalfL + u.halfL + SLALOM_LONG_MARGIN) {
        overlapCount++;
        // Hard check: direct bumper/body overlap in same lane
        if (ds < candHalfL + u.halfL + 1.8 && Math.abs(candLat - u.lat) < candHalfW + u.halfW + 0.55) {
          return { ok: false, maxGap: 0, overlapCount, sameLaneBlocked: true };
        }
        intervals.push([clamp(u.lat - u.halfW, -rhw, rhw), clamp(u.lat + u.halfW, -rhw, rhw)]);
      }
    }

    const maxGap = computeMaxLateralGap(rhw, intervals);
    // Always preserve at least MIN_PASSABLE_GAP meters of uninterrupted free lateral road!
    const ok = maxGap >= MIN_PASSABLE_GAP;
    return { ok, maxGap, overlapCount, sameLaneBlocked: false };
  };

  /**
   * Scans all placed vehicles to report the tightest remaining corridor anywhere on the circuit
   * (useful for telemetry & verification).
   */
  const getMinClearGap = () => {
    let worstGap = Infinity;
    let maxAbreast = 0;
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.placed) continue;
      const pt = track.sampleAt(v.s);
      const rhw = pt.roadHalfWidth;
      const intervals = [[clamp(v.lat - v.halfW, -rhw, rhw), clamp(v.lat + v.halfW, -rhw, rhw)]];
      let count = 1;
      for (let j = 0; j < vehicles.length; j++) {
        if (i === j) continue;
        const u = vehicles[j];
        if (!u.placed) continue;
        const ds = Math.abs(signedDeltaS(v.s, u.s));
        if (ds < v.halfL + u.halfL + 2.5) {
          count++;
          intervals.push([clamp(u.lat - u.halfW, -rhw, rhw), clamp(u.lat + u.halfW, -rhw, rhw)]);
        }
      }
      const gap = computeMaxLateralGap(rhw, intervals);
      if (gap < worstGap) worstGap = gap;
      if (count > maxAbreast) maxAbreast = count;
    }
    return { minGapMeters: Number(worstGap.toFixed(2)), maxAbreast };
  };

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

  // Authentic Belgrade Tram Corridors (computed directly from track zones — NEVER Košutnjak, Cerak, Terazije, Brankov Most, or Kaldrma!)
  const TRAM_CORRIDORS = {
    nemanjina: {
      start: track.nemanjinaRange.start + 12,
      end: Math.max(track.nemanjinaRange.start + 60, track.nemanjinaRange.end - 12),
    },
    savamala: {
      start: track.savamalaRange.start + 14,
      end: Math.max(track.savamalaRange.start + 60, track.savamalaRange.end - 12),
    },
    kalemegdan: {
      start: track.kalemegdanRange.start + 12,
      end: Math.max(track.kalemegdanRange.start + 60, track.kalemegdanRange.end - 12),
    },
  };

  // Authentic Belgrade GSP Bus Corridors (NEVER Košutnjak Off-Road dirt or narrow Kosančićev Venac kaldrma!)
  const BUS_CORRIDORS = {
    centar: [
      { start: 110, end: Math.max(220, slStart - 25) },
      { start: track.kalemegdanRange.end + 14, end: track.totalLength - 75 },
    ],
    cerak: [
      { start: track.cerakRange.start + 12, end: Math.max(track.cerakRange.start + 80, track.cerakRange.end - 18) },
    ],
    brankov: [
      { start: track.brankovRange.start + 12, end: Math.max(track.brankovRange.start + 120, track.brankovRange.end - 18) },
    ],
  };

  const advanceInSegments = (v, nextS, carState = null) => {
    const segs = v.corridors;
    let idx = v.corridorIdx || 0;
    const seg = segs[idx];
    const wrappedNext = track.wrapS(nextS);
    // Check if still inside current segment (handling wrap-around cleanly without snapping!)
    const inSeg = wrappedNext >= seg.start && wrappedNext <= seg.end;
    if (inSeg) {
      return { s: wrappedNext, wrapped: false };
    }
    const nextIdx = (idx + 1) % segs.length;
    const targetSeg = segs[nextIdx];
    const targetS = targetSeg.start + 4;
    // NEVER teleport a vehicle while either its current position or destination is visible to the player!
    const safeFromPlayer = !carState || isSafeToRecycle(carState, v.s, targetS);
    if (safeFromPlayer && checkSlicePassable(targetS, v.lat, v.halfW, v.halfL, v).ok) {
      v.corridorIdx = nextIdx;
      return { s: targetS, wrapped: true };
    }
    // Keep gliding smoothly forward (never pop/vanish or snap backward in view!) unless about to enter dirt/kaldrma
    const candPt = track.sampleAt(wrappedNext);
    if (candPt.surface !== 'dirt' && candPt.surface !== 'kaldrma') {
      return { s: wrappedNext, wrapped: false };
    }
    // Wait calmly at the curb/bus-stop edge until the player moves out of sight!
    return { s: v.s, wrapped: false };
  };

  /**
   * Visibility guard: returns true ONLY when a spline coordinate `s` is safely out of the
   * player's view (both along-track and in 3D Euclidean distance), so vehicles NEVER pop in or vanish!
   */
  const isSOutOfSight = (carState, s, aheadMin = 235, behindMin = 115, euclidMin = 185) => {
    if (deterministicMode) return true;
    if (!carState || !Number.isFinite(carState.x)) return true;
    const ds = signedDeltaS(carState.s, s);
    if (ds > -behindMin && ds < aheadMin) return false;
    const pt = track.sampleAt(s);
    const dist = Math.hypot(pt.x - carState.x, pt.z - carState.z);
    return dist > euclidMin;
  };

  const isSafeToRecycle = (carState, fromS, toS) =>
    isSOutOfSight(carState, fromS, 235, 115, 185) && isSOutOfSight(carState, toS, 235, 115, 185);

  /**
   * Samples a world position & yaw along a tram side-street turnout curve at arc distance `dist`.
   * `movingIntoBoulevard = true` flips yaw so the tram faces forward as it merges out of the side street.
   */
  const sampleTramTurnout = (jc, dist, movingIntoBoulevard = false) => {
    const pts = jc.pts;
    const d = clamp(dist, 0, jc.totalLen);
    let k = 0;
    while (k < pts.length - 2 && pts[k + 1].s < d) k++;
    const a = pts[k];
    const b = pts[k + 1];
    const span = Math.max(0.001, b.s - a.s);
    const t = clamp((d - a.s) / span, 0, 1);
    const x = lerp(a.x, b.x, t);
    const y = lerp(a.y, b.y, t);
    const z = lerp(a.z, b.z, t);
    let dyaw = b.yaw - a.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    let yaw = a.yaw + dyaw * t;
    if (movingIntoBoulevard) yaw += Math.PI;
    return { x, y, z, yaw };
  };

  const findTramJunctionNear = (targetS, isStart) => {
    const list = track.tramJunctions || [];
    let best = null;
    let bestD = Infinity;
    for (const jc of list) {
      if (jc.isStart !== isStart) continue;
      const d = Math.abs(signedDeltaS(targetS, jc.s));
      if (d < 40 && d < bestD) {
        bestD = d;
        best = jc;
      }
    }
    return best;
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
      const s = 140 + rng() * (track.totalLength - 240);
      if (isOncomingAllowed(s)) return s;
    }
    return 240;
  };

  // Pick a random city s position (avoiding start grid, Slavija jam, and Košutnjak forest!)
  const pickRandomCityS = (minStartClear = 80) => {
    for (let tries = 0; tries < 40; tries++) {
      const s = minStartClear + rng() * (track.totalLength - minStartClear - 45);
      if (!isRestricted(s)) return s;
    }
    return avoidRestricted(track.totalLength * 0.18);
  };

  const vehicles = [];
  const slavijaPool = [];
  const roamingPool = [];
  const oncomingPool = [];
  const tramPool = [];

  // ========================================================================
  // 1. SLAVIJA-ONLY TRAFFIC JAM POOL (13 varied Belgrade taxis + 4 GSP buses, mostly Blue!)
  // ========================================================================
  for (let i = 0; i < 17; i++) {
    const isBus = i < 4;
    let mesh, label;
    let isFemale = false;
    if (isBus) {
      const rt = GSP_SLAVIJA_ROUTES[i % GSP_SLAVIJA_ROUTES.length];
      const drv = nextDriver();
      mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv, rt.stripe);
      label = `${rt.isBlue ? 'PLAVI GSP' : 'GSP'} ${rt.line} (${drv.name})`;
    } else {
      const col = TAXI_PALETTE[Math.floor(rng() * TAXI_PALETTE.length)];
      isFemale = col === '#e39ab4';
      mesh = buildTaxiMesh(col);
      label = isFemale ? 'PINK TAXI BG' : 'TAXI BG';
    }
    group.add(mesh);

    const v = {
      baseIdx: i,
      kind: isBus ? 'bus' : 'taxi',
      slavijaOnly: true,
      oncoming: false,
      placed: false,
      isFemale,
      hornProfile: isBus ? null : makeHornProfile(),
      voicePitch: 0.93 + rng() * 0.12,
      mesh,
      s: slStart,
      lat: 0,
      baseLat: 0,
      targetLat: 0,
      speed: isBus ? 3.2 : 4.0,
      curSpeed: isBus ? 3.2 : 4.0,
      surgeAmp: 0.9,
      surgePhase: 0,
      laneTimer: 5,
      halfW: isBus ? 1.28 : 0.96,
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
  // 2. CORRIDOR-AUTHENTIC BELGRADE BLUE GSP BUSES (7) & ROAMING TAXIS (5)
  //    Each GSP bus patrols its real Belgrade route (Centar 31/26, Cerak 52/53, Brankov Most 16/95/EKO1)
  //    and NEVER enters Košutnjak Off-Road dirt or Kosančićev Venac kaldrma!
  // ========================================================================
  for (let i = 0; i < GSP_CORRIDOR_BUS_SPECS.length; i++) {
    const rt = GSP_CORRIDOR_BUS_SPECS[i];
    const drv = nextDriver();
    const mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv, rt.stripe);
    group.add(mesh);
    const v = {
      kind: 'bus',
      slavijaOnly: false,
      oncoming: false,
      placed: false,
      corridorKey: rt.corridorKey,
      corridors: BUS_CORRIDORS[rt.corridorKey],
      corridorIdx: 0,
      isFemale: false,
      hornProfile: null,
      voicePitch: 1.0,
      mesh,
      s: 0,
      lat: 2.3,
      baseLat: 2.3,
      targetLat: 2.3,
      speed: 13.5,
      curSpeed: 13.5,
      surgeAmp: 1.1,
      surgePhase: rng() * 6.28,
      laneTimer: 6 + rng() * 6,
      halfW: 1.28,
      halfL: 5.15,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label: `${rt.isBlue ? 'PLAVI GSP' : 'GSP'} ${rt.line} (${drv.name})`,
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    roamingPool.push(v);
  }

  for (let i = 0; i < 5; i++) {
    const col = TAXI_PALETTE[Math.floor(rng() * TAXI_PALETTE.length)];
    const isFemale = col === '#e39ab4';
    const mesh = buildTaxiMesh(col);
    group.add(mesh);
    const v = {
      kind: 'taxi',
      slavijaOnly: false,
      oncoming: false,
      placed: false,
      isFemale,
      hornProfile: makeHornProfile(),
      voicePitch: 0.93 + rng() * 0.12,
      mesh,
      s: 0,
      lat: 2.1,
      baseLat: 2.1,
      targetLat: 2.1,
      speed: 16.0,
      curSpeed: 16.0,
      surgeAmp: 1.8,
      surgePhase: rng() * 6.28,
      laneTimer: 3.5 + rng() * 5.5,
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
      placed: false,
      isFemale,
      hornProfile: makeHornProfile(),
      voicePitch: 0.93 + rng() * 0.12,
      mesh,
      s: 0,
      lat: -3.2,
      baseLat: -3.2,
      targetLat: -3.2,
      speed: 13.5,
      curSpeed: 13.5,
      surgeAmp: 1.4,
      surgePhase: rng() * 6.28,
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
  // 2C. BELGRADE GSP TRAMS (5 Articulated Trams strictly on Nemanjina, Savamala/Karađorđeva & Kalemegdan!)
  // ========================================================================
  for (let i = 0; i < TRAM_CORRIDOR_SPECS.length; i++) {
    const tr = TRAM_CORRIDOR_SPECS[i];
    const mesh = buildTramMesh(tr.col, tr.stripe, tr.line, tr.dest);
    group.add(mesh);
    const trSeg = TRAM_CORRIDORS[tr.corridorKey];
    const entryJunction = findTramJunctionNear(trSeg.start, true);
    const exitJunction = findTramJunctionNear(trSeg.end, false);
    const v = {
      kind: 'tram',
      slavijaOnly: false,
      oncoming: false,
      placed: false,
      corridorKey: tr.corridorKey,
      corridors: [trSeg],
      corridorIdx: 0,
      entryJunction,
      exitJunction,
      turnoutPhase: 'main', // 'main' | 'exiting' | 'entering'
      turnoutDist: 0,
      isFemale: false,
      hornProfile: null,
      voicePitch: 1.0,
      mesh,
      s: 0,
      lat: 2.35,
      baseLat: 2.35,
      targetLat: 2.35,
      speed: 11.2,
      curSpeed: 11.2,
      surgeAmp: 0.45,
      surgePhase: rng() * 6.28,
      laneTimer: 999,
      halfW: 1.24,
      halfL: 6.85,
      heckleCooldown: 0,
      honkCooldown: 0,
      whooshCooldown: 0,
      hornFlashTimer: 0,
      yellAnimTimer: 0,
      label: `TRAMVAJ ${tr.line} (${tr.dest})`,
      x: 0, y: 0, z: 0, yaw: 0,
      vx: 0, vy: 0, vz: 0,
      prevX: 0, prevY: 0, prevZ: 0, hasPrevPos: false,
    };
    vehicles.push(v);
    tramPool.push(v);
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
   * Re-randomizes ALL Belgrade characters, traffic jam slalom gaps, trams, roaming blue buses & taxis,
   * oncoming taxis, Wolt/Glovo rider behaviors & spawns, and road potholes!
   * Places vehicles in priority order (Trams -> Oncoming -> Slavija -> Roaming) and verifies
   * every single spawn with the Anti-Wall Passable Corridor Algorithm.
   */
  function randomizeAll() {
    activeBubbles.length = 0;
    globalHeckleCooldown = 0;
    globalHonkCooldown = 0;
    slavijaAmbientTimer = 0.7;
    globalPotholeCooldown = 0;
    globalCourierCooldown = 0;

    for (const v of vehicles) v.placed = false;

    // 0. Place 5 Belgrade GSP Trams strictly inside their authentic Belgrade tram corridors
    //    (Nemanjina 7 & 12, Savamala/Karađorđeva 2 & 11, Kalemegdan 2 — NEVER Košutnjak or Cerak!)
    const corridorTramCounts = {};
    for (let i = 0; i < tramPool.length; i++) {
      const v = tramPool[i];
      const seg = v.corridors[0];
      const segLen = Math.max(40, seg.end - seg.start);
      const slotIdx = corridorTramCounts[v.corridorKey] || 0;
      corridorTramCounts[v.corridorKey] = slotIdx + 1;
      const totalInCorridor = tramPool.filter((t) => t.corridorKey === v.corridorKey).length;
      const baseFrac = (slotIdx + 0.15 + rng() * 0.45) / totalInCorridor;
      let chosenS = clamp(seg.start + baseFrac * segLen, seg.start, seg.end);
      let chosenLat = 2.20;
      for (let tries = 0; tries < 25; tries++) {
        const pt = track.sampleAt(chosenS);
        const railLat = pt.surface === 'tram' ? 2.20 : clamp(pt.roadHalfWidth - 2.35, 1.85, 2.55);
        if (checkSlicePassable(chosenS, railLat, v.halfW, v.halfL, v).ok) {
          chosenLat = railLat;
          break;
        }
        chosenS = seg.start + rng() * segLen;
      }
      v.corridorIdx = 0;
      v.turnoutPhase = 'main';
      v.turnoutDist = 0;
      v.s = chosenS;
      v.baseLat = chosenLat;
      v.lat = chosenLat;
      v.targetLat = chosenLat;
      v.speed = 9.8 + rng() * 2.2;
      v.curSpeed = v.speed;
      v.surgeAmp = 0.35 + rng() * 0.35;
      v.surgePhase = rng() * Math.PI * 2;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      v.placed = true;
      placeOnSpline(v, v.s, v.lat, 0, 0, v.speed);
    }

    // B2. Place 4 Oncoming Belgrade Taxis along wide boulevards (Terazije, Nemanjina, Brankov Most, Vasina)!
    // First taxi sits ~240-360m ahead on Terazije so players experience an iconic Doppler flyby within seconds of launch!
    const preferredOncomingS = [
      250 + rng() * 110,
      slEnd + 160 + rng() * 120,
      track.totalLength * 0.68 + rng() * 140,
      track.totalLength * 0.89 + rng() * 90,
    ];
    for (let i = 0; i < oncomingPool.length; i++) {
      const v = oncomingPool[i];
      let cand = isOncomingAllowed(preferredOncomingS[i]) ? preferredOncomingS[i] : pickRandomOncomingS();
      let chosenLat = -3.2;
      for (let tries = 0; tries < 35; tries++) {
        const pt = track.sampleAt(cand);
        const lat = -(pt.roadHalfWidth - 1.55);
        if (checkSlicePassable(cand, lat, v.halfW, v.halfL, v).ok) {
          chosenLat = lat;
          break;
        }
        cand = pickRandomOncomingS();
      }
      v.s = cand;
      v.baseLat = chosenLat;
      v.lat = chosenLat;
      v.targetLat = chosenLat;
      v.speed = 11.5 + rng() * 4.5;
      v.curSpeed = v.speed;
      v.surgeAmp = 0.8 + rng() * 1.0;
      v.surgePhase = rng() * Math.PI * 2;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      v.placed = true;
      placeOnSpline(v, v.s, v.lat, Math.PI, 0, v.speed);
    }

    // A. Shuffle Slavija Traffic Jam order + generate a fresh GUARANTEED-PASSABLE slalom lane pattern!
    // Always sort back to canonical baseIdx order first so re-seeding produces identical order on every client!
    slavijaPool.sort((a, b) => a.baseIdx - b.baseIdx);
    shuffleInPlace(slavijaPool, rng);
    const laneChoices = [-3.65, 0.0, 3.65];
    let prevLane = Math.floor(rng() * 3);
    for (let i = 0; i < slavijaPool.length; i++) {
      const v = slavijaPool[i];
      const candidates = v.kind === 'bus' ? [0, 2] : [0, 1, 2];
      let laneIdx = candidates[Math.floor(rng() * candidates.length)];
      if (laneIdx === prevLane) laneIdx = (laneIdx + 1 + Math.floor(rng() * 2)) % 3;
      if (v.kind === 'bus' && laneIdx === 1) laneIdx = prevLane === 0 ? 2 : 0;

      const frac = clamp((i + 0.45) / slavijaPool.length, 0.02, 0.96);
      let sCand = slStart + frac * slLen;
      let latCand = laneChoices[laneIdx] + (rng() - 0.5) * 0.35;

      // Verify corridor safety (try alternative lanes if needed so 3-wide never spawns!)
      if (!checkSlicePassable(sCand, latCand, v.halfW, v.halfL, v).ok) {
        for (const altIdx of candidates) {
          const altLat = laneChoices[altIdx];
          if (checkSlicePassable(sCand, altLat, v.halfW, v.halfL, v).ok) {
            laneIdx = altIdx;
            latCand = altLat;
            break;
          }
        }
      }
      prevLane = laneIdx;

      v.s = sCand;
      v.baseLat = latCand;
      v.lat = latCand;
      v.targetLat = latCand;
      // Tighter speed spread in Slavija so traffic moves in realistic waves without piling into walls
      v.speed = v.kind === 'bus' ? 3.2 + rng() * 0.8 : 3.5 + rng() * 1.1;
      v.curSpeed = v.speed;
      v.surgeAmp = 0.65 + rng() * 0.75;
      v.surgePhase = rng() * Math.PI * 2;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      v.placed = true;
      placeOnSpline(v, v.s, v.lat, 0, 0, v.speed);
    }

    // B. Place Corridor-Authentic Belgrade Blue Buses (Centar, Cerak, Brankov Most) & Roaming Taxis!
    const corridorBusCounts = {};
    for (const v of roamingPool) {
      let chosenS;
      let chosenLat = v.kind === 'bus' ? 2.35 : 2.1;

      if (v.kind === 'bus' && v.corridors) {
        const slotIdx = corridorBusCounts[v.corridorKey] || 0;
        corridorBusCounts[v.corridorKey] = slotIdx + 1;
        const totalInKey = roamingPool.filter((b) => b.kind === 'bus' && b.corridorKey === v.corridorKey).length;
        const segIdx = slotIdx % v.corridors.length;
        const seg = v.corridors[segIdx];
        const segLen = Math.max(40, seg.end - seg.start);
        v.corridorIdx = segIdx;
        const frac = (Math.floor(slotIdx / v.corridors.length) + 0.18 + rng() * 0.45) /
          Math.max(1, Math.ceil(totalInKey / v.corridors.length));
        chosenS = clamp(seg.start + frac * segLen, seg.start, seg.end);
        for (let t = 0; t < 35; t++) {
          const pt = track.sampleAt(chosenS);
          const maxLat = Math.max(1.5, pt.roadHalfWidth - 1.55);
          const lat = clamp(2.15 + rng() * 0.55, 1.65, maxLat);
          if (checkSlicePassable(chosenS, lat, v.halfW, v.halfL, v).ok) {
            chosenLat = lat;
            break;
          }
          chosenS = seg.start + rng() * segLen;
        }
      } else {
        chosenS = pickRandomCityS(95);
        for (let t = 0; t < 50; t++) {
          const candS = pickRandomCityS(95);
          const pt = track.sampleAt(candS);
          const maxLat = Math.max(1.5, pt.roadHalfWidth - 1.55);
          // Keep roaming traffic in right lane (+lat) so oncoming lane (-lat) and center corridor stay wide open!
          const lat = clamp(1.75 + rng() * 0.85, 1.55, maxLat);
          if (checkSlicePassable(candS, lat, v.halfW, v.halfL, v).ok) {
            chosenS = candS;
            chosenLat = lat;
            break;
          }
        }
      }
      v.s = chosenS;
      v.baseLat = chosenLat;
      v.lat = chosenLat;
      v.targetLat = chosenLat;
      v.speed = v.kind === 'bus' ? 11.8 + rng() * 3.8 : 13.8 + rng() * 4.8;
      v.curSpeed = v.speed;
      v.surgeAmp = 0.85 + rng() * 1.3;
      v.surgePhase = rng() * Math.PI * 2;
      v.laneTimer = 3.5 + rng() * 6.5;
      v.heckleCooldown = 0;
      v.honkCooldown = 0;
      v.whooshCooldown = 0;
      v.hornFlashTimer = 0;
      v.yellAnimTimer = 0;
      v.hasPrevPos = false;
      v.placed = true;
      placeOnSpline(v, v.s, v.lat, 0, 0, v.speed);
    }

    // C. Randomize Wolt & Glovo Couriers (modes, sides, spawn spots, trigger distances, speeds!)
    const modeBag = shuffleInPlace([
      'darter', 'darter', 'darter', 'darter',
      'weaver', 'weaver', 'weaver',
      'zipper', 'zipper', 'darter',
    ], rng);
    for (let i = 0; i < couriers.length; i++) {
      const c = couriers[i];
      c.mode = modeBag[i];
      c.startSide = rng() > 0.5 ? 1 : -1;
      c.s = pickRandomCityS(75);
      c.homeS = c.s;
      c.speed =
        c.mode === 'darter'
          ? 8.5 + rng() * 3.5
          : c.mode === 'zipper'
          ? 15.0 + rng() * 4.8
          : 11.5 + rng() * 4.2;
      c.lat = c.mode === 'darter' ? c.startSide * 4.3 : (rng() * 2 - 1) * 2.4;
      c.dartState = 'waiting';
      c.dartTimer = 0;
      c.triggerDist = 18 + rng() * 34;
      c.weaveFreq = 0.75 + rng() * 0.9;
      c.phase = rng() * Math.PI * 2;
      c.warnCooldown = 0;
      c.hasPrevPos = false;
      placeOnSpline(c, c.s, c.lat, 0, 0, c.speed);
    }

    // D. Re-scatter all 40 Belgrade Potholes ("Rupe po putu") across the full 3.8km circuit!
    potholes.length = 0;
    for (let i = 0; i < potholeCount; i++) {
      const bandMin = 0.025 + (i / potholeCount) * 0.94;
      const bandSpan = 0.94 / potholeCount;
      const frac = bandMin + rng() * bandSpan;
      const s = track.totalLength * frac;
      const pt = track.sampleAt(s);
      const maxOff = Math.max(1.4, pt.roadHalfWidth - 1.45);
      const lat = (rng() * 2 - 1) * maxOff;
      const px = pt.x + pt.rightX * lat;
      const pz = pt.z + pt.rightZ * lat;
      const py = pt.y + 0.055;
      const sc = 0.78 + rng() * 0.58;

      dummy.position.set(px, py, pz);
      dummy.rotation.set(0, rng() * Math.PI * 2, 0);
      dummy.scale.set(sc, 1, sc);
      dummy.updateMatrix();
      phInst.setMatrixAt(i, dummy.matrix);

      potholes.push({ x: px, y: py, z: pz, r: 1.06 * sc, cooldown: 0 });
    }
    phInst.instanceMatrix.needsUpdate = true;
  }

  /**
   * Exact Circle-vs-OBB collision in the vehicle's local forward/right axes.
   * Gives crisp, fair clearances around long trams (13.7m), blue buses (10.2m), taxis & scooters!
   */
  function resolvePlayerBumpOBB(carState, obj, halfW, halfL, isLight = false) {
    const dx = carState.x - obj.x;
    const dz = carState.z - obj.z;
    const maxR = halfL + 2.4;
    if (dx * dx + dz * dz > maxR * maxR) return false;

    const sinY = Math.sin(obj.yaw);
    const cosY = Math.cos(obj.yaw);
    const localFwd = dx * sinY + dz * cosY;
    const localRight = dx * (-cosY) + dz * sinY;

    const clampedFwd = clamp(localFwd, -halfL, halfL);
    const clampedRight = clamp(localRight, -halfW, halfW);

    const diffFwd = localFwd - clampedFwd;
    const diffRight = localRight - clampedRight;
    const dist2 = diffFwd * diffFwd + diffRight * diffRight;
    const playerR = isLight ? 0.78 : 0.88;
    if (dist2 >= playerR * playerR) return false;

    let localNx, localNz, push;
    if (dist2 > 1e-6) {
      const dist = Math.sqrt(dist2);
      localNx = diffRight / dist;
      localNz = diffFwd / dist;
      push = playerR - dist + 0.08;
    } else {
      const penRight = halfW - Math.abs(localRight);
      const penFwd = halfL - Math.abs(localFwd);
      if (penRight < penFwd) {
        localNx = localRight >= 0 ? 1 : -1;
        localNz = 0;
        push = penRight + playerR + 0.08;
      } else {
        localNx = 0;
        localNz = localFwd >= 0 ? 1 : -1;
        push = penFwd + playerR + 0.08;
      }
    }

    const nx = (-cosY) * localNx + sinY * localNz;
    const nz = sinY * localNx + cosY * localNz;

    carState.x += nx * push;
    carState.z += nz * push;

    const vn = carState.vx * nx + carState.vz * nz;
    if (vn < 0) {
      const bounce = isLight ? 1.08 : 1.28;
      carState.vx -= nx * vn * bounce;
      carState.vz -= nz * vn * bounce;
      carState.vx *= isLight ? 0.94 : 0.86;
      carState.vz *= isLight ? 0.94 : 0.86;
      carState.impactShake = Math.max(carState.impactShake, isLight ? 0.35 : 0.65);
    }
    return true;
  }

  /**
   * Computes a safe, corridor-preserving speed & lateral nudge for vehicle `v`
   * so the street NEVER fills wall-to-wall (no 3-wide walls, always >= MIN_PASSABLE_GAP free!).
   */
  function computeCorridorSafeSpeed(v, desiredSpeed, dt) {
    const dir = v.oncoming ? -1 : 1;
    const myPri = getVehiclePriority(v);
    let maxAllowedSpeed = desiredSpeed;
    const pt = track.sampleAt(v.s);
    const rhw = pt.roadHalfWidth;

    const overlappingIntervals = [[clamp(v.lat - v.halfW, -rhw, rhw), clamp(v.lat + v.halfW, -rhw, rhw)]];
    let overlapVehicles = 0;
    let shouldYieldToWall = false;
    let aheadBlockerSpeed = desiredSpeed;

    for (let i = 0; i < vehicles.length; i++) {
      const u = vehicles[i];
      if (u === v || !u.placed) continue;
      if ((u.turnoutPhase === 'exiting' || u.turnoutPhase === 'entering') && u.turnoutDist > 12) continue;

      // Signed distance along v's travel direction (>0 means u is ahead of v)
      const dsRaw = signedDeltaS(v.s, u.s);
      const dsAlong = dsRaw * dir;
      const absDs = Math.abs(dsRaw);
      const sumL = v.halfL + u.halfL;

      // 1. Same-lane car-following (prevent bumper-to-bumper stacking / clipping!)
      const sameDir = v.oncoming === u.oncoming;
      const latClose = Math.abs(v.lat - u.lat) < v.halfW + u.halfW + 0.72;
      if (sameDir && latClose && dsAlong > 0 && dsAlong < sumL + SAME_LANE_FOLLOW_MARGIN + 6.0) {
        const gap = dsAlong - sumL;
        if (gap < SAME_LANE_FOLLOW_MARGIN) {
          const uSpd = u.curSpeed ?? u.speed;
          const brakeFrac = clamp((gap - 1.4) / (SAME_LANE_FOLLOW_MARGIN - 1.4), 0, 1);
          maxAllowedSpeed = Math.min(maxAllowedSpeed, uSpd * brakeFrac);
        } else {
          const uSpd = u.curSpeed ?? u.speed;
          maxAllowedSpeed = Math.min(maxAllowedSpeed, lerp(uSpd, desiredSpeed, (gap - SAME_LANE_FOLLOW_MARGIN) / 6.0));
        }
      }

      // 2. Cross-road Anti-Wall lookahead (checks if moving forward would create a 3-wide or <3.55m wall!)
      const lookaheadWindow = sumL + SLALOM_LONG_MARGIN + (sameDir ? 5.0 : 8.0);
      if (absDs < lookaheadWindow) {
        overlappingIntervals.push([clamp(u.lat - u.halfW, -rhw, rhw), clamp(u.lat + u.halfW, -rhw, rhw)]);
        overlapVehicles++;

        const uPri = getVehiclePriority(u);
        // Decide if `v` should yield to `u`:
        // - Lower priority always yields (taxi yields to bus/oncoming/tram; bus yields to oncoming/tram)
        // - Equal priority same-direction: trailing vehicle yields to leading vehicle!
        if (myPri < uPri) {
          shouldYieldToWall = true;
          aheadBlockerSpeed = Math.min(aheadBlockerSpeed, u.curSpeed ?? u.speed);
        } else if (myPri === uPri && sameDir && dsAlong > -0.5) {
          shouldYieldToWall = true;
          aheadBlockerSpeed = Math.min(aheadBlockerSpeed, u.curSpeed ?? u.speed);
        }
      }
    }

    const maxGap = computeMaxLateralGap(rhw, overlappingIntervals);
    const wallThreat = maxGap < MIN_PASSABLE_GAP;

    if (wallThreat && shouldYieldToWall) {
      // Smoothly brake/hold back so the higher-priority or leading vehicle clears the slice!
      const holdSpeed = v.slavijaOnly ? 0.0 : Math.min(aheadBlockerSpeed * 0.12, 1.2);
      maxAllowedSpeed = Math.min(maxAllowedSpeed, holdSpeed);
    } else if (wallThreat && !shouldYieldToWall && v.kind !== 'tram') {
      // Leading / higher-priority vehicle nudges slightly faster to open the diagonal slalom gap immediately!
      maxAllowedSpeed = Math.max(maxAllowedSpeed, desiredSpeed * 1.22);
    }

    // Smooth acceleration/braking response (fast braking to prevent walls, gentle recovery)
    const prevSpd = v.curSpeed ?? desiredSpeed;
    const rate = maxAllowedSpeed < prevSpd ? 14.0 : 3.2;
    v.curSpeed = prevSpd + (maxAllowedSpeed - prevSpd) * clamp(dt * rate, 0, 1);
    return Math.max(0, v.curSpeed);
  }

  /**
   * Ensures vehicles emerging from a restricted-zone skip (Slavija / Košutnjak / Kaldrma)
   * never teleport directly beside another vehicle and create a 3-wide wall.
   */
  function resolveSafeWarpS(v, nextS, stepDir) {
    let s = nextS;
    for (let tries = 0; tries < 18; tries++) {
      const allowed = v.oncoming ? isOncomingAllowed(s) : !isRestricted(s);
      if (allowed && checkSlicePassable(s, v.lat, v.halfW, v.halfL, v).ok) {
        return s;
      }
      s = track.wrapS(s + stepDir * 18);
    }
    return nextS;
  }

  // ---- Courier Traffic Avoidance Helpers ----
  const cHalfW = 0.48;
  const cHalfL = 0.90;

  const isLaneFreeForCourier = (sVal, latVal) => {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.placed || v.turnoutPhase === 'exiting' || v.turnoutPhase === 'entering') continue;
      const ds = Math.abs(signedDeltaS(sVal, v.s));
      if (ds < v.halfL + cHalfL + 3.0 && Math.abs(latVal - v.lat) < v.halfW + cHalfW + 0.55) {
        return false;
      }
    }
    return true;
  };

  const steerCourierAroundTraffic = (c, desiredLat, desiredSpeed, maxLat) => {
    let safeLat = clamp(desiredLat, -maxLat, maxLat);
    let safeSpeed = desiredSpeed;

    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.placed || v.turnoutPhase === 'exiting' || v.turnoutPhase === 'entering') continue;
      const ds = signedDeltaS(c.s, v.s); // >0 means v is ahead of c
      const lookAhead = v.halfL + cHalfL + 13.5;
      const lookBehind = -(v.halfL + cHalfL + 2.5);
      if (ds > lookBehind && ds < lookAhead) {
        const minSep = v.halfW + cHalfW + 0.72;
        if (Math.abs(safeLat - v.lat) < minSep || Math.abs(c.lat - v.lat) < minSep) {
          const leftBypass = v.lat - (minSep + 0.25);
          const rightBypass = v.lat + (minSep + 0.25);
          const canLeft = leftBypass >= -maxLat && isLaneFreeForCourier(c.s, leftBypass);
          const canRight = rightBypass <= maxLat && isLaneFreeForCourier(c.s, rightBypass);
          if (canLeft && canRight) {
            safeLat = Math.abs(c.lat - leftBypass) <= Math.abs(c.lat - rightBypass) ? leftBypass : rightBypass;
          } else if (canLeft) {
            safeLat = leftBypass;
          } else if (canRight) {
            safeLat = rightBypass;
          } else if (ds > 0) {
            // Boxed in behind a bus/tram/taxi -> brake cleanly behind it instead of phasing through!
            const gap = ds - (v.halfL + cHalfL);
            const vSpd = v.oncoming ? 0 : (v.curSpeed ?? v.speed);
            if (gap < 5.5) {
              safeSpeed = Math.min(safeSpeed, Math.max(0, vSpd * clamp((gap - 0.8) / 4.7, 0, 1)));
            }
          }
        }
      }
    }
    return { safeLat, safeSpeed };
  };

  const enforceCourierNonPenetration = (c, maxLat) => {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      if (!v.placed || v.turnoutPhase === 'exiting' || v.turnoutPhase === 'entering') continue;
      const ds = signedDeltaS(c.s, v.s);
      const sumL = v.halfL + cHalfL + 0.35;
      const sumW = v.halfW + cHalfW + 0.28;
      if (Math.abs(ds) < sumL && Math.abs(c.lat - v.lat) < sumW) {
        const pushLeft = v.lat - (sumW + 0.08);
        const pushRight = v.lat + (sumW + 0.08);
        const leftOk = pushLeft >= -maxLat;
        const rightOk = pushRight <= maxLat;
        if (leftOk && (!rightOk || c.lat <= v.lat)) {
          c.lat = pushLeft;
        } else if (rightOk) {
          c.lat = pushRight;
        } else {
          c.s = track.wrapS(v.s - (ds >= 0 ? sumL + 0.2 : -(sumL + 0.2)));
        }
      }
    }
  };

  /**
   * Advances all Belgrade vehicles (trams, buses, taxis) and couriers by `stepDt` at `stepTime`.
   * When `deterministicMode` is active, this function is 100% independent of local `carState`
   * and uses ONLY `rng()` + fixed `DET_SIM_DT` so every player sees identical vehicles & obstacles!
   */
  function stepKinematics(stepDt, stepTime, carState, isRacing = false) {
    const cullCar = deterministicMode ? null : carState;

    // 1. Vehicles
    for (const v of vehicles) {
      let curSpeed = v.speed;
      if (v.kind === 'tram') {
        const desired = Math.max(8.2, v.speed + Math.sin(stepTime * 0.4 + v.surgePhase) * v.surgeAmp);
        if (v.turnoutPhase === 'exiting' && v.exitJunction) {
          const jc = v.exitJunction;
          curSpeed = Math.min(desired, 7.8);
          v.turnoutDist += curSpeed * stepDt;
          if (v.turnoutDist >= jc.totalLen - 4.0) {
            if (v.entryJunction && checkSlicePassable(v.entryJunction.s + 6, v.lat, v.halfW, v.halfL, v).ok) {
              v.turnoutPhase = 'entering';
              v.turnoutDist = v.entryJunction.totalLen - 4.0;
              v.s = v.entryJunction.s;
              v.hasPrevPos = false;
            } else {
              v.turnoutDist = jc.totalLen - 4.0;
              curSpeed = 0;
            }
          }
          v.curSpeed = curSpeed;
        } else if (v.turnoutPhase === 'entering' && v.entryJunction) {
          const jc = v.entryJunction;
          curSpeed = Math.min(desired, 7.8);
          v.turnoutDist -= curSpeed * stepDt;
          if (v.turnoutDist <= 0) {
            v.turnoutPhase = 'main';
            v.turnoutDist = 0;
            v.s = jc.s;
            const pt0 = track.sampleAt(v.s);
            v.lat = 0.418 * pt0.roadHalfWidth;
          }
          v.curSpeed = curSpeed;
        } else {
          curSpeed = computeCorridorSafeSpeed(v, desired, stepDt);
          const nextS = v.s + curSpeed * stepDt;
          if (v.exitJunction && nextS >= v.exitJunction.s) {
            v.turnoutPhase = 'exiting';
            v.turnoutDist = nextS - v.exitJunction.s;
            v.s = v.exitJunction.s;
          } else {
            const adv = advanceInSegments(v, nextS, cullCar);
            if (adv.wrapped) v.hasPrevPos = false;
            v.s = adv.s;
            const pt = track.sampleAt(v.s);
            const desiredRailLat = pt.surface === 'tram' ? 0.418 * pt.roadHalfWidth : clamp(pt.roadHalfWidth - 2.35, 1.85, 2.55);
            v.lat += (desiredRailLat - v.lat) * clamp(stepDt * 3.0, 0, 1);
          }
        }
      } else if (v.slavijaOnly) {
        const desired = Math.max(0.8, v.speed + Math.sin(stepTime * 0.95 + v.surgePhase) * v.surgeAmp);
        curSpeed = computeCorridorSafeSpeed(v, desired, stepDt);
        v.s = track.wrapS(v.s + curSpeed * stepDt);
        const pastSlEnd = signedDeltaS(slEnd, v.s) > 0 && signedDeltaS(slEnd, v.s) < 600;
        if (pastSlEnd) {
          const wrapTarget = slStart + (rng() * 14);
          if (isSafeToRecycle(cullCar, v.s, wrapTarget)) {
            const wrapCheck = checkSlicePassable(wrapTarget, v.baseLat, v.halfW, v.halfL, v);
            if (wrapCheck.ok) {
              v.s = wrapTarget;
              v.hasPrevPos = false;
            } else {
              const altLanes = v.kind === 'bus' ? [-3.65, 3.65] : [-3.65, 0.0, 3.65];
              for (const al of altLanes) {
                if (checkSlicePassable(wrapTarget, al, v.halfW, v.halfL, v).ok) {
                  v.baseLat = al;
                  v.s = wrapTarget;
                  v.hasPrevPos = false;
                  break;
                }
              }
            }
          }
        }
        const ptSl = track.sampleAt(v.s);
        const maxLatSl = Math.max(1.5, ptSl.roadHalfWidth - v.halfW - 0.35);
        v.lat = clamp(v.baseLat + Math.sin(stepTime * 0.72 + v.surgePhase) * 0.24, -maxLatSl, maxLatSl);
      } else if (v.oncoming) {
        const desired = Math.max(9.0, v.speed + Math.sin(stepTime * 0.55 + v.surgePhase) * v.surgeAmp);
        curSpeed = computeCorridorSafeSpeed(v, desired, stepDt);
        const rawNext = track.wrapS(v.s - curSpeed * stepDt);
        if (!isOncomingAllowed(rawNext)) {
          const stepped = stepOncomingS(rawNext);
          const candidate = resolveSafeWarpS(v, stepped, -1);
          if (isSafeToRecycle(cullCar, v.s, candidate)) {
            v.s = candidate;
            v.hasPrevPos = false;
          } else {
            v.s = rawNext;
          }
        } else {
          v.s = rawNext;
        }
        const pt = track.sampleAt(v.s);
        const desiredLat = -(pt.roadHalfWidth - 1.55);
        v.lat += (desiredLat - v.lat) * clamp(stepDt * 3.0, 0, 1);
      } else {
        const desired = Math.max(8.0, v.speed + Math.sin(stepTime * 0.45 + v.surgePhase) * v.surgeAmp);
        curSpeed = computeCorridorSafeSpeed(v, desired, stepDt);
        if (v.kind === 'bus' && v.corridors) {
          const adv = advanceInSegments(v, v.s + curSpeed * stepDt, cullCar);
          if (adv.wrapped) v.hasPrevPos = false;
          v.s = adv.s;
        } else {
          const rawNext = track.wrapS(v.s + curSpeed * stepDt);
          if (rawNext > kosStart && rawNext < kosEnd) {
            const warpS = resolveSafeWarpS(v, kosEnd + 6, 1);
            if (isSafeToRecycle(cullCar, v.s, warpS)) {
              v.s = warpS;
              v.hasPrevPos = false;
            } else {
              v.s = rawNext;
            }
          } else {
            v.s = rawNext;
          }
        }
        const pt = track.sampleAt(v.s);
        const maxLat = Math.max(1.5, pt.roadHalfWidth - 1.55);

        v.laneTimer -= stepDt;
        if (v.laneTimer <= 0) {
          v.laneTimer = 4.5 + rng() * 6.5;
          if (v.kind === 'taxi' || rng() < 0.35) {
            const target = rng() > 0.22 ? clamp(1.85 + rng() * 0.85, 1.55, maxLat) : clamp(0.65 + rng() * 0.65, 0.55, maxLat);
            if (checkSlicePassable(v.s, target, v.halfW, v.halfL, v).ok) {
              v.targetLat = target;
            }
          }
        }
        const clampedTarget = clamp(v.targetLat, -maxLat, maxLat);
        const candLat = v.lat + (clampedTarget - v.lat) * clamp(stepDt * 1.8, 0, 1);
        if (checkSlicePassable(v.s, candLat, v.halfW, v.halfL, v).ok) {
          v.lat = candLat;
        }
      }
      v.curSpeed = curSpeed;
    }

    // 2. Wolt & Glovo Couriers
    for (const c of couriers) {
      const ptC = track.sampleAt(c.s);
      const maxLat = Math.max(2.0, ptC.roadHalfWidth - 0.8);

      // In deterministic multiplayer mode, convert local-proximity darters to deterministic rhythmic weavers
      // so every player sees every Wolt/Glovo scooter in the exact same spot!
      const effMode = (deterministicMode && c.mode === 'darter') ? 'weaver' : c.mode;

      if (effMode === 'weaver') {
        const rawTargetLat = Math.sin(stepTime * c.weaveFreq + c.phase) * (maxLat * 0.76);
        const { safeLat, safeSpeed } = steerCourierAroundTraffic(c, rawTargetLat, c.speed, maxLat);
        const nextS = track.wrapS(c.s + safeSpeed * stepDt);
        if (nextS > kosStart && nextS < kosEnd && isSafeToRecycle(cullCar, c.s, kosEnd + 6)) {
          c.s = kosEnd + 6;
          c.hasPrevPos = false;
        } else {
          c.s = nextS;
        }
        const dLat = (safeLat - c.lat) * clamp(stepDt * 4.5, 0, 1);
        c.lat += dLat;
        c.curSpeed = safeSpeed;
        c.extraYaw = clamp(-dLat * 1.6, -0.5, 0.5);
        enforceCourierNonPenetration(c, maxLat);
      } else if (effMode === 'zipper') {
        const rawTargetLat = Math.sin(stepTime * (c.weaveFreq * 1.45) + c.phase) * 1.35;
        const { safeLat, safeSpeed } = steerCourierAroundTraffic(c, rawTargetLat, c.speed, maxLat);
        const nextS = track.wrapS(c.s + safeSpeed * stepDt);
        if (nextS > kosStart && nextS < kosEnd && isSafeToRecycle(cullCar, c.s, kosEnd + 6)) {
          c.s = kosEnd + 6;
          c.hasPrevPos = false;
        } else {
          c.s = nextS;
        }
        const dLat = (safeLat - c.lat) * clamp(stepDt * 5.0, 0, 1);
        c.lat += dLat;
        c.curSpeed = safeSpeed;
        c.extraYaw = clamp(-dLat * 1.9, -0.5, 0.5);
        enforceCourierNonPenetration(c, maxLat);
      } else {
        // Solo-mode proximity DARTER
        let dsAhead = carState ? c.s - carState.s : 999;
        if (dsAhead < -track.totalLength * 0.5) dsAhead += track.totalLength;
        if (dsAhead > track.totalLength * 0.5) dsAhead -= track.totalLength;

        if (c.dartState === 'waiting') {
          c.lat = c.startSide * (maxLat + 0.35);
          c.curSpeed = 0;
          c.extraYaw = -c.startSide * 0.65;
          if (
            carState &&
            isRacing &&
            dsAhead > 14 &&
            dsAhead < c.triggerDist &&
            carState.speed > 10 &&
            isLaneFreeForCourier(c.s, c.startSide * 1.2)
          ) {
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
          c.dartTimer += stepDt;
          const rawTargetLat = -c.startSide * (maxLat * (0.28 + (c.phase % 0.45)));
          const { safeLat, safeSpeed } = steerCourierAroundTraffic(c, rawTargetLat, c.speed, maxLat);
          c.s = track.wrapS(c.s + safeSpeed * stepDt);
          const stepLat = (safeLat - c.lat) * clamp(stepDt * 4.0, 0, 1);
          c.lat += stepLat;
          c.curSpeed = safeSpeed;
          c.extraYaw = clamp(-stepLat * 3.0, -0.55, 0.55);
          enforceCourierNonPenetration(c, maxLat);
          if (c.dartTimer > 4.5) {
            c.dartState = 'done';
          }
        } else {
          const { safeLat, safeSpeed } = steerCourierAroundTraffic(c, c.lat, c.speed * 0.8, maxLat);
          const nextS = track.wrapS(c.s + safeSpeed * stepDt);
          if (nextS > kosStart && nextS < kosEnd && isSafeToRecycle(cullCar, c.s, kosEnd + 6)) {
            c.s = kosEnd + 6;
            c.hasPrevPos = false;
          } else {
            c.s = nextS;
          }
          c.lat += (safeLat - c.lat) * clamp(stepDt * 4.0, 0, 1);
          c.curSpeed = safeSpeed;
          c.extraYaw = 0;
          enforceCourierNonPenetration(c, maxLat);
          if (carState && Math.abs(dsAhead) > 190 && isSOutOfSight(carState, c.s, 235, 130, 190)) {
            let nextSpot = pickRandomCityS(90);
            for (let tries = 0; tries < 20; tries++) {
              if (isSOutOfSight(carState, nextSpot, 240, 140, 200)) break;
              nextSpot = pickRandomCityS(90);
            }
            if (isSOutOfSight(carState, nextSpot, 240, 140, 200)) {
              c.s = nextSpot;
              c.homeS = c.s;
              c.startSide = rng() > 0.5 ? 1 : -1;
              c.triggerDist = 18 + rng() * 34;
              c.lat = c.startSide * 4.3;
              c.dartState = 'waiting';
              c.hasPrevPos = false;
            }
          }
        }
      }
    }
  }

  function syncVisualMeshes(dt, subRem = 0) {
    for (const v of vehicles) {
      const curSpeed = v.curSpeed ?? v.speed;
      if (v.kind === 'tram' && v.turnoutPhase === 'exiting' && v.exitJunction) {
        const jc = v.exitJunction;
        const d = clamp(v.turnoutDist + curSpeed * subRem, 0, jc.totalLen);
        const tp = sampleTramTurnout(jc, d, false);
        v.x = tp.x; v.y = tp.y; v.z = tp.z; v.yaw = tp.yaw;
        v.vx = Math.sin(tp.yaw) * curSpeed; v.vy = 0; v.vz = Math.cos(tp.yaw) * curSpeed;
        v.mesh.position.set(tp.x, tp.y, tp.z);
        v.mesh.rotation.y = tp.yaw;
      } else if (v.kind === 'tram' && v.turnoutPhase === 'entering' && v.entryJunction) {
        const jc = v.entryJunction;
        const d = clamp(v.turnoutDist - curSpeed * subRem, 0, jc.totalLen);
        const tp = sampleTramTurnout(jc, d, true);
        v.x = tp.x; v.y = tp.y; v.z = tp.z; v.yaw = tp.yaw;
        v.vx = Math.sin(tp.yaw) * curSpeed; v.vy = 0; v.vz = Math.cos(tp.yaw) * curSpeed;
        v.mesh.position.set(tp.x, tp.y, tp.z);
        v.mesh.rotation.y = tp.yaw;
      } else {
        const dir = v.oncoming ? -1 : 1;
        const renderS = subRem > 0 ? track.wrapS(v.s + dir * curSpeed * subRem) : v.s;
        placeOnSpline(v, renderS, v.lat, v.oncoming ? Math.PI : 0, dt, curSpeed);
      }
    }
    for (const c of couriers) {
      const spd = c.curSpeed ?? c.speed;
      const renderS = subRem > 0 ? track.wrapS(c.s + spd * subRem) : c.s;
      placeOnSpline(c, renderS, c.lat, c.extraYaw || 0, dt, spd);
    }
  }

  // Initial randomized Belgrade world!
  randomizeAll();

  const SYNC_CYCLE_SEC = 600; // 10-minute deterministic wrap so late joiners fast-forward in <20ms
  let trafficEnabled = true;

  function fastForwardTo(targetSec) {
    const effTarget = ((Number(targetSec) || 0) % SYNC_CYCLE_SEC + SYNC_CYCLE_SEC) % SYNC_CYCLE_SEC;
    if (effTarget < simTimeCursor - 0.5) {
      // Wrapped past cycle or reset backward -> re-seed cleanly from t=0
      seedRng(currentSeed);
      randomizeAll();
      simTimeCursor = 0;
    }
    while (simTimeCursor + DET_SIM_DT <= effTarget) {
      simTimeCursor += DET_SIM_DT;
      stepKinematics(DET_SIM_DT, simTimeCursor, null, false);
    }
    const rem = Math.max(0, effTarget - simTimeCursor);
    syncVisualMeshes(0, rem);
  }

  return {
    group,
    activeBubbles,
    vehicles,
    setEnabled(on) {
      trafficEnabled = !!on;
      group.visible = trafficEnabled;
      if (!trafficEnabled) {
        activeBubbles.length = 0;
      }
    },
    isEnabled: () => trafficEnabled,
    reset(seed, targetSimTime = 0) {
      if (seed !== undefined && seed !== null) {
        seedRng(seed);
        deterministicMode = true;
      } else {
        deterministicMode = false;
        seedRng(((Math.random() * 0x7fffffff) | 0) || 198045);
      }
      simTimeCursor = 0;
      randomizeAll();
      if (deterministicMode && targetSimTime > 0) {
        fastForwardTo(targetSimTime);
      }
    },
    setDeterministicMode(on) {
      deterministicMode = !!on;
    },
    getSeed: () => currentSeed,
    getMinClearGap,
    getSnapshot() {
      return {
        corridorHealth: getMinClearGap(),
        trams: tramPool.map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.lat * 10) / 10 })),
        slavijaFirst3: slavijaPool.slice(0, 3).map((v) => ({ kind: v.kind, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        roamingFirst3: roamingPool.slice(0, 3).map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        oncomingFirst3: oncomingPool.slice(0, 3).map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.lat * 10) / 10, vx: Math.round(v.vx), vz: Math.round(v.vz) })),
        couriersFirst3: couriers.slice(0, 3).map((c) => ({ brand: c.brand, mode: c.mode, s: Math.round(c.s), side: c.startSide })),
        pothole0: potholes[0] ? { x: Math.round(potholes[0].x), z: Math.round(potholes[0].z) } : null,
      };
    },
    update(carState, dt, timeSec, isRacing) {
      if (!trafficEnabled) {
        if (activeBubbles.length) activeBubbles.length = 0;
        return;
      }
      globalHeckleCooldown = Math.max(0, globalHeckleCooldown - dt);
      globalHonkCooldown = Math.max(0, globalHonkCooldown - dt);
      globalPotholeCooldown = Math.max(0, globalPotholeCooldown - dt);
      globalCourierCooldown = Math.max(0, globalCourierCooldown - dt);

      for (let i = activeBubbles.length - 1; i >= 0; i--) {
        activeBubbles[i].ttl -= dt;
        if (activeBubbles[i].ttl <= 0) activeBubbles.splice(i, 1);
      }

      // Advance world kinematics:
      // - Multiplayer (deterministicMode): fixed 30Hz lockstep driven strictly by shared `timeSec`!
      // - Solo: smooth variable-dt simulation with local proximity triggers.
      if (deterministicMode) {
        const effTarget = ((Number(timeSec) || 0) % SYNC_CYCLE_SEC + SYNC_CYCLE_SEC) % SYNC_CYCLE_SEC;
        if (effTarget < simTimeCursor - 0.5) {
          seedRng(currentSeed);
          randomizeAll();
          simTimeCursor = 0;
        }
        let guard = 0;
        while (simTimeCursor + DET_SIM_DT <= effTarget && guard < 18000) {
          simTimeCursor += DET_SIM_DT;
          stepKinematics(DET_SIM_DT, simTimeCursor, null, false);
          guard++;
        }
        const rem = Math.max(0, effTarget - simTimeCursor);
        syncVisualMeshes(dt, rem);
      } else {
        stepKinematics(dt, timeSec, carState, isRacing);
        syncVisualMeshes(dt, 0);
      }

      const carVx = carState.vx || 0;
      const carVz = carState.vz || 0;

      // Local-only visibility culling, animations, spatial Doppler audio & player bump collisions
      const nearbySlavijaTaxis = [];

      for (const v of vehicles) {
        v.heckleCooldown = Math.max(0, v.heckleCooldown - dt);
        v.honkCooldown = Math.max(0, v.honkCooldown - dt);
        v.whooshCooldown = Math.max(0, v.whooshCooldown - dt);
        v.hornFlashTimer = Math.max(0, v.hornFlashTimer - dt);
        v.yellAnimTimer = Math.max(0, v.yellAnimTimer - dt);

        const dx = v.x - carState.x;
        const dz = v.z - carState.z;
        const dSq = dx * dx + dz * dz;
        const inView = dSq < cullDistSq;
        v.mesh.visible = inView;

        // Animate angry taxi driver leaning out the window + flashing high-beams + horn rumble!
        if (inView && dSq < 130 * 130 && v.kind === 'taxi' && v.mesh.userData) {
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

        const dCar = Math.sqrt(dSq);
        const safeD = Math.max(dCar, 0.1);
        const ux = dx / safeD;
        const uz = dz / safeD;
        const closingSpeed = (carVx - v.vx) * ux + (carVz - v.vz) * uz;
        const relSpeed = Math.hypot(carVx - v.vx, carVz - v.vz);

        if (v.kind === 'taxi' && v.slavijaOnly && dCar < 78) {
          nearbySlavijaTaxis.push({ v, dCar });
        }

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

        if (dCar < 8.8 && relSpeed > 19.0 && v.whooshCooldown <= 0) {
          v.whooshCooldown = 4.5;
          callbacks.onFlybyWhoosh?.(v, clamp(relSpeed / 42, 0.35, 1.0));
        }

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

        if (v.kind === 'tram' && dCar < 40 && closingSpeed > 9 && v.honkCooldown <= 0) {
          v.honkCooldown = 8.0 + Math.random() * 3.0;
          callbacks.onTramNear?.(v, v.label, null);
        }
        if (v.kind === 'tram' && dCar < 18.0 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 9.0 + Math.random() * 3.5;
          globalHeckleCooldown = 2.6 + Math.random() * 1.0;
          const line = nextTramCallout();
          activeBubbles.push({ vehicle: v, text: line, ttl: 2.7, kind: 'tram' });
          if (v.honkCooldown <= 5.5) {
            v.honkCooldown = 7.5;
            callbacks.onTramNear?.(v, v.label, line);
          }
        }

        if (v.kind === 'tram') {
          if (resolvePlayerBumpOBB(carState, v, v.halfW, v.halfL, false)) {
            callbacks.onVehicleBump?.('tram', v);
            if (v.heckleCooldown <= 6.5) {
              v.heckleCooldown = 8.0;
              const line = nextTramCallout();
              activeBubbles.push({ vehicle: v, text: line, ttl: 2.6, kind: 'tram' });
            }
          }
        } else if (v.kind === 'bus') {
          if (resolvePlayerBumpOBB(carState, v, v.halfW, v.halfL, false)) {
            callbacks.onVehicleBump?.('bus', v);
            if (v.heckleCooldown <= 6.5) {
              v.heckleCooldown = 8.0;
              const line = nextBusCallout();
              activeBubbles.push({ vehicle: v, text: line, ttl: 2.5, kind: 'bus' });
            }
          }
        } else {
          if (resolvePlayerBumpOBB(carState, v, v.halfW, v.halfL, false)) {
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

      for (const c of couriers) {
        c.warnCooldown = Math.max(0, c.warnCooldown - dt);
        if (isRacing && resolvePlayerBumpOBB(carState, c, 0.48, 0.90, true)) {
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
