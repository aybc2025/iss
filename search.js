// Search over everything in the app: parts, rooms inside, systems, assembly events, crew and places.
// Both languages are always searched, so "cupola" works in Hebrew and "קופולה" works in English.
import { AGENCY, MODULES, GROUPS, SYSTEMS, TIMELINE, CREW } from './data.js';
import { STOPS, POINTS } from './inside-data.js';
import { PLACES } from './places.js';

// Other words people use for a part. They are matched but never shown.
const ALSO = {
  zarya: 'FGB functional cargo block', unity: 'node 1 kitchen galley dining food eat table מטבח אוכל לאכול שולחן', zvezda: 'service module DOS kitchen toilet sleep bedroom מטבח שירותים לישון חדר שינה',
  z1: 'gyroscope CMG gyro', destiny: 'us lab laboratory science experiments מעבדה ניסויים', quest: 'spacewalk EVA space suit יציאה לחלל הליכת חלל חליפה', poisk: 'MRM-2 mini research module spacewalk EVA יציאה לחלל הליכת חלל חליפה', rassvet: 'MRM-1 mini research module',
  nauka: 'MLM lab laboratory toilet sleep bedroom ERA שירותים לישון חדר שינה', prichal: 'node UM', harmony: 'node 2 bedroom bed sleep cabin לישון חדר שינה מיטה', columbus: 'lab laboratory science experiments ESA מעבדה ניסויים', kibo: 'JEM lab laboratory science experiments window מעבדה ניסויים חלון',
  kibops: 'JLP ELM storage', kiboef: 'JEM-EF experiments porch', jemrms: 'robot arm JEMRMS רובוט', tranquility: 'node 3 gym exercise workout treadmill toilet bathroom water oxygen life support כושר אימון הליכון שירותים מים חמצן', cupola: 'window view dome observatory חלון נוף כיפה תצפית',
  leonardo: 'PMM storage closet', beam: 'Bigelow expandable inflatable', bishop: 'Nanoracks airlock', pma: 'pressurized mating adapter', ida: 'docking adapter dock port', s1p1: 'cooling ammonia', radiators: 'cooling heat ammonia panels קירור', outer: 'P3 P4 P5 P6 S3 S4 S5 S6',
  batteries: 'battery lithium power electricity סוללה', saw: 'solar panels sun power electricity פאנלים סולאריים לוחות שמש', irosa: 'solar panels sun power electricity פאנלים סולאריים לוחות שמש', canadarm2: 'SSRMS robotic arm robot crane זרוע רובוטית מנוף', dextre: 'SPDM robotic arm hands זרוע רובוטית', mbs: 'mobile base system rail cart train',
  elc: 'ExPRESS logistics carrier spare', esp: 'external stowage platform spare', ams: 'alpha magnetic spectrometer antimatter dark matter particle אנטי חומר אפל חלקיקים', crew13: 'SpaceX capsule spaceship rocket חללית', cygnus: 'Northrop Grumman spaceship', soyuz: 'capsule spaceship rocket', progress95: 'spaceship resupply', progress96: 'spaceship resupply', progress97: 'spaceship resupply',
};
const TOPICS = [['Sleep', 'שינה'], ['Kitchen', 'מטבח'], ['Toilet', 'שירותים'], ['Gym', 'כושר'], ['Window', 'חלון'], ['Robotic arm', 'זרוע רובוטית'], ['Solar panels', 'פאנלים סולאריים'], ['Spacewalk', 'יציאה לחלל']];
const T = {
  label: ['Search the station', 'חיפוש בתחנה'], hint: ['Part, room, person or city', 'חלק, חדר, אדם או עיר'], try: ['Try one of these', 'אפשר לנסות'], results: ['Results', 'תוצאות'], one: ['1 result', 'תוצאה אחת'], many: ['results', 'תוצאות'],
  none: ['Nothing matches that. Try a shorter or different word.', 'לא נמצאו תוצאות. נסו מילה קצרה יותר או מילה אחרת.'], near: ['No exact match. These are the closest names.', 'אין התאמה מדויקת. אלה השמות הקרובים ביותר.'], all: ['Show all', 'הצגת הכול'],
};
const KINDS = { part: [['Parts', 'חלקים'], 8], room: [['Inside the station', 'בתוך התחנה'], 5], system: [['Systems', 'מערכות'], 5], event: [['Assembly', 'בנייה'], 5], crew: [['Crew', 'צוות'], 7], place: [['See it from', 'לראות אותה מ…'], 5] };
// Words that say nothing about what is wanted, unless they are all there is
const FILLER = new Set(['the', 'a', 'of', 'in', 'on', 'is', 'where', 'what', 'module', 'modules', 'iss', 'station', 'איפה', 'מה', 'של', 'את', 'מודול', 'המודול', 'תחנה', 'התחנה'].map(w => fold(w).s));

