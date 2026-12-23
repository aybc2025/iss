// Street-view style tour of the rooms. Each stop is a 360° picture (six cube faces, transparent at the windows).
// While moving, both pictures are projected onto a simple 3D shape of the rooms, so walls slide past correctly.
import * as THREE from 'three';
import { STOPS } from './inside-data.js';
import { toScreen } from './earth.js';

const DIR = new URL('inside/', import.meta.url).href;
const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, D2R = Math.PI / 180;
// Picture order and orientation: [looking towards, picture up]
const FACES = [[[-1, 0, 0], [0, 1, 0]], [[1, 0, 0], [0, 1, 0]], [[0, 1, 0], [0, 0, -1]], [[0, -1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]]].map(f => f.map(v => V(...v)));
const DAY = V(-.42, .72, -.55).normalize(), KEEP = 8, MAX_PITCH = 88 * D2R;
const ease = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const turn = (a, b) => ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;   // shortest way round

export function createInside(S, canvas, { reduced, onMove }) {
  const { renderer, earth, orbit } = S, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .02, 60);
  const api = { active: false, lift: 0, stop: null, yaw: 0, pitch: 0, camera }, stops = new Map();
  // Which way is up at a stop. Some rooms are turned: Dragon, for one, is docked nose down.
  const upright = id => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(...(STOPS[id].up || [0, 1, 0]))), plumb = new THREE.Quaternion(), tilt = new THREE.Euler(0, 0, 0, 'YXZ'), aimed = new THREE.Quaternion();
  let fov = 0, shift = 0, vy = 0, vp = 0, swing = null, trip = null, room = null, queue = 0, broken = false;

  // --- Earth outside the windows, lit as in daytime so the view is never black
  const em = earth.quad.material.clone(); em.uniforms = earth.u; if (!S.lite) em.fragmentShader = toScreen(em.fragmentShader);
  const sky = new THREE.Mesh(earth.quad.geometry, em); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  sky.onBeforeRender = (r, s, cam) => { earth.quad.onBeforeRender(r, s, cam); em.uniformsNeedUpdate = true; };

  // --- pictures: a small one of everything first, then a sharp one for each side
  const look = 'vec4 look(samplerCube c, vec3 d){ return textureCube(c, vec3(-d.x, d.y, d.z)); }';
  const paint = (o, extra = {}) => new THREE.ShaderMaterial({ transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, ...o, ...extra });
  // One triangle over the whole screen, with the direction each pixel looks in. (A cube around the camera breaks when a corner falls exactly beside it.)
  const flat = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const rays = 'varying vec3 d; void main(){ d = vec3((position.xy + projectionMatrix[2].xy) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.) * mat3(viewMatrix); gl_Position = vec4(position.xy, 0., 1.); }';
  const around = paint({ uniforms: { a: { value: null }, b: { value: null }, t: { value: 0 } }, vertexShader: rays,
    fragmentShader: `uniform samplerCube a, b; uniform float t; varying vec3 d; ${look} void main(){ vec4 c = mix(look(a, d), look(b, d), t); gl_FragColor = vec4(c.rgb * c.a, c.a); }` });
  const ball = new THREE.Mesh(flat, around); ball.frustumCulled = false; ball.renderOrder = 0; scene.add(ball);
  const walls = paint({ uniforms: { a: { value: null }, b: { value: null }, pa: { value: V() }, pb: { value: V() }, t: { value: 0 } }, vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform samplerCube a, b; uniform vec3 pa, pb; uniform float t; varying vec3 w; ${look} void main(){ vec4 c = mix(look(a, w - pa), look(b, w - pb), t); gl_FragColor = vec4(c.rgb * c.a, c.a); }` }, { depthTest: true, depthWrite: true });
  const sharp = new THREE.Group(); sharp.renderOrder = 2; scene.add(sharp);
  const sides = FACES.map(([d, u]) => {
    const m = new THREE.Mesh(flat, paint({ uniforms: { map: { value: null }, o: { value: 0 }, x: { value: d.clone().cross(u) }, y: { value: u }, z: { value: d } }, vertexShader: rays,
      fragmentShader: 'uniform sampler2D map; uniform float o; uniform vec3 x, y, z; varying vec3 d; void main(){ float w = dot(d, z); vec2 v = vec2(dot(d, x), dot(d, y)) / w; if (w <= 0. || abs(v.x) > 1. || abs(v.y) > 1.) discard; vec4 c = texture2D(map, v * .5 + .5); float k = c.a * o; gl_FragColor = vec4(c.rgb * k, k); }' }));
    m.frustumCulled = false; m.renderOrder = 3; m.visible = false; m.userData.d = d; sharp.add(m); return m;
  });

  const bitmap = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.blob(); };
  const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  function record(id) { let s = stops.get(id); if (!s) { s = { id, cube: null, wait: null, faces: Array(6).fill(null), used: 0 }; stops.set(id, s); } s.used = ++queue; return s; }
  function preview(id) {
    const s = record(id); if (s.cube) return Promise.resolve(s);
    return s.wait ||= bitmap(`${DIR}${id}/all.webp`).then(b => Promise.all(FACES.map((_, i) => createImageBitmap(b, i * 512, 0, 512, 512, OPT)))).then(im => {
      const c = new THREE.CubeTexture(im); c.colorSpace = THREE.NoColorSpace; c.minFilter = c.magFilter = THREE.LinearFilter; c.generateMipmaps = false; c.needsUpdate = true; s.cube = c; s.wait = null; return s;
    }).catch(e => { s.wait = null; throw e; });
  }
  function face(s, i) {
    if (s.faces[i]) return; s.faces[i] = 'wait';
    bitmap(`${DIR}${s.id}/${i}.webp`).then(b => createImageBitmap(b, { ...OPT, imageOrientation: 'flipY' })).then(im => {
      if (api.stop !== s.id || !api.active) { im.close(); s.faces[i] = null; return; }
      const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; s.faces[i] = t;
      const m = sides[i]; m.material.uniforms.map.value = t; m.material.uniforms.o.value = 0; m.visible = true;
    }).catch(() => { s.faces[i] = null; s.retry = performance.now() + 4000; });
  }
  const freeFaces = s => { if (!s) return; s.faces.forEach((t, i) => { if (t?.isTexture) { t.image.close?.(); t.dispose(); s.faces[i] = null; } }); };
  function tidy() { const old = [...stops.values()].filter(s => s.cube && s.id !== api.stop && s !== trip?.from && s !== trip?.to).sort((a, b) => b.used - a.used).slice(KEEP); for (const s of old) { s.cube.images.forEach(i => i.close?.()); s.cube.dispose(); stops.delete(s.id); } }
  async function loadRoom() {
    if (room || broken || reduced) return; broken = true;
    try {
      const b = await (await bitmap(DIR + 'rooms.bin')).arrayBuffer(), [n, k] = new Uint32Array(b, 0, 2), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(new Int16Array(b, 8, n * 3)).map(v => v / 500), 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b, 8 + Math.ceil(n * 6 / 4) * 4, k), 1));
      room = new THREE.Mesh(g, walls); room.frustumCulled = false; room.renderOrder = 1; room.visible = false; scene.add(room);
    } catch { broken = false; }   // moving then simply fades
  }

  // --- where to look
  api.angles = (to, id = api.stop) => { const d = V(...to).sub(V(...STOPS[id].at)).applyQuaternion(upright(id).invert()); return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))]; };
  const settle = (yaw, pitch, ms = 900) => { swing = { t: 0, ms: reduced ? 1 : ms, y0: api.yaw, dy: turn(api.yaw, yaw), p0: api.pitch, dp: clamp(pitch, -MAX_PITCH, MAX_PITCH) - api.pitch }; vy = vp = 0; };
  api.lookAt = p => settle(...api.angles(p));
  api.turn = (y, p) => { swing = null; api.yaw += y; api.pitch = clamp(api.pitch + p, -MAX_PITCH, MAX_PITCH); };
  api.zoom = k => { fov = clamp((fov || base()) * k, 28, 95); };
  const base = () => { const a = canvas.clientWidth / Math.max(1, canvas.clientHeight); return a > 1 ? clamp(2 * Math.atan(Math.tan(47 * D2R) / a) / D2R, 45, 70) : 78; };

  function arrive(s) {
    api.stop = s.id; camera.position.set(...STOPS[s.id].at); plumb.copy(upright(s.id)); around.uniforms.a.value = around.uniforms.b.value = s.cube; around.uniforms.t.value = 0; ball.visible = true; if (room) room.visible = false;
    for (const m of sides) { m.visible = false; m.material.uniforms.map.value = null; } trip = null; tidy();
    STOPS[s.id].to.reduce((p, id) => p.then(() => (api.active && api.stop === s.id ? preview(id).catch(() => {}) : null)), Promise.resolve());   // the neighbours, so the next move starts at once
  }
  // Move to a stop. aim: where to look on arrival, or nothing to keep facing the same way.
  api.go = async (id, aim) => {
    const ticket = api.ticket = {}; const s = await preview(id); if (api.ticket !== ticket || !api.active) return false;
    if (api.stop === id && !trip) { if (aim) api.lookAt(aim); return true; }
    const from = trip ? trip.to : stops.get(api.stop); if (trip) arrive(trip.to); freeFaces(from);
    if (aim) { const [y, p] = api.angles(aim, id); if (from) settle(y, p, 1500); else { api.yaw = y; api.pitch = p; } }
    if (!from) { arrive(s); onMove(id); return true; }
    const walk = !reduced && room && STOPS[from.id].to.includes(id), a = V(...STOPS[from.id].at), b = V(...STOPS[id].at);
    trip = { from, to: s, a, b, u0: upright(from.id), u1: upright(id), t: 0, ms: walk ? 900 + Math.min(1500, a.distanceTo(b) * 130) : reduced ? 160 : 450, walk }; api.stop = id;
    around.uniforms.a.value = walls.uniforms.a.value = from.cube; around.uniforms.b.value = walls.uniforms.b.value = s.cube; walls.uniforms.pa.value.copy(a); walls.uniforms.pb.value.copy(b);
    if (walk) room.visible = true; onMove(id); return true;
  };
  api.enter = async (id, aim) => { api.active = true; api.stop = null; trip = null; vy = vp = 0; fov = 0; loadRoom(); return api.go(id, aim); };
  api.leave = () => { api.active = false; api.ticket = null; freeFaces(stops.get(api.stop)); for (const m of sides) { m.visible = false; m.material.uniforms.map.value = null; } trip = null; api.stop = null; };
  // api.lift: how many pixels to raise the centre of the view, so the card on a phone doesn't cover it
  api.moving = () => !!trip;

  // --- drawing
  const f = V(), p3 = V();
  api.frame = (now, dt) => {
    const W = canvas.clientWidth, H = canvas.clientHeight; orbit.update(dt);
    if (swing) { swing.t = Math.min(1, swing.t + dt * 1000 / swing.ms); const e = ease(swing.t); api.yaw = swing.y0 + swing.dy * e; api.pitch = swing.p0 + swing.dp * e; if (swing.t >= 1) swing = null; }
    else if (!drag && (Math.abs(vy) + Math.abs(vp) > 1e-4)) { api.yaw += vy * dt; api.pitch = clamp(api.pitch + vp * dt, -MAX_PITCH, MAX_PITCH); const k = Math.exp(-dt * 5); vy *= k; vp *= k; }
    camera.aspect = W / Math.max(1, H); camera.fov = fov || base(); shift += (api.lift - shift) * (reduced ? 1 : 1 - Math.exp(-dt * 8)); camera.setViewOffset(W, H, 0, shift, W, H);
    let hide = 0;
    if (trip) {
      trip.t = Math.min(1, trip.t + dt * 1000 / trip.ms); const e = trip.walk ? ease(trip.t) : trip.t; hide = 1;
      if (trip.walk) { camera.position.lerpVectors(trip.a, trip.b, e); walls.uniforms.t.value = THREE.MathUtils.smoothstep(e, .1, .85); around.uniforms.t.value = walls.uniforms.t.value; } else around.uniforms.t.value = e;
      plumb.slerpQuaternions(trip.u0, trip.u1, reduced ? 1 : e); if (trip.t >= 1) arrive(trip.to);
    }
    camera.quaternion.copy(plumb).multiply(aimed.setFromEuler(tilt.set(api.pitch, api.yaw, 0))); camera.updateMatrixWorld();
    const s = stops.get(api.stop);
    if (s && !trip) { camera.getWorldDirection(f); const far = Math.cos(Math.min(170, Math.hypot(camera.fov, camera.fov * camera.aspect) / 2 + 55) * D2R);
      const order = FACES.map(([d], i) => [d.dot(f), i]).sort((a, b) => b[0] - a[0]), busy = s.faces.filter(x => x === 'wait').length;
      if (!(s.retry > now) && busy < 3) { const next = order.find(([k, i]) => !s.faces[i] && (k > far || !S.lite)); if (next) face(s, next[1]); } }
    for (const m of sides) { const o = m.material.uniforms.o; if (hide) m.visible = false; else if (m.visible && o.value < 1) o.value = Math.min(1, o.value + dt * (reduced ? 99 : 4)); }
    sky.visible = !!(s && STOPS[s.id].sky) || !!(trip && STOPS[trip.from.id].sky);
    if (sky.visible) { const u = earth.u; u.uSun.value.copy(DAY); u.uEci.value.copy(orbit.eci); u.uEcef.value.copy(orbit.ecef); u.uTime.value = orbit.t; u.uExposure.value = 1; }
    renderer.setRenderTarget(null); renderer.setClearColor(0, 1); renderer.render(scene, camera);
  };
  api.project = (at, out) => { p3.set(...at).project(camera); out.x = (p3.x * .5 + .5) * canvas.clientWidth; out.y = (.5 - p3.y * .5) * canvas.clientHeight; out.z = p3.z; return out; };
  api.sharp = () => !trip && !!stops.get(api.stop)?.cube && sides.filter(m => m.visible && m.material.uniforms.o.value >= 1).length;

  // --- dragging, pinching, scrolling
  const hold = new Map(); let drag = false, gap = 0, lastT = 0;
  canvas.addEventListener('pointerdown', e => { if (!api.active) return; hold.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); drag = true; swing = null; vy = vp = 0; gap = 0; lastT = performance.now(); });
  canvas.addEventListener('pointermove', e => {
    const h = hold.get(e.pointerId); if (!h || !api.active) return; const dx = e.clientX - h[0], dy = e.clientY - h[1]; h[0] = e.clientX; h[1] = e.clientY;
    if (hold.size > 1) { const [a, b] = [...hold.values()], g = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap && g) api.zoom(gap / g); gap = g; return; }
    const k = 2 * Math.tan(camera.fov * D2R / 2) / canvas.clientHeight, now = performance.now(), dt = Math.max(8, now - lastT) / 1000; lastT = now;
    const y = dx * k / Math.max(.35, Math.cos(api.pitch)), p = dy * k; api.turn(y, p); if (!reduced) { vy = vy * .6 + y / dt * .4; vp = vp * .6 + p / dt * .4; }
  });
  const up = e => { hold.delete(e.pointerId); gap = 0; if (!hold.size) { drag = false; if (performance.now() - lastT > 80) vy = vp = 0; } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (api.active) { e.preventDefault(); api.zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0012)); } }, { passive: false });
  return api;
}
