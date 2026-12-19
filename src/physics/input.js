import { clamp } from '../utils/geo.js';

/**
 * Unified Keyboard + Gamepad + Mobile Touch Input Controller
 */
export function createInputController(callbacks = {}) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, handbrake: false };

  const onKeyDown = (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyR') callbacks.onRestart?.();
      if (code === 'KeyC') callbacks.onCamera?.();
      if (code === 'KeyM') callbacks.onRadio?.();
      if (code === 'Escape') callbacks.onMenu?.();
    }
    keys.add(code);
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  const onBlur = () => {
    keys.clear();
    touch.left = touch.right = touch.gas = touch.brake = touch.handbrake = false;
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  // Bind mobile touch controls if present
  const bindTouch = (id, prop) => {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (ev) => { ev.preventDefault(); touch[prop] = true; };
    const up = (ev) => { ev.preventDefault(); touch[prop] = false; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  };

  bindTouch('touchLeft', 'left');
  bindTouch('touchRight', 'right');
  bindTouch('touchGas', 'gas');
  bindTouch('touchBrake', 'brake');
  bindTouch('touchHandbrake', 'handbrake');

  let prevCamBtn = false;
  let prevRestartBtn = false;

  return {
    poll() {
      let throttle = (keys.has('KeyW') || keys.has('ArrowUp') || touch.gas) ? 1 : 0;
      let brake = (keys.has('KeyS') || keys.has('ArrowDown') || touch.brake) ? 1 : 0;
      let steer = 0;
      if (keys.has('KeyD') || keys.has('ArrowRight') || touch.right) steer += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left) steer -= 1;
      let handbrake = keys.has('Space') || touch.handbrake;

      // Optional HTML5 Gamepad analog polling
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const pad of pads) {
        if (!pad) continue;
        const axisX = pad.axes[0] || 0;
        if (Math.abs(axisX) > 0.1) {
          steer = clamp(axisX, -1, 1);
        }
        const rt = pad.buttons[7]?.value || 0;
        const lt = pad.buttons[6]?.value || 0;
        if (rt > 0.05) throttle = Math.max(throttle, rt);
        if (lt > 0.05) brake = Math.max(brake, lt);
        if (pad.buttons[0]?.pressed || pad.buttons[2]?.pressed) handbrake = true;

        const camPressed = !!pad.buttons[3]?.pressed;
        if (camPressed && !prevCamBtn) callbacks.onCamera?.();
        prevCamBtn = camPressed;

        const rstPressed = !!pad.buttons[8]?.pressed;
        if (rstPressed && !prevRestartBtn) callbacks.onRestart?.();
        prevRestartBtn = rstPressed;
        break;
      }

      return { throttle, brake, steer, handbrake };
    },
  };
}
