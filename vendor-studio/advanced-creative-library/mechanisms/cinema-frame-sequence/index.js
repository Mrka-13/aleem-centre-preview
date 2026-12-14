/**
 * Mechanism 22 · Cinema Procedural / Image Frame Sequence Scrubber
 * Deterministic Canvas keyframe scrubber (exploded mechanical watch caliber, solar elevation study, botanical bloom, or supplied image frame URLs).
 * Clean-room MIT implementation.
 */
import { clamp01 } from '../../engines/scroll-core.js';

export const meta = {
  id: 'cinema-frame-sequence',
  name: 'Séquence d’Images Pilotée au Scroll',
  family: 'Narration cinématographique',
  engine: 'canvas2d',
  license: 'MIT',
  provenance: 'Clean-room original Web Design Studio V2.0',
  inspiration: ['Apple Scroll Image Sequences', 'Bartosz Ciechanowski Mechanics', 'Vacheron Constantin'],
  description: 'Lecteur de séquence Canvas haute fluidité (vue éclatée mécanique, course solaire architecturale, éclosion botanique ou tableau de frames externes).',
  paramsSchema: {
    progress: { type: 'range', label: 'Frame (0 → 1)', min: 0, max: 1, step: 0.005, default: 0.36 },
    preset: { type: 'range', label: 'Sujet (0 calibre / 1 soleil / 2 botanique)', min: 0, max: 2, step: 1, default: 0 },
    bgColor: { type: 'color', label: 'Fond', default: '#0b0c10' },
    strokeColor: { type: 'color', label: 'Tracé technique', default: '#c8a97e' }
  },
  variants: {
    'caliber-exploded': { label: 'Product Exploded View', preset: 0, bgColor: '#090a0d', strokeColor: '#c8a97e', progress: 0.42 },
    'solar-study': { label: 'Architectural Sun Study', preset: 1, bgColor: '#f2efe9', strokeColor: '#181816', progress: 0.35 },
    'botanical-bloom': { label: 'Botanical Bloom', preset: 2, bgColor: '#0c1814', strokeColor: '#b7e4c7', progress: 0.58 }
  },
  budgets: { webglContexts: 0, targetFps: 60, maxDomNodes: 1, estimatedKb: 3.4 },
  compatibility: { desktop: true, tablet: true, mobile: true, touch: true, keyboard: true, reducedMotion: 'keyframe-poster-static', noWebgl: 'native-canvas2d' }
};

