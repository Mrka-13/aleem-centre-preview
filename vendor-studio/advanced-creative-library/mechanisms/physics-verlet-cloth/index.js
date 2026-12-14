/**
 * Mechanism 06 · Physics Verlet Cloth / Textile Banner
 * Interactive 2.5D Verlet constraint cloth reacting to pointer wind, gravity & directional shading (Canvas 2D).
 * Clean-room MIT implementation.
 */
import { createVerletGrid, stepVerletGrid, attachPointerTracker } from '../../engines/physics-core.js';
import { isReducedMotion, isMobileViewport } from '../../engines/gl-core.js';

export const meta = {
  id: 'physics-verlet-cloth',
  name: 'Tissu & Drapé Verlet',
  family: 'Simulations physiques',
  engine: 'canvas2d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Lusion Soft Body', 'Issey Miyake Pleats', 'Lemaire Textile Motion'],
  description: 'Maillage textile simulé par intégration de Verlet avec contraintes de distance, éclairage directionnel par facette et souffle réactif au pointeur.',
  paramsSchema: {
    baseColor: { type: 'color', label: 'Couleur étoffe', default: '#8b2635' },
    accentColor: { type: 'color', label: 'Reflet trame', default: '#e6b89c' },
    bgColor: { type: 'color', label: 'Arrière-plan', default: '#110d0e' },
    cols: { type: 'range', label: 'Colonnes maille', min: 8, max: 28, step: 1, default: 18 },
    rows: { type: 'range', label: 'Lignes maille', min: 6, max: 20, step: 1, default: 12 },
    wind: { type: 'range', label: 'Force du vent', min: 0, max: 1.5, step: 0.05, default: 0.35 },
    wireframe: { type: 'boolean', label: 'Afficher trame filaire', default: true },
    label: { type: 'string', label: 'Inscription tissée', default: 'PLIURE N°09' }
  },
  variants: {
    'couture-silk': { label: 'Couture Silk Banner', baseColor: '#7a1f2d', accentColor: '#f0c9b1', bgColor: '#0f0b0c', wind: 0.42, wireframe: false, label: 'MAISON PLIURE' },
    'architectural-canopy': { label: 'Architectural Canopy', baseColor: '#d9d3c7', accentColor: '#252422', bgColor: '#efece4', wind: 0.25, wireframe: true, label: 'ATELIER BRUT' },
    'kinetic-ribbon': { label: 'Kinetic Ribbon', baseColor: '#1b3a34', accentColor: '#d4f238', bgColor: '#0b1210', wind: 0.72, wireframe: true, label: 'SPECIMEN 2026' }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.8 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'draped-static-frame', noWebgl: 'native-canvas2d' }
};

