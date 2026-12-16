// Walkie — the phone companion to the planner.
// Knows where you are, tells you about saved places you pass, answers
// "what's nearby?", adds places to your plan and walks you there by voice.
// Everything stays on the phone (location is never sent anywhere except the
// two end points of a walking route, to the free OpenStreetMap router).

// --- language -------------------------------------------------------------------

let lang = (() => { try { return localStorage.getItem('walkLang') || 'en'; } catch (e) { return 'en'; } })();
const T = (en, zh) => (lang === 'zh' ? zh : en);

// --- places (same ids as the planner, so the plan is shared) -----------------------

const CATS = [
  { id: 'food', icon: '🍜', en: 'Food', zh: '好吃的', enMany: 'places to eat', zhMany: '吃饭的地方' },
  { id: 'cafe', icon: '🍰', en: 'Café', zh: '甜品咖啡', enMany: 'cafés and dessert places', zhMany: '甜品和咖啡店' },
  { id: 'market', icon: '🛒', en: 'Market', zh: '超市', enMany: 'markets', zhMany: '超市和市场' },
  { id: 'park', icon: '🌳', en: 'Park', zh: '公园', enMany: 'parks', zhMany: '公园' },
  { id: 'museum', icon: '🏛', en: 'Museum', zh: '博物馆', enMany: 'museums', zhMany: '博物馆' },
  { id: 'theater', icon: '🎭', en: 'Theater', zh: '剧院', enMany: 'theaters', zhMany: '剧院和电影院' },
  { id: 'shop', icon: '🛍', en: 'Shopping', zh: '购物', enMany: 'shops', zhMany: '购物的地方' },
  { id: 'other', icon: '📍', en: 'Other', zh: '其他', enMany: 'places', zhMany: '地方' },
];
// Groups people ask for: "something fun" / "something to see".
const GROUPS = {
  fun: { cats: ['park', 'museum', 'theater', 'shop'], icon: '✨', en: 'Fun', zh: '好玩的', enMany: 'fun things to do', zhMany: '好玩的地方' },
  see: { cats: ['museum', 'park', 'theater'], icon: '👀', en: 'Sights', zh: '好看的', enMany: 'things to see', zhMany: '好看的地方' },
  rest: { cats: ['cafe', 'park'], icon: '🪑', en: 'Rest', zh: '歇歇脚', enMany: 'quiet places to sit', zhMany: '可以坐下来歇歇的地方' },
};
const catOf = (id) => CATS.find((c) => c.id === id) || CATS[CATS.length - 1];

function idHash(s) { // same as the planner's
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
function loadJson(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; }
}
function saveJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
}

const places = (() => {
  const saved = loadJson('mapPlaces', null);
  const list = Array.isArray(saved) && saved.length ? saved.slice() : [];
  const have = new Set(list.map((p) => p.key || p.id));
  const add = (f) => {
    if (!f || !f.name || !Number.isFinite(f.lat) || have.has(f.id)) return;
    have.add(f.id);
    list.push({ ...f, key: f.id, id: `p${idHash(f.id)}`, lists: f.lists || [] });
  };
  if (typeof MY_PLACES !== 'undefined') (MY_PLACES.places || MY_PLACES).forEach(add);
  if (typeof MORE_PLACES !== 'undefined') MORE_PLACES.forEach(add);
  return list;
})();
function extraOf(p) {
  const x = typeof PLACE_EXTRAS !== 'undefined' && PLACE_EXTRAS[p.name];
  return x && (!x.at || (p.address || '').includes(x.at)) ? x : null;
}
const isMine = (p) => (p.lists || []).some((l) => l !== 'Suggested');
// Price: from the place notes when we have them, else Google's range ("$10–20", "$100+").
function priceOf(p) {
  const x = extraOf(p);
  if (x && x.price) return x.price;
  const m = String(p.price || '').match(/\$(\d+)(?:[–-](\d+)|\+)?/);
  if (!m) return null;
  const min = +m[1]; const max = m[2] ? +m[2] : Math.round(min * 1.5);
  return { min, max, label: { en: `${p.price} per person`, zh: `人均 ${p.price}` } };
}
const priceText = (p) => { const pr = priceOf(p); return pr ? T(pr.label.en, pr.label.zh) : ''; };
// Real landmarks right around a place (nearest first, within `within` m) — to recognise it when you get there.
function landmarksNear(p, n = 3, within = 250) {
  const pool = (typeof LANDMARKS === 'undefined' ? [] : LANDMARKS).concat(osmLandmarks[osmKey(p)] || []);
  const near = pool
    .filter((l) => !p.name.toLowerCase().includes(l.name.toLowerCase().split(' (')[0].toLowerCase()) && !l.name.toLowerCase().includes(p.name.toLowerCase()))
    .map((l) => ({ l, d: meters(p, l) }))
    .sort((a, b) => a.d - b.d);
  const close = near.filter((x) => x.d <= within);
  // Quiet streets: if almost nothing is that close, reach a little further.
  return (close.length >= 2 ? close : near.filter((x) => x.d <= within * 1.8)).slice(0, n);
}

