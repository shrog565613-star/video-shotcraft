/** Single source of truth for the demo's structure (frames @ 30 fps). */
export const FPS = 30;
export const SCENES = {
  opening: 180,   // 01 editorial title over living gradient + GPU dust
  kinetic: 195,   // 02 word-by-word statement + liquid text morph
  vector: 195,    // 03 line drawing, motion path, SVG morph, stagger grid
  image: 210,     // 04 match-cut lens → iris → GPU displacement between plates, godrays
  parallax: 210,  // 05 layered parallax dunes + editorial headline + light sweep
  particles: 210, // 06 5,000 particles condense into type
  endcard: 150,   // 07 mask-window title, glow, fade
} as const;
export const TRANSITIONS = {
  shapeMorph: 32,   // 01 → 02
  whipPan: 16,      // 02 → 03
  matchCut: 10,     // 03 → 04
  zoomThrough: 22,  // 04 → 05
  displacement: 24, // 05 → 06
  maskReveal: 22,   // 06 → 07
} as const;
export const DURATION = Object.values(SCENES).reduce((a, b) => a + b, 0) - Object.values(TRANSITIONS).reduce((a, b) => a + b, 0);

export const C = {
  ink: '#0b0b0f', paper: '#efe9df', ember: '#ff6a2b', cream: '#f3eee6', navy: '#0c1420', tide: '#7fc4cf',
};
