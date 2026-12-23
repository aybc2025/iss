import { AGENCY, MODULES, GROUPS, SYSTEMS, TIMELINE, CREW, TOUR, SOURCES } from './data.js';
import { PLACES, placeById } from './places.js';
import { getElements, where, passes, bestPasses } from './live.js';
import { createInsideUi, firstStop, isStop, stopFor } from './inside-ui.js';
import { createSearch, searchParts } from './search.js';

const $ = id => document.getElementById(id), body = document.body, html = document.documentElement;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private window */ } } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, small = matchMedia('(max-width: 900px)');
let lang = html.lang === 'he' ? 1 : 0;
const t = v => (Array.isArray(v) ? v[lang] : v);
const num = (n, d = 0) => new Intl.NumberFormat('en-US', { maximumFractionDigits: d }).format(n);
const date = (iso, o = { day: 'numeric', month: 'long', year: 'numeric' }) => new Intl.DateTimeFormat(lang ? 'he-IL' : 'en-GB', { ...o, timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
const decimal = iso => { const d = new Date(iso + 'T12:00:00Z'), y = d.getUTCFullYear(); return y + (d - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)); };
const heVehicle = [['Space Shuttle', 'מעבורת החלל'], ['Falcon 9', 'פלקון 9'], ['Proton', 'פרוטון'], ['Soyuz', 'סויוז'], ['HTV cargo ships', 'חלליות מטען HTV']];
const vehicle = v => (lang ? heVehicle.reduce((s, [a, b]) => s.replace(a, b), v) : v);

const T = {
  brand: ['International Space Station', 'תחנת החלל הבינלאומית'], other: ['עברית', 'English'], otherLabel: ['החלפה לעברית', 'Switch to English'],
  heroText: ['Drag to turn it, scroll to move closer, and click any part to find out what it does.', 'גררו כדי לסובב, גללו כדי להתקרב, ולחצו על כל חלק כדי לגלות מה הוא עושה.'],
  heroTouch: ['Drag to turn it, pinch to move closer, and tap any part to find out what it does.', 'גררו כדי לסובב, צבטו כדי להתקרב, והקישו על כל חלק כדי לגלות מה הוא עושה.'],
  tour: ['Take the tour', 'לסיור מודרך'], allParts: ['See all parts', 'לכל החלקים'],
  parts: ['Parts', 'חלקים'], systems: ['Systems', 'מערכות'], history: ['Assembly', 'בנייה'], crew: ['Crew', 'צוות'], data: ['Data', 'נתונים'], orbit: ['Tracker', 'מעקב'], inside: ['Inside', 'בפנים'], goInside: ['Go inside', 'כניסה לתחנה'], seeInside: ['Look inside', 'מבט מבפנים'],
  partsT: ['Every part', 'כל החלקים'], systemsT: ['How it works', 'איך זה עובד'], historyT: ['How it was built', 'איך זה נבנה'], crewT: ['Who is on board', 'מי בתחנה'], dataT: ['The station in numbers', 'התחנה במספרים'], orbitT: ['Where it is now', 'איפה היא עכשיו'],
  close: ['Close', 'סגירה'], bigger: ['Change panel height', 'שינוי גובה החלונית'], prev: ['Previous part', 'החלק הקודם'], next: ['Next part', 'החלק הבא'],
  explode: ['Pull apart', 'פירוק'], labels: ['Labels', 'תוויות'], reset: ['Reset view', 'איפוס תצוגה'], hide: ['Hide controls', 'הסתרת הפקדים'], show: ['Show controls', 'הצגת הפקדים'], view: ['View options', 'אפשרויות תצוגה'],
  lOrbit: ['Natural', 'טבעית'], lDay: ['Day', 'יום'], lSunset: ['Sunset', 'שקיעה'], lNight: ['Night', 'לילה'], lightLabel: ['Light', 'תאורה'],
  alone: ['Show alone', 'הצגה לבד'], back: ['Show whole station', 'הצגת התחנה'], frame: ['Bring into view', 'מיקוד'],
  owner: ['Built for', 'סוכנות'], launched: ['Launched', 'שוגר'], firstLaunched: ['First launched', 'שיגור ראשון'], docked: ['Docked', 'עגינה'], at: ['Attached to', 'מחוברת אל'], on: ['Launch vehicle', 'רכב השיגור'], length: ['Length', 'אורך'], width: ['Diameter', 'קוטר'], widthW: ['Width', 'רוחב'], mass: ['Mass', 'מסה'], massL: ['Mass at launch', 'מסה בשיגור'], volume: ['Pressurised volume', 'נפח בלחץ אוויר'],
  m: ['m', 'מ׳'], kg: ['kg', 'ק״ג'], m3: ['m³', 'מ״ק'], km: ['km', 'ק״מ'],
  toScale: ['To scale, beside a person 1.75 m tall', 'בקנה מידה, לצד אדם בגובה 1.75 מ׳'],
  search: ['Search parts', 'חיפוש חלקים'], none: ['No part matches that name.', 'לא נמצא חלק בשם הזה.'],
  find: ['Search', 'חיפוש'], searchT: ['Search results', 'תוצאות החיפוש'],
  sysLead: ['Choose a system to light up the parts that do the work.', 'בחרו מערכת כדי להאיר את החלקים שמפעילים אותה.'],
  play: ['Play', 'הפעלה'], pause: ['Pause', 'עצירה'], yearLabel: ['Year', 'שנה'],
  crewLead: ['Expedition 75 has seven people from three space agencies. It began on 26 July 2026.', 'במשלחת 75 שבעה אנשים משלוש סוכנויות חלל. היא התחילה ב־26 ביולי 2026.'], commander: ['Commander', 'מפקד/ת'], crewDay: ['A day on board', 'יום בתחנה'],
  crewDayText: ['The crew live by Greenwich time, because sunrise comes every hour and a half. They work about a normal office day on experiments and repairs, and exercise for at least two hours.', 'הצוות חי לפי שעון גריניץ׳, כי זריחה מגיעה כל שעה וחצי. הוא עובד בערך יום עבודה רגיל על ניסויים ותיקונים, ומתאמן לפחות שעתיים.'],
  crewPast: ['By February 2026, 298 people from 26 countries had visited.', 'עד פברואר 2026 ביקרו בתחנה 298 אנשים מ־26 מדינות.'], ships: ['Ships at the station', 'חלליות בתחנה'], asOf: ['Crew and ships as of 21 December 2026.', 'הצוות והחלליות נכונים ל־21 בדצמבר 2026.'],
  size: ['How big is it?', 'כמה היא גדולה?'], pitch: ['Lay a football pitch under it', 'הנחת מגרש כדורגל מתחתיה'], pitchOff: ['Remove the pitch', 'הסרת המגרש'],
  power: ['Power upgrade', 'שדרוג החשמל'], powerText: ['Eight roll-out arrays were added between June 2021 and November 2026.', 'שמונה מערכים נפרשים נוספו בין יוני 2021 לנובמבר 2026.'],
  future: ['What comes next', 'מה הלאה'],
  future1: ['The partners plan to use the station through 2030. A proposal to continue until 2032 has been discussed but is not law.', 'השותפות מתכננות להפעיל את התחנה עד סוף 2030. הוצע להמשיך עד 2032, אבל ההצעה עדיין לא חוק.'],
  future2: ['Then a tug built by SpaceX is due to steer it down in a controlled way. Most of it will burn up, and the rest should fall in a remote part of the ocean, away from shipping and people.', 'לאחר מכן גוררת שבונה ספייס אקס אמורה להוריד אותה באופן מבוקר. רובה תישרף, והשאר אמור ליפול באזור מרוחק באוקיינוס, הרחק מספינות ומאנשים.'],
  sources: ['Sources and credits', 'מקורות וקרדיטים'], credits: ['Station model: NASA IGOAL, optimised for the web. Two of the roll-out arrays and the visiting spacecraft were added to match December 2026, and the spacecraft are simplified. Rooms inside: rendered from NASA\'s interior model of 2024, so equipment may have moved since. Unity\'s wall coverings are missing from it and were filled in with plain panels. The Russian modules, docking tunnels and visiting ships are not in that model. They were rebuilt from NASA photos and are less exact. Photos of Zarya and Zvezda: NASA. Earth: NASA Visible Earth. Published figures for mass and size vary slightly between sources.', 'דגם התחנה: NASA IGOAL, בהתאמה לרשת. שניים מהמערכים הנפרשים והחלליות העוגנות נוספו כדי להתאים לדצמבר 2026, והחלליות מפושטות. החדרים מבפנים: הדמיה לפי הדגם הפנימי של נאס״א מ־2024, ולכן ייתכן שחלק מהציוד זז מאז. ציפוי הקירות של יוניטי חסר בדגם והושלם בלוחות פשוטים. המודולים הרוסיים, מנהרות העגינה והחלליות האורחות אינם בדגם. הם נבנו מחדש לפי צילומים של נאס״א, והם מדויקים פחות. הצילומים של זאריה וזבזדה: נאס״א. כדור הארץ: NASA Visible Earth. נתוני מסה וגודל שונים מעט בין מקורות.'],
  detail: ['Picture detail', 'רמת הפירוט'], hd: ['Full', 'מלאה'], lite: ['Light', 'קלה'], detailNote: ['Changing this reloads the model.', 'שינוי יטען את הדגם מחדש.'],
  lat: ['Latitude', 'קו רוחב'], lon: ['Longitude', 'קו אורך'], alt: ['Altitude', 'גובה'], speed: ['Speed', 'מהירות'], sunlit: ['In sunlight', 'באור השמש'], shadow: ['In Earth\'s shadow', 'בצל כדור הארץ'], kmh: ['km/h', 'קמ״ש'], stateL: ['Now', 'כעת'], round: ['One orbit', 'הקפה אחת'], minutes: ['min', 'דק׳'],
  time: ['Speed of time', 'מהירות הזמן'], real: ['Live', 'חי'], from: ['Look from', 'מבט מ'], vFront: ['Ahead', 'מלפנים'], vSide: ['The side', 'הצד'], vTop: ['Above', 'למעלה'], vBelow: ['Below', 'למטה'],
  orbitLead: ['The station circles Earth about 16 times a day, so its crew see a sunrise or sunset every 45 minutes or so.', 'התחנה מקיפה את כדור הארץ כ־16 פעמים ביממה, ולכן הצוות רואה זריחה או שקיעה בערך כל 45 דקות.'],
  liveNow: ['Live position', 'מיקום בזמן אמת'], liveWait: ['Getting the live position', 'מאתר את המיקום הנוכחי'], simOn: ['Simulation, not the live position', 'הדמיה, לא המיקום בזמן אמת'],
  liveOff: ['The live position is not available right now, so this is a simulation. Connect to the internet and try again.', 'המיקום בזמן אמת לא זמין כרגע, ולכן זו הדמיה. התחברו לאינטרנט ונסו שוב.'],
  see: ['See it from the ground', 'לראות אותה מהקרקע'], seeText: ['It looks like a bright star that crosses the sky in a few minutes without blinking. No telescope needed.', 'היא נראית כמו כוכב בהיר שחוצה את השמיים בכמה דקות בלי להבהב. אין צורך בטלסקופ.'],
  place: ['Your place', 'המקום שלכם'], choose: ['Choose a place', 'בחרו מקום'],
  noPasses: ['No visible passes in the next 10 days. The station will cross only in daylight, or in Earth\'s shadow. Check again in a few days.', 'אין מעברים נראים ב־10 הימים הקרובים. התחנה תעבור רק באור יום או בצל כדור הארץ. בדקו שוב בעוד כמה ימים.'],
  lowOnly: ['Only low passes in the next 10 days. Find a place with a clear horizon.', 'רק מעברים נמוכים ב־10 הימים הקרובים. חפשו מקום עם אופק פתוח.'], needLive: ['Passes appear once the live position is available.', 'המעברים יופיעו כשהמיקום בזמן אמת יהיה זמין.'],
  passNote: ['The best passes of the next 10 days, in local time there. Clouds are not included. Times can shift by a minute or more, so check again on the day.', 'המעברים הטובים ביותר ב־10 הימים הקרובים, לפי השעון המקומי שם. בלי התחשבות בעננים. השעות יכולות לזוז בדקה או יותר, אז בדקו שוב באותו יום.'],
  best: ['Best', 'הכי טוב'], great: ['Excellent', 'מצוין'], veryGood: ['Very good', 'טוב מאוד'], good: ['Good', 'טוב'], low: ['Low', 'נמוך'], sky: ['Path across the sky, looking up', 'המסלול בשמיים, במבט למעלה'],
  appears: ['Appears', 'מופיעה'], highest: ['Highest', 'בשיא'], gone: ['Disappears', 'נעלמת'], source: ['Orbit data: CelesTrak, or wheretheiss.at when it is not available. NASA can also send you alerts:', 'נתוני המסלול: CelesTrak, או wheretheiss.at כשהוא לא זמין. נאס״א יכולה גם לשלוח התראות:'],
  end: ['End tour', 'סיום'], nextS: ['Next', 'הבא'], prevS: ['Back', 'הקודם'], finish: ['Start exploring', 'להתחיל לחקור'],
  noGl: ['This page needs 3D graphics (WebGL 2), and this browser has it turned off or does not support it. Try another browser, or turn on hardware acceleration in the browser settings.', 'הדף הזה דורש גרפיקה תלת־ממדית (WebGL 2), והיא כבויה או לא נתמכת בדפדפן הזה. נסו דפדפן אחר, או הפעילו האצת חומרה בהגדרות הדפדפן.'],
  failed: ['The model did not finish loading. Check your connection and try again.', 'טעינת הדגם לא הושלמה. בדקו את החיבור ונסו שוב.'], retry: ['Try again', 'ניסיון נוסף'],
  loading: ['Loading the 3D model', 'טוען את הדגם התלת־ממדי'], preparing: ['Placing the station in orbit', 'מציב את התחנה במסלול'], mb: ['MB', 'מ״ב'], of: ['of', 'מתוך'],
};
const FIGURES = [
  [['109', 'm'], ['109', 'מ׳'], ['from end to end', 'מקצה לקצה']], [['419,725', 'kg'], ['419,725', 'ק״ג'], ['mass', 'מסה']],
  [['1,005', 'm³'], ['1,005', 'מ״ק'], ['of air-filled space', 'של נפח מלא אוויר']], [['388', 'm³'], ['388', 'מ״ק'], ['left for people to live in', 'מתוכם למחיה']],
  [['16', ''], ['16', ''], ['orbits a day', 'הקפות ביממה']], [['28,000', 'km/h'], ['28,000', 'קמ״ש'], ['speed, or 7.7 km every second', 'מהירות, 7.7 ק״מ בכל שנייה']],
  [['42', ''], ['42', ''], ['flights to assemble it', 'טיסות להרכבה']], [['15', ''], ['15', ''], ['countries that built it', 'מדינות שבנו אותה']],
  [['350,000', ''], ['350,000', ''], ['sensors watching over it', 'חיישנים שמנטרים אותה']], [['13', 'km'], ['13', 'ק״מ'], ['of electrical wire', 'של חוטי חשמל']],
];

const ico = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  parts: ico('<rect x="3" y="8" width="11" height="8" rx="2"/><path d="M14 10h3l4-2v8l-4-2h-3M8.5 8V4M8.5 20v-4"/>'), systems: ico('<path d="M13 2 5 13h6l-1 9 8-12h-6z"/>'), history: ico('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'),
  crew: ico('<circle cx="12" cy="8" r="4"/><path d="M4 21c.6-4.4 3.6-7 8-7s7.400 2.600 8 7"/>'), data: ico('<path d="M4 20V11M10 20V4M16 20v-7M22 20H2"/>'), orbit: ico('<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="10.500" ry="4" transform="rotate(-28 12 12)"/>'),
  close: ico('<path d="m6 6 12 12M18 6 6 18"/>'), left: `<span class="flip">${ico('<path d="m15 5-7 7 7 7"/>')}</span>`, right: `<span class="flip">${ico('<path d="m9 5 7 7-7 7"/>')}</span>`, up: ico('<path d="m5 15 7-7 7 7"/>'),
  inside: ico('<rect x="4" y="3" width="16" height="18" rx="4"/><rect x="8" y="7" width="8" height="10" rx="2"/>'), map: ico('<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'),
  search: ico('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>'),
  view: ico('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'), play: ico('<path d="M8 5v14l11-7z" fill="currentColor"/>'), pause: ico('<path d="M8 5v14M16 5v14"/>'),
};
const SECTIONS = ['parts', 'systems', 'history', 'crew', 'data', 'orbit'], ORDER = GROUPS.flatMap(g => g.ids);

