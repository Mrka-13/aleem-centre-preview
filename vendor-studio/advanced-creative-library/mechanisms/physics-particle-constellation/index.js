/**
 * Mechanism 08 · Physics Particle Constellation & Glyph Assembly
 * Spatial-hashed particle simulation with vortex/repulsion forces, curl drift & target morphing (Canvas 2D).
 * Clean-room MIT implementation.
 */
import { SpatialHashGrid, attachPointerTracker } from '../../engines/physics-core.js';
import { isReducedMotion, isMobileViewport } from '../../engines/gl-core.js';

export const meta = {
  id: 'physics-particle-constellation',
  name: 'Particules & Constellation Spatiale',
  family: 'Simulations physiques',
  engine: 'canvas2d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Active Theory', 'teamLab Particles', 'Observatoire Telemetry'],
  description: 'Système de particules indexé par grille spatiale O(n) avec flux organique, liaisons de proximité, vortex au pointeur ou recomposition typographique.',
  paramsSchema: {
    bgColor: { type: 'color', label: 'Fond', default: '#070b10' },
    dotColor: { type: 'color', label: 'Couleur particules', default: '#a8dadc' },
    accentColor: { type: 'color', label: 'Noeuds actifs', default: '#f4a261' },
    count: { type: 'range', label: 'Nombre de particules', min: 40, max: 320, step: 10, default: 150 },
    linkDistance: { type: 'range', label: 'Rayon liaison (px)', min: 0, max: 140, step: 5, default: 78 },
    mode: { type: 'range', label: 'Mode (0 réseau / 1 anneau / 2 vortex)', min: 0, max: 2, step: 1, default: 0 },
    force: { type: 'range', label: 'Force pointeur', min: 0.2, max: 3.0, step: 0.1, default: 1.4 }
  },
  variants: {
    'starfield-telemetry': { label: 'Starfield Telemetry', bgColor: '#060a10', dotColor: '#8ecae6', accentColor: '#7bf1a8', count: 160, linkDistance: 86, mode: 0, force: 1.3 },
    'orbital-assembly': { label: 'Orbital Assembly', bgColor: '#0d0c10', dotColor: '#e5d4b3', accentColor: '#c8a97e', count: 220, linkDistance: 42, mode: 1, force: 1.8 },
    'pigment-vortex': { label: 'Pigment Vortex', bgColor: '#12080d', dotColor: '#f28482', accentColor: '#f6bd60', count: 240, linkDistance: 0, mode: 2, force: 2.1 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.9 },
  compatibility: { desktop: true, tablet: true, mobile: 'reduced-count', touch: true, keyboard: true, reducedMotion: 'static-constellation', noWebgl: 'native-canvas2d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  const canvas = doc.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0;';
  element.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const grid = new SpatialHashGrid(84);
  const mobile = isMobileViewport(env);
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  let w = 640, h = 420, particles = [], progress = 0, rafId = 0, paused = false, destroyed = false;
  const neighbors = [];

  const seedRand = (s) => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  const initParticles = () => {
    const r = element.getBoundingClientRect();
    w = Math.max(240, Math.floor(r.width || 640));
    h = Math.max(180, Math.floor(r.height || 420));
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, mobile ? 1.25 : 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const total = Math.floor(Number(cfg.count) * (mobile ? 0.55 : 1));
    particles = Array.from({ length: total }, (_, i) => {
      const ang = (i / total) * Math.PI * 2;
      const rad = Math.min(w, h) * (0.24 + (i % 7) * 0.025);
      const x = seedRand(i * 2 + 1) * w;
      const y = seedRand(i * 2 + 2) * h;
      return {
        i,
        x: cfg.mode === 1 ? w * 0.5 + Math.cos(ang) * rad : x,
        y: cfg.mode === 1 ? h * 0.5 + Math.sin(ang) * rad : y,
        hx: w * 0.5 + Math.cos(ang) * rad,
        hy: h * 0.5 + Math.sin(ang) * rad,
        vx: (seedRand(i * 3 + 5) - 0.5) * 0.9,
        vy: (seedRand(i * 3 + 7) - 0.5) * 0.9,
        size: 1.3 + seedRand(i * 5) * 2.1,
        accent: i % 9 === 0
      };
    });
  };

  let t = 0;
  const draw = () => {
    if (!ctx) return;
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, w, h);
    const linkDist = Number(cfg.linkDistance);
    grid.cellSize = Math.max(32, linkDist || 64);
    grid.inv = 1 / grid.cellSize;
    grid.clear();

    const reduced = isReducedMotion(env);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!reduced) {
        if (cfg.mode === 1) {
          const rot = t * 0.35 + progress * 3.14;
          const dx0 = p.hx - w * 0.5, dy0 = p.hy - h * 0.5;
          const tx = w * 0.5 + dx0 * Math.cos(rot) - dy0 * Math.sin(rot);
          const ty = h * 0.5 + dx0 * Math.sin(rot) + dy0 * Math.cos(rot);
          p.vx += (tx - p.x) * 0.022;
          p.vy += (ty - p.y) * 0.022;
          p.vx *= 0.88; p.vy *= 0.88;
        } else if (cfg.mode === 2) {
          const cx = p.x - w * 0.5, cy = p.y - h * 0.5;
          const d = Math.hypot(cx, cy) || 1;
          p.vx += (-cy / d * 0.09 - cx / d * 0.015);
          p.vy += (cx / d * 0.09 - cy / d * 0.015);
          p.vx *= 0.965; p.vy *= 0.965;
        } else {
          p.vx += Math.sin(p.y * 0.012 + t) * 0.02;
          p.vy += Math.cos(p.x * 0.012 - t) * 0.02;
          const spd = Math.hypot(p.vx, p.vy);
          if (spd > 1.8) { p.vx = (p.vx / spd) * 1.8; p.vy = (p.vy / spd) * 1.8; }
        }
        if (tracker && tracker.state.active) {
          const rx = p.x - tracker.state.px;
          const ry = p.y - tracker.state.py;
          const dist = Math.hypot(rx, ry);
          if (dist < 140 && dist > 1) {
            const f = (1 - dist / 140) * Number(cfg.force);
            p.vx += (rx / dist) * f * 0.85;
            p.vy += (ry / dist) * f * 0.85;
          }
        }
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x += w; if (p.x > w) p.x -= w;
        if (p.y < 0) p.y += h; if (p.y > h) p.y -= h;
      }
      grid.insert(p, p.x, p.y);
    }

    if (linkDist > 0) {
      ctx.lineWidth = 0.75;
      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        grid.query(a.x, a.y, linkDist, neighbors);
        for (let j = 0; j < neighbors.length; j++) {
          const b = neighbors[j];
          if (b.i <= a.i) continue;
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < linkDist) {
            ctx.globalAlpha = (1 - d / linkDist) * 0.34;
            ctx.strokeStyle = (a.accent || b.accent) ? cfg.accentColor : cfg.dotColor;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.fillStyle = p.accent ? cfg.accentColor : cfg.dotColor;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = () => {
    rafId = 0;
    if (destroyed || paused || isReducedMotion(env)) return;
    t += 0.018;
    draw();
    rafId = requestAnimationFrame(loop);
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { initParticles(); draw(); }) : null;
  ro?.observe(element);
  initParticles();
  draw();
  if (!isReducedMotion(env)) rafId = requestAnimationFrame(loop);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      const reinit = (next.count !== undefined && next.count !== cfg.count) || (next.mode !== undefined && next.mode !== cfg.mode) || Boolean(next.variant);
      Object.assign(cfg, v, next);
      if (reinit) initParticles();
      draw();
    },
    setProgress(p) { progress = Math.max(0, Math.min(1, Number(p) || 0)); draw(); },
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); },
    getMetrics: () => ({ id: meta.id, engine: 'canvas2d', particles: particles.length, webglContexts: 0, progress }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      tracker?.destroy();
      canvas.remove();
      element.style.position = prevPos;
    }
  };
}
