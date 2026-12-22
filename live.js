// The station's real position, and the passes that can be seen from a place on the ground.
// Orbit data comes from CelesTrak, with wheretheiss.at as a backup, and is propagated here with SGP4.
import { json2satrec, twoline2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles } from './lib/satellite.es.js';

const KEY = 'iss-elements', HOUR = 3600e3, DAY = 24 * HOUR, RAD = Math.PI / 180, R_EARTH = 6371;
const FRESH = 6 * HOUR;          // CelesTrak updates every 2 hours and asks not to be polled more often
const RETRY = 60e3;              // after a failed attempt, wait a little before asking again
export const MAX_AGE = 14 * DAY; // older orbit data than this is too far off to be useful

const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
const write = v => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } };
let held = read(), failedAt = 0, pending = null;

async function get(url) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 9000);
  try { const r = await fetch(url, { signal: stop.signal, credentials: 'omit', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error(r.status); return await r.text(); } finally { clearTimeout(timer); }
}
const SOURCES = [
  async () => { const [head, row] = (await get('https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=csv')).trim().split(/\r?\n/).map(l => l.split(',')); return { omm: Object.fromEntries(head.map((k, i) => [k, row[i]])) }; },
  async () => { const j = JSON.parse(await get('https://api.wheretheiss.at/v1/satellites/25544/tles')); return { tle: [String(j.line1), String(j.line2)] }; },
];
function parse(data) {
  const rec = data.omm ? json2satrec(data.omm) : twoline2satrec(...data.tle), epoch = (rec.jdsatepoch - 2440587.5) * DAY, inc = rec.inclo / RAD;
  if (rec.error || !Number.isFinite(epoch) || +rec.satnum !== 25544 || Math.abs(inc - 51.64) > 1) throw new Error('unexpected orbit data');
  return { rec, epoch };
}
const usable = () => { try { const e = held && parse(held.data); return e && Math.abs(Date.now() - e.epoch) < MAX_AGE ? e : null; } catch { return null; } };

// Resolves to { rec, epoch } or null when nothing recent enough is available
export function getElements() {
  if (held && Date.now() - held.at < FRESH && usable()) return Promise.resolve(usable());
  if (Date.now() - failedAt < RETRY) return Promise.resolve(usable());
  return pending ||= (async () => {
    for (const source of SOURCES) try { const data = await source(); parse(data); held = { at: Date.now(), data }; write(held); failedAt = 0; return usable(); } catch { /* try the next one */ }
    failedAt = Date.now(); return usable();
  })().finally(() => { pending = null; });
}

export function sunDirection(ms) {                      // unit vector in the same inertial frame as the orbit
  const d = ms / DAY - 10957.5, g = (357.529 + .98560028 * d) * RAD, L = (280.459 + .98564736 * d + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - 4e-7 * d) * RAD;
  return [Math.cos(L), Math.cos(e) * Math.sin(L), Math.sin(e) * Math.sin(L)];
}
const lit = (p, s) => { const along = p.x * s[0] + p.y * s[1] + p.z * s[2]; return along > 0 || p.x * p.x + p.y * p.y + p.z * p.z - along * along > R_EARTH * R_EARTH; };

export function where(rec, ms) {
  const when = new Date(ms), { position: p, velocity: v } = propagate(rec, when); if (!p) return null;
  const g = eciToGeodetic(p, gstime(when));
  return { lat: g.latitude / RAD, lon: ((g.longitude / RAD + 540) % 360) - 180, alt: g.height, kmh: Math.hypot(v.x, v.y, v.z) * 3600, north: v.z > 0, geocentric: Math.asin(p.z / Math.hypot(p.x, p.y, p.z)) / RAD };
}

// A pass counts while the station is at least 10 degrees up and in sunlight, and the ground is dark.
export function passes(rec, place, from, days) {
  const at = { latitude: place.lat * RAD, longitude: place.lon * RAD, height: 0 }, up = [Math.cos(at.latitude), 0, Math.sin(at.latitude)], out = [];
  const look = ms => {
    const when = new Date(ms), p = propagate(rec, when).position; if (!p) return null; const g = gstime(when), a = ecfToLookAngles(at, eciToEcf(p, g)), el = a.elevation / RAD;
    if (el < 0) return { ms, el };
    const s = sunDirection(ms), th = g + at.longitude, sunUp = up[0] * (s[0] * Math.cos(th) + s[1] * Math.sin(th)) + up[2] * s[2];
    return { ms, el, az: ((a.azimuth / RAD) % 360 + 360) % 360, seen: el >= 10 && sunUp < Math.sin(-6 * RAD) && lit(p, s) };
  };
  const end = from + days * DAY; let t = from;
  while (t < end) {
    const now = look(t); if (!now) break;
    if (now.el < 0) { t += 60e3; continue; }
    let run = [], u = Math.max(from, t - 60e3), k;       // the station is up: go through this pass in fine steps
    const close = () => { if (run.length > 12) { const top = run.reduce((a, b) => (b.el > a.el ? b : a)); out.push({ start: run[0], top, end: run[run.length - 1], path: run.filter((_, i) => i % 4 === 0 || i === run.length - 1), minutes: (run[run.length - 1].ms - run[0].ms) / 60e3 }); } run = []; };
    do { k = look(u); if (!k) break; if (k.seen) run.push(k); else close(); u += 5e3; } while (k.el >= 0 || u <= t);
    close(); t = u + 60e3;
  }
  return out;
}

// The best few passes, in date order
export function bestPasses(list, count = 5) {
  const good = list.filter(p => p.top.el >= 25), pool = good.length ? good : list, score = p => p.top.el + p.minutes * 4;
  return { good: good.length > 0, best: pool.length ? pool.reduce((a, b) => (score(b) > score(a) ? b : a)) : null, list: [...pool].sort((a, b) => score(b) - score(a)).slice(0, good.length ? count : 2).sort((a, b) => a.start.ms - b.start.ms) };
}
