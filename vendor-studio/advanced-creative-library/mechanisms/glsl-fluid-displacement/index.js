/**
 * Mechanism 01 · GLSL Fluid Displacement
 * Interactive curl-advected fluid pigment & pointer ripple UV displacement shader (WebGL2).
 * Clean-room MIT implementation inspired by fluid WebGL showcases (Lusion, Active Theory, Codrops).
 */
import { createShaderStage, hexToRgbNorm, isReducedMotion } from '../../engines/gl-core.js';
import { attachPointerTracker } from '../../engines/physics-core.js';

export const meta = {
  id: 'glsl-fluid-displacement',
  name: 'Fluide & Distorsion GLSL',
  family: 'Rendu graphique',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Lusion', 'Active Theory', 'Codrops WebGL Fluid Studies'],
  description: 'Simulation visuelle de turbulence curl-noise et vagues réactives au pointeur avec dispersion chromatique et rémanence cinétique.',
  paramsSchema: {
    colorA: { type: 'color', label: 'Teinte profonde', default: '#090d14' },
    colorB: { type: 'color', label: 'Pigment médian', default: '#2b5876' },
    colorC: { type: 'color', label: 'Reflet lumineux', default: '#e6b980' },
    intensity: { type: 'range', label: 'Amplitude fluide', min: 0.1, max: 2.0, step: 0.05, default: 0.85 },
    speed: { type: 'range', label: 'Vitesse advection', min: 0.1, max: 2.5, step: 0.05, default: 0.7 },
    scale: { type: 'range', label: 'Échelle volutes', min: 1.0, max: 6.0, step: 0.1, default: 2.8 },
    dispersion: { type: 'range', label: 'Dispersion RVB', min: 0.0, max: 0.08, step: 0.002, default: 0.018 }
  },
  variants: {
    'silk-ripples': { label: 'Silk Ripples', colorA: '#0b0e14', colorB: '#334e68', colorC: '#e2c290', intensity: 0.85, speed: 0.65, scale: 2.6, dispersion: 0.016 },
    'mercury-pool': { label: 'Mercury Pool', colorA: '#0a0a0c', colorB: '#525760', colorC: '#f0f3f7', intensity: 1.25, speed: 0.9, scale: 3.4, dispersion: 0.008 },
    'thermal-ink': { label: 'Thermal Ink', colorA: '#13070c', colorB: '#a4243b', colorC: '#f5b700', intensity: 1.4, speed: 1.15, scale: 2.2, dispersion: 0.032 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 4.1 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'still-frame', noWebgl: 'css-gradient-fallback' }
};

const FRAG = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform vec2 uVelocity;
uniform float uProgress;
uniform float uIntensity;
uniform float uSpeed;
uniform float uScale;
uniform float uDispersion;
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform vec3 uColorC;

vec2 curlWarp(vec2 p, float t) {
  float e = 0.08;
  float n1 = fbm(p + vec2(e, 0.0) + t * 0.25);
  float n2 = fbm(p - vec2(e, 0.0) + t * 0.25);
  float n3 = fbm(p + vec2(0.0, e) - t * 0.2);
  float n4 = fbm(p - vec2(0.0, e) - t * 0.2);
  return vec2(n3 - n4, n2 - n1) / (2.0 * e);
}

vec3 sampleField(vec2 uv, float t, vec2 aspect) {
  vec2 p = (uv - 0.5) * aspect * uScale;
  vec2 d = (uv - uPointer) * aspect;
  float dist = length(d);
  float splat = exp(-dist * dist * 7.5);
  p += uVelocity * splat * 1.45;
  p += (d / (dist + 0.14)) * sin(dist * 16.0 - t * 3.8) * splat * 0.16 * uIntensity;
  vec2 q = curlWarp(p, t);
  vec2 r = curlWarp(p + q * 0.55 * uIntensity + vec2(uProgress * 1.4, -uProgress * 0.8), t * 1.2);
  float f = fbm(p + r * 0.72 * uIntensity);
  float ridge = pow(1.0 - abs(f * 2.0 - 1.0), 2.4);
  vec3 col = mix(uColorA, uColorB, smoothstep(0.18, 0.78, f));
  col = mix(col, uColorC, smoothstep(0.38, 0.95, ridge) * 0.88 + splat * 0.22);
  // Specular caustic sheen from directional virtual light
  float spec = pow(clamp(dot(normalize(vec3(r, 0.45)), normalize(vec3(0.45, 0.65, 0.6))), 0.0, 1.0), 10.0);
  col += uColorC * spec * 0.35 * uIntensity;
  return col;
}

void main() {
  vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  float t = uTime * uSpeed;
  vec2 shift = (uPointer - 0.5) * uDispersion * uIntensity;
  vec3 col;
  col.r = sampleField(vUv + shift, t, aspect).r;
  col.g = sampleField(vUv, t, aspect).g;
  col.b = sampleField(vUv - shift, t, aspect).b;
  float grain = (hash21(gl_FragCoord.xy + fract(uTime) * 100.0) - 0.5) * 0.032;
  col = acesToneMap(col + grain);
  fragColor = vec4(col, 1.0);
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
  let px = 0.5, py = 0.5, vx = 0, vy = 0;
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uColorA: hexToRgbNorm(cfg.colorA),
      uColorB: hexToRgbNorm(cfg.colorB),
      uColorC: hexToRgbNorm(cfg.colorC),
      uIntensity: Number(cfg.intensity),
      uSpeed: Number(cfg.speed),
      uScale: Number(cfg.scale),
      uDispersion: Number(cfg.dispersion),
      uPointer: [0.5, 0.5],
      uVelocity: [0, 0],
      uProgress: 0
    },
    onFrame({ applyUniform }) {
      if (tracker) {
        const tx = tracker.state.active ? tracker.state.x : 0.5;
        const ty = tracker.state.active ? 1 - tracker.state.y : 0.5;
        px += (tx - px) * 0.08;
        py += (ty - py) * 0.08;
        vx += (tracker.state.vx * 0.015 - vx) * 0.14;
        vy += (-tracker.state.vy * 0.015 - vy) * 0.14;
        tracker.state.vx *= 0.86;
        tracker.state.vy *= 0.86;
      }
      applyUniform('uPointer', [px, py]);
      applyUniform('uVelocity', [vx, vy]);
      applyUniform('uProgress', progress);
    },
    onFallback(el) {
      const prev = el.style.background;
      el.style.background = `radial-gradient(circle at 32% 35%, ${cfg.colorC}55 0%, ${cfg.colorB} 46%, ${cfg.colorA} 100%)`;
      return () => { el.style.background = prev; };
    }
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      stage.setUniform('uColorA', hexToRgbNorm(cfg.colorA));
      stage.setUniform('uColorB', hexToRgbNorm(cfg.colorB));
      stage.setUniform('uColorC', hexToRgbNorm(cfg.colorC));
      stage.setUniform('uIntensity', Number(cfg.intensity));
      stage.setUniform('uSpeed', Number(cfg.speed));
      stage.setUniform('uScale', Number(cfg.scale));
      stage.setUniform('uDispersion', Number(cfg.dispersion));
      if (!stage.isWebGL) {
        element.style.background = `radial-gradient(circle at 32% 35%, ${cfg.colorC}55 0%, ${cfg.colorB} 46%, ${cfg.colorA} 100%)`;
      } else {
        stage.renderOnce();
      }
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
