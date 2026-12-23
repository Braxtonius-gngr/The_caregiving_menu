/* Patient file: summary (conditions, allergies, medicines, directives), care team, labs,
 * visits, documents, family updates, and a one-page export for the doctor. Every item is a
 * row in `records` (kind + title + fields), so History, Restore and Deleted work the same
 * way as in the diary. Nothing here gives advice: it records and organizes. */

var LAB_TESTS = ['eGFR', 'Creatinine', 'BUN', 'Potassium', 'Sodium', 'Phosphorus', 'Calcium', 'Albumin', 'Hemoglobin', 'Hematocrit', 'A1c', 'Glucose', 'Bicarbonate (CO2)', 'PTH'];
var LAB_UNITS = { eGFR: 'mL/min/1.73m²', Creatinine: 'mg/dL', BUN: 'mg/dL', Potassium: 'mmol/L', Sodium: 'mmol/L', Phosphorus: 'mg/dL', Calcium: 'mg/dL', Albumin: 'g/dL', Hemoglobin: 'g/dL', Hematocrit: '%', A1c: '%', Glucose: 'mg/dL', 'Bicarbonate (CO2)': 'mmol/L', PTH: 'pg/mL' };
// Fields per kind: [key, label, type]. Types: text, textarea, date, datetime, number, tel, select:<a|b|c>,
// slots (medicine time slots), hidden, heading (a sub-heading, no value).
var RECORD_KINDS = {
  condition: { label: 'Condition', title: 'Condition', fields: [['since', 'Since', 'text'], ['notes', 'Notes', 'textarea']] },
  allergy: { label: 'Allergy', title: 'Allergic to', fields: [['reaction', 'Reaction', 'text'], ['severity', 'Severity', 'select:Mild|Moderate|Severe|Unknown']] },
  medication: { label: 'Medicine', title: 'Medicine', fields: [['dose', 'Dose (e.g. 40 mg, 1 tablet)', 'text'], ['per_dose', 'How many each time (tablets, capsules, puffs). Leave blank if unsure', 'number'], ['slots', 'When to give it', 'slots'], ['with_food', 'Food', 'select:With food|Without food|Either'], ['when', 'Other timing notes', 'text'], ['purpose', 'What it is for', 'text'], ['prescriber', 'Prescribed by', 'text'], ['pharmacy', 'Pharmacy', 'text'], ['start', 'Started', 'date'], ['stop', 'Stop on (leave blank if ongoing)', 'date'], ['refill_on', 'Next refill due', 'date'], ['on_hand', 'How many are left right now (count them to get a warning before they run out)', 'number'], ['on_hand_at', '', 'hidden'], ['instructions', 'Instructions from the doctor or pharmacist', 'textarea'], ['generic', '', 'hidden'],
    ['label_head', 'From the label', 'heading'], ['label_boxed', 'Boxed warning', 'textarea'], ['label_how', 'How to take it', 'textarea'], ['label_side', 'Side effects to watch for', 'textarea'], ['label_warn', 'Warnings', 'textarea'], ['label_inter', 'Other medicines, foods or drinks to be careful with', 'textarea'], ['label_patients', 'For patients and families', 'textarea'], ['label_older', 'Older adults', 'textarea'], ['label_source', '', 'hidden'], ['label_date', '', 'hidden']] },
  directive: { label: 'Directive', title: 'Document (e.g. DNR, POLST, living will, power of attorney)', fields: [['kept', 'Where the original is kept', 'text'], ['notes', 'Notes', 'textarea']] },
  contact: { label: 'Care team', title: 'Name', fields: [['role', 'Role (kidney doctor, hospice nurse, pharmacy...)', 'text'], ['phone', 'Phone', 'tel'], ['fax', 'Fax', 'text'], ['address', 'Address', 'text'], ['portal', 'Patient portal link', 'text'], ['notes', 'Notes', 'textarea']] },
  lab: { label: 'Lab result', title: 'Test', date: 'date', fields: [['value', 'Result', 'number'], ['unit', 'Unit', 'text'], ['low', 'Range low (from the report)', 'number'], ['high', 'Range high (from the report)', 'number'], ['range_text', 'Range as printed, if not numbers', 'text'], ['notes', 'Notes', 'textarea']] },
  visit: { label: 'Visit', title: 'Who (doctor, nurse, hospice...)', date: 'datetime', fields: [['where', 'Where', 'text'], ['why', 'Why', 'text'], ['said', 'What they said', 'textarea'], ['changed', 'What changed', 'textarea'], ['meds_changed', 'Medicines started, stopped or changed', 'textarea'], ['tests', 'Tests ordered', 'textarea'], ['next_appt', 'Next appointment', 'datetime'], ['questions', 'Questions for next time', 'textarea'], ['transcript', 'Full notes from the scribe', 'textarea']] },
  document: { label: 'Document', title: 'Title', date: 'date', fields: [['doc_type', 'Kind', 'select:Discharge papers|Report|Insurance card|ID|Directive|Bill|Other'], ['notes', 'Notes', 'textarea']] },
  update: { label: 'Update', title: 'Headline (optional)', date: 'datetime', fields: [['text', 'What happened', 'textarea']] },
  event: { label: 'Important day', title: 'What (lab draw, refill, birthday...)', date: 'date', fields: [['repeat', 'Repeats', 'select:No|Every year|Every month'], ['notes', 'Notes', 'textarea']] },
  dose: { label: 'Dose given', title: 'Medicine', date: 'datetime', fields: [['status', 'Status', 'select:given|skipped|refused'], ['note', 'Note', 'textarea']] },
  plan: { label: 'Schedule draft', title: 'Title', date: 'datetime', fields: [] },
  exercise_log: { label: 'Exercise done', title: 'Exercise', date: 'datetime', fields: [] },
  exercise: { label: 'Exercise', title: 'Exercise', fields: [['how', 'Sets, reps or hold', 'text'], ['how_often', 'How often', 'text'], ['from', 'From (therapist or clinic)', 'text'], ['active', 'Still doing it', 'select:Yes|No'], ['notes', 'How to do it, cautions', 'textarea']] }
};
var MED_SLOTS = [['morning', 'Morning', 8], ['noon', 'Midday', 12], ['evening', 'Evening', 17], ['bedtime', 'Bedtime', 21], ['prn', 'Only when needed', null]];
var FILE_SECTIONS = [['summary', 'Summary'], ['team', 'Care team'], ['labs', 'Labs'], ['visits', 'Visits'], ['therapy', 'Therapy'], ['documents', 'Documents'], ['updates', 'Updates'], ['export', 'For the doctor']];

function filePid(arg) { return arg && arg.pid !== undefined ? arg.pid : (S.filePid !== undefined ? S.filePid : (State.activeProfile || ((State.profiles[0] || {}).id) || null)); }
function recordsOf(pid, kinds) {
  return (State.records || []).filter(function (r) { return (r.for_profile_id || null) === (pid || null) && kinds.indexOf(r.kind) >= 0; });
}
function byDateDesc(a, b) { return (a.occurred_at || a.updated_at) < (b.occurred_at || b.updated_at) ? 1 : -1; }
function fmtWhen(iso, withTime) { if (!iso) return ''; return localDay(iso) + (withTime ? ' ' + localTime(iso) : ''); }

