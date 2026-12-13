// Verifies the Three.js install + cinematic test scene, renders 1080p30 MP4, then verifies the video.
// Usage (from repo root):  node three-test/verify.mjs
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { serve, ROOT } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright'); // pre-installed global Playwright
const dir = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(dir, 'out'), frames = path.join(out, 'frames'), mp4 = path.join(out, 'three-test.mp4');
rmSync(out, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });

const results = [];
const check = (name, fn) => {
  try { const note = fn(); results.push(['PASS', name, note ?? '']); console.log(`  PASS  ${name}${note ? '  — ' + note : ''}`); }
  catch (e) { results.push(['FAIL', name, e.message]); console.log(`  FAIL  ${name}  — ${e.message}`); }
};

// ── 1. install checks (Node side)
const rootPkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const THREE = await import('three');
console.log('Install');
check('three declared in root package.json', () => { assert.ok(rootPkg.dependencies.three); return rootPkg.dependencies.three; });
check('three resolves from node_modules (r187)', () => { assert.equal(THREE.REVISION, '187'); return 'REVISION ' + THREE.REVISION; });
check('GSAP still installed alongside', () => { assert.ok(rootPkg.dependencies.gsap); return 'gsap ' + rootPkg.dependencies.gsap; });

// ── 2. render (browser, WebGL2)
const server = await serve(5199);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto('http://127.0.0.1:5199/three-test/?capture');
await page.waitForFunction(() => window.sceneReady, null, { timeout: 120000 });
const info = await page.evaluate(() => window.sceneReady);
const canvas = page.locator('canvas');
const shot = async (t, file) => { const s = await page.evaluate((t) => window.renderAt(t), t); const buf = await canvas.screenshot(file ? { path: file } : {}); return { s, buf }; };
const md5 = (b) => createHash('md5').update(b).digest('hex');

console.log('\nScene');
check('page runs Three.js r187 on WebGL2', () => { assert.equal(info.revision, '187'); assert.equal(info.webgl2, true); return info.renderer.replace(/\s*\(0x[0-9A-F]+\)/i, ''); });

// determinism: same t from different directions → identical pixels
const a = md5((await shot(5.3)).buf); await shot(1.0); await shot(7.0); const b = md5((await shot(5.3)).buf);
check('deterministic render at the same t (frame-accurate seek)', () => { assert.equal(a, b); return a.slice(0, 12); });

const N = Math.round(info.duration * info.fps), stats = [];
const t0 = Date.now();
for (let f = 0; f < N; f++) {
  const { s } = await shot(f / info.fps, path.join(frames, `f${String(f).padStart(4, '0')}.png`));
  stats.push(s);
  if (f % 60 === 0) process.stdout.write(`  rendering… ${f}/${N}\r`);
}
const msPerFrame = (Date.now() - t0) / N;
await browser.close(); server.close();
console.log(`  rendered ${N} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s (${msPerFrame.toFixed(0)} ms/frame, software WebGL)`);

check('no page / console / WebGL errors', () => { assert.deepEqual(errors, []); });

const cam = stats.map((s) => s.cam);
const speed = cam.slice(1).map((c, i) => Math.hypot(c[0] - cam[i][0], c[1] - cam[i][1], c[2] - cam[i][2]));
const peak = Math.max(...speed);
const jerk = Math.max(...speed.slice(1).map((v, i) => Math.abs(v - speed[i])));
check('camera travels through the environment', () => { assert.ok(cam[0][2] > 5 && cam.at(-1)[2] < info.portalZ - 4); return `z ${cam[0][2].toFixed(1)} → ${cam.at(-1)[2].toFixed(1)} (${speed.reduce((x, y) => x + y, 0).toFixed(1)} units)`; });
check('camera motion is smooth (no speed jumps)', () => { assert.ok(jerk < 0.03 * peak, `max Δspeed ${jerk.toFixed(4)} vs peak ${peak.toFixed(3)}`); return `max frame-to-frame Δspeed ${(100 * jerk / peak).toFixed(2)}% of peak`; });
check('camera eases in and out (slow start/end, fast middle)', () => { assert.ok(speed[0] < 0.05 * peak && speed.at(-1) < 0.05 * peak); });
const crossings = cam.slice(1).filter((c, i) => (cam[i][2] - info.portalZ) * (c[2] - info.portalZ) <= 0).length;
const crossF = cam.findIndex((c) => c[2] < info.portalZ);
check('camera passes through the portal exactly once', () => { assert.equal(crossings, 1); return `at frame ${crossF} (${(crossF / info.fps).toFixed(2)}s)`; });
const inFrame = (ndc) => Math.abs(ndc[0]) < 0.6 && Math.abs(ndc[1]) < 0.6 && ndc[2] < 1;
const heroA = stats.slice(Math.round(3.4 * 30), Math.round(4.4 * 30)), heroB = stats.slice(Math.round(7.0 * 30));
check('floating title FRAME is framed in Act 1 (3.4–4.4s)', () => { assert.ok(heroA.every((s) => inFrame(s.frameNDC))); });
check('floating title VISIBLE. is framed at the end (7.0–8.0s)', () => { assert.ok(heroB.every((s) => inFrame(s.visibleNDC))); });
const exp = stats.map((s) => s.exposure), expPeak = Math.max(...exp), expPeakF = exp.indexOf(expPeak);
check('transition exposure bloom peaks at the portal and returns to 1.0', () => {
  assert.ok(expPeak > 1.9, `peak ×${expPeak.toFixed(2)}`); assert.ok(Math.abs(expPeakF - crossF) <= 2, `peak f${expPeakF} vs portal f${crossF}`);
  assert.ok(Math.abs(exp[0] - 1) < 1e-6 && Math.abs(exp.at(-1) - 1) < 1e-3, `ends ${exp[0]} / ${exp.at(-1)}`);
  return `peak ×${expPeak.toFixed(2)} at frame ${expPeakF}`;
});

