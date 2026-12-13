import React, { useId } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { ease as E, prog } from '../core/ease';

/**
 * Liquid text morph: each word blurs into the next while an SVG alpha-threshold filter re-solidifies
 * the edges, so letters appear to melt from one shape into the other. Pure function of time.
 *
 *  words      ['IDEAS', 'RHYTHM', 'MOTION']
 *  changes    times (s) at which word i morphs into word i+1 (length = words.length - 1)
 *  morph      morph duration (s)
 * Text must be a single solid colour (the threshold works on alpha).
 */
export const TextMorph: React.FC<{ words: string[]; changes: number[]; morph?: number; maxBlur?: number; style?: React.CSSProperties }> = ({
  words, changes, morph = 0.7, maxBlur = 14, style,
}) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const id = useId().replace(/:/g, '');
  // amount of each word that is "present" (0..1)
  const presence = words.map((_, i) => {
    const inP = i === 0 ? 1 : prog(t, changes[i - 1], changes[i - 1] + morph, E.glide);
    const outP = i === words.length - 1 ? 0 : prog(t, changes[i], changes[i] + morph, E.glide);
    return Math.min(inP, 1 - outP);
  });
  const morphing = presence.some((p) => p > 0.001 && p < 0.999);
  return (
    <div style={{ position: 'relative', display: 'grid', placeItems: 'center', ...style }}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id={`goo-${id}`} x="-20%" y="-40%" width="140%" height="180%" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <div style={{ display: 'grid', placeItems: 'center', filter: morphing ? `url(#goo-${id})` : undefined, padding: '0.2em 0.4em' }}>
        {words.map((w, i) => {
          const p = presence[i];
          return (
            <span key={w + i} style={{
              gridArea: '1 / 1', whiteSpace: 'nowrap',
              opacity: p <= 0.001 ? 0 : Math.pow(p, 0.6),
              filter: morphing ? `blur(${(maxBlur * Math.pow(1 - p, 1.4)).toFixed(2)}px)` : undefined,
            }}>{w}</span>
          );
        })}
      </div>
    </div>
  );
};