// ---------- Matching ----------
// Lower case, no accents or vowel points, no quote marks, final Hebrew letters as regular ones. at[] leads back to the original letters.
function fold(text) {
  let s = ''; const at = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i].normalize('NFD').replace(/[\u0300-\u036f\u0591-\u05bd\u05bf-\u05c7]/g, '').toLowerCase(); if (/['"’‘“”׳״]/.test(c)) continue;
    c = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }[c] || c; if (!/[\p{L}\p{N}]/u.test(c)) { if (!c) continue; c = ' '; } for (const k of c) { s += k; at.push(i); }
  }
  return { s, at };
}
const wordsOf = s => s.split(' ').filter(Boolean);
const stem = w => (/^[a-z]/.test(w) ? (w.length > 5 && w.match(/^(.+)ies$/)?.[1]) || (w.length > 6 && w.match(/^(.+)ing$/)?.[1]) || (w.length > 3 && w.match(/^(.*[^s])s$/)?.[1]) : (w.length > 4 && w.match(/^(.+)(ות|ימ)$/)?.[1]) || (w.length > 3 && w[0] === 'ה' && w.slice(1))) || null;
// Where a word begins in the text: [position, how good]. Hebrew words may carry one or two joined letters (ה, ו, ב, ל, כ, מ, ש).
function find(s, w) {
  let best = null;
  for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) {
    let j = i; while (j > 0 && s[j - 1] !== ' ') j--; const lead = s.slice(j, i), whole = i + w.length === s.length || s[i + w.length] === ' ';
    const q = !lead ? (whole ? 1 : .85) : w.length > 2 && /^[והבלכמש]{1,2}$/.test(lead) ? (whole ? .9 : .75) : 0; if (q > (best?.[1] || 0)) best = [i, q];
  }
  return best;
}
const hit = (s, w) => { const a = find(s, w), r = !a && stem(w), b = r && find(s, r); return a ? a[1] : b ? b[1] * .8 : 0; };
function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 99; let p2 = [], p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) { r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1); } p2 = p; p = r; }
  return p[b.length];
}

// ---------- What can be found ----------
// name, sub and text are [English, Hebrew] pairs. mod is the part to light up. to is the address to open.
const ITEMS = [], add = (kind, name, sub, text, extra) => ITEMS.push({ kind, name, sub, text, i: ITEMS.length, ...extra, f: { name: name.map(x => fold(x).s), sub: sub.map(x => fold(x).s), also: fold(extra.also || '').s, text: text.flat().map(x => fold(x).s) } });
const near = p => POINTS[p].in.reduce((a, b) => { const d = s => Math.hypot(...STOPS[s].at.map((v, i) => v - POINTS[p].at[i])); return d(b) < d(a) ? b : a; });
for (const id of GROUPS.flatMap(g => g.ids)) { const m = MODULES[id]; add('part', m.n, m.role, [m.lead, ...m.body, ...m.facts.map(f => [f[0], f[1]])], { to: id, mod: id, also: `${ALSO[id] || ''} ${AGENCY[m.ag].join(' ')} ${m.veh || ''} ${(m.launch || m.docked || '').slice(0, 4)}` }); }
for (const id in STOPS) add('room', STOPS[id].t, MODULES[STOPS[id].mod].n, [STOPS[id].x], { to: 'inside-' + id, mod: STOPS[id].mod });
for (const p in POINTS) { const s = near(p); add('room', POINTS[p].t, MODULES[STOPS[s].mod].n, [POINTS[p].x], { to: `inside-${s}/${p}`, mod: STOPS[s].mod }); }
for (const s of SYSTEMS) add('system', s.n, s.t, [], { to: 'system-' + s.id, system: s });
TIMELINE.forEach(([d, id, x], i) => add('event', x, ['', ''], [], { to: 'history', event: i, date: d, mod: id, also: d.slice(0, 4) }));
for (const [n, a] of CREW) add('crew', n, AGENCY[a], [], { to: 'crew', also: 'astronaut cosmonaut crew people אסטרונאוט קוסמונאוט צוות אנשים' });
for (const g of PLACES) for (const p of g.list) add('place', [p[1], p[2]], g.n, [], { to: 'orbit', place: p[0] });