// Anywhere without hand-picked landmarks, ask OpenStreetMap what's around:
// stations, parks, churches, city halls, museums, big stores, tall towers.
// Cached on the phone, so each place is looked up once.
const osmKey = (p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
const osmLandmarks = loadJson('walkOsmLm', {});
const osmPending = new Set();
function osmArt(t, name) {
  const n = (name || '').toLowerCase();
  if (t.railway === 'station' || t.public_transport === 'station' || t.station) return n.includes('path') || t.network === 'PATH' ? ['path', '🚆'] : ['subway', '🚇'];
  if (t.leisure === 'park' || t.leisure === 'garden') return ['park', '🌳'];
  if (t.amenity === 'place_of_worship') return ['church', '⛪'];
  if (t.amenity === 'townhall' || t.amenity === 'courthouse') return ['cityhall', '🏛'];
  if (t.amenity === 'clock') return ['clock', '🕰'];
  if (/supermarket|mall|department_store/.test(t.shop || '')) return ['market', '🛒'];
  if (t.tourism === 'artwork' || t.historic === 'memorial' || t.historic === 'monument') return ['obelisk', '🗿'];
  if (t['building:levels'] && +t['building:levels'] >= 20) return ['glasstower', '🏙'];
  if (t.amenity === 'marketplace' || t.highway === 'pedestrian' || t.place === 'square') return ['plaza', '🏮'];
  return ['brownstone', '🏛'];
}
async function fetchOsmLandmarks(p) {
  const key = osmKey(p);
  if (osmLandmarks[key] || osmPending.has(key)) return null;
  const curated = (typeof LANDMARKS === 'undefined' ? [] : LANDMARKS).filter((l) => meters(p, l) <= 250).length;
  if (curated >= 2) return null;
  osmPending.add(key);
  const a = `(around:300,${p.lat},${p.lng})`;
  const q = `[out:json][timeout:12];(
    nwr${a}["name"]["railway"="station"]; nwr${a}["name"]["public_transport"="station"];
    nwr${a}["name"]["leisure"~"^(park|garden)$"]; nwr${a}["name"]["amenity"~"^(place_of_worship|townhall|courthouse|library|theatre|marketplace|clock)$"];
    nwr${a}["name"]["tourism"~"^(attraction|museum|artwork|gallery)$"]; nwr${a}["name"]["historic"];
    nwr${a}["name"]["shop"~"^(supermarket|mall|department_store)$"]; way${a}["name"]["building:levels"~"^([2-9][0-9])$"];
    way${a}["name"]["highway"="pedestrian"]; nwr${a}["name"]["place"="square"];
  );out center 60;`;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12000);
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctrl.signal });
    clearTimeout(timer);
    if (!r.ok) throw new Error(r.status);
    const seen = new Set();
    const list = (await r.json()).elements
      .map((e) => ({ t: e.tags || {}, lat: e.lat ?? e.center?.lat, lng: e.lon ?? e.center?.lon }))
      .filter((e) => e.lat && e.t.name && e.t.name.toLowerCase() !== p.name.toLowerCase())
      .map((e) => { const [art, icon] = osmArt(e.t, e.t.name); return { name: e.t.name, zh: e.t['name:zh'] || e.t.name, art: `img/landmarks/${art}.svg`, icon, lat: e.lat, lng: e.lng, osm: true }; })
      .sort((x, y) => meters(p, x) - meters(p, y))
      .filter((l) => { const k = l.name.toLowerCase().replace(/\s+(station|entrance)$/, ''); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 6);
    osmLandmarks[key] = list;
    saveJson('walkOsmLm', osmLandmarks);
    return true;
  } catch (e) {
    return false; // offline or Overpass busy: the card just shows what it has
  } finally {
    osmPending.delete(key);
  }
}
const landmarkLine = (p, x) => (x.d < 35
  ? T(`${x.l.name} — right there`, `${x.l.zh}，就在旁边`)
  : T(`${x.l.name} — ${Math.round(x.d / 10) * 10} m ${compass(bearing(p, x.l))}`, `${x.l.zh}：往${compass(bearing(p, x.l))}${Math.round(x.d / 10) * 10}米`));
function findSentence(p) {
  const x = extraOf(p);
  const lm = landmarksNear(p, 2);
  const how = x && x.find ? T(x.find.en, x.find.zh) : '';
  const near = lm.length ? T(`Nearby: ${lm.map((y) => y.l.name).join(' and ')}.`, `旁边有${lm.map((y) => y.l.zh).join('和')}。`) : '';
  return [how, near].filter(Boolean).join(' ');
}
function sourceLabel(p) {
  const l = p.lists || [];
  if (l.includes('美食地图')) return T('From your friend’s food map', '来自朋友的美食地图');
  if (l.includes('Favorite places')) return T('In your Favorites', '在你的「最爱」里');
  if (l.includes('Want to go')) return T('On your Want-to-go list', '在你的「想去」清单里');
  if (isMine(p)) return T('You saved this', '你收藏过');
  return T('Suggested by Walkie', 'Walkie 推荐');
}
let plan = loadJson('mapPlan', []).filter((id) => places.some((p) => p.id === id));

// --- geometry -----------------------------------------------------------------------

