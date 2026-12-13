/**
 * Cinematic transitions as Remotion TransitionSeries presentations.
 * Each takes linear progress from linearTiming() and applies its own curve from toolkit/core/ease,
 * so timing feel lives with the transition, not with the caller.
 *
 *   <TransitionSeries.Transition presentation={whipPan({ direction: 'left' })} timing={linearTiming({ durationInFrames: 16 })} />
 *
 * The entering scene is drawn on top of the exiting one (TransitionSeries order), and TransitionSeries keeps
 * the entering presentation mounted (at progress 1) for the rest of that scene: every presentation must be
 * the identity at p = 1.
 * Scenes can read their own transition progress with useTransitionProgress() (e.g. a Pixi scene that adds
 * GPU zoom-blur while it exits).
 */
import React, { useId, useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, useVideoConfig } from 'remotion';
import type { TransitionPresentation, TransitionPresentationComponentProps } from '@remotion/transitions';
import { gsap } from '../core/gsap';
import { ease as E, prog, smooth, velocity, lerp, type Ease } from '../core/ease';

type P<T extends Record<string, unknown>> = TransitionPresentationComponentProps<T>;
const make = <T extends Record<string, unknown>>(component: React.FC<P<T>>, props: T): TransitionPresentation<T> => ({ component, props });
const sid = () => useId().replace(/[^a-zA-Z0-9_-]/g, '');

/* ───────────────────────── 1. SVG shape morph ───────────────────────── */
type ShapeMorphProps = { shapes: string[]; accent?: string; ease?: Ease; exitScale?: number };
const ShapeMorph: React.FC<P<ShapeMorphProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const { width, height } = useVideoConfig();
  const id = sid();
  const clip = useRef<SVGPathElement>(null), ring = useRef<SVGPathElement>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const f = passedProps.ease ?? E.cinematic;
  const entering = presentationDirection === 'entering';
  useLayoutEffect(() => {
    if (!entering) return;
    const t = gsap.timeline({ paused: true });
    passedProps.shapes.slice(1).forEach((d, i) => t.to([clip.current, ring.current], { morphSVG: { shape: d, type: 'rotational' }, duration: 1, ease: 'none' }, i));
    tl.current = t;
    return () => { t.kill(); };
  }, [entering, passedProps.shapes]);
  useLayoutEffect(() => { tl.current?.progress(f(p)); });
  if (!entering) {
    const e = f(p);
    return <AbsoluteFill style={{ transform: `scale(${lerp(1, passedProps.exitScale ?? 0.94, e)})`, filter: `brightness(${lerp(1, 0.55, e)})` }}>{children}</AbsoluteFill>;
  }
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
        <defs><clipPath id={`sm-${id}`} clipPathUnits="userSpaceOnUse"><path ref={clip} d={passedProps.shapes[0]} /></clipPath></defs>
      </svg>
      <AbsoluteFill style={{ clipPath: `url(#sm-${id})` }}>{children}</AbsoluteFill>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 1 - smooth(0.55, 0.95, p) }} aria-hidden>
        <path ref={ring} d={passedProps.shapes[0]} fill="none" stroke={passedProps.accent ?? '#ff6a2b'} strokeWidth={3} />
      </svg>
    </AbsoluteFill>
  );
};
/** Incoming scene is revealed through a shape that morphs (GSAP MorphSVG) — e.g. dot → blob → full frame. */
export const shapeMorph = (props: ShapeMorphProps) => make(ShapeMorph, props);

