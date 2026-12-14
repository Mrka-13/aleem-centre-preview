/**
 * Shared FLIP (First-Last-Invert-Play) & View Transitions Layout Engine
 * - Captures bounding rectangles, applies DOM mutation, inverts via translate3d/scale
 * - Uses Web Animations API with GPU-composited transforms (zero layout thrashing)
 * - Progressive View Transitions API helper with safe reduced-motion fallback
 * License: MIT (Clean-room original studio engine)
 */

export function captureRects(elements) {
  const map = new Map();
  for (const el of elements) {
    if (!el || typeof el.getBoundingClientRect !== 'function') continue;
    const r = el.getBoundingClientRect();
    map.set(el, { left: r.left, top: r.top, width: r.width, height: r.height });
  }
  return map;
}

export function playFlip(elements, firstRects, { duration = 560, easing = 'cubic-bezier(0.16, 1, 0.3, 1)', stagger = 24, reducedMotion = false } = {}) {
  const anims = [];
  if (reducedMotion) return anims;

  let index = 0;
  for (const el of elements) {
    const first = firstRects.get(el);
    if (!first || typeof el.getBoundingClientRect !== 'function') continue;
    const last = el.getBoundingClientRect();
    if (last.width === 0 || last.height === 0) continue;

    const dx = first.left - last.left;
    const dy = first.top - last.top;
    const sx = first.width / last.width;
    const sy = first.height / last.height;

    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5 && Math.abs(sx - 1) < 0.005 && Math.abs(sy - 1) < 0.005) {
      continue;
    }

    el.style.transformOrigin = 'top left';
    if (typeof el.animate === 'function') {
      const anim = el.animate(
        [
          { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})` },
          { transform: 'translate3d(0, 0, 0) scale(1, 1)' }
        ],
        {
          duration,
          delay: Math.min(260, index * stagger),
          easing,
          fill: 'both'
        }
      );
      anim.onfinish = () => { el.style.transformOrigin = ''; };
      anims.push(anim);
    }
    index++;
  }
  return anims;
}

export async function runViewTransition(mutate, { doc = typeof document !== 'undefined' ? document : null, reducedMotion = false } = {}) {
  if (!doc || reducedMotion || typeof doc.startViewTransition !== 'function') {
    await mutate();
    return { usedNative: false };
  }
  const vt = doc.startViewTransition(async () => { await mutate(); });
  try { await vt.finished; } catch {}
  return { usedNative: true };
}
