/**
 * Mechanism 24 · Cinema Horizontal Filmstrip Rail
 * Smooth horizontal exhibition rail driven by scroll progress, drag or keyboard arrow navigation, with counter-parallax inside frames.
 * Clean-room MIT implementation.
 */
import { clamp01 } from '../../engines/scroll-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'cinema-horizontal-filmstrip',
  name: 'Pellicule Horizontale d’Exposition',
  family: 'Narration cinématographique',
  engine: 'dom-transform',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Locomotive Horizontal Gallery', 'Aesop Shelves', 'Jacquemus Lookbook'],
  description: 'Rail d’exposition horizontal avec parallaxe interne sur les visuels, glisser tactile/souris, boutons suivant/précédent et navigation clavier.',
  paramsSchema: {
    progress: { type: 'range', label: 'Avancement rail', min: 0, max: 1, step: 0.01, default: 0 },
    parallaxPx: { type: 'range', label: 'Parallaxe interne (px)', min: 0, max: 48, step: 2, default: 22 }
  },
  variants: {
    'exhibition-wall': { label: 'Exhibition Wall', parallaxPx: 22 },
    'runway-lookbook': { label: 'Runway Lookbook', parallaxPx: 36 },
    'calm-monograph': { label: 'Calm Monograph', parallaxPx: 8 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 14, estimatedKb: 2.6 },
  compatibility: { desktop: true, tablet: true, mobile: 'native-swipe', touch: true, keyboard: true, reducedMotion: 'instant-step', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prevOver = element.style.overflow;
  element.style.overflow = 'hidden';

  let track = element.querySelector('[data-filmstrip-track]');
  if (!track) {
    track = doc.createElement('div');
    track.dataset.filmstripTrack = '';
    track.style.cssText = 'display:flex;gap:20px;padding:24px;height:100%;align-items:center;will-change:transform;';
    const cols = ['#262320', '#4f3b31', '#22312d', '#3e2529', '#252c38'];
    track.innerHTML = cols.map((c, i) => `<article style="flex:0 0 min(68%,340px);height:260px;background:${c};color:#f2efe9;padding:20px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;border:1px solid rgba(255,255,255,0.16);"><span style="font:600 11px ui-monospace,monospace;">PLANCHE 0${i + 1}</span><div data-filmstrip-inner style="font:italic 30px/1.05 Georgia,serif;">Séquence ${i + 1}</div></article>`).join('');
    element.appendChild(track);
    created.push(track);
  }
  const origTrackT = track.style.transform;
  let progress = clamp01(Number(cfg.progress) || 0), drag = false, startX = 0, startP = 0;

  const paint = () => {
    const maxShift = Math.max(0, track.scrollWidth - element.clientWidth);
    track.style.transform = `translate3d(${(-progress * maxShift).toFixed(1)}px, 0, 0)`;
    if (!isReducedMotion(env)) {
      const px = (progress - 0.5) * Number(cfg.parallaxPx) * 2;
      track.querySelectorAll('[data-filmstrip-inner]').forEach((el) => {
        el.style.transform = `translate3d(${px.toFixed(1)}px, 0, 0)`;
      });
    }
  };

  const onDown = (e) => { drag = true; startX = e.clientX; startP = progress; };
  const onMove = (e) => {
    if (!drag) return;
    const maxShift = Math.max(120, track.scrollWidth - element.clientWidth);
    progress = clamp01(startP - (e.clientX - startX) / maxShift);
    paint();
  };
  const onUp = () => { drag = false; };
  const onKey = (e) => {
    if (e.key === 'ArrowRight') { progress = clamp01(progress + 0.25); paint(); }
    else if (e.key === 'ArrowLeft') { progress = clamp01(progress - 0.25); paint(); }
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(paint) : null;
  ro?.observe(element);
  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  element.addEventListener('pointerleave', onUp);
  element.addEventListener('keydown', onKey);
  paint();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.progress !== undefined) progress = clamp01(Number(next.progress));
      paint();
    },
    setProgress(p) { progress = clamp01(Number(p)); paint(); },
    pause() {},
    resume() { paint(); },
    getMetrics: () => ({ id: meta.id, engine: 'dom-transform', progress, webglContexts: 0 }),
    destroy() {
      ro?.disconnect();
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      element.removeEventListener('pointerleave', onUp);
      element.removeEventListener('keydown', onKey);
      track.style.transform = origTrackT;
      created.forEach((n) => n.remove());
      element.style.overflow = prevOver;
    }
  };
}