let S = null, view = { sec: null, mod: null, sys: null }, year = 9999, playing = false, labelsOn = !small.matches, exploded = 0, light = 'orbit', pitch = false, tour = -1, tall = false, lastSec = 'parts', idle = true, inside = null, rooms = null, indoors = false;

// ---------- Search ----------
const finder = createSearch({ t, icons: I, date, onOpen: openFound, onLight: (group, mod) => { if (S && view.sec === 'search') { S.group(group); S.hover(mod); } } });
// Straight away rather than on the next hashchange, so a phone still counts it as part of the tap and shows its keyboard
const goNow = hash => { if (location.hash.slice(1) !== hash) history.pushState(null, '', '#' + hash); route(); };
function openSearch() { if (body.classList.contains('bare')) CLICK.showUi($('showUi')); if (view.sec !== 'search') goNow('search'); finder.focus(); }
function openFound(it) {
  if (!it) { go('home'); $('find').focus({ preventScroll: true }); return; }
  if (it.place) choosePlace(it.place); goNow(it.to); const at = q => $('panel').querySelector(q)?.scrollIntoView({ block: 'center' });
  if (it.event !== undefined) { showEvent(it.event); at(`[data-ev="${it.event}"]`); } else if (it.place) at('#place');
}

// ---------- Text that never moves ----------
function chrome() {
  html.lang = lang ? 'he' : 'en'; html.dir = lang ? 'rtl' : 'ltr';
  $('brand').textContent = t(T.brand); $('lang').textContent = t(T.other); $('lang').lang = lang ? 'en' : 'he'; $('lang').setAttribute('aria-label', t(T.otherLabel));
  $('find').innerHTML = `${I.search}<span>${t(T.find)}</span><kbd aria-hidden="true">/</kbd>`; $('find').setAttribute('aria-label', finder.label());
  $('nav').innerHTML = [...SECTIONS, 'inside'].map(s => `<a href="#${s}" data-s="${s}">${I[s]}${t(T[s])}</a>`).join('');
  $('heroTitle').textContent = t(T.brand); $('heroText').textContent = t(matchMedia('(pointer: coarse)').matches ? T.heroTouch : T.heroText); $('startTour').textContent = t(T.tour); $('openParts').textContent = t(T.allParts); $('goInside').textContent = t(T.goInside); $('showUi').textContent = t(T.show);
  $('view').setAttribute('aria-label', t(T.brand));
  const wasOpen = $('controls').classList.contains('show');
  $('controls').innerHTML = `<button id="viewToggle" type="button" aria-label="${t(T.view)}" aria-expanded="${wasOpen}">${I.view}</button>
    <label class="ctl">${t(T.explode)}<input id="explode" type="range" min="0" max="1" step="0.01" value="${exploded}" style="--p:${exploded * 100}%"></label>
    <div class="ctl light" role="group" aria-label="${t(T.lightLabel)}">${[['orbit', T.lOrbit], ['day', T.lDay], ['sunset', T.lSunset], ['night', T.lNight]].map(([k, v]) => `<button type="button" data-light="${k}" aria-pressed="${light === k}">${t(v)}</button>`).join('')}</div>
    <button class="ctl" id="labelsBtn" type="button" aria-pressed="${labelsOn}">${t(T.labels)}</button>
    <button class="ctl" id="reset" type="button">${t(T.reset)}</button><button class="ctl" id="hide" type="button">${t(T.hide)}</button>`;
  for (const [id, b] of labelEls) { b.textContent = t(MODULES[id].n); sizes.delete(id); }
  markNav();
}
const markNav = () => document.querySelectorAll('#nav a').forEach(a => a.setAttribute('aria-current', String(a.dataset.s === (indoors ? 'inside' : view.mod ? lastSec : view.sec))));

