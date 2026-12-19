import * as THREE from 'three';
import { clamp, lerp, wrapAngle } from '../utils/geo.js';

const CAMERA_MODES = ['chase', 'close', 'hood'];

/**
 * Zero-Allocation Dynamic Rally Camera Rig:
 * - Heroic sunlit front-3/4 Title Showcase
 * - Snappy, speed-amplifying Chase Cam (closer framing + responsive drift yaw lag + crisp FOV rush!)
 * - Close Rally & Hood Cams ('C')
 */
export function createCameraRig(camera) {
  let modeIdx = 0;
  let camYaw = 0;
  const curPos = new THREE.Vector3();
  const curLook = new THREE.Vector3();
  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();
  let initialized = false;

  const setFovSmooth = (targetFov, alpha) => {
    const next = lerp(camera.fov, targetFov, alpha);
    if (Math.abs(next - camera.fov) > 0.015) {
      camera.fov = next;
      camera.updateProjectionMatrix();
    }
  };

  return {
    getMode: () => CAMERA_MODES[modeIdx],
    cycleMode() {
      modeIdx = (modeIdx + 1) % CAMERA_MODES.length;
      return CAMERA_MODES[modeIdx];
    },
    snapToCar(state) {
      camYaw = state.yaw;
      const sinY = Math.sin(camYaw);
      const cosY = Math.cos(camYaw);
      curPos.set(state.x - sinY * 5.8, state.y + 2.55, state.z - cosY * 5.8);
      curLook.set(state.x + sinY * 6.0, state.y + 1.05, state.z + cosY * 6.0);
      camera.position.copy(curPos);
      camera.lookAt(curLook);
      initialized = true;
    },
    update(state, phase, dt, timeSec) {
      const sinC = Math.sin(state.yaw);
      const cosC = Math.cos(state.yaw);

      if (phase === 'title') {
        const sway = Math.sin(timeSec * 0.42) * 0.08;
        const ang = state.yaw - 0.56 + sway;
        const dist = 6.55;
        const camForwardX = -Math.sin(ang);
        const camForwardZ = -Math.cos(ang);
        const camRightX = -camForwardZ;
        const camRightZ = camForwardX;

        const frameOffset = -0.32;
        tmpPos.set(
          state.x + Math.sin(ang) * dist + camRightX * frameOffset,
          state.y + 1.54 + Math.sin(timeSec * 0.7) * 0.05,
          state.z + Math.cos(ang) * dist + camRightZ * frameOffset
        );
        tmpLook.set(
          state.x + camRightX * frameOffset,
          state.y + 0.62,
          state.z + camRightZ * frameOffset
        );

        if (!initialized) {
          curPos.copy(tmpPos);
          curLook.copy(tmpLook);
          initialized = true;
        } else {
          curPos.lerp(tmpPos, clamp(dt * 4.5, 0, 1));
          curLook.lerp(tmpLook, clamp(dt * 5.0, 0, 1));
        }

        camera.position.copy(curPos);
        camera.lookAt(curLook);
        setFovSmooth(40, clamp(dt * 5, 0, 1));
        return;
      }

      if (phase === 'finish') {
        const ang = state.yaw + timeSec * 0.48;
        tmpPos.set(state.x + Math.sin(ang) * 7.0, state.y + 2.5, state.z + Math.cos(ang) * 7.0);
        tmpLook.set(state.x, state.y + 0.85, state.z);
        curPos.lerp(tmpPos, clamp(dt * 3.5, 0, 1));
        curLook.lerp(tmpLook, clamp(dt * 5, 0, 1));
        camera.position.copy(curPos);
        camera.lookAt(curLook);
        setFovSmooth(50, clamp(dt * 4, 0, 1));
        return;
      }

      const mode = CAMERA_MODES[modeIdx];
      const speedRatio = clamp(state.speed / 48, 0, 1);

      if (mode === 'hood') {
        camera.position.set(state.x + sinC * 0.40, state.y + 1.54, state.z + cosC * 0.40);
        camera.lookAt(state.x + sinC * 18.0, state.y + 1.25, state.z + cosC * 18.0);
        setFovSmooth(66 + speedRatio * 14, clamp(dt * 6, 0, 1));
        return;
      }

      // Blend camera yaw smoothly toward travel direction during big drifts (shows off Yugo's flank!)
      let targetYaw = state.yaw;
      if (state.speed > 5.0 && state.forwardSpeed > 2.0) {
        const velYaw = Math.atan2(state.vx, state.vz);
        const diff = wrapAngle(velYaw - state.yaw);
        targetYaw = state.yaw + diff * 0.52;
      }

      const yawErr = wrapAngle(targetYaw - camYaw);
      camYaw = wrapAngle(camYaw + yawErr * clamp(1 - Math.exp(-dt * 9.5), 0, 1));

      const sCam = Math.sin(camYaw);
      const cCam = Math.cos(camYaw);

      const isClose = mode === 'close';
      const dist = (isClose ? 4.45 : 5.75) + speedRatio * 0.55;
      const height = (isClose ? 1.88 : 2.52) + speedRatio * 0.18;
      const lookAhead = isClose ? 8.0 : 9.2;

      const shakeAmt = state.impactShake * 0.24 + (state.surface === 'kaldrma' ? speedRatio * 0.04 : 0);
      const sx = shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0;
      const sy = shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0;

      tmpPos.set(
        state.x - sCam * dist + sx,
        state.y + height + sy,
        state.z - cCam * dist
      );
      tmpLook.set(
        state.x + sCam * lookAhead,
        state.y + 1.05,
        state.z + cCam * lookAhead
      );

      curPos.lerp(tmpPos, clamp(1 - Math.exp(-dt * 18), 0, 1));
      curLook.lerp(tmpLook, clamp(1 - Math.exp(-dt * 22), 0, 1));

      camera.position.copy(curPos);
      camera.lookAt(curLook);

      // Exhilarating RallyRun speed FOV punch (58 -> 76 deg!)
      setFovSmooth((isClose ? 62 : 58) + speedRatio * 18.0, clamp(dt * 6, 0, 1));
    },
  };
}
