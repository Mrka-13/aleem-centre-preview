/**
 * Mechanism 12 · Spatial WebGL2 Raymarched SDF Sculpture
 * Real-time 3D signed-distance-field sculpture (crystalline octa-torus / liquid metal metaballs)
 * with smooth-min boolean blending, 3-point PBR studio lighting, Fresnel rim & ACES tone mapping.
 * Clean-room MIT implementation inspired by Inigo Quilez SDF mathematics, Lusion & Resend.
 */
import { createShaderStage, hexToRgbNorm, isReducedMotion } from '../../engines/gl-core.js';
import { attachPointerTracker } from '../../engines/physics-core.js';

export const meta = {
  id: 'spatial-webgl-sculpture',
  name: 'Sculpture 3D SDF Raymarchée',
  family: 'Espaces tridimensionnels',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0 (SDF formulas: public mathematical primitives)',
  inspiration: ['Inigo Quilez SDF Primitives', 'Lusion', 'Resend 3D Hero'],
  description: 'Objet sculptural 3D raymarché en temps réel (métaballes liquides, cristal optique ou tore métallique) avec éclairage studio 3 points et rotation réactive.',
  paramsSchema: {
    bgColor: { type: 'color', label: 'Fond scène', default: '#060809' },
    albedo: { type: 'color', label: 'Matière principale', default: '#192622' },
    rimColor: { type: 'color', label: 'Reflet spéculaire / rim', default: '#7bf1a8' },
    fillColor: { type: 'color', label: 'Lumière d’appoint', default: '#c8d6e5' },
    shape: { type: 'range', label: 'Forme (0 cristal / 1 métal / 2 métaballes)', min: 0, max: 2, step: 1, default: 0 },
    speed: { type: 'range', label: 'Rotation', min: 0, max: 2.0, step: 0.05, default: 0.55 },
    morph: { type: 'range', label: 'Amplitude morphing', min: 0, max: 1.0, step: 0.05, default: 0.45 }
  },
  variants: {
    'crystalline-artifact': { label: 'Crystalline Artifact', bgColor: '#060809', albedo: '#142420', rimColor: '#7bf1a8', fillColor: '#90c2e7', shape: 0, speed: 0.5, morph: 0.42 },
    'liquid-metal-totem': { label: 'Liquid Metal Totem', bgColor: '#0a0a0c', albedo: '#2d3138', rimColor: '#f2ece1', fillColor: '#c8a97e', shape: 1, speed: 0.45, morph: 0.35 },
    'organic-metaballs': { label: 'Organic Metaballs', bgColor: '#0d090c', albedo: '#3a1f2d', rimColor: '#f4a261', fillColor: '#e9c46a', shape: 2, speed: 0.72, morph: 0.78 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 4.5 },
  compatibility: { desktop: true, tablet: true, mobile: 'adapted', touch: true, keyboard: true, reducedMotion: 'hero-still-render', noWebgl: 'svg-monolith-fallback' }
};

const FRAG = `
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uPointer;
uniform float uProgress;
uniform float uShape;
uniform float uSpeed;
uniform float uMorph;
uniform vec3 uBg;
uniform vec3 uAlbedo;
uniform vec3 uRim;
uniform vec3 uFill;

mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}

float sdRoundBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float map(vec3 p) {
  float t = uTime * uSpeed;
  p.xz *= rot2(t * 0.6 + (uPointer.x - 0.5) * 2.0 + uProgress * 3.14);
  p.xy *= rot2(t * 0.36 + (uPointer.y - 0.5) * 1.3);

  if (uShape < 0.5) {
    vec3 q = p;
    q.xy *= rot2(p.z * (0.55 + 0.45 * uMorph));
    float core = sdRoundBox(q, vec3(0.62, 0.62, 0.62), 0.28);
    float ringA = sdTorus(p.xzy, vec2(1.06, 0.135));
    float ringB = sdTorus(p.yxz, vec2(0.88 + 0.06 * sin(t * 1.4), 0.105));
    float cavity = length(p) - (0.52 + 0.05 * cos(t * 1.6));
    float shell = max(core, -cavity * 0.35);
    return smin(smin(shell, ringA, 0.28), ringB, 0.24);
  } else if (uShape < 1.5) {
    vec3 q = p;
    q.xz *= rot2(p.y * (1.3 * uMorph + 0.4));
    float tor = sdTorus(q, vec2(0.84, 0.29));
    float core = length(p) - 0.52;
    return smin(tor, core, 0.36);
  } else {
    float s1 = length(p - vec3(sin(t) * 0.62, cos(t * 1.3) * 0.42, 0.0)) - 0.56;
    float s2 = length(p - vec3(-cos(t * 0.9) * 0.65, sin(t * 1.1) * 0.45, sin(t) * 0.35)) - 0.5;
    float s3 = length(p - vec3(0.0, sin(t * 1.5) * 0.58, -cos(t * 0.8) * 0.5)) - 0.46;
    return smin(smin(s1, s2, 0.48), s3, 0.48);
  }
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0012, -0.0012);
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

void main() {
  vec2 uv = (gl_FragCoord.xy - 0.5 * uResolution) / max(uResolution.y, 1.0);
  vec3 ro = vec3(0.0, 0.0, 4.15);
  vec3 rd = normalize(vec3(uv, -1.55));

  // Continuous optical bloom fading cleanly into page background
  float r2 = dot(uv, uv);
  vec3 col = uBg + uRim * exp(-r2 * 4.8) * 0.16 * smoothstep(0.55, 0.05, r2);
  float dist = 0.0;
  bool hit = false;
  for (int i = 0; i < 48; i++) {
    float d = map(ro + rd * dist);
    if (d < 0.0015) { hit = true; break; }
    dist += d;
    if (dist > 8.5) break;
  }

  if (hit) {
    vec3 p = ro + rd * dist;
    vec3 N = calcNormal(p);
    vec3 V = -rd;
    vec3 L1 = normalize(vec3(1.8, 2.2, 2.5));
    vec3 L2 = normalize(vec3(-2.4, -0.8, 1.4));
    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);
    vec3 H1 = normalize(L1 + V);
    float spec1 = pow(max(dot(N, H1), 0.0), 48.0);
    float fres = fresnelSchlick(max(dot(N, V), 0.0), 0.06);
    float ao = clamp(map(p + N * 0.16) / 0.16, 0.15, 1.0);
    col = uAlbedo * (0.28 + diff1 * 1.15) * ao;
    col += uFill * diff2 * 0.45 * ao;
    col += mix(uRim, vec3(1.0), 0.35) * spec1 * 1.55;
    col += uRim * fres * 1.25;
  }
  col += (hash21(gl_FragCoord.xy) - 0.5) * 0.018;
  fragColor = vec4(acesToneMap(col), 1.0);
}
`;

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  let px = 0.5, py = 0.5, progress = 0;
  const tracker = isReducedMotion(env) ? null : attachPointerTracker(element);

  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uBg: hexToRgbNorm(cfg.bgColor),
      uAlbedo: hexToRgbNorm(cfg.albedo),
      uRim: hexToRgbNorm(cfg.rimColor),
      uFill: hexToRgbNorm(cfg.fillColor),
      uShape: Number(cfg.shape),
      uSpeed: Number(cfg.speed),
      uMorph: Number(cfg.morph),
      uPointer: [0.5, 0.5],
      uProgress: 0
    },
    onFrame({ applyUniform }) {
      if (tracker && tracker.state.active) {
        px += (tracker.state.x - px) * 0.08;
        py += (1 - tracker.state.y - py) * 0.08;
      }
      applyUniform('uPointer', [px, py]);
      applyUniform('uProgress', progress);
    },
    onFallback(el) {
      const wrap = el.ownerDocument.createElement('div');
      wrap.setAttribute('aria-hidden', 'true');
      wrap.style.cssText = `position:absolute;inset:0;display:grid;place-items:center;background:radial-gradient(circle at 50% 45%, ${cfg.rimColor}33, ${cfg.bgColor} 68%);pointer-events:none;z-index:0;`;
      wrap.innerHTML = `<svg width="220" height="220" viewBox="0 0 220 220" fill="none"><polygon points="110,18 194,110 110,202 26,110" stroke="${cfg.rimColor}" stroke-width="1.5" fill="${cfg.albedo}" fill-opacity="0.72"/><circle cx="110" cy="110" r="68" stroke="${cfg.fillColor}" stroke-opacity="0.45" stroke-width="1"/></svg>`;
      el.prepend(wrap);
      return () => wrap.remove();
    }
  });

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      stage.setUniform('uBg', hexToRgbNorm(cfg.bgColor));
      stage.setUniform('uAlbedo', hexToRgbNorm(cfg.albedo));
      stage.setUniform('uRim', hexToRgbNorm(cfg.rimColor));
      stage.setUniform('uFill', hexToRgbNorm(cfg.fillColor));
      stage.setUniform('uShape', Number(cfg.shape));
      stage.setUniform('uSpeed', Number(cfg.speed));
      stage.setUniform('uMorph', Number(cfg.morph));
      stage.renderOnce();
    },
    setProgress(p) { progress = Math.max(0, Math.min(1, Number(p) || 0)); stage.setUniform('uProgress', progress); stage.renderOnce(); },
    pause: () => stage.pause(),
    resume: () => stage.resume(),
    getMetrics: () => ({ id: meta.id, ...stage.getMetrics(), progress }),
    destroy() { tracker?.destroy(); stage.destroy(); }
  };
}
