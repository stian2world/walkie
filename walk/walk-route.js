// Today's route on the map: walking legs follow real streets (Mapbox Directions, walking profile),
// PATH and subway legs are dashed lines. Without a Mapbox token it falls back to the free
// OpenStreetMap foot router, then to a straight line.

// Your Mapbox public token comes from settings.js, or from ?mapbox=pk.… in the address bar (remembered).
const MAPBOX_TOKEN = (() => {
  try {
    const q = new URLSearchParams(location.search).get('mapbox');
    if (q && q.startsWith('pk.')) localStorage.setItem('walkMapbox', q);
    const saved = localStorage.getItem('walkMapbox');
    if (saved && saved.startsWith('pk.')) return saved;
  } catch (e) { /* ok */ }
  const t = typeof WALKIE_SETTINGS !== 'undefined' ? WALKIE_SETTINGS.mapboxToken : '';
  return t && t.startsWith('pk.') ? t : '';
})();

const walkCache = new Map(); // "lng,lat;lng,lat" -> [[lng, lat], …]
let routeEngine = MAPBOX_TOKEN ? 'mapbox' : 'osm';

async function walkPath(a, b) {
  const key = `${a.lng.toFixed(5)},${a.lat.toFixed(5)};${b.lng.toFixed(5)},${b.lat.toFixed(5)}`;
  if (walkCache.has(key)) return walkCache.get(key);
  const urls = [];
  if (MAPBOX_TOKEN) urls.push(`https://api.mapbox.com/directions/v5/mapbox/walking/${key}?geometries=geojson&overview=full&access_token=${encodeURIComponent(MAPBOX_TOKEN)}`);
  urls.push(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${key}?overview=full&geometries=geojson`);
  for (const url of urls) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const coords = data.routes && data.routes[0] && data.routes[0].geometry.coordinates;
      if (coords && coords.length > 1) {
        routeEngine = url.includes('mapbox') ? 'mapbox' : 'osm';
        walkCache.set(key, coords);
        return coords;
      }
    } catch (e) { /* try the next one */ }
  }
  return [[a.lng, a.lat], [b.lng, b.lat]]; // straight line
}

// Official line colours. Grove St → 23rd St is the Journal Square–33rd St line (yellow).
const LINES = {
  PATH_JSQ33: { name: 'PATH · Journal Sq–33rd St', short: 'PATH', color: '#FF9900' },
  SUBWAY: { name: 'Subway (line not known yet)', short: 'Subway', color: '#808183' },
};
let goFrom = null; // set by "Go": today's route starts where you are instead of at home

// Same choices as the timetable: walk if it's close, otherwise PATH across the river and subway for far hops.
function planSegments(stops, start = HOME) {
  const pts = [start, ...stops, HOME];
  const segs = [];
  const near = (a, b) => meters(a, b) <= 2000;
  const hop = (a, b) => segs.push(near(a, b) ? { mode: 'walk', a, b } : { mode: 'ride', a, b, line: 'SUBWAY', board: { name: T('Nearest subway', '最近的地铁站'), lat: a.lat, lng: a.lng } });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const aNJ = a === HOME || inNJ(a);
    const bNJ = b === HOME || inNJ(b);
    if (aNJ === bNJ) { hop(a, b); continue; }
    if (aNJ) { // over to New York
      const { s } = bestStation(b);
      if (meters(a, GROVE) > 60) segs.push({ mode: 'walk', a, b: GROVE });
      segs.push({ mode: 'ride', a: GROVE, b: s, line: 'PATH_JSQ33', board: { name: 'Grove St', lat: GROVE.lat, lng: GROVE.lng }, timetable: 'GROVE_TO_33RD', to: s.name });
      hop(s, b);
    } else { // back to New Jersey
      const { s } = bestStation(a);
      hop(a, s);
      segs.push({ mode: 'ride', a: s, b: GROVE, line: 'PATH_JSQ33', board: { name: s.name, lat: s.lat, lng: s.lng }, timetable: 'TWENTY_THIRD_TO_GROVE', to: 'Grove St', from23: s.name !== '23rd St' });
      if (meters(GROVE, b) > 60) segs.push({ mode: 'walk', a: GROVE, b });
    }
  }
  return segs;
}

let planLine = []; // every point of today's route, for "is this place on my way?"
let routeDrawId = 0;

function mapReady(fn, tries = 0) {
  if (map.getSource('plan-walk')) fn();
  else if (tries < 100) setTimeout(() => mapReady(fn, tries + 1), 150);
}

map.on('load', () => {
  const empty = { type: 'FeatureCollection', features: [] };
  map.addSource('plan-walk', { type: 'geojson', data: empty });
  map.addSource('plan-ride', { type: 'geojson', data: empty });
  map.addLayer({ id: 'plan-walk-halo', type: 'line', source: 'plan-walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-width': 9 } });
  map.addLayer({ id: 'plan-walk', type: 'line', source: 'plan-walk', layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#3D6FE6', 'line-width': 5 } });
  map.addLayer({ id: 'plan-ride-halo', type: 'line', source: 'plan-ride', paint: { 'line-color': '#FFFFFF', 'line-width': 8, 'line-opacity': 0.8 } });
  map.addLayer({ id: 'plan-ride', type: 'line', source: 'plan-ride', paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-dasharray': [1.2, 1.2] } });
});

// Draw today's route. `fit` zooms the map to it (after you add, move or arrange stops).
async function drawPlanRoute({ fit = false } = {}) {
  const id = ++routeDrawId;
  const stops = planStops();
  const segs = stops.length ? planSegments(stops, goFrom || HOME) : [];
  const walks = await Promise.all(segs.map((s) => (s.mode === 'walk' ? walkPath(s.a, s.b) : null)));
  if (id !== routeDrawId) return; // a newer plan is already drawing
  const feat = (coords, props = {}) => ({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });
  const walkF = [];
  const rideF = [];
  planLine = [];
  segs.forEach((s, i) => {
    const coords = s.mode === 'walk' ? walks[i] : [[s.a.lng, s.a.lat], [s.b.lng, s.b.lat]];
    if (s.mode === 'walk') walkF.push(feat(coords)); else rideF.push(feat(coords, { color: LINES[s.line].color }));
    planLine.push(...coords);
  });
  drawStations(segs.filter((x) => x.mode === 'ride'));
  mapReady(() => {
    map.getSource('plan-walk').setData({ type: 'FeatureCollection', features: walkF });
    map.getSource('plan-ride').setData({ type: 'FeatureCollection', features: rideF });
    if (fit && stops.length) {
      // Fit the New York part of the day (the stops and the walks between them), not all of New Jersey.
      const pts = [...stops.map((p) => [p.lng, p.lat]), ...walkF.flatMap((f) => f.geometry.coordinates).filter(([lng]) => lng > -74.02)];
      if (here && !here.demo) pts.push([here.lng, here.lat]);
      const b = pts.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(pts[0], pts[0]));
      followMe = false;
  map.setPadding({ top: 0, right: 0, bottom: 0, left: 0 }); // earlier eases leave padding behind, which can make a fit impossible
      map.fitBounds(b, { padding: { top: 140, left: 40, right: 40, bottom: sheet.offsetHeight - SNAP()[sheetState] + 30 }, maxZoom: 16, duration: 700 });
    }
  });
}

// Is `p` within `m` meters of today's route? (True when there's no plan yet.)
function onTodaysWay(p, m = 250) {
  if (!plan.length || planLine.length < 2) return true;
  const toXY = (c) => ({ x: (c[0] - p.lng) * 84300, y: (c[1] - p.lat) * 111000 }); // meters, good enough in NYC
  for (let i = 0; i < planLine.length - 1; i++) {
    const a = toXY(planLine[i]);
    const b = toXY(planLine[i + 1]);
    const dx = b.x - a.x; const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy) / ((dx * dx + dy * dy) || 1)));
    if (Math.hypot(a.x + t * dx, a.y + t * dy) <= m) return true;
  }
  return false;
}

// --- round station buttons on the route: tap for the next trains ---------------------------
const stationMarkers = [];
function drawStations(rides) {
  stationMarkers.splice(0).forEach((m) => m.remove());
  rides.forEach((r) => {
    const line = LINES[r.line];
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'station';
    el.style.setProperty('--line', line.color);
    el.innerHTML = `<span aria-hidden="true">${r.line === 'SUBWAY' ? '🚇' : '🚆'}</span>`;
    el.setAttribute('aria-label', T(`${line.short} at ${r.board.name}: next trains`, `${r.board.name}的${line.short}：下几班车`));
    el.addEventListener('click', (e) => { e.stopPropagation(); showDepartures(r, el); });
    stationMarkers.push(new maplibregl.Marker({ element: el }).setLngLat([r.board.lng, r.board.lat]).addTo(map));
  });
}

// Next three departures from the timetable (PATH), or an honest "every few minutes" (subway).
function nextTrains(r, n = 3) {
  if (!r.timetable || typeof nextPath !== 'function') return null;
  const out = [];
  let t = new Date();
  for (let i = 0; i < n; i++) {
    const { depart, estimated } = nextPath(r.timetable, t);
    out.push({ depart, estimated });
    t = new Date(depart.getTime() + 60000);
  }
  return out;
}
let depPopup = null;
function showDepartures(r, el) {
  closeRadial();
  const line = LINES[r.line];
  const trains = nextTrains(r);
  const html = `<div class="dep" style="--line:${line.color}">
      <b class="dep-line">${esc(line.short)}</b>
      <div class="dep-name">${esc(line.name)}</div>
      <div class="dep-from">${T(`From ${esc(r.board.name)}`, `从 ${esc(r.board.name)} 出发`)}${r.to ? ` → ${esc(r.to)}` : ''}</div>
      ${trains ? `<ol>${trains.map((x, i) => `<li><b>${clock(x.depart)}</b>${i === 0 ? `<small>${T(`in ${Math.max(0, Math.round((x.depart - Date.now()) / 60000))} min`, `${Math.max(0, Math.round((x.depart - Date.now()) / 60000))}分钟后`)}</small>` : ''}</li>`).join('')}</ol>
        <small class="dep-note">${trains[0].estimated || r.from23 ? T('Estimated from the 23rd St timetable — check the PATH app.', '按 23 街时刻表估算，请以 PATH app 为准。') : T('From the PATH timetable.', '来自 PATH 时刻表。')}</small>`
      : `<p class="dep-note">${T('Trains every few minutes. Which line depends on your stop — check the MTA app for live times.', '几分钟一班。具体坐哪条线要看目的地，实时班次请看 MTA app。')}</p>`}
    </div>`;
  depPopup?.remove();
  depPopup = new maplibregl.Popup({ offset: 22, closeButton: true, maxWidth: '260px' }).setLngLat([r.board.lng, r.board.lat]).setHTML(html).addTo(map);
  if (trains) speak(T(`Next ${line.short} from ${r.board.name}: ${trains.map((x) => clock(x.depart)).join(', ')}.`, `${r.board.name}的下几班 ${line.short}：${trains.map((x) => clock(x.depart)).join('、')}。`));
}

// --- tap a place on the map: round options around it ----------------------------------------
let radial = null;
let radialFor = null;
function closeRadial() {
  radial?.remove();
  radial = null;
  radialFor = null;
}
function openRadial(p) {
  closeRadial();
  depPopup?.remove();
  radialFor = p;
  const inPlan = plan.includes(p.id);
  const el = document.createElement('div');
  el.className = 'radial';
  el.innerHTML = `
    <span class="radial-name">${esc(p.name)}</span>
    <button type="button" data-r="go" class="r-go" aria-label="${T(`Go to ${esc(p.name)} now`, `现在去${esc(p.name)}`)}"><i aria-hidden="true">➤</i><small>${T('Go', '出发')}</small></button>
    <button type="button" data-r="add" class="r-add" aria-label="${inPlan ? T('Already in today', '已在今天') : T('Add to today', '加进今天')}"><i aria-hidden="true">${inPlan ? '✓' : '+'}</i><small>${inPlan ? T('Added', '已加') : T('Add', '加入')}</small></button>
    <button type="button" data-r="info" class="r-info" aria-label="${T('Details', '详情')}"><i aria-hidden="true">i</i><small>${T('Info', '详情')}</small></button>`;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const act = e.target.closest('[data-r]')?.dataset.r;
    if (!act) return;
    closeRadial();
    if (act === 'info') return choose(p, true);
    if (act === 'add') { if (!plan.includes(p.id)) addToPlan(p); return; }
    goNow(p);
  });
  radial = new maplibregl.Marker({ element: el, anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(map);
  followMe = false;
  if (sheetState === 'full') setSheet('half');
  // leave room above the place for the round buttons (and below the header)
  map.easeTo({ center: [p.lng, p.lat], duration: 400, padding: { top: 200, bottom: sheet.offsetHeight - SNAP()[sheetState === 'full' ? 'half' : sheetState] } });
  setTimeout(() => el.querySelector('.r-go').focus({ preventScroll: true }), 50);
}
map.on('click', closeRadial);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeRadial(); });

// "Go": this place becomes the next stop and the route starts where you are.
function goNow(p) {
  goFrom = here && !here.demo ? { lat: here.lat, lng: here.lng } : here ? { lat: here.lat, lng: here.lng } : null;
  plan = [p.id, ...plan.filter((id) => id !== p.id)];
  saveJson('mapPlan', plan);
  saveJson('mapArranged', false);
  unchoose();
  afterPlanChange();
  const d = here ? meters(here, p) : null;
  speak(d !== null
    ? T(`Going to ${p.name}: about ${minText(d)} ${compass(bearing(here, p))}. Tap more places and “Add” to keep going after.`, `去${p.name}：往${compass(bearing(here, p))}走大约${minText(d)}。想接着去别的地方，就点地图上的地点再点「加入」。`)
    : T(`${p.name} is your next stop.`, `${p.name}是下一站。`));
}
