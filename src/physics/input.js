import { clamp } from '../utils/geo.js';

/**
 * Unified Keyboard + Gamepad + Bulletproof Multi-Touch Input Controller
 */
export function createInputController(callbacks = {}) {
  const keys = new Set();
  const touch = { left: false, right: false, gas: false, brake: false, handbrake: false };
  const pointerActive = new Map(); // pointerId -> prop (for non-touch mouse/pen fallback)

  const enableTouchUI = () => {
    if (!document.body.classList.contains('touch-active')) {
      document.body.classList.add('touch-active');
    }
  };

  // Detect touch-capable devices reliably across Android, iOS, tablets, and WebViews
  const isTouchCapable =
    'ontouchstart' in window ||
    (navigator.maxTouchPoints || 0) > 0 ||
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(any-pointer: coarse)').matches;

  if (isTouchCapable) {
    enableTouchUI();
  }

  const touchControlsEl = document.getElementById('touchControls');
  const btnEls = {
    left: document.getElementById('touchLeft'),
    right: document.getElementById('touchRight'),
    gas: document.getElementById('touchGas'),
    brake: document.getElementById('touchBrake'),
    handbrake: document.getElementById('touchHandbrake'),
  };

  const syncButtonVisuals = () => {
    for (const [prop, el] of Object.entries(btnEls)) {
      if (!el) continue;
      let active = touch[prop];
      if (!active && pointerActive.size > 0) {
        for (const p of pointerActive.values()) {
          if (p === prop) {
            active = true;
            break;
          }
        }
      }
      el.classList.toggle('pressed', active);
    }
  };

  const clearTouchInputs = () => {
    touch.left = false;
    touch.right = false;
    touch.gas = false;
    touch.brake = false;
    touch.handbrake = false;
    pointerActive.clear();
    syncButtonVisuals();
  };

  const onKeyDown = (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) {
      if (e.code === 'Escape') e.target.blur();
      return;
    }
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      if (code === 'KeyR') callbacks.onRestart?.();
      if (code === 'KeyC') callbacks.onCamera?.();
      if (code === 'KeyM') callbacks.onRadio?.();
      if (code === 'KeyN') callbacks.onRadioToggle?.();
      if (code === 'KeyF') callbacks.onFullscreen?.();
      if (code === 'Escape') callbacks.onMenu?.();
    }
    keys.add(code);
  };

  const onKeyUp = (e) => {
    keys.delete(e.code);
  };

  const onBlur = () => {
    keys.clear();
    clearTouchInputs();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      keys.clear();
      clearTouchInputs();
    }
  };

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  window.addEventListener('pagehide', onBlur);
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Reveal touch controls on first actual touch even on hybrid/unusual devices
  window.addEventListener('touchstart', enableTouchUI, { passive: true });
  window.addEventListener('pointerdown', (ev) => {
    if (ev.pointerType === 'touch') enableTouchUI();
  }, { passive: true });

  // Evaluate all active fingers directly from TouchList (zero dropped/stuck inputs, seamless thumb-slide!)
  const updateFromTouches = (touches) => {
    const next = { left: false, right: false, gas: false, brake: false, handbrake: false };

    if (touches && touches.length > 0 && btnEls.left && btnEls.right) {
      const leftRect = btnEls.left.getBoundingClientRect();
      const rightRect = btnEls.right.getBoundingClientRect();
      const steerValid = leftRect.width > 0 && rightRect.width > 0;
      const steerPadX = 20;
      const steerPadY = 24;
      const steerMinX = leftRect.left - steerPadX;
      const steerMaxX = rightRect.right + steerPadX;
      const steerMinY = Math.min(leftRect.top, rightRect.top) - steerPadY;
      const steerMaxY = Math.max(leftRect.bottom, rightRect.bottom) + steerPadY;
      const steerMidX = (leftRect.right + rightRect.left) * 0.5;

      const pedals = [
        { prop: 'gas', el: btnEls.gas },
        { prop: 'brake', el: btnEls.brake },
        { prop: 'handbrake', el: btnEls.handbrake },
      ].map((p) => ({
        prop: p.prop,
        rect: p.el ? p.el.getBoundingClientRect() : null,
      })).filter((p) => p.rect && p.rect.width > 0);

      const pedalPad = 14;

      for (let i = 0; i < touches.length; i++) {
        const t = touches[i];
        const x = t.clientX;
        const y = t.clientY;

        // 1. Unified left/right steering pad (slide thumb across with zero dead-zone)
        if (steerValid && x >= steerMinX && x <= steerMaxX && y >= steerMinY && y <= steerMaxY) {
          if (x < steerMidX) next.left = true;
          else next.right = true;
          continue;
        }

        // 2. Right-side pedals (exact hit first, then forgiving nearest-pedal hit-slop)
        let matchedProp = null;
        let bestDistSq = Infinity;
        for (let j = 0; j < pedals.length; j++) {
          const { prop, rect } = pedals[j];
          if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
            matchedProp = prop;
            break;
          }
          if (
            x >= rect.left - pedalPad &&
            x <= rect.right + pedalPad &&
            y >= rect.top - pedalPad &&
            y <= rect.bottom + pedalPad
          ) {
            const cx = (rect.left + rect.right) * 0.5;
            const cy = (rect.top + rect.bottom) * 0.5;
            const dSq = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            if (dSq < bestDistSq) {
              bestDistSq = dSq;
              matchedProp = prop;
            }
          }
        }
        if (matchedProp) {
          next[matchedProp] = true;
        }
      }
    }

    touch.left = next.left;
    touch.right = next.right;
    touch.gas = next.gas;
    touch.brake = next.brake;
    touch.handbrake = next.handbrake;
    syncButtonVisuals();
  };

  if (touchControlsEl) {
    const onTouchEvent = (ev) => {
      enableTouchUI();
      if (ev.cancelable) ev.preventDefault();
      updateFromTouches(ev.touches);
    };

    touchControlsEl.addEventListener('touchstart', onTouchEvent, { passive: false });
    touchControlsEl.addEventListener('touchmove', onTouchEvent, { passive: false });
    touchControlsEl.addEventListener('touchend', onTouchEvent, { passive: false });
    touchControlsEl.addEventListener('touchcancel', onTouchEvent, { passive: false });
    touchControlsEl.addEventListener('contextmenu', (ev) => ev.preventDefault());

    // Global safety net: if all fingers leave the screen outside #touchControls, guarantee reset
    const onGlobalTouchEnd = (ev) => {
      if (!ev.touches || ev.touches.length === 0) {
        if (touch.left || touch.right || touch.gas || touch.brake || touch.handbrake) {
          updateFromTouches(null);
        }
      } else if (touch.left || touch.right || touch.gas || touch.brake || touch.handbrake) {
        updateFromTouches(ev.touches);
      }
    };
    window.addEventListener('touchend', onGlobalTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onGlobalTouchEnd, { passive: true });
  }

  // Non-touch pointer fallback (for mouse / stylus clicks on on-screen controls)
  for (const [prop, el] of Object.entries(btnEls)) {
    if (!el) continue;
    el.addEventListener('pointerdown', (ev) => {
      if (ev.pointerType === 'touch') return; // Handled by Touch Events above
      ev.preventDefault();
      try { el.setPointerCapture(ev.pointerId); } catch (_) {}
      pointerActive.set(ev.pointerId, prop);
      syncButtonVisuals();
    });
    const releasePointer = (ev) => {
      if (ev.pointerType === 'touch') return;
      if (pointerActive.delete(ev.pointerId)) {
        syncButtonVisuals();
      }
    };
    el.addEventListener('pointerup', releasePointer);
    el.addEventListener('pointercancel', releasePointer);
    el.addEventListener('lostpointercapture', releasePointer);
  }

  const canvasEl = document.getElementById('gameCanvas');
  canvasEl?.addEventListener('contextmenu', (ev) => ev.preventDefault());

  let prevCamBtn = false;
  let prevRestartBtn = false;

  const isPtr = (prop) => {
    for (const p of pointerActive.values()) {
      if (p === prop) return true;
    }
    return false;
  };

  return {
    poll() {
      let throttle = (keys.has('KeyW') || keys.has('ArrowUp') || touch.gas || isPtr('gas')) ? 1 : 0;
      let brake = (keys.has('KeyS') || keys.has('ArrowDown') || touch.brake || isPtr('brake')) ? 1 : 0;
      let steer = 0;
      if (keys.has('KeyD') || keys.has('ArrowRight') || touch.right || isPtr('right')) steer += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft') || touch.left || isPtr('left')) steer -= 1;
      let handbrake = keys.has('Space') || touch.handbrake || isPtr('handbrake');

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