function meters(a, b) {
  const R = 6371000;
  const t = Math.PI / 180;
  const h = Math.sin(((b.lat - a.lat) * t) / 2) ** 2 + Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(((b.lng - a.lng) * t) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
function bearing(a, b) {
  const t = Math.PI / 180;
  const y = Math.sin((b.lng - a.lng) * t) * Math.cos(b.lat * t);
  const x = Math.cos(a.lat * t) * Math.sin(b.lat * t) - Math.sin(a.lat * t) * Math.cos(b.lat * t) * Math.cos((b.lng - a.lng) * t);
  return ((Math.atan2(y, x) / t) + 360) % 360;
}
function compass(deg) {
  const en = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const zh = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const i = Math.round(deg / 45) % 8;
  return T(en[i], zh[i]);
}
const walkMin = (m) => Math.max(1, Math.round(m / 80)); // ~80 m a minute
const minText = (m) => { const n = walkMin(m); return T(`${n} minute${n === 1 ? '' : 's'}`, `${n}分钟`); };
function distText(m) {
  if (m < 1000) return T(`${Math.round(m / 10) * 10} m`, `${Math.round(m / 10) * 10}米`);
  return T(`${(m / 1000).toFixed(1)} km`, `${(m / 1000).toFixed(1)}公里`);
}
function insidePoly([x, y], poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]; const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const areaAt = (pt) => (typeof AREAS !== 'undefined' ? AREAS.find((a) => insidePoly([pt.lng, pt.lat], a.poly)) : null);

// --- talking -------------------------------------------------------------------------

let lastSpoken = { text: '', until: 0 };

// Voices: whatever the phone has installed. We prefer a good male voice unless you pick one.
// Better-sounding "Enhanced / Premium" voices can be downloaded on iPhone in
// Settings → Accessibility → Spoken Content → Voices.
const MALE = /\b(aaron|arthur|daniel|fred|gordon|rishi|alex|tom|evan|nathan|oliver|reed|rocko|eddy|ralph|albert|junior|lee|guy|davis|andrew|brian|christopher|eric|roger|steffan|ryan|mark|david|james|liam|male|li-?mu|yunxi|yunyang|yunjian|yunze|yunfeng|kangkang|hanhan)\b|李牧|男/i;
const FEMALE = /\b(samantha|karen|moira|tessa|kate|serena|victoria|allison|ava|susan|zoe|nicky|fiona|veena|female|ting-?ting|mei-?jia|sin-?ji|yu-?shu|xiaoxiao|xiaoyi|huihui|yaoyao|aria|jenny|michelle|emma)\b|女/i;
const NOVELTY = /bells|boing|bubbles|cellos|wobble|bad news|good news|jester|organ|superstar|trinoids|whisper|zarvox|albert|bahh|hysterical|grandma|grandpa|deranged/i;
let voiceChoice = loadJson('walkVoice', {}); // { en: voiceURI, zh: voiceURI }
const voiceLang = () => (lang === 'zh' ? /^zh[-_](CN|Hans)|^cmn|^zh$/i : /^en[-_]/i);
function voicesForLang() {
  const all = (speechSynthesis.getVoices?.() || []).filter((v) => voiceLang().test(v.lang) && !NOVELTY.test(v.name));
  const score = (v) => (MALE.test(v.name) ? 4 : 0) - (FEMALE.test(v.name) ? 2 : 0) + (/premium|enhanced|natural|neural|online/i.test(v.name) ? 3 : 0) + (/en-US|zh-CN/i.test(v.lang) ? 1 : 0) + (v.localService ? 0.5 : 0);
  return all.sort((a, b) => score(b) - score(a));
}
function currentVoice() {
  const list = voicesForLang();
  return list.find((v) => v.voiceURI === voiceChoice[lang]) || list[0] || null;
}
const voiceLabel = (v) => `${v.name.replace(/\s*\(.*?\)\s*/g, ' ').trim()}${MALE.test(v.name) ? ' ♂' : FEMALE.test(v.name) ? ' ♀' : ''}${/premium|enhanced|natural|neural/i.test(v.name) ? ' ★' : ''}`;
function renderVoicePick() {
  const sel = document.getElementById('voice-pick');
  if (!sel) return;
  const list = voicesForLang();
  const cur = currentVoice();
  sel.innerHTML = list.length
    ? list.map((v) => `<option value="${esc(v.voiceURI)}"${cur && v.voiceURI === cur.voiceURI ? ' selected' : ''}>🔊 ${esc(voiceLabel(v))}</option>`).join('')
    : `<option>🔊 ${T('Default voice', '默认声音')}</option>`;
}
function pickVoice(uri, { say = true } = {}) {
  voiceChoice[lang] = uri;
  saveJson('walkVoice', voiceChoice);
  renderVoicePick();
  if (say) { const v = currentVoice(); speak(T(`Hi, I'm ${v ? v.name.split(' ')[0] : 'Walkie'}. Let's go for a walk.`, `你好，我是 Walkie，我们去走走吧。`)); }
}
function nextVoice() {
  const list = voicesForLang();
  if (list.length < 2) return speak(T('This phone only has one voice for English. You can download more in Settings, Accessibility, Spoken Content, Voices.', '这台手机只有一个中文声音。可以在 设置 → 辅助功能 → 朗读内容 → 声音 里下载更多。'));
  const i = list.findIndex((v) => v.voiceURI === (currentVoice() || {}).voiceURI);
  pickVoice(list[(i + 1) % list.length].voiceURI);
}
try { speechSynthesis.addEventListener?.('voiceschanged', renderVoicePick); } catch (e) { /* ok */ }

function speak(text, { interrupt = true } = {}) {
  document.getElementById('said').textContent = text;
  try {
    if (interrupt) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'zh' ? 'zh-CN' : 'en-US';
    const v = currentVoice();
    if (v) u.voice = v;
    u.rate = lang === 'zh' ? 1.05 : 1.0;
    speechSynthesis.speak(u);
    lastSpoken = { text, until: performance.now() + text.length * (lang === 'zh' ? 260 : 75) + 1500 };
  } catch (e) { /* no speech on this device */ }
}

// Short spoken description of a place.
function describe(p, here) {
  const c = catOf(p.category);
  const d = here ? meters(here, p) : null;
  const close = d !== null && d < 40;
  const where = d === null ? '' : close ? T(', right here', '，就在这里') : T(`, ${distText(d)} ${compass(bearing(here, p))}`, `，往${compass(bearing(here, p))}${distText(d)}`);
  const bits = [];
  if (p.type) bits.push(lang === 'zh' ? c.zh : p.type);
  if (priceOf(p)) bits.push(priceText(p));
  if (p.rating) bits.push(T(`rated ${p.rating}`, `评分${p.rating}`));
  const x = extraOf(p);
  const hook = x ? T(` Known for ${x.hook.en}.`, `招牌是${x.hook.zh}。`) : '';
  const src = lang === 'zh' ? `${sourceLabel(p)}。` : ` ${sourceLabel(p)}.`;
  return lang === 'zh'
    ? `${p.name}${where}。${bits.length ? bits.join('，') + '。' : ''}${hook}${src}`
    : `${p.name}${where}. ${bits.length ? bits.join(', ') + '.' : ''}${hook}${src}`;
}

// --- where am I -------------------------------------------------------------------------

let here = null; // { lat, lng, acc }
let gpsWatch = null;
let demoTimer = null;
const listeners = []; // called on every position: (here) => {}
const onPosition = (fn) => listeners.push(fn);

function setHere(pos) {
  here = pos;
  listeners.forEach((fn) => { try { fn(here); } catch (e) { console.warn(e); } });
}

function useSource(value) {
  if (gpsWatch !== null) { navigator.geolocation.clearWatch(gpsWatch); gpsWatch = null; }
  clearInterval(demoTimer);
  if (value === 'gps') {
    if (!navigator.geolocation) { whereText(T('This browser has no GPS — use a 🧪 pretend spot.', '这个浏览器不能定位，请选一个🧪模拟位置。')); return; }
    whereText(T('Finding you…', '正在定位…'));
    gpsWatch = navigator.geolocation.watchPosition(
      (p) => setHere({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }),
      (err) => whereText(err.code === 1
        ? T('Location is blocked — allow it in the browser settings, or pick a 🧪 pretend spot.', '定位被拒绝了，请在浏览器设置里允许，或选一个🧪模拟位置。')
        : T('Can\'t find you right now — try outside, or pick a 🧪 pretend spot.', '暂时定位不到，到室外试试，或选一个🧪模拟位置。')),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    );
  } else if (value === 'walk:23rd') {
    // 🧪 Demo walk: SVA → along 23rd St → Lysée on 21st → back up to Madison Square Park.
    Object.keys(told).forEach((k) => delete told[k]);
    demoWalk(DEMO_23RD, 1.4 * 5);
  } else {
    const [lat, lng] = value.slice(5).split(',').map(Number);
    setHere({ lat, lng, acc: 5, demo: true });
  }
}
const DEMO_23RD = [ // [lng, lat]
  [-73.99290, 40.74295], [-73.99050, 40.74195], [-73.98990, 40.74150],
  [-73.99040, 40.74020], [-73.98920, 40.73975], [-73.98820, 40.73925], [-73.98720, 40.73975],
  [-73.98780, 40.74055], [-73.98800, 40.74200],
];
// Pretend to walk along a line of points (used by "demo walk" in navigation).
function demoWalk(coords, speed = 1.4 * 4) {
  clearInterval(demoTimer);
  let i = 0;
  let pos = { lng: coords[0][0], lat: coords[0][1] };
  demoTimer = setInterval(() => {
    let step = speed * 0.5; // meters per tick (0.5 s)
    while (step > 0 && i < coords.length - 1) {
      const next = { lng: coords[i + 1][0], lat: coords[i + 1][1] };
      const d = meters(pos, next);
      if (d <= step) { pos = next; i++; step -= d; } else {
        const f = step / d;
        pos = { lat: pos.lat + (next.lat - pos.lat) * f, lng: pos.lng + (next.lng - pos.lng) * f };
        step = 0;
      }
    }
    setHere({ ...pos, acc: 5, demo: true });
    if (i >= coords.length - 1) clearInterval(demoTimer);
  }, 500);
}

function whereText(t) { document.getElementById('where-text').textContent = t; }

// --- map (light, simple) ------------------------------------------------------------

const map = new maplibregl.Map({
  container: 'map',
  style: {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { land: { type: 'geojson', data: LAND } },
    layers: [
      { id: 'water', type: 'background', paint: { 'background-color': '#D6E2F5' } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': '#F4F6FA' } },
      { id: 'shore', type: 'line', source: 'land', paint: { 'line-color': '#C9D6EC', 'line-width': 1 } },
    ],
  },
  center: [-73.95, 40.74],
  zoom: 11,
  attributionControl: false,
});
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'OpenStreetMap · OpenFreeMap · NYC DCP' }));
map.on('error', () => {}); // offline: streets just don't show
map.on('load', () => {
  try {
    map.addSource('omt', { type: 'vector', url: 'https://tiles.openfreemap.org/planet' });
    map.addLayer({ id: 'parks', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#DDEFD9' } }, 'shore');
    map.addLayer({ id: 'roads-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 13, filter: ['in', ['get', 'class'], ['literal', ['minor', 'tertiary', 'service', 'path']]], paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1, 17, 8] } });
    map.addLayer({ id: 'roads-major', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 10, filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'trunk', 'motorway']]], paint: { 'line-color': '#FFFFFF', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 17, 12] } });
    map.addLayer({ id: 'buildings-3d', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 14.5,
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#E8EDF7', 60, '#D3DCEE', 200, '#B9C7E6'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.5, ['coalesce', ['get', 'render_height'], 10]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 0.85,
      } });
    map.addLayer({ id: 'street-names', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14.5, layout: { 'symbol-placement': 'line', 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 11 }, paint: { 'text-color': '#8A94A6', 'text-halo-color': '#fff', 'text-halo-width': 1.4 } });
  } catch (e) { /* no streets */ }
  map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'route-halo', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9 } });
  map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3D6FE6', 'line-width': 5 } });
});

