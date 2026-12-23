/* Snap it for things that have no printed number: a plate, a drink, an empty bottle, a urine hat.
 * The AI gives its best guess, a few less likely ones and, when it would help, one question. The
 * guess is always marked as a guess, and one tap logs it. Papers and screens stay in snap.js, where
 * an unclear digit asks for another photo instead. */

var SNAP_AS = {
  meal: ['meal', 'Food'], drink: ['cup', 'A drink'], output: ['output', 'Urine or other output'], appointment: ['calendar', 'An appointment'], document: ['doc', 'A paper to keep'],
  med_label: ['pill', 'A medicine bottle'], med_list: ['pill', 'A medicine list'], lab_report: ['chart', 'A lab report'], care_team: ['chat', 'Care team contacts'], therapy_plan: ['exercise', 'An exercise sheet'],
  bp_monitor: ['vitals', 'A blood pressure reading'], glucose_meter: ['vitals', 'A blood sugar reading'], pulse_oximeter: ['vitals', 'An oxygen reading'], thermometer: ['vitals', 'A temperature'], scale: ['scale', 'A weight']
};
var GUESS_SHARES = [[1, 'All'], [0.75, '&frac34;'], [0.5, 'Half'], [0.25, 'A little']];

// "Not right?" choices: the same photo is read again as what the person picks.
function snapOthersRow(d) {
  var ks = (d.others || []).filter(function (k) { return SNAP_AS[k]; });
  if (!ks.length) return '';
  return '<div class="snap-others"><p class="muted">Not right? It could also be:</p><div class="chips">' + ks.map(function (k) { return '<button type="button" class="chip" onclick="snapAs(\'' + k + '\')">' + icon(SNAP_AS[k][0]) + ' ' + SNAP_AS[k][1] + '</button>'; }).join('') + '</div></div>';
}
function snapAs(kind) { if (S.snap) { S.snap.as = kind; S.snap.hint = null; snapAgain(); } }
// Reads the photos already taken once more, with what the person said about them.
function snapAgain() {
  var sn = S.snap; if (!sn || !sn.images.length) return;
  openSheet('<h2 style="margin-top:0">' + icon('camera') + ' Looking again</h2><div id="snapOut" aria-live="polite"></div>');
  snapRead(sn);
}

