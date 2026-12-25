#!/usr/bin/env node
/* Unit tests for the pure modules (units.js, logic.js). Run: node scripts/logic-test.js */
'use strict';
var fs = require('fs');
var path = require('path');
var vm = require('vm');
var assert = require('assert');
var ctx = {};
vm.createContext(ctx);
ctx.window = {}; ctx.navigator = {};
['units.js', 'logic.js', 'scanner.js'].forEach(function (f) { vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js', f), 'utf8'), ctx); });
var Units = vm.runInContext('Units', ctx), Logic = vm.runInContext('Logic', ctx), Scanner = vm.runInContext('Scanner', ctx);
var n = 0;
function t(name, fn) { fn(); n++; console.log('  ok ' + name); }

t('parseLine fractions and prep', function () {
  var p = Units.parseLine('2 1/2 cups flour, sifted');
  assert.strictEqual(p.qty, 2.5); assert.strictEqual(p.unit, 'cups'); assert.strictEqual(p.name, 'flour'); assert.strictEqual(p.prep, 'sifted');
});
t('parseLine without unit keeps the word in the name', function () {
  var p = Units.parseLine('1 yellow onion, diced');
  assert.strictEqual(p.qty, 1); assert.strictEqual(p.unit, ''); assert.strictEqual(p.name, 'yellow onion');
});
t('covers converts units', function () {
  assert.ok(Units.covers(1, 'lb', 400, 'g'));
  assert.ok(!Units.covers(1, 'cup', 2, 'cups'));
  assert.ok(Units.covers(3, 'each', 2, ''));
  assert.ok(Units.covers(5, 'handful', 1, 'tsp')); // unknown units: presence counts
});
t('subtract stays in the pantry unit', function () {
  assert.ok(Math.abs(Units.subtract(2, 'lb', 1.5, 'lb') - 0.5) < 1e-9);
  assert.ok(Math.abs(Units.subtract(1, 'cup', 8, 'tbsp') - 0.5) < 0.01);
  assert.strictEqual(Units.subtract(1, 'each', 3, 'each'), 0);
});
t('normalizeName folds plurals and descriptors', function () {
  assert.strictEqual(Units.normalizeName('Fresh Carrots (organic)'), 'carrot');
});
t('ingredientMatch uses aliases', function () {
  var ings = [{ id: 'a', name: 'yellow onion', aliases: ['yel onion'] }];
  assert.strictEqual(Logic.ingredientMatch('YEL ONION', ings).id, 'a');
  assert.strictEqual(Logic.ingredientMatch('onions', ings).id, 'a');
});
t('coverage ignores optional lines', function () {
  var lines = [{ id: 1, ingredient_id: 'x', qty: 1, unit: 'cup' }, { id: 2, ingredient_id: 'y', qty: 1, unit: '', optional: true }];
  var c = Logic.coverage(lines, { x: [{ qty: 2, unit: 'cups' }] });
  assert.strictEqual(c.pct, 100);
  c = Logic.coverage(lines, {});
  assert.strictEqual(c.pct, 0); assert.strictEqual(c.missing.length, 1);
});
t('profile fit flags hard and soft rules', function () {
  var lines = [{ ingredient_id: 'soy' }];
  var fit = Logic.fitForProfile(lines, { sodium_mg: 900 }, [
    { kind: 'limit_nutrient', nutrient: 'sodium_mg', max_per_serving: 500, severity: 'soft' },
  ], { soy: { name: 'soy sauce' } });
  assert.strictEqual(fit.level, 'warn');
  fit = Logic.fitForProfile(lines, {}, [{ kind: 'avoid_ingredient', ingredient_id: 'soy', severity: 'hard' }], { soy: { name: 'soy sauce' } });
  assert.strictEqual(fit.level, 'bad');
});
t('recipe nutrition per serving', function () {
  var r = Logic.recipeNutrition({ servings: 2 }, [{ ingredient_id: 'o', qty: 200, unit: 'g' }], { o: { name: 'oats', kcal_100g: 400, sodium_mg: 10 } });
  assert.strictEqual(r.perServing.kcal, 400); assert.strictEqual(r.perServing.sodium_mg, 10);
});
t('restock: below par and frequently used', function () {
  var now = Date.now();
  var usage = { e: [0, 1, 2, 3].map(function (i) { return { event: 'cooked', qty: 2, at: new Date(now - i * 864e5).toISOString() }; }) };
  var s = Logic.restockSuggestions([{ ingredient_id: 'm', qty: 1, par_qty: 2 }, { ingredient_id: 'e', qty: 1 }], usage, { m: {}, e: {} });
  assert.strictEqual(s.length, 2);
});
t('volume-measured dry goods use density', function () {
  var r = Logic.recipeNutrition({ servings: 1 }, [{ ingredient_id: 'o', qty: 0.5, unit: 'cup' }], { o: { name: 'rolled oats', kcal_100g: 379 } });
  assert.ok(r.perServing.kcal > 130 && r.perServing.kcal < 180, 'half cup oats ~150 kcal, got ' + r.perServing.kcal);
});
t('a pinch of salt is tiny', function () {
  var p = Units.parseLine('1 pinch salt');
  assert.strictEqual(p.unit, 'pinch'); assert.strictEqual(p.name, 'salt');
  var r = Logic.recipeNutrition({ servings: 1 }, [{ ingredient_id: 's', qty: 1, unit: 'pinch' }], { s: { name: 'salt', kcal_100g: 0, sodium_mg: 38758 } });
  assert.ok(r.perServing.sodium_mg < 200, 'got ' + r.perServing.sodium_mg);
});
t('barcode check digits', function () {
  assert.ok(Scanner.validGtin('036000291452')); // UPC-A
  assert.ok(Scanner.validGtin('4006381333931')); // EAN-13
  assert.ok(Scanner.validGtin('96385074')); // EAN-8
  assert.ok(!Scanner.validGtin('036000291453')); // one digit off
  assert.ok(!Scanner.validGtin('12'));
  assert.ok(!Scanner.validGtin('ABC-123'));
});
t('UPC-E expands to UPC-A before validation', function () {
  assert.strictEqual(Scanner.expandUpcE('04252614'), '042100005264');
  assert.strictEqual(Scanner.expandUpcE('04252615'), null); // wrong check digit
  assert.strictEqual(JSON.stringify(Scanner.candidates('04252614', 'upc_e')), JSON.stringify(['042100005264']));
  assert.strictEqual(JSON.stringify(Scanner.candidates('04252614', 'ean_8')), JSON.stringify([])); // not a valid EAN-8
});
t('typed 8-digit codes try every valid reading', function () {
  assert.strictEqual(JSON.stringify(Scanner.candidates('04252614')), JSON.stringify(['042100005264']));
  assert.strictEqual(JSON.stringify(Scanner.candidates('96385074')), JSON.stringify(['96385074']));
  assert.strictEqual(JSON.stringify(Scanner.candidates('036000291452', 'upc_a')), JSON.stringify(['036000291452']));
  assert.strictEqual(JSON.stringify(Scanner.candidates('12345')), JSON.stringify([]));
  assert.strictEqual(JSON.stringify(Scanner.candidates('ABC-1234', 'code_128')), JSON.stringify(['ABC-1234']));
});
t('equivalent GTINs match, other codes match exactly', function () {
  assert.ok(Scanner.sameProduct('036000291452', '0036000291452'));
  assert.ok(Scanner.sameProduct('0036000291452', '00036000291452'));
  assert.ok(!Scanner.sameProduct('036000291452', '4006381333931'));
  assert.ok(Scanner.sameProduct('ABC-1234', 'ABC-1234'));
  assert.ok(!Scanner.sameProduct('036000291452', null));
});
// Arrays from the vm context compare by JSON.
function pagesOf(groups) { return JSON.parse(JSON.stringify(groups.map(function (x) { return x.pages; }))); }
t('stitchPages: stand-alone cards stay separate', function () {
  var g = Logic.stitchPages([{}, {}, {}]);
  assert.deepStrictEqual(pagesOf(g), [[0], [1], [2]]);
  assert.ok(g.every(function (x) { return x.complete; }));
});
t('stitchPages: a cut-off page joins the next page (or the one before)', function () {
  var P = function (s, e) { return { starts_mid: s, ends_incomplete: e }; };
  assert.deepStrictEqual(pagesOf(Logic.stitchPages([P(0, 1), P(1, 0), P(0, 0)])), [[0, 1], [2]]);
  assert.deepStrictEqual(pagesOf(Logic.stitchPages([P(1, 0), P(0, 1)])), [[1, 0]]);
  var three = Logic.stitchPages([P(0, 1), P(1, 1), P(1, 0)]);
  assert.deepStrictEqual(pagesOf(three), [[0, 1, 2]]); assert.ok(three[0].complete);
});
t('stitchPages: far-apart pieces join only when unambiguous', function () {
  var P = function (s, e) { return { starts_mid: s, ends_incomplete: e }; };
  assert.deepStrictEqual(pagesOf(Logic.stitchPages([P(0, 1), P(0, 0), P(1, 0)])), [[0, 2], [1]]);
  var amb = Logic.stitchPages([P(0, 1), P(0, 0), P(0, 1), P(0, 0), P(1, 0), P(1, 0)]);
  assert.strictEqual(amb.length, 6); // two open recipes, two loose pages: leave all for review
  assert.strictEqual(amb.filter(function (x) { return !x.complete; }).length, 4);
});
t('stitchPages: skipped photos keep their place and join nothing', function () {
  var P = function (s, e) { return { starts_mid: s, ends_incomplete: e }; }, X = { skip: true };
  // open A, skip, loose B, skip, open C, skip, loose D: two open and two loose, so nothing joins
  var g = Logic.stitchPages([P(0, 1), X, P(1, 0), X, P(0, 1), X, P(1, 0)]);
  assert.deepStrictEqual(pagesOf(g), [[0], [2], [4], [6]]);
  assert.deepStrictEqual(pagesOf(Logic.stitchPages([P(0, 1), X, P(1, 0)])), [[0, 2]]); // one each: still joined
});
t('stitchPages: missing first page, rest reversed, still one piece', function () {
  var P = function (s, e) { return { starts_mid: s, ends_incomplete: e }; };
  var g = Logic.stitchPages([P(1, 0), P(1, 1)]); // last page, then middle page
  assert.deepStrictEqual(pagesOf(g), [[1, 0]]); assert.ok(!g[0].complete);
});
// Minimal JPEG: SOI, APP1 Exif with IFD0 -> ExifIFD -> DateTimeOriginal (little-endian).
function exifJpeg(when) {
  var tiff = [0x49, 0x49, 0x2A, 0x00, 8, 0, 0, 0,
    1, 0, 0x69, 0x87, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0,
    1, 0, 0x03, 0x90, 2, 0, 20, 0, 0, 0, 44, 0, 0, 0, 0, 0, 0, 0];
  for (var k = 0; k < 19; k++) tiff.push(when.charCodeAt(k)); tiff.push(0);
  var app1 = [0x45, 0x78, 0x69, 0x66, 0, 0].concat(tiff), len = app1.length + 2;
  return new Uint8Array([0xFF, 0xD8, 0xFF, 0xE1, len >> 8, len & 255].concat(app1, [0xFF, 0xDA, 0, 2])).buffer;
}
t('exifTakenAt reads DateTimeOriginal and ignores JPEGs without it', function () {
  assert.strictEqual(Logic.exifTakenAt(exifJpeg('2026:11:03 14:05:09')), Date.UTC(2026, 10, 3, 14, 5, 9));
  assert.ok(Logic.exifTakenAt(exifJpeg('2026:11:03 14:05:09')) < Logic.exifTakenAt(exifJpeg('2026:11:03 14:05:30')));
  assert.strictEqual(Logic.exifTakenAt(new Uint8Array([0xFF, 0xD8, 0xFF, 0xDA, 0, 2]).buffer), null);
  assert.strictEqual(Logic.exifTakenAt(new Uint8Array([1, 2, 3]).buffer), null);
});
t('exactIngredient only accepts the exact name or an alias', function () {
  var ings = [{ name: 'butter', aliases: ['salted butter'] }];
  assert.strictEqual(Logic.exactIngredient('Butter', ings).name, 'butter');
  assert.strictEqual(Logic.exactIngredient('salted butter', ings).name, 'butter');
  assert.strictEqual(Logic.exactIngredient('butternut squash', ings), null);
  assert.ok(Logic.ingredientMatch('butternut squash', ings)); // the fuzzy matcher would have taken it
});
/* ---------- fluid balance and weight ---------- */
var OZ = Logic.ML_PER.oz;
function at(h, m, dayOffset) { var d = new Date(2026, 10, 23 + (dayOffset || 0), h, m || 0); return d.toISOString(); }
t('units: oz, mL, grams and cups convert to mL', function () {
  assert.strictEqual(Math.round(Logic.toMl(16, 'oz')), 473);
  assert.strictEqual(Logic.toMl(235, 'g'), 235);
  assert.strictEqual(Math.round(Logic.toMl(1, 'cup')), 237);
  assert.strictEqual(Logic.toMl(-3, 'oz'), 0);
  assert.strictEqual(Math.round(Logic.fromMl(473, 'oz')), 16);
  assert.strictEqual(Math.round(Logic.toLb(70, 'kg') * 10) / 10, 154.3);
});
t('careDay: a 12:30 am entry belongs to the day before with a 6 am start', function () {
  assert.strictEqual(Logic.careDay(at(0, 30, 1), 6), '2026-11-23');
  assert.strictEqual(Logic.careDay(at(6, 0, 1), 6), '2026-11-24');
  assert.strictEqual(Logic.careDay(at(23, 59), 0), '2026-11-23');
});
t('fluidBalance: tonight\'s log (water, coffee, soup, water in; three outputs)', function () {
  var day = [
    { entry_kind: 'drink', volume_ml: 16 * OZ, portion_mult: 1, kcal: 0 },
    { entry_kind: 'drink', volume_ml: 16 * OZ, portion_mult: 1, kcal: 5 },
    { entry_kind: 'output', output_type: 'urine', output_color: 'dark_yellow', volume_ml: 19 * OZ, portion_mult: 1 },
    { entry_kind: 'meal', free_text: 'Progresso garden vegetable', fluid_ml: 8 * OZ, portion_mult: 1, kcal: 80 },
    { entry_kind: 'output', output_type: 'urine', volume_ml: 2 * OZ, portion_mult: 1 },
    { entry_kind: 'drink', volume_ml: 3 * OZ, portion_mult: 1 },
    { entry_kind: 'output', output_type: 'urine', output_color: 'pink_red', volume_ml: 4 * OZ, portion_mult: 1 },
    { entry_kind: 'drink', volume_ml: 99 * OZ, portion_mult: 1, deleted: true }
  ];
  var b = Logic.fluidBalance(day);
  assert.strictEqual(Math.round(b.inMl / OZ), 43);
  assert.strictEqual(Math.round(b.outMl / OZ), 25);
  assert.strictEqual(Math.round(b.netMl / OZ), 18);
  assert.strictEqual(Math.round(b.foodMl / OZ), 8);
  assert.strictEqual(b.flags.length, 1); assert.deepEqual(b.flags[0].reasons, ['pink or red']);
  // Outputs never add calories.
  assert.strictEqual(Logic.dayTotals(day.filter(function (e) { return !e.deleted; })).kcal, 85);
});
t('fluid from a meal follows servings and what was left on the plate', function () {
  assert.strictEqual(Logic.fluidIn({ fluid_ml: 200, portion_mult: 2 }), 400);
  assert.strictEqual(Logic.fluidIn({ fluid_ml: 200, portion_mult: 1, plate_status: 'leftovers', kcal: 50, served_kcal: 100 }), 100);
  assert.strictEqual(Logic.fluidIn({ entry_kind: 'drink', volume_ml: 240, portion_mult: 0.5 }), 120);
});
t('output flags: clots, cola color, could not go', function () {
  assert.deepEqual(Logic.outputFlags({ entry_kind: 'output', output_type: 'urine', output_color: 'cola', clots: true }), ['cola-colored', 'clots']);
  assert.deepEqual(Logic.outputFlags({ entry_kind: 'output', output_type: 'none' }), ['tried but could not go']);
  assert.deepEqual(Logic.outputFlags({ entry_kind: 'drink', output_color: 'cola' }), []);
});
t('weights: morning readings only, change since yesterday and over a week, alerts only when set', function () {
  var P = 'p1', ws = [
    { kind: 'weight', for_profile_id: P, standard: true, value: 150, unit: 'lb', taken_at: at(6, 30, -7) },
    { kind: 'weight', for_profile_id: P, standard: true, value: 151, unit: 'lb', taken_at: at(6, 40, -1) },
    { kind: 'weight', for_profile_id: P, standard: false, value: 160, unit: 'lb', taken_at: at(18, 0, -1) },
    { kind: 'weight', for_profile_id: P, standard: true, value: 154.5, unit: 'lb', taken_at: at(6, 35) },
    { kind: 'weight', for_profile_id: 'other', standard: true, value: 200, unit: 'lb', taken_at: at(6, 35) }
  ];
  var c = Logic.weightChange(ws, P, '2026-11-23', 6);
  assert.strictEqual(c.lb, 154.5); assert.strictEqual(c.sincePrev, 3.5); assert.strictEqual(c.prevDays, 1); assert.strictEqual(c.sinceWeek, 4.5);
  assert.deepEqual(Logic.weightFlags(c, {}), []);
  assert.deepEqual(Logic.weightFlags(c, { weight_alert_day_lb: 3, weight_alert_week_lb: 5 }), ['up 3.5 lb since yesterday morning']);
  assert.strictEqual(Logic.weightChange(ws, P, '2026-11-21', 6), null);
});
t('fluid suggestions for soup, Jell-O, ice chips; none for toast', function () {
  assert.strictEqual(Logic.suggestFluidMl('Progresso garden vegetable soup'), 237);
  assert.strictEqual(Logic.suggestFluidMl('lime Jell-O', 120), 120);
  assert.strictEqual(Logic.suggestFluidMl('ice chips', 240), 120);
  assert.strictEqual(Logic.suggestFluidMl('buttered toast'), 0);
});
t('medPlan: due, overdue, later, marked; stopped and not-started meds drop out; as-needed is separate', function () {
  var meds = [
    { id: 'a', kind: 'medication', title: 'Furosemide', fields: { slots: 'morning,evening' } },
    { id: 'b', kind: 'medication', title: 'Amlodipine', fields: { slots: 'morning', stop: '2026-11-20' } },
    { id: 'c', kind: 'medication', title: 'Insulin', fields: { slots: 'bedtime', start: '2026-11-30' } },
    { id: 'd', kind: 'medication', title: 'Tylenol', fields: { slots: 'prn' } }
  ];
  var doses = [{ id: 'x', kind: 'dose', updated_at: '2026-11-23T14:00:00Z', fields: { med_id: 'a', day: '2026-11-23', slot: 'morning', status: 'given' } },
    { id: 'y', kind: 'dose', fields: { med_id: 'd', day: '2026-11-23', slot: 'prn', status: 'given' } }];
  var p = Logic.medPlan(meds, [], '2026-11-23', 10.5);
  assert.deepEqual(p.map(function (r) { return r.med.id + ':' + r.slot + ':' + r.state; }), ['a:morning:overdue', 'a:evening:later']);
  assert.strictEqual(Logic.medPlan(meds, [], '2026-11-23', 7.5)[0].state, 'due');
  assert.strictEqual(Logic.medPlan(meds, doses, '2026-11-23', 10.5)[0].state, 'given');
  assert.strictEqual(Logic.medPlan(meds, [], '2026-11-30', 22).filter(function (r) { return r.med.id === 'c'; })[0].state, 'due');
  assert.strictEqual(Logic.prnDoses(doses, 'd', '2026-11-23').length, 1);
});
t('medPlan: a medicine set for 6:30 is due at 5:45 and overdue at 8:45; blank uses the slot hour', function () {
  var m = [{ id: 'a', title: 'Levothyroxine', fields: { slots: 'morning,evening', slot_times: { morning: '06:30' } } }];
  assert.strictEqual(Logic.slotHour(m[0], 'morning'), 6.5);
  assert.strictEqual(Logic.slotHour(m[0], 'evening'), 17);
  assert.strictEqual(Logic.medPlan(m, [], '2026-11-23', 5.75)[0].state, 'due');
  assert.strictEqual(Logic.medPlan(m, [], '2026-11-23', 8.75)[0].state, 'overdue');
  assert.strictEqual(Logic.medPlan(m, [], '2026-11-23', 8.75)[0].time, '06:30');
});
t('in care elsewhere: doses inside a stay are covered, not overdue; the edges follow the clock', function () {
  var meds = [{ id: 'a', title: 'Furosemide', fields: { slots: 'morning,evening' } }];
  var at = function (d, h) { return new Date(2026, 10, d, h, 0).toISOString(); };
  var open = [{ org: 'St. Mary', from_at: at(23, 14), to_at: null }];
  var states = function (day, hour, stays, doses) { return Logic.medPlan(meds, doses || [], day, hour, stays, 6).map(function (r) { return r.state; }); };
  // Admitted at 2 pm: the morning dose was home's, the evening one is theirs.
  assert.deepEqual(states('2026-11-23', 20, open), ['overdue', 'covered']);
  assert.deepEqual(states('2026-11-25', 22, open), ['covered', 'covered']);
  assert.strictEqual(Logic.medPlan(meds, [], '2026-11-25', 22, open, 6)[0].stay.org, 'St. Mary');
  assert.strictEqual(Logic.stayOpen(open).org, 'St. Mary');
  // Home at noon on the 26th: that morning was covered, the evening is home's again.
  var done = [{ org: 'St. Mary', from_at: at(23, 14), to_at: at(26, 12) }];
  assert.strictEqual(Logic.stayOpen(done), null);
  assert.deepEqual(states('2026-11-26', 20, done), ['covered', 'overdue']);
  assert.deepEqual(states('2026-11-27', 20, done), ['overdue', 'overdue']);
  // A dose someone did mark keeps its own state; no stays behaves as before.
  var given = [{ id: 'x', updated_at: at(25, 8), occurred_at: at(25, 8), fields: { med_id: 'a', day: '2026-11-25', slot: 'morning', status: 'given' } }];
  assert.deepEqual(states('2026-11-25', 22, open, given), ['given', 'covered']);
  assert.deepEqual(states('2026-11-25', 22), ['overdue', 'overdue']);
  // Timing review counts those days as covered, not as unmarked.
  var r = Logic.doseTiming(meds[0], [], 'evening', ['2026-11-22', '2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'], 6, done);
  assert.deepEqual([r.unmarked, r.covered], [2, 3]);
});
t('doseTiming: typical time, late (2h+), skipped and unmarked over a week', function () {
  var med = { id: 'a', fields: { slots: 'morning' } }, days = [], doses = [];
  for (var i = 0; i < 7; i++) days.push('2026-11-' + (16 + i));
  var times = [[8, 10], [9, 40], [10, 5], [8, 30], null, 'skipped', [10, 30]];
  times.forEach(function (t, i) {
    if (t === null) return;
    var d = new Date(2026, 10, 16 + i, t === 'skipped' ? 8 : t[0], t === 'skipped' ? 0 : t[1]);
    doses.push({ id: 'd' + i, updated_at: d.toISOString(), occurred_at: d.toISOString(), fields: { med_id: 'a', day: days[i], slot: 'morning', status: t === 'skipped' ? 'skipped' : 'given' } });
  });
  var r = Logic.doseTiming(med, doses, 'morning', days, 6);
  assert.deepEqual([r.scheduled, r.given, r.skipped, r.unmarked, r.late, r.typical, r.earliest, r.latest], ['08:00', 5, 1, 1, 2, '09:40', '08:10', '10:30']);
});
t('labelCues: finds timing rules in label text and keeps the sentence', function () {
  var c = Logic.labelCues('Take on an empty stomach, 30 to 60 minutes before breakfast. Take at least 4 hours before or after calcium or iron supplements. Take it at the same time every day.');
  assert.deepEqual(c.map(function (x) { return x.cue; }), ['empty_stomach', 'separate', 'same_time']);
  assert.ok(/empty stomach/.test(c[0].sentence));
  assert.deepEqual(Logic.labelCues('Take with food.').map(function (x) { return x.cue; }), ['with_food']);
  assert.deepEqual(Logic.labelCues(''), []);
});
t('patterns: BP after late evening doses only shows with 3+ mornings of each kind', function () {
  var med = { id: 'e', fields: { slots: 'evening' } }, days = [], doses = [], ms = [];
  for (var i = 0; i < 9; i++) days.push('2026-11-' + (10 + i));
  days.forEach(function (day, i) {
    var late = i % 2 === 1;
    var given = new Date(2026, 10, 10 + i, late ? 20 : 17, late ? 30 : 10);
    doses.push({ id: 'x' + i, updated_at: given.toISOString(), occurred_at: given.toISOString(), fields: { med_id: 'e', day: day, slot: 'evening', status: 'given' } });
    if (i < 8) ms.push({ kind: 'blood_pressure', value: late ? 160 : 140, value2: 80, taken_at: new Date(2026, 10, 11 + i, 8, 0).toISOString() });
  });
  var ps = Logic.patterns({ measurements: ms, meds: [med], doses: doses, diary: [] }, null, days, 6);
  var bp = ps.filter(function (p) { return p.key === 'bp_evening'; })[0];
  assert.strictEqual(bp.enough, true); assert.strictEqual(bp.diff, 20); assert.strictEqual(bp.n, 8);
  var few = Logic.patterns({ measurements: ms.slice(0, 3), meds: [med], doses: doses, diary: [] }, null, days, 6)[0];
  assert.strictEqual(few.enough, false);
});
t('parseBpMeasurement: standard Bluetooth reading with time, pulse, user and irregular pulse', function () {
  // flags 0x1E: mmHg, timestamp, pulse, user id, status. 142/80 (MAP 101), 2026-11-23 08:30:05, pulse 96, user 1, irregular pulse.
  var bytes = [0x1E, 142, 0x00, 80, 0x00, 101, 0x00, 0xEA, 0x07, 11, 23, 8, 30, 5, 96, 0x00, 1, 0x04, 0x00];
  var r = Logic.parseBpMeasurement(bytes);
  assert.deepEqual([r.sys, r.dia, r.map, r.pulse, r.user, r.irregular, r.movement, r.unit], [142, 80, 101, 96, 1, true, false, 'mmHg']);
  assert.deepEqual(r.time, { y: 2026, mo: 11, d: 23, h: 8, mi: 30, s: 5 });
  var plain = Logic.parseBpMeasurement([0x00, 120, 0x00, 70, 0x00, 87, 0x00]);
  assert.deepEqual([plain.sys, plain.dia, plain.time, plain.pulse, plain.irregular], [120, 70, null, null, false]);
  // kPa: 16.0 kPa = mantissa 160, exponent -1 (0xF0A0) -> 120 mmHg
  assert.strictEqual(Logic.parseBpMeasurement([0x01, 0xA0, 0xF0, 0x6C, 0xF0, 0x74, 0xF0]).sys, 120);
});
t('upcoming: visits, follow-ups, yearly and monthly days, refills, within the window only', function () {
  var day = function (iso) { return iso.slice(0, 10); };
  var rs = [
    { id: 'v', kind: 'visit', title: 'Kidney doctor', occurred_at: '2026-11-25T15:00:00Z', fields: { next_appt: '2026-12-30T15:00:00Z' } },
    { id: 'b', kind: 'event', title: 'Birthday', occurred_at: '1940-12-01T12:00:00Z', fields: { repeat: 'Every year' } },
    { id: 'm', kind: 'event', title: 'Labs', occurred_at: '2026-01-28T12:00:00Z', fields: { repeat: 'Every month' } },
    { id: 'o', kind: 'event', title: 'Old', occurred_at: '2026-11-01T12:00:00Z', fields: {} },
    { id: 'r', kind: 'medication', title: 'Furosemide', fields: { refill_on: '2026-11-24' } }
  ];
  var u = Logic.upcoming(rs, '2026-11-23', 14, day);
  assert.deepEqual(u.map(function (x) { return x.day + ' ' + x.title + ' ' + x.inDays; }), ['2026-11-24 Refill: Furosemide 1', '2026-11-25 Kidney doctor 2', '2026-11-28 Labs 5', '2026-12-01 Birthday 8']);
});

t('mergeMeds: a forced merge joins times, sources and names, flags a strength clash, and is caught next time', function () {
  var keep = { id: 'k', title: 'Furosemide', fields: { dose: '40 mg', slots: 'morning', start: '2026-11-01', sources: [{ type: 'list', said: 'furosemide 40 mg AM' }] } };
  var drop = { id: 'd', title: 'Lasix 20 mg', fields: { slots: 'morning,evening', slot_times: { evening: '18:00' }, purpose: 'water pill', instructions: 'Take with breakfast' } };
  assert.strictEqual(Logic.medSame(Logic.medBrief(keep), Logic.medBrief(drop)), false);
  var m = Logic.mergeMeds(keep, drop), f = m.fields;
  assert.strictEqual(m.caught, false);
  assert.deepEqual([f.dose, f.slots, f.purpose, f.instructions, f.slot_times.evening], ['40 mg', 'morning,evening', 'water pill', 'Take with breakfast', '18:00']);
  assert.strictEqual(f.start, undefined, 'the other one had no start, so the merged one has none');
  assert.deepEqual(f.also_called, ['Lasix 20 mg']);
  assert.deepEqual(f.sources.map(function (s) { return s.type + ':' + s.said; }), ['list:furosemide 40 mg AM', 'form:Lasix 20 mg']);
  assert.ok(/Strength differs: Furosemide 40 mg, Lasix 20 mg \(merged/.test(m.clash) && f.check === m.clash);
  assert.strictEqual(keep.fields.slots, 'morning', 'the saved record is not changed in place');
  // The remembered name makes the duplicate check pair a new "Lasix" entry by itself.
  var again = Logic.reconcileMeds([{ id: 'k', title: 'Furosemide', fields: f }, { id: 'n', title: 'Lasix', fields: {} }], '2026-11-25');
  assert.deepEqual(again.duplicates, [['k', 'n']]);
  // Same generic: the check had it, so the merge is not a forced one.
  assert.strictEqual(Logic.mergeMeds({ title: 'Lasix', fields: { generic: 'furosemide' } }, { title: 'Furosemide 40 mg', fields: {} }).caught, true);
});
t('medKey: store brands and marketing words do not hide the medicine; vitamins keep their letter', function () {
  assert.deepEqual(['Low Dose Aspirin (H-E-B)', 'Aspirin 81 mg', 'H-E-B Ultra Strength Probiotic (20 billion live cells)', 'Furosemide 40 mg tablet', 'Vitamin D3 1000 IU', 'Vitamin B12', 'Equate Extra Strength Acetaminophen', ''].map(Logic.medKey),
    ['aspirin', 'aspirin', 'probiotic', 'furosemide', 'vitamind3', 'vitaminb12', 'acetaminophen', '']);
  var r = Logic.reconcileMeds([{ id: 'a', title: 'Low Dose Aspirin (H-E-B)', fields: { dose: '81 mg', slots: 'morning' } }, { id: 'b', title: 'Aspirin', fields: { dose: '81 mg', slots: 'morning' } },
    { id: 'c', title: 'Vitamin D', fields: { slots: 'morning' } }, { id: 'd', title: 'Vitamin C', fields: { slots: 'morning' } }], '2026-11-25');
  assert.deepEqual(r.duplicates, [['a', 'b']]);
});
t('medTimingIssues: no time of day, and times that disagree with the words, each with a fix when there is one answer', function () {
  assert.deepEqual(['twice a day', 'BID', '1 tablet 2x a day', 'every 8 hours', 'once daily', 'Once a day, by mouth', 'QID', '40 mg', 'every 5 hours', 'AM and PM'].map(Logic.medFrequency), [2, 2, 2, 3, 1, 1, 4, null, null, null]);
  var t = function (f) { return Logic.medTimingIssues({ title: 'X', fields: f }).map(function (i) { return i.key + ':' + i.fix; }); };
  assert.deepEqual(t({ slots: 'morning', when: 'Twice a day' }), ['freq:morning,evening']);
  assert.deepEqual(t({ slots: 'bedtime', when: 'Twice a day' }), ['freq:null'], 'bedtime is not half of morning and evening, so it asks');
  assert.deepEqual(t({ slots: 'morning,evening', when: 'Once daily (2 capsules together)' }), ['freq:null']);
  assert.deepEqual(t({ slots: 'morning,evening', when: 'Twice a day' }), []);
  assert.deepEqual(t({ slots: 'morning,prn', dose: '1 tablet once a day' }), []);
  assert.deepEqual(t({ dose: '100 mcg tablet' }), ['no_time:null']);
  assert.deepEqual(t({ when: 'three times a day' }), ['no_time:morning,noon,evening']);
  assert.deepEqual(t({ slots: 'prn' }), []);
  // Saved as it is: not asked again until the dose or times change.
  var kept = { slots: 'morning', when: 'Twice a day' }; kept.timing_ok = Logic.medSig(kept);
  assert.deepEqual(t(kept), []);
  assert.deepEqual(t(Object.assign({}, kept, { when: 'Three times a day' })), ['freq:morning,noon,evening']);
  var none = {}; none.timing_ok = Logic.medSig(none); assert.deepEqual(t(none), []);
  // "2 tablets" at two times of day: each time, or in total?
  var q = Logic.medTimingIssues({ title: 'amlodipine 2.5 mg tablet', fields: { dose: '2 tablets (2.5 mg each)', slots: 'morning,evening', when: 'Twice a day' } });
  assert.deepEqual(q.map(function (i) { return i.key; }), ['per_dose']);
  assert.deepEqual(q[0].options, [{ label: '2 each time (4 a day)', per_dose: 2 }, { label: '1 each time (2 a day)', per_dose: 1 }]);
  assert.deepEqual(t({ dose: '2 tablets', slots: 'morning,evening', per_dose: 1 }), []);
  assert.deepEqual(t({ dose: '3 capsules', slots: 'morning,evening' }).length, 1);
  assert.deepEqual(t({ dose: '2 tablets', slots: 'morning' }), [], 'one time of day is not ambiguous');
  assert.strictEqual(Logic.medGive({ per_dose: 2 }), '2 each time');
  var r = Logic.reconcileMeds([{ id: 'a', title: 'Amiodarone', fields: { slots: 'morning', when: 'Twice a day' } }], '2026-11-25');
  assert.ok(r.items[0].issues.some(function (i) { return i.level === 'warn' && /twice a day, but 1 time of day is picked/.test(i.text); }));
});
t('noteOffers: lab numbers, a new medicine and an admission are found in a typed note; plain sentences offer nothing', function () {
  var o = Logic.noteOffers('Added antibiotic for u t I and referred to primary HEMOGLOBIN @ 8 GFR @ 11');
  assert.deepEqual(o.labs, [{ test: 'eGFR', value: 11 }, { test: 'Hemoglobin', value: 8 }]);
  assert.deepEqual(o.meds, [{ name: 'Antibiotic', strength: null }]);
  assert.strictEqual(o.stay, null);
  var s = Logic.noteOffers("Called ambulance - Memaw very weak she said 'feeling very very sick' and having trouble speaking taken to North Central Baptist and admitted overnight");
  assert.deepEqual([s.stay.org, s.labs.length, s.meds.length], ['North Central Baptist', 0, 0]);
  assert.strictEqual(Logic.noteOffers('She was admitted last night.').stay.org, null);
  assert.strictEqual(Logic.noteOffers('Went to Connally Urgent Care, sent home.').stay, null, 'a visit that is not an admission is not a stay');
  assert.deepEqual(Logic.noteOffers('Dr. Lee started lisinopril 10 mg and gave her a steroid. Potassium was 5.4, A1c 7.2, creatinine: 3.1').meds, [{ name: 'Lisinopril', strength: '10 mg' }, { name: 'Steroid', strength: null }]);
  assert.deepEqual(Logic.noteOffers('Potassium was 5.4, A1c 7.2, creatinine: 3.1').labs.map(function (l) { return l.test + ' ' + l.value; }), ['Creatinine 3.1', 'Potassium 5.4', 'A1c 7.2']);
  ['Very helpful with physically assisting her and changing.', 'Started feeling better after lunch, added a pillow.', 'Nurse checked sodium intake and gave her water.', 'BP 120/80 at 9:30, glucose check at 11/25', 'Opted not to discharge, cleaned Foley and checked for blockage.']
    .forEach(function (t) { assert.strictEqual(Logic.noteOffers(t).any, false, t); });
  // Spoken words: no capitals or punctuation to lean on.
  var v = Logic.noteOffers('the nurse said her hemoglobin was 8 and her gfr is 11 and they started her on cephalexin and she got admitted to north central baptist');
  assert.deepEqual([v.labs.map(function (l) { return l.test + ' ' + l.value; }).join(), v.meds.map(function (m) { return m.name; }).join(), v.stay.org], ['eGFR 11,Hemoglobin 8', 'Cephalexin', 'North Central Baptist']);
  assert.strictEqual(Logic.noteOffers('she was admitted to the hospital last night').stay.org, null);
  var n = Logic.noteOffersNew('GFR 11. Hemoglobin 8. Later: started cephalexin', 'GFR 11. Hemoglobin 8.');
  assert.deepEqual([n.labs.length, n.meds.map(function (m) { return m.name; }).join()], [0, 'Cephalexin']);
});
t('repointPlan: questions, their time changes and drafted schedule lines follow a merged medicine', function () {
  var qs = { status: 'to_ask', questions: [{ text: 'Earlier?', med_id: 'd', change: { med_id: 'd', slot: 'evening', time: '16:00' } }, { text: 'Other', med_id: 'x' }, { text: 'General', med_id: null }] };
  var out = Logic.repointPlan(qs, 'd', 'k');
  assert.deepEqual(out.questions.map(function (q) { return q.med_id; }), ['k', 'x', null]);
  assert.strictEqual(out.questions[0].change.med_id, 'k');
  assert.strictEqual(out.status, 'to_ask');
  assert.strictEqual(qs.questions[0].med_id, 'd', 'the saved plan is not changed in place');
  assert.deepEqual(Logic.repointPlan({ status: 'draft', items: [{ med_id: 'd', slot: 'morning' }, { med_id: 'x' }] }, 'd', 'k').items.map(function (i) { return i.med_id; }), ['k', 'x']);
  assert.strictEqual(Logic.repointPlan(qs, 'nope', 'k'), null);
  assert.strictEqual(Logic.repointPlan(undefined, 'd', 'k'), null);
});
t('reconcileMeds: list vs bottle strength, missing bottle, not on list, duplicates, flags', function () {
  var meds = [
    { id: 'a', title: 'Furosemide 20 mg', fields: { generic: 'furosemide', slots: 'morning', sources: [{ type: 'list', strength: '20 mg', said: 'Furosemide 20mg AM' }, { type: 'bottle', strength: '40 mg', said: 'Take 1 tablet every morning' }] } },
    { id: 'b', title: 'Lisinopril 10 mg', fields: { slots: 'morning', instructions: 'From the medicine list: "Lisinopril 10 once a day"' } },
    { id: 'c', title: 'Lasix 40 mg', fields: { generic: 'furosemide', slots: 'morning', instructions: 'Label: Take 1 daily' } },
    { id: 'd', title: 'Metazol 5 mg', fields: { check: 'Not found in the FDA list.', sources: [{ type: 'list', said: 'Metazol?? 5' }] } },
    { id: 'e', title: 'Old pill', fields: { stop: '2026-01-01' } }
  ];
  var r = Logic.reconcileMeds(meds, '2026-11-25');
  var by = {}; r.items.forEach(function (x) { by[x.id] = x.issues.map(function (s) { return s.level + ':' + s.text; }).join(' | '); });
  assert.ok(!by.e, 'stopped medicines are left out');
  assert.ok(/bad:Strength differs: saved and list 20 mg, bottle 40 mg/.test(by.a), by.a);
  assert.ok(/Possible duplicate of Lasix 40 mg/.test(by.a) && /Possible duplicate of Furosemide 20 mg/.test(by.c));
  assert.ok(/info:No bottle photographed yet/.test(by.b), by.b);
  assert.ok(/warn:Not on any medicine list/.test(by.c), by.c);
  assert.ok(/bad:Flagged: Not found in the FDA list/.test(by.d) && /info:No time of day set/.test(by.d));
  assert.deepEqual(r.duplicates, [['a', 'c']]);
  assert.deepEqual(Logic.medSources(meds[1]).map(function (s) { return s.type + ':' + s.said; }), ['list:Lisinopril 10 once a day']);
  assert.deepEqual(Logic.medSources(meds[2]).map(function (s) { return s.type; }), ['bottle']);
});

t('handoff: only the window and the person; doses by status, fluids, vitals, visits with to-dos, open checks', function () {
  var P = 'p1', d = {
    diary: [
      { for_profile_id: P, entry_kind: 'drink', volume_ml: 240, eaten_at: '2026-11-25T10:00:00Z' },
      { for_profile_id: P, entry_kind: 'output', volume_ml: 300, output_color: 'pink_red', eaten_at: '2026-11-25T11:00:00Z' },
      { for_profile_id: P, entry_kind: 'drink', volume_ml: 999, eaten_at: '2026-11-24T10:00:00Z' },
      { for_profile_id: 'other', entry_kind: 'drink', volume_ml: 500, eaten_at: '2026-11-25T10:30:00Z' }],
    measurements: [
      { for_profile_id: P, kind: 'blood_pressure', value: 142, value2: 80, taken_at: '2026-11-25T09:00:00Z' },
      { for_profile_id: P, kind: 'weight', value: 151, unit: 'lb', taken_at: '2026-11-25T08:00:00Z' }],
    records: [
      { for_profile_id: P, kind: 'dose', title: 'Furosemide', occurred_at: '2026-11-25T08:05:00Z', fields: { status: 'given' } },
      { for_profile_id: P, kind: 'dose', title: 'Lisinopril', occurred_at: '2026-11-25T08:06:00Z', fields: { status: 'refused' } },
      { for_profile_id: P, kind: 'visit', title: 'Nurse', occurred_at: '2026-11-25T14:00:00Z', fields: { said: 'Lungs clear', changed: 'Legs up.\nTo do: Book lab; Weigh daily' } },
      { for_profile_id: P, kind: 'medication', title: 'Metazol', updated_at: '2026-11-25T12:00:00Z', fields: { check: 'Not found' } },
      { for_profile_id: P, kind: 'update', occurred_at: '2026-11-23T12:00:00Z', fields: { text: 'old' } }]
  };
  var h = Logic.handoff(d, P, '2026-11-25T06:00:00Z', '2026-11-25T20:00:00Z');
  assert.strictEqual(h.meds.given.length, 1); assert.strictEqual(h.meds.refused[0].title, 'Lisinopril'); assert.strictEqual(h.meds.skipped.length, 0);
  assert.strictEqual(h.fluids.inMl, 240); assert.strictEqual(h.fluids.outMl, 300); assert.strictEqual(h.fluids.flags.length, 1);
  assert.strictEqual(h.vitals.length, 1); assert.strictEqual(h.weights.length, 1);
  assert.deepEqual(h.todo, ['Book lab', 'Weigh daily']);
  assert.strictEqual(h.updates.length, 0); assert.strictEqual(h.changed[0].title, 'Metazol'); assert.strictEqual(h.checks.length, 1);
  assert.strictEqual(h.empty, false);
  assert.strictEqual(Logic.handoff(d, P, '2026-11-26T00:00:00Z', '2026-11-26T05:00:00Z').empty, true);
});

t('datedNotes: only new or changed lines get the day; dated lines and question headers stay', function () {
  var old = ['[2026-11-20] Started Foley', 'Questions (2026-11-21):', '- Is the dose right?'].join('\n');
  var neu = old + '\n\nWoke up damp\n- ask nurse about balloon';
  assert.strictEqual(Logic.datedNotes(old, neu, '2026-11-24'), old + '\n\n[2026-11-24] Woke up damp\n[2026-11-24] - ask nurse about balloon');
  assert.strictEqual(Logic.datedNotes(neu, neu, '2026-11-25'), neu);
});

t('exerciseTarget: times a day from the therapy sheet wording', function () {
  var cases = { 'twice a day': 2, '3 times daily': 3, '3x/day': 3, 'once daily': 1, 'every morning': 1, '': 1, '3x a week': 0, 'every hour awake': 0, 'Two times per day': 2 };
  Object.keys(cases).forEach(function (k) { assert.strictEqual(Logic.exerciseTarget(k), cases[k], k); });
});

t('vitalFlags: only limits the care team set; says what crossed which number', function () {
  var s = { bp_sys_high: 160, bp_sys_low: 90, pulse_low: 50, spo2_low: 90, glucose_high: '' };
  var f = Logic.vitalFlags({ kind: 'blood_pressure', value: 172, value2: 95, pulse: 48 }, s).map(function (x) { return x.key; });
  assert.deepEqual(f, ['bp_sys_high', 'pulse_low']);
  assert.strictEqual(Logic.vitalFlags({ kind: 'blood_pressure', value: 160, value2: 95 }, s).length, 0); // equal is not over
  assert.strictEqual(Logic.vitalFlags({ kind: 'oxygen', value: 88 }, s)[0].text, 'Oxygen 88 is below the 90 the care team gave');
  assert.strictEqual(Logic.vitalFlags({ kind: 'glucose', value: 400 }, s).length, 0); // blank limit: no warning
  assert.strictEqual(Logic.vitalFlags({ kind: 'oxygen', value: 80, deleted: true }, s).length, 0);
  assert.strictEqual(Logic.vitalFlags({ kind: 'oxygen', value: 80 }, null).length, 0);
});

t('weightRising: three mornings up in a row, back-to-back days only', function () {
  var w = function (day, lb) { return { kind: 'weight', standard: true, value: lb, unit: 'lb', taken_at: day + 'T13:00:00Z', for_profile_id: 'p' }; };
  var ms = [w('2026-11-20', 150), w('2026-11-21', 151), w('2026-11-22', 151.5), w('2026-11-23', 152.4)];
  var r = Logic.weightRising(ms, 'p', '2026-11-23', 0, 3);
  assert.strictEqual(r.mornings, 3); assert.ok(Math.abs(r.gain - 2.4) < 0.01);
  assert.strictEqual(Logic.weightRising(ms.slice(0, 3), 'p', '2026-11-22', 0, 3), null); // not enough mornings
  var gap = [w('2026-11-18', 150), w('2026-11-21', 151), w('2026-11-22', 151.5), w('2026-11-23', 152.4)];
  assert.strictEqual(Logic.weightRising(gap, 'p', '2026-11-23', 0, 3), null);
  var dip = [w('2026-11-20', 150), w('2026-11-21', 149), w('2026-11-22', 151.5), w('2026-11-23', 152.4)];
  assert.strictEqual(Logic.weightRising(dip, 'p', '2026-11-23', 0, 3), null);
});

t('supplyLeft: count on hand minus doses given since, days at the daily rate', function () {
  var med = { id: 'm1', fields: { slots: 'morning,evening', per_dose: 1, on_hand: 20, on_hand_at: '2026-11-20' } };
  var dose = function (day, slot, status) { return { fields: { med_id: 'm1', day: day, slot: slot, status: status || 'given' } }; };
  var ds = [dose('2026-11-19', 'morning'), dose('2026-11-20', 'morning'), dose('2026-11-20', 'evening'), dose('2026-11-21', 'morning', 'skipped')];
  var r = Logic.supplyLeft(med, ds, '2026-11-21');
  assert.strictEqual(r.left, 18); assert.strictEqual(r.perDay, 2); assert.strictEqual(r.days, 9);
  assert.strictEqual(Logic.supplyLeft({ id: 'm2', fields: { slots: 'morning' } }, ds, '2026-11-21'), null);
});

t('dueAlerts: a dose 3 hours after its time, readings past care-team numbers, once each by key', function () {
  var med = { id: 'm1', kind: 'medication', title: 'Furosemide 40 mg', for_profile_id: 'p', fields: { slots: 'morning' } };
  var data = { pid: 'p', name: 'Mom', meds: [med], doses: [], measurements: [{ id: 'v1', kind: 'blood_pressure', value: 172, value2: 90, taken_at: '2026-11-27T09:00:00', for_profile_id: 'p' }], diary: [], settings: { bp_sys_high: 160 } };
  var at10 = Logic.dueAlerts(data, '2026-11-27', 10, 0).map(function (a) { return a.key; });
  assert.deepEqual(at10, ['reading:v1']); // morning dose (8:00) is overdue at 10 but not yet 3 hours late
  var at11 = Logic.dueAlerts(data, '2026-11-27', 11, 0);
  assert.deepEqual(at11.map(function (a) { return a.key; }), ['dose:m1:2026-11-27:morning', 'reading:v1']);
  assert.strictEqual(at11[0].text, 'Mom: The morning dose of Furosemide 40 mg is not marked yet.');
  assert.strictEqual(at11[1].urgent, true); assert.strictEqual(at11[0].urgent, false);
  data.doses = [{ fields: { med_id: 'm1', day: '2026-11-27', slot: 'morning', status: 'given' } }];
  assert.strictEqual(Logic.dueAlerts(data, '2026-11-27', 11, 0).filter(function (a) { return a.kind === 'dose'; }).length, 0);
  data.doses = []; data.settings.care_stays = [{ org: 'Hospital', from_at: '2026-11-26T10:00:00' }];
  assert.strictEqual(Logic.dueAlerts(data, '2026-11-27', 11, 0).filter(function (a) { return a.kind === 'dose'; }).length, 0); // under care: no dose alerts
});
t('daySummary and weekKey', function () {
  var med = { id: 'm1', kind: 'medication', title: 'X', fields: { slots: 'morning,evening' } };
  var s = Logic.daySummary({ pid: null, meds: [med], doses: [{ fields: { med_id: 'm1', day: '2026-11-27', slot: 'morning', status: 'given' } }], diary: [], settings: {} }, '2026-11-27', 0);
  assert.strictEqual(s.given, 1); assert.strictEqual(s.due, 2);
  assert.strictEqual(Logic.weekKey('2026-11-27'), '2026-11-23'); assert.strictEqual(Logic.weekKey('2026-11-23'), '2026-11-23');
});
t('note highlights: short notes skipped, edits noticed, whitespace ignored', function () {
  var long = 'The doctor came in and we talked for a while. '.repeat(12);
  assert.strictEqual(Logic.highlightState({}, 'Short note.'), 'skip');
  assert.strictEqual(Logic.highlightState({}, long), 'none');
  var f = { highlights: { sig: Logic.noteSig(long), headline: 'x', at: '2026-11-30T21:00:00Z' } };
  assert.strictEqual(Logic.highlightState(f, long), 'fresh');
  assert.strictEqual(Logic.highlightState(f, long.replace(/ /g, '  ') + '\n'), 'fresh');
  assert.strictEqual(Logic.highlightState(f, long + ' One more line.'), 'stale');
});
t('newNotes: others\' notes for this person, newest first, not seen, not mine', function () {
  var h = function (at) { return { highlights: { headline: 'H', at: at, sig: 's' } }; };
  var recs = [
    { id: 'a', kind: 'update', for_profile_id: 'P', user_id: 'u2', fields: h('2026-11-30T20:00:00Z') },
    { id: 'b', kind: 'visit', for_profile_id: 'P', user_id: 'u2', fields: h('2026-11-30T21:00:00Z') },
    { id: 'c', kind: 'update', for_profile_id: 'P', user_id: 'me', fields: h('2026-11-30T22:00:00Z') },
    { id: 'd', kind: 'update', for_profile_id: 'Q', user_id: 'u2', fields: h('2026-11-30T22:00:00Z') },
    { id: 'e', kind: 'update', for_profile_id: 'P', user_id: 'u2', fields: { text: 'no highlights' } },
    { id: 'f', kind: 'update', for_profile_id: 'P', user_id: 'u2', deleted: true, fields: h('2026-11-30T23:00:00Z') },
    { id: 'g', kind: 'update', for_profile_id: 'P', user_id: 'u2', fields: h('2026-11-27T10:00:00Z') }
  ];
  assert.deepStrictEqual(Logic.newNotes(recs, 'P', 'me', {}, '2026-11-28T00:00:00Z').map(function (r) { return r.id; }), ['b', 'a']);
  assert.deepStrictEqual(Logic.newNotes(recs, 'P', 'me', { b: 1 }, '2026-11-28T00:00:00Z').map(function (r) { return r.id; }), ['a']);
});
t('noteAlerts: one per note, no note words in the text', function () {
  var recs = [{ id: 'a', kind: 'update', for_profile_id: 'P', user_id: 'u2', fields: { text: 'Creatinine 4', highlights: { headline: 'Kidneys', at: '2026-11-30T21:00:00Z', sig: 's' } } }];
  var al = Logic.noteAlerts(recs, [{ id: 'P', person_name: 'Mom' }], '2026-11-30T00:00:00Z');
  assert.strictEqual(al.length, 1); assert.strictEqual(al[0].key, 'note:a'); assert.strictEqual(al[0].author, 'u2');
  assert.ok(al[0].text.indexOf('Mom') >= 0 && al[0].text.indexOf('Kidneys') < 0 && al[0].text.indexOf('Creatinine') < 0);
  assert.strictEqual(Logic.noteAlerts(recs, [{ id: 'P', person_name: 'Mom' }], '2026-12-01T00:00:00Z').length, 0);
});

// The starter meal plan (assets/js/mealplan.js) is data plus screen code; only its data is loaded here.
vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/js/mealplan.js'), 'utf8'), ctx);
var RENAL_INGS = vm.runInContext('RENAL_INGS', ctx), RENAL_RECIPES = vm.runInContext('RENAL_RECIPES', ctx), RENAL_WEEK = vm.runInContext('RENAL_WEEK', ctx);
function starterIngs() { return RENAL_INGS.map(function (r, i) { return { id: 'i' + i, name: r[0], category: r[1], kcal_100g: r[2], protein_g: r[3], carbs_g: r[4], fat_g: r[5], fiber_g: r[6], sodium_mg: r[7], sugar_g: r[8], potassium_mg: r[9] }; }); }
t('renal starter: every recipe line names a starter ingredient exactly', function () {
  var ings = starterIngs();
  RENAL_RECIPES.forEach(function (r) {
    r.lines.split('\n').forEach(function (line) {
      var p = Units.parseLine(line);
      assert.ok(Logic.exactIngredient(p.name, ings), r.title + ': "' + line + '" has no exact starter ingredient');
    });
  });
});
t('renal week: every menu and snack cell points at a starter recipe', function () {
  var titles = {}; RENAL_RECIPES.forEach(function (r) { titles[r.title] = true; });
  var cells = RENAL_WEEK.snacks.slice();
  RENAL_WEEK.days.forEach(function (d) { cells.push(d[1], d[2], d[3]); });
  cells.forEach(function (c) { if (c[1] != null) assert.ok(titles[c[1]], 'no starter recipe titled ' + c[1]); });
  assert.strictEqual(RENAL_WEEK.days.length, 7);
});
t('renal week: shopping lines are unique and go to a known aisle', function () {
  var aisles = ['produce', 'bakery', 'meat', 'seafood', 'dairy', 'pantry', 'spice', 'frozen', 'drink', 'other'], seen = {};
  RENAL_WEEK.list.forEach(function (row) {
    var n = Units.normalizeName(row[0]);
    assert.ok(!seen[n], 'listed twice: ' + row[0]); seen[n] = true;
    assert.ok(aisles.indexOf(row[3]) > -1, row[0] + ' has aisle ' + row[3]);
  });
});
t('renal starter: snack carbs land near the plan targets', function () {
  var ings = starterIngs(), byId = {}; ings.forEach(function (i) { byId[i.id] = i; });
  function carbs(title) {
    var r = RENAL_RECIPES.find(function (x) { return x.title === title; });
    var lines = r.lines.split('\n').map(function (line) { var p = Units.parseLine(line); return { ingredient_id: Logic.exactIngredient(p.name, ings).id, qty: p.qty, unit: p.unit, name: p.name }; });
    return Logic.recipeNutrition(r, lines, byId).perServing.carbs_g;
  }
  var apple = carbs('Apple slices with cream cheese'), taco = carbs('Small bean and cheese taco (renal remix)'), dip = carbs('Cucumber with dill sour cream dip');
  assert.ok(apple >= 10 && apple <= 18, 'apple snack carbs ' + apple);
  assert.ok(taco >= 14 && taco <= 26, 'taco carbs ' + taco);
  assert.ok(dip <= 6, 'dip carbs ' + dip);
});
// Shaped like real FDA records (text shortened).
var RECALLS = [
  { id: 'D-1', level: 2, date: '2026-10-07', product: 'Olmesartan Medoxomil, Amlodipine, and Hydrochlorothiazide Tablets 40 mg/10 mg/12.5mg', substances: ['OLMESARTAN MEDOXOMIL', 'AMLODIPINE BESYLATE', 'HYDROCHLOROTHIAZIDE'], lots: 'Lot 1, Exp 05-31-2027' },
  { id: 'D-2', level: 2, date: '2026-04-27', product: 'Metoprolol Succinate Extended-Release Tablets, USP, 25 mg', substances: ['METOPROLOL SUCCINATE'], lots: 'Lot # 25140859; Exp. Date: Jan 2027' },
  { id: 'D-3', level: 2, date: '2026-10-27', product: 'Metoprolol Tartrate Tablets, USP, 25 mg', substances: ['METOPROLOL TARTRATE'], lots: 'Batch#: 2611C065A1: Expiry: 05/2028' },
  { id: 'D-4', level: 1, date: '2026-05-01', product: 'Levothyroxine Sodium Tablets, USP, 200 mcg (0.2 mg)', substances: ['LEVOTHYROXINE SODIUM'], lots: 'Lot # 9, Exp Date: 10/31/2027' },
  { id: 'D-5', level: 2, date: '2026-06-12', product: 'Synjardy XR Tablets (empagliflozin and metformin hydrochloride extended-release tablets), 12.5/1000 mg', substances: [], lots: 'Lot 3; Exp. 12/31/2028' },
  { id: 'D-6', level: 2, date: '2026-06-13', product: 'Metformin Hydrochloride Tablets, 500 mg, 90-count bottle', substances: [], lots: 'Lot 4; Exp. 12/31/2028' },
  { id: 'D-7', level: 2, date: '2026-06-13', product: 'Furosemide Injection, 40 mg/4 mL vial', substances: ['FUROSEMIDE'], injected: true, lots: 'Lot 4; Exp. 12/31/2028' },
  { id: 'D-8', level: 1, date: '2024-06-13', product: 'Furosemide Tablets 40 mg', substances: ['FUROSEMIDE'], lots: 'Lot 7; Exp. 12/31/2025' }
];
function recallIds(title, dose, names, extra) {
  var r = Logic.recallsFor({ title: title, fields: Object.assign({ dose: dose }, extra) }, names, RECALLS, '2026-12-25');
  return [r.open, r.maybe, r.seen].map(function (l) { return l.map(function (x) { return x.id; }).join(','); }).join('|');
}
t('recalls: a combination pill is not the plain medicine, with or without the FDA ingredient list', function () {
  assert.strictEqual(recallIds('Amlodipine 10 mg', '1 tablet', ['amlodipine']), '||');
  assert.strictEqual(recallIds('Metformin 500 mg', '1 tablet', ['metformin']), 'D-6||');
  assert.strictEqual(recallIds('Synjardy XR', '1 tablet', ['metformin hydrochloride', 'empagliflozin', 'metformin']), 'D-5||');
  assert.strictEqual(recallIds('Azor plus HCT', '', ['amlodipine', 'olmesartan medoxomil', 'olmesartan', 'hydrochlorothiazide']), 'D-1||');
});
t('recalls: another salt, strength or form is set aside with a reason, never dropped', function () {
  assert.strictEqual(recallIds('Metoprolol succ ER 25 mg', '1 tablet', ['metoprolol']), 'D-2|D-3|');
  assert.strictEqual(recallIds('Metoprolol 25 mg', '1 tablet', ['metoprolol']), 'D-3,D-2||');
  assert.strictEqual(recallIds('Metoprolol tartrate 50 mg', '1 tablet', ['metoprolol tartrate', 'metoprolol']), '|D-3,D-2|');
  assert.strictEqual(recallIds('Lasix 40 mg', '1 tablet', ['furosemide']), '|D-8,D-7|');
  assert.strictEqual(recallIds('Lasix', '', ['furosemide']), 'D-7|D-8|');
});
t('recalls: strengths compare across mcg and mg, and an unknown strength still counts', function () {
  assert.strictEqual(recallIds('Levothyroxine 0.2 mg', '', ['levothyroxine']), 'D-4||');
  assert.strictEqual(recallIds('Levothyroxine', '1 tablet', ['levothyroxine']), 'D-4||');
  assert.strictEqual(recallIds('Levothyroxine 50 mcg', '', ['levothyroxine']), '|D-4|');
});
t('recalls: a checked one stays off the list, and an unknown name matches nothing', function () {
  assert.strictEqual(recallIds('Metoprolol 25 mg', '', ['metoprolol'], { recalls_seen: { 'D-3': { found: 'clear', day: '2026-12-01' } } }), 'D-2||D-3');
  assert.strictEqual(recallIds('Xyzzy', '', []), '||');
});
t('recalls: batches count as expired only when every year is past and the list is whole', function () {
  var at = function (lots, more) { return Logic.recallsFor({ title: 'Furosemide' }, ['furosemide'], [{ id: 'x', product: 'Furosemide Tablets', substances: ['FUROSEMIDE'], lots: lots, lots_more: more }], '2026-12-25').maybe.length; };
  assert.strictEqual(at('Lot 1 Exp 01/2025, Lot 2 Exp 03/2025'), 1);
  assert.strictEqual(at('Lot 1 Exp 01/2025, Lot 2 Exp 12/2026'), 0);
  assert.strictEqual(at('Lot 1 Exp 01/2025', true), 0);
  assert.strictEqual(at('Lot 1 Exp 9/30/25, Lot 2 Exp 10/31/2025'), 1);
  assert.strictEqual(at('Lot 1 Exp 9/30/27, Lot 2 Exp 10/31/2025'), 0);
  assert.strictEqual(at('Lot 2024 Exp 09/27'), 0);
  assert.strictEqual(at('Lot 2024 Exp Sep-27'), 0);
  assert.strictEqual(at('Lot 1'), 0);
});
t('renal week: screen text uses neutral words (no her or she)', function () {
  var text = JSON.stringify([RENAL_WEEK, RENAL_RECIPES]);
  assert.ok(!/\b(her|she|hers|herself)\b/i.test(text), 'found a gendered word');
});

console.log(n + ' tests passed');
