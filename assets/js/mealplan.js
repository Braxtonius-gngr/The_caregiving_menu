/* Starter meal plans for the Kitchen. Generic content shipped with the app: no names and no one's
 * health details. A family loads it into its own data with a tap (it then syncs like anything else).
 * Health features are decision support; every plan says the doctor or dietitian sets the real numbers. */

/* ---------- renal-friendly starter data (stage 5 CKD not on dialysis, plus type 2 diabetes) ---------- */
var RENAL_INGS = [
  // name, category, kcal, protein, carbs, fat, fiber, sodium, sugar, potassium (per 100 g, USDA approx.)
  ['chicken thigh', 'meat', 177, 24, 0, 8.4, 0, 95, 0, 240], ['ground turkey', 'meat', 150, 19, 0, 8, 0, 70, 0, 230],
  ['pork chop', 'meat', 172, 21, 0, 9, 0, 55, 0, 350], ['ground beef', 'meat', 215, 18.6, 0, 15, 0, 66, 0, 290],
  ['tilapia', 'seafood', 96, 20, 0, 1.7, 0, 52, 0, 302], ['egg', 'dairy', 143, 12.6, 0.7, 9.5, 0, 142, 0.4, 138],
  ['egg white', 'dairy', 52, 10.9, 0.7, 0.2, 0, 166, 0.7, 163], ['butter', 'dairy', 717, 0.9, 0.1, 81, 0, 11, 0.1, 24],
  ['cream cheese', 'dairy', 350, 6, 5.5, 34, 0, 314, 3.8, 132], ['sour cream', 'dairy', 198, 2.4, 4.6, 19, 0, 31, 3.4, 125],
  ['white rice', 'pantry', 365, 7.1, 80, 0.7, 1.3, 5, 0.1, 115], ['pasta', 'pantry', 371, 13, 75, 1.5, 3.2, 6, 2.7, 223],
  ['white bread', 'bakery', 266, 7.6, 50, 3.3, 2.4, 477, 5.7, 117], ['hamburger bun', 'bakery', 279, 9.5, 50, 4.3, 2, 470, 6, 130],
  ['dinner roll', 'bakery', 290, 9, 50, 6, 2, 450, 5, 120], ['cream of wheat', 'pantry', 370, 11, 77, 1.5, 2.6, 5, 0.3, 120],
  ['green beans', 'produce', 31, 1.8, 7, 0.2, 2.7, 6, 3.3, 211], ['cabbage', 'produce', 25, 1.3, 5.8, 0.1, 2.5, 18, 3.2, 170],
  ['cauliflower', 'produce', 25, 1.9, 5, 0.3, 2, 30, 1.9, 299], ['zucchini', 'produce', 17, 1.2, 3.1, 0.3, 1, 8, 2.5, 261],
  ['bell pepper', 'produce', 31, 1, 6, 0.3, 2.1, 4, 4.2, 211], ['yellow onion', 'produce', 40, 1.1, 9.3, 0.1, 1.7, 4, 4.2, 146],
  ['cucumber', 'produce', 15, 0.7, 3.6, 0.1, 0.5, 2, 1.7, 147], ['carrot', 'produce', 41, 0.9, 9.6, 0.2, 2.8, 69, 4.7, 320],
  ['celery', 'produce', 16, 0.7, 3, 0.2, 1.6, 80, 1.3, 260], ['lettuce', 'produce', 14, 0.9, 3, 0.1, 1.2, 10, 2, 141],
  ['apple', 'produce', 52, 0.3, 14, 0.2, 2.4, 1, 10, 107], ['grapes', 'produce', 69, 0.7, 18, 0.2, 0.9, 2, 16, 191],
  ['blueberries', 'produce', 57, 0.7, 14, 0.3, 2.4, 1, 10, 77], ['lemon', 'produce', 29, 1.1, 9.3, 0.3, 2.8, 2, 2.5, 138],
  ['garlic', 'produce', 149, 6.4, 33, 0.5, 2.1, 17, 1, 401], ['ginger', 'produce', 80, 1.8, 18, 0.8, 2, 13, 1.7, 415],
  ['olive oil', 'pantry', 884, 0, 0, 100, 0, 2, 0, 1], ['mayonnaise', 'pantry', 680, 1, 0.6, 75, 0, 635, 0.6, 20],
  ['rice vinegar', 'pantry', 18, 0, 0.04, 0, 0, 2, 0, 2], ['honey', 'pantry', 304, 0.3, 82, 0, 0.2, 4, 82, 52],
  ['black pepper', 'spice', 251, 10, 64, 3.3, 25, 20, 0.6, 1329], ['salt-free seasoning', 'spice', 250, 10, 55, 3, 20, 20, 5, 1000]
,
  // Added with the renal-friendly week: snacks, breakfasts and label-checked staples. Sodium varies by brand; read the label.
  ['strawberries', 'produce', 32, 0.7, 7.7, 0.3, 2, 1, 4.9, 153], ['pineapple', 'produce', 50, 0.5, 13, 0.1, 1.4, 1, 10, 109],
  ['dill', 'produce', 43, 3.5, 7, 1.1, 2.1, 61, 0, 738], ['rice cake', 'pantry', 387, 8.2, 81.5, 2.8, 4.2, 29, 0.9, 290],
  ['bagel', 'bakery', 257, 10, 50.5, 1.7, 2.1, 430, 5, 110], ['english muffin', 'bakery', 227, 8.9, 44, 1.7, 2, 425, 3.5, 120],
  ['flour tortilla', 'bakery', 306, 8.2, 50.4, 7.8, 3.5, 600, 2.6, 125], ['pinto beans', 'pantry', 114, 7, 20.2, 0.9, 5.5, 15, 0.3, 275],
  ['mozzarella cheese', 'dairy', 254, 24.3, 2.8, 15.9, 0, 619, 1.1, 95], ['rice milk', 'drink', 47, 0.3, 9.2, 1, 0.3, 39, 5.3, 27],
  ['garlic powder', 'spice', 331, 16.6, 72.7, 0.7, 9, 60, 2.4, 1193], ['cumin', 'spice', 375, 17.8, 44.2, 22.3, 10.5, 168, 2.3, 1788]
];
var RENAL_RECIPES = [
  { title: 'Lemon herb chicken with rice and green beans', servings: 4, meal_type: ['dinner'], prep_min: 10, cook_min: 25,
    lines: '1.5 lb chicken thigh, no solution added\n2 tbsp olive oil\n1 lemon, juiced\n3 cloves garlic, minced\n1 tsp salt-free seasoning\n0.5 tsp black pepper\n2.5 cup white rice, cooked\n2 cup green beans, steamed',
    steps: ['Toss chicken with oil, lemon, garlic, seasoning and pepper.', 'Bake at 400°F for 22-25 minutes, to 165°F inside.', 'Serve 2-3 oz chicken with 2/3 cup rice and 1/2 cup green beans.'] },
  { title: 'Veggie egg scramble with toast', servings: 1, meal_type: ['breakfast'], prep_min: 5, cook_min: 5,
    lines: '1 egg\n2 egg white\n0.25 cup bell pepper, diced\n2 tbsp yellow onion, diced\n1 tsp butter\n1 slice white bread',
    steps: ['Soften pepper and onion in butter.', 'Add egg and whites, scramble.', 'Serve with buttered toast.'] },
  { title: 'Chicken salad with grapes', servings: 2, meal_type: ['lunch'], prep_min: 10, cook_min: 0,
    lines: '1 cup chicken thigh, cooked and chopped\n2 tbsp mayonnaise\n1 celery, chopped\n0.25 cup grapes, halved\n4 slice white bread',
    steps: ['Mix chicken, mayo, celery, grapes, pepper and a squeeze of lemon.', 'Serve 1/2 cup on white bread or lettuce.'] },
  { title: 'Cabbage and turkey stir-fry', servings: 4, meal_type: ['dinner'], prep_min: 10, cook_min: 15,
    lines: '1 lb ground turkey\n4 cup cabbage, sliced\n1 bell pepper, sliced\n1 yellow onion, sliced\n2 cloves garlic\n1 tbsp ginger, grated\n2 tbsp rice vinegar\n1 tbsp honey\n1 tbsp olive oil\n2 cup white rice, cooked',
    steps: ['Brown turkey in oil.', 'Add vegetables, garlic and ginger; cook until tender.', 'Finish with vinegar and honey. No soy sauce.', 'Serve 1 cup over 1/2 cup rice.'] },
  { title: 'Garlic baked fish with pasta and cauliflower', servings: 2, meal_type: ['dinner'], prep_min: 5, cook_min: 15,
    lines: '6 oz tilapia\n1 tbsp butter, melted\n1 clove garlic, minced\n0.5 lemon\n1 cup pasta, cooked\n1 cup cauliflower, steamed\n1 tsp olive oil',
    steps: ['Brush fish with butter, garlic and lemon; add paprika and dill.', 'Bake at 400°F for 12-15 minutes.', 'Serve with oiled pasta and cauliflower.'] },
  { title: 'Pork chop with apples and onions', servings: 2, meal_type: ['dinner'], prep_min: 5, cook_min: 15,
    lines: '8 oz pork chop, no solution added\n1 apple, sliced\n0.5 yellow onion, sliced\n1 tbsp butter\n1 cup carrot, sliced and boiled\n2 dinner roll',
    steps: ['Season chops with pepper and sage; sear 4 minutes a side.', 'Cook apple and onion in butter with cinnamon until soft.', 'Serve with boiled carrots and a roll.'] },
  { title: 'Homemade chicken rice soup (no store broth)', servings: 6, meal_type: ['lunch', 'dinner'], prep_min: 15, cook_min: 55,
    lines: '1 lb chicken thigh, no solution added\n1 yellow onion, diced\n2 carrot, sliced\n2 celery, sliced\n2 cloves garlic\n0.5 cup white rice\n1 lemon',
    steps: ['Simmer chicken, onion, carrot, celery and garlic in 8 cups water with bay leaf and thyme, 40 minutes.', 'Shred chicken, add rice, cook 15 minutes.', 'Finish with lemon and pepper. Freezes well.'] },
  { title: 'Burger with cucumber salad', servings: 4, meal_type: ['dinner'], prep_min: 10, cook_min: 10,
    lines: '12 oz ground beef\n4 hamburger bun\n28 g lettuce, 4 leaves\n1 cucumber, sliced\n0.25 yellow onion, sliced\n2 tbsp rice vinegar\n2 tsp mayonnaise',
    steps: ['Season 3 oz patties with onion powder, garlic and pepper; cook to 160°F.', 'Serve on a bun with lettuce, onion and a little mayo.', 'Cucumber salad: cucumber, onion, rice vinegar, pinch of sugar, dill.'] },
  { title: 'Cream of wheat with blueberries', servings: 1, meal_type: ['breakfast'], prep_min: 1, cook_min: 3,
    lines: '3 tbsp cream of wheat\n0.33 cup blueberries\n1 tsp butter',
    steps: ['Cook cream of wheat in water per box (no milk, no salt).', 'Top with butter and blueberries.'] },
  // Snacks and breakfasts from the renal-friendly week. Odd-sized pieces are given in grams so the nutrition estimate holds.
  { title: 'Apple slices with cream cheese', servings: 1, meal_type: ['snack'], prep_min: 3, cook_min: 0,
    lines: '0.5 apple, sliced\n1 tbsp cream cheese',
    notes: 'About 12–15 g carbs, which fits a 15 g snack. The cream cheese adds fat to slow the sugar rise.',
    steps: ['Slice half a medium apple.', 'Serve with 1 tbsp cream cheese to dip or spread.'] },
  { title: 'Rice cake with cream cheese and strawberries', servings: 1, meal_type: ['snack'], prep_min: 3, cook_min: 0,
    lines: '9 g rice cake, plain and unsalted\n1 tbsp cream cheese\n36 g strawberries, sliced',
    notes: 'A crunchy swap for the apple snack.',
    steps: ['Spread cream cheese on one plain rice cake.', 'Top with 3 sliced strawberries.'] },
  { title: 'Cucumber with dill sour cream dip', servings: 1, meal_type: ['snack'], prep_min: 5, cook_min: 0,
    lines: '100 g cucumber, sliced\n2 tbsp sour cream\n1 tsp dill, chopped\n1 pinch garlic powder',
    notes: 'Almost no carbs, for a day when blood sugar is running high.',
    steps: ['Stir dill, garlic powder and a little black pepper into the sour cream.', 'Serve with cucumber slices.'] },
  { title: 'Small bean and cheese taco (renal remix)', servings: 1, meal_type: ['snack', 'lunch'], prep_min: 5, cook_min: 3,
    lines: '30 g flour tortilla, 6-inch, warmed\n2 tbsp pinto beans, no salt added, drained, rinsed well and mashed\n1 tsp olive oil\n1 pinch garlic powder\n1 pinch cumin\n1 tbsp mozzarella cheese, shredded',
    notes: 'An occasional treat. Beans and cheese are on the skip lists, so keep it to one small taco. About 20 g carbs: count it as a mini meal or pair it with a lighter lunch. Rinsing the beans pulls out sodium and some potassium; skip canned refried beans, which are salty. Ask the doctor how often beans and cheese fit once potassium and phosphorus labs are back.',
    steps: ['Rinse the beans well, then mash them with the oil, garlic powder and cumin.', 'Warm the tortilla.', 'Fill with the beans and a little mozzarella (or cream cheese) in place of cheddar.'] },
  { title: 'Egg and English muffin with apple', servings: 1, meal_type: ['breakfast'], prep_min: 2, cook_min: 5,
    lines: '1 egg\n28 g english muffin, half\n1 tsp butter\n0.5 apple, sliced',
    steps: ['Cook the egg in butter however you like it.', 'Toast half an English muffin.', 'Serve with apple slices.'] },
  { title: 'Bagel half with cream cheese and strawberries', servings: 1, meal_type: ['breakfast'], prep_min: 3, cook_min: 2,
    lines: '50 g bagel, half, plain\n1 tbsp cream cheese\n36 g strawberries, sliced',
    steps: ['Toast half a plain bagel.', 'Spread with cream cheese and serve with strawberries.'] }
];
var RENAL_NOTE = 'Renal-friendly remix starter recipe. Low potassium and phosphorus, no added salt, steady carbs. Check with the doctor or renal dietitian.';
// Adds the starter ingredients (with nutrition) and recipes the family doesn't have yet. Matching is by
// exact name or title, so nothing a family already has is changed. Resolves once everything is saved.
function addRenalStarter() {
  var cols = ['kcal_100g', 'protein_g', 'carbs_g', 'fat_g', 'fiber_g', 'sodium_mg', 'sugar_g', 'potassium_mg'];
  var added = 0;
  return Promise.all(RENAL_INGS.map(function (row) {
    if (Logic.exactIngredient(row[0], State.ingredients)) return null;
    var rec = { name: row[0], category: row[1], aliases: [], nutrition_source: 'usda' };
    cols.forEach(function (c, i) { rec[c] = row[i + 2]; });
    return DB.put('ingredients', rec);
  })).then(function () { return loadAll(); }).then(function () {
    var c = Promise.resolve();
    RENAL_RECIPES.forEach(function (r) {
      if (State.recipes.some(function (x) { return x.title === r.title; })) return;
      var rec = { title: r.title, servings: r.servings, cuisine: 'American', meal_type: r.meal_type, prep_min: r.prep_min, cook_min: r.cook_min, notes: r.notes || RENAL_NOTE, steps: r.steps, source_type: 'manual', times_cooked: 0 };
      added++;
      c = c.then(function () { return saveRecipeWithLines(rec, r.lines.split('\n').map(Units.parseLine)); });
    });
    return c;
  }).then(function () { return loadAll(); }).then(function () { if (Sync.enabled()) syncNow(); return added; });
}
function loadRenalRecipes() {
  addRenalStarter().then(function (n) { toast(n ? 'Renal recipes added' : 'You already have these recipes'); refresh(); }).catch(function (e) { toast(e.message); });
}

