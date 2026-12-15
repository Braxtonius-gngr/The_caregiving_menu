/* Highlights from every note (design: product/design/step-note-highlights.md).
 * When a long Update or Visit is saved, the AI pulls out a headline, 3 to 7 tagged highlights and
 * things that belong in the file. They are stored on the note with a fingerprint of its words
 * (Logic.noteSig), so an edit redoes them. The note itself is never changed and stays one tap away.
 * Suggestions only open the usual form, filled in: nothing in the file changes without Save.
 * Each person can turn highlights of their own notes off (Settings, this phone). */

var HL_SEEN_KEY = 'tcm-hl-seen', HL_OFF_KEY = 'tcm-hl-off';
var HL_TAGS = { plan: 'Plan', medicine: 'Medicine', numbers: 'Numbers', open: 'Still open', next: 'Next' };
var HL_KINDS = { medication: 'Add medicine', stay: 'Start a stay', lab: 'Save lab result', appointment: 'Add appointment', contact: 'Add to care team', condition: 'Add condition' };

function hlOff() { try { return localStorage.getItem(HL_OFF_KEY) === '1'; } catch (e) { return false; } }
function hlSetOff(off) { try { if (off) localStorage.setItem(HL_OFF_KEY, '1'); else localStorage.removeItem(HL_OFF_KEY); } catch (e) {} toast(off ? 'Highlights off for your notes on this phone' : 'Highlights on'); refresh(); }
function hlSeen() { try { return JSON.parse(localStorage.getItem(HL_SEEN_KEY) || '{}') || {}; } catch (e) { return {}; } }
function hlMarkSeen(id) {
  var s = hlSeen(), cut = new Date(Date.now() - 30 * 864e5).toISOString();
  s[id] = new Date().toISOString();
  Object.keys(s).forEach(function (k) { if (s[k] < cut) delete s[k]; }); // keep the list short
  try { localStorage.setItem(HL_SEEN_KEY, JSON.stringify(s)); } catch (e) {}
}
// The signed-in person, fetched once. Until it is known, the Today card waits (so you never see your own note).
function hlMe() {
  if (S.hlUid === undefined && Sync.enabled()) {
    S.hlUid = null;
    Sync.session().then(function (s) { S.hlUid = (s && s.user && s.user.id) || null; if (S.hlUid && currentScreen === 'today') refresh(); }).catch(function () {});
  }
  return S.hlUid || null;
}

// Her name and the family's names become placeholders before the note leaves the phone.
function hlScrub(pid, text) {
  var prof = State.profiles.find(function (p) { return p.id === pid; }) || {};
  var reOf = function (names) { var n = names.filter(function (x) { return x && x.length > 2; }).map(function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }); return n.length ? new RegExp('\\b(' + n.join('|') + ')\\b', 'gi') : null; };
  var herRe = reOf([prof.person_name]), famRe = reOf(Object.keys(State.memberNames || {}).map(function (k) { return State.memberNames[k]; }));
  var s = String(text || ''); if (herRe) s = s.replace(herRe, 'the person'); if (famRe) s = s.replace(famRe, 'a family member');
  return s;
}

// Called after a note is saved. Quietly does nothing when the note is short, unchanged, offline or turned off.
function hlMake(rec) {
  if (!rec || !NOTE_TEXT_FIELDS[rec.kind] || hlOff() || !Sync.enabled()) return Promise.resolve();
  var text = noteTextOf(rec.kind, rec.title, rec.fields), st = Logic.highlightState(rec.fields, text);
  if (st === 'skip' || st === 'fresh') return Promise.resolve();
  var pid = rec.for_profile_id || null, sig = Logic.noteSig(text);
  var meds = recordsOf(pid, ['medication']).filter(function (r) { return !r.deleted; }).map(function (r) { return r.title; });
  return Sync.brain('highlights', { text: hlScrub(pid, text), meds: meds, today: careToday() }).then(function (res) {
    if (!res || !res.headline) return;
    return DB.update('records', rec.id, function (cur) {
      if (!cur || cur.deleted) return null;
      // The note may have been edited again while the AI was working: keep only highlights of the words they came from.
      if (Logic.noteSig(noteTextOf(cur.kind, cur.title, cur.fields)) !== sig) return null;
      var was = (cur.fields || {}).highlights || {}, done = {};
      // Suggestions already handled stay handled when the same thing comes back after an edit.
      (was.suggestions || []).forEach(function (x, i) { var d = (was.done || {})[i]; if (d) done[x.kind + '|' + String(x.name).toLowerCase()] = d; });
      var sugg = (res.suggestions || []).slice(0, 8), nd = {};
      sugg.forEach(function (x, i) { var d = done[x.kind + '|' + String(x.name).toLowerCase()]; if (d) nd[i] = d; });
      cur.fields = Object.assign({}, cur.fields, { highlights: {
        sig: sig, at: new Date().toISOString(), headline: String(res.headline).slice(0, 140),
        items: (res.items || []).slice(0, 7), suggestions: sugg, double_check: (res.double_check || []).slice(0, 5), done: nd, by: hlMe() } });
      return cur;
    });
  }).then(function (saved) { if (!saved) return; return loadAll().then(function () { refresh(); if (Sync.enabled()) syncNow(); }); })
    .catch(function (e) { console.warn('highlights', e && e.message); });
}

