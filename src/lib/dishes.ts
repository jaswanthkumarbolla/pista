import { shouldNotCut } from './targets';
import type { Macros, Place, Profile } from './types';

type Kind = 'vegan' | 'veg' | 'egg' | 'fish' | 'meat';
export type Dish = { name: string; kcal: number; protein: number; carbs: number; fat: number; kind: Kind; has: string[]; jain: boolean; tip: string };

/** Typical single portions. Hand-written estimates for choosing, not any restaurant's own numbers. */
const d = (name: string, kcal: number, protein: number, carbs: number, fat: number, kind: Kind, has = '', tip = '', jain = false): Dish => ({
  name, kcal, protein, carbs, fat, kind, has: has ? has.split(' ') : [], tip, jain,
});

const MENU: Record<string, Dish[]> = {
  south_indian: [
    d('2 idlis with sambar', 240, 9, 46, 2, 'vegan', '', 'Ask for extra sambar'),
    d('Plain dosa with sambar', 290, 8, 48, 7, 'vegan', '', 'Ask for less oil'),
    d('Vegetable uttapam', 340, 9, 55, 9, 'vegan', '', 'One is plenty with sambar'),
    d('Masala dosa', 400, 8, 60, 14, 'vegan', '', 'Skip the butter on top'),
    d('South Indian veg meals', 650, 17, 110, 15, 'veg', 'dairy', 'Go easy on the rice refill'),
    d('Egg curry with 2 chapatis', 460, 20, 42, 23, 'egg', 'egg gluten'),
    d('Fish curry with rice', 520, 28, 65, 16, 'fish', 'fish'),
  ],
  north_indian: [
    d('Dal tadka with 2 rotis', 400, 17, 64, 9, 'veg', 'gluten dairy', 'Ask for dry rotis'),
    d('Rajma with a small rice', 430, 16, 74, 8, 'vegan'),
    d('Paneer tikka', 360, 22, 10, 26, 'veg', 'dairy', 'Grilled, not in gravy', true),
    d('Jain dal with 2 rotis', 380, 16, 62, 8, 'veg', 'gluten dairy', 'Say no onion, no garlic', true),
    d('Tandoori chicken, 2 pieces', 300, 38, 5, 14, 'meat', 'dairy', 'Grilled, so light on oil'),
    d('Chicken tikka with 1 roti', 380, 40, 22, 14, 'meat', 'gluten dairy'),
    d('Egg bhurji with 2 rotis', 430, 20, 42, 20, 'egg', 'egg gluten'),
  ],
  chinese: [
    d('Steamed vegetable dumplings, 6', 260, 8, 42, 6, 'vegan', 'gluten soy'),
    d('Tofu and greens stir-fry', 320, 18, 18, 20, 'vegan', 'soy', 'Ask for light oil'),
    d('Hot and sour soup with tofu', 180, 10, 18, 7, 'egg', 'soy egg'),
    d('Steamed fish with ginger', 280, 36, 6, 12, 'fish', 'fish soy'),
    d('Chicken and broccoli with rice', 480, 34, 56, 13, 'meat', 'soy'),
  ],
  thai: [
    d('Papaya salad', 180, 5, 28, 6, 'fish', 'fish nuts', 'Usually made with fish sauce'),
    d('Tom yum with prawns', 210, 20, 14, 8, 'fish', 'shellfish fish'),
    d('Tofu basil stir-fry with rice', 460, 18, 62, 16, 'vegan', 'soy', 'Ask for no fish sauce'),
    d('Chicken basil stir-fry with rice', 520, 32, 60, 17, 'meat', 'soy fish'),
  ],
  vietnamese: [
    d('Fresh tofu rice paper rolls', 220, 9, 34, 5, 'vegan', 'soy nuts'),
    d('Chicken pho', 420, 30, 56, 8, 'meat', 'fish', 'Broth first, noodles after'),
    d('Prawn rice paper rolls', 210, 13, 32, 3, 'fish', 'shellfish nuts'),
  ],
  japanese: [
    d('Edamame and cold tofu', 260, 24, 16, 12, 'vegan', 'soy', 'Skip the fish flakes on the tofu'),
    d('Salmon sashimi with rice', 430, 28, 50, 13, 'fish', 'fish soy'),
    d('Vegetable soba', 380, 14, 70, 4, 'fish', 'gluten soy fish', 'The broth is usually made with fish'),
    d('Chicken yakitori, 4 sticks', 320, 32, 12, 15, 'meat', 'soy'),
  ],
  korean: [
    d('Bibimbap with tofu', 480, 18, 72, 13, 'egg', 'egg soy sesame', 'Sauce on the side'),
    d('Soft tofu stew', 290, 19, 14, 18, 'fish', 'soy shellfish', 'Often has seafood in the broth'),
    d('Chicken bibimbap', 540, 32, 70, 14, 'meat', 'egg soy sesame'),
  ],
  pizza: [
    d('2 slices of vegetable pizza', 460, 19, 60, 16, 'veg', 'gluten dairy', 'Thin crust if they have it'),
    d('Half a margherita', 440, 18, 56, 16, 'veg', 'gluten dairy', 'Share the other half'),
  ],
  italian: [
    d('Minestrone with bread', 290, 10, 46, 7, 'vegan', 'gluten'),
    d('Caprese salad', 330, 18, 8, 25, 'veg', 'dairy', 'Dressing on the side', true),
    d('Tomato pasta, small', 420, 13, 70, 10, 'vegan', 'gluten'),
    d('Grilled fish with vegetables', 360, 36, 12, 18, 'fish', 'fish'),
  ],
  mexican: [
    d('Bean burrito bowl', 500, 18, 78, 13, 'vegan', '', 'Extra beans, light rice'),
    d('2 grilled fish tacos', 380, 25, 38, 14, 'fish', 'fish'),
    d('Chicken burrito bowl', 560, 38, 62, 17, 'meat', '', 'Salsa instead of sour cream'),
  ],
  arab: [
    d('Hummus with 1 pita', 380, 13, 48, 15, 'vegan', 'gluten sesame'),
    d('Falafel salad plate', 420, 15, 42, 22, 'vegan', 'sesame', 'Tahini on the side'),
    d('Lentil soup', 220, 12, 34, 4, 'vegan'),
    d('Shish tawook with salad', 390, 42, 12, 19, 'meat', 'dairy', 'Grilled, very good protein'),
  ],
  mediterranean: [
    d('Greek salad with feta', 320, 10, 14, 26, 'veg', 'dairy'),
    d('Grilled chicken souvlaki', 380, 38, 22, 15, 'meat', 'dairy gluten'),
  ],
  burger: [
    d('Veggie burger, no mayo', 410, 16, 55, 14, 'veg', 'gluten', 'Salad instead of fries'),
    d('Grilled chicken burger', 430, 32, 42, 15, 'meat', 'gluten', 'Salad instead of fries'),
  ],
  chicken: [
    d('Grilled chicken with slaw', 390, 38, 14, 20, 'meat', 'egg', 'Grilled over fried if you can'),
  ],
  salad: [
    d('Grain and bean salad', 400, 16, 54, 14, 'vegan', '', 'Dressing on the side'),
    d('Paneer or feta salad', 380, 20, 18, 26, 'veg', 'dairy'),
    d('Chicken salad', 390, 36, 16, 20, 'meat', ''),
  ],
  juice: [
    d('Fruit bowl', 160, 2, 39, 1, 'vegan', '', 'More filling than juice', true),
    d('Plain lassi or buttermilk', 130, 6, 14, 5, 'veg', 'dairy', 'Ask for no sugar', true),
  ],
  coffee_shop: [
    d('Vegetable sandwich', 320, 10, 46, 11, 'veg', 'gluten dairy'),
    d('Eggs on toast', 350, 19, 30, 17, 'egg', 'egg gluten'),
    d('Coffee with milk, no sugar', 90, 5, 8, 4, 'veg', 'dairy', 'A snack more than a meal', true),
  ],
  ethiopian: [
    d('Lentil stew with injera', 450, 19, 78, 7, 'vegan'),
    d('Doro wat, small, with injera', 520, 32, 55, 19, 'meat', 'egg dairy'),
  ],
};

