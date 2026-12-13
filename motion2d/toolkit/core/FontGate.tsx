import React, { useEffect, useState } from 'react';
import { cancelRender, continueRender, delayRender } from 'remotion';

/**
 * Holds rendering until the listed font faces are loaded, so SplitText measures real glyphs
 * (line breaks and masks are computed once, on mount) and nothing renders in a fallback font.
 * `faces` are CSS font shorthands, e.g. '600 100px Inter'.
 */
export const FontGate: React.FC<{ faces: string[]; children: React.ReactNode }> = ({ faces, children }) => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('fonts'));
  useEffect(() => {
    Promise.all(faces.map((f) => document.fonts.load(f)))
      .then((loaded) => {
        const missing = faces.filter((_, i) => loaded[i].length === 0);
        if (missing.length) throw new Error('Font(s) failed to load: ' + missing.join(', '));
        return document.fonts.ready;
      })
      .then(() => { setReady(true); continueRender(handle); })
      .catch((e) => cancelRender(e));
  }, [faces, handle]);
  return ready ? <>{children}</> : null;
};
