/**
 * Mechanism 23 · Cinema Shaped Portal Wipe
 * Scroll-scrubbed expanding architectural clip-path portal (roman arch, circular iris aperture, scope frame).
 * Clean-room MIT implementation (GPU-composited clip-path, 0 WebGL).
 */
import { observeScrollProgress, clamp01, EASINGS } from '../../engines/scroll-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'cinema-shaped-portal-wipe',
  name: 'Ouverture Portail par Masque',
  family: 'Narration cinématographique',
  engine: 'css-clip',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Codrops FullscreenClipEffect (MIT)', 'A24 Films', 'Diptyque Arch Frames'],
  description: 'Masque clip-path géométrique (arche romaine, diaphragme iris ou cadre cinémascope) s’ouvrant progressivement jusqu’au plein cadre au scroll.',
  paramsSchema: {
    shape: { type: 'range', label: 'Portail (0 arche / 1 iris / 2 cinémascope)', min: 0, max: 2, step: 1, default: 0 },
    progress: { type: 'range', label: 'Ouverture', min: 0, max: 1, step: 0.01, default: 0.35 }
  },
  variants: {
    'roman-arch': { label: 'Roman Arch Reveal', shape: 0, progress: 0.32 },
    'iris-aperture': { label: 'Iris Aperture', shape: 1, progress: 0.38 },
    'cinema-scope': { label: 'Cinema Scope Expand', shape: 2, progress: 0.28 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 1.9 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'fully-open-frame', noWebgl: 'native-css' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const target = element.querySelector('[data-portal-media]') || element;
  const orig = { clip: target.style.clipPath, transform: target.style.transform };
  let progress = clamp01(Number(cfg.progress) || 0);

  const paint = (raw) => {
    const p = isReducedMotion(env) ? 1 : EASINGS.softLand(clamp01(raw));
    const sh = Number(cfg.shape);
    if (sh === 0) {
      const insetX = (1 - p) * 29;
      const insetTop = (1 - p) * 18;
      const radTop = (1 - p) * 240;
      target.style.clipPath = `inset(${insetTop.toFixed(2)}% ${insetX.toFixed(2)}% 0% ${insetX.toFixed(2)}% round ${radTop.toFixed(0)}px ${radTop.toFixed(0)}px 0px 0px)`;
    } else if (sh === 1) {
      const r = 16 + p * 64;
      target.style.clipPath = `circle(${r.toFixed(2)}% at 50% 50%)`;
    } else {
      const insetY = (1 - p) * 26;
      const insetX = (1 - p) * 14;
      target.style.clipPath = `inset(${insetY.toFixed(2)}% ${insetX.toFixed(2)}% ${insetY.toFixed(2)}% ${insetX.toFixed(2)}%)`;
    }
  };

  const scrollCtrl = options.bindScroll
    ? observeScrollProgress(element, ({ smooth }) => { progress = smooth; paint(smooth); }, { mode: options.scrollMode || 'traverse', reducedMotion: isReducedMotion(env) })
    : null;

  paint(progress);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.progress !== undefined) progress = clamp01(Number(next.progress));
      paint(progress);
    },
    setProgress(p) { progress = clamp01(Number(p)); paint(progress); },
    pause() {},
    resume() { paint(progress); },
    getMetrics: () => ({ id: meta.id, engine: 'css-clip', progress, webglContexts: 0 }),
    destroy() {
      scrollCtrl?.destroy();
      target.style.clipPath = orig.clip;
      target.style.transform = orig.transform;
    }
  };
}
