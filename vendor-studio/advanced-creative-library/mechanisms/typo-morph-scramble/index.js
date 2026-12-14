/**
 * Mechanism 18 · Typo Optical Morph & Archival Cipher Decode
 * Dual-mode transformer: smooth blur cross-morph (inspired by Magic UI MIT concept)
 * + deterministic monospace cipher decode / split-flap reveal.
 * Clean-room MIT implementation.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'typo-morph-scramble',
  name: 'Morphing & Décodage Typographique',
  family: 'Typographie expérimentale',
  engine: 'dom-typography',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0 (optical blur cross-fade concept inspired by Magic UI MIT)',
  inspiration: ['Magic UI Morphing Text (MIT)', 'Darkroom Engineering', 'Resend / Supabase Cipher'],
  description: 'Transformation de titres entre plusieurs termes par fondu optique défocusé ou décodage déterministe par glyphes techniques.',
  paramsSchema: {
    words: { type: 'string', label: 'Mots (virgules)', default: 'ARCHITECTURE, PHOTONIQUE, PRÉCISION, SILENCE' },
    mode: { type: 'range', label: 'Mode (0 décodage / 1 morph optique)', min: 0, max: 1, step: 1, default: 0 },
    intervalMs: { type: 'range', label: 'Cycle (ms)', min: 1400, max: 6000, step: 200, default: 2800 },
    glyphs: { type: 'string', label: 'Jeu de glyphes', default: '01/∆□◇#:+×ABCDEFGHIJKLMNOPQRSTUVWXYZ' }
  },
  variants: {
    'archival-cipher': { label: 'Archival Cipher Decode', mode: 0, intervalMs: 2600, glyphs: '01/:+×ABCDEF0123456789' },
    'optical-liquid-morph': { label: 'Optical Liquid Morph', mode: 1, intervalMs: 2800 },
    'split-flap-index': { label: 'Split-Flap Index', mode: 0, intervalMs: 2200, glyphs: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 3, estimatedKb: 2.5 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'click-instant-cycle', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const origText = element.textContent;
  const origAria = element.getAttribute('aria-label');
  const getWords = () => {
    const arr = String(cfg.words).split(',').map((s) => s.trim()).filter(Boolean);
    return arr.length >= 2 ? arr : [origText || 'SIGNAL', 'MATIÈRE'];
  };
  let index = 0, timer = 0, rafId = 0, paused = false, destroyed = false;

  const setStatic = (i) => {
    const list = getWords();
    const w = list[i % list.length];
    element.style.filter = '';
    element.style.opacity = '1';
    element.textContent = w;
    element.setAttribute('aria-label', w);
  };

  const transitionTo = (nextIdx) => {
    cancelAnimationFrame(rafId);
    const list = getWords();
    const target = list[nextIdx % list.length];
    index = nextIdx % list.length;
    element.setAttribute('aria-label', target);
    if (isReducedMotion(env)) { setStatic(index); return; }

    const start = performance.now();
    const dur = 560;
    const prev = element.textContent || list[0];
    const pool = String(cfg.glyphs || '01ABCDEF');

    const step = (now) => {
      if (destroyed) return;
      const t = Math.min(1, (now - start) / dur);
      if (Number(cfg.mode) === 1) {
        const half = t < 0.5 ? t * 2 : (1 - t) * 2;
        element.textContent = t < 0.5 ? prev : target;
        element.style.filter = `blur(${(half * 7).toFixed(2)}px)`;
        element.style.opacity = (1 - half * 0.65).toFixed(2);
      } else {
        const lockCount = Math.floor(t * target.length);
        let out = '';
        for (let i = 0; i < target.length; i++) {
          if (i < lockCount || target[i] === ' ') out += target[i];
          else out += pool[(i * 7 + Math.floor(now / 32)) % pool.length];
        }
        element.textContent = out;
      }
      if (t < 1) rafId = requestAnimationFrame(step);
      else setStatic(index);
    };
    rafId = requestAnimationFrame(step);
  };

  const arm = () => {
    clearInterval(timer);
    if (!paused && !isReducedMotion(env)) {
      timer = setInterval(() => { if (!destroyed && !paused) transitionTo(index + 1); }, Math.max(800, Number(cfg.intervalMs)));
    }
  };

  const onClick = () => transitionTo(index + 1);
  element.addEventListener('click', onClick);
  setStatic(0);
  arm();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      transitionTo(index);
      arm();
    },
    setProgress(p) {
      const list = getWords();
      const idx = Math.min(list.length - 1, Math.floor((Number(p) || 0) * list.length));
      setStatic(idx);
    },
    pause() { paused = true; clearInterval(timer); cancelAnimationFrame(rafId); },
    resume() { paused = false; arm(); },
    getMetrics: () => ({ id: meta.id, engine: 'dom-typography', activeIndex: index, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      clearInterval(timer);
      cancelAnimationFrame(rafId);
      element.removeEventListener('click', onClick);
      element.style.filter = '';
      element.style.opacity = '';
      element.textContent = origText;
      if (origAria === null) element.removeAttribute('aria-label');
      else element.setAttribute('aria-label', origAria);
    }
  };
}
