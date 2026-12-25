/* Today: one screen that pulls the day together (what needs attention, meds now, fluid so far,
 * vitals, what's coming up, meal thoughts), plus the Medicines screen and the How-to guide.
 * Flags only repeat what the family or the care team set; the app never makes up advice. */

function todayPid(arg) {
  if (arg && arg.pid !== undefined) return arg.pid;
  if (State.activeProfile) return State.activeProfile;
  var cared = State.profiles.find(function (p) { return p.care_settings && Object.keys(p.care_settings).length; });
  return (cared || State.profiles[0] || {}).id || null;
}
// Hours into the current care day, so 1 am after a 6 am day start reads as 25.
function careHourNow() { var h = new Date().getHours() + new Date().getMinutes() / 60; return h < dayStart() ? h + 24 : h; }
function pidArg(pid) { return pid ? '\'' + pid + '\'' : 'null'; }
function medsOf(pid) { return recordsOf(pid, ['medication']); }
function dosesOf(pid) { return recordsOf(pid, ['dose']); }
function slotName(slot) { var s = MED_SLOTS.find(function (x) { return x[0] === slot; }); return s ? s[1] : slot; }
function helpLink(topic, text) { return '<button class="linkish" onclick="showScreen(\'help\',{topic:\'' + topic + '\'})">' + (text || 'How?') + '</button>'; }

function renderHome(arg) {
  var pid = todayPid(arg), day = careToday(), prof = State.profiles.find(function (p) { return p.id === pid; });
  // One person: the line under the date already names them, so no switcher row.
  var html = State.profiles.length > 1 || !prof ? profileSwitcher() : '';
  if (!prof) return html + welcomeCard() + legalFooter();
  var entries = fluidEntriesFor(pid, day), plan = planFor(pid, day);
  // Overdue doses show once, in the Next up panel (it turns into an alert); the red card keeps the other alerts.
  var flags = attentionItems(pid, day, entries, plan).filter(function (f) { return !f.dose; });
  var urgent = flags.filter(function (f) { return f.urgent; }), worth = flags.filter(function (f) { return !f.urgent; });
  var item = function (f) { return '<div class="list-item"><div class="grow">' + f.text + '</div>' + (f.action || '') + '</div>'; };
  html += '<div class="row between today-line"><div class="grow"><h2 class="today-date">' + esc(plainDay(day)) + '</h2><p class="today-sub">Caring for ' + esc(prof.person_name) + '</p></div>' + catchUpLink(pid) + '</div>';
  html += eraseBanner() + gettingStarted(pid);
  // One alarm colour: red only for what crossed a number the care team gave; trends, refills and reminders are amber.
  if (urgent.length) html += '<div class="card attention" role="alert"><h3>' + icon('alert') + ' Needs attention</h3>' + urgent.map(item).join('') + '</div>';
  if (worth.length) html += '<div class="card worth" role="status"><h3>Worth a look</h3>' + worth.map(item).join('') + '</div>';
  html += recBanner() + hlTodayCard(pid);
  html += todayMeds(pid, day, plan);
  html += captureRow(pid);
  html += glanceTiles(pid, day, entries);
  // Below the urgent part, a wide screen shows the rest in two columns (one column on a phone, same order).
  html += '<div class="today-cols">';
  html += todayChecks(pid);
  html += todayExercises(pid);
  html += '<div class="fold-group">' + foldRows(pid, day, prof, entries, urgent.length > 0) + '</div>';
  html += '</div>';
  return html + legalFooter();
}
/* ---------- folded rows (P-028) ----------
 * Below the urgent part each area is one row that shows its key numbers and opens in place. The
 * app remembers which rows a person keeps open; Readings opens by itself when something is past a
 * care-team number. */
