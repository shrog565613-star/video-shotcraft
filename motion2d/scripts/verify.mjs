// Verifies the rendered demo MP4 (not the source): format, frame timing, continuity, cuts, determinism.
// Usage (in motion2d/, after `npm run bundle && npm run render`):  node scripts/verify.mjs
import { createRequire } from 'node:module';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const MP4 = process.env.MP4 ?? 'out/motion2d-demo.mp4';
const SHEET = process.env.SHEET ?? 'out/keyframes.jpg';
const src = fs.readFileSync(process.env.TIMELINE ?? 'src/timeline.ts', 'utf8');
const block = (name) => Object.fromEntries([...src.match(new RegExp(`${name} = \\{([\\s\\S]*?)\\}`))[1].matchAll(/(\w+):\s*(\d+)/g)].map((m) => [m[1], +m[2]]));
const SCENES = block('SCENES'), TRANS = block('TRANSITIONS');
const DURATION = Object.values(SCENES).reduce((a, b) => a + b, 0) - Object.values(TRANS).reduce((a, b) => a + b, 0);
// scene starts and transition windows (frames)
const names = Object.keys(SCENES), tnames = Object.keys(TRANS);
const starts = [0];
names.slice(0, -1).forEach((n, i) => starts.push(starts[i] + SCENES[n] - TRANS[tnames[i]]));
const windows = tnames.map((t, i) => ({ name: t, from: starts[i + 1], to: starts[i + 1] + TRANS[t] }));
const matchCutFrame = (() => { const w = windows.find((w) => w.name === 'matchCut'); return w ? w.from + Math.round((w.to - w.from) * 0.5) : null; })(); // null when the film has no match cut

const results = [];
const check = (name, fn) => {
  try { const note = fn(); results.push(['PASS', name]); console.log(`  PASS  ${name}${note ? '  — ' + note : ''}`); }
  catch (e) { results.push(['FAIL', name]); console.log(`  FAIL  ${name}  — ${e.message}`); }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const lavfi = (vf) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', MP4, '-vf', vf, '-an', '-f', 'null', '-'], { maxBuffer: 1 << 28 }).stderr.toString();

console.log(`Verifying ${MP4}\n\nFormat`);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries',
  'stream=codec_name,profile,width,height,pix_fmt,r_frame_rate,avg_frame_rate,nb_read_frames:format=duration,size,bit_rate', '-of', 'json', MP4]).toString());
const st = probe.streams[0], fmt = probe.format;
check('H.264, 1920×1080, yuv420p', () => { ok(st.codec_name === 'h264' && st.width === 1920 && st.height === 1080 && st.pix_fmt === 'yuv420p', JSON.stringify(st)); return `${st.codec_name} ${st.profile} · ${(fmt.bit_rate / 1e6).toFixed(1)} Mb/s · ${(fmt.size / 1e6).toFixed(1)} MB`; });
// container duration may round up to the last frame's end: allow 2 frames; the frame count is exact
check(`30 fps, ${DURATION} frames, ${(DURATION / 30).toFixed(2)} s`, () => { ok(st.r_frame_rate === '30/1' && st.avg_frame_rate === '30/1', st.r_frame_rate); ok(+st.nb_read_frames === DURATION, `${st.nb_read_frames} frames`); ok(Math.abs(+fmt.duration - DURATION / 30) < 2 / 30, fmt.duration); return `${st.nb_read_frames} frames · ${(+fmt.duration).toFixed(2)} s`; });
const pts = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'frame=pts_time', '-of', 'csv=p=0', MP4]).toString().trim().split('\n').map((l) => parseFloat(l));
check('constant frame timing (every frame exactly 1/30 s apart)', () => {
  const d = pts.slice(1).map((p, i) => p - pts[i]);
  const worst = Math.max(...d.map((x) => Math.abs(x - 1 / 30)));
  ok(worst < 1e-3, `max deviation ${(worst * 1000).toFixed(2)} ms`); return `${d.length} intervals, max deviation ${(worst * 1000).toFixed(3)} ms`;
});

