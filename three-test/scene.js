// three-test — cinematic 3D test scene (Three.js r187).
// Act 1: dolly through a dark corridor of "frame gates" toward floating, extruded BEHIND EVERY FRAME.
// Transition: the camera cranes over the title and flies through a glowing portal gate
//             (exposure bloom + warm→cool atmosphere crossfade, driven by distance to the portal plane).
// Act 2: settles on WE MAKE IDEAS / VISIBLE. inside a ring of light bars.
// Deterministic: everything is a pure function of t (no clocks, no Math.random) → frame-accurate seeking.
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

export const W = 1920, H = 1080, FPS = 30, DURATION = 8;
const PORTAL_Z = -46, TITLE1_Z = -40, TITLE2_Z = -62;

// ── deterministic PRNG
const mulberry32 = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;

// ── renderer
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const WARM_FOG = new THREE.Color('#0a0807'), COOL_FOG = new THREE.Color('#05080d');
scene.background = WARM_FOG.clone();
scene.fog = new THREE.FogExp2(WARM_FOG.clone(), 0.046);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.22;

const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 200);

// ── materials
const metal = new THREE.MeshStandardMaterial({ color: '#1b1917', metalness: 0.85, roughness: 0.42 });
const floorMat = new THREE.MeshStandardMaterial({ color: '#0c0c0d', metalness: 0.55, roughness: 0.32 });
const warmStrip = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#ffb877'), emissiveIntensity: 3.2 });
const coolStrip = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#9cc8ff'), emissiveIntensity: 3.6 });
const portalStrip = new THREE.MeshStandardMaterial({ color: '#000', emissive: new THREE.Color('#fff1de'), emissiveIntensity: 5.5 });
const typeMat = new THREE.MeshPhysicalMaterial({ color: '#ece6dc', metalness: 0.92, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.18 });
const typeMat2 = typeMat.clone(); typeMat2.color.set('#e6eef8');

// ── floor
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 160), floorMat);
floor.rotation.x = -Math.PI / 2; floor.position.z = -40; floor.receiveShadow = true;
scene.add(floor);

// ── frame gates (hollow rectangles of beams) + practical light strips
function gate(z, w, h, beam, strip, stripMat) {
  const g = new THREE.Group();
  const add = (sx, sy, sz, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), metal); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; g.add(m); };
  add(beam, h, beam, -w / 2, h / 2); add(beam, h, beam, w / 2, h / 2); add(w + beam, beam, beam, 0, h);
  if (strip) {
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(w - beam, 0.04, 0.05), stripMat); s1.position.set(0, h - beam / 2 - 0.03, 0); g.add(s1);
    for (const x of [-1, 1]) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, h - beam, 0.05), stripMat); s.position.set(x * (w / 2 - beam / 2 - 0.03), (h - beam) / 2, 0); g.add(s); }
  }
  g.position.z = z; scene.add(g); return g;
}
for (let k = 0; k < 5; k++) gate(-2 - k * 7.2, 7.2, 4.8, 0.32, k % 2 === 0, warmStrip);
const portal = gate(PORTAL_Z, 8.6, 6.2, 0.42, true, portalStrip);
// a soft glowing membrane inside the portal (additive), brightest as the camera passes through
const membrane = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 5.8), new THREE.MeshBasicMaterial({ color: '#ffe9cc', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
membrane.position.set(0, 3.0, PORTAL_Z); scene.add(membrane);

// ── Act 2 ring of light bars
const ring = new THREE.Group(); ring.position.set(0, 0, TITLE2_Z); scene.add(ring);
for (let i = 0; i < 14; i++) {
  const a = (i / 14) * Math.PI * 2, r = 12.5;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 6.0 + (i % 3) * 0.8, 0.07), coolStrip);
  bar.position.set(Math.cos(a) * r, 3.2, Math.sin(a) * r); ring.add(bar);
}

