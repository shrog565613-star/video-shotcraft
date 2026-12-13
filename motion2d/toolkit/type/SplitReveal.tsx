import React from 'react';
import { gsap, SplitText, useTimeline } from '../core/gsap';
import { ease as E, type Ease } from '../core/ease';

export type RevealFrom = { yPercent?: number; xPercent?: number; rotate?: number; blur?: number; opacity?: number; scale?: number; letterSpacing?: string };

export type SplitRevealProps = {
  text: string;
  /** unit that animates */
  by?: 'chars' | 'words' | 'lines';
  /** unit whose box clips the motion (mask-based typography); 'none' for an open reveal */
  mask?: 'lines' | 'words' | 'chars' | 'none';
  /** start time (s, local to the Sequence) */
  at?: number;
  /** total spread of the stagger across all units (s) */
  spread?: number;
  /** duration of each unit's move (s) */
  duration?: number;
  from?: RevealFrom;
  staggerFrom?: 'start' | 'end' | 'center' | 'edges';
  ease?: Ease;
  /** optional exit: units leave upward through the same mask */
  exitAt?: number;
  exitDuration?: number;
  exitTo?: RevealFrom;
  style?: React.CSSProperties;
  className?: string;
  as?: 'div' | 'h1' | 'h2' | 'p' | 'span';
};

const toVars = (f: RevealFrom) => {
  const v: gsap.TweenVars = {};
  if (f.yPercent !== undefined) v.yPercent = f.yPercent;
  if (f.xPercent !== undefined) v.xPercent = f.xPercent;
  if (f.rotate !== undefined) v.rotate = f.rotate;
  if (f.opacity !== undefined) v.opacity = f.opacity;
  if (f.scale !== undefined) v.scale = f.scale;
  if (f.blur !== undefined) v.filter = `blur(${f.blur}px)`;
  if (f.letterSpacing !== undefined) v.letterSpacing = f.letterSpacing;
  return v;
};

/**
 * Character / word / line reveals with optional masks (GSAP SplitText), seeked per frame.
 * Defaults give the signature "rise through a mask" with a slight blur-to-sharp settle.
 */
export const SplitReveal: React.FC<SplitRevealProps> = ({
  text, by = 'chars', mask = 'lines', at = 0, spread = 0.5, duration = 0.9,
  from = { yPercent: 110, blur: 6 }, staggerFrom = 'start', ease = E.rise,
  exitAt, exitDuration = 0.6, exitTo = { yPercent: -110, blur: 4 }, style, className, as = 'div',
}) => {
  const scope = useTimeline<HTMLElement>((tl, root) => {
    const split = SplitText.create(root, {
      type: by === 'lines' ? 'lines' : by === 'words' ? 'lines,words' : 'lines,words,chars',
      mask: mask === 'none' ? undefined : mask,
      linesClass: 'm2d-line', wordsClass: 'm2d-word', charsClass: 'm2d-char',
    });
    const units = (by === 'chars' ? split.chars : by === 'words' ? split.words : split.lines) as HTMLElement[];
    const rest: gsap.TweenVars = { yPercent: 0, xPercent: 0, rotate: 0, opacity: 1, scale: 1 };
    if (from.blur !== undefined) rest.filter = 'blur(0px)';
    gsap.set(units, { ...toVars(from), transformOrigin: '50% 100%' });
    tl.to(units, { ...rest, duration, ease, stagger: { amount: spread, from: staggerFrom, ease: E.glide } }, at);
    if (exitAt !== undefined) tl.to(units, { ...toVars(exitTo), duration: exitDuration, ease: E.depart, stagger: { amount: spread * 0.6, from: staggerFrom } }, exitAt);
  });
  const Tag = as as 'div';
  return <Tag ref={scope as React.RefObject<HTMLDivElement>} className={className} style={{ margin: 0, ...style }}>{text}</Tag>;
};
