/**
 * Mechanism 03 · GLSL Procedural Atmosphere
 * HDR domain-warped FBM volumetric field, light beams, caustics & mineral strata with ACES tone map.
 * Clean-room MIT implementation.
 */
import { createShaderStage, hexToRgbNorm, isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'glsl-procedural-atmosphere',
  name: 'Atmosphère Procédurale HDR',
  family: 'Rendu graphique',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['xAI Cosmic Light', 'The Book of Shaders', 'monopo Tokyo'],
  description: 'Champ atmosphérique procédural en HDR linéaire avec bruit FBM déformé par domaine, faisceaux volumétriques, strates minérales ou caustiques.',
  paramsSchema: {
    skyDark: { type: 'color', label: 'Ombre atmosphérique', default: '#071412' },
    midTone: { type: 'color', label: 'Couche médiane', default: '#224f44' },
    glowTone: { type: 'color', label: 'Lumière dominante', default: '#c9e4ca' },
    density: { type: 'range', label: 'Densité FBM', min: 0.6, max: 4.0, step: 0.1, default: 2.1 },
    speed: { type: 'range', label: 'Dérive lente', min: 0.05, max: 1.8, step: 0.05, default: 0.35 },
    rays: { type: 'range', label: 'Rayons volumétriques', min: 0, max: 1.5, step: 0.05, default: 0.65 },
    grain: { type: 'range', label: 'Grain argentique', min: 0, max: 0.08, step: 0.005, default: 0.028 }
  },
  variants: {
    'abyssal-caustics': { label: 'Abyssal Caustics', skyDark: '#071514', midTone: '#1f534c', glowTone: '#bce0d6', density: 2.5, speed: 0.42, rays: 0.85, grain: 0.025 },
    'volumetric-dawn': { label: 'Volumetric Dawn', skyDark: '#161113', midTone: '#6b4238', glowTone: '#f4d3a1', density: 1.6, speed: 0.25, rays: 1.05, grain: 0.03 },
    'mineral-strata': { label: 'Mineral Strata', skyDark: '#1c1a17', midTone: '#6f6558', glowTone: '#e8dfd1', density: 3.3, speed: 0.16, rays: 0.2, grain: 0.04 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.4 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'still-frame', noWebgl: 'layered-gradient-fallback' }
};

const FRAG = `
uniform float uTime;
uniform vec2 uResolution;
uniform float uProgress;
uniform float uDensity;
uniform float uSpeed;
uniform float uRays;
uniform float uGrain;
uniform vec3 uDark;
uniform vec3 uMid;
uniform vec3 uGlow;

void main() {
  vec2 uv = vUv;
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float t = uTime * uSpeed;
  vec2 p = (uv - 0.5) * aspect * uDensity;
  float nA = fbm(p + vec2(t * 0.35, -t * 0.18 + uProgress * 0.8));
  float nB = fbm(p * 1.45 + vec2(nA * 1.6, -nA * 1.1) - vec2(t * 0.22, 0.0));
  float caustic = pow(1.0 - abs(nB * 2.0 - 1.0), 3.1);

  // Soft angled volumetric god-rays anchored above top edge
  vec2 rayUv = vec2(uv.x - (1.0 - uv.y) * 0.28, uv.y * 0.22);
  float beam = pow(fbm(rayUv * vec2(6.5, 1.8) + vec2(t * 0.3, 0.0)), 2.2) * smoothstep(0.0, 0.92, uv.y);

  vec3 col = mix(uDark, uMid, smoothstep(0.15, 0.82, nA));
  col = mix(col, uGlow, caustic * 0.62);
  col += uGlow * beam * uRays * 0.95;
  float vig = smoothstep(1.18, 0.22, length((uv - 0.5) * aspect));
  col *= mix(0.68, 1.08, vig);
  col += (hash21(gl_FragCoord.xy + fract(uTime) * 53.0) - 0.5) * uGrain;
  fragColor = vec4(acesToneMap(col), 1.0);
}
`;

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = {
    ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])),
    ...variant,
    ...options
  };
  let progress = 0;

  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uDark: hexToRgbNorm(cfg.skyDark),
      uMid: hexToRgbNorm(cfg.midTone),
      uGlow: hexToRgbNorm(cfg.glowTone),
      uDensity: Number(cfg.density),
      uSpeed: Number(cfg.speed),
      uRays: Number(cfg.rays),
      uGrain: Number(cfg.grain),
      uProgress: 0
    },
    onFallback(el) {
      const prev = el.style.background;
      el.style.background = `linear-gradient(155deg, ${cfg.glowTone}44 0%, ${cfg.midTone} 48%, ${cfg.skyDark} 100%)`;
      return () => { el.style.background = prev; };
    }
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      stage.setUniform('uDark', hexToRgbNorm(cfg.skyDark));
      stage.setUniform('uMid', hexToRgbNorm(cfg.midTone));
      stage.setUniform('uGlow', hexToRgbNorm(cfg.glowTone));
      stage.setUniform('uDensity', Number(cfg.density));
      stage.setUniform('uSpeed', Number(cfg.speed));
      stage.setUniform('uRays', Number(cfg.rays));
      stage.setUniform('uGrain', Number(cfg.grain));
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
    destroy: () => stage.destroy()
  };
}
