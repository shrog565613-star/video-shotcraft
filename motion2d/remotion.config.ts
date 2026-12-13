import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(95);
Config.setOverwriteOutput(true);
// PixiJS needs WebGL in headless Chromium: ANGLE + SwiftShader works without a GPU.
Config.setChromiumOpenGlRenderer('swangle');
Config.setConcurrency(3);
Config.setCrf(16);
// Standard limited-range 4:2:0 with BT.709 tags (JPEG frames would otherwise yield full-range yuvj420p)
Config.setPixelFormat('yuv420p');
Config.setColorSpace('bt709');
// Local chrome-headless-shell (remotion.media CDN is not reachable from this environment)
Config.setBrowserExecutable('/opt/pw-browsers/chromium_headless_shell');
