import * as THREE from 'three';
import {
  mergeColoredGeometries,
  makeBoxPart,
  makeCylinderPart,
  makeSpherePart,
  clamp,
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
  'PAZI BRANIK, NA LIZING MI JE!',
  'ŠTA SE GURAŠ, NISMO U FORMULA 1!',
  'JEL TI RADI SIRENA IL SAMO GAS?!',
  'BRE ŠTA VOZIŠ TO, LETI KO RAKETA!',
  'OTKUD JUGO 45 OVAKO BRZ, BRATE?!',
  'ČEKAJ RED KO SVI NORMALNI LJUDI!',
  'MALO FALI DA MI ODNESEŠ VRATA!',
  'NISI SAM NA ULICI, ŠAMPIONE!',
  'ALOO BG-045, POLAKO MALO!',
  'KOJI TI JE OVO PRILAZ NA SLAVIJU?!',
  'MAJSTORE, ZAGREJA MI SE KVAČILO!',
  'SADA ĆE I KIŠA PA TEK NEĆE MOĆI!',
  'AJDE BRE PROLAZI KAD SI VEĆ KRENUO!',
  'OVO NEMA NI U KNEZA MILOŠA U 5 POPODNE!',
];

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
 * Builds stylized low-poly Belgrade Taxi Sedan (Yellow, White, Silver, Pink, or Lux Black with TAXI roof sign).
 */
