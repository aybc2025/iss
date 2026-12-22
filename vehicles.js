// Visiting spacecraft, modelled here because NASA's station file ships without them.
// Every craft is built along +Y with its docking interface at the origin.
import * as THREE from 'three';
const V2 = (x, y) => new THREE.Vector2(x, y);
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function crinkle() { // normal map of quilted insulation
  const n = 256, h = new Float32Array(n * n);
  for (let k = 0; k < 420; k++) { const a = rnd() * 6.283, dx = Math.cos(a), dy = Math.sin(a), cx = rnd() * n, cy = rnd() * n, r = 8 + rnd() * 34, amp = (rnd() - .5) * 1.1;
    for (let y = -r | 0; y < r; y++) for (let x = -r | 0; x < r; x++) { const q = 1 - (x * x + y * y) / (r * r); if (q <= 0) continue; h[((cy + y + n * 4 | 0) % n) * n + (cx + x + n * 4 | 0) % n] += amp * q * Math.abs(((x * dx + y * dy) / r)); } }
  return canvasTex(n, n, (g) => { const im = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], i = (y * n + x) * 4; im.data[i] = 128 - a * 150; im.data[i + 1] = 128 + b * 150; im.data[i + 2] = 235; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }, false);
}
const cells = (bg, cell, nx, ny, line) => canvasTex(512, 512, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); const cw = w / nx, ch = h / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const v = .85 + rnd() * .3; g.fillStyle = `rgb(${cell.map(c => c * v | 0)})`; g.fillRect(i * cw + line, j * ch + line, cw - 2 * line, ch - 2 * line); } });

