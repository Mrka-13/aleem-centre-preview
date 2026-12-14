/**
 * Mechanism 29 · Interaction Spotlight Proximity Border (0 WebGL)
 * Smooth CSS-variable radial light & crisp rim glow tracking pointer across bento / spec cards.
 * Clean-room MIT implementation inspired by Linear, Vercel & Supabase.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'interaction-spotlight-border',
  name: 'Bordure & Halo Proximité CSS',
  family: 'Composition et interaction',
  engine: 'css-vars',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Linear Bento Borders', 'Vercel Hairline Grids', 'Supabase Cards'],
  description: 'Éclairage radial directionnel sur les cellules d’une grille via variables CSS (--mx, --my), coût GPU minimal et zéro contexte WebGL.',
  paramsSchema: {
    selector: { type: 'string', label: 'Sélecteur cellules', default: '[data-spot-card]' },
    color: { type: 'color', label: 'Couleur halo', default: '#7bf1a8' },
    radius: { type: 'range', label: 'Rayon halo (px)', min: 100, max: 520, step: 15, default: 280 },
    alpha: { type: 'range', label: 'Opacité surface', min: 0.04, max: 0.34, step: 0.02, default: 0.14 }
  },
  variants: {
    'obsidian-bento': { label: 'Obsidian Bento Glow', color: '#7bf1a8', radius: 280, alpha: 0.14 },
    'warm-brass-rim': { label: 'Warm Brass Rim', color: '#c8a97e', radius: 320, alpha: 0.16 },
    'architectural-hairline': { label: 'Subtle Architectural Hairline', color: '#faf8f4', radius: 240, alpha: 0.09 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 16, estimatedKb: 1.9 },
  compatibility: { desktop: true, tablet: true, mobile: 'clean-hairline', touch: false, keyboard: true, reducedMotion: 'static-border', noWebgl: 'native-css' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];

  let cards = [...element.querySelectorAll(cfg.selector)];
  if (!cards.length) {
    const grid = doc.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;padding:24px;';
    [
      ['0.42 ns', 'Latence optique'],
      ['128 ch', 'Multiplexage WDM'],
      ['3.1 W', 'Enveloppe thermique'],
      ['0,42 ns', 'Latence mesurée']
    ].forEach(([val, lbl]) => {
      const c = doc.createElement('div');
      c.dataset.spotCard = '';
      c.style.cssText = 'padding:22px;border:1px solid rgba(255,255,255,0.12);background:#0c1012;color:#e6eef0;position:relative;overflow:hidden;';
      c.innerHTML = `<div style="font:600 28px/1 ui-monospace,monospace;">${val}</div><div style="font:400 12px system-ui,sans-serif;opacity:0.7;margin-top:8px;">${lbl}</div>`;
      grid.appendChild(c);
    });
    element.appendChild(grid);
    created.push(grid);
    cards = [...grid.querySelectorAll('[data-spot-card]')];
  }

  const origs = cards.map((c) => c.style.backgroundImage);
  const hexAlpha = (hex, a) => {
    const m = String(hex).match(/^#?([0-9a-f]{6})$/i);
    if (!m) return `rgba(123,241,168,${a})`;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  };

  const paintAt = (cx, cy) => {
    const fill = hexAlpha(cfg.color, Number(cfg.alpha));
    const rad = Number(cfg.radius);
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const x = cx - r.left;
      const y = cy - r.top;
      c.style.setProperty('--mx', `${x.toFixed(1)}px`);
      c.style.setProperty('--my', `${y.toFixed(1)}px`);
      c.style.backgroundImage = `radial-gradient(${rad}px circle at ${x.toFixed(1)}px ${y.toFixed(1)}px, ${fill}, transparent 72%)`;
    }
  };

  const onMove = (e) => {
    if (isReducedMotion(env) || e.pointerType === 'touch') return;
    paintAt(e.clientX, e.clientY);
  };
  const onLeave = () => {
    cards.forEach((c, i) => { c.style.backgroundImage = origs[i]; });
  };

  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
    },
    setProgress(p) {
      if (isReducedMotion(env)) return;
      const r = element.getBoundingClientRect();
      paintAt(r.left + r.width * (Number(p) || 0.5), r.top + r.height * 0.5);
    },
    pause() { onLeave(); },
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'css-vars', cards: cards.length, webglContexts: 0 }),
    destroy() {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      cards.forEach((c, i) => { c.style.backgroundImage = origs[i]; });
      created.forEach((n) => n.remove());
    }
  };
}
