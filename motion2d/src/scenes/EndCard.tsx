import React from 'react';
import { AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { GradientField, glow } from '../../toolkit/fx';
import { TextWindow } from '../../toolkit/type/TextWindow';
import { SplitReveal } from '../../toolkit/type/SplitReveal';
import { ease as E, prog } from '../../toolkit/core/ease';
import { C } from '../timeline';

/** 07 — End card: mask-window title onto a moving silk plate, a quiet serif line, glowing credits, fade. */
export const EndCard: React.FC = () => {
  const { fps, durationInFrames } = useVideoConfig();
  const t = useCurrentFrame() / fps;
  const end = durationInFrames / fps;
  const out = prog(t, end - 0.7, end, E.glide);
  const rule = prog(t, 1.4, 2.4, E.settle);
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <GradientField base={C.ink} seed={21} blur={90} fields={[
        { color: 'rgba(255,106,43,0.25)', x: 30, y: 80, r: 45, drift: 8, speed: 0.1 },
        { color: 'rgba(127,196,207,0.12)', x: 78, y: 18, r: 40, drift: 10, speed: 0.08 },
      ]} />
      <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', opacity: 1 - out, transform: `scale(${1 + 0.02 * prog(t, 0, end, E.glide)})` }}>
        <TextWindow text="MADE TO MOVE" background={`linear-gradient(100deg, rgba(255,140,80,.6), rgba(255,226,200,.45) 50%, rgba(255,106,43,.55)), url(${staticFile('img/silk-ember.jpg')})`} blend="screen" at={0.25} reveal={1.2} duration={end}
          style={{ fontFamily: 'Inter', fontWeight: 900, fontSize: 204, letterSpacing: '-0.045em', lineHeight: 1, padding: '0 20px' }} />
        <div style={{ height: 1, width: 900, margin: '40px 0 30px', background: 'linear-gradient(90deg, transparent, #f3eee680, transparent)', transform: `scaleX(${rule})` }} />
        <SplitReveal text="a 2D motion toolkit" by="chars" mask="lines" at={1.25} spread={0.5} duration={1.0} from={{ yPercent: 110, blur: 6 }}
          style={{ fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 70, color: C.cream }} />
        <div style={{ marginTop: 34, ...glow('255,180,130', 0.8) }}>
          <SplitReveal text="GSAP 3.15  ·  PIXIJS 8.23  ·  REMOTION 4.0" by="chars" mask="none" at={1.9} spread={0.6} duration={0.6} from={{ opacity: 0, blur: 4 }}
            style={{ fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 22, letterSpacing: '0.32em', color: '#ffd9bf' }} />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
