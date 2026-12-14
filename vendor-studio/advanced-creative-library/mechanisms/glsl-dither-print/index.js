/**
 * Mechanism 04 · GLSL Dither & Editorial Print Pass
 * Ordered Bayer 8x8, Swiss radial halftone & copperplate line engraving over procedural relief (WebGL2).
 * Clean-room MIT implementation.
 */
import { createShaderStage, hexToRgbNorm, isReducedMotion } from '../../engines/gl-core.js';
import { attachPointerTracker } from '../../engines/physics-core.js';

export const meta = {
  id: 'glsl-dither-print',
  name: 'Trame Bayer & Gravure GLSL',
  family: 'Rendu graphique',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Nothing Tech Dot Matrix', 'Darkroom Engineering', 'Swiss Print Halftones'],
  description: 'Trame ordonnée Bayer 8×8, demi-teinte suisse ou taille-douce gravée illuminée dynamiquement par le pointeur.',
  paramsSchema: {
    paperColor: { type: 'color', label: 'Papier / Fond', default: '#060809' },
    inkColor: { type: 'color', label: 'Encre active', default: '#7bf1a8' },
    cellSize: { type: 'range', label: 'Pas de trame (px)', min: 2, max: 14, step: 1, default: 4 },
    pattern: { type: 'range', label: 'Mode (0 Bayer / 1 Halftone / 2 Gravure)', min: 0, max: 2, step: 1, default: 0 },
    contrast: { type: 'range', label: 'Contraste tonal', min: 0.6, max: 2.2, step: 0.05, default: 1.25 },
    speed: { type: 'range', label: 'Ondulation relief', min: 0.0, max: 1.8, step: 0.05, default: 0.5 }
  },
  variants: {
    'bayer-terminal': { label: 'Bayer 8×8 Terminal', paperColor: '#060809', inkColor: '#7bf1a8', cellSize: 4, pattern: 0, contrast: 1.25, speed: 0.45 },
    'swiss-halftone': { label: 'Swiss Halftone', paperColor: '#efece4', inkColor: '#0e0e0e', cellSize: 8, pattern: 1, contrast: 1.4, speed: 0.3 },
    'copperplate-engrave': { label: 'Engraved Copperplate', paperColor: '#161210', inkColor: '#d9b08c', cellSize: 6, pattern: 2, contrast: 1.35, speed: 0.25 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.5 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'still-frame', noWebgl: 'css-halftone-fallback' }
};

const FRAG = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uProgress;
uniform float uCell;
uniform float uPattern;
uniform float uContrast;
uniform float uSpeed;
uniform vec3 uPaper;
uniform vec3 uInk;

float relief(vec2 uv, float t) {
  vec2 asp = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
  vec2 c = (uv - vec2(0.5)) * asp;
  float r = length(c);
  float wave = sin(r * 13.0 - t * 2.2 - uProgress * 4.0) * 0.5 + 0.5;
  float field = fbm(c * 2.6 + vec2(t * 0.25, -t * 0.15));
  float spot = exp(-dot((uv - uPointer) * asp, (uv - uPointer) * asp) * 4.8);
  float lum = mix(field, wave, 0.38) * 0.72 + spot * 0.52;
  return clamp((lum - 0.5) * uContrast + 0.5, 0.0, 1.0);
}

void main() {
  float t = uTime * uSpeed;
  float cell = max(2.0, uCell);
  vec2 snappedUv = (floor(gl_FragCoord.xy / cell) + 0.5) * cell / uResolution;
  float lum = relief(snappedUv, t);
  float bit = 0.0;

  if (uPattern < 0.5) {
    float threshold = bayer8(floor(gl_FragCoord.xy / cell));
    bit = step(threshold, lum);
  } else if (uPattern < 1.5) {
    vec2 local = fract(gl_FragCoord.xy / cell) - 0.5;
    float radius = sqrt(lum) * 0.52;
    bit = smoothstep(radius + 0.06, radius - 0.06, length(local));
  } else {
    float y = gl_FragCoord.y / cell + sin(gl_FragCoord.x * 0.025 + lum * 4.2) * 0.85;
    float stripe = abs(fract(y) - 0.5);
    bit = smoothstep(lum * 0.48 + 0.04, lum * 0.48 - 0.04, stripe);
  }

  fragColor = vec4(mix(uPaper, uInk, bit), 1.0);
}
`;

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = {
    ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])),
    ...variant,
    ...options
  };
  let px = 0.55, py = 0.45, progress = 0;
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uPaper: hexToRgbNorm(cfg.paperColor),
      uInk: hexToRgbNorm(cfg.inkColor),
      uCell: Number(cfg.cellSize),
      uPattern: Number(cfg.pattern),
      uContrast: Number(cfg.contrast),
      uSpeed: Number(cfg.speed),
      uPointer: [px, py],
      uProgress: 0
    },
    onFrame({ applyUniform }) {
      if (tracker && tracker.state.active) {
        px += (tracker.state.x - px) * 0.12;
        py += (1 - tracker.state.y - py) * 0.12;
      }
      applyUniform('uPointer', [px, py]);
      applyUniform('uProgress', progress);
    },
    onFallback(el) {
      const prev = el.style.background;
      el.style.background = `radial-gradient(${cfg.inkColor}44 1px, transparent 1px) 0 0 / 8px 8px, ${cfg.paperColor}`;
      return () => { el.style.background = prev; };
    }
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      stage.setUniform('uPaper', hexToRgbNorm(cfg.paperColor));
      stage.setUniform('uInk', hexToRgbNorm(cfg.inkColor));
      stage.setUniform('uCell', Number(cfg.cellSize));
      stage.setUniform('uPattern', Number(cfg.pattern));
      stage.setUniform('uContrast', Number(cfg.contrast));
      stage.setUniform('uSpeed', Number(cfg.speed));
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
