import { useLayoutEffect, useRef } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';

gsap.registerPlugin(SplitText, MorphSVGPlugin, DrawSVGPlugin, MotionPathPlugin);
// Frames are rendered out of order in several tabs: GSAP must never advance on its own clock.
gsap.ticker.lagSmoothing(0);

export { gsap, SplitText, MorphSVGPlugin, DrawSVGPlugin, MotionPathPlugin };

/**
 * useTimeline — the bridge between GSAP and Remotion.
 * Builds one paused GSAP timeline (inside a gsap.context scoped to `scope`, so SplitText and inline styles
 * are reverted on unmount) and seeks it to the current frame. The result is a pure function of the frame,
 * so it renders identically whether frames arrive in order or not.
 *
 * Rules for `build`: absolute positions only (tl.to(x, {...}, 1.2)), no `repeat: -1`, no random staggers
 * (use toolkit/core/ease `rng` or a function stagger), no onUpdate side-effects outside the scope.
 */
export function useTimeline<T extends HTMLElement | SVGElement>(build: (tl: gsap.core.Timeline, root: T) => void, offsetSeconds = 0) {
  const scope = useRef<T>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ paused: true });
      build(t, scope.current!);
      tl.current = t;
    }, scope.current!);
    return () => { tl.current = null; ctx.revert(); };
    // build is defined inline by callers; the timeline is (re)built only on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    tl.current?.seek(Math.max(0, frame / fps - offsetSeconds), true);
  }, [frame, fps, offsetSeconds]);

  return scope;
}
