/**
 * Mechanism 15 · Spatial Layered 3D Specular Card
 * Subtle spring-damped multi-plane tilt card with optical glare highlight following pointer angle.
 * Clean-room MIT implementation inspired by Stripe Press 3D books & Teenage Engineering.
 */
import { Spring2D } from '../../engines/physics-core.js';
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'spatial-layered-card-3d',
  name: 'Carte 3D Spéculaire Multicouche',
  family: 'Espaces tridimensionnels',
  engine: 'css-3d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Stripe Press 3D Editions', 'Aceternity 3D Card (clean-room)'],
  description: 'Inclinaison 3D à ressort damped, plans flottants en profondeur Z et reflet spéculaire directionnel doux sans secousse.',
  paramsSchema: {
    maxTilt: { type: 'range', label: 'Angle max (deg)', min: 2, max: 18, step: 0.5, default: 9 },
    glareOpacity: { type: 'range', label: 'Intensité reflet', min: 0, max: 0.5, step: 0.02, default: 0.2 },
    elevation: { type: 'range', label: 'Élévation calques (px)', min: 0, max: 42, step: 2, default: 22 }
  },
  variants: {
    'editorial-plate': { label: 'Editorial Plate', maxTilt: 6, glareOpacity: 0.14, elevation: 16 },
    'hardware-module': { label: 'Hardware Module', maxTilt: 11, glareOpacity: 0.24, elevation: 26 },
    'holographic-artifact': { label: 'Holographic Artifact', maxTilt: 15, glareOpacity: 0.36, elevation: 34 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 2, estimatedKb: 2.3 },
  compatibility: { desktop: true, tablet: true, mobile: 'flat-press', touch: false, keyboard: true, reducedMotion: 'flat-static', noWebgl: 'native-css3d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const orig = { t: element.style.transform, ts: element.style.transformStyle, pos: element.style.position, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';
  element.style.transformStyle = 'preserve-3d';

  const glare = doc.createElement('div');
  glare.setAttribute('aria-hidden', 'true');
  glare.style.cssText = 'position:absolute;inset:0;pointer-events:none;border-radius:inherit;opacity:0;transition:opacity 240ms ease;z-index:4;';
  element.appendChild(glare);

  const spring = new Spring2D(0, 0, { stiffness: 180, damping: 20 });
  let rafId = 0, last = 0, destroyed = false;

  const tick = (now) => {
    rafId = 0;
    if (destroyed || isReducedMotion(env)) return;
    const dt = last ? (now - last) * 0.001 : 1 / 60;
    last = now;
    const p = spring.step(dt);
    element.style.transform = `perspective(960px) rotateX(${p.y.toFixed(2)}deg) rotateY(${p.x.toFixed(2)}deg)`;
    const layers = element.querySelectorAll('[data-depth]');
    layers.forEach((l) => {
      const d = Number(l.dataset.depth) || 1;
      l.style.transform = `translate3d(${(p.x * d * 0.9).toFixed(1)}px, ${(-p.y * d * 0.9).toFixed(1)}px, ${(d * Number(cfg.elevation)).toFixed(1)}px)`;
    });
    if (!spring.settled(0.03)) rafId = requestAnimationFrame(tick);
    else last = 0;
  };
  const kick = () => { if (!rafId && !destroyed && !isReducedMotion(env)) rafId = requestAnimationFrame(tick); };

  const onMove = (e) => {
    if (isReducedMotion(env) || e.pointerType === 'touch') return;
    const r = element.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width);
    const py = (e.clientY - r.top) / Math.max(1, r.height);
    spring.setTarget((px - 0.5) * 2 * Number(cfg.maxTilt), (0.5 - py) * 2 * Number(cfg.maxTilt));
    glare.style.opacity = '1';
    glare.style.background = `radial-gradient(circle at ${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%, rgba(255,255,255,${cfg.glareOpacity}), transparent 62%)`;
    kick();
  };
  const onLeave = () => { spring.setTarget(0, 0); glare.style.opacity = '0'; kick(); };

  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
    },
    setProgress(p) {
      if (isReducedMotion(env)) return;
      spring.setTarget(((Number(p) || 0) - 0.5) * 2 * Number(cfg.maxTilt), 2);
      kick();
    },
    pause() { if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { kick(); },
    getMetrics: () => ({ id: meta.id, engine: 'css-3d', webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      glare.remove();
      element.querySelectorAll('[data-depth]').forEach((l) => { l.style.transform = ''; });
      element.style.transform = orig.t;
      element.style.transformStyle = orig.ts;
      element.style.position = orig.pos;
    }
  };
}