export function mount(element, options = {}, env = {}) {
  const variant = options.variant && meta.variants[options.variant] ? meta.variants[options.variant] : {};
  const cfg = { ...Object.fromEntries(Object.entries(meta.paramsSchema).map(([k, v]) => [k, v.default])), ...variant, ...options };
  const doc = element.ownerDocument;
  const prevPos = element.style.position;
  if (!prevPos) element.style.position = 'relative';

  const canvas = doc.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:0;';
  element.prepend(canvas);
  const ctx = canvas.getContext('2d');

  let w = 640, h = 400, progress = clamp01(Number(cfg.progress) || 0);
  const loadedFrames = [];
  if (Array.isArray(options.frames)) {
    options.frames.forEach((src, i) => {
      const img = new Image();
      img.onload = () => { loadedFrames[i] = img; render(); };
      img.src = src;
    });
  }

  const resize = () => {
    const r = element.getBoundingClientRect();
    w = Math.max(240, Math.floor(r.width || 640));
    h = Math.max(180, Math.floor(r.height || 400));
    const dpr = Math.min(doc.defaultView?.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const render = () => {
    if (!ctx) return;
    ctx.fillStyle = cfg.bgColor;
    ctx.fillRect(0, 0, w, h);

    if (loadedFrames.length) {
      const idx = Math.min(loadedFrames.length - 1, Math.floor(progress * loadedFrames.length));
      const img = loadedFrames[idx];
      if (img && img.complete && img.naturalWidth) {
        const s = Math.max(w / img.naturalWidth, h / img.naturalHeight);
        ctx.drawImage(img, (w - img.naturalWidth * s) * 0.5, (h - img.naturalHeight * s) * 0.5, img.naturalWidth * s, img.naturalHeight * s);
        return;
      }
    }

    const cx = w * 0.5, cy = h * 0.5;
    const minDim = Math.min(w, h);
    ctx.strokeStyle = cfg.strokeColor;
    ctx.fillStyle = cfg.strokeColor;
    const frameNo = String(Math.round(progress * 119) + 1).padStart(3, '0');

    if (Number(cfg.preset) === 0) {
      // Rich 5-layer shaded horological exploded caliber with callouts
      const bgGrad = ctx.createRadialGradient(cx, cy, minDim * 0.05, cx, cy, minDim * 0.72);
      bgGrad.addColorStop(0, '#181a21');
      bgGrad.addColorStop(1, cfg.bgColor);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Subtle vertical mechanical axis & drafting rings
      ctx.save();
      ctx.strokeStyle = 'rgba(200,169,126,0.16)';
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(cx, 28);
      ctx.lineTo(cx, h - 28);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      const tilt = 0.42 + (1 - progress) * 0.34;
      const specs = [
        { name: 'ANNEAU SAPHIR & LUNAIRE', sub: 'Indices gravés · Corindon', rad: 0.30, teeth: 60, fillA: 'rgba(180,200,220,0.14)', fillB: 'rgba(200,169,126,0.06)', rim: '#e4dfd4', spokes: 0, rubies: 0, screws: 4 },
        { name: 'CAGE TOURBILLON VOLANT', sub: '21 600 alt/h · Titane', rad: 0.19, teeth: 24, fillA: 'rgba(220,192,148,0.28)', fillB: 'rgba(70,58,42,0.45)', rim: '#e6caa0', spokes: 3, rubies: 1, screws: 3 },
        { name: 'PONT DOUBLE BARILLET', sub: 'Maillechort brossé · 96 h', rad: 0.33, teeth: 0, fillA: 'rgba(200,169,126,0.34)', fillB: 'rgba(52,44,32,0.72)', rim: '#c8a97e', spokes: 4, rubies: 4, screws: 6 },
        { name: 'TRAIN D’ENGRENAGES', sub: 'Laiton doré champagne', rad: 0.27, teeth: 42, fillA: 'rgba(212,176,114,0.28)', fillB: 'rgba(66,52,28,0.62)', rim: '#d9ba86', spokes: 5, rubies: 3, screws: 0 },
        { name: 'PLATINE ANTHRA-PERLÉE', sub: 'Maillechort rhodié main', rad: 0.36, teeth: 12, fillA: 'rgba(46,50,60,0.92)', fillB: 'rgba(16,18,24,0.96)', rim: '#8f826c', spokes: 0, rubies: 5, screws: 8 }
      ];

      for (let i = specs.length - 1; i >= 0; i--) {
        const sp = specs[i];
        const yOff = (i - 2) * (0.045 + progress * 0.155) * minDim;
        const rad = minDim * sp.rad;
        const rot = progress * (i % 2 === 0 ? 1.5 : -2.2) + i * 0.45;
        const ly = cy + yOff;

        // Ambient cast shadow beneath layer
        ctx.save();
        ctx.translate(cx, ly + 12 + progress * 10);
        ctx.scale(1, tilt);
        ctx.fillStyle = 'rgba(0,0,0,0.42)';
        ctx.beginPath();
        ctx.arc(0, 0, rad * 1.02, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Layer plate & bevel rim
        ctx.save();
        ctx.translate(cx, ly);
        ctx.scale(1, tilt);
        ctx.rotate(rot);

        // Plate disc thickness lip
        ctx.fillStyle = '#241e16';
        ctx.beginPath();
        ctx.arc(0, 5, rad, 0, Math.PI * 2);
        ctx.fill();

        const disc = ctx.createLinearGradient(-rad, -rad, rad, rad);
        disc.addColorStop(0, sp.fillA);
        disc.addColorStop(0.55, sp.fillB);
        disc.addColorStop(1, sp.fillA);
        ctx.fillStyle = disc;
        ctx.strokeStyle = sp.rim;
        ctx.lineWidth = i === 2 ? 2.1 : 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Côtes de Genève brushing on main baseplate & barrel bridge
        if (i === 4 || i === 2) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(0, 0, rad - 3, 0, Math.PI * 2);
          ctx.clip();
          ctx.strokeStyle = i === 2 ? 'rgba(244,225,188,0.16)' : 'rgba(255,255,255,0.07)';
          ctx.lineWidth = 1;
          for (let gx = -rad; gx <= rad; gx += 10) {
            ctx.beginPath();
            ctx.moveTo(gx, -rad);
            ctx.lineTo(gx, rad);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Gear teeth or engraved indices
        if (sp.teeth > 0) {
          ctx.strokeStyle = sp.rim;
          ctx.lineWidth = i === 0 ? 1.0 : 2.2;
          for (let t = 0; t < sp.teeth; t++) {
            const a = (t / sp.teeth) * Math.PI * 2;
            const inner = i === 0 ? (t % 5 === 0 ? rad - 12 : rad - 6) : rad - 2;
            const outer = i === 0 ? rad - 1 : rad + 7;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
            ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
            ctx.stroke();
          }
        }

        // Inner concentric rings & spokes
        ctx.strokeStyle = sp.rim;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.74, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.24, 0, Math.PI * 2); ctx.stroke();
        for (let s = 0; s < sp.spokes; s++) {
          const a = (s / sp.spokes) * Math.PI * 2;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * rad * 0.24, Math.sin(a) * rad * 0.24);
          ctx.lineTo(Math.cos(a) * rad * 0.74, Math.sin(a) * rad * 0.74);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;

        // Hairspring spiral inside flying tourbillon
        if (i === 1) {
          ctx.strokeStyle = '#6da6e8';
          ctx.lineWidth = 1.25;
          ctx.beginPath();
          for (let k = 0; k < 110; k++) {
            const ang = k * 0.28;
            const sr = 2 + (k / 110) * rad * 0.42;
            const sx = Math.cos(ang) * sr, sy = Math.sin(ang) * sr;
            if (k === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
        }

        // Blued steel screws
        for (let sc = 0; sc < sp.screws; sc++) {
          const a = (sc / sp.screws) * Math.PI * 2 + 0.25;
          const sx = Math.cos(a) * rad * 0.84, sy = Math.sin(a) * rad * 0.84;
          ctx.fillStyle = '#3b6ea8';
          ctx.beginPath(); ctx.arc(sx, sy, 3.8, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#d4e4f7'; ctx.lineWidth = 0.8;
          ctx.beginPath(); ctx.moveTo(sx - 2.6, sy); ctx.lineTo(sx + 2.6, sy); ctx.stroke();
        }

        // Synthetic ruby pivot jewels
        for (let rb = 0; rb < sp.rubies; rb++) {
          const a = (rb / Math.max(1, sp.rubies)) * Math.PI * 2;
          const distR = sp.rubies === 1 ? 0 : rad * 0.48;
          const rx = Math.cos(a) * distR, ry = Math.sin(a) * distR;
          ctx.fillStyle = '#c81d58';
          ctx.beginPath(); ctx.arc(rx, ry, 4.8, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#f2d9a6'; ctx.lineWidth = 1.2; ctx.stroke();
        }
        ctx.restore();

        // Technical leader lines & typography on wider stages
        if (w >= 620) {
          const onRight = i % 2 === 0;
          const anchorX = cx + (onRight ? rad + 10 : -rad - 10);
          const elbowX = cx + (onRight ? minDim * 0.48 : -minDim * 0.48);
          ctx.save();
          ctx.strokeStyle = 'rgba(200,169,126,0.48)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(anchorX, ly);
          ctx.lineTo(elbowX, ly);
          ctx.stroke();
          ctx.fillStyle = '#c8a97e';
          ctx.beginPath(); ctx.arc(anchorX, ly, 2.2, 0, Math.PI * 2); ctx.fill();
          ctx.textAlign = onRight ? 'left' : 'right';
          const tx = elbowX + (onRight ? 10 : -10);
          ctx.font = '600 11px ui-monospace, monospace';
          ctx.fillStyle = '#ece8df';
          ctx.fillText(sp.name, tx, ly - 2);
          ctx.font = '400 11px ui-monospace, monospace';
          ctx.fillStyle = '#a8a093';
          ctx.fillText(sp.sub, tx, ly + 13);
          ctx.restore();
        }
      }

      ctx.fillStyle = '#c8a97e';
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(`CALIBRE V-09 · COUPE ${frameNo}/120`, 20, h - 16);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#a8a093';
      ctx.fillText(`OUVERTURE ${(progress * 100).toFixed(0)} % · 5 ÉTAGES COAXIAUX`, w - 20, h - 16);
      ctx.textAlign = 'left';
    } else if (Number(cfg.preset) === 1) {
      // Architectural solar azimuth shadow projection
      const ang = Math.PI * (0.15 + progress * 0.7);
      const sunX = cx - Math.cos(ang) * minDim * 0.42;
      const sunY = h * 0.72 - Math.sin(ang) * minDim * 0.52;
      ctx.globalAlpha = 0.22;
      ctx.beginPath(); ctx.arc(cx, h * 0.72, minDim * 0.42, Math.PI, 0); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(sunX, sunY, 10, 0, Math.PI * 2); ctx.fill();
      const shadowDx = Math.cos(ang) * 160;
      ctx.globalAlpha = 0.14;
      ctx.beginPath();
      ctx.moveTo(cx - 56, h * 0.72); ctx.lineTo(cx + 56, h * 0.72);
      ctx.lineTo(cx + 56 + shadowDx, h * 0.88); ctx.lineTo(cx - 56 + shadowDx, h * 0.88);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.fillRect(cx - 56, h * 0.72 - 120, 112, 120);
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(`AZIMUT ${(27 + progress * 126).toFixed(0)}° · FRAME ${frameNo}/120`, 20, h - 18);
    } else {
      // Golden-angle phyllotaxis botanical unfolding (always rich from initial mount)
      const eff = 0.42 + progress * 0.58;
      const radBg = ctx.createRadialGradient(cx, cy, 8, cx, cy, minDim * 0.54);
      radBg.addColorStop(0, 'rgba(130, 196, 170, 0.18)');
      radBg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = radBg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = cfg.strokeColor;
      ctx.fillStyle = cfg.strokeColor;
      const count = 48 + Math.floor(eff * 92);
      const golden = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < count; i++) {
        const t = i / count;
        const a = i * golden + eff * 1.4;
        const r = Math.sqrt(t) * minDim * 0.44;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.rotate(a);
        ctx.globalAlpha = 0.12 + t * 0.16;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10 + t * 18, 4 + t * 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.35 + t * 0.6;
        ctx.lineWidth = 1.1;
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 0.82;
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(`PHYLLOTAXIE · STADE ${frameNo}/120`, 20, h - 18);
    }
    ctx.globalAlpha = 1;
  };

  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { resize(); render(); }) : null;
  ro?.observe(element);
  resize();
  render();

  return {
    update(next = {}) {
      const v = next.variant && meta.variants[next.variant] ? meta.variants[next.variant] : {};
      Object.assign(cfg, v, next);
      if (next.progress !== undefined) progress = clamp01(Number(next.progress));
      render();
    },
    setProgress(p) { progress = clamp01(Number(p)); render(); },
    pause() {},
    resume() { render(); },
    getMetrics: () => ({ id: meta.id, engine: 'canvas2d', frame: Math.round(progress * 119) + 1, totalFrames: loadedFrames.length || 120, progress, webglContexts: 0 }),
    destroy() { ro?.disconnect(); canvas.remove(); element.style.position = prevPos; }
  };
}