function renderFile(arg) {
  arg = arg || {};
  var pid = filePid(arg); S.filePid = pid;
  var section = arg.section || S.fileSection || 'summary'; S.fileSection = section;
  var prof = State.profiles.find(function (p) { return p.id === pid; });
  var go = function (o) { return 'showScreen(\'file\',' + JSON.stringify(o).replace(/"/g, '&quot;') + ')'; };
  var head = (State.profiles.length < 2 ? '' : '<div class="chips">' + State.profiles.map(function (p) { return '<span class="chip' + (p.id === pid ? ' on' : '') + '" onclick="' + go({ pid: p.id, section: section }) + '">' + esc(p.person_name) + '</span>'; }).join('') + '</div>') +
    (prof ? '' : '<p class="muted">Add the person you care for in Settings first.</p>') +
    '<div class="seg scrolls" role="tablist">' + FILE_SECTIONS.map(function (s) { return '<button role="tab" aria-selected="' + (s[0] === section) + '" class="seg-btn' + (s[0] === section ? ' on' : '') + '" onclick="' + go({ pid: pid, section: s[0] }) + '">' + s[1] + '</button>'; }).join('') + '</div>';
  if (!prof) return head;
  head += '<div class="btn-row"><button class="btn sm ghost" onclick="showScreen(\'ask\',{pid:' + (pid ? '\'' + pid + '\'' : 'null') + '})">' + icon('chat') + ' Ask the file</button></div>';
  var body = { summary: fileSummary, team: fileTeam, labs: fileLabs, visits: fileVisits, therapy: fileTherapy, documents: fileDocuments, updates: fileUpdates, export: fileExport }[section] || fileSummary;
  // A file with nothing in it yet opens with a tidy folder, so the screen reads as ready, not broken.
  var empty = section === 'summary' && !(State.records || []).some(function (r) { return !r.deleted && (r.for_profile_id || null) === (pid || null); });
  return head + (empty ? art('empty-file') : '') + body(pid, prof);
}
// quiet: a tinted button, for screens where several sit side by side and none is the main step.
function addBtn(kind, pid, label, quiet) { return '<button class="btn sm' + (quiet ? ' ghost' : '') + ' writer-only" onclick="editRecord(null,\'' + kind + '\',' + (pid ? '\'' + pid + '\'' : 'null') + ')">+ ' + esc(label || RECORD_KINDS[kind].label) + '</button>'; }
function recordCard(r, sub, extra) {
  var files = extraPhotosOf(r.id).length;
  return '<div class="card rec tappable" role="button" tabindex="0" onclick="editRecord(\'' + r.id + '\')" onkeydown="if(event.key===\'Enter\')this.click()"><div class="grow"><b>' + esc(r.title || RECORD_KINDS[r.kind].label) + '</b>' + (sub ? '<div class="muted">' + sub + '</div>' : '') +
    (extra ? '<div class="muted">' + extra + '</div>' : '') + (files ? '<div class="muted">' + icon('clip') + ' ' + files + ' file' + (files === 1 ? '' : 's') + '</div>' : '') + '</div>' + icon('chev') + '</div>';
}

/* ---------- sections ---------- */
function fileSummary(pid, prof) {
  var group = function (kind, heading, sub) {
    var rs = recordsOf(pid, [kind]).sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); });
    return '<div class="row between"><h2>' + heading + '</h2>' + addBtn(kind, pid, null, true) + '</div>' +
      (rs.length ? rs.map(function (r) { return recordCard(r, sub(r)); }).join('') : '<p class="muted">None recorded.</p>');
  };
  var f = function (r, k) { return esc((r.fields || {})[k] || ''); };
  var next = nextAppointment(pid);
  return (next ? '<div class="card appt"><span class="ico-dot">' + icon('calendar') + '</span><div class="grow"><span class="muted">Next appointment</span><b>' + esc(plainDay(localDay(next.when))) + ' at ' + esc(localTime(next.when)) + '</b><span>' + esc(next.with) + '</span></div></div>' : '') +
    group('allergy', 'Allergies', function (r) { return [f(r, 'reaction'), f(r, 'severity')].filter(Boolean).join(' · '); }).replace('<p class="muted">None recorded.</p>', allergyAsk(pid)) +
    group('condition', 'Conditions', function (r) { return f(r, 'since') ? 'since ' + f(r, 'since') : ''; }).replace('<p class="muted">None recorded.</p>', '<p class="muted">None recorded yet. Add the main ones (heart, kidney, diabetes, memory...) so a hospital or a new nurse sees them first.</p>') +
    group('medication', 'Medicines', function (r) { return [f(r, 'dose'), esc(Logic.medGive(r.fields)), esc(slotsText(r)), f(r, 'purpose'), r.fields && r.fields.stop && r.fields.stop < careToday() ? 'stopped' : ''].filter(Boolean).join(' · '); }) +
    '<div class="btn-row"><button class="btn sm ghost" onclick="showScreen(\'meds\',{tab:\'all\',pid:' + (pid ? '\'' + pid + '\'' : 'null') + '})">Medicine list</button><button class="btn sm ghost" onclick="showScreen(\'medcheck\',{pid:' + (pid ? '\'' + pid + '\'' : 'null') + '})">Compare sources</button></div>' +
    group('directive', 'Directives and legal papers', function (r) { return f(r, 'kept') ? 'kept: ' + f(r, 'kept') : ''; }) +
    '<p class="muted">Keep this list the way the doctors and pharmacy have it. The app records; it doesn\'t advise.</p>';
}
// "None recorded" could mean no allergies or nobody asked. The family answers once; a hospital asks this first.
function noAllergiesOn(pid) { return recordsOf(pid, ['allergy']).length ? null : (careSettingsOf(pid).no_known_allergies || null); }
function allergyAsk(pid) {
  var on = noAllergiesOn(pid), a = pid ? '\'' + pid + '\'' : 'null';
  if (on) return '<p><b>No known allergies</b> <span class="muted">(the family confirmed ' + esc(on) + ')</span> <button class="linkish writer-only" onclick="setNoAllergies(' + a + ',false)">Undo</button></p>';
  if (!pid) return '<p class="muted">None recorded.</p>';
  return '<div class="note"><b>Not answered yet.</b> A hospital or a new nurse asks this first. Are there any allergies, to medicines, food or latex?' +
    '<div class="btn-row writer-only"><button class="btn sm" onclick="setNoAllergies(' + a + ',true)">No known allergies</button>' + addBtn('allergy', pid, 'Add an allergy') + '</div></div>';
}
function setNoAllergies(pid, yes) {
  DB.update('diet_profiles', pid, function (p) { if (!p) return null; var cs = Object.assign({}, p.care_settings || {}); cs.no_known_allergies = yes ? localDay(new Date().toISOString()) : null; p.care_settings = cs; return p; })
    .then(loadAll).then(function () { refresh(); if (Sync.enabled()) syncNow(); toast(yes ? 'Saved: no known allergies' : 'Cleared'); });
}
function fileTeam(pid) {
  var rs = recordsOf(pid, ['contact']).sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); });
  return '<div class="row between"><h2>Care team</h2>' + addBtn('contact', pid, 'Person or place') + '</div>' +
    (rs.length ? rs.map(function (r) {
      var fl = r.fields || {}, tel = fl.phone_e164 || (fl.phone || '').replace(/[^\d+]/g, '');
      return '<div class="card row"><div class="grow tappable" onclick="editRecord(\'' + r.id + '\')"><b>' + esc(r.title) + '</b> <span class="muted">' + esc(fl.role || '') + '</span>' +
        '<div class="muted">' + esc([fl.phone, fl.phone_type ? (LINE_TYPE_TEXT[fl.phone_type] || fl.phone_type) : '', fl.fax ? 'fax ' + fl.fax : ''].filter(Boolean).join(' · ')) + '</div></div>' +
        (tel ? '<a class="btn sm" href="tel:' + esc(tel) + '">Call</a>' : '') + '</div>';
    }).join('') : '<p class="muted">Add the doctors, nurses, hospice or home health, and the pharmacy.</p>');
}
function labStatus(r) {
  var fl = r.fields || {}, v = +fl.value, lo = fl.low === '' || fl.low == null ? null : +fl.low, hi = fl.high === '' || fl.high == null ? null : +fl.high;
  if (fl.value === '' || fl.value == null || isNaN(v)) return '';
  if (lo != null && v < lo) return 'below this report\'s range';
  if (hi != null && v > hi) return 'above this report\'s range';
  if (lo != null || hi != null) return 'within this report\'s range';
  return '';
}
function fileLabs(pid) {
  var rs = recordsOf(pid, ['lab']).sort(byDateDesc), tests = {};
  rs.forEach(function (r) { (tests[r.title] = tests[r.title] || []).push(r); });
  var names = Object.keys(tests).sort(function (a, b) { var ia = LAB_TESTS.indexOf(a), ib = LAB_TESTS.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b); });
  return '<div class="row between"><h2>Labs</h2>' + addBtn('lab', pid, 'Result') + '</div>' +
    '<p class="muted">Each result keeps the range printed on its own report. Labs differ, so the app never assumes a "normal".</p>' +
    (names.length ? names.map(function (t) {
      var list = tests[t], last = list[0], fl = last.fields || {}, st = labStatus(last);
      return '<div class="card"><div class="row between"><b>' + esc(t) + '</b><span class="muted">' + esc(fmtWhen(last.occurred_at)) + '</span></div>' +
        '<div><b class="big-num">' + esc(fl.value == null ? '—' : fl.value) + '</b> ' + esc(fl.unit || '') + (st ? ' <span class="' + (st.indexOf('within') === 0 ? 'muted' : 'flag-text') + '">' + esc(st) + '</span>' : '') + '</div>' +
        '<div class="muted">' + esc(fl.low != null && fl.low !== '' || fl.high != null && fl.high !== '' ? 'Report range ' + (fl.low != null && fl.low !== '' ? fl.low : '') + '–' + (fl.high != null && fl.high !== '' ? fl.high : '') : (fl.range_text ? 'Report range ' + fl.range_text : 'No range entered')) + '</div>' +
        labTrend(list) +
        '<details><summary class="muted">' + list.length + ' result' + (list.length === 1 ? '' : 's') + '</summary>' + list.map(function (r) { return '<div class="list-item tappable" onclick="editRecord(\'' + r.id + '\')"><div class="grow">' + esc(fmtWhen(r.occurred_at)) + ': <b>' + esc((r.fields || {}).value) + '</b> ' + esc((r.fields || {}).unit || '') + ' <span class="muted">' + esc(labStatus(r)) + '</span></div></div>'; }).join('') + '</details></div>';
    }).join('') : '<p class="muted">No results yet. Type them in from the report or the patient portal, or photograph the report.</p>');
}
function labTrend(list) {
  var pts = list.filter(function (r) { return r.fields && r.fields.value !== '' && r.fields.value != null && !isNaN(+r.fields.value); }).slice(0, 10).reverse();
  if (pts.length < 2) return '';
  var vals = pts.map(function (r) { return +r.fields.value; }), lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals), span = (hi - lo) || 1, W = 300, H = 60;
  var xy = vals.map(function (v, i) { return [10 + i * (W - 20) / (vals.length - 1), H - 8 - (v - lo) / span * (H - 16)]; });
  return '<figure class="trend"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Trend of the last ' + vals.length + ' results, from ' + vals[0] + ' to ' + vals[vals.length - 1] + '"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' + xy.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' ') + '"/>' +
    xy.map(function (p) { return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3" fill="currentColor"/>'; }).join('') + '</svg></figure>';
}
function nextAppointment(pid) {
  var now = new Date().toISOString(), cands = [];
  recordsOf(pid, ['visit']).forEach(function (r) {
    if (r.occurred_at && r.occurred_at > now) cands.push({ when: r.occurred_at, with: r.title || 'Visit' });
    var na = (r.fields || {}).next_appt; if (na && new Date(na).toISOString() > now) cands.push({ when: new Date(na).toISOString(), with: r.title || 'Follow-up' });
  });
  return cands.sort(function (a, b) { return a.when < b.when ? -1 : 1; })[0] || null;
}
function fileVisits(pid) {
  var now = new Date().toISOString(), rs = recordsOf(pid, ['visit']);
  var upcoming = rs.filter(function (r) { return r.occurred_at > now; }).sort(function (a, b) { return a.occurred_at < b.occurred_at ? -1 : 1; });
  var past = rs.filter(function (r) { return !(r.occurred_at > now); }).sort(byDateDesc);
  var card = function (r) { var fl = r.fields || {}; return recordCard(r, esc(fmtWhen(r.occurred_at, true)) + (fl.where ? ' · ' + esc(fl.where) : ''), esc([fl.why, fl.changed ? 'Changed: ' + fl.changed : ''].filter(Boolean).join(' · ').slice(0, 160))); };
  return '<div class="row between"><h2>Visits</h2><span>' + addBtn('visit', pid) + ' <button class="btn sm ghost writer-only" onclick="scribeIt(' + (pid ? '\'' + pid + '\'' : 'null') + ')">' + icon('mic') + ' Scribe</button> <button class="btn sm ghost writer-only" onclick="recordIt(' + (pid ? '\'' + pid + '\'' : 'null') + ')"><span class="rec-dot" aria-hidden="true"></span> Record</button></span></div>' +
    (upcoming.length ? '<h3>Coming up</h3>' + upcoming.map(card).join('') : '') +
    '<h3>Past visits</h3>' + (past.length ? past.map(card).join('') : '<p class="muted">After each visit, note what they said and what changed, and photograph the After Visit Summary.</p>');
}
// Documents grouped like folders; anything without a type of its own goes in Misc.
function docFolder(r) { var t = (r.fields || {}).doc_type; return r.kind === 'directive' ? 'Directive' : (!t || t === 'Other') ? 'Misc' : t; }
function fileDocuments(pid) {
  var rs = recordsOf(pid, ['document', 'directive']).sort(byDateDesc), groups = {}, order = ['Directive', 'Insurance card', 'ID', 'Discharge papers', 'Report', 'Bill', 'Misc'];
  rs.forEach(function (r) { var g = docFolder(r); (groups[g] = groups[g] || []).push(r); });
  var card = function (r) { var fl = r.fields || {}, ex = (fl.extra || []).slice(0, 2).map(function (f) { return f.label + ': ' + f.value; }).join(' · '); return recordCard(r, esc(fmtWhen(r.occurred_at)), ex ? esc(ex) : ''); };
  return '<div class="row between"><h2>Documents</h2><span>' + addBtn('document', pid) + ' <button class="btn sm ghost writer-only" onclick="snapIt(' + (pid ? '\'' + pid + '\'' : 'null') + ')">' + icon('camera') + ' Snap a paper</button></span></div>' +
    (rs.length ? order.concat(Object.keys(groups).filter(function (g) { return order.indexOf(g) < 0; })).filter(function (g) { return groups[g]; }).map(function (g) {
      return '<details class="doc-folder" open><summary><b>' + icon('folder') + ' ' + esc(g) + '</b> <span class="muted">(' + groups[g].length + ')</span></summary>' + groups[g].map(card).join('') + '</details>';
    }).join('') : '<p class="muted">Discharge papers, reports, insurance cards: snap a paper, or add a document and attach photos or PDFs. Papers that fit nowhere else go in Misc, with their own details pulled out.</p>');
}
function fileTherapy(pid) {
  var rs = recordsOf(pid, ['exercise']).sort(function (a, b) { return (a.title || '').localeCompare(b.title || ''); });
  var on = rs.filter(function (r) { return (r.fields || {}).active !== 'No'; }), off = rs.filter(function (r) { return (r.fields || {}).active === 'No'; });
  var card = function (r) { var fl = r.fields || {}; return recordCard(r, esc([fl.how, fl.how_often].filter(Boolean).join(' · ')), fl.notes ? esc(fl.notes.slice(0, 140)) : ''); };
  return '<div class="row between"><h2>Therapy</h2><span>' + addBtn('exercise', pid) + ' <button class="btn sm ghost writer-only" onclick="snapIt(' + (pid ? '\'' + pid + '\'' : 'null') + ',\'exercise\')">' + icon('camera') + ' Snap the sheet</button> <button class="btn sm ghost writer-only" onclick="openWorkoutSchedule(' + (pid ? '\'' + pid + '\'' : 'null') + ')">Workout schedule</button></span></div>' +
    (on.length ? on.map(card).join('') : '<p class="muted">Physical, occupational or speech therapy home exercises. Snap the sheet the therapist gave you and the exercises are listed here, with the pages kept under Documents.</p>') +
    (off.length ? '<h3>No longer doing</h3>' + off.map(card).join('') : '');
}
function fileUpdates(pid) {
  var rs = recordsOf(pid, ['update']).sort(byDateDesc);
  return '<div class="card writer-only"><label for="upText">Share an update with the family</label><textarea id="upText" rows="3" placeholder="Hospice nurse came at 2. Lungs clear, ankles more swollen than Monday."></textarea><div class="btn-row"><button class="btn sm" onclick="postUpdate(' + (pid ? '\'' + pid + '\'' : 'null') + ')">Post</button></div></div>' +
    (rs.length ? rs.map(function (r) {
      return '<div class="card tappable" onclick="editRecord(\'' + r.id + '\')"><div class="muted">' + esc(fmtWhen(r.occurred_at || r.updated_at, true)) + ' · ' + esc(whoName(r.user_id)) + '</div>' + (r.title ? '<b>' + esc(r.title) + '</b>' : '') + hlOrText(r, (r.fields || {}).text) +
        extraPhotosOf(r.id).filter(function (p) { return /^audio\//.test(p.mime || ''); }).map(function (p) { return '<div class="btn-row"><button class="btn sm" onclick="event.stopPropagation(); viewExtraPhoto(\'' + p.id + '\')">' + icon('mic') + ' Play recording</button></div>'; }).join('') + '</div>';
    }).join('') : '<p class="muted">No updates yet.</p>');
}
function postUpdate(pid) {
  var t = document.getElementById('upText').value.trim(); if (!t) return toast('Write something first');
  var made = null;
  DB.put('records', { kind: 'update', for_profile_id: pid, title: '', occurred_at: new Date().toISOString(), fields: { text: t } })
    .then(function (rec) { made = rec; return loadAll(); }).then(function () { toast('Posted'); refresh(); if (Sync.enabled()) syncNow(); if (made) hlMake((State.records || []).find(function (x) { return x.id === made.id; })); noteOfferSheet(pid, t, '', new Date().toISOString()); }).catch(function (e) { toast(e.message); });
}

/* ---------- From your note ----------
 * After a visit, an update or the family notes are saved, anything in the words that belongs
 * elsewhere in the file (a lab number, a new medicine, a hospital admission; see Logic.noteOffers)
 * is offered back in one sheet. Nothing is saved from a note without a tap. */
var NOTE_TEXT_FIELDS = { visit: ['why', 'said', 'changed', 'meds_changed', 'tests', 'transcript'], update: ['text'] };
function noteTextOf(kind, title, fields) { return (kind === 'update' ? [title] : []).concat((NOTE_TEXT_FIELDS[kind] || []).map(function (k) { return (fields || {})[k]; })).filter(Boolean).join('. '); }
function noteOfferSheet(pid, text, before, when) {
  var o = Logic.noteOffersNew(text, before), day = careDayOf(when || new Date().toISOString());
  var labs = recordsOf(pid, ['lab']), meds = recordsOf(pid, ['medication']).filter(function (r) { return !r.deleted; }).map(Logic.medBrief);
  o.labs = o.labs.filter(function (l) { return !labs.some(function (r) { return !r.deleted && r.title === l.test && +(r.fields || {}).value === l.value; }); });
  o.meds = o.meds.filter(function (m) { return !meds.some(function (x) { return Logic.medSame({ title: m.name, also: [] }, x); }); });
  if (o.stay && (!pid || careStay(pid))) o.stay = null;
  if (!o.labs.length && !o.meds.length && !o.stay) return false;
  S.noteOffer = { pid: pid, o: o, when: when || new Date().toISOString(), day: day };
  var a = pid ? '\'' + pid + '\'' : 'null';
  openSheet('<h2 style="margin-top:0" data-nosnap>From your note</h2><p class="muted">Your note is saved. It also mentions things that have their own place in the file. Nothing below is saved unless you tap it.</p>' +
    (o.labs.length ? '<div id="noLabs"><h3>Lab results</h3>' + o.labs.map(function (l, i) { return '<label class="check"><input type="checkbox" name="noLab" value="' + i + '" checked> ' + esc(l.test) + ' <b>' + esc(l.value) + '</b> <span class="muted">' + esc(LAB_UNITS[l.test] || '') + '</span></label>'; }).join('') +
      '<label for="noLabDay">Date of the test</label><input id="noLabDay" type="date" value="' + esc(day) + '">' +
      '<p class="muted">Check the numbers against the report. Add the unit and range later by opening each result.</p>' +
      '<div class="btn-row"><button type="button" class="btn sm" onclick="noteOfferLabs()">Save as lab results</button></div></div>' : '') +
    (o.meds.length ? '<h3>Medicines</h3>' + o.meds.map(function (m, i) { return '<div class="btn-row"><button type="button" class="btn sm" onclick="noteOfferMed(' + i + ')">Add ' + esc(m.name) + (m.strength ? ' ' + esc(m.strength) : '') + ' to the medicines</button></div>'; }).join('') +
      '<p class="muted">Opens the medicine form with the name filled in, so you can put the exact name and dose from the bottle.</p>' : '') +
    (o.stay ? '<h3>In care elsewhere</h3><div class="btn-row"><button type="button" class="btn sm" onclick="noteOfferStay()">' + icon('heart') + ' Start a stay' + (o.stay.org ? ' at ' + esc(o.stay.org) : '') + '</button></div>' +
      '<p class="muted">Medicine reminders rest while their team is giving them, and nothing is counted as missed.</p>' : '') +
    '<div class="btn-row"><button type="button" class="btn ghost" onclick="closeSheet()">Not now</button></div>');
  return true;
}
function noteOfferLabs() {
  var n = S.noteOffer; if (!n) return;
  var picks = [].map.call(document.querySelectorAll('input[name="noLab"]:checked'), function (x) { return n.o.labs[+x.value]; });
  var day = document.getElementById('noLabDay').value || n.day;
  if (!picks.length) return toast('Tick at least one result');
  Promise.all(picks.map(function (l) {
    return DB.put('records', { kind: 'lab', for_profile_id: n.pid, title: l.test, occurred_at: new Date(day + 'T12:00:00').toISOString(), fields: { value: l.value, unit: LAB_UNITS[l.test] || null, notes: 'From a typed note. Check against the report.' } });
  })).then(loadAll).then(function () {
    var box = document.getElementById('noLabs'); if (box) box.innerHTML = '<p class="ok-note">&#10003; ' + picks.length + ' lab result' + (picks.length === 1 ? '' : 's') + ' saved.</p>';
    n.o.labs = []; refresh(); if (Sync.enabled()) syncNow();
    if (!n.o.meds.length && !n.o.stay) { closeSheet(); toast(picks.length + ' lab result' + (picks.length === 1 ? '' : 's') + ' saved'); }
  }).catch(function (e) { toast('Could not save: ' + e.message); });
}
function noteOfferMed(i) {
  var n = S.noteOffer, m = n && n.o.meds[i]; if (!m) return;
  editRecord(null, 'medication', n.pid);
  var set = function (id, v) { var el = document.getElementById(id); if (el && v) el.value = v; };
  set('rTitle', m.name); set('rf-dose', m.strength); set('rf-start', n.day);
}
function noteOfferStay() {
  var n = S.noteOffer; if (!n || !n.o.stay) return;
  careSheet(n.pid);
  var org = document.getElementById('careOrg'), from = document.getElementById('careFrom');
  if (org && n.o.stay.org) org.value = n.o.stay.org;
  if (from) from.value = localStamp(n.when);
}

/* ---------- editing a record ---------- */
function editRecord(id, kind, pid) {
  var r = id ? (State.records || []).find(function (x) { return x.id === id; }) : null;
  if (id && !r) return;
  kind = r ? r.kind : kind; var K = RECORD_KINDS[kind], fl = (r && r.fields) || {};
  var dateType = K.date, dateVal = r && r.occurred_at ? (dateType === 'date' ? localDay(r.occurred_at) : localDay(r.occurred_at) + 'T' + localTime(r.occurred_at)) : (dateType === 'date' ? localDay(new Date().toISOString()) : localDay(new Date().toISOString()) + 'T' + localTime(new Date().toISOString()));
  var field = function (f) {
    var key = f[0], label = f[1], type = f[2], v = fl[key] == null ? '' : fl[key], fid = 'rf-' + key;
    if (type === 'textarea') return '<label for="' + fid + '">' + label + '</label><textarea id="' + fid + '" class="grow-text" rows="' + growRows(v) + '" oninput="growText(this)">' + esc(v) + '</textarea>';
    if (type.indexOf('select:') === 0) return '<label for="' + fid + '">' + label + '</label><select id="' + fid + '"><option value=""></option>' + type.slice(7).split('|').map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
    if (type === 'tel') return '<label for="' + fid + '">' + label + '</label><div class="row"><input id="' + fid + '" class="grow" type="tel" value="' + esc(v) + '" oninput="S.phoneCheck=null"><button type="button" class="btn sm ghost" onclick="checkPhoneField(\'' + fid + '\')">Check number</button></div><div class="muted" id="' + fid + 'Hint" aria-live="polite">' + (fl.phone_type ? esc(phoneTypeText(fl.phone_type, fl.phone_carrier)) : '') + '</div>';
    if (type === 'heading') return '<h3>' + esc(label) + '</h3>' + (key === 'label_head' ? labelHelp(fl) : '');
    if (type === 'hidden') return '<input id="' + fid + '" type="hidden" value="' + esc(v) + '">';
    if (type === 'slots') {
      var on = String(v).split(','), times = fl.slot_times || {};
      return '<label>' + label + '</label><div class="chips" id="' + fid + '">' + MED_SLOTS.map(function (s) { var sel = on.indexOf(s[0]) >= 0; return '<button type="button" class="chip' + (sel ? ' on' : '') + '" data-v="' + s[0] + '" aria-pressed="' + sel + '" onclick="toggleChip(this)">' + s[1] + '</button>'; }).join('') + '</div>' +
        '<div class="slot-times">' + MED_SLOTS.filter(function (s) { return s[2] != null; }).map(function (s) { return '<label class="slot-time"><span class="muted">' + s[1] + '</span><input type="time" id="rf-st-' + s[0] + '" value="' + esc(times[s[0]] || '') + '" placeholder="' + pad2(s[2]) + ':00"></label>'; }).join('') + '</div>' +
        '<p class="muted">Set a time only if it is taken at a set time; blank uses ' + MED_SLOTS.filter(function (s) { return s[2] != null; }).map(function (s) { return s[1].toLowerCase() + ' ' + (s[2] % 12 || 12) + (s[2] < 12 ? ' am' : ' pm'); }).join(', ') + '. A dose shows as due an hour before and overdue two hours after.</p>' + (fl.time ? '<p class="muted">Earlier note on timing: ' + esc(fl.time) + '</p>' : '');
    }
    if (type === 'date') return '<label for="' + fid + '">' + label + '</label><input id="' + fid + '" type="date" value="' + esc(v) + '">';
    if (type === 'datetime') { var dv = v ? localDay(new Date(v).toISOString()) + 'T' + localTime(new Date(v).toISOString()) : ''; return '<label for="' + fid + '">' + label + '</label><input id="' + fid + '" type="datetime-local" value="' + dv + '">'; }
    return '<label for="' + fid + '">' + label + '</label><input id="' + fid + '" ' + (type === 'number' ? 'type="number" step="any" inputmode="decimal"' : 'type="text"') + ' value="' + esc(v) + '">';
  };
  var titleField = kind === 'lab'
    ? '<label for="rTitle">' + K.title + '</label><input id="rTitle" list="labList" value="' + esc(r ? r.title : '') + '" oninput="fillLabUnit(this.value)"><datalist id="labList">' + LAB_TESTS.map(function (t) { return '<option value="' + esc(t) + '">'; }).join('') + '</datalist>'
    : '<label for="rTitle">' + K.title + '</label><input id="rTitle" value="' + esc(r ? r.title : '') + '">';
  if (!r && (kind === 'medication' || kind === 'lab' || kind === 'visit' || kind === 'exercise')) titleField = '<div class="btn-row writer-only"><button type="button" class="btn sm ghost" onclick="snapIt(' + (pid ? '\'' + pid + '\'' : 'null') + ',\'' + kind + '\')">' + icon('camera') + ' From a photo</button></div>' + titleField;
  if (!r && kind === 'visit') titleField = titleField.replace('</button></div>', '</button><button type="button" class="btn sm ghost" onclick="scribeIt(' + (pid ? '\'' + pid + '\'' : 'null') + ')">' + icon('mic') + ' Scribe it</button></div>');
  if (kind === 'medication') titleField += '<div class="btn-row writer-only">' + (r ? '<button type="button" class="btn sm ghost" onclick="refreshLabelNow(\'' + r.id + '\')">' + icon('update') + ' Refresh the label</button>' : '<button type="button" class="btn sm ghost" onclick="fillFromLabel()">Fill from the FDA label</button>') + '</div><div class="muted" id="labelHint" aria-live="polite"></div>';
  var checkBox = (r ? checkBoxHtml(r) : '') + (r && NOTE_TEXT_FIELDS[kind] ? hlBox(r, { full: true }) : '');
  if (r && NOTE_TEXT_FIELDS[kind]) hlMarkSeen(r.id);
  openSheet('<h2 style="margin-top:0">' + (r ? '' : 'Add ') + esc(K.label) + '</h2>' + checkBox + titleField +
    (dateType ? '<label for="rWhen">' + (kind === 'lab' ? 'Date of the test' : 'When') + '</label><input id="rWhen" type="' + (dateType === 'date' ? 'date' : 'datetime-local') + '" value="' + dateVal + '">' : '') +
    (kind === 'medication' ? medFormGroups(K.fields, fl, field) : K.fields.map(field).join('')) + extraFieldsHtml(fl.extra) +
    (r && Sync.enabled() ? extraPhotosSection(r.id, 'records') : (r ? '' : '<p class="muted">Save first, then attach photos or PDFs.</p>')) +
    '<div class="btn-row"><button class="btn writer-only" onclick="saveRecord(' + (r ? '\'' + r.id + '\'' : 'null') + ',\'' + kind + '\',' + (pid ? '\'' + pid + '\'' : 'null') + ')">Save</button><button class="btn ghost" onclick="closeSheet()">Close</button>' +
    (r ? '<button class="btn ghost" onclick="showHistory(\'records\',\'' + r.id + '\')">History</button><button class="btn danger writer-only" onclick="deleteRecord(\'' + r.id + '\')">Delete</button>' : '') + '</div>');
  if (r) photoDiffNotes(fl);
  growAll();
  draftWatch(id, kind, pid);
}
// Textareas show all their text: sized to it when the sheet opens and as the family types.
function growRows(v) { var t = String(v || ''), lines = t.split('\n').reduce(function (n, l) { return n + Math.max(1, Math.ceil(l.length / 38)); }, 0); return Math.min(Math.max(lines, 3), 40); }
function growText(el) { el.style.height = 'auto'; el.style.height = (el.scrollHeight + 2) + 'px'; }
// A folded section opens by itself when something in it was filled in (from a photo, the label or a draft).
function openFilledGroups() { Array.prototype.forEach.call(document.querySelectorAll('#sheetBody details.form-more'), function (x) { var n = Array.prototype.filter.call(x.querySelectorAll('textarea, input:not([type=hidden]), select'), function (e) { return e.value; }).length; if (n) { x.open = true; var m = x.querySelector('summary .muted'); if (m) m.textContent = n + ' filled in, check them'; } }); }
function growAll() { Array.prototype.forEach.call(document.querySelectorAll('#sheetBody textarea'), function (el) { if (el.value) growText(el); }); }
var MED_ESSENTIAL = ['dose', 'per_dose', 'slots', 'with_food'];
var MED_LABEL = ['label_head', 'label_boxed', 'label_how', 'label_side', 'label_warn', 'label_inter', 'label_patients', 'label_older', 'label_source', 'label_date'];
function medFormGroups(fields, fl, field) {
  var filled = function (keys) { return keys.filter(function (k) { var v = fl[k]; return v != null && v !== '' && k !== 'label_source' && k !== 'label_date'; }).length; };
  var ess = fields.filter(function (f) { return MED_ESSENTIAL.indexOf(f[0]) >= 0 || f[2] === 'hidden' && MED_LABEL.indexOf(f[0]) < 0; });
  var lab = fields.filter(function (f) { return MED_LABEL.indexOf(f[0]) >= 0; });
  var more = fields.filter(function (f) { return ess.indexOf(f) < 0 && lab.indexOf(f) < 0; });
  var nMore = filled(more.map(function (f) { return f[0]; })), nLab = filled(lab.map(function (f) { return f[0]; }));
  return ess.map(field).join('') +
    '<details class="form-more"' + (fl.check ? ' open' : '') + '><summary>More details <span class="muted">' + (nMore ? nMore + ' filled' : 'optional') + ': what it is for, doctor, pharmacy, dates, how many are left, instructions</span></summary>' + more.map(field).join('') + '</details>' +
    '<details class="form-more" id="labelGroup"><summary>From the FDA label <span class="muted" id="labelCount">' + (nLab ? nLab + ' filled' : 'fills in by itself when you save') + '</span></summary>' + lab.map(field).join('') + '</details>';
}

/* ---------- drafts: nothing typed is lost ----------
 * Every change in an Add or Edit sheet is kept on this phone. Closing the sheet by accident, a call
 * coming in, or the phone locking does not lose it: opening the same entry again offers to pick up
 * where it stopped. A draft is cleared when that entry is saved; drafts older than 3 days are dropped. */
function draftKey(id, kind, pid) { return 'tcm-draft:' + (id || 'new-' + kind + '-' + (pid || '')); }
function draftRead(key) { try { var d = JSON.parse(localStorage.getItem(key) || 'null'); return d && Date.now() - d.at < 3 * 864e5 ? d : null; } catch (e) { return null; } }
function draftClear(id, kind, pid) { try { localStorage.removeItem(draftKey(id, kind, pid)); } catch (e) {} }
function draftWatch(id, kind, pid) {
  var body = document.getElementById('sheetBody'); if (!body) return;
  var key = draftKey(id, kind, pid), d = draftRead(key);
  var snapshot = function () {
    var vals = {};
    Array.prototype.forEach.call(body.querySelectorAll('input[id], textarea[id], select[id]'), function (el) { if (el.type !== 'hidden' && el.type !== 'checkbox' && el.type !== 'file') vals[el.id] = el.value; });
    Array.prototype.forEach.call(body.querySelectorAll('.chips[id]'), function (c) { vals['chips:' + c.id] = Array.prototype.map.call(c.querySelectorAll('.chip.on'), function (x) { return x.dataset.v; }).join(','); });
    return vals;
  };
  var start = JSON.stringify(snapshot()), timer = null;
  var save = function () { clearTimeout(timer); timer = setTimeout(function () { var v = snapshot(); if (JSON.stringify(v) === start) return; try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), vals: v })); } catch (e) {} }, 400); };
  body.addEventListener('input', save); body.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.chip')) save(); });
  if (d && JSON.stringify(d.vals) !== start) {
    var h2 = body.querySelector('h2');
    if (h2) h2.insertAdjacentHTML('afterend', '<div class="card draft-note" id="draftNote"><p><b>Pick up where you left off?</b> Something was typed here earlier and not saved.</p><div class="btn-row"><button type="button" class="btn sm" onclick="draftRestore(\'' + key + '\')">Yes, put it back</button><button type="button" class="btn sm ghost" onclick="draftDrop(\'' + key + '\')">Start fresh</button></div></div>');
  }
}
function draftRestore(key) {
  var d = draftRead(key), body = document.getElementById('sheetBody'); if (!d || !body) return;
  Object.keys(d.vals).forEach(function (k) {
    if (k.indexOf('chips:') === 0) { var c = document.getElementById(k.slice(6)); if (c) { var on = d.vals[k].split(','); Array.prototype.forEach.call(c.querySelectorAll('.chip'), function (x) { var want = on.indexOf(x.dataset.v) >= 0; if (want !== x.classList.contains('on')) toggleChip(x); }); } return; }
    var el = document.getElementById(k); if (el) el.value = d.vals[k];
  });
  openFilledGroups();
  growAll();
  var n = document.getElementById('draftNote'); if (n) n.remove();
}
function draftDrop(key) { try { localStorage.removeItem(key); } catch (e) {} var n = document.getElementById('draftNote'); if (n) n.remove(); }
// Where a saved value no longer matches what the photo said, show the photo's reading under
// the box, so a change (fixing a misread, or a newer number) can be traced. History says who and when.
function photoDiffNotes(fl) {
  var fp = fl && fl.from_photo; if (!fp) return;
  var norm = function (v) { return String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' '); };
  var note = function (el, read) {
    if (!el || norm(el.value) === norm(read)) return;
    if (el.parentNode && el.parentNode.classList && el.parentNode.classList.contains('row')) el = el.parentNode; // e.g. phone + Check number
    el.insertAdjacentHTML('afterend', '<div class="muted photo-diff">' + icon('camera') + ' Photo read: &ldquo;' + esc(read || '(blank)') + '&rdquo;. Changed since; History shows who and when.</div>');
  };
  Object.keys(fp).forEach(function (k) { if (k !== 'extra') note(document.getElementById(k === 'title' ? 'rTitle' : 'rf-' + k), fp[k]); });
  (fp.extra || []).forEach(function (f) {
    var lab = Array.prototype.find.call(document.querySelectorAll('#sheetBody label[data-extra-label]'), function (l) { return l.getAttribute('data-extra-label') === f.label; });
    if (lab) note(document.getElementById(lab.getAttribute('for')), f.value);
  });
}
// A document's own details (pulled from the page), as editable label/value boxes.
function extraFieldsHtml(extra) {
  if (!extra || !extra.length) return '';
  return '<h3>Details from the page</h3>' + extra.map(function (f, i) {
    return '<label for="rx-' + i + '" data-extra-label="' + esc(f.label) + '">' + esc(f.label) + '</label><input id="rx-' + i + '" data-extra="' + i + '" value="' + esc(f.value) + '">';
  }).join('');
}
function readExtraFields() {
  var els = document.querySelectorAll('#sheetBody [data-extra]'); if (!els.length) return undefined;
  return Array.prototype.map.call(els, function (el) { var lab = document.querySelector('#sheetBody label[for="' + el.id + '"]'); return { label: lab ? lab.getAttribute('data-extra-label') : '', value: el.value.trim() }; }).filter(function (f) { return f.value; });
}
// Picking a known test fills its usual unit, if the unit box is still empty.
function fillLabUnit(test) { var u = LAB_UNITS[test], el = document.getElementById('rf-unit'); if (u && el && !el.value) el.value = u; }
// force: 'asis' saves a medicine whose times were questioned without changing them.
function saveRecord(id, kind, pid, force) {
  var K = RECORD_KINDS[kind], title = document.getElementById('rTitle').value.trim();
  if (!title && kind !== 'update') return toast('Fill in "' + K.title + '" first');
  var fields = {};
  K.fields.forEach(function (f) {
    var el = document.getElementById('rf-' + f[0]); if (!el || f[2] === 'heading') return;
    if (f[2] === 'slots') {
      fields[f[0]] = Array.prototype.map.call(el.querySelectorAll('.chip.on'), function (c) { return c.dataset.v; }).join(',') || null;
      var st = {}; MED_SLOTS.forEach(function (s) { var t = document.getElementById('rf-st-' + s[0]); if (t && t.value) st[s[0]] = t.value; });
      fields.slot_times = st; return;
    }
    var v = el.value.trim();
    if (f[2] === 'number') fields[f[0]] = v === '' ? null : +v;
    else if (f[2] === 'datetime') fields[f[0]] = v ? new Date(v).toISOString() : null;
    else fields[f[0]] = v || null;
  });
  var ex = readExtraFields(); if (ex !== undefined) fields.extra = ex.length ? ex : null;
  if (kind === 'medication' && S.labelV) { fields.label_v = S.labelV; S.labelV = null; }
  if (kind === 'medication') {
    var was = id ? (State.records || []).find(function (r) { return r.id === id; }) : null, sig = Logic.medSig(fields);
    // The count is "as of today" whenever it is typed or changed; otherwise it keeps its day.
    var wasF = (was && was.fields) || {};
    fields.on_hand_at = fields.on_hand == null ? null : fields.on_hand !== wasF.on_hand || !wasF.on_hand_at ? careToday() : wasF.on_hand_at;
    fields.timing_ok = force === 'asis' || (was && (was.fields || {}).timing_ok === sig) ? sig : null;
    if (force !== 'asis' && medAsk(id, pid, title, fields)) return;
  }
  var chk = S.phoneCheck;
  if (fields.phone && chk && chk.id === 'rf-phone' && chk.res.valid) { fields.phone = chk.res.national || fields.phone; fields.phone_e164 = chk.res.e164; fields.phone_type = chk.res.line_type; fields.phone_carrier = chk.res.carrier; }
  var noteBefore = NOTE_TEXT_FIELDS[kind] && id ? (function (r) { return r ? noteTextOf(kind, r.title, r.fields) : ''; })((State.records || []).find(function (r) { return r.id === id; })) : '';
  var whenEl = document.getElementById('rWhen'), when = whenEl && whenEl.value ? new Date(K.date === 'date' ? whenEl.value + 'T12:00:00' : whenEl.value).toISOString() : null;
  var write = id
    ? DB.update('records', id, function (cur) {
        if (!cur || cur.deleted) return null;
        var keep = cur.fields || {};
        if (fields.phone && fields.phone !== keep.phone && !fields.phone_e164) { delete keep.phone_e164; delete keep.phone_type; delete keep.phone_carrier; }
        cur.fields = Object.assign({}, keep, fields); cur.title = title; if (K.date) cur.occurred_at = when; return cur;
      })
    : DB.put('records', { kind: kind, for_profile_id: pid, title: title, occurred_at: K.date ? when : null, fields: fields });
  write.then(function (saved) {
    S.phoneCheck = null; toast(saved ? 'Saved' : 'This was deleted elsewhere');
    if (saved) { draftClear(id, kind, pid); if (kind === 'medication') labelInBackground(saved); }
    if (saved && kind === 'visit' && S.scribe && S.scribe.pendingClear) { scribeClear(); S.scribe = null; }
    return (!id && saved ? snapAfterSave(saved) : Promise.resolve()).then(loadAll).then(function () {
      if (saved && NOTE_TEXT_FIELDS[kind]) hlMake((State.records || []).find(function (x) { return x.id === saved.id; }));
      var offered = saved && NOTE_TEXT_FIELDS[kind] && noteOfferSheet(saved.for_profile_id || null, noteTextOf(kind, title, fields), noteBefore, when);
      if (offered) { /* the offers sheet replaces this one; photos can be attached by opening the entry */ }
      else if (!id && saved && Sync.enabled() && (kind === 'visit' || kind === 'document' || kind === 'lab')) { editRecord(saved.id); toast('Saved. Attach photos or PDFs below.'); }
      else closeSheet();
      refresh();
      if (Sync.enabled()) syncNow();
    });
  }).catch(function (e) { toast('Could not save: ' + e.message); });
}
/* Before a medicine is saved: no time of day, times that disagree with its own words ("twice a
 * day" with only morning picked), or the same medicine already saved. Asked once, in the sheet;
 * the family can fix it in one tap or save it as it is. Returns true when it asked. */
