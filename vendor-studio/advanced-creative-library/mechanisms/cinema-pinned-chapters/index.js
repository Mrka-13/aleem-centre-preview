/**
 * Mechanism 21 · Cinema Pinned Scrollytelling Chapters
 * Multi-beat sticky narrative stage synchronizing active reading chapter, progress rail & smooth panel morph.
 * Clean-room MIT implementation inspired by The Pudding, Apple & Audemars Piguet.
 */
import { observeScrollProgress } from '../../engines/scroll-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'cinema-pinned-chapters',
  name: 'Chapitres Épinglés Scrollytelling',
  family: 'Narration cinématographique',
  engine: 'dom-scroll',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['The Pudding Visual Essays', 'Audemars Piguet Calibers', 'Apple Feature Chapters'],
  description: 'Scène narrative épinglée synchronisant chapitres éditoriaux, barre de progression et visuels correspondants via scroll natif ou clavier.',
  paramsSchema: {
    activeIndex: { type: 'range', label: 'Chapitre actif', min: 0, max: 3, step: 1, default: 0 },
    accentColor: { type: 'color', label: 'Accent repère', default: '#c8a97e' }
  },
  variants: {
    'editorial-folio': { label: 'Editorial Folio Chapters', accentColor: '#c8a97e' },
    'technical-dissection': { label: 'Technical Dissection', accentColor: '#7bf1a8' },
    'chronicle-timeline': { label: 'Chronicle Timeline', accentColor: '#e63b2e' }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 16, estimatedKb: 2.7 },
  compatibility: { desktop: true, tablet: true, mobile: 'tabbed-compact', touch: true, keyboard: true, reducedMotion: 'instant-chapter-swap', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];

  let triggers = [...element.querySelectorAll('[data-chapter-step]')];
  let visuals = [...element.querySelectorAll('[data-chapter-visual]')];
  if (!triggers.length) {
    const wrap = doc.createElement('div');
    wrap.style.cssText = 'display:grid;grid-template-columns:1fr 1.15fr;gap:24px;height:100%;padding:24px;align-items:center;';
    const list = doc.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:10px;';
    const stage = doc.createElement('div');
    stage.style.cssText = 'position:relative;min-height:240px;height:100%;border:1px solid rgba(255,255,255,0.16);overflow:hidden;';
    const data = [
      ['Acte I', 'Ouverture', 'Le calibre se révèle par un contraste maîtrisé entre ombre mate et laiton brossé.', '#14151a'],
      ['Acte II', 'Échappement', 'Chaque battement ancre le regard sur une seule information essentielle par temps fort.', '#1c1814'],
      ['Acte III', 'Résonance', 'Une section calme sépare toujours deux mouvements structurants pour préserver l’écoute.', '#121917'],
      ['Acte IV', 'Signature', 'La finale retient la forme exacte de la marque sans bruit périphérique.', '#1b1316']
    ];
    data.forEach(([num, title, body, bg], i) => {
      const b = doc.createElement('button');
      b.type = 'button';
      b.dataset.chapterStep = String(i);
      b.style.cssText = 'text-align:left;background:transparent;border:0;border-left:2px solid rgba(255,255,255,0.2);padding:10px 14px;color:inherit;cursor:pointer;transition:border-color 220ms ease, opacity 220ms ease;';
      b.innerHTML = `<div style="font:600 11px ui-monospace,monospace;letter-spacing:0.14em;opacity:0.7;">${num}</div><div style="font:600 17px Georgia,serif;margin:2px 0;">${title}</div><div style="font:400 13px/1.45 system-ui,sans-serif;opacity:0.78;">${body}</div>`;
      list.appendChild(b);

      const v = doc.createElement('div');
      v.dataset.chapterVisual = String(i);
      v.style.cssText = `position:absolute;inset:0;background:${bg};display:flex;flex-direction:column;justify-content:space-between;padding:24px;transition:opacity 420ms cubic-bezier(0.16,1,0.3,1), transform 420ms cubic-bezier(0.16,1,0.3,1);`;
      v.innerHTML = `<span style="font:600 11px ui-monospace,monospace;letter-spacing:0.18em;color:${cfg.accentColor};">ACTE ${num}</span><strong style="font:italic 38px/1.05 Georgia,serif;color:#f4f0e8;">${title}.</strong><span style="font:400 12px ui-monospace,monospace;opacity:0.65;">${body}</span>`;
      stage.appendChild(v);
    });
    wrap.append(list, stage);
    element.appendChild(wrap);
    created.push(wrap);
    triggers = [...wrap.querySelectorAll('[data-chapter-step]')];
    visuals = [...wrap.querySelectorAll('[data-chapter-visual]')];
  }

  let active = Number(cfg.activeIndex) || 0;
  const setActive = (idx) => {
    const count = Math.max(1, triggers.length);
    active = Math.max(0, Math.min(count - 1, Math.floor(idx)));
    const reduced = isReducedMotion(env);
    triggers.forEach((t, i) => {
      const on = i === active;
      t.setAttribute('aria-current', on ? 'step' : 'false');
      t.dataset.active = on ? 'true' : 'false';
      t.style.borderLeftColor = on ? cfg.accentColor : 'rgba(128,128,128,0.28)';
      t.style.opacity = on ? '1' : '0.48';
    });
    visuals.forEach((v, i) => {
      const on = i === active;
      v.dataset.active = on ? 'true' : 'false';
      v.style.opacity = on ? '1' : '0';
      v.style.pointerEvents = on ? 'auto' : 'none';
      v.style.transform = reduced ? 'none' : (on ? 'translate3d(0,0,0) scale(1)' : `translate3d(0,${i < active ? -16 : 16}px,0) scale(0.985)`);
    });
  };

  const handlers = triggers.map((t, i) => {
    const fn = () => setActive(i);
    t.addEventListener('click', fn);
    return [t, fn];
  });

  const scrollCtrl = options.bindScroll
    ? observeScrollProgress(element, ({ smooth }) => {
        const idx = Math.min(triggers.length - 1, Math.floor(smooth * triggers.length));
        if (idx !== active) setActive(idx);
      }, { mode: 'pin', reducedMotion: isReducedMotion(env) })
    : null;

  setActive(active);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      setActive(next.activeIndex !== undefined ? next.activeIndex : active);
    },
    setProgress(p) {
      const t = Math.max(0, Math.min(0.999, Number(p) || 0));
      setActive(Math.floor(t * triggers.length));
    },
    pause() {},
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'dom-scroll', chapters: triggers.length, active, webglContexts: 0 }),
    destroy() {
      scrollCtrl?.destroy();
      handlers.forEach(([t, fn]) => t.removeEventListener('click', fn));
      created.forEach((n) => n.remove());
    }
  };
}
