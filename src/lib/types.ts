export type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };

export type FoodItem = Macros & { name: string; portion: string; grams: number };

/** What one answer does to the estimate, so answering needs no second trip to the AI. */
export type Effect = { item: number; scale: number; addFat: number; portion: string; rename: string };

export type Question = { question: string; why: string; options: string[]; effects?: Effect[] };

export type Analysis = {
  isFood: boolean;
  dish: string;
  cuisine: string;
  confidence: 'low' | 'medium' | 'high';
  items: FoodItem[];
  kcalLow: number;
  kcalHigh: number;
  questions: Question[];
  petLine: string;
};

export type Answer = { question: string; answer: string };

export type Slot = 'breakfast' | 'lunch' | 'snack' | 'dinner';

/** A closer look at one food, fetched the first time its page is opened. */
export type Note = { about: string; gives: string; tip: string; sugar: number; satFat: number; sodium: number };

export type Meal = Macros & {
  id: string;
  at: number;
  dish: string;
  cuisine: string;
  slot?: Slot;
  /** What the total is made of. Meals logged before this existed do not have it until their page is opened. */
  items?: FoodItem[];
  /** One per item, same order. */
  notes?: Note[];
  sample?: boolean;
};

export type Goal = 'lose' | 'muscle' | 'steady' | 'energy' | 'peace';
export type Sex = 'female' | 'male' | 'unsaid';
export type Activity = 'desk' | 'light' | 'active' | 'athlete';
export type Mood = 'bright' | 'okay' | 'tired' | 'stressed' | 'low';

export type Profile = {
  name: string;
  petName: string;
  goal: Goal;
  why: string;
  age: number;
  heightCm: number;
  weightKg: number;
  sex: Sex;
  activity: Activity;
  diet: string;
  cuisines: string[];
  avoid: string;
  target: Macros;
};

export type Place = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  meters: number;
  kind: string;
  cuisines: string[];
  /** True when the cuisine was read from the name, not listed on the map. */
  guessed: boolean;
  diets: Record<string, string>;
  hours?: string;
  street?: string;
  /** Their own site as listed on the map. Without one there is no menu to read. */
  website?: string;
  /** From Google Maps, when the server has a key. */
  rating?: number;
  ratings?: number;
  openNow?: boolean;
  price?: 1 | 2 | 3 | 4;
  photo?: { url: string; by?: string };
  mapsUrl?: string;
  /** Google's one-line description of the place. ai: written by Gemini, which Google asks apps to say. */
  summary?: { text: string; ai: boolean };
  /** Where the place came from, for the credit line. */
  source?: 'google' | 'osm';
};

export type MenuDish = {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  /** published: the restaurant states the calories. estimated: the dish is on the menu, the numbers are ours. */
  basis: 'published' | 'estimated';
  tip: string;
};
export type Menu = { found: boolean; note: string; sourceUrl: string; dishes: MenuDish[] };

/** One reading per day, newest last. */
export type Weight = { at: number; kg: number };

/** One exchange with the pet. Kept on the phone so it remembers. */
export type Turn = {
  at: number;
  you: string;
  pista: string;
  door?: 'breathe' | 'nearby' | 'week' | 'scan';
  mood?: Mood;
  /** A meal worked out in the chat. It is not in the food log until it has a mealId. */
  draft?: Draft;
  mealId?: string;
  /** How the meal was before this turn changed or removed it, for undo. */
  before?: Meal;
  undone?: boolean;
};

export type Draft = { dish: string; cuisine: string; slot: Slot; items: FoodItem[]; /** Set when this corrects a meal that is already logged. */ target?: string };

/** What a craving turned out to be about. */
export type Why = 'hungry' | 'stress' | 'tired' | 'bored' | 'lonely' | 'joy';
export type Did = 'ate' | 'breathe' | 'talk' | 'rest';
export type Craving = { at: number; what: string; why: Why; did?: Did };
