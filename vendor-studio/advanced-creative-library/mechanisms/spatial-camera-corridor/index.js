/**
 * Mechanism 11 · Spatial Camera Corridor
 * Z-axis 3D perspective camera tunnel flying through layered architectural planes with depth fade & subtle blur.
 * Clean-room MIT implementation.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'spatial-camera-corridor',
  name: 'Corridor Caméra 3D Spatial',
  family: 'Espaces tridimensionnels',
  engine: 'css-3d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Dogstudio Depth Corridors', 'Igloo Inc', 'Google Arts & Culture'],
  description: 'Travelling de caméra sur l’axe Z à travers une succession de plans architecturaux avec atténuation atmosphérique et inclinaison au pointeur.',
  paramsSchema: {
    progress: { type: 'range', label: 'Profondeur caméra', min: 0, max: 1, step: 0.01, default: 0.2 },
    spacing: { type: 'range', label: 'Espacement Z (px)', min: 140, max: 480, step: 10, default: 280 },
    perspective: { type: 'range', label: 'Focale perspective (px)', min: 450, max: 1600, step: 25, default: 920 },
    tilt: { type: 'range', label: 'Amorti regard (deg)', min: 0, max: 14, step: 0.5, default: 6 }
  },
  variants: {
    'monograph-exhibition': { label: 'Monograph Exhibition', spacing: 280, perspective: 950, tilt: 5 },
    'portal-descent': { label: 'Portal Descent', spacing: 360, perspective: 640, tilt: 10 },
    'chronological-vault': { label: 'Chronological Vault', spacing: 210, perspective: 1200, tilt: 3 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 10, estimatedKb: 2.7 },
  compatibility: { desktop: true, tablet: true, mobile: 'reduced-depth', touch: true, keyboard: true, reducedMotion: 'flat-active-plane', noWebgl: 'native-css3d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const created = [];
  const prevStyle = { pos: element.style.position, persp: element.style.perspective, over: element.style.overflow };
  element.style.position = element.style.position || 'relative';
  element.style.perspective = `${cfg.perspective}px`;
  element.style.overflow = 'hidden';

  let stage = element.querySelector('[data-corridor-stage]');
  let planes = [...element.querySelectorAll('[data-corridor-plane]')];
  if (!planes.length) {
    stage = doc.createElement('div');
    stage.style.cssText = 'position:absolute;inset:0;transform-style:preserve-3d;display:grid;place-items:center;';
    const labels = ['I · SEUIL', 'II · MASSES', 'III · LUMIÈRE', 'IV · AXE', 'V · SILENCE'];
    const tones = ['#e9e4d9', '#dcd5c7', '#cfc6b5', '#c1b6a2', '#b0a38d'];
    planes = labels.map((txt, i) => {
      const card = doc.createElement('div');
      card.style.cssText = `position:absolute;width:min(62%,380px);aspect-ratio:4/3;background:${tones[i]};color:#181816;border:1px solid rgba(24,24,22,0.28);display:flex;flex-direction:column;justify-content:space-between;padding:24px;box-shadow:0 24px 60px rgba(0,0,0,0.18);backface-visibility:hidden;`;
      card.innerHTML = `<span style="font:600 11px/1 ui-monospace,monospace;letter-spacing:0.16em;">PLAN 0${i + 1}</span><strong style="font:400 28px/1.1 Georgia,serif;">${txt}</strong><span style="height:1px;background:#181816;opacity:0.25;"></span>`;
      stage.appendChild(card);
      return card;
    });
    element.appendChild(stage);
    created.push(stage);
  }
  const origTransforms = planes.map((p) => ({ t: p.style.transform, o: p.style.opacity }));
  let progress = Number(cfg.progress) || 0, rx = 0, ry = 0;

  const render = () => {
    const reduced = isReducedMotion(env);
    const total = Math.max(1, planes.length - 1);
    const camZ = progress * total * Number(cfg.spacing);
    if (stage) stage.style.transform = reduced ? '' : `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    planes.forEach((plane, i) => {
      const z = -i * Number(cfg.spacing) + camZ;
      const dist = Math.abs(z);
      const opacity = z > 140 ? Math.max(0, 1 - (z - 140) / 140) : Math.max(0.08, 1 - dist / (Number(cfg.spacing) * 3.1));
      const offsetX = reduced ? 0 : (i % 2 === 0 ? -1 : 1) * Math.min(80, Math.abs(z) * 0.14);
      plane.style.transform = reduced
        ? `scale(${i === Math.round(progress * total) ? 1 : 0.92})`
        : `translate3d(${offsetX.toFixed(1)}px, 0, ${z.toFixed(1)}px)`;
      plane.style.opacity = reduced ? (i === Math.round(progress * total) ? '1' : '0') : opacity.toFixed(3);
      plane.style.zIndex = String(100 - Math.round(dist / 20));
    });
  };

  const onMove = (e) => {
    if (isReducedMotion(env) || e.pointerType === 'touch') return;
    const r = element.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2;
    const ny = ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2;
    ry = nx * Number(cfg.tilt);
    rx = -ny * Number(cfg.tilt);
    render();
  };
  const onLeave = () => { rx = 0; ry = 0; render(); };

  element.addEventListener('pointermove', onMove, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });
  render();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      element.style.perspective = `${cfg.perspective}px`;
      if (next.progress !== undefined) progress = Math.max(0, Math.min(1, Number(next.progress)));
      render();
    },
    setProgress(p) { progress = Math.max(0, Math.min(1, Number(p) || 0)); render(); },
    pause() {},
    resume() { render(); },
    getMetrics: () => ({ id: meta.id, engine: 'css-3d', planes: planes.length, progress, webglContexts: 0 }),
    destroy() {
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      planes.forEach((p, i) => { p.style.transform = origTransforms[i].t; p.style.opacity = origTransforms[i].o; });
      created.forEach((n) => n.remove());
      element.style.position = prevStyle.pos;
      element.style.perspective = prevStyle.persp;
      element.style.overflow = prevStyle.over;
    }
  };
}