function buildTaxiMesh(bodyColor) {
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
  return new THREE.Mesh(
    mergeColoredGeometries(parts),
    new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.55 })
  );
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

  const nextTaxiHeckle = createShuffleBag(TAXI_HECKLES);
  const nextBusCallout = createShuffleBag(BUS_CALLOUTS);
  const nextWoltCallout = createShuffleBag(COURIER_CALLOUTS.wolt);
  const nextGlovoCallout = createShuffleBag(COURIER_CALLOUTS.glovo);
  const nextPotholeLine = createShuffleBag(POTHOLE_LINES);
  const nextDriver = createShuffleBag(GSP_DRIVERS);
  const nextRoute = createShuffleBag(GSP_ROUTES);

  const slStart = Math.max(80, track.slavijaRange.start - 55);
  const slEnd = track.slavijaRange.end + 55;
  const slLen = Math.max(180, slEnd - slStart);
  const kosStart = (track.kosutnjakRange?.start ?? 99999);
  const kosEnd = (track.kosutnjakRange?.end ?? -1);
  const hasKos = kosEnd > kosStart + 10;

  const isRestricted = (s) => (s > slStart && s < slEnd) || (hasKos && s > kosStart && s < kosEnd);
  const avoidRestricted = (sVal) => {
    let s = track.wrapS(sVal);
    if (s > slStart && s < slEnd) s = slEnd + 6;
    if (hasKos && s > kosStart && s < kosEnd) s = kosEnd + 6;
    return track.wrapS(s);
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

  // ========================================================================
  // 1. SLAVIJA-ONLY TRAFFIC JAM POOL (15 varied Belgrade taxis + 3 GSP buses)
  // ========================================================================
  for (let i = 0; i < 18; i++) {
    const isBus = i < 3;
    let mesh, label;
    if (isBus) {
      const rt = nextRoute();
      const drv = nextDriver();
      mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv);
      label = `GSP ${rt.line} (${drv.name})`;
    } else {
      const col = TAXI_PALETTE[Math.floor(Math.random() * TAXI_PALETTE.length)];
      mesh = buildTaxiMesh(col);
      label = 'TAXI BG';
    }
    group.add(mesh);

    const v = {
      kind: isBus ? 'bus' : 'taxi',
      slavijaOnly: true,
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
      label,
      x: 0, y: 0, z: 0, yaw: 0,
    };
    vehicles.push(v);
    slavijaPool.push(v);
  }

  // ========================================================================
  // 2. ROAMING BELGRADE GSP BUSES (9) & TAXIS (11) ACROSS THE 10.8 KM CITY!
  // ========================================================================
  for (let i = 0; i < 9; i++) {
    const rt = nextRoute();
    const drv = nextDriver();
    const mesh = buildGspBusMesh(rt.col, rt.line, rt.dest, drv);
    group.add(mesh);
    const v = {
      kind: 'bus',
      slavijaOnly: false,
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
      label: `GSP ${rt.line} (${drv.name})`,
      x: 0, y: 0, z: 0, yaw: 0,
    };
    vehicles.push(v);
    roamingPool.push(v);
  }

  for (let i = 0; i < 11; i++) {
    const col = TAXI_PALETTE[Math.floor(Math.random() * TAXI_PALETTE.length)];
    const mesh = buildTaxiMesh(col);
    group.add(mesh);
    const v = {
      kind: 'taxi',
      slavijaOnly: false,
      mesh,
      s: 0,
      lat: -2.2,
      baseLat: -2.2,
      targetLat: -2.2,
      speed: 16.0,
      surgeAmp: 2.0,
      surgePhase: Math.random() * 6.28,
      laneTimer: 3.5 + Math.random() * 5.5,
      halfW: 0.96,
      halfL: 2.12,
      heckleCooldown: 0,
      label: 'TAXI BG',
      x: 0, y: 0, z: 0, yaw: 0,
    };
    vehicles.push(v);
    roamingPool.push(v);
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
    });
  }

  // ========================================================================
  // 4. BELGRADE ROAD POTHOLES ("Rupe po putu" — dynamically re-scattered!)
  // ========================================================================
  const potholes = [];
  const potholeCount = 72;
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
  let globalPotholeCooldown = 0;
  let globalCourierCooldown = 0;

  function placeOnSpline(obj, s, lat, extraYaw = 0) {
    const pt = track.sampleAt(s);
    const wx = pt.x + pt.rightX * lat;
    const wz = pt.z + pt.rightZ * lat;
    const wy = pt.y + 0.14;
    obj.x = wx;
    obj.y = wy;
    obj.z = wz;
    obj.yaw = pt.yaw + extraYaw;
    obj.mesh.position.set(wx, wy, wz);
    obj.mesh.rotation.y = obj.yaw;
  }

  /**
   * Re-randomizes ALL Belgrade characters, traffic jam slalom gaps, roaming vehicles,
   * Wolt/Glovo rider behaviors & spawns, and road potholes so every run feels genuinely alive!
   */
  function randomizeAll() {
    activeBubbles.length = 0;
    globalHeckleCooldown = 0;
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
      placeOnSpline(v, v.s, v.lat);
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
      const laneSign = Math.random() > 0.42 ? 1 : -1;
      v.baseLat = laneSign * (v.kind === 'bus' ? 2.25 : 1.9 + Math.random() * 0.65);
      v.lat = v.baseLat;
      v.targetLat = v.baseLat;
      v.speed = v.kind === 'bus' ? 11.5 + Math.random() * 4.5 : 13.5 + Math.random() * 6.0;
      v.surgeAmp = 0.9 + Math.random() * 1.6;
      v.surgePhase = Math.random() * Math.PI * 2;
      v.laneTimer = 3.5 + Math.random() * 6.5;
      v.heckleCooldown = 0;
      placeOnSpline(v, v.s, v.lat);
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
      placeOnSpline(c, c.s, c.lat);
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
      const py = pt.y + 0.18;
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
    reset: randomizeAll,
    getSnapshot() {
      return {
        slavijaFirst3: slavijaPool.slice(0, 3).map((v) => ({ kind: v.kind, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        roamingFirst3: roamingPool.slice(0, 3).map((v) => ({ label: v.label, s: Math.round(v.s), lat: Math.round(v.baseLat * 10) / 10 })),
        couriersFirst3: couriers.slice(0, 3).map((c) => ({ brand: c.brand, mode: c.mode, s: Math.round(c.s), side: c.startSide })),
        pothole0: potholes[0] ? { x: Math.round(potholes[0].x), z: Math.round(potholes[0].z) } : null,
      };
    },
    update(carState, dt, timeSec, isRacing) {
      globalHeckleCooldown = Math.max(0, globalHeckleCooldown - dt);
      globalPotholeCooldown = Math.max(0, globalPotholeCooldown - dt);
      globalCourierCooldown = Math.max(0, globalCourierCooldown - dt);

      for (let i = activeBubbles.length - 1; i >= 0; i--) {
        activeBubbles[i].ttl -= dt;
        if (activeBubbles[i].ttl <= 0) activeBubbles.splice(i, 1);
      }

      // 1. Update Belgrade Taxis & GSP Buses
      for (const v of vehicles) {
        v.heckleCooldown = Math.max(0, v.heckleCooldown - dt);

        if (v.slavijaOnly) {
          // Organic stop-and-go Slavija traffic jam waves!
          const waveSpeed = Math.max(0.7, v.speed + Math.sin(timeSec * 0.95 + v.surgePhase) * v.surgeAmp);
          v.s += waveSpeed * dt;
          if (v.s > slEnd) v.s = slStart + (v.s - slEnd);
          v.lat = v.baseLat + Math.sin(timeSec * 0.72 + v.surgePhase) * 0.32;
        } else {
          // Dynamic roaming Belgrade traffic with organic lane changes & speed modulation!
          const curSpeed = Math.max(8.0, v.speed + Math.sin(timeSec * 0.45 + v.surgePhase) * v.surgeAmp);
          v.s = avoidRestricted(v.s + curSpeed * dt);
          const pt = track.sampleAt(v.s);
          const maxLat = Math.max(1.5, pt.roadHalfWidth - 1.55);

          v.laneTimer -= dt;
          if (v.laneTimer <= 0) {
            v.laneTimer = 4.5 + Math.random() * 6.5;
            // Taxis actively switch lanes; buses occasionally overtake!
            if (v.kind === 'taxi' || Math.random() < 0.35) {
              const flip = Math.random() > 0.5 ? -1 : 1;
              v.targetLat = flip * clamp(1.9 + Math.random() * 0.7, 1.3, maxLat);
            }
          }
          const clampedTarget = clamp(v.targetLat, -maxLat, maxLat);
          const dLat = (clampedTarget - v.lat) * clamp(dt * 1.8, 0, 1);
          v.lat += dLat;
        }

        placeOnSpline(v, v.s, v.lat);

        if (!isRacing) continue;

        const dCar = Math.hypot(carState.x - v.x, carState.z - v.z);
        if (v.kind === 'taxi' && dCar < 15.5 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 8.5 + Math.random() * 3.5;
          globalHeckleCooldown = 2.8 + Math.random() * 1.2;
          const line = nextTaxiHeckle();
          activeBubbles.push({ vehicle: v, text: line, ttl: 2.7, kind: 'taxi' });
          callbacks.onTaxiHeckle?.(line);
        }

        if (v.kind === 'bus' && dCar < 13.5 && v.heckleCooldown <= 0 && globalHeckleCooldown <= 0) {
          v.heckleCooldown = 9.5 + Math.random() * 3.5;
          globalHeckleCooldown = 3.0 + Math.random() * 1.2;
          const line = nextBusCallout();
          activeBubbles.push({ vehicle: v, text: line, ttl: 2.6, kind: 'bus' });
          callbacks.onBusNear?.(v.label, line);
        }

        if (v.kind === 'bus') {
          const sinB = Math.sin(v.yaw);
          const cosB = Math.cos(v.yaw);
          for (const off of [-3.1, 0, 3.1]) {
            if (resolvePlayerBump(carState, v.x + sinB * off, v.z + cosB * off, 1.32, 1.9, false)) {
              callbacks.onVehicleBump?.('bus');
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
            callbacks.onVehicleBump?.('taxi');
            if (v.heckleCooldown <= 6.5) {
              v.heckleCooldown = 7.5;
              const line = nextTaxiHeckle();
              activeBubbles.push({ vehicle: v, text: line, ttl: 2.6, kind: 'taxi' });
              callbacks.onTaxiHeckle?.(line);
            }
          }
        }
      }

      // 2. Update Wolt & Glovo Delivery Riders (darters, weavers & lane-splitters!)
      for (const c of couriers) {
        c.warnCooldown = Math.max(0, c.warnCooldown - dt);
        const ptC = track.sampleAt(c.s);
        const maxLat = Math.max(2.0, ptC.roadHalfWidth - 0.8);

        if (c.mode === 'weaver') {
          c.s = track.wrapS(c.s + c.speed * dt);
          if (c.s > kosStart && c.s < kosEnd) c.s = kosEnd + 6;
          const targetLat = Math.sin(timeSec * c.weaveFreq + c.phase) * (maxLat * 0.76);
          const dLat = (targetLat - c.lat) * dt * 2.6;
          c.lat += dLat;
          placeOnSpline(c, c.s, c.lat, -dLat * 1.6);
        } else if (c.mode === 'zipper') {
          // Fast Belgrade lane-splitter cutting near center & darting slightly left/right!
          c.s = track.wrapS(c.s + c.speed * dt);
          if (c.s > kosStart && c.s < kosEnd) c.s = kosEnd + 6;
          const targetLat = Math.sin(timeSec * (c.weaveFreq * 1.45) + c.phase) * 1.35;
          const dLat = (targetLat - c.lat) * dt * 3.4;
          c.lat += dLat;
          placeOnSpline(c, c.s, c.lat, -dLat * 1.9);
        } else {
          // DARTER: hides near curb, suddenly jumps out at randomized distance!
          let dsAhead = c.s - carState.s;
          if (dsAhead < -track.totalLength * 0.5) dsAhead += track.totalLength;
          if (dsAhead > track.totalLength * 0.5) dsAhead -= track.totalLength;

          if (c.dartState === 'waiting') {
            placeOnSpline(c, c.s, c.startSide * (maxLat + 0.35), -c.startSide * 0.65);
            if (isRacing && dsAhead > 14 && dsAhead < c.triggerDist && carState.speed > 10) {
              c.dartState = 'darting';
              c.dartTimer = 0;
              if (globalCourierCooldown <= 0) {
                globalCourierCooldown = 2.4 + Math.random() * 1.0;
                const txt = c.brand === 'wolt' ? nextWoltCallout() : nextGlovoCallout();
                activeBubbles.push({ vehicle: c, text: txt, ttl: 2.3, kind: c.brand });
                callbacks.onCourierDart?.(c.brand, txt);
              }
            }
          } else if (c.dartState === 'darting') {
            c.dartTimer += dt;
            c.s = track.wrapS(c.s + c.speed * dt);
            const targetLat = -c.startSide * (maxLat * (0.28 + (c.phase % 0.45)));
            const stepLat = (targetLat - c.lat) * clamp(dt * 3.0, 0, 1);
            c.lat += stepLat;
            placeOnSpline(c, c.s, c.lat, clamp(-stepLat * 3.0, -0.55, 0.55));
            if (c.dartTimer > 4.5) {
              c.dartState = 'done';
            }
          } else {
            c.s = track.wrapS(c.s + c.speed * 0.8 * dt);
            placeOnSpline(c, c.s, c.lat);
            // Once passed far behind, re-spawn at a BRAND NEW random Belgrade location & side!
            if (Math.abs(dsAhead) > 190) {
              c.s = pickRandomCityS(90);
              c.homeS = c.s;
              c.startSide = Math.random() > 0.5 ? 1 : -1;
              c.triggerDist = 18 + Math.random() * 34;
              c.lat = c.startSide * 4.3;
              c.dartState = 'waiting';
            }
          }
        }

        if (isRacing && resolvePlayerBump(carState, c.x, c.z, 0.55, 0.95, true)) {
          if (c.warnCooldown <= 0) {
            c.warnCooldown = 3.0;
            const txt = c.brand === 'wolt' ? nextWoltCallout() : nextGlovoCallout();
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