function medAsk(id, pid, title, fields) {
  var box = document.getElementById('medAsk');
  if (!box) { var row = document.querySelector('#sheetBody > .btn-row:last-child'); if (!row) return false; row.insertAdjacentHTML('beforebegin', '<div id="medAsk" role="alert"></div>'); box = document.getElementById('medAsk'); }
  var asks = Logic.medTimingIssues({ title: title, fields: fields }).map(function (t) {
    return '<p><b>' + esc(t.text) + '</b></p><div class="btn-row">' +
      (t.options || []).map(function (o) { return '<button type="button" class="btn sm" onclick="medAskPerDose(' + o.per_dose + ')">' + esc(o.label) + '</button>'; }).join('') +
      (t.fix ? '<button type="button" class="btn sm" onclick="medAskSlots(\'' + t.fix + '\')">Set ' + esc(t.fix.split(',').map(slotName).join(' and ').toLowerCase()) + '</button>' : '') +
      (t.key === 'no_time' ? '<button type="button" class="btn sm ghost" onclick="medAskSlots(\'prn\')">Only when needed</button>' : '') + '</div>';
  });
  var day = careToday(), me = { title: title, generic: fields.generic || null, also: [] };
  var twin = id ? null : recordsOf(pid || null, ['medication']).find(function (r) { var f = r.fields || {}; return !r.deleted && !(f.stop && f.stop < day) && Logic.medSame(me, Logic.medBrief(r)); });
  if (twin) asks.push('<p><b>' + esc(twin.title) + ' is already saved and looks like the same medicine.</b> Saving this makes a second entry.</p>' +
    '<div class="btn-row"><button type="button" class="btn sm" onclick="editRecord(\'' + twin.id + '\')">Open ' + esc(twin.title) + ' instead</button></div>');
  if (!asks.length) { box.innerHTML = ''; return false; }
  box.innerHTML = '<div class="note med-ask">' + asks.join('') + '<p class="muted">Or change it above and tap Save again.</p>' +
    '<button type="button" class="linkish" onclick="saveRecord(' + (id ? '\'' + id + '\'' : 'null') + ',\'medication\',' + (pid ? '\'' + pid + '\'' : 'null') + ',\'asis\')">Save it as it is</button></div>';
  box.scrollIntoView({ block: 'center' });
  return true;
}
function medAskPerDose(n) {
  var el = document.getElementById('rf-per_dose'); if (el) el.value = n;
  var save = document.querySelector('#sheetBody > .btn-row:last-child .btn.writer-only'); if (save) save.click();
}
function medAskSlots(slots) {
  var on = slots.split(',');
  Array.prototype.forEach.call(document.querySelectorAll('#rf-slots .chip'), function (c) { var sel = on.indexOf(c.dataset.v) >= 0; c.classList.toggle('on', sel); c.setAttribute('aria-pressed', sel); });
  var save = document.querySelector('#sheetBody > .btn-row:last-child .btn.writer-only'); if (save) save.click();
}
function deleteRecord(id) {
  if (!confirm('Delete this? It goes to Deleted for 30 days.')) return;
  DB.remove('records', id).then(function () { closeSheet(); return loadAll(); })
    .then(function () { refresh(); toast('Deleted', 'Undo', function () { restoreFromTrash('records', id); }); });
}