/* ---------- the renal-friendly week ----------
 * Each menu cell is [what to serve, recipe title or null]; a cell links to its recipe once the recipes are in.
 * Shopping lines are [ingredient, qty, unit, aisle]; the list matches ingredients by exact name only. */
var RENAL_WEEK = {
  title: 'Renal-friendly week',
  about: 'For stage 5 kidney disease not on dialysis, together with type 2 diabetes. A week of meals, snacks and one grocery list.',
  note: 'A starting point built from DaVita’s stage 5 non-dialysis guidelines plus standard type 2 diabetes carb control. It is not a prescription. The kidney doctor or a renal dietitian sets the real protein, potassium, phosphorus, sodium and fluid numbers from lab results. Medicare Part B usually covers dietitian visits (medical nutrition therapy) for kidney disease and diabetes with a doctor’s referral.',
  rules: [
    ['Protein', 'About 0.6–0.75 g per kg of body weight a day (around 40–50 g for a 150 lb person). Roughly 2–3 oz of meat at lunch and dinner, plus an egg.', 'Less protein eases the strain on the kidneys and lowers phosphorus.'],
    ['Calories', 'Enough to hold weight steady. No dieting.', 'Weight loss at this stage means muscle loss.'],
    ['Potassium', 'Skip the high-potassium list: bananas, oranges and orange juice, potatoes, tomatoes and tomato sauce, avocado, beans, nuts, milk and yogurt, dried fruit, melons, winter squash.', 'High potassium can affect heart rhythm.'],
    ['Phosphorus', 'Avoid cheese (a little cream cheese is fine), chocolate, ice cream, dark colas and processed meats. Skip anything with “phos” in the ingredients.', 'Phosphorus additives absorb almost completely.'],
    ['Sodium', 'Under about 2,000 mg a day. No salt at the table, and no salt substitutes (most are potassium chloride).', 'Salt holds fluid and raises blood pressure.'],
    ['Carbs (diabetes)', 'About 30–45 g per meal and 15 g per snack. Keep it steady, and pair carbs with some protein or fat.', 'Steady blood sugar.'],
    ['Fluid', 'Only the limit the doctor sets. Weigh each morning, and tell the doctor about a gain of 2 lb or more in a day, swelling or shortness of breath.', 'Early warning of fluid buildup.']
  ],
  tips: [
    ['Label traps', 'Fresh chicken, pork and turkey are often “enhanced” or “contain up to X% solution” (salt and phosphate injected). Buy packs that say no solution added. Store broth, deli meat, hot dogs, sausage, frozen dinners and boxed mixes are usually too salty. Never eat star fruit.'],
    ['Kidney and diabetes tradeoff', 'Some usual diabetes foods (beans, whole wheat, nuts, milk) are high in potassium or phosphorus. Here white rice, white bread and regular pasta are fine; portion size is what controls blood sugar.']
  ],
  pattern: [
    ['Breakfast', 'An egg or a small bowl of cream of wheat, white toast or half an English muffin, berries or an apple.'],
    ['Snack', 'Apple, grapes, or rice cakes with a little cream cheese.'],
    ['Lunch', '2 oz protein on white bread or over rice, and a low-potassium vegetable.'],
    ['Snack', 'Cucumber with dill sour cream dip, unsalted pretzels, or berries.'],
    ['Dinner', '2–3 oz protein, ½–⅔ cup rice, pasta or a roll, ½ cup cooked low-potassium vegetable.'],
    ['Drinks', 'Water, lemon water, unsweetened tea, unenriched rice milk. No dark sodas, orange juice or sports drinks.']
  ],
  produce: 'Low-potassium vegetables: green beans, cabbage, cauliflower, bell peppers, onion, cucumber, lettuce, zucchini, carrots (boiled). Low-potassium fruit: apples, blueberries, strawberries, grapes, pineapple, cranberries (whole fruit, not juice).',
  snacks: [
    ['Half an apple with 1 tbsp cream cheese', 'Apple slices with cream cheese'],
    ['For crunch: a rice cake with cream cheese and strawberries', 'Rice cake with cream cheese and strawberries'],
    ['When blood sugar runs high: cucumber with dill sour cream dip', 'Cucumber with dill sour cream dip'],
    ['Now and then: one small bean and cheese taco', 'Small bean and cheese taco (renal remix)']
  ],
  skipSnacks: 'Bananas, cheese, nuts, yogurt and crackers with salted tops.',
  days: [
    ['Mon', ['Veggie egg scramble and toast', 'Veggie egg scramble with toast'], ['Chicken salad sandwich', 'Chicken salad with grapes'], ['Lemon herb chicken, rice, green beans', 'Lemon herb chicken with rice and green beans']],
    ['Tue', ['Cream of wheat and blueberries', 'Cream of wheat with blueberries'], ['Leftover lemon chicken over rice', 'Lemon herb chicken with rice and green beans'], ['Cabbage and turkey stir-fry over rice', 'Cabbage and turkey stir-fry']],
    ['Wed', ['Egg, English muffin and apple', 'Egg and English muffin with apple'], ['Leftover stir-fry', 'Cabbage and turkey stir-fry'], ['Garlic baked fish, buttered pasta, cauliflower', 'Garlic baked fish with pasta and cauliflower']],
    ['Thu', ['Bagel half, cream cheese and strawberries', 'Bagel half with cream cheese and strawberries'], ['Chicken salad on lettuce, unsalted-top crackers', 'Chicken salad with grapes'], ['Pork chop with apples and onions, carrots, roll', 'Pork chop with apples and onions']],
    ['Fri', ['Veggie egg scramble and toast', 'Veggie egg scramble with toast'], ['Homemade chicken rice soup', 'Homemade chicken rice soup (no store broth)'], ['Burger on a white bun, cucumber salad', 'Burger with cucumber salad']],
    ['Sat', ['Cream of wheat and blueberries', 'Cream of wheat with blueberries'], ['Leftover soup', 'Homemade chicken rice soup (no store broth)'], ['Lemon herb chicken, rice, zucchini', 'Lemon herb chicken with rice and green beans']],
    ['Sun', ['One small pancake with sugar-free syrup, and an egg', null], ['Leftover chicken salad sandwich', 'Chicken salad with grapes'], ['Cabbage and turkey stir-fry, pineapple', 'Cabbage and turkey stir-fry']]
  ],
  list: [
    ['chicken thigh', 2.5, 'lb', 'meat'], ['ground turkey', 1, 'lb', 'meat'], ['pork chop', 3, '', 'meat'], ['ground beef', 1, 'lb', 'meat'], ['tilapia', 1, 'bag', 'seafood'],
    ['egg', 12, '', 'dairy'], ['egg white', 1, 'carton', 'dairy'], ['butter', null, '', 'dairy'], ['cream cheese', 1, 'tub', 'dairy'], ['sour cream', 1, 'tub', 'dairy'], ['rice milk', null, '', 'drink'],
    ['apple', 5, '', 'produce'], ['blueberries', 1, 'pack', 'produce'], ['strawberries', 1, 'pack', 'produce'], ['grapes', null, '', 'produce'], ['pineapple', null, '', 'produce'],
    ['lemon', 3, '', 'produce'], ['cabbage', 1, '', 'produce'], ['cauliflower', 1, '', 'produce'], ['green beans', null, '', 'produce'], ['zucchini', 2, '', 'produce'],
    ['bell pepper', 3, '', 'produce'], ['yellow onion', 3, '', 'produce'], ['red onion', 1, '', 'produce'], ['cucumber', 2, '', 'produce'], ['carrot', 1, 'bag', 'produce'],
    ['celery', 1, '', 'produce'], ['lettuce', 1, '', 'produce'], ['garlic', 1, '', 'produce'], ['ginger', 1, '', 'produce'], ['parsley', 1, 'bunch', 'produce'], ['dill', 1, 'bunch', 'produce'],
    ['white bread', 1, 'loaf', 'bakery'], ['english muffin', 1, 'pack', 'bakery'], ['bagel', 1, 'pack', 'bakery'], ['hamburger bun', 1, 'pack', 'bakery'], ['dinner roll', 1, 'pack', 'bakery'],
    ['white rice', null, '', 'pantry'], ['pasta', null, '', 'pantry'], ['cream of wheat', null, '', 'pantry'], ['rice cake', 1, 'pack', 'pantry'], ['unsalted-top crackers', null, '', 'pantry'],
    ['unsalted pretzels', null, '', 'pantry'], ['olive oil', null, '', 'pantry'], ['canola oil', null, '', 'pantry'], ['mayonnaise', null, '', 'pantry'], ['mustard', null, '', 'pantry'],
    ['rice vinegar', null, '', 'pantry'], ['honey', null, '', 'pantry'], ['sugar-free syrup', null, '', 'pantry'], ['low-sugar jelly', null, '', 'pantry'],
    ['salt-free seasoning', null, '', 'spice'], ['black pepper', null, '', 'spice'], ['garlic powder', null, '', 'spice'], ['onion powder', null, '', 'spice'], ['paprika', null, '', 'spice'],
    ['oregano', null, '', 'spice'], ['thyme', null, '', 'spice'], ['sage', null, '', 'spice'], ['cinnamon', null, '', 'spice'], ['bay leaves', null, '', 'spice']
  ],
  checks: [
    'Meat and poultry: every pack says no solution added.',
    'Fish: plain frozen tilapia or cod, no breading or sauce.',
    'Rice milk: unenriched, with no “phos” in the ingredients.',
    'Salt-free seasoning: no potassium chloride.',
    'Pancake mix, if any: no phosphate in the ingredients.',
    'Skip at checkout: bananas, oranges, potatoes, tomato sauce, beans, cheese, deli meat, store broth, colas, salt substitutes, star fruit.'
  ],
  questions: [
    'What is the daily protein target in grams, based on weight?',
    'What are the latest potassium, phosphorus and A1c results, and should any limits be tighter?',
    'What should the sodium and fluid limits be?',
    'Is a phosphate binder needed with meals, and do the diabetes medicines need adjusting with this diet?',
    'How often can beans and cheese fit, once potassium and phosphorus results are back?',
    'Can we get a referral to a renal dietitian?'
  ],
  sources: [{ title: 'DaVita: 5 diet guidelines for stage 5 CKD non-dialysis patients', url: 'https://davita.com/diet-nutrition/articles/5-diet-guidelines-for-stage-5-ckd-non-dialysis-patients/' }]
};

