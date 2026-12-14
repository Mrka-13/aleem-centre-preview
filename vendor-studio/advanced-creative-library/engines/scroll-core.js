/**
 * Shared Scroll & Timeline Telemetry Engine
 * - Non-hijacking native scroll progress mapping (respects wheel/touch a11y)
 * - Scroll velocity (px/s), direction and damped progress smoothing
 * - Measured FrameBudgetMonitor for automatic quality-tier governance
 * License: MIT (Clean-room original studio engine)
 */

export const EASINGS = {
  linear: (t) => t,
  snapSettle: (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 4),
  softLand: (t) => {
    const x = Math.max(0, Math.min(1, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  },
  accelExit: (t) => Math.pow(Math.max(0, Math.min(1, t)), 3),
  glide: (t) => -(Math.cos(Math.PI * Math.max(0, Math.min(1, t))) - 1) / 2,
  expoOut: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * Math.max(0, t))),
};

export function clamp01(v) {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function computeElementProgress(element, { mode = 'traverse', offsetStart = 0, offsetEnd = 0 } = {}) {
  if (typeof window === 'undefined' || !element) return 0;
  const rect = element.getBoundingClientRect();
  const vh = window.innerHeight || 900;
  if (mode === 'pin') {
    const travel = Math.max(1, rect.height - vh - offsetStart - offsetEnd);
    return clamp01((-rect.top - offsetStart) / travel);
  }
  const total = Math.max(1, rect.height + vh - offsetStart - offsetEnd);
  return clamp01((vh - rect.top - offsetStart) / total);
}

/**
 * Observe native scroll progress for an element without capturing wheel events.
 */
export function observeScrollProgress(element, callback, { mode = 'traverse', smoothing = 0.14, offsetStart = 0, offsetEnd = 0, reducedMotion = false } = {}) {
  const win = element.ownerDocument?.defaultView || (typeof window !== 'undefined' ? window : null);
  if (!win) return { getState: () => ({ progress: 0, smooth: 0, velocity: 0, direction: 1 }), setManual() {}, destroy() {} };

  let manual = null;
  let lastY = win.scrollY || 0;
  let lastTime = performance.now();
  let velocity = 0;
  let direction = 1;
  let progress = computeElementProgress(element, { mode, offsetStart, offsetEnd });
  let smooth = reducedMotion ? progress : progress;
  let rafId = 0;
  let destroyed = false;

  const tick = (now) => {
    rafId = 0;
    if (destroyed) return;
    const dt = Math.max(0.008, (now - lastTime) * 0.001);
    lastTime = now;
    const y = win.scrollY || 0;
    const rawV = (y - lastY) / dt;
    lastY = y;
    velocity = lerp(velocity, rawV, 0.25);
    if (Math.abs(rawV) > 2) direction = rawV > 0 ? 1 : -1;

    progress = manual !== null ? clamp01(manual) : computeElementProgress(element, { mode, offsetStart, offsetEnd });
    smooth = reducedMotion || smoothing >= 1 ? progress : lerp(smooth, progress, 1 - Math.pow(1 - smoothing, dt * 60));

    callback({ progress, smooth, velocity: reducedMotion ? 0 : velocity, direction });

    if (!reducedMotion && (Math.abs(progress - smooth) > 0.0006 || Math.abs(velocity) > 8)) {
      rafId = win.requestAnimationFrame(tick);
    } else {
      smooth = progress;
      velocity = 0;
    }
  };

  const kick = () => {
    if (!destroyed && !rafId) {
      lastTime = performance.now();
      rafId = win.requestAnimationFrame(tick);
    }
  };

  win.addEventListener('scroll', kick, { passive: true });
  win.addEventListener('resize', kick, { passive: true });
  callback({ progress, smooth, velocity: 0, direction: 1 });

  return {
    getState() { return { progress, smooth, velocity, direction }; },
    setManual(p) {
      manual = p === null ? null : clamp01(p);
      progress = manual !== null ? manual : computeElementProgress(element, { mode, offsetStart, offsetEnd });
      smooth = progress;
      velocity = 0;
      callback({ progress, smooth, velocity: 0, direction });
    },
    refresh: kick,
    destroy() {
      destroyed = true;
      if (rafId) win.cancelAnimationFrame(rafId);
      win.removeEventListener('scroll', kick);
      win.removeEventListener('resize', kick);
    }
  };
}

export class FrameBudgetMonitor {
  constructor({ windowSize = 60, degradeAtP95 = 26 } = {}) {
    this.windowSize = windowSize;
    this.degradeAtP95 = degradeAtP95;
    this.samples = [];
    this.last = 0;
  }
  mark(now = performance.now()) {
    if (this.last > 0) {
      const dt = now - this.last;
      if (dt > 0 && dt < 250) {
        this.samples.push(dt);
        if (this.samples.length > this.windowSize) this.samples.shift();
      }
    }
    this.last = now;
  }
  report() {
    if (!this.samples.length) return { fps: 60, p95Ms: 16.6, tier: 'high', samples: 0 };
    const sorted = this.samples.slice().sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    const tier = p95 > this.degradeAtP95 * 1.45 ? 'low' : p95 > this.degradeAtP95 ? 'medium' : 'high';
    return {
      fps: Math.round((1000 / Math.max(1, avg)) * 10) / 10,
      p95Ms: Math.round(p95 * 10) / 10,
      tier,
      samples: sorted.length
    };
  }
}