const ALIAS: Record<string, string[]> = {
  indian: ['south_indian', 'north_indian'], regional: [], chettinad: ['south_indian'], kerala: ['south_indian'], andhra: ['south_indian'], coorg: ['south_indian'], udupi: ['south_indian'],
  punjabi: ['north_indian'], rajasthan: ['north_indian'], rajasthani: ['north_indian'], gujarati: ['north_indian'], calcutta: ['north_indian'], bengali: ['north_indian'], mughlai: ['north_indian'], kebab: ['north_indian'], biryani: ['north_indian'],
  asian: ['chinese', 'thai'], noodle: ['chinese'], malaysian: ['chinese'], indonesian: ['chinese'], sushi: ['japanese'], ramen: ['japanese'],
  middle_eastern: ['arab'], lebanese: ['arab'], turkish: ['arab'], falafel: ['arab'], shawarma: ['arab'], greek: ['mediterranean'],
  coffee: ['coffee_shop'], tea: ['coffee_shop'], breakfast: ['coffee_shop'], sandwich: ['coffee_shop'], panini: ['coffee_shop'], american: ['burger'], plant_based: ['salad'], healthy: ['salad'], lassi: ['juice'], tex_mex: ['mexican'], african: ['ethiopian'],
};
const FAVOURITE: Record<string, string[]> = {
  'North Indian': ['north_indian'], 'South Indian': ['south_indian'], Chinese: ['chinese'], Italian: ['italian', 'pizza'], Mexican: ['mexican'], Japanese: ['japanese'], Thai: ['thai'],
  'Middle Eastern': ['arab'], American: ['burger'], Korean: ['korean'], African: ['ethiopian'], Mediterranean: ['mediterranean'],
};
/** Places whose name says snacks or sweets. Lovely, but not where to send someone looking for a proper light meal. */
const SNACKS = /vada ?pav|kachori|pani ?puri|gol ?gappa|chaat|samosa|bhaj|mithai|sweets|bakery|bakes|cake|ice ?cream|gelato|donut|doughnut|waffle|dessert/i;
const SWEET = /ice_cream|dessert|donut|cake|chocolate|bakery|pastry/;