// ---------- Panel ----------
const row = (k, v) => (v ? `<dt>${t(k)}</dt><dd><bdi>${v}</bdi></dd>` : '');
const item = (id, extra) => `<button class="item" type="button" data-go="${id}" aria-current="${view.mod === id}"><b>${t(MODULES[id].n)}</b><span>${extra ?? t(MODULES[id].role)}</span></button>`;
function scaleArt(m) {
  if (!m.dim || !m.dim[1] || m.dim[0] > 16) return '';
  const [L, D] = m.dim, H = Math.max(D, 1.75), w = L + 2.6, k = Math.min(360 / w, 150 / H), px = v => (v * k).toFixed(1), h = H * k + 2, x = 1.6 * k;
  const p = k * 1.75, cx = .5 * k, y = h - p;
  return `<div class="scale"><svg viewBox="0 0 360 ${h.toFixed(1)}" role="img" aria-label="${t(T.toScale)}" direction="ltr"><rect x="${x.toFixed(1)}" y="${(h - 1 - D * k).toFixed(1)}" width="${px(L)}" height="${px(D)}" rx="${(.18 * k).toFixed(1)}" fill="#dfe3e1" stroke="#15181a"/><circle cx="${cx}" cy="${(y + p * .09).toFixed(1)}" r="${(p * .085).toFixed(1)}" fill="#c8360f"/><rect x="${(cx - p * .12).toFixed(1)}" y="${(y + p * .2).toFixed(1)}" width="${(p * .24).toFixed(1)}" height="${(p * .8).toFixed(1)}" rx="${(p * .1).toFixed(1)}" fill="#c8360f"/></svg><p class="note">${t(T.toScale)}</p></div>`;
}
const PANELS = {
  search: () => finder.body(),
  mod() {
    const m = MODULES[view.mod], d = m.dim || [], many = ['outer', 'elc', 'esp', 's1p1', 'saw', 'irosa', 'batteries', 'radiators'].includes(view.mod);
    return `<h2>${t(m.n)}</h2><p class="role">${t(m.role)}</p><p class="lead">${t(m.lead)}</p>
      <div class="row acts"><button class="plain" type="button" id="alone" aria-pressed="${S.state.isolate}">${t(S.state.isolate ? T.back : T.alone)}</button><button class="plain" type="button" id="frame">${t(T.frame)}</button>${stopFor(view.mod) ? `<button class="plain" type="button" data-go="inside-${stopFor(view.mod)}">${t(T.seeInside)}</button>` : ''}</div>
      ${m.body.map(p => `<p>${t(p)}</p>`).join('')}
      <dl class="spec">${row(T.owner, t(AGENCY[m.ag]))}${m.docked ? row(T.docked, date(m.docked)) + row(T.at, t(MODULES[m.port].n)) : row(many ? T.firstLaunched : T.launched, date(m.launch)) + row(T.on, vehicle(m.veh))}
      ${d[0] ? row(T.length, `${num(d[0], 2)} ${t(T.m)}`) : ''}${d[1] ? row(d[0] > 16 ? T.widthW : T.width, `${num(d[1], 2)} ${t(T.m)}`) : ''}${m.mass ? row(T.mass, `${num(m.mass)} ${t(T.kg)}`) : ''}${m.vol ? row(T.volume, `${num(m.vol, 1)} ${t(T.m3)}`) : ''}
      ${m.facts.map(f => row([f[0], f[1]], t(f[2]))).join('')}</dl>${scaleArt(m)}`;
  },
  parts() { return `<h2>${t(T.partsT)}</h2><input id="q" type="search" placeholder="${t(T.search)}" aria-label="${t(T.search)}" autocomplete="off"><div id="list">${partList('')}</div>`; },
  systems() {
    return `<h2>${t(T.systemsT)}</h2><p class="lead">${t(T.sysLead)}</p>${SYSTEMS.map(s => { const o = view.sys === s.id, f = t(s.fig); return `<div class="sys" style="--c:${s.c}"><button type="button" data-sys="${s.id}" aria-expanded="${o}"><i></i>${t(s.n)}<span class="val"><bdi>${f[0]}</bdi> ${f[1]}</span></button>${o ? `<div class="more"><p>${t(s.t)}</p><div class="chips">${s.mods.map(id => `<button type="button" data-go="${id}">${t(MODULES[id].n)}</button>`).join('')}</div></div>` : ''}</div>`; }).join('')}`;
  },
  history() {
    return `<h2>${t(T.historyT)}</h2><div class="when"><div class="year" id="yearNum"></div><div class="row"><button class="icon" id="play" type="button"></button><input id="yearR" type="range" min="1998.88" max="2026.97" step="0.01" aria-label="${t(T.yearLabel)}"></div></div>
      <ol class="events">${TIMELINE.map(([d, id, x], i) => `<li><button type="button" data-ev="${i}"><time datetime="${d}">${date(d, { month: 'short', year: 'numeric' })}</time><span>${t(x)}</span></button></li>`).join('')}</ol>`;
  },
  crew() {
    return `<h2>${t(T.crewT)}</h2><p class="lead">${t(T.crewLead)}</p><ul class="crew">${CREW.map(([n, a, c]) => `<li><b>${t(n)}</b><span>${c ? (lang ? 'מפקד' : t(T.commander)) + ', ' : ''}${t(AGENCY[a]).split(',')[0]}</span></li>`).join('')}</ul>
      <h3>${t(T.ships)}</h3>${GROUPS[4].ids.map(id => item(id, `${t(MODULES[MODULES[id].port].n)}, ${date(MODULES[id].docked, { day: 'numeric', month: 'short' })}`)).join('')}<p class="note" style="margin-top:12px">${t(T.asOf)}</p>
      <h3>${t(T.crewDay)}</h3><p>${t(T.crewDayText)}</p><p>${t(T.crewPast)}</p>`;
  },
  data() {
    const bar = (n, v, u, max, me) => `<div class="${me ? 'me' : ''}"><span>${t(n)}</span><b>${num(v, 1)} ${t(u)}</b><i style="--w:${v / max * 100}%"></i></div>`, kw = ['kW', 'קילוואט'], lite = S.lite;
    return `<h2>${t(T.dataT)}</h2><div class="figs">${FIGURES.map(f => `<div><div class="n">${t(f)[0]}<small>${t(f)[1]}</small></div><p>${t(f[2])}</p></div>`).join('')}</div>
      <h3>${t(T.size)}</h3><div class="bars">${bar(['The station', 'התחנה'], 109, T.m, 109, 1)}${bar(['Football pitch', 'מגרש כדורגל'], 105, T.m, 109)}${bar(['Airbus A380 wingspan', 'מוטת הכנפיים של איירבוס A380'], 79.8, T.m, 109)}${bar(['Space shuttle', 'מעבורת חלל'], 37, T.m, 109)}</div><button class="plain" type="button" id="pitch" aria-pressed="${pitch}">${t(pitch ? T.pitchOff : T.pitch)}</button>
      <h3>${t(T.power)}</h3><div class="bars">${bar(['Before 2021', 'לפני 2021'], 160, kw, 215)}${bar(['Now', 'היום'], 215, kw, 215, 1)}</div><p>${t(T.powerText)}</p>
      <h3>${t(T.future)}</h3><p>${t(T.future1)}</p><p>${t(T.future2)}</p>
      <h3>${t(T.detail)}</h3><div class="seg"><button class="plain" type="button" data-q="hd" aria-pressed="${!lite}">${t(T.hd)}</button><button class="plain" type="button" data-q="lite" aria-pressed="${lite}">${t(T.lite)}</button></div><p class="note" style="margin-top:8px">${t(T.detailNote)}</p>
      <h3>${t(T.sources)}</h3><ul class="src">${SOURCES.map(([n, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${n}</a></li>`).join('')}</ul><p class="note" style="margin-top:14px">${t(T.credits)}</p>`;
  },
  orbit() {
    const sp = S.state.speed;
    return `<h2>${t(T.orbitT)}</h2><p class="status ${mode}"><i></i><span id="liveText">${t(mode === 'live' ? T.liveNow : mode === 'wait' ? T.liveWait : T.simOn)}</span></p><canvas id="map" width="1000" height="500" role="img" aria-label="${t(T.orbitT)}"></canvas>
      <div class="live"><div><span>${t(T.lat)}</span><b id="oLat"></b></div><div><span>${t(T.lon)}</span><b id="oLon"></b></div><div><span>${t(T.speed)}</span><b><span id="oSpeed">27,600</span> ${t(T.kmh)}</b></div><div><span>${t(T.alt)}</span><b><span id="oAlt">417</span> ${t(T.km)}</b></div><div><span>${t(T.stateL)}</span><b id="oSun"></b></div><div><span>${t(T.round)}</span><b>92.9 ${t(T.minutes)}</b></div></div>
      ${mode === 'sim' && !elements ? `<p class="note" style="margin-top:14px">${t(T.liveOff)}</p>` : ''}
      <h3>${t(T.see)}</h3><p>${t(T.seeText)}</p><label class="field"><span>${t(T.place)}</span><select id="place"><option value="">${t(T.choose)}</option>${PLACES.map(g => `<optgroup label="${t(g.n)}">${g.list.map(p => `<option value="${p[0]}"${p[0] === placeId ? ' selected' : ''}>${p[1 + lang]}</option>`).join('')}</optgroup>`).join('')}</select></label><div id="passes" aria-live="polite">${passList()}</div>
      <h3>${t(T.time)}</h3><div class="seg">${[[0, t(T.pause)], [1, t(T.real)], [10, '×10'], [60, '×60']].map(([v, n]) => `<button class="plain" type="button" data-speed="${v}" aria-pressed="${v === 1 ? mode === 'live' : mode !== 'live' && sp === v}"><bdi>${n}</bdi></button>`).join('')}</div>
      <h3>${t(T.from)}${lang ? '…' : ''}</h3><div class="seg">${[['front', T.vFront], ['side', T.vSide], ['top', T.vTop], ['below', T.vBelow]].map(([v, n]) => `<button class="plain" type="button" data-from="${v}">${t(n)}</button>`).join('')}</div>
      <p style="margin-top:28px">${t(T.orbitLead)}</p><p class="note">${t(T.source)} <a href="https://spotthestation.nasa.gov/" target="_blank" rel="noopener">Spot the Station</a>.</p>`;
  },
};
function partList(q) {
  const hits = q.trim() ? new Set(searchParts(q)) : null; let out = '';
  for (const g of GROUPS) { const ids = g.ids.filter(id => !hits || hits.has(id)); if (ids.length) out += `<h3 class="group">${t(g.n)}</h3>${ids.map(id => item(id)).join('')}`; }
  return out || `<p style="margin-top:20px">${t(T.none)}</p>`;
}
function render(keepScroll) {
  const p = $('panel'), key = view.mod ? 'mod' : view.sec, open = !!key && tour < 0; const old = p.querySelector('.p-body')?.scrollTop || 0;
  if (open) {
    const crumb = view.mod ? `<button class="crumb" type="button" id="backTo">${I.left}${t(T[lastSec + 'T'])}</button><button class="icon" type="button" id="prev" aria-label="${t(T.prev)}">${I.left}</button><button class="icon" type="button" id="next" aria-label="${t(T.next)}">${I.right}</button>` : key === 'search' ? finder.head() : '<span class="crumb"></span>';
    p.innerHTML = `<div class="p-head">${crumb}<button class="icon" type="button" id="grow" aria-label="${t(T.bigger)}">${I.up}</button><button class="icon" type="button" id="close" aria-label="${t(T.close)}">${I.close}</button></div><div class="p-body">${PANELS[key]()}</div>`;
    if (key === 'search') finder.mount(p); if (keepScroll) p.querySelector('.p-body').scrollTop = old;
    if (p.hidden) { p.hidden = false; p.classList.add('closed'); p.offsetWidth; }
  }
  p.classList.toggle('closed', !open); p.classList.toggle('tall', tall); p.classList.toggle('finding', key === 'search'); body.classList.toggle('open', open);
  if (key === 'history' && open) paintYear(); if (key === 'orbit' && open) loadMap();
  markNav(); layout();
}
function layout() {
  if (!S) return; const open = body.classList.contains('open');
  if (small.matches) S.setOffset(0, tour >= 0 ? 90 : open ? Math.min(innerHeight * .235 + 6, 220) : idle ? innerHeight * .1 : 0);
  else S.setOffset(open ? (lang ? -1 : 1) * $('panel').offsetWidth / 2 : idle ? (lang ? 1 : -1) * innerWidth * .15 : 0, tour >= 0 ? 70 : 0);
}

// ---------- Moving between places ----------
const go = hash => { if (location.hash.slice(1) === hash) route(); else location.hash = hash; };
function route() {
  if (!S) return; const h = location.hash.slice(1), prev = view; if (tour >= 0) endTour(false);
  const [room, point] = h.slice(7).split('/');
  if (h === 'inside' || h.startsWith('inside-') && isStop(room)) { goIndoors(room || firstStop, point); return; } if (indoors) goOutdoors();
  if (h === 'orbit') enterTracker(); else leaveTracker();
  if (h === 'tour') { startTour(); return; }
  if (MODULES[h]) {
    if (prev.sec) lastSec = prev.sec; else if (!prev.mod) lastSec = 'parts';
    view = { sec: null, mod: h, sys: null }; leaveIdle(); stopHistory(lastSec !== 'history' || !built(h)); S.group(null); S.hover(null); S.select(h, false); render(); S.focus(focusSet(h));
  } else if (SECTIONS.includes(h) || h === 'search' || h.startsWith('system-')) {
    const sec = h.startsWith('system-') ? 'systems' : h, sys = sec === 'systems' ? SYSTEMS.find(s => 'system-' + s.id === h) : null, same = prev.sec === sec;
    view = { sec, mod: null, sys: sys?.id || null }; lastSec = sec; leaveIdle(); S.select(null); if (sec !== 'history') stopHistory(true); else if (year > 3000) year = 2026.97;
    S.group(sys ? [{ mods: sys.mods, color: sys.c }] : sec === 'crew' ? [{ mods: GROUPS[4].ids, color: '#ff5a2b' }] : null); render(same);
    S.hover(null); if (sec === 'search') finder.light(); if (sys) S.focus(sys.mods, sys.dir, 1.05); else { zoomed = sec === 'history' ? zoomFor(year) : 1; grabbed = false; S.home(undefined, zoomed); }
  } else { view = { sec: null, mod: null, sys: null }; stopHistory(true); S.select(null); S.group(null); S.hover(null); render(); }
  if (sectionLeft('data')) setPitch(false);
}
// ---------- Inside the station ----------
async function goIndoors(id, point) {
  if (!indoors) { indoors = true; leaveIdle(); stopHistory(true); setPitch(false); view = { sec: null, mod: null, sys: null }; S.select(null); S.group(null); S.hover(null); body.classList.remove('bare'); $('showUi').hidden = true; body.classList.add('indoors'); S.controls.enabled = false; render(); }
  if (!inside) {
    const { createInside } = await import('./inside.js'); if (!indoors || inside) return;
    inside = createInside(S, $('view'), { reduced, onMove: id => rooms.moved(id) }); rooms = createInsideUi({ root: $('inside'), inside, t, modules: MODULES, icons: I, small, go });
    small.addEventListener('change', () => { if (indoors) rooms.paint(); });
  }
  rooms.enter(id, point);
}
function goOutdoors() { indoors = false; rooms?.leave(); body.classList.remove('indoors'); S.controls.enabled = true; S.resize(); markNav(); }
const sectionLeft = s => view.sec !== s && pitch;
const focusSet = id => (id === 'saw' || id === 'irosa' || id === 'batteries' || id === 'outer' ? [id] : [id]);
const built = id => { const m = MODULES[id]; return decimal(m.docked || m.launch) <= year; };
function leaveIdle() { if (idle) { idle = false; $('hero').classList.add('off'); S.controls.autoRotate = false; layout(); } }
function resetAll() { exploded = 0; S.state.explodeTo = 0; const e = $('explode'); e.value = 0; e.style.setProperty('--p', '0%'); setPitch(false); if (view.mod) go('home'); S.select(null); S.home(); }
function setPitch(v) { pitch = v; S.pitch(v); if (view.sec === 'data') render(true); if (v) S.flyTo(...topView([-.55, .85, -.45], 1.12)); }
function topView(d, k = 1) { const n = Math.hypot(...d), D = Math.min(440, S.fit() * k), T3 = S.controls.target.clone().set(2, pitch ? -14 : -4, 0); return [T3.clone().add({ x: d[0] / n * D, y: d[1] / n * D, z: d[2] / n * D }), T3]; }

// ---------- Assembly ----------
let shown = -1, zoomed = 1, grabbed = false;
const zoomFor = y => (y < 2000.9 ? .36 : y < 2006.69 ? .66 : 1);   // the young station was small, so stand closer
function setYear(y) { year = Math.min(2026.97, y); S.setYear(year); paintYear(); const z = zoomFor(year); if (z !== zoomed) { zoomed = z; if (!grabbed) S.home(1800, z); } }
function paintYear() {
  const r = $('yearR'); if (!r) return; const y = Math.min(year, 2026.97); r.value = y; r.style.setProperty('--p', (y - 1998.88) / 28.09 * 100 + '%'); $('yearNum').textContent = Math.floor(y); $('play').innerHTML = playing ? I.pause : I.play; $('play').setAttribute('aria-label', t(playing ? T.pause : T.play));
  let cur = -1; TIMELINE.forEach(([d], i) => { if (decimal(d) <= y + .002) cur = i; }); if (cur === shown && $('panel').querySelector('.events [aria-current=true]')) return; shown = cur;
  document.querySelectorAll('.events button').forEach((b, i) => { b.setAttribute('aria-current', String(i === cur)); b.classList.toggle('later', i > cur); });
  const c = document.querySelectorAll('.events button')[cur], box = $('panel').querySelector('.p-body'); if (c && playing) box.scrollTo({ top: c.offsetTop - box.clientHeight * .55, behavior: reduced ? 'auto' : 'smooth' });
}
function stopHistory(full) { playing = false; if (full && year < 3000) { year = 9999; S.setYear(9999); } }

// ---------- Tour ----------
function startTour() { tour = 0; leaveIdle(); setPitch(false); S.state.explodeTo = exploded = 0; $('explode').value = 0; $('explode').style.setProperty('--p', '0%'); body.classList.add('touring'); view = { sec: null, mod: null, sys: null }; render(); step(); }
function step() {
  const s = TOUR[tour], last = tour === TOUR.length - 1, el = $('tour'); el.hidden = false;
  el.innerHTML = `<h2>${t(s.t)}</h2><p>${t(s.x)}</p><div class="row"><span class="count"><bdi>${tour + 1} / ${TOUR.length}</bdi></span>${last ? '' : `<button class="plain end" type="button" id="tEnd">${t(T.end)}</button>`}${tour ? `<button class="plain" type="button" id="tPrev">${t(T.prevS)}</button>` : ''}<button class="primary" type="button" id="tNext">${t(last ? T.finish : T.nextS)}</button></div>`;
  S.setYear(s.y ? decimal(s.y) : 9999); S.select(null); S.group(s.mods && !s.y ? [{ mods: s.mods, color: '#ff5a2b' }] : null); layout();
  if (s.mods) S.focus(s.y ? ['zarya', 'unity'] : s.mods, s.dir, 1.25, 2600); else S.home(2600);
}
function endTour(nav = true) { tour = -1; $('tour').hidden = true; body.classList.remove('touring'); S.setYear(9999); S.group(null); if (nav) { go('home'); S.home(); } }

// ---------- Labels ----------
const labelEls = new Map(), sizes = new Map(), MAIN = ['destiny', 'zvezda', 'kibo', 'columbus', 'harmony', 'zarya', 'nauka', 'canadarm2', 'cupola', 'tranquility', 'unity', 'quest', 'crew13', 'cygnus', 'soyuz', 'irosa', 'saw', 'radiators', 'ams', 'prichal', 'leonardo', 'progress95', 'dextre', 'beam', 'bishop', 'rassvet', 'kiboef', 'poisk', 'progress96', 'progress97', 'z1', 's0', 'pma', 'kibops'];
let vis = null, visAt = 0, camKey = '', v3a, v3b; const visible = new Set();
function makeLabels() { for (const id of MAIN) { const b = document.createElement('button'); b.type = 'button'; b.dataset.go = id; b.tabIndex = -1; b.dir = 'auto'; b.textContent = t(MODULES[id].n); $('labels').append(b); labelEls.set(id, b); } }
function drawLabels(now) {
  const on = labelsOn && !body.classList.contains('bare') && !S.state.isolate && !(small.matches && idle), W = $('stage').clientWidth, H = $('stage').clientHeight;
  const c = S.camera.position, key = [c.x, c.y, c.z, S.state.explode, year].map(n => n.toFixed(1)).join();
  if (on && now - visAt > 450 && key !== camKey) { visAt = now; camKey = key; vis = S.visibleIds(); visible.clear(); for (const id of MAIN) { const a = S.anchor(id, v3a); if (!a) continue; S.project(a, v3b); if (v3b.z < 1 && vis(v3b.x, v3b.y, id)) visible.add(id); } }
  const boxes = [], hero = !idle ? null : $('hero').getBoundingClientRect(), max = small.matches ? 7 : idle ? 8 : 40, sys = view.sys ? SYSTEMS.find(s => s.id === view.sys).mods : view.sec === 'crew' ? GROUPS[4].ids : view.sec === 'search' && finder.lit.length ? finder.lit : null; let n = 0;
  const pr = $('panel').getBoundingClientRect(), open = body.classList.contains('open');
  for (const id of MAIN) {
    const b = labelEls.get(id); let ok = on && visible.has(id) && n < max && id !== view.mod && (!sys || sys.includes(id)) && (S.state.year > 3000 || built(id)), x, y;
    if (ok && !S.anchor(id, v3a)) ok = false;
    if (ok) {
      S.project(v3a, v3b); let s = sizes.get(id); if (!s) { s = [b.offsetWidth, b.offsetHeight]; sizes.set(id, s); } x = v3b.x - 14; y = v3b.y - 14 - s[1];
      const r = [x - 3, y - 3, x + s[0] + 3, y + s[1] + 8]; ok = x > 4 && y > 64 && r[2] < W - 4 && r[3] < H - (small.matches ? 70 : 90);
      if (ok && open) ok = r[2] < pr.left || r[0] > pr.right || r[3] < pr.top || r[1] > pr.bottom; if (ok && hero) ok = r[2] < hero.left || r[0] > hero.right - 60 || r[3] < hero.top;
      if (ok) ok = !boxes.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]); if (ok) { boxes.push(r); n++; b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; }
    }
    b.classList.toggle('on', ok);
  }
}

// ---------- Live position and passes ----------
let mode = 'sim', elements = null, before = null, syncAt = 0, placeId = store.get('iss-place') || '', openPass = null, passCache = null;
const WINDS = [['north', 'צפון'], ['northeast', 'צפון־מזרח'], ['east', 'מזרח'], ['southeast', 'דרום־מזרח'], ['south', 'דרום'], ['southwest', 'דרום־מערב'], ['west', 'מערב'], ['northwest', 'צפון־מערב']], wind = az => t(WINDS[Math.round(az / 45) % 8]);
function enterTracker() { if (before) return; before = { orbit: S.orbit.save(), speed: S.state.speed }; goLive(); }
function leaveTracker() { if (!before) return; S.orbit.restore(before.orbit); S.state.speed = before.speed; before = null; mode = 'sim'; }
async function goLive() {
  mode = 'wait'; const got = await getElements(); if (!before || mode !== 'wait') { elements = got || elements; if (view.sec === 'orbit') render(true); return; }
  elements = got; mode = got ? 'live' : 'sim'; if (got) { S.state.speed = 1; syncLive(); } if (view.sec === 'orbit') render(true);
}
function syncLive() { syncAt = performance.now(); const w = where(elements.rec, Date.now()); if (w) S.orbit.sync(Date.now(), w.geocentric, w.lon, w.north); }
function paintLive(now) {
  if (mode !== 'live') return; if (now - syncAt > 15000) syncLive(); const w = where(elements.rec, Date.now()); if (!w) return;
  $('oSpeed').textContent = num(w.kmh); $('oAlt').textContent = num(w.alt); $('liveText').textContent = `${t(T.liveNow)}, ${new Intl.DateTimeFormat(lang ? 'he-IL' : 'en-GB', { timeStyle: 'medium' }).format(new Date())}`;
}
function placePasses() {
  const p = placeById(placeId); if (!p || !elements) return null; const key = `${placeId} ${elements.epoch} ${Math.floor(Date.now() / 6e5)}`;
  if (passCache?.key !== key) { const now = Date.now(); passCache = { key, p, ...bestPasses(passes(elements.rec, p, now, 10)) }; if (!passCache.list.some(x => x.start.ms === openPass)) openPass = passCache.best?.start.ms ?? null; }
  return passCache;
}
function skyArt(p) {   // a sky chart as it looks when lying on your back: north up, east on the left
  const pt = q => { const r = (90 - q.el) / 90 * 88, a = q.az * Math.PI / 180; return [(125 - r * Math.sin(a)).toFixed(1), (125 - r * Math.cos(a)).toFixed(1)]; }, L = [['N', 'צ׳'], ['E', 'מז׳'], ['S', 'ד׳'], ['W', 'מע׳']].map(t), [x, y] = pt(p.end), [a, b] = pt(p.start);
  return `<svg viewBox="0 0 250 250" role="img" aria-label="${t(T.sky)}" direction="ltr"><circle cx="125" cy="125" r="88" fill="#10151b"/><g fill="none" stroke="#47515a"><circle cx="125" cy="125" r="58.7"/><circle cx="125" cy="125" r="29.3"/></g><path d="M${p.path.map(q => pt(q).join(' ')).join('L')}" fill="none" stroke="#ff7a4d" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${a}" cy="${b}" r="4" fill="#ff7a4d"/><circle cx="${x}" cy="${y}" r="6" fill="#fff"/><g fill="#15181a" font-size="20" text-anchor="middle"><text x="125" y="28">${L[0]}</text><text x="18" y="132">${L[1]}</text><text x="125" y="236">${L[2]}</text><text x="232" y="132">${L[3]}</text></g></svg>`;
}
function passList() {
  if (!placeById(placeId)) return ''; if (!elements) return `<p class="note">${t(mode === 'wait' ? T.liveWait : T.needLive)}</p>`;
  const c = placePasses(), f = (ms, o) => new Intl.DateTimeFormat(lang ? 'he-IL' : 'en-GB', { timeZone: c.p.tz, ...o }).format(ms), hm = ms => f(ms, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  if (!c.list.length) return `<p>${t(T.noPasses)}</p>`;
  const line = (k, q) => `<div><dt>${t(k)}</dt><dd><bdi>${hm(q.ms)}</bdi>, ${wind(q.az)}, <bdi>${Math.round(q.el)}°</bdi></dd></div>`;
  return `${c.good ? '' : `<p>${t(T.lowOnly)}</p>`}<ul class="passes">${c.list.map(p => {
    const el = p.top.el, open = p.start.ms === openPass, grade = c.good && p === c.best ? T.best : el >= 60 ? T.great : el >= 40 ? T.veryGood : el >= 25 ? T.good : T.low;
    return `<li><button type="button" data-pass="${p.start.ms}" aria-expanded="${open}"><b>${f(p.start.ms, { weekday: 'short', day: 'numeric', month: 'short' })}</b><b class="at">${hm(p.start.ms)}</b><span>${Math.max(1, Math.round(p.minutes))} ${t(T.minutes)}</span><em class="${grade === T.best ? 'top' : ''}">${t(grade)}</em></button>${open ? `<div class="sky">${skyArt(p)}<dl>${line(T.appears, p.start)}${line(T.highest, p.top)}${line(T.gone, p.end)}</dl></div>` : ''}</li>`; }).join('')}</ul><p class="note">${t(T.passNote)}</p>`;
}
function refreshPasses() { if ($('passes')) $('passes').innerHTML = passList(); }

// ---------- Ground track ----------
let mapImg = null, mapAt = 0;
function loadMap() { mapAt = 0; if (!mapImg) { mapImg = new Image(); mapImg.src = 'earth-day-4k.jpg'; mapImg.onload = () => { mapAt = 0; }; } }
const night = document.createElement('canvas'); night.width = 200; night.height = 100;
function drawMap(now) {
  const c = $('map'); if (!c || now - mapAt < 120) return; mapAt = now; const g = c.getContext('2d'), W = 1000, H = 500, o = S.orbit, r = Math.PI / 180;
  g.fillStyle = '#0b1a2c'; g.fillRect(0, 0, W, H); if (mapImg?.complete && mapImg.naturalWidth) { g.filter = 'brightness(1.35)'; g.drawImage(mapImg, 0, 0, W, H); g.filter = 'none'; }
  const s = o.sunEci, dec = Math.asin(s.z), sl = Math.atan2(s.y, s.x) - o.gmst(o.t), n = night.getContext('2d'), im = n.createImageData(200, 100);
  for (let j = 0; j < 100; j++) for (let i = 0; i < 200; i++) { const la = (90 - (j + .5) * 1.8) * r, lo = ((i + .5) * 1.8 - 180) * r, e = Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(lo - sl); im.data[(j * 200 + i) * 4 + 3] = 170 * Math.min(1, Math.max(0, .5 - e * 6)); }
  n.putImageData(im, 0, 0); g.drawImage(night, 0, 0, W, H);
  const pt = q => { const [a, b] = o.sub(q); return [(b + 180) / 360 * W, (90 - a) / 180 * H]; };
  for (const [a, b, col, w] of [[-5574, 0, 'rgba(255,255,255,.55)', 2], [0, 5574, '#ff5a2b', 4]]) { g.beginPath(); g.strokeStyle = col; g.lineWidth = w; let px = null; for (let q = a; q <= b; q += 40) { const [x, y] = pt(o.t + q); if (px === null || Math.abs(x - px) > 400) g.moveTo(x, y); else g.lineTo(x, y); px = x; } g.stroke(); }
  const home = placeById(placeId); if (home) { const X = (home.lon + 180) / 360 * W, Y = (90 - home.lat) / 180 * H; g.fillStyle = '#15181a'; g.fillRect(X - 9, Y - 9, 18, 18); g.fillStyle = '#fff'; g.fillRect(X - 6, Y - 6, 12, 12); }
  const [x, y] = pt(o.t); g.beginPath(); g.arc(x, y, 11, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#c8360f'; g.stroke();
  const [la, lo] = o.sub(o.t); $('oLat').textContent = `${Math.abs(la).toFixed(1)}° ${la >= 0 ? t(['N', 'צפון']) : t(['S', 'דרום'])}`; $('oLon').textContent = `${Math.abs(lo).toFixed(1)}° ${lo >= 0 ? t(['E', 'מזרח']) : t(['W', 'מערב'])}`; $('oSun').textContent = t(o.light > .3 ? T.sunlit : T.shadow); paintLive(now);
}

// ---------- Input ----------
function setLight(k) { light = k; S.setLight(k); document.querySelectorAll('[data-light]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.light === k))); }
function neighbour(d) { const found = lastSec === 'search' ? finder.parts : [], list = lastSec === 'crew' ? GROUPS[4].ids : found.length > 1 && found.includes(view.mod) ? found : ORDER; go(list[(list.indexOf(view.mod) + d + list.length) % list.length]); }
function choosePlace(id) { placeId = id; store.set('iss-place', id); openPass = null; passCache = null; mapAt = 0; }
function showEvent(i) { const [d, id] = TIMELINE[i]; playing = false; grabbed = true; setYear(decimal(d) + .003); S.focus([id], null, 2.4); }
const CLICK = {
  find: openSearch,
  startTour: () => go('tour'), openParts: () => go('parts'), goInside: () => go('inside'), close: () => { go('home'); }, prev: () => neighbour(-1), next: () => neighbour(1), backTo: () => go(lastSec),
  grow: () => { tall = !tall; $('panel').classList.toggle('tall', tall); }, frame: () => { tall = false; $('panel').classList.remove('tall'); S.focus([view.mod]); }, alone: () => { S.isolate(!S.state.isolate); render(true); }, pitch: () => setPitch(!pitch),
  labelsBtn: b => { labelsOn = !labelsOn; camKey = ''; b.setAttribute('aria-pressed', String(labelsOn)); }, reset: resetAll, hide: () => { body.classList.add('bare'); $('controls').classList.remove('show'); if (body.classList.contains('open')) go('home'); $('showUi').hidden = false; $('showUi').focus({ preventScroll: true }); leaveIdle(); }, showUi: b => { b.hidden = true; body.classList.remove('bare'); },
  viewToggle: b => b.setAttribute('aria-expanded', String($('controls').classList.toggle('show'))), play: () => { playing = !playing; if (playing && year > 2026.9) { shown = -1; grabbed = false; setYear(1998.88); } paintYear(); },
  tNext: () => { if (tour === TOUR.length - 1) endTour(); else { tour++; step(); } }, tPrev: () => { tour--; step(); }, tEnd: () => endTour(),
  lang: () => { lang = 1 - lang; store.set('iss-lang', lang ? 'he' : 'en'); chrome(); render(true); if (tour >= 0) step(); if (indoors) rooms?.paint(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'), a = e.target.closest('#nav a, #brand'); if (!S) return;
  if (a) { const h = a.getAttribute('href').slice(1); if (a.dataset.s && body.classList.contains('open') && view.sec === h) { e.preventDefault(); go('home'); } return; } if (!b) return;
  if (CLICK[b.id]) CLICK[b.id](b); else if (b.dataset.go) go(b.dataset.go); else if (b.dataset.sys) go(view.sys === b.dataset.sys ? 'systems' : 'system-' + b.dataset.sys); else if (b.dataset.light) setLight(b.dataset.light);
  else if (b.dataset.speed) { if (b.dataset.speed === '1') { goLive(); render(true); } else { mode = 'sim'; S.state.speed = +b.dataset.speed; render(true); } }
  else if (b.dataset.pass) { openPass = +b.dataset.pass === openPass ? null : +b.dataset.pass; refreshPasses(); $('passes').querySelector(`[data-pass="${b.dataset.pass}"]`)?.focus({ preventScroll: true }); } else if (b.dataset.from) S.flyTo(...topView({ front: [-1, .12, -.02], side: [.03, .1, -1], top: [-.04, 1, -.02], below: [-.05, -1, -.02] }[b.dataset.from]));
  else if (b.dataset.q) { if ((b.dataset.q === 'lite') !== S.lite) { store.set('iss-detail', b.dataset.q); location.reload(); } }
  else if (b.dataset.ev) showEvent(+b.dataset.ev);
});
document.addEventListener('input', e => {
  const r = e.target; if (r.id === 'explode') { exploded = +r.value; r.style.setProperty('--p', exploded * 100 + '%'); S.state.explodeTo = exploded; leaveIdle(); if (!view.mod && !view.sys) S.home(500); }
  else if (r.id === 'yearR') { playing = false; setYear(+r.value); } else if (r.id === 'q') $('list').innerHTML = partList(r.value);
});
document.addEventListener('change', e => { if (e.target.id === 'place') { choosePlace(e.target.value); refreshPasses(); } });
document.addEventListener('keydown', e => {
  if (!S || body.classList.contains('loading')) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === 'KeyK') { e.preventDefault(); openSearch(); return; }
  if (e.target.matches?.('input, select')) return;
  if (!e.ctrlKey && !e.metaKey && !e.altKey && !e.shiftKey && (e.key === '/' || e.code === 'Slash') && !document.querySelector('dialog[open]')) { e.preventDefault(); openSearch(); return; }
  if (e.key === 'Escape') { if (body.classList.contains('bare')) CLICK.showUi($('showUi')); else if (indoors) rooms?.escape(); else if (tour >= 0) endTour(); else go('home'); }
  if (indoors) { const z = { '+': .9, '=': .9, '-': 1.1 }[e.key], a = { ArrowLeft: [.14, 0], ArrowRight: [-.14, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (inside?.active && (z || a)) { e.preventDefault(); if (z) inside.zoom(z); else inside.turn(...a); } return; }
  if (e.target === $('view')) { const z = { '+': .85, '=': .85, '-': 1.18 }[e.key], turn = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key], C = S.controls; if (z || turn) { e.preventDefault(); leaveIdle(); const v = S.camera.position.clone().sub(C.target); if (z) v.multiplyScalar(z); else { const s = Math.hypot(v.x, v.z), th = Math.atan2(v.x, v.z) + turn[0], L = v.length(), ph = Math.max(-1.45, Math.min(1.45, Math.atan2(v.y, s) + turn[1])); v.set(L * Math.cos(ph) * Math.sin(th), L * Math.sin(ph), L * Math.cos(ph) * Math.cos(th)); } S.camera.position.copy(C.target).add(v); } }
});
function pointer() {
  const cv = $('view'), tip = $('tip'); let down = null, at = 0; const xy = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const clear = () => { tip.classList.remove('on'); cv.classList.remove('over'); S.hover(null); };
  cv.addEventListener('pointerdown', e => { if (indoors) return; down = { x: e.clientX, y: e.clientY, n: (down?.n || 0) + 1, at: performance.now(), multi: !e.isPrimary }; clear(); $('controls').classList.remove('show'); });
  cv.addEventListener('pointerup', e => { if (down && !down.multi && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7 && performance.now() - down.at < 600 && tour < 0) { const id = S.pick(...xy(e)); if (id) go(id); else if (view.mod && !small.matches) go('home'); } down = null; });
  cv.addEventListener('pointercancel', () => { down = null; });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || down || tour >= 0 || indoors) return; const now = performance.now(); if (now - at < 70) return; at = now; const [x, y] = xy(e), id = S.pick(x, y); S.hover(id && id !== view.mod ? id : null); cv.classList.toggle('over', !!id);
    if (id && id !== view.mod) { tip.innerHTML = `<b>${t(MODULES[id].n)}</b><span>${t(MODULES[id].role)}</span>`; const w = tip.offsetWidth; tip.style.transform = `translate(${Math.max(8, Math.min(x + 16, cv.clientWidth - w - 8))}px,${Math.max(8, y - tip.offsetHeight - 14)}px)`; tip.classList.add('on'); } else tip.classList.remove('on');
  });
  cv.addEventListener('pointerleave', clear);
}

// ---------- Start ----------
const SIZES = { 'station-hd.json': 22657868, 'station-lite.json': 11329425, 'earth-day-8k.jpg': 2245906, 'earth-day-4k.jpg': 644409, 'earth-night.jpg': 346604, 'earth-clouds.jpg': 1530195, 'earth-ocean.jpg': 133587 };
let failed = false;
function fail(msg, retry) { failed = true; $('loadText').textContent = t(msg); $('load').querySelector('.bar').hidden = true; if (retry) { const b = document.createElement('button'); b.className = 'primary'; b.textContent = t(T.retry); b.onclick = () => location.reload(); $('load').append(b); } }
async function start() {
  chrome();
  const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) return fail(T.noGl); probe.getExtension('WEBGL_lose_context')?.loseContext();
  const saved = store.get('iss-detail'), lite = saved ? saved === 'lite' : matchMedia('(pointer: coarse)').matches || innerWidth < 800 || (navigator.deviceMemory || 8) <= 4;
  try {
    const { createStation } = await import('./scene.js');
    S = await createStation($('view'), { lite, reduced, sizes: SIZES, onProgress(got, total) { if (failed) return; const f = Math.min(1, got / total); $('loadBar').style.transform = `scaleX(${f})`; $('loadText').textContent = f > .995 ? t(T.preparing) : `${t(T.loading)}: ${(got / 1e6).toFixed(1)} ${t(T.of)} ${(total / 1e6).toFixed(1)} ${t(T.mb)}`; } });
  } catch (e) { console.error(e); return fail(T.failed, true); }
  S.camera.position.set(-150, 70, -170); v3a = S.camera.position.clone(); v3b = v3a.clone(); makeLabels(); S.resize(); S.warm(); layout(); S.home(1);
  S.onUser = () => { grabbed = true; leaveIdle(); }; S.controls.autoRotate = !reduced; S.controls.autoRotateSpeed = .18;
  new ResizeObserver(() => { S.resize(); layout(); camKey = ''; }).observe($('stage')); small.addEventListener('change', () => { tall = false; render(true); });
  pointer(); addEventListener('hashchange', route); body.classList.remove('loading'); if (location.hash.length > 1) route();
  let last = performance.now(); const loop = now => {
    const dt = Math.min(.1, Math.max(0, now - last) / 1000); last = now; if (playing) { setYear(year + dt * .95); if (year >= 2026.97) { playing = false; paintYear(); } }
    if (inside?.active && inside.stop) { inside.frame(now, dt); rooms.frame(); if (!window.__hold) requestAnimationFrame(loop); return; }
    S.frame(now); drawLabels(now); if (view.sec === 'orbit') drawMap(now); if (!window.__hold) requestAnimationFrame(loop);
  };
  window.__app = { S, loop, get inside() { return inside; } }; requestAnimationFrame(n => { loop(n); $('load').classList.add('done'); });
}
start();
