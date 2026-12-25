/* Medicine recalls (P-031). Every active medicine is checked by name against the FDA's public
 * recall list every few days, and when it is added or renamed. No AI. The result is kept on this
 * phone (DB.meta 'recalls'); what the family found when they checked a bottle is saved on the
 * medicine (fields.recalls_seen), so everyone sees it and a checked recall does not come back.
 * A recall nearly always covers some batches (lots) only, so the words here are always "check
 * the bottle, ask the pharmacist", never "stop giving it". */

var RECALL_DAYS = 3, RECALL_RETRY_MS = 30 * 60000, RECALL_BATCH = 20;
// The FDA lists these with foods, so finding nothing in the medicine list says nothing about them.
var RECALL_SUPPLEMENT = /\b(vitamins?|multivitamins?|cholecalciferol|ergocalciferol|cyanocobalamin|biotin|fish oils?|omega|probiotics?|melatonin|turmeric|curcumin|glucosamine|coq ?10|ubidecarenone|collagen|herbal|supplement|cranberry|elderberry|zinc|protein powder)\b/i;
var recallStore = {}, recallLoaded = false, recallBusy = null, recallFailedAt = 0;

function recallLoad() {
  if (recallLoaded) return Promise.resolve(recallStore);
  return DB.meta('recalls').then(function (v) { recallLoaded = true; recallStore = v || {}; return recallStore; });
}
function recallName(m) { return [m.title, (m.fields || {}).generic || ''].join('|'); }
// The saved answer for this medicine, unless it was asked under another name.
function recallEntry(m) { var e = recallStore[m.id]; return e && e.q === recallName(m) ? e : null; }
function recallFind(m) {
  var e = recallEntry(m);
  if (!e) return { state: 'unchecked', open: [], maybe: [], seen: [] };
  if (!e.names.length) return { state: 'unknown', at: e.at, open: [], maybe: [], seen: [] };
  var r = Logic.recallsFor(m, e.names, e.list, careToday());
  if (!r.open.length && !r.maybe.length && !r.seen.length && RECALL_SUPPLEMENT.test(m.title + ' ' + e.names.join(' '))) return { state: 'supplement', at: e.at, open: [], maybe: [], seen: [] };
  return { state: 'checked', at: e.at, more: e.more, open: r.open, maybe: r.maybe, seen: r.seen };
}
function recallMeds(pid) { return medsOf(pid).filter(function (m) { return Logic.medActive(m, careToday()); }).sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); }); }

/* ---------- checking ---------- */
function recallAsk(m) {
  return Sync.lookup('drug_recalls', m.title).then(function (d) {
    var gen = (m.fields || {}).generic;
    return d && !d.names.length && gen ? Sync.lookup('drug_recalls', gen) : d;
  }).then(function (d) {
    if (!d || !Array.isArray(d.names)) throw new Error('No answer from the recall list');
    return DB.metaUpdate('recalls', function (all) {
      all = all || {}; all[m.id] = { q: recallName(m), at: new Date().toISOString(), names: d.names, list: d.recalls || [], more: !!d.more };
      return all;
    });
  }).then(function () { return DB.meta('recalls'); }).then(function (v) { recallStore = v || {}; recallLoaded = true; });
}
// One at a time, so a long list does not flood the free FDA service. Stops at the first failure.
function recallRun(meds) {
  if (recallBusy) return recallBusy;
  recallBusy = meds.reduce(function (p, m) { return p.then(function () { return recallAsk(m); }); }, Promise.resolve())
    .then(function () { recallFailedAt = 0; }, function (e) { recallFailedAt = Date.now(); throw e; })
    .finally(function () { recallBusy = null; });
  return recallBusy;
}
function recallDue(m) { var e = recallEntry(m); return !e || Date.now() - new Date(e.at) > RECALL_DAYS * 864e5; }
// After a sync: quietly, only what is due. A failure waits half an hour and leaves the last answer in place.
function recallAutoCheck() {
  if (recallBusy || !Sync.enabled() || State.role === 'pending' || (recallFailedAt && Date.now() - recallFailedAt < RECALL_RETRY_MS)) return;
  recallLoad().then(function () {
    var due = (State.records || []).filter(function (r) { return r.kind === 'medication' && Logic.medActive(r, careToday()) && recallDue(r); }).slice(0, RECALL_BATCH);
    if (!due.length) return;
    return recallRun(due).then(recallRedraw, recallRedraw);
  }).catch(function () { /* the Recall check screen says when it last worked */ });
}
// Only the screens that show recalls, and never under an open sheet or half-typed text.
function recallRedraw() {
  var sheet = document.getElementById('sheet');
  if ((currentScreen === 'home' || currentScreen === 'meds' || currentScreen === 'recalls') && (!sheet || sheet.classList.contains('hidden'))) refresh();
}
function recallCheckNow(pid) {
  if (!Sync.enabled()) return toast('Turn on sync in Settings to check for recalls');
  var box = document.getElementById('recallNow'); if (box) box.innerHTML = workingArt('condense', 'Asking the FDA recall list...');
  (recallBusy ? recallBusy.catch(function () {}) : Promise.resolve()).then(function () { return recallRun(recallMeds(pid)); })
    .then(function () { toast('Recall check done'); }, function (e) { toast('Could not finish the check: ' + e.message); })
    .then(function () { if (currentScreen === 'recalls') refresh(); });
}

