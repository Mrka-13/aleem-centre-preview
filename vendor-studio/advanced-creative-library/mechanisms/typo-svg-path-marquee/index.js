/**
 * Mechanism 19 · Typo SVG Path Marquee
 * Smooth kinetic typography running along a wave Bézier curve, orbital seal or frame with pause button.
 * Clean-room MIT implementation.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'typo-svg-path-marquee',
  name: 'Typographie sur Trajectoire SVG',
  family: 'Typographie expérimentale',
  engine: 'svg',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Studio Freight Tickers', 'Magic UI Marquee (MIT)', 'Velvetyne Type'],
  description: 'Ruban typographique vectoriel suivant une courbe de Bézier sinusoïdale, un sceau orbital ou une arche, avec bouton pause accessible.',
  paramsSchema: {
    text: { type: 'string', label: 'Texte continu', default: 'DIRECTION ARTISTIQUE · SHADERS WEBGL2 · PHYSIQUE VERLET · RETENUE ÉDITORIALE · ' },
    shape: { type: 'range', label: 'Forme (0 onde / 1 orbite / 2 arche)', min: 0, max: 2, step: 1, default: 0 },
    speed: { type: 'range', label: 'Vitesse défilement', min: 0, max: 1.8, step: 0.05, default: 0.38 },
    color: { type: 'color', label: 'Couleur encre', default: '#f2efe9' },
    fontSize: { type: 'range', label: 'Corps (px)', min: 14, max: 46, step: 1, default: 26 }
  },
  variants: {
    'ribbon-curve': { label: 'Ribbon Curve', shape: 0, speed: 0.4, color: '#f2efe9', fontSize: 26 },
    'orbital-seal': { label: 'Orbital Seal', shape: 1, speed: 0.28, color: '#d4f238', fontSize: 18 },
    'arch-banner': { label: 'Arch Banner', shape: 2, speed: 0.34, color: '#e63b2e', fontSize: 28 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 5, estimatedKb: 2.5 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'static-centered-path', noWebgl: 'native-svg' }
};

let pathSeq = 0;
const PATHS = [
  { vb: '0 0 900 220', d: 'M -80,115 C 140,25 320,205 520,115 C 720,25 840,185 1020,115' },
  { vb: '0 0 320 320', d: 'M 160,160 m -108,0 a 108,108 0 1,1 216,0 a 108,108 0 1,1 -216,0' },
  { vb: '0 0 900 240', d: 'M 30,210 Q 450,-10 870,210' }
];

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const ns = 'http://www.w3.org/2000/svg';
  const pid = `wds-tpath-${++pathSeq}`;
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  const svg = doc.createElementNS(ns, 'svg');
  svg.style.cssText = 'width:100%;height:100%;display:block;overflow:visible;';
  const defs = doc.createElementNS(ns, 'defs');
  const path = doc.createElementNS(ns, 'path');
  path.id = pid;
  defs.appendChild(path);
  const textEl = doc.createElementNS(ns, 'text');
  textEl.setAttribute('font-weight', '600');
  textEl.setAttribute('letter-spacing', '0.1em');
  const textPath = doc.createElementNS(ns, 'textPath');
  textPath.setAttribute('href', `#${pid}`);
  textEl.appendChild(textPath);
  svg.append(defs, textEl);
  element.appendChild(svg);

  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Pause';
  btn.setAttribute('aria-label', 'Mettre en pause le texte en mouvement');
  btn.style.cssText = 'position:absolute;right:12px;bottom:12px;z-index:3;padding:4px 10px;font:600 11px ui-monospace,monospace;background:rgba(0,0,0,0.65);color:#faf8f4;border:1px solid rgba(255,255,255,0.28);cursor:pointer;';
  element.appendChild(btn);

  const sync = () => {
    const spec = PATHS[Math.max(0, Math.min(2, Number(cfg.shape)))];
    svg.setAttribute('viewBox', spec.vb);
    path.setAttribute('d', spec.d);
    textEl.setAttribute('fill', cfg.color);
    textEl.setAttribute('font-size', String(cfg.fontSize));
    const unit = String(cfg.text || 'STUDIO · ');
    textPath.textContent = (unit + ' ').repeat(4);
    svg.setAttribute('aria-label', unit.trim());
  };

  let offset = 0, progressShift = 0, paused = false, rafId = 0, destroyed = false;
  const paint = () => {
    const val = -((offset + progressShift) % 38);
    textPath.setAttribute('startOffset', `${val.toFixed(2)}%`);
  };
  const loop = () => {
    rafId = 0;
    if (destroyed || paused || isReducedMotion(env)) return;
    offset = (offset + Number(cfg.speed) * 0.14) % 38;
    paint();
    rafId = requestAnimationFrame(loop);
  };

  btn.addEventListener('click', () => {
    paused = !paused;
    btn.textContent = paused ? 'Lire' : 'Pause';
    if (!paused && !isReducedMotion(env) && !rafId) rafId = requestAnimationFrame(loop);
  });

  sync();
  paint();
  if (!isReducedMotion(env)) rafId = requestAnimationFrame(loop);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      sync();
      paint();
    },
    setProgress(p) { progressShift = (Number(p) || 0) * 32; paint(); },
    pause() { paused = true; btn.textContent = 'Lire'; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; btn.textContent = 'Pause'; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); },
    getMetrics: () => ({ id: meta.id, engine: 'svg', offset: Math.round(offset), webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      svg.remove();
      btn.remove();
      element.style.position = prevPos;
    }
  };
}
