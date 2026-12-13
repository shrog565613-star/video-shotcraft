import React from 'react';
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Layer, Parallax } from '../../toolkit/fx';
import { EditorialTitle } from '../../toolkit/type/EditorialTitle';
import { ease as E, lerp, noise1, prog } from '../../toolkit/core/ease';

// plates are 2240×1260, centred on the 1920×1080 frame so the camera can travel without exposing edges
const plate: React.CSSProperties = { position: 'absolute', left: -160, top: -90, width: 2240, height: 1260 };

/** 05 — Layered parallax: a virtual camera drifts across sky, three dune planes and a ghosted numeral,
 *  while an editorial headline settles on the focal plane and a light sweep crosses it. */
export const ParallaxDunes: React.FC = () => {
  const t = useCurrentFrame() / useVideoConfig().fps;
  const camera = (t: number) => {
    const k = prog(t, 0, 7, E.glide);
    return { x: lerp(-120, 120, k) + 6 * noise1(t * 0.6, 2), y: lerp(30, -20, k) + 4 * noise1(t * 0.5, 9), zoom: lerp(0, 0.07, k) };
  };
  const num = prog(t, 0.2, 1.8, E.settle);
  return (
    <AbsoluteFill style={{ background: '#0e0f18', overflow: 'hidden' }}>
      <Parallax camera={camera}>
        <Layer depth={0.12}><Img src={staticFile('img/dunes-sky.jpg')} style={plate} /></Layer>
        <Layer depth={0.3}>
          <div style={{ position: 'absolute', right: 120, top: 40, fontFamily: 'Instrument Serif', fontSize: 760, lineHeight: 1, color: 'transparent',
            WebkitTextStroke: '1.5px rgba(255,220,190,0.35)', opacity: num, transform: `translateY(${(1 - num) * 60}px)` }}>05</div>
        </Layer>
        <Layer depth={0.4}><Img src={staticFile('img/dunes-1.png')} style={plate} /></Layer>
        <Layer depth={0.7}><Img src={staticFile('img/dunes-2.png')} style={plate} /></Layer>
        <Layer depth={1.0}><Img src={staticFile('img/dunes-3.png')} style={plate} /></Layer>
        <Layer depth={1.25}>
          <AbsoluteFill style={{ justifyContent: 'flex-start', padding: '150px 0 0 170px' }}>
            <EditorialTitle index="05" eyebrow="Layered parallax" at={0.6} width={1100} color="#fbe9dc" accent="#ffb07a"
              headlineStyle={{ fontSize: 168, textShadow: '0 6px 50px rgba(20,8,10,0.5)' }}
              lines={[{ text: 'Built in' }, { text: 'layers.', style: { fontStyle: 'italic' }, sweep: true }]}
              sub="Sky, terrain and type on separate planes — depth from motion alone." />
          </AbsoluteFill>
        </Layer>
      </Parallax>
      {/* low warm haze between camera and scene */}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, transparent 55%, rgba(255,150,90,0.10) 80%, rgba(10,6,10,0.5) 100%)', pointerEvents: 'none' }} />
    </AbsoluteFill>
  );
};
