/**
 * Mechanism 05 · GLSL Image Transition
 * Dual-texture WebGL2 image transition plane (editorial curtain, liquid noise morph, micro-tile shutter).
 * Works smoothly with real <img> URLs or procedural editorial fallback plates.
 * Clean-room MIT implementation.
 */
import { createShaderStage, createTextureFromSource, isReducedMotion } from '../../engines/gl-core.js';

export const meta = {
  id: 'glsl-image-transition',
  name: 'Transition Image GLSL',
  family: 'Rendu graphique',
  engine: 'webgl2',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Codrops Distortion Hover Effect (MIT)', 'Obys Agency', 'Dries Van Noten'],
  description: 'Transition bi-texture GPU pilotée au survol, au clic ou au scroll : rideau éditorial, morphing liquide FBM ou volet micro-tuiles.',
  paramsSchema: {
    imageA: { type: 'string', label: 'Image A (URL)', default: '' },
    imageB: { type: 'string', label: 'Image B (URL)', default: '' },
    progress: { type: 'range', label: 'Progression A → B', min: 0, max: 1, step: 0.01, default: 0 },
    mode: { type: 'range', label: 'Style (0 rideau / 1 liquide / 2 tuiles)', min: 0, max: 2, step: 1, default: 1 },
    strength: { type: 'range', label: 'Déformation', min: 0, max: 0.8, step: 0.02, default: 0.28 },
    hoverTrigger: { type: 'boolean', label: 'Basculer au survol', default: true }
  },
  variants: {
    'liquid-morph': { label: 'Liquid Morph', mode: 1, strength: 0.32 },
    'editorial-curtain': { label: 'Editorial Curtain', mode: 0, strength: 0.18 },
    'micro-tile-shutter': { label: 'Micro-Tile Shutter', mode: 2, strength: 0.24 }
  },
  budgets: { webglContexts: 1, targetFps: 60, maxDomNodes: 1, estimatedKb: 4.3 },
  compatibility: { desktop: true, tablet: true, mobile: 'tap-toggle', touch: true, keyboard: true, reducedMotion: 'instant-swap', noWebgl: 'css-opacity-fallback' }
};

const FRAG = `
uniform sampler2D uTexA;
uniform sampler2D uTexB;
uniform vec2 uSizeA;
uniform vec2 uSizeB;
uniform vec2 uResolution;
uniform float uMix;
uniform float uMode;
uniform float uStrength;

vec2 coverUv(vec2 uv, vec2 imgSize, vec2 viewSize) {
  float sRatio = viewSize.x / max(viewSize.y, 1.0);
  float iRatio = imgSize.x / max(imgSize.y, 1.0);
  vec2 scale = sRatio > iRatio ? vec2(1.0, iRatio / sRatio) : vec2(sRatio / iRatio, 1.0);
  return (uv - 0.5) * scale + 0.5;
}

void main() {
  float p = clamp(uMix, 0.0, 1.0);
  float edge = sin(p * 3.14159265);
  vec2 uvA = coverUv(vUv, uSizeA, uResolution);
  vec2 uvB = coverUv(vUv, uSizeB, uResolution);
  float mask = p;

  if (uMode < 0.5) {
    float wave = sin(vUv.y * 8.0) * 0.03 * edge;
    mask = smoothstep(p * 1.25 - 0.25, p * 1.25, vUv.x + wave);
    uvA.x -= p * uStrength * 0.35;
    uvB.x += (1.0 - p) * uStrength * 0.35;
    mask = 1.0 - mask;
  } else if (uMode < 1.5) {
    float n = fbm(vUv * 4.5);
    vec2 disp = vec2(n - 0.5, fbm(vUv * 4.5 + 7.2) - 0.5) * uStrength;
    uvA += disp * p;
    uvB -= disp * (1.0 - p);
    mask = smoothstep(0.0, 1.0, clamp(p * 1.45 + (n - 0.5) * 0.45 - 0.22, 0.0, 1.0));
  } else {
    vec2 grid = floor(vUv * vec2(10.0, 6.0)) / vec2(10.0, 6.0);
    float delay = (grid.x * 0.65 + (1.0 - grid.y) * 0.35) * 0.55;
    float local = clamp((p - delay) / 0.45, 0.0, 1.0);
    uvA.y += (1.0 - cos(local * 1.5707)) * uStrength * 0.12;
    uvB.y -= cos(local * 1.5707) * uStrength * 0.12;
    mask = smoothstep(0.05, 0.95, local);
  }

  vec3 a = texture(uTexA, clamp(uvA, 0.001, 0.999)).rgb;
  vec3 b = texture(uTexB, clamp(uvB, 0.001, 0.999)).rgb;
  fragColor = vec4(mix(a, b, mask), 1.0);
}
`;

