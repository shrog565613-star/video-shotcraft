import React from 'react';
import { Composition } from 'remotion';
import { Demo } from './Demo';
import { DURATION, FPS } from './timeline';

export const Root: React.FC = () => (
  <Composition id="Motion2DDemo" component={Demo} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} />
);