console.log('\nContinuity');
const black = [...lavfi('blackdetect=d=0.2:pix_th=0.06').matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
check('no black gaps (only the intended fade-up / final fade may touch black)', () => { const bad = black.filter(([s, e]) => !(s < 0.05 && e < 0.8) && s < DURATION / 30 - 0.8); ok(!bad.length, JSON.stringify(bad)); return black.length ? black.map(([s, e]) => `${s.toFixed(2)}–${e.toFixed(2)}s`).join(', ') + ' (intended fades)' : 'none'; });
// Local motion: downscale (area-average removes film grain), diff consecutive frames, take the strongest of
// 96×54 tiles. A small moving element registers here even when the whole-frame average barely changes.
const tiles = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', MP4, '-vf', 'scale=96:54:flags=area,format=gray,tblend=all_mode=difference', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 28 });
const local = Array.from({ length: tiles.length / (96 * 54) }, (_, i) => { let m = 0; for (let k = i * 5184; k < (i + 1) * 5184; k++) if (tiles[k] > m) m = tiles[k]; return m; });
check('no static stretches ≥ 0.5 s (some part of the frame always visibly moves)', () => {
  let run = 0, worst = 0, at = 0;
  local.forEach((m, i) => { run = m < 1 ? run + 1 : 0; if (run > worst) { worst = run; at = i + 2 - run; } });
  ok(worst < 15, `${worst} static frames from f${at}`);
  return `longest near-static run ${worst} frame(s)${worst ? ` at f${at}` : ''}`;
});

// per-frame change: mean absolute difference between consecutive frames (luma, 0–255)
const diff = [...lavfi('tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG').matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]);
const scene = [...lavfi("select='gte(n,1)',metadata=print:key=lavfi.scene_score").matchAll(/pts_time:([\d.]+)[\s\S]*?scene_score=([\d.]+)/g)].map((m) => ({ f: Math.round(+m[1] * 30), s: +m[2] }));
const cuts = scene.filter((x) => x.s > 0.35);
check('hard cuts only where designed (the match cut)', () => {
  const bad = cuts.filter((c) => matchCutFrame === null || Math.abs(c.f - matchCutFrame) > 1);
  ok(!bad.length, `unplanned cuts at ${bad.map((c) => `f${c.f} (${c.s.toFixed(2)})`).join(', ')}`);
  return `${cuts.length} cut(s): ${cuts.map((c) => `f${c.f} score ${c.s.toFixed(2)}`).join(', ') || 'none'} ${matchCutFrame === null ? '' : ` (match cut planned at f${matchCutFrame})`}`;
});
check('no single-frame motion spikes (change never jumps >4× its local neighbourhood)', () => {
  const spikes = [];
  for (let i = 4; i < diff.length - 4; i++) {
    const f = i + 1; // tblend output i compares frames i and i+1
    if (matchCutFrame !== null && Math.abs(f - matchCutFrame) <= 1) continue;
    const nb = [...diff.slice(i - 4, i), ...diff.slice(i + 1, i + 5)].sort((a, b) => a - b);
    const med = nb[4];
    if (diff[i] > 4 * Math.max(med, 0.6) && diff[i] > 3) spikes.push(`f${f} ${diff[i].toFixed(1)} vs ${med.toFixed(1)}`);
  }
  ok(!spikes.length, spikes.slice(0, 8).join('; '));
  const sorted = [...diff].sort((a, b) => a - b);
  return `median frame change ${sorted[diff.length >> 1].toFixed(2)}, 99th pct ${sorted[Math.floor(diff.length * 0.99)].toFixed(2)} (0–255 luma)`;
});
check('every transition window actually transitions (sustained change, no dead frames)', () => {
  const notes = windows.filter((w) => w.name !== 'matchCut').map((w) => { const seg = diff.slice(w.from, w.to - 1); const m = seg.reduce((a, b) => a + b, 0) / seg.length; ok(m > 0.8, `${w.name} mean change ${m.toFixed(2)}`); return `${w.name} ${m.toFixed(1)}`; });
  return notes.join(' · ');
});
if (matchCutFrame !== null) check('match cut is seamless (shared shape: the cut changes the picture less than a normal frame of motion)', () => {
  const atCut = diff[matchCutFrame - 1];
  const sorted = [...diff].sort((a, b) => a - b), median = sorted[diff.length >> 1];
  ok(atCut < Math.max(3, 2 * median), `change at cut ${atCut.toFixed(2)} vs median ${median.toFixed(2)}`);
  return `luma change at the cut f${matchCutFrame}: ${atCut.toFixed(2)} (film median ${median.toFixed(2)})`;
});
const lum = [...lavfi('signalstats,metadata=print:key=lavfi.signalstats.YAVG').matchAll(/YAVG=([\d.]+)/g)].map((m) => +m[1]);
check('each scene carries picture (mean luma per scene)', () => {
  const notes = names.map((n, i) => { const seg = lum.slice(starts[i] + 15, starts[i] + SCENES[n] - 15); const m = seg.reduce((a, b) => a + b, 0) / seg.length; ok(m > 14, `${n} mean luma ${m.toFixed(1)}`); return `${n} ${m.toFixed(0)}`; });
  return notes.join(' · ');
});