function makeProceduralPlate(doc, palette, title) {
  const c = doc.createElement('canvas');
  c.width = 640; c.height = 420;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 640, 420);
  g.addColorStop(0, palette[0]);
  g.addColorStop(0.55, palette[1]);
  g.addColorStop(1, palette[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 420);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(320, 210, 128, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = palette[3];
  ctx.fillRect(210, 120, 220, 180);
  ctx.fillStyle = palette[0];
  ctx.font = '600 18px Georgia, serif';
  ctx.fillText(title, 232, 218);
  return c;
}

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = {
    ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])),
    ...variant,
    ...options
  };
  let targetMix = Number(cfg.progress) || 0;
  let currentMix = targetMix;
  let sizeA = [640, 420];
  let sizeB = [640, 420];
  let texA = null;
  let texB = null;
  let disposed = false;

  const doc = element.ownerDocument;
  const stage = createShaderStage(element, {
    fragment: FRAG,
    env,
    uniforms: {
      uMix: currentMix,
      uMode: Number(cfg.mode),
      uStrength: Number(cfg.strength),
      uSizeA: sizeA,
      uSizeB: sizeB
    },
    onFrame({ gl, applyUniform, getLoc }) {
      const reduced = isReducedMotion(env);
      currentMix = reduced ? targetMix : currentMix + (targetMix - currentMix) * 0.1;
      applyUniform('uMix', currentMix);
      applyUniform('uSizeA', sizeA);
      applyUniform('uSizeB', sizeB);
      if (texA) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texA); gl.uniform1i(getLoc('uTexA'), 0); }
      if (texB) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); gl.uniform1i(getLoc('uTexB'), 1); }
    },
    onFallback(el) {
      const prev = el.style.background;
      el.style.background = cfg.imageA
        ? `center / cover no-repeat url("${cfg.imageA}")`
        : 'linear-gradient(135deg, #1b2824, #c8a97e)';
      return () => { el.style.background = prev; };
    }
  });

  const loadTex = (url, slot, fallbackPlate) => {
    if (!stage.isWebGL) return;
    const upload = (src, w, h) => {
      if (disposed) return;
      const t = stage.trackTexture(createTextureFromSource(stage.gl, src));
      if (slot === 'A') { texA = t; sizeA = [w, h]; }
      else { texB = t; sizeB = [w, h]; }
      stage.renderOnce();
    };
    upload(fallbackPlate, fallbackPlate.width, fallbackPlate.height);
    if (url) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => upload(img, img.naturalWidth || 640, img.naturalHeight || 420);
      img.src = url;
    }
  };

  if (stage.isWebGL) {
    loadTex(cfg.imageA, 'A', makeProceduralPlate(doc, ['#101816', '#2a4740', '#96b3a8', '#efeae0'], 'PLATE 01'));
    loadTex(cfg.imageB, 'B', makeProceduralPlate(doc, ['#241114', '#7a2b35', '#d9957d', '#f5ece6'], 'PLATE 02'));
  }

  const onEnter = () => { if (cfg.hoverTrigger) { targetMix = 1; stage.renderOnce(); } };
  const onLeave = () => { if (cfg.hoverTrigger) { targetMix = 0; stage.renderOnce(); } };
  const onClick = () => { targetMix = targetMix > 0.5 ? 0 : 1; stage.renderOnce(); };
  element.addEventListener('pointerenter', onEnter, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });
  element.addEventListener('click', onClick);

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      const prevA = cfg.imageA, prevB = cfg.imageB;
      Object.assign(cfg, v, next);
      if (next.progress !== undefined) targetMix = Math.max(0, Math.min(1, Number(next.progress) || 0));
      stage.setUniform('uMode', Number(cfg.mode));
      stage.setUniform('uStrength', Number(cfg.strength));
      if (stage.isWebGL && cfg.imageA !== prevA) loadTex(cfg.imageA, 'A', makeProceduralPlate(doc, ['#101816', '#2a4740', '#96b3a8', '#efeae0'], 'PLATE 01'));
      if (stage.isWebGL && cfg.imageB !== prevB) loadTex(cfg.imageB, 'B', makeProceduralPlate(doc, ['#241114', '#7a2b35', '#d9957d', '#f5ece6'], 'PLATE 02'));
      stage.renderOnce();
    },
    setProgress(p) {
      targetMix = Math.max(0, Math.min(1, Number(p) || 0));
      currentMix = targetMix;
      stage.setUniform('uMix', currentMix);
      stage.renderOnce();
    },
    pause: () => stage.pause(),
    resume: () => stage.resume(),
    getMetrics: () => ({ id: meta.id, ...stage.getMetrics(), progress: currentMix }),
    destroy() {
      disposed = true;
      element.removeEventListener('pointerenter', onEnter);
      element.removeEventListener('pointerleave', onLeave);
      element.removeEventListener('click', onClick);
      stage.destroy();
    }
  };
}