export function buildVehicles() {
  const nm = crinkle();
  const S = (c, r = .6, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
  const rep = (t, x, y) => { const q = t.clone(); q.repeat.set(x, y); q.needsUpdate = true; return q; };
  const mli = (c, r = .62, m = .1) => S(c, r, m, { normalMap: rep(nm, 6, 3), normalScale: new THREE.Vector2(.7, .7) });
  const M = { white: S('#e9e9e6', .5), steel: S('#a9adb0', .35, .9), dark: S('#191b1e', .6, .2), black: S('#0b0c0d', .4, .1), sovMli: mli('#77766a'), sovLight: mli('#b9b7aa'), gold: mli('#9a7a3c', .4, .6), alu: mli('#c9ccce', .4, .55), glass: S('#07090c', .06, .6), engine: S('#4a4440', .5, .8, { side: THREE.DoubleSide }),
    sovCells: S('#fff', .3, .25, { map: cells('#8a8f98', [28, 44, 84], 12, 6, 2) }), ultra: S('#fff', .32, .2, { map: cells('#3a2f28', [30, 28, 44], 20, 20, 1.5), side: THREE.DoubleSide }), trunk: S('#fff', .28, .3, { map: cells('#1a1c22', [20, 24, 42], 26, 10, 1.4) }), back: S('#77756c', .7) };
  const mesh = (g, geo, m, p, r) => { const o = new THREE.Mesh(geo, m); if (p) o.position.set(...p); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const lathe = (g, pts, m, seg = 64) => { const q = mesh(g, new THREE.LatheGeometry(pts.map(p => V2(...p)), seg), m); return q; };
  const cyl = (g, r1, r2, h, y, m, seg = 48) => mesh(g, new THREE.CylinderGeometry(r2, r1, h, seg), m, [0, y + h / 2, 0]);
  const sphPts = (r, y, a0, a1, n = 18, sy = 1) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.max(r * Math.sin(a), .001), y - r * Math.cos(a) * sy]; });
  const rod = (g, a, b, r, m) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = mesh(g, new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; };

  function soyuzFamily(cargo) {
    const g = new THREE.Group(), body = M.sovMli;
    cyl(g, .68, .68, .28, 0, M.steel); cyl(g, .8, .8, .12, .22, M.white);
    lathe(g, [[.7, .3], ...sphPts(1.1, 1.42, .72, 1.5, 12), [1.1, 1.75], ...sphPts(1.1, 1.75, 1.62, 2.45, 12)], cargo ? body : M.sovLight);
    cyl(g, .72, .8, .16, 2.58, M.dark);
    if (cargo) lathe(g, [[.8, 2.72], [1.02, 2.8], [1.1, 3.2], [1.1, 4.5], [1.1, 4.72]], body); else lathe(g, [[.72, 2.72], [.86, 2.8], [1.0, 3.3], [1.08, 3.95], [1.1, 4.5], [1.1, 4.72]], body);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; rod(g, [Math.cos(a) * 1.08, 4.72, Math.sin(a) * 1.08], [Math.cos(a + .13) * 1.08, 4.98, Math.sin(a + .13) * 1.08], .014, M.steel); }
    cyl(g, 1.1, 1.1, 1.75, 4.98, body); cyl(g, 1.112, 1.112, .85, 5.35, M.white); cyl(g, 1.1, 1.36, .55, 6.73, body); cyl(g, 1.36, 1.36, .14, 7.28, M.steel);
    lathe(g, [[.02, 7.3], [1.3, 7.36]], M.dark); mesh(g, new THREE.CylinderGeometry(.34, .14, .42, 32, 1, true), M.engine, [0, 7.52, 0]);
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785; mesh(g, new THREE.CylinderGeometry(.1, .05, .18, 14, 1, true), M.engine, [Math.cos(a) * 1.05, 7.45, Math.sin(a) * 1.05]); }
    for (const s of [1, -1]) { const w = new THREE.Group(); w.position.set(s * 1.1, 6.15, 0); g.add(w); rod(w, [0, 0, 0], [s * .5, 0, 0], .05, M.steel);
      for (let i = 0; i < 4; i++) { const p = mesh(w, new THREE.BoxGeometry(.98, 1.32, .03), [M.back, M.back, M.back, M.back, M.sovCells, M.back], [s * (.98 + i * 1.02), 0, 0]); p.castShadow = true; } rod(w, [s * .5, .69, 0], [s * 4.5, .69, 0], .018, M.steel); rod(w, [s * .5, -.69, 0], [s * 4.5, -.69, 0], .018, M.steel); }
    // Kurs rendezvous antennas, periscope, handrails
    rod(g, [0, 1.5, 1.05], [0, 1.15, 1.75], .03, M.steel); mesh(g, new THREE.SphereGeometry(.24, 24, 10, 0, 6.3, 0, .9), M.back, [0, .98, 1.86], [2.4, 0, 0]);
    rod(g, [.75, 6.8, .9], [1.15, 7.0, 1.6], .025, M.steel); mesh(g, new THREE.CylinderGeometry(.16, .16, .05, 20), M.white, [1.2, 7.02, 1.7], [1.1, 0, .3]);
    mesh(g, new THREE.BoxGeometry(.16, .3, .22), M.dark, [0, 3.5, 1.1]); if (!cargo) for (const s of [1, -1]) mesh(g, new THREE.CylinderGeometry(.13, .13, .05, 20), M.glass, [s * 1.02, 3.7, 0], [0, 0, 1.45]);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + .3; rod(g, [Math.cos(a) * 1.13, 1.2, Math.sin(a) * 1.13], [Math.cos(a) * 1.13, 1.9, Math.sin(a) * 1.13], .013, M.steel); }
    return g;
  }
  function cygnus() {
    const g = new THREE.Group(); cyl(g, 1.0, 1.0, .25, 0, M.steel); lathe(g, [[1.0, .22], [1.35, .5], [1.52, .85]], M.alu);
    const label = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#c4c7ca'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(60,64,70,.35)'; c.lineWidth = 2; for (let x = 0; x <= w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.fillStyle = '#20262e'; c.font = '600 54px sans-serif'; c.save(); c.translate(256, 256); c.rotate(-1.5708); c.textAlign = 'center'; c.fillText('CYGNUS XL', 0, 18); c.restore(); });
    const pcm = cyl(g, 1.53, 1.53, 5.7, .85, S('#fff', .42, .5, { map: label, normalMap: rep(nm, 8, 5), normalScale: new THREE.Vector2(.35, .35) }), 72); pcm.rotation.y = .8;
    lathe(g, [[1.53, 6.55], [1.4, 6.85], [1.25, 6.95]], M.alu); cyl(g, 1.3, 1.3, 1.25, 6.95, M.gold); cyl(g, 1.34, 1.34, .1, 8.18, M.steel); lathe(g, [[.01, 8.24], [1.3, 8.26]], M.dark); mesh(g, new THREE.CylinderGeometry(.42, .16, .6, 32, 1, true), M.engine, [0, 8.55, 0]);
    for (const s of [1, -1]) { rod(g, [s * 1.25, 7.5, 0], [s * 1.95, 7.5, 0], .06, M.steel); mesh(g, new THREE.CylinderGeometry(1.86, 1.86, .025, 10), M.ultra, [s * 3.8, 7.5, 0], [1.5708, 0, 0]); for (let i = 0; i < 10; i++) { const a = i * .6283; rod(g, [s * 3.8, 7.5, .02], [s * 3.8 + Math.sin(a) * 1.86, 7.5 + Math.cos(a) * 1.86, .02], .014, M.steel); } mesh(g, new THREE.CylinderGeometry(.1, .1, .12, 16), M.steel, [s * 3.8, 7.5, 0], [1.5708, 0, 0]); }
    for (let i = 0; i < 8; i++) { const a = i * .7854 + .2; rod(g, [Math.cos(a) * 1.58, 1.3, Math.sin(a) * 1.58], [Math.cos(a) * 1.58, 6.2, Math.sin(a) * 1.58], .016, M.steel); }
    return g;
  }
  function dragon() {
    const g = new THREE.Group(); cyl(g, .72, .72, .3, 0, M.steel); cyl(g, .82, .95, .3, .25, M.white);
    lathe(g, [[.95, .52], [1.08, .75], [1.3, 1.4], [1.52, 2.3], [1.74, 3.2], [1.92, 3.95], [1.98, 4.2], [1.96, 4.36]], M.white, 80); cyl(g, 1.97, 1.9, .16, 4.34, M.dark, 80);
    // trunk: solar cells wrap half of it, the other half is radiator
    const th = 3.65; mesh(g, new THREE.CylinderGeometry(1.86, 1.86, th, 48, 1, true, 0, Math.PI), M.trunk, [0, 4.5 + th / 2, 0]); mesh(g, new THREE.CylinderGeometry(1.86, 1.86, th, 48, 1, true, Math.PI, Math.PI), M.white, [0, 4.5 + th / 2, 0]);
    mesh(g, new THREE.CylinderGeometry(1.82, 1.82, th, 48, 1, true), S('#6f7276', .6, .5, { side: THREE.BackSide }), [0, 4.5 + th / 2, 0]); mesh(g, new THREE.TorusGeometry(1.86, .035, 8, 72), M.steel, [0, 8.15, 0], [1.5708, 0, 0]);
    for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) { const f = mesh(g, new THREE.BoxGeometry(.5, 1.25, .06), M.white, [Math.cos(a) * 2.08, 7.4, Math.sin(a) * 2.08]); f.rotation.y = -a; }
    // SuperDraco nacelles, windows, hatch, seams
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785, n = new THREE.Group(); n.rotation.y = -a; g.add(n); const b = mesh(n, new THREE.CapsuleGeometry(.3, 1.15, 8, 20), M.white, [1.7, 3.3, 0], [0, 0, -.2]); b.scale.set(.6, 1, 1.25); for (const z of [-.2, .2]) mesh(n, new THREE.SphereGeometry(.12, 16, 12), M.black, [1.95, 3.82, z]); }
    for (const a of [-.28, .28, 2.86, 3.42]) { const n = new THREE.Group(); n.rotation.y = a; g.add(n); const w = mesh(n, new THREE.BoxGeometry(.05, .55, .38), M.glass, [1.565, 2.45, 0], [0, 0, -.235]); w.castShadow = false; }
    for (const y of [1.4, 3.2]) mesh(g, new THREE.TorusGeometry(y === 1.4 ? 1.302 : 1.742, .008, 6, 80), M.dark, [0, y, 0], [1.5708, 0, 0]);
    // open nose cone on its hinge
    const nose = new THREE.Group(); nose.position.set(0, .95, -1.12); nose.rotation.x = -.5; g.add(nose); const cap = mesh(nose, new THREE.LatheGeometry(sphPts(.98, 0, Math.PI, Math.PI / 2, 20, .8).map(p => V2(...p)), 48), S('#ecece9', .5, 0, { side: THREE.DoubleSide }), [0, 0, -.98], [Math.PI * .92, 0, 0]); cap.castShadow = true;
    return g;
  }
  return { crew13: dragon(), cygnus: cygnus(), soyuz: soyuzFamily(false), progress95: soyuzFamily(true), progress96: soyuzFamily(true), progress97: soyuzFamily(true) };
}

