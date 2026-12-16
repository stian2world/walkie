// "Plan my day": line up places before you go. The day starts from home
// (Grove St) — the same timing as the desktop planner: PATH from its
// timetable, real subway trips for the card areas, estimates elsewhere —
// and the same plan (shared when both are opened on this phone).

let planFilter = 'all';

function planStops() { return plan.map((id) => places.find((p) => p.id === id)).filter(Boolean); }

// One line for the whole day: stops, when to leave, home by, about how much.
function daySummary() {
  const stops = planStops();
  if (!stops.length) return '';
  const day = dayFromHome(stops);
  const prices = stops.map((p) => priceOf(p)).filter(Boolean);
  const lo = prices.reduce((a, b) => a + b.min, 0);
  const hi = prices.reduce((a, b) => a + b.max, 0);
  const money = prices.length ? (hi === 0 ? T('free', '免费') : `≈ $${lo}–${hi}`) : '';
  return [T(`${stops.length} stop${stops.length === 1 ? '' : 's'}`, `${stops.length}站`), T(`leave ${clock(day.rows[0].t)}`, `${clock(day.rows[0].t)}出门`), T(`home by ${clock(day.end)}`, `${clock(day.end)}到家`), money].filter(Boolean).join(' · ');
}
function renderDay() {
  const box = document.getElementById('day');
  document.getElementById('plan-title').textContent = T("Today's plan", '今天的行程');
  document.getElementById('export-btn').textContent = T('Export', '导出');
  const stops = planStops();
  const clearBtn = document.getElementById('clear-btn');
  clearBtn.textContent = T('Clear', '清空');
  clearBtn.setAttribute('aria-label', T("Clear today's plan", '清空今天的行程'));
  clearBtn.hidden = !stops.length;
  document.getElementById('export-btn').hidden = !stops.length;
  // No plan yet → the place picker moves to the top; with a plan it sits under it.
  const addBox = document.getElementById('add-box');
  if (!stops.length) box.before(addBox); else box.after(addBox);
  document.getElementById('add-title').textContent = stops.length
    ? T('Add places · nearest first', '添加地点 · 离你近的在前')
    : T('Start a plan · nearest first', '开始计划 · 离你近的在前');
  if (!stops.length) {
    box.innerHTML = `<li class="empty">${T('Your plan is empty — tap + on a place above, or say “something sweet”.', '行程是空的——点上面地点的 +，或者说“想吃甜的”。')}</li>`;
    drawPins([], pickList().slice(0, 8).map((r) => r.p));
    if (typeof drawPlanRoute === 'function') drawPlanRoute();
    return;
  }
  const day = dayFromHome(stops);
  let n = 0;
  const firstRide = day.rows.find((r) => r.kind === 'leg' && (r.icon === '🚆' || r.icon === '🚇'));
  const prices = stops.map((p) => priceOf(p)).filter(Boolean);
  const lo = prices.reduce((a, b) => a + b.min, 0);
  const hi = prices.reduce((a, b) => a + b.max, 0);
  const summary = `<li class="day-sum">
      <div><b>${stops.length}</b><small>${T(stops.length === 1 ? 'stop' : 'stops', '站')}</small></div>
      <div><b>${clock(day.rows[0].t)}</b><small>${T('leave home', '出门')}</small></div>
      <div><b>${clock(day.end)}</b><small>${T('home by', '到家')}</small></div>
      <div><b>${prices.length ? (hi === 0 ? T('Free', '免费') : `$${lo}–${hi}`) : '–'}</b><small>${T('about, per person', '人均约')}</small></div>
      ${firstRide ? `<p>🚆 ${T(`Catch the ${clock(firstRide.t)} ${esc(firstRide.text)}`, `赶 ${clock(firstRide.t)} 的 ${esc(firstRide.text)}`)}</p>` : ''}
      <p class="legend"><span class="lg-walk"></span>${T('walk', '步行')} <span class="lg-ride lg-path"></span>PATH <span class="lg-ride lg-sub"></span>${T('subway', '地铁')}</p>
    </li>`;
  const hint = stops.length > 1 ? `<li class="day-hint">${T('Hold a stop and drag to change the order', '长按一站，上下拖动来改顺序')}</li>` : '';
  box.innerHTML = summary + hint + day.rows.map((r) => {
    if (r.kind === 'home') return `<li class="home"><span class="t">${clock(r.t)}</span><span>🏠 ${r.text === 'Home' ? T('Home', '到家') : T('Leave home', '出门')}</span><span></span></li>`;
    if (r.kind === 'leg') {
      const ride = r.icon === '🚆' || r.icon === '🚇';
      const beBy = ride ? addMin(r.t, -(r.icon === '🚆' ? 3 : 2)) : null;
      return `<li class="${ride ? 'ride' : 'walk'}"><span class="t">${clock(r.t)}</span><span>${r.icon} ${esc(r.text)}${r.minutes ? ` · ${r.minutes} min` : ''}${ride ? `<br><span class="catch">${T(`be there by ${clock(beBy)}`, `${clock(beBy)}前到站`)}</span> ${r.sub ? esc(r.sub) : ''}${r.est ? ' · est.' : ''}` : ''}</span><span></span></li>`;
    }
    n++;
    const p = r.place;
    const x = extraOf(p);
    return `<li class="stop" data-id="${p.id}"><span class="t">${clock(r.t)}</span><span class="stop-main">${x ? `<img src="${x.photos[0]}" alt="">` : ''}<span><b>${x ? '' : `${catOf(p.category).icon} `}${esc(p.name)}</b>${T(`until ${clock(r.until)}`, `待到${clock(r.until)}`)}${priceOf(p) ? ` · ${esc(priceText(p).replace(/ per person|人均 /g, ''))}` : ''}</span></span>
      <span class="mv"><button type="button" class="handle" data-pid="${p.id}" aria-label="${T(`Move ${esc(p.name)} — hold and drag, or use the arrow keys`, `移动${esc(p.name)}：长按拖动，或用上下方向键`)}" aria-roledescription="${T('reorder handle', '排序把手')}">≡</button><button type="button" data-rm="${p.id}" aria-label="${T(`Remove ${esc(p.name)}`, `移除${esc(p.name)}`)}">✕</button></span></li>`;
  }).join('') + `<li class="home"><span></span><span>${T(`${stops.length} stop${stops.length === 1 ? '' : 's'} · home by ${clock(day.end)}`, `${stops.length}站 · ${clock(day.end)}到家`)}</span><span></span></li>`;
  drawPins(stops, pickList().slice(0, 6).map((r) => r.p));
}

