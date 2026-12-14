/**
 * Mechanism 20 · Typo Knockout Media Portal Mask
 * Monumental display monogram / headline acting as an SVG knockout portal expanding cleanly on scroll.
 * Clean-room MIT implementation.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'typo-knockout-media-mask',
  name: 'Portail Typographique Découpé',
  family: 'Typographie expérimentale',
  engine: 'svg-mask',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['A24 Title Pullbacks', 'Studio Freight', 'Schick Toikka'],
  description: 'Titre monumental perforant un masque SVG opaque pour révéler une scène ou photographie dessous, puis s’élargissant en plein écran au scroll.',
  paramsSchema: {
    word: { type: 'string', label: 'Mot portail', default: 'MONOLITHE' },
    maskColor: { type: 'color', label: 'Couleur du masque', default: '#f2efe9' },
    bgAccent: { type: 'color', label: 'Teinte de scène', default: '#9e4733' },
    progress: { type: 'range', label: 'Ouverture portail', min: 0, max: 1, step: 0.01, default: 0.12 }
  },
  variants: {
    'portal-monogram': { label: 'Portal Monogram', word: 'MONOLITHE', maskColor: '#f2efe9', bgAccent: '#9e4733', progress: 0.1 },
    'cinema-pullback': { label: 'Cinema Pullback', word: 'VÉSPER', maskColor: '#090a0d', bgAccent: '#c8a97e', progress: 0.08 },
    'editorial-cutout': { label: 'Editorial Cutout', word: 'ÉDITION', maskColor: '#111210', bgAccent: '#7bf1a8', progress: 0.15 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 5, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted-scale', touch: true, keyboard: true, reducedMotion: 'readable-framed-cutout', noWebgl: 'native-svg' }
};

let maskSeq = 0;

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const ns = 'http://www.w3.org/2000/svg';
  const mid = `wds-kmask-${++maskSeq}`;
  const prev = { pos: element.style.position, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';
  element.style.overflow = 'hidden';

  const bg = doc.createElement('div');
  bg.setAttribute('aria-hidden', 'true');
  bg.style.cssText = 'position:absolute;inset:0;z-index:0;';
  const svg = doc.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 1000 420');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  svg.setAttribute('role', 'img');
  svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none;';
  svg.innerHTML = `<defs><mask id="${mid}"><rect width="1000" height="420" fill="white"/><text x="500" y="242" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="146" letter-spacing="6" fill="black"></text></mask></defs><rect class="wds-km-fill" width="1000" height="420" mask="url(#${mid})"/>`;
  element.prepend(bg);
  element.appendChild(svg);

  const textNode = svg.querySelector('text');
  const rectNode = svg.querySelector('.wds-km-fill');
  let progress = Number(cfg.progress) || 0;

  const paint = () => {
    const word = String(cfg.word || 'STUDIO');
    textNode.textContent = word;
    textNode.setAttribute('font-size', String(Math.max(76, Math.min(180, Math.floor(880 / Math.max(3, word.length * 0.72))))));
    rectNode.setAttribute('fill', cfg.maskColor);
    svg.setAttribute('aria-label', word);
    bg.style.background = `radial-gradient(circle at 50% 42%, ${cfg.bgAccent}, #141413 78%)`;
    const reduced = isReducedMotion(env);
    const scale = reduced ? 1 : 1 + Math.pow(progress, 2.2) * 14;
    svg.style.transform = `scale(${scale.toFixed(3)})`;
    svg.style.opacity = reduced ? '1' : String(Math.max(0, 1 - Math.max(0, (progress - 0.72) / 0.28)).toFixed(3));
  };

  paint();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.progress !== undefined) progress = Math.max(0, Math.min(1, Number(next.progress)));
      paint();
    },
    setProgress(p) { progress = Math.max(0, Math.min(1, Number(p) || 0)); paint(); },
    pause() {},
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'svg-mask', progress, webglContexts: 0 }),
    destroy() {
      bg.remove();
      svg.remove();
      element.style.position = prev.pos;
      element.style.overflow = prev.over;
    }
  };
}