function foldOpen(key) { try { return localStorage.getItem('tcm-fold:' + key) === '1'; } catch (e) { return false; } }
function foldSave(el) { try { localStorage.setItem('tcm-fold:' + el.getAttribute('data-fold'), el.open ? '1' : '0'); } catch (e) {} }
// Opens a folded row and brings it into view (the number tiles lead here).
function openFold(key) {
  var el = document.querySelector('[data-fold="' + key + '"]'); if (!el) return;
  el.open = true;
  el.scrollIntoView({ behavior: FX.still() ? 'auto' : 'smooth', block: 'start' });
  el.querySelector('summary').focus({ preventScroll: true });
}
function foldRow(key, ico, title, summary, inner, force) {
  return '<details class="sumrow' + (force ? ' flagged' : '') + '" data-fold="' + key + '"' + (force || foldOpen(key) ? ' open' : '') + ' ontoggle="foldSave(this)">' +
    '<summary><span class="sr-ico">' + icon(ico) + '</span><span class="grow"><b>' + title + '</b><span class="muted">' + summary + '</span></span>' + (force ? '<span class="dot-flag" aria-label="Needs attention"></span>' : '') + icon('chev') + '</summary>' + inner + '</details>';
}
function foldRows(pid, day, prof, entries, urgentNow) {
  var b = Logic.fluidBalance(entries);
  // Fluid in, blood pressure and weight are in the tiles above, so this line says what else is inside.
  var readSum = shortOz(b.outMl) + ' out · all vitals';
  var up = Logic.upcoming(State.records.filter(function (r) { return (r.for_profile_id || null) === (pid || null); }), day, 14, localDay)[0];
  var upSum = up ? esc(up.title) + ', ' + (up.inDays === 0 ? 'today' : up.inDays === 1 ? 'tomorrow' : new Date(up.day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' })) : 'Nothing in the next 2 weeks';
  var ps = patternsFor(pid).filter(function (p) { return p.enough; }), drafts = recordsOf(pid, ['plan']).filter(function (r) { return (r.fields || {}).status === 'draft'; });
  var inSum = drafts.length ? 'A schedule draft is waiting for approval' : ps.length ? plural(ps.length, 'pattern') + ' to look at' : 'Visit summary and patterns';
  var cs = careSettingsOf(pid), limit = +cs.fluid_limit_ml || 0;
  var mealSum = limit ? shortOz(Math.max(0, limit - b.inMl)) + ' fluid left today' : 'Ideas from what is on hand';
  return foldRow('readings', 'drop', 'Readings', readSum, fluidCardFor(pid, entries, day, { today: true }) + todayVitals(pid, day), urgentNow) +
    foldRow('coming', 'calendar', 'Coming up', upSum, todayComing(pid, day)) +
    foldRow('insights', 'chart', 'Insights', inSum, todayInsights(pid)) +
    foldRow('meals', 'meal', 'Meal thoughts', mealSum, todayMeals(pid, prof, entries));
}
/* ---------- key numbers ----------
 * Three numbers a caregiver looks for first. Each says when it was taken; one from an earlier day is
 * greyed and dated, so it can't pass for today's. Red only for a number the care team gave. */
function glanceTiles(pid, day, entries) {
  var cs = careSettingsOf(pid), b = Logic.fluidBalance(entries), limit = +cs.fluid_limit_ml || 0;
  var tile = function (label, value, unit, sub, o) {
    return '<button class="tile-stat' + (o.flag ? ' flagged' : '') + (o.old ? ' old' : '') + '" onclick="openFold(\'readings\')"><span class="k">' + label + '</span><span class="v">' + value + (unit ? ' <small>' + unit + '</small>' : '') + '</span>' +
      (o.pct == null ? '' : '<span class="bar' + (o.flag ? ' over' : '') + '" aria-hidden="true"><span style="width:' + o.pct + '%"></span></span>') + '<span class="s">' + sub + '</span></button>';
  };
  var dated = function (d) { return new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };
  var over = limit && b.inMl > limit, oz = shortOz(b.inMl).split(' ');
  var html = tile('Fluid in', oz[0], oz.slice(1).join(' '), limit ? (over ? 'over ' : 'of ') + shortOz(limit) : 'so far today', { flag: over, pct: limit ? Math.min(100, Math.round(b.inMl / limit * 100)) : null });
  var bp = latestVital(pid, 'blood_pressure'), bpToday = bp && careDayOf(bp.taken_at) === day;
  var bpFlag = bpToday && (Logic.vitalFlags(bp, cs).length > 0 || bp.rhythm === 'afib' || bp.rhythm === 'irregular');
  html += tile('BP', bp ? esc(vitalText(bp)) : '&ndash;', '', bp ? (bpToday ? (bpFlag ? 'check, ' : 'at ') + esc(localTime(bp.taken_at)) : esc(dated(careDayOf(bp.taken_at)))) : 'none yet', { flag: bpFlag, old: !bpToday });
  var w = Logic.weightChange(State.measurements || [], pid, day, dayStart()), last = Logic.standardWeights(State.measurements || [], pid, dayStart())[0];
  var lb = w || last, wFlag = w && Logic.weightFlags(w, cs).length > 0;
  html += tile('Weight', lb ? Math.round(lb.lb * 10) / 10 : '&ndash;', lb ? 'lb' : '', w ? (wFlag ? 'check, ' : '') + (w.sincePrev != null ? (w.sincePrev >= 0 ? '+' : '&minus;') + Math.abs(w.sincePrev).toFixed(1) + ' lb' : 'today') : last ? esc(dated(last.day)) : 'none yet', { flag: wFlag, old: !w });
  return '<div class="tiles">' + html + '</div>';
}
function catchUpLink(pid) { return '<button class="btn sm ghost today-catch" onclick="showScreen(\'handoff\',{pid:' + pidArg(pid) + '})">' + icon('wave') + ' Catch me up</button>'; }
// A square button with its word under the picture (Today's capture row, the Diary's log row).
function capBtn(pic, word, act, hint, main) { return '<button class="cap-btn' + (main ? ' main' : '') + '" onclick="' + act + '"' + (hint ? ' aria-label="' + hint + '" title="' + hint + '"' : '') + '><span class="cap-pic">' + pic + '</span>' + word + '</button>'; }
// Snap a photo is the main way in; voice and the visit scribe sit beside it.
function captureRow(pid) {
  return '<div class="capture writer-only">' + capBtn(icon('camera'), 'Snap it', 'snapIt(' + pidArg(pid) + ')', 'Snap it: take a photo', true) + capBtn(icon('mic'), 'Say it', 'sayIt(' + pidArg(pid) + ')', 'Say it: talk instead of typing') +
    capBtn(icon('note'), 'Scribe', 'scribeIt(' + pidArg(pid) + ')', 'Scribe a visit') + capBtn('<span class="rec-dot" aria-hidden="true"></span>', 'Record', 'recordIt(' + pidArg(pid) + ')', 'Record a conversation') + '</div>';
}

/* ---------- needs attention ---------- */
function catchUpRow(pid) {
  var seen = handoffSeen(), since = seen ? Math.round((Date.now() - new Date(seen)) / 3600000) : null;
  return '<div class="quiet-row"><button class="btn sm ghost" onclick="showScreen(\'handoff\',{pid:' + pidArg(pid) + '})">' + icon('wave') + ' Catch me up</button><button class="btn sm ghost" onclick="showScreen(\'ask\',{pid:' + pidArg(pid) + '})">' + icon('chat') + ' Ask the file</button><span class="muted">' + (seen ? (since < 1 ? 'caught up just now' : 'last caught up ' + (since < 48 ? since + ' h' : Math.round(since / 24) + ' days') + ' ago') : 'what happened while you were away') + '</span></div>';
}
function attentionItems(pid, day, entries, plan) {
  var cs = careSettingsOf(pid), out = [], b = Logic.fluidBalance(entries), limit = +cs.fluid_limit_ml || 0, away = careStay(pid);
  var call = cs.care_phone ? ' <a class="btn sm" href="tel:' + esc(cs.care_phone_e164 || cs.care_phone.replace(/[^\d+]/g, '')) + '">Call</a>' : '';
  if (limit && b.inMl > limit) out.push({ urgent: true, text: 'Fluid in is <b>' + shortOz(b.inMl) + '</b>, over the ' + shortOz(limit) + ' limit' + (cs.fluid_limit_source ? ' (' + esc(cs.fluid_limit_source) + ')' : '') + '.' });
  b.flags.forEach(function (f) { out.push({ urgent: true, text: esc(localTime(f.entry.eaten_at) + ' ' + (OUTPUT_TYPES[f.entry.output_type] || 'output').toLowerCase() + ': ' + f.reasons.join(', ')) + '. Worth a call to the care team if this is new or getting worse.', action: call }); });
  rhythmFlags(pid, day).forEach(function (m) { out.push({ urgent: true, text: 'The monitor showed <b>' + esc(rhythmName(m.rhythm)) + '</b> at ' + esc(localTime(m.taken_at)) + (m.pulse != null ? ' (pulse ' + esc(m.pulse) + ')' : '') + '. Tell the care team, especially if it is new. Chest pain, fainting or trouble breathing: call 911.', action: call }); });
  var w = Logic.weightChange(State.measurements || [], pid, day, dayStart());
  Logic.weightFlags(w, cs).forEach(function (t) { out.push({ urgent: true, text: 'Weight ' + esc(t) + (cs.alert_source ? ' (alert level: ' + esc(cs.alert_source) + ')' : '') + '.', action: call }); });
  todayVitalWarnings(pid, day, cs).forEach(function (x) { out.push({ urgent: true, text: '<b>' + esc(x.what) + '</b> at ' + esc(x.time) + ': ' + esc(x.text) + (cs.vitals_source ? ' (' + esc(cs.vitals_source) + ')' : '') + '.', action: call }); });
  var rise = Logic.weightRising(State.measurements || [], pid, day, dayStart(), 3);
  if (rise) out.push({ text: 'Morning weight has gone up <b>' + rise.mornings + ' mornings in a row</b> (' + (rise.gain >= 0 ? '+' : '') + rise.gain.toFixed(1) + ' lb). Worth mentioning to the care team.', action: call });
  var surplus = Logic.fluidSurplusRun(State.diary || [], pid, day, dayStart(), 3);
  if (surplus) out.push({ text: 'More went in than came out on each of the last <b>' + surplus.days + ' days</b> logged (about ' + shortOz(surplus.extraMl) + ' more in all). Worth mentioning to the care team.' });
  if (!away) supplyWarnings(pid, day).forEach(function (x) { out.push(x); });
  recallWarnings(pid).forEach(function (x) { out.push(x); });
  var weighsDaily = Logic.standardWeights(State.measurements || [], pid, dayStart()).some(function (x) { return x.day >= shiftDay(day, -7); });
  // While she is in care elsewhere, the things only home would do are not missing.
  if (!away && !w && weighsDaily && careHourNow() >= 10) out.push({ text: 'No morning weight yet today.', action: '<button class="btn sm writer-only" onclick="logWeight()">Log weight</button>' });
  if (!away) plan.filter(function (p) { return p.state === 'overdue'; }).forEach(function (p) { out.push({ dose: true, text: '<b>' + esc(p.med.title) + '</b> ' + esc(slotName(p.slot).toLowerCase()) + ' dose not marked yet.', action: '<button class="btn sm writer-only" onclick="giveDose(\'' + p.med.id + '\',\'' + p.slot + '\',' + pidArg(pid) + ')">Given</button>' }); });
  Logic.upcoming(medsOf(pid), day, 3, localDay).forEach(function (u) { out.push({ text: esc(u.title) + ' ' + (u.inDays === 0 ? 'today' : u.inDays === 1 ? 'tomorrow' : 'in ' + u.inDays + ' days') + '.' }); });
  return out;
}

// Today's readings that crossed a number the care team gave.
function todayVitalWarnings(pid, day, cs) {
  return (State.measurements || []).filter(function (m) { return !m.deleted && (m.for_profile_id || null) === (pid || null) && VITALS[m.kind] && careDayOf(m.taken_at) === day; })
    .sort(function (a, b) { return a.taken_at < b.taken_at ? -1 : 1; })
    .reduce(function (acc, m) { Logic.vitalFlags(m, cs).forEach(function (f) { acc.push({ what: VITALS[m.kind][0] + ' ' + vitalText(m), time: localTime(m.taken_at), text: f.text }); }); return acc; }, []);
}
// Medicines whose counted supply runs out within 5 days, unless a refill is due before then.
function supplyWarnings(pid, day) {
  var out = [];
  medsOf(pid).filter(function (m) { return Logic.medActive(m, day); }).forEach(function (m) {
    var s = Logic.supplyLeft(m, dosesOf(pid), day); if (!s || s.days == null || s.days > 5) return;
    var runOut = shiftDay(day, s.days), refill = (m.fields || {}).refill_on;
    if (refill && refill <= runOut) return;
    out.push({ text: '<b>' + esc(m.title) + '</b>: about ' + (s.days === 0 ? 'no days' : plural(s.days, 'day')) + ' left (' + s.left + ' counted ' + esc(dayLabel(s.counted).toLowerCase()) + ', minus doses marked given). Time to ask for a refill?',
      action: '<button class="btn sm ghost writer-only" onclick="editRecord(\'' + m.id + '\')">Update count</button>' });
  });
  return out;
}
function callSignsSheet(pid) {
  var cs = careSettingsOf(pid), signs = String(cs.call_signs || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
  var tel = cs.care_phone ? '<a class="btn" href="tel:' + esc(cs.care_phone_e164 || cs.care_phone.replace(/[^\d+]/g, '')) + '">' + icon('phone') + ' Call the care team</a>' : '';
  openSheet(art('care-team', 'small') + '<h2 style="margin-top:0">When to call</h2>' + (cs.vitals_source ? '<p class="muted">From ' + esc(cs.vitals_source) + '.</p>' : '') +
    '<ul class="call-signs">' + signs.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
    '<p class="note">Chest pain, fainting, trouble breathing or signs of a stroke: call 911.</p>' +
    '<div class="btn-row">' + tel + '<button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}

/* ---------- under care elsewhere ---------- */
// A hospital, rehab or respite stay. While one is open the medicine lists are replaced by a calm
// card, and scheduled doses inside it count as covered by that place (see Logic.stayAt).
function careStays(pid) { return careSettingsOf(pid).care_stays || []; }
function careStay(pid) { return Logic.stayOpen(careStays(pid)); }
function planFor(pid, day) { return Logic.medPlan(medsOf(pid), dosesOf(pid), day, careHourNow(), careStays(pid), dayStart()); }
function localStamp(iso) { return localDay(iso) + 'T' + localTime(iso); }
function plainDay(day) { return new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }); }
function careStartBtn(pid) { return '<button class="linkish writer-only" onclick="careSheet(' + pidArg(pid) + ')">In care elsewhere?</button>'; }
function underCareCard(pid, stay) {
  var prof = State.profiles.find(function (p) { return p.id === pid; }) || {}, name = esc(prof.person_name || 'your person');
  var day = careToday(), dueHome = stay.until && stay.until <= day, a = pidArg(pid);
  return '<div class="next under-care">' + art('under-care', 'small') + '<div class="when"><span>' + icon('heart') + ' Under care</span><span>since ' + esc(dayLabel(careDayOf(stay.from_at)).replace(/^(Today|Yesterday)$/, function (w) { return w.toLowerCase(); })) + '</span></div>' +
    '<div class="what">' + name + ' is being looked after at ' + esc(stay.org) + '</div>' +
    '<p class="quiet">Their team is giving the medicines, so there is nothing to give or mark here. These days are saved as covered, never as missed.</p>' +
    (dueHome ? '<p class="care-ask"><b>Is ' + name + ' home?</b> ' + (stay.until === day ? 'Today was' : esc(plainDay(stay.until)) + ' was') + ' the day you expected.</p>' +
        '<div class="btn-row writer-only"><button class="btn sm" onclick="endCareSheet(' + a + ')">Yes, back home</button><button class="btn sm ghost" onclick="careSheet(' + a + ')">Not yet</button></div>'
      : '<p class="quiet">' + (stay.until ? 'Expected home ' + esc(plainDay(stay.until)) + '. The app will ask that day; nothing switches back on by itself.' : 'No date set for coming home.') + '</p>' +
        '<div class="btn-row writer-only"><button class="btn sm ghost" onclick="endCareSheet(' + a + ')">Back home</button><button class="btn sm ghost" onclick="careSheet(' + a + ')">Change</button></div>') +
    '</div>';
}
// Start a stay, or change the open one (place, when it began, expected day home).
function careSheet(pid) {
  var stay = careStay(pid) || {}, prof = State.profiles.find(function (p) { return p.id === pid; }) || {}, name = esc(prof.person_name || 'your person');
  var past = careStays(pid).map(function (s) { return s.org; }).filter(function (o, i, all) { return o && all.indexOf(o) === i; });
  openSheet('<h2 style="margin-top:0" data-nosnap>' + icon('heart') + ' In care elsewhere</h2>' +
    '<p class="muted">For a hospital, rehab or respite stay. While this is on, ' + name + '&rsquo;s medicine reminders rest and nothing is counted as missed. Everything else keeps working.</p>' +
    '<label for="careOrg">Where</label><input id="careOrg" list="careOrgs" placeholder="St. Mary&rsquo;s Hospital" value="' + esc(stay.org || '') + '"><datalist id="careOrgs">' + past.map(function (o) { return '<option value="' + esc(o) + '">'; }).join('') + '</datalist>' +
    '<label for="careFrom">Since</label><input id="careFrom" type="datetime-local" value="' + localStamp(stay.from_at || new Date().toISOString()) + '">' +
    '<label for="careUntil">Expected home <span class="muted">(optional)</span></label><input id="careUntil" type="date" min="' + careToday() + '" value="' + esc(stay.until && stay.until > careToday() ? stay.until : '') + '">' +
    '<p class="muted">On that day the app asks if ' + name + ' is home. Leave it blank if you do not know yet.</p>' +
    '<div class="btn-row"><button class="btn" onclick="saveCare(' + pidArg(pid) + ')">' + (stay.from_at ? 'Save' : 'Start') + '</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>' +
    (stay.from_at ? '<button class="linkish" onclick="dropCare(' + pidArg(pid) + ')">Started by mistake</button>' : '') + '</div>');
}
function writeStays(pid, fn, msg) {
  return DB.update('diet_profiles', pid, function (p) { var cs = Object.assign({}, p.care_settings || {}); cs.care_stays = fn((cs.care_stays || []).slice()); p.care_settings = cs; return p; })
    .then(function () { closeSheet(); return loadAll(); }).then(function () { refresh(); if (msg) toast(msg); });
}
function saveCare(pid) {
  var org = document.getElementById('careOrg').value.trim(), from = document.getElementById('careFrom').value, until = document.getElementById('careUntil').value || null;
  if (!org) return toast('Type where the care is');
  if (!from || isNaN(new Date(from))) return toast('Pick when it started');
  if (new Date(from) > new Date()) return toast('The start cannot be in the future');
  var fromAt = new Date(from).toISOString();
  writeStays(pid, function (stays) {
    var open = Logic.stayOpen(stays), next = { org: org, from_at: fromAt, to_at: null, until: until };
    if (open) stays[stays.indexOf(open)] = next; else stays.push(next);
    return stays;
  }, 'Under care at ' + org + '. Medicine reminders are resting.');
}
function endCareSheet(pid) {
  var stay = careStay(pid); if (!stay) return;
  openSheet('<h2 style="margin-top:0" data-nosnap>Welcome home</h2><p class="muted">Medicine reminders start again from this time. Doses before it stay recorded as covered by ' + esc(stay.org) + '.</p>' +
    '<label for="careTo">Back home at</label><input id="careTo" type="datetime-local" value="' + localStamp(new Date().toISOString()) + '">' +
    '<p class="note">Bring the discharge papers to the next visit, and check the medicine list against them: doses and medicines often change during a stay.</p>' +
    '<div class="btn-row"><button class="btn" onclick="endCare(' + pidArg(pid) + ')">Back home</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
}
function endCare(pid) {
  var stay = careStay(pid), to = document.getElementById('careTo').value; if (!stay) return closeSheet();
  if (!to || isNaN(new Date(to))) return toast('Pick when the stay ended');
  if (new Date(to) <= new Date(stay.from_at)) return toast('That is before the stay started');
  if (new Date(to) > new Date()) return toast('That time has not come yet');
  var toAt = new Date(to).toISOString();
  writeStays(pid, function (stays) { var open = Logic.stayOpen(stays); if (open) stays[stays.indexOf(open)] = Object.assign({}, open, { to_at: toAt }); return stays; }, 'Welcome home. Medicine reminders are back on.');
}
function dropCare(pid) {
  if (!confirm('Remove this stay? Medicine reminders come back as if it never started.')) return;
  writeStays(pid, function (stays) { var open = Logic.stayOpen(stays); return stays.filter(function (s) { return s !== open; }); }, 'Stay removed');
}

/* ---------- meds now ---------- */
var DOSE_TEXT = { given: '&#10003; given', skipped: 'skipped', refused: 'refused', due: 'due now', overdue: 'overdue', later: 'later', covered: '&hearts; covered' };
// One dose on the Daily meds screen, in Today's pattern (P-020): a round check to mark it given, the state in words,
// a filled check once given (tap to edit), a heart for doses covered by a care stay (nothing to do).
var DOSE_WORD = { skipped: '<span class="badge">Skipped</span> ', refused: '<span class="badge warn">Refused</span> ', covered: '<span class="badge ok">Covered</span> ' };
function doseRow(p, pid) {
  var f = p.med.fields || {}, d = p.dose;
  var amt = d && d.fields.amount && d.fields.amount !== f.dose ? ' · <b>' + esc(d.fields.amount) + '</b>' : '';
  var when = d ? (p.state === 'given' ? 'given ' : '') + esc(localTime(d.occurred_at || d.updated_at)) + amt + (d.edited_by || d.user_id ? ' by ' + esc(whoName(d.edited_by || d.user_id)) : '')
    : p.stay ? 'in care at ' + esc(p.stay.org) : (p.time ? esc(p.time) : '');
  var meta = (DOSE_TAG[p.state] ? DOSE_TAG[p.state] + ' ' : DOSE_WORD[p.state] || '') + [esc(f.dose || ''), +f.per_dose > 1 ? esc(Logic.medGive(f)) : '', f.with_food && f.with_food !== 'Either' ? esc(f.with_food.toLowerCase()) : '', when].filter(Boolean).join(' · ') +
    (d && d.fields.note ? ' · ' + esc(d.fields.note) : '') + (f.label_boxed ? ' · <span class="flag-text">boxed warning</span>' : '');
  var mark = p.state === 'covered' ? '<span class="check covered" aria-hidden="true">' + icon('heart') + '</span>'
    : d ? '<button class="check' + (p.state === 'given' ? '' : ' skip') + ' writer-only" onclick="editDose(\'' + d.id + '\')" aria-label="Edit ' + esc(p.med.title) + ' dose">' + (p.state === 'given' ? icon('tick') : '<span class="dash"></span>') + '</button>'
    : '<button class="check writer-only" onclick="tickDose(this,\'' + p.med.id + '\',\'' + p.slot + '\',' + pidArg(pid) + ')" aria-label="Mark ' + esc(p.med.title) + ' given">' + icon('tick') + '</button>';
  var after = d ? '<button class="linkish writer-only" onclick="undoDose(\'' + d.id + '\')">Undo</button>'
    : p.state === 'covered' ? '' : '<button class="linkish writer-only" onclick="skipDose(\'' + p.med.id + '\',\'' + p.slot + '\',' + pidArg(pid) + ')">Not given</button>';
  return '<div class="dose dose-' + p.state + (p.state === 'given' ? ' done' : '') + '">' + mark +
    '<div class="grow tappable" onclick="aboutMed(\'' + p.med.id + '\')"><div class="name">' + esc(p.med.title) + '</div><div class="meta">' + meta + '</div></div>' + after + '</div>';
}
function todayMeds(pid, day, plan) {
  var meds = medsOf(pid).filter(function (m) { return Logic.medActive(m, day); }), away = careStay(pid);
  if (away) return underCareCard(pid, away);
  plan = plan.filter(function (p) { return p.state !== 'covered'; });
  if (!meds.length) return '<div class="next"><div class="when">Medicines</div><div class="what">None set up yet</div><p class="quiet">Add the medicines in File &rarr; Summary and pick when each is given. ' + helpLink('meds') + '</p><div class="btn-row"><button class="btn sm" onclick="showScreen(\'meds\',{pid:' + pidArg(pid) + '})">Set up</button></div></div>';
  // Show what's due or overdue and the next slot coming; the rest is on the meds screen.
  var open = plan.filter(function (p) { return p.state === 'due' || p.state === 'overdue'; });
  var next = plan.filter(function (p) { return p.state === 'later'; });
  var nextHour = next.length ? next[0].hour : null;
  var show = open.length ? open : next.filter(function (p) { return p.hour === nextHour; });
  var done = plan.filter(function (p) { return p.dose; }).length;
  var count = plan.length ? '<span>' + done + ' of ' + plan.length + ' marked</span>' : '';
  // Late doses turn the panel into the alert: warm red light, a red heading with an icon, red circles. Words, not colour alone.
  var late = open.filter(function (p) { return p.state === 'overdue'; });
  var head = late.length ? '<div class="when"><span class="late">' + icon('alert') + ' Overdue</span>' + count + '</div><div class="what">' + (late.length === 1 ? esc(late[0].med.title) + ' is late' : late.length + ' doses are late') + '</div>'
    : open.length ? '<div class="when"><span>Now</span>' + count + '</div><div class="what">' + (open.length === 1 ? esc(slotName(open[0].slot)) + ' dose' : 'Medicines due') + '</div>'
    : show.length ? '<div class="when"><span>Next up' + (show[0].time ? ' · ' + esc(show[0].time) : '') + '</span>' + count + '</div><div class="what">' + esc(slotName(show[0].slot)) + ' medicines</div>'
    : '<div class="when"><span>Medicines</span>' + count + '</div><div class="what">' + (plan.length ? 'Nothing due right now' : 'No scheduled doses today') + '</div>';
  // Every dose of the day marked: a calm picture of water at sunrise.
  var allDone = plan.length && done === plan.length ? art('all-done', 'small') : '';
  return '<div class="next' + (late.length ? ' urgent" role="alert' : '') + '">' + head + doseBar(plan) + allDone + (show.length ? scrollList(show.map(function (p) { return nextDoseRow(p, pid); }), 5) : '') +
    '<div class="btn-row"><button class="btn sm ghost" onclick="showScreen(\'meds\',{tab:\'all\',pid:' + pidArg(pid) + '})">Medicine list</button>' + careStartBtn(pid) + '</div></div>';
}
// The day's doses as one bar, a piece per dose in the order they come. The count beside the heading says the same in words.
function doseBar(plan) {
  if (plan.length < 2) return '';
  return '<div class="dose-bar" aria-hidden="true">' + plan.map(function (p) { return '<span class="db-' + (p.state === 'refused' ? 'skipped' : p.state) + '"></span>'; }).join('') + '</div>';
}
var DOSE_TAG = { due: '<span class="badge warn">Due now</span>', overdue: '<span class="badge bad">Overdue</span>' };
// One medicine in Next up: tap the circle to mark it given (the tick draws, then the list updates; Undo is in the toast).
function nextDoseRow(p, pid) {
  var f = p.med.fields || {};
  var meta = [f.dose, +f.per_dose > 1 ? Logic.medGive(f) : '', f.with_food && f.with_food !== 'Either' ? f.with_food.toLowerCase() : '', p.state === 'later' && p.time ? p.time : ''].filter(Boolean).map(esc).join(' · ');
  // The whole row marks it given (a 52 px target); the round button stays the accessible control.
  var can = State.role !== 'viewer';
  return '<div class="dose dose-' + p.state + (can ? ' row-tap' : '') + '">' +
    '<button class="check writer-only" onclick="tickDose(this,\'' + p.med.id + '\',\'' + p.slot + '\',' + pidArg(pid) + ')" aria-label="Mark ' + esc(p.med.title) + ' given">' + icon('tick') + '</button>' +
    '<div class="grow tappable" onclick="' + (can ? 'var c=this.parentNode.querySelector(\'.check\');if(c)c.click()' : 'aboutMed(\'' + p.med.id + '\')') + '"><div class="name">' + esc(p.med.title) + '</div><div class="meta">' + (DOSE_TAG[p.state] ? DOSE_TAG[p.state] + ' ' : '') + meta + (f.label_boxed ? ' · <span class="flag-text">boxed warning</span>' : '') + '</div></div>' +
    '<button class="linkish writer-only" onclick="skipDose(\'' + p.med.id + '\',\'' + p.slot + '\',' + pidArg(pid) + ')">Not given</button></div>';
}
function tickDose(btn, medId, slot, pid) {
  if (btn.disabled) return; btn.disabled = true;
  var row = btn.closest('.dose'); if (row) row.classList.add('done');
  var still = FX.still(), panel = btn.closest('.next');
  var b = btn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
  // A benchmark finished (the last open dose in Next up, late or not): the heartbeat stops if it was beating,
  // a green teardrop falls into the circle, then the full win (fx.js): green out, all the way back in, supernova, gold.
  if (panel && !still && !panel.querySelector('.dose:not(.done)')) {
    var p = panel.getBoundingClientRect(), sx = (x - p.left) + 'px', sy = (y - p.top) + 'px';
    if (panel.classList.contains('urgent')) panel.classList.add('resolving');
    var drop = document.createElement('div'); drop.className = 'fx-drop'; drop.style.left = x + 'px'; drop.style.top = y + 'px';
    drop.innerHTML = '<svg viewBox="0 0 22 30" aria-hidden="true"><path d="M11 1C11 1 2 13 2 19.5a9 9 0 0 0 18 0C20 13 11 1 11 1z" fill="currentColor" opacity=".9"/></svg>';
    document.body.appendChild(drop);
    setTimeout(function () {
      drop.remove(); fxBurst(x, y, 1);
      giveDose(medId, slot, pid).then(function () {
        var np = document.querySelector('.next'); if (!np) return;
        np.style.setProperty('--sx', sx); np.style.setProperty('--sy', sy); np.classList.add('settle');
        setTimeout(function () { np.classList.remove('settle'); }, 3300);
      });
    }, 420);
    return;
  }
  fxBurst(x, y, 0.55);
  setTimeout(function () { giveDose(medId, slot, pid); }, still ? 0 : 460);
}
// opts: { at: ISO time given (default now), amount: what was given (default the usual dose) }
function saveDose(medId, slot, pid, status, note, opts) {
  opts = opts || {};
  var med = (State.records || []).find(function (r) { return r.id === medId; }); if (!med) return Promise.resolve();
  var now = opts.at || new Date().toISOString(), day = careDayOf(now), old = Logic.doseFor(dosesOf(pid), medId, day, slot === 'prn' ? '__none' : slot);
  var fields = { med_id: medId, day: day, slot: slot, status: status, note: note || null, amount: status === 'given' ? (opts.amount || (med.fields || {}).dose || null) : null };
  var write = old ? DB.update('records', old.id, function (cur) { if (!cur) return null; cur.fields = fields; cur.occurred_at = now; cur.deleted = false; return cur; })
    : DB.put('records', { kind: 'dose', for_profile_id: pid, title: med.title, occurred_at: now, fields: fields });
  return write.then(function (saved) {
    return loadAll().then(function () { refresh(); if (Sync.enabled()) syncNow(); toast(med.title + ': ' + status, 'Undo', function () { undoDose(saved.id); }); });
  }).catch(function (e) { toast('Could not save: ' + e.message); });
}
function giveDose(medId, slot, pid) { return saveDose(medId, slot, pid, 'given'); }
function skipDose(medId, slot, pid) {
  var med = (State.records || []).find(function (r) { return r.id === medId; }); if (!med) return;
  openSheet('<h2 style="margin-top:0">' + esc(med.title) + ' not given</h2><p class="muted">' + esc(slotName(slot)) + ' dose</p>' +
    '<div class="chips" id="skipWhy"><button type="button" class="chip on" data-v="skipped" onclick="pickChip(\'skipWhy\',this)">Skipped</button><button type="button" class="chip" data-v="refused" onclick="pickChip(\'skipWhy\',this)">Refused</button></div>' +
    '<label for="skipNote">Why (optional)</label><input id="skipNote" placeholder="asleep, doctor said hold it, out of pills...">' +
    '<p class="note">Missed a dose? Check the label or call the pharmacy before giving it late or doubling up.</p>' +
    '<div class="btn-row"><button class="btn" onclick="closeSheet();saveDose(\'' + medId + '\',\'' + slot + '\',' + pidArg(pid) + ',chipValue(\'skipWhy\')||\'skipped\',document.getElementById(\'skipNote\').value.trim())">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
}
// Given at another time, or a different amount (half a tablet, a sliding-scale insulin dose...).
function doseSheet(medId, slot, pid, doseId) {
  var med = (State.records || []).find(function (r) { return r.id === medId; }); if (!med) return;
  var d = doseId ? (State.records || []).find(function (r) { return r.id === doseId; }) : null, f = (d && d.fields) || {};
  var at = d ? (d.occurred_at || d.updated_at) : new Date().toISOString(), status = f.status || 'given';
  openSheet('<h2 style="margin-top:0">' + esc(med.title) + '</h2><p class="muted">' + esc(slot === 'prn' ? 'Only when needed' : slotName(slot) + ' dose') + ((med.fields || {}).dose ? ' · usual dose ' + esc(med.fields.dose) : '') + '</p>' +
    '<div class="chips" id="dsStatus">' + [['given', 'Given'], ['skipped', 'Skipped'], ['refused', 'Refused']].map(function (s) { return '<button type="button" class="chip' + (s[0] === status ? ' on' : '') + '" data-v="' + s[0] + '" onclick="pickChip(\'dsStatus\',this)">' + s[1] + '</button>'; }).join('') + '</div>' +
    '<label for="dsAt">Time given</label><input id="dsAt" type="datetime-local" value="' + localDay(at) + 'T' + localTime(at) + '">' +
    '<label for="dsAmt">Amount given</label><input id="dsAmt" value="' + esc(f.amount || (med.fields || {}).dose || '') + '" placeholder="40 mg, half a tablet, 6 units...">' +
    '<label for="dsNote">Note</label><input id="dsNote" value="' + esc(f.note || '') + '" placeholder="with breakfast, crushed in applesauce...">' +
    '<div class="btn-row"><button class="btn" onclick="saveDoseSheet(\'' + medId + '\',\'' + slot + '\',' + pidArg(pid) + ',' + (d ? '\'' + d.id + '\'' : 'null') + ')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button>' +
    (d ? '<button class="btn ghost" onclick="showHistory(\'records\',\'' + d.id + '\')">History</button>' : '') + '</div>');
}
function editDose(id) { var d = (State.records || []).find(function (r) { return r.id === id; }); if (d) doseSheet(d.fields.med_id, d.fields.slot, d.for_profile_id || null, id); }
function saveDoseSheet(medId, slot, pid, doseId) {
  var when = new Date(document.getElementById('dsAt').value), at = (isNaN(when) ? new Date() : when).toISOString();
  var status = chipValue('dsStatus') || 'given', amount = document.getElementById('dsAmt').value.trim(), note = document.getElementById('dsNote').value.trim() || null;
  closeSheet();
  if (!doseId) return saveDose(medId, slot, pid, status, note, { at: at, amount: amount });
  var med = (State.records || []).find(function (r) { return r.id === medId; }) || {};
  DB.update('records', doseId, function (cur) {
    if (!cur) return null;
    cur.fields = Object.assign({}, cur.fields, { status: status, note: note, amount: status === 'given' ? (amount || (med.fields || {}).dose || null) : null, day: careDayOf(at) });
    cur.occurred_at = at; return cur;
  }).then(loadAll).then(function () { refresh(); if (Sync.enabled()) syncNow(); toast('Saved'); }).catch(function (e) { toast('Could not save: ' + e.message); });
}
// Undo removes the dose mark entirely (it goes to Deleted, so History still shows it).
function undoDose(id) {
  DB.remove('records', id).then(loadAll).then(function () { refresh(); if (Sync.enabled()) syncNow(); toast('Dose mark removed'); });
}
var MED_PROMPTS = [
  'New medicine, or a dose change? Ask the pharmacist to check it against kidney function and the other medicines.',
  'Missed a dose? Check the label or call the pharmacy before giving it late or doubling up.',
  'Bring this list (or the printout) to every visit and the pharmacy.'
];
function aboutMed(id) {
  var m = (State.records || []).find(function (r) { return r.id === id; }); if (!m) return;
  var f = m.fields || {}, sec = function (label, v, cls) { return v ? '<h3>' + label + '</h3><p class="prewrap' + (cls ? ' ' + cls : '') + '">' + esc(v) + '</p>' : ''; };
  openSheet('<h2 style="margin-top:0">' + esc(m.title) + '</h2><p class="muted">' + esc([f.dose, Logic.medGive(f), slotsText(m), f.with_food, f.purpose].filter(Boolean).join(' · ')) + '</p>' +
    sec('From the doctor or pharmacist', f.instructions) +
    sec('Boxed warning', f.label_boxed, 'flag-text') + sec('How to take it', f.label_how) + sec('Side effects to watch for', f.label_side) + sec('Warnings', f.label_warn) + sec('For patients and families', f.label_patients) + sec('Older adults', f.label_older) +
    (f.label_source ? '<p class="muted">Label text from <a href="' + esc(f.label_source) + '" target="_blank" rel="noopener">the FDA</a>' + (f.label_date ? ' (' + esc(f.label_date) + ')' : '') + ', as saved by the family. It may have been edited.</p>' : (f.label_how || f.label_side ? '' : '<p class="muted">No label information saved. Open Edit and tap "Fill from the FDA label".</p>')) +
    '<div class="note">' + MED_PROMPTS.map(esc).join('<br>') + '</div>' +
    '<div class="btn-row"><button class="btn ghost writer-only" onclick="editRecord(\'' + m.id + '\')">Edit</button><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}

/* ---------- Medicines screen ----------
 * Two views of the same list: Today (by time of day, tick when given) and All medicines (one row
 * each, with how many times a day and at which times). */
function medTimes(m) {
  var ss = Logic.medSlots(m), n = ss.filter(function (s) { return s !== 'prn'; }).length, prn = ss.indexOf('prn') >= 0;
  return !ss.length ? '' : (n ? (n === 1 ? 'Once' : n === 2 ? 'Twice' : n + ' times') + ' a day' : '') + (prn ? (n ? ', and when needed' : 'Only when needed') : '');
}
function medClock(m, slot) {
  var h = Logic.slotHour(m, slot), mm = Math.round((h % 1) * 60), hh = Math.floor(h);
  return (hh % 12 || 12) + (mm ? ':' + (mm < 10 ? '0' : '') + mm : '') + (hh < 12 ? 'am' : 'pm');
}
function setMedTab(tab, pid) { S.medTab = tab; showScreen('meds', { pid: pid }); }
// The name has a line of its own (drug names are long and must never break), its times sit under it.
function medTable(active, pid) {
  var slots = MED_SLOTS.filter(function (s) { return s[0] !== 'prn'; });
  return '<div class="card med-card"><table class="med-table"><thead><tr>' + slots.map(function (s) { return '<th scope="col">' + s[1] + '</th>'; }).join('') + '</tr></thead>' +
    active.map(function (m) {
      var f = m.fields || {}, on = Logic.medSlots(m), sched = on.some(function (s) { return s !== 'prn'; });
      var cells = sched ? slots.map(function (s) { return '<td>' + (on.indexOf(s[0]) >= 0 ? '<span class="med-at">' + '<b>' + medClock(m, s[0]) + '</b>' + (f.per_dose ? '<span>give ' + esc(f.per_dose) + '</span>' : '') + '</span>' : '<span class="med-no" aria-label="none">&ndash;</span>') + '</td>'; }).join('')
        : '<td colspan="4" class="med-none">' + (on.length ? 'Only when needed' : '<span class="flag-text">No time set</span> <button class="btn sm ghost writer-only" onclick="editRecord(\'' + m.id + '\')">Set the times</button>') + '</td>';
      var food = f.with_food && f.with_food !== 'Either' ? f.with_food.toLowerCase() : '';
      var line = [f.dose, sched ? medTimes(m) : '', food, f.when].filter(Boolean).join(' · '), more = [f.purpose ? 'For ' + f.purpose : '', f.refill_on ? 'refill ' + f.refill_on : ''].filter(Boolean).join(' · ');
      return '<tbody><tr><th scope="rowgroup" colspan="4"><button class="row-open" onclick="aboutMed(\'' + m.id + '\')"><b>' + esc(m.title) + '</b>' + (line ? '<span class="muted">' + esc(line) + '</span>' : '') + (more ? '<span class="muted">' + esc(more) + '</span>' : '') + '</button></th></tr><tr>' + cells + '</tr></tbody>';
    }).join('') + '</table></div>';
}
function renderMeds(arg) {
  var pid = filePid(arg || {}), day = careToday(), meds = medsOf(pid), doses = dosesOf(pid);
  var plan = planFor(pid, day), away = careStay(pid);
  var active = meds.filter(function (m) { return Logic.medActive(m, day); }).sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); });
  var tab = (arg && arg.tab) || S.medTab || 'today';
  var prn = active.filter(function (m) { return Logic.medSlots(m).indexOf('prn') >= 0; });
  var html = State.profiles.length < 2 ? '' : '<div class="chips">' + State.profiles.map(function (p) { return '<span class="chip' + (p.id === pid ? ' on' : '') + '" onclick="S.filePid=\'' + p.id + '\';showScreen(\'meds\',{pid:\'' + p.id + '\'})">' + esc(p.person_name) + '</span>'; }).join('') + '</div>';
  html += '<div class="row between"><h2>' + (tab === 'all' && active.length ? plural(active.length, 'medicine') : esc(dayLabel(day))) + '</h2>' + addBtn('medication', pid, null, active.length) + '</div>';
  if (!active.length) html += '<p class="muted">No medicines yet. Add each one with its dose and when it is given; the app then lists what is due each day. ' + helpLink('meds') + '</p>';
  if (active.length) html += '<div class="seg" role="tablist">' + [['today', 'Today'], ['all', 'All medicines']].map(function (t) { return '<button role="tab" aria-selected="' + (t[0] === tab) + '" class="seg-btn' + (t[0] === tab ? ' on' : '') + '" onclick="setMedTab(\'' + t[0] + '\',' + pidArg(pid) + ')">' + t[1] + '</button>'; }).join('') + '</div>';
  if (away) html += underCareCard(pid, away);
  // A medicine with no time never shows under a time of day, so it must not vanish without a word.
  var unset = active.filter(function (m) { return !Logic.medSlots(m).length; });
  if (tab === 'all' && active.length) html += medTable(active, pid);
  else {
  if (unset.length) html += '<div class="card worth dose-group"><h3>No time set</h3>' + unset.map(function (m) { return '<div class="list-item"><div class="grow tappable" onclick="aboutMed(\'' + m.id + '\')"><b>' + esc(m.title) + '</b> <span class="muted">' + esc((m.fields || {}).dose || '') + '</span></div><button class="btn sm ghost writer-only" onclick="editRecord(\'' + m.id + '\')">Set the times</button></div>'; }).join('') + '</div>';
  ['morning', 'noon', 'evening', 'bedtime'].forEach(function (slot) {
    var rows = away ? [] : plan.filter(function (p) { return p.slot === slot; });
    if (rows.length) html += '<div class="card dose-group"><h3>' + esc(slotName(slot)) + '</h3>' + rows.map(function (p) { return doseRow(p, pid); }).join('') + '</div>';
  });
  if (prn.length && !away) html += '<div class="card dose-group"><h3>Only when needed</h3>' + prn.map(function (m) {
    var given = Logic.prnDoses(doses, m.id, day);
    return '<div class="list-item"><div class="grow tappable" onclick="aboutMed(\'' + m.id + '\')"><b>' + esc(m.title) + '</b> <span class="muted">' + esc((m.fields || {}).dose || '') + '</span><div class="muted">' + (given.length ? 'Given today: ' + given.map(function (d) { return '<span class="tappable" onclick="event.stopPropagation();editDose(\'' + d.id + '\')">' + esc(localTime(d.occurred_at) + (d.fields.amount ? ' (' + d.fields.amount + ')' : '')) + '</span>'; }).join(', ') : 'Not given today') + '</div></div><button class="btn sm writer-only" onclick="doseSheet(\'' + m.id + '\',\'prn\',' + pidArg(pid) + ')">Gave a dose</button></div>';
  }).join('') + '</div>';
  html += medWeek(pid, meds, doses, day);
  }
  var stopped = meds.filter(function (m) { return !Logic.medActive(m, day); });
  if (stopped.length) html += '<details><summary class="muted">Stopped or not started (' + stopped.length + ')</summary>' + stopped.map(function (m) { return recordCard(m, esc([(m.fields || {}).start ? 'from ' + m.fields.start : '', (m.fields || {}).stop ? 'stopped ' + m.fields.stop : ''].filter(Boolean).join(' · '))); }).join('') + '</details>';
  html += '<div class="card tips"><h3>Good to know</h3><ul>' + MED_PROMPTS.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>';
  var link = function (ico, label, act) { return '<button class="link-row" onclick="' + act + '"><span class="sr-ico">' + icon(ico) + '</span><span class="grow">' + label + '</span>' + icon('chev') + '</button>'; };
  html += '<div class="link-list">' + link('calendar', 'Timing review', 'showScreen(\'timing\',{pid:' + pidArg(pid) + '})') + link('alert', 'Recall check <span class="muted">' + esc(recallSummary(pid)) + '</span>', 'showScreen(\'recalls\',{pid:' + pidArg(pid) + '})') + link('question', 'Pharmacist questions', 'showScreen(\'plans\',{pid:' + pidArg(pid) + '})') + link('doc', 'Print med list and file', 'printExport(' + pidArg(pid) + ')') + '</div>' + (away ? '' : '<p>' + careStartBtn(pid) + '</p>');
  return html;
}
// Seven days, one row per scheduled dose: ✓ given, – skipped/refused, ♥ in care elsewhere, blank not marked.
function medWeek(pid, meds, doses, day) {
  var stays = careStays(pid), anyStay = false;
  var days = []; for (var i = 6; i >= 0; i--) days.push(shiftDay(day, -i));
  var rows = [];
  meds.slice().sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); }).forEach(function (m) { Logic.medSlots(m).filter(function (s) { return s !== 'prn'; }).forEach(function (slot) { if (days.some(function (d) { return Logic.medActive(m, d); })) rows.push({ m: m, slot: slot }); }); });
  if (!rows.length) return '';
  var cell = function (m, slot, d) {
    if (!Logic.medActive(m, d)) return '<td class="muted">·</td>';
    var x = Logic.doseFor(doses, m.id, d, slot), st = x ? null : Logic.stayAt(stays, d, Logic.slotHour(m, slot), dayStart());
    if (st) { anyStay = true; return '<td class="covered" title="in care at ' + esc(st.org) + '">&hearts;</td>'; }
    return '<td' + (x && x.fields.status === 'given' ? ' class="ok"' : '') + ' title="' + esc(x ? x.fields.status : 'not marked') + '">' + (!x ? '' : x.fields.status === 'given' ? '&#10003;' : '&ndash;') + '</td>';
  };
  var body = rows.map(function (r) { return '<tr><td>' + esc(r.m.title) + ' <span class="muted">' + esc(slotName(r.slot).toLowerCase()) + '</span></td>' + days.map(function (d) { return cell(r.m, r.slot, d); }).join('') + '</tr>'; }).join('');
  return '<h2>Last 7 days</h2><div class="card week-card"><div class="table-wrap"><table class="io-table med-week"><tr><th></th>' + days.map(function (d) { return '<th>' + esc(new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'narrow' })) + '</th>'; }).join('') + '</tr>' + body +
    '</table></div><p class="muted">&#10003; given · &ndash; skipped or refused' + (anyStay ? ' · &hearts; in care elsewhere' : '') + ' · blank: not marked</p></div>';
}

