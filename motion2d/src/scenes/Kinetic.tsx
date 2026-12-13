import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { SplitReveal } from '../../toolkit/type/SplitReveal';
import { TextMorph } from '../../toolkit/type/TextMorph';
import { ease as E, prog } from '../../toolkit/core/ease';
import { C } from '../timeline';

const big: React.CSSProperties = { fontFamily: 'Inter', fontWeight: 800, fontSize: 138, lineHeight: 1.02, letterSpacing: '-0.045em', color: C.ink };
const mono: React.CSSProperties = { fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 20, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#0b0b0f99' };

/** 02 — Kinetic type: masked word-by-word statement, a drawn highlight, and a liquid text morph. */
export const Kinetic: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const mark = prog(t, 1.55, 2.25, E.settle);
  const label = prog(t, 2.5, 3.1, E.settle);
  const drift = prog(t, 0, 6.5, E.glide);
  return (
    <AbsoluteFill style={{ background: C.paper }}>
      {/* paper tone: faint warm falloff */}
      <AbsoluteFill style={{ background: 'radial-gradient(ellipse 80% 70% at 30% 40%, rgba(255,255,255,0.55), transparent 70%)' }} />
      <div style={{ position: 'absolute', left: 150, top: 120, ...mono }}>
        <SplitReveal text="02 / Kinetic type" by="chars" mask="none" at={0.2} spread={0.4} duration={0.5} from={{ opacity: 0, xPercent: -30 }} />
      </div>
      <div style={{ position: 'absolute', left: 140, top: 250, transform: `translateY(${-46 * drift}px) scale(${1 + 0.025 * drift})`, transformOrigin: '0% 50%' }}>
        <SplitReveal text="We shape" by="words" mask="words" at={0.3} spread={0.15} duration={0.95} from={{ yPercent: 105 }} style={big} />
        <SplitReveal text="time, rhythm" by="words" mask="words" at={0.52} spread={0.18} duration={0.95} from={{ yPercent: 105 }} style={big} />
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <div style={{ position: 'absolute', left: -8, right: -14, top: '18%', bottom: '8%', background: C.ember, transform: `scaleX(${mark})`, transformOrigin: 'left', borderRadius: 4 }} />
          <SplitReveal text="& attention." by="words" mask="words" at={0.76} spread={0.18} duration={0.95} from={{ yPercent: 105 }} style={{ ...big, position: 'relative' }} />
        </div>
      </div>
      {/* liquid morph band */}
      <div style={{ position: 'absolute', right: 150, bottom: 150, width: 760, transform: `translateY(${-30 * drift}px)`, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 18 }}>
        <div style={{ ...mono, opacity: label, transform: `translateY(${(1 - label) * 12}px)` }}>fig. 02 — text morph</div>
        <div style={{ height: 1, width: `${label * 100}%`, background: '#0b0b0f40' }} />
        <div style={{ opacity: prog(t, 2.6, 3.2, E.glide), transform: `translateY(${(1 - prog(t, 2.6, 3.4, E.settle)) * 30}px)` }}>
          <TextMorph words={['ideas', 'rhythm', 'motion']} changes={[4.0, 5.2]} morph={0.75}
            style={{ fontFamily: 'Instrument Serif', fontStyle: 'italic', fontSize: 190, lineHeight: 1, color: C.ember }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