const meEl = document.createElement('div');
meEl.className = 'me';
meEl.setAttribute('role', 'img');
meEl.setAttribute('aria-label', 'You are here');
const meMarker = new maplibregl.Marker({ element: meEl });
meEl.setAttribute('aria-label', 'You are here');
let followMe = true;
map.on('dragstart', () => { followMe = false; });

const pins = new Map();
// `list` gets numbers (today's stops); `extra` are plain pins (places you could add).
function drawPins(list, extra = []) {
  const more = extra.filter((p) => !list.includes(p));
  const keep = new Set([...list, ...more].map((p) => p.id));
  if (selected) keep.add(selected.id);
  const base = [...list, ...more];
  const all = selected && !base.includes(selected) ? [...base, selected] : base;
  for (const [id, m] of pins) if (!keep.has(id)) { m.remove(); pins.delete(id); }
  all.forEach((p, i) => {
    let m = pins.get(p.id);
    if (!m) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin';
      el.innerHTML = `<span>${catOf(p.category).icon}</span><b></b>`;
      el.setAttribute('aria-label', `${p.name}, ${catOf(p.category).en}`);
      el.addEventListener('click', (e) => { e.stopPropagation(); if (typeof openRadial === 'function') openRadial(p); else choose(p, true); });
      m = new maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(map);
      el.setAttribute('aria-label', `${p.name}, ${catOf(p.category).en}`);
      pins.set(p.id, m);
    }
    const el = m.getElement();
    const n = list.indexOf(p);
    el.querySelector('b').textContent = n >= 0 ? n + 1 : '';
    el.querySelector('b').hidden = n < 0;
    el.classList.toggle('sel', !!selected && selected.id === p.id);
    el.classList.toggle('stop', n >= 0);
  });
}

// --- the sheet: drag up / down -------------------------------------------------------