// ── 3. encode
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(info.fps), '-i', path.join(frames, 'f%04d.png'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(info.fps), '-movflags', '+faststart', mp4]);
const keys = [0.6, 2.6, 3.9, 5.0, 5.45, 7.9].map((t) => Math.min(N - 1, Math.round(t * info.fps)));
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...keys.flatMap((k) => ['-i', path.join(frames, `f${String(k).padStart(4, '0')}.png`)]),
  '-filter_complex', `${keys.map((_, i) => `[${i}:v]scale=640:360[v${i}]`).join(';')};${keys.map((_, i) => `[v${i}]`).join('')}xstack=inputs=6:layout=0_0|640_0|1280_0|0_360|640_360|1280_360`, path.join(out, 'keyframes.png')]);
rmSync(frames, { recursive: true, force: true });

// ── 4. verify the rendered video
console.log('\nVideo');
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name,width,height,r_frame_rate,nb_read_frames,pix_fmt,display_aspect_ratio:format=duration,size', '-of', 'json', mp4]).toString());
const st = probe.streams[0];
check('1920×1080, 16:9', () => { assert.equal(st.width, 1920); assert.equal(st.height, 1080); return `${st.width}×${st.height} ${st.codec_name} ${st.pix_fmt}`; });
check('30 fps, 240 frames, 8.0 s', () => { assert.equal(st.r_frame_rate, '30/1'); assert.equal(+st.nb_read_frames, N); assert.ok(Math.abs(+probe.format.duration - 8) < 0.05); return `${st.r_frame_rate} · ${st.nb_read_frames} frames · ${(+probe.format.duration).toFixed(2)}s · ${(probe.format.size / 1e6).toFixed(1)} MB`; });
const { spawnSync } = createRequire(import.meta.url)('node:child_process');
const runErr = (vf) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', mp4, '-vf', vf, '-an', '-f', 'null', '-']).stderr.toString();
const black = runErr('blackdetect=d=0.2:pix_th=0.04');
check('no black segments', () => { assert.ok(!/black_start/.test(black)); });
const freeze = runErr('freezedetect=n=0.001:d=0.5');
check('no frozen segments (continuous motion)', () => { assert.ok(!/freeze_start/.test(freeze)); });
const ystats = runErr('signalstats,metadata=print:key=lavfi.signalstats.YAVG').match(/YAVG=([\d.]+)/g).map((m) => +m.slice(5));
const scene = runErr("select='gt(scene,0.35)',metadata=print:key=lavfi.scene_score").match(/scene_score=([\d.]+)/g) || [];
check('smooth 3D transition — no hard cuts (scene score ≤ 0.35)', () => { assert.equal(scene.length, 0, `${scene.length} cuts`); });
const yPeakF = ystats.indexOf(Math.max(...ystats));
check('transition brightness peak lines up with the portal pass', () => { assert.ok(Math.abs(yPeakF - crossF) <= 6, `luma peak f${yPeakF} vs portal f${crossF}`); return `luma ${Math.min(...ystats).toFixed(0)}–${Math.max(...ystats).toFixed(0)} (peak frame ${yPeakF})`; });

const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - fails}/${results.length} checks passed → three-test/out/three-test.mp4, keyframes.png`);
process.exit(fails ? 1 : 0);
