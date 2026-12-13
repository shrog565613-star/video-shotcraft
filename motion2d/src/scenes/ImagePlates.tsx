import React, { useCallback } from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { useTransitionProgress } from '@remotion/transitions';
import { Assets, DisplacementFilter, Sprite, type Application, type Texture } from 'pixi.js';
import { AdvancedBloomFilter, GodrayFilter, ZoomBlurFilter } from 'pixi-filters';
import { PixiLayer } from '../../toolkit/pixi/PixiLayer';
import { noiseTexture, screenLayer } from '../../toolkit/pixi/helpers';
import { SplitReveal } from '../../toolkit/type/SplitReveal';
import { ease as E, lerp, prog, smooth } from '../../toolkit/core/ease';
import { C } from '../timeline';

type Ctx = { a: Sprite; b: Sprite; map: Sprite; dA: DisplacementFilter; dB: DisplacementFilter; rays: GodrayFilter; zoom: ZoomBlurFilter };

const setup = async (app: Application): Promise<Ctx> => {
  const [ta, tb] = (await Promise.all([Assets.load(staticFile('img/silk-ember.jpg')), Assets.load(staticFile('img/silk-tide.jpg'))])) as Texture[];
  const map = new Sprite(noiseTexture(512, 17, 4));
  map.scale.set(2.4);
  app.stage.addChild(map); // under the plates: only used as the displacement source
  const plate = screenLayer(app);
  const mk = (tx: Texture) => { const s = new Sprite(tx); s.anchor.set(0.5); s.position.set(960, 540); return s; };
  const a = mk(ta), b = mk(tb);
  const dA = new DisplacementFilter({ sprite: map, scale: 0 }), dB = new DisplacementFilter({ sprite: map, scale: 0 });
  a.filters = [dA]; b.filters = [dB];
  plate.addChild(a, b);
  const rays = new GodrayFilter({ angle: 24, parallel: true, gain: 0.42, lacunarity: 2.4, alpha: 0 });
  const zoom = new ZoomBlurFilter({ strength: 0, center: [960, 540], innerRadius: 60 });
  plate.filters = [rays, new AdvancedBloomFilter({ threshold: 0.55, bloomScale: 0.8, blur: 8, quality: 6 }), zoom];
  app.stage.addChild(plate);
  return { a, b, map, dA, dB, rays, zoom };
};

/** 04 — Image: the ember disc becomes a lens onto a plate, the iris opens, then a GPU displacement
 *  carries one plate into the next under drifting god-rays. Pure function of t. */
export const ImagePlates: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const exiting = useTransitionProgress().exiting;
  const update = useCallback((c: Ctx, t: number) => {
    const swap = prog(t, 3.5, 5.1, E.cinematic);
    const bump = Math.sin(Math.PI * swap);
    c.a.scale.set(lerp(1.14, 1.02, prog(t, 0, 5.4, E.glide)));
    c.b.scale.set(lerp(1.1, 1.0, prog(t, 3.2, 7, E.glide)));
    c.a.rotation = lerp(-0.012, 0.006, prog(t, 0, 5.4, E.glide));
    c.map.x = -220 + t * 26; c.map.y = -160 + t * 14; // the noise field drifts, so the warp flows
    c.dA.scale.x = c.dA.scale.y = 260 * Math.max(bump, swap) * 1;
    c.dB.scale.x = c.dB.scale.y = 260 * Math.max(bump, 1 - swap);
    c.a.alpha = 1 - smooth(0.25, 0.75, swap);
    c.b.alpha = smooth(0.25, 0.75, swap);
    c.rays.time = t * 0.55;
    c.rays.alpha = 0.55 * smooth(1.2, 2.2, t) * (1 - smooth(3.6, 4.6, t)) + 0.35 * smooth(5.0, 6.0, t);
    c.zoom.strength = 0.32 * E.depart(exiting);
  }, [exiting]);

  const iris = lerp(180, 1150, prog(t, 0.3, 1.7, E.cinematic));
  const tint = 1 - prog(t, 0.05, 0.75, E.glide);
  const mono: React.CSSProperties = { fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 20, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#f3eee6cc' };
  const serif: React.CSSProperties = { fontFamily: 'Instrument Serif', fontSize: 112, lineHeight: 1, color: C.cream, textShadow: '0 4px 40px rgba(0,0,0,.45)' };
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <AbsoluteFill style={{ clipPath: `circle(${iris.toFixed(1)}px at 50% 50%)` }}>
        <AbsoluteFill style={{ background: '#05070c' }} />
        <PixiLayer setup={setup} update={update} />
        <AbsoluteFill style={{ background: C.ember, opacity: tint }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ padding: '0 0 130px 150px', justifyContent: 'flex-end' }}>
        <SplitReveal text="04 / Image — GPU displacement" by="chars" mask="none" at={1.3} spread={0.5} duration={0.5} from={{ opacity: 0, xPercent: -30 }} style={{ ...mono, marginBottom: 26 }} />
        <div style={{ display: 'grid' }}>
          <SplitReveal text="Texture becomes light." by="words" mask="lines" at={1.5} spread={0.35} duration={1.0} exitAt={3.35} from={{ yPercent: 110, blur: 6 }} style={{ ...serif, gridArea: '1/1' }} />
          <SplitReveal text="Light becomes tide." by="words" mask="lines" at={4.55} spread={0.35} duration={1.0} from={{ yPercent: 110, blur: 6 }} style={{ ...serif, fontStyle: 'italic', gridArea: '1/1' }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
