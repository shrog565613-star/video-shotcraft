import React, { useCallback } from 'react';
import { AbsoluteFill } from 'remotion';
import type { Application } from 'pixi.js';
import { AdvancedBloomFilter } from 'pixi-filters';
import { PixiLayer } from '../../toolkit/pixi/PixiLayer';
import { particleField, screenLayer, softDot, textPoints, type Field } from '../../toolkit/pixi/helpers';
import { GradientField } from '../../toolkit/fx';
import { SplitReveal } from '../../toolkit/type/SplitReveal';
import { ease as E, lerp, noise1, prog } from '../../toolkit/core/ease';
import { C } from '../timeline';

const N = 5000;
type Ctx = Field & { targets: Float32Array };

const setup = (app: Application): Ctx => {
  const pts = textPoints('MOTION', '900 300px Inter', 960, 500, { step: 5, max: N, seed: 8, letterSpacing: -8 });
  const targets = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const p = pts[i % pts.length]; const j = i >= pts.length ? 1.6 : 0; targets[i * 2] = p[0] + j * Math.sin(i); targets[i * 2 + 1] = p[1] + j * Math.cos(i); }
  const field = particleField(softDot(app, 10, 0.3), N, 77, 0xffc9a6);
  field.container.boundsArea = app.screen;
  field.container.blendMode = 'add';
  const layer = screenLayer(app);
  layer.addChild(field.container);
  layer.filters = [new AdvancedBloomFilter({ threshold: 0.3, bloomScale: 1.2, brightness: 1, blur: 7, quality: 6 })];
  app.stage.addChild(layer);
  return { ...field, targets };
};

/** Each particle: orbits in a loose vortex, then — on its own staggered clock — travels a curved path
 *  to its glyph position with a long settle; formed particles shimmer. Pure function of t. */
const update = (c: Ctx, t: number) => {
  const { particles, seeds, targets } = c;
  for (let i = 0; i < particles.length; i++) {
    const s = seeds.subarray(i * 6, i * 6 + 6);
    const tx = targets[i * 2], ty = targets[i * 2 + 1];
    const a = s[0] * Math.PI * 2 + t * (0.12 + 0.22 * s[2]);
    const r = 260 + s[1] * 900 - t * 30;
    const ox = 960 + Math.cos(a) * r * 1.25, oy = 520 + Math.sin(a) * r * 0.72;
    const start = 0.45 + 0.9 * s[3] + 0.55 * ((tx - 560) / 800);
    const q = prog(t, start, start + 1.9, E.settle);
    const curl = Math.sin(Math.PI * q) * (s[4] - 0.5) * 260;
    const dx = tx - ox, dy = ty - oy, len = Math.hypot(dx, dy) || 1;
    const shimmer = q > 0.98 ? 1.3 : 0;
    const p = particles[i];
    p.x = lerp(ox, tx, q) + (-dy / len) * curl + shimmer * noise1(t * 3 + i, 1);
    p.y = lerp(oy, ty, q) + (dx / len) * curl + shimmer * noise1(t * 3 + i, 2);
    const k = lerp(0.35 + 0.5 * s[5], 0.42, q);
    p.scaleX = p.scaleY = k;
    p.alpha = lerp(0.25 + 0.35 * s[2], 0.62 + 0.18 * Math.sin(t * 4 + s[5] * 60), q) * prog(t, 0, 0.6 + s[3] * 0.4);
  }
};

export const Particles: React.FC = () => (
  <AbsoluteFill style={{ background: '#07070a' }}>
    <GradientField base="#07070a" seed={11} blur={90} fields={[
      { color: 'rgba(255,106,43,0.22)', x: 50, y: 55, r: 38, drift: 6, speed: 0.1 },
      { color: 'rgba(127,196,207,0.10)', x: 80, y: 15, r: 35, drift: 10, speed: 0.07 },
    ]} />
    <PixiLayer setup={setup} update={useCallback(update, [])} />
    <AbsoluteFill style={{ padding: '120px 150px' }}>
      <SplitReveal text="06 / Particles — 5,000 GPU sprites" by="chars" mask="none" at={0.3} spread={0.5} duration={0.5} from={{ opacity: 0, xPercent: -30 }}
        style={{ fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 20, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#f3eee6b0' }} />
    </AbsoluteFill>
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 230 }}>
      <SplitReveal text="Form, out of noise." by="chars" mask="lines" at={3.5} spread={0.55} duration={1.0} from={{ yPercent: 110, blur: 6 }}
        style={{ fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 76, color: C.cream }} />
    </AbsoluteFill>
  </AbsoluteFill>
);
