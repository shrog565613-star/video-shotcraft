import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { SplitReveal } from './SplitReveal';
import { SweepText } from './SweepText';
import { ease as E, prog } from '../core/ease';

export type EditorialLine = { text: string; style?: React.CSSProperties; sweep?: boolean };

/**
 * Editorial title sequence: index + eyebrow (letter-spaced mono, chars tick in), a hairline rule that draws,
 * headline lines rising through line masks (one gesture, staggered per line), an optional light sweep on
 * flagged lines and a quiet sub-line. Everything is timed from `at`; `exitAt` sends it all out together.
 */
export const EditorialTitle: React.FC<{
  index?: string; eyebrow: string; lines: EditorialLine[]; sub?: string;
  at?: number; exitAt?: number; align?: 'left' | 'center'; color?: string; accent?: string;
  headlineStyle?: React.CSSProperties; width?: number;
}> = ({ index, eyebrow, lines, sub, at = 0, exitAt, align = 'left', color = '#f3eee6', accent = '#ff6a2b', headlineStyle, width = 1400 }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const rule = prog(t, at + 0.15, at + 1.15, E.settle);
  const ruleOut = exitAt !== undefined ? prog(t, exitAt, exitAt + 0.55, E.depart) : 0;
  const mono: React.CSSProperties = { fontFamily: 'JetBrains Mono', fontWeight: 500, fontSize: 22, letterSpacing: '0.32em', textTransform: 'uppercase', color };
  const head: React.CSSProperties = { fontFamily: 'Instrument Serif', fontWeight: 400, fontSize: 150, lineHeight: 0.98, letterSpacing: '-0.015em', color, ...headlineStyle };
  return (
    <div style={{ width, display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', textAlign: align }}>
      <div style={{ display: 'flex', gap: 28, alignItems: 'center' }}>
        {index && <SplitReveal text={index} by="chars" at={at} spread={0.1} duration={0.6} from={{ yPercent: 100 }} exitAt={exitAt} style={{ ...mono, color: accent }} />}
        <SplitReveal text={eyebrow} by="chars" mask="none" at={at + 0.1} spread={0.55} duration={0.5} from={{ opacity: 0, xPercent: -40, blur: 4 }}
          exitAt={exitAt} exitTo={{ opacity: 0, blur: 4 }} style={mono} />
      </div>
      <div style={{ height: 1, width: '100%', margin: '30px 0 34px', background: `linear-gradient(90deg, ${color}aa, ${color}22)`,
        transform: `scaleX(${rule * (1 - ruleOut)})`, transformOrigin: ruleOut > 0 ? 'right' : align === 'center' ? 'center' : 'left' }} />
      {lines.map((l, i) => {
        const s = { ...head, ...l.style };
        const lat = at + 0.35 + i * 0.16;
        return (
          <div key={i} style={{ display: 'grid' }}>
            <SplitReveal text={l.text} by="chars" at={lat} spread={0.45} duration={1.05} from={{ yPercent: 115, rotate: 4, blur: 8 }}
              exitAt={exitAt !== undefined ? exitAt + i * 0.06 : undefined} style={{ ...s, gridArea: '1/1' }} />
            {l.sweep && <SweepText text={l.text} at={lat + 1.25} duration={1.5} style={{ ...s, gridArea: '1/1' }} />}
          </div>
        );
      })}
      {sub && <SplitReveal text={sub} by="words" mask="none" at={at + 0.9 + lines.length * 0.16} spread={0.5} duration={0.9}
        from={{ opacity: 0, yPercent: 40, blur: 5 }} exitAt={exitAt} exitTo={{ opacity: 0, blur: 4 }}
        style={{ fontFamily: 'Inter', fontWeight: 400, fontSize: 30, letterSpacing: '0.01em', color: `${color}b3`, marginTop: 34, maxWidth: 900 }} />}
    </div>
  );
};