/* ---------- export for the doctor ---------- */
function fileExport(pid, prof) {
  return '<p class="muted">One page to print or save as a PDF (Share → Print → Save as PDF on most phones). Check it before handing it over.</p>' +
    '<div class="btn-row"><button class="btn" onclick="printExport(' + (pid ? '\'' + pid + '\'' : 'null') + ')">Print or save as PDF</button><button class="btn ghost" onclick="copyText(exportText(' + (pid ? '\'' + pid + '\'' : 'null') + '),\'Copied\')">Copy as text</button></div>' +
    '<div class="card export-preview">' + exportHtml(pid, prof) + '</div>';
}
function exportHtml(pid, prof) {
  prof = prof || State.profiles.find(function (p) { return p.id === pid; }) || { person_name: '' };
  var list = function (kind, fmt) { var rs = recordsOf(pid, [kind]); return rs.length ? '<ul>' + rs.map(function (r) { return '<li>' + fmt(r) + '</li>'; }).join('') + '</ul>' : '<p>None recorded.</p>'; };
  var f = function (r, k) { return esc((r.fields || {})[k] || ''); };
  var labs = {}; recordsOf(pid, ['lab']).sort(byDateDesc).forEach(function (r) { if (!labs[r.title]) labs[r.title] = r; });
  var visits = recordsOf(pid, ['visit']).filter(function (r) { return r.occurred_at <= new Date().toISOString(); }).sort(byDateDesc).slice(0, 3);
  var qs = visits.filter(function (v) { return (v.fields || {}).questions; }).map(function (v) { return '[' + fmtWhen(v.occurred_at) + ', from the ' + v.title + ' visit] ' + v.fields.questions; });
  return '<h2>' + esc(prof.person_name) + '</h2><p class="muted">Prepared ' + esc(localDay(new Date().toISOString())) + ' by the family from home records.</p>' +
    '<h3>Allergies</h3>' + (list('allergy', function (r) { return '<b>' + esc(r.title) + '</b>' + (f(r, 'reaction') ? ': ' + f(r, 'reaction') : ''); })).replace('<p>None recorded.</p>', noAllergiesOn(pid) ? '<p>No known allergies (the family confirmed ' + esc(noAllergiesOn(pid)) + ').</p>' : '<p>Not answered yet. Please ask.</p>') +
    '<h3>Conditions</h3>' + list('condition', function (r) { return esc(r.title) + (f(r, 'since') ? ' (since ' + f(r, 'since') + ')' : ''); }) +
    '<h3>Medicines</h3>' + list('medication', function (r) { return '<b>' + esc(r.title) + '</b> ' + [f(r, 'dose'), esc(slotsText(r)), f(r, 'when'), f(r, 'with_food')].filter(Boolean).join(', ') + (f(r, 'prescriber') ? ' (' + f(r, 'prescriber') + ')' : '') + (r.fields && r.fields.stop && r.fields.stop < careToday() ? ' (stopped ' + f(r, 'stop') + ')' : ''); }) +
    '<h3>Care team</h3>' + list('contact', function (r) { return esc(r.title) + (f(r, 'role') ? ', ' + f(r, 'role') : '') + (f(r, 'phone') ? ' · ' + f(r, 'phone') : ''); }) +
    '<h3>Latest labs</h3>' + (Object.keys(labs).length ? '<table class="io-table"><tr><th>Test</th><th>Date</th><th>Result</th><th>Report range</th></tr>' + Object.keys(labs).map(function (t) { var r = labs[t], fl = r.fields || {}; return '<tr><td>' + esc(t) + '</td><td>' + esc(fmtWhen(r.occurred_at)) + '</td><td>' + esc(fl.value == null ? '' : fl.value) + ' ' + esc(fl.unit || '') + '</td><td>' + esc(fl.range_text || ((fl.low != null ? fl.low : '') + '–' + (fl.high != null ? fl.high : ''))) + '</td></tr>'; }).join('') + '</table>' : '<p>None recorded.</p>') +
    '<h3>Fluid in and out, last 7 days</h3><pre class="prewrap">' + esc(fluidsText(pid, careToday(), 7)) + '</pre>' +
    '<h3>Recent visits</h3>' + (visits.length ? '<ul>' + visits.map(function (v) { var fl = v.fields || {}; return '<li><b>' + esc(fmtWhen(v.occurred_at)) + ' · ' + esc(v.title) + '</b>' + (fl.changed ? ': ' + esc(fl.changed) : '') + '</li>'; }).join('') + '</ul>' : '<p>None recorded.</p>') +
    (qs.length || prof.notes ? '<h3>Questions and notes from the family</h3><p class="prewrap">' + esc(qs.concat(prof.notes ? [prof.notes] : []).join('\n')) + '</p>' : '') +
    '<p class="muted">Home records kept by the family. Not a medical record.</p>';
}
function exportText(pid) {
  // innerText only keeps line breaks for rendered elements, so render it off screen briefly.
  var div = document.createElement('div'); div.innerHTML = exportHtml(pid);
  div.style.cssText = 'position:absolute;left:-9999px;top:0;width:600px';
  document.body.appendChild(div);
  var text = div.innerText; div.remove();
  return text.replace(/\n{3,}/g, '\n\n').trim();
}
function printExport(pid) {
  var holder = document.getElementById('printArea');
  if (!holder) { holder = document.createElement('div'); holder.id = 'printArea'; document.body.appendChild(holder); }
  holder.innerHTML = exportHtml(pid);
  document.body.classList.add('printing');
  setTimeout(function () { window.print(); setTimeout(function () { document.body.classList.remove('printing'); }, 500); }, 50);
}