const sheet = document.getElementById('sheet');
const SNAP = () => {
  const h = sheet.offsetHeight;
  return { full: 0, half: Math.round(h * 0.42), peek: h - 82 }; // peek: just the mic and “Ask me to plan your day”
};
let sheetState = 'half';
// The sheet is as tall as the space under the header, so "full" never covers the mode switch.
function sizeSheet() {
  const top = document.querySelector('.top').getBoundingClientRect().bottom + 52;
  sheet.style.height = `${Math.round(innerHeight - top)}px`;
}
function setSheet(state) {
  sizeSheet();
  sheetState = state;
  document.body.dataset.sheet = state;
  const y = SNAP()[state];
  sheet.style.setProperty('--sheet-y', `${y}px`);
  document.documentElement.style.setProperty('--sheet-visible', `${sheet.offsetHeight - y}px`);
  sheet.querySelector('.grab').setAttribute('aria-expanded', String(state !== 'peek'));
}
(() => {
  let start = null;
  const down = (e) => {
    start = { y: e.clientY, base: SNAP()[sheetState], t: performance.now() };
    sheet.classList.add('dragging');
    e.target.setPointerCapture?.(e.pointerId);
  };
  const move = (e) => {
    if (!start) return;
    const y = Math.max(0, Math.min(SNAP().peek, start.base + e.clientY - start.y));
    sheet.style.setProperty('--sheet-y', `${y}px`);
  };
  const up = (e) => {
    if (!start) return;
    const dy = e.clientY - start.y;
    const v = dy / Math.max(1, performance.now() - start.t); // px per ms
    const y = start.base + dy;
    sheet.classList.remove('dragging');
    start = null;
    if (Math.abs(dy) < 6) { setSheet(sheetState === 'peek' ? 'half' : sheetState); return; } // tap
    const s = SNAP();
    if (v > 0.6) setSheet(sheetState === 'full' ? 'half' : 'peek');
    else if (v < -0.6) setSheet(sheetState === 'peek' ? 'half' : 'full');
    else setSheet(Object.entries(s).sort((a, b) => Math.abs(a[1] - y) - Math.abs(b[1] - y))[0][0]);
  };
  for (const el of [sheet.querySelector('.grab'), document.getElementById('caption')]) {
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  // Keyboard / screen reader: Enter or Space on the handle steps peek → half → full → peek.
  sheet.querySelector('.grab').addEventListener('click', (e) => { if (e.detail === 0) setSheet({ peek: 'half', half: 'full', full: 'peek' }[sheetState]); });
  window.addEventListener('resize', () => setSheet(sheetState));
})();

// --- the two modes ---------------------------------------------------------------------

let mode = 'plan'; // one screen now: today's plan (finding places is part of it)
function setMode() { // kept for older callers: there is only the plan now
  mode = 'plan';
  if (typeof renderDay === 'function') renderDay();
  if (sheetState === 'peek') setSheet('half');
}

// --- nearby list (Explore) ----------------------------------------------------------------

let filter = 'all'; // a category id, 'fun', 'see' or 'all'
let lastList = []; // what the list (and the last spoken answer) showed
let listCursor = 0;
let selected = null;

function inFilter(p, f = filter) {
  if (f === 'all') return true;
  if (GROUPS[f]) return GROUPS[f].cats.includes(p.category);
  return p.category === f;
}
function nearby(f = filter, n = 8) {
  if (!here) return [];
  return places.filter((p) => inFilter(p, f))
    .map((p) => ({ p, d: meters(here, p) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, n);
}

const CHIP_LIST = () => [{ id: 'all', icon: '📍', en: 'All', zh: '全部' }, { id: 'fun', ...GROUPS.fun }, { id: 'see', ...GROUPS.see }, ...CATS.filter((c) => c.id !== 'other')];
function chipsHtml(active) {
  return CHIP_LIST().map((c) => `<button type="button" data-f="${c.id}" class="${active === c.id ? 'on' : ''}">${c.icon} ${T(c.en, c.zh)}</button>`).join('');
}
function renderChips() { document.getElementById('chips').innerHTML = chipsHtml(filter); }
document.getElementById('chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (b) setFilter(b.dataset.f);
});
function setFilter(f) {
  filter = f;
  if (typeof planFilter !== 'undefined') planFilter = f;
  listCursor = 0;
  renderChips();
  renderList();
}

function rowHtml(p, d, extra = '') {
  return `<li class="${selected && selected.id === p.id ? 'on' : ''}" data-id="${p.id}">
      ${extraOf(p) ? `<span class="ic photo" style="background-image:url('${extraOf(p).photos[0]}')" aria-hidden="true"></span>` : `<span class="ic">${catOf(p.category).icon}</span>`}
      <span class="nm"><b>${esc(p.name)}</b><small>${esc([priceOf(p) ? priceText(p).replace(/ per person|人均 /g, '') : '', p.type, p.rating ? `★ ${p.rating}` : ''].filter(Boolean).join(' · '))}</small></span>
      <span class="dist">${d === null ? '' : `${distText(d)}<small>${T(`${walkMin(d)} min`, `${walkMin(d)}分钟`)}</small>`}</span>
      <button type="button" class="add ${plan.includes(p.id) ? 'in' : ''}" data-add="${p.id}" aria-label="${T('Add to plan', '加进行程')}">${plan.includes(p.id) ? '✓' : '+'}</button>${extra}
    </li>`;
}

function renderList() {
  const rows = nearby();
  lastList = rows.map((r) => r.p);
  const box = document.getElementById('nearby');
  box.innerHTML = !here ? `<li class="empty">${T('Finding you…', '正在定位…')}</li>`
    : rows.length ? rows.map(({ p, d }) => rowHtml(p, d)).join('') : `<li class="empty">${T('Nothing saved in this group yet.', '这一类还没有收藏的地方。')}</li>`;
  if (typeof renderPlanPick === 'function') renderPlanPick();
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function onListClick(e) {
  const add = e.target.closest('[data-add]');
  const row = e.target.closest('[data-id]');
  const p = places.find((x) => x.id === (add ? add.dataset.add : row && row.dataset.id));
  if (!p) return;
  if (add) { togglePlan(p); return; }
  choose(p, true);
}
document.getElementById('nearby').addEventListener('click', onListClick);

// --- a picked place: card + left rail with times ----------------------------------------------

let way = 'walk'; // how you'd go: 'walk' | 'transit'
let travel = null; // travelTo() result for the selected place

// Landmarks live on the map all the time, like little 3D decorations of the
// neighbourhood (from street level, zoom 14.5+). Opening a place makes the
// ones nearest to it bigger, with their names.
const lmMarkers = new Map(); // landmark name -> { m, el }
function ambientLandmarks() {
  const extra = Object.values(osmLandmarks).flat();
  return (typeof LANDMARKS === 'undefined' ? [] : LANDMARKS).concat(extra);
}
function placeLandmarks() {
  ambientLandmarks().forEach((l) => {
    const k = `${l.name}|${l.lat.toFixed(4)}`;
    if (lmMarkers.has(k)) return;
    const el = document.createElement('div');
    el.className = 'lm';
    el.innerHTML = `${l.art ? `<img src="${l.art}" alt="" width="46" height="46">` : ''}<b>${l.art ? '' : `${l.icon} `}${esc(T(l.name, l.zh))}</b>`;
    lmMarkers.set(k, { m: new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([l.lng, l.lat]).addTo(map), el, l });
  });
}
function lmZoom() {
  const z = map.getZoom();
  document.body.classList.toggle('lm-off', z < 14.5);
  document.body.classList.toggle('lm-names', z >= 16.3);
}
map.on('zoom', lmZoom);
map.on('load', () => { placeLandmarks(); lmZoom(); });
function showLandmarks(p) {
  placeLandmarks(); // picks up any just found on OpenStreetMap
  const hot = new Set(p ? landmarksNear(p).map(({ l }) => `${l.name}|${l.lat.toFixed(4)}`) : []);
  lmMarkers.forEach(({ el }, k) => el.classList.toggle('hot', hot.has(k)));
  document.body.classList.toggle('lm-focus', hot.size > 0);
}
function relabelLandmarks() {
  lmMarkers.forEach(({ el, l }) => { const b = el.querySelector('b'); if (b) b.textContent = `${l.art ? '' : `${l.icon} `}${T(l.name, l.zh)}`; });
}
// Drop the sheet and zoom the map to the place and the landmarks around it.
function seeLandmarks(p) {
  if (!p) return;
  setSheet('peek');
  const pts = [[p.lng, p.lat], ...landmarksNear(p).map(({ l }) => [l.lng, l.lat])];
  const bb = pts.reduce((b, c) => b.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0]));
  followMe = false;
  map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 }); // earlier eases leave padding behind, which can make a fit impossible
  map.fitBounds(bb, { padding: { top: 120, left: 60, right: 60, bottom: sheet.offsetHeight - SNAP().peek + 90 }, maxZoom: 17.5, duration: 700 });
  map.once('moveend', () => map.easeTo({ pitch: 52, duration: 900 })); // tilt: like standing on the street
  speak(findSentence(p));
}
function choose(p, tell) {
  showLandmarks(p);
  if (askFor && askFor.id !== p.id) closeAsk(); // you picked something else
  selected = p;
  followMe = false;
  map.easeTo({ center: [p.lng, p.lat], zoom: Math.max(map.getZoom(), 15), duration: 600, padding: { bottom: sheet.offsetHeight - SNAP().half } });
  travel = here && typeof travelTo === 'function' ? travelTo(here, p) : null;
  way = travel && travel.transit && travel.walkMin > 25 ? 'transit' : 'walk';
  // ("take me there" right after the train: you're close now, so it's walking again)
  renderPlaceCard();
  renderList();
  if (extraOf(p)) setSheet('full'); else if (sheetState === 'peek') setSheet('half');
  if (tell) speak(describe(p, here) + travelSentence());
  const look = fetchOsmLandmarks(p);
  if (osmPending.has(osmKey(p))) renderPlaceCard(); // show "looking for landmarks…"
  look.then((found) => {
    if (found === null || selected !== p) return;
    if (found) showLandmarks(p);
    const card = document.getElementById('place-card');
    const top = card.scrollTop;
    renderPlaceCard(); // swaps "looking…" for the landmarks (or nothing)
    card.scrollTop = top;
  });
}
function unchoose() {
  showLandmarks(null);
  if (map.getPitch() > 0) map.easeTo({ pitch: 0, duration: 500 });
  selected = null;
  travel = null;
  renderPlaceCard();
  renderList();
}