/* ---------- the guess card ---------- */
function guessShow(d) {
  var sc = d.scene, sn = S.snap;
  S.guess = { d: d, items: [sc.guess].concat(sc.alternates || []).slice(0, 4), i: 0, img: sn.images[sn.images.length - 1], when: S.guess && S.guess.sn === sn ? S.guess.when : new Date().toISOString(), sn: sn };
  guessRender();
}
function guessShare(it) {
  var p = it.portion; if (p == null || !(p > 0)) return 1;
  return GUESS_SHARES.map(function (s) { return s[0]; }).sort(function (a, b) { return Math.abs(a - p) - Math.abs(b - p); })[0];
}
function guessUntouched(it) { return it.kind !== 'output' && it.portion === 0; }
// One plain line per guess, used for the headline and for the less likely ones.
function guessLine(it) {
  var amt = it.amount_ml > 0 ? amountText(it.amount_ml) : '', share = guessShare(it);
  if (it.kind === 'output') return (OUTPUT_TYPES[it.output_type] || 'Output') + (amt ? ', about ' + amt : ', amount not clear') + (it.color ? ', ' + colorName(it.color) : '') + (it.clots ? ', clots' : '');
  var what = it.what || (it.kind === 'drink' ? 'a drink' : 'food');
  if (guessUntouched(it)) return what + (it.kind === 'drink' && amt ? ', ' + amt : '') + ', not ' + (it.kind === 'drink' ? 'drunk' : 'eaten') + ' yet';
  if (it.kind === 'drink') return 'Drank ' + (amt ? 'about ' + amountText(it.amount_ml * share) + ' of ' : share < 1 ? 'some of ' : '') + what;
  return 'Ate ' + (share === 1 ? 'all of' : share === 0.75 ? 'about three quarters of' : share === 0.5 ? 'about half of' : 'a little of') + ' ' + what;
}
// Leftovers of a meal that was photographed when served: add them to it instead of logging it twice.
function guessServed(it) {
  if (it.kind !== 'meal' || guessUntouched(it)) return null;
  var pid = S.snap.pid || null, now = Date.now();
  return (State.diary || []).filter(function (e) {
    var ago = now - new Date(e.eaten_at);
    return !e.deleted && e.entry_kind !== 'drink' && e.entry_kind !== 'output' && !e.plate_status && (e.photo_data || e.photo_path) && (e.for_profile_id || null) === pid && ago >= 0 && ago < 5 * 3600000;
  }).sort(function (a, b) { return a.eaten_at < b.eaten_at ? 1 : -1; })[0] || null;
}
function guessRender() {
  var g = S.guess, d = g.d, sc = d.scene, it = g.items[g.i], first = g.i === 0;
  var prof = State.profiles.find(function (p) { return p.id === S.snap.pid; });
  var how = { marks: 'read from the marks', label: 'from the size on the label', look: 'judged by eye' }[sc.basis] || '';
  var range = first && it.amount_ml > 0 && guessShare(it) === 1 && sc.low_ml != null && sc.high_ml > sc.low_ml ? 'likely ' + Math.round(sc.low_ml) + ' to ' + Math.round(sc.high_ml) + ' mL' : '';
  var why = it.kind === 'meal' || !(it.amount_ml > 0) ? '' : [first ? how : '', range].filter(Boolean).join(', ');
  var sure = !first ? ['', 'Your pick'] : sc.confidence === 'high' ? ['ok', 'Looks clear'] : sc.confidence === 'low' ? ['warn', 'Not sure, please check'] : ['', 'Best guess'];
  var served = guessServed(it), others = g.items.map(function (x, i) { return [x, i]; }).filter(function (p) { return p[1] !== g.i; });
  var verb = it.kind === 'drink' ? 'drunk' : 'eaten';
  var fields = it.kind === 'output'
    ? '<label>What</label><div class="chips" role="radiogroup" id="gType">' + Object.keys(OUTPUT_TYPES).filter(function (k) { return k !== 'none'; }).map(function (k) { return guessChip('gType', k, OUTPUT_TYPES[k], k === (it.output_type || 'urine')); }).join('') + '</div>' +
      amountField('gAmt', 'Amount', it.amount_ml) +
      '<label>Color (check by eye, photos shift colors)</label><div class="chips" role="radiogroup" id="gColor">' + OUTPUT_COLORS.map(function (c) { return guessChip('gColor', c[0], '<i style="background:' + c[2] + '"></i>' + c[1], c[0] === it.color, true); }).join('') + '</div>' +
      '<label class="check"><input id="gClots" type="checkbox"' + (it.clots ? ' checked' : '') + '> Clots</label>'
    : '<label for="gWhat">What</label><input id="gWhat" value="' + esc(it.what || '') + '">' + (it.kind === 'drink' ? amountField('gAmt', 'Amount when full', it.amount_ml) : '');
  // The share is the one thing a photo gets wrong most, so it stays in view.
  var share = it.kind === 'output' ? '' : '<label>How much was ' + verb + '?</label><div class="chips" role="radiogroup" id="gShare">' + GUESS_SHARES.map(function (s) { return guessChip('gShare', s[0], s[1], s[0] === guessShare(it)); }).join('') + '</div>' +
    (guessUntouched(it) ? '<p class="muted">' + (it.kind === 'drink' ? 'It looks full. Log it once it is drunk, or pick how much was.' : 'It looks untouched. Log it now, then add an after photo in the Diary to count only what was eaten.') + '</p>' : '');
  var needAmt = it.kind !== 'meal' && !(it.amount_ml > 0);
  openSheet('<h2 style="margin-top:0">' + icon((SNAP_AS[it.kind] || ['camera'])[0]) + ' Is this right?</h2>' +
    '<div class="guess"><img class="guess-pic" src="' + esc(g.img) + '" alt="Your photo"><div class="grow"><span class="badge ' + sure[0] + '">' + sure[1] + '</span><p class="guess-line">' + esc(guessLine(it)) + '</p>' + (prof ? '<p class="muted">For ' + esc(prof.person_name) + '</p>' : '') + (why ? '<p class="muted">' + esc(why.charAt(0).toUpperCase() + why.slice(1)) + '</p>' : '') + '</div></div>' +
    (sc.question && (sc.answers || []).length && first ? '<div class="note"><b>' + esc(sc.question) + '</b><div class="chips">' + sc.answers.slice(0, 4).map(function (a, i) { return '<button type="button" class="chip" onclick="guessAnswer(' + i + ')">' + esc(a) + '</button>'; }).join('') + '</div></div>' : '') +
    share +
    '<details class="more-filters guess-more"' + (needAmt ? ' open' : '') + '><summary>' + icon('chev') + ' Change the details</summary>' + fields +
      '<label for="gWhen">When</label><input id="gWhen" type="datetime-local" value="' + localDay(g.when) + 'T' + localTime(g.when) + '"></details>' +
    '<div class="btn-row"><button class="btn" id="gLog" onclick="guessSave()">' + icon('tick') + ' Log ' + (it.kind === 'output' ? 'output' : it.kind === 'drink' ? 'drink' : 'meal') + '</button><button class="btn ghost" onclick="closeSheet()">Cancel</button></div>' +
    (served ? '<div class="btn-row"><button class="btn ghost" onclick="guessLeftovers(\'' + served.id + '\')">' + icon('meal') + ' It is what is left of the ' + esc(localTime(served.eaten_at)) + ' meal</button></div>' : '') +
    (others.length ? '<h3>Less likely</h3><div class="guess-alts">' + others.map(function (p) { return '<button type="button" class="link-row" onclick="guessPick(' + p[1] + ')"><span class="sr-ico">' + icon((SNAP_AS[p[0].kind] || ['camera'])[0]) + '</span><span class="grow">' + esc(guessLine(p[0])) + '</span>' + icon('chev') + '</button>'; }).join('') + '</div>' : '') +
    snapOthersRow(d) +
    '<label for="gHint">None of these? Say what it is</label><div class="row"><input id="gHint" class="grow" placeholder="broth, about a cup" maxlength="200" onkeydown="if(event.key===\'Enter\')guessHint()"><button type="button" class="btn sm ghost" onclick="guessHint()">Look again</button></div>' +
    (sc.retake_tip ? '<p>' + icon('bulb') + ' ' + esc(sc.retake_tip) + '</p>' : '') +
    snapPageInputs() + '<div class="btn-row"><button class="btn ghost sm" onclick="document.getElementById(\'snapCam\').click()">' + icon('camera') + ' Take another photo</button></div><div id="snapOut" aria-live="polite"></div>');
}
function guessChip(group, v, label, on, toggle) { return '<button type="button" role="radio" aria-checked="' + !!on + '" class="chip' + (group === 'gColor' ? ' swatch' : '') + (on ? ' on' : '') + '" data-v="' + v + '" onclick="pickChip(\'' + group + '\',this' + (toggle ? ',true' : '') + ')">' + label + '</button>'; }
function guessWhen() { var w = document.getElementById('gWhen'), t = w && w.value ? new Date(w.value) : new Date(); return (isNaN(t) ? new Date() : t).toISOString(); }
function guessPick(i) {
  S.guess.when = guessWhen(); S.guess.i = i; guessRender();
  document.getElementById('sheetBody').scrollTop = 0;
  var b = document.getElementById('gLog'); if (b) b.focus({ preventScroll: true });
}
function guessAnswer(i) {
  var sc = S.guess.d.scene; S.guess.when = guessWhen();
  S.snap.as = S.guess.items[0].kind; S.snap.hint = sc.question + ' ' + sc.answers[i]; snapAgain();
}
function guessHint() {
  var t = document.getElementById('gHint').value.trim(); if (!t) return toast('Type what it is first');
  S.guess.when = guessWhen(); S.snap.as = null; S.snap.hint = t; snapAgain();
}
function guessLeftovers(id) { closeSheet(); saveAfterPhoto(id, S.guess.img); }

