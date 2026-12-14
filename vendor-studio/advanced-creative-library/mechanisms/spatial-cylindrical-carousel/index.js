/**
 * Mechanism 13 · Spatial Cylindrical 3D Carousel
 * Interactive 360° ring / helix 3D media carousel with drag inertia & keyboard arrows.
 * Clean-room MIT implementation (independent CSS 3D geometry, zero React Bits code copied).
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'spatial-cylindrical-carousel',
  name: 'Carrousel Cylindrique 3D',
  family: 'Espaces tridimensionnels',
  engine: 'css-3d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Codrops 3D Rings', 'Circular Gallery Concept (clean-room)'],
  description: 'Galerie tridimensionnelle circulaire ou hélicoïdale pilotée au glisser avec inertie, au clavier (flèches) ou au scroll.',
  paramsSchema: {
    radius: { type: 'range', label: 'Rayon cylindre (px)', min: 150, max: 460, step: 10, default: 270 },
    helixStep: { type: 'range', label: 'Décalage hélice (px)', min: 0, max: 40, step: 2, default: 0 },
    autoSpin: { type: 'range', label: 'Rotation continue', min: 0, max: 0.8, step: 0.05, default: 0.15 }
  },
  variants: {
    'lookbook-ring': { label: '360° Lookbook Ring', radius: 270, helixStep: 0, autoSpin: 0.14 },
    'helix-filmstrip': { label: 'Helix Filmstrip', radius: 250, helixStep: 22, autoSpin: 0.18 },
    'curved-panorama': { label: 'Curved Panorama', radius: 390, helixStep: 0, autoSpin: 0.05 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 12, estimatedKb: 2.9 },
  compatibility: { desktop: true, tablet: true, mobile: 'drag-swipe', touch: true, keyboard: true, reducedMotion: 'snap-step-no-spin', noWebgl: 'native-css3d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prev = { persp: element.style.perspective, pos: element.style.position, over: element.style.overflow, tab: element.getAttribute('tabindex') };
  element.style.position = element.style.position || 'relative';
  element.style.perspective = '1100px';
  element.style.overflow = 'hidden';
  if (prev.tab === null) element.setAttribute('tabindex', '0');

  let ring = element.querySelector('[data-ring-track]');
  let slides = [...element.querySelectorAll('[data-ring-item]')];
  if (!slides.length) {
    ring = doc.createElement('div');
    ring.style.cssText = 'position:absolute;inset:0;display:grid;place-items:center;transform-style:preserve-3d;cursor:grab;touch-action:pan-y;';
    const shades = ['#1e2624', '#3d2128', '#222b3a', '#3a3022', '#262f26', '#2e2236'];
    slides = shades.map((bg, i) => {
      const s = doc.createElement('div');
      s.style.cssText = `position:absolute;width:154px;height:184px;background:${bg};color:#f3efe6;border:1px solid rgba(255,255,255,0.24);display:flex;flex-direction:column;justify-content:space-between;padding:16px;user-select:none;backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:0 16px 40px rgba(0,0,0,0.38);`;
      s.innerHTML = `<span style="font:600 10px ui-monospace,monospace;letter-spacing:0.14em;">0${i + 1} / 0${shades.length}</span><span style="font:italic 22px/1.15 Georgia,serif;">Planche ${i + 1}</span>`;
      ring.appendChild(s);
      return s;
    });
    element.appendChild(ring);
    created.push(ring);
  }

  let angle = 0, vel = 0, dragging = false, lastX = 0, rafId = 0, paused = false, destroyed = false;
  const layout = () => {
    const step = 360 / Math.max(1, slides.length);
    const rad = Math.min(Number(cfg.radius), Math.max(130, (element.clientWidth || 400) * 0.36));
    slides.forEach((s, i) => {
      const a = i * step + angle;
      const y = (i - (slides.length - 1) / 2) * Math.min(Number(cfg.helixStep), 10);
      const norm = Math.cos((a * Math.PI) / 180);
      s.style.transform = `rotateY(${a.toFixed(2)}deg) translate3d(0, ${y}px, ${rad}px)`;
      s.style.opacity = norm < -0.15 ? '0' : String(Math.max(0.28, 0.4 + (norm + 1) * 0.3).toFixed(2));
    });
  };

  const loop = () => {
    rafId = 0;
    if (destroyed || paused) return;
    if (!dragging && !isReducedMotion(env)) {
      angle += vel + Number(cfg.autoSpin);
      vel *= 0.92;
      layout();
      rafId = requestAnimationFrame(loop);
    }
  };

  const onDown = (e) => { dragging = true; lastX = e.clientX; vel = 0; if (ring) ring.style.cursor = 'grabbing'; };
  const onMove = (e) => { if (!dragging) return; const dx = e.clientX - lastX; lastX = e.clientX; vel = dx * 0.32; angle += vel; layout(); };
  const onUp = () => { dragging = false; if (ring) ring.style.cursor = 'grab'; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); };
  const onKey = (e) => {
    const step = 360 / Math.max(1, slides.length);
    if (e.key === 'ArrowRight') { angle -= step; layout(); }
    else if (e.key === 'ArrowLeft') { angle += step; layout(); }
  };

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointerleave', onUp);
  element.addEventListener('keydown', onKey);
  layout();
  if (!isReducedMotion(env)) rafId = requestAnimationFrame(loop);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      layout();
    },
    setProgress(p) { angle = (Number(p) || 0) * 360; layout(); },
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); },
    getMetrics: () => ({ id: meta.id, engine: 'css-3d', slides: slides.length, angle: Math.round(angle), webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointerleave', onUp);
      element.removeEventListener('keydown', onKey);
      created.forEach((n) => n.remove());
      element.style.perspective = prev.persp;
      element.style.position = prev.pos;
      element.style.overflow = prev.over;
      if (prev.tab === null) element.removeAttribute('tabindex');
    }
  };
}