// Places you could add: this filter, nearest first (to you, or to home before you go out).
function pickList() {
  const from = here || HOME;
  return places.filter((p) => inFilter(p, planFilter) && !plan.includes(p.id))
    .map((p) => ({ p, d: meters(from, p) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 25);
}
function renderPlanPick() {
  document.getElementById('plan-chips').innerHTML = chipsHtml(planFilter);
  const list = pickList();
  document.getElementById('plan-pick').innerHTML = list.map(({ p, d }) => rowHtml(p, d)).join('');
}

document.getElementById('plan-chips').addEventListener('click', (e) => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  planFilter = b.dataset.f;
  filter = planFilter;
  renderPlanPick();
  renderList();
  renderDay();
});
document.getElementById('plan-pick').addEventListener('click', onListClick);
document.getElementById('day').addEventListener('click', (e) => {
  if (justDragged || e.target.closest('.handle')) return;
  const rm = e.target.closest('[data-rm]');
  if (rm) { togglePlan(places.find((p) => p.id === rm.dataset.rm)); return; }
  const row = e.target.closest('[data-id]');
  if (row) choose(places.find((p) => p.id === row.dataset.id), true);
});

function arrange() {
  const stops = planStops();
  if (stops.length < 2) { speak(T('Add at least two places first.', '至少先加两个地方。')); return; }
  plan = bestOrder(stops, startTime()).map((p) => p.id);
  saveJson('mapPlan', plan);
  saveJson('mapArranged', true);
  afterPlanChange();
  const day = dayFromHome(planStops());
  const firstRide = day.rows.find((r) => r.kind === 'leg' && (r.icon === '🚆' || r.icon === '🚇'));
  speak(T(`Done: ${planStops().map((p) => p.name).join(', then ')}. ${firstRide ? `Catch the ${clock(firstRide.t)} ${firstRide.text}. ` : ''}Home by ${clock(day.end)}.`,
    `排好了：${planStops().map((p) => p.name).join('，然后')}。${firstRide ? `赶 ${clock(firstRide.t)} 的 ${firstRide.text}。` : ''}${clock(day.end)}到家。`));
}

// Export: a calendar file (tap → download), plus Google Calendar.
function exportDay() {
  const stops = planStops();
  if (!stops.length) { speak(T('Your plan is empty.', '你的行程还是空的。')); return; }
  const day = dayFromHome(stops);
  const ics = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;
  const txt = (s) => String(s).replace(/[\\,;]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
  const lines = [];
  const ev = [];
  let n = 0;
  for (const r of day.rows) {
    if (r.kind === 'stop') {
      n++;
      ev.push(['BEGIN:VEVENT', `UID:${ics(r.t)}-${n}@nyc-walk`, `DTSTAMP:${ics(new Date())}`, `DTSTART;TZID=America/New_York:${ics(r.t)}`, `DTEND;TZID=America/New_York:${ics(r.until)}`, `SUMMARY:${txt(`${n}. ${r.place.name}`)}`, `LOCATION:${txt(r.place.address || '')}`, 'END:VEVENT'].join('\r\n'));
      lines.push(`${clock(r.t)}  ${n}. ${r.place.name}`);
    } else lines.push(`${clock(r.t)}  ${r.icon || '★'} ${r.text}${r.sub ? ` · ${r.sub}` : ''}`);
  }
  ev.push(['BEGIN:VEVENT', `UID:${ics(day.rows[0].t)}-day@nyc-walk`, `DTSTAMP:${ics(new Date())}`, `DTSTART;TZID=America/New_York:${ics(day.rows[0].t)}`, `DTEND;TZID=America/New_York:${ics(day.end)}`, `SUMMARY:${txt(`NYC day · ${stops.length} stops`)}`, `DESCRIPTION:${txt(lines.join('\n'))}`, 'END:VEVENT'].join('\r\n'));
  const file = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Walkie//EN', ...ev, 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([file], { type: 'text/calendar' }));
  a.download = 'nyc-day.ics';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  speak(T('Your day is in the calendar file — open it to add it.', '行程已经存成日历文件，打开就能加进日历。'));
}
document.getElementById('export-btn').addEventListener('click', exportDay);

// Clear the whole day. No pop-up "are you sure?" — it clears at once and the
// toast offers Undo for a few seconds instead.
let clearedPlan = null;
function clearPlan() {
  if (!plan.length) return;
  clearedPlan = plan.slice();
  plan = [];
  saveJson('mapPlan', plan);
  afterPlanChange();
  const el = document.getElementById('toast');
  el.innerHTML = `<span><b>${T('Plan cleared', '行程已清空')}</b>${T(`${clearedPlan.length} stop${clearedPlan.length === 1 ? '' : 's'} removed`, `移除了${clearedPlan.length}站`)}</span><button type="button" data-act="undo-clear">${T('Undo', '撤销')}</button>`;
  el.hidden = false;
  el.classList.remove('in'); void el.offsetWidth; el.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; clearedPlan = null; }, 6000);
  document.querySelector('[data-pane="plan"]').scrollTo({ top: 0, behavior: 'smooth' });
  speak(T('Cleared. Pick somewhere new to start.', '清空啦，挑个新地方开始吧。'));
}
function undoClear() {
  if (!clearedPlan) return;
  plan = clearedPlan.filter((id) => places.some((p) => p.id === id));
  clearedPlan = null;
  saveJson('mapPlan', plan);
  afterPlanChange();
  document.getElementById('toast').hidden = true;
}
document.getElementById('clear-btn').addEventListener('click', clearPlan);
document.getElementById('toast').addEventListener('click', (e) => {
  if (e.target.closest('[data-act="undo-clear"]')) undoClear();
});

