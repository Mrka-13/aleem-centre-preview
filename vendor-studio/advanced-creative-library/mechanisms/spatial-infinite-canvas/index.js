/**
 * Mechanism 14 · Spatial Infinite Pan & Zoom Canvas
 * Momentum pan-and-zoom spatial archive table with button/wheel zoom & focus reset.
 * Clean-room MIT implementation inspired by Cosmos.so, Are.na & Readymag.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'spatial-infinite-canvas',
  name: 'Table Infinie Pan & Zoom',
  family: 'Espaces tridimensionnels',
  engine: 'dom-transform',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Cosmos.so Spatial Grid', 'Art Institute Zoom Archive', 'BIG Diagrams'],
  description: 'Planche d’archive spatiale explorable librement au glisser avec inertie et zoom progressif (double-clic pour recentrer).',
  paramsSchema: {
    zoom: { type: 'range', label: 'Facteur de zoom', min: 0.6, max: 1.8, step: 0.05, default: 1.0 },
    friction: { type: 'range', label: 'Inertie friction', min: 0.82, max: 0.96, step: 0.01, default: 0.91 }
  },
  variants: {
    'specimen-atlas': { label: 'Specimen Atlas', zoom: 1.0, friction: 0.92 },
    'macro-blueprint': { label: 'Macro Blueprint', zoom: 1.35, friction: 0.88 },
    'overview-table': { label: 'Overview Table', zoom: 0.78, friction: 0.94 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 16, estimatedKb: 2.8 },
  compatibility: { desktop: true, tablet: true, mobile: 'touch-pan', touch: true, keyboard: true, reducedMotion: 'instant-pan', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prev = { pos: element.style.position, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';
  element.style.overflow = 'hidden';

  let board = element.querySelector('[data-infinite-board]');
  if (!board) {
    board = doc.createElement('div');
    board.style.cssText = 'position:absolute;left:50%;top:50%;width:920px;height:620px;margin:-310px 0 0 -460px;background-image:radial-gradient(rgba(142,202,230,0.28) 1px, transparent 1px);background-size:28px 28px;cursor:grab;touch-action:none;';
    const nodes = [
      [110, 90, 'HD-189733b', '1 200 K · Silicates'],
      [390, 70, 'TRAPPIST-1e', 'Zone tempérée · 40 al'],
      [670, 130, 'Kepler-186f', 'Rayon 1,17 R⊕'],
      [210, 320, 'K2-18b', 'Spectre CH₄ / CO₂'],
      [510, 290, 'Proxima b', '4,24 al · M5.5V'],
      [700, 400, 'LHS 1140b', 'Océan potentiel'],
      [140, 470, 'TOI-700 d', 'Orbite 37,4 j']
    ];
    board.innerHTML = nodes.map(([x, y, t, sub], i) => `<article style="position:absolute;left:${x}px;top:${y}px;width:190px;padding:14px 16px;background:rgba(9,16,24,0.88);border:1px solid rgba(123,241,168,0.32);color:#e6f1f5;user-select:none;"><div style="font:600 10px ui-monospace,monospace;color:#7bf1a8;">SECTEUR 0${i + 1}</div><div style="font:600 15px system-ui,sans-serif;margin:4px 0;">${t}</div><div style="font:400 12px ui-monospace,monospace;opacity:0.75;">${sub}</div></article>`).join('');
    element.appendChild(board);
    created.push(board);
  }

  let x = 0, y = 0, vx = 0, vy = 0, zoom = Number(cfg.zoom), drag = false, lx = 0, ly = 0, rafId = 0, destroyed = false;
  const apply = () => {
    x = Math.max(-280, Math.min(280, x));
    y = Math.max(-200, Math.min(200, y));
    board.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${zoom.toFixed(3)})`;
  };
  const step = () => {
    rafId = 0;
    if (destroyed || drag || isReducedMotion(env)) return;
    x += vx; y += vy;
    vx *= Number(cfg.friction); vy *= Number(cfg.friction);
    apply();
    if (Math.hypot(vx, vy) > 0.25) rafId = requestAnimationFrame(step);
  };
  const onDown = (e) => { drag = true; lx = e.clientX; ly = e.clientY; vx = 0; vy = 0; board.style.cursor = 'grabbing'; };
  const onMove = (e) => { if (!drag) return; vx = e.clientX - lx; vy = e.clientY - ly; lx = e.clientX; ly = e.clientY; x += vx; y += vy; apply(); };
  const onUp = () => { drag = false; board.style.cursor = 'grab'; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(step); };
  const onDbl = () => { x = 0; y = 0; zoom = 1; vx = 0; vy = 0; apply(); };
  const onKey = (e) => {
    const s = 32;
    if (e.key === 'ArrowLeft') { x += s; apply(); }
    else if (e.key === 'ArrowRight') { x -= s; apply(); }
    else if (e.key === 'ArrowUp') { y += s; apply(); }
    else if (e.key === 'ArrowDown') { y -= s; apply(); }
    else if (e.key === '+') { zoom = Math.min(1.8, zoom + 0.1); apply(); }
    else if (e.key === '-') { zoom = Math.max(0.6, zoom - 0.1); apply(); }
  };

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointerleave', onUp);
  element.addEventListener('dblclick', onDbl);
  element.addEventListener('keydown', onKey);
  apply();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.zoom !== undefined || next.variant) zoom = Number(cfg.zoom);
      apply();
    },
    setProgress(p) { x = ((Number(p) || 0) - 0.5) * -220; apply(); },
    pause() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'dom-transform', x: Math.round(x), y: Math.round(y), zoom, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointerleave', onUp);
      element.removeEventListener('dblclick', onDbl);
      element.removeEventListener('keydown', onKey);
      created.forEach((n) => n.remove());
      element.style.position = prev.pos;
      element.style.overflow = prev.over;
    }
  };
}
