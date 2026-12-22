// Station scene: loading, lighting, sun-tracking arrays, exploded view, picking, camera.
import * as THREE from 'three';
import { OrbitControls } from './lib/controls/OrbitControls.js';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import { MeshoptDecoder } from './lib/libs/meshopt_decoder.module.js';
import { EffectComposer } from './lib/postprocessing/EffectComposer.js';
import { RenderPass } from './lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './lib/postprocessing/OutputPass.js';
import { createEarth, Orbit } from './earth.js';
import { buildVehicles, buildMast } from './vehicles.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Station frame, metres: -X forward (direction of flight), +Y zenith, +Z port.
const DOCK = { crew13: [[-11.67, .32, 0], [0, 1, 0], .6], cygnus: [[4.44, -6.85, 0], [0, -1, 0], .4], soyuz: [[23.69, -21.95, 0], [0, -1, 0], .78], progress97: [[11.13, -11.3, 0], [0, -1, 0], .3], progress96: [[23.68, 1.95, 0], [0, 1, 0], .78], progress95: [[36.2, -4.18, 0], [1, 0, 0], .78] };
export const VEHICLES = Object.keys(DOCK);
// Exploded-view offsets; a node name wins over its module id
const EXPLODE = { destiny: [-7, -4, 0], harmony: [-16, -4, 0], PMA2: [-25, -4, 0], PMA3: [-16, 6, 0], columbus: [-16, -4, -10], kibo: [-16, -4, 10], kibops: [-16, 5, 11], kiboef: [-16, -4, 21], jemrms: [-16, 1, 21], unity: [0, -4, 0], quest: [0, -4, -9], tranquility: [0, -4, 8], cupola: [0, -11, 8], leonardo: [-8, -7, 11], beam: [7, -4, 10], bishop: [0, -4, 16], pma: [6, -4, 0], zarya: [12, -4, 0], rassvet: [12, -12, 0], zvezda: [25, -4, 0], poisk: [20, 6, 0], nauka: [20, -14, 0], prichal: [20, -23, 0], canadarm2: [-9, -16, -6], dextre: [-4, -13, 3], z1: [0, 6, 0], s0: [0, 17, 0], mbs: [-9, 17, 0], Truss_P1: [0, 17, 9], Truss_S1: [0, 17, -9], Truss_S1_1: [0, 17, -9], P1_Radiator: [9, 17, 9], S1_Radiator: [9, 17, -9], Truss_P3: [0, 17, 17], Truss_S3: [0, 17, -17], Truss_P4: [0, 17, 23], Truss_S4: [0, 17, -23], Truss_P5: [0, 17, 29], Truss_S5: [0, 17, -29], Truss_P6: [0, 17, 37], Truss_S6: [0, 17, -37], batteries: [0, 24, 37], ams: [0, 25, -17], ELC_1: [0, 9, 17], ELC_2: [0, 24, -21], ELC_3: [0, 24, 17], ELC_4: [0, 9, -15], ESP1: [0, -1, 0], ESP2: [0, -9, -11], ESP3: [0, 9, -21], crew13: [-16, 16, 0], cygnus: [0, -14, 0], soyuz: [20, -32, 0], progress97: [12, -22, 0], progress96: [20, 16, 0], progress95: [36, -4, 0] };
// Order in which pieces reached orbit (years as decimals), used by the assembly timeline
export const BUILT = { zarya: 1998.886, unity: 1998.927, pma: 1998.927, PMA2: 2007.811, zvezda: 2000.53, z1: 2000.78, PMA3: 2007.812, Truss_P6: 2007.82, batteries: 2007.82, saw6P: 2007.82, destiny: 2001.1, ESP1: 2001.19, canadarm2: 2001.3, quest: 2001.53, s0: 2002.27, mbs: 2002.43, Truss_S1: 2002.77, Truss_S1_1: 2002.77, S1_Radiator: 2002.77, Truss_P1: 2002.9, P1_Radiator: 2002.9, ESP2: 2005.57, Truss_P3: 2006.69, Truss_P4: 2006.69, saw4P: 2006.69, Truss_P5: 2006.94, Truss_S3: 2007.44, Truss_S4: 2007.44, saw4S: 2007.44, Truss_S5: 2007.6, ESP3: 2007.601, harmony: 2007.81, columbus: 2008.1, kibops: 2008.415, dextre: 2008.191, kibo: 2008.42, jemrms: 2008.42, Truss_S6: 2009.21, saw6S: 2009.21, kiboef: 2009.54, poisk: 2009.86, ELC_1: 2009.88, ELC_2: 2009.88, tranquility: 2010.11, cupola: 2010.11, rassvet: 2010.37, leonardo: 2011.15, ELC_4: 2011.15, ams: 2011.37, ELC_3: 2011.37, beam: 2016.27, bishop: 2020.93, irosa6P: 2021.46, nauka: 2021.55, prichal: 2021.9, irosa43: 2022.95, irosa1: 2023.45, irosa2A: 2026.825, irosa3B: 2026.844, progress95: 2026.32, soyuz: 2026.53, progress96: 2026.71, crew13: 2026.75, progress97: 2026.9, cygnus: 2026.916 };
const VIEW = { quest: [0.49, -0.17, -0.85], columbus: [0.85, -0.17, -0.49], kibo: [-0.98, -0.17, 0], kibops: [0.82, 0.57, 0], kiboef: [-.6, .5, .8], jemrms: [-0.84, 0.26, -0.48], destiny: [-0.49, -0.17, -0.85], harmony: [-1, -.35, -.35], unity: [.35, -.75, -.65], tranquility: [.35, -.65, .75], cupola: [.25, -1, .45], leonardo: [-0.48, 0.26, 0.84], beam: [0.41, 0.57, -0.71], bishop: [-0.41, 0.57, 0.71], pma: [0.48, 0.26, -0.84], ida: [-0.84, 0.26, -0.48], zarya: [0, 0.87, -0.5], zvezda: [.75, .4, -.7], poisk: [-0.97, 0.26, 0], nauka: [-.2, .1, -1], prichal: [0.85, -0.17, -0.49], rassvet: [0.49, -0.17, -0.85], canadarm2: [0, 0.26, -0.97], dextre: [0.49, -0.17, -0.85], mbs: [-0.98, -0.17, 0], z1: [0.82, 0.57, 0], s0: [0.82, 0.57, 0], s1p1: [-0.82, 0.57, 0], outer: [-0.98, -0.17, 0], batteries: [-0.97, 0.26, 0], radiators: [0.35, 0.87, -0.35], ams: [0.71, 0.57, -0.41], elc: [-0.71, 0.57, -0.41], esp: [0, -0.17, -0.98], saw: [0.41, 0.57, -0.71], irosa: [0.41, 0.57, -0.71], crew13: [-0.41, 0.57, -0.71], cygnus: [0.49, -0.17, -0.85], soyuz: [0.49, -0.17, -0.85], progress95: [0, 0.57, -0.82], progress96: [-0.48, 0.26, -0.84], progress97: [0.49, -0.17, -0.85] };

