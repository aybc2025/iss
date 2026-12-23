// What you see over the inside tour: the text card, the plan of the station, and the markers you can press.
import { STOPS, ROUTE, POINTS, PLAN, PLAN_OVER, PLAN_SIDE, planY } from './inside-data.js';
import { createPhotos } from './inside-photos.js';

const T = {
  photos: ['See the photos', 'לצילומים'],
  inside: ['Inside the station', 'בתוך התחנה'], next: ['Next', 'הבא'], prev: ['Back', 'הקודם'], leave: ['Go outside', 'לצאת החוצה'], about: ['About this module', 'על המודול'], back: ['Back to the room', 'חזרה לחדר'],
  hint: ['Drag to look around. Press a ring to move there.', 'גררו כדי להסתכל מסביב. לחצו על טבעת כדי לעבור לשם.'], map: ['Plan of the station', 'תוכנית התחנה'], here: ['You are here', 'אתם כאן'], built: ['Rebuilt from NASA photos. Details may differ.', 'נבנה מחדש לפי צילומים של נאס״א. ייתכנו הבדלים בפרטים.'], moveTo: ['Go to', 'מעבר אל'],
  failed: ['This view did not load. Check your connection and try again.', 'התמונה לא נטענה. בדקו את החיבור ונסו שוב.'], details: ['Show the text', 'הצגת הטקסט'], retry: ['Try again', 'ניסיון נוסף'],
};
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
const SX = -16.6, SY = -17.8, SW = 21.9, SH = 38.8;   // area of the plan, metres

