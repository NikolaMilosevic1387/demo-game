import * as THREE from 'three';
import { mulberry32 } from '../utils/geo.js';

const MOOD_PRESETS = {
  golden: {
    skyStops: [
      [0.0, '#1f4e7a'],
      [0.36, '#4879a6'],
      [0.62, '#c88c74'],
      [0.78, '#f0a66c'],
      [0.88, '#ffd499'],
      [1.0, '#f0b882'],
    ],
    fogColor: '#e9b78d',
    fogNear: 210,
    fogFar: 980,
    sunColor: '#ffe0a8',
    sunIntensity: 2.35,
    sunDir: new THREE.Vector3(-0.62, 0.36, 0.55).normalize(),
    hemiSky: '#9bc4e8',
    hemiGround: '#8a6b52',
    hemiIntensity: 1.05,
    waterColor: '#2c7794',
    cloudColor: '#fff0d8',
  },
  midday: {
    skyStops: [
      [0.0, '#1c6ab5'],
      [0.42, '#4ba0e0'],
      [0.75, '#9ed5f5'],
      [0.92, '#d8eef9'],
      [1.0, '#e5f2f7'],
    ],
    fogColor: '#c9e4f5',
    fogNear: 260,
    fogFar: 1120,
    sunColor: '#fff9eb',
    sunIntensity: 2.5,
    sunDir: new THREE.Vector3(-0.35, 0.82, 0.44).normalize(),
    hemiSky: '#cbe8ff',
    hemiGround: '#8c8375',
    hemiIntensity: 1.15,
    waterColor: '#2489b5',
    cloudColor: '#ffffff',
  },
  dusk: {
    skyStops: [
      [0.0, '#0f162e'],
      [0.35, '#242954'],
      [0.62, '#6d385c'],
      [0.78, '#c95c4e'],
      [0.90, '#f29559'],
      [1.0, '#442b3c'],
    ],
    fogColor: '#56394e',
    fogNear: 170,
    fogFar: 820,
    sunColor: '#ff9659',
    sunIntensity: 1.45,
    sunDir: new THREE.Vector3(-0.78, 0.16, 0.38).normalize(),
    hemiSky: '#5862a6',
    hemiGround: '#3d2d38',
    hemiIntensity: 0.92,
    waterColor: '#1b3e5c',
    cloudColor: '#f2a488',
  },
};

function createSkyTexture(stops) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 512;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [pos, col] of stops) {
    grad.addColorStop(pos, col);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  // Subtle painted sun glow near horizon
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Stylized Belgrade Sky Dome, painted floating low-poly clouds, fog,
 * hemisphere bounce, and car-tracking directional sunlight shadows.
 */
export function createSkyAndLighting(scene, waterMesh, options = {}) {
  const isMobile = !!options.isMobile;
  const skyGeom = new THREE.SphereGeometry(1450, isMobile ? 16 : 24, isMobile ? 12 : 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: createSkyTexture(MOOD_PRESETS.golden.skyStops),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
  });
  const skyDome = new THREE.Mesh(skyGeom, skyMat);
  skyDome.renderOrder = -100;
  scene.add(skyDome);

  // Stylized warm sun disc in sky
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(68, 20),
    new THREE.MeshBasicMaterial({ color: '#fff2c2', fog: false, depthWrite: false })
  );
  sunDisc.renderOrder = -95;
  scene.add(sunDisc);

  // Stylized painted low-poly clouds floating around Belgrade horizon
  const cloudGroup = new THREE.Group();
  const cloudMat = new THREE.MeshBasicMaterial({
    color: MOOD_PRESETS.golden.cloudColor,
    fog: false,
  });
  const rng = mulberry32(452026);
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2 + (rng() - 0.5) * 0.2;
    const radius = 640 + rng() * 340;
    const height = 165 + rng() * 145;
    const cluster = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const rx = 24 + rng() * 26;
      const ry = 10 + rng() * 11;
      const rz = 16 + rng() * 18;
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), cloudMat);
      puff.scale.set(rx, ry, rz);
      puff.position.set((p - puffs * 0.5) * 26, (rng() - 0.5) * 8, (rng() - 0.5) * 14);
      cluster.add(puff);
    }
    cluster.position.set(Math.cos(angle) * radius - 70, height, Math.sin(angle) * radius + 180);
    cluster.lookAt(-70, height * 0.7, 180);
    cloudGroup.add(cluster);
  }
  scene.add(cloudGroup);

  // Lights
  const hemiLight = new THREE.HemisphereLight('#9bc4e8', '#8a6b52', 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight('#ffe0a8', 2.35);
  sunLight.castShadow = true;
  const shadowSize = isMobile ? 512 : 1024;
  sunLight.shadow.mapSize.set(shadowSize, shadowSize);
  sunLight.shadow.camera.near = 15;
  sunLight.shadow.camera.far = isMobile ? 190 : 260;
  const shadowExtent = isMobile ? 38 : 52;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  scene.fog = new THREE.Fog(MOOD_PRESETS.golden.fogColor, 210, 980);

  let currentSunDir = MOOD_PRESETS.golden.sunDir.clone();
  const texCache = new Map();

  function setMood(moodName) {
    const p = MOOD_PRESETS[moodName] || MOOD_PRESETS.golden;
    if (!texCache.has(moodName)) {
      texCache.set(moodName, createSkyTexture(p.skyStops));
    }
    skyMat.map = texCache.get(moodName);
    skyMat.needsUpdate = true;

    scene.fog.color.set(p.fogColor);
    scene.fog.near = p.fogNear;
    scene.fog.far = p.fogFar;

    sunLight.color.set(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    currentSunDir.copy(p.sunDir);

    hemiLight.color.set(p.hemiSky);
    hemiLight.groundColor.set(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;

    cloudMat.color.set(p.cloudColor);
    sunDisc.material.color.set(moodName === 'dusk' ? '#ff8b4d' : '#fff4cc');
    if (waterMesh) {
      waterMesh.material.color.set(p.waterColor);
    }
  }

  setMood('golden');

  return {
    setMood,
    update(carX, carY, carZ, dt) {
      // Keep sky dome & sun disc centered on player
      skyDome.position.set(carX, 0, carZ);
      sunDisc.position.set(
        carX + currentSunDir.x * 1180,
        Math.max(40, currentSunDir.y * 1180),
        carZ + currentSunDir.z * 1180
      );
      sunDisc.lookAt(carX, carY, carZ);

      // Gentle Belgrade cloud drift
      cloudGroup.rotation.y += dt * 0.0022;

      // Track tight shadow frustum directly around the Yugo (snapped slightly to reduce edge crawl)
      const sx = Math.round(carX / 2) * 2;
      const sz = Math.round(carZ / 2) * 2;
      sunLight.target.position.set(sx, carY, sz);
      sunLight.position.set(
        sx + currentSunDir.x * 155,
        carY + Math.max(45, currentSunDir.y * 155),
        sz + currentSunDir.z * 155
      );
    },
  };
}