/* ---------- Today and Medicines ---------- */
function recallWarnings(pid) {
  return recallMeds(pid).map(function (m) { return { m: m, open: recallFind(m).open }; }).filter(function (x) { return x.open.length; }).map(function (x) {
    var top = x.open.some(function (r) { return r.level === 1; });
    return { text: '<b>' + esc(x.m.title) + '</b>: ' + (x.open.length === 1 ? 'an FDA recall covers' : x.open.length + ' FDA recalls cover') + ' some batches.' + (top ? ' The FDA rates it the most serious kind.' : '') + ' Is this bottle one of them?',
      action: '<button class="btn sm" onclick="recallSheet(\'' + x.m.id + '\')">Check bottle</button>' };
  });
}
function recallDayText(iso) { return dayLabel(localDay(iso)).toLowerCase(); }
function recallSummary(pid) {
  var all = recallMeds(pid).map(recallFind), open = all.filter(function (x) { return x.open.length; }).length;
  if (open) return plural(open, 'medicine') + ' to check';
  if (!Sync.enabled()) return 'Needs sync';
  var left = all.filter(function (x) { return x.state === 'unchecked' || x.state === 'unknown'; }).length;
  return left ? plural(left, 'medicine') + ' not checked' : 'Nothing to check';
}
function renderRecalls(arg) {
  var pid = filePid(arg || {}), meds = recallMeds(pid);
  var html = '<p>Each medicine is checked by name against the FDA&rsquo;s public recall list every few days. A recall usually covers only some batches, so what matters is the maker and lot number on the bottle.</p>';
  if (!meds.length) return html + '<p class="muted">No medicines saved yet.</p>';
  html += meds.map(function (m) {
    var f = recallFind(m), n = f.open.length, line = f.state === 'unchecked' ? 'Not checked yet'
      : f.state === 'unknown' ? 'Could not be checked: this name was not recognised. Check the spelling, or ask the pharmacist.'
      : f.state === 'supplement' ? 'Not covered: this list is for medicines, not vitamins and supplements.'
      : n ? (n === 1 ? '1 recall to check' : n + ' recalls to check') : f.seen.length ? 'Checked by the family. No new recalls' : 'No recall found that matches';
    if (f.state === 'checked' && f.maybe.length) line += '. ' + (f.maybe.length === 1 ? '1 other probably does' : f.maybe.length + ' others probably do') + ' not apply';
    if (f.at) line = line.replace(/\.$/, '') + ' · looked up ' + recallDayText(f.at);
    var has = n || f.maybe.length || f.seen.length;
    return '<div class="card' + (n ? ' worth' : '') + '"><div class="row between"><div class="grow"><b>' + esc(m.title) + '</b><div class="muted">' + esc(line) + '</div></div>' +
      (has ? '<button class="btn sm' + (n ? '' : ' ghost') + '" onclick="recallSheet(\'' + m.id + '\')">' + (n ? 'Check bottle' : 'View') + '</button>' : '') + '</div></div>';
  }).join('');
  html += (recallFailedAt ? '<p class="note">The last check did not finish, so newer recalls may be missing.</p>' : '') +
    '<div id="recallNow" class="btn-row">' + (Sync.enabled() ? '<button class="btn ghost" onclick="recallCheckNow(' + pidArg(pid) + ')">Check again now</button>' : '<p class="muted">Turn on sync in Settings to check for recalls.</p>') + '</div>' +
    '<p class="muted">This is a helper, not a guarantee: the FDA list is updated weekly and a name can be missed. The pharmacist can check any bottle. The full list is on <a href="https://www.fda.gov/drugs/drug-safety-and-availability/drug-recalls" target="_blank" rel="noopener">fda.gov</a>.</p>';
  return html;
}

