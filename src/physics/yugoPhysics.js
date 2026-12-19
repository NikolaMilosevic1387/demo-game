import { SURFACE_PROPS } from '../track/belgradeSpline.js';
import { clamp, lerp, wrapAngle } from '../utils/geo.js';

/**
 * Speed-Preserving Momentum Arcade-Rally Specs (inspired by Sega Rally, art of rally, & RallyRun)
 * - Zero artificial steering-drag slowdown!
 * - Crisp instant steering + forgiving controllable handbrake drifts!
 */
const CAR_SPECS = {
  rally: {
    name: 'YUGO 45 SPORT',
    topSpeed: 35.8,                     // ~129 km/h — authentic spirited Yugo 45 pace!
    gearTops: [10.8, 19.2, 27.8, 36.8], // Real 4-speed Yugo ratios (~39 / 69 / 100 / 132 km/h)
    gearAccel: [9.6, 7.4, 5.5, 3.8],    // Natural 0-100 km/h in ~6.2s (fun Yugo, not a Ferrari!)
    brakeForce: 24.5,
    coastDecel: 3.1,
    reverseMax: 10.5,
    steerRise: 5.4,                     // Calm, progressive keyboard steering (zero twitchiness!)
    steerReturn: 8.6,
    lowSpeedTurnRate: 1.76,             // Smooth, precise urban turning on tight Belgrade streets
    highSpeedTurnRate: 0.94,            // Rock-steady at 110-130 km/h
    driftTurnBoost: 1.24,               // Controlled handbrake drift around Slavija & Kaldrma
    gripLatRate: 10.2,
    slideLatRate: 3.9,
    handbrakeLatRate: 2.45,
    cornerEnergyPreserve: 0.96,         // Still preserves momentum cleanly through turns!
    driftEnergyPreserve: 0.93,
    maxSlipRad: 0.72,                   // ~41 deg clean controllable drift ceiling
    rollScale: 1.15,
  },
  stock: {
    name: 'FABRIČKI 45HP',
    topSpeed: 30.2,                     // ~109 km/h pure classic factory Yugo 45!
    gearTops: [9.0, 16.0, 23.5, 31.0],
    gearAccel: [6.8, 5.1, 3.6, 2.4],
    brakeForce: 20.5,
    coastDecel: 2.8,
    reverseMax: 9.0,
    steerRise: 4.8,
    steerReturn: 7.8,
    lowSpeedTurnRate: 1.58,
    highSpeedTurnRate: 0.86,
    driftTurnBoost: 1.18,
    gripLatRate: 9.4,
    slideLatRate: 3.6,
    handbrakeLatRate: 2.3,
    cornerEnergyPreserve: 0.95,
    driftEnergyPreserve: 0.92,
    maxSlipRad: 0.68,
    rollScale: 1.4,                     // Classic soft Yugoslav suspension lean!
  },
};

/**
 * Momentum-Preserving Arcade-Rally Physics Engine (60Hz fixed tick, 4 sub-steps = 240Hz):
 * Decouples car heading (`yaw`) from travel momentum (`vx, vz`), redirecting lateral slip
 * cleanly into forward cornering speed instead of scrubbing speed into drag!
 */