// The highlights box. opts.short: headline and two lines (Today); opts.full: with suggestions and buttons (the note).
function hlBox(r, opts) {
  opts = opts || {};
  var h = (r.fields || {}).highlights; if (!h || !h.headline) return '';
  var stale = Logic.highlightState(r.fields, noteTextOf(r.kind, r.title, r.fields)) === 'stale';
  var items = opts.short ? (h.items || []).slice(0, 2) : (h.items || []);
  var li = function (x) { return '<li><span class="hl-tag hl-' + esc(x.tag) + '">' + esc(HL_TAGS[x.tag] || x.tag) + '</span><span>' + esc(x.text) + '</span></li>'; };
  var html = '<div class="hl"><b class="hl-head">' + esc(h.headline) + '</b><ul class="hl-list">' + items.map(li).join('') + '</ul>';
  if (opts.short) return html + ((h.items || []).length > 2 ? '<div class="muted">+' + ((h.items || []).length - 2) + ' more</div>' : '') + '</div>';
  if ((h.double_check || []).length) html += '<p class="muted"><b>Double-check:</b> ' + h.double_check.map(esc).join(' · ') + '</p>';
  var open = (h.items || []).filter(function (x) { return x.tag === 'open'; });
  if (open.length) html += '<div class="btn-row writer-only"><button type="button" class="btn sm ghost" onclick="hlQuestions(\'' + r.id + '\')">Add open questions to next visit</button></div>';
  if (opts.full) {
    var todo = (h.suggestions || []).map(function (x, i) { return { x: x, i: i }; }).filter(function (o) { return !(h.done || {})[o.i]; });
    if (todo.length) html += '<div class="hl-sugg writer-only"><h3>Update the file?</h3>' + todo.map(function (o) {
      return '<div class="hl-sugg-item"><b>' + esc((HL_KINDS[o.x.kind] || 'Add') + ': ' + o.x.name + (o.x.detail ? ' (' + o.x.detail + ')' : '') + (o.x.value ? ' ' + o.x.value : '')) + '</b>' +
        (o.x.quote ? '<p class="hl-quote">&ldquo;' + esc(o.x.quote) + '&rdquo;</p>' : '') +
        '<div class="btn-row"><button type="button" class="btn sm" onclick="hlAccept(\'' + r.id + '\',' + o.i + ')">Open the form</button><button type="button" class="btn sm ghost" onclick="hlDismiss(\'' + r.id + '\',' + o.i + ')">Not now</button></div></div>';
    }).join('') + '<p class="muted">You check and save each one. Nothing in the file changes on its own.</p></div>';
  }
  html += '<p class="muted hl-ai">' + (stale ? 'The note changed since these were made; they redo when it is saved. ' : '') + 'Drafted by AI from ' + esc(whoName(r.user_id)) + '&rsquo;s note. ' + aiWrongLink('highlights') + '</p>';
  return html + '</div>';
}

// File, Updates and Catch me up: highlights instead of the whole note, the note one tap away.
function hlOrText(r, text) {
  var box = hlBox(r);
  if (!box) return '<div class="prewrap">' + esc(text || '') + '</div>';
  return box + '<details class="hl-whole" onclick="event.stopPropagation()"><summary>Read the whole note</summary><div class="prewrap">' + esc(text || '') + '</div></details>';
}

// Today: notes from the rest of the family not yet read on this phone (last 3 days).
function hlTodayCard(pid) {
  var me = hlMe(); if (!me) return '';
  var list = Logic.newNotes(State.records, pid, me, hlSeen(), new Date(Date.now() - 3 * 864e5).toISOString());
  if (!list.length) return '';
  var r = list[0];
  return '<div class="card hl-today" role="status"><h3>' + icon('note') + ' New in the file' + (list.length > 1 ? ' <span class="muted">(' + list.length + ')</span>' : '') + '</h3><div class="muted">From ' + esc(whoName(r.user_id)) + ', ' + esc(fmtWhen(r.occurred_at || r.fields.highlights.at, true)) + '</div>' +
    hlBox(r, { short: true }) +
    '<div class="btn-row"><button class="btn sm" onclick="hlOpen(\'' + r.id + '\')">Read it</button><button class="btn sm ghost" onclick="hlGotIt(\'' + r.id + '\')">Got it</button></div></div>';
}
function hlOpen(id) { hlMarkSeen(id); editRecord(id); }
function hlGotIt(id) { hlMarkSeen(id); refresh(); }