/* ---------- Kitchen: recipes and pantry under one tab ---------- */
function renderKitchen(arg) {
  var which = (arg && arg.tab) || S.kitchenTab || 'ideas'; S.kitchenTab = which;
  return '<div class="seg" role="tablist">' + [['ideas', 'Ideas'], ['recipes', 'Recipes'], ['pantry', 'Pantry'], ['add', '+ Add']].map(function (t) { return '<button role="tab" aria-selected="' + (t[0] === which) + '" class="seg-btn' + (t[0] === which ? ' on' : '') + '" onclick="showScreen(\'kitchen\',{tab:\'' + t[0] + '\'})">' + t[1] + '</button>'; }).join('') + '</div>' +
    (which === 'add' ? renderScan() : which === 'pantry' ? renderPantry() : which === 'recipes' ? renderRecipes() : renderKitchenIdeas());
}

/* ---------- medicine labels (FDA) ---------- */
function toggleChip(btn) { btn.classList.toggle('on'); btn.setAttribute('aria-pressed', btn.classList.contains('on')); }
function slotsText(r) {
  var fl = r.fields || {}, on = String(fl.slots || '').split(',');
  var times = fl.slot_times || {};
  return MED_SLOTS.filter(function (s) { return on.indexOf(s[0]) >= 0; }).map(function (s) { return s[1].toLowerCase() + (times[s[0]] ? ' ' + times[s[0]] : ''); }).join(', ');
}
var LABEL_KEYS = [['label_boxed', 'boxed_warning'], ['label_how', 'how_to_take'], ['label_side', 'side_effects'], ['label_warn', 'warnings'], ['label_inter', 'interactions'], ['label_patients', 'for_patients'], ['label_older', 'older_adults']];
function labelHelp(fl) {
  return '<p class="muted">Official label text, shortened. It is written for everyone, so change or replace any of it with what the doctor or pharmacist said. Whatever is saved here is what the app shows.' +
    (fl.label_source ? ' Filled from <a href="' + esc(fl.label_source) + '" target="_blank" rel="noopener">the FDA label</a>' + (fl.label_date ? ' dated ' + esc(fl.label_date) : '') + '.' : '') + '</p>';
}
/* The FDA label, found by name (the lookup also asks RxNorm, so brand and store names work), then
 * put into plain words by the AI, using only what the label says. When the AI step fails the
 * label's own wording is used. Resolves to { values: {field: text}, d } or null when not found. */