function score(it, words) {
  let sum = 0;
  for (const w of words) { const top = (list, k) => Math.max(0, ...list.map(s => hit(s, w))) * k, v = Math.max(top(it.f.name, 100), top([it.f.also], 60), top(it.f.sub, it.kind === 'system' ? 15 : 50), top(it.f.text, 15)); if (!v) return 0; sum += v; }
  return sum / words.length;
}
export function search(query, kinds) {
  const all = wordsOf(fold(query).s), kept = all.filter(w => !FILLER.has(w)), words = kept.length ? kept : all; if (!words.length) return { words, list: [], near: false };
  const pool = kinds ? ITEMS.filter(i => kinds.includes(i.kind)) : ITEMS, joined = words.join(''), rank = f => pool.map(it => [f(it), it]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0] || a[1].i - b[1].i).map(([s, it]) => ({ ...it, score: s }));
  // "node2" and "canadarm 2" are the same thing written with and without a space
  let list = rank(it => Math.max(score(it, words), joined.length > 2 && /\d/.test(joined) && [...it.f.name, ...it.f.sub].some(s => s.replaceAll(' ', '').startsWith(joined)) ? 95 : 0)); if (list.length) return { words, list, near: false };
  // Nothing fits, so allow for a spelling mistake in a name
  list = rank(it => { let sum = 0; for (const w of words) { const max = w.length > 6 ? 2 : w.length > 3 ? 1 : 0, d = Math.min(...it.f.name.flatMap(wordsOf).map(n => Math.min(distance(w, n, max), w.length > 4 ? distance(w, n.slice(0, w.length), max) : 99))); if (d > max) return 0; sum += 10 - d; } return sum; });
  return { words, list, near: list.length > 0 };
}
export const searchParts = q => search(q, ['part']).list.map(i => i.mod);

// ---------- What you see ----------
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function mark(text, words) {
  const { s, at } = fold(text), on = new Set();
  for (const w of words) { const k = find(s, w) ? w : stem(w), p = k && find(s, k); if (p) for (let i = at[p[0]]; i <= at[p[0] + k.length - 1]; i++) on.add(i); }
  let out = '', open = false; for (let i = 0; i < text.length; i++) { if (on.has(i) !== open) { open = !open; out += open ? '<mark>' : '</mark>'; } out += esc(text[i]); } return out + (open ? '</mark>' : '');
}
// The sentence that holds the word, when the name and the short description do not
const sentence = (text, words) => text.split(/(?<=[.?!])\s+/).find(x => words.some(w => hit(fold(x).s, w)));

