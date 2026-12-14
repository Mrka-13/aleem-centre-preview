/**
 * Mechanism 02 · GLSL Refraction Glass (Fluted / Prismatic / Dichroic)
 * Optical refraction, spectral dispersion & Fresnel rim highlight through fluted dielectric glass (WebGL2).
 * Clean-room MIT implementation.
 */
import { createShaderStage, hexToRgbNorm, isReducedMotion } from '../../engines/gl-core.js';
import { attachPointerTracker } from '../../engines/physics-core.js';

export const meta = {
  id: 'glsl-refraction-glass',
  name: 'Verre Cannelé & Réfraction',
  family: 'Rendu graphique',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Audemars Piguet', 'Vercel Optical Prism', 'Codrops Fluted Glass'],
  description: 'Simulation optique de verre cannelé ou lentille prismatique avec indice de réfraction, dispersion spectrale et arêtes spéculaires Fresnel.',
  paramsSchema: {
    baseColor: { type: 'color', label: 'Fond profond', default: '#090a0d' },
    warmLight: { type: 'color', label: 'Source principale', default: '#c8a97e' },
    coolLight: { type: 'color', label: 'Source secondaire', default: '#5d737e' },
    flutes: { type: 'range', label: 'Nombre de cannelures', min: 4, max: 42, step: 1, default: 18 },
    ior: { type: 'range', label: 'Réfraction', min: 0.05, max: 0.85, step: 0.02, default: 0.34 },
    dispersion: { type: 'range', label: 'Dispersion prismatique', min: 0.0, max: 0.14, step: 0.005, default: 0.045 },
    angle: { type: 'range', label: 'Inclinaison (deg)', min: -60, max: 60, step: 1, default: 10 },
    mode: { type: 'range', label: 'Profil (0 cannelé / 1 lentille)', min: 0, max: 1, step: 0.05, default: 0 }
  },
  variants: {
    'fluted-architectural': { label: 'Fluted Architectural', baseColor: '#090a0d', warmLight: '#c8a97e', coolLight: '#495a63', flutes: 18, ior: 0.34, dispersion: 0.035, angle: 8, mode: 0 },
    'prismatic-lens': { label: 'Prismatic Lens', baseColor: '#06080f', warmLight: '#e8d5b7', coolLight: '#73b3d9', flutes: 12, ior: 0.55, dispersion: 0.09, angle: 0, mode: 1 },
    'frosted-dichroic': { label: 'Frosted Dichroic', baseColor: '#121318', warmLight: '#f0a694', coolLight: '#7bf1a8', flutes: 28, ior: 0.42, dispersion: 0.11, angle: -18, mode: 0.25 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.9 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'still-frame', noWebgl: 'repeating-glass-css-fallback' }
};

const FRAG = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uProgress;
uniform float uFlutes;
uniform float uIor;
uniform float uDispersion;
uniform float uAngle;
uniform float uMode;
uniform vec3 uBase;
uniform vec3 uWarm;
uniform vec3 uCool;

vec3 studioBackdrop(vec2 uv, float t) {
  vec2 c1 = vec2(0.32 + sin(t * 0.45) * 0.12 + (uPointer.x - 0.5) * 0.25, 0.52 + cos(t * 0.38) * 0.10 + (uPointer.y - 0.5) * 0.2);
  vec2 c2 = vec2(0.72 + cos(t * 0.32) * 0.14, 0.38 + sin(t * 0.5) * 0.12 + (uProgress - 0.5) * 0.25);
  float d1 = length((uv - c1) * vec2(1.15, 0.82));
  float d2 = length((uv - c2) * vec2(0.95, 1.35));
  float ring = smoothstep(0.035, 0.0, abs(length(uv - vec2(0.5, 0.5)) - (0.26 + 0.04 * sin(t * 0.5))));
  float horizon = exp(-pow((uv.y - (0.48 + (uProgress - 0.5) * 0.18)) * 5.2, 2.0));
  vec3 col = uBase;
  col += uWarm * exp(-d1 * d1 * 6.8) * 1.35;
  col += uCool * exp(-d2 * d2 * 5.4) * 1.1;
  col += mix(uWarm, vec3(1.0), 0.35) * ring * 0.95;
  col += uWarm * horizon * 0.28;
  return col;
}

void main() {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float rad = radians(uAngle);
  mat2 rot = mat2(cos(rad), -sin(rad), sin(rad), cos(rad));
  vec2 p = rot * (vUv - 0.5);

  // Fluted cylinder normal
  float phase = p.x * uFlutes + uProgress * 2.5 + (uPointer.x - 0.5) * 1.8;
  float cell = fract(phase) * 2.0 - 1.0;
  float fluteZ = sqrt(max(0.05, 1.0 - cell * cell * 0.85));
  vec3 nFlute = normalize(vec3(cell, 0.0, fluteZ));

  // Circular optical lens normal
  vec2 lp = (vUv - uPointer) * aspect;
  float lr = length(lp);
  float lensMask = smoothstep(0.46, 0.02, lr);
  vec3 nLens = normalize(vec3(lp * 2.6 * lensMask, sqrt(max(0.1, 1.0 - min(0.9, lr * lr * 2.4)))));

  vec3 N = normalize(mix(nFlute, nLens, uMode));
  vec3 V = vec3(0.0, 0.0, 1.0);
  float fres = fresnelSchlick(max(dot(N, V), 0.0), 0.04);

  vec2 refr = N.xy * uIor * 0.16;
  vec2 disp = N.xy * uDispersion * 0.18;
  vec3 col;
  col.r = studioBackdrop(vUv - refr - disp, uTime).r;
  col.g = studioBackdrop(vUv - refr, uTime).g;
  col.b = studioBackdrop(vUv - refr + disp, uTime).b;

  float edgeSheen = pow(abs(cell), 7.0) * (1.0 - uMode * 0.7);
  col += mix(uWarm, vec3(1.0), 0.6) * (fres * 0.42 + edgeSheen * 0.24);
  float grain = (hash21(gl_FragCoord.xy) - 0.5) * 0.022;
  fragColor = vec4(acesToneMap(col + grain), 1.0);
}
`;

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = {
    ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])),
    ...variant,
    ...options
  };
  let px = 0.5, py = 0.5, progress = 0;
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uBase: hexToRgbNorm(cfg.baseColor),
      uWarm: hexToRgbNorm(cfg.warmLight),
      uCool: hexToRgbNorm(cfg.coolLight),
      uFlutes: Number(cfg.flutes),
      uIor: Number(cfg.ior),
      uDispersion: Number(cfg.dispersion),
      uAngle: Number(cfg.angle),
      uMode: Number(cfg.mode),
      uPointer: [0.5, 0.5],
      uProgress: 0
    },
    onFrame({ applyUniform }) {
      if (tracker) {
        const tx = tracker.state.active ? tracker.state.x : 0.5;
        const ty = tracker.state.active ? 1 - tracker.state.y : 0.5;
        px += (tx - px) * 0.09;
        py += (ty - py) * 0.09;
      }
      applyUniform('uPointer', [px, py]);
      applyUniform('uProgress', progress);
    },
    onFallback(el) {
      const prev = el.style.background;
      el.style.background = `repeating-linear-gradient(${90 + Number(cfg.angle)}deg, rgba(255,255,255,0.06) 0 2px, transparent 2px 26px), radial-gradient(circle at 38% 48%, ${cfg.warmLight}66, ${cfg.baseColor} 72%)`;
      return () => { el.style.background = prev; };
    }
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      stage.setUniform('uBase', hexToRgbNorm(cfg.baseColor));
      stage.setUniform('uWarm', hexToRgbNorm(cfg.warmLight));
      stage.setUniform('uCool', hexToRgbNorm(cfg.coolLight));
      stage.setUniform('uFlutes', Number(cfg.flutes));
      stage.setUniform('uIor', Number(cfg.ior));
      stage.setUniform('uDispersion', Number(cfg.dispersion));
      stage.setUniform('uAngle', Number(cfg.angle));
      stage.setUniform('uMode', Number(cfg.mode));
      stage.renderOnce();
    },
    setProgress(p) {
      progress = Math.max(0, Math.min(1, Number(p) || 0));
      stage.setUniform('uProgress', progress);
      if (isReducedMotion(env)) stage.renderOnce();
    },
    pause: () => stage.pause(),
    resume: () => stage.resume(),
    getMetrics: () => ({ id: meta.id, ...stage.getMetrics(), progress }),
    destroy() {
      tracker?.destroy();
      stage.destroy();
    }
  };
}