// --- reorder by hand: hold a stop, drag it up or down, let go ----------------------------------
function setOrder(ids, say = true) {
  plan = ids;
  saveJson('mapPlan', plan);
  saveJson('mapArranged', false);
  afterPlanChange();
  if (say) {
    const day = dayFromHome(planStops());
    speak(T(`New order: ${planStops().map((p) => p.name).join(', then ')}. Home by ${clock(day.end)}.`, `新的顺序：${planStops().map((p) => p.name).join('，然后')}。${clock(day.end)}到家。`));
  }
}
let drag = null;
let justDragged = false;
const dayBox = document.getElementById('day');
dayBox.addEventListener('pointerdown', (e) => {
  const row = e.target.closest('li.stop');
  if (!row || e.target.closest('[data-rm]') || e.button > 0) return;
  const onHandle = !!e.target.closest('.handle');
  drag = { row, id: row.dataset.id, x: e.clientX, y: e.clientY, started: false, pointerId: e.pointerId };
  // On the handle it starts right away; anywhere else on the row, after a long press.
  drag.timer = setTimeout(() => startDrag(), onHandle ? 0 : 380);
});
function startDrag() {
  if (!drag || drag.started) return;
  drag.started = true;
  navigator.vibrate?.(12);
  dayBox.classList.add('reordering');
  drag.row.classList.add('lifted');
  try { drag.row.setPointerCapture(drag.pointerId); } catch (e) { /* ok */ }
  // Where every stop sits now; the list itself doesn't move until you let go.
  drag.rows = [...dayBox.querySelectorAll('li.stop')];
  drag.centers = drag.rows.map((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2; });
  drag.from = drag.rows.indexOf(drag.row);
  drag.to = drag.from;
}
function dropIndex(y) { // how many of the other stops are above the finger
  return drag.rows.reduce((n, r, i) => n + (r !== drag.row && drag.centers[i] < y ? 1 : 0), 0);
}
dayBox.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.started) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { clearTimeout(drag.timer); drag = null; } // that was a scroll
    return;
  }
  const dy = e.clientY - drag.y;
  drag.row.style.transform = `translateY(${dy}px)`;
  drag.to = dropIndex(drag.centers[drag.from] + dy);
  // blue line where it will land
  const others = drag.rows.filter((r) => r !== drag.row);
  others.forEach((r, i) => {
    r.classList.toggle('drop-before', i === drag.to);
    r.classList.toggle('drop-after', drag.to === others.length && i === others.length - 1);
  });
});
// Stop the list from scrolling while you drag (iOS needs a non-passive touchmove).
dayBox.addEventListener('touchmove', (e) => { if (drag && drag.started) e.preventDefault(); }, { passive: false });
function endDrag() {
  if (!drag) return;
  clearTimeout(drag.timer);
  const d = drag;
  drag = null;
  if (!d.started) return;
  justDragged = true;
  setTimeout(() => { justDragged = false; }, 50);
  d.row.style.transform = '';
  d.row.classList.remove('lifted');
  dayBox.classList.remove('reordering');
  d.rows.forEach((r) => r.classList.remove('drop-before', 'drop-after'));
  if (d.to === d.from) return;
  const ids = plan.filter((id) => id !== d.id);
  ids.splice(d.to, 0, d.id);
  setOrder(ids);
}
dayBox.addEventListener('pointerup', endDrag);
dayBox.addEventListener('pointercancel', endDrag);
// Keyboard: focus the ≡ handle, then ↑ / ↓.
dayBox.addEventListener('keydown', (e) => {
  const h = e.target.closest('.handle');
  if (!h || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
  e.preventDefault();
  const i = plan.indexOf(h.dataset.pid);
  const j = i + (e.key === 'ArrowUp' ? -1 : 1);
  if (j < 0 || j >= plan.length) return;
  const next = [...plan];
  [next[i], next[j]] = [next[j], next[i]];
  setOrder(next);
  requestAnimationFrame(() => dayBox.querySelector(`.handle[data-pid="${h.dataset.pid}"]`)?.focus());
});
