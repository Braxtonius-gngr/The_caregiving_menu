/* Screens. Each render* reads from the in-memory State snapshot (loaded by app.js) and writes HTML. */
var State = { ingredients: [], recipes: [], lines: [], variations: [], pantry: [], profiles: [], rules: [], diary: [], shopping: [], usage: [], activeProfile: null, filters: {}, q: '' };
var S = {}; // derived indexes, rebuilt by rebuildIndexes()

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
function fmtQty(q, u) { if (q == null) return ''; var n = Math.round(q * 100) / 100; return (isFinite(n) ? n : '') + (u ? ' ' + esc(u) : ''); }
// Dates and times on screen are the device's local time; timestamps are stored in UTC.
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function localDay(iso) { var d = iso ? new Date(iso) : new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function localTime(iso) { var d = new Date(iso); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
function todayISO() { return localDay(); }
function shiftDay(day, n) { var d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() + n); return localDay(d.toISOString()); }

// Line icons drawn on one 24px grid (P-020). icon('camera') returns inline SVG that follows the text colour.
var ICONS = {
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  tick: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 4L2.5 20h19z"/><path d="M12 10v4M12 17h.01"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  wave: '<path d="M7 11V6a1.5 1.5 0 0 1 3 0v4M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-12.5 4.3L4 14.5a1.6 1.6 0 0 1 2.4-2L8 14V8.5"/>',
  note: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  cup: '<path d="M6 4h12l-1.5 15a2 2 0 0 1-2 1.8h-5a2 2 0 0 1-2-1.8z"/><path d="M6.6 9.5h10.8"/>',
  output: '<path d="M12 3s-5.5 6.2-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.2 12 3 12 3z"/><path d="M12 10.5v5.5M9.8 13.8l2.2 2.2 2.2-2.2"/>',
  vitals: '<path d="M20.5 9a5 5 0 0 0-8.5-3.4A5 5 0 0 0 3.5 9c0 5.3 8.5 11 8.5 11s8.5-5.7 8.5-11z"/><path d="M4 12.5h4l1.5-3 3 5.5 1.5-2.5h6"/>',
  scale: '<rect x="3.5" y="4" width="17" height="16" rx="3.5"/><path d="M8 10a5 5 0 0 1 8 0"/><path d="M12 10l1.6-2.4"/>',
  pill: '<path d="M10.6 3.6a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7z"/><path d="M7.1 7.1l7 7"/>',
  meal: '<circle cx="14" cy="12" r="6.5"/><circle cx="14" cy="12" r="3"/><path d="M4 4v5.5a1.5 1.5 0 0 0 3 0V4M5.5 11v9"/>',
  exercise: '<circle cx="12" cy="4.6" r="1.8"/><path d="M5 9.2l7 1.3 7-1.3M12 10.5v4.5l-3.2 6M12 15l3.2 6"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 12.5h6"/>',
  update: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  receipt: '<path d="M6 3h12v18l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  image: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="M21 15.5l-5-4.5-8.5 8"/>',
  barcode: '<path d="M4 6v12M7 6v12M9.5 6v12M13 6v12M15.5 6v12M18 6v12M20.5 6v12"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  books: '<path d="M4 4h5v16H4zM10.5 4h4v16h-4z"/><path d="M16 5.2l3.6-1 2.2 15-3.6 1z"/>',
  drop: '<path d="M12 3s-5.5 6.2-5.5 10.2a5.5 5.5 0 0 0 11 0C17.5 9.2 12 3 12 3z"/>',
  chart: '<path d="M4 4v16h16"/><path d="M7.5 14.5l3.5-4 3 2.5 4.5-6"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  bulb: '<path d="M9 17h6M10 20.5h4"/><path d="M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2v.6h5v-.6c0-.8.4-1.5 1-2A6 6 0 0 0 12 3.5z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6-1.4A4.5 4.5 0 0 0 7 18.5z"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  signal: '<path d="M5 19v-3M9.5 19v-6.5M14 19V9.5M18.5 19V5.5"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  clip: '<path d="M20.5 11.5l-8.3 8.3a5 5 0 0 1-7-7L13.6 4.4a3.3 3.3 0 0 1 4.7 4.7l-8.4 8.4a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  phone: '<path d="M6.6 3.5h2.6l1.4 4-1.9 1.3a11 11 0 0 0 6.5 6.5l1.3-1.9 4 1.4v2.6a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2z"/>'
};
function icon(name) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || '') + '</svg>'; }
// A small illustration (assets/img, generated on fal 2026-11-27, generic scenes only). Decorative, so no alt text.
function art(name, size) { return '<img class="art' + (size ? ' art-' + size : '') + '" src="assets/img/' + name + '.webp" alt="" width="720" height="540" loading="lazy" decoding="async">'; }
// While the app is reading or looking something up: a picture that breathes gently and says what is happening.
function workingArt(name, text) { return '<div class="working" role="status">' + art(name, 'small') + '<p>' + text + '</p></div>'; }
// An icon in a soft teal circle, for tiles (the + sheet, Kitchen → Add).
function iconDot(name) { return '<span class="ico-dot">' + icon(name) + '</span>'; }

function rebuildIndexes() {
  S.ingById = {}; State.ingredients.forEach(function (i) { S.ingById[i.id] = i; });
  S.pantryByIng = {}; State.pantry.forEach(function (p) { (S.pantryByIng[p.ingredient_id] = S.pantryByIng[p.ingredient_id] || []).push(p); });
  S.linesByRecipe = {}; State.lines.forEach(function (l) { (S.linesByRecipe[l.recipe_id] = S.linesByRecipe[l.recipe_id] || []).push(l); });
  Object.keys(S.linesByRecipe).forEach(function (k) { S.linesByRecipe[k].sort(function (a, b) { return (a.pos || 0) - (b.pos || 0); }); });
  S.usageByIng = {}; State.usage.forEach(function (u) { (S.usageByIng[u.ingredient_id] = S.usageByIng[u.ingredient_id] || []).push(u); });
  S.rulesByProfile = {}; State.rules.forEach(function (r) { (S.rulesByProfile[r.profile_id] = S.rulesByProfile[r.profile_id] || []).push(r); });
  S.recipeInfo = {};
  State.recipes.forEach(function (r) {
    var lines = S.linesByRecipe[r.id] || [];
    var cov = Logic.coverage(lines, S.pantryByIng);
    var nut = Logic.recipeNutrition(r, lines, S.ingById);
    var fits = {};
    State.profiles.forEach(function (p) { fits[p.id] = Logic.fitForProfile(lines, nut.perServing, S.rulesByProfile[p.id], S.ingById); });
    S.recipeInfo[r.id] = { cov: cov, nut: nut, fits: fits };
  });
}

// toast(msg) or toast(msg, actionLabel, actionFn) for a short "Undo"-style action.
function toast(msg, actionLabel, actionFn) {
  var t = document.getElementById('toast');
  t.textContent = msg;
  if (actionLabel) {
    var b = document.createElement('button'); b.className = 'toast-action'; b.textContent = actionLabel;
    b.onclick = function () { t.classList.add('hidden'); actionFn(); };
    t.appendChild(b);
  }
  t.classList.remove('hidden'); clearTimeout(t._h);
  t._h = setTimeout(function () { t.classList.add('hidden'); }, actionLabel ? 6000 : 2200);
}
// Lists longer than `limit` rows scroll inside their own box so a card or window stays short.
function scrollList(rows, limit, tall) {
  rows = rows.filter(Boolean);
  if (rows.length <= (limit || 4)) return rows.join('');
  return '<div class="scroll-box' + (tall ? ' tall' : '') + '" tabindex="0" role="region" aria-label="List, scrolls">' + rows.join('') + '</div><div class="scroll-hint muted">' + rows.length + ' in all &middot; scroll for more</div>';
}
// A sheet is a modal dialog: named by its heading, focus moves in and comes back when it closes.
var sheetReturn = null;
function openSheet(html) {
  if (typeof aiWrongAppend === 'function') html = aiWrongAppend(html);
  var sheet = document.getElementById('sheet'), body = document.getElementById('sheetBody'), wasOpen = !sheet.classList.contains('hidden');
  if (!wasOpen) sheetReturn = document.activeElement;
  body.innerHTML = html;
  sheet.classList.remove('hidden');
  var h = body.querySelector('h2, h3'); if (h) { h.id = h.id || 'sheetTitle'; body.setAttribute('aria-labelledby', h.id); } else body.removeAttribute('aria-labelledby');
  setTimeout(function () { var f = body.querySelector('input:not([type=hidden]):not([disabled]), select, textarea, button, [href]'); if (f && !wasOpen) { try { f.focus({ preventScroll: true }); } catch (e) {} } }, 60);
}
var scanSession = 0; // bumped when the scanner opens or a sheet closes; late lookups compare against it
function closeSheet() {
  scanSession++; S.sharedPhoto = null; if (window.Scanner) Scanner.stop(); document.getElementById('sheet').classList.add('hidden');
  var r = sheetReturn; sheetReturn = null; if (r && document.contains(r) && r.focus) { try { r.focus({ preventScroll: true }); } catch (e) {} }
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !document.getElementById('sheet').classList.contains('hidden') && !(typeof navZoomOpen === 'function' && navZoomOpen())) dismissSheet(); });

var TITLES = { simple: '', home: 'Today', meds: 'Medicines', help: 'How to', timing: 'Timing review', patterns: 'Patterns', visit: 'Visit summary', plans: 'Pharmacist questions', phototest: 'Photo reader test', medcheck: 'Compare medicines', recalls: 'Recall check', handoff: 'Catch me up', ask: 'Ask the file', reports: 'Reports', plan: 'Question sheet', mealplan: 'Meal plan',  recipes: 'Recipes', scan: 'Kitchen', pantry: 'Pantry', diary: 'Diary', settings: 'Settings', recipe: 'Recipe', fluids: 'In & Out', trash: 'Deleted', file: 'Patient file', kitchen: 'Kitchen' };
var currentScreen = 'home';
function showScreen(name, arg) {
  if (name !== 'help') S.lastScreen = name;
  var entering = name !== currentScreen || !S.shownOnce; S.shownOnce = true;
  currentScreen = name;
  document.body.dataset.screen = name; // wide layouts size some screens differently
  document.getElementById('screenTitle').textContent = TITLES[name] || name;
  var tab = { scan: 'kitchen', ask: 'home', handoff: 'home', medcheck: 'file', recalls: 'home', phototest: 'settings', recipes: 'kitchen', pantry: 'kitchen', recipe: 'kitchen', mealplan: 'kitchen', fluids: 'diary', trash: 'diary', meds: 'home', help: 'home', timing: 'home', patterns: 'home', visit: 'home', plans: 'home', plan: 'home', reports: 'settings' }[name] || name;
  document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.dataset.tab === tab); });
  placeGlow();
  var fn = { simple: renderSimple, home: renderHome, recipes: renderRecipes, scan: renderScan, pantry: renderPantry, diary: renderDiary, settings: renderSettings, recipe: renderRecipe, fluids: renderFluids, trash: renderTrash, file: renderFile, kitchen: renderKitchen, mealplan: renderMealPlan, meds: renderMeds, help: renderHelp, timing: renderTiming, patterns: renderPatterns, visit: renderVisit, plans: renderPlans, plan: renderPlan, phototest: renderPhotoTest, medcheck: renderMedCheck, handoff: renderHandoff, ask: renderAsk, reports: renderReports, recalls: renderRecalls }[name];
  var el = document.getElementById('screen');
  el.innerHTML = fn ? fn(arg) : '';
  refreshList(); refreshPantry();
  // A new screen settles in once; a re-render of the same screen (after a save) stays still.
  if (entering) { el.classList.remove('entering'); void el.offsetWidth; el.classList.add('entering'); clearTimeout(S.enterTimer); S.enterTimer = setTimeout(function () { el.classList.remove('entering'); }, 1200); }
  window.scrollTo(0, 0);
}
// The underglow sits under the active tab and glides when it changes (P-020). The + button never holds it.
function placeGlow() {
  var g = document.querySelector('.underglow'), t = document.querySelector('.tab.active:not(.tab-scan)');
  if (!g) return;
  g.classList.toggle('none', !t);
  if (!t) return;
  // The glow breathes a couple of times after a tab change, then rests.
  g.classList.remove('breathing'); void g.offsetWidth; g.classList.add('breathing');
  // On a wide screen the tab bar is a rail down the left side, so the glow follows the tab down it.
  var rail = window.matchMedia && matchMedia('(min-width: 1100px)').matches;
  g.style.left = (t.offsetLeft + t.offsetWidth / 2) + 'px';
  g.style.top = rail ? (t.offsetTop + t.offsetHeight / 2) + 'px' : '';
}
window.addEventListener('resize', placeGlow);
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('.tabbar .tab[data-tab]:not(.tab-scan)');
  if (t && typeof fxFromEl === 'function') fxFromEl(t, 0.35);
});
// A save redraws the screen the person is on, so it stays where they had scrolled to.
function refresh() { var y = window.scrollY; rebuildIndexes(); showScreen(currentScreen, S.lastArg); window.scrollTo(0, y); }

