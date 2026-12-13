import React from 'react';
import { AbsoluteFill } from 'remotion';
import { gsap, useTimeline } from '../../toolkit/core/gsap';
import { ease as E } from '../../toolkit/core/ease';
import { circlePath } from '../../toolkit/transitions';
import { C } from '../timeline';

const CX = 960, CY = 540;
const STAR = (() => {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 44 : 104; return `${(330 + Math.cos(a) * r).toFixed(1)},${(540 + Math.sin(a) * r).toFixed(1)}`; });
  return `M${pts.join(' L')} Z`;
})();
const SQUIRCLE = 'M250,460 H410 Q430,460 430,480 V600 Q430,620 410,620 H250 Q230,620 230,600 V480 Q230,460 250,460 Z';
const ORBIT = (() => { // tilted ellipse as a path (MotionPath + DrawSVG share it)
  const n = 96, rx = 400, ry = 150, rot = (-16 * Math.PI) / 180;
  const pts = Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2 + Math.PI; const x = Math.cos(a) * rx, y = Math.sin(a) * ry; return `${(CX + x * Math.cos(rot) - y * Math.sin(rot)).toFixed(1)},${(CY + x * Math.sin(rot) + y * Math.cos(rot)).toFixed(1)}`; });
  return `M${pts.join(' L')}`;
})();

/** 03 — Vector: construction lines draw on, a body travels a motion path with a trail, shapes morph,
 *  a grid ripples; everything resolves into one ember disc that the next shot matches. */
