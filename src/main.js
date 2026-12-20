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
import { createDopplerTrafficAudio } from './audio/dopplerTrafficAudio.js';
import { createGhostManager } from './ui/ghost.js';
import { createHUD } from './ui/hud.js';
import { createMultiplayerManager } from './net/multiplayer.js';
import { clamp, lerp, wrapAngle, formatTime } from './utils/geo.js';

async function boot() {
  const canvas = document.getElementById('gameCanvas');

  // 1. Scene & Camera
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.35, 1650);

  // 2. Renderer (Three.js r187 WebGPURenderer + automatic WebGL2 fallback + TSL Ink Outline Pipeline!)
  const gfx = await createGameRenderer(canvas, scene, camera);
  if (gfx.isMobile) {
    document.body.classList.add('is-mobile');
  }

  // 3. Belgrade Full-Lap Track (~3.3 km closed street circuit)
  const track = createBelgradeTrack();
  const trackScene = buildBelgradeTrackScene(track, { isMobile: gfx.isMobile });
  // Freeze static track world matrices once (eliminates per-frame matrix traversal on static geometry)
  trackScene.group.updateMatrixWorld(true);
  trackScene.group.traverse((obj) => {
    obj.matrixAutoUpdate = false;
  });
  scene.add(trackScene.group);

  // 4. Sky, Clouds, Golden-Hour Lighting & Car-Tracking Shadows
  const sky = createSkyAndLighting(scene, trackScene.waterMesh, { isMobile: gfx.isMobile });

  // 5. Belgrade Iconic Landmarks, Instanced Props, Animated GSP Trams, Slavija Jam, Taxis, Buses, Couriers & Potholes!
  const landmarks = buildBelgradeLandmarks(track);
  scene.add(landmarks.group);
  const props = buildBelgradeProps(track, { isMobile: gfx.isMobile });
  scene.add(props.group);

  // 6. Hero Yugo 45 + Drift Smoke/Skid VFX + Translucent Best-Lap Ghost Yugo
  const yugo = createYugo45({ isGhost: false });
  scene.add(yugo.root);
  const vfx = createYugoVFX(scene);

  const ghostYugo = createYugo45({ isGhost: true });
  ghostYugo.root.visible = false;
  scene.add(ghostYugo.root);

  // 7. Audio, Belgrade Radio Lola / Cerak FM, 3D Doppler Traffic Audio, Ghost Persistence & Camera Rig
  const audio = createYugoAudio();
  let mp = null;
  const radio = createYugoRadio({
    onStationChange: (syncState) => {
      if (mp?.isOnline()) {
        mp.sendRadioState(syncState);
      }
    },
    onTrackEnded: (seq) => {
      if (mp?.hasPeers()) {
        mp.sendRadioNext(seq);
        return true;
      }
      return false;
    },
  });
  const dopplerAudio = createDopplerTrafficAudio({
    onShoutStart: (dur, gain) => radio.duckForShout(dur, gain),
  });
  dopplerAudio.preload();
  const ghostMgr = createGhostManager();
  const camRig = createCameraRig(camera);
  mp = createMultiplayerManager(scene, {
    onStatusChange: (info) => hud.updateMultiplayerStatus(info),
    onSettingsChange: (settings, changedBy, { isWelcome } = {}) => {
      applyLobbySettings(settings, { fromRemote: true });
      if (!isWelcome && changedBy) {
        const trafficTxt = settings.traffic ? 'SAOBRAĆAJ ON' : 'SAOBRAĆAJ OFF';
        const colTxt = settings.collisions ? 'SUDARI ON' : 'SUDARI OFF';
        hud.showLandmarkToast(`SOBA · ${changedBy}`, `${trafficTxt} · ${colTxt}`, 2000);
      }
    },
    onRadioSync: (radioState, serverNow, { isWelcome } = {}) => {
      const changed = radio.applyRemoteState(radioState, serverNow, { silent: !!isWelcome });
      if (changed && !isWelcome && phase !== 'title') {
        const info = radio.getStationInfo();
        const kicker = radioState.changedBy ? `RADIO · ${radioState.changedBy}` : 'ROOM RADIO SYNC';
        hud.showLandmarkToast(kicker, info.label, 1900);
      }
    },
    onWelcome: ({ seed }) => {
      if (seed !== undefined && seed !== null) {
        traffic.reset(seed, mp.getSimTime());
        props.reset?.(seed);
      }
    },
    onRaceStart: (ev) => {
      startCountdown({
        synced: true,
        seed: ev.seed,
        goAt: ev.goAt,
        gridSlot: ev.mySlot,
      });
      hud.showLandmarkToast('🏁 F2 GRID START', `POZICIJA P${ev.mySlot + 1} · SPREMNI!`, 2400);
    },
    onPlayerJoin: (pname) => {
      if (phase === 'race' || phase === 'countdown') {
        hud.showLandmarkToast('ONLINE VOZAČ', `${pname} UŠAO U SOBU`, 1800);
      }
    },
    onPlayerLeave: (pname) => {
      if (phase === 'race' || phase === 'countdown') {
        hud.showLandmarkToast('ONLINE VOZAČ', `${pname} NAPUSTIO SOBU`, 1600);
      }
    },
    onPlayerFinish: (pname, lapTime) => {
      hud.showLandmarkToast('🏁 ZAVRŠIO KRUG', `${pname} · ${formatTime(lapTime)}`, 2800);
    },
  });

  const traffic = buildBelgradeTraffic(track, {
    isMobile: gfx.isMobile,
    onTaxiHorn: (vehicle, pattern, volMul) => dopplerAudio.playTaxiHorn(vehicle, pattern, volMul),
    onTaxiYell: (vehicle, shoutEntry, opts) => dopplerAudio.playTaxiYell(vehicle, shoutEntry, opts),
    onFlybyWhoosh: (vehicle, intensity) => dopplerAudio.playFlybyWhoosh(vehicle, intensity),
    onBusNear: (vehicle) => dopplerAudio.playBusHorn(vehicle),
    onTramNear: (vehicle) => dopplerAudio.playTramBell(vehicle),
    onCourierDart: (vehicle, brand, txt) => {
      dopplerAudio.playScooterHorn(vehicle);
      hud.showLandmarkToast(brand === 'wolt' ? 'WOLT DOSTAVA 🛵' : 'GLOVO DOSTAVA 🛵', txt, 1900);
    },
    onPotholeHit: (msg) => {
      radio.playPotholeThud();
      hud.showLandmarkToast('RUPA NA PUTU!', msg || 'ODOŠE AMORTIZERI!', 1300);
    },
    onVehicleBump: (kind, vehicle) => {
      audio.playImpact(kind === 'tram' ? 1.0 : kind === 'bus' ? 0.9 : 0.6);
      if (kind === 'bus' && vehicle) dopplerAudio.playBusHorn(vehicle);
      if (kind === 'tram' && vehicle) dopplerAudio.playTramBell(vehicle);
    },
  });
  scene.add(traffic.group);

  let phase = 'title'; // 'title' | 'countdown' | 'race' | 'finish'
  let countdownTimer = 0;
  let lastCountdownStage = '';
  let mpGoAt = 0; // Server ms timestamp for synchronized F2 grid lights-out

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
      mp.sendFinish(stats.lapTime);
      hud.updateTitlePB(ghostMgr.getBest());
      hud.showFinish(stats, bestRes);
      hud.setPhase('finish');
      audio.playFinish();
    },
  });

  // 9. HUD & Garage Bindings
  let runCount = 0;
  const startCountdown = (opts = null) => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    audio.unlock();
    radio.unlock();
    dopplerAudio.unlock();
    dopplerAudio.stopAll();
    if (runCount > 0 && !mp.hasPeers()) {
      radio.shuffleForNewRun();
    }
    runCount++;
    const mpPrefs = mp.getPrefs();
    const isSynced = !!opts?.synced;
    const useGrid = isSynced || mpPrefs.status === 'online';
    const slot = isSynced ? opts.gridSlot : (mpPrefs.mySlot || 0);
    const seed = isSynced ? opts.seed : (mpPrefs.status === 'online' ? mpPrefs.roomSeed : null);
    mpGoAt = isSynced ? (opts.goAt || 0) : 0;

    physics.resetToStart(slot, useGrid);
    syncPrevPose();
    if (isSynced) {
      traffic.reset(seed, mp.getSimTime());
      props.reset?.(seed);
    } else if (mpPrefs.status === 'online' && seed !== null && seed !== undefined) {
      // Stay synchronized with the shared room clock & seed when restarting individually online!
      if (traffic.getSeed() !== (Number(seed) >>> 0)) {
        traffic.reset(seed, mp.getSimTime());
        props.reset?.(seed);
      }
    } else {
      traffic.reset(null);
      props.reset?.();
    }
    vfx.reset();
    ghostMgr.startRecording();
    hud.resetSectorBars();
    camRig.snapToCar(physics.state);
    phase = 'countdown';
    countdownTimer = 0;
    lastCountdownStage = '';
    hud.setPhase('countdown');
    trackScene.setGantryLights('off');
  };

  const goToTitle = () => {
    dopplerAudio.stopAll();
    physics.resetToStart();
    vfx.reset();
    phase = 'title';
    hud.setPhase('title');
    trackScene.setGantryLights('off');
    ghostYugo.root.visible = false;
  };

  const handleRadioCycle = () => {
    const info = radio.cycleStation();
    hud.updateRadioToggleUI(info.enabled);
    hud.showLandmarkToast('YUGO RADIO', info.label, 1400);
  };

  const applyMood = (mood) => {
    sky.setMood(mood);
    gfx.setMood(mood);
    yugo.setMood(mood);
    mp.setMood(mood);
    landmarks.setMood(mood);
    props.setMood(mood);
  };

  const applyLobbySettings = (settings = {}, { fromRemote = false } = {}) => {
    if (settings.mood) {
      applyMood(settings.mood);
    }
    if (typeof settings.traffic === 'boolean') {
      traffic.setEnabled(settings.traffic);
    }
    hud.syncLobbySettingsUI(settings);
    if (!fromRemote && mp?.isOnline()) {
      mp.sendSettings(settings);
    }
  };

  const setGhostEnabled = (on, showToast = false) => {
    ghostMgr.setEnabled(on);
    hud.syncGhostUI(on);
    if (!on) {
      ghostYugo.root.visible = false;
    }
    if (showToast) {
      hud.showLandmarkToast('GHOST', on ? 'GHOST UPALJEN' : 'GHOST UGAŠEN', 1400);
    }
  };

  const handleRadioToggle = () => {
    const isOn = radio.toggleRadio();
    hud.updateRadioToggleUI(isOn);
    hud.showLandmarkToast('YUGO RADIO', isOn ? radio.getStationInfo().label : 'RADIO UGAŠEN', 1300);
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
    onRadio: handleRadioCycle,
    onRadioToggle: handleRadioToggle,
    onPaintChange: (paintId) => {
      yugo.setPaint(paintId);
      mp.updateProfile({ paint: paintId });
    },
    onSpecChange: (specKey) => {
      physics.setSpec(specKey);
      mp.updateProfile({ spec: specKey });
    },
    onMoodChange: (mood) => {
      applyLobbySettings({ mood });
    },
    onTrafficToggle: (on) => {
      applyLobbySettings({ traffic: on });
      hud.showLandmarkToast('SAOBRAĆAJ', on ? 'GUŽVA UKLJUČENA' : 'PRAZNE ULICE', 1500);
    },
    onCollisionsToggle: (on) => {
      applyLobbySettings({ collisions: on });
      hud.showLandmarkToast('SUDARI', on ? 'SUDARI UKLJUČENI' : 'BEZ SUDARA', 1500);
    },
    onRoofChange: (mode) => {
      yugo.setRoofMode(mode);
      mp.updateProfile({ roof: mode });
    },
    onGhostToggle: (on) => setGhostEnabled(on, false),
    onGhostCycle: () => setGhostEnabled(!ghostMgr.isEnabled(), true),
    onGhostReset: () => {
      ghostMgr.resetBest();
      ghostYugo.root.visible = false;
      hud.updateTitlePB(null);
      hud.showLandmarkToast('GHOST RESETOVAN', 'SAČUVANI REKORD OBRISAN', 1800);
    },
    onMpJoin: (nameVal, roomVal) => {
      mp.updateProfile({ name: nameVal });
      mp.connect(roomVal);
      const prefs = mp.getPrefs();
      hud.setMpPrefs(prefs.name, prefs.room);
      hud.showLandmarkToast('MULTIPLAYER', `SOBA: ${prefs.room}`, 1600);
    },
    onMpNameChange: (nameVal) => {
      mp.updateProfile({ name: nameVal });
      hud.setMpPrefs(mp.getPrefs().name, mp.getPrefs().room);
    },
    onMpReadyToggle: () => {
      const prefs = mp.getPrefs();
      mp.setReady(!prefs.ready);
    },
    onMpForceStart: () => {
      mp.forceStartRace();
    },
    onMpCopyLink: () => mp.getShareUrl(),
    onSoundToggle: () => {
      audio.unlock();
      radio.unlock();
      dopplerAudio.unlock();
      const next = !audio.isEnabled();
      audio.setEnabled(next);
      radio.setSfxEnabled(next);
      radio.setEnabled(next);
      dopplerAudio.setEnabled(next);
      hud.updateRadioToggleUI(next);
      return next;
    },
  });

  hud.setBackendBadge(gfx.backendLabel, gfx.isWebGPU);
  hud.updateTitlePB(ghostMgr.getBest());
  hud.syncGhostUI(ghostMgr.isEnabled());
  hud.syncLobbySettingsUI({ mood: 'golden', traffic: true, collisions: true });
  hud.setPhase('title');
  {
    const prefs = mp.getPrefs();
    hud.setMpPrefs(prefs.name, prefs.room);
    mp.connect(prefs.room);
  }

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
    onRadio: handleRadioCycle,
    onRadioToggle: handleRadioToggle,
    onFullscreen: () => {
      hud.toggleFullscreen?.();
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
    get doppler() { return dopplerAudio.getTelemetry(); },
    get trafficSnapshot() { return traffic.getSnapshot(); },
    get mp() { return mp.getPrefs(); },
    get state() { return physics.state; },
    startRace: startCountdown,
    setInspectCam(angOffset, dist, height) {
      customDebugCam = angOffset === null ? null : { angOffset, dist, height };
    },
    teleportToS(sVal) {
      const pt = track.sampleAt(sVal);
      physics.state.x = pt.x;
      physics.state.y = pt.y;
      physics.state.z = pt.z;
      physics.state.yaw = pt.yaw;
      physics.state.vx = 0;
      physics.state.vz = 0;
      physics.state.s = pt.s;
      physics.state.prevS = pt.s;
      syncPrevPose();
      camRig.snapToCar(physics.state);
    },
  };

  // 11. Main 60Hz Fixed-Step Simulation + Interpolated High-Refresh Render Loop
  const FIXED_DT = 1 / 60;
  let accum = 0;
  let lastNow = performance.now();
  let elapsed = 0;
  let fpsFrames = 0;
  let fpsAccum = 0;
  let displayFps = 60;
  let mpBoardAccum = 0;

  // Previous physics pose for silky-smooth sub-step render interpolation (eliminates high-Hz car judder!)
  const prevPose = {
    x: physics.state.x,
    y: physics.state.y,
    z: physics.state.z,
    yaw: physics.state.yaw,
  };
  const syncPrevPose = () => {
    prevPose.x = physics.state.x;
    prevPose.y = physics.state.y;
    prevPose.z = physics.state.z;
    prevPose.yaw = physics.state.yaw;
    accum = 0;
  };
  const renderState = Object.create(physics.state);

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

    // Countdown sequence (snappy 1.8s solo, or server-synced 3.4s F2 grid countdown!)
    if (phase === 'countdown') {
      let stage = 'r1';
      let label = '3';
      if (mpGoAt > 0) {
        const rem = (mpGoAt - mp.getServerNow()) / 1000;
        if (rem <= 0) {
          stage = 'go';
          label = 'VOZI!';
        } else if (rem <= 1.0) {
          stage = 'r3';
          label = '1';
        } else if (rem <= 2.0) {
          stage = 'r2';
          label = '2';
        } else {
          stage = 'r1';
          label = '3';
        }
      } else {
        countdownTimer += dt;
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
      }

      if (stage !== lastCountdownStage) {
        lastCountdownStage = stage;
        hud.setCountdown(stage, label);
        trackScene.setGantryLights(stage);
        audio.playCountdown(stage === 'go');
        if (stage === 'go') {
          mpGoAt = 0;
          phase = 'race';
          physics.startRace();
          hud.setPhase('race');
          setTimeout(() => hud.setCountdown('hide', ''), 700);
        }
      }
    }

    // Fixed 60 Hz physics accumulation with catch-up cap (prevents frame-freeze spiral on mobile!)
    accum += dt;
    let physSteps = 0;
    while (accum >= FIXED_DT && physSteps < 3) {
      accum -= FIXED_DT;
      physSteps++;
      prevPose.x = physics.state.x;
      prevPose.y = physics.state.y;
      prevPose.z = physics.state.z;
      prevPose.yaw = physics.state.yaw;
      if (phase === 'race' || phase === 'countdown') {
        physics.stepFixed(ctrl, FIXED_DT, phase === 'race');
        if (phase === 'race') {
          mp.resolveCarCollisions(physics.state, FIXED_DT, (_peer, strength) => {
            audio.playImpact(strength);
          });
          ghostMgr.recordStep(physics.state, FIXED_DT);
        }
      } else if (phase === 'finish') {
        // Gentle coast to a halt after finish
        physics.stepFixed({ throttle: 0, brake: 0.45, steer: 0, handbrake: false }, FIXED_DT, true);
      }
    }
    if (accum >= FIXED_DT) accum = FIXED_DT * 0.5;

    const st = physics.state;
    const interpAlpha = (phase === 'race' || phase === 'finish') ? clamp(accum / FIXED_DT, 0, 1) : 1;
    const renderX = lerp(prevPose.x, st.x, interpAlpha);
    const renderY = lerp(prevPose.y, st.y, interpAlpha);
    const renderZ = lerp(prevPose.z, st.z, interpAlpha);
    const renderYaw = wrapAngle(prevPose.yaw + wrapAngle(st.yaw - prevPose.yaw) * interpAlpha);
    renderState.x = renderX;
    renderState.y = renderY;
    renderState.z = renderZ;
    renderState.yaw = renderYaw;

    // Auto-switch live Serbian Narodnjaci <-> Shuffled REAL Crni Cerak across Cerak & Košutnjak!
    // Works in BOTH solo AND multiplayer so every player hears Crni Cerak when entering Cerak!
    const inCerakZone = st.s >= track.cerakRange.start && st.s <= track.kosutnjakRange.end;
    if (radio.setZone(inCerakZone) && phase === 'race') {
      const info = radio.getStationInfo();
      if (inCerakZone) {
        hud.showLandmarkToast('🔥 ULAZIŠ NA CERAK!', info.label, 2800);
      } else {
        hud.showLandmarkToast('📻 NAZAD U GRAD', info.label, 1800);
      }
    }

    const beatState = radio.updateVisualBeat(dt);
    const stationInfo = radio.getStationInfo();

    // Update Belgrade traffic using shared room clock so everyone in the room sees the SAME buses, taxis & trams!
    const worldTime = mp.getPrefs().status === 'online' ? mp.getSimTime() : elapsed;
    traffic.update(st, dt, worldTime, phase === 'race');

    // Sync hero Yugo 45 transform (interpolated!), music beat bounce & VFX
    yugo.root.position.set(renderX, renderY, renderZ);
    yugo.root.rotation.y = renderYaw;
    yugo.updateVisuals(st, dt, elapsed, beatState);
    vfx.update(renderState, dt);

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
    landmarks.update(worldTime);
    props.update(dt, worldTime);
    sky.update(renderX, renderY, renderZ, dt);
    if (customDebugCam) {
      const a = renderYaw + customDebugCam.angOffset;
      camera.position.set(
        renderX + Math.sin(a) * customDebugCam.dist,
        renderY + customDebugCam.height,
        renderZ + Math.cos(a) * customDebugCam.dist
      );
      camera.lookAt(renderX, renderY + 0.78, renderZ);
      camera.fov = 38;
      camera.updateProjectionMatrix();
    } else {
      camRig.update(renderState, phase, dt, elapsed);
    }
    audio.update(st, phase === 'race' || phase === 'countdown');
    dopplerAudio.update(camera, renderState, dt);

    // Floating RallyRun-style ♪ ♫ music notes popping out of the Yugo roof on strong beats!
    if (stationInfo.enabled && beatState.beatPulse > 0.86 && (!gfx.isMobile || displayFps >= 45)) {
      const carScr = projectToScreen(renderX, renderY + 1.65, renderZ);
      if (carScr) {
        hud.spawnBeatNote(carScr.x, carScr.y, beatState.isCerak, beatState.beatCount);
      }
    }

    // Project 3D Belgrade taxi heckle & Wolt/Glovo speech bubbles
    hud.updateSpeechBubbles(traffic.activeBubbles, projectToScreen);

    // Sync real-time multiplayer Yugo 45 rivals & name tags
    mp.update(renderState, phase, dt, elapsed);
    hud.updateMpLabels(mp.getLabels(), projectToScreen);

    // Update Race HUD & live Radio Tuner EQ
    if (phase === 'race' || phase === 'countdown') {
      hud.updateRaceHUD(st, ghostPose, displayFps, gfx.backendLabel, mp.getMiniMapPeers());
      hud.updateRadioUI(stationInfo, beatState);
      mpBoardAccum += dt;
      if (mpBoardAccum >= 0.25) {
        mpBoardAccum = 0;
        hud.updateMpStandings(mp.getStandings(st, phase, track.totalLength));
      }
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
