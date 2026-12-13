import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { ease as E, lerp, prog } from '../core/ease';

/**
 * Mask-based typography: oversized letters act as a window onto moving imagery / gradients
 * (background-clip:text), revealed by an eased directional wipe. `background` is any CSS background
 * (image url, gradient); it drifts and slowly scales inside the letters for parallax depth.
 */
export const TextWindow: React.FC<{
  text: string; background: string; at?: number; reveal?: number; drift?: [number, number]; zoom?: [number, number];
  duration?: number; direction?: 'up' | 'left'; blend?: React.CSSProperties['backgroundBlendMode']; style?: React.CSSProperties;
}> = ({ text, background, at = 0, reveal = 1.1, drift = [0, -6], zoom = [118, 106], duration = 6, direction = 'up', blend, style }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const r = prog(t, at, at + reveal, E.settle);
  const d = prog(t, at, at + duration, E.glide);
  const clip = direction === 'up' ? `inset(${(1 - r) * 100}% 0 0 0)` : `inset(0 ${(1 - r) * 100}% 0 0)`;
  return (
    <div style={{
      ...style, clipPath: clip,
      backgroundImage: background, backgroundBlendMode: blend, backgroundSize: `${lerp(zoom[0], zoom[1], d)}% auto`,
      backgroundPosition: `${50 + lerp(drift[0], drift[1], d) * 0.3}% ${50 + lerp(drift[0], drift[1], d)}%`,
      WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', WebkitTextFillColor: 'transparent',
      transform: `translateY(${(1 - r) * 6}%)`,
    }}>{text}</div>
  );
};
