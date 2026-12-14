// QA stills from the bundle with one reused browser (WebGL via ANGLE/SwiftShader), plus a contact sheet.
// Usage (in motion2d/):  npx remotion bundle src/index.ts --out-dir=build && node scripts/stills.mjs out/qa 30 120 260 ...
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(path.resolve('package.json'));
const { openBrowser, selectComposition, renderStill } = require('@remotion/renderer');
const [outDir, ...frames] = process.argv.slice(2);
if (!outDir || !frames.length) { console.error('usage: node scripts/stills.mjs <outDir> <frame> [...]'); process.exit(1); }
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = path.resolve(process.env.BUNDLE ?? 'build');
const chromiumOptions = { gl: 'swangle' };
const browser = await openBrowser('chrome', { chromeMode: 'headless-shell', browserExecutable: '/opt/pw-browsers/chromium_headless_shell', chromiumOptions });
const files = [];
try {
  const composition = await selectComposition({ serveUrl, id: process.env.COMP ?? 'Motion2DDemo', puppeteerInstance: browser, chromiumOptions });
  for (const f of frames.map(Number)) {
    const out = path.join(outDir, `f${String(f).padStart(4, '0')}.jpg`);
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, output: out, frame: f, imageFormat: 'jpeg', jpegQuality: 90, puppeteerInstance: browser, chromiumOptions });
    files.push(out);
    console.log(`f${f} ${Date.now() - t0}ms`);
  }
} finally { await browser.close({ silent: true }); }

// contact sheet: 4 columns of 480×270 tiles, frame number burned in
const cols = 4, rows = Math.ceil(files.length / cols);
const inputs = files.flatMap((f) => ['-i', f]);
const tiles = files.map((f, i) => `[${i}:v]scale=480:270,drawtext=text='${path.basename(f, '.jpg')}':x=8:y=8:fontsize=18:fontcolor=white:box=1:boxcolor=black@0.6[t${i}]`).join(';');
const layout = files.map((_, i) => `${(i % cols) * 480}_${Math.floor(i / cols) * 270}`).join('|');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...inputs, '-filter_complex', `${tiles};${files.map((_, i) => `[t${i}]`).join('')}xstack=inputs=${files.length}:layout=${layout}:fill=black`, path.join(outDir, 'sheet.jpg')]);
console.log(`sheet: ${path.join(outDir, 'sheet.jpg')} (${cols}×${rows})`);