function labelLookup(name, bottle) {
  return Sync.lookup('drug_label', name).then(function (d) {
    if (!d || !d.found) return null;
    var values = {}; LABEL_KEYS.forEach(function (k) { if (d[k[1]]) values[k[0]] = d[k[1]]; });
    if (d.purpose) values.purpose = d.purpose.split('. ')[0].replace(/\.?$/, '.');
    var sections = {}; ['boxed_warning', 'how_to_take', 'side_effects', 'warnings', 'interactions', 'for_patients', 'older_adults', 'purpose'].forEach(function (k) { if (d[k]) sections[k] = d[k]; });
    return Sync.brain('label_plain', { name: (d.generic || name).toLowerCase(), bottle: bottle || '', label: sections }).then(function (p) {
      var bul = function (a) { return (a || []).filter(Boolean).map(function (x) { return '\u2022 ' + x; }).join('\n'); };
      var plain = { label_boxed: p.boxed, label_how: [p.bottle_first, bul(p.how_to_take)].filter(Boolean).join('\n'), label_side: bul(p.watch_for), label_warn: bul(p.warnings), label_inter: bul(p.avoid_with), label_older: bul(p.older_adults), purpose: p.what_for };
      Object.keys(plain).forEach(function (k) { if (plain[k]) values[k] = plain[k]; });
      return { values: values, d: d, plain: true };
    }, function () { return { values: values, d: d, plain: false }; });
  });
}
function labelSaidHint(r, name) {
  var d = r.d, what = (d.generic || d.brand || name).toLowerCase();
  return (r.plain ? 'Put into plain words from the FDA label for ' : 'Filled from the FDA label for ') + esc(what) + (d.label_date ? ' (' + esc(d.label_date) + ')' : '') + '. ' +
    (d.source ? '<a href="' + esc(d.source) + '" target="_blank" rel="noopener">Read the full label</a>. ' : '') + 'Check it and change anything the doctor or pharmacist said differently.';
}
// Fills empty boxes; asks before replacing text that is already there.
function fillFromLabel() {
  var name = document.getElementById('rTitle').value.trim(), hint = document.getElementById('labelHint');
  if (!name) return toast('Type the medicine name first');
  if (!Sync.enabled()) return toast('Turn on sync in Settings to look up labels');
  hint.innerHTML = workingArt('condense', 'Finding the official label and putting it in plain words...');
  var bottle = (document.getElementById('rf-instructions') || {}).value || '';
  labelLookup(name, bottle).then(function (r) {
    if (!r) { hint.textContent = 'No FDA label found for "' + name + '". Check the spelling or try the generic name. Vitamins and supplements are usually not in the FDA list.'; return; }
    var keys = Object.keys(r.values);
    var typed = keys.filter(function (k) { var el = document.getElementById('rf-' + k); return el && el.value.trim() && el.value.trim() !== r.values[k]; });
    var replace = !typed.length || confirm('Some boxes already have text. Replace them with the label? Cancel keeps yours and fills only the empty ones.');
    keys.forEach(function (k) { var el = document.getElementById('rf-' + k); if (el && (replace || !el.value.trim())) el.value = r.values[k]; });
    document.getElementById('rf-label_source').value = r.d.source || ''; document.getElementById('rf-label_date').value = r.d.label_date || '';
    S.labelV = r.plain ? LABEL_V : 1;
    var gen = document.getElementById('rf-generic'); if (gen && !gen.value && r.d.generic) gen.value = r.d.generic.toLowerCase();
    var g = document.getElementById('labelGroup'); if (g) g.open = true;
    var c = document.getElementById('labelCount'); if (c) c.textContent = 'filled';
    growAll();
    hint.innerHTML = labelSaidHint(r, name);
  }).catch(function (e) { hint.textContent = 'Could not look it up: ' + e.message; });
}
/* ---------- refreshing labels saved before v0.15 ----------
 * Older labels were cut off at 500-700 characters and in the label's own wording. label_v 2 marks
 * a label filled by the new lookup in plain words. A refresh replaces label boxes that were filled
 * from the FDA (label_source set) and fills empty ones; boxes typed by hand on a medicine never
 * filled from the FDA are kept. The family's own boxes (instructions, dose, times) are never touched.
 * History keeps the old text. A medicine with no FDA label is not retried for 14 days. */