const AVOID: [RegExp, string][] = [
  [/dairy|milk|lactose|cheese/i, 'dairy'], [/nut/i, 'nuts'], [/gluten|wheat|celiac|coeliac/i, 'gluten'], [/shellfish|prawn|shrimp|crab|seafood/i, 'shellfish'],
  [/fish|seafood/i, 'fish'], [/egg/i, 'egg'], [/soy/i, 'soy'], [/sesame|tahini/i, 'sesame'],
];

const BROAD = new Set(['indian', 'asian', 'regional', 'international', 'local']);

/** Which dish lists apply. Broad labels like "asian" only count when the map says nothing more precise. */
function families(p: Place) {
  const exact = p.cuisines.filter((c) => !BROAD.has(c));
  return [...new Set((exact.length ? exact : p.cuisines).flatMap((c) => ALIAS[c] ?? (MENU[c] ? [c] : [])))];
}

function allowed(dish: Dish, p: Place, who: Profile) {
  const { kind } = dish;
  const certified = (k: string) => ['yes', 'only'].includes(p.diets[k] ?? '');
  const diet: Record<string, boolean> = {
    Everything: true,
    Vegetarian: kind === 'vegan' || kind === 'veg',
    Vegan: kind === 'vegan',
    'Eggs, no meat': kind !== 'meat' && kind !== 'fish',
    Pescatarian: kind !== 'meat',
    Halal: kind !== 'meat' || certified('halal'),
    Jain: dish.jain,
    Kosher: (kind !== 'meat' || certified('kosher')) && !dish.has.includes('shellfish'),
  };
  if (!(diet[who.diet] ?? true)) return false;
  const avoid = who.avoid.toLowerCase();
  if (AVOID.some(([re, tag]) => re.test(avoid) && dish.has.includes(tag))) return false;
  const words = avoid.split(/[^a-z]+/).filter((w) => w.length > 3);
  return !words.some((w) => dish.name.toLowerCase().includes(w.replace(/s$/, '')));
}

/** A sensible size for this meal: what is left today, shared over the meals still to come. Never tiny. */
export function mealBudget(who: Profile, eaten: Macros, hour = new Date().getHours()) {
  const left = who.target.kcal - eaten.kcal;
  const meals = hour < 5 ? 1 : hour < 11 ? 3 : hour < 16 ? 2 : 1;
  const floor = shouldNotCut(who) ? 450 : 350;
  const cap = who.target.kcal * 0.38;
  return Math.round(Math.max(floor, Math.min(left / meals, cap)) / 10) * 10;
}

const LIGHT_COOKING = /steamed|grilled|tandoori|tikka|idli|soup|salad|sambar|dal|rajma|bowl|sashimi|lentil/i;

