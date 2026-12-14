/**
 * Mechanism 17 · Typo Kinetic Choreography
 * Masked word/char split reveal with measured snapSettle easing + scroll-scrubbed reading illumination.
 * Clean-room MIT implementation.
 */
import { splitAccessibleText } from '../../engines/typo-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'typo-kinetic-choreography',
  name: 'Chorégraphie Typographique Masquée',
  family: 'Typographie expérimentale',
  engine: 'dom-waapi',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Chronicle Scrollytelling', 'Klim Type Foundry', 'Locomotive'],
  description: 'Révélation éditoriale masquée par ligne/mot avec courbe snapSettle calibrée ou illumination progressive mot-à-mot synchronisée au scroll.',
  paramsSchema: {
    mode: { type: 'range', label: 'Mode (0 masque / 1 illumination scroll / 2 caractères)', min: 0, max: 2, step: 1, default: 0 },
    duration: { type: 'range', label: 'Durée (ms)', min: 280, max: 1400, step: 40, default: 720 },
    stagger: { type: 'range', label: 'Décalage stagger (ms)', min: 12, max: 120, step: 4, default: 46 },
    dimOpacity: { type: 'range', label: 'Opacité inactive (mode scroll)', min: 0.12, max: 0.5, step: 0.02, default: 0.22 }
  },
  variants: {
    'editorial-mask-rise': { label: 'Editorial Mask Rise', mode: 0, duration: 760, stagger: 48, dimOpacity: 0.2 },
    'scroll-illumination': { label: 'Scroll Reading Illumination', mode: 1, duration: 500, stagger: 30, dimOpacity: 0.22 },
    'staggered-manifesto': { label: 'Staggered Manifesto', mode: 2, duration: 580, stagger: 18, dimOpacity: 0.15 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 90, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'fully-visible-static', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  let split = null;
  let anims = [];
  let progress = 1;

  const clearAnims = () => { anims.forEach((a) => { try { a.cancel(); } catch {} }); anims = []; };

  const setup = () => {
    clearAnims();
    split?.restore();
    split = splitAccessibleText(element, {
      mode: Number(cfg.mode) === 2 ? 'chars' : 'words',
      wrapMask: Number(cfg.mode) !== 1
    });
    const units = split.units;
    if (isReducedMotion(env)) {
      units.forEach((u) => { u.style.opacity = '1'; u.style.transform = 'none'; });
      return;
    }
    if (Number(cfg.mode) === 1) {
      renderIllumination(progress);
    } else {
      units.forEach((u, i) => {
        if (typeof u.animate === 'function') {
          const a = u.animate(
            [
              { transform: 'translate3d(0, 112%, 0)', opacity: 0.001 },
              { transform: 'translate3d(0, 0%, 0)', opacity: 1 }
            ],
            {
              duration: Number(cfg.duration),
              delay: Math.min(900, i * Number(cfg.stagger)),
              easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
              fill: 'both'
            }
          );
          anims.push(a);
        }
      });
    }
  };

  const renderIllumination = (p) => {
    if (!split) return;
    const units = split.units;
    const n = Math.max(1, units.length);
    const dim = Number(cfg.dimOpacity);
    units.forEach((u, i) => {
      const start = i / n;
      const end = (i + 1.35) / n;
      const lit = Math.max(0, Math.min(1, (p - start) / Math.max(0.01, end - start)));
      u.style.opacity = (dim + (1 - dim) * lit).toFixed(3);
      u.style.transform = 'none';
    });
  };

  setup();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      setup();
    },
    setProgress(p) {
      progress = Math.max(0, Math.min(1, Number(p) || 0));
      if (isReducedMotion(env)) return;
      if (Number(cfg.mode) === 1) renderIllumination(progress);
      else if (split) {
        const units = split.units;
        const n = Math.max(1, units.length);
        clearAnims();
        units.forEach((u, i) => {
          const local = Math.max(0, Math.min(1, (progress * 1.35) - (i / n) * 0.45));
          const eased = 1 - Math.pow(1 - local, 4);
          u.style.transform = `translate3d(0, ${((1 - eased) * 112).toFixed(1)}%, 0)`;
          u.style.opacity = eased.toFixed(3);
        });
      }
    },
    pause: () => anims.forEach((a) => a.pause?.()),
    resume: () => anims.forEach((a) => a.play?.()),
    getMetrics: () => ({ id: meta.id, engine: 'dom-waapi', units: split?.units.length || 0, progress, webglContexts: 0 }),
    destroy() {
      clearAnims();
      split?.restore();
    }
  };
}