function guessSave() {
  var g = S.guess, it = g.items[g.i], pid = S.snap.pid || null, at = guessWhen();
  var el = function (id) { return document.getElementById(id); };
  var ml = it.kind === 'meal' ? null : readAmountMl('gAmt'), share = +chipValue('gShare') || 1;
  var what = it.kind === 'output' ? '' : el('gWhat').value.trim();
  if (it.kind !== 'output' && !what) return toast('What was it?');
  if (it.kind !== 'meal' && !(ml > 0)) { el('gAmt').closest('details').open = true; el('gAmt').focus(); return toast('How much? Type the amount.'); }
  // The amount keeps a note of where it came from, unless a person typed their own.
  var from = it.kind === 'meal' || el('gAmt').dataset.typed ? null : g.i === 0 && g.d.scene.basis === 'marks' ? 'Amount read from the photo' : 'Amount estimated from the photo';
  var e = { entry_kind: it.kind, eaten_at: at, for_profile_id: pid, recipe_id: null, portion_mult: share, volume_ml: ml, photo_data: g.img, eaten_note: from, estimate_source: 'estimate' };
  var est = Promise.resolve(), failed = function (err) { toast('Logged without an estimate: ' + err.message); };
  if (it.kind === 'output') {
    var type = chipValue('gType') || 'urine';
    Object.assign(e, { output_type: type, output_color: chipValue('gColor'), clots: el('gClots').checked, free_text: OUTPUT_TYPES[type], portion_mult: 1, estimate_source: 'output', confidence: null });
    Logic.NUTRIENTS.forEach(function (k) { e[k] = 0; });
  } else {
    e.free_text = what;
    if (it.kind === 'drink' && ZERO_CAL_DRINK.test(what)) { Logic.NUTRIENTS.forEach(function (k) { e[k] = 0; }); e.estimate_source = 'water'; e.confidence = 1; }
    else if (it.kind === 'drink' || guessUntouched(it)) est = estimateEntry(e, { text: what }).catch(failed);
    else {
      // The photo shows what is left, so it is the after photo: the estimate counts only what was eaten.
      delete e.photo_data;
      e.after_photo_data = g.img; e.portion_mult = 1; e.plate_status = 'leftovers';
      e.eaten_note = share === 1 ? 'All of it was eaten' : 'About ' + Math.round(share * 100) + '% of it was eaten';
      est = estimateEntry(e, { text: what }).catch(failed).then(function () { if (share === 1) { e.plate_status = 'finished'; e.eaten_note = null; } });
    }
  }
  closeSheet(); toast('Logging...');
  DB.meta('last_eater', pid || '');
  est.then(function () { return DB.put('diary_entries', e); }).then(function () { State.day = careDayOf(at); return loadAll(); })
    .then(function () { showScreen('diary'); toast(it.kind === 'output' ? 'Output logged' : it.kind === 'drink' ? 'Drink logged' : 'Meal logged'); if (Sync.enabled()) syncNow(); })
    .catch(function (err) { toast('Could not save: ' + err.message); });
}