export function createInsideUi({ root, inside, t, modules, icons, small, go }) {
  const marks = el('div'), card = el('section'), map = el('div'); marks.id = 'marks'; card.id = 'room'; map.id = 'plan'; card.setAttribute('aria-live', 'polite'); root.append(marks, map, card);
  const photos = createPhotos({ root, t, icons });
  let point = null, moved = false, planOpen = false, folded = false, failed = null, list = [], heading = 90;
  const gaze = inside.camera.position.clone();
  const at = id => Array.isArray(id) ? id : (STOPS[id] ? STOPS[id].at : POINTS[id].at), name = id => t(modules[STOPS[id].mod].n);

  function paintCard() {
    const id = inside.stop; if (!id && !failed) { card.innerHTML = ''; return; }
    if (failed) { card.innerHTML = `<h2>${t(T.inside)}</h2><p>${t(T.failed)}</p><div class="row"><button class="plain" type="button" data-room="leave">${t(T.leave)}</button><button class="primary" type="button" data-room="retry">${t(T.retry)}</button></div>`; return; }
    const s = STOPS[id], p = point && POINTS[point], i = ROUTE.indexOf(id), mini = folded && !p;
    card.classList.toggle('mini', mini);
    const fold = p ? '' : `<button class="fold" type="button" data-room="fold" aria-expanded="${!mini}" aria-label="${t(T.details)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>`;
    card.innerHTML = fold + (p ? `<p class="where">${name(id)}</p><h2>${t(p.t)}</h2><p>${t(p.x)}</p><div class="row"><button class="${'photos' in p ? 'plain' : 'primary'}" type="button" data-room="close">${t(T.back)}</button>${'photos' in p ? `<button class="primary" type="button" data-room="photos">${t(T.photos)}</button>` : ''}</div>`
      : `<p class="where">${name(id)}</p><h2>${t(s.t)}</h2><p>${t(s.x)}</p>${s.built ? `<p class="hint">${t(T.built)}</p>` : ''}${moved ? '' : `<p class="hint">${t(T.hint)}</p>`}<div class="row"><button class="plain about" type="button" data-go="${s.mod}">${t(T.about)}</button><button class="plain" type="button" data-room="prev"${i ? '' : ' disabled'}>${t(T.prev)}</button><button class="primary" type="button" data-room="next">${t(i === ROUTE.length - 1 ? T.leave : T.next)}</button></div>`);
  }
  function paintMap() {
    const mod = inside.stop && STOPS[inside.stop].mod, a = (m, s, shape, over) => `<a href="#inside-${s}" class="${m === mod ? 'on' : ''}${over ? ' over' : ''}" aria-label="${t(modules[m].n)}"${m === mod ? ' aria-current="true"' : ''}><title>${t(modules[m].n)}</title>${shape}</a>`;
    map.innerHTML = `<button type="button" class="ghost" data-room="plan" aria-expanded="${planOpen}">${icons.map}<span>${t(T.map)}</span></button><button type="button" class="ghost" data-room="leave">${icons.close}<span>${t(T.leave)}</span></button>
      <div class="sheet"${planOpen || !small.matches ? '' : ' hidden'}><svg viewBox="${SX} ${SY} ${SW} ${SH}" role="group" aria-label="${t(T.map)}" direction="ltr">
      ${PLAN_SIDE.map(([, , x, y, , from]) => `<path class="link" d="M${from} ${from === x ? y - 3 : y}L${x} ${y}"/>`).join('')}${PLAN.map(([m, s, x, y, w, h]) => a(m, s, `<rect x="${(x - w / 2).toFixed(2)}" y="${(y - h / 2).toFixed(2)}" width="${w}" height="${h}" rx=".45"/>`)).join('')}${PLAN_OVER.map(([m, s, x, y, r]) => a(m, s, `<circle cx="${x}" cy="${y}" r="${r}"/>`, 1)).join('')}${PLAN_SIDE.map(([m, s, x, y, r]) => a(m, s, `<circle cx="${x}" cy="${y}" r="${r}"/>`)).join('')}
      <g class="me"><path d="M0 0 -1.9 -3.3A3.8 3.8 0 0 1 1.900 -3.3z"/><circle r=".5"/></g></svg><p>${inside.stop ? name(inside.stop) : ''}</p></div>`;
  }
  function paintMarks() {
    marks.textContent = ''; list = []; const id = inside.stop; if (!id) return;
    for (const to of STOPS[id].to) add(to, 'move', STOPS[to].mod === STOPS[id].mod ? t(STOPS[to].t) : name(to), t(T.moveTo));
    for (const p in POINTS) if (POINTS[p].in.includes(id)) add(p, 'info', t(POINTS[p].t));
  }
  function add(id, kind, text, prefix) { const b = el('button', kind); b.type = 'button'; b.dir = 'auto'; b.dataset[kind] = id; const s = el('span'); s.textContent = text; b.append(el('i'), s); if (prefix) b.setAttribute('aria-label', `${prefix} ${text}`); marks.append(b); list.push([id, b, kind]); }
  const paint = () => { root.hidden = !inside.active && !failed; paintCard(); paintMap(); paintMarks(); };

  async function move(id, aim = at(STOPS[id].look)) {
    failed = null; try { await inside.go(id, aim); } catch (e) { console.warn(e.message); failed = id; paintCard(); }
  }
  const ui = {
    paint, moved(id) { point = null; folded = false; paint(); history.replaceState(null, '', '#inside-' + id); },
    async enter(id, p) { const spot = POINTS[p]?.in.includes(id) ? p : null, aim = at(spot || STOPS[id].look); point = null; failed = null; planOpen = false; root.hidden = false; try { await (inside.active ? inside.go(id, aim) : inside.enter(id, aim)); if (spot && inside.stop === id) point = spot; } catch (e) { console.warn(e.message); failed = id; } paint(); },
    leave() { photos.close(); inside.leave(); failed = null; point = null; root.hidden = true; marks.textContent = ''; list = []; },
    escape() { if (point) { point = null; paintCard(); } else go('home'); },
    frame() {
      const W = root.clientWidth, H = root.clientHeight, v = ui.v ||= {}, busy = inside.moving(), boxes = [], blocked = [card, ...map.children].map(e => e.getBoundingClientRect()).filter(r => r.width);
      inside.lift = small.matches ? (H - 64 - blocked[0].top) / 2 : 0;
      for (const [id, b, kind] of list) {
        inside.project(at(id), v); let on = !busy && v.z < 1 && v.x > 12 && v.x < W - 12 && v.y > 70 && v.y < H - 12 && !blocked.some(r => v.y > r.top - 46 && v.y < r.bottom + 14 && v.x > r.left - 14 && v.x < r.right + 14);
        // A dot that would sit on a ring or its label waits until the person is closer
        if (on && kind === 'info') on = !boxes.some(q => v.x > q[0] - 12 && v.x < q[2] + 12 && v.y > q[1] - 12 && v.y < q[3] + 12);
        b.classList.toggle('on', on); if (!on) continue; if (kind === 'move') boxes.push([v.x - 26, v.y - 26, v.x + 26, v.y + 26]); b.style.transform = `translate(${v.x.toFixed(1)}px,${v.y.toFixed(1)}px)`; b.classList.toggle('sel', id === point);
        const w = b._w ||= b.lastChild.offsetWidth, r = kind === 'move' ? 28 : 18, y = v.y + r + 1, box = [v.x - w / 2 - 4, y, v.x + w / 2 + 4, y + 30], clash = box[0] < 0 || box[2] > W || blocked.some(q => box[0] < q.right && box[2] > q.left && box[1] < q.bottom && box[3] > q.top) || boxes.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1]);
        if (!clash) boxes.push(box); b.classList.toggle('mute', clash);
      }
      const me = map.querySelector('.me'), c = inside.camera, side = inside.stop && PLAN_SIDE.find(p => p[0] === STOPS[inside.stop].mod);
      if (me && inside.stop) {   // the wedge keeps its last direction while the person looks straight up or down
        c.getWorldDirection(gaze); if (Math.hypot(gaze.x, gaze.z) > .2) heading = Math.atan2(-gaze.z, -gaze.x) * 180 / Math.PI;
        me.setAttribute('transform', `translate(${side ? `${side[2]} ${side[3]}` : `${(-c.position.z).toFixed(2)} ${planY(c.position.x).toFixed(2)}`}) rotate(${heading.toFixed(1)})`);
      }
    },
  };
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.move) { moved = true; const from = STOPS[inside.stop].at, to = STOPS[d.move]; move(d.move, Math.hypot(to.at[0] - from[0], to.at[2] - from[2]) < 1 || to.up !== STOPS[inside.stop].up ? at(to.look) : null); }
    else if (d.info) { point = point === d.info ? null : d.info; paintCard(); if (point) inside.lookAt(at(point)); }
    else if (d.room === 'close') { point = null; paintCard(); } else if (d.room === 'leave') go('home'); else if (d.room === 'retry') ui.enter(failed);
    else if (d.room === 'fold') { folded = !folded; paintCard(); card.querySelector('.fold').focus(); }
    else if (d.room === 'photos') photos.open(POINTS[point].photos);
    else if (d.room === 'plan') { planOpen = !planOpen; paintMap(); if (planOpen && !point) { folded = true; paintCard(); } map.querySelector('[data-room=plan]').focus(); }   // on a phone the card makes room for the plan
    else if (d.room === 'prev' || d.room === 'next') { moved = true; const i = ROUTE.indexOf(inside.stop) + (d.room === 'next' ? 1 : -1); if (i >= ROUTE.length) go('home'); else if (i >= 0) move(ROUTE[i]); }
  });
  // On a phone the card covers much of the view, so it folds away when the person starts looking around
  root.parentNode.addEventListener('pointermove', e => { if (small.matches && inside.active && !folded && !point && !failed && e.target.tagName === 'CANVAS' && e.buttons) { moved = folded = true; paintCard(); } });
  return ui;
}
export const firstStop = ROUTE[0], isStop = id => id in STOPS, stopFor = mod => Object.keys(STOPS).find(s => STOPS[s].mod === mod && (s === mod || !STOPS[mod])), insideTitle = T.inside;