/* ---------- vitals ---------- */
var VITALS = { blood_pressure: ['Blood pressure', 'mmHg'], glucose: ['Blood sugar', 'mg/dL'], oxygen: ['Oxygen', '%'], temperature: ['Temperature', '°F'] };
function latestVital(pid, kind) {
  return (State.measurements || []).filter(function (m) { return !m.deleted && m.kind === kind && (m.for_profile_id || null) === (pid || null); })
    .sort(function (a, b) { return a.taken_at < b.taken_at ? 1 : -1; })[0] || null;
}
var RHYTHMS = [['regular', 'Regular'], ['irregular', 'Irregular heartbeat'], ['afib', 'AFib']];
function rhythmName(r) { var x = RHYTHMS.find(function (y) { return y[0] === r; }); return x ? x[1] : ''; }
function vitalText(m) { return m.kind === 'blood_pressure' ? m.value + '/' + (m.value2 == null ? '?' : m.value2) : String(m.value); }
function pulseText(m) { return [m.pulse != null ? 'pulse ' + m.pulse : '', m.rhythm && m.rhythm !== 'regular' ? rhythmName(m.rhythm) : ''].filter(Boolean).join(' · '); }
// Today's readings where the monitor showed AFib or an irregular heartbeat.
function rhythmFlags(pid, day) {
  return (State.measurements || []).filter(function (m) { return !m.deleted && (m.for_profile_id || null) === (pid || null) && (m.rhythm === 'afib' || m.rhythm === 'irregular') && careDayOf(m.taken_at) === day; })
    .sort(function (a, b) { return a.taken_at < b.taken_at ? -1 : 1; });
}
function todayVitals(pid, day) {
  var w = Logic.weightChange(State.measurements || [], pid, day, dayStart());
  var lastW = Logic.standardWeights(State.measurements || [], pid, dayStart())[0];
  var cs = careSettingsOf(pid);
  var tile = function (label, val, sub, flag) { return '<div class="vital' + (flag ? ' flagged' : '') + '"><span class="muted">' + label + '</span><b>' + val + '</b>' + (sub ? '<span class="muted">' + sub + '</span>' : '') + '</div>'; };
  var tiles = [tile('Morning weight', w ? (Math.round(w.lb * 10) / 10) + ' lb' : 'Not yet', w ? (w.sincePrev != null ? (w.sincePrev >= 0 ? '+' : '') + w.sincePrev.toFixed(1) + ' lb' : '') : lastW ? 'last ' + (Math.round(lastW.lb * 10) / 10) + ' lb, ' + esc(dayLabel(lastW.day).toLowerCase()) : '')];
  Object.keys(VITALS).forEach(function (k) {
    var m = latestVital(pid, k); if (!m) return;
    var age = careDayOf(m.taken_at) === day ? localTime(m.taken_at) : esc(localDay(m.taken_at));
    var pt = pulseText(m);
    var over = Logic.vitalFlags(m, cs).length > 0;
    tiles.push(tile(VITALS[k][0], esc(vitalText(m)) + ' <small>' + esc(m.unit || VITALS[k][1]) + '</small>', age + (pt ? '<br><span class="' + (m.rhythm === 'afib' || m.rhythm === 'irregular' ? 'flag-text' : '') + '">' + esc(pt) + '</span>' : '') + (over ? '<br><span class="flag-text">past a care-team number</span>' : ''), over));
  });
  return '<div class="card"><h3>Vitals</h3><div class="vitals">' + tiles.join('') + '</div>' +
    '<div class="btn-row writer-only"><button class="btn sm" onclick="' + (w ? 'logVital(' + pidArg(pid) + ')' : 'logWeight()') + '">' + (w ? 'Log a reading' : 'Log morning weight') + '</button></div>' +
    '<p class="more-links">' + [w ? '<button class="linkish writer-only" onclick="logWeight()">Weight</button>' : '<button class="linkish writer-only" onclick="logVital(' + pidArg(pid) + ')">BP, sugar, oxygen</button>',
      cuffSupported() ? '<button class="linkish writer-only" onclick="connectCuff(' + pidArg(pid) + ')">From the cuff</button>' : '',
      cs.call_signs ? '<button class="linkish" onclick="callSignsSheet(' + pidArg(pid) + ')">When to call</button>' : ''].filter(Boolean).join(' · ') + '</p></div>';
}
function logVital(pid, kind) {
  kind = kind || 'blood_pressure';
  var now = new Date().toISOString();
  openSheet('<h2 style="margin-top:0">Log a reading</h2>' +
    '<div class="btn-row"><button type="button" class="btn sm ghost" onclick="snapIt(' + pidArg(pid) + ',\'vitals\')">' + icon('camera') + ' Snap the screen</button>' + (kind === 'blood_pressure' && cuffSupported() ? '<button type="button" class="btn sm ghost" onclick="connectCuff(' + pidArg(pid) + ')">' + icon('signal') + ' From the cuff (Bluetooth)</button>' : '') + '</div>' +
    '<label for="vKind">What</label><select id="vKind" onchange="logVital(' + pidArg(pid) + ',this.value)">' + Object.keys(VITALS).map(function (k) { return '<option value="' + k + '"' + (k === kind ? ' selected' : '') + '>' + VITALS[k][0] + '</option>'; }).join('') + '</select>' +
    (kind === 'blood_pressure' ? '<div class="row"><div class="grow"><label for="vVal">Top number</label><input id="vVal" type="number" inputmode="numeric"></div><div class="grow"><label for="vVal2">Bottom number</label><input id="vVal2" type="number" inputmode="numeric"></div></div>'
      : '<label for="vVal">' + VITALS[kind][0] + ' (' + VITALS[kind][1] + ')</label><input id="vVal" type="number" step="any" inputmode="decimal">') +
    (kind === 'blood_pressure' || kind === 'oxygen' ? '<label for="vPulse">Pulse (beats a minute)</label><input id="vPulse" type="number" inputmode="numeric">' +
      '<label>Heart rhythm, if the monitor shows it</label><div class="chips" id="vRhythm">' + RHYTHMS.map(function (r) { return '<button type="button" class="chip" data-v="' + r[0] + '" onclick="pickChip(\'vRhythm\',this,true)">' + r[1] + '</button>'; }).join('') + '</div>' +
      '<p class="muted">Many home cuffs show a heart symbol with waves, "IHB" or "AFib" when the beat was uneven. Tap what the screen showed; leave blank if it shows nothing.</p>' : '') +
    '<label for="vWhen">When</label><input id="vWhen" type="datetime-local" value="' + localDay(now) + 'T' + localTime(now) + '">' +
    '<label for="vNote">Note</label><input id="vNote" placeholder="before breakfast, left arm, after a nap...">' +
    '<div class="btn-row"><button class="btn" onclick="saveVital(' + pidArg(pid) + ',\'' + kind + '\')">Save</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>');
  setTimeout(function () { var el = document.getElementById('vVal'); if (el) el.focus(); }, 50);
}
function saveVital(pid, kind) {
  var v = document.getElementById('vVal').value, v2 = document.getElementById('vVal2'), pu = document.getElementById('vPulse');
  if (v === '') return toast('Type the reading first');
  var when = new Date(document.getElementById('vWhen').value);
  DB.put('measurements', { kind: kind, value: +v, value2: v2 && v2.value !== '' ? +v2.value : null, unit: VITALS[kind][1], taken_at: (isNaN(when) ? new Date() : when).toISOString(), standard: false, note: document.getElementById('vNote').value.trim() || null, for_profile_id: pid,
    pulse: pu && pu.value !== '' ? +pu.value : null, rhythm: document.getElementById('vRhythm') ? chipValue('vRhythm') : null })
    .then(function () { closeSheet(); toast('Saved'); return loadAll(); }).then(function () { refresh(); if (Sync.enabled()) syncNow(); })
    .catch(function (e) { toast('Could not save: ' + e.message); });
}