/* ───────────────────────── 2. Whip pan / directional push (motion blur from real velocity) ───────────────────────── */
type WhipProps = { direction?: 'left' | 'right' | 'up' | 'down'; blur?: number; ease?: Ease; streak?: boolean };
const Whip: React.FC<P<WhipProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const id = sid();
  const dir = passedProps.direction ?? 'left';
  const f = passedProps.ease ?? E.whip;
  const e = f(p);
  const v = velocity(f, p); // 0 at the ends, peak mid-move
  const horizontal = dir === 'left' || dir === 'right';
  const sign = dir === 'left' || dir === 'up' ? -1 : 1;
  const off = presentationDirection === 'exiting' ? sign * e * 100 : -sign * (1 - e) * 100;
  const b = Math.min(1, v / 4.5) * (passedProps.blur ?? 70);
  const transform = horizontal ? `translateX(${off}%)` : `translateY(${off}%)`;
  return (
    <AbsoluteFill>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id={`wb-${id}`} x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation={horizontal ? `${b.toFixed(1)} 0` : `0 ${b.toFixed(1)}`} /></filter>
      </svg>
      <AbsoluteFill style={{ transform, filter: b > 0.4 ? `url(#wb-${id})` : undefined }}>{children}</AbsoluteFill>
      {passedProps.streak && presentationDirection === 'entering' && (
        <AbsoluteFill style={{ pointerEvents: 'none', opacity: Math.min(1, v / 4.5) * 0.55, mixBlendMode: 'screen',
          background: horizontal ? 'linear-gradient(180deg, transparent 38%, rgba(255,214,170,.55) 50%, transparent 62%)'
            : 'linear-gradient(90deg, transparent 38%, rgba(255,214,170,.55) 50%, transparent 62%)', filter: 'blur(30px)' }} />
      )}
    </AbsoluteFill>
  );
};
/** Whip pan: both scenes travel together with directional blur proportional to the ease's velocity. */
export const whipPan = (props: WhipProps = {}) => make(Whip, { streak: true, ...props });
/** Directional push: same mechanics, calmer curve and less blur — for "blur & directional motion". */
export const push = (props: WhipProps = {}) => make(Whip, { ease: E.cinematic, blur: 36, streak: false, direction: 'up', ...props });

/* ───────────────────────── 3. Match cut ───────────────────────── */
type MatchProps = { cutAt?: number; punch?: number; origin?: string };
const Match: React.FC<P<MatchProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const cut = passedProps.cutAt ?? 0.5, punch = passedProps.punch ?? 0.04;
  // one continuous camera push spanning both shots, so the cut lands mid-motion
  const s = 1 + punch * (presentationDirection === 'exiting' ? E.glide(p) : 1 - E.glide(p));
  const visible = presentationDirection === 'exiting' ? true : p >= cut;
  return <AbsoluteFill style={{ transform: `scale(${s})`, transformOrigin: passedProps.origin ?? '50% 50%', opacity: visible ? 1 : 0 }}>{children}</AbsoluteFill>;
};
/** Match cut: a hard cut at `cutAt`, hidden inside one continuous push. Design both shots so a shape
 *  (position, size, colour) is shared across the cut. */
export const matchCut = (props: MatchProps = {}) => make(Match, props);

/* ───────────────────────── 4. Zoom through ───────────────────────── */
type ZoomProps = { origin?: string; blur?: number; depth?: number };
const Zoom: React.FC<P<ZoomProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const blur = passedProps.blur ?? 22, origin = passedProps.origin ?? '50% 50%';
  if (presentationDirection === 'exiting') {
    const e = E.cinematic(p);
    return <AbsoluteFill style={{ transformOrigin: origin, transform: `scale(${lerp(1, passedProps.depth ?? 2.4, e)})`, filter: `blur(${(blur * smooth(0.1, 0.8, p)).toFixed(1)}px)`, opacity: 1 - smooth(0.45, 0.85, p) }}>{children}</AbsoluteFill>;
  }
  const q = prog(p, 0.3, 1, E.settle);
  return <AbsoluteFill style={{ transformOrigin: origin, transform: `scale(${lerp(0.78, 1, q)})`, filter: q < 0.999 ? `blur(${(blur * (1 - q)).toFixed(1)}px)` : undefined, opacity: smooth(0.3, 0.6, p) }}>{children}</AbsoluteFill>;
};
/** Smooth zoom transition: push into the outgoing shot, the next one settles out of the blur. */
export const zoomThrough = (props: ZoomProps = {}) => make(Zoom, props);

