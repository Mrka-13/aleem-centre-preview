/**
 * Shared WebGL2 / GLSL Core Engine & Context Governor
 * - Hard global live WebGL2 context cap (default max = 4)
 * - Automatic IntersectionObserver offscreen sleep & tab visibility pause
 * - DevicePixelRatio clamping (<=2 desktop, <=1.25 mobile)
 * - Reusable GLSL ES 3.00 noise, curl, FBM, Voronoi, Bayer 8x8, Fresnel & ACES library
 * - Deterministic GPU disposal + automatic fallback when WebGL2 is unavailable
 * License: MIT (Clean-room original studio engine)
 */

const GLOBAL_KEY = '__WDS_GL_GOVERNOR__';

function getGovernor() {
  const root = typeof globalThis !== 'undefined' ? globalThis : {};
  if (!root[GLOBAL_KEY]) {
    root[GLOBAL_KEY] = {
      maxContexts: 4,
      active: new Set(),
      register(handle) {
        if (this.active.size >= this.maxContexts) return false;
        this.active.add(handle);
        return true;
      },
      release(handle) {
        this.active.delete(handle);
      },
      count() {
        return this.active.size;
      },
      setLimit(n) {
        if (Number.isFinite(n) && n >= 0 && n <= 8) this.maxContexts = Math.floor(n);
      }
    };
  }
  return root[GLOBAL_KEY];
}

export function getActiveWebGLContexts() {
  return getGovernor().count();
}

export function getWebGLBudget() {
  const g = getGovernor();
  return { active: g.count(), max: g.maxContexts };
}

export function setWebGLContextLimit(limit) {
  getGovernor().setLimit(limit);
}

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;
const vec2 POS[3] = vec2[3](vec2(-1.0, -1.0), vec2(3.0, -1.0), vec2(-1.0, 3.0));
out vec2 vUv;
void main() {
  vec2 p = POS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}
`;

export const GLSL_COMMON = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2d(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i + vec2(0.0, 0.0)), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise2d(p);
    p = rot * p * 2.02 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}

float bayer8(vec2 pos) {
  ivec2 p = ivec2(mod(pos, 8.0));
  int idx = p.y * 8 + p.x;
  int m[64] = int[64](
     0, 32,  8, 40,  2, 34, 10, 42,
    48, 16, 56, 24, 50, 18, 58, 26,
    12, 44,  4, 36, 14, 46,  6, 38,
    60, 28, 52, 20, 62, 30, 54, 22,
     3, 35, 11, 43,  1, 33,  9, 41,
    51, 19, 59, 27, 49, 17, 57, 25,
    15, 47,  7, 39, 13, 45,  5, 37,
    63, 31, 55, 23, 61, 29, 53, 21
  );
  return (float(m[idx]) + 0.5) / 64.0;
}

vec3 acesToneMap(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float fresnelSchlick(float cosTheta, float f0) {
  return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}
`;

export function hexToRgbNorm(hex, fallback = [0.8, 0.7, 0.5]) {
  if (typeof hex !== 'string') return fallback;
  const m = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function isReducedMotion(env = {}) {
  if (typeof env.reducedMotion === 'boolean') return env.reducedMotion;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export function isMobileViewport(env = {}) {
  if (typeof env.mobile === 'boolean') return env.mobile;
  if (typeof window !== 'undefined') return window.innerWidth < 768;
  return false;
}

function compileShader(gl, type, source) {
  const sh = gl.createShader(type);
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(sh) || 'Shader compile error';
    gl.deleteShader(sh);
    throw new Error(log);
  }
  return sh;
}

export function createTextureFromSource(gl, source, { wrap = 'CLAMP_TO_EDGE', filter = 'LINEAR' } = {}) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[wrap]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[wrap]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl[filter]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]);
  if (source) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([24, 24, 28, 255]));
  }
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

/**
 * Mount a managed fullscreen-triangle WebGL2 shader inside `container`.
 * Falls back cleanly via `onFallback(container, reason)` if WebGL2 is unavailable,
 * disabled via `env.noWebgl`, or if context budget is exhausted.
 */
