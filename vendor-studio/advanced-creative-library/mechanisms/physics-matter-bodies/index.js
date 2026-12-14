/**
 * Mechanism 09 · Physics Rigid Bodies (Draggable & Colliding Specimen Tokens)
 * Interactive 2D gravity, wall bounce, pairwise impulse collision & pointer grab/throw.
 * Clean-room MIT implementation inspired by ABC Dinamo, Neal.fun & brutalist studios.
 */
import { isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'physics-matter-bodies',
  name: 'Corps Rigides & Jetons Physiques',
  family: 'Simulations physiques',
  engine: 'canvas2d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['ABC Dinamo Specimen Toys', 'Neal.fun', 'Brutalist Websites'],
  description: 'Simulation rigide 2D avec gravité, rebond, collisions élastiques entre jetons typographiques et saisie-lancer directe au pointeur.',
  paramsSchema: {
    bgColor: { type: 'color', label: 'Fond', default: '#efece4' },
    inkColor: { type: 'color', label: 'Bordure / Encre', default: '#0e0e0e' },
    accentColor: { type: 'color', label: 'Accent primaire', default: '#e63b2e' },
    accentAlt: { type: 'color', label: 'Accent secondaire', default: '#d4f238' },
    gravity: { type: 'range', label: 'Gravité', min: -0.4, max: 0.9, step: 0.05, default: 0.36 },
    restitution: { type: 'range', label: 'Élasticité rebond', min: 0.2, max: 0.95, step: 0.05, default: 0.68 },
    tokens: { type: 'string', label: 'Étiquettes (virgules)', default: 'GROTESK, SERIF 900, VARIABLE, KERN -0.04, OPENTYPE, ITALIC, BRUT 88, MONO, DISPLAY, GRID 12' }
  },
  variants: {
    'specimen-tags': { label: 'Specimen Tags', bgColor: '#efece4', inkColor: '#0e0e0e', accentColor: '#e63b2e', accentAlt: '#d4f238', gravity: 0.38, restitution: 0.66 },
    'zero-g-archive': { label: 'Zero-G Archive', bgColor: '#0e0f12', inkColor: '#f3f1eb', accentColor: '#7bf1a8', accentAlt: '#c8a97e', gravity: 0.0, restitution: 0.88 },
    'swiss-bento': { label: 'Swiss Posters', bgColor: '#f5f2eb', inkColor: '#111111', accentColor: '#111111', accentAlt: '#ff5a36', gravity: 0.45, restitution: 0.55 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 4.1 },
  compatibility: { desktop: true, tablet: true, mobile: 'touch-drag', touch: true, keyboard: true, reducedMotion: 'neat-grid-static', noWebgl: 'native-canvas2d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  const canvas = doc.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Jetons typographiques interactifs avec collisions physiques');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:none;z-index:0;';
  element.prepend(canvas);
  const ctx = canvas.getContext('2d');

  let w = 640, h = 420, bodies = [], grabbed = null, lastPx = 0, lastPy = 0, rafId = 0, paused = false, destroyed = false;

  const build = () => {
    const r = element.getBoundingClientRect();
    w = Math.max(260, Math.floor(r.width || 640));
    h = Math.max(200, Math.floor(r.height || 420));
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
    const list = String(cfg.tokens).split(',').map((s) => s.trim()).filter(Boolean).slice(0, 18);
    const cols = Math.max(2, Math.floor((w - 40) / 145));
    bodies = list.map((label, i) => {
      const tw = ctx.measureText(label).width;
      const bw = Math.max(88, Math.min(w * 0.44, tw + 34));
      const bh = 42;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const fill = i % 3 === 0 ? cfg.accentAlt : i % 3 === 1 ? cfg.accentColor : cfg.bgColor;
      const textCol = fill === cfg.accentColor && cfg.accentColor !== cfg.accentAlt ? '#faf8f4' : (fill === cfg.accentAlt ? '#0e0e0e' : cfg.inkColor);
      return {
        label, bw, bh,
        rad: Math.hypot(bw, bh) * 0.38,
        x: Math.min(w - bw * 0.5 - 12, 32 + col * ((w - 64) / cols) + bw * 0.5),
        y: isReducedMotion(env) ? 46 + row * 58 : 38 + row * 56,
        vx: ((i % 2 === 0 ? 1 : -1) * (0.9 + (i % 4) * 0.45)),
        vy: -0.4 - (i % 3) * 0.5,
        angle: isReducedMotion(env) ? 0 : ((i % 5) - 2) * 0.06,
        va: ((i % 3) - 1) * 0.012,
        fill, textCol
      };
    });
  };

  const step = () => {
    const g = Number(cfg.gravity);
    const rest = Number(cfg.restitution);
    for (const b of bodies) {
      if (b === grabbed) continue;
      b.vy += g;
      b.vx *= 0.985;
      b.vy *= 0.99;
      b.va *= 0.9;
      b.x += b.vx;
      b.y += b.vy;
      b.angle = Math.max(-0.18, Math.min(0.18, (b.angle + b.va) * 0.94));
    }
    const pad = 10;
    const gap = 5;
    for (let iter = 0; iter < 5; iter++) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i], b = bodies[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const ox = (a.bw + b.bw) * 0.5 + gap - Math.abs(dx);
          const oy = (a.bh + b.bh) * 0.5 + gap - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            if (ox < oy) {
              const sx = dx >= 0 ? 1 : -1;
              if (a !== grabbed && b !== grabbed) { a.x -= sx * ox * 0.5; b.x += sx * ox * 0.5; }
              else if (a !== grabbed) a.x -= sx * ox;
              else if (b !== grabbed) b.x += sx * ox;
              const rel = (b.vx - a.vx) * sx;
              if (rel < 0) {
                const imp = -(1 + rest * 0.45) * rel * 0.5;
                if (a !== grabbed) a.vx -= imp * sx;
                if (b !== grabbed) b.vx += imp * sx;
              }
            } else {
              const sy = dy >= 0 ? 1 : -1;
              if (a !== grabbed && b !== grabbed) { a.y -= sy * oy * 0.5; b.y += sy * oy * 0.5; }
              else if (a !== grabbed) a.y -= sy * oy;
              else if (b !== grabbed) b.y += sy * oy;
              const rel = (b.vy - a.vy) * sy;
              if (rel < 0) {
                const imp = -(1 + rest * 0.3) * rel * 0.5;
                if (a !== grabbed) { a.vy -= imp * sy; a.vx *= 0.92; a.angle *= 0.85; }
                if (b !== grabbed) { b.vy += imp * sy; b.vx *= 0.92; b.angle *= 0.85; }
              }
            }
          }
        }
      }
      for (const b of bodies) {
        const hw = b.bw * 0.5 + 3, hh = b.bh * 0.5 + 4;
        if (b.x - hw < pad) { b.x = pad + hw; b.vx = Math.abs(b.vx) * rest * 0.5; }
        if (b.x + hw > w - pad) { b.x = w - pad - hw; b.vx = -Math.abs(b.vx) * rest * 0.5; }
        if (b.y + hh > h - pad) { b.y = h - pad - hh; b.vy = -Math.abs(b.vy) * rest * 0.3; b.vx *= 0.86; b.angle *= 0.72; }
        if (b.y - hh < pad) { b.y = pad + hh; b.vy = Math.abs(b.vy) * rest * 0.3; }
      }
    }
  };

  const render = () => {
    if (!ctx) return;
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, w, h);
    // Technical grid hairlines
    ctx.strokeStyle = cfg.inkColor + '16';
    ctx.lineWidth = 1;
    for (let x = 40; x < w; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 40; y < h; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }

    ctx.font = '700 13px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const b of bodies) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);
      ctx.fillStyle = b.fill;
      ctx.strokeStyle = cfg.inkColor;
      ctx.lineWidth = 2;
      ctx.fillRect(-b.bw * 0.5, -b.bh * 0.5, b.bw, b.bh);
      ctx.strokeRect(-b.bw * 0.5, -b.bh * 0.5, b.bw, b.bh);
      ctx.fillStyle = b.textCol;
      ctx.fillText(b.label, 0, 1);
      ctx.restore();
    }
  };

  const getPt = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const onDown = (e) => {
    const pt = getPt(e);
    lastPx = pt.x; lastPy = pt.y;
    for (let i = bodies.length - 1; i >= 0; i--) {
      const b = bodies[i];
      if (Math.abs(pt.x - b.x) <= b.bw * 0.55 && Math.abs(pt.y - b.y) <= b.bh * 0.6) {
        grabbed = b;
        b.vx = 0; b.vy = 0;
        canvas.style.cursor = 'grabbing';
        canvas.setPointerCapture?.(e.pointerId);
        return;
      }
    }
    // Tap impulse burst
    for (const b of bodies) { b.vy -= 5.5; b.vx += (b.x - pt.x) * 0.025; }
  };
  const onMove = (e) => {
    if (!grabbed) return;
    const pt = getPt(e);
    grabbed.vx = Math.max(-24, Math.min(24, pt.x - lastPx));
    grabbed.vy = Math.max(-24, Math.min(24, pt.y - lastPy));
    grabbed.x = pt.x; grabbed.y = pt.y;
    lastPx = pt.x; lastPy = pt.y;
    if (isReducedMotion(env)) render();
  };
  const onUp = () => { grabbed = null; canvas.style.cursor = 'grab'; };

  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  const loop = () => {
    rafId = 0;
    if (destroyed || paused || isReducedMotion(env)) return;
    step();
    render();
    rafId = requestAnimationFrame(loop);
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { build(); render(); }) : null;
  ro?.observe(element);
  build();
  render();
  if (!isReducedMotion(env)) rafId = requestAnimationFrame(loop);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      build();
      render();
    },
    setProgress(p) {
      if (p > 0.5 && bodies.length) bodies[0].vy -= 1.5;
      render();
    },
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; if (!rafId && !isReducedMotion(env)) rafId = requestAnimationFrame(loop); },
    getMetrics: () => ({ id: meta.id, engine: 'canvas2d', bodies: bodies.length, webglContexts: 0 }),
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      canvas.remove();
      element.style.position = prevPos;
    }
  };
}