function parseHex(h) {
  const m = String(h || '#8b2635').match(/^#?([0-9a-f]{6})$/i);
  if (!m) return [139, 38, 53];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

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

  let w = 640, h = 420, padX = 64, padY = 36, grid = null, progress = 0, rafId = 0, paused = false, destroyed = false;
  const mobile = isMobileViewport(env);
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  const rebuild = () => {
    const r = element.getBoundingClientRect();
    w = Math.max(240, Math.floor(r.width || 640));
    h = Math.max(180, Math.floor(r.height || 420));
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, mobile ? 1.25 : 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    padX = w * 0.1;
    padY = h * 0.12;
    const cols = mobile ? Math.min(12, Number(cfg.cols)) : Number(cfg.cols);
    const rows = mobile ? Math.min(9, Number(cfg.rows)) : Number(cfg.rows);
    grid = createVerletGrid(cols, rows, w - padX * 2, h * 0.72, { pinTop: true, pinEvery: 3 });
    for (const p of grid.points) { p.x += padX; p.ox += padX; p.y += padY; p.oy += padY; }
    // Pre-settle drape
    for (let i = 0; i < 16; i++) stepVerletGrid(grid, { gravity: 0.24, windX: 0.14 * Math.sin(i * 0.35), iterations: 4 });
  };

  let t = 0;
  const render = () => {
    if (!ctx || !grid) return;
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, w, h);
    const rgb = parseHex(cfg.baseColor);
    const { cols, rows, points } = grid;

    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const p1 = points[r * cols + c];
        const p2 = points[r * cols + c + 1];
        const p3 = points[(r + 1) * cols + c + 1];
        const p4 = points[(r + 1) * cols + c];
        const stretchX = (p2.x - p1.x) / grid.dx;
        const slopeY = (p2.y - p1.y) / grid.dx;
        const shade = Math.max(0.45, Math.min(1.42, 0.96 - slopeY * 0.65 + (stretchX - 1) * 1.1));
        ctx.fillStyle = `rgb(${Math.min(255, Math.round(rgb[0] * shade))},${Math.min(255, Math.round(rgb[1] * shade))},${Math.min(255, Math.round(rgb[2] * shade))})`;
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fill();
        if (cfg.wireframe) {
          ctx.strokeStyle = cfg.accentColor + '33';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
      }
    }

    // Mounting steel rail connecting pinned suspension grommets
    const pinnedPts = points.slice(0, cols).filter((p) => p.pinned);
    if (pinnedPts.length >= 2) {
      const first = pinnedPts[0], last = pinnedPts[pinnedPts.length - 1];
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(first.x - 16, first.y);
      ctx.lineTo(last.x + 16, last.y);
      ctx.stroke();
      ctx.strokeStyle = cfg.accentColor + '88';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(first.x - 16, first.y - 2);
      ctx.lineTo(last.x + 16, last.y - 2);
      ctx.stroke();
    }
    ctx.fillStyle = cfg.accentColor;
    for (const p of pinnedPts) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0a0e0c'; ctx.lineWidth = 1.2; ctx.stroke();
    }

    if (cfg.label) {
      const mid = points[Math.floor(rows * 0.5) * cols + Math.floor(cols * 0.5)];
      ctx.save();
      ctx.translate(mid.x, mid.y);
      const right = points[Math.floor(rows * 0.5) * cols + Math.min(cols - 1, Math.floor(cols * 0.5) + 1)];
      ctx.rotate(Math.atan2(right.y - mid.y, right.x - mid.x));
      ctx.fillStyle = cfg.accentColor;
      ctx.font = `600 ${Math.max(16, Math.floor(w * 0.042))}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(cfg.label), 0, 0);
      ctx.restore();
    }
  };

  const loop = () => {
    rafId = 0;
    if (destroyed || paused || isReducedMotion(env)) return;
    t += 0.025;
    const windX = (Math.sin(t) * 0.22 + Math.cos(t * 2.1) * 0.1 + (progress - 0.5) * 0.65) * Number(cfg.wind);
    const windY = Math.sin(t * 1.4) * 0.06 * Number(cfg.wind);
    const ptr = tracker && tracker.state.active
      ? { active: true, x: tracker.state.px, y: tracker.state.py, vx: tracker.state.vx, vy: tracker.state.vy, radius: Math.min(w, h) * 0.28, strength: 0.48 }
      : null;
    stepVerletGrid(grid, { gravity: 0.26, damping: 0.982, windX, windY, pointer: ptr, iterations: mobile ? 3 : 5 });
    if (tracker) { tracker.state.vx *= 0.8; tracker.state.vy *= 0.8; }
    render();
    rafId = requestAnimationFrame(loop);
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { rebuild(); render(); }) : null;
  ro?.observe(element);
  rebuild();
  render();
  if (!isReducedMotion(env)) rafId = requestAnimationFrame(loop);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      const dimsChanged = (next.cols && next.cols !== cfg.cols) || (next.rows && next.rows !== cfg.rows);
      Object.assign(cfg, v, next);
      if (dimsChanged) rebuild();
      render();
    },
    setProgress(p) { progress = Math.max(0, Math.min(1, Number(p) || 0)); if (isReducedMotion(env)) render(); },
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); },
    getMetrics: () => ({ id: meta.id, engine: 'canvas2d', nodes: grid?.points.length || 0, webglContexts: 0, progress }),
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
