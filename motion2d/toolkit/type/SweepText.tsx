import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { ease as E, prog } from '../core/ease';

/**
 * Light sweep across type: a soft specular band travels through the letterforms (background-clip:text).
 * Render it on top of the same text (same font styles, e.g. inside a grid stack) — it paints only the
 * band, everything else is transparent, so it composes over any reveal animation.
 */
export const SweepText: React.FC<{
  text: string; at: number; duration?: number; color?: string; width?: number; angle?: number;
  style?: React.CSSProperties; className?: string;
}> = ({ text, at, duration = 1.4, color = 'rgba(255,248,236,0.95)', width = 14, angle = 108, style, className }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const p = prog(t, at, at + duration, E.glide);
  if (p <= 0 || p >= 1) return null;
  const c = -width + p * (100 + 2 * width); // band centre in % of the text box
  return (
    <div aria-hidden className={className} style={{
      ...style,
      color: 'transparent', WebkitTextFillColor: 'transparent',
      backgroundImage: `linear-gradient(${angle}deg, transparent ${c - width}%, ${color} ${c}%, transparent ${c + width}%)`,
      WebkitBackgroundClip: 'text', backgroundClip: 'text',
      filter: 'drop-shadow(0 0 18px rgba(255,236,210,0.35))',
      pointerEvents: 'none',
    }}>{text}</div>
  );
};
