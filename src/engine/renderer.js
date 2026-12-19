import * as THREE from 'three/webgpu';
import { createInkPipeline } from './inkPostProcess.js';

/**
 * Creates the optimal Three.js r187 WebGPURenderer (with automatic WebGL2 fallback)
 * plus our TSL Ink/Rim Post-Processing pipeline.
 */
export async function createGameRenderer(canvas, scene, camera) {
  const params = new URLSearchParams(window.location.search);
  const forceWebGL = params.get('webgl') === '1';

  let renderer;
  let isWebGPU = false;

  const maxDpr = Math.min(window.devicePixelRatio || 1, 1.45);
  let currentDpr = maxDpr;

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
    r.toneMappingExposure = 1.08;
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
  let usePostProcess = params.get('ink') !== '0';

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

  let lowFpsStreak = 0;

  return {
    renderer,
    isWebGPU,
    backendLabel: isWebGPU ? 'WebGPU' : 'WebGL2',
    inkPipeline,
    resize,
    adaptQuality(fps) {
      // Automatically keep browser smooth at 60 FPS on lower-end integrated GPUs
      if (fps > 0 && fps < 46 && currentDpr > 0.85) {
        lowFpsStreak++;
        if (lowFpsStreak >= 3) {
          currentDpr = Math.max(0.85, currentDpr - 0.25);
          lowFpsStreak = 0;
          resize();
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
