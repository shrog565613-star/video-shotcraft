// Verifies the GSAP install and the test animation, then renders it to MP4.
// Usage (from repo root):  node gsap-test/verify.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright'); // pre-installed global Playwright

const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, 'out');
const frames = path.join(out, 'frames');
rmSync(out, { recursive: true, force: true });
mkdirSync(frames, { recursive: true });

const FPS = 30;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(pathToFileURL(path.join(dir, 'index.html')).href + '?capture');
await page.evaluate(() => window.ready);
const info = await page.evaluate(() => window.gsapInfo);
const stage = page.locator('#stage');

let pass = 0;
const check = (name, fn) => { fn(); pass++; console.log(`  PASS  ${name}`); };
const at = async (t, fn) => page.evaluate(([t, src]) => { window.seek(t); return new Function(`return (${src})()`)(); }, [t, fn.toString()]);

console.log(`GSAP ${info.version} · timeline ${info.duration.toFixed(2)}s · ${info.lines} masked lines / ${info.chars} chars`);
check('GSAP version >= 3.13', () => { const [a, b] = info.version.split('.').map(Number); assert.ok(a > 3 || (a === 3 && b >= 13)); });
check('SplitText split headline into masked lines + chars', () => { assert.equal(info.lines, 2); assert.equal(info.chars, 'CINEMATICTEXTREVEALS'.length); });
check('timeline labels sequenced in order', () => {
  const L = info.labels; const order = ['open', 'headline', 'sub', 'cards', 'exit', 'final'];
  order.slice(1).forEach((k, i) => assert.ok(L[k] > L[order[i]], `${k} after ${order[i]}`));
});

// Text reveal: chars start hidden below their line mask and end at rest.
const headChars = '() => Array.from(document.querySelectorAll(".headline *")).filter(e => e.children.length === 0).map(e => gsap.getProperty(e, "yPercent"))';
const y0 = await at(0, new Function(`return ${headChars}`)());
check('reveal: headline chars hidden below line mask at t=0', () => assert.ok(y0.every((v) => v >= 114)));
const yEnd = await at(info.labels.cards, new Function(`return ${headChars}`)());
check('reveal: headline chars at rest after reveal', () => assert.ok(yEnd.every((v) => Math.abs(v) < 0.01)));

// Stagger: mid-reveal, earlier chars are further along than later ones.
const yMid = await at(info.labels.headline + 0.35, new Function(`return ${headChars}`)());
check('stagger: earlier chars lead later chars mid-reveal', () => { for (let i = 1; i < yMid.length; i++) assert.ok(yMid[i] >= yMid[i - 1] - 1e-6); assert.ok(yMid.at(-1) - yMid[0] > 20); });

// Smooth easing: sample one char across its tween — monotonic, no jumps, ease-out shape.
const samples = [];
for (let k = 0; k <= 33; k++) samples.push(await at(info.labels.headline + k / FPS, () => gsap.getProperty(Array.from(document.querySelectorAll('.headline *')).filter((e) => e.children.length === 0)[0], 'yPercent')));
check('easing: monotonic, ease-out (first half covers most distance)', () => {
  for (let i = 1; i < samples.length; i++) assert.ok(samples[i] <= samples[i - 1] + 1e-6);
  assert.ok(115 - samples[16] > 0.85 * 115, `half-time progress ${(115 - samples[16]).toFixed(1)}`);
});

// Cards stagger: at cards+0.15 the first card is more visible than the last.
const cardsOp = await at(info.labels.cards + 0.15, () => Array.from(document.querySelectorAll('.card')).map((c) => +getComputedStyle(c).opacity));
check('stagger: cards appear in sequence', () => assert.ok(cardsOp[0] > cardsOp[3]));

// Sequencing: at the end, the intro elements are gone and the final title is fully in.
const end = await at(info.duration, () => ({ final: +getComputedStyle(document.querySelector('.final')).opacity, head: +getComputedStyle(document.querySelector('.headline')).opacity, ar: +getComputedStyle(document.querySelector('.ar')).opacity }));
check('sequence: exit completes before final title lands', () => { assert.equal(end.head, 0); assert.equal(end.ar, 0); assert.equal(end.final, 1); });

// Determinism: seeking to the same time (from different directions) renders identical pixels.
await at(5.0, () => 0); const a = await stage.screenshot();
await at(1.0, () => 0); await at(2.3, () => 0); await at(5.0, () => 0); const b = await stage.screenshot();
check('deterministic seek (frame-accurate, Remotion-compatible)', () => assert.ok(a.equals(b)));

// Render every frame and encode.
const n = Math.round(info.duration * FPS);
for (let f = 0; f <= n; f++) {
  await page.evaluate((t) => window.seek(t), f / FPS);
  await stage.screenshot({ path: path.join(frames, `f${String(f).padStart(4, '0')}.png`) });
}
await browser.close();
check('no page or console errors', () => assert.deepEqual(errors, []));

execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(frames, 'f%04d.png'), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, 'gsap-test.mp4')]);
// Keyframe contact sheet
const keys = ['open', 'headline', 'sub', 'cards', 'exit', 'final'].map((k) => Math.min(n, Math.round((info.labels[k] + 0.45) * FPS)));
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...keys.flatMap((k) => ['-i', path.join(frames, `f${String(k).padStart(4, '0')}.png`)]),
  '-filter_complex', `${keys.map((_, i) => `[${i}:v]scale=640:360[v${i}]`).join(';')};${keys.map((_, i) => `[v${i}]`).join('')}xstack=inputs=6:layout=0_0|640_0|1280_0|0_360|640_360|1280_360`, path.join(out, 'keyframes.png')]);
rmSync(frames, { recursive: true, force: true });
console.log(`\n${pass} checks passed · rendered ${n + 1} frames @ ${FPS}fps → gsap-test/out/gsap-test.mp4`);
