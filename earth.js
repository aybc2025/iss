// Earth, atmosphere, clouds, stars and Sun, ray-traced analytically at true scale
// (radius 6,371 km, station altitude 417 km) in one full-screen pass behind the station.
import * as THREE from 'three';

export const R_EARTH = 6371, ALTITUDE = 417;
const H = ALTITUDE / R_EARTH;

const frag = /* glsl */`
precision highp float; precision highp int;
in vec3 vDir; out vec4 outColor;
uniform mat3 uEcef, uEci; uniform vec3 uSun; uniform float uTime, uExposure; uniform int uSteps;
uniform sampler2D tDay, tNight, tCloud, tOcean;
const float PI = 3.14159265, H = ${H.toFixed(8)}, TOP = 1.0157, HR = .001334, HM = .00026;
const float CLOUD_SHIFT = .36; const vec3 BR = vec3(36.9, 86., 208.); const float BM = 26.;
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
  return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float a = .5, s = 0.; for(int i = 0; i < 5; i++){ s += a * noise(p); p = p * 2.13 + 7.1; a *= .5; } return s; }
// Chapman grazing-incidence function (Schueler approximation), times local density
float chapman(float X, float h, float c){
  float k = sqrt(1.5707963 * (X + h));
  if (c >= 0.) return k / ((k - 1.) * c + 1.) * exp(-h);
  float s = sqrt(1. - c*c), x0 = s * (X + h);
  float k0 = sqrt(1.5707963 * x0);
  return 2. * k0 * exp(clamp(X - x0, -80., 40.)) - k / ((k - 1.) * -c + 1.) * exp(-h);
}
vec3 sunTrans(vec3 p){
  float r = length(p), c = dot(p, uSun) / r, h = r - 1.;
  if (c < 0. && r * sqrt(1. - c*c) < .9995) return vec3(0.);
  float dR = chapman(1./HR, h/HR, c) * HR, dM = chapman(1./HM, h/HM, c) * HM;
  return exp(-min(BR * dR + BM * 1.1 * dM, 60.));
}
vec2 uvOf(vec3 g){ return vec2(atan(g.y, g.x) / (2.*PI) + .5, .5 + asin(clamp(g.z, -1., 1.)) / PI); }
void main(){
  vec3 d = normalize(vDir), o = vec3(0., 1. + H, 0.);
  float b = o.y * d.y, disc = b*b - H*(2. + H), top = b*b - (o.y*o.y - TOP*TOP);
  bool hit = b < 0. && disc > 0.;
  float tHit = hit ? -b - sqrt(disc) : 0.;
  vec3 col = vec3(0.);
  // --- derivatives are taken outside branches so mip levels stay stable
  vec3 n = normalize(o + d * tHit), g = uEcef * n; vec2 uv = uvOf(g);
  vec2 dx = dFdx(uv), dy = dFdy(uv); dx.x = fract(dx.x + .5) - .5; dy.x = fract(dy.x + .5) - .5;
  vec2 uv0 = uv; float px = clamp(length(vec2(length(dx), length(dy))), 1e-6, .02);
  if (hit) {
    dx = clamp(dx, -.02, .02); dy = clamp(dy, -.02, .02);
    float fine = smoothstep(.0011, .00012, px);                              // detail only where it can be seen
    float dn = .5, dl = .5;
    if (fine > 0.) { vec3 w = g * 620.; vec2 wob = vec2(fbm(w), fbm(w + 31.7)) - .47; uv += wob * vec2(1., 2.) * .00042 * fine; dn = fbm(g * 1400.); dl = fbm(g * 240. + 9.); }
    vec3 day = textureGrad(tDay, uv, dx, dy).rgb; day *= day;               // sRGB approx
    float ocean = textureGrad(tOcean, uv, dx, dy).r;
    float nd = dot(n, uSun);
    vec3 T = sunTrans(n * 1.0002);
    day *= mix(1., (.55 + .95 * dn) * (.72 + .6 * dl), fine * (1. - ocean)); day = mix(vec3(dot(day, vec3(.3, .55, .15))), day, .82);
    day = mix(day, vec3(.006, .022, .055) + day * .35, ocean * .75);
    float amb = smoothstep(-.12, .3, nd);
    vec3 skyAmb = vec3(.035, .06, .11) * amb;
    vec3 lit = day * (T * max(nd, 0.) * .92 + skyAmb);
    // sun glint on water, roughened by waves
    vec3 hv = normalize(uSun - d); float nh = max(dot(n, hv), 0.);
    float rough = .16 + .05 * dn, a2 = rough*rough*rough*rough;
    float D = a2 / (PI * pow(nh*nh*(a2-1.)+1., 2.));
    float F = .02 + .98 * pow(1. - max(dot(hv, uSun), 0.), 5.);
    lit += ocean * T * max(nd, 0.) * D * F * .9;
    // clouds with procedural break-up so they hold up from 417 km
    vec3 cg = g; vec2 cuv = vec2(uv0.x + CLOUD_SHIFT + uTime * 2e-7, uv0.y); if (fine > 0.) cuv += (vec2(fbm(cg * 330.), fbm(cg * 330. + 17.)) - .47) * vec2(.0011, .0022) * fine;
    float c = textureGrad(tCloud, cuv, dx, dy).r;
    float det = 0.;
    if (fine > 0.) { float f1 = fbm(cg * 260. + 3.), f2 = fbm(cg * 1500.); det = (f1 * .65 + f2 * .35 - .47) * 1.5; }
    float cc = clamp(c * (1. + det * 1.1 * fine) + det * .28 * fine * smoothstep(.03, .3, c), 0., 1.);
    cc = smoothstep(.06, .82, cc);
    // cheap self-shadow: compare density toward the Sun
    vec3 sg = uEcef * normalize(n + (uSun - n * nd) * .0016); float cs = textureGrad(tCloud, uvOf(sg) + vec2(CLOUD_SHIFT, 0.), dx, dy).r;
    float shade = clamp(1. - (cs - c) * 1.6, .55, 1.15) * (.88 + .3 * det * fine);
    lit *= 1. - .45 * smoothstep(.15, .7, cs) * amb;
    vec3 cloudCol = (T * (max(nd, 0.) * .92 + .03) * shade + vec3(.05, .07, .1) * amb) * .82;
    // city lights
    float ngt = textureGrad(tNight, uv, dx, dy).r; float dark = smoothstep(.06, -.12, nd);
    lit += pow(ngt, 1.5) * vec3(1., .62, .28) * dark * .55 * smoothstep(.2, .75, dn) * 1.6;
    col = mix(lit, cloudCol + pow(ngt, 1.5) * vec3(.5, .3, .15) * dark * .2, cc);
  } else {
    // stars, fixed in inertial space
    vec3 s = uEci * d; vec3 q = s * 190., id = floor(q); float h0 = hash(id + 11.);
    if (h0 > .9925) { vec3 ctr = id + .5 + .3 * (vec3(hash(id+1.), hash(id+2.), hash(id+3.)) - .5);
      float dd = length(q - ctr * 1.) ; float m = pow(hash(id + 5.), 7.);
      float w = max(fwidth(q.x) + fwidth(q.y) + fwidth(q.z), .07) * .45;
      col += smoothstep(w * 1.5, 0., dd - .02) * (.05 + 1.5 * m) * mix(vec3(1., .82, .66), vec3(.72, .84, 1.), hash(id + 9.)); }
    float band = exp(-pow(dot(s, normalize(vec3(-.8677, -.1981, .4560))) / .17, 2.));
    col += band * (.004 + .016 * pow(fbm(s * 7.), 2.)) * vec3(.85, .88, 1.) * (.6 + .8 * fbm(s * 38.));
    float cs = dot(d, uSun);
    if (cs > .999) { vec3 p = o; float sa = smoothstep(.999988, .999992, cs); col += sa * 260.; }
    col += (pow(max(cs, 0.), 3000.) * 3. + pow(max(cs, 0.), 260.) * .12) * vec3(1., .96, .9);
  }
  // --- atmosphere, single scattering
  if (top > 0. && b < 0.) {
    float sq = sqrt(top), t0 = -b - sq, t1 = hit ? tHit : -b + sq;
    float st = (t1 - t0) / float(uSteps); vec3 sumR = vec3(0.), sumM = vec3(0.); float odR = 0., odM = 0.;
    float mu = dot(d, uSun), pR = .0596831 * (1. + mu*mu), gg = .76, pM = .1193662 * ((1.-gg*gg)*(1.+mu*mu)) / ((2.+gg*gg) * pow(1.+gg*gg-2.*gg*mu, 1.5));
    for (int i = 0; i < uSteps; i++) {
      vec3 p = o + d * (t0 + st * (float(i) + .5)); float h = length(p) - 1.;
      float r = exp(-h / HR) * st, m = exp(-h / HM) * st; odR += r; odM += m;
      vec3 att = exp(-(BR * odR + BM * 1.1 * odM)) * sunTrans(p); sumR += r * att; sumM += m * att;
    }
    vec3 ext = exp(-(BR * odR + BM * 1.1 * odM));
    col = col * ext + (sumR * BR * pR * 1.25 + sumM * BM * pM) * 4.2;
    // airglow: thin green line about 95 km up, visible on the night side
    if (!hit) { float hh = sqrt(max(o.y*o.y - b*b, 0.)) - 1.; float ng = smoothstep(.05, -.25, dot(normalize(o - d*b), uSun));
      col += vec3(.18, .42, .14) * exp(-pow((hh - .0141) / .0011, 2.)) * .05 * ng; }
  }
  outColor = vec4(col * uExposure, 1.);
}`;