function hlSaveDone(id, i, how) {
  return DB.update('records', id, function (cur) {
    if (!cur || cur.deleted || !(cur.fields || {}).highlights) return null;
    var h = Object.assign({}, cur.fields.highlights); h.done = Object.assign({}, h.done || {}); h.done[i] = how;
    cur.fields = Object.assign({}, cur.fields, { highlights: h }); return cur;
  }).then(function (saved) { if (saved) return loadAll().then(function () { if (Sync.enabled()) syncNow(); }); });
}
function hlDismiss(id, i) { hlSaveDone(id, i, 'dismissed').then(function () { editRecord(id); }); }
function hlAccept(id, i) {
  var r = (State.records || []).find(function (x) { return x.id === id; }), x = r && (((r.fields || {}).highlights || {}).suggestions || [])[i];
  if (!x) return;
  var pid = r.for_profile_id || null, day = /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? x.date : localDay(r.occurred_at || new Date().toISOString());
  var set = function (fid, v) { var el = document.getElementById(fid); if (el && v != null && v !== '') el.value = v; };
  hlSaveDone(id, i, 'opened').then(function () {
    if (x.kind === 'stay') {
      careSheet(pid); set('careOrg', x.name);
      set('careFrom', /^\d{4}-\d{2}-\d{2}$/.test(x.date || '') ? x.date + 'T12:00' : localStamp(r.occurred_at || new Date().toISOString()));
      return;
    }
    var kind = { medication: 'medication', lab: 'lab', appointment: 'visit', contact: 'contact', condition: 'condition' }[x.kind]; if (!kind) return;
    editRecord(null, kind, pid); set('rTitle', x.name);
    if (kind === 'medication') { set('rf-dose', x.detail); set('rf-start', day); }
    if (kind === 'lab') { set('rf-value', String(x.value || '').replace(/[^\d.]/g, '')); set('rWhen', day); set('rf-notes', 'From a family note. Check against the report.'); if (typeof fillLabUnit === 'function') fillLabUnit(x.name); }
    if (kind === 'visit') { set('rf-why', x.detail); if (/^\d{4}-\d{2}-\d{2}$/.test(x.date || '')) set('rWhen', x.date + 'T09:00'); }
    if (kind === 'contact') set('rf-role', x.detail);
    if (kind === 'condition') set('rf-notes', x.detail);
    toast('Check it, then Save');
  });
}
// "Still open" lines go to the notes as questions for next time, like the Visit summary's questions.
function hlQuestions(id) {
  var r = (State.records || []).find(function (x) { return x.id === id; }), h = r && (r.fields || {}).highlights, pid = r && r.for_profile_id;
  var qs = ((h && h.items) || []).filter(function (x) { return x.tag === 'open'; }).map(function (x) { return x.text; });
  if (!qs.length || !pid) return toast('No open questions to add');
  var block = 'Questions (' + todayISO() + '):\n' + qs.map(function (q) { return '- ' + q; }).join('\n');
  DB.update('diet_profiles', pid, function (cur) {
    if (!cur || cur.deleted) return null;
    if ((cur.notes || '').indexOf(block.split('\n').slice(1).join('\n')) >= 0) return null; // already added
    cur.notes = (cur.notes ? cur.notes + '\n\n' : '') + block; return cur;
  }).then(function (saved) { toast(saved ? 'Added to the notes' : 'Already in the notes'); return loadAll(); }).then(function () { if (Sync.enabled()) syncNow(); });
}

// Settings row: each person decides for their own notes, on this phone.
function hlSettingsCard() {
  var off = hlOff();
  return '<div class="card"><h3>' + icon('note') + ' Highlights from notes</h3>' +
    '<p class="muted">When you save a long update or visit note, the AI pulls out the important parts for the family and suggests what belongs in the file. Names are left out of what it sees. The whole note is always kept.</p>' +
    '<label class="check"><input type="checkbox"' + (off ? '' : ' checked') + ' onchange="hlSetOff(!this.checked)"> Make highlights from my notes</label></div>';
}

// Catch-up: notes saved before highlights existed (or on an older copy of the app) get them now.
// Only the person who wrote a note asks for its highlights, so the family never pays twice. Two at a time, last 14 days.
var hlCatching = false;
function hlCatchUp() {
  var me = hlMe();
  if (hlCatching || !me || hlOff() || !Sync.enabled()) return Promise.resolve();
  var since = new Date(Date.now() - 14 * 864e5).toISOString();
  var todo = (State.records || []).filter(function (r) {
    if (!r || r.deleted || !NOTE_TEXT_FIELDS[r.kind] || (r.user_id || null) !== me) return false;
    if ((r.occurred_at || r.updated_at || '') < since) return false;
    var st = Logic.highlightState(r.fields, noteTextOf(r.kind, r.title, r.fields));
    return st === 'none' || st === 'stale';
  }).slice(0, 2);
  if (!todo.length) return Promise.resolve();
  hlCatching = true;
  return todo.reduce(function (p, r) { return p.then(function () { return hlMake(r); }); }, Promise.resolve())
    .then(function () { hlCatching = false; }, function () { hlCatching = false; });
}