// ── lights
scene.add(new THREE.HemisphereLight('#2a2622', '#050505', 0.35));
const key = new THREE.SpotLight('#ffd2a1', 260, 30, 0.42, 0.55, 1.6);
key.position.set(2.5, 9, TITLE1_Z + 5); key.target.position.set(0, 2.2, TITLE1_Z); key.castShadow = true;
key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.radius = 4;
scene.add(key, key.target);
const rim = new THREE.SpotLight('#7fa6ff', 110, 30, 0.3, 0.7, 1.6);
rim.position.set(-4, 4.2, TITLE1_Z - 6); rim.target.position.set(0, 2.3, TITLE1_Z); scene.add(rim, rim.target);
const key2 = new THREE.SpotLight('#cfe3ff', 300, 32, 0.5, 0.6, 1.6);
key2.position.set(-3, 10, TITLE2_Z + 6); key2.target.position.set(0, 2.2, TITLE2_Z); key2.castShadow = true; key2.shadow.mapSize.set(1024, 1024);
scene.add(key2, key2.target);
const practicals = [-2, -16.4, -30.8].map((z) => { const p = new THREE.PointLight('#ffb070', 9, 9, 2); p.position.set(0, 4.3, z); scene.add(p); return p; });
const portalLight = new THREE.PointLight('#fff0dc', 0, 20, 2); portalLight.position.set(0, 3, PORTAL_Z + 0.5); scene.add(portalLight);

// ── dust motes (deterministic positions, drift with t)
const rand = mulberry32(187), N = 2600, base = new Float32Array(N * 3), pos = new Float32Array(N * 3);
for (let i = 0; i < N; i++) { base[i * 3] = (rand() - 0.5) * 14; base[i * 3 + 1] = rand() * 7; base[i * 3 + 2] = 8 - rand() * 78; }
const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: '#ffe6c8', size: 0.028, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(dust);

// ── typography
const titles = {};
async function buildType() {
  const loader = new FontLoader();
  const [heavy, light] = await Promise.all(['inter-800', 'inter-200'].map((f) => loader.loadAsync(`fonts/${f}.typeface.json`)));
  const mk = (text, font, size, depth, bevel, mat) => {
    const g = new TextGeometry(text, { font, size, depth, curveSegments: 10, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelSegments: 4 });
    g.computeBoundingBox(); g.center();
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; return m;
  };
  const t1 = new THREE.Group(); t1.position.set(0, 2.2, TITLE1_Z);
  const a = mk('BEHIND EVERY', light, 0.36, 0.05, 0.006, typeMat); a.position.y = 1.25;
  const b = mk('FRAME', heavy, 1.55, 0.5, 0.035, typeMat);
  t1.add(a, b); scene.add(t1); titles.one = t1; titles.frame = b;
  const t2 = new THREE.Group(); t2.position.set(0, 2.2, TITLE2_Z);
  const c = mk('WE MAKE IDEAS', light, 0.4, 0.06, 0.006, typeMat2); c.position.y = 1.2;
  const d = mk('VISIBLE.', heavy, 1.45, 0.5, 0.035, typeMat2);
  t2.add(c, d); scene.add(t2); titles.two = t2; titles.visible = d;
}