function travelSentence() {
  if (!travel) return '';
  const w = ` ${T(`About ${travel.walkMin} minute${travel.walkMin === 1 ? '' : 's'} on foot.`, `走路大约${travel.walkMin}分钟。`)}`;
  if (!travel.transit || travel.walkMin <= 25) return w;
  return `${travel.walkMin <= 60 ? w : ''} ${T(`By train about ${travel.transit.minutes} minutes — ${travel.transit.catchText}.`, `坐车大约${travel.transit.minutes}分钟——${travel.transit.catchText}。`)}`;
}

function renderPlaceCard() {
  const card = document.getElementById('place-card');
  const rail = document.getElementById('rail');
  document.body.classList.toggle('has-rail', !!selected);
  document.body.classList.toggle('has-card', !!selected);
  if (!selected) { card.hidden = true; rail.hidden = true; return; }
  const p = selected;
  const d = here ? meters(here, p) : null;
  const t = travel && travel.transit;
  card.hidden = false;
  const x = extraOf(p);
  const facts = [d === null ? '' : `${distText(d)} · ${T(`${walkMin(d)} min walk`, `走路${walkMin(d)}分钟`)}`, p.rating ? `${p.rating}★` : ''].filter(Boolean).join(' · ');
  const pr = priceOf(p);
  const photos = x ? x.photos : [];
  card.innerHTML = `
    <button type="button" class="pc-close" aria-label="${T('Close', '关闭')}">✕</button>
    ${photos.length ? `<div class="pc-photos" tabindex="0" aria-label="${T('Photos', '照片')}">${photos.map((src, i) => `<img src="${src}" alt="${esc(p.name)} ${i + 1}" loading="lazy">`).join('')}</div>
      ${photos.length > 1 ? `<div class="pc-dots">${photos.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
      <span class="pc-credit">${T('Photos: web', '图片来自网络')}</span>`
    : `<div class="pc-noimg" aria-hidden="true">${catOf(p.category).icon}</div>`}
    <div class="pc-body">
      <h2>${esc(p.name)}</h2>
      <div class="pc-sub">${esc(facts)}</div>
      ${pr ? `<div class="pc-price"><b>${esc(T(pr.label.en, pr.label.zh))}</b>${pr.detail ? `<small>${esc(T(pr.detail.en, pr.detail.zh))}</small>` : ''}</div>` : ''}
      <div class="pc-src">♡ ${esc(sourceLabel(p))}</div>
      ${x ? `<p class="pc-why">${esc(T(x.why.en, x.why.zh))}</p><div class="pc-try"><b>${T('Try', '推荐')}</b> ${esc(T(x.try.en, x.try.zh))}</div>` : ''}
      ${(() => {
        const lm = landmarksNear(p);
        if (!lm.length && osmPending.has(osmKey(p))) return `<div class="pc-around"><h3>${T('How to spot it', '怎么找到它')}</h3>${x && x.find ? `<p>${esc(T(x.find.en, x.find.zh))}</p>` : ''}<p class="pc-looking">${T('Looking for landmarks nearby…', '正在找附近的地标…')}</p></div>`;
        if (!lm.length && !(x && x.find)) return '';
        return `<div class="pc-around"><h3>${T('How to spot it', '怎么找到它')}</h3>
          ${x && x.find ? `<p>${esc(T(x.find.en, x.find.zh))}</p>` : ''}
          ${lm.length ? `<ul>${lm.map((y) => `<li>${y.l.art ? `<img src="${y.l.art}" alt="" width="40" height="40">` : `<span aria-hidden="true">${y.l.icon}</span>`}<span>${esc(landmarkLine(p, y))}</span></li>`).join('')}</ul>
            <button type="button" class="pc-seemap" data-act="see-landmarks">${T('See them on the map', '在地图上看')} ↓</button>` : ''}
        </div>`;
      })()}
      ${way === 'transit' && t ? `<div class="pc-catch">🚆 ${esc(t.chip)} <span>→ ${clock(t.arrive)}</span></div>` : ''}
      <div class="pc-btns">
        <a class="pc-go" data-act="maps" href="${mapsUrl(p)}" target="_blank" rel="noopener">Google Maps ↗</a>
        <button type="button" data-act="plan" class="ghost">${plan.includes(p.id) ? T('✓ In today’s plan', '✓ 已在今天的行程') : T('+ Add to today', '+ 加进今天')}</button>
      </div>
    </div>`;
  const strip = card.querySelector('.pc-photos');
  if (strip) strip.addEventListener('scroll', () => {
    const i = Math.round(strip.scrollLeft / strip.clientWidth);
    card.querySelectorAll('.pc-dots i').forEach((dot, k) => dot.classList.toggle('on', k === i));
  }, { passive: true });
  rail.hidden = false;
  const fmt = (m) => (m > 90 ? `${(m / 60).toFixed(1)}h` : `${m}′`);
  document.getElementById('rail-walk').textContent = travel ? fmt(travel.walkMin) : '–';
  document.getElementById('rail-walk-l').textContent = T('walk', '步行');
  document.getElementById('rail-transit').textContent = t ? fmt(t.minutes) : '–';
  document.getElementById('rail-transit-l').textContent = T('train', '坐车');
  rail.querySelectorAll('[data-way]').forEach((b) => b.classList.toggle('on', b.dataset.way === way));
  rail.querySelector('[data-way="transit"]').disabled = !t;
}
document.getElementById('place-card').addEventListener('click', (e) => {
  if (e.target.closest('.pc-close')) return unchoose();
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'plan') togglePlan(selected);
  if (act === 'see-landmarks') seeLandmarks(selected);
});
document.getElementById('rail').addEventListener('click', (e) => {
  if (e.target.closest('.rail-close')) return unchoose();
  const b = e.target.closest('[data-way]');
  if (!b || b.disabled) return;
  way = b.dataset.way;
  renderPlaceCard();
  if (way === 'transit' && travel?.transit) speak(`${travel.transit.catchText}. ${T(`You'd arrive at ${clock(travel.transit.arrive)}.`, `${clock(travel.transit.arrive)}到。`)}`);
});

// "Go": Walkie doesn't do turn-by-turn. It says roughly where it is and hands off to Google Maps.
function mapsUrl(p) {
  const dest = encodeURIComponent(p.address ? `${p.name}, ${p.address}` : p.name);
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}&travelmode=${way === 'transit' ? 'transit' : 'walking'}`;
}
function goSelected() {
  const p = selected;
  if (!p) return;
  const t = travel && travel.transit;
  const d = here ? meters(here, p) : null;
  let say;
  if (way === 'transit' && t) {
    say = T(`${p.name} is about ${t.minutes} minutes away by train. ${t.catchText}.`, `${p.name}坐车大约${t.minutes}分钟。${t.catchText}。`);
  } else if (d !== null && d < 40) {
    say = T(`${p.name} is right here.`, `${p.name}就在这里。`);
  } else if (d !== null) {
    say = T(`${p.name} is about ${minText(d)} ${compass(bearing(here, p))} on foot.`, `${p.name}往${compass(bearing(here, p))}走大约${minText(d)}。`);
  } else say = p.name;
  speak(`${say} ${T('Tap “Google Maps” on the card for directions.', '点卡片上的「Google Maps」看路线。')}`);
  renderPlaceCard();
  const go = document.querySelector('#place-card .pc-go');
  if (go) { go.classList.remove('pulse'); void go.offsetWidth; go.classList.add('pulse'); }
  if (sheetState !== 'full') setSheet('full');
}