// Lattice mast that carries each solar wing (missing from the source file's arrays)
export function buildMast(len, w = 1.05) {
  const bays = Math.round(len / 1.0), geo = new THREE.CylinderGeometry(.018, .018, 1, 5), m = new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: .35, metalness: .75 });
  const segs = [], h = w / 2, c = [[h, h], [h, -h], [-h, -h], [-h, h]], st = len / bays;
  for (const [y, z] of c) segs.push([[0, y, z], [len, y, z]]);
  for (let i = 0; i <= bays; i++) for (let k = 0; k < 4; k++) { const a = c[k], b = c[(k + 1) % 4]; segs.push([[i * st, ...a], [i * st, ...b]]); if (i < bays) segs.push([[i * st, ...a], [(i + 1) * st, ...b]], [[i * st, ...b], [(i + 1) * st, ...a]]); }
  const im = new THREE.InstancedMesh(geo, m, segs.length), A = new THREE.Vector3(), B = new THREE.Vector3(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4();
  segs.forEach(([a, b], i) => { A.set(...a); B.set(...b); const l = A.distanceTo(B); M.compose(A.clone().add(B).multiplyScalar(.5), q.setFromUnitVectors(up, B.sub(A).normalize()), new THREE.Vector3(1, l, 1)); im.setMatrixAt(i, M); });
  im.frustumCulled = false; return im;
}
