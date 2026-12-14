/**
 * Mechanism 26 · Layout FLIP Morph Grid
 * Smoothly morphs items between architectural index list, balanced grid & filtered views using FLIP.
 * Clean-room MIT implementation (zero GSAP Flip visual-builder restriction).
 */
import { captureRects, playFlip } from '../../engines/flip-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'layout-flip-morph-grid',
  name: 'Grille Morphing FLIP',
  family: 'Composition et interaction',
  engine: 'dom-flip',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Herzog & de Meuron Archive', 'BIG Project Grid', 'Motion Layout / GSAP Flip (clean-room)'],
  description: 'Métamorphose fluide sans recalcul saccadé entre vue index éditorial, grille photographique et filtrage par catégorie via calcul FLIP GPU.',
  paramsSchema: {
    mode: { type: 'range', label: 'Vue (0 grille / 1 index liste)', min: 0, max: 1, step: 1, default: 0 },
    duration: { type: 'range', label: 'Durée (ms)', min: 220, max: 960, step: 20, default: 540 },
    stagger: { type: 'range', label: 'Stagger (ms)', min: 0, max: 60, step: 4, default: 22 }
  },
  variants: {
    'index-to-gallery': { label: 'Index-to-Gallery', mode: 0, duration: 540, stagger: 22 },
    'archival-list': { label: 'Archival List', mode: 1, duration: 480, stagger: 16 },
    'snappy-filter': { label: 'Snappy Filter Morph', mode: 0, duration: 340, stagger: 10 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 20, estimatedKb: 2.7 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'instant-reflow', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];

  let container = element.querySelector('[data-flip-grid]');
  let toggleBtns = [...element.querySelectorAll('[data-flip-mode]')];
  let filterBtns = [...element.querySelectorAll('[data-flip-filter]')];
  if (!container) {
    const bar = doc.createElement('div');
    bar.style.cssText = 'display:flex;gap:8px;padding:16px 20px 8px;flex-wrap:wrap;';
    bar.innerHTML = `<button type="button" data-flip-mode="grid" style="padding:6px 12px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;font:600 11px ui-monospace,monospace;">GRILLE</button><button type="button" data-flip-mode="list" style="padding:6px 12px;border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;font:600 11px ui-monospace,monospace;">INDEX</button>`;
    container = doc.createElement('div');
    container.dataset.flipGrid = '';
    container.style.cssText = 'display:grid;gap:12px;padding:12px 20px 20px;';
    const works = [
      ['Bâle', 'Pavillon Calcaire', '2026', 'culture'],
      ['Drôme', 'Maison des Vents', '2025', 'habitat'],
      ['Lyon', 'Tour Basalte', '2025', 'public'],
      ['Annecy', 'Bibliothèque Nord', '2024', 'culture'],
      ['Vercors', 'Thermes de Craie', '2024', 'public'],
      ['Sète', 'Atelier du Port', '2023', 'habitat']
    ];
    container.innerHTML = works.map(([n, t, y, cat]) => `<article data-flip-item data-cat="${cat}" style="border:1px solid rgba(128,128,128,0.35);padding:14px;display:flex;justify-content:space-between;align-items:end;gap:12px;background:rgba(128,128,128,0.08);"><div><div style="font:600 10px ui-monospace,monospace;opacity:0.65;">${n} · ${cat.toUpperCase()}</div><div style="font:500 17px Georgia,serif;margin-top:4px;">${t}</div></div><span style="font:500 12px ui-monospace,monospace;opacity:0.7;">${y}</span></article>`).join('');
    element.append(bar, container);
    created.push(bar, container);
    toggleBtns = [...bar.querySelectorAll('[data-flip-mode]')];
  }

  let mode = Number(cfg.mode) === 1 ? 'list' : 'grid';
  let activeFilter = 'all';
  let activeAnims = [];

  const getItems = () => [...container.querySelectorAll('[data-flip-item]')];
  const applyLayout = (animate = true) => {
    const items = getItems();
    const visibleBefore = items.filter((el) => !el.hidden);
    const rects = animate ? captureRects(visibleBefore) : null;
    container.dataset.layoutMode = mode;
    if (!options.customGridCss) {
      container.style.display = 'grid';
      container.style.gridTemplateColumns = mode === 'list' ? '1fr' : 'repeat(auto-fill, minmax(175px, 1fr))';
    }
    items.forEach((el) => {
      const match = activeFilter === 'all' || (el.dataset.cat || '').toLowerCase() === activeFilter;
      el.hidden = !match;
    });
    toggleBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.flipMode === mode)));
    filterBtns.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.flipFilter || 'all').toLowerCase() === activeFilter)));
    if (animate && rects) {
      activeAnims.forEach((a) => a.cancel?.());
      activeAnims = playFlip(getItems().filter((el) => !el.hidden), rects, {
        duration: Number(cfg.duration),
        stagger: Number(cfg.stagger),
        reducedMotion: isReducedMotion(env)
      });
    }
  };

  const listeners = [];
  toggleBtns.forEach((b) => {
    const fn = () => { mode = b.dataset.flipMode === 'list' ? 'list' : 'grid'; applyLayout(true); };
    b.addEventListener('click', fn);
    listeners.push([b, fn]);
  });
  filterBtns.forEach((b) => {
    const fn = () => { activeFilter = (b.dataset.flipFilter || 'all').toLowerCase(); applyLayout(true); };
    b.addEventListener('click', fn);
    listeners.push([b, fn]);
  });

  applyLayout(false);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.mode !== undefined || next.variant) mode = Number(cfg.mode) === 1 ? 'list' : 'grid';
      applyLayout(true);
    },
    setProgress(p) { const nm = (Number(p) || 0) >= 0.5 ? 'list' : 'grid'; if (nm !== mode) { mode = nm; applyLayout(true); } },
    setMode(m) { mode = m === 'list' ? 'list' : 'grid'; applyLayout(true); },
    setFilter(f) { activeFilter = String(f || 'all').toLowerCase(); applyLayout(true); },
    pause() {},
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'dom-flip', mode, filter: activeFilter, visible: getItems().filter((i) => !i.hidden).length, webglContexts: 0 }),
    destroy() {
      activeAnims.forEach((a) => a.cancel?.());
      listeners.forEach(([b, fn]) => b.removeEventListener('click', fn));
      created.forEach((n) => n.remove());
    }
  };
}
