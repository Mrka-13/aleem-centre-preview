/**
 * Mechanism 30 · Transition Continuous Scene / View Transitions Controller
 * Orchestrates smooth intra-page state swaps & cross-page link curtains using View Transitions API with deterministic fallback.
 * Clean-room MIT implementation.
 */
import { runViewTransition } from '../../engines/flip-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'transition-seamless-scene',
  name: 'Transition Continue de Scène',
  family: 'Composition et interaction',
  engine: 'view-transitions',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Codrops Seam Transitions (MIT)', 'View Transitions API', 'Cereal Magazine'],
  description: 'Transition chorégraphiée entre états ou documents combinant View Transitions API natif et rideau d’encre sobre avec repli instantané.',
  paramsSchema: {
    curtainColor: { type: 'color', label: 'Couleur rideau', default: '#141413' },
    durationMs: { type: 'range', label: 'Durée (ms)', min: 180, max: 900, step: 20, default: 460 },
    mode: { type: 'range', label: 'Style (0 rideau / 1 fondu natif)', min: 0, max: 1, step: 1, default: 0 }
  },
  variants: {
    'ink-curtain-wipe': { label: 'Ink Curtain Wipe', curtainColor: '#141413', durationMs: 460, mode: 0 },
    'cross-dissolve': { label: 'Native Cross-Dissolve', curtainColor: '#f2efe9', durationMs: 360, mode: 1 },
    'vermilion-flash': { label: 'Editorial Vermilion Wipe', curtainColor: '#9e4733', durationMs: 420, mode: 0 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'instant-swap', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  const curtain = doc.createElement('div');
  curtain.setAttribute('aria-hidden', 'true');
  curtain.style.cssText = 'position:absolute;inset:0;pointer-events:none;z-index:20;transform:scaleY(0);transform-origin:bottom center;';
  element.appendChild(curtain);
  created.push(curtain);

  const transition = async (mutate) => {
    const reduced = isReducedMotion(env);
    if (reduced || Number(cfg.mode) === 1 || typeof curtain.animate !== 'function') {
      return runViewTransition(mutate, { doc, reducedMotion: reduced });
    }
    const half = Math.max(90, Number(cfg.durationMs) * 0.5);
    curtain.style.background = cfg.curtainColor;
    curtain.style.transformOrigin = 'bottom center';
    await curtain.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: half, easing: 'cubic-bezier(0.7,0,0.3,1)', fill: 'forwards' }).finished;
    await mutate();
    curtain.style.transformOrigin = 'top center';
    await curtain.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: half, easing: 'cubic-bezier(0.16,1,0.3,1)', fill: 'forwards' }).finished;
    return { usedNative: false, curtain: true };
  };

  let sceneIdx = 0;
  let demoBox = null;
  if (!options.bindLinks && !element.querySelector('[data-scene-trigger]')) {
    demoBox = doc.createElement('div');
    demoBox.style.cssText = 'height:100%;min-height:220px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:14px;padding:24px;';
    const scenes = [
      ['#f2efe9', '#181816', 'CHAPITRE I · SILENCE'],
      ['#181816', '#f2efe9', 'CHAPITRE II · MATIÈRE'],
      ['#ebe3d5', '#3d2a20', 'CHAPITRE III · LUMIÈRE']
    ];
    const lbl = doc.createElement('strong');
    lbl.style.cssText = 'font:400 28px/1.1 Georgia,serif;';
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Déclencher la transition →';
    btn.style.cssText = 'padding:10px 18px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;font:600 12px ui-monospace,monospace;';
    const apply = () => {
      const [bg, fg, text] = scenes[sceneIdx % scenes.length];
      demoBox.style.background = bg;
      demoBox.style.color = fg;
      lbl.textContent = text;
    };
    btn.addEventListener('click', () => transition(() => { sceneIdx = (sceneIdx + 1) % scenes.length; apply(); }));
    demoBox.append(lbl, btn);
    element.prepend(demoBox);
    created.push(demoBox);
    apply();
  }

  const linkHandler = (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || !options.bindLinks) return;
    if (a.target === '_blank' || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const href = a.getAttribute('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:')) return;
    e.preventDefault();
    curtain.style.position = 'fixed';
    transition(() => { doc.defaultView.location.href = href; });
  };
  if (options.bindLinks) element.addEventListener('click', linkHandler);

  return {
    transition,
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
    },
    setProgress(p) {
      const v = Math.max(0, Math.min(1, Number(p) || 0));
      curtain.style.background = cfg.curtainColor;
      curtain.style.transform = `scaleY(${Math.sin(v * Math.PI).toFixed(3)})`;
    },
    pause() {},
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'view-transitions', sceneIdx, webglContexts: 0 }),
    destroy() {
      if (options.bindLinks) element.removeEventListener('click', linkHandler);
      created.forEach((n) => n.remove());
      element.style.position = prevPos;
    }
  };
}
