import React, { createContext, useContext, useId } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { noise1 } from '../core/ease';

/** Film grain: per-frame seeded fractal noise (feTurbulence), composited with soft-light. Deterministic. */
export const Grain: React.FC<{ opacity?: number; size?: number; blend?: React.CSSProperties['mixBlendMode'] }> = ({ opacity = 0.11, size = 0.85, blend = 'overlay' }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <AbsoluteFill style={{ pointerEvents: 'none', mixBlendMode: blend, opacity }}>
      <svg width={width} height={height} aria-hidden>
        <filter id={`g-${id}`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency={size} numOctaves={2} seed={(frame * 7919) % 997} stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#g-${id})`} />
      </svg>
    </AbsoluteFill>
  );
};

/** Soft optical vignette. */
export const Vignette: React.FC<{ strength?: number; color?: string }> = ({ strength = 0.55, color = '0,0,0' }) => (
  <AbsoluteFill style={{ pointerEvents: 'none', background: `radial-gradient(ellipse 75% 70% at 50% 50%, transparent 55%, rgba(${color},${strength}) 100%)` }} />
);

/**
 * Living gradient: large soft colour fields drifting on slow, non-repeating noise paths over a base colour.
 * Reads as light moving through the frame rather than as an animated gradient.
 */
export const GradientField: React.FC<{ base: string; fields: { color: string; x: number; y: number; r: number; drift?: number; speed?: number }[]; blur?: number; seed?: number }> = ({ base, fields, blur = 60, seed = 1 }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const bg = fields.map((f, i) => {
    const d = f.drift ?? 8, s = f.speed ?? 0.12;
    const x = f.x + d * noise1(t * s + i * 10, seed + i);
    const y = f.y + d * 0.7 * noise1(t * s * 0.9 + i * 20 + 5, seed + i * 3);
    return `radial-gradient(circle at ${x.toFixed(2)}% ${y.toFixed(2)}%, ${f.color} 0%, transparent ${f.r}%)`;
  });
  return <AbsoluteFill style={{ background: base }}><AbsoluteFill style={{ backgroundImage: bg.join(','), filter: `blur(${blur}px)`, transform: 'scale(1.1)' }} /></AbsoluteFill>;
};

/** Elegant glow: stacked soft drop-shadows (tight core + wide bloom) — keeps letterforms crisp. */
export const glow = (color = '255,196,140', k = 1): React.CSSProperties => ({
  filter: `drop-shadow(0 0 ${2 * k}px rgba(${color},0.55)) drop-shadow(0 0 ${14 * k}px rgba(${color},0.35)) drop-shadow(0 0 ${48 * k}px rgba(${color},0.22))`,
});

/* ── Layered parallax ── */
type Cam = { x: number; y: number; zoom: number };
const CamCtx = createContext<Cam>({ x: 0, y: 0, zoom: 0 });
/**
 * <Parallax camera={(t) => ({ x, y, zoom })}> provides a virtual camera; each <Layer depth> moves by
 * camera × depth (0 = infinitely far, 1 = the focal plane, >1 = foreground), so planes separate naturally.
 */
export const Parallax: React.FC<{ camera: (t: number) => Cam; children: React.ReactNode }> = ({ camera, children }) => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  return <CamCtx.Provider value={camera(t)}><AbsoluteFill>{children}</AbsoluteFill></CamCtx.Provider>;
};
export const Layer: React.FC<{ depth: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ depth, children, style }) => {
  const c = useContext(CamCtx);
  return <AbsoluteFill style={{ ...style, transform: `translate(${(-c.x * depth).toFixed(2)}px, ${(-c.y * depth).toFixed(2)}px) scale(${(1 + c.zoom * depth).toFixed(4)})` }}>{children}</AbsoluteFill>;
};
