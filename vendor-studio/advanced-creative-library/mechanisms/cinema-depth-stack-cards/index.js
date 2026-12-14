/**
 * Mechanism 25 · Cinema Depth Stack Cards
 * Stacked editorial chapter slabs receding smoothly in scale, vertical offset & tone as progress advances.
 * Clean-room MIT implementation.
 */
import { clamp01 } from '../../engines/scroll-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'cinema-depth-stack-cards',
  name: 'Empilement Spatial en Profondeur',
  family: 'Narration cinématographique',
  engine: 'dom-transform',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Studio Freight Stacking Dossiers', 'Polestar Feature Slabs', 'Design Museum'],
  description: 'Dossiers superposés qui reculent en échelle et luminosité au fur et à mesure que le plan suivant vient s’ancrer au premier plan.',
  paramsSchema: {
    progress: { type: 'range', label: 'Empilement', min: 0, max: 1, step: 0.01, default: 0.45 },
    scaleStep: { type: 'range', label: 'Réduction par plan', min: 0.02, max: 0.12, step: 0.01, default: 0.06 },
    offsetY: { type: 'range', label: 'Décalage vertical (px)', min: 8, max: 40, step: 2, default: 18 }
  },
  variants: {
    'monolith-slabs': { label: 'Monolith Slabs', scaleStep: 0.06, offsetY: 18 },
    'editorial-dossier': { label: 'Editorial Dossier Stack', scaleStep: 0.04, offsetY: 26 },
    'dramatic-recede': { label: 'Dramatic Recede', scaleStep: 0.1, offsetY: 14 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 8, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'clean-active-slab', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prev = { pos: element.style.position, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';
  element.style.overflow = 'hidden';

  let cards = [...element.querySelectorAll('[data-stack-card]')];
  if (!cards.length) {
    const specs = [
      ['CHÂSSIS', 'Aluminium anodisé usiné CNC', '#e7e5df', '#141414'],
      ['CONVERSION', 'Préamplis discrets 32-bit float', '#222426', '#f2efe9'],
      ['MATRICE', 'Routing tactile zéro latence', '#ff5a36', '#111111'],
      ['AUTONOMIE', '18 heures d’enregistrement terrain', '#121315', '#f2efe9']
    ];
    cards = specs.map(([k, t, bg, fg]) => {
      const c = doc.createElement('article');
      c.dataset.stackCard = '';
      c.style.cssText = `position:absolute;left:8%;right:8%;top:18%;height:64%;background:${bg};color:${fg};padding:28px;border:1px solid rgba(0,0,0,0.2);display:flex;flex-direction:column;justify-content:space-between;transform-origin:top center;will-change:transform,filter;box-shadow:0 20px 50px rgba(0,0,0,0.22);`;
      c.innerHTML = `<span style="font:700 11px ui-monospace,monospace;letter-spacing:0.14em;">${k}</span><strong style="font:600 28px/1.1 system-ui,sans-serif;">${t}</strong>`;
      element.appendChild(c);
      created.push(c);
      return c;
    });
  }
  const origs = cards.map((c) => ({ t: c.style.transform, f: c.style.filter, o: c.style.opacity }));
  let progress = clamp01(Number(cfg.progress) || 0);

  const paint = () => {
    const n = Math.max(1, cards.length - 1);
    const cur = progress * n;
    const reduced = isReducedMotion(env);
    cards.forEach((c, i) => {
      c.style.zIndex = String(i + 1);
      if (reduced) {
        const active = Math.round(cur) === i;
        c.style.transform = 'none';
        c.style.opacity = active ? '1' : '0';
        c.style.filter = '';
        return;
      }
      if (i === 0) {
        const depth = cur;
        c.style.transform = `translate3d(0, ${(-depth * Number(cfg.offsetY)).toFixed(1)}px, 0) scale(${(1 - depth * Number(cfg.scaleStep)).toFixed(3)})`;
        c.style.filter = `brightness(${Math.max(0.55, 1 - depth * 0.14).toFixed(2)})`;
        c.style.opacity = '1';
      } else {
        const enter = clamp01(cur - (i - 1));
        const depth = Math.max(0, cur - i);
        const y = (1 - enter) * 125 - depth * (Number(cfg.offsetY) * 0.35);
        const s = 1 - depth * Number(cfg.scaleStep);
        c.style.transform = `translate3d(0, ${y.toFixed(1)}%, 0) scale(${s.toFixed(3)})`;
        c.style.filter = `brightness(${Math.max(0.55, 1 - depth * 0.14).toFixed(2)})`;
        c.style.opacity = enter > 0.01 ? '1' : '0';
      }
    });
  };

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
    getMetrics: () => ({ id: meta.id, engine: 'dom-transform', cards: cards.length, progress, webglContexts: 0 }),
    destroy() {
      cards.forEach((c, i) => { c.style.transform = origs[i].t; c.style.filter = origs[i].f; c.style.opacity = origs[i].o; });
      created.forEach((n) => n.remove());
      element.style.position = prev.pos;
      element.style.overflow = prev.over;
    }
  };
}