// The same Earth for drawing straight to the screen: exposure, tone curve and gamma happen here instead of in a later pass
export const toScreen = shader => shader.replace('outColor = vec4(col * uExposure, 1.);', 'vec3 c1 = col * uExposure * .6; c1 = (c1 * (2.51 * c1 + .03)) / (c1 * (2.43 * c1 + .59) + .14); outColor = vec4(pow(clamp(c1, 0., 1.), vec3(1. / 2.2)), 1.);');

export function createEarth(lite) {
  const u = {
    uEcef: { value: new THREE.Matrix3() }, uEci: { value: new THREE.Matrix3() }, uSun: { value: new THREE.Vector3(0, 1, 0) },
    uTime: { value: 0 }, uExposure: { value: 1 }, uSteps: { value: lite ? 8 : 16 },
    tDay: { value: null }, tNight: { value: null }, tCloud: { value: null }, tOcean: { value: null }, uInvVP: { value: new THREE.Matrix4() },
  };
  const mat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: `out vec3 vDir; uniform mat4 uInvVP; void main(){ vec4 p = uInvVP * vec4(position.xy, 1., 1.); vDir = p.xyz / p.w; gl_Position = vec4(position.xy, 1., 1.); }`,
    fragmentShader: frag,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false; quad.renderOrder = -1000;
  const v = new THREE.Matrix4();
  quad.onBeforeRender = (r, s, cam) => {
    v.copy(cam.matrixWorldInverse).setPosition(0, 0, 0);
    u.uInvVP.value.multiplyMatrices(cam.projectionMatrix, v).invert();
    mat.uniformsNeedUpdate = true;
  };
  return { quad, u };
}