/* ---------- coming up ---------- */
var COMING_ICON = { visit: icon('calendar'), event: icon('star'), refill: icon('pill') };
function todayComing(pid, day) {
  var list = Logic.upcoming(State.records.filter(function (r) { return (r.for_profile_id || null) === (pid || null); }), day, 14, localDay);
  var when = function (u) { return u.inDays === 0 ? 'Today' : u.inDays === 1 ? 'Tomorrow' : new Date(u.day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }); };
  return '<div class="card"><div class="row between"><h3>Coming up</h3><button class="btn sm ghost writer-only" onclick="editRecord(null,\'event\',' + pidArg(pid) + ')">+ Important day</button></div>' +
    (list.length ? list.map(function (u) {
      return '<div class="list-item tappable" onclick="' + (u.kind === 'refill' ? 'aboutMed' : 'editRecord') + '(\'' + u.id + '\')"><span>' + COMING_ICON[u.kind] + '</span><div class="grow"><b>' + esc(when(u)) + '</b>' + (u.when ? ' ' + esc(localTime(u.when)) : '') + ' · ' + esc(u.title) + '</div>' + (u.inDays > 1 ? '<span class="muted">' + u.inDays + ' days</span>' : '') + '</div>';
    }).join('') : '<p class="muted">Nothing in the next 2 weeks. Visits go in File &rarr; Visits; lab draws, refills and birthdays go here as important days.</p>') + '</div>';
}

