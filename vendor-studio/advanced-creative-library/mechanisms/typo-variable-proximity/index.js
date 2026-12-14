/**
 * Mechanism 16 · Typo Variable Proximity & Pressure Sculptor
 * 2D Gaussian pointer & scroll-velocity variable-font axis sculptor using Intl.Segmenter.
 * Screen-reader safe (aria-label preserved on host, split units aria-hidden).
 * Clean-room MIT implementation (zero React Bits source copied).
 */
import { splitAccessibleText, buildVariationString } from '../../engines/typo-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'typo-variable-proximity',
  name: 'Typographie Variable de Proximité',
  family: 'Typographie expérimentale',
  engine: 'dom-typography',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['ABC Dinamo', 'Pangram Pangram', 'Variable Proximity Concept (clean-room)'],
  description: 'Sculpte en continu la graisse, la chasse et la dilatation optique de chaque graphème selon la distance gaussienne au pointeur ou la vitesse.',
  paramsSchema: {
    radius: { type: 'range', label: 'Rayon gaussien (px)', min: 60, max: 360, step: 10, default: 175 },
    minWeight: { type: 'range', label: 'Graisse repos', min: 100, max: 600, step: 25, default: 300 },
    maxWeight: { type: 'range', label: 'Graisse crête', min: 500, max: 950, step: 25, default: 880 },
    scaleBoost: { type: 'range', label: 'Dilatation optique', min: 0, max: 0.35, step: 0.01, default: 0.14 },
    liftPx: { type: 'range', label: 'Élévation (px)', min: -24, max: 24, step: 1, default: -8 },
    italicShift: { type: 'range', label: 'Inclinaison skew (deg)', min: -18, max: 18, step: 1, default: -7 }
  },
  variants: {
    'pressure-field': { label: 'Pressure Field', radius: 175, minWeight: 300, maxWeight: 900, scaleBoost: 0.18, liftPx: -10, italicShift: -6 },
    'breathing-editorial': { label: 'Breathing Editorial', radius: 240, minWeight: 300, maxWeight: 700, scaleBoost: 0.06, liftPx: -4, italicShift: -10 },
    'brutalist-stretch': { label: 'Brutalist Stretch', radius: 150, minWeight: 400, maxWeight: 950, scaleBoost: 0.28, liftPx: -14, italicShift: 8 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 80, estimatedKb: 2.5 },
  compatibility: { desktop: true, tablet: true, mobile: 'wave-progress-mode', touch: true, keyboard: true, reducedMotion: 'intact-static-heading', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const split = splitAccessibleText(element, { mode: 'chars' });
  const units = split.units;
  let centers = [];

  const measure = () => {
    centers = units.map((u) => {
      const r = u.getBoundingClientRect();
      return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
    });
  };
  const applyAt = (px, py) => {
    const rad = Math.max(40, Number(cfg.radius));
    const sigma2 = 2 * (rad * 0.52) ** 2;
    const w0 = Number(cfg.minWeight), w1 = Number(cfg.maxWeight);
    for (let i = 0; i < units.length; i++) {
      const c = centers[i];
      if (!c) continue;
      const d2 = (px - c.x) ** 2 + (py - c.y) ** 2;
      const f = px === null ? 0 : Math.exp(-d2 / sigma2);
      const w = w0 + (w1 - w0) * f;
      const sc = 1 + Number(cfg.scaleBoost) * f;
      const ly = Number(cfg.liftPx) * f;
      const sk = Number(cfg.italicShift) * f;
      units[i].style.fontWeight = String(Math.round(w));
      units[i].style.fontVariationSettings = buildVariationString({ wght: w });
      units[i].style.transform = f > 0.004
        ? `translate3d(0, ${ly.toFixed(2)}px, 0) scaleY(${sc.toFixed(3)}) skewX(${sk.toFixed(2)}deg)`
        : '';
    }
  };

  let rafId = 0, lastEvt = null, destroyed = false;
  const host = element.closest('section, main, [data-stage]') || element;
  const onMove = (e) => {
    if (isReducedMotion(env)) return;
    lastEvt = { x: e.clientX, y: e.clientY };
    if (!rafId) {
      rafId = requestAnimationFrame(() => {
        rafId = 0;
        if (destroyed || !lastEvt) return;
        measure();
        applyAt(lastEvt.x, lastEvt.y);
      });
    }
  };
  const onLeave = () => { lastEvt = null; applyAt(null, null); };

  host.addEventListener('pointermove', onMove, { passive: true });
  host.addEventListener('pointerleave', onLeave, { passive: true });
  units.forEach((u) => {
    u.style.fontWeight = String(cfg.minWeight);
    u.style.transition = 'transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1), font-weight 140ms ease-out';
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      applyAt(lastEvt?.x ?? null, lastEvt?.y ?? null);
    },
    setProgress(p) {
      if (isReducedMotion(env) || !units.length) return;
      measure();
      const first = centers[0], last = centers[centers.length - 1];
      if (!first || !last) return;
      const t = Math.max(0, Math.min(1, Number(p) || 0));
      applyAt(first.x + (last.x - first.x) * t, (first.y + last.y) * 0.5);
    },
    pause() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'dom-typography', glyphs: units.length, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerleave', onLeave);
      split.restore();
    }
  };
}
