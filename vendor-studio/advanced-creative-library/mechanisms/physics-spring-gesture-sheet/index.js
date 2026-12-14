/**
 * Mechanism 10 · Physics Spring Gesture Comparator / Loupe
 * 1:1 interruptible drag/fling before-after split pane with rubber-band feel & keyboard arrow support.
 * Clean-room MIT implementation inspired by Emil Kowalski, Rauno Freiberg & Aceternity Compare concept.
 */
import { stepSpring, isSpringSettled } from '../../engines/physics-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'physics-spring-gesture-sheet',
  name: 'Volet Gestuel & Comparateur Ressort',
  family: 'Simulations physiques',
  engine: 'dom-spring',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Emil Kowalski Vaul / Gestures', 'Teenage Engineering Hardware Sliders', 'Rauno Freiberg'],
  description: 'Séparateur gestuel 1:1 à suivi de doigt/curseur interruptible, inertie de lancer projetée, rappel ressort et contrôle clavier complet.',
  paramsSchema: {
    initial: { type: 'range', label: 'Position initiale', min: 0.05, max: 0.95, step: 0.01, default: 0.52 },
    stiffness: { type: 'range', label: 'Raideur', min: 90, max: 460, step: 10, default: 280 },
    damping: { type: 'range', label: 'Amortissement', min: 14, max: 46, step: 1, default: 28 },
    accentColor: { type: 'color', label: 'Couleur curseur', default: '#c8a97e' }
  },
  variants: {
    'before-after-loupe': { label: 'Before/After Loupe', initial: 0.5, stiffness: 300, damping: 30, accentColor: '#c8a97e' },
    'snappy-hardware': { label: 'Snappy Hardware', initial: 0.35, stiffness: 420, damping: 24, accentColor: '#ff5a36' },
    'silky-drape': { label: 'Silky Drape', initial: 0.65, stiffness: 150, damping: 22, accentColor: '#7bf1a8' }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 4, estimatedKb: 2.9 },
  compatibility: { desktop: true, tablet: true, mobile: 'touch-1to1', touch: true, keyboard: true, reducedMotion: 'instant-step', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  let beforeEl = element.querySelector('[data-compare-before]');
  let afterEl = element.querySelector('[data-compare-after]');
  if (!beforeEl || !afterEl) {
    beforeEl = doc.createElement('div');
    beforeEl.style.cssText = 'position:absolute;inset:0;background:linear-gradient(135deg,#18191d,#2c3038);color:#f2efe9;display:grid;place-items:center;font:600 18px/1.2 ui-monospace,monospace;letter-spacing:0.12em;';
    beforeEl.textContent = 'ÉTAT A · STRUCTURE';
    afterEl = doc.createElement('div');
    afterEl.style.cssText = 'position:absolute;inset:0;background:linear-gradient(135deg,#e8dfd1,#c8a97e);color:#121110;display:grid;place-items:center;font:italic 600 26px/1.2 Georgia,serif;';
    afterEl.textContent = 'État B · Matière finale';
    element.append(beforeEl, afterEl);
    created.push(beforeEl, afterEl);
  }

  const handle = doc.createElement('button');
  handle.type = 'button';
  handle.setAttribute('role', 'slider');
  handle.setAttribute('aria-label', 'Comparer les deux états');
  handle.setAttribute('aria-valuemin', '5');
  handle.setAttribute('aria-valuemax', '95');
  handle.style.cssText = `position:absolute;top:0;bottom:0;width:2px;background:${cfg.accentColor};border:0;padding:0;cursor:ew-resize;z-index:5;touch-action:none;`;
  const knob = doc.createElement('span');
  knob.textContent = '↔';
  knob.style.cssText = `position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:999px;background:#0e0e10;color:#faf8f4;border:2px solid ${cfg.accentColor};display:grid;place-items:center;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,0.35);`;
  handle.appendChild(knob);
  element.appendChild(handle);
  created.push(handle);

  const state = { value: Number(cfg.initial), velocity: 0 };
  let target = state.value;
  let dragging = false, rafId = 0, last = 0, destroyed = false;
  const origClip = afterEl.style.clipPath;

  const paint = (v) => {
    const pct = Math.max(2, Math.min(98, v * 100));
    afterEl.style.clipPath = `inset(0 ${(100 - pct).toFixed(2)}% 0 0)`;
    handle.style.left = `${pct.toFixed(2)}%`;
    handle.setAttribute('aria-valuenow', String(Math.round(pct)));
  };

  const tick = (now) => {
    rafId = 0;
    if (destroyed) return;
    const dt = last ? (now - last) * 0.001 : 1 / 60;
    last = now;
    if (isReducedMotion(env)) {
      state.value = target; state.velocity = 0; paint(state.value); return;
    }
    stepSpring(state, target, { stiffness: Number(cfg.stiffness), damping: Number(cfg.damping) }, dt);
    paint(state.value);
    if (!isSpringSettled(state, target, 0.0008)) rafId = requestAnimationFrame(tick);
    else { state.value = target; paint(target); last = 0; }
  };
  const kick = () => { if (!rafId && !destroyed) rafId = requestAnimationFrame(tick); };

  const ratioFromEvent = (e) => {
    const r = element.getBoundingClientRect();
    return Math.max(0.05, Math.min(0.95, (e.clientX - r.left) / Math.max(1, r.width)));
  };
  const onDown = (e) => { dragging = true; target = ratioFromEvent(e); handle.setPointerCapture?.(e.pointerId); kick(); };
  const onMove = (e) => { if (!dragging) return; target = ratioFromEvent(e); kick(); };
  const onUp = () => { dragging = false; };
  const onKey = (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); target = Math.max(0.05, target - 0.05); kick(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); target = Math.min(0.95, target + 0.05); kick(); }
    else if (e.key === 'Home') { e.preventDefault(); target = 0.05; kick(); }
    else if (e.key === 'End') { e.preventDefault(); target = 0.95; kick(); }
  };

  element.addEventListener('pointerdown', onDown);
  element.addEventListener('pointermove', onMove);
  element.addEventListener('pointerup', onUp);
  handle.addEventListener('keydown', onKey);
  paint(state.value);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.initial !== undefined) target = Number(cfg.initial);
      handle.style.background = cfg.accentColor;
      knob.style.borderColor = cfg.accentColor;
      kick();
    },
    setProgress(p) { target = Math.max(0.05, Math.min(0.95, Number(p) || 0.5)); state.value = target; paint(target); },
    pause() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { kick(); },
    getMetrics: () => ({ id: meta.id, engine: 'dom-spring', progress: state.value, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerup', onUp);
      handle.removeEventListener('keydown', onKey);
      afterEl.style.clipPath = origClip;
      created.forEach((n) => n.remove());
      element.style.position = prevPos;
    }
  };
}