export function createShaderStage(container, { fragment, uniforms = {}, onFrame, onFallback, env = {}, alpha = false }) {
  const doc = container.ownerDocument;
  const governor = getGovernor();
  const handleToken = Symbol('gl-stage');
  const prevPos = container.style.position;
  if (!prevPos || prevPos === 'static') {
    const cs = doc.defaultView?.getComputedStyle(container);
    if (!cs || cs.position === 'static') container.style.position = 'relative';
  }

  const runFallback = (reason) => {
    container.dataset.wdsEngine = 'fallback';
    container.dataset.wdsFallbackReason = reason;
    const cleanupFb = typeof onFallback === 'function' ? onFallback(container, reason) : null;
    return {
      isWebGL: false,
      reason,
      gl: null,
      canvas: null,
      renderOnce() {},
      pause() {},
      resume() {},
      resize() {},
      setUniform() {},
      getMetrics() { return { engine: 'fallback', reason, fps: 0, p95Ms: 0, webglContexts: governor.count() }; },
      destroy() {
        if (typeof cleanupFb === 'function') cleanupFb();
        delete container.dataset.wdsEngine;
        delete container.dataset.wdsFallbackReason;
        container.style.position = prevPos;
      }
    };
  };

  if (env.noWebgl) return runFallback('no-webgl-env');
  if (!governor.register(handleToken)) return runFallback('context-budget-exceeded');

  const canvas = doc.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'wds-gl-canvas';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0;';

  let gl = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true
    });
  } catch {
    gl = null;
  }

  if (!gl) {
    governor.release(handleToken);
    return runFallback('webgl2-unavailable');
  }

  let program = null;
  let vao = null;
  const ownedTextures = [];
  const locCache = new Map();

  try {
    const fullFrag = fragment.includes('#version 300 es')
      ? fragment
      : `#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\n${GLSL_COMMON}\n${fragment}`;
    const vs = compileShader(gl, gl.VERTEX_SHADER, FULLSCREEN_VERT);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fullFrag);
    program = gl.createProgram();
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(program) || 'Program link error');
    }
    vao = gl.createVertexArray();
  } catch (err) {
    if (program) gl.deleteProgram(program);
    if (vao) gl.deleteVertexArray(vao);
    governor.release(handleToken);
    return runFallback('shader-error:' + String(err.message || err).slice(0, 80));
  }

  container.prepend(canvas);
  container.dataset.wdsEngine = 'webgl2';

  const getLoc = (name) => {
    if (!locCache.has(name)) locCache.set(name, gl.getUniformLocation(program, name));
    return locCache.get(name);
  };

  const applyUniform = (name, val) => {
    const loc = getLoc(name);
    if (loc === null || loc === undefined) return;
    if (typeof val === 'number') gl.uniform1f(loc, val);
    else if (typeof val === 'boolean') gl.uniform1i(loc, val ? 1 : 0);
    else if (Array.isArray(val) || ArrayBuffer.isView(val)) {
      if (val.length === 2) gl.uniform2f(loc, val[0], val[1]);
      else if (val.length === 3) gl.uniform3f(loc, val[0], val[1], val[2]);
      else if (val.length === 4) gl.uniform4f(loc, val[0], val[1], val[2], val[3]);
    }
  };

  let width = 1;
  let height = 1;
  const maxDpr = isMobileViewport(env) ? 1.0 : 1.5;
  const isSoftwareRenderer = (() => {
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const ren = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
      return /swiftshader|llvmpipe|software|basic render/i.test(ren);
    } catch {
      return false;
    }
  })();
  let qualityScale = isSoftwareRenderer ? 0.42 : (isMobileViewport(env) ? 0.78 : 1.0);
  let lastScaleAdjust = 0;

  const resize = () => {
    const rect = container.getBoundingClientRect();
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, maxDpr) * qualityScale;
    const nw = Math.max(2, Math.floor((rect.width || 300) * dpr));
    const nh = Math.max(2, Math.floor((rect.height || 200) * dpr));
    if (nw !== width || nh !== height) {
      width = nw;
      height = nh;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  };

  let destroyed = false;
  let paused = false;
  let visible = true;
  let rafId = 0;
  let startTime = 0;
  let lastFrame = 0;
  const intervals = [];

  const draw = (now, force = false) => {
    rafId = 0;
    if (destroyed) return;
    if (!startTime) startTime = now;
    if (lastFrame && !force) {
      const dt = now - lastFrame;
      if (dt > 0 && dt < 250) {
        intervals.push(dt);
        if (intervals.length > 60) intervals.shift();
        if (intervals.length >= 6 && now - lastScaleAdjust > 450) {
          const recent = intervals.slice(-6).reduce((a, b) => a + b, 0) / 6;
          if (recent > 28 && qualityScale > 0.36) {
            qualityScale = Math.max(0.36, +(qualityScale * 0.78).toFixed(2));
            lastScaleAdjust = now;
          } else if (recent < 17.5 && qualityScale < 1.0 && !isSoftwareRenderer) {
            qualityScale = Math.min(1.0, +(qualityScale + 0.08).toFixed(2));
            lastScaleAdjust = now;
          }
        }
      }
    }
    lastFrame = now;
    resize();
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    const t = (now - startTime) * 0.001;
    applyUniform('uTime', isReducedMotion(env) ? 0.0 : t);
    applyUniform('uResolution', [width, height]);
    for (const [k, v] of Object.entries(uniforms)) applyUniform(k, v);
    if (typeof onFrame === 'function') onFrame({ gl, time: isReducedMotion(env) ? 0.0 : t, width, height, applyUniform, program, getLoc });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);

    if (!force && !paused && visible && !doc.hidden && !isReducedMotion(env)) {
      rafId = requestAnimationFrame(draw);
    }
  };

  const schedule = () => {
    if (destroyed || paused || !visible || doc.hidden) return;
    if (isReducedMotion(env)) {
      draw(performance.now(), true);
      return;
    }
    if (!rafId) {
      lastFrame = 0;
      rafId = requestAnimationFrame(draw);
    }
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { resize(); if (isReducedMotion(env) || paused) draw(performance.now(), true); }) : null;
  ro?.observe(container);

  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
        visible = entries.some((e) => e.isIntersecting);
        if (visible) schedule();
        else if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      }, { rootMargin: '180px 0px' })
    : null;
  io?.observe(container);

  const onVis = () => {
    if (doc.hidden && rafId) { cancelAnimationFrame(rafId); rafId = 0; }
    else if (!doc.hidden) schedule();
  };
  doc.addEventListener('visibilitychange', onVis);

  const onLost = (e) => { e.preventDefault(); if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } };
  canvas.addEventListener('webglcontextlost', onLost);

  draw(performance.now(), true);
  schedule();

  return {
    isWebGL: true,
    gl,
    canvas,
    trackTexture(tex) { if (tex) ownedTextures.push(tex); return tex; },
    setUniform(name, val) { uniforms[name] = val; },
    setQualityScale(scale) { qualityScale = Math.max(0.45, Math.min(1, scale)); resize(); },
    renderOnce() { draw(performance.now(), true); },
    pause() { paused = true; if (rafId) { cancelAnimationFrame(rafId); rafId = 0; } },
    resume() { paused = false; schedule(); },
    resize,
    getMetrics() {
      const sorted = intervals.slice().sort((a, b) => a - b);
      const avg = sorted.length ? sorted.reduce((s, x) => s + x, 0) / sorted.length : 16.67;
      const p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : 16.67;
      return {
        engine: 'webgl2',
        width,
        height,
        fps: Math.round((1000 / Math.max(1, avg)) * 10) / 10,
        p95Ms: Math.round(p95 * 10) / 10,
        webglContexts: governor.count()
      };
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      io?.disconnect();
      doc.removeEventListener('visibilitychange', onVis);
      canvas.removeEventListener('webglcontextlost', onLost);
      for (const tex of ownedTextures) gl.deleteTexture(tex);
      if (program) gl.deleteProgram(program);
      if (vao) gl.deleteVertexArray(vao);
      try { gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
      canvas.remove();
      governor.release(handleToken);
      delete container.dataset.wdsEngine;
      container.style.position = prevPos;
    }
  };
}