function togglePlan(p) {
  if (!p) { speak(T('Which place? Pick one first.', '要加哪个地方？先选一个。')); return; }
  if (plan.includes(p.id)) {
    plan = plan.filter((id) => id !== p.id);
    saveJson('mapPlan', plan);
    speak(T(`Removed ${p.name} from your plan.`, `已把${p.name}从行程里拿掉。`));
  } else {
    addToPlan(p);
    return;
  }
  afterPlanChange();
}
function addToPlan(p) {
  if (!p) { speak(T('Which place? Pick one first.', '要加哪个地方？先选一个。')); return; }
  if (plan.includes(p.id)) { speak(T(`${p.name} is already in your plan.`, `${p.name}已经在行程里了。`)); return; }
  plan = [...plan, p.id];
  saveJson('mapPlan', plan);
  saveJson('mapArranged', false);
  afterPlanChange();
  speak(T(`Added ${p.name} to today. ${plan.length} stop${plan.length === 1 ? '' : 's'} so far.`, `已把${p.name}加进今天，现在一共${plan.length}站。`));
  toast(p);
}
// "Added to today" toast with a summary of the day and a shortcut to the plan.
let toastTimer = null;
function toast(p) {
  const el = document.getElementById('toast');
  const sum = typeof daySummary === 'function' ? daySummary() : '';
  el.innerHTML = `<span><b>${T('Added to today', '已加进今天')}</b>${esc(sum)}</span><button type="button" data-act="view-plan">${T('See today', '看今天')}</button>`;
  el.hidden = false;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 5000);
}
document.getElementById('toast').addEventListener('click', (e) => {
  if (!e.target.closest('[data-act="view-plan"]')) return;
  document.getElementById('toast').hidden = true;
  unchoose();
  setSheet('full');
  document.querySelector('[data-pane="plan"]').scrollTo({ top: 0, behavior: 'smooth' });
});
function updatePlanTab() {
  const b = document.querySelector('.modes [data-mode="plan"]');
  if (!b) return;
  b.innerHTML = `${T('Plan my day', '规划行程')}${plan.length ? ` <span class="badge" aria-label="${plan.length} ${T('stops', '站')}">${plan.length}</span>` : ''}`;
}
function afterPlanChange() {
  updatePlanTab();
  if (typeof drawPlanRoute === 'function') drawPlanRoute({ fit: true });
  renderList();
  renderPlaceCard();
  if (typeof renderDay === 'function') renderDay();
}

// --- passing a saved place: "want to go?" --------------------------------------------------

let alertsOn = loadJson('walkAlerts', true);
const ALERT = { radius: 120, quietMs: 45 * 60 * 1000, gapMs: 40 * 1000, demoGapMs: 12 * 1000 };
const told = loadJson('walkTold', {}); // place id -> time last told
let lastAlertAt = 0;
let askFor = null;

let awake = null;
async function keepAwake() {
  try {
    if (!alertsOn || document.visibilityState !== 'visible' || awake) return;
    awake = await navigator.wakeLock?.request('screen');
    awake?.addEventListener?.('release', () => { awake = null; });
  } catch (e) { awake = null; }
}
document.addEventListener('visibilitychange', keepAwake);
function setAlerts(on) {
  alertsOn = on;
  saveJson('walkAlerts', on);
  const b = document.getElementById('alert-btn');
  b.textContent = on ? T('🔔 Tell me what I pass', '🔔 经过时提醒我') : T('🔕 Quiet', '🔕 不提醒');
  b.classList.toggle('off', !on);
  if (on) keepAwake(); else { try { awake?.release(); } catch (e) { /* ok */ } awake = null; }
}
document.getElementById('voice-pick').addEventListener('change', (e) => pickVoice(e.target.value));
document.getElementById('alert-btn').addEventListener('click', () => {
  setAlerts(!alertsOn);
  speak(alertsOn ? T('I\'ll tell you when you pass a saved place.', '经过收藏的地方时我会提醒你。') : T('Okay, I\'ll stay quiet.', '好的，我不主动提醒了。'));
});