/* ---------- meal thoughts ---------- */
function mealIdeas(pid) {
  var rank = { ok: 0, warn: 1, bad: 2 };
  return State.recipes.map(function (r) {
    var info = S.recipeInfo[r.id], fit = pid && info.fits[pid] ? info.fits[pid] : { level: 'ok', reasons: [] };
    return { r: r, info: info, fit: fit, na: info.nut.perServing.sodium_mg == null ? 1e9 : info.nut.perServing.sodium_mg };
  }).filter(function (x) { return x.info.cov.total > 0 && x.info.cov.pct >= 80 && x.fit.level !== 'bad'; })
    .sort(function (a, b) { return rank[a.fit.level] - rank[b.fit.level] || b.info.cov.pct - a.info.cov.pct || a.na - b.na; }).slice(0, 3);
}
function fluidLeftMl(pid, entries) { var limit = +careSettingsOf(pid).fluid_limit_ml || 0; return limit ? limit - Logic.fluidBalance(entries).inMl : null; }
function todayMeals(pid, prof, entries) {
  var ideas = mealIdeas(pid), left = fluidLeftMl(pid, entries);
  return '<div class="card"><div class="row between"><h3>' + icon('meal') + ' Meal thoughts</h3><button class="btn sm ghost" onclick="showScreen(\'kitchen\',{tab:\'ideas\'})">Kitchen</button></div>' +
    (left != null ? '<div class="muted">Fluid left today: <b>' + (left > 0 ? shortOz(left) : 'none, at the limit') + '</b></div>' : '') +
    (ideas.length ? ideas.map(function (x) {
      var fl = Logic.suggestFluidMl(x.r.title), n = x.info.nut.perServing;
      return '<div class="list-item tappable" onclick="showScreen(\'recipe\',\'' + x.r.id + '\')"><div class="grow"><b>' + esc(x.r.title) + '</b><div class="muted">' + [n.sodium_mg != null ? Math.round(n.sodium_mg) + ' mg sodium' : '', n.kcal ? '~' + n.kcal + ' kcal' : '', x.info.cov.pct < 100 ? 'missing ' + (x.info.cov.total - x.info.cov.have) : 'all on hand', fl ? '+' + shortOz(fl) + ' fluid' : '', x.fit.level === 'warn' ? 'check: ' + x.fit.reasons[0] : ''].filter(Boolean).map(esc).join(' · ') + '</div></div></div>';
    }).join('') : '<p class="muted">No recipe fits with what is on hand yet. Add recipes and pantry items in Kitchen.</p>') +
    '<div id="aiIdeas"></div>' +
    (Sync.enabled() ? '<div class="btn-row"><button class="btn sm ghost" onclick="moreMealIdeas(' + pidArg(pid) + ')">More ideas (AI)</button></div>' : '') + '</div>';
}
function moreMealIdeas(pid) {
  var box = document.getElementById('aiIdeas'), prof = State.profiles.find(function (p) { return p.id === pid; }) || {};
  var day = careToday(), entries = fluidEntriesFor(pid, day), left = fluidLeftMl(pid, entries), h = new Date().getHours();
  box.innerHTML = '<p class="muted">Thinking...</p>';
  Sync.brain('meal_ideas', {
    meal: h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 20 ? 'dinner' : 'a light snack',
    profile: { name: prof.person_name, rules: (S.rulesByProfile[pid] || []).map(describeRule), targets: prof.daily_targets || {} },
    fluid_left_oz: left == null ? null : Math.round(Logic.fromMl(left, 'oz')),
    today: entries.filter(function (e) { return e.entry_kind !== 'output'; }).map(function (e) { return e.free_text || ((State.recipes.find(function (r) { return r.id === e.recipe_id; }) || {}).title) || ''; }),
    pantry: State.pantry.map(function (p) { return (S.ingById[p.ingredient_id] || {}).name; }).filter(Boolean)
  }).then(function (d) {
    box.innerHTML = (d.ideas || []).map(function (i) { return '<div class="list-item"><div class="grow"><b>' + esc(i.name) + '</b><div class="muted">' + esc([i.why, i.sodium_mg != null ? '~' + i.sodium_mg + ' mg sodium' : '', i.fluid_oz ? '~' + i.fluid_oz + ' oz fluid' : ''].filter(Boolean).join(' · ')) + '</div></div></div>'; }).join('') +
      '<p class="muted">AI ideas to check against the diet plan. ' + esc(d.caveat || '') + '</p>' + aiWrongLink('meal_ideas');
  }).catch(function (e) { box.innerHTML = '<p class="muted">Could not get ideas: ' + esc(e.message) + '</p>'; });
}