console.log('\nDeterminism');
const require = createRequire(path.resolve('package.json'));
const { openBrowser, selectComposition, renderStill } = require('@remotion/renderer');
const chromiumOptions = { gl: 'swangle' };
const browser = await openBrowser('chrome', { chromeMode: 'headless-shell', browserExecutable: '/opt/pw-browsers/chromium_headless_shell', chromiumOptions });
const tmp = fs.mkdtempSync('out/verify-');
const late = (n) => starts[names.indexOf(n)] + SCENES[n] - 30; // well into a long-mounted layer's life
const hashes = {}, firstStill = {}, probeFrames = [late(names[0]), late(names[Math.floor(names.length / 2)]), late(names[names.length - 2])];
try {
  const serveUrl = path.resolve(process.env.BUNDLE ?? 'build');
  const composition = await selectComposition({ serveUrl, id: process.env.COMP ?? 'Motion2DDemo', puppeteerInstance: browser, chromiumOptions });
  for (const [k, f] of [...probeFrames, ...[...probeFrames].reverse()].entries()) {
    const out = path.join(tmp, `f${f}-${k}.png`);
    await renderStill({ composition, serveUrl, output: out, frame: f, imageFormat: 'png', puppeteerInstance: browser, chromiumOptions });
    firstStill[f] ??= out;
    (hashes[f] ??= []).push(createHash('md5').update(fs.readFileSync(out)).digest('hex'));
  }
} finally { await browser.close({ silent: true }); }
check('same frame renders pixel-identical regardless of render order (GSAP seek + Pixi pure updates)', () => {
  for (const f of probeFrames) ok(new Set(hashes[f]).size === 1, `frame ${f}: ${hashes[f].join(' ≠ ')}`);
  return probeFrames.map((f) => `f${f} ${hashes[f][0].slice(0, 8)}`).join(' · ');
});
check('MP4 frames from long-mounted GPU layers match a fresh render (PSNR vs. lossless still)', () => {
  const notes = probeFrames.map((f) => {
    const out = spawnSync('ffmpeg', ['-hide_banner', '-i', MP4, '-i', firstStill[f], '-filter_complex', `[0:v]select='eq(n,${f})',setpts=0,format=rgb24[a];[1:v]setpts=0,format=rgb24[b];[a][b]psnr`, '-frames:v', '1', '-f', 'null', '-']).stderr.toString();
    const psnr = +(out.match(/average:([\d.inf]+)/) || [])[1];
    ok(psnr > 33, `frame ${f} PSNR ${psnr}`);
    return `f${f} ${psnr.toFixed(1)} dB`;
  });
  return notes.join(' · ');
});
fs.rmSync(tmp, { recursive: true, force: true });

// review sheet: one frame from the middle of each scene + the middle of each transition
const picks = [...names.map((n, i) => starts[i] + Math.round(SCENES[n] * 0.6)), ...windows.map((w) => Math.round((w.from + w.to) / 2))].sort((a, b) => a - b);
const sel = picks.map((f) => `eq(n\\,${f})`).join('+');
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', MP4, '-vf', `select='${sel}',scale=640:360,tile=4x${Math.ceil(picks.length / 4)}`, '-frames:v', '1', '-vsync', 'vfr', SHEET]);

const fails = results.filter((r) => r[0] === 'FAIL').length;
console.log(`\n${results.length - fails}/${results.length} checks passed  ·  review sheet: ${SHEET} (frames ${picks.join(', ')})`);
process.exit(fails ? 1 : 0);
