/**
 * Composition Engine · Static/Runtime Conflict Analyzer & Performance Budget Governor
 * Detects:
 *  - Same DOM channel collisions on identical targets
 *  - WebGL2 context over-budget (> maxWebglContexts, hard max 4)
 *  - Pointer-effect saturation (> 2 heavy pointer captures simultaneously)
 *  - Restraint advisories (too many heavy steps stacked together)
 * License: MIT
 */
import { MECHANISM_BY_ID } from '../advanced-creative-library/catalog.js';

export function analyzeRecipe(recipe) {
  const errors = [];
  const warnings = [];
  const steps = recipe.steps || [];
  let webglTotal = 0;
  let pointerHeavy = 0;
  let highWeight = 0;
  let estimatedKb = 5.4; // shared core overhead

  const uniqueMechs = new Set();
  for (let i = 0; i < steps.length; i++) {
    const a = steps[i];
    const ma = MECHANISM_BY_ID[a.mechanism];
    if (!ma) continue;
    webglTotal += ma.webglContexts || 0;
    if (ma.pointer && ma.weight !== 'low') pointerHeavy++;
    if (ma.weight === 'high') highWeight++;
    if (!uniqueMechs.has(a.mechanism)) {
      uniqueMechs.add(a.mechanism);
      estimatedKb += ma.engine === 'webgl2' ? 3.9 : ma.engine === 'canvas2d' ? 3.6 : 2.5;
    }
    for (let j = i + 1; j < steps.length; j++) {
      const b = steps[j];
      const mb = MECHANISM_BY_ID[b.mechanism];
      if (!mb) continue;
      if (a.target === b.target && ma.channel === mb.channel) {
        errors.push({
          code: 'CHANNEL_CONFLICT',
          steps: [a.id, b.id],
          target: a.target,
          channel: ma.channel,
          message: `Conflit de canal "${ma.channel}" sur "${a.target}" entre ${a.mechanism} et ${b.mechanism}.`
        });
      }
      if (a.section && b.section && a.section === b.section && ma.weight === 'high' && mb.weight === 'high') {
        warnings.push({
          code: 'DUAL_HEAVY_SECTION',
          steps: [a.id, b.id],
          section: a.section,
          message: `Deux mécanismes GPU lourds partagent la section "${a.section}". Privilégier 1 point focal par écran.`
        });
      }
    }
  }

  const limit = recipe.budgets?.maxWebglContexts ?? 4;
  if (webglTotal > limit) {
    errors.push({
      code: 'WEBGL_BUDGET_EXCEEDED',
      actual: webglTotal,
      limit,
      message: `Budget WebGL dépassé (${webglTotal} > ${limit} contextes autorisés).`
    });
  }
  if (pointerHeavy > 2) {
    warnings.push({
      code: 'POINTER_OVERLOAD',
      count: pointerHeavy,
      message: `${pointerHeavy} effets pointeur lourds actifs simultanément : risque de fatigue visuelle et de compétition gestuelle.`
    });
  }
  if (highWeight > 2) {
    warnings.push({
      code: 'RESTRAINT_ADVISORY',
      count: highWeight,
      message: `${highWeight} mécanismes de poids élevé : insérer des sections calmes entre les temps forts.`
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    summary: {
      stepCount: steps.length,
      uniqueMechanisms: uniqueMechs.size,
      webglContexts: webglTotal,
      webglLimit: limit,
      estimatedKb: Math.round(estimatedKb * 10) / 10,
      restraintLevel: highWeight === 0 && webglTotal === 0 ? 'minimal-editorial' : webglTotal <= 1 && highWeight <= 1 ? 'balanced-signature' : 'immersive-showcase'
    }
  };
}