function maybeAlert() {
  if (!alertsOn || !here || navActive() || speechSynthesis.speaking) return;
  const now = Date.now();
  if (now - lastAlertAt < (here.demo ? ALERT.demoGapMs : ALERT.gapMs)) return;
  const hit = places
    .map((p) => ({ p, d: meters(here, p) }))
    .filter(({ p, d }) => isMine(p) && p.category !== 'other' && d <= ALERT.radius && (typeof onTodaysWay !== 'function' || onTodaysWay(p)) && !(now - (told[p.id] || 0) < ALERT.quietMs))
    .sort((a, b) => a.d - b.d)[0];
  if (!hit) return;
  told[hit.p.id] = now;
  saveJson('walkTold', told);
  lastAlertAt = now;
  askGo(hit.p, T(`Heads up — ${describe(hit.p, here)} Want to go?`, `提醒你——${describe(hit.p, here)}想去吗？`));
}

// A place pops up while you walk: photo, why, price — Look / + Today / Not now. It also says it.
function askGo(p, sentence) {
  askFor = p;
  if (selected && selected.id !== p.id) unchoose();
  const d = here ? meters(here, p) : null;
  const x = extraOf(p);
  const card = document.getElementById('ask-card');
  document.getElementById('ask-text').innerHTML = `
    ${x ? `<img class="ask-img" src="${x.photos[0]}" alt="">` : `<span class="ask-img ask-ic">${catOf(p.category).icon}</span>`}
    <span class="ask-main">
      <small class="ask-kicker">${(plan.length ? T('On today’s way · one of your saves', '今天的路上 · 你收藏过的') : T('Nearby · one of your saves', '附近 · 你收藏过的'))}</small>
      <b>${esc(p.name)}</b>
      <small>${[d === null || d < 40 ? T('Right here', '就在旁边') : `${distText(d)} ${T('away', '远')}`, priceOf(p) ? priceText(p) : ''].filter(Boolean).map(esc).join(' · ')}</small>
      ${x ? `<small class="ask-hook">${esc(T(x.hook.en, x.hook.zh))}</small>` : ''}
    </span>`;
  document.getElementById('ask-yes').textContent = T('Look', '看看');
  document.getElementById('ask-add').textContent = plan.includes(p.id) ? T('✓ Today', '✓ 已加') : T('+ Today', '+ 今天');
  document.getElementById('ask-no').textContent = T('Not now', '下次吧');
  document.getElementById('ask-no').setAttribute('aria-label', T('Not now', '下次吧'));
  card.hidden = false;
  card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
  pins.get(p.id)?.getElement().classList.add('ping');
  speak(sentence);
}
function closeAsk() {
  if (askFor) pins.get(askFor.id)?.getElement().classList.remove('ping');
  document.getElementById('ask-card').hidden = true;
  askFor = null;
}
document.getElementById('ask-yes').addEventListener('click', () => {
  const p = askFor; closeAsk();
  if (!p) return;
  choose(p, false);
  setSheet('full');
  const x = extraOf(p);
  speak(x ? `${p.name}${T('. ', '。')}${T(x.why.en, x.why.zh)}` : describe(p, here));
});
document.getElementById('ask-add').addEventListener('click', () => { const p = askFor; closeAsk(); if (p && !plan.includes(p.id)) addToPlan(p); });
document.getElementById('ask-no').addEventListener('click', () => { closeAsk(); speak(T('Okay.', '好的。')); });

// --- every new position ------------------------------------------------------------------------

let lastListAt = 0;
let lastListHere = null;
onPosition((pos) => {
  meMarker.setLngLat([pos.lng, pos.lat]).addTo(map);
  meEl.classList.toggle('demo', !!pos.demo);
  if (followMe) map.easeTo({ center: [pos.lng, pos.lat], zoom: Math.max(map.getZoom(), 15), duration: 500, padding: { bottom: sheet.offsetHeight - SNAP()[sheetState] } });
  const a = areaAt(pos);
  whereText(`${pos.demo ? '🧪 ' : ''}${a ? a.label : T('New York', '纽约')}${pos.acc && !pos.demo ? ` · ±${Math.round(pos.acc)}m` : ''}`);
  if (!lastListHere || meters(lastListHere, pos) > 15 || Date.now() - lastListAt > 10000) {
    lastListHere = pos;
    lastListAt = Date.now();
    renderList();
  }
  maybeAlert();
});

// --- start ----------------------------------------------------------------------------------------

function setLang(l) {
  lang = l;
  try { localStorage.setItem('walkLang', l); } catch (e) { /* ok */ }
  document.getElementById('lang-btn').textContent = l === 'zh' ? 'EN' : '中';
  document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en';
  document.getElementById('lang-btn').setAttribute('aria-label', l === 'zh' ? 'Switch to English' : '切换到中文');
  updatePlanTab();
  relabelLandmarks();
  document.getElementById('heard').textContent = T('Ask me to plan your day', '点一下，让我帮你安排今天');
  setAlerts(alertsOn);
  renderVoicePick();
  renderChips();
  renderList();
  renderPlaceCard();
  if (typeof renderDay === 'function') renderDay();
  if (typeof setVoiceLang === 'function') setVoiceLang();
}
document.getElementById('lang-btn').addEventListener('click', () => {
  setLang(lang === 'zh' ? 'en' : 'zh');
  speak(T('English.', '好的，说中文。'));
});
document.getElementById('loc-source').addEventListener('change', (e) => {
  followMe = true;
  try { localStorage.setItem('walkSource', e.target.value); } catch (er) { /* ok */ }
  useSource(e.target.value);
});
document.querySelectorAll('#start [data-lang]').forEach((b) => b.addEventListener('click', () => {
  keepAwake();
  document.getElementById('start').hidden = true;
  setLang(b.dataset.lang);
  setSheet('half');
  const src = (() => { try { return localStorage.getItem('walkSource') || 'gps'; } catch (e) { return 'gps'; } })();
  const sel = document.getElementById('loc-source');
  sel.value = src;
  if (sel.value !== src) sel.value = 'gps'; // an old pretend spot that's no longer listed
  useSource(sel.value);
  speak(T('Hi! What do you feel like today? Say “something sweet” or “add Lysée”, and I\'ll plan the route.', '你好！今天想做什么？可以说“想吃甜的”或者“把 Lysée 加进来”，我来帮你排路线。'));
}));
setAlerts(alertsOn);
renderChips();
requestAnimationFrame(() => setSheet('half'));
