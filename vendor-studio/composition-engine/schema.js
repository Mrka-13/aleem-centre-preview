/**
 * Composition Engine · Recipe v2 Schema Validation & V1 Migration
 * License: MIT
 */
import { MECHANISM_BY_ID } from '../advanced-creative-library/catalog.js';

export const VALID_TRIGGERS = new Set([
  'load', 'inview', 'scroll-scrub', 'scroll-velocity',
  'pointer-move', 'pointer-proximity', 'hover', 'click', 'drag', 'scene-change'
]);

export const VALID_LAYERS = new Set(['ground', 'mid', 'focal', 'ui', 'overlay']);

export const VALID_EASINGS = new Set([
  'linear', 'snapSettle', 'softLand', 'accelExit', 'glide', 'expoOut',
  'fluidFast', 'fluidModerate', 'fluidSlow'
]);

const V1_TO_V2_MAP = {
  kinetic: 'typo-kinetic-choreography',
  pressure: 'typo-variable-proximity',
  words: 'typo-morph-scramble',
  'scroll-text': 'typo-kinetic-choreography',
  'path-text': 'typo-svg-path-marquee',
  horizontal: 'cinema-horizontal-filmstrip',
  parallax: 'spatial-layered-card-3d',
  sequence: 'cinema-frame-sequence',
  sticky: 'cinema-pinned-chapters',
  path: 'typo-svg-path-marquee',
  magnet: 'physics-magnetic-field',
  trail: 'interaction-contextual-cursor',
  'distort-hover': 'glsl-image-transition',
  reveal: 'interaction-contextual-cursor',
  elastic: 'physics-spring-gesture-sheet',
  liquid: 'glsl-fluid-displacement',
  'liquid-image': 'glsl-fluid-displacement',
  glass: 'glsl-refraction-glass',
  'glass-refraction': 'glsl-refraction-glass',
  metal: 'spatial-webgl-sculpture',
  particles: 'physics-particle-constellation',
  texture: 'glsl-procedural-atmosphere',
  object3d: 'spatial-webgl-sculpture',
  orbit: 'spatial-cylindrical-carousel',
  stack: 'cinema-depth-stack-cards',
  perspective: 'spatial-layered-card-3d',
  camera: 'spatial-camera-corridor',
  'camera-scene': 'spatial-camera-corridor',
  morph: 'cinema-shaped-portal-wipe',
  pages: 'transition-seamless-scene',
  mask: 'cinema-shaped-portal-wipe',
  grid: 'layout-flip-morph-grid',
  rebuild: 'glsl-image-transition',
  'rebuild-image': 'glsl-image-transition'
};

export function migrateV1Recipe(v1) {
  if (!v1 || v1.version !== 1 || !Array.isArray(v1.steps)) {
    throw new Error('Recette v1 invalide pour migration.');
  }
  return {
    version: 2,
    id: (v1.name || 'migrated').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'migrated',
    name: String(v1.name || 'Recette migrée v1 → v2').slice(0, 100),
    context: { universe: 'Migré V1.3', emotion: 'À préciser', surfaceMode: 'Experience', migratedFromV1: true },
    budgets: { maxWebglContexts: 4, targetFps: 60, maxFrameP95Ms: 24, maxAdjacentFocalBeats: 1 },
    steps: v1.steps.map((s, idx) => ({
      id: `step-${idx + 1}`,
      mechanism: V1_TO_V2_MAP[s.id] || 'typo-kinetic-choreography',
      target: s.target,
      layer: 'focal',
      trigger: s.trigger || 'load',
      at: Number(s.at) || 0,
      duration: Number(s.duration) || 800,
      easing: 'snapSettle',
      options: s.options && typeof s.options === 'object' ? { ...s.options } : {}
    }))
  };
}

function parseOffset(at, cursor) {
  if (typeof at === 'number' && Number.isFinite(at) && at >= 0 && at <= 120000) return at;
  if (typeof at === 'string') {
    const m = at.trim().match(/^([+-])=(\d+(?:\.\d+)?)$/);
    if (m) {
      const delta = Number(m[2]) * (m[1] === '+' ? 1 : -1);
      return Math.max(0, Math.min(120000, cursor + delta));
    }
  }
  return 0;
}