/* ---------- How-to guide ---------- */
var HELP = [
  ['start', 'Getting started', ['Settings &rarr; Diet profiles: add the person you care for. Add the limits from the care team (fluid limit, weight alert) under Edit.', 'Settings &rarr; Family: invite family. You approve each person and pick what they can do.', 'Today is the home page: it shows what needs attention, meds, fluid, vitals, what is coming up, and meal ideas.']],
  ['drink', 'Log a drink', ['Tap <b>Add</b>, then <b>Log a drink</b>. Pick the amount (oz, mL, cups) and save.', 'Soup, Jell-O, ice cream and ice chips count as fluid too: when you log them as food, fill in the fluid box (the app suggests an amount).']],
  ['output', 'Log urine with the hat', ['Diary &rarr; <b>Output</b>. Read the number on the hat at eye level, pick the colour, tick clots if you see any, and save.', 'Logged it as a drink by mistake? Open the entry and tap <b>This was output, not a drink</b>.', 'Pink, red, cola-coloured urine or clots show in <b>Needs attention</b>.']],
  ['weight', 'Morning weight', ['Every morning: after peeing, before eating or drinking, same scale, similar clothes.', 'Today &rarr; Vitals &rarr; <b>Log weight</b>, keep the "Morning" box ticked. Only morning weights are compared day to day.']],
  ['meds', 'Give and record meds', ['First, add each medicine: File &rarr; Summary &rarr; <b>+ Medicine</b>. Type the dose, tap when it is given (morning, midday, evening, bedtime, or only when needed), and save.', 'When you save, the app checks a few things: a time of day is picked, the times match the words ("twice a day" with only morning picked gets a one-tap fix), "2 tablets" at two times of day means two each time or two in total, and the medicine is not already saved under another name. You can always tap <b>Save it as it is</b>.', 'Tap <b>Fill from the FDA label</b> to copy the official label (how to take it, side effects). Change any of it to what the doctor or pharmacist said; your words are what the app shows.', 'Each day, Today &rarr; Meds shows what is due. Tap <b>Given</b> once it is taken, or <b>Not given</b> with a reason. Everyone in the family sees who gave it and when.', 'In hospital, rehab or respite? Tap <b>In care elsewhere?</b> under the medicines and type where. Reminders rest and nothing shows as missed while their team gives the medicines; those days are saved as covered. Tap <b>Back home</b> when the stay ends.', 'Given at a different time, or a different amount (half a tablet, a sliding-scale dose)? Tap <b>Edit</b> on that row and change the time or amount. For "only when needed" medicines, <b>Gave a dose</b> asks for both.', 'If a medicine is taken at a set time, open the medicine, tap <b>Edit</b>, and type the time under each slot. It then shows as due an hour before and overdue two hours after.', 'Marked the wrong one? Tap <b>Undo</b> on that row.']],
  ['vitals', 'Blood pressure, pulse and AFib', ['Today &rarr; Vitals &rarr; <b>Log BP, sugar, oxygen...</b>. Type the top and bottom numbers and the pulse.', 'If the cuff shows a heart symbol with waves, "IHB" or "AFib", tap <b>Irregular heartbeat</b> or <b>AFib</b> to match what the screen showed. It then shows in <b>Needs attention</b> for the day.', 'The symbol on the cuff is a hint, not a diagnosis. Tell the care team, especially if it is new. Chest pain, fainting or trouble breathing: call 911.']],
  ['colors', 'What the colours mean', ['<b>Amber/red card</b> on Today: something to look at now, like a dose not marked or a weight gain over the alert level the care team set.', 'The app only flags limits the family or care team typed in. It does not give medical advice. When in doubt, call the care team.']],
  ['visit', 'After a visit', ['File &rarr; Visits &rarr; <b>+ Visit</b>: who, when, what they said, what changed, medicines changed, next appointment.', 'Save, then photograph the After Visit Summary (photos or PDFs attach under the visit).', 'Medicines changed? Update them in File &rarr; Summary the same day.']],
  ['days', 'Important days', ['Today &rarr; Coming up &rarr; <b>+ Important day</b> for lab draws, refills, birthdays. Pick "Every year" or "Every month" for repeats.', 'Refill dates typed on a medicine show up here too.']],
  ['family', 'Family and roles', ['<b>Owner</b>: everything, including approving family and deleting for good. <b>Caregiver</b>: log and edit. <b>Viewer</b>: sees everything, changes nothing.', 'New people wait for an owner to approve them in Settings &rarr; Family.']],
  ['undo', 'Undo a mistake', ['Deleting shows <b>Undo</b> for a few seconds. Deleted items also stay in Diary &rarr; Deleted for 30 days.', 'Every entry has <b>History</b>: who changed what, with <b>Restore this version</b>.']],
  ['timing', 'Timing review and pharmacist questions', ['Meds &rarr; <b>Timing review</b> shows when each medicine is really given, what its label says about timing (empty stomach, with food, bedtime, keep apart), and the usual meals and sleep. It lists questions for the pharmacist.', 'Meds &rarr; <b>Pharmacist questions</b> &rarr; <b>Start a question sheet</b> before a visit. It starts with the Timing review questions. <b>Add researched questions</b> searches current trusted sources for more questions worth asking, each with why and links. <b>Add my own question</b> for anything else. The app only asks; the pharmacist or doctor decides.', '<b>Print for the visit</b> gives them the medicine list and the questions with space for answers.', 'After the visit, type who answered and what they said, then <b>Save answers</b>. If they said to change a time, tap <b>They said to change the time</b>, pick the medicine, dose and new time, and an owner taps <b>Update the medicine</b>. The note on the medicine says who said so; History keeps the old time.']],
  ['patterns', 'Patterns and current guidance', ['Today &rarr; Insights and <b>Patterns</b> compare the logs saved here: BP after late evening doses, weight after salty days, urine out vs fluid in, BP and sugar by time of day, AFib readings.', 'A pattern only shows a number once there are enough days on both sides. It is a reason to ask, not proof.', '<b>Ask about current guidance</b> searches FDA, NIH, kidney, diabetes and heart sources and answers with links and dates. <b>Save to the file</b> keeps the answer under Updates.']],
  ['cuff', 'Readings from the BP cuff', ['<b>Bluetooth</b> (Chrome on Android): Today &rarr; Vitals &rarr; <b>Get readings from cuff</b>. Turn the cuff off; the first time, hold its Bluetooth button until <b>P</b> flashes, later press until <b>O</b> flashes. Tap <b>Search</b> and pick the cuff. Pick the user number (1 or 2) on the cuff.', 'The app shows the new readings (top, bottom, pulse, irregular heartbeat) and skips ones already saved. Untick any that are not hers, then <b>Save checked readings</b>.', 'Any phone: <b>Snap it</b> on Today, or <b>Log BP...</b> &rarr; <b>Snap the screen</b>. The AI reads the numbers and the heart symbol into the form; check them and Save.', 'Won\'t connect? Open <b>Connection log</b>, tap <b>Copy log</b>, and send it to whoever set up the app.']],
  ['privacy', 'Privacy and terms (draft)', ['Your family&rsquo;s records are private to your family. Only people you invite can see them, and each family is kept separate from every other.', 'Nothing is sold or shared for advertising, and there are no ad or tracking scripts in the app. AI features send what you give them to our AI service (Anthropic) to fill in forms and answer questions; it is not used to train AI.', 'Read the drafts (being reviewed by a lawyer): ' + legalLinks() + '.', 'This app keeps records; it does not give medical advice. You must be 18 or older to use it.']],
  ['log', 'The + button: log anything', ['The big <b>+</b> at the bottom opens <b>Log something</b> from any screen: Snap it, Say it, a drink, output, blood pressure, weight, medicines, a meal, an exercise, visit notes, a note for the family, or a paper.', 'Recipes, receipts, groceries, barcodes and links are in <b>Kitchen &rarr; + Add</b>.']],
  ['therapy', 'Therapy exercises', ['Snap the therapy sheet (or add exercises in File &rarr; Therapy). Active exercises show on Today with how many times a day.', 'Tap <b>Make a schedule</b> on the Exercises card (or File &rarr; Therapy &rarr; Workout schedule) and tick Morning, Midday, Evening or Bedtime for each exercise, and the days they are done. Exercises at the same time become one workout.', 'Today then shows one line per workout (&ldquo;Morning workout &middot; 9 exercises &middot; 3 done&rdquo;). Tap <b>&#9654; Start</b> to go through it one exercise at a time with big <b>Done</b> and <b>Skip</b> buttons; Stop for now and Continue later.', 'Mark an exercise &ldquo;No longer doing&rdquo; in File &rarr; Therapy to take it off Today. Stop and call the therapist if there is pain, dizziness or shortness of breath.']],
  ['ask', 'Ask the file', ['Tap <b>' + icon('chat') + ' Ask the file</b> on Today or in File and ask in plain words: <i>&ldquo;When did we change the furosemide?&rdquo;</i> <i>&ldquo;What is the home health number?&rdquo;</i> <i>&ldquo;What did the nurse say last time?&rdquo;</i> <i>&ldquo;Were any medicines refused this week?&rdquo;</i>', 'It answers only from what is saved in the app and lists the entries it used; tap one to open it. If the answer is not in the file, it says so instead of guessing.', 'It does not give medical advice. Questions like &ldquo;should we&rdquo; get what the file says plus questions to ask the care team. The person&rsquo;s name and the family&rsquo;s names are not sent; care team names are.']],
  ['say', 'Say it: log by voice', ['Tap <b>' + icon('mic') + ' Say it</b> at the top of Today and talk, the way you would tell family: <i>&ldquo;Drank 8 ounces of water,&rdquo;</i> <i>&ldquo;gave the morning pills,&rdquo;</i> <i>&ldquo;BP 142 over 80, pulse 70,&rdquo;</i> <i>&ldquo;urine 300, dark yellow,&rdquo;</i> <i>&ldquo;ate half a sandwich at noon.&rdquo;</i> Several things at once is fine.', 'It shows each entry as a sentence to tick. Nothing saves until you tap <b>Save ticked</b>. Anything unclear (how much, which medicine) starts unticked with the reason; fix the words and tap Make entries again.', 'No microphone button? Tap the microphone on your keyboard, or just type.']],
  ['highlights', 'Highlights from notes', ['When someone saves a long update or visit note, the AI pulls out a headline and the important parts: <b>Plan</b>, <b>Medicine</b>, <b>Numbers</b>, <b>Still open</b> (questions that were not answered) and <b>Next</b>.', 'The rest of the family sees them on Today under <b>New in the file</b>, in Catch me up and in File &rarr; Updates. <b>Read the whole note</b> always shows it exactly as written.', '<b>Update the file?</b> lists things the note mentions that have their own place (a new medicine, a stay in rehab or hospital, a lab number, an appointment). <b>Open the form</b> fills in the usual form for you to check and save; nothing changes on its own.', 'The person&rsquo;s name and the family&rsquo;s names are left out of what the AI sees. Turn it off for your own notes in Settings &rarr; Highlights from notes.']],
  ['handoff', 'Catch me up (shift handoff)', ['Tap <b>Catch me up</b> on Today when you start your turn. It shows everything logged since you last caught up: medicines given, skipped or refused, drinks in and output, readings, visits and what was said, updates, what is still to do, and anything to double-check, each with who logged it.', 'Pick <b>8 hours</b>, <b>1 day</b> or <b>3 days</b> to look further back. Tap <b>Got it</b> when you have read it; next time starts from then (each phone keeps its own).', '<b>Say it in a few lines</b> asks the AI for a short plain-language handoff from the same entries. It adds nothing that was not logged and never sees anyone&rsquo;s name; the list below it is the record.']],
  ['scribe', 'Scribe: notes from a visit', ['Tap <b>' + icon('mic') + ' Scribe</b> on Today (or in File &rarr; Visits) when a nurse, doctor or therapist visits.', '<b>Tell it yourself:</b> type what happened, or tap the microphone on your keyboard and talk. Rough notes are fine.', 'Use <b>Anything to focus on</b> to steer it (&ldquo;focus on the swelling, skip the insurance talk&rdquo;). While it listens you can also talk to it directly: &ldquo;Scribe, note that lunch was skipped&rdquo; or &ldquo;remind me to call the pharmacy&rdquo; become notes and to-dos, not things the nurse said.', 'Ask the nurse to say numbers and medicine names out loud and clearly; speech-to-text mishears drug names, and the scribe lists anything it is unsure of.', '<b>Or let it listen:</b> tap <b>Listen to the visit</b> and set the phone face up near whoever is talking, with the app open. It writes down the words as it hears them; no sound is kept. Ask the nurse or doctor first: some states require everyone&rsquo;s OK to record. The phone&rsquo;s own speech service (Apple or Google) turns the sound into words.', 'Tap <b>Pull out the important parts</b>: it fills in the Visit form (what they said, what changed, medicine changes, tests, next appointment, questions) and lists to-dos and anything that may have been misheard. Check it, then Save. The full notes are kept with the visit.', 'Your notes are saved on the phone as you go, so closing the window by accident loses nothing. Tap Scribe again to carry on.']],
  ['notes', 'Notes that fill in the file', ['When you save a visit (typed or from the scribe), post an update, save the family notes or log by voice with Say it, the app looks at the words for three things: <b>lab numbers</b> ("hemoglobin 8, GFR 11"), a <b>medicine that was started</b> ("added antibiotic"), and a <b>hospital admission</b>.', 'If it finds any, one sheet offers to save the labs, open the medicine form with the name filled in, or start an <b>In care elsewhere</b> stay. Nothing is saved from a note unless you tap it; <b>Not now</b> leaves the file as it was.', 'It only matches plain patterns, so check each number against the report, and put the exact medicine name and dose from the bottle.', 'In File &rarr; Summary, <b>Allergies</b> asks once: tap <b>No known allergies</b> or add one, so the printout never just says "none recorded".']],
  ['medcheck', 'Compare medicines', ['File &rarr; Summary &rarr; <b>Compare sources</b> lines up what each source says about each medicine: the medicine list, discharge papers, each bottle, and what was typed in.', 'Listed first: <b>strengths that do not match</b>, <b>possible duplicates</b> (the brand and generic saved as two medicines), medicines on a bottle but not on any list, and anything flagged.', 'Tap <b>Print for the pharmacist</b> for one page with every CHECK item and the questions to ask. Fix things in each medicine (Open), and they drop off the list.', 'Two entries that are really one medicine, and the app did not mark them? Tap <b>Same as another?</b> on one, pick the other, and merge. Doses, photos and sources move across; the extra entry stays in Deleted for 30 days. When the app had missed the pair, a short note with the two names goes to the app maker so it can learn to catch them (you can untick that).', 'This only compares what is saved; it does not give medical advice. Never change a dose without asking the doctor or pharmacist.']],
  ['recalls', 'Recall check', ['Medicines &rarr; <b>Recall check</b> compares each medicine with the FDA&rsquo;s public recall list every few days. If one could match, it also shows on Today.', 'A recall usually covers only some batches. Compare the maker and lot number on the bottle, or ask the pharmacy to look it up. Do not stop a medicine because of a recall alone.', 'Tap <b>Not our bottle</b> or <b>Pharmacy is handling it</b> and it leaves Today for the whole family. New recalls show again.', 'Vitamins and supplements are not covered.']],
  ['snap', 'Snap it: read anything from a photo', ['Tap <b>' + icon('camera') + ' Snap it</b> at the top of Today and photograph a cuff, sugar meter, oxygen meter or thermometer screen, the scale, a pill bottle label, a lab report, an appointment card, a care team list or emergency plan, a medicine list, a therapy exercise sheet, or any paper worth keeping (insurance card, discharge papers).', 'A <b>medicine list</b> (even handwritten) becomes a checklist: every name is checked against the FDA list, and anything it is unsure of, or cannot find, starts unticked with the name editable. Nothing is added as a medicine until you tick it.', 'One medicine, many sources: if a bottle (or a list line) matches a medicine already saved, by name or by brand and generic (Lasix = furosemide), it is <b>added to that medicine</b> instead of making a second one. You see the saved info and the new one side by side, and every photo (bottle and list) is attached to that medicine.', 'Anything it is not sure of (a hard-to-read name, a number it could not read, a strength that differs between the list and the bottle) is saved with a <b>Please double-check</b> note. These show in <b>To double-check</b> on Today until someone opens them and taps <b>Checked, all good</b>.', 'More than one page? If a paper looks like it continues (Page 1 of 3, cut off) it asks for the next page first, and every result has <b>Add another page</b>. Up to 6 pages are read together.', 'Papers with no folder of their own go in <b>Documents &rarr; Misc</b>, with their own details (member ID, dates, levels) pulled out as boxes you can edit. Therapy exercise sheets fill <b>File &rarr; Therapy</b>.', 'The app works out what it is and fills in the right form: a reading, a weight, a new medicine, lab results (tick the ones to keep), a visit, or care team contacts (tick the ones to add) with the page kept under Documents. Nothing saves until you check it and tap Save.', 'If any number is not clear, it asks for <b>one more photo</b> and says why (glare, cut off, blurry) instead of guessing. Your earlier photo is kept so it can combine them. After three tries you can type it in.', 'Tips: fill the frame, tilt the phone to lose reflections, good light, hold still. New medicine, lab and visit forms also have a <b>From a photo</b> button.', '<b>Every other form</b> (drinks, output, weight, contacts, allergies, settings and more) has <b>' + icon('camera') + ' Fill from a photo</b> at the top: photograph a business card, a discharge paper, a measuring cup, a note from the doctor, and it fills the boxes it can read clearly (outlined in green). Same rule: unclear means it asks for another photo.']],
  ['kitchen', 'Kitchen', ['<b>Ideas</b>: what you can cook now, what is one trip away, what to use up, restock and the shopping list. <b>Recipes</b> and <b>Pantry</b> sit next to it.']]
];
function renderHelp(arg) {
  var topic = arg && arg.topic;
  setTimeout(function () { var el = topic && document.getElementById('help-' + topic); if (el) el.scrollIntoView({ block: 'start' }); }, 30);
  return '<div class="card row between"><div class="grow"><b>Something&rsquo;s wrong?</b><div class="muted">A bug, confusing words, sync trouble, something missing.</div></div><button class="btn sm" onclick="reportStart(\'app\')">Tell us</button></div>' +
    '<p class="muted">Short how-tos for everyone helping. Button names are in <b>bold</b>.</p>' +
    HELP.map(function (h) { return '<details class="card help-card" id="help-' + h[0] + '"' + (!topic || topic === h[0] ? ' open' : '') + '><summary><b>' + h[1] + '</b></summary><ol>' + h[2].map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ol></details>'; }).join('');
}

// The policies (drafts under legal review) live in legal/. Washington's health data law wants
// the Consumer Health Data Privacy Policy linked prominently from the home screen.
function legalLinks() { return '<a href="legal/privacy.html" target="_blank" rel="noopener">Privacy policy</a>, <a href="legal/health-data.html" target="_blank" rel="noopener">Consumer Health Data Privacy Policy</a> and <a href="legal/terms.html" target="_blank" rel="noopener">Terms of use</a>'; }
function legalFooter() { return '<ul class="legal-list"><li><a href="legal/health-data.html" target="_blank" rel="noopener">Consumer Health Data Privacy Policy</a></li><li><a href="legal/privacy.html" target="_blank" rel="noopener">Privacy</a></li><li><a href="legal/terms.html" target="_blank" rel="noopener">Terms (drafts)</a></li></ul>'; }