/* ---------- one medicine ---------- */
var RECALL_LEVEL = { 1: 'Most serious kind: could cause serious harm', 2: 'Middle level: could cause a temporary or treatable problem', 3: 'Lowest level: unlikely to cause harm' };
function recallPharmacy() {
  var c = (State.records || []).find(function (r) { return !r.deleted && r.kind === 'contact' && /pharm/i.test((r.fields || {}).role + ' ' + r.title) && (r.fields || {}).phone; });
  return c ? { name: c.title, tel: c.fields.phone_e164 || c.fields.phone.replace(/[^\d+]/g, '') } : null;
}
function recallCard(r, note) {
  return '<div class="card"><p><b>' + esc(r.product) + '</b></p>' + (note ? '<p class="muted">' + esc(note) + '</p>' : '') +
    '<p>' + [['Maker', r.firm], ['Why', r.reason], ['How serious', RECALL_LEVEL[r.level] || 'Not rated yet'], ['Recall started', r.date ? new Date(r.date + 'T12:00:00').toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : ''], ['Recall number', r.id]].filter(function (x) { return x[1]; }).map(function (x) { return '<b>' + x[0] + ':</b> ' + esc(x[1]); }).join('<br>') + '</p>' +
    '<h3>Lot numbers recalled</h3><p class="prewrap">' + esc(r.lots || 'Not listed. Ask the pharmacist.') + (r.lots_more ? ' …' : '') + '</p>' + (r.lots_more ? '<p class="muted">The list is longer than shown here. Ask the pharmacist to check the rest.</p>' : '') + '</div>';
}
function recallSheet(id) {
  var m = (State.records || []).find(function (r) { return r.id === id; }); if (!m) return;
  var f = recallFind(m), ph = recallPharmacy(), seen = (m.fields || {}).recalls_seen || {};
  var html = '<h2 style="margin-top:0">' + esc(m.title) + ': recall check</h2>';
  if (f.open.length) {
    html += '<div class="note"><b>Do not stop a medicine because of this alone.</b> Ask the pharmacist first.</div>' +
      '<ol><li>Find the maker and lot number (LOT) on the bottle or box.</li><li>Compare them with the recall below.</li><li>If they match, or the bottle shows no lot number, call the pharmacy. They can look up which batch was given.</li></ol>' +
      '<div class="btn-row">' + (ph ? '<a class="btn" href="tel:' + esc(ph.tel) + '">' + icon('phone') + ' Call ' + esc(ph.name) + '</a>' : '') + '<button class="btn ghost" onclick="copyText(recallQuestion(\'' + id + '\'), \'Question copied\')">Copy a question for the pharmacist</button></div>' +
      f.open.map(function (r) { return recallCard(r); }).join('') +
      '<div class="writer-only"><h3>What did you find?</h3><div class="btn-row"><button class="btn" onclick="recallMark(\'' + id + '\',\'clear\')">Not our bottle</button><button class="btn ghost" onclick="recallMark(\'' + id + '\',\'pharmacy\')">Pharmacy is handling it</button></div>' +
      '<p class="muted">Either one takes this off Today for the whole family. A new recall shows up again.</p></div>';
  }
  if (f.maybe.length) html += '<details class="form-more"' + (f.open.length ? '' : ' open') + '><summary>Probably not this one (' + f.maybe.length + ')</summary>' + f.maybe.map(function (r) { return recallCard(r, r.why); }).join('') + '</details>';
  if (f.seen.length) html += '<details class="form-more"><summary>Already checked (' + f.seen.length + ')</summary>' + f.seen.map(function (r) { var s = seen[r.id]; return recallCard(r, (s.found === 'clear' ? 'Not our bottle' : 'Pharmacy is handling it') + ', marked ' + dayLabel(s.day).toLowerCase()); }).join('') +
    '<div class="btn-row writer-only"><button class="btn sm ghost" onclick="recallUnmark(\'' + id + '\')">Check these again</button></div></details>';
  if (f.more) html += '<p class="muted">There are more recalls under this name than could be loaded. Ask the pharmacist to check.</p>';
  openSheet(html + '<div class="btn-row"><button class="btn ghost" onclick="closeSheet()">Close</button></div>');
}
function recallQuestion(id) {
  var m = (State.records || []).find(function (r) { return r.id === id; }); if (!m) return '';
  return 'Could you check whether our ' + m.title + ' is part of an FDA recall? ' + recallFind(m).open.map(function (r) { return 'Recall ' + r.id + ' (' + r.firm + ')'; }).join('; ') + '. If it is, what should we do, and can it be replaced?';
}
function recallSave(id, change, msg) {
  return DB.update('records', id, function (cur) {
    if (!cur || cur.deleted) return null;
    cur.fields = cur.fields || {}; cur.fields.recalls_seen = change(Object.assign({}, cur.fields.recalls_seen)); return cur;
  }).then(function (saved) {
    toast(saved ? msg : 'This was deleted elsewhere');
    return loadAll().then(function () { closeSheet(); refresh(); if (Sync.enabled()) syncNow(); });
  }).catch(function (e) { toast('Could not save: ' + e.message); });
}
function recallMark(id, found) {
  var m = (State.records || []).find(function (r) { return r.id === id; }); if (!m) return;
  var ids = recallFind(m).open.map(function (r) { return r.id; }), day = careToday();
  return recallSave(id, function (seen) { ids.forEach(function (x) { seen[x] = { found: found, day: day }; }); return seen; }, found === 'clear' ? 'Marked as not our bottle' : 'Marked: the pharmacy is handling it');
}
function recallUnmark(id) { return recallSave(id, function () { return {}; }, 'Back on the list to check'); }