const D2R = Math.PI / 180, INC = 51.64 * D2R, PERIOD = 92.9 * 60;
// Simulated orbit: real inclination, period, Earth rotation and Sun position for the date;
// the node is chosen so the session opens over the eastern Mediterranean.
export class Orbit {
  constructor() {
    const now = new Date(); this.epoch = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 7, 40);
    this.t = 0; const lat = 31 * D2R, lon = 27 * D2R;
    this.u0 = Math.asin(Math.sin(lat) / Math.sin(INC));
    this.raan = lon + this.gmst(0) - Math.atan2(Math.cos(INC) * Math.sin(this.u0), Math.cos(this.u0));
    this.r = new THREE.Vector3(); this.f = new THREE.Vector3(); this.h = new THREE.Vector3(); this.sunEci = new THREE.Vector3(); this.sun = new THREE.Vector3();
    this.eci = new THREE.Matrix3(); this.ecef = new THREE.Matrix3(); this.update(0);
  }
  days(t) { return (this.epoch / 1000 + t) / 86400 - 10957.5; }            // since J2000
  gmst(t) { return ((280.46061837 + 360.98564736629 * this.days(t)) % 360) * D2R; }
  sub(t) { const u = this.u0 + t / PERIOD * 2 * Math.PI, lat = Math.asin(Math.sin(INC) * Math.sin(u));
    let lon = this.raan + Math.atan2(Math.cos(INC) * Math.sin(u), Math.cos(u)) - this.gmst(t);
    lon = ((lon + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return [lat / D2R, lon / D2R]; }
  update(dt) {
    this.t += dt; const t = this.t, u = this.u0 + t / PERIOD * 2 * Math.PI, O = this.raan, co = Math.cos(O), so = Math.sin(O), ci = Math.cos(INC), si = Math.sin(INC), cu = Math.cos(u), su = Math.sin(u);
    this.r.set(co * cu - so * su * ci, so * cu + co * su * ci, su * si);
    this.f.set(-co * su - so * cu * ci, -so * su + co * cu * ci, cu * si); this.h.crossVectors(this.r, this.f);
    const d = this.days(t), g = (357.529 + .98560028 * d) * D2R, L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * D2R, e = 23.439 * D2R;
    const s = this.sunEci.set(Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L));
    this.sun.set(-s.dot(this.f), s.dot(this.r), s.dot(this.h)).normalize();
    const { r, f, h } = this; this.eci.set(-f.x, r.x, h.x, -f.y, r.y, h.y, -f.z, r.z, h.z);
    const G = this.gmst(t), c = Math.cos(G), q = Math.sin(G); this.ecef.set(c, q, 0, -q, c, 0, 0, 0, 1).multiply(this.eci);
    // Sunlight reaching the station: horizon dips 20.2 degrees at this altitude
    const el = Math.asin(this.sun.y) / D2R, dip = -Math.acos(1 / (1 + H)) / D2R; this.light = THREE.MathUtils.smoothstep(el, dip - .25, dip + 1.6);
    this.warm = 1 - THREE.MathUtils.smoothstep(el, dip, dip + 3.2); this.ground = THREE.MathUtils.smoothstep(this.sun.y, -.25, .35);
  }
  // Follow the real station: put the orbit where it is at this moment, moving the way it is moving
  sync(ms, lat, lon, north) {
    this.epoch = ms; this.t = 0; const u = Math.asin(Math.max(-1, Math.min(1, Math.sin(lat * D2R) / Math.sin(INC)))); this.u0 = north ? u : Math.PI - u;
    this.raan = lon * D2R + this.gmst(0) - Math.atan2(Math.cos(INC) * Math.sin(this.u0), Math.cos(this.u0)); this.update(0);
  }
  save() { const { epoch, t, u0, raan } = this; return { epoch, t, u0, raan }; }
  restore(o) { Object.assign(this, o); this.update(0); }
  get phase() { return ((this.t / PERIOD) % 1 + 1) % 1; }
  set phase(p) { this.t = (Math.floor(this.t / PERIOD) + p) * PERIOD; this.update(0); }
}
export { PERIOD };