// The model ships as standard glTF text. Repack it as binary glTF in memory, which parses without a second download.
function toGlb(text) {
  const g = JSON.parse(text), b64 = g.buffers[0].uri; delete g.buffers[0].uri; const from = b64.indexOf(',') + 1, STEP = 1 << 18, bin = new Uint8Array(g.buffers[0].byteLength); let at = 0;
  for (let i = from; i < b64.length; i += STEP) { const s = atob(b64.slice(i, i + STEP)); for (let k = 0; k < s.length; k++) bin[at++] = s.charCodeAt(k); }
  const js = new TextEncoder().encode(JSON.stringify(g)), jl = Math.ceil(js.length / 4) * 4, out = new Uint8Array(28 + jl + bin.length), d = new DataView(out.buffer);
  [0x46546C67, 2, out.length, jl, 0x4E4F534A].forEach((v, i) => d.setUint32(i * 4, v, true)); out.fill(32, 20, 20 + jl); out.set(js, 20); d.setUint32(20 + jl, bin.length, true); d.setUint32(24 + jl, 0x004E4942, true); out.set(bin, 28 + jl); return out.buffer;
}

export async function createStation(canvas, opts) {
  const { lite, onProgress, reduced } = opts, base = new URL('.', import.meta.url).href;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: lite, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  let pr = Math.min(devicePixelRatio || 1, lite ? 1.5 : 2); renderer.setPixelRatio(pr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .3, 900), controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: .06, minDistance: 3, maxDistance: 460, rotateSpeed: .65, zoomSpeed: .8, panSpeed: .7, zoomToCursor: true });

  // --- downloads, with byte progress
  const files = { model: lite ? 'station-lite.json' : 'station-hd.json', day: lite ? 'earth-day-4k.jpg' : 'earth-day-8k.jpg', night: 'earth-night.jpg', cloud: 'earth-clouds.jpg', ocean: 'earth-ocean.jpg' };
  const sizes = opts.sizes, got = {}; const total = Object.values(files).reduce((a, f) => a + sizes[f], 0);
  const grab = async (k) => { const r = await fetch(base + files[k]); if (!r.ok) throw new Error(files[k] + ' ' + r.status); const parts = [], rd = r.body.getReader(); got[k] = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[k] += value.length; onProgress(Object.values(got).reduce((a, b) => a + b, 0), total); } return new Blob(parts); };
  const tex = async (k, srgb) => { const bmp = await createImageBitmap(await grab(k), { imageOrientation: 'flipY' }); const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t; };
  const earth = createEarth(lite), orbit = new Orbit();
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const [glb, day, night, cloud, ocean] = await Promise.all([grab('model').then(b => b.text()).then(t => loader.parseAsync(toGlb(t), base)), tex('day'), tex('night'), tex('cloud'), tex('ocean')]);
  Object.assign(earth.u.tDay, { value: day }); earth.u.tNight.value = night; earth.u.tCloud.value = cloud; earth.u.tOcean.value = ocean; scene.add(earth.quad);

  // --- station graph
  const root = glb.scene; scene.add(root); root.updateMatrixWorld(true);
  const parts = [], art = {}, mats = new Set();
  root.traverse(o => { if (o.userData.art) art[o.name] = { node: o, W: o.matrixWorld.clone(), P: V().setFromMatrixPosition(o.matrixWorld) }; });
  const register = (node, mod, key) => { const p = { node, mod, key, base: node.position.clone(), off: V(), meshes: [] }; node.traverse(o => { if (o.isMesh) { p.meshes.push(o); o._part = p; o.castShadow = o.receiveShadow = true; } }); parts.push(p); return p; };
  const tagged = []; root.traverse(o => { if (o.userData.mod) tagged.push(o); });
  for (const o of tagged) register(o, o.userData.mod, o.name);
  // Two arrays flown in Oct-Nov 2026 are newer than NASA's file: copy the matching ones across
  const irosaOf = b => tagged.filter(o => o.parent === art[b].node && o.userData.mod === 'irosa');
  const B = { '2A': 'PORT_BETA_ROT_2A', '4A': 'PORT_BETA_ROT_4A', '2B': 'PORT_BETA_ROT_2B', '4B': 'PORT_BETA_ROT_4B', '1A': 'STBD_BETA_ROT_1A', '3A': 'STBD_BETA_ROT_3A', '1B': 'STBD_BETA_ROT_1B', '3B': 'STBD_BETA_ROT_3B' };
  const graft = (from, to) => { const D = new THREE.Matrix4().makeTranslation(art[to].P.clone().sub(art[from].P)); for (const o of irosaOf(from)) { const c = o.clone(true); const W = D.clone().multiply(o.matrixWorld); c.matrixAutoUpdate = true; art[to].node.add(c); new THREE.Matrix4().copy(art[to].W).invert().multiply(W).decompose(c.position, c.quaternion, c.scale); c.name = 'IROSA_' + to; register(c, 'irosa', 'IROSA_' + to); } };
  graft(B['4B'], B['2A']); graft(B['1A'], B['3B']);
  for (const [ch, b] of Object.entries(B)) { const a = art[b], s = a.P.x > 0 ? 1 : -1, m = buildMast(32.6), W = new THREE.Matrix4().makeTranslation(a.P.x > 0 ? 3.95 : -3.95, a.P.y, a.P.z).multiply(new THREE.Matrix4().makeRotationY(s > 0 ? 0 : Math.PI)); a.node.add(m); new THREE.Matrix4().copy(a.W).invert().multiply(W).decompose(m.position, m.quaternion, m.scale); register(m, 'saw', 'MAST_' + ch); }
  const crafts = buildVehicles(); for (const [k, [p, d, spin]] of Object.entries(DOCK)) { const g = crafts[k]; g.position.set(...p); g.quaternion.setFromUnitVectors(V(0, 1, 0), V(...d)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), spin)); root.add(g); g.updateMatrixWorld(true); register(g, k, k); }
  // From December 2000 to October 2007 the P6 wings stood upright on top of Z1
  { const P6 = parts.filter(p => /P6/.test(p.key) && p.mod !== 'irosa' || /^MAST_(2B|4B)$/.test(p.key)), t6 = new THREE.Box3().setFromObject(parts.find(p => p.key === 'Truss_P6').node), z1 = new THREE.Box3().setFromObject(parts.find(p => p.key === 'Z1').node), a = t6.getCenter(V()), b = z1.getCenter(V());
    const early = new THREE.Group(); early.matrixAutoUpdate = false; early.matrix.makeTranslation(b.x, z1.max.y - .3, b.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(-a.x, -a.y, -t6.min.z)); root.add(early);
    for (const p of P6) { const c = p.node.clone(true); early.add(c); p.node.matrixWorld.decompose(c.position, c.quaternion, c.scale); early.updateMatrixWorld(true); register(c, p.mod, 'EARLY_' + p.key).early = true; } }
  for (const p of parts) {
    if (p.early) { p.date = 2000.915; p.until = 2007.82; p.app = 0; p.node.visible = false; p.stationOff = V(); p.lift = V(0, 0, 1); p.home = new THREE.Box3().setFromObject(p.node).getCenter(V()); continue; }
    const chan = Object.entries(B).find(([, b]) => { let o = p.node.parent; while (o) { if (o === art[b].node) return true; o = o.parent; } return false; })?.[0];
    let e = EXPLODE[p.key] || EXPLODE[p.mod] || [0, 0, 0], date = BUILT[p.key] ?? BUILT[p.mod] ?? 1998;
    if (chan) { const a = art[B[chan]], port = a.P.z > 0, outb = Math.abs(a.P.z) > 40, sx = Math.sign(a.P.x); e = [sx * 5, 17, (port ? 1 : -1) * (outb ? 37 : 23)]; if (p.mod === 'irosa') e[2] += port ? -4 : 4;
      date = p.mod === 'irosa' ? BUILT[{ '2B': 'irosa6P', '4B': 'irosa6P', '4A': 'irosa43', '3A': 'irosa43', '1A': 'irosa1', '1B': 'irosa1', '2A': 'irosa2A', '3B': 'irosa3B' }[chan]] : BUILT[outb ? (port ? 'saw6P' : 'saw6S') : (port ? 'saw4P' : 'saw4S')]; p.chan = chan; }
    p.date = date; p.off.set(...e); p.stationOff = p.off.clone(); const inv = new THREE.Matrix4().copy(p.node.parent.matrixWorld).invert().setPosition(0, 0, 0); p.off.applyMatrix4(inv); p.lift = V(0, 1, 0).applyMatrix4(inv); p.app = 1; p.home = V(); new THREE.Box3().setFromObject(p.node).getCenter(p.home);
  }
  root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) mats.add(m); });
  for (const m of mats) { m.envMapIntensity = 1; if (m.metalnessMap) m.metalness = .5; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap']) if (m[k]) m[k].anisotropy = 8; if (/Truss_array|IROSA_array/.test(m.name)) { m.roughness = Math.min(m.roughness, .5); } }

  // --- light: Sun, earthshine, and a reflection map of the half-lit surroundings
  const sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true; sun.shadow.mapSize.set(lite ? 2048 : 4096, lite ? 2048 : 4096); sun.shadow.bias = -.0002; sun.shadow.normalBias = .035; scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#10141c', '#7fa3cf', .5); scene.add(hemi); const fill = new THREE.DirectionalLight('#aebfd8', 0); scene.add(fill, fill.target);
  { const es = new THREE.Scene(), sm = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'varying vec3 p; float h(vec2 q){return fract(sin(dot(q,vec2(12.9,78.2)))*43758.5);} void main(){ vec3 d = normalize(p); float g = smoothstep(-.30,-.38,d.y); float c = smoothstep(.35,.8,.5+.5*sin(d.x*9.+sin(d.z*7.)*2.)*sin(d.z*8.+d.x*3.)); vec3 e = mix(vec3(.20,.36,.62), vec3(.95,.97,1.), c*.6); float limb = exp(-pow((d.y+.34)/.035,2.)); gl_FragColor = vec4(mix(vec3(.05,.056,.068), e, g) + limb*vec3(.4,.65,1.), 1.); }' })); es.add(sm); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(es, .01).texture; pm.dispose(); }

  // --- highlight shell: same geometry, rim-lit
  const rim = (c, k) => new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(c) }, a: { value: 1 }, k: { value: k } }, transparent: true, depthWrite: false, blending: THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, side: THREE.FrontSide, toneMapped: false,
    vertexShader: 'varying vec3 n, v; void main(){ vec4 w = modelViewMatrix * vec4(position,1.); v = -normalize(w.xyz); n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * w; }',
    fragmentShader: 'uniform vec3 c; uniform float a, k; varying vec3 n, v; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c, a * (k + (1. - k) * pow(f, 2.2))); }' });
  const shells = new Map(); const shellMat = {};
  const setShell = (part, color, fill = .26) => { let s = shells.get(part); if (!color) { if (s) { s.forEach(m => m.parent.remove(m)); shells.delete(part); } return; } const mat = shellMat[color + fill] ||= rim(color, fill); if (!s) { s = part.meshes.filter(m => !m.isInstancedMesh).map(m => { const q = new THREE.Mesh(m.geometry, mat); q.renderOrder = 5; q.userData.shell = 1; m.add(q); return q; }); shells.set(part, s); } else s.forEach(m => m.material = mat); };

  // --- GPU picking: draw module ids into one pixel under the pointer
  const ids = [...new Set(parts.map(p => p.mod))], pickScene = new THREE.Scene(); pickScene.matrixWorldAutoUpdate = false; const pickMeshes = [];
  const pm = Object.fromEntries(ids.map((id, i) => [id, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB((i + 1) / 255, 0, 0, THREE.LinearSRGBColorSpace), side: THREE.DoubleSide, toneMapped: false, fog: false })]));
  for (const p of parts) for (const m of p.meshes) { if (m.isInstancedMesh) continue; const q = new THREE.Mesh(m.geometry, pm[p.mod]); q.matrixAutoUpdate = false; q.matrixWorldAutoUpdate = false; pickScene.add(q); pickMeshes.push([q, m, p]); }
  const rt1 = new THREE.WebGLRenderTarget(1, 1), rtL = new THREE.WebGLRenderTarget(192, 108), bufL = new Uint8Array(192 * 108 * 4), buf1 = new Uint8Array(4);
  let W = 1, Hh = 1, ox = 0, oy = 0, curOx = 0, curOy = 0;
  const applyOffset = () => camera.setViewOffset(W, Hh, curOx, curOy, W, Hh);
  function renderIds(rt) { for (const [q, m, p] of pickMeshes) { q.visible = p.node.visible && p.app > .5; q.matrixWorld.copy(m.matrixWorld); } const tm = renderer.toneMapping, sa = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(rt); renderer.setClearColor(0, 1); renderer.clear(); renderer.render(pickScene, camera); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = sa; }
  function pick(x, y) { camera.setViewOffset(W, Hh, curOx + x - .5, curOy + y - .5, 1, 1); camera.updateMatrixWorld(); renderIds(rt1); renderer.readRenderTargetPixels(rt1, 0, 0, 1, 1, buf1); applyOffset(); return buf1[0] ? ids[buf1[0] - 1] : null; }

  // --- post
  const size = new THREE.Vector2(); let composer = null, bloom;
  if (!lite) { composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, camera)); bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .22, .55, 1.6); composer.addPass(bloom); composer.addPass(new OutputPass()); }
  else earth.quad.material.toneMapped = true;
  if (lite) { earth.quad.material.fragmentShader = earth.quad.material.fragmentShader.replace('outColor = vec4(col * uExposure, 1.);', 'vec3 c1 = col * uExposure * .6; c1 = (c1 * (2.51 * c1 + .03)) / (c1 * (2.43 * c1 + .59) + .14); outColor = vec4(pow(clamp(c1, 0., 1.), vec3(1. / 2.2)), 1.);'); }

  const api = { renderer, scene, camera, controls, orbit, parts, ids, earth, sun, root, art };
  const st = { explode: 0, explodeTo: 0, year: 9999, speed: 10, light: 'orbit', hidden: false, sel: null, hover: null, group: null, isolate: false, tour: false };
  api.state = st;
  const box = new THREE.Box3(), tmp = V(), tmp2 = V();
  const boundsOf = mods => { box.makeEmpty(); const b2 = new THREE.Box3(); for (const p of parts) if (mods.includes(p.mod) && p.app > .3 && !/MAST/.test(p.key)) { b2.setFromObject(p.node); box.union(b2); } return box; };

  function updateShells() { for (const p of parts) { let c = null; if (st.group) { const g = st.group.find(g => g.mods.includes(p.mod)); if (g) c = g.color; } if (p.mod === st.sel) c = '#ff5a2b'; else if (p.mod === st.hover) c = '#ffffff'; if (st.isolate && p.mod === st.sel) c = null; setShell(p, c, p.mod === st.sel || p.mod === st.hover ? .07 : .26); p.node.visible = p.app > .002 && (!st.isolate || p.mod === st.sel); } dirty = 3; }
  let dirty = 3;
  api.select = (mod, iso = st.isolate) => { st.sel = mod; st.isolate = mod ? iso : false; updateShells(); };
  api.isolate = v => { st.isolate = v && !!st.sel; updateShells(); };
  api.hover = mod => { if (mod !== st.hover) { st.hover = mod; updateShells(); return true; } };
  api.group = g => { st.group = g; updateShells(); };
  api.pick = pick;
  api.setOffset = (x, y) => { ox = x; oy = y; };
  api.offset = () => [ox, oy];

  // --- camera flights
  let fly = null; const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  api.flyTo = (pos, target, ms = 1900) => { if (reduced) { camera.position.copy(pos); controls.target.copy(target); controls.update(); return; } const s0 = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), s1 = new THREE.Spherical().setFromVector3(pos.clone().sub(target)); let dth = s1.theta - s0.theta; dth = ((dth + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; fly = { t: 0, ms, s0, s1, dth, a: controls.target.clone(), b: target.clone() }; controls.enabled = false; };
  api.focus = (mods, dir, pad = 1.25, ms) => { const b = boundsOf(mods); if (b.isEmpty()) return; const c = b.getCenter(V()), r = Math.max(b.getSize(V()).length() / 2, 1.6), free = Math.min(1, (W - 2 * Math.abs(ox)) / Hh, (Hh - 2 * Math.abs(oy)) / Hh); const d = r * pad / Math.sin(camera.fov * Math.PI / 360) / Math.max(.34, free); const v = V(...(dir || VIEW[mods[0]] || [-.6, .4, .7])).normalize(); api.flyTo(c.clone().addScaledVector(v, Math.min(d, 330)), c, ms); };
  // Distance at which the whole station fits the part of the screen that is not covered
  api.fit = () => { const k = 2 * Math.tan(camera.fov * Math.PI / 360) / Hh, narrow = W < Hh * .9; return THREE.MathUtils.clamp(Math.max((narrow ? 100 : 124) / (k * (W - 2 * Math.abs(ox))), 66 / (k * (Hh - 2 * Math.abs(oy)))) * (1 + .3 * st.explodeTo), 120, 430); };
  api.home = (ms, zoom = 1) => { const c = V(2, -4, 0); api.flyTo(V(...(W < Hh * .9 ? [-.62, .42, -.55] : [-.62, .42, -.68])).normalize().multiplyScalar(api.fit() * zoom).add(c), c, ms); };
  controls.addEventListener('start', () => { fly = null; controls.enabled = true; api.onUser?.(); });
  canvas.addEventListener('pointerdown', () => { if (fly) { fly = null; controls.enabled = true; } }, true); canvas.addEventListener('wheel', () => { if (fly) { fly = null; controls.enabled = true; } }, { capture: true, passive: true });

  api.resize = () => { const r = canvas.parentElement.getBoundingClientRect(); W = Math.max(1, r.width | 0); Hh = Math.max(1, r.height | 0); renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false); camera.aspect = W / Hh; applyOffset(); if (composer) { composer.setPixelRatio(pr); composer.setSize(W, Hh); } dirty = 3; };
  api.project = (v, out) => { out.copy(v).project(camera); out.x = (out.x * .5 + .5) * W; out.y = (-out.y * .5 + .5) * Hh; return out; };
  api.anchor = (mod, out) => { let n = 0; out.set(0, 0, 0); for (const p of parts) if (p.mod === mod && p.app > .3 && !/MAST/.test(p.key)) { if (n && (mod === 'saw' || mod === 'irosa' || mod === 'elc' || mod === 'esp' || mod === 'outer' || mod === 's1p1' || mod === 'radiators' || mod === 'ida')) break; tmp.copy(p.stationOff).multiplyScalar(ex); out.add(p.home).add(tmp); n++; } return n ? out.divideScalar(n) : null; };
  api.visibleIds = () => { applyOffset(); renderIds(rtL); renderer.readRenderTargetPixels(rtL, 0, 0, 192, 108, bufL); return (x, y, mod) => { const i = ids.indexOf(mod) + 1, cx = x / W * 192 | 0, cy = (1 - y / Hh) * 108 | 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const X = cx + a, Y = cy + b; if (X >= 0 && Y >= 0 && X < 192 && Y < 108 && bufL[(Y * 192 + X) * 4] === i) return true; } return false; }; };
  api.setLight = m => { st.light = m; };
  api.setYear = y => { st.year = y; };
  api.sunHeading = () => orbit.sun;

  // --- arrays follow the Sun: outer truss turns about Z, each wing about its mast
  const M = () => new THREE.Matrix4(), m1 = M(), m2 = M(), m3 = M(), m4 = M(); const alphaInv = {}; for (const k of ['PORT_ALPHA_ROT', 'STBD_ALPHA_ROT']) alphaInv[k] = art[k].W.clone().invert();
  const cur = { a: null, p: 0, s: 0 };
  function track(s, k) { let a = Math.atan2(-s.x, s.y), r = Math.hypot(s.x, s.y), fp = Math.atan2(r, -s.z), fs = Math.atan2(-r, s.z);
    if (cur.a === null) { cur.a = a; cur.p = fp; cur.s = fs; } const w = (x, y) => x + (((y - x + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * k; cur.a = w(cur.a, a); cur.p = w(cur.p, fp); cur.s = w(cur.s, fs);
    m1.makeRotationZ(cur.a); for (const n of ['PORT_ALPHA_ROT', 'STBD_ALPHA_ROT']) { m2.multiplyMatrices(m1, art[n].W); m2.decompose(art[n].node.position, art[n].node.quaternion, art[n].node.scale); }
    for (const b of Object.values(B)) { const q = art[b], port = q.P.z > 0; m2.makeTranslation(q.P).multiply(m3.makeRotationX(port ? cur.p : cur.s)).multiply(m4.makeTranslation(-q.P.x, -q.P.y, -q.P.z)).multiply(q.W); m2.premultiply(alphaInv[port ? 'PORT_ALPHA_ROT' : 'STBD_ALPHA_ROT']); m2.decompose(q.node.position, q.node.quaternion, q.node.scale); } }

  let ex = 0, last = performance.now(), frames = 0, slow = 0, shadowT = 0; const sunDir = V(0, 1, 0), camLast = V(); let exposure = 1;
  const FIX = { day: V(-.42, .72, -.55).normalize(), sunset: V(.95, -.315, .12).normalize(), night: V(.3, -.85, .3).normalize() };
  api.frame = (now, dtForced) => {
    const dt = dtForced ?? Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    orbit.update(dt * st.speed);
    // light
    const target = st.light === 'orbit' ? orbit.sun : FIX[st.light]; if (st.light === 'orbit' && !api._ls) sunDir.copy(target); else { sunDir.lerp(target, 1 - Math.exp(-dt * 3)).normalize(); if (st.light === 'orbit' && sunDir.dot(target) > .9999) api._ls = 0; } if (st.light !== 'orbit') api._ls = 1;
    const el = Math.asin(sunDir.y) * 57.29578, dip = -20.2, lit = THREE.MathUtils.smoothstep(el, dip - .25, dip + 1.6), warm = 1 - THREE.MathUtils.smoothstep(el, dip, dip + 3.4), ground = THREE.MathUtils.smoothstep(sunDir.y, -.25, .35);
    sun.color.setRGB(1, 1 - .5 * warm, 1 - .82 * warm).lerp(new THREE.Color(1, .985, .955), 1 - warm); sun.intensity = 4.4 * lit; hemi.intensity = .06 + .85 * ground; scene.environmentIntensity = .10 + .8 * ground + .05 * lit; fill.intensity = .8 * (1 - lit) + .1 + .9 * warm * lit; fill.position.copy(camera.position); fill.target.position.copy(controls.target);
    exposure = THREE.MathUtils.lerp(exposure, lit > .4 ? 1 : 1.5, 1 - Math.exp(-dt * 1.5)); renderer.toneMappingExposure = exposure * .92; earth.u.uExposure.value = lite ? exposure : 1;
    earth.u.uSun.value.copy(sunDir); earth.u.uEci.value.copy(orbit.eci); earth.u.uEcef.value.copy(orbit.ecef); earth.u.uTime.value = orbit.t;
    track(sunDir, dtForced === 0 ? 1 : Math.min(1, dt * 6));
    // exploded view and assembly timeline
    if (Math.abs(st.explodeTo - ex) > .0004) { ex += (st.explodeTo - ex) * (reduced ? 1 : 1 - Math.exp(-dt * 4)); dirty = 2; } else ex = st.explodeTo; st.explode = ex;
    let moving = false; for (const p of parts) { const want = st.year >= p.date && !(st.year >= p.until) ? 1 : 0; if (p.app !== want) { p.app = reduced ? want : THREE.MathUtils.clamp(p.app + Math.sign(want - p.app) * dt * 1.5, 0, 1); moving = true; } const q = 1 - Math.pow(1 - p.app, 3); p.node.position.copy(p.base).addScaledVector(p.off, ex + (1 - q) * .55).addScaledVector(p.lift, (1 - q) * 9); const vis = p.app > .002 && (!st.isolate || p.mod === st.sel); if (p.node.visible !== vis) p.node.visible = vis; } if (moving) dirty = 2;
    // camera
    curOx += (ox - curOx) * (reduced ? 1 : 1 - Math.exp(-dt * 6)); curOy += (oy - curOy) * (reduced ? 1 : 1 - Math.exp(-dt * 6)); applyOffset();
    if (fly) { fly.t = Math.min(1, fly.t + dt * 1000 / fly.ms); const e = ease(fly.t), s = new THREE.Spherical(Math.exp(THREE.MathUtils.lerp(Math.log(fly.s0.radius), Math.log(fly.s1.radius), e)) + Math.sin(Math.PI * e) * Math.min(14, fly.a.distanceTo(fly.b) * .35), THREE.MathUtils.lerp(fly.s0.phi, fly.s1.phi, e), fly.s0.theta + fly.dth * e); controls.target.lerpVectors(fly.a, fly.b, e); camera.position.setFromSpherical(s).add(controls.target); camera.lookAt(controls.target); if (fly.t >= 1) { fly = null; controls.enabled = true; controls.update(); } } else controls.update();
    const dist = camera.position.distanceTo(controls.target); camera.near = THREE.MathUtils.clamp(dist * .02, .12, 2); camera.updateProjectionMatrix();
    // shadow frustum tightens as you move in
    const R = THREE.MathUtils.clamp(dist * .95, 9, 64 + 55 * ex), far = R > 50; const c = far ? tmp2.set(2, -4 + 9 * ex, 0) : tmp2.copy(controls.target); shadowT += dt; if (shadowT > (lite ? .25 : .1) || dirty > 0 || dtForced === 0) { shadowT = 0; const tx = 2 * R / sun.shadow.mapSize.x; c.set(Math.round(c.x / tx) * tx, Math.round(c.y / tx) * tx, Math.round(c.z / tx) * tx); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 190); const sc = sun.shadow.camera; sc.left = sc.bottom = -R; sc.right = sc.top = R; sc.near = 20; sc.far = 380; sc.updateProjectionMatrix(); sun.shadow.normalBias = .012 + R * .0006; renderer.shadowMap.needsUpdate = lit > .01; if (dirty > 0) dirty--; } else { sun.position.copy(sun.target.position).addScaledVector(sunDir, 190); }
    if (composer) composer.render(dt); else { renderer.render(scene, camera); }
    // step resolution down if the device cannot keep up
    if (dtForced === undefined && document.visibilityState === 'visible') { frames++; if (dt > .034) slow++; if (frames > 90) { if (slow > 55 && pr > .8) { pr = Math.max(.8, pr * .8); if (earth.u.uSteps.value > 8) earth.u.uSteps.value = 10; api.resize(); } frames = slow = 0; } }
  };
  // A full-size football pitch (105 x 68 m) laid under the station, for scale
  const pitch = new THREE.Group(); pitch.visible = false; pitch.position.set(1, -24, 0); scene.add(pitch); {
    const pts = [], seg = (a, b, c, d) => pts.push(a, 0, b, c, 0, d), arc = (cx, cz, r, a0, a1) => { for (let i = 0; i < 48; i++) { const A = a0 + (a1 - a0) * i / 48, B = a0 + (a1 - a0) * (i + 1) / 48; seg(cx + r * Math.cos(A), cz + r * Math.sin(A), cx + r * Math.cos(B), cz + r * Math.sin(B)); } };
    const rect = (x0, z0, x1, z1) => { seg(x0, z0, x1, z0); seg(x1, z0, x1, z1); seg(x1, z1, x0, z1); seg(x0, z1, x0, z0); };
    rect(-34, -52.5, 34, 52.5); seg(-34, 0, 34, 0); arc(0, 0, 9.15, 0, 2 * Math.PI);
    for (const s of [-1, 1]) { rect(-20.16, s * 52.5, 20.16, s * 36); rect(-9.16, s * 52.5, 9.16, s * 47); const a = Math.acos(5.5 / 9.15), m = s > 0 ? -Math.PI / 2 : Math.PI / 2; arc(0, s * 41.5, 9.15, m - a, m + a); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); pitch.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff })));
    const turf = new THREE.Mesh(new THREE.PlaneGeometry(76, 114).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3f8a4e, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false })); turf.position.y = -.1; pitch.add(turf);
  }
  api.pitch = v => { pitch.visible = v; };

  api.lite = lite; api.boundsOf = boundsOf; api.warm = () => { api.resize(); renderer.compile(scene, camera); };
  return api;
}