export const Vector: React.FC = () => {
  const scope = useTimeline<SVGSVGElement>((tl, root) => {
    const q = gsap.utils.selector(root);
    // construction
    gsap.set(q('.draw'), { drawSVG: '0%' });
    tl.to(q('.grid'), { opacity: 1, duration: 1.2, ease: E.glide }, 0);
    tl.to(q('.c-outer'), { drawSVG: '100%', duration: 1.6, ease: E.settle }, 0.25);
    tl.to(q('.c-inner'), { drawSVG: '100%', duration: 1.4, ease: E.settle }, 0.45);
    tl.to(q('.cross'), { drawSVG: '100%', duration: 1.0, ease: E.settle, stagger: 0.12 }, 0.6);
    tl.to(q('.arc'), { drawSVG: '100%', duration: 1.3, ease: E.settle, stagger: 0.2 }, 0.8);
    tl.fromTo(q('.tick'), { opacity: 0, scale: 0.2 }, { opacity: 1, scale: 1, duration: 0.5, ease: E.rise, stagger: { amount: 0.9 }, transformOrigin: '50% 50%' }, 0.7);
    tl.fromTo(q('.label'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.7, ease: E.settle, stagger: 0.12 }, 1.0);
    // motion path body + trail (same ease and duration, so the trail is glued to it)
    gsap.set(q('.body'), { opacity: 0 });
    tl.to(q('.body'), { opacity: 1, duration: 0.3 }, 1.2);
    const orbit = root.querySelector<SVGPathElement>('.orbit')!;
    tl.to(q('.body'), { motionPath: { path: orbit, align: orbit, alignOrigin: [0.5, 0.5] }, duration: 3.6, ease: E.glide }, 1.2);
    tl.fromTo(q('.trail'), { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 3.6, ease: E.glide }, 1.2);
    tl.to(q('.trail'), { drawSVG: '100% 100%', duration: 1.1, ease: E.settle }, 4.4);
    // morphing glyph
    tl.fromTo(q('.morph'), { opacity: 0, scale: 0.6, svgOrigin: '330 540' }, { opacity: 1, scale: 1, duration: 0.9, ease: E.rise }, 0.9);
    tl.to(q('.morph'), { morphSVG: SQUIRCLE, rotate: 90, duration: 0.9, ease: E.cinematic, svgOrigin: '330 540' }, 2.0);
    tl.to(q('.morph'), { morphSVG: STAR, rotate: 180, duration: 0.9, ease: E.cinematic, svgOrigin: '330 540' }, 3.1);
    tl.to(q('.morph'), { morphSVG: circlePath(330, 540, 90), rotate: 270, duration: 0.9, ease: E.cinematic, svgOrigin: '330 540' }, 4.2);
    // grid ripple: in from the centre, then one pulse travels through it
    tl.fromTo(q('.dot'), { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.7, ease: E.overshoot, stagger: { grid: [7, 7], from: 'center', amount: 0.8 } }, 1.4);
    tl.to(q('.dot'), { keyframes: { scale: [1, 2.1, 1], fill: [C.cream, C.ember, C.cream] }, duration: 0.9, ease: E.glide, stagger: { grid: [7, 7], from: [0, 0], amount: 0.9 } }, 3.2);
    // resolve: everything clears, the inner ring fills into the ember disc (match-cut frame)
    tl.to(q('.clear'), { opacity: 0, duration: 0.7, ease: E.depart, stagger: 0.04 }, 5.0);
    tl.to(q('.c-inner'), { fill: C.ember, fillOpacity: 1, strokeOpacity: 0, duration: 0.7, ease: E.cinematic }, 5.35);
  });

  const mono = { fontFamily: 'JetBrains Mono', fontSize: 16, letterSpacing: '0.28em', fill: '#f3eee699' } as const;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <svg ref={scope} width={1920} height={1080} viewBox="0 0 1920 1080">
        <defs>
          <pattern id="v-grid" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M60 0H0V60" fill="none" stroke="#9fc6d61a" strokeWidth="1" /></pattern>
          <radialGradient id="v-fade"><stop offset="0.3" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
          <mask id="v-mask"><rect width="1920" height="1080" fill="url(#v-fade)" /></mask>
        </defs>
        <g className="clear"><rect className="grid" width="1920" height="1080" fill="url(#v-grid)" mask="url(#v-mask)" opacity={0} /></g>
        <g className="clear">
          <path className="draw cross" d={`M${CX - 470},${CY} H${CX + 470}`} stroke="#f3eee655" strokeWidth={1} />
          <path className="draw cross" d={`M${CX},${CY - 400} V${CY + 400}`} stroke="#f3eee655" strokeWidth={1} />
          <path className="draw cross" d={`M${CX - 300},${CY - 300} L${CX + 300},${CY + 300}`} stroke="#f3eee622" strokeWidth={1} />
        </g>
        <g className="clear">
          <path className="draw arc" d={`M${CX + 380},${CY} A380,380 0 0,1 ${CX - 130},${CY + 357}`} stroke={C.tide} strokeWidth={2} fill="none" />
          <path className="draw arc" d={`M${CX - 380},${CY} A380,380 0 0,1 ${CX + 130},${CY - 357}`} stroke={C.tide} strokeWidth={2} fill="none" />
        </g>
        <g className="clear">
          {Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * Math.PI * 2, r0 = i % 6 ? 318 : 306; return <line key={i} className="tick" x1={CX + Math.cos(a) * r0} y1={CY + Math.sin(a) * r0} x2={CX + Math.cos(a) * 330} y2={CY + Math.sin(a) * 330} stroke="#f3eee6aa" strokeWidth={i % 6 ? 1 : 2} />; })}
        </g>
        <g className="clear"><path className="draw c-outer" d={circlePath(CX, CY, 300)} stroke={C.cream} strokeWidth={1.5} fill="none" /></g>
        <path className="draw c-inner" d={circlePath(CX, CY, 180)} stroke={C.ember} strokeWidth={2} fill={C.ember} fillOpacity={0} />
        <g className="clear">
          <path className="orbit" d={ORBIT} fill="none" stroke="none" />
          <path className="trail" d={ORBIT} fill="none" stroke={C.ember} strokeWidth={2.5} strokeLinecap="round" />
          <circle className="body" r={11} fill={C.ember} style={{ filter: 'drop-shadow(0 0 10px rgba(255,106,43,.9))' }} />
        </g>
        <g className="clear"><path className="morph" d={circlePath(330, 540, 90)} fill="#ff6a2b26" stroke={C.cream} strokeWidth={2} opacity={0} /></g>
        <g className="clear">{Array.from({ length: 49 }, (_, i) => <circle key={i} className="dot" cx={1500 + (i % 7) * 42} cy={414 + Math.floor(i / 7) * 42} r={5} fill={C.cream} />)}</g>
        <g className="clear">
          <text className="label" x={150} y={135} style={{ ...mono, fill: '#f3eee6cc', fontSize: 20 }}>03 / VECTOR</text>
          <text className="label" x={250} y={700} style={mono}>MORPHSVG</text>
          <text className="label" x={1500} y={370} style={mono}>STAGGER · GRID</text>
          <text className="label" x={CX + 330} y={CY + 250} style={mono}>MOTIONPATH</text>
          <text className="label" x={CX - 470} y={CY - 18} style={mono}>DRAWSVG</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};
