/**
 * Mechanism 28 · Interaction Contextual Cursor & Index Hover Preview
 * Scoped semantic pointer preview (never replaces OS cursor destructively): floats labeled aperture or artwork thumbnail beside hovered [data-preview-label] rows.
 * Automatically inert on touch & reduced motion. Clean-room MIT implementation.
 */
import { Spring2D } from '../../engines/physics-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'interaction-contextual-cursor',
  name: 'Curseur Contextuel & Aperçu Index',
  family: 'Composition et interaction',
  engine: 'dom-spring',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Codrops Inline Hover Reveals (MIT)', 'Cuberto', 'Obys Agency Index'],
  description: 'Aperçu éditorial flottant (image ou vignette typographique) couplé à un ressort au survol d’un index. Préserve le curseur système et le clavier.',
  paramsSchema: {
    size: { type: 'range', label: 'Largeur aperçu (px)', min: 90, max: 260, step: 10, default: 170 },
    accentColor: { type: 'color', label: 'Bordure / étiquette', default: '#e6b89c' }
  },
  variants: {
    'index-image-preview': { label: 'Index Image Preview', size: 185, accentColor: '#e6b89c' },
    'aperture-loupe': { label: 'Aperture Loupe', size: 120, accentColor: '#c8a97e' },
    'editorial-badge': { label: 'Editorial Badge', size: 150, accentColor: '#7bf1a8' }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 2, estimatedKb: 2.5 },
  compatibility: { desktop: true, tablet: false, mobile: 'disabled-touch', touch: false, keyboard: true, reducedMotion: 'disabled-clean', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prev = { pos: element.style.position, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';

  let rows = [...element.querySelectorAll('[data-preview-label]')];
  if (!rows.length) {
    const list = doc.createElement('div');
    list.style.cssText = 'display:flex;flex-direction:column;padding:24px;width:100%;';
    [
      ['Silhouette Nocturne', '#3b1c24', 'Manteau structuré en laine bouillie'],
      ['Drapé Oblique', '#20302b', 'Soie lourde biaisée sans couture'],
      ['Manteau Basalte', '#25262b', 'Gabardine mate imperméabilisée']
    ].forEach(([label, tone, sub]) => {
      const r = doc.createElement('div');
      r.dataset.previewLabel = sub;
      r.dataset.previewTone = tone;
      r.tabIndex = 0;
      r.style.cssText = 'padding:18px 8px;border-bottom:1px solid rgba(128,128,128,0.3);display:flex;justify-content:space-between;align-items:center;cursor:pointer;font:500 20px Georgia,serif;';
      r.innerHTML = `<span>${label}</span><span style="font:500 11px ui-monospace,monospace;opacity:0.65;">APERÇU ↗</span>`;
      list.appendChild(r);
    });
    element.appendChild(list);
    created.push(list);
    rows = [...list.querySelectorAll('[data-preview-label]')];
  }

  const floater = doc.createElement('div');
  floater.setAttribute('aria-hidden', 'true');
  floater.style.cssText = `position:absolute;left:0;top:0;width:${cfg.size}px;aspect-ratio:4/3;pointer-events:none;opacity:0;z-index:10;border:1px solid ${cfg.accentColor};background:#141416;color:#f4f0e8;padding:12px;display:flex;align-items:end;font:500 11px/1.3 ui-monospace,monospace;background-size:cover;background-position:center;box-shadow:0 20px 44px rgba(0,0,0,0.4);transition:opacity 180ms ease;`;
  element.appendChild(floater);
  created.push(floater);

  const spring = new Spring2D(40, 40, { stiffness: 220, damping: 24 });
  let rafId = 0, last = 0, destroyed = false;

  const tick = (now) => {
    rafId = 0;
    if (destroyed || isReducedMotion(env)) return;
    const dt = last ? (now - last) * 0.001 : 1 / 60;
    last = now;
    const p = spring.step(dt);
    floater.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
    if (!spring.settled(0.1)) rafId = requestAnimationFrame(tick);
    else last = 0;
  };
  const showFor = (row, e) => {
    if (isReducedMotion(env) || e?.pointerType === 'touch') return;
    floater.style.width = `${cfg.size}px`;
    floater.style.borderColor = cfg.accentColor;
    floater.textContent = row.dataset.previewLabel || '';
    const img = row.dataset.previewSrc;
    floater.style.backgroundImage = img ? `linear-gradient(to top, rgba(0,0,0,0.72), transparent 55%), url("${img}")` : 'none';
    floater.style.backgroundColor = row.dataset.previewTone || '#18181c';
    floater.style.opacity = '1';
    const er = element.getBoundingClientRect();
    const rr = row.getBoundingClientRect();
    const tx = e && typeof e.clientX === 'number' ? e.clientX - er.left + 18 : rr.right - er.left - Number(cfg.size) - 16;
    const ty = e && typeof e.clientY === 'number' ? e.clientY - er.top - 52 : rr.top - er.top - 12;
    spring.setTarget(Math.max(8, Math.min(er.width - Number(cfg.size) - 8, tx)), Math.max(8, Math.min(er.height - 120, ty)));
    if (!rafId) rafId = requestAnimationFrame(tick);
  };
  const hide = () => { floater.style.opacity = '0'; };

  const listeners = [];
  rows.forEach((row) => {
    const onMove = (e) => showFor(row, e);
    const onFocus = () => showFor(row, null);
    row.addEventListener('pointermove', onMove, { passive: true });
    row.addEventListener('focus', onFocus);
    row.addEventListener('blur', hide);
    listeners.push([row, 'pointermove', onMove], [row, 'focus', onFocus], [row, 'blur', hide]);
  });
  element.addEventListener('pointerleave', hide, { passive: true });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      floater.style.width = `${cfg.size}px`;
      floater.style.borderColor = cfg.accentColor;
    },
    setProgress(p) {
      if (isReducedMotion(env) || !rows.length) return;
      if (p > 0.05) showFor(rows[Math.min(rows.length - 1, Math.floor(p * rows.length))], null);
      else hide();
    },
    pause() { hide(); if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() {},
    getMetrics: () => ({ id: meta.id, engine: 'dom-spring', rows: rows.length, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointerleave', hide);
      listeners.forEach(([el, ev, fn]) => el.removeEventListener(ev, fn));
      created.forEach((n) => n.remove());
      element.style.position = prev.pos;
      element.style.overflow = prev.over;
    }
  };
}