export function createYugoPhysics(track, events = {}) {
  let specKey = 'rally';
  let spec = CAR_SPECS.rally;
  let freeRoam = false;
  let lastFreeStreet = '';

  const state = {
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vz: 0,
    yaw: 0,
    yawRate: 0,
    steerInput: 0,
    steerAngle: 0,
    speed: 0,
    speedKmh: 0,
    forwardSpeed: 0,
    lateralSpeed: 0,
    slipAngle: 0,
    driftIntensity: 0,
    drifting: false,
    maxDriftDeg: 0,
    topSpeedKmh: 0,
    gear: 1,
    rpm: 0.18,
    throttle: 0,
    brake: 0,
    braking: false,
    reversing: false,
    handbrake: false,
    wheelspin: 0,
    pitch: 0,
    roll: 0,
    surface: 'asphalt',
    zone: 'TRG REPUBLIKE',
    kicker: 'START / FINISH',
    wrongWay: false,
    s: 0,
    prevS: 0,
    totalProgress: 0,
    sector: 1,
    passedS1: false,
    passedS2: false,
    sectorTimes: [null, null, null],
    lapTime: 0,
    racing: false,
    finished: false,
    impactShake: 0,
  };

  function resetToStart() {
    const startS = track.wrapS(track.totalLength - 22.0); // Open Trg Republike square facing Kolarčeva & Palata Albanija!
    const pt = track.sampleAt(startS);

    state.x = pt.x;
    state.y = pt.y + 0.18 + Math.abs(pt.slope || 0) * 0.45;
    state.z = pt.z;
    state.vx = 0;
    state.vz = 0;
    state.yaw = pt.yaw;
    state.yawRate = 0;
    state.steerInput = 0;
    state.steerAngle = 0;
    state.speed = 0;
    state.speedKmh = 0;
    state.forwardSpeed = 0;
    state.lateralSpeed = 0;
    state.slipAngle = 0;
    state.driftIntensity = 0;
    state.drifting = false;
    state.maxDriftDeg = 0;
    state.topSpeedKmh = 0;
    state.gear = 1;
    state.rpm = 0.18;
    state.throttle = 0;
    state.brake = 0;
    state.braking = false;
    state.reversing = false;
    state.handbrake = false;
    state.wheelspin = 0;
    state.pitch = 0;
    state.roll = 0;
    state.surface = pt.surface;
    state.zone = pt.zone;
    state.kicker = pt.kicker;
    state.wrongWay = false;

    state.s = startS;
    state.prevS = startS;
    state.totalProgress = -22.0;
    state.sector = 1;
    state.passedS1 = false;
    state.passedS2 = false;
    state.sectorTimes = [null, null, null];
    state.lapTime = 0;
    state.racing = false;
    state.finished = false;
    state.impactShake = 0;
  }

  function setSpec(key) {
    specKey = CAR_SPECS[key] ? key : 'rally';
    spec = CAR_SPECS[specKey];
  }

  function stepFixed(input, dt, allowDrive) {
    state.throttle = allowDrive ? input.throttle : 0;
    state.brake = allowDrive ? input.brake : 0;
    state.handbrake = allowDrive ? input.handbrake : false;
    const rawSteer = allowDrive ? input.steer : 0;

    // Countdown staging revving
    if (!allowDrive && input.throttle > 0.1) {
      const targetRpm = 0.22 + input.throttle * 0.74;
      state.rpm = lerp(state.rpm, targetRpm, dt * 8);
      state.pitch = lerp(state.pitch, -0.03 * input.throttle, dt * 8);
      return;
    }

    // 1. Snappy, responsive steering input filter (instant return-to-center!)
    const steerSmooth = rawSteer !== 0 ? spec.steerRise : spec.steerReturn;
    state.steerInput = lerp(state.steerInput, rawSteer, clamp(steerSmooth * dt, 0, 1));
    state.steerAngle = state.steerInput * 0.56;

    // 2. Track surface & elevation lookup (GP Circuit vs Full Belgrade Free Roam!)
    const proj = track.projectPoint(state.x, state.z, freeRoam ? null : state.s);
    const citySt = freeRoam ? track.queryCityStreet(state.x, state.z) : null;
    const onGpCorridor = proj.dist < proj.roadHalfWidth + 4.5;

    let activeSurf = proj.surface;
    if (freeRoam && !onGpCorridor && citySt) {
      activeSurf = citySt.br ? 'bridge' : citySt.kb ? 'kaldrma' : citySt.tr ? 'tram' : 'asphalt';
    }
    const surfProps = SURFACE_PROPS[activeSurf] || SURFACE_PROPS.asphalt;
    state.surface = activeSurf;

    if (freeRoam) {
      const stName = (citySt && citySt.name) ? citySt.name.toUpperCase() : (onGpCorridor ? (proj.street || proj.zone).toUpperCase() : '');
      if (stName && stName !== lastFreeStreet && state.racing) {
        lastFreeStreet = stName;
        state.zone = stName;
        state.kicker = citySt?.br ? 'MOST PREKO SAVE' : 'SLOBODNA VOŽNJA · BEOGRAD';
        events.onZoneChange?.(stName, state.kicker);
      }
    } else if (proj.zone !== state.zone && state.racing) {
      state.zone = proj.zone;
      state.kicker = proj.kicker;
      events.onZoneChange?.(proj.zone, proj.kicker);
    }

    // 3. Responsive 4-speed close-ratio gearbox
    const prevGear = state.gear;
    const fwdAbs = Math.max(0, state.forwardSpeed);
    let targetGear = 1;
    for (let g = 0; g < spec.gearTops.length - 1; g++) {
      if (fwdAbs > spec.gearTops[g] * 0.90) targetGear = g + 2;
    }
    if (
      targetGear > state.gear ||
      (targetGear < state.gear && fwdAbs < spec.gearTops[state.gear - 2] * 0.76)
    ) {
      state.gear = targetGear;
    }
    if (state.gear !== prevGear && state.racing) {
      events.onGearShift?.(state.gear, prevGear);
      if (state.gear < prevGear || (state.gear > prevGear && state.throttle > 0.7)) {
        events.onBackfire?.(state.gear < prevGear ? 1.0 : 0.65);
      }
    }

    const gIdx = state.gear - 1;
    const gLow = gIdx === 0 ? 0 : spec.gearTops[gIdx - 1] * 0.64;
    const gHigh = spec.gearTops[gIdx];
    const rpmNorm = clamp((fwdAbs - gLow) / Math.max(4, gHigh - gLow), 0.16, 1.04);

    // Smooth top-speed power taper (NO parasitic drag wall!)
    const speedRatio = clamp(state.speed / spec.topSpeed, 0, 1.05);
    const topTaper = Math.max(0.08, 1 - Math.pow(speedRatio, 2.35));
    const driveAccel = state.throttle * spec.gearAccel[gIdx] * topTaper;

    // Gentle hill feel (downhill excitement on Nemanjina, authentic slight pull on Kaldrma climb)
    const fwdX0 = Math.sin(state.yaw);
    const fwdZ0 = Math.cos(state.yaw);
    const dirAlign = fwdX0 * proj.tanX + fwdZ0 * proj.tanZ;
    const gradeAccel = -proj.slope * 5.2 * dirAlign;

    // Surface lateral grip multiplier
    const isDirt = activeSurf === 'dirt';
    const surfGripMul = isDirt ? 0.46 : activeSurf === 'kaldrma' ? 0.64 : activeSurf === 'tram' ? 0.90 : 1.0;
    const effMaxSlip = isDirt ? spec.maxSlipRad * 1.16 : spec.maxSlipRad;

    const prevFwd = state.forwardSpeed;
    const prevLat = state.lateralSpeed;

    // 4 sub-steps at 60Hz = 240Hz integration (fast & rock-solid)
    const SUBSTEPS = 4;
    const h = dt / SUBSTEPS;

    for (let sub = 0; sub < SUBSTEPS; sub++) {
      const sinY = Math.sin(state.yaw);
      const cosY = Math.cos(state.yaw);
      const rgtX = -cosY;
      const rgtZ = sinY;

      let vFwd = state.vx * sinY + state.vz * cosY;
      let vLat = state.vx * rgtX + state.vz * rgtZ;
      const curSpeed = Math.hypot(vFwd, vLat);
      const slipRad = curSpeed > 4 ? Math.atan2(vLat, Math.max(Math.abs(vFwd), 2.5)) : 0;
      const absSlip = Math.abs(slipRad);

      // Determine drift state (Handbrake OR sustained slide OR Košutnjak dirt rally flick OR kaldrma flick)
      const wantDrift =
        curSpeed > 10 &&
        (state.handbrake ||
          absSlip > 0.21 ||
          (isDirt && Math.abs(state.steerInput) > 0.42 && curSpeed > 12) ||
          (proj.surface === 'kaldrma' && Math.abs(state.steerInput) > 0.72 && curSpeed > 18));
      state.drifting = wantDrift;

      // ---- A. RESPONSIVE ANGULAR VELOCITY (YAW) ----
      const spdTurnFactor = clamp(curSpeed / 7.5, 0, 1);
      const highSpdBlend = clamp((curSpeed - 12) / (spec.topSpeed - 12), 0, 1);
      const baseTurnRate = lerp(spec.lowSpeedTurnRate, spec.highSpeedTurnRate, highSpdBlend * 0.85);
      const driftBoost = state.handbrake ? spec.driftTurnBoost : isDirt && wantDrift ? 1.22 : wantDrift ? 1.18 : 1.0;

      // Reverse flips steering sign cleanly
      const dirSign = vFwd < -0.5 ? -1 : 1;

      // steerInput > 0 (RIGHT) -> negative yawRate (clockwise around +Y)
      let targetYawRate = -state.steerInput * baseTurnRate * driftBoost * spdTurnFactor * dirSign;

      // Smart slip-angle stabilization: if sliding near effMaxSlip and steering deeper into slide,
      // smoothly cushion extra yaw so the Yugo locks into an iconic controllable rally drift!
      const steeringIntoSlide = Math.sign(state.steerInput) * Math.sign(vLat) < 0; // sliding left (vLat<0) while turning right (steer>0)
      if (absSlip > effMaxSlip * 0.72 && steeringIntoSlide) {
        const cushion = 1 - clamp((absSlip - effMaxSlip * 0.72) / 0.30, 0, 0.72);
        targetYawRate *= cushion;
      }

      // Snappy counter-steer catch when straightening out!
      const counterSteering = absSlip > 0.14 && !steeringIntoSlide && Math.abs(state.steerInput) > 0.1;
      const yawLerpRate = counterSteering ? 15.0 : state.handbrake ? 11.5 : 13.0;
      state.yawRate = lerp(state.yawRate, targetYawRate, clamp(yawLerpRate * h, 0, 1));
      state.yaw = wrapAngle(state.yaw + state.yawRate * h);

      // Re-project velocity into the NEW heading frame (pure rotation, zero energy lost yet!)
      const nSin = Math.sin(state.yaw);
      const nCos = Math.cos(state.yaw);
      const nRgtX = -nCos;
      const nRgtZ = nSin;

      vFwd = state.vx * nSin + state.vz * nCos;
      vLat = state.vx * nRgtX + state.vz * nRgtZ;
      const preMag = Math.hypot(vFwd, vLat);

      // ---- B. LONGITUDINAL ACCEL / BRAKE / REVERSE ----
      let brakingNow = false;
      let reversingNow = false;

      if (state.throttle > 0.02) {
        if (vFwd < -1.0) {
          vFwd += spec.brakeForce * state.throttle * h;
          brakingNow = true;
        } else {
          vFwd += (driveAccel + gradeAccel) * h;
        }
      } else if (state.brake <= 0.02) {
        // Gentle coasting deceleration
        if (Math.abs(vFwd) > 0.15) {
          vFwd -= Math.sign(vFwd) * spec.coastDecel * h;
        }
        vFwd += gradeAccel * h;
      }

      if (state.brake > 0.02) {
        if (vFwd > 1.2) {
          vFwd -= spec.brakeForce * state.brake * h;
          brakingNow = true;
        } else {
          vFwd -= 12.5 * state.brake * h;
          reversingNow = true;
        }
      }

      // Subtle loose-dirt rolling resistance in Košutnjak forest (feels tactile without bogging!)
      if (isDirt && vFwd > 5) {
        vFwd -= 1.35 * h;
      }

      // Handbrake scrubs only a touch of speed (just enough to weight the nose, NEVER stalls!)
      if (state.handbrake && vFwd > 8) {
        vFwd -= 5.2 * h;
        brakingNow = true;
      }

      // ---- C. MOMENTUM-PRESERVING LATERAL GRIP / DRIFT REDIRECTION ----
      // Decay sideways slip cleanly according to surface & drift state...
      const baseLatRate = state.handbrake
        ? spec.handbrakeLatRate
        : wantDrift
        ? spec.slideLatRate
        : spec.gripLatRate;
      const effectiveLatRate = baseLatRate * surfGripMul;
      const prevAbsLat = Math.abs(vLat);
      vLat *= Math.exp(-effectiveLatRate * h);

      // ...AND redirect scrubbed lateral velocity into forward drive so turning & drifting
      // feels FAST and ELECTRIC instead of bogging down!
      if (vFwd > 4 && !brakingNow && state.throttle > 0.15) {
        const postMag = Math.hypot(vFwd, vLat);
        const preserveTarget = preMag * (wantDrift ? spec.driftEnergyPreserve : spec.cornerEnergyPreserve);
        if (postMag < preserveTarget && prevAbsLat > 0.2) {
          const boostMag = lerp(postMag, preserveTarget, 0.72);
          const scale = boostMag / Math.max(postMag, 0.01);
          vFwd *= scale;
        }
      }

      // Hard ceiling on slip angle so the car ALWAYS stays stylishly drivable
      if (vFwd > 6) {
        const maxLat = vFwd * Math.tan(effMaxSlip);
        vLat = clamp(vLat, -maxLat, maxLat);
      }

      // Clamp speeds & kill standstill micro-creep
      vFwd = clamp(vFwd, -spec.reverseMax, spec.topSpeed);
      if (Math.abs(vFwd) < 0.2 && Math.abs(vLat) < 0.2 && state.throttle < 0.05 && state.brake < 0.05) {
        vFwd = 0;
        vLat = 0;
        state.yawRate = 0;
      }

      // Reconstruct world velocity & move car
      state.vx = vFwd * nSin + vLat * nRgtX;
      state.vz = vFwd * nCos + vLat * nRgtZ;
      state.x += state.vx * h;
      state.z += state.vz * h;

      state.braking = brakingNow;
      state.reversing = reversingNow && vFwd < -0.3;
    }

    // ---- D. BOUNDARY & COLLISION HANDLING (GP Circuit Rail-Glide vs Full Belgrade Free Roam!) ----
    let postProj = proj;
    let targetY = state.y;

    if (freeRoam) {
      // Full Belgrade Free Roam: collide cleanly with all 6,211 real OSM buildings + Sava/Danube embankments!
      const bHit = track.resolveBuildingCollision(state.x, state.z, 1.35);
      if (bHit) {
        state.x += bHit.pushX;
        state.z += bHit.pushZ;
        const pLen = Math.hypot(bHit.pushX, bHit.pushZ) || 1;
        const nx = bHit.pushX / pLen, nz = bHit.pushZ / pLen;
        const vn = state.vx * nx + state.vz * nz;
        if (vn < 0) {
          state.vx -= nx * vn * 1.25;
          state.vz -= nz * vn * 1.25;
          state.vx *= 0.88;
          state.vz *= 0.88;
          const hs = clamp(-vn / 18, 0.15, 0.75);
          state.impactShake = Math.max(state.impactShake, hs);
          events.onImpact?.(hs);
        }
      }

      // Check city map outer bounds & Sava/Danube riverbanks (allow driving cleanly across Brankov Most & Gazela!)
      const stAfter = track.queryCityStreet(state.x, state.z);
      postProj = track.projectPoint(state.x, state.z, null);
      const onBridge = (stAfter && stAfter.br && stAfter.dist < stAfter.hw + 3.5) || (postProj.surface === 'bridge' && postProj.dist < postProj.roadHalfWidth + 3.5);

      if (!onBridge && track.isInRiverWater(state.x, state.z)) {
        // Bounce safely back onto Savski / Dunavski kej concrete embankment!
        state.x -= state.vx * dt * 2.2;
        state.z -= state.vz * dt * 2.2;
        state.vx *= -0.45;
        state.vz *= -0.45;
        state.impactShake = Math.max(state.impactShake, 0.45);
        events.onImpact?.(0.35);
      }

      // Keep inside Belgrade city map bounds
      state.x = clamp(state.x, -2300, 1000);
      state.z = clamp(state.z, -1280, 2220);

      if (postProj.dist < postProj.roadHalfWidth + 4.0) {
        targetY = postProj.y + 0.18 + Math.abs(postProj.slope || 0) * 0.45;
      } else if (stAfter && stAfter.dist < stAfter.hw + 4.5) {
        targetY = track.getRoadSurfaceHeight(state.x, state.z, stAfter.br) + 0.14;
      } else {
        targetY = Math.max(2.0, track.getTerrainHeight(state.x, state.z)) + 0.08;
      }
      state.wrongWay = false;
    } else {
      postProj = track.projectPoint(state.x, state.z, proj.s);
      const maxLatBound = postProj.barrierHalfWidth - 0.85;
      if (postProj.lateralAbs > maxLatBound) {
        const sign = Math.sign(postProj.signedLat) || 1;
        const excess = postProj.lateralAbs - maxLatBound;
        state.x -= postProj.rightX * sign * excess;
        state.z -= postProj.rightZ * sign * excess;

        const vTan = state.vx * postProj.tanX + state.vz * postProj.tanZ;
        const vOut = (state.vx * postProj.rightX + state.vz * postProj.rightZ) * sign;

        if (vOut > 0) {
          const impactScrub = vOut > 9.0 ? 0.90 : 0.985;
          const keptTan = vTan * Math.exp(-0.65 * dt) * impactScrub;
          const bounceIn = -Math.min(vOut * 0.28, 3.2);

          state.vx = postProj.tanX * keptTan + postProj.rightX * sign * bounceIn;
          state.vz = postProj.tanZ * keptTan + postProj.rightZ * sign * bounceIn;

          const yawDiff = wrapAngle(postProj.yaw - state.yaw);
          state.yaw = wrapAngle(state.yaw + yawDiff * clamp(dt * 8.5, 0, 0.35));
          state.yawRate *= 0.55;

          if (vOut > 4.0) {
            const hitStrength = clamp(vOut / 18, 0.15, 0.85);
            state.impactShake = Math.max(state.impactShake, hitStrength);
            events.onImpact?.(hitStrength);
          }
        }
      }
      targetY = postProj.y + 0.18 + Math.abs(postProj.slope || 0) * 0.45;
    }

    // Smooth elevation tracking
    state.y = lerp(state.y, targetY, 0.5);
    state.impactShake = Math.max(0, state.impactShake - dt * 3.8);

    // Update telemetry
    const fX = Math.sin(state.yaw);
    const fZ = Math.cos(state.yaw);
    const rX = -fZ;
    const rZ = fX;

    state.forwardSpeed = state.vx * fX + state.vz * fZ;
    state.lateralSpeed = state.vx * rX + state.vz * rZ;
    state.speed = Math.hypot(state.vx, state.vz);
    state.speedKmh = state.speed * 3.6;

    const slipRad = state.speed > 4 ? Math.atan2(state.lateralSpeed, Math.max(Math.abs(state.forwardSpeed), 2.5)) : 0;
    state.slipAngle = slipRad;
    state.driftIntensity = state.speed > 8 ? clamp((Math.abs(slipRad) - 0.12) / 0.42, 0, 1) : 0;
    state.wheelspin = (state.gear === 1 && state.throttle > 0.7 && state.speed < 15) ? 0.85 : 0;

    if (state.racing) {
      if (state.speedKmh > state.topSpeedKmh) state.topSpeedKmh = state.speedKmh;
      const driftDeg = Math.abs(slipRad) * (180 / Math.PI);
      if (state.speed > 10 && driftDeg > state.maxDriftDeg && driftDeg < 85) {
        state.maxDriftDeg = driftDeg;
      }
    }

    // Smooth RPM & lively suspension pitch/roll
    const targetRpm = clamp(
      state.reversing ? 0.25 + Math.abs(state.forwardSpeed) / 16 : rpmNorm + state.wheelspin * 0.18,
      0.16,
      1.04
    );
    state.rpm = lerp(state.rpm, targetRpm, dt * 12);

    const longAccelVis = (state.forwardSpeed - prevFwd) / dt;
    const latAccelVis = (state.lateralSpeed - prevLat) / dt + state.forwardSpeed * state.yawRate;
    const dirtRollBoost = isDirt ? 1.25 : 1.0;
    state.pitch = lerp(state.pitch, clamp(-longAccelVis * 0.0036 * spec.rollScale * dirtRollBoost, -0.085, 0.085), dt * 11);
    state.roll = lerp(state.roll, clamp(-latAccelVis * 0.0046 * spec.rollScale * dirtRollBoost, -0.145, 0.145), dt * 11);

    // Wrong-way check (only in GP Race mode!)
    const headingDot = fX * postProj.tanX + fZ * postProj.tanZ;
    state.wrongWay = !freeRoam && state.speed > 4 && headingDot < -0.35;

    // ---- E. LAP & SECTOR PROGRESS ----
    state.prevS = state.s;
    state.s = postProj.s;

    let ds = state.s - state.prevS;
    if (ds < -track.totalLength * 0.5) ds += track.totalLength;
    if (ds > track.totalLength * 0.5) ds -= track.totalLength;

    if (state.racing && !state.finished) {
      state.lapTime += dt;
      if (!freeRoam) {
        state.totalProgress += ds;

        if (!state.passedS1 && state.totalProgress >= track.sector1End) {
          state.passedS1 = true;
          state.sector = 2;
          state.sectorTimes[0] = state.lapTime;
          events.onSector?.(1, state.sectorTimes[0]);
        }

        if (state.passedS1 && !state.passedS2 && state.totalProgress >= track.sector2End) {
          state.passedS2 = true;
          state.sector = 3;
          state.sectorTimes[1] = state.lapTime - state.sectorTimes[0];
          events.onSector?.(2, state.sectorTimes[1]);
        }

        if (state.passedS1 && state.passedS2 && state.totalProgress >= track.totalLength) {
          state.finished = true;
          state.racing = false;
          state.sectorTimes[2] = state.lapTime - state.sectorTimes[0] - state.sectorTimes[1];
          events.onSector?.(3, state.sectorTimes[2]);
          events.onLapComplete?.({
            lapTime: state.lapTime,
            sectorTimes: [...state.sectorTimes],
            topSpeedKmh: Math.round(state.topSpeedKmh),
            maxDriftDeg: Math.round(state.maxDriftDeg),
            specName: spec.name,
          });
        }
      }
    }
  }

  resetToStart();

  return {
    state,
    resetToStart,
    setSpec,
    setFreeRoam(on) {
      freeRoam = !!on;
      lastFreeStreet = '';
    },
    isFreeRoam: () => freeRoam,
    getSpecName: () => spec.name,
    startRace() {
      state.racing = true;
      state.finished = false;
      state.lapTime = 0;
    },
    stepFixed,
  };
}
