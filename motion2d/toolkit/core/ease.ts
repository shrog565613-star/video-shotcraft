/**
 * Motion vocabulary — one set of curves shared by GSAP tweens (pass the function as `ease`),
 * PixiJS updates and CSS-driven transitions, so every layer accelerates the same way.
 *
 * All curves are f(0)=0, f(1)=1, monotonic unless noted, and built from cubic-béziers so they can be
 * read in any motion-design tool (values are listed next to each).
 */

/** Exact cubic-bézier easing (same maths as CSS `cubic-bezier()`), Newton + bisection solve. */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solve = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x, d = dx(t);
      if (Math.abs(e) < 1e-7) return t;
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0, hi = 1; t = x;
    for (let i = 0; i < 40; i++) { const v = sx(t); if (Math.abs(v - x) < 1e-7) break; if (v < x) lo = t; else hi = t; t = (lo + hi) / 2; }
    return t;
  };
  const f = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : sy(solve(x)));
  return f;
}

export type Ease = (x: number) => number;

export const ease = {
  linear: ((x: number) => x) as Ease,
  /** Gentle, symmetric — camera drifts, crossfades. cubic-bezier(.45,0,.55,1) */
  glide: bezier(0.45, 0, 0.55, 1),
  /** Default entrance: quick but cushioned start, long silky settle. cubic-bezier(.22,.85,.3,1)
   *  (tuned so a 0.9 s move never covers more than ~14% of its distance in one 30 fps frame) */
  settle: bezier(0.22, 0.85, 0.3, 1),
  /** Typography rise: a gentler attack than settle, so stacked characters read as one wave. cubic-bezier(.25,.85,.3,1) */
  rise: bezier(0.25, 0.85, 0.3, 1),
  /** Exits: leaves gently, then commits. cubic-bezier(.64,0,.78,0) */
  depart: bezier(0.64, 0, 0.78, 0),
  /** Transitions: slow in, decisive middle, soft landing. cubic-bezier(.76,0,.24,1) */
  cinematic: bezier(0.76, 0, 0.24, 1),
  /** Whip: almost nothing, a violent middle, almost nothing. cubic-bezier(.85,0,.15,1) */
  whip: bezier(0.85, 0, 0.15, 1),
  /** Organic accent with a small overshoot (≈4%) — use sparingly on single hero elements. */
  overshoot: bezier(0.34, 1.32, 0.64, 1),
};

/** Numerical derivative of an ease — used to drive motion blur from actual velocity. */
export const velocity = (f: Ease, x: number, h = 1e-3) => (f(Math.min(1, x + h)) - f(Math.max(0, x - h))) / (Math.min(1, x + h) - Math.max(0, x - h));

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** Progress of t through [a, b], clamped to 0..1, optionally eased. */
export const prog = (t: number, a: number, b: number, f: Ease = ease.linear) => f(clamp((t - a) / (b - a)));
/** smoothstep */
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * Stagger offsets (seconds) for n items spread over `total` seconds, ordered from start | end | center | edges.
 * An eased distribution (`dist`) bunches starts so the group reads as one gesture, not a metronome.
 */
export function stagger(n: number, total: number, from: 'start' | 'end' | 'center' | 'edges' = 'start', dist: Ease = ease.glide) {
  const order = Array.from({ length: n }, (_, i) => {
    const c = (n - 1) / 2;
    switch (from) {
      case 'end': return n - 1 - i;
      case 'center': return Math.abs(i - c);
      case 'edges': return c - Math.abs(i - c);
      default: return i;
    }
  });
  const max = Math.max(...order, 1e-9);
  return order.map((o) => dist(o / max) * total);
}

/** Deterministic PRNG (mulberry32). Never use Math.random in a frame — Remotion renders frames out of order. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smooth 1-D value noise in [-1, 1] — deterministic organic drift. */
export function noise1(x: number, seed = 0) {
  const h = (i: number) => { const r = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return (r - Math.floor(r)) * 2 - 1; };
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u);
}
