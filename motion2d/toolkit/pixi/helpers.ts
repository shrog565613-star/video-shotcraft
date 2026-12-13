import { Container, Graphics, Particle, ParticleContainer, Rectangle, Texture, type Application } from 'pixi.js';
import { rng } from '../core/ease';

/** Full-screen container whose filters are evaluated over the whole frame (no bounds clipping). */
export function screenLayer(app: Application) {
  const c = new Container();
  c.filterArea = new Rectangle(0, 0, app.screen.width, app.screen.height);
  return c;
}

/** Soft round sprite texture (radial falloff) for particles and bokeh. */
export function softDot(app: Application, radius = 16, hardness = 0.15) {
  const g = new Graphics();
  const steps = 12;
  for (let i = steps; i >= 1; i--) {
    const k = i / steps;
    g.circle(radius, radius, radius * k).fill({ color: 0xffffff, alpha: Math.pow(1 - k, 1.6) * (1 - hardness) + (k < hardness ? 1 : 0) * hardness });
  }
  g.circle(radius, radius, radius * 0.18).fill({ color: 0xffffff, alpha: 1 });
  return app.renderer.generateTexture({ target: g, frame: new Rectangle(0, 0, radius * 2, radius * 2), resolution: 1 });
}

/** Seamless-ish fractal value-noise texture (canvas 2D, seeded) — for DisplacementFilter maps. */
export function noiseTexture(size = 512, seed = 11, octaves = 4) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const r = rng(seed);
  const grids = Array.from({ length: octaves }, (_, o) => { const n = 4 << o; return { n, v: Array.from({ length: n * n * 2 }, () => r()) }; });
  const sample = (g: { n: number; v: number[] }, x: number, y: number, ch: number) => {
    const fx = x * g.n, fy = y * g.n, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const at = (i: number, j: number) => g.v[(((j % g.n) * g.n + (i % g.n)) * 2) + ch];
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    return (at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx) * (1 - sy) + (at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx) * sy;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let a = 0, b = 0, w = 0, amp = 1;
    grids.forEach((g) => { a += sample(g, x / size, y / size, 0) * amp; b += sample(g, x / size, y / size, 1) * amp; w += amp; amp *= 0.5; });
    const i = (y * size + x) * 4;
    img.data[i] = (a / w) * 255; img.data[i + 1] = (b / w) * 255; img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = Texture.from(cv);
  tex.source.addressMode = 'repeat';
  return tex;
}

/**
 * Sample the filled pixels of a text string into points (canvas 2D, uses loaded web fonts).
 * Returns ≤ max points in stage coordinates, centred on (cx, cy).
 */
export function textPoints(text: string, font: string, cx: number, cy: number, { step = 6, max = 6000, seed = 5, letterSpacing = 0 } = {}) {
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d')!;
  ctx.font = font;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${letterSpacing}px`;
  const m = ctx.measureText(text);
  const w = Math.ceil(m.width) + 40, h = Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + 40;
  cv.width = w; cv.height = h;
  ctx.font = font;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${letterSpacing}px`;
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, 20, 20 + m.actualBoundingBoxAscent);
  const data = ctx.getImageData(0, 0, w, h).data;
  const pts: [number, number][] = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (data[(y * w + x) * 4 + 3] > 128) pts.push([cx - w / 2 + x, cy - h / 2 + y]);
  const r = rng(seed);
  for (let i = pts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pts[i], pts[j]] = [pts[j], pts[i]]; }
  return pts.slice(0, max);
}

export type Field = { container: ParticleContainer; particles: Particle[]; seeds: Float32Array };

/** A ParticleContainer of n particles with per-particle seeds (6 floats each) for pure-function motion. */
export function particleField(texture: Texture, n: number, seed = 1, tint = 0xffffff) {
  // Pixi v8 names the per-particle size/anchor attribute `vertex` (there is no `scale` key — an unknown key is
  // silently ignored and the size is then uploaded once and never updated). Every property we animate per frame
  // must be dynamic, or a long-mounted layer renders stale values while a fresh mount looks correct.
  const container = new ParticleContainer({ dynamicProperties: { position: true, vertex: true, rotation: false, uvs: false, color: true } });
  const r = rng(seed);
  const seeds = new Float32Array(n * 6);
  const particles: Particle[] = [];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 6; k++) seeds[i * 6 + k] = r();
    const p = new Particle({ texture, anchorX: 0.5, anchorY: 0.5, tint });
    particles.push(p);
    container.addParticle(p);
  }
  return { container, particles, seeds } as Field;
}