/* ---------- shared bits ---------- */
// Who the kitchen checks recipes for: the person picked, or the only one there is.
function kitchenPerson() { return State.profiles.find(function (x) { return x.id === State.activeProfile; }) || (State.profiles.length === 1 ? State.profiles[0] : null); }
function kitchenPeople() { return State.profiles.length > 1 ? profileSwitcher() : ''; }
function cap(t) { t = String(t || ''); return t.charAt(0).toUpperCase() + t.slice(1); }
function ingName(id) { return (S.ingById[id] || {}).name || '?'; }
// "2026-12-24" as people say it: today, tomorrow, Thu, or Jan 8 when it is further off.
function useBy(day) {
  var away = Math.round((new Date(day + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5), d = new Date(day + 'T12:00:00');
  if (away < 0) return 'past its date (' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + '), check it first';
  return 'use by ' + (away === 0 ? 'today' : away === 1 ? 'tomorrow' : d.toLocaleDateString(undefined, away < 7 ? { weekday: 'short' } : { month: 'short', day: 'numeric' }));
}
// ok, warn or bad from the diet rules; 'none' when the person has no rules, and 'unknown' when a limit
// (salt, sugar...) can't be checked because an ingredient has no number for it. Neither may look like a pass.
function dietFit(recipeId, pid) {
  var info = S.recipeInfo[recipeId], level = info.fits[pid].level, rules = S.rulesByProfile[pid] || [], lines = S.linesByRecipe[recipeId] || [];
  if (level !== 'ok') return level;
  if (!rules.length) return 'none';
  if (!lines.length) return 'unknown';
  var gap = rules.some(function (r) {
    return r.kind === 'limit_nutrient' && r.nutrient && lines.some(function (l) { var i = S.ingById[l.ingredient_id]; return !i || i.kcal_100g == null || i[r.nutrient === 'kcal' ? 'kcal_100g' : r.nutrient] == null; });
  });
  return gap ? 'unknown' : 'ok';
}
function profileBadge(recipeId) {
  var p = kitchenPerson();
  if (!p) return '';
  var level = dietFit(recipeId, p.id), f = S.recipeInfo[recipeId].fits[p.id];
  if (level === 'none') return '';
  if (level === 'unknown') return '<span class="badge">Can&rsquo;t check for ' + esc(p.person_name) + '</span>';
  var sym = { ok: '&#10003;', warn: icon('alert'), bad: '&#10007;' }[level];
  return '<span class="badge ' + level + '" title="' + esc(f.reasons.join('; ')) + '">' + sym + ' ' + esc(p.person_name) + '</span>';
}
// What is on hand for a recipe, in words.
function onHand(cov) {
  if (!cov.total) return '<span class="have-line">No ingredients listed yet</span>';
  if (!cov.missing.length) return '<span class="have-line all">' + icon('tick') + ' Have everything</span>';
  var more = cov.missing.length - 3;
  return '<span class="have-line">Need ' + cov.missing.slice(0, 3).map(function (l) { return esc(ingName(l.ingredient_id)); }).join(', ') + (more > 0 ? ' and ' + more + ' more' : '') + '</span>';
}
function recipeMeta(r) {
  var info = S.recipeInfo[r.id], min = (r.prep_min || 0) + (r.cook_min || 0), kcal = info.nut.perServing.kcal;
  return [cap((r.meal_type || []).join(', ')), min ? min + ' min' : '', kcal ? kcal + ' kcal/serving' : ''].filter(Boolean).map(esc).join(' · ');
}
function recipeThumb(r) { return r.photo_data || r.photo_path ? '<img class="photo-thumb" alt="" data-photo="' + r.id + '" data-store="recipes"' + (r.photo_data ? ' src=\"' + esc(r.photo_data) + '\"' : '') + '>' : ''; }
function recipeCard(r) {
  return '<div class="card rec tappable" role="button" tabindex="0" onclick="showScreen(\'recipe\',\'' + r.id + '\')" onkeydown="if(event.key===\'Enter\')this.click()">' + recipeThumb(r) +
    '<div class="grow"><b>' + esc(r.title) + '</b><div class="muted">' + recipeMeta(r) + '</div>' + onHand(S.recipeInfo[r.id].cov) +
    '<div class="rec-badges">' + (r.review_flag ? '<span class="badge warn">' + icon('alert') + ' check</span>' : '') + profileBadge(r.id) + '</div></div>' + icon('chev') + '</div>';
}
function recipeRows(list) { return '<div class="log-list">' + list.map(recipeCard).join('') + '</div>'; }
function dvTiles(totals, targets) {
  var keys = ['kcal', 'sodium_mg', 'fiber_g', 'protein_g', 'sugar_g', 'potassium_mg'];
  var labels = { kcal: 'kcal', sodium_mg: 'sodium', fiber_g: 'fiber', protein_g: 'protein', sugar_g: 'sugar', potassium_mg: 'potassium' };
  return '<div class="dv">' + keys.map(function (k) {
    var tgt = (targets && targets[k]) || Logic.DV[k];
    var pct = Math.round(100 * (totals[k] || 0) / tgt);
    return '<div class="tile"><span class="muted">' + labels[k] + '</span><b>' + Math.round(totals[k] || 0) + '</b><span class="muted">' + pct + '% of ' + tgt + '</span><div class="bar"><i class="' + (pct > 100 ? 'over' : '') + '" style="width:' + Math.min(100, pct) + '%"></i></div></div>';
  }).join('') + '</div>';
}
function profileSwitcher() {
  if (!State.profiles.length) return '';
  return '<div class="chips"><span class="chip ' + (!State.activeProfile ? 'on' : '') + '" onclick="setProfile(null)">Everyone</span>' +
    State.profiles.map(function (p) { return '<span class="chip ' + (State.activeProfile === p.id ? 'on' : '') + '" onclick="setProfile(\'' + p.id + '\')">' + esc(p.person_name) + '</span>'; }).join('') + '</div>';
}
function setProfile(id) { State.activeProfile = id; DB.meta('active_profile', id); refresh(); }

// An empty Kitchen list says what would fill it and offers that step.
function kitchenEmpty(text, label, tab, pic) { return '<div class="empty">' + (pic ? art(pic) : '') + text + '<div class="btn-row" style="justify-content:center"><button class="btn sm ghost" onclick="showScreen(\'kitchen\',{tab:\'' + tab + '\'})">' + label + '</button></div></div>'; }
/* ---------- Kitchen ideas (was Home): what to cook, use up, restock, the shopping list ---------- */
// The one recipe at the top: cookable now and right for this person, food that needs using first,
// then whatever was cooked longest ago. A recipe that breaks a diet rule, or can't be checked, is never put here.
function tonightCard(r, uses) {
  var p = kitchenPerson();
  return '<div class="next tonight"><div class="when">Cook tonight</div><div class="row between"><div class="grow"><div class="what">' + esc(r.title) + '</div><div class="muted">' + recipeMeta(r) + '</div></div>' + recipeThumb(r) + '</div>' +
    '<ul class="why"><li>' + icon('tick') + ' You have everything</li>' + (p && dietFit(r.id, p.id) === 'ok' ? '<li>' + icon('tick') + ' Fits ' + esc(p.person_name) + '&rsquo;s diet rules</li>' : '') +
    (uses.length ? '<li>' + icon('tick') + ' Uses up the ' + uses.map(esc).join(' and ') + '</li>' : '') + '</ul>' +
    '<div class="btn-row"><button class="btn" onclick="showScreen(\'recipe\',\'' + r.id + '\')">See the recipe</button></div></div>';
}
function renderKitchenIdeas() {
  var info = function (r) { return S.recipeInfo[r.id]; }, person = kitchenPerson();
  var expiring = Logic.expiringSoon(State.pantry, 4), names = {};
  expiring.forEach(function (p) { names[p.ingredient_id] = ingName(p.ingredient_id); });
  // Food past its date is listed so it can be checked, but never offered as something to cook with.
  var fresh = {}; expiring.forEach(function (p) { if (p.expires_on >= todayISO()) fresh[p.ingredient_id] = true; });
  var usesOf = function (r) { return uniq((S.linesByRecipe[r.id] || []).filter(function (l) { return fresh[l.ingredient_id]; }).map(function (l) { return names[l.ingredient_id]; })); };
  var cookNow = State.recipes.filter(function (r) { return info(r).cov.pct === 100 && info(r).cov.total > 0; }).sort(function (a, b) { return (a.last_cooked_on || '') < (b.last_cooked_on || '') ? -1 : 1; });
  var good = cookNow.filter(function (r) { return !r.review_flag && !(S.linesByRecipe[r.id] || []).some(function (l) { return names[l.ingredient_id] && !fresh[l.ingredient_id]; }) && (person ? [person] : State.profiles).every(function (p) { return /^(ok|none)$/.test(dietFit(r.id, p.id)); }); });
  var top = good.filter(function (r) { return usesOf(r).length; })[0] || good[0];
  var shown = {}; if (top) shown[top.id] = true;
  var take = function (list, n) { list = list.filter(function (r) { return !shown[r.id]; }).slice(0, n); list.forEach(function (r) { shown[r.id] = true; }); return list; };
  var alsoNow = take(cookNow, 5);
  var useUp = take(State.recipes.filter(function (r) { return usesOf(r).length; }), 4);
  var oneTrip = take(State.recipes.filter(function (r) { var c = info(r).cov; return c.pct >= 80 && c.pct < 100; }), 5);
  var restock = Logic.restockSuggestions(State.pantry, S.usageByIng, S.ingById);
  var open = State.shopping.filter(function (s) { return !s.done; });
  var renalPlan = hasRenalPack(), html = kitchenPeople();
  // A family on the renal starter pack sees its meal plan first; everyone else finds it at the bottom.
  if (renalPlan) html += '<h2>Meal plan</h2>' + mealPlanCard();
  if (!State.recipes.length) html += '<div class="card"><h3>Welcome</h3><p class="muted">Add a recipe and a few pantry items and this screen fills in with what you can cook tonight. Try <b>Settings &rarr; This phone only &rarr; Load sample data</b> to see it working.</p></div>';
  html += top ? tonightCard(top, usesOf(top)) : cookNow.length ? '' : kitchenEmpty('Nothing you can cook from the pantry yet.', 'Add a recipe', 'add', 'empty-kitchen');
  if (expiring.length) html += '<div class="note soon"><b>Use soon</b><ul>' + expiring.slice().sort(function (a, b) { return a.expires_on < b.expires_on ? -1 : 1; }).map(function (p) { return '<li>' + esc(cap(names[p.ingredient_id])) + ': ' + esc(useBy(p.expires_on)) + '</li>'; }).join('') + '</ul></div>';
  if (alsoNow.length) html += '<h2>' + (top ? 'You could also cook' : 'You have everything for') + '</h2>' + recipeRows(alsoNow);
  if (useUp.length) html += '<h2>Other ways to use it up</h2>' + recipeRows(useUp);
  if (oneTrip.length) html += '<h2>One trip away</h2>' + recipeRows(oneTrip);
  if (open.length || restock.length) html += '<h2>Shopping list' + (open.length ? ' (' + open.length + ')' : '') + '</h2>' + (open.length ? renderShoppingList(open) : '');
  if (restock.length) html += '<div class="card"><h3>Running low</h3>' + restock.map(function (s) { var n = ingName(s.ingredient_id); return '<div class="list-item"><div class="grow"><b>' + esc(cap(n)) + '</b><div class="muted">' + esc(cap(s.why)) + '</div></div><button class="btn sm ghost" aria-label="Add ' + esc(n) + ' to the list" onclick="addToList(\'' + s.ingredient_id + '\',\'low_stock\')">+ List</button></div>'; }).join('') + '</div>';
  if (!renalPlan) html += '<h2>Starter meal plans</h2>' + mealPlanCard();
  return html;
}
// Walk-the-store order. Each device keeps its own (stores differ); the default suits most US groceries.
var DEFAULT_AISLES = ['produce', 'bakery', 'meat', 'dairy', 'pantry', 'spice', 'frozen', 'drink', 'other'];
function aisleOrder() {
  var saved = State.aisleOrder || [];
  return saved.concat(DEFAULT_AISLES.filter(function (a) { return saved.indexOf(a) < 0; }));
}
function shoppingByAisle(items) {
  var byCat = {};
  items.forEach(function (s) { var cat = (S.ingById[s.ingredient_id] || {}).category || 'other'; (byCat[cat] = byCat[cat] || []).push(s); });
  return aisleOrder().filter(function (a) { return byCat[a]; }).map(function (a) { return { aisle: a, items: byCat[a] }; })
    .concat(Object.keys(byCat).filter(function (c) { return aisleOrder().indexOf(c) < 0; }).map(function (c) { return { aisle: c, items: byCat[c] }; }));
}
var SHOP_WHY = { low_stock: 'running low', missing_for_recipe: 'for a recipe', renal_week: 'for the meal plan', manual: '' };
function renderShoppingList(items) {
  return '<div class="card shop">' + shoppingByAisle(items).map(function (g) {
    return '<h3>' + esc(cap(g.aisle)) + '</h3>' + g.items.map(function (s) {
      var why = SHOP_WHY[s.reason] != null ? SHOP_WHY[s.reason] : (s.reason || '').replace(/_/g, ' ');
      return '<label class="list-item"><input type="checkbox" onchange="toggleShop(\'' + s.id + '\')"><span class="grow"><b>' + esc(cap(ingName(s.ingredient_id))) + '</b><span class="muted">' + [fmtQty(s.qty, s.unit), esc(why)].filter(Boolean).join(' · ') + '</span></span></label>';
    }).join('');
  }).join('') + '<div class="btn-row"><button class="btn ghost sm" onclick="shareShoppingList()">Share the list</button></div></div>';
}
function shoppingListText() {
  return 'Shopping list\n' + shoppingByAisle(State.shopping.filter(function (s) { return !s.done; })).map(function (g) {
    return '\n' + g.aisle.toUpperCase() + '\n' + g.items.map(function (s) { return '- ' + (S.ingById[s.ingredient_id] || {}).name + (s.qty ? ' (' + fmtQty(s.qty, s.unit) + ')' : ''); }).join('\n');
  }).join('\n');
}
// Hand the list to texts, notes or email; fall back to the clipboard.
function shareShoppingList() {
  var text = shoppingListText();
  if (navigator.share) return navigator.share({ title: 'Shopping list', text: text }).catch(function () {});
  copyText(text, 'List copied');
}
function copyText(text, msg) {
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(function () { toast(msg || 'Copied'); }, function () { toast('Could not copy'); });
  toast('Copy is not available here');
}
function moveAisle(aisle, dir) {
  var order = aisleOrder(), i = order.indexOf(aisle), j = i + dir;
  if (i < 0 || j < 0 || j >= order.length) return;
  order.splice(i, 1); order.splice(j, 0, aisle);
  State.aisleOrder = order;
  DB.meta('aisle_order', order).then(refresh);
}

/* ---------- Recipes ---------- */
var FACETS = { fit: ['can cook now', 'one trip away', 'expiring'], meal: ['breakfast', 'lunch', 'dinner', 'snack', 'dessert'], cat: ['produce', 'dairy', 'meat', 'pantry', 'spice', 'frozen', 'bakery', 'drink'] };
function toggleFilter(k, v) { State.filters[k] = State.filters[k] === v ? null : v; refresh(); }
function matchesQuery(r, q) {
  if (!q) return true;
  var hay = [r.title, r.cuisine, r.notes, (r.meal_type || []).join(' ')].concat((S.linesByRecipe[r.id] || []).map(function (l) { return (S.ingById[l.ingredient_id] || {}).name; })).join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).every(function (t) { return hay.indexOf(t) > -1; });
}
function filteredRecipes() {
  var f = State.filters, q = State.q, who = kitchenPerson();
  if (who && !(S.rulesByProfile[who.id] || []).length) who = null; // no rules, nothing to filter by
  var expIds = {}; Logic.expiringSoon(State.pantry, 4).forEach(function (p) { expIds[p.ingredient_id] = true; });
  return State.recipes.filter(function (r) {
    var info = S.recipeInfo[r.id];
    if (!matchesQuery(r, q)) return false;
    if (f.fit === 'can cook now' && info.cov.pct < 100) return false;
    if (f.fit === 'one trip away' && (info.cov.pct < 80 || info.cov.pct === 100)) return false;
    if (f.fit === 'expiring' && !(S.linesByRecipe[r.id] || []).some(function (l) { return expIds[l.ingredient_id]; })) return false;
    if (f.meal && (r.meal_type || []).indexOf(f.meal) < 0) return false;
    if (f.cat && !(S.linesByRecipe[r.id] || []).some(function (l) { return (S.ingById[l.ingredient_id] || {}).category === f.cat; })) return false;
    if (f.profileOk && who && dietFit(r.id, who.id) !== 'ok') return false;
    if (f.review && !r.review_flag) return false;
    return true;
  }).sort(function (a, b) { return S.recipeInfo[b.id].cov.pct - S.recipeInfo[a.id].cov.pct; });
}
function renderRecipes() {
  var f = State.filters, who = kitchenPerson();
  var chip = function (on, act, word) { return '<button class="chip' + (on ? ' on' : '') + '" aria-pressed="' + !!on + '" onclick="' + act + '">' + esc(word) + '</button>'; };
  var chips = function (k, vals) { return vals.map(function (v) { return chip(f[k] === v, 'toggleFilter(\'' + k + '\',\'' + v + '\')', cap(v)); }).join(''); };
  var picked = [f.meal, f.cat].filter(Boolean).map(cap).join(', ');
  return '<div class="search"><input type="search" aria-label="Search recipes" placeholder="Search recipes, ingredients, cuisine" value="' + esc(State.q) + '" oninput="State.q=this.value;refreshList()"></div>' +
    kitchenPeople() +
    '<div class="chips">' + chips('fit', FACETS.fit) + (who && (S.rulesByProfile[who.id] || []).length ? chip(f.profileOk, 'State.filters.profileOk=!State.filters.profileOk;refresh()', 'Fits ' + who.person_name) : '') + '</div>' +
    '<details class="more-filters" data-fold="recipe-filters"' + (foldOpen('recipe-filters') ? ' open' : '') + ' ontoggle="foldSave(this)"><summary>' + (picked ? 'Showing: <b>' + esc(picked) + '</b>' : 'Meal and food type') + icon('chev') + '</summary>' +
    '<div class="chips">' + chips('meal', FACETS.meal) + '</div><div class="chips">' + chips('cat', FACETS.cat) + '</div></details>' +
    reviewBanner() +
    '<div class="row between"><h2 id="recipeCount"></h2><button class="btn sm writer-only" onclick="editRecipe()">+ New recipe</button></div>' +
    '<div id="recipeList"></div>';
}
function recipeListHtml(list) {
  if (list.length) return recipeRows(list);
  var ing = State.q && Logic.ingredientMatch(State.q, State.ingredients), n = ing ? State.recipes.filter(function (r) { return (S.linesByRecipe[r.id] || []).some(function (l) { return l.ingredient_id === ing.id; }); }).length : 0;
  return '<div class="empty">' + (State.recipes.length ? 'No matches.' : 'No recipes yet.') + '</div>' + (ing ? '<div class="note">' + plural(n, 'recipe uses', 'recipes use') + ' ' + esc(ing.name) + '. <button class="btn sm" onclick="addToList(\'' + ing.id + '\',\'manual\')">Add to list</button></div>' : '');
}
function reviewBanner() {
  var n = State.recipes.filter(function (r) { return r.review_flag; }).length;
  if (!n && !State.filters.review) return '';
  return '<div class="note">' + (n ? n + ' imported recipe' + (n === 1 ? '' : 's') + ' flagged to check. ' : 'Nothing left to check. ') +
    '<button class="btn sm' + (State.filters.review ? '' : ' ghost') + '" onclick="State.filters.review=!State.filters.review;refresh()">' + (State.filters.review ? 'Show all' : 'Show flagged') + '</button></div>';
}
function refreshList() {
  var el = document.getElementById('recipeList'); if (!el) return;
  var list = filteredRecipes();
  document.getElementById('recipeCount').textContent = plural(list.length, 'recipe');
  el.innerHTML = recipeListHtml(list); hydratePhotos();
}

function renderRecipe(id) {
  S.lastArg = id;
  var r = State.recipes.find(function (x) { return x.id === id; });
  if (!r) return '<div class="empty">Recipe not found.</div>';
  var info = S.recipeInfo[id], lines = S.linesByRecipe[id] || [];
  var vars = State.variations.filter(function (v) { return v.recipe_id === id; });
  var fitHtml = '';
  if (r.review_flag) fitHtml += '<div class="note"><b>Check this import:</b> ' + esc(r.review_flag) + ' <button class="btn sm" onclick="clearReviewFlag(\'' + id + '\')">Looks good</button> <button class="btn sm ghost" onclick="editRecipe(\'' + id + '\')">Fix it</button></div>';
  State.profiles.forEach(function (p) { var f = info.fits[p.id]; if (f.reasons.length) fitHtml += '<div class="note"><b>' + esc(p.person_name) + ':</b> ' + esc(f.reasons.join('; ')) + ' <button class="btn sm ghost" onclick="askSwaps(\'' + id + '\',\'' + p.id + '\')">Suggest swaps</button></div>'; });
  return (r.photo_data || r.photo_path ? '<img class="photo-hero" alt="Photo of ' + esc(r.title) + '" data-photo="' + r.id + '" data-store="recipes"' + (r.photo_data ? ' src=\"' + esc(r.photo_data) + '\"' : '') + '>' : '') +
    '<div class="next recipe-top"><div class="what">' + esc(r.title) + '</div>' +
    '<div class="muted">' + [r.cuisine, r.servings ? plural(r.servings, 'serving') : '', (r.prep_min || r.cook_min) ? ((r.prep_min || 0) + (r.cook_min || 0)) + ' min' : '', r.times_cooked ? 'cooked ' + (r.times_cooked === 1 ? 'once' : r.times_cooked + ' times') : ''].filter(Boolean).map(esc).join(' · ') + '</div>' +
    '<div class="rec-badges">' + onHand(info.cov) + profileBadge(id) + '</div>' + fitHtml +
    '<div class="btn-row"><button class="btn" onclick="cookedThis(\'' + id + '\')">I cooked this</button><button class="btn ghost" onclick="logFromRecipe(\'' + id + '\')">I ate this</button>' + (info.cov.missing.length ? '<button class="btn ghost" onclick="addMissingToList(\'' + id + '\')">Add missing to list</button>' : '') + '<button class="btn ghost" onclick="editRecipe(\'' + id + '\')">Edit</button></div></div>' +
    '<h2>Ingredients</h2><div class="card">' + (lines.length ? lines.map(function (l) {
      var ing = S.ingById[l.ingredient_id] || {}; var have = !info.cov.missing.some(function (m) { return m.id === l.id; });
      return '<div class="ing-line ' + (have ? 'have' : '') + '"><div>' + (have || l.optional ? '<span class="have-mark">&#10003;</span>' : '<span class="need-mark">&#9675;</span>') + ' ' + esc(fmtQty(l.qty, l.unit)) + ' <b>' + esc(ing.name || '?') + '</b>' + (l.prep_note ? ' <span class="muted">' + esc(l.prep_note) + '</span>' : '') + (l.optional ? ' <span class="badge">optional</span>' : '') + '</div>' + (have || l.optional ? '' : '<span class="badge">need</span>') + '</div>';
    }).join('') : '<div class="empty">No ingredients yet.</div>') + '</div>' +
    '<h2>Steps</h2><div class="card">' + ((r.steps || []).length ? '<ol class="steps">' + r.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>' : '<div class="empty">No steps yet.</div>') + '</div>' +
    (r.notes ? '<h2>Notes</h2><div class="card">' + esc(r.notes).replace(/\n/g, '<br>') + '</div>' : '') +
    '<h2>Nutrition per serving</h2>' + (info.nut.knownLines < info.nut.totalLines ? '<p class="note">Only ' + info.nut.knownLines + ' of ' + info.nut.totalLines + ' ingredients have nutrition data, so the real numbers are higher.</p>' : '') + dvTiles(info.nut.perServing) +
    '<h2>Variations</h2><p class="muted">Pick one and the AI suggests a version.</p><div class="chips">' + ['lighter', 'faster', 'use what I have', 'different cuisine', 'leftover remix'].map(function (a) { return '<button class="chip" onclick="askVariation(\'' + id + '\',\'' + a + '\')">' + cap(a) + '</button>'; }).join('') + '</div>' +
    (vars.length ? vars.map(function (v) { return '<div class="card"><h3>' + esc(v.title) + ' <span class="badge">' + esc(v.kind) + '</span></h3><div class="muted">' + esc((v.body && v.body.summary) || '') + '</div>' + ((v.body && v.body.changes) || []).map(function (c) { return '<div>&bull; ' + esc(c) + '</div>'; }).join('') + '</div>'; }).join('') : '');
}

function editRecipe(id) {
  S.pendingDraft = null; S.pendingPhoto = null;
  var r = id ? State.recipes.find(function (x) { return x.id === id; }) : { title: '', servings: 4, steps: [], meal_type: [] };
  var hasPhoto = !!(r.photo_data || r.photo_path);
  var lines = id ? (S.linesByRecipe[id] || []).map(function (l) { return fmtQty(l.qty, l.unit) + ' ' + ((S.ingById[l.ingredient_id] || {}).name || '') + (l.prep_note ? ', ' + l.prep_note : ''); }).join('\n') : '';
  openSheet('<h2 style="margin-top:0">' + (id ? 'Edit' : 'New') + ' recipe</h2>' +
    '<label>Title</label><input id="fTitle" value="' + esc(r.title) + '">' +
    '<div class="row"><div class="grow"><label>Servings</label><input id="fServ" type="number" value="' + (r.servings || 4) + '"></div><div class="grow"><label>Cuisine</label><input id="fCuis" value="' + esc(r.cuisine || '') + '"></div></div>' +
    '<div class="row"><div class="grow"><label>Prep min</label><input id="fPrep" type="number" value="' + (r.prep_min || '') + '"></div><div class="grow"><label>Cook min</label><input id="fCook" type="number" value="' + (r.cook_min || '') + '"></div></div>' +
    '<label>Meal type</label><div class="chips">' + FACETS.meal.map(function (m) { return '<span class="chip meal-chip ' + ((r.meal_type || []).indexOf(m) > -1 ? 'on' : '') + '" data-v="' + m + '" onclick="this.classList.toggle(\'on\')">' + m + '</span>'; }).join('') + '</div>' +
    '<label>Ingredients, one per line ("2 cups flour, sifted")</label><textarea id="fIng" rows="7">' + esc(lines) + '</textarea>' +
    '<label>Steps, one per line</label><textarea id="fSteps" rows="6">' + esc((r.steps || []).join('\n')) + '</textarea>' +
    '<label>Notes</label><textarea id="fNotes" rows="3">' + esc(r.notes || '') + '</textarea>' +
    '<label>Photo</label><div class="row">' + '<img id="fPhotoPrev" class="photo-thumb' + (hasPhoto ? '' : ' hidden') + '" alt=""' + (r.photo_data ? ' src=\"' + esc(r.photo_data) + '\"' : '') + '>' +
    '<input id="fPhoto" type="file" accept="image/*" class="grow" onchange="previewRecipePhoto(this)"></div>' +
    (hasPhoto ? '<label class="row" style="color:inherit"><input id="fPhotoRemove" type="checkbox" style="width:auto"> Remove photo</label>' : '') +
    '<p class="muted hidden" id="fPhotoNote">The scanned photo will be kept with this recipe.</p>' +
    '<div class="btn-row"><button class="btn" onclick="saveRecipeForm(' + (id ? '\'' + id + '\'' : 'null') + ')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>' + (id ? '<button class="btn danger" onclick="deleteRecipe(\'' + id + '\')">Delete</button>' : '') + '</div>');
}
function saveRecipeForm(id) {
  var v = function (i) { return document.getElementById(i).value; };
  var rec = id ? State.recipes.find(function (x) { return x.id === id; }) : { source_type: 'manual', times_cooked: 0 };
  rec.title = v('fTitle').trim(); if (!rec.title) return toast('Title required');
  rec.servings = +v('fServ') || 1; rec.cuisine = v('fCuis').trim(); rec.prep_min = +v('fPrep') || null; rec.cook_min = +v('fCook') || null;
  rec.meal_type = [].map.call(document.querySelectorAll('.meal-chip.on'), function (c) { return c.dataset.v; });
  rec.steps = v('fSteps').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  rec.notes = v('fNotes').trim();
  if (id) rec.review_flag = null; // editing an imported recipe counts as checking it
  if (!id && S.pendingDraft) { rec.source_type = S.pendingDraft.source_type || 'manual'; if (S.pendingDraft.source_ref) rec.source_ref = S.pendingDraft.source_ref; }
  var lineTexts = v('fIng').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  var file = document.getElementById('fPhoto').files[0];
  var remove = document.getElementById('fPhotoRemove') && document.getElementById('fPhotoRemove').checked;
  var photo = file ? downscale(file, 1280) : Promise.resolve(remove ? null : S.pendingPhoto);
  photo.then(function (dataUrl) {
    if (dataUrl || remove) {
      // Replacing or removing: the old cloud copy is queued for deletion; a new one uploads on sync.
      if (rec.photo_path) Sync.removePhoto(rec.photo_path);
      rec.photo_path = null; rec.photo_data = dataUrl || null;
    }
    return saveRecipeWithLines(rec, lineTexts.map(Units.parseLine));
  }).then(function (saved) {
    closeSheet(); toast('Saved');
    if (Sync.enabled() && saved.photo_data && !saved.photo_path) syncNow();
    return loadAll().then(function () { showScreen('recipe', saved.id); });
  });
}
function previewRecipePhoto(input) {
  var f = input.files[0], img = document.getElementById('fPhotoPrev');
  if (!f || !img) return;
  img.src = URL.createObjectURL(f); img.classList.remove('hidden');
}
function deleteRecipe(id) {
  if (!confirm('Delete this recipe?')) return;
  Sync.removeRecordPhotos('recipes', id);
  Promise.all((S.linesByRecipe[id] || []).map(function (l) { return DB.remove('recipe_ingredients', l.id); })).then(function () { return DB.remove('recipes', id); }).then(function () { closeSheet(); return loadAll(); }).then(function () { showScreen('recipes'); });
}

function linkRow(pic, word, act) { return '<button class="link-row" onclick="' + act + '"><span class="sr-ico">' + icon(pic) + '</span><span class="grow">' + word + '</span>' + icon('chev') + '</button>'; }

/* ---------- Add / Scan ---------- */
function renderScan() {
  var cloud = Sync.enabled();
  return '<p class="muted">' + (cloud ? 'You check everything the photo reader finds before it is saved.' : 'Photos, receipts and links need the cloud, which is not set up on this phone. Barcodes, typing and pasting still work.') + '</p>' +
    '<h2>Recipes</h2><div class="capture">' + capBtn(icon('camera'), 'Photo', 'scanPhoto(\'recipe\')', 'Take a photo of a recipe', true) + capBtn(icon('image'), 'Saved photo', 'scanPhoto(\'recipe\', true)', 'Recipe from a saved photo') +
    capBtn(icon('link'), 'Link or text', 'pasteRecipe()', 'Paste a recipe link or text') + capBtn(icon('pencil'), 'Type it', 'editRecipe()', 'Type a recipe') + '</div>' +
    '<div class="link-list">' + linkRow('books', 'Import several recipe photos', 'batchImportRecipes()') + '</div>' +
    '<h2>Groceries</h2><div class="capture">' + capBtn(icon('camera'), 'Photo', 'scanGroceries(false)', 'Take a photo of groceries', true) + capBtn(icon('receipt'), 'Receipt', 'scanPhoto(\'receipt\')', 'Take a photo of a receipt') +
    capBtn(icon('barcode'), 'Barcode', 'scanBarcode()', 'Scan a barcode') + capBtn(icon('pencil'), 'Type it', 'editPantryItem()', 'Type a pantry item') + '</div>' +
    '<div class="link-list">' + linkRow('image', 'Groceries from saved photos', 'scanGroceries(true)') + linkRow('receipt', 'Receipt from a saved photo', 'scanPhoto(\'receipt\', true)') + '</div>' +
    '<h2>Eaten already</h2><div class="link-list">' + linkRow('meal', 'Log a meal', 'logFood()') + '</div>' +
    '<input id="scanFile" type="file" accept="image/*" capture="environment" class="hidden" onchange="onScanFile(this)">' +
    '<input id="scanLibrary" type="file" accept="image/*" class="hidden" onchange="onScanFile(this)">' +
    '<input id="scanBatch" type="file" accept="image/*" multiple class="hidden" onchange="onBatchFiles(this)">' + groceryInputs();
}
var scanKind = 'recipe';
// fromLibrary opens the saved-photos picker; otherwise the camera opens directly.
function scanPhoto(kind, fromLibrary) { scanKind = kind; if (!Sync.enabled()) return toast('Configure Supabase first (Settings)'); document.getElementById(fromLibrary ? 'scanLibrary' : 'scanFile').click(); }
function onScanFile(input) {
  var file = input.files[0]; if (!file) return;
  scanImage(scanKind, file);
  input.value = '';
}
// Recipe or receipt photo (from the camera, a file, or a share) -> cloud parse -> review screen.
function scanImage(kind, fileOrBlob) {
  closeSheet(); toast('Reading photo...');
  var shot;
  downscale(fileOrBlob, 1600).then(function (dataUrl) {
    shot = dataUrl;
    return Sync.brain(kind === 'receipt' ? 'parse_receipt' : 'parse_recipe', { image: dataUrl, ingredients: State.ingredients.map(function (i) { return i.name; }) });
  }).then(function (res) { kind === 'receipt' ? reviewPantry((res.items || []).filter(function (i) { return i.is_food !== false; }), 'receipt') : reviewRecipe(res, 'photo', shot); })
    .catch(function (e) { toast('Scan failed: ' + e.message); });
}
function downscale(file, max) {
  return new Promise(function (resolve, reject) {
    var img = new Image(); var url = URL.createObjectURL(file);
    img.onload = function () { var s = Math.min(1, max / Math.max(img.width, img.height)); var c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('This photo could not be opened.')); };
    img.src = url;
  });
}
/* ---------- Pantry from photos ---------- */
// Photos of food on hand (live or saved, up to 6) -> the cloud lists the items -> the usual pantry review.
function groceryInputs() {
  return '<input id="groceryCam" type="file" accept="image/*" capture="environment" class="hidden" onchange="onGroceryFiles(this)">' +
    '<input id="groceryLib" type="file" accept="image/*" multiple class="hidden" onchange="onGroceryFiles(this)">';
}
function scanGroceries(fromLibrary) {
  if (!Sync.enabled()) return toast('Configure Supabase first (Settings)');
  document.getElementById(fromLibrary ? 'groceryLib' : 'groceryCam').click();
}
function onGroceryFiles(input) {
  var files = [].slice.call(input.files || []); input.value = '';
  if (!files.length) return;
  if (files.length > 6) { toast('Using the first 6 photos'); files = files.slice(0, 6); }
  readGroceryPhotos(files);
}
function readGroceryPhotos(files) {
  closeSheet(); toast('Looking at ' + (files.length === 1 ? 'the photo' : files.length + ' photos') + '...');
  Promise.all(files.map(function (f) { return downscale(f, 1600); })).then(function (images) {
    return Sync.brain('pantry_photo', { images: images, ingredients: State.ingredients.map(function (i) { return i.name; }) });
  }).then(function (res) {
    var items = (res.items || []).filter(function (i) { return i.is_food !== false; });
    if (!items.length) return toast('No food items found in that photo.');
    reviewPantry(items, 'photo');
  }).catch(function (e) { toast('Could not read the photo: ' + e.message); });
}

/* ---------- Batch recipe import ---------- */
// Many saved photos at once. Each photo is read on its own; pages that look cut off are
// matched up (Logic.stitchPages) and re-read together; every recipe is saved straight
// away, and anything the reader was unsure about gets review_flag for a later look.
var BATCH_MAX = 20, BATCH_PAGES_MAX = 6; // the brain reads at most 6 photos in one call
var batchRunning = false; // one import at a time, so progress and summaries never mix
function batchImportRecipes() {
  if (!Sync.enabled()) return toast('Configure Supabase first (Settings)');
  if (batchRunning) return toast('An import is still running. Wait for it to finish first.');
  document.getElementById('scanBatch').click();
}
function onBatchFiles(input) {
  var files = [].slice.call(input.files || []); input.value = '';
  if (!files.length) return;
  if (files.length > BATCH_MAX) { toast('Importing the first ' + BATCH_MAX + ' photos'); files = files.slice(0, BATCH_MAX); }
  runRecipeBatch(files);
}
// The batch panel's element, only while that panel is still the open sheet.
function batchEl(id) {
  var sheet = document.getElementById('sheet'), el = document.getElementById(id);
  return el && sheet && !sheet.classList.contains('hidden') ? el : null;
}
// Capture order is the best guess at page order (a page and the next are usually shot
// back to back). Use each photo's EXIF capture time when every photo has one; file dates
// can be reset by saving or downloading, so they are only the fallback.
function orderByCapture(files) {
  return Promise.all(files.map(function (f) {
    return f.slice(0, 131072).arrayBuffer().then(Logic.exifTakenAt, function () { return null; });
  })).then(function (taken) {
    var exif = taken.every(function (t) { return t != null; });
    var key = files.map(function (f, i) { return exif ? taken[i] : f.lastModified; });
    return files.map(function (f, i) { return i; })
      .sort(function (a, b) { return (key[a] - key[b]) || files[a].name.localeCompare(files[b].name); })
      .map(function (i) { return files[i]; });
  });
}
function runRecipeBatch(files) {
  batchRunning = true;
  var total = files.length;
  openSheet('<h2 style="margin-top:0">Importing ' + total + ' photo' + (total === 1 ? '' : 's') + '</h2>' +
    '<p id="batchMsg">Getting the photos in order...</p><progress id="batchBar" max="' + total + '" value="0" style="width:100%"></progress>' +
    '<p class="muted">Recipes save as they finish. You can close this; the import keeps going while the app is open.</p>');
  orderByCapture(files).then(function (sorted) { readBatch(sorted); }, function (e) { batchRunning = false; toast('Import stopped: ' + e.message); });
}
function readBatch(files) {
  var total = files.length, known = State.ingredients.map(function (i) { return i.name; });
  var shots = [], reads = [], done = 0, next = 0;
  function say(text) { var m = batchEl('batchMsg'), b = batchEl('batchBar'); if (m) m.textContent = text; if (b) b.value = done; }
  function readOne(i) {
    return downscale(files[i], 1600).then(function (d) { shots[i] = d; return Sync.brain('parse_recipe', { image: d, batch: true, ingredients: known }); })
      .then(function (r) { reads[i] = r; }, function (e) { reads[i] = { error: e.message }; })
      .then(function () { done++; say('Read ' + done + ' of ' + total + '...'); });
  }
  function worker() { if (next >= total) return Promise.resolve(); var i = next++; return readOne(i).then(worker); }
  Promise.all([worker(), worker()]).then(function () {
    var failed = 0, empty = 0, firstError = '';
    // Skipped photos keep their place, so pages on either side of one never look adjacent.
    var pages = reads.map(function (r) {
      if (r.error) { failed++; firstError = firstError || r.error; return { skip: true }; }
      if (!r.title && !(r.ingredients || []).length && !(r.steps || []).length) { empty++; return { skip: true }; }
      return { starts_mid: !!r.starts_mid_recipe, ends_incomplete: !!r.ends_incomplete };
    });
    var groups = Logic.stitchPages(pages);
    var saved = 0, flagged = 0, chain = Promise.resolve();
    say('Saving ' + groups.length + ' recipe' + (groups.length === 1 ? '' : 's') + '...');
    groups.forEach(function (g) {
      var idx = g.pages;
      chain = chain.then(function () {
        if (idx.length === 1) return { draft: reads[idx[0]], incomplete: !g.complete };
        if (idx.length > BATCH_PAGES_MAX) return { draft: joinDrafts(idx.map(function (i) { return reads[i]; })), incomplete: !g.complete };
        // Several pages: read them together so steps split across a page break join up.
        return Sync.brain('parse_recipe', { images: idx.map(function (i) { return shots[i]; }), batch: true, ingredients: known })
          .then(function (d) { return { draft: d, incomplete: d.starts_mid_recipe || d.ends_incomplete }; },
            function () { return { draft: joinDrafts(idx.map(function (i) { return reads[i]; })), incomplete: !g.complete }; });
      }).then(function (res) {
        var flag = batchFlag(res.draft, idx.length, res.incomplete);
        return saveBatchRecipe(res.draft, shots[idx[0]], flag).then(function () { saved++; if (flag) flagged++; });
      }).catch(function (e) { failed++; firstError = firstError || ('saving failed: ' + e.message); });
    });
    return chain.then(function () {
      var parts = ['Saved ' + saved + ' recipe' + (saved === 1 ? '' : 's')];
      if (flagged) parts.push(flagged + ' flagged to check');
      if (empty) parts.push(empty + ' photo' + (empty === 1 ? '' : 's') + ' had no recipe');
      if (failed) parts.push(failed + ' failed (' + firstError + ')');
      done = total; say(parts.join(', ') + '.');
      return loadAll().then(function () {
        var m = batchEl('batchMsg');
        if (m) m.insertAdjacentHTML('afterend', '<div class="btn-row"><button class="btn" onclick="closeSheet();State.filters.review=' + (flagged ? 'true' : 'false') + ';showScreen(\'recipes\')">' + (flagged ? 'Review flagged' : 'See recipes') + '</button><button class="btn ghost" onclick="closeSheet()">Done</button></div>');
        else toast(parts.join(', '));
        if (Sync.enabled()) syncNow();
      });
    });
  }).then(function () { batchRunning = false; }, function (e) { batchRunning = false; toast('Import stopped: ' + e.message); });
}
// Fallback when the combined re-read fails: stack the single-page reads in order.
function joinDrafts(drafts) {
  return {
    title: (drafts.find(function (d) { return d.title; }) || {}).title || '',
    servings: drafts[0].servings, cuisine: drafts[0].cuisine, meal_type: drafts[0].meal_type, prep_min: drafts[0].prep_min, cook_min: drafts[0].cook_min,
    ingredients: [].concat.apply([], drafts.map(function (d) { return d.ingredients || []; })),
    steps: [].concat.apply([], drafts.map(function (d) { return d.steps || []; })),
    notes: drafts.map(function (d) { return d.notes; }).filter(Boolean).join('\n'),
    confidence: Math.min.apply(null, drafts.map(function (d) { return d.confidence || 0; })),
    issues: [].concat.apply([], drafts.map(function (d) { return d.issues || []; })).concat('pages joined without a combined read')
  };
}
// Why a batch recipe needs a person's look, or null when it read cleanly.
function batchFlag(d, pageCount, incomplete) { // keeps up to 4 reported issues
  var f = [];
  if (pageCount > 1) f.push('combined from ' + pageCount + ' photos');
  if (incomplete) f.push('may be missing a page');
  if ((d.confidence || 0) < 0.6) f.push('hard to read');
  if (!d.title) f.push('no title found');
  (d.issues || []).slice(-4).forEach(function (s) { if (s) f.push(String(s)); });
  return f.length ? f.join('; ').slice(0, 300) : null;
}
function saveBatchRecipe(d, shot, flag) {
  var rec = { title: d.title || 'Untitled recipe', servings: d.servings || 4, cuisine: d.cuisine || '', prep_min: d.prep_min || null, cook_min: d.cook_min || null,
    meal_type: d.meal_type || [], steps: d.steps || [], notes: d.notes || '', source_type: 'photo', times_cooked: 0, photo_data: shot || null, review_flag: flag };
  return saveRecipeWithLines(rec, (d.ingredients || []).map(function (l) { return { qty: l.qty, unit: l.unit || '', name: l.name, prep: (l.prep || '') + (l.optional ? ' (optional)' : '') }; }));
}
// Clears only the flag on the stored record, so a sync that landed meanwhile (a photo
// path, a deletion from another device) is never overwritten by the copy on screen.
function clearReviewFlag(id) {
  DB.update('recipes', id, function (cur) { if (!cur || cur.deleted) return null; cur.review_flag = null; return cur; })
    .then(loadAll).then(function () { toast('Marked as checked'); refresh(); });
}

function scanBarcode() {
  scanSession++;
  openSheet('<h2 style="margin-top:0">Scan a barcode</h2>' +
    '<div class="scan-view"><video id="scanVideo" playsinline muted></video><div class="scan-guide"></div></div>' +
    '<canvas id="scanCanvas" class="hidden"></canvas>' +
    '<p class="muted" id="scanMsg">Point the camera at the barcode and hold steady.</p>' +
    '<label>Or type the number</label><div class="row"><input id="scanManual" inputmode="numeric" class="grow" placeholder="012345678905"><button class="btn sm" onclick="onBarcode(document.getElementById(\'scanManual\').value.trim())">Look up</button></div>' +
    '<div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Done</button></div>');
  Scanner.start(document.getElementById('scanVideo'), document.getElementById('scanCanvas'), onBarcode, function (e) {
    var m = document.getElementById('scanMsg'); if (m) m.textContent = e.message;
    var v = document.querySelector('.scan-view'); if (v) v.classList.add('hidden');
  });
}
// Local match first (works offline), then the cloud lookup, then Open Food Facts directly.
// codes: normalised candidates from Scanner.candidates, best first.
function lookupBarcode(codes) {
  var hit = null;
  var known = State.ingredients.find(function (i) {
    return [i.upc].concat(i.barcodes || []).some(function (b) { return codes.some(function (c) { if (Scanner.sameProduct(c, b)) { hit = c; return true; } }); });
  });
  if (known) return Promise.resolve({ name: known.name, known: true, code: hit });
  var tryCode = function (i) {
    if (i >= codes.length) return Promise.resolve({ name: null, code: codes[0] });
    return remoteLookup(codes[i]).catch(function () { return { name: null }; }).then(function (res) {
      return res && res.name ? Object.assign(res, { code: codes[i] }) : tryCode(i + 1);
    });
  };
  return tryCode(0);
}
function remoteLookup(code) {
  var viaCloud = Sync.enabled() ? Sync.lookup('barcode', code) : Promise.reject(new Error('no cloud'));
  return viaCloud.catch(function () {
    return fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,nutriments').then(function (r) { return r.json(); }).then(function (d) {
      if (d.status !== 1) return { name: null };
      var n = d.product.nutriments || {};
      var mg = function (g) { return g != null ? Math.round(g * 1000) : null; };
      return { name: (d.product.product_name || '').toLowerCase(), nutrition: { kcal_100g: n['energy-kcal_100g'], protein_g: n.proteins_100g, carbs_g: n.carbohydrates_100g, fat_g: n.fat_100g, fiber_g: n.fiber_100g, sodium_mg: mg(n.sodium_100g), sugar_g: n.sugars_100g, potassium_mg: mg(n.potassium_100g) } };
    });
  });
}
function onBarcode(text, format) {
  if (!text) return;
  var codes = Scanner.candidates(text, format);
  if (!codes.length) return toast('That number does not look like a barcode');
  Scanner.stop();
  var mine = ++scanSession; // a newer lookup (or closing the sheet) supersedes this one
  var m = document.getElementById('scanMsg'); if (m) m.textContent = 'Found ' + codes[0] + ', looking it up...';
  lookupBarcode(codes).catch(function () { return { name: null, code: codes[0] }; }).then(function (res) {
    // The user closed the scanner (or opened another form) while this was in flight.
    if (mine !== scanSession || !document.getElementById('scanMsg')) return;
    if (!res.name) toast('Not in the product database. Name it once and it will be remembered.');
    reviewPantry([{ name: res.name || '', qty: 1, unit: 'each', nutrition: res.nutrition, upc: res.code, raw: 'barcode ' + res.code + (res.known ? ' (seen before)' : '') }], 'barcode');
  });
}
function pasteRecipe() {
  openSheet('<h2 style="margin-top:0">Link or paste</h2><label>Recipe URL or full text</label><textarea id="fPaste" rows="8" placeholder="https://... or paste the recipe text"></textarea><div class="btn-row"><button class="btn" onclick="submitPaste()">Parse</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div><p class="muted">Offline fallback: first line becomes the title, lines that start with a number become ingredients, the rest become steps.</p>');
}
function submitPaste() {
  var text = document.getElementById('fPaste').value.trim(); if (!text) return;
  closeSheet();
  if (Sync.enabled()) {
    toast('Parsing...');
    var isUrl = /^https?:\/\//i.test(text);
    Sync.brain('parse_recipe', isUrl ? { url: text } : { text: text }).then(function (res) { reviewRecipe(res, isUrl ? 'url' : 'paste'); }).catch(function (e) { toast(e.message); reviewRecipe(localParse(text), 'paste'); });
  } else reviewRecipe(localParse(text), 'paste');
}
function localParse(text) {
  var ls = text.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
  var title = ls.shift() || 'Untitled';
  var ing = [], steps = [];
  ls.forEach(function (l) { (/^[\d½¼¾]/.test(l) ? ing : steps).push(l); });
  return { title: title, servings: 4, ingredients: ing.map(Units.parseLine), steps: steps.map(function (s) { return s.replace(/^\d+[.)]\s*/, ''); }), confidence: 0.4 };
}
function reviewRecipe(draft, source, photoDataUrl) {
  var lines = (draft.ingredients || []).map(function (l) { return fmtQty(l.qty, l.unit) + ' ' + (l.name || '') + (l.prep ? ', ' + l.prep : ''); }).join('\n');
  editRecipe(); // resets pending state, so set it afterwards
  S.pendingDraft = Object.assign({ source_type: source }, draft);
  if (photoDataUrl) {
    S.pendingPhoto = photoDataUrl;
    var prev = document.getElementById('fPhotoPrev'); prev.src = photoDataUrl; prev.classList.remove('hidden');
    document.getElementById('fPhotoNote').classList.remove('hidden');
  }
  document.getElementById('fTitle').value = draft.title || '';
  document.getElementById('fServ').value = draft.servings || 4;
  document.getElementById('fCuis').value = draft.cuisine || '';
  document.getElementById('fIng').value = lines;
  document.getElementById('fSteps').value = (draft.steps || []).join('\n');
  document.getElementById('fNotes').value = draft.notes || '';
  var h = document.querySelector('#sheetBody h2'); h.innerHTML = 'Review scan <span class="badge ' + ((draft.confidence || 0) > 0.7 ? 'ok' : 'warn') + '">' + Math.round((draft.confidence || 0.5) * 100) + '% confident</span>';
}
function reviewPantry(items, source) {
  S.pendingPantry = items;
  openSheet('<h2 style="margin-top:0">Review ' + source + '</h2>' + items.map(function (it, i) {
    var m = Logic.ingredientMatch(it.name, State.ingredients);
    return '<div class="card"><div class="row"><input class="grow" id="rp-name-' + i + '" value="' + esc(m ? m.name : it.name) + '"><input id="rp-qty-' + i + '" type="number" step="any" style="width:70px" value="' + (it.qty || 1) + '"><input id="rp-unit-' + i + '" style="width:70px" value="' + esc(it.unit || '') + '"></div><div class="muted">' + (m ? 'matched ' + esc(m.name) : 'new ingredient') + (it.raw ? ' · from "' + esc(it.raw) + '"' : '') + '</div></div>';
  }).join('') + '<div class="btn-row"><button class="btn" onclick="commitPantryReview()">Add ' + (items.length > 1 ? 'all ' : '') + 'to pantry</button>' + (source === 'barcode' ? '<button class="btn ghost" onclick="commitPantryReview(true)">Add &amp; scan next</button>' : '') + '<button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
}
function commitPantryReview(scanNext) {
  var items = S.pendingPantry || [];
  var chain = Promise.resolve();
  var named = items.filter(function (it, i) { return document.getElementById('rp-name-' + i).value.trim(); });
  if (!named.length) return toast('Give it a name first');
  items.forEach(function (it, i) {
    var name = document.getElementById('rp-name-' + i).value.trim(), qty = +document.getElementById('rp-qty-' + i).value || 0, unit = document.getElementById('rp-unit-' + i).value.trim();
    if (!name) return; // blank line = skip it
    chain = chain.then(function () { return ensureIngredient(name, it.nutrition, it.upc); }).then(function (ing) {
      // Remember the barcode on whichever ingredient the user picked, so the next scan is instant.
      // Remember this barcode on the ingredient, even if it already has another (e.g. a second pack size).
      var known = it.upc && (Scanner.sameProduct(ing.upc, it.upc) || (ing.barcodes || []).some(function (b) { return Scanner.sameProduct(b, it.upc); }));
      var save = !it.upc || known ? Promise.resolve()
        : DB.put('ingredients', ing.upc ? Object.assign(ing, { barcodes: (ing.barcodes || []).concat(it.upc) }) : Object.assign(ing, { upc: it.upc }));
      return save.then(function () { return addToPantry(ing.id, qty, unit, guessLocation(ing), 'bought'); });
    });
  });
  chain.then(function () { toast('Pantry updated'); return loadAll(); }).then(function () {
    if (scanNext) { refresh(); scanBarcode(); } else { closeSheet(); showScreen('pantry'); }
  });
}
// Where a newly bought item goes: wherever this ingredient is already kept (so the
// existing record is topped up), else a default by category.
function guessLocation(ing) {
  var existing = (S.pantryByIng && S.pantryByIng[ing.id]) || [];
  if (existing.length) return existing[0].location || 'pantry';
  if (/frozen/.test(ing.name || '') || ing.category === 'frozen') return 'freezer';
  return ing.category === 'dairy' || ing.category === 'meat' || ing.category === 'produce' ? 'fridge' : 'pantry';
}

/* ---------- Pantry ---------- */
function renderPantry() {
  return '<div class="search"><input type="search" aria-label="Search the pantry" placeholder="Search pantry" value="' + esc(State.pq || '') + '" oninput="State.pq=this.value;refreshPantry()"></div>' +
    '<div class="capture writer-only">' + capBtn(icon('plus'), 'Add item', 'editPantryItem()', 'Add a pantry item', true) + capBtn(icon('camera'), 'Photo', 'scanGroceries(false)', 'Take a photo of groceries') + capBtn(icon('image'), 'Saved photo', 'scanGroceries(true)', 'Groceries from saved photos') + capBtn(icon('receipt'), 'Receipt', 'showScreen(\'kitchen\',{tab:\'add\'})', 'Scan a receipt') + '</div>' + groceryInputs() +
    '<div id="pantryList"></div>';
}
function pantryRow(p, soon) {
  var n = ingName(p.ingredient_id), low = p.par_qty != null && (p.qty || 0) < p.par_qty;
  return '<div class="list-item"><button class="row-open grow" onclick="editPantryItem(\'' + p.id + '\')"><b>' + esc(cap(n)) + '</b>' +
    (p.expires_on ? '<span class="' + (soon ? 'badge warn' : 'muted') + '">' + esc(cap(useBy(p.expires_on))) + '</span>' : '') +
    (low ? '<span class="muted">Low: restock below ' + esc(p.par_qty) + '</span>' : '') + '</button>' +
    '<div class="qty-ctl"><button class="writer-only" aria-label="Less ' + esc(n) + '" onclick="bumpQty(\'' + p.id + '\',-1)">&minus;</button><span>' + fmtQty(p.qty, p.unit) + '</span><button class="writer-only" aria-label="More ' + esc(n) + '" onclick="bumpQty(\'' + p.id + '\',1)">+</button></div></div>';
}
// Only the list redraws while someone types a search, so the keyboard stays up.
function refreshPantry() {
  var el = document.getElementById('pantryList'); if (!el) return;
  var q = (State.pq || '').toLowerCase(), byLoc = {}, soon = {};
  Logic.expiringSoon(State.pantry, 4).forEach(function (p) { soon[p.id] = true; });
  var items = State.pantry.filter(function (p) { return !q || ingName(p.ingredient_id).toLowerCase().indexOf(q) > -1; });
  var card = function (title, list) { return '<h2>' + title + ' (' + list.length + ')</h2><div class="card list-card">' + list.map(function (p) { return pantryRow(p, soon[p.id]); }).join('') + '</div>'; };
  var first = items.filter(function (p) { return soon[p.id]; }).sort(function (a, b) { return a.expires_on < b.expires_on ? -1 : 1; });
  items.forEach(function (p) { if (!soon[p.id]) (byLoc[p.location || 'pantry'] = byLoc[p.location || 'pantry'] || []).push(p); });
  el.innerHTML = !items.length ? '<div class="empty">' + (State.pantry.length ? 'No matches.' : 'Pantry is empty. Add items or scan a receipt.') + '</div>' :
    (first.length ? card('Use soon', first) : '') + ['fridge', 'freezer', 'pantry', 'counter'].filter(function (l) { return byLoc[l]; }).map(function (loc) {
      return card(cap(loc), byLoc[loc].sort(function (a, b) { return ingName(a.ingredient_id).localeCompare(ingName(b.ingredient_id)); }));
    }).join('');
}
function bumpQty(id, d) {
  var p = State.pantry.find(function (x) { return x.id === id; }); if (!p) return;
  var step = Units.kind(p.unit) === 'count' ? 1 : (Units.kind(p.unit) === 'mass' ? 100 : 50);
  if (Units.toBase(1, p.unit).qty > 200) step = 1;
  p.qty = Math.max(0, (p.qty || 0) + d * step);
  DB.put('pantry_items', p).then(function () { if (p.qty === 0) return DB.put('usage_log', { ingredient_id: p.ingredient_id, qty: 0, unit: p.unit, event: 'discarded', at: new Date().toISOString() }); }).then(refresh);
}
function editPantryItem(id) {
  var p = id ? State.pantry.find(function (x) { return x.id === id; }) : { qty: 1, unit: '', location: 'pantry' };
  var name = id ? (S.ingById[p.ingredient_id] || {}).name : '';
  openSheet('<h2 style="margin-top:0">' + (id ? 'Edit' : 'Add') + ' pantry item</h2>' +
    '<label>Ingredient</label><input id="pName" list="ingList" value="' + esc(name) + '"' + (id ? ' disabled' : '') + '><datalist id="ingList">' + State.ingredients.map(function (i) { return '<option value="' + esc(i.name) + '">'; }).join('') + '</datalist>' +
    '<div class="row"><div class="grow"><label>Qty</label><input id="pQty" type="number" step="any" value="' + p.qty + '"></div><div class="grow"><label>Unit</label><input id="pUnit" value="' + esc(p.unit || '') + '" placeholder="g, cups, each"></div></div>' +
    '<div class="row"><div class="grow"><label>Location</label><select id="pLoc">' + ['fridge', 'freezer', 'pantry', 'counter'].map(function (l) { return '<option ' + (p.location === l ? 'selected' : '') + '>' + l + '</option>'; }).join('') + '</select></div><div class="grow"><label>Expires</label><input id="pExp" type="date" value="' + (p.expires_on || '') + '"></div></div>' +
    '<label>Restock when below (par), optional</label><input id="pPar" type="number" step="any" value="' + (p.par_qty != null ? p.par_qty : '') + '">' +
    '<div class="btn-row"><button class="btn" onclick="savePantryForm(' + (id ? '\'' + id + '\'' : 'null') + ')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>' + (id ? '<button class="btn danger" onclick="DB.remove(\'pantry_items\',\'' + id + '\').then(function(){closeSheet();return loadAll();}).then(refresh)">Remove</button>' : '') + '</div>');
}
function savePantryForm(id) {
  var v = function (i) { return document.getElementById(i).value; };
  var fields = { qty: +v('pQty') || 0, unit: v('pUnit').trim(), location: v('pLoc'), expires_on: v('pExp') || null, par_qty: v('pPar') === '' ? null : +v('pPar') };
  var p = id ? State.pantry.find(function (x) { return x.id === id; }) : null;
  var done = function () { closeSheet(); toast('Saved'); return loadAll().then(refresh); };
  if (p) { Object.assign(p, fields); return DB.put('pantry_items', p).then(done); }
  var name = v('pName').trim(); if (!name) return toast('Name required');
  ensureIngredient(name).then(function (ing) { return addToPantry(ing.id, fields.qty, fields.unit, fields.location, 'bought', fields); }).then(done);
}

/* ---------- Diary ---------- */
// "logged by Mom" once more than one person shares the diary; "edited by" when someone else changed it.
function loggedBy(e) {
  var names = State.memberNames || {};
  if ((State.memberCount || 0) < 2 || !e.user_id) return '';
  var by = names[e.user_id] || 'someone who left', ed = e.edited_by && e.edited_by !== e.user_id ? names[e.edited_by] : null;
  return ' · by ' + esc(by) + (ed ? ' (edited by ' + esc(ed) + ')' : '');
}
// Nutrition sits under the entries as one folded row: the totals at a glance, the six tiles on a tap.
function nutritionRow(entries, prof) {
  var t = Logic.dayTotals(entries);
  return '<details class="card nutrition"><summary><b>Nutrition today</b><span class="muted">' + Math.round(t.kcal || 0) + ' kcal · ' + Math.round(t.sodium_mg || 0) + ' mg sodium</span></summary>' +
    dvTiles(t, prof && prof.daily_targets) + '</details>';
}
function renderDiary() {
  var day = State.day || careToday();
  var entries = State.diary.filter(function (e) { return careDayOf(e.eaten_at) === day && (!State.activeProfile || e.for_profile_id === State.activeProfile); }).sort(function (a, b) { return a.eaten_at < b.eaten_at ? -1 : 1; });
  var prof = State.profiles.find(function (p) { return p.id === State.activeProfile; });
  var shift = function (n) { return shiftDay(day, n); };
  return '<div class="day-nav"><button class="round-btn back" onclick="State.day=\'' + shift(-1) + '\';refresh()" aria-label="Day before">' + icon('chev') + '</button><b>' + esc(dayLabel(day)) + '</b><button class="round-btn" onclick="State.day=\'' + shift(1) + '\';refresh()" aria-label="Day after">' + icon('chev') + '</button></div>' +
    profileSwitcher() + fluidCard(entries, day) +
    (State.role === 'pending' ? '<p class="note"><b>Waiting for approval.</b> An owner of the family needs to approve you before anything is shared with this phone.</p>' : '') +
    ((State.role === 'owner' || State.role == null) && (State.pendingMembers || []).length ? '<p class="note">' + esc(State.pendingMembers.join(', ')) + (State.pendingMembers.length === 1 ? ' is' : ' are') + ' waiting to join the family. <button class="linkish" onclick="showScreen(\'settings\')">Review in Settings</button></p>' : '') +
    (State.role === 'viewer' ? '<p class="note">View only. You can see everything the family logs; ask an owner if you need to add entries.</p>' : '') +
    '<div class="capture writer-only">' + capBtn(icon('meal'), 'Meal', 'logFood()', 'Log a meal', true) + capBtn(icon('cup'), 'Drink', 'logDrink()', 'Log a drink') + capBtn(icon('output'), 'Output', 'logOutput()', 'Log output') + capBtn(icon('scale'), 'Weight', 'logWeight()', 'Log weight') + '</div>' + afterInputs() +
    (entries.length ? '<div class="log-list">' + entries.map(function (e) {
      var r = e.recipe_id ? State.recipes.find(function (x) { return x.id === e.recipe_id; }) : null;
      var who = State.profiles.find(function (p) { return p.id === e.for_profile_id; });
      return '<div class="card row">' + photoThumb(e) + '<div class="grow tappable" role="button" tabindex="0" onkeydown="if((event.key===\'Enter\'||event.key===\' \')&&event.target===this){event.preventDefault();this.click();}" onclick="editDiaryEntry(\'' + e.id + '\')"><b>' + (e.entry_kind === 'drink' ? icon('cup') + ' ' : e.entry_kind === 'output' ? icon('output') + ' ' : '') + esc(r ? r.title : e.entry_kind === 'output' && !e.free_text ? (OUTPUT_TYPES[e.output_type] || 'Output') : e.free_text) + '</b> <span class="muted">' + esc(localTime(e.eaten_at)) + (who ? ' · ' + esc(who.person_name) : '') + (e.portion_mult && e.portion_mult !== 1 ? ' · ' + esc(e.portion_mult) + 'x' : '') + loggedBy(e) + '</span><div class="muted">' + (e.entry_kind === 'output' ? '<span class="' + (Logic.outputFlags(e).length ? 'flag-text' : '') + '">Out · ' + outputLine(e) + '</span>' + photoStatus(e) : e.entry_kind === 'drink' ? shortOz(Logic.fluidIn(e)) + ' drunk' + photoStatus(e) + extraCount(e) : Math.round((e.kcal || 0) * (e.portion_mult || 1)) + ' kcal · ' + Math.round((e.sodium_mg || 0) * (e.portion_mult || 1)) + ' mg sodium' + (e.estimate_source ? ' · ' + esc(e.estimate_source) : '') + photoStatus(e) + extraCount(e) + plateNote(e) + (e.entry_kind !== 'drink' && e.fluid_ml ? ' · +' + shortOz(Logic.fluidIn(e)) + ' fluid' : '')) + (e.entry_kind !== 'output' && e.entry_kind !== 'drink' && !(e.kcal > 0) && e.estimate_source !== 'manual' && e.estimate_source !== 'water' && Sync.enabled() ? ' <button class="btn sm writer-only" onclick="event.stopPropagation();reEstimateEntry(\'' + e.id + '\')">Estimate</button>' : '') + plateButtons(e) + '</div></div></div>';
    }).join('') + '</div>' : '<div class="empty">' + art('empty-diary') + 'Nothing logged yet today.</div>') +
    nutritionRow(entries, prof) +
    trashLink() +
    (prof ? '<h2>Notes for ' + esc(prof.person_name) + '\'s next appointment</h2><div class="card"><textarea id="profNotes" rows="4" placeholder="Questions to ask, patterns you noticed...">' + esc(prof.notes || '') + '</textarea><div class="btn-row"><button class="btn sm" onclick="saveProfileNotes(\'' + prof.id + '\')">Save notes</button><button class="btn sm ghost" onclick="weeklyDigest(\'' + prof.id + '\')">Weekly digest</button></div></div>' : '');
}
// Log a meal for whoever is eating it. The caregiver usually logs for someone else, so
// "who" defaults to the person on screen, then to whoever was logged for last.
function logFood() {
  return DB.meta('last_eater').then(function (last) {
    var who = State.activeProfile || (State.profiles.some(function (p) { return p.id === last; }) ? last : '');
    var pad = function (d) { return localDay(d.toISOString()) + 'T' + localTime(d.toISOString()); };
    openSheet('<h2 style="margin-top:0">Log a meal</h2>' +
      '<label>Who is eating?</label><select id="lWho" onchange="if(this.value===\'__new\')addEaterInline(this)"><option value="">Me</option>' + State.profiles.map(function (p) { return '<option value="' + p.id + '" ' + (who === p.id ? 'selected' : '') + '>' + esc(p.person_name) + '</option>'; }).join('') + '<option value="__new">+ Someone new...</option></select>' +
      '<label>When</label><input id="lWhen" type="datetime-local" value="' + pad(new Date()) + '">' +
      '<label>Photo</label><div class="btn-row" style="margin-top:0"><button type="button" class="btn ghost sm" onclick="document.getElementById(\'lPhotoCam\').click()">' + icon('camera') + ' Take photo</button><button type="button" class="btn ghost sm" onclick="document.getElementById(\'lPhoto\').click()">' + icon('image') + ' Choose photo</button></div>' +
      '<input id="lPhotoCam" type="file" accept="image/*" capture="environment" class="hidden" onchange="previewLogPhoto(this)"><input id="lPhoto" type="file" accept="image/*" class="hidden" onchange="previewLogPhoto(this)">' +
      '<img id="lPhotoPrev" class="photo-thumb hidden" alt="Meal photo preview">' +
      '<label>Recipe (if it was one of yours)</label><select id="lRecipe"><option value="">—</option>' + State.recipes.map(function (r) { return '<option value="' + r.id + '">' + esc(r.title) + '</option>'; }).join('') + '</select>' +
      '<label>Or describe it</label><input id="lText" placeholder="chili with garlic bread" oninput="suggestMealFluid()">' +
      '<label>What was in it, with amounts (optional, sharpens the estimate)</label><textarea id="lIng" rows="3" placeholder="1 cup chili&#10;1 slice garlic bread"></textarea>' +
      '<div class="row"><div class="grow"><label>Servings eaten</label><select id="lPort"><option value="0.5">½</option><option value="1" selected>1</option><option value="1.5">1½</option><option value="2">2</option></select></div><div class="grow"><label>Portion size (optional)</label><input id="lSize" placeholder="1 cup, half a plate"></div></div>' +
      amountField('lFluid', 'Fluid in one serving (soup, Jell-O, ice cream...), if any', null, [4, 8]) +
      '<details><summary class="muted">Know the numbers?</summary><div class="row"><div class="grow"><label>kcal</label><input id="lKcal" type="number"></div><div class="grow"><label>sodium mg</label><input id="lNa" type="number"></div></div></details>' +
      '<p class="muted">With no recipe or numbers, calories are estimated from the ingredients, portion and photo.</p>' +
      '<div class="btn-row"><button class="btn" onclick="saveLog()">Log</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
    if (S.sharedPhoto) showLogPreview(S.sharedPhoto);
  });
}
// The newest pick wins: clear the other photo input so the one shown is the one saved.
// Soup, Jell-O, ice cream: suggest the fluid in a serving once, without overwriting a typed amount.
function suggestMealFluid() {
  var f = document.getElementById('lFluid'); if (!f || f.dataset.typed) return;
  var ml = Logic.suggestFluidMl(document.getElementById('lText').value);
  f.value = ml ? Math.round(Logic.fromMl(ml, document.getElementById('lFluidU').value) * 10) / 10 : '';
  document.getElementById('lFluidHint').textContent = ml ? 'Suggested for one cup. Change it to what was served.' : '';
}
function previewLogPhoto(input) {
  if (!input.files[0]) return;
  var other = document.getElementById(input.id === 'lPhotoCam' ? 'lPhoto' : 'lPhotoCam');
  if (other) other.value = '';
  S.sharedPhoto = null;
  showLogPreview(input.files[0]);
}
function showLogPreview(file) { var img = document.getElementById('lPhotoPrev'); if (img) { img.src = URL.createObjectURL(file); img.classList.remove('hidden'); } }
// Add a person to log meals for without leaving the log screen.
function addEaterInline(sel) {
  var name = (prompt('Who is eating? (name)') || '').trim();
  if (!name) { sel.value = ''; return; }
  DB.put('diet_profiles', { person_name: name, notes: '', daily_targets: {} }).then(function (p) {
    State.profiles.push(p);
    var opt = document.createElement('option'); opt.value = p.id; opt.textContent = name;
    sel.insertBefore(opt, sel.lastElementChild); sel.value = p.id;
    toast(name + ' added. Set their diet in Settings when you are ready.');
  });
}
function logFromRecipe(id) { logFood().then(function () { document.getElementById('lRecipe').value = id; }); }
// Totals for typed ingredient lines when every line names a pantry ingredient exactly (or
// by alias) and it has nutrition data; null otherwise, and the cloud estimate handles it.
// Fuzzy matches are not trusted here: "butternut squash" must never count as butter.
function estimateFromLines(texts) {
  var lines = texts.map(Units.parseLine), ok = true;
  var mapped = lines.map(function (l) { var ing = Logic.exactIngredient(l.name || '', State.ingredients); if (!ing || ing.kcal_100g == null || l.qty == null) ok = false; return { qty: l.qty, unit: l.unit, name: l.name, ingredient_id: ing && ing.id }; });
  if (!ok || !mapped.length) return null;
  return Logic.recipeNutrition({ servings: 1 }, mapped, S.ingById).perServing;
}
function recipeNutritionComplete(rid) {
  var nut = S.recipeInfo[rid] && S.recipeInfo[rid].nut;
  return !!nut && nut.totalLines > 0 && nut.knownLines === nut.totalLines && nut.perServing.kcal > 0;
}
// Ask the cloud for a meal's nutrition from everything known about it: the recipe and its
// ingredients, a description, typed ingredients, a portion size and the photo. With a
// photo, the plate in it is what was eaten (portion 1); without one, one recipe serving
// is estimated and the servings-eaten multiplier still applies.
function estimateEntry(e, extra) {
  extra = extra || {};
  // Leftovers: compare what was served (photo, recipe, description) with what was left
  // (an after photo and/or a note such as "ate all but half the toast").
  var after = e.plate_status === 'leftovers' && !!(e.after_photo_data || e.eaten_note);
  var drink = e.entry_kind === 'drink';
  var r = e.recipe_id ? State.recipes.find(function (x) { return x.id === e.recipe_id; }) : null;
  var parts = [];
  if (drink) parts.push('This is a DRINK' + (e.volume_ml ? ', about ' + Math.round(e.volume_ml / 29.57) + ' oz (' + Math.round(e.volume_ml) + ' ml)' : '') + '. Estimate nutrition for the whole drink as poured.');
  if (r) {
    var lines = (S.linesByRecipe[r.id] || []).map(function (l) { return (fmtQty(l.qty, l.unit) + ' ' + ((S.ingById[l.ingredient_id] || {}).name || '')).trim(); });
    parts.push('Recipe: ' + r.title + (r.servings ? ' (makes ' + r.servings + ' servings)' : '') + (lines.length ? '. Ingredients for the whole recipe: ' + lines.join('; ') : ''));
    if (!after) parts.push(e.photo_data ? 'The photo shows the plate that was actually eaten; estimate that plate.' : 'Estimate ONE serving of this recipe.');
  }
  if (extra.text) parts.push(extra.text);
  if (extra.ingLines && extra.ingLines.length) parts.push('Ingredients and amounts eaten: ' + extra.ingLines.join('; '));
  if (extra.size) parts.push('Portion size: ' + extra.size);
  if (after) {
    // How much was served, so the same note on one or two servings gives different totals.
    if (r && !e.photo_data) parts.push('Served: ' + (e.served_mult || e.portion_mult || 1) + ' serving(s) of this recipe.');
    if (e.served_kcal > 0) parts.push('What was served totals about ' + Math.round(e.served_kcal) + ' kcal.');
  }
  if (after && e.eaten_note) parts.push('What was actually eaten, per the caregiver: ' + e.eaten_note);
  // With leftovers, the cloud compares what was served with what was left.
  var images = after ? [e.photo_data, e.after_photo_data].filter(Boolean) : null;
  var body = after ? { text: parts.join('\n'), images: images, compare: true, after_only: !e.photo_data && !!e.after_photo_data }
    : { text: parts.join('\n'), image: e.photo_data || null };
  return Sync.brain('estimate_plate', body).then(function (res) {
    Logic.NUTRIENTS.forEach(function (k) { if (res[k] != null) e[k] = res[k]; });
    e.estimate_source = 'estimate'; e.confidence = res.confidence;
    if (!drink && ((r && e.photo_data) || after)) e.portion_mult = 1; // the photos or note already give the amount eaten
    if (!r && !extra.text && !(extra.ingLines || []).length && res.items && res.items.length) e.free_text = res.items.map(function (it) { return it.name; }).join(', ');
    return e;
  });
}
// Fill in calories for an entry that was logged without any (e.g. a scanned recipe with no
// nutrition data). It only fills nutrients that are still empty: anything already there was
// typed by hand, and keeps the same total for the meal even if the servings multiplier changes.
// quiet: no messages (used in the background right after a one-tap log).
function reEstimateEntry(id, quiet) {
  var e = State.diary.find(function (x) { return x.id === id; });
  if (!e) return Promise.resolve();
  if (!Sync.enabled()) return quiet ? Promise.resolve() : toast('Estimating needs the cloud (Settings)');
  // Leftovers: the before/after comparison replaces the numbers, so served values never mix in.
  if (e.plate_status === 'leftovers') return estimateEaten(id);
  if (!quiet) toast('Estimating calories...');
  var copy = Object.assign({}, e);
  return Sync.photoSrc(copy).then(function (src) {
    // Without the photo the plate can't be judged; stop rather than guess a recipe serving.
    if (e.photo_path && !src) throw new Error('the photo could not be loaded. Check the connection and try again');
    copy.photo_data = src || null;
    return estimateEntry(copy, { text: e.free_text });
  }).then(function (est) {
    return DB.update('diary_entries', id, function (cur) {
      if (!cur || cur.deleted) return null;
      var oldMult = cur.portion_mult || 1, newMult = est.portion_mult || oldMult;
      Logic.NUTRIENTS.forEach(function (k) { cur[k] = cur[k] > 0 ? cur[k] * oldMult / newMult : (est[k] != null ? est[k] : cur[k]); });
      cur.portion_mult = newMult; cur.estimate_source = est.estimate_source; cur.confidence = est.confidence;
      return cur;
    });
  }).then(loadAll).then(function () { if (!quiet) toast('Estimated'); refresh(); }).catch(function (err) { if (!quiet) toast('Could not estimate: ' + err.message); });
}
function saveLog() {
  var v = function (i) { var el = document.getElementById(i); return el ? el.value : ''; };
  var rid = v('lRecipe'), text = v('lText').trim(), port = +v('lPort') || 1, who = v('lWho') === '__new' ? '' : v('lWho');
  var ingLines = v('lIng').split('\n').map(function (x) { return x.trim(); }).filter(Boolean), size = v('lSize').trim();
  var when = v('lWhen') ? new Date(v('lWhen')) : new Date();
  if (isNaN(when)) when = new Date();
  var r = rid ? State.recipes.find(function (x) { return x.id === rid; }) : null;
  // A recipe meal stays 'recipe' until estimated, so it can still be estimated later (offline now).
  var e = { eaten_at: when.toISOString(), recipe_id: rid || null, free_text: text || (ingLines.length ? ingLines.join(', ') : (r ? '' : 'Meal')), portion_mult: port, for_profile_id: who || null, estimate_source: rid ? 'recipe' : 'manual', fluid_ml: readAmountMl('lFluid') || null };
  // A recipe's own numbers are used only when every ingredient has nutrition data;
  // scanned recipes usually have none, so those meals are estimated instead.
  var recipeKnown = !!rid && recipeNutritionComplete(rid);
  if (recipeKnown) { var per = S.recipeInfo[rid].nut.perServing; Logic.NUTRIENTS.forEach(function (k) { e[k] = per[k]; }); e.estimate_source = 'recipe'; }
  var manual = !!v('lKcal');
  if (manual) { e.kcal = +v('lKcal'); e.estimate_source = 'manual'; }
  if (v('lNa')) e.sodium_mg = +v('lNa');
  // The simple view's sheet has only some of these fields, so each one is optional.
  var fileOf = function (id) { var el = document.getElementById(id); return el && el.files ? el.files[0] : null; };
  var file = fileOf('lPhotoCam') || fileOf('lPhoto') || S.sharedPhoto, warnings = [];
  S.sharedPhoto = null;
  DB.meta('last_eater', who || '');
  var p = file ? downscale(file, 1280).then(function (d) { e.photo_data = d; }, function () { warnings.push('the photo could not be opened, so it was left out'); }) : Promise.resolve();
  p.then(function () {
    if (manual || recipeKnown) return;
    var local = !rid && ingLines.length && !size ? estimateFromLines(ingLines) : null;
    if (local) { Logic.NUTRIENTS.forEach(function (k) { e[k] = local[k]; }); e.estimate_source = 'ingredients'; return; }
    if (!Sync.enabled() || !(rid || text || ingLines.length || e.photo_data)) return;
    toast('Estimating calories...');
    // Sodium typed by hand is kept, as the same total for the meal, even if the estimate
    // changes the servings multiplier (a photo of the plate counts as one serving).
    var naTotal = v('lNa') ? +v('lNa') * port : null;
    return estimateEntry(e, { text: text, ingLines: ingLines, size: size })
      .then(function () { if (naTotal != null) e.sodium_mg = naTotal / (e.portion_mult || 1); })
      .catch(function (err) { warnings.push('no calorie estimate (' + err.message + ')'); });
  }).then(function () {
    var writes = [DB.put('diary_entries', e)];
    if (rid) (S.linesByRecipe[rid] || []).forEach(function (l) { writes.push(DB.put('usage_log', { ingredient_id: l.ingredient_id, qty: 1, unit: l.unit, event: 'logged', at: e.eaten_at })); });
    return Promise.all(writes);
  }).then(function () { closeSheet(); toast(warnings.length ? 'Logged, but ' + warnings.join(' and ') : 'Logged'); State.day = careDayOf(e.eaten_at); return loadAll(); }).then(function () {
    showScreen('diary');
    if (e.photo_data && Sync.enabled()) syncNow().then(function () { return loadAll(); }).then(function () { if (currentScreen === 'diary') refresh(); });
  });
}

/* ---------- diary photos ---------- */
function photoThumb(e) {
  if (!e.photo_data && !e.photo_path) return '';
  // A real button so the full view is reachable by keyboard and announced as a control.
  return '<button type="button" class="photo-btn" aria-label="View meal photo" onclick="viewPhoto(\'' + e.id + '\')"><img class="photo-thumb" alt="" data-photo="' + e.id + '"' + (e.photo_data ? ' src=\"' + esc(e.photo_data) + '\"' : '') + '></button>';
}
function photoStatus(e) {
  if (!Sync.enabled() || (!e.photo_data && !e.photo_path)) return '';
  return e.photo_path ? ' · ' + icon('cloud') + ' photo saved' : ' · photo uploads on next sync';
}
// Fill in thumbnails that only exist in the cloud. Called after the diary renders.
// Fill in photos that only exist in the cloud. Runs after every screen render.
function hydratePhotos() {
  document.querySelectorAll('img[data-photo]:not([src])').forEach(function (img) {
    var store = img.dataset.store || 'diary_entries';
    var list = store === 'recipes' ? State.recipes : store === 'entry_photos' ? (State.entryPhotos || []) : State.diary;
    var rec = list.find(function (x) { return x.id === img.dataset.photo; });
    if (!rec) return;
    Sync.photoSrc(rec, store).then(function (src) { if (src && img.isConnected) img.src = src; });
  });
}
function viewPhoto(id) {
  var e = State.diary.find(function (x) { return x.id === id; });
  if (!e) return;
  var r = e.recipe_id ? State.recipes.find(function (x) { return x.id === e.recipe_id; }) : null;
  openSheet('<h2 style="margin-top:0">' + esc(r ? r.title : e.free_text || 'Meal') + '</h2><p class="muted">' + localDay(e.eaten_at) + ' ' + localTime(e.eaten_at) + '</p><img id="bigPhoto" class="photo-big" alt="Meal photo"><div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
  var el = document.getElementById('bigPhoto'); // this sheet's image; a later sheet makes a new one
  Sync.photoSrc(e).then(function (src) {
    if (!el.isConnected) return;
    if (src) el.src = src;
    else el.replaceWith(Object.assign(document.createElement('p'), { className: 'muted', textContent: 'Photo is in the cloud. Sign in or reconnect to see it.' }));
  });
}
/* ---------- diary entry: view and edit ---------- */
var NUT_LABELS = { kcal: 'kcal', protein_g: 'protein g', carbs_g: 'carbs g', fat_g: 'fat g', fiber_g: 'fiber g', sodium_mg: 'sodium mg', sugar_g: 'sugar g', potassium_mg: 'potassium mg' };
var editSeq = 0;
// One open "Meal details" sheet. Every async result (photo pick, cloud photo, estimate)
// checks it still belongs to this session and is the latest of its kind before landing.
function editLive(sess) { var sheet = document.getElementById('sheet'); return S.editSession === sess && sheet && !sheet.classList.contains('hidden') && !!document.getElementById('eN-kcal'); }
function nutShown(v, mult) { return v != null ? String(Math.round(v * mult * 10) / 10) : ''; }
// Everything about one logged meal, editable. Nutrition is shown and edited as totals for
// the meal; each field also keeps its per-serving value (sess.base), so changing servings
// rescales the totals on screen and Save stores what the form shows.
function editDiaryEntry(id, focusNote) {
  var e = State.diary.find(function (x) { return x.id === id; });
  if (!e) return;
  if (e.entry_kind === 'output') return logOutput(id);
  var mult = e.portion_mult || 1;
  var sess = S.editSession = { id: id, seq: ++editSeq, photo: undefined, photoReq: 0, pending: null, estReq: 0, fromEstimate: false, confidence: null, before: {}, base: {}, shown: {}, edited: {} };
  var drink = e.entry_kind === 'drink';
  var ports = drink ? ['0.25', '0.5', '0.75', '1'] : ['0.5', '1', '1.5', '2', '3'];
  if (ports.indexOf(String(mult)) < 0) ports.push(String(mult));
  var hasPhoto = !!(e.photo_data || e.photo_path);
  openSheet('<h2 style="margin-top:0">Meal details</h2>' +
    '<img id="eBigPhoto" class="photo-big' + (hasPhoto ? '' : ' hidden') + '" alt="Meal photo">' +
    '<fieldset id="eFields" style="border:0;padding:0;margin:0">' +
    '<div class="btn-row"><button type="button" class="btn ghost sm" onclick="document.getElementById(\'ePhotoCam\').click()">' + icon('camera') + ' Take photo</button><button type="button" class="btn ghost sm" onclick="document.getElementById(\'ePhotoLib\').click()">' + icon('image') + ' Choose photo</button><button type="button" id="eRemovePhoto" class="btn ghost sm' + (hasPhoto ? '' : ' hidden') + '" onclick="removeEditPhoto()">Remove photo</button></div>' +
    '<input id="ePhotoCam" type="file" accept="image/*" capture="environment" class="hidden" onchange="pickEditPhoto(this)"><input id="ePhotoLib" type="file" accept="image/*" class="hidden" onchange="pickEditPhoto(this)">' +
    '<label for="eWho">Who ate it</label><select id="eWho"><option value="">Me</option>' + State.profiles.map(function (p) { return '<option value="' + p.id + '"' + (e.for_profile_id === p.id ? ' selected' : '') + '>' + esc(p.person_name) + '</option>'; }).join('') + '</select>' +
    '<label for="eWhen">When</label><input id="eWhen" type="datetime-local" value="' + localDay(e.eaten_at) + 'T' + localTime(e.eaten_at) + '">' +
    '<label for="eRecipe">Recipe</label><select id="eRecipe"><option value="">—</option>' + State.recipes.map(function (r) { return '<option value="' + r.id + '"' + (e.recipe_id === r.id ? ' selected' : '') + '>' + esc(r.title) + '</option>'; }).join('') + '</select>' +
    '<label for="eText">Description</label><input id="eText" value="' + esc(e.free_text || '') + '">' +
    (drink ? '<label for="eOz">Amount poured (oz)</label><input id="eOz" type="number" step="any" min="0" value="' + (e.volume_ml ? Math.round(e.volume_ml / OZ_ML * 10) / 10 : '') + '">' : '') +
    (drink ? '' : amountField('eFluid', 'Fluid in one serving (soup, Jell-O, ice cream...)', e.fluid_ml || null)) +
    '<label for="ePort">' + (drink ? 'How much was drunk' : 'Servings eaten') + '</label><select id="ePort" onchange="onEditServings()">' + ports.map(function (v) { return '<option value="' + v + '"' + (String(mult) === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' +
    afterSection(e) +
    '<h3>Nutrition for this meal <span class="muted" id="eSource">(' + esc(e.estimate_source || 'not set') + (e.confidence != null ? ', ' + Math.round(e.confidence * 100) + '% confident' : '') + ')</span></h3>' +
    '<div class="grid-2">' + Logic.NUTRIENTS.map(function (k) { return '<div><label for="eN-' + k + '">' + NUT_LABELS[k] + '</label><input id="eN-' + k + '" type="number" step="any" value="' + nutShown(e[k], mult) + '" oninput="markNutEdited(\'' + k + '\')"></div>'; }).join('') + '</div>' +
    (Sync.enabled() ? '<div class="btn-row"><button type="button" class="btn ghost" onclick="estimateIntoForm()">Estimate again</button></div><p class="muted">Fills the numbers from the recipe, description and photo. Nothing is saved until you tap Save.</p>' : '') +
    '</fieldset>' +
    (Sync.enabled() ? extraPhotosSection(id) : '') +
    '<div class="btn-row"><button class="btn" id="eSave" onclick="saveDiaryEdit()">Save</button><button class="btn ghost" onclick="closeSheet()">Close</button>' + (drink ? '<button class="btn ghost writer-only" onclick="convertToOutput(\'' + id + '\')">This was output, not a drink</button>' : '') + '<button class="btn ghost" onclick="showHistory(\'diary_entries\',\'' + id + '\')">History</button><button class="btn ghost writer-only" onclick="closeSheet();deleteDiaryEntry(\'' + id + '\')">Delete</button><button class="btn danger" onclick="closeSheet();deleteDiaryEntry(\'' + id + '\')">Delete</button></div>');
  ['eWho', 'eWhen', 'eRecipe', 'eText', 'ePort', 'eOz', 'eNote', 'eFluid'].forEach(function (fid) { var el = document.getElementById(fid); if (el) sess.before[fid] = el.value; });
  Logic.NUTRIENTS.forEach(function (k) { sess.base[k] = e[k] != null ? e[k] : null; sess.shown[k] = nutShown(e[k], mult); });
  if (focusNote) setTimeout(function () { var n = document.getElementById('eNote'); if (n) { n.scrollIntoView({ block: 'center' }); n.focus(); } }, 50);
  if (e.after_photo_data || e.after_photo_path) {
    var aimg = document.getElementById('eAfterPhoto');
    Sync.photoSrc(e, 'diary_entries', true).then(function (src) { if (src && aimg.isConnected && editLive(sess)) aimg.src = src; });
  }
  if (hasPhoto) {
    var img = document.getElementById('eBigPhoto'); // this sheet's image; a later sheet makes a new one
    Sync.photoSrc(e).then(function (src) { if (src && img.isConnected && editLive(sess) && sess.photo === undefined) img.src = src; });
  }
}
// A number typed by hand is the meal total the person meant; remember that per field.
function markNutEdited(k) { var sess = S.editSession; if (sess && editLive(sess)) sess.edited[k] = true; }
// Servings changed: totals you haven't typed over follow the new servings.
function onEditServings() {
  var sess = S.editSession; if (!sess || !editLive(sess)) return;
  var mult = +document.getElementById('ePort').value || 1;
  Logic.NUTRIENTS.forEach(function (k) {
    var el = document.getElementById('eN-' + k);
    if (sess.edited[k]) return; // typed by hand: it's the meal total the person meant
    sess.shown[k] = nutShown(sess.base[k], mult); el.value = sess.shown[k];
  });
}
function pickEditPhoto(input) {
  var sess = S.editSession, f = input.files[0]; input.value = '';
  if (!f || !sess) return;
  var req = ++sess.photoReq;
  sess.pending = downscale(f, 1280).then(function (d) {
    if (!editLive(sess) || req !== sess.photoReq) return; // superseded by another pick, a removal or another sheet
    sess.photo = d; var el = document.getElementById('eBigPhoto'); el.src = d; el.classList.remove('hidden');
    document.getElementById('eRemovePhoto').classList.remove('hidden');
  }, function () { if (editLive(sess) && req === sess.photoReq) toast('That photo could not be opened.'); });
}
function removeEditPhoto() {
  var sess = S.editSession; if (!sess) return;
  sess.photoReq++; sess.photo = null; sess.pending = null;
  document.getElementById('eBigPhoto').classList.add('hidden');
  document.getElementById('eRemovePhoto').classList.add('hidden');
}
// The entry as the form currently describes it, with no nutrition: an estimate's unknowns stay blank.
function diaryFormDraft(e) {
  var v = function (i) { return document.getElementById(i).value; };
  var when = new Date(v('eWhen'));
  var d = Object.assign({}, e, { for_profile_id: v('eWho') || null, eaten_at: isNaN(when) ? e.eaten_at : when.toISOString(), recipe_id: v('eRecipe') || null, free_text: v('eText').trim(), portion_mult: +v('ePort') || 1 });
  var oz = document.getElementById('eOz');
  if (oz) d.volume_ml = +oz.value > 0 ? Math.round(+oz.value * OZ_ML) : null; // the amount on screen, not the stored one
  Logic.NUTRIENTS.forEach(function (k) { d[k] = null; });
  return d;
}
// The fields an estimate reads and fills are locked while it runs, so it can't land on changed inputs.
function lockEditFields(on) { var f = document.getElementById('eFields'), b = document.getElementById('eSave'); if (f) f.disabled = on; if (b) b.disabled = on; }
function estimateIntoForm() {
  var sess = S.editSession;
  var e = sess && State.diary.find(function (x) { return x.id === sess.id; });
  if (!e) return;
  var req = ++sess.estReq, draft = diaryFormDraft(e);
  lockEditFields(true);
  toast('Estimating calories...');
  Promise.resolve(sess.pending).then(function () {
    if (sess.photo !== undefined) return sess.photo; // a new photo, or null after Remove photo
    return Sync.photoSrc(e).then(function (src) {
      if (e.photo_path && !src) throw new Error('the photo could not be loaded. Check the connection and try again');
      return src;
    });
  }).then(function (src) {
    draft.photo_data = src || null;
    if (e.plate_status !== 'leftovers' || !(e.after_photo_data || e.after_photo_path)) return;
    return Sync.photoSrc(e, 'diary_entries', true).then(function (after) {
      if (!after) throw new Error('the after photo could not be loaded. Check the connection and try again');
      draft.after_photo_data = after;
    });
  }).then(function () { return estimateEntry(draft, { text: draft.free_text }); }).then(function (est) {
    if (!editLive(sess) || req !== sess.estReq) return; // the sheet closed or a newer estimate was asked for
    var mult = est.portion_mult || 1;
    document.getElementById('ePort').value = String(mult);
    sess.fromEstimate = true; sess.confidence = est.confidence; sess.edited = {};
    Logic.NUTRIENTS.forEach(function (k) { sess.base[k] = est[k] != null ? est[k] : null; sess.shown[k] = nutShown(sess.base[k], mult); document.getElementById('eN-' + k).value = sess.shown[k]; });
    document.getElementById('eSource').textContent = '(new estimate' + (est.confidence != null ? ', ' + Math.round(est.confidence * 100) + '% confident' : '') + '; tap Save to keep it)';
    toast('Estimate ready. Tap Save to keep it.');
  }).catch(function (err) { if (editLive(sess) && req === sess.estReq) toast('Could not estimate: ' + err.message); })
    .then(function () { if (editLive(sess) && req === sess.estReq) lockEditFields(false); });
}
// Writes only what changed in this form, onto the latest stored record, so an edit synced
// from another device to a field left alone here is kept. Numbers left as shown keep their
// exact per-serving value; typed totals are divided by the servings the saved meal ends up with.
function saveDiaryEdit() {
  var sess = S.editSession;
  var e = sess && State.diary.find(function (x) { return x.id === sess.id; });
  if (!e) return;
  lockEditFields(true); // no new picks or edits while saving
  // Wait for the latest photo being prepared (a newer pick replaces sess.pending).
  var settle = function () { var p = sess.pending; return Promise.resolve(p).then(function () { if (sess.pending !== p) return settle(); }); };
  settle().then(function () {
    if (!editLive(sess)) return;
    var v = function (i) { return document.getElementById(i).value; };
    var draft = diaryFormDraft(e);
    var fields = { eWho: 'for_profile_id', eWhen: 'eaten_at', eRecipe: 'recipe_id', eText: 'free_text' };
    var set = {}, keep = {}, typed = {}, typedAny = false;
    Object.keys(fields).forEach(function (fid) { if (v(fid) !== sess.before[fid]) set[fields[fid]] = draft[fields[fid]]; });
    if (v('ePort') !== sess.before.ePort || sess.fromEstimate) set.portion_mult = draft.portion_mult;
    var oz = document.getElementById('eOz');
    if (oz && oz.value !== sess.before.eOz) set.volume_ml = +oz.value > 0 ? Math.round(+oz.value * OZ_ML) : null;
    var fl = document.getElementById('eFluid');
    if (fl && (fl.value !== sess.before.eFluid || document.getElementById('eFluidU').value !== fluidUnit())) set.fluid_ml = readAmountMl('eFluid');
    Logic.NUTRIENTS.forEach(function (k) {
      var raw = v('eN-' + k);
      if (!sess.edited[k]) { if (sess.fromEstimate) keep[k] = sess.base[k]; return; } // not typed in: per-serving value, unrounded
      typed[k] = raw === '' ? null : +raw; typedAny = true; // a meal total typed by hand
    });
    var source = typedAny ? 'manual' : (sess.fromEstimate ? 'estimate' : null);
    var photo = sess.photo, confidence = sess.confidence;
    return DB.update('diary_entries', sess.id, function (cur) {
      if (!cur || cur.deleted) return null;
      Object.keys(set).forEach(function (k) { cur[k] = set[k]; });
      var mult = cur.portion_mult || 1; // includes a servings change synced from elsewhere
      Object.keys(keep).forEach(function (k) { cur[k] = keep[k]; });
      Object.keys(typed).forEach(function (k) { cur[k] = typed[k] == null ? null : typed[k] / mult; });
      if (source) { cur.estimate_source = source; cur.confidence = source === 'estimate' ? confidence : null; }
      if (photo !== undefined) {
        if (cur.photo_path) Sync.removePhoto(cur.photo_path);
        cur.photo_path = null; cur.photo_data = photo;
        cur.served_kcal = null; cur.served_mult = null; // a different meal photo: the old "served" baseline no longer applies
      }
      return cur;
    }).then(function (saved) {
      // Only this sheet is closed; if another entry was opened meanwhile, it stays open.
      if (editLive(sess)) { closeSheet(); if (saved) State.day = careDayOf(saved.eaten_at); }
      toast(saved ? 'Saved' : 'This entry was deleted elsewhere');
      return loadAll().then(function () { refresh(); if (photo && Sync.enabled()) syncNow().then(loadAll).then(function () { if (currentScreen === 'diary') refresh(); }); });
    }, function (err) { if (editLive(sess)) lockEditFields(false); toast('Could not save: ' + err.message); });
  });
}
/* ---------- drinks ---------- */
// Drinks are their own diary entries (entry_kind 'drink') with the amount poured (volume_ml);
// "how much was drunk" is the servings multiplier, so nutrition and fluids scale with it.
var OZ_ML = 29.5735;
function fluidLabel(ml) { return Math.round(ml / OZ_ML) + ' oz'; }
function fluidsLine(entries) {
  var drinks = entries.filter(function (e) { return e.entry_kind === 'drink' && e.volume_ml; });
  if (!drinks.length) return '';
  var ml = drinks.reduce(function (t, e) { return t + e.volume_ml * (e.portion_mult || 1); }, 0);
  return '<div class="note">' + icon('drop') + ' Fluids: ' + fluidLabel(ml) + ' (' + Math.round(ml) + ' ml) from ' + drinks.length + ' drink' + (drinks.length === 1 ? '' : 's') + '</div>';
}
var ZERO_CAL_DRINK = /^(plain |still |sparkling |tap |bottled )?(water|ice water|sparkling water|seltzer|club soda)$/i;
function logDrink() {
  return DB.meta('last_eater').then(function (last) {
    var who = State.activeProfile || (State.profiles.some(function (p) { return p.id === last; }) ? last : '');
    var now = new Date().toISOString();
    openSheet('<h2 style="margin-top:0">Log a drink</h2>' +
      '<label for="dWho">Who is drinking?</label><select id="dWho"><option value="">Me</option>' + State.profiles.map(function (p) { return '<option value="' + p.id + '" ' + (who === p.id ? 'selected' : '') + '>' + esc(p.person_name) + '</option>'; }).join('') + '</select>' +
      '<label for="dWhen">When</label><input id="dWhen" type="datetime-local" value="' + localDay(now) + 'T' + localTime(now) + '">' +
      '<label for="dWhat">What</label><input id="dWhat" list="drinkList" placeholder="coffee with 2 creamers"><datalist id="drinkList">' + ['water', 'coffee', 'tea', 'milk', 'orange juice', 'apple juice', 'soda', 'diet soda', 'nutrition shake', 'broth'].map(function (d) { return '<option value="' + d + '">'; }).join('') + '</datalist>' +
      '<div class="row"><div class="grow"><label for="dOz">Amount poured (oz)</label><input id="dOz" type="number" step="any" min="0" value="8"></div>' +
      '<div class="grow"><label for="dFrac">How much was drunk</label><select id="dFrac"><option value="1">All</option><option value="0.75">&frac34;</option><option value="0.5">Half</option><option value="0.25">A little</option></select></div></div>' +
      '<div class="chips">' + [[4, '4 oz'], [8, 'cup (8 oz)'], [12, 'can (12 oz)'], [16, '16 oz'], [20, 'bottle (20 oz)']].map(function (o) { return '<span class="chip" onclick="document.getElementById(\'dOz\').value=' + o[0] + '">' + o[1] + '</span>'; }).join('') + '</div>' +
      '<div class="btn-row"><button class="btn" onclick="saveDrink()">Log drink</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
  });
}
function saveDrink() {
  var v = function (i) { return document.getElementById(i).value; };
  var what = v('dWhat').trim(); if (!what) return toast('What was the drink?');
  var oz = +v('dOz'), when = new Date(v('dWhen'));
  var e = { entry_kind: 'drink', eaten_at: (isNaN(when) ? new Date() : when).toISOString(), free_text: what, volume_ml: oz > 0 ? Math.round(oz * OZ_ML) : null,
    portion_mult: +v('dFrac') || 1, for_profile_id: v('dWho') || null, recipe_id: null, estimate_source: 'estimate' };
  DB.meta('last_eater', e.for_profile_id || '');
  var water = ZERO_CAL_DRINK.test(what);
  if (water) { Logic.NUTRIENTS.forEach(function (k) { e[k] = 0; }); e.estimate_source = 'water'; e.confidence = 1; }
  var est = water || !Sync.enabled() ? Promise.resolve() : estimateEntry(e, { text: what }).catch(function (err) { toast('Logged without an estimate: ' + err.message); });
  closeSheet(); if (!water && Sync.enabled()) toast('Estimating...');
  est.then(function () { return DB.put('diary_entries', e); }).then(function () { State.day = careDayOf(e.eaten_at); return loadAll(); }).then(function () { toast('Drink logged'); showScreen('diary'); });
}

/* ---------- before / after the meal ---------- */
// A meal photographed when served can get a second photo of what was left. Comparing the
// two gives what was actually eaten; "Finished plate" says everything was eaten.
function afterInputs() {
  return '<input id="afterCam" type="file" accept="image/*" capture="environment" class="hidden" onchange="onAfterPhoto(this)">' +
    '<input id="afterLib" type="file" accept="image/*" class="hidden" onchange="onAfterPhoto(this)">';
}
function plateNote(e) {
  if (e.entry_kind === 'drink') return (e.volume_ml ? ' · ' + fluidLabel(e.volume_ml * (e.portion_mult || 1)) + ' drunk' : '');
  if (e.plate_status === 'finished') return ' · &#10003; plate finished';
  if (e.plate_status !== 'leftovers') return '';
  return e.served_kcal > 0 ? ' · ate ~' + Math.round((e.kcal || 0) * (e.portion_mult || 1)) + ' of ~' + Math.round(e.served_kcal) + ' kcal served' : ' · ate part';
}
function plateButtons(e) {
  if (e.entry_kind === 'drink' || e.entry_kind === 'output' || e.plate_status) return '';
  return ((e.photo_data || e.photo_path) ? ' <button class="btn sm ghost writer-only" onclick="event.stopPropagation();pickAfterPhoto(\'' + e.id + '\')">' + icon('camera') + ' After photo</button>' : '') +
    ' <button class="btn sm ghost writer-only" onclick="event.stopPropagation();editDiaryEntry(\'' + e.id + '\', true)">' + icon('pencil') + ' Ate part</button>' +
    ' <button class="btn sm ghost writer-only" onclick="event.stopPropagation();markPlateFinished(\'' + e.id + '\')">&#10003; Finished plate</button>';
}
function afterSection(e) {
  if (e.entry_kind === 'drink' || e.entry_kind === 'output') return '';
  var has = !!(e.after_photo_data || e.after_photo_path);
  return '<h3>After the meal</h3>' +
    (has ? '<img id="eAfterPhoto" class="photo-big" alt="Plate after the meal">' : '') +
    '<p class="muted">' + (e.plate_status === 'finished' ? 'Plate finished: everything was eaten.' : e.plate_status === 'leftovers' ? 'Ate part of it.' + (e.served_kcal > 0 ? ' Served ~' + Math.round(e.served_kcal) + ' kcal; ate ~' + Math.round((e.kcal || 0) * (e.portion_mult || 1)) + ' kcal.' : '') : 'Take a photo of what was left, or describe it below, to count only what was eaten.') + '</p>' +
    '<label for="eNote">What was actually eaten (or added)</label><textarea id="eNote" rows="2" placeholder="ate all but half the toast, half the eggs, added 2 salt packets">' + esc(e.eaten_note || '') + '</textarea>' +
    '<div class="btn-row"><button type="button" class="btn sm" onclick="saveEatenNote(\'' + e.id + '\')">Update what was eaten</button></div>' +
    '<div class="btn-row"><button type="button" class="btn ghost sm" onclick="pickAfterPhoto(\'' + e.id + '\')">' + icon('camera') + ' ' + (has ? 'Retake' : 'Take') + ' after photo</button><button type="button" class="btn ghost sm" onclick="pickAfterPhoto(\'' + e.id + '\', true)">' + icon('image') + ' Choose after photo</button>' +
    (e.plate_status !== 'finished' ? '<button type="button" class="btn ghost sm" onclick="markPlateFinished(\'' + e.id + '\')">&#10003; Finished plate</button>' : '') +
    (e.plate_status ? '<button type="button" class="btn ghost sm" onclick="clearPlateStatus(\'' + e.id + '\')">Clear</button>' : '') + '</div>';
}
// Meal details has unsaved changes (they'd be lost if an after-photo action closed it).
// skipNote: the note button commits the note itself, so only the other fields count.
function editDirty(skipNote) {
  var sess = S.editSession;
  if (!sess || !editLive(sess)) return false;
  var changed = ['eWho', 'eWhen', 'eRecipe', 'eText', 'ePort', 'eOz'].concat(skipNote ? [] : ['eNote']).some(function (fid) { var el = document.getElementById(fid); return el && el.value !== sess.before[fid]; });
  return changed || Object.keys(sess.edited).length > 0 || sess.photo !== undefined || sess.fromEstimate;
}
function afterGuard(skipNote) { if (!editDirty(skipNote)) return true; toast(skipNote ? 'Save or close your other changes first, then update what was eaten.' : 'Save your changes first (tap "Update what was eaten" for the note), then add the after photo.'); return false; }
function pickAfterPhoto(id, fromLibrary) {
  if (!afterGuard()) return;
  S.afterFor = id;
  var el = document.getElementById(fromLibrary ? 'afterLib' : 'afterCam');
  if (el) el.click(); else toast('Open the Diary to add an after photo');
}
function onAfterPhoto(input) {
  var id = S.afterFor, f = input.files[0]; input.value = '';
  if (!f || !id) return;
  closeSheet();
  downscale(f, 1280).then(function (d) { return saveAfterPhoto(id, d); }, function () { toast('That photo could not be opened.'); });
}
function saveAfterPhoto(id, d) {
  toast('Saving after photo...');
  return DB.update('diary_entries', id, function (cur) {
      if (!cur || cur.deleted) return null;
      if (cur.after_photo_path) Sync.removePhoto(cur.after_photo_path);
      cur.after_photo_path = null; cur.after_photo_data = d;
      // What was served, kept for "ate ~X of ~Y": the meal's numbers before any comparison.
      // Set once; Clear and retakes keep it (it resets only when the meal photo changes).
      if (cur.served_kcal == null && cur.kcal > 0) cur.served_kcal = cur.kcal * (cur.portion_mult || 1);
      if (cur.served_mult == null) cur.served_mult = cur.portion_mult || 1;
      cur.plate_status = 'leftovers';
      return cur;
  }).then(function (saved) {
    if (!saved) return toast('This entry was deleted');
    return loadAll().then(function () { refresh(); return estimateEaten(id); }).then(function () { if (Sync.enabled()) syncNow(); });
  }).catch(function (e) { toast('Could not save: ' + e.message); });
}
// Compare the before and after photos and store what was actually eaten. Numbers typed by
// hand are left alone; "Estimate again" on the entry recomputes them on request.
function estimateEaten(id) {
  var e = State.diary.find(function (x) { return x.id === id; });
  if (!e) return Promise.resolve();
  if (e.estimate_source === 'manual') { toast('Saved. Your typed numbers were kept; open the entry and tap Estimate again to recompute.'); return Promise.resolve(); }
  if (!Sync.enabled()) { toast('Saved. Estimating what was eaten needs the cloud; open the entry later and tap Estimate again.'); return Promise.resolve(); }
  toast('Working out what was eaten...');
  var copy = Object.assign({}, e);
  Logic.NUTRIENTS.forEach(function (k) { copy[k] = null; }); // unknowns stay blank, never the served numbers
  var hasAfter = !!(e.after_photo_data || e.after_photo_path);
  return Promise.all([Sync.photoSrc(e), hasAfter ? Sync.photoSrc(e, 'diary_entries', true) : null]).then(function (src) {
    if ((e.photo_data || e.photo_path) && !src[0]) throw new Error('the meal photo could not be loaded. Check the connection and try again');
    if (hasAfter && !src[1]) throw new Error('the after photo could not be loaded');
    copy.photo_data = src[0]; copy.after_photo_data = src[1] || null;
    return estimateEntry(copy, { text: e.free_text });
  }).then(function (est) {
    return DB.update('diary_entries', id, function (cur) {
      // Only if the after photo is still the one compared: a retake starts its own comparison.
      if (!cur || cur.deleted || cur.plate_status !== 'leftovers' || cur.estimate_source === 'manual' || (cur.after_photo_data || null) !== (copy.after_photo_data || null) || (cur.photo_data || null) !== (copy.photo_data || null) || (cur.eaten_note || '') !== (copy.eaten_note || '')) return null;
      Logic.NUTRIENTS.forEach(function (k) { cur[k] = est[k]; });
      cur.portion_mult = est.portion_mult || 1; cur.estimate_source = 'estimate'; cur.confidence = est.confidence;
      return cur;
    });
  }).then(function (saved) { return loadAll().then(function () { refresh(); toast(saved ? 'Updated to what was actually eaten' : 'Saved'); }); })
    .catch(function (err) { toast('Saved, but working out what was eaten failed: ' + err.message); });
}
// "Ate all but half the toast": a note on what was actually eaten (with or without an
// after photo) makes the entry 'leftovers' and recomputes it as eaten, like an after photo.
function saveEatenNote(id) {
  if (!afterGuard(true)) return;
  var el = document.getElementById('eNote'), note = el ? el.value.trim() : '';
  if (!note) return toast('Describe what was eaten first');
  closeSheet();
  DB.update('diary_entries', id, function (cur) {
    if (!cur || cur.deleted) return null;
    cur.eaten_note = note.slice(0, 500);
    if (cur.served_kcal == null && cur.kcal > 0) cur.served_kcal = cur.kcal * (cur.portion_mult || 1);
    if (cur.served_mult == null) cur.served_mult = cur.portion_mult || 1;
    cur.plate_status = 'leftovers';
    return cur;
  }).then(function (saved) {
    if (!saved) return toast('This entry was deleted');
    return loadAll().then(function () { refresh(); return estimateEaten(id); }).then(function () { if (Sync.enabled()) syncNow(); });
  });
}
function markPlateFinished(id) {
  if (!afterGuard()) return;
  closeSheet();
  DB.update('diary_entries', id, function (cur) {
    if (!cur || cur.deleted) return null;
    if (cur.after_photo_path) Sync.removePhoto(cur.after_photo_path);
    cur.after_photo_path = null; cur.after_photo_data = null; cur.eaten_note = null; cur.plate_status = 'finished';
    return cur;
  }).then(loadAll).then(function () { refresh(); toast('Marked as finished'); });
}
// Back to "not recorded". Numbers already updated from a comparison stay as they are.
function clearPlateStatus(id) {
  if (!afterGuard()) return;
  closeSheet();
  DB.update('diary_entries', id, function (cur) {
    if (!cur || cur.deleted) return null;
    if (cur.after_photo_path) Sync.removePhoto(cur.after_photo_path);
    cur.after_photo_path = null; cur.after_photo_data = null; cur.eaten_note = null; cur.plate_status = null;
    return cur;
  }).then(loadAll).then(function () { refresh(); toast('Cleared'); });
}
function deleteDiaryEntry(id) {
  var e = State.diary.find(function (x) { return x.id === id; });
  if (!e || !confirm('Delete this diary entry? It goes to Deleted for 30 days, photos included.')) return;
  // Soft delete only: photos stay in the cloud so Restore brings everything back.
  DB.update('diary_entries', id, function (cur) { if (!cur) return null; cur.deleted = true; return cur; })
    .then(loadAll).then(function () { refresh(); toast('Deleted', 'Undo', function () { restoreFromTrash('diary_entries', id); }); });
}
function saveProfileNotes(id) { var p = State.profiles.find(function (x) { return x.id === id; }), before = p.notes || ''; p.notes = Logic.datedNotes(p.notes, document.getElementById('profNotes').value, todayISO()); DB.put('diet_profiles', p).then(function () { toast('Saved'); var ta = document.getElementById('profNotes'); if (ta) ta.value = p.notes; if (typeof noteOfferSheet === 'function') noteOfferSheet(id, p.notes, before, new Date().toISOString()); }); }
// Everything the digest, the copyable summary and the Claude draft are built from.
function digestData(pid, span) {
  var since = Date.now() - span * 864e5;
  var prof = State.profiles.find(function (x) { return x.id === pid; });
  var entries = State.diary.filter(function (e) { return e.for_profile_id === pid && new Date(e.eaten_at).getTime() >= since; });
  var t = Logic.dayTotals(entries);
  var days = Math.max(1, new Set(entries.map(function (e) { return localDay(e.eaten_at); })).size);
  var avg = {}; Logic.NUTRIENTS.forEach(function (k) { avg[k] = Math.round(t[k] / days); });
  var counts = {};
  entries.forEach(function (e) { var r = e.recipe_id && State.recipes.find(function (x) { return x.id === e.recipe_id; }); var name = r ? r.title : (e.free_text || 'unnamed'); counts[name] = (counts[name] || 0) + 1; });
  var top = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 6).map(function (n) { return { name: n, times: counts[n] }; });
  var hits = [];
  State.recipes.forEach(function (r) { var f = S.recipeInfo[r.id].fits[pid]; if (f.level !== 'ok' && entries.some(function (e) { return e.recipe_id === r.id; })) hits.push({ dish: r.title, reasons: f.reasons }); });
  var fits = State.recipes.filter(function (r) { return S.recipeInfo[r.id].fits[pid].level === 'ok'; }).sort(function (a, b) { return (b.times_cooked || 0) - (a.times_cooked || 0); }).slice(0, 5).map(function (r) { return r.title; });
  var targets = {}; Logic.NUTRIENTS.forEach(function (k) { targets[k] = (prof.daily_targets || {})[k] || Logic.DV[k]; });
  return { prof: prof, span: span, entries: entries.length, days: days, avg: avg, targets: targets, top: top, hits: hits, fits: fits, rules: (S.rulesByProfile[pid] || []).map(describeRule) };
}
var NUTRIENT_LABEL = { kcal: 'Calories', sodium_mg: 'Sodium (mg)', sugar_g: 'Sugar (g)', fiber_g: 'Fiber (g)', protein_g: 'Protein (g)', potassium_mg: 'Potassium (mg)', carbs_g: 'Carbs (g)', fat_g: 'Fat (g)' };
function digestText(d) {
  var L = [d.prof.person_name + ': food diary summary, last ' + d.span + ' days', plural(d.entries, 'meal') + ' logged on ' + plural(d.days, 'day') + '.', '', 'Daily averages (target):'];
  ['kcal', 'sodium_mg', 'sugar_g', 'fiber_g', 'protein_g', 'potassium_mg'].forEach(function (k) { L.push('- ' + NUTRIENT_LABEL[k] + ': ' + d.avg[k] + ' (' + d.targets[k] + ')'); });
  if (d.top.length) { L.push('', 'Eaten most:'); d.top.forEach(function (x) { L.push('- ' + x.name + ' x' + x.times); }); }
  if (d.hits.length) { L.push('', 'Dishes outside the current rules:'); d.hits.forEach(function (h) { L.push('- ' + h.dish + ': ' + h.reasons.join('; ')); }); }
  if (d.rules.length) { L.push('', 'Rules in the app:'); d.rules.forEach(function (r) { L.push('- ' + r); }); }
  var fl = fluidsText(d.prof.id, careToday(), d.span);
  if (fl.split('\n').length > 2) L.push('', fl);
  if (d.prof.notes) L.push('', 'Caregiver notes:', d.prof.notes);
  L.push('', 'Estimates from a home food diary, not a medical record.');
  return L.join('\n');
}
function weeklyDigest(pid, span) {
  span = span || 7;
  var d = digestData(pid, span);
  d.token = (S.digestSeq = (S.digestSeq || 0) + 1);
  S.digest = d;
  openSheet('<h2 style="margin-top:0" id="digestSheet" data-token="' + d.token + '">' + esc(d.prof.person_name) + ' · last ' + span + ' days</h2>' +
    '<div class="chips">' + [7, 14, 30].map(function (n) { return '<span class="chip ' + (n === span ? 'on' : '') + '" onclick="weeklyDigest(\'' + pid + '\',' + n + ')">' + n + ' days</span>'; }).join('') + '</div>' +
    '<p class="muted">' + plural(d.entries, 'entry', 'entries') + ' over ' + plural(d.days, 'day') + '. Daily averages:</p>' + dvTiles(d.avg, d.prof.daily_targets) +
    '<h3 style="margin-top:14px">Rules hit</h3>' + (d.hits.length ? d.hits.map(function (h) { return '<div class="note">' + esc(h.dish + ': ' + h.reasons.join('; ')) + '</div>'; }).join('') : '<p class="muted">' + (d.rules.length ? 'None.' : 'No rules set up yet.') + '</p>') +
    '<h3 style="margin-top:14px">Dishes that already fit</h3>' + (d.fits.length ? d.fits.map(function (t) { return '<div>&bull; ' + esc(t) + '</div>'; }).join('') : '<p class="muted">Add a few recipes first.</p>') +
    '<p class="note" style="margin-top:14px">A summary of what was logged, not medical advice. Bring it to ' + esc(d.prof.person_name) + '\'s doctor or dietitian.</p>' +
    '<div class="btn-row"><button class="btn" onclick="shareDigest()">Share summary</button><button class="btn ghost" onclick="copyText(digestText(S.digest), \'Summary copied\')">Copy</button>' +
    (Sync.enabled() ? '<button class="btn ghost" onclick="draftAppointmentSummary()">Draft with Claude</button>' : '') +
    '<button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}
function shareDigest() {
  var text = digestText(S.digest);
  if (navigator.share) return navigator.share({ title: S.digest.prof.person_name + ' food summary', text: text }).catch(function () {});
  copyText(text, 'Summary copied');
}
// Claude turns the numbers into a short brief with questions to bring to the appointment.
function draftAppointmentSummary() {
  var d = S.digest; toast('Drafting...');
  var token = S.summaryToken = (S.summaryToken || 0) + 1;
  var payload = { person: d.prof.person_name, span_days: d.span, meals_logged: d.entries, days_logged: d.days, daily_averages: d.avg, daily_targets: d.targets, eaten_most: d.top, rule_hits: d.hits, rules: d.rules, dishes_that_fit: d.fits, caregiver_notes: d.prof.notes || '' };
  Sync.brain('appointment_summary', { digest: payload }).then(function (res) {
    // A newer draft started, or the caregiver moved on to another digest: drop this one.
    var marker = document.getElementById('digestSheet');
    var open = marker && marker.dataset.token === String(d.token) && !document.getElementById('sheet').classList.contains('hidden');
    if (token !== S.summaryToken || S.digest !== d || !open) return;
    document.getElementById('toast').classList.add('hidden');
    S.summary = { res: res, d: d }; // actions below use this pair, never the current S.digest
    var list = function (title, items) { return items && items.length ? '<h3 style="margin-top:14px">' + title + '</h3>' + items.map(function (x) { return '<div>&bull; ' + esc(x) + '</div>'; }).join('') : ''; };
    openSheet('<h2 style="margin-top:0">For ' + esc(d.prof.person_name) + '\'s next appointment</h2><p>' + esc(res.headline) + '</p>' +
      list('Patterns', res.patterns) + list('Worth watching', res.watch_items) + list('Questions to ask', res.questions_for_clinician) + list('Foods that already fit', res.foods_that_fit) +
      '<p class="note" style="margin-top:14px">' + esc(res.caveats || 'Drafted from a home food diary. Not medical advice.') + '</p>' +
      '<div class="btn-row"><button class="btn" onclick="shareSummary()">Share</button><button class="btn ghost" onclick="addQuestionsToNotes()">Add questions to notes</button><button class="btn ghost" onclick="weeklyDigest(\'' + d.prof.id + '\',' + d.span + ')">Back</button></div>');
  }).catch(function (e) { toast(e.message); });
}
function summaryText(res, d) {
  var sec = function (t, xs) { return xs && xs.length ? '\n' + t + ':\n' + xs.map(function (x) { return '- ' + x; }).join('\n') : ''; };
  return d.prof.person_name + ', last ' + d.span + ' days\n' + res.headline + sec('Patterns', res.patterns) + sec('Worth watching', res.watch_items) + sec('Questions to ask', res.questions_for_clinician) + sec('Foods that already fit', res.foods_that_fit) + '\n\n' + (res.caveats || '');
}
function shareSummary() {
  var text = summaryText(S.summary.res, S.summary.d);
  if (navigator.share) return navigator.share({ title: 'Appointment notes', text: text }).catch(function () {});
  copyText(text, 'Copied');
}
function addQuestionsToNotes() {
  var pid = S.summary.d.prof.id, qs = S.summary.res.questions_for_clinician || [];
  if (!qs.length) return toast('No questions to add');
  var block = 'Questions (' + todayISO() + '):\n' + qs.map(function (q) { return '- ' + q; }).join('\n');
  // Append to the profile as it is now, not the copy from when the digest opened.
  DB.update('diet_profiles', pid, function (cur) {
    if (!cur || cur.deleted) return null;
    cur.notes = (cur.notes ? cur.notes + '\n\n' : '') + block; return cur;
  }).then(function (saved) { toast(saved ? 'Added to notes' : 'That profile no longer exists'); closeSheet(); return loadAll(); }).then(refresh);
}

/* ---------- Settings ---------- */
/* Settings: the account first, then one row per area (P-030). Row names are the ones the guide and the
 * other screens use ("Settings -> Diet profiles"), so keep them in step. A row opens by itself when it needs someone. */
function renderSettings() {
  var cloud = Sync.enabled(), waiting = State.role === 'owner' || State.role == null ? State.pendingMembers || [] : [];
  var card = function (inner, id) { return '<div class="card"' + (id ? ' id="' + id + '"' : '') + '>' + inner + '</div>'; };
  var group = function (title, rows) { return '<h2>' + title + '</h2><div class="fold-group">' + rows + '</div>'; };
  var perm = typeof Notification === 'undefined' ? '' : Notification.permission;
  var people = State.profiles.map(function (p) { return esc(p.person_name); }).join(', ');
  return '<div class="card account">' + (cloud ? '<div id="authBox">Checking...</div>' + (Sync.config().source !== 'off' ? '<p><button class="linkish" onclick="disconnectCloud()">Disconnect this device from the cloud</button></p>' : '')
    : Sync.configured() ? '<p class="muted">Cloud details are set, but the sync library did not load. Check the connection and reload.</p>'
    : '<h3>Cloud sync</h3><p class="muted">Everything stays on this device until you connect your Supabase project. If someone sent you a setup link, just open it on this device instead.</p>' +
      '<label for="cfgUrl">Project URL</label><input id="cfgUrl" placeholder="https://abcd1234.supabase.co" autocomplete="off">' +
      '<label for="cfgKey">Anon (public) key</label><input id="cfgKey" placeholder="eyJ..." autocomplete="off">' +
      '<div class="btn-row"><button class="btn sm" onclick="connectCloud()">Connect</button></div>') + '</div>' +
    group('People and alerts',
      (cloud ? foldRow('set-family', 'heart', 'Family', waiting.length ? esc(waiting.join(', ')) + (waiting.length === 1 ? ' is' : ' are') + ' waiting to join' : 'Who can see and log, and invites', card('Loading...', 'familyBox'), waiting.length > 0) : '') +
      foldRow('set-diet', 'meal', 'Diet profiles', people || 'Add the person you care for', settingsProfiles()) +
      (cloud ? foldRow('set-notify', 'alert', 'Notifications', perm === 'denied' ? 'Blocked on this phone' : perm === 'granted' ? 'Doses, readings and refills' : 'Not turned on for this phone', card('Loading...', 'notifyBox')) +
        foldRow('set-highlights', 'note', 'Highlights from notes', hlOff() ? 'Off for your notes' : 'On for your notes', hlSettingsCard()) : '')) +
    group('Kitchen',
      foldRow('set-aisles', 'bag', 'Store aisle order', esc(cap(aisleOrder().slice(0, 3).join(', '))) + ' first', card('<p class="muted">The shopping list follows this order so you can walk the store once.</p>' + aisleOrder().map(function (a, i, all) {
        return '<div class="list-item"><div class="grow">' + esc(cap(a)) + '</div><button class="icon-btn" aria-label="Move ' + a + ' up" ' + (i === 0 ? 'disabled' : '') + ' onclick="moveAisle(\'' + a + '\',-1)">&uarr;</button><button class="icon-btn" aria-label="Move ' + a + ' down" ' + (i === all.length - 1 ? 'disabled' : '') + ' onclick="moveAisle(\'' + a + '\',1)">&darr;</button></div>';
      }).join(''))) +
      foldRow('set-ingredients', 'books', 'Ingredients', State.ingredients.length + ' names and their nutrition', card('<p class="muted">The names that recipes and the pantry share. Nutrition is per 100 g.</p><div class="btn-row"><button class="btn sm ghost" onclick="listIngredients()">Browse or edit</button></div>'))) +
    group('AI help',
      foldRow('set-ai', 'chart', 'Family AI balance', 'This month&rsquo;s use', card('<p class="muted">Sign in to see this month&rsquo;s AI use.</p>', 'aiUse')) +
      foldRow('set-photo', 'camera', 'Photo reader', 'Test it on your own photos', card('<p class="muted">Check how well Snap it reads your own photos before relying on it.</p><div class="btn-row"><button class="btn ghost" onclick="showScreen(\'phototest\')">Photo reader test</button></div>'))) +
    group('Data and reports', renderYourData(card)) +
    '<p class="muted app-version">Version ' + TCM_CONFIG.APP_VERSION + '</p>';
}
function settingsProfiles() {
  return '<div class="card">' + State.profiles.map(function (p) {
    var rules = S.rulesByProfile[p.id] || [], t = p.daily_targets || {};
    var targets = Object.keys(t).map(function (k) { return cap(k.replace(/_(mg|g)$/, '').replace(/_/g, ' ')) + ' up to ' + t[k] + (/_mg$/.test(k) ? ' mg' : /_g$/.test(k) ? ' g' : ''); }).join(', ');
    return '<div class="person"><div class="row between"><h3>' + esc(p.person_name) + '</h3><button class="btn sm ghost" onclick="editProfile(\'' + p.id + '\')">Edit</button></div><p class="muted">' + (targets ? 'Each day: ' + esc(targets) : 'No daily targets') + '</p>' +
      (rules.length ? rules.map(function (r) { return '<div class="list-item"><span class="badge ' + (r.severity === 'hard' ? 'bad' : 'warn') + '">' + (r.severity === 'hard' ? 'Never' : 'Careful') + '</span><div class="grow">' + esc(describeRule(r)) + (r.source ? '<div class="muted">' + esc(r.source) + '</div>' : '') + '</div><button class="icon-btn" aria-label="Remove rule: ' + esc(describeRule(r)) + '" onclick="DB.remove(\'profile_rules\',\'' + r.id + '\').then(loadAll).then(refresh)">&times;</button></div>'; }).join('') : '<p class="muted">No food rules yet.</p>') +
      '<div class="btn-row"><button class="btn sm" onclick="addRule(\'' + p.id + '\')">+ Rule</button><button class="btn sm ghost" onclick="starterPacks(\'' + p.id + '\')">Starter packs</button></div><p><button class="linkish" onclick="enableSimple(\'' + p.id + '\')">Use the simple view on this device</button></p></div>';
  }).join('') + '<div class="btn-row"><button class="btn sm ghost" onclick="editProfile()">+ Add person</button></div></div>';
}
function connectCloud() {
  try { Sync.saveConfig(document.getElementById('cfgUrl').value, document.getElementById('cfgKey').value); }
  catch (e) { return toast(e.message); }
  toast('Connected. Sign in to start syncing.'); startAutoSync(); showScreen('settings');
}
function disconnectCloud() {
  if (!confirm('Disconnect this device? Data already on it stays here; it just stops syncing.')) return;
  Sync.clearConfig(); location.reload();
}
function copySetupLink() {
  Sync.inviteCode().then(function (code) {
    copyText(Sync.setupLink(code), 'Setup link copied. Anyone who signs in with it joins your household, so share it only with family.');
  }).catch(function (e) { toast(e.message); });
}
function describeRule(r) {
  if (r.kind === 'avoid_ingredient') return 'Avoid ' + ((S.ingById[r.ingredient_id] || {}).name || '?') + (r.reason ? ' · ' + r.reason : '');
  if (r.kind === 'limit_nutrient') return (r.nutrient || '').replace('_', ' ') + ' ≤ ' + r.max_per_serving + ' per serving' + (r.reason ? ' · ' + r.reason : '');
  return r.kind + (r.reason ? ' · ' + r.reason : '');
}
function editProfile(id) {
  var p = id ? State.profiles.find(function (x) { return x.id === id; }) : { person_name: '', daily_targets: {} };
  var t = p.daily_targets || {};
  openSheet('<h2 style="margin-top:0">' + (id ? 'Edit' : 'Add') + ' person</h2><label>Name</label><input id="prName" value="' + esc(p.person_name) + '">' +
    '<p class="muted">Daily targets (blank = FDA default). These drive the % bars.</p>' +
    ['kcal', 'sodium_mg', 'sugar_g', 'fiber_g', 'protein_g', 'potassium_mg'].map(function (k) { return '<label>' + k.replace('_', ' ') + ' <span class="muted">(default ' + Logic.DV[k] + ')</span></label><input id="pr-' + k + '" type="number" value="' + (t[k] != null ? t[k] : '') + '">'; }).join('') +
    careSettingsFields(p) +
    '<div class="btn-row"><button class="btn" onclick="saveProfile(' + (id ? '\'' + id + '\'' : 'null') + ')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>' + (id ? '<button class="btn danger" onclick="DB.remove(\'diet_profiles\',\'' + id + '\').then(function(){closeSheet();return loadAll();}).then(refresh)">Remove</button>' : '') + '</div>');
}
function saveProfile(id) {
  var p = id ? State.profiles.find(function (x) { return x.id === id; }) : { notes: '' };
  p.person_name = document.getElementById('prName').value.trim(); if (!p.person_name) return toast('Name required');
  p.daily_targets = {};
  ['kcal', 'sodium_mg', 'sugar_g', 'fiber_g', 'protein_g', 'potassium_mg'].forEach(function (k) { var v = document.getElementById('pr-' + k).value; if (v !== '') p.daily_targets[k] = +v; });
  p.care_settings = readCareSettings(p.care_settings);
  DB.put('diet_profiles', p).then(function () { closeSheet(); return loadAll(); }).then(refresh);
}
function addRule(pid) {
  openSheet('<h2 style="margin-top:0">Add rule</h2><label>Kind</label><select id="rKind" onchange="document.getElementById(\'rIng\').parentNode.classList.toggle(\'hidden\',this.value!==\'avoid_ingredient\');document.getElementById(\'rNut\').parentNode.classList.toggle(\'hidden\',this.value!==\'limit_nutrient\')"><option value="avoid_ingredient">Avoid an ingredient</option><option value="limit_nutrient">Limit a nutrient per serving</option></select>' +
    '<div><label>Ingredient</label><input id="rIng" list="ingList2"><datalist id="ingList2">' + State.ingredients.map(function (i) { return '<option value="' + esc(i.name) + '">'; }).join('') + '</datalist></div>' +
    '<div class="hidden"><label>Nutrient</label><select id="rNut">' + Logic.NUTRIENTS.map(function (n) { return '<option value="' + n + '">' + n.replace('_', ' ') + '</option>'; }).join('') + '</select><label>Max per serving</label><input id="rMax" type="number"></div>' +
    '<label>Severity</label><select id="rSev"><option value="soft">Watch (amber)</option><option value="hard">Avoid (red)</option></select>' +
    '<label>Reason</label><input id="rWhy" placeholder="e.g. blood pressure"><label>Source</label><input id="rSrc" placeholder="Dr. Patel, Oct 2026">' +
    '<div class="btn-row"><button class="btn" onclick="saveRule(\'' + pid + '\')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
}
function saveRule(pid) {
  var v = function (i) { return document.getElementById(i).value; };
  var r = { profile_id: pid, kind: v('rKind'), severity: v('rSev'), reason: v('rWhy').trim(), source: v('rSrc').trim() };
  var p = Promise.resolve();
  if (r.kind === 'avoid_ingredient') { if (!v('rIng').trim()) return toast('Pick an ingredient'); p = ensureIngredient(v('rIng').trim()).then(function (ing) { r.ingredient_id = ing.id; }); }
  else { r.nutrient = v('rNut'); r.max_per_serving = +v('rMax'); if (!r.max_per_serving) return toast('Enter a max'); }
  p.then(function () { return DB.put('profile_rules', r); }).then(function () { closeSheet(); return loadAll(); }).then(refresh);
}
var PACKS = {
  'Heart-healthy (AHA)': { targets: { sodium_mg: 2300 }, rules: [{ kind: 'limit_nutrient', nutrient: 'sodium_mg', max_per_serving: 700, severity: 'soft', reason: 'AHA: under 2300 mg/day, ideally 1500' }, { kind: 'limit_nutrient', nutrient: 'fat_g', max_per_serving: 25, severity: 'soft', reason: 'watch saturated fat' }] },
  'Low sodium (1500)': { targets: { sodium_mg: 1500 }, rules: [{ kind: 'limit_nutrient', nutrient: 'sodium_mg', max_per_serving: 500, severity: 'hard', reason: 'AHA ideal limit 1500 mg/day' }] },
  'Prediabetes (ADA)': { targets: { sugar_g: 25 }, rules: [{ kind: 'limit_nutrient', nutrient: 'sugar_g', max_per_serving: 12, severity: 'soft', reason: 'ADA: limit added sugars' }, { kind: 'limit_nutrient', nutrient: 'carbs_g', max_per_serving: 60, severity: 'soft', reason: 'carbs per meal' }] },
  'Kidney-aware (NKF)': { targets: { potassium_mg: 2500, sodium_mg: 2000 }, rules: [{ kind: 'limit_nutrient', nutrient: 'potassium_mg', max_per_serving: 700, severity: 'soft', reason: 'NKF: discuss potassium with nephrologist' }, { kind: 'limit_nutrient', nutrient: 'sodium_mg', max_per_serving: 600, severity: 'soft', reason: 'NKF sodium guidance' }] },
  'Renal-friendly remix (stage 5 CKD + diabetes)': {
    targets: { potassium_mg: 2000, sodium_mg: 2000, protein_g: 45, carbs_g: 150, sugar_g: 25 },
    rules: [
      { kind: 'limit_nutrient', nutrient: 'potassium_mg', max_per_serving: 500, severity: 'hard', reason: 'DaVita stage 5 non-dialysis: avoid highest potassium foods' },
      { kind: 'limit_nutrient', nutrient: 'sodium_mg', max_per_serving: 600, severity: 'soft', reason: 'sodium raises fluid and blood pressure' },
      { kind: 'limit_nutrient', nutrient: 'protein_g', max_per_serving: 20, severity: 'soft', reason: 'DaVita: 0.6-0.75 g protein per kg per day' },
      { kind: 'limit_nutrient', nutrient: 'carbs_g', max_per_serving: 45, severity: 'soft', reason: 'ADA: steady carbs, about 30-45 g per meal' }
    ],
    avoid: ['banana', 'avocado', 'orange', 'orange juice', 'potato', 'tomato', 'tomato sauce', 'beans', 'dried fruit', 'cantaloupe', 'honeydew', 'milk', 'yogurt', 'nuts', 'cheese', 'chocolate', 'salt substitute', 'star fruit', 'cola'],
    note: 'Starting point from DaVita stage 5 guidelines plus diabetes carb control. The kidney doctor or renal dietitian sets the real numbers.'
  }
};
function packSummary(pack) {
  var s = pack.rules.map(function (r) { return r.nutrient.replace('_', ' ') + ' ≤ ' + r.max_per_serving; }).join(', ');
  if (pack.avoid) s += '; avoid ' + pack.avoid.length + ' high-potassium/phosphorus foods';
  return esc(s) + (pack.note ? '<br>' + esc(pack.note) : '');
}
function starterPacks(pid) {
  openSheet('<h2 style="margin-top:0">Starter packs</h2><p class="muted">Pre-filled, editable rule sets based on public guidelines. They are a starting point for a conversation with a doctor or dietitian, not a prescription.</p>' +
    Object.keys(PACKS).map(function (n) { return '<div class="card row between"><div><b>' + esc(n) + '</b><div class="muted">' + packSummary(PACKS[n]) + '</div></div><button class="btn sm" onclick="applyPack(\'' + pid + '\',\'' + esc(n) + '\')">Apply</button></div>'; }).join('') +
    '<div class="btn-row"><button class="btn ghost" onclick="loadRenalRecipes()">Add renal-friendly recipes</button><button class="btn ghost" onclick="closeSheet();showScreen(\'mealplan\')">See the renal-friendly week</button><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}
function applyPack(pid, name) {
  var pack = PACKS[name]; var p = State.profiles.find(function (x) { return x.id === pid; });
  p.daily_targets = Object.assign({}, p.daily_targets || {}, pack.targets);
  var src = 'starter pack: ' + name;
  var avoids = (pack.avoid || []).reduce(function (c, ingName) {
    return c.then(function () { return ensureIngredient(ingName); }).then(function (ing) {
      var dup = State.rules && State.rules.some(function (r) { return r.profile_id === pid && r.kind === 'avoid_ingredient' && r.ingredient_id === ing.id; });
      return dup ? null : DB.put('profile_rules', { profile_id: pid, kind: 'avoid_ingredient', ingredient_id: ing.id, severity: 'hard', reason: 'high potassium or phosphorus', source: src });
    });
  }, Promise.resolve());
  Promise.all([DB.put('diet_profiles', p), avoids].concat(pack.rules.map(function (r) { return DB.put('profile_rules', Object.assign({ profile_id: pid, source: src }, r)); }))).then(function () { closeSheet(); toast('Applied'); return loadAll(); }).then(refresh);
}
function listIngredients() {
  openSheet('<h2 style="margin-top:0">Ingredients</h2>' + State.ingredients.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (i) {
    return '<div class="list-item"><div class="grow"><b>' + esc(i.name) + '</b> <span class="muted">' + esc(i.category || '') + (i.kcal_100g != null ? ' · ' + i.kcal_100g + ' kcal/100g · ' + (i.sodium_mg || 0) + ' mg Na' : ' · no nutrition') + '</span></div><button class="btn sm ghost" onclick="editIngredient(\'' + i.id + '\')">Edit</button></div>';
  }).join('') + '<div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}
function editIngredient(id) {
  var i = S.ingById[id];
  var f = ['kcal_100g', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'sugar_g', 'potassium_mg'];
  openSheet('<h2 style="margin-top:0">' + esc(i.name) + '</h2><label>Name</label><input id="iName" value="' + esc(i.name) + '"><label>Aliases (comma separated)</label><input id="iAlias" value="' + esc((i.aliases || []).join(', ')) + '"><label>Category</label><select id="iCat">' + FACETS.cat.concat(['other']).map(function (c) { return '<option ' + (i.category === c ? 'selected' : '') + '>' + c + '</option>'; }).join('') + '</select>' +
    '<p class="muted">Per 100 g</p>' + f.map(function (k) { return '<label>' + k.replace('_', ' ') + '</label><input id="i-' + k + '" type="number" step="any" value="' + (i[k] != null ? i[k] : '') + '">'; }).join('') +
    (Sync.enabled() ? '<div class="btn-row"><button class="btn ghost sm" onclick="fetchNutrition(\'' + id + '\')">Look up nutrition (USDA)</button></div>' : '') +
    '<div class="btn-row"><button class="btn" onclick="saveIngredient(\'' + id + '\')">Save</button><button class="btn ghost" onclick="listIngredients()">Back</button></div>');
}
function saveIngredient(id) {
  var i = S.ingById[id]; var v = function (k) { return document.getElementById(k).value; };
  i.name = v('iName').trim(); i.aliases = v('iAlias').split(',').map(function (s) { return s.trim(); }).filter(Boolean); i.category = v('iCat');
  ['kcal_100g', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'sugar_g', 'potassium_mg'].forEach(function (k) { var x = v('i-' + k); i[k] = x === '' ? null : +x; });
  if (i.kcal_100g != null && !i.nutrition_source) i.nutrition_source = 'manual';
  DB.put('ingredients', i).then(function () { closeSheet(); toast('Saved'); return loadAll(); }).then(refresh);
}
function fetchNutrition(id) {
  var i = S.ingById[id]; toast('Looking up...');
  Sync.lookup('usda', i.name).then(function (res) { if (!res || res.kcal_100g == null) return toast('No match'); ['kcal_100g', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'sugar_g', 'potassium_mg'].forEach(function (k) { if (res[k] != null) document.getElementById('i-' + k).value = res[k]; }); i.nutrition_source = 'usda'; toast('Filled from USDA: ' + res.description); }).catch(function (e) { toast(e.message); });
}
// Backup keys (State names) -> IndexedDB stores.
// Fields that point at another record's id (rewired when a backup is re-keyed).
var BACKUP_REFS = ['recipe_id', 'ingredient_id', 'profile_id', 'for_profile_id'];
var PHOTO_BACKUP_KEYS = ['recipes', 'diary']; // only these tables have photo_path
// A backup file is untrusted input: every value is type-checked before it is stored,
// so nothing in it can reach the page as markup.
var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
var IMAGE_RE = /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/]+=*$/;
var NUM_FIELDS = ['qty', 'par_qty', 'servings', 'prep_min', 'cook_min', 'rating', 'times_cooked', 'kcal_per_serving', 'kcal_100g', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'sugar_g', 'potassium_mg', 'density', 'kcal', 'portion_mult', 'confidence', 'max_per_serving', 'pos', 'served_kcal', 'volume_ml', 'served_mult'];
var DATE_FIELDS = ['expires_on', 'opened_on', 'last_cooked_on'];
var TIME_FIELDS = ['eaten_at', 'at'];
function sanitizeBackupRecord(rec) {
  if (!rec || typeof rec !== 'object' || !UUID_RE.test(String(rec.id))) return null;
  var out = {};
  Object.keys(rec).forEach(function (k) {
    var v = rec[k];
    if (v === null || v === undefined) { out[k] = null; return; }
    if (BACKUP_REFS.indexOf(k) > -1) { out[k] = UUID_RE.test(String(v)) ? v : null; return; }
    if (NUM_FIELDS.indexOf(k) > -1) { var n = Number(v); out[k] = isFinite(n) ? n : null; return; }
    if (DATE_FIELDS.indexOf(k) > -1) { out[k] = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null; return; }
    if (TIME_FIELDS.indexOf(k) > -1) { var t = new Date(v); out[k] = isNaN(t) ? null : t.toISOString(); return; }
    if (k === 'photo_data' || k === 'after_photo_data') { if (IMAGE_RE.test(v)) out[k] = v; return; }
    if (k === 'photo_path' || k === 'after_photo_path') { out[k] = /^[0-9a-f-]{36}\/(diary|recipes)\/[A-Za-z0-9._-]+$/.test(v) ? v : null; return; }
    if (k === 'plate_status') { out[k] = v === 'finished' || v === 'leftovers' ? v : null; return; }
    if (k === 'entry_kind') { out[k] = v === 'drink' ? 'drink' : 'meal'; return; }
    if (k === 'severity') { out[k] = v === 'hard' ? 'hard' : 'soft'; return; }
    if (k === 'daily_targets') { // only known nutrients, only finite numbers
      out[k] = {};
      if (v && typeof v === 'object') Logic.NUTRIENTS.forEach(function (n) { var x = Number(v[n]); if (n in v && isFinite(x)) out[k][n] = x; });
      return;
    }
    if (typeof v === 'string' || typeof v === 'boolean' || typeof v === 'number') { out[k] = v; return; }
    if (Array.isArray(v) || typeof v === 'object') { try { out[k] = JSON.parse(JSON.stringify(v)); } catch (e) {} } // steps, aliases, targets, body
  });
  if (TIME_FIELDS.some(function (f) { return f in rec && !out[f]; })) return null; // a diary/usage row needs its time
  return out;
}
var BACKUP_STORES = { ingredients: 'ingredients', recipes: 'recipes', lines: 'recipe_ingredients', variations: 'recipe_variations', pantry: 'pantry_items', profiles: 'diet_profiles', rules: 'profile_rules', diary: 'diary_entries', shopping: 'shopping_list', usage: 'usage_log' };
// Merge a backup into this device. Records with the same id are replaced; everything is
// queued for sync like a normal edit. Photos stored inside the backup upload again.
function importJSON(input) {
  var file = input.files[0]; input.value = '';
  if (!file) return;
  file.text().then(function (text) {
    var data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('That file is not a backup from this app.'); }
    var keys = Object.keys(BACKUP_STORES).filter(function (k) { return Array.isArray(data[k]); });
    if (!keys.length) throw new Error('That file is not a backup from this app.');
    var total = keys.reduce(function (n, k) { return n + data[k].length; }, 0);
    if (!confirm('Restore ' + total + ' records from ' + (data.exported_at || 'this backup').slice(0, 10) + '? Matching records on this device are replaced; nothing else is removed.')) return;
    return DB.meta('household_id').then(function (here) {
      // Ids are global. A backup from another household would collide with rows that
      // household still owns, so it gets fresh ids with every reference rewired. Older
      // backups do not say where they came from; with the cloud on, ask.
      var rekey = data.household_id ? data.household_id !== here
        : (Sync.enabled() && !!here && confirm('Did this backup come from a different household or account?\n\nOK: restore it as a fresh copy.\nCancel: it is from this household; merge it.'));
      var idMap = {};
      if (rekey) keys.forEach(function (k) { data[k].forEach(function (r) { if (r && UUID_RE.test(String(r.id))) idMap[r.id] = DB.uuid(); }); });
      var map = function (v) { return v && idMap[v] ? idMap[v] : v; };
      var writes = [];
      keys.forEach(function (k) {
        data[k].forEach(function (raw) {
          var rec = sanitizeBackupRecord(raw);
          if (!rec) return;
          delete rec.household_id; delete rec.fts; delete rec.updated_at;
          if (rekey) BACKUP_REFS.concat('id').forEach(function (f) { if (f in rec) rec[f] = map(rec[f]); });
          // A photo carried in the backup uploads again here; another household's stored
          // photo is not readable from this one, so that link is dropped.
          var store = BACKUP_STORES[k];
          // Diary entries can carry a second, "after the meal" photo; each slot is handled alike.
          var slots = k === 'diary' ? [['photo_data', 'photo_path'], ['after_photo_data', 'after_photo_path']] : [['photo_data', 'photo_path']];
          if (PHOTO_BACKUP_KEYS.indexOf(k) > -1 && (rekey || slots.some(function (sl) { return rec[sl[0]]; }))) {
            if (rekey) { slots.forEach(function (sl) { rec[sl[1]] = null; }); }
            else {
              // Same household: a photo carried in the backup uploads again under a new name, so
              // the copies it replaces (the backup's and this device's current one) are queued for removal.
              var carried = slots.filter(function (sl) { return rec[sl[0]]; });
              var olds = carried.map(function (sl) { var o = rec[sl[1]]; rec[sl[1]] = null; return o; });
              writes.push(DB.get(store, rec.id).then(function (local) {
                carried.forEach(function (sl, i) {
                  if (olds[i]) Sync.removePhoto(olds[i]);
                  if (local && local[sl[1]] && local[sl[1]] !== olds[i]) Sync.removePhoto(local[sl[1]]);
                });
                return DB.put(store, rec);
              }));
              return;
            }
          }
          writes.push(DB.put(store, rec));
        });
      });
      return Promise.all(writes);
    }).then(function (writes) { return loadAll().then(function () { return writes; }); }).then(function (writes) {
      toast('Restored ' + writes.length + ' records'); refresh();
      if (Sync.enabled()) syncNow();
    });
  }).catch(function (e) { toast(e.message); });
}
// The backup records which household it came from, so a restore elsewhere can re-key it.
// Photos this device has not downloaded yet are fetched first, so the backup is complete.
function buildBackup() {
  var missing = 0;
  var photoJobs = [['recipes', State.recipes, false], ['diary_entries', State.diary, false], ['diary_entries', State.diary, true]].map(function (job) {
    var data = job[2] ? 'after_photo_data' : 'photo_data', path = job[2] ? 'after_photo_path' : 'photo_path';
    return Promise.all(job[1].filter(function (r) { return r[path] && !r[data]; }).map(function (r) {
      return Sync.photoSrc(r, job[0], job[2]).then(function (src) { if (!src) missing++; });
    }));
  });
  return Promise.all(photoJobs).then(function () { return DB.meta('household_id'); }).then(function (hid) {
    var out = { exported_at: new Date().toISOString(), version: TCM_CONFIG.APP_VERSION, household_id: hid || null, photos_missing: missing };
    Object.keys(BACKUP_STORES).forEach(function (k) { out[k] = State[k]; });
    return out;
  });
}
function exportJSON() {
  toast('Preparing backup...');
  buildBackup().then(function (out) {
    if (out.photos_missing) toast(out.photos_missing + ' photo(s) could not be downloaded and are not in this backup. Try again when online.');
    var blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'caregiving-menu-' + todayISO() + '.json'; a.click();
  });
}

/* ---------- AI helpers (cloud only) ---------- */
function askVariation(id, angle) {
  if (!Sync.enabled()) return toast('Variations need the cloud brain. Configure Supabase in Settings.');
  var r = State.recipes.find(function (x) { return x.id === id; });
  toast('Thinking...');
  Sync.brain('variations', { recipe: recipePayload(id), angle: angle, pantry: State.pantry.map(function (p) { return (S.ingById[p.ingredient_id] || {}).name; }).filter(Boolean) }).then(function (res) {
    openSheet('<h2 style="margin-top:0">' + esc(angle) + ' takes on ' + esc(r.title) + '</h2>' + (res.options || []).map(function (o, i) { S['opt' + i] = o; return '<div class="card"><h3>' + esc(o.title) + '</h3><div class="muted">' + esc(o.summary || '') + '</div>' + (o.changes || []).map(function (c) { return '<div>&bull; ' + esc(c) + '</div>'; }).join('') + '<div class="btn-row"><button class="btn sm" onclick="keepVariation(\'' + id + '\',' + i + ',\'switch_up\',null)">Keep</button></div></div>'; }).join('') + '<div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
  }).catch(function (e) { toast(e.message); });
}
function askSwaps(id, pid) {
  if (!Sync.enabled()) return toast('Swaps need the cloud brain. Configure Supabase in Settings.');
  var p = State.profiles.find(function (x) { return x.id === pid; });
  toast('Thinking...');
  Sync.brain('diet_swaps', { recipe: recipePayload(id), profile: { name: p.person_name, targets: p.daily_targets, rules: (S.rulesByProfile[pid] || []).map(describeRule) } }).then(function (res) {
    openSheet('<h2 style="margin-top:0">Swaps for ' + esc(p.person_name) + '</h2>' + (res.options || []).map(function (o, i) { S['opt' + i] = o; return '<div class="card"><h3>' + esc(o.title) + '</h3><div class="muted">' + esc(o.summary || '') + '</div>' + (o.changes || []).map(function (c) { return '<div>&bull; ' + esc(c) + '</div>'; }).join('') + '<div class="btn-row"><button class="btn sm" onclick="keepVariation(\'' + id + '\',' + i + ',\'diet_swap\',\'' + pid + '\')">Keep as ' + esc(p.person_name) + '\'s version</button></div></div>'; }).join('') + '<p class="note">Suggestions only. Confirm anything medical with their care team.</p><div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
  }).catch(function (e) { toast(e.message); });
}
function keepVariation(id, i, kind, pid) {
  var o = S['opt' + i];
  DB.put('recipe_variations', { recipe_id: id, title: o.title, kind: kind, body: o, for_profile_id: pid, created_by: 'claude' }).then(function () { closeSheet(); toast('Saved'); return loadAll(); }).then(function () { showScreen('recipe', id); });
}
function recipePayload(id) {
  var r = State.recipes.find(function (x) { return x.id === id; });
  return { title: r.title, servings: r.servings, cuisine: r.cuisine, steps: r.steps, ingredients: (S.linesByRecipe[id] || []).map(function (l) { return { qty: l.qty, unit: l.unit, name: (S.ingById[l.ingredient_id] || {}).name, prep: l.prep_note, optional: l.optional }; }), nutrition: S.recipeInfo[id].nut.perServing };
}
