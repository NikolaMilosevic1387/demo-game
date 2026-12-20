import * as THREE from 'three/webgpu';
import { createInkPipeline } from './inkPostProcess.js';

/**
 * Detect mobile/phone environments so we can choose mobile-friendly GPU defaults
 * (lower DPR cap, skip MSAA & heavy depth post-process by default, lighter shadows).
 */
export function detectMobileDevice() {
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  const coarse =
    window.matchMedia?.('(pointer: coarse)').matches ||
    window.matchMedia?.('(any-pointer: coarse)').matches;
  const smallViewport = Math.min(window.innerWidth || 9999, window.innerHeight || 9999) <= 900;
  return !!(coarse && smallViewport);
}

/**
 * Creates the optimal Three.js r187 WebGPURenderer (with automatic WebGL2 fallback)
 * plus our TSL Ink/Rim Post-Processing pipeline (automatically scaled for mobile GPUs).
 */
export async function createGameRenderer(canvas, scene, camera) {
  const params = new URLSearchParams(window.location.search);
  const forceWebGL = params.get('webgl') === '1';
  const isMobile = params.get('mobile') === '1' ? true : (params.get('mobile') === '0' ? false : detectMobileDevice());

  let renderer;
  let isWebGPU = false;

  const maxDpr = isMobile
    ? Math.min(window.devicePixelRatio || 1, 1.35)
    : Math.min(window.devicePixelRatio || 1, 1.45);
  let currentDpr = maxDpr;
  const minDpr = isMobile ? 0.95 : 0.85;

  const buildRenderer = async (useForceWebGL) => {
    const r = new THREE.WebGPURenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      forceWebGL: useForceWebGL,
    });
    r.setPixelRatio(currentDpr);
    r.setSize(window.innerWidth, window.innerHeight, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    await r.init();
    return r;
  };

  try {
    renderer = await buildRenderer(forceWebGL);
    isWebGPU = !!renderer.backend?.isWebGPUBackend;
  } catch (err) {
    console.warn('WebGPU init failed, falling back to WebGL2 backend:', err);
    renderer = await buildRenderer(true);
    isWebGPU = false;
  }

  let inkPipeline = null;
  const inkParam = params.get('ink');
  // Keep signature TSL ink outlines enabled on both desktop & mobile (can override via ?ink=0)
  let usePostProcess = inkParam !== '0';

  if (usePostProcess) {
    try {
      inkPipeline = createInkPipeline(renderer, scene, camera);
    } catch (err) {
      console.warn('TSL Ink PostProcessing setup failed, falling back to direct render:', err);
      usePostProcess = false;
    }
  }

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(currentDpr);
    renderer.setSize(w, h, false);
  };

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => {
    setTimeout(resize, 120);
  });
  document.addEventListener('fullscreenchange', () => setTimeout(resize, 60));
  document.addEventListener('webkitfullscreenchange', () => setTimeout(resize, 60));

  let lowFpsStreak = 0;
  let highFpsStreak = 0;
  const bootTime = performance.now();

  return {
    renderer,
    isWebGPU,
    isMobile,
    backendLabel: isWebGPU ? 'WebGPU' : 'WebGL2',
    inkPipeline,
    resize,
    adaptQuality(fps) {
      // Ignore initial shader warmup frames
      if (performance.now() - bootTime < 2200) return;

      const lowTarget = isMobile ? 42 : 46;
      const highTarget = isMobile ? 55 : 58;

      if (fps > 0 && fps < lowTarget) {
        lowFpsStreak++;
        highFpsStreak = 0;
        const triggerStreak = isMobile ? 3 : 3;
        if (lowFpsStreak >= triggerStreak) {
          lowFpsStreak = 0;
          if (currentDpr > minDpr) {
            currentDpr = Math.max(minDpr, +(currentDpr - 0.1).toFixed(2));
            resize();
            return;
          }
          // Last-resort fallback only if device is genuinely struggling below 28 FPS
          if (isMobile && fps < 28 && usePostProcess) {
            usePostProcess = false;
            return;
          }
          if (isMobile && fps < 20 && renderer.shadowMap.enabled) {
            renderer.shadowMap.enabled = false;
          }
        }
      } else if (fps >= highTarget) {
        lowFpsStreak = 0;
        highFpsStreak++;
        // Smoothly restore visual fidelity when GPU has headroom!
        if (highFpsStreak >= 6) {
          highFpsStreak = 0;
          if (!renderer.shadowMap.enabled) {
            renderer.shadowMap.enabled = true;
            return;
          }
          if (!usePostProcess && inkPipeline && inkParam !== '0') {
            usePostProcess = true;
            return;
          }
          if (currentDpr < maxDpr) {
            currentDpr = Math.min(maxDpr, +(currentDpr + 0.1).toFixed(2));
            resize();
          }
        }
      } else {
        lowFpsStreak = 0;
        highFpsStreak = 0;
      }
    },
    setMood(mood) {
      if (mood === 'dusk') {
        renderer.toneMappingExposure = 1.08;
      } else if (mood === 'midday') {
        renderer.toneMappingExposure = 1.06;
      } else {
        renderer.toneMappingExposure = 1.12;
      }
      inkPipeline?.setMood(mood);
    },
    render(speedRatio = 0) {
      if (usePostProcess && inkPipeline) {
        try {
          inkPipeline.update(camera, speedRatio);
          inkPipeline.render();
          return;
        } catch (err) {
          console.error('Ink pipeline runtime error; reverting to direct render:', err);
          usePostProcess = false;
        }
      }
      renderer.render(scene, camera);
    },
  };
}