export function createSearch({ t, icons, date, onOpen, onLight }) {
  let q = '', found = { words: [], list: [] }, shown = [], active = -1, wide = new Set(), input = null, box = null;
  const lang = () => t([0, 1]);
  function sub(it) {
    const l = lang(), w = found.words, own = s => w.some(x => hit(fold(s).s, x)), name = t(it.name), role = it.kind === 'event' ? date(it.date) : t(it.sub), other = it.name[1 - l];
    if (it.kind !== 'event' && it.kind !== 'system' && !own(name) && own(other)) return `<bdi>${mark(other, w)}</bdi>, ${esc(role)}`;
    if (own(name) || it.kind === 'event') return esc(it.kind === 'system' ? role.split(/(?<=\.)\s/)[0] : role);
    if (it.kind === 'system') return mark(sentence(role, w) || role.split(/(?<=\.)\s/)[0], w); if (own(role)) return mark(role, w);
    const s = it.text.map(p => sentence(p[l], w)).find(Boolean); return s ? `${it.kind === 'room' ? esc(role) + ': ' : ''}${mark(s, w)}` : esc(role);
  }
  function list() {
    shown = []; if (!found.words.length) return `<h3 class="group">${t(T.try)}</h3><div class="chips">${TOPICS.map((x, i) => `<button type="button" data-topic="${i}">${t(x)}</button>`).join('')}</div>`;
    if (!found.list.length) return `<p class="empty">${t(T.none)}</p>`;
    // A part that really fits comes before everything else, then whichever group has the best match
    const kinds = [...new Set([...(found.list.some(i => i.kind === 'part' && i.score >= 45) ? ['part'] : []), ...found.list.map(i => i.kind)])], n = found.list.length;
    return `<p class="note count">${found.near ? t(T.near) : n === 1 ? t(T.one) : `${n} ${t(T.many)}`}</p><div id="found" role="listbox" aria-label="${t(T.results)}">${kinds.map(k => {
      const [title, max] = KINDS[k], all = found.list.filter(i => i.kind === k), part = wide.has(k) || all.length <= max + 1 ? all : all.slice(0, max);
      return `<div role="group" aria-label="${t(title)}"><h3 class="group" aria-hidden="true">${t(title)}</h3>${part.map(it => `<button class="hit" type="button" role="option" tabindex="-1" id="hit${shown.push(it) - 1}" data-hit="${shown.length - 1}" aria-selected="false"><b>${mark(t(it.name), found.words)}</b><span>${sub(it)}</span></button>`).join('')}${part.length < all.length ? `<button class="more" type="button" data-more="${k}">${t(T.all)} <bdi>(${all.length})</bdi></button>` : ''}</div>`;
    }).join('')}</div>`;
  }
  // Light up what was found. Weak matches, a word somewhere in the text, only count when there is nothing better.
  const lit = () => { const p = found.list.filter(i => i.kind === 'part'), good = p.filter(i => i.score >= 35); return (good.length ? good : p).map(i => i.mod); };
  function choose(i, scroll) {
    active = i; box.querySelectorAll('.hit').forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); const b = box.querySelector('#hit' + i);
    if (b) input.setAttribute('aria-activedescendant', b.id); else input.removeAttribute('aria-activedescendant'); input.setAttribute('aria-expanded', String(shown.length > 0)); if (scroll) b?.scrollIntoView({ block: 'nearest' }); api.light();
  }
  function paint() { box.innerHTML = list(); choose(shown.length ? 0 : -1); }
  function set(v) { q = v; wide.clear(); found = search(q); box.parentNode.scrollTop = 0; paint(); }
  const open = i => { const it = shown[i]; if (it) { input.blur(); onOpen(it); } };
  const api = {
    get parts() { return found.list.filter(i => i.kind === 'part').map(i => i.mod); }, get lit() { return lit(); },
    head: () => `<label class="find">${icons.search}<input id="findQ" type="search" enterkeyhint="search" role="combobox" aria-expanded="false" aria-controls="found" aria-autocomplete="list" aria-label="${t(T.label)}" placeholder="${t(T.hint)}" value="${esc(q)}" autocomplete="off" autocapitalize="off" spellcheck="false"></label>`,
    body: () => '<div id="hits" aria-live="off"></div>', label: () => t(T.label),
    // Called after the panel is drawn
    mount(root) {
      input = root.querySelector('#findQ'); box = root.querySelector('#hits'); paint();
      input.addEventListener('input', () => set(input.value));
      input.addEventListener('keydown', e => {
        if (e.isComposing) return; const n = shown.length, step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
        if (step && n) { e.preventDefault(); choose((active + step + n) % n, true); } else if (e.key === 'Enter') { e.preventDefault(); open(active); } else if (e.key === 'Escape') { e.preventDefault(); if (q) { input.value = ''; set(''); } else onOpen(null); }
      });
      box.addEventListener('click', e => {
        const d = e.target.closest('button')?.dataset; if (!d) return; if (d.hit) open(+d.hit); else if (d.topic) { input.value = t(TOPICS[+d.topic]); set(input.value); } else if (d.more) { const at = active; wide.add(d.more); box.innerHTML = list(); choose(Math.min(at, shown.length - 1)); }
      });
      box.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('.hit'); if (b && +b.dataset.hit !== active) choose(+b.dataset.hit); });
      box.parentNode.addEventListener('touchmove', () => input.blur(), { passive: true });   // the keyboard gets out of the way of the list
    },
    focus() { input?.focus({ preventScroll: true }); input?.select(); },
    light() { const it = shown[active]; onLight(it?.system ? [{ mods: it.system.mods, color: it.system.c }] : found.words.length ? [{ mods: lit(), color: '#ff5a2b' }] : null, it?.mod || null); },
  };
  return api;
}
