/**
 * Composition Engine · Timeline, Fluid Functionalism Motion Tiers & Trajectories
 * License: MIT
 */
import { EASINGS as BASE_EASINGS, clamp01 } from '../advanced-creative-library/engines/scroll-core.js';

export const MOTION_TIERS = {
  // Directly calibrated on Fluid Functionalism's 3-tier system (slow in, faster out)
  fluidFast: { enterMs: 80, exitMs: 60, bounce: 0 },
  fluidModerate: { enterMs: 160, exitMs: 120, bounce: 0 },
  fluidSlow: { enterMs: 240, exitMs: 160, bounce: 0.12 }
};

export const EASINGS = {
  ...BASE_EASINGS,
  fluidFast: (t) => 1 - Math.pow(1 - clamp01(t), 3),
  fluidModerate: (t) => 1 - Math.pow(1 - clamp01(t), 4),
  fluidSlow: (t) => {
    const x = clamp01(t);
    const c1 = 1.15;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  }
};

export function sampleStepProgress(step, timeMs) {
  if (timeMs <= step.resolvedAt) return 0;
  if (step.duration <= 0 || timeMs >= step.resolvedAt + step.duration) return 1;
  const raw = (timeMs - step.resolvedAt) / step.duration;
  const fn = EASINGS[step.easing] || EASINGS.snapSettle;
  return clamp01(fn(raw));
}

export function evaluateBezier2D(t, p0, p1, p2, p3) {
  const u = 1 - clamp01(t);
  const k = clamp01(t);
  const tt = k * k, uu = u * u, uuu = uu * u, ttt = tt * k;
  return {
    x: uuu * p0.x + 3 * uu * k * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * k * p1.y + 3 * u * tt * p2.y + ttt * p3.y
  };
}

export function buildSequence(steps, { gapMs = 120, parallel = false } = {}) {
  let t = 0;
  return steps.map((step) => {
    const at = parallel ? 0 : t;
    const dur = Number(step.duration) || 650;
    t += dur + gapMs;
    return { ...step, at, resolvedAt: at, duration: dur };
  });
}

export const LAYER_Z_INDEX = {
  ground: 0,
  mid: 1,
  focal: 2,
  ui: 4,
  overlay: 8
};

export function applyLayerZIndex(element, layer) {
  const prev = element.style.zIndex;
  if (Object.hasOwn(LAYER_Z_INDEX, layer)) {
    element.style.zIndex = String(LAYER_Z_INDEX[layer]);
    element.dataset.wdsLayer = layer;
  }
  return () => {
    element.style.zIndex = prev;
    delete element.dataset.wdsLayer;
  };
}