var LABEL_V = 2;
function labelStale(r) {
  var f = r.fields || {}, day = careToday();
  if (r.deleted || r.kind !== 'medication' || (f.label_v || 0) >= LABEL_V || (f.stop && f.stop < day)) return false;
  return !(f.label_tried && shiftDay(f.label_tried, 14) > day);
}
function labelRefresh(rec) {
  var f0 = rec.fields || {};
  return labelLookup(rec.title, f0.instructions).then(function (r) {
    return DB.update('records', rec.id, function (cur) {
      if (!cur || cur.deleted) return null;
      var f = cur.fields = cur.fields || {};
      if (!r) { f.label_tried = careToday(); return cur; }
      var fromFda = !!f.label_source;
      LABEL_KEYS.forEach(function (k) { var v = r.values[k[0]]; if (v && (fromFda || !f[k[0]])) f[k[0]] = v; });
      if (!f.purpose && r.values.purpose) f.purpose = r.values.purpose;
      if (!f.generic && r.d.generic) f.generic = r.d.generic.toLowerCase();
      f.label_source = r.d.source || null; f.label_date = r.d.label_date || null; f.label_v = r.plain ? LABEL_V : 1;
      delete f.label_tried;
      return cur;
    }).then(function (saved) { return { saved: saved, found: !!r, plain: !!(r && r.plain) }; });
  });
}
// The button in a medicine's sheet.
function refreshLabelNow(id) {
  var rec = (State.records || []).find(function (x) { return x.id === id; }); if (!rec) return;
  if (!Sync.enabled()) return toast('Turn on sync in Settings to look up labels');
  var hint = document.getElementById('labelHint'); if (hint) hint.innerHTML = workingArt('condense', 'Finding the newest official label and putting it in plain words...');
  labelRefresh(rec).then(function (x) {
    return loadAll().then(function () {
      refresh(); if (Sync.enabled()) syncNow();
      if (!x.found) { if (hint) hint.textContent = 'No FDA label found for "' + rec.title + '". Vitamins and supplements are usually not in the FDA list.'; return; }
      editRecord(id); var g = document.getElementById('labelGroup'); if (g) g.open = true;
      toast(x.plain ? 'Label refreshed in plain words' : 'Label refreshed (plain words were not available, so this is the label wording)');
    });
  }).catch(function (e) { if (hint) hint.textContent = 'Could not refresh: ' + e.message; });
}
// Once per app start, after a sync: older labels are refreshed one at a time, quietly.
var labelAutoRan = false;
function labelAutoRefresh() {
  if (labelAutoRan || !Sync.enabled() || State.role === 'viewer' || State.role === 'pending') return;
  labelAutoRan = true;
  var todo = (State.records || []).filter(labelStale).slice(0, 15), done = 0;
  if (!todo.length) return;
  todo.reduce(function (p, rec) {
    return p.then(function () { return labelRefresh(rec).then(function (x) { if (x.found && x.saved) done++; }, function () {}); });
  }, Promise.resolve()).then(function () {
    if (!done) return;
    return loadAll().then(function () { refresh(); syncNow(); toast(plural(done, 'medicine label') + ' updated in plain words'); });
  });
}
// A medicine saved without label text gets it a moment later, into the empty boxes only.
function labelInBackground(rec) {
  var f = rec.fields || {};
  if (!Sync.enabled() || f.label_source || LABEL_KEYS.some(function (k) { return f[k[0]]; })) return;
  labelLookup(rec.title, f.instructions).then(function (r) {
    if (!r) return;
    return DB.update('records', rec.id, function (cur) {
      if (!cur || cur.deleted) return null;
      var cf = cur.fields = cur.fields || {};
      Object.keys(r.values).forEach(function (k) { if (!cf[k]) cf[k] = r.values[k]; });
      cf.label_source = r.d.source || null; cf.label_date = r.d.label_date || null; cf.label_v = r.plain ? LABEL_V : 1;
      if (!cf.generic && r.d.generic) cf.generic = r.d.generic.toLowerCase();
      return cur;
    }).then(function (saved) { if (!saved) return; toast('Added the FDA label for ' + rec.title + ' in plain words'); return loadAll().then(function () { refresh(); if (Sync.enabled()) syncNow(); }); });
  }).catch(function () {});
}