/* ───────────────────────── 5. Displacement ───────────────────────── */
type DispProps = { scale?: number; frequency?: number; seed?: number };
const Disp: React.FC<P<DispProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const id = sid();
  const entering = presentationDirection === 'entering';
  const amount = Math.sin(Math.PI * E.glide(p)); // 0 → 1 → 0 across the whole transition
  const s = (passedProps.scale ?? 170) * (entering ? Math.max(amount, 1 - p) : Math.max(amount, p)) * (entering ? 1 - smooth(0.85, 1, p) : 1);
  const opacity = entering ? smooth(0.28, 0.72, p) : 1;
  const fq = (passedProps.frequency ?? 0.0035) * (1 + 0.25 * p);
  return (
    <AbsoluteFill>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id={`dp-${id}`} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={`${fq.toFixed(5)} ${(fq * 1.6).toFixed(5)}`} numOctaves={1} seed={passedProps.seed ?? 7} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={s.toFixed(1)} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <AbsoluteFill style={{ opacity, filter: s > 0.5 ? `url(#dp-${id})` : undefined }}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};
/** Displacement transition: both shots liquefy through the same fractal-noise field and dissolve. */
export const displacement = (props: DispProps = {}) => make(Disp, props);

/* ───────────────────────── 6. Mask reveal (staggered angled bands) ───────────────────────── */
type MaskProps = { bands?: number; skew?: number; accent?: string; spread?: number };
const Mask: React.FC<P<MaskProps>> = ({ children, presentationDirection, presentationProgress: p, passedProps }) => {
  const { width, height } = useVideoConfig();
  const id = sid();
  const n = passedProps.bands ?? 6, skew = passedProps.skew ?? -14, spread = passedProps.spread ?? 0.45;
  if (presentationDirection === 'exiting') {
    const e = E.cinematic(p);
    return <AbsoluteFill style={{ transform: `translateX(${-4 * e}%)`, filter: `brightness(${lerp(1, 0.5, e)})` }}>{children}</AbsoluteFill>;
  }
  const over = height * Math.tan((Math.abs(skew) * Math.PI) / 180);
  const bw = (width + over * 2) / n;
  const bands = Array.from({ length: n }, (_, i) => {
    const q = prog(p, (i / (n - 1)) * spread, (i / (n - 1)) * spread + (1 - spread), E.cinematic);
    return { x: -over + i * bw, w: bw * q + (q > 0 ? 1 : 0), q };
  });
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        {/* clipPath may only contain shapes (a <g> inside is ignored), so the skew lives on the clipPath itself */}
        <defs><clipPath id={`mr-${id}`} clipPathUnits="userSpaceOnUse" transform={`skewX(${skew}) translate(${over / 2}, 0)`}>
          {bands.map((b, i) => <rect key={i} x={b.x} y={0} width={Math.max(0, b.w)} height={height} />)}
        </clipPath></defs>
      </svg>
      <AbsoluteFill style={{ clipPath: `url(#mr-${id})` }}>{children}</AbsoluteFill>
      <svg width={width} height={height} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
        <g transform={`skewX(${skew}) translate(${over / 2}, 0)`}>
          {bands.map((b, i) => b.q > 0 && b.q < 1 && <rect key={i} x={b.x + b.w - 2} y={0} width={2} height={height} fill={passedProps.accent ?? '#ff6a2b'} opacity={Math.sin(Math.PI * b.q)} />)}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
/** Mask reveal: angled bands open in a staggered cascade, each leading edge lit by a hairline. */
export const maskReveal = (props: MaskProps = {}) => make(Mask, props);

/* ───────────────────────── shape helpers for shapeMorph ───────────────────────── */
export const circlePath = (cx: number, cy: number, r: number) =>
  `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`;
export const rectPath = (x: number, y: number, w: number, h: number) => `M${x},${y} H${x + w} V${y + h} H${x} Z`;
/** Organic closed blob through n points around (cx, cy); `wobble` is the radius variance (0..1). */
export function blobPath(cx: number, cy: number, r: number, n = 9, wobble = 0.22, seed = 3) {
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + wobble * Math.sin(i * 2.399 + seed) * Math.cos(i * 1.13 + seed * 0.7);
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  });
  // Catmull-Rom → cubic Bézier, closed
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + ' Z';
}