// True once someone in the family has the renal starter pack applied, so the Kitchen can offer the week up front.
function hasRenalPack() { return (State.rules || []).some(function (r) { return !r.deleted && /Renal-friendly remix/.test(r.source || ''); }); }
function recipeByTitle(title) { return title ? State.recipes.find(function (r) { return r.title === title && !r.deleted; }) : null; }
function planCell(cell) {
  var r = recipeByTitle(cell[1]);
  return r ? '<button class="linkish" onclick="showScreen(\'recipe\',\'' + r.id + '\')">' + esc(cell[0]) + '</button>' : esc(cell[0]);
}
function mealPlanCard() {
  return '<div class="card tappable" onclick="showScreen(\'mealplan\')"><h3>' + esc(RENAL_WEEK.title) + '</h3><div class="muted">' + esc(RENAL_WEEK.about) + '</div></div>';
}
function renderMealPlan() {
  var w = RENAL_WEEK, missing = RENAL_RECIPES.filter(function (r) { return !recipeByTitle(r.title); }).length;
  var open = State.shopping.filter(function (s) { return !s.done && s.reason === 'renal_week'; }).length;
  return (State.profiles.length > 1 ? profileSwitcher() : '') + '<p class="muted">' + esc(w.about) + '</p>' +
    '<div class="note">' + esc(w.note) + '</div>' +
    '<div class="btn-row writer-only">' +
      (missing ? '<button class="btn" onclick="mealPlanAddRecipes()">Add the week’s recipes (' + missing + ')</button>' : '') +
      '<button class="btn' + (missing ? ' ghost' : '') + '" onclick="mealPlanAddList()">' + (open ? 'Shopping list added (' + open + ')' : 'Add the shopping list') + '</button>' +
      '<button class="btn ghost" onclick="mealPlanQuestions()">Questions for the doctor</button>' +
    '</div>' +
    (missing ? '' : '<p class="muted">The week’s recipes are in Recipes. Tap a meal below to open it.</p>') +
    '<h2>The rules in one screen</h2><div class="table-wrap"><table class="io-table"><thead><tr><th>What</th><th>Target for now</th><th>Why</th></tr></thead><tbody>' +
      w.rules.map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td><td class="muted">' + esc(r[2]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    w.tips.map(function (t) { return '<p><b>' + esc(t[0]) + ':</b> ' + esc(t[1]) + '</p>'; }).join('') +
    '<h2>Daily pattern</h2><div class="card">' + w.pattern.map(function (p) { return '<div class="list-item"><div class="grow"><b>' + esc(p[0]) + ':</b> ' + esc(p[1]) + '</div></div>'; }).join('') + '</div>' +
    '<p class="muted">' + esc(w.produce) + '</p>' +
    '<h2>7-day menu</h2><div class="table-wrap"><table class="io-table"><thead><tr><th>Day</th><th>Breakfast</th><th>Lunch</th><th>Dinner</th></tr></thead><tbody>' +
      w.days.map(function (d) { return '<tr><td><b>' + esc(d[0]) + '</b></td><td>' + planCell(d[1]) + '</td><td>' + planCell(d[2]) + '</td><td>' + planCell(d[3]) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
    '<h2>Snacks</h2><div class="card">' + w.snacks.map(function (s) { return '<div class="list-item"><div class="grow">' + planCell(s) + '</div></div>'; }).join('') +
      '<p class="muted">Skip: ' + esc(w.skipSnacks) + '</p></div>' +
    '<h2>Check at the store</h2><div class="card">' + w.checks.map(function (c) { return '<div class="list-item"><div class="grow">' + esc(c) + '</div></div>'; }).join('') + '</div>' +
    '<h2>Questions for the doctor</h2><div class="card">' + w.questions.map(function (q, i) { return '<div class="list-item"><div class="grow">' + (i + 1) + '. ' + esc(q) + '</div></div>'; }).join('') + '</div>' +
    '<p class="muted">Source: ' + w.sources.map(function (s) { return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>'; }).join(', ') + '</p>';
}
function mealPlanAddRecipes() {
  addRenalStarter().then(function (n) { toast(n ? n + ' recipes added' : 'You already have these recipes'); refresh(); }).catch(function (e) { toast(e.message); });
}
// Finds an ingredient by exact name or makes it, so "pineapple" never lands on "apple" and "rice milk" never on "milk".
function planIngredient(name, aisle) {
  var found = Logic.exactIngredient(name, State.ingredients);
  if (found) return Promise.resolve(found);
  return DB.put('ingredients', { name: name, category: aisle, aliases: [], nutrition_source: null }).then(function (r) { State.ingredients.push(r); S.ingById[r.id] = r; return r; });
}
// Adds the week's groceries to the shopping list, skipping anything already on it.
function mealPlanAddList() {
  var added = 0, c = Promise.resolve();
  RENAL_WEEK.list.forEach(function (row) {
    c = c.then(function () { return planIngredient(row[0], row[3]); }).then(function (ing) {
      if (State.shopping.some(function (s) { return s.ingredient_id === ing.id && !s.done; })) return null;
      added++;
      return DB.put('shopping_list', { ingredient_id: ing.id, qty: row[1], unit: row[2], reason: 'renal_week', recipe_id: null, done: false });
    });
  });
  c.then(loadAll).then(function () { if (Sync.enabled()) syncNow(); toast(added ? added + ' items added to the list' : 'Everything is already on the list'); refresh(); }).catch(function (e) { toast(e.message); });
}
// Starts a question sheet (the same kind as the pharmacist sheet) with the plan's doctor questions.
function mealPlanQuestions() {
  var pid = State.activeProfile || (State.profiles.length === 1 ? State.profiles[0].id : null);
  if (!pid) return toast(State.profiles.length ? 'Pick a person at the top first' : 'Add a person in Settings first');
  var title = 'Questions for the kidney doctor';
  var open = (State.records || []).find(function (r) { return r.kind === 'plan' && r.for_profile_id === pid && r.title === title && (r.fields || {}).status === 'to_ask'; });
  if (open) return showScreen('plan', { id: open.id });
  var qs = RENAL_WEEK.questions.map(function (q) { return { text: q, why: 'From the renal-friendly week starter plan.', from: 'plan', med_id: null, sources: RENAL_WEEK.sources }; });
  DB.put('records', { kind: 'plan', for_profile_id: pid, title: title, occurred_at: new Date().toISOString(), fields: { sheet: 2, status: 'to_ask', questions: qs } })
    .then(function (rec) { return loadAll().then(function () { if (Sync.enabled()) syncNow(); showScreen('plan', { id: rec.id }); }); })
    .catch(function (e) { toast(e.message); });
}
