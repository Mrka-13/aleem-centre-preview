/**
 * Composition Engine · Runtime Composer (Lazy Selective Loader)
 * Coordinates timelines, scroll-scrubbing, triggers, layers, conflicts & telemetry budgets.
 * License: MIT
 */
import { loadMechanism, getWebGLBudget, setWebGLContextLimit } from '../advanced-creative-library/index.js';
import { observeScrollProgress, clamp01, FrameBudgetMonitor } from '../advanced-creative-library/engines/scroll-core.js';
import { isReducedMotion, isMobileViewport } from '../advanced-creative-library/engines/gl-core.js';
import { validateRecipe } from './schema.js';
import { sampleStepProgress, applyLayerZIndex, evaluateBezier2D } from './timeline.js';
import { analyzeRecipe } from './conflicts.js';

export async function compose(root, rawRecipe, options = {}) {
  const { strict = false, env = {}, onError = (e) => console.error(e) } = options;
  if (!root || typeof root.querySelector !== 'function') {
    throw new Error('Racine DOM invalide pour compose().');
  }
  const recipe = validateRecipe(rawRecipe);
  const analysis = analyzeRecipe(recipe);
  if (strict && !analysis.valid) {
    throw new Error(analysis.errors.map((e) => e.message).join(' | '));
  }
  setWebGLContextLimit(recipe.budgets.maxWebglContexts);

  const reduced = isReducedMotion(env);
  const mobile = isMobileViewport(env);
  const resolvedEnv = {
    ...env,
    reducedMotion: reduced,
    mobile,
    noWebgl: Boolean(env.noWebgl) || (mobile && !recipe.budgets.allowMobileWebgl)
  };

  // Selectively load only unique referenced mechanisms in parallel
  const uniqueIds = [...new Set(recipe.steps.map((s) => s.mechanism))];
  const modules = Object.fromEntries(
    await Promise.all(uniqueIds.map(async (id) => [id, await loadMechanism(id)]))
  );

  const mounted = [];
  const cleanups = [];
  const timers = new Set();
  const monitor = new FrameBudgetMonitor({ degradeAtP95: recipe.budgets.maxFrameP95Ms });
  let destroyed = false;
  let paused = false;

  const mountStep = (step, el) => {
    if (destroyed) return null;
    const mod = modules[step.mechanism];
    const undoLayer = applyLayerZIndex(el, step.layer);
    const opts = { ...(step.options || {}) };
    if (step.variant) opts.variant = step.variant;
    const inst = mod.mount(el, opts, resolvedEnv);
    const record = { step, el, inst, meta: mod.meta, undoLayer };
    mounted.push(record);

    if (step.trigger === 'scroll-scrub') {
      const [s0, s1] = step.scrollRange;
      const sc = observeScrollProgress(el, ({ smooth }) => {
        const local = clamp01((smooth - s0) / Math.max(0.01, s1 - s0));
        inst.setProgress?.(local);
        if (step.trajectory?.points?.length === 4 && !reduced) {
          const [p0, p1, p2, p3] = step.trajectory.points;
          const pt = evaluateBezier2D(local, p0, p1, p2, p3);
          el.style.transform = `translate3d(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px, 0)`;
        }
        monitor.mark();
      }, { mode: step.scrollMode, smoothing: step.smoothing, reducedMotion: reduced });
      cleanups.push(() => sc.destroy());
    } else if (step.trigger === 'scroll-velocity') {
      const sc = observeScrollProgress(el, ({ velocity }) => {
        const norm = clamp01(0.5 + velocity / 2800);
        inst.setProgress?.(norm);
        monitor.mark();
      }, { smoothing: 0.2, reducedMotion: reduced });
      cleanups.push(() => sc.destroy());
    }
    return record;
  };

  for (const step of recipe.steps) {
    let el = null;
    try { el = root.querySelector(step.target); } catch { el = null; }
    if (!el) {
      if (strict) {
        cleanups.forEach((fn) => fn());
        mounted.forEach((m) => { m.inst.destroy(); m.undoLayer(); });
        throw new Error(`Cible DOM introuvable : "${step.target}" (étape ${step.id})`);
      }
      continue;
    }

    const scheduleMount = () => {
      if (step.resolvedAt > 0 && !reduced && step.trigger === 'load') {
        const tid = setTimeout(() => {
          timers.delete(tid);
          try { mountStep(step, el); } catch (err) { onError(err); }
        }, step.resolvedAt);
        timers.add(tid);
      } else {
        try { mountStep(step, el); } catch (err) { onError(err); }
      }
    };

    if (step.trigger === 'inview' && typeof IntersectionObserver === 'function' && !reduced) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          scheduleMount();
        }
      }, { threshold: 0.12 });
      io.observe(el);
      cleanups.push(() => io.disconnect());
    } else if (step.trigger === 'click') {
      const fn = () => { scheduleMount(); };
      el.addEventListener('click', fn, { once: true });
      cleanups.push(() => el.removeEventListener('click', fn));
    } else if (step.trigger === 'hover') {
      const fn = () => { scheduleMount(); };
      el.addEventListener('pointerenter', fn, { once: true, passive: true });
      cleanups.push(() => el.removeEventListener('pointerenter', fn));
    } else {
      scheduleMount();
    }
  }

  return {
    recipe,
    analysis,
    mounted,
    seek(timeMs) {
      for (const rec of mounted) {
        const p = sampleStepProgress(rec.step, timeMs);
        rec.inst.setProgress?.(p);
      }
    },
    setScrollProgress(p) {
      const norm = clamp01(Number(p) || 0);
      for (const rec of mounted) {
        const [s0, s1] = rec.step.scrollRange;
        const local = clamp01((norm - s0) / Math.max(0.01, s1 - s0));
        rec.inst.setProgress?.(local);
      }
    },
    pause() { paused = true; mounted.forEach((m) => m.inst.pause?.()); },
    resume() { paused = false; mounted.forEach((m) => m.inst.resume?.()); },
    getTelemetry() {
      const gl = getWebGLBudget();
      const frame = monitor.report();
      const licenses = [...new Set(mounted.map((m) => `${m.meta.id} (${m.meta.license})`))];
      return {
        recipeId: recipe.id,
        mountedCount: mounted.length,
        paused,
        reducedMotion: resolvedEnv.reducedMotion,
        noWebgl: resolvedEnv.noWebgl,
        webgl: gl,
        frame,
        analysis: analysis.summary,
        licenses
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      timers.forEach(clearTimeout);
      timers.clear();
      cleanups.reverse().forEach((fn) => { try { fn(); } catch {} });
      mounted.reverse().forEach((m) => {
        try { m.inst.destroy(); } catch {}
        try { m.undoLayer(); } catch {}
      });
      mounted.length = 0;
    }
  };
}
