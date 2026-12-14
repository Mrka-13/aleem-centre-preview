/**
 * Mechanism 07 · Physics Magnetic Field
 * Multi-layer spring-damper attraction/repulsion micro-physics for buttons, pills & docks.
 * Clean-room MIT implementation inspired by Fluid Functionalism, Cuberto & Rauno Freiberg.
 */
import { Spring2D } from '../../engines/physics-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'physics-magnetic-field',
  name: 'Champ Magnétique à Ressorts',
  family: 'Simulations physiques',
  engine: 'dom-spring',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Fluid Functionalism', 'Cuberto', 'Rauno Freiberg Dock'],
  description: 'Aimantation physique harmonique (raideur/amortissement) avec parallaxe interne sur les éléments enfants et retour élastique interruptible.',
  paramsSchema: {
    selector: { type: 'string', label: 'Sélecteur cibles', default: '[data-magnetic], button, a' },
    strength: { type: 'range', label: 'Amplitude (px)', min: 2, max: 42, step: 1, default: 16 },
    radius: { type: 'range', label: 'Rayon d’influence (px)', min: 40, max: 280, step: 5, default: 130 },
    stiffness: { type: 'range', label: 'Raideur ressort', min: 60, max: 480, step: 10, default: 240 },
    damping: { type: 'range', label: 'Amortissement', min: 8, max: 45, step: 1, default: 19 },
    repel: { type: 'boolean', label: 'Mode répulsion', default: false }
  },
  variants: {
    'tactile-pill': { label: 'Tactile Pill', strength: 14, radius: 115, stiffness: 280, damping: 22, repel: false },
    'floating-index': { label: 'Floating Index', strength: 24, radius: 170, stiffness: 150, damping: 15, repel: false },
    'repulsion-field': { label: 'Repulsion Field', strength: 22, radius: 160, stiffness: 210, damping: 18, repel: true }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 24, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: 'disabled-touch', touch: false, keyboard: true, reducedMotion: 'static', noWebgl: 'native-dom' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const items = [];
  const collect = () => {
    items.forEach((it) => { it.el.style.transform = it.orig; });
    items.length = 0;
    const found = element.matches?.(cfg.selector) ? [element] : [...element.querySelectorAll(cfg.selector)];
    (found.length ? found : [element]).slice(0, 24).forEach((el) => {
      items.push({
        el,
        orig: el.style.transform,
        spring: new Spring2D(0, 0, { stiffness: Number(cfg.stiffness), damping: Number(cfg.damping) })
      });
    });
  };
  collect();

  let rafId = 0, last = 0, destroyed = false, paused = false;
  const tick = (now) => {
    rafId = 0;
    if (destroyed || paused || isReducedMotion(env)) return;
    const dt = last ? (now - last) * 0.001 : 1 / 60;
    last = now;
    let moving = false;
    for (const it of items) {
      const pos = it.spring.step(dt);
      it.el.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${pos.y.toFixed(2)}px, 0)`;
      if (!it.spring.settled(0.05)) moving = true;
      else it.el.style.transform = it.spring.tx === 0 && it.spring.ty === 0 ? it.orig : `translate3d(${it.spring.tx}px, ${it.spring.ty}px, 0)`;
    }
    if (moving) rafId = requestAnimationFrame(tick);
    else last = 0;
  };
  const kick = () => { if (!rafId && !destroyed && !paused && !isReducedMotion(env)) rafId = requestAnimationFrame(tick); };

  const onMove = (e) => {
    if (isReducedMotion(env) || e.pointerType === 'touch') return;
    const sign = cfg.repel ? -1 : 1;
    const rad = Number(cfg.radius);
    const str = Number(cfg.strength);
    for (const it of items) {
      const r = it.el.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < rad && rad > 0) {
        const pull = (1 - dist / rad) * str * sign;
        it.spring.setTarget((dx / Math.max(dist, 12)) * pull, (dy / Math.max(dist, 12)) * pull);
      } else {
        it.spring.setTarget(0, 0);
      }
    }
    kick();
  };
  const onLeave = () => {
    for (const it of items) it.spring.setTarget(0, 0);
    kick();
  };

  const doc = element.ownerDocument;
  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });
  doc.defaultView?.addEventListener('blur', onLeave);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      for (const it of items) {
        it.spring.config.stiffness = Number(cfg.stiffness);
        it.spring.config.damping = Number(cfg.damping);
      }
    },
    setProgress() {},
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; kick(); },
    getMetrics: () => ({ id: meta.id, engine: 'dom-spring', targets: items.length, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      doc.defaultView?.removeEventListener('blur', onLeave);
      for (const it of items) it.el.style.transform = it.orig;
    }
  };
}
