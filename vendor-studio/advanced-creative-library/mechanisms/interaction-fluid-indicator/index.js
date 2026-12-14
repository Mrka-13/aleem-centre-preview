/**
 * Mechanism 27 · Interaction Fluid Indicator (useFluidHover Pattern)
 * Single gliding highlight pill / hairline underline shared across navigation items or tabs
 * ("1 element, 1 transform, zero hover flicker across gaps").
 * Calibrated directly on Fluid Functionalism's 3-tier motion timing (MIT, @micka_design).
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'interaction-fluid-indicator',
  name: 'Indicateur Fluide Glissant',
  family: 'Composition et interaction',
  engine: 'dom-transform',
  license: 'MIT',
  provenance: 'Clean-room ES2022 module inspired by Fluid Functionalism (MIT, fluidfunctionalism.com)',
  inspiration: ['Fluid Functionalism useFluidHover (MIT)', 'Linear Tabs', 'Emil Kowalski'],
  description: 'Curseur partagé unique (pilule verre ou filet souligné) glissant sans clignotement entre éléments de navigation, onglets ou listes.',
  paramsSchema: {
    selector: { type: 'string', label: 'Sélecteur items', default: '[data-fluid-item], a, button' },
    styleMode: { type: 'range', label: 'Style (0 pilule / 1 filet bas)', min: 0, max: 1, step: 1, default: 0 },
    accentColor: { type: 'color', label: 'Teinte indicateur', default: '#c8a97e' },
    durationMs: { type: 'range', label: 'Durée glisse (ms)', min: 60, max: 320, step: 10, default: 160 }
  },
  variants: {
    'glass-nav-pill': { label: 'Glass Nav Pill', styleMode: 0, accentColor: '#c8a97e', durationMs: 160 },
    'editorial-underline': { label: 'Editorial Underline Draw', styleMode: 1, accentColor: '#181816', durationMs: 180 },
    'fast-fluid-hover': { label: 'Fast Fluid Hover (80ms)', styleMode: 0, accentColor: '#7bf1a8', durationMs: 80 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'opacity-fade-only', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  let items = [...element.querySelectorAll(cfg.selector)];
  if (!items.length) {
    const nav = doc.createElement('div');
    nav.style.cssText = 'display:inline-flex;gap:6px;padding:6px;border:1px solid rgba(255,255,255,0.16);position:relative;';
    ['Aperçu', 'Matières', 'Chronologie', 'Licences'].forEach((label, i) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.dataset.fluidItem = '';
      if (i === 0) b.dataset.active = 'true';
      b.textContent = label;
      b.style.cssText = 'position:relative;z-index:1;background:transparent;border:0;color:inherit;padding:8px 14px;cursor:pointer;font:500 13px system-ui,sans-serif;';
      nav.appendChild(b);
    });
    element.appendChild(nav);
    created.push(nav);
    items = [...nav.querySelectorAll('[data-fluid-item]')];
  }

  const host = items[0].parentElement || element;
  const hostPrevPos = host.style.position;
  if (!hostPrevPos) host.style.position = 'relative';

  const pill = doc.createElement('span');
  pill.setAttribute('aria-hidden', 'true');
  pill.className = 'wds-fluid-pill';
  pill.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;z-index:0;opacity:0;transform-origin:top left;';
  host.prepend(pill);

  let activeEl = items.find((i) => i.dataset.active === 'true' || i.getAttribute('aria-current') === 'page' || i.getAttribute('aria-selected') === 'true') || items[0];

  const moveTo = (target, instant = false) => {
    if (!target) { pill.style.opacity = '0'; return; }
    const hr = host.getBoundingClientRect();
    const tr = target.getBoundingClientRect();
    const x = tr.left - hr.left;
    const y = tr.top - hr.top;
    const w = Math.max(4, tr.width);
    const h = Math.max(2, tr.height);
    const reduced = isReducedMotion(env);
    pill.style.transition = (instant || reduced)
      ? 'opacity 100ms ease'
      : `transform ${Number(cfg.durationMs)}ms cubic-bezier(0.2, 0.85, 0.25, 1), width ${Number(cfg.durationMs)}ms cubic-bezier(0.2, 0.85, 0.25, 1), opacity 100ms ease`;
    if (Number(cfg.styleMode) === 1) {
      pill.style.height = '2px';
      pill.style.width = `${w.toFixed(1)}px`;
      pill.style.borderRadius = '0';
      pill.style.background = cfg.accentColor;
      pill.style.transform = `translate3d(${x.toFixed(1)}px, ${(y + h - 2).toFixed(1)}px, 0)`;
    } else {
      pill.style.height = `${h.toFixed(1)}px`;
      pill.style.width = `${w.toFixed(1)}px`;
      pill.style.borderRadius = '6px';
      pill.style.background = cfg.accentColor + '29';
      pill.style.boxShadow = `inset 0 0 0 1px ${cfg.accentColor}66`;
      pill.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
    pill.style.opacity = '1';
  };

  const listeners = [];
  items.forEach((it) => {
    const enter = () => moveTo(it);
    const focus = () => moveTo(it);
    const click = () => {
      items.forEach((x) => delete x.dataset.active);
      it.dataset.active = 'true';
      activeEl = it;
      moveTo(it);
    };
    it.addEventListener('pointerenter', enter, { passive: true });
    it.addEventListener('focus', focus);
    it.addEventListener('click', click);
    listeners.push([it, 'pointerenter', enter], [it, 'focus', focus], [it, 'click', click]);
  });
  const onLeave = () => moveTo(activeEl);
  host.addEventListener('pointerleave', onLeave, { passive: true });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => moveTo(activeEl, true)) : null;
  ro?.observe(host);
  moveTo(activeEl, true);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      moveTo(activeEl, true);
    },
    setProgress(p) {
      const idx = Math.min(items.length - 1, Math.floor((Number(p) || 0) * items.length));
      moveTo(items[idx]);
    },
    pause() {},
    resume() { moveTo(activeEl, true); },
    getMetrics: () => ({ id: meta.id, engine: 'dom-transform', items: items.length, webglContexts: 0 }),
    destroy() {
      ro?.disconnect();
      host.removeEventListener('pointerleave', onLeave);
      listeners.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn));
      pill.remove();
      created.forEach((n) => n.remove());
      host.style.position = hostPrevPos;
      element.style.position = prevPos;
    }
  };
}