export function validateRecipe(input, { allowKnownOnly = true } = {}) {
  const source = input && input.version === 1 ? migrateV1Recipe(input) : input;
  if (!source || source.version !== 2 || !Array.isArray(source.steps) || source.steps.length > 40) {
    throw new Error('La recette v2 doit déclarer version: 2 et au plus 40 étapes.');
  }
  let cursor = 0;
  const steps = source.steps.map((step, idx) => {
    if (!step || typeof step.mechanism !== 'string') {
      throw new Error(`Mécanisme manquant à l’étape ${idx + 1}.`);
    }
    if (allowKnownOnly && !Object.hasOwn(MECHANISM_BY_ID, step.mechanism)) {
      throw new Error(`Mécanisme inconnu à l’étape ${idx + 1} : ${step.mechanism}`);
    }
    if (typeof step.target !== 'string' || !step.target.trim() || step.target.length > 200) {
      throw new Error(`Sélecteur cible invalide à l’étape ${idx + 1}.`);
    }
    const trigger = step.trigger || 'load';
    if (!VALID_TRIGGERS.has(trigger)) {
      throw new Error(`Déclencheur invalide à l’étape ${idx + 1} : ${trigger}`);
    }
    const layer = step.layer || 'focal';
    if (!VALID_LAYERS.has(layer)) {
      throw new Error(`Couche graphique invalide à l’étape ${idx + 1} : ${layer}`);
    }
    const duration = step.duration === undefined ? 700 : Number(step.duration);
    if (!Number.isFinite(duration) || duration < 0 || duration > 30000) {
      throw new Error(`Durée invalide à l’étape ${idx + 1}.`);
    }
    const resolvedAt = parseOffset(step.at ?? 0, cursor);
    cursor = resolvedAt + duration;

    const scrollRange = Array.isArray(step.scrollRange) && step.scrollRange.length === 2
      ? [Math.max(0, Math.min(1, Number(step.scrollRange[0]) || 0)), Math.max(0, Math.min(1, Number(step.scrollRange[1]) || 1))]
      : [0, 1];
    const easing = typeof step.easing === 'string' && VALID_EASINGS.has(step.easing) ? step.easing : 'snapSettle';
    const options = step.options && typeof step.options === 'object' && !Array.isArray(step.options) ? { ...step.options } : {};

    return {
      id: typeof step.id === 'string' && step.id.trim() ? step.id.trim().slice(0, 60) : `step-${idx + 1}`,
      mechanism: step.mechanism,
      variant: typeof step.variant === 'string' ? step.variant : undefined,
      target: step.target.trim(),
      section: typeof step.section === 'string' ? step.section.trim() : undefined,
      layer,
      trigger,
      at: step.at ?? 0,
      resolvedAt,
      duration,
      easing,
      scrollRange,
      scrollMode: step.scrollMode === 'pin' ? 'pin' : 'traverse',
      smoothing: Number.isFinite(Number(step.smoothing)) ? Math.max(0.05, Math.min(1, Number(step.smoothing))) : 0.14,
      trajectory: step.trajectory && typeof step.trajectory === 'object' ? { ...step.trajectory } : undefined,
      options
    };
  });

  const budgets = {
    maxWebglContexts: Math.max(0, Math.min(4, Number(source.budgets?.maxWebglContexts ?? 4))),
    targetFps: Math.max(24, Math.min(120, Number(source.budgets?.targetFps ?? 60))),
    maxFrameP95Ms: Math.max(10, Math.min(60, Number(source.budgets?.maxFrameP95Ms ?? 24))),
    allowMobileWebgl: source.budgets?.allowMobileWebgl !== false
  };

  return {
    version: 2,
    id: typeof source.id === 'string' && source.id.trim() ? source.id.trim().slice(0, 80) : 'custom-recipe',
    name: typeof source.name === 'string' ? source.name.slice(0, 100) : 'Composition sans titre',
    context: source.context && typeof source.context === 'object' ? { ...source.context } : {},
    budgets,
    transitions: source.transitions && typeof source.transitions === 'object' ? { ...source.transitions } : { mode: 'cross-dissolve', durationMs: 360 },
    totalDurationMs: steps.reduce((mx, s) => Math.max(mx, s.resolvedAt + s.duration), 0),
    steps
  };
}
