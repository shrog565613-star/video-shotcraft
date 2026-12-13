import React, { useLayoutEffect, useRef, useState } from 'react';
import { AbsoluteFill, cancelRender, continueRender, delayRender, useCurrentFrame, useVideoConfig } from 'remotion';
import { Application } from 'pixi.js';

/**
 * PixiLayer — a GPU 2D layer that renders as a pure function of the Remotion frame.
 *
 *  setup(app)            async, once: build the scene graph, load textures. Return any context object.
 *  update(ctx, t, frame) sync, every frame: set every animated property from t (seconds, local to the
 *                        Sequence). Never accumulate state between frames — Remotion renders frames in
 *                        any order across several tabs, so a frame must not depend on the previous one.
 *
 * The ticker is never started; the layer renders exactly once per Remotion frame (preserveDrawingBuffer
 * keeps the pixels for the screenshot).
 */
export type PixiSetup<C> = (app: Application) => Promise<C> | C;
export type PixiUpdate<C> = (ctx: C, t: number, frame: number, app: Application) => void;

export function PixiLayer<C>({ setup, update, style }: { setup: PixiSetup<C>; update: PixiUpdate<C>; style?: React.CSSProperties }) {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<{ app: Application; ctx: C } | null>(null);
  const latest = useRef(frame);
  latest.current = frame;
  const [handle] = useState(() => delayRender('PixiLayer init', { timeoutInMilliseconds: 60000 }));

  useLayoutEffect(() => {
    let disposed = false;
    const app = new Application();
    (async () => {
      await app.init({
        canvas: canvas.current!, width, height, resolution: 1, preference: 'webgl',
        antialias: true, backgroundAlpha: 0, preserveDrawingBuffer: true, autoStart: false, sharedTicker: false,
      });
      app.ticker.stop();
      const ctx = await setup(app);
      if (disposed) return;
      state.current = { app, ctx };
      update(ctx, latest.current / fps, latest.current, app);
      app.render();
      continueRender(handle);
    })().catch((e) => cancelRender(e));
    return () => { disposed = true; state.current = null; try { app.destroy({ removeView: false }, { children: true }); } catch { /* not initialised */ } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    const s = state.current;
    if (!s) return;
    update(s.ctx, frame / fps, frame, s.app);
    s.app.render();
  }, [frame, fps, update]);

  return (
    <AbsoluteFill style={style}>
      <canvas ref={canvas} width={width} height={height} style={{ width: '100%', height: '100%', display: 'block' }} />
    </AbsoluteFill>
  );
}
