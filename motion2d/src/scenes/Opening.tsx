import React, { useCallback } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import type { Application } from 'pixi.js';
import { AdvancedBloomFilter } from 'pixi-filters';
import { PixiLayer } from '../../toolkit/pixi/PixiLayer';
import { particleField, screenLayer, softDot, type Field } from '../../toolkit/pixi/helpers';
import { GradientField } from '../../toolkit/fx';
import { EditorialTitle } from '../../toolkit/type/EditorialTitle';
import { ease as E, lerp, noise1, prog } from '../../toolkit/core/ease';
import { C } from '../timeline';

const N = 900;

/** GPU dust: depth-sorted motes rising on slow noise currents, twinkling; bloom on the whole layer. */
const setupDust = (app: Application) => {
  const layer = screenLayer(app);
  const field = particleField(softDot(app, 18), N, 42, 0xffe2c4);
  field.container.boundsArea = app.screen;
  layer.addChild(field.container);
  layer.filters = [new AdvancedBloomFilter({ threshold: 0.35, bloomScale: 1.1, brightness: 1, blur: 6, quality: 6 })];
  app.stage.addChild(layer);
  return field;
};
const updateDust = (f: Field, t: number) => {
  const { particles, seeds } = f;
  for (let i = 0; i < particles.length; i++) {
    const s = seeds.subarray(i * 6, i * 6 + 6);
    const depth = 0.25 + s[2] * 0.75; // far motes are small, slow, dim
    const rise = (s[1] * 1300 + t * (14 + 46 * depth)) % 1300;
    const p = particles[i];
    p.x = s[0] * 1920 + 40 * depth * noise1(t * 0.25 + s[3] * 50, i);
    p.y = 1140 - rise;
    const k = (0.12 + 0.55 * depth * depth) * (1 + 0.15 * Math.sin(t * 2 + s[4] * 40));
    p.scaleX = p.scaleY = k;
    const tw = 0.55 + 0.45 * Math.sin(t * (1.2 + s[5] * 2.5) + s[4] * 30);
    const fadeIn = prog(t, s[5] * 1.2, s[5] * 1.2 + 1.2);
    p.alpha = (0.18 + 0.7 * depth) * tw * fadeIn;
  }
};

export const Opening: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const push = lerp(1, 1.035, prog(t, 0, 6.5, E.glide));
  const fadeUp = prog(t, 0, 0.7, E.glide);
  return (
    <AbsoluteFill style={{ background: '#000' }}><AbsoluteFill style={{ background: C.ink, opacity: fadeUp }}>
      <GradientField base={C.ink} seed={3} blur={80} fields={[
        { color: 'rgba(255,106,43,0.42)', x: 78, y: 72, r: 42, drift: 10, speed: 0.1 },
        { color: 'rgba(127,196,207,0.20)', x: 18, y: 20, r: 40, drift: 12, speed: 0.08 },
        { color: 'rgba(170,60,40,0.30)', x: 55, y: 105, r: 50, drift: 8, speed: 0.12 },
      ]} />
      <PixiLayer setup={setupDust} update={useCallback(updateDust, [])} />
      <AbsoluteFill style={{ justifyContent: 'center', paddingLeft: 180, transform: `scale(${push})`, transformOrigin: '30% 50%' }}>
        <EditorialTitle index="01" eyebrow="Motion study — 2D toolkit" at={0.35} headlineStyle={{ fontSize: 200 }}
          lines={[{ text: 'Every frame' }, { text: 'is a decision.', style: { fontStyle: 'italic', color: '#ffd9bf' }, sweep: true }]}
          sub="Kinetic type, transitions and light, built from one motion vocabulary." />
      </AbsoluteFill>
    </AbsoluteFill></AbsoluteFill>
  );
};