/** How well a dish serves the eater: protein for its size, gentle on oil, and enough to count as a meal. */
function merit(x: Dish, budget: number, wantProtein: boolean) {
  const proteinShare = (x.protein * 4) / x.kcal;
  const fatShare = (x.fat * 9) / x.kcal;
  let m = proteinShare * (wantProtein ? 5 : 3);
  m -= Math.max(0, fatShare - 0.35) * 2;
  if (LIGHT_COOKING.test(x.name)) m += 0.5;
  if (x.kcal < Math.min(budget, 600) * 0.35) m -= 0.8; // a snack, not a meal
  if (x.kcal > 600) m -= 0.4;
  return m;
}

const proteinBehind = (who: Profile, eaten: Macros) => eaten.protein / Math.max(1, who.target.protein) < eaten.kcal / who.target.kcal + 0.05;

export function dishesFor(p: Place, who: Profile, eaten: Macros, budget: number): Dish[] {
  const want = proteinBehind(who, eaten);
  return families(p)
    .flatMap((f) => MENU[f])
    .filter((x) => allowed(x, p, who) && x.kcal <= budget * 1.1)
    .sort((a, b) => merit(b, budget, want) - merit(a, budget, want))
    .slice(0, 3);
}

export type Spot = Place & { dishes: Dish[]; minutes: number };

/** Nearby places, best match first: something fitting to order, food you like, then distance. */
export function rankSpots(places: Place[], who: Profile, eaten: Macros, budget: number): Spot[] {
  const liked = who.cuisines.flatMap((c) => FAVOURITE[c] ?? []);
  const dietTag = { Vegetarian: 'vegetarian', Vegan: 'vegan', Halal: 'halal', Kosher: 'kosher' }[who.diet];
  const pool = places
    .filter((p) => !(dietTag && p.diets[dietTag] === 'no') && !SNACKS.test(p.name) && !(p.cuisines.length && p.cuisines.every((c) => SWEET.test(c))))
    .map((p) => {
      const dishes = dishesFor(p, who, eaten, budget);
      const minutes = Math.max(1, Math.round((p.meters * 1.3) / 80));
      const fam = families(p);
      const best = dishes[0];
      let score = dishes.length * 0.4 - minutes * 0.16;
      if (best) score += merit(best, budget, proteinBehind(who, eaten)) * 1.5;
      if (p.cuisines.every((c) => BROAD.has(c))) score -= 1; // too broad to be sure what they serve
      if (fam.some((f) => liked.includes(f))) score += 2;
      if (fam.includes('salad')) score += 1;
      if (dietTag && ['yes', 'only'].includes(p.diets[dietTag] ?? '')) score += p.diets[dietTag] === 'only' ? 2.5 : 1.5;
      if (p.guessed) score -= 0.5;
      if (p.kind === 'fast_food') score -= 0.7;
      if (p.openNow === false) score -= 4; // shut right now: last, not gone
      if (p.rating && (p.ratings ?? 0) >= 20) score += (p.rating - 4) * 1.5;
      if (fam.every((f) => f === 'coffee_shop' || f === 'juice')) score -= 1.5;
      return { spot: { ...p, dishes, minutes }, score };
    })
    .filter(({ spot }) => spot.dishes.length > 0)
    .sort((a, b) => b.score - a.score);

  // Pick one at a time, and let each repeat of the same suggestion count for less, so the list offers real choice.
  const picks: Spot[] = [];
  const offered: Record<string, number> = {};
  while (picks.length < 10 && pool.length) {
    const worth = (x: (typeof pool)[number]) => x.score - (offered[x.spot.dishes[0].name] ?? 0) * 0.7;
    const at = pool.reduce((best, x, i) => (worth(x) > worth(pool[best]) ? i : best), 0);
    const [{ spot }] = pool.splice(at, 1);
    if (picks.some((s) => s.name.toLowerCase() === spot.name.toLowerCase())) continue;
    offered[spot.dishes[0].name] = (offered[spot.dishes[0].name] ?? 0) + 1;
    picks.push(spot);
  }
  return picks;
}

const NICE: Record<string, string> = { arab: 'Middle Eastern', coffee_shop: 'Café', juice: 'Juice bar', regional: 'Regional', indian: 'Indian' };
export function cuisineLabel(p: Place) {
  const c = p.cuisines[0];
  if (!c) return 'Restaurant';
  const words = NICE[c] ?? c.replace(/_/g, ' ').replace(/(^|\s)\w/g, (m) => m.toUpperCase());
  return p.guessed ? `Probably ${words}` : words;
}
