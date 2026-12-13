import React from 'react';
import { AbsoluteFill } from 'remotion';
import { TransitionSeries, linearTiming } from '@remotion/transitions';
import '@fontsource/inter/400.css';
import '@fontsource/inter/800.css';
import '@fontsource/inter/900.css';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import '@fontsource/jetbrains-mono/500.css';
import { FontGate } from '../toolkit/core/FontGate';
import { Grain, Vignette } from '../toolkit/fx';
import { blobPath, circlePath, displacement, maskReveal, matchCut, rectPath, shapeMorph, whipPan, zoomThrough } from '../toolkit/transitions';
import { Opening } from './scenes/Opening';
import { Kinetic } from './scenes/Kinetic';
import { Vector } from './scenes/Vector';
import { ImagePlates } from './scenes/ImagePlates';
import { ParallaxDunes } from './scenes/ParallaxDunes';
import { Particles } from './scenes/Particles';
import { EndCard } from './scenes/EndCard';
import { C, SCENES, TRANSITIONS } from './timeline';
import { ease as E } from '../toolkit/core/ease';

const FONTS = ['400 40px Inter', '800 40px Inter', '900 40px Inter', '400 40px "Instrument Serif"', 'italic 400 40px "Instrument Serif"', '500 40px "JetBrains Mono"'];
const T = (frames: number) => linearTiming({ durationInFrames: frames });

export const Demo: React.FC = () => (
  <AbsoluteFill style={{ background: C.ink }}>
    <FontGate faces={FONTS}>
      <TransitionSeries>
        <TransitionSeries.Sequence durationInFrames={SCENES.opening}><Opening /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.shapeMorph)} presentation={shapeMorph({
          accent: C.ember, ease: E.glide,
          // radii chosen so the revealed area grows roughly evenly per segment (area ∝ r²)
          shapes: [circlePath(1500, 640, 4), blobPath(1500, 640, 260, 9, 0.24, 2), blobPath(1320, 600, 520, 10, 0.2, 4), blobPath(1080, 560, 820, 11, 0.16, 6), rectPath(-260, -260, 2440, 1600)],
        })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.kinetic}><Kinetic /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.whipPan)} presentation={whipPan({ direction: 'left' })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.vector}><Vector /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.matchCut)} presentation={matchCut({ cutAt: 0.5, punch: 0.05 })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.image}><ImagePlates /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.zoomThrough)} presentation={zoomThrough({ origin: '50% 46%' })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.parallax}><ParallaxDunes /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.displacement)} presentation={displacement({ scale: 170 })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.particles}><Particles /></TransitionSeries.Sequence>
        <TransitionSeries.Transition timing={T(TRANSITIONS.maskReveal)} presentation={maskReveal({ bands: 6, accent: C.ember })} />
        <TransitionSeries.Sequence durationInFrames={SCENES.endcard}><EndCard /></TransitionSeries.Sequence>
      </TransitionSeries>
    </FontGate>
    <Vignette strength={0.3} />
    <Grain opacity={0.09} />
  </AbsoluteFill>
);
