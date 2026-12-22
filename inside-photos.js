// Real photos of the two Russian rooms that NASA's 3D model leaves out, shown full screen from the hatch in Unity.
const ESA = 'https://www.flickr.com/photos/europeanspaceagency/';
const ZARYA = { n: ['Zarya', 'זאריה'], full: ESA + '25040197633/' }, ZVEZDA = { n: ['Zvezda', 'זבזדה'], full: ESA + '25373592304/' };
// NASA photos, free to use. id: the photo's number at images.nasa.gov
const PHOTOS = [
  { file: 'zarya-1998', id: 'sts088-359-026', room: ZARYA, when: ['December 1998', 'דצמבר 1998'], x: ['The first room of the station, a few weeks after launch. Nobody lived here yet, so the walls are almost empty.', 'החדר הראשון של התחנה, כמה שבועות אחרי השיגור. עוד לא גרו כאן, ולכן הקירות כמעט ריקים.'] },
  { file: 'zarya-2005', id: 'iss010e25228', room: ZARYA, when: ['April 2005', 'אפריל 2005'], x: ['The same room six years later. It has become a storeroom, with bags held by straps on every side.', 'אותו חדר אחרי שש שנים. הוא הפך למחסן, עם תיקים קשורים ברצועות בכל הצדדים.'] },
  { file: 'zvezda-2005', id: 'iss010e24914', room: ZVEZDA, when: ['April 2005', 'אפריל 2005'], x: ['The living quarters of the first crews, seen from the front of the module to the back.', 'מגורי הצוותים הראשונים, במבט מקדמת המודול לאחור.'] },
  { file: 'zvezda-2008', id: 'iss017e015059', room: ZVEZDA, when: ['August 2008', 'אוגוסט 2008'], x: ['A wide view of the whole room. The camera lenses on the right wall are kept ready for photographing Earth.', 'מבט רחב על כל החדר. העדשות שעל הקיר מימין מוכנות לצילום כדור הארץ.'] },
  { file: 'zvezda-2006', id: 'iss014e10250', room: ZVEZDA, when: ['December 2006', 'דצמבר 2006'], x: ['Christmas on the station: a small tree, stockings on the wall and a hat with no head to sit on.', 'חג המולד בתחנה: עץ קטן, גרביים על הקיר וכובע שמחכה לראש.'] },
];
const T = {
  next: ['Next photo', 'התמונה הבאה'], prev: ['Previous photo', 'התמונה הקודמת'], close: ['Close', 'סגירה'], photo: ['Photo: NASA', 'צילום: נאס״א'], of: ['of', 'מתוך'],
  full: ['Look around in 360° on ESA\'s site', 'מבט 360° באתר סוכנות החלל האירופית'], failed: ['This photo did not load. Check your connection.', 'התמונה לא נטענה. בדקו את החיבור.'],
};

export function createPhotos({ root, t, icons }) {
  const box = document.createElement('dialog'); box.id = 'photos'; root.append(box); let i = 0;
  const show = to => {
    i = (to + PHOTOS.length) % PHOTOS.length; const p = PHOTOS[i], name = `${t(p.room.n)}, ${t(p.when)}`, held = box.contains(document.activeElement) && document.activeElement.dataset.photo;
    box.setAttribute('aria-label', name);
    box.innerHTML = `<img src="inside/photos/${p.file}.webp" alt="${name}"><button class="icon out" type="button" data-photo="close" aria-label="${t(T.close)}">${icons.close}</button>
      <div class="about"><h2>${name}</h2><p>${t(p.x)}</p><p class="by"><a href="https://images.nasa.gov/details/${p.id}" target="_blank" rel="noopener">${t(T.photo)}</a> <a href="${p.room.full}" target="_blank" rel="noopener">${t(T.full)}</a></p>
      <div class="steps"><button class="icon" type="button" data-photo="prev" aria-label="${t(T.prev)}">${icons.left}</button><span>${i + 1} ${t(T.of)} ${PHOTOS.length}</span><button class="icon" type="button" data-photo="next" aria-label="${t(T.next)}">${icons.right}</button></div></div>`;
    box.querySelector('img').addEventListener('error', e => { const m = document.createElement('p'); m.className = 'lost'; m.textContent = t(T.failed); e.target.replaceWith(m); });
    (box.querySelector(`[data-photo=${held || 'next'}]`)).focus();
  };
  const act = { next: () => show(i + 1), prev: () => show(i - 1), close: () => box.close() };
  box.addEventListener('click', e => { e.stopPropagation(); act[e.target.closest('[data-photo]')?.dataset.photo]?.(); });
  box.addEventListener('keydown', e => {
    e.stopPropagation(); const ahead = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); act[e.key === ahead ? 'next' : 'prev'](); }
  });
  return { open: () => { if (!box.open) box.showModal(); show(0); }, close: () => box.close() };
}