// ── camera path (arc-length parametrised spline, eased) and look-at path
const camPath = new THREE.CatmullRomCurve3([
  [0, 1.5, 7], [0.8, 1.6, -6], [-0.6, 1.8, -20], [0.4, 2.3, -30], [0, 5.0, -38.0], [0, 3.1, -46.5], [1.6, 2.5, -50.5], [3.0, 2.0, -52.6],
].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const lookPath = new THREE.CatmullRomCurve3([
  [0, 2.0, -40], [0, 2.1, -40], [0, 2.2, -40], [0, 2.3, -40], [0, 2.6, -48], [0, 2.4, -58], [0, 2.3, -62], [0, 2.35, -62],
].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
const camU = (t) => easeInOutSine(Math.min(1, Math.max(0, t / DURATION)));

// ── post: MSAA HDR target → bloom → tone map/sRGB → vignette + grain
const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(1); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.55, 0.78);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, vig: { value: 0.55 }, grain: { value: 0.035 }, flash: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float seed, vig, grain, flash; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)) + seed) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - 0.5; d.x *= 1.25;
      float v = smoothstep(0.85, 0.25, length(d)); c.rgb *= mix(1.0 - vig, 1.0, v);
      c.rgb = mix(c.rgb, vec3(1.0, 0.94, 0.86), flash * (0.75 + 0.25 * v));
      c.rgb += (h(vUv * vec2(1920.0,1080.0)) - 0.5) * grain; gl_FragColor = c; }`,
});
composer.addPass(finish);

// ── per-frame state (pure function of t)
const tmp = new THREE.Vector3();
export function renderAt(t) {
  const u = camU(t);
  camPath.getPointAt(u, camera.position);
  lookPath.getPointAt(u, tmp); camera.lookAt(tmp);

  // portal transition: proximity of the camera to the portal plane drives a soft exposure bloom
  const dz = camera.position.z - PORTAL_Z;
  const pass = Math.exp(-((dz / 2.4) ** 2));
  renderer.toneMappingExposure = 1.0 + 1.35 * pass;
  // the membrane fades out before the camera touches its plane; a screen-space light wash carries the cut-through
  membrane.material.opacity = 0.32 * pass * smooth(0.4, 2.2, Math.abs(dz));
  finish.uniforms.flash.value = 0.62 * pass;
  portalLight.intensity = 60 * pass;
  bloom.strength = 0.6 + 0.9 * pass;
  const after = smooth(PORTAL_Z + 2, PORTAL_Z - 3, camera.position.z); // 0 before, 1 after the portal
  scene.background.copy(WARM_FOG).lerp(COOL_FOG, after); scene.fog.color.copy(scene.background);

  // floating typography: gentle bob + sway; second title rises into place after the transition
  titles.one.position.y = 2.2 + 0.06 * Math.sin(t * 1.3);
  titles.one.rotation.y = 0.07 * Math.sin(t * 0.7 + 0.4);
  titles.one.rotation.x = 0.025 * Math.sin(t * 0.9);
  const rise = smooth(4.6, 6.6, t);
  titles.two.position.y = 2.2 - 0.6 * (1 - rise) + 0.05 * Math.sin(t * 1.2 + 1);
  titles.two.rotation.y = -0.22 * (1 - rise) + 0.05 * Math.sin(t * 0.6);
  ring.rotation.y = t * 0.12;
  practicals.forEach((p, i) => (p.intensity = 9 * (0.85 + 0.15 * Math.sin(t * 3.1 + i * 2))));

  for (let i = 0; i < N; i++) {
    pos[i * 3] = base[i * 3] + 0.25 * Math.sin(t * 0.4 + i);
    pos[i * 3 + 1] = base[i * 3 + 1] + ((t * 0.12 + (i % 97) * 0.07) % 0.6);
    pos[i * 3 + 2] = base[i * 3 + 2] + 0.2 * Math.cos(t * 0.3 + i * 0.7);
  }
  dustGeo.attributes.position.needsUpdate = true;

  finish.uniforms.seed.value = Math.round(t * FPS) * 1.618;
  composer.render();

  // stats for the verifier
  const ndc = (obj) => { const b = new THREE.Box3().setFromObject(obj); const c = b.getCenter(new THREE.Vector3()).project(camera); return [c.x, c.y, c.z]; };
  return { cam: camera.position.toArray(), exposure: renderer.toneMappingExposure, frameNDC: ndc(titles.frame), visibleNDC: ndc(titles.visible) };
}

export const ready = buildType().then(() => {
  renderer.compile(scene, camera);
  return { revision: THREE.REVISION, webgl2: renderer.capabilities.isWebGL2, renderer: (() => { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })(), portalZ: PORTAL_Z };
});
