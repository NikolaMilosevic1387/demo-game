import * as THREE from 'three/webgpu';
import { createGameRenderer } from './engine/renderer.js';
import { createCameraRig } from './engine/cameraRig.js';
import { createBelgradeTrack } from './track/belgradeSpline.js';
import { buildBelgradeTrackScene } from './track/trackMesh.js';
import { createYugo45, createYugoVFX } from './scene/yugoModel.js';
import { createSkyAndLighting } from './scene/skyAndLighting.js';
import { buildBelgradeLandmarks } from './scene/belgradeLandmarks.js';
import { buildBelgradeProps } from './scene/belgradeProps.js';
import { buildBelgradeTraffic } from './scene/belgradeTraffic.js';
import { createInputController } from './physics/input.js';
import { createYugoPhysics } from './physics/yugoPhysics.js';
import { createYugoAudio } from './audio/yugoAudio.js';
import { createYugoRadio } from './audio/yugoRadio.js';
import { createGhostManager } from './ui/ghost.js';
import { createHUD } from './ui/hud.js';
import { clamp } from './utils/geo.js';

async function boot() {
  const canvas = document.getElementById('gameCanvas');

  // 1. Scene & Camera (3600m far clip so real 1:1 Belgrade skyline — Hram, Kula Beograd, Genex, Ada Bridge — shines!)
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 3600);

  // 2. Renderer (Three.js r187 WebGPURenderer + automatic WebGL2 fallback + TSL Ink Outline Pipeline!)
  const gfx = await createGameRenderer(canvas, scene, camera);

  // 3. Load Real OpenStreetMap Belgrade City Layout (1,786 streets, 6,211 extruded buildings, Sava+Danube rivers, 63 parks!)
  let cityData = null;
  try {
    const resp = await fetch('./src/data/belgradeCityData.json');
    if (resp.ok) cityData = await resp.json();
  } catch (err) {
    console.warn('Could not load belgradeCityData.json, falling back to GP track only:', err);
  }

  // 4. Real 1:1 GPS Belgrade Track & Street Grid (~10.8 km closed circuit + full Free Roam city)
  const track = createBelgradeTrack(cityData);
  const trackScene = buildBelgradeTrackScene(track);
  scene.add(trackScene.group);

  // 4. Sky, Clouds, Golden-Hour Lighting & Car-Tracking Shadows
  const sky = createSkyAndLighting(scene, trackScene.waterMesh);

  // 5. Belgrade Iconic Landmarks, Instanced Props, Animated GSP Trams, Slavija Jam, Taxis, Buses, Couriers & Potholes!
  const landmarks = buildBelgradeLandmarks(track);
  scene.add(landmarks.group);
  const props = buildBelgradeProps(track);
  scene.add(props.group);

  // 6. Hero Yugo 45 + Drift Smoke/Skid VFX + Translucent Best-Lap Ghost Yugo
  const yugo = createYugo45({ isGhost: false });
  scene.add(yugo.root);
  const vfx = createYugoVFX(scene);

  const ghostYugo = createYugo45({ isGhost: true });
  ghostYugo.root.visible = false;
  scene.add(ghostYugo.root);

  // 7. Audio, Belgrade Radio Lola / Cerak FM, Ghost Persistence & Camera Rig
  const audio = createYugoAudio();
  const radio = createYugoRadio();
  const ghostMgr = createGhostManager();
  const camRig = createCameraRig(camera);

  const traffic = buildBelgradeTraffic(track, {
    onTaxiHeckle: () => radio.playTaxiHorn(),
    onBusNear: () => radio.playBusHorn(),
    onCourierDart: (brand, txt) => {
      radio.playScooterBell();
      hud.showLandmarkToast(brand === 'wolt' ? 'WOLT DOSTAVA 🛵' : 'GLOVO DOSTAVA 🛵', txt, 1900);
    },
    onPotholeHit: (msg) => {
      radio.playPotholeThud();
      hud.showLandmarkToast('RUPA NA PUTU!', msg || 'ODOŠE AMORTIZERI!', 1300);
    },
    onVehicleBump: (kind) => {
      audio.playImpact(kind === 'bus' ? 0.9 : 0.6);
      if (kind === 'bus') radio.playBusHorn();
    },
  });
  scene.add(traffic.group);

  let phase = 'title'; // 'title' | 'countdown' | 'race' | 'finish'
  let countdownTimer = 0;
  let lastCountdownStage = '';

  // 8. Physics Engine (60 Hz fixed step, 12 sub-steps)
  const physics = createYugoPhysics(track, {
    onGearShift: () => {
      audio.playPop(0.5);
    },
    onBackfire: (str) => {
      yugo.triggerBackfire(str);
      audio.playPop(str);
    },
    onImpact: (str) => {
      audio.playImpact(str);
    },
    onZoneChange: (zone, kicker) => {
      hud.showLandmarkToast(kicker, zone);
    },
    onSector: (sectorIdx, secTime) => {
      const best = ghostMgr.getBest();
      const bestSec = best?.bestSectors?.[sectorIdx - 1] ?? null;
      hud.markSectorComplete(sectorIdx, secTime, bestSec);
      if (sectorIdx < 3) audio.playSector();
    },
    onLapComplete: (stats) => {
      phase = 'finish';
      const bestRes = ghostMgr.finishLap(stats);
      hud.updateTitlePB(ghostMgr.getBest());
      hud.showFinish(stats, bestRes);
      hud.setPhase('finish');
      audio.playFinish();
    },
  });

  // 9. HUD & Garage Bindings
  let driveMode = 'race'; // 'race' | 'freeroam'
  let runCount = 0;
  const startCountdown = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    audio.unlock();
    radio.unlock();
    if (runCount > 0) {
      radio.shuffleForNewRun();
    }
    runCount++;
    const isFree = driveMode === 'freeroam';
    document.body.dataset.mode = driveMode;
    physics.setFreeRoam(isFree);
    trackScene.setFreeRoam(isFree);
    physics.resetToStart();
    traffic.reset();
    props.reset?.();
    vfx.reset();
    ghostMgr.startRecording();
    hud.resetSectorBars();
    camRig.snapToCar(physics.state);
    if (isFree) {
      phase = 'race';
      physics.startRace();
      hud.setPhase('race');
      hud.showLandmarkToast('SLOBODNA VOŽNJA · 1:1 BEOGRAD', 'SVE ULICE SU OTVORENE!', 2800);
      return;
    }
    phase = 'countdown';
    countdownTimer = 0;
    lastCountdownStage = '';
    hud.setPhase('countdown');
    trackScene.setGantryLights('off');
  };

  const goToTitle = () => {
    physics.resetToStart();
    vfx.reset();
    phase = 'title';
    hud.setPhase('title');
    trackScene.setGantryLights('off');
    ghostYugo.root.visible = false;
  };

  const hud = createHUD(track, {
    onPlay: startCountdown,
    onRestart: () => {
      if (phase === 'race' || phase === 'countdown' || phase === 'finish') {
        startCountdown();
      }
    },
    onMenu: goToTitle,
    onCamera: () => {
      if (phase === 'race' || phase === 'countdown') {
        const mode = camRig.cycleMode();
        hud.showLandmarkToast('CAMERA VIEW', mode.toUpperCase(), 1100);
      }
    },
    onRadio: () => {
      const info = radio.cycleStation();
      hud.showLandmarkToast('YUGO RADIO', info.label, 1400);
    },
    onPaintChange: (paintId) => yugo.setPaint(paintId),
    onSpecChange: (specKey) => physics.setSpec(specKey),
    onMoodChange: (mood) => {
      sky.setMood(mood);
      gfx.setMood(mood);
      yugo.setMood(mood);
      landmarks.setMood(mood);
      props.setMood(mood);
    },
    onRoofChange: (mode) => yugo.setRoofMode(mode),
    onGhostToggle: (on) => ghostMgr.setEnabled(on),
    onModeChange: (mode) => {
      driveMode = mode === 'freeroam' ? 'freeroam' : 'race';
      document.body.dataset.mode = driveMode;
      trackScene.setFreeRoam(driveMode === 'freeroam');
      physics.setFreeRoam(driveMode === 'freeroam');
    },
    onSoundToggle: () => {
      audio.unlock();
      radio.unlock();
      const next = !audio.isEnabled();
      audio.setEnabled(next);
      radio.setSfxEnabled(next);
      radio.setEnabled(next);
      return next;
    },
  });

  hud.setBackendBadge(gfx.backendLabel, gfx.isWebGPU);
  hud.updateTitlePB(ghostMgr.getBest());
  hud.setPhase('title');

  // 10. Unified Input Controller
  const input = createInputController({
    onRestart: () => {
      if (phase === 'race' || phase === 'countdown' || phase === 'finish') startCountdown();
    },
    onCamera: () => {
      if (phase === 'race' || phase === 'countdown') {
        const mode = camRig.cycleMode();
        hud.showLandmarkToast('CAMERA VIEW', mode.toUpperCase(), 1100);
      }
    },
    onRadio: () => {
      const info = radio.cycleStation();
      hud.showLandmarkToast('YUGO RADIO', info.label, 1400);
    },
    onMenu: () => {
      if (phase !== 'title') goToTitle();
    },
  });

  const projVec = new THREE.Vector3();
  const projectToScreen = (wx, wy, wz) => {
    projVec.set(wx, wy, wz).project(camera);
    if (projVec.z > 1.0) return null; // behind camera
    return {
      x: (projVec.x * 0.5 + 0.5) * window.innerWidth,
      y: (-projVec.y * 0.5 + 0.5) * window.innerHeight,
    };
  };

  let customDebugCam = null;

  // Expose lightweight debug telemetry for QA/Playtesting
  window.__yugoDebug = {
    get backend() { return gfx.backendLabel; },
    get isWebGPU() { return gfx.isWebGPU; },
    get phase() { return phase; },
    get trackLength() { return track.totalLength; },
    get slavijaRange() { return track.slavijaRange; },
    get cerakRange() { return track.cerakRange; },
    get kosutnjakRange() { return track.kosutnjakRange; },
    get radio() { return radio.getStationInfo(); },
    get trafficSnapshot() { return traffic.getSnapshot(); },
    get state() { return physics.state; },
    get cityStats() {
      return {
        roads: cityData?.roads?.length || 0,
        buildings: cityData?.buildings?.length || 0,
        intersections: cityData?.intersections?.length || 0,
        parks: cityData?.parks?.length || 0,
        trackLenM: Math.round(track.totalLength),
      };
    },
    setDriveMode(mode) {
      driveMode = mode === 'freeroam' ? 'freeroam' : 'race';
      document.body.dataset.mode = driveMode;
      trackScene.setFreeRoam(driveMode === 'freeroam');
      physics.setFreeRoam(driveMode === 'freeroam');
    },
    startRace: startCountdown,
    setInspectCam(angOffset, dist, height) {
      customDebugCam = angOffset === null ? null : { angOffset, dist, height };
    },
    teleportToXZ(x, z, yaw = 0) {
      const st = track.queryCityStreet(x, z);
      const y = st ? track.getRoadSurfaceHeight(x, z, st.br) + 0.12 : track.getTerrainHeight(x, z);
      physics.state.x = x;
      physics.state.y = y;
      physics.state.z = z;
      physics.state.yaw = yaw;
      physics.state.vx = 0;
      physics.state.vz = 0;
      camRig.snapToCar(physics.state);
    },
    teleportToS(sVal) {
      const pt = track.sampleAt(sVal);
      physics.state.x = pt.x;
      physics.state.y = pt.y + 0.18 + Math.abs(pt.slope || 0) * 0.45;
      physics.state.z = pt.z;
      physics.state.yaw = pt.yaw;
      physics.state.vx = 0;
      physics.state.vz = 0;
      physics.state.s = pt.s;
      physics.state.prevS = pt.s;
      camRig.snapToCar(physics.state);
    },
  };

  // 11. Main 60Hz Fixed-Step Simulation + High-Refresh Render Loop
  const FIXED_DT = 1 / 60;
  let accum = 0;
  let lastNow = performance.now();
  let elapsed = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;
  let displayFps = 60;

  const frame = (now) => {
    requestAnimationFrame(frame);
    const rawDt = (now - lastNow) / 1000;
    lastNow = now;
    const dt = clamp(rawDt, 0.001, 0.05);
    elapsed += dt;

    fpsFrames++;
    fpsAccum += dt;
    if (fpsAccum >= 0.4) {
      displayFps = Math.round(fpsFrames / fpsAccum);
      gfx.adaptQuality?.(displayFps);
      fpsFrames = 0;
      fpsAccum = 0;
    }

    const ctrl = input.poll();

    // Countdown sequence (snappy 1.8s: 3-2-1-VOZI!)
    if (phase === 'countdown') {
      countdownTimer += dt;
      let stage = 'r1';
      let label = '3';
      if (countdownTimer >= 1.65) {
        stage = 'go';
        label = 'VOZI!';
      } else if (countdownTimer >= 1.1) {
        stage = 'r3';
        label = '1';
      } else if (countdownTimer >= 0.55) {
        stage = 'r2';
        label = '2';
      }

      if (stage !== lastCountdownStage) {
        lastCountdownStage = stage;
        hud.setCountdown(stage, label);
        trackScene.setGantryLights(stage);
        audio.playCountdown(stage === 'go');
        if (stage === 'go') {
          phase = 'race';
          physics.startRace();
          hud.setPhase('race');
          setTimeout(() => hud.setCountdown('hide', ''), 700);
        }
      }
    }

    // Fixed 60 Hz physics accumulation
    accum += dt;
    while (accum >= FIXED_DT) {
      accum -= FIXED_DT;
      if (phase === 'race' || phase === 'countdown') {
        physics.stepFixed(ctrl, FIXED_DT, phase === 'race');
        if (phase === 'race') {
          ghostMgr.recordStep(physics.state, FIXED_DT);
        }
      } else if (phase === 'finish') {
        // Gentle coast to a halt after finish
        physics.stepFixed({ throttle: 0, brake: 0.45, steer: 0, handbrake: false }, FIXED_DT, true);
      }
    }

    const st = physics.state;

    // Auto-switch live Serbian Narodnjaci <-> Shuffled REAL Crni Cerak across Novi Beograd / Staza Ušće!
    const inNbgZone = driveMode === 'freeroam'
      ? st.x < -1250
      : (st.s >= track.nbgRange.start && st.s <= track.nbgRange.end);
    if (radio.setZone(inNbgZone) && phase === 'race') {
      const info = radio.getStationInfo();
      if (inNbgZone) {
        hud.showLandmarkToast('🔥 NOVI BEOGRAD · STAZA UŠĆE!', info.label, 2800);
      } else {
        hud.showLandmarkToast('📻 NAZAD U STARI GRAD', info.label, 1800);
      }
    }

    const beatState = radio.updateVisualBeat(dt);
    const stationInfo = radio.getStationInfo();

    // Update Belgrade traffic (Slavija jam, heckling taxis, GSP buses, darting Wolt/Glovo, potholes!)
    traffic.update(st, dt, elapsed, phase === 'race');

    // Sync hero Yugo 45 transform, music beat bounce & VFX
    yugo.root.position.set(st.x, st.y, st.z);
    yugo.root.rotation.y = st.yaw;
    yugo.updateVisuals(st, dt, elapsed, beatState);
    vfx.update(st, dt);

    // Sync translucent Ghost Yugo if racing with a saved PB
    let ghostPose = null;
    if (phase === 'race') {
      ghostPose = ghostMgr.sampleGhost(st.lapTime);
      if (ghostPose) {
        ghostYugo.root.visible = true;
        ghostYugo.root.position.set(ghostPose.x, ghostPose.y, ghostPose.z);
        ghostYugo.root.rotation.y = ghostPose.yaw;
      } else {
        ghostYugo.root.visible = false;
      }
    } else {
      ghostYugo.root.visible = false;
    }

    // Update world animations (Slavija musical fountain, GSP trams, sky clouds, car-tracking sun)
    landmarks.update(elapsed);
    props.update(dt);
    sky.update(st.x, st.y, st.z, dt);
    if (customDebugCam) {
      const a = st.yaw + customDebugCam.angOffset;
      camera.position.set(
        st.x + Math.sin(a) * customDebugCam.dist,
        st.y + customDebugCam.height,
        st.z + Math.cos(a) * customDebugCam.dist
      );
      camera.lookAt(st.x, st.y + 0.78, st.z);
      camera.fov = 38;
      camera.updateProjectionMatrix();
    } else {
      camRig.update(st, phase, dt, elapsed);
    }
    audio.update(st, phase === 'race' || phase === 'countdown');

    // Floating RallyRun-style ♪ ♫ music notes popping out of the Yugo roof on strong beats!
    if (stationInfo.enabled && beatState.beatPulse > 0.86) {
      const carScr = projectToScreen(st.x, st.y + 1.65, st.z);
      if (carScr) {
        hud.spawnBeatNote(carScr.x, carScr.y, beatState.isCerak, beatState.beatCount);
      }
    }

    // Project 3D Belgrade taxi heckle & Wolt/Glovo speech bubbles
    hud.updateSpeechBubbles(traffic.activeBubbles, projectToScreen);

    // Update Race HUD & live Radio Tuner EQ
    if (phase === 'race' || phase === 'countdown') {
      hud.updateRaceHUD(st, ghostPose, displayFps, gfx.backendLabel);
      hud.updateRadioUI(stationInfo, beatState);
    }

    // Render frame through WebGPURenderer + TSL Ink Outline Pipeline!
    const speedBoost = phase === 'race' ? clamp((st.speedKmh - 105) / 60, 0, 1) : 0;
    gfx.render(speedBoost);
  };

  // Set initial Yugo pose on Trg Republike grid
  yugo.root.position.set(physics.state.x, physics.state.y, physics.state.z);
  yugo.root.rotation.y = physics.state.yaw;
  camRig.update(physics.state, 'title', 0.016, 0);

  requestAnimationFrame(frame);
}

boot().catch((err) => {
  console.error('Fatal boot error in YUGO RUN: BEOGRAD:', err);
  const badge = document.getElementById('backendBadge');
  if (badge) badge.textContent = 'BOOT ERROR';
});
