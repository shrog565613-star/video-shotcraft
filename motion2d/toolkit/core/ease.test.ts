import { describe, expect, it } from 'vitest';
import { bezier, ease, prog, rng, stagger, velocity, noise1 } from './ease';

const samples = (n = 600) => Array.from({ length: n + 1 }, (_, i) => i / n);

describe('motion2d ease vocabulary', () => {
  it('every curve starts at 0 and lands exactly on 1', () => {
    for (const [name, f] of Object.entries(ease)) {
      expect(f(0), name).toBeCloseTo(0, 6);
      expect(f(1), name).toBeCloseTo(1, 6);
    }
  });

  it('all curves except overshoot are monotonic (no backwards motion)', () => {
    for (const [name, f] of Object.entries(ease)) {
      if (name === 'overshoot') continue;
      const v = samples().map(f);
      for (let i = 1; i < v.length; i++) expect(v[i], `${name} @${i}`).toBeGreaterThanOrEqual(v[i - 1] - 1e-9);
    }
  });

  it('overshoot peaks a few percent past the target and settles', () => {
    const peak = Math.max(...samples().map(ease.overshoot));
    expect(peak).toBeGreaterThan(1.02);
    expect(peak).toBeLessThan(1.08);
  });

  it('bezier() matches CSS cubic-bezier reference values', () => {
    const cssEase = bezier(0.25, 0.1, 0.25, 1); // CSS `ease`
    expect(cssEase(0.5)).toBeCloseTo(0.8024, 3);
    const easeInOut = bezier(0.42, 0, 0.58, 1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 5);
    expect(easeInOut(0.25)).toBeCloseTo(1 - easeInOut(0.75), 5);
  });

  it('transition curves start and end at rest (zero velocity) — no abrupt starts or stops', () => {
    for (const name of ['glide', 'cinematic', 'whip'] as const) {
      const f = ease[name];
      expect(velocity(f, 0.001), name).toBeLessThan(0.05);
      expect(velocity(f, 0.999), name).toBeLessThan(0.05);
      expect(velocity(f, 0.5), name).toBeGreaterThan(1.4);
    }
  });

  it('entrance curves never jump more than 15% of the move in one frame at 30 fps over 0.9 s', () => {
    const frames = 27;
    for (const name of ['settle', 'rise'] as const) {
      const f = ease[name];
      let max = 0;
      for (let i = 1; i <= frames; i++) max = Math.max(max, f(i / frames) - f((i - 1) / frames));
      expect(max, name).toBeLessThan(0.15);
    }
  });

  it('stagger distributes offsets by origin and total', () => {
    const s = stagger(5, 1, 'start');
    expect(s[0]).toBe(0);
    expect(s[4]).toBeCloseTo(1, 6);
    for (let i = 1; i < 5; i++) expect(s[i]).toBeGreaterThan(s[i - 1]);
    const c = stagger(5, 1, 'center');
    expect(c[2]).toBe(0);
    expect(c[0]).toBeCloseTo(c[4], 9);
    expect(stagger(5, 1, 'end')[4]).toBe(0);
  });

  it('prog clamps and eases', () => {
    expect(prog(-1, 0, 2)).toBe(0);
    expect(prog(3, 0, 2)).toBe(1);
    expect(prog(1, 0, 2)).toBeCloseTo(0.5, 9);
    expect(prog(1, 0, 2, ease.cinematic)).toBeCloseTo(0.5, 6);
  });

  it('rng and noise are deterministic (frames can render in any order)', () => {
    const a = rng(42), b = rng(42);
    const xs = Array.from({ length: 100 }, () => a());
    expect(xs).toEqual(Array.from({ length: 100 }, () => b()));
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(noise1(3.7, 5)).toBe(noise1(3.7, 5));
    const n = samples(200).map((x) => noise1(x * 10, 1));
    for (let i = 1; i < n.length; i++) expect(Math.abs(n[i] - n[i - 1])).toBeLessThan(0.2); // continuous
  });
});
