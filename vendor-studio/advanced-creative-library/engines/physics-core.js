/**
 * Shared Physics & Spring Solver Engine
 * - Semi-implicit Euler & sub-stepped spring-damper solver
 * - 2D Verlet constraint mesh helper (cloth / ribbons)
 * - 2D spatial hash grid for O(n) collision & neighborhood queries
 * - Smoothed pointer velocity & inertia tracker
 * License: MIT (Clean-room original studio engine)
 */

export function stepSpring(state, target, { stiffness = 220, damping = 24, mass = 1 } = {}, dt = 1 / 60) {
  const clampedDt = Math.min(0.05, Math.max(0.001, dt));
  const force = -stiffness * (state.value - target);
  const damper = -damping * state.velocity;
  const accel = (force + damper) / Math.max(0.05, mass);
  state.velocity += accel * clampedDt;
  state.value += state.velocity * clampedDt;
  return state;
}

export function isSpringSettled(state, target, eps = 0.001) {
  return Math.abs(state.value - target) < eps && Math.abs(state.velocity) < eps * 10;
}

export class Spring2D {
  constructor(x = 0, y = 0, config = {}) {
    this.x = { value: x, velocity: 0 };
    this.y = { value: y, velocity: 0 };
    this.tx = x;
    this.ty = y;
    this.config = { stiffness: 190, damping: 22, mass: 1, ...config };
  }
  setTarget(x, y) { this.tx = x; this.ty = y; }
  snap(x, y) { this.tx = x; this.ty = y; this.x.value = x; this.y.value = y; this.x.velocity = 0; this.y.velocity = 0; }
  step(dt) {
    stepSpring(this.x, this.tx, this.config, dt);
    stepSpring(this.y, this.ty, this.config, dt);
    return { x: this.x.value, y: this.y.value };
  }
  settled(eps = 0.02) {
    return isSpringSettled(this.x, this.tx, eps) && isSpringSettled(this.y, this.ty, eps);
  }
}

export class SpatialHashGrid {
  constructor(cellSize = 48) {
    this.cellSize = Math.max(8, cellSize);
    this.inv = 1 / this.cellSize;
    this.cells = new Map();
  }
  clear() {
    this.cells.clear();
  }
  _key(cx, cy) {
    return ((cx + 32768) << 16) | ((cy + 32768) & 0xffff);
  }
  insert(item, x, y) {
    const k = this._key(Math.floor(x * this.inv), Math.floor(y * this.inv));
    let bucket = this.cells.get(k);
    if (!bucket) {
      bucket = [];
      this.cells.set(k, bucket);
    }
    bucket.push(item);
  }
  query(x, y, radius, out = []) {
    out.length = 0;
    const minX = Math.floor((x - radius) * this.inv);
    const maxX = Math.floor((x + radius) * this.inv);
    const minY = Math.floor((y - radius) * this.inv);
    const maxY = Math.floor((y + radius) * this.inv);
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells.get(this._key(cx, cy));
        if (bucket) {
          for (let i = 0; i < bucket.length; i++) out.push(bucket[i]);
        }
      }
    }
    return out;
  }
}

export function createVerletGrid(cols, rows, width, height, { pinTop = true, pinEvery = 1 } = {}) {
  const points = [];
  const constraints = [];
  const dx = width / Math.max(1, cols - 1);
  const dy = height / Math.max(1, rows - 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * dx;
      const y = r * dy;
      const pinned = pinTop && r === 0 && (c % pinEvery === 0 || c === cols - 1);
      points.push({ x, y, ox: x, oy: y, pinned, u: c / (cols - 1), v: r / (rows - 1) });
    }
  }
  const idx = (c, r) => r * cols + c;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (c < cols - 1) constraints.push({ a: idx(c, r), b: idx(c + 1, r), len: dx });
      if (r < rows - 1) constraints.push({ a: idx(c, r), b: idx(c, r + 1), len: dy });
    }
  }
  return { cols, rows, dx, dy, points, constraints };
}

export function stepVerletGrid(grid, { gravity = 0.28, damping = 0.985, windX = 0, windY = 0, pointer = null, iterations = 4 } = {}) {
  const { points, constraints } = grid;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.pinned) continue;
    const vx = (p.x - p.ox) * damping;
    const vy = (p.y - p.oy) * damping;
    p.ox = p.x;
    p.oy = p.y;
    p.x += vx + windX;
    p.y += vy + gravity + windY;
    if (pointer && pointer.active) {
      const rx = p.x - pointer.x;
      const ry = p.y - pointer.y;
      const distSq = rx * rx + ry * ry;
      const rad = pointer.radius || 90;
      if (distSq < rad * rad && distSq > 0.01) {
        const falloff = 1 - Math.sqrt(distSq) / rad;
        p.x += pointer.vx * falloff * (pointer.strength ?? 0.42);
        p.y += pointer.vy * falloff * (pointer.strength ?? 0.42);
      }
    }
  }
  for (let it = 0; it < iterations; it++) {
    for (let i = 0; i < constraints.length; i++) {
      const c = constraints[i];
      const pa = points[c.a];
      const pb = points[c.b];
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const diff = (c.len - dist) / dist;
      if (pa.pinned && pb.pinned) continue;
      if (pa.pinned) {
        pb.x += dx * diff;
        pb.y += dy * diff;
      } else if (pb.pinned) {
        pa.x -= dx * diff;
        pa.y -= dy * diff;
      } else {
        const hx = dx * diff * 0.5;
        const hy = dy * diff * 0.5;
        pa.x -= hx;
        pa.y -= hy;
        pb.x += hx;
        pb.y += hy;
      }
    }
  }
}

export function attachPointerTracker(element, onChange) {
  const state = { x: 0.5, y: 0.5, px: 0, py: 0, vx: 0, vy: 0, active: false, down: false };
  const update = (e) => {
    const rect = element.getBoundingClientRect();
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    state.vx = Math.max(-60, Math.min(60, nx - state.px));
    state.vy = Math.max(-60, Math.min(60, ny - state.py));
    state.px = nx;
    state.py = ny;
    state.x = rect.width ? Math.max(0, Math.min(1, nx / rect.width)) : 0.5;
    state.y = rect.height ? Math.max(0, Math.min(1, ny / rect.height)) : 0.5;
    state.active = true;
    onChange?.(state, e);
  };
  const onEnter = (e) => {
    const rect = element.getBoundingClientRect();
    state.px = e.clientX - rect.left;
    state.py = e.clientY - rect.top;
    state.vx = 0;
    state.vy = 0;
    state.active = true;
    update(e);
  };
  const onLeave = (e) => { state.active = false; state.down = false; state.vx = 0; state.vy = 0; onChange?.(state, e); };
  const onDown = (e) => { state.down = true; update(e); };
  const onUp = (e) => { state.down = false; onChange?.(state, e); };

  element.addEventListener('pointerenter', onEnter, { passive: true });
  element.addEventListener('pointermove', update, { passive: true });
  element.addEventListener('pointerleave', onLeave, { passive: true });
  element.addEventListener('pointerdown', onDown, { passive: true });
  element.addEventListener('pointerup', onUp, { passive: true });

  return {
    state,
    destroy() {
      element.removeEventListener('pointerenter', onEnter);
      element.removeEventListener('pointermove', update);
      element.removeEventListener('pointerleave', onLeave);
      element.removeEventListener('pointerdown', onDown);
      element.removeEventListener('pointerup', onUp);
    }
  };
}
