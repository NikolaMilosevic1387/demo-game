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
    ? Math.min(window.devicePixelRatio || 1, 1.0)
    : Math.min(window.devicePixelRatio || 1, 1.45);
  let currentDpr = maxDpr;
  const minDpr = isMobile ? 0.65 : 0.85;

  const buildRenderer = async (useForceWebGL) => {
    const r = new THREE.WebGPURenderer({
      canvas,
      antialias: !isMobile,
      powerPreference: 'high-performance',
      forceWebGL: useForceWebGL,
    });
    r.setPixelRatio(currentDpr);
    r.setSize(window.innerWidth, window.innerHeight, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;
    r.shadowMap.enabled = true;
    r.shadowMap.type = isMobile ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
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
  // Skip expensive full-screen depth-pass post-processing by default on mobile GPUs
  let usePostProcess = inkParam === '1' ? true : (inkParam === '0' ? false : !isMobile);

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

  let lowFpsStreak = 0;

  return {
    renderer,
    isWebGPU,
    isMobile,
    backendLabel: isWebGPU ? 'WebGPU' : 'WebGL2',
    inkPipeline,
    resize,
    adaptQuality(fps) {
      // Automatically keep browser smooth on mobile & lower-end integrated GPUs
      if (fps > 0 && fps < 46) {
        lowFpsStreak++;
        const triggerStreak = isMobile ? 2 : 3;
        if (lowFpsStreak >= triggerStreak) {
          lowFpsStreak = 0;
          if (usePostProcess && isMobile) {
            usePostProcess = false;
            return;
          }
          if (currentDpr > minDpr) {
            currentDpr = Math.max(minDpr, +(currentDpr - 0.15).toFixed(2));
            resize();
            return;
          }
          if (isMobile && fps < 36 && renderer.shadowMap.enabled) {
            renderer.shadowMap.enabled = false;
          }
        }
      } else {
        lowFpsStreak = 0;
      }
    },
    setMood(mood) {
      if (mood === 'dusk') {
        renderer.toneMappingExposure = 1.05;
      } else if (mood === 'midday') {
        renderer.toneMappingExposure = 1.04;
      } else {
        renderer.toneMappingExposure = 1.10;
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
