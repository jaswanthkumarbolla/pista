import { dayKey, sum } from './store';
import type { Craving, Macros, Meal, Mood, Profile, Weight } from './types';

export type Day = { key: string; at: number; meals: Meal[]; total: Macros; mood?: Mood; future: boolean; isToday: boolean };

/** Monday to Sunday, `back` weeks ago. Built from calendar dates so clock changes cannot shift a day. */
export function weekOf(meals: Meal[], moods: Record<string, Mood>, back = 0, now = new Date()): Day[] {
  const monday = now.getDate() - ((now.getDay() + 6) % 7) - back * 7;
  const byDay = new Map<string, Meal[]>();
  for (const m of meals) byDay.set(dayKey(m.at), [...(byDay.get(dayKey(m.at)) ?? []), m]);
  return Array.from({ length: 7 }, (_, i) => {
    const noon = new Date(now.getFullYear(), now.getMonth(), monday + i, 12);
    const key = dayKey(noon.getTime());
    const list = byDay.get(key) ?? [];
    const isToday = key === dayKey(now.getTime());
    return { key, at: noon.getTime(), meals: list, total: sum(list), mood: moods[key], isToday, future: !isToday && noon > now };
  });
}

export const weekday = (d: Day, style: 'short' | 'long' = 'long') => new Date(d.at).toLocaleDateString('en-GB', { weekday: style });

/** Plain observations from logged days only. An unlogged day is unknown, not zero. */
export function noticed(days: Day[], who: Profile): string[] {
  const logged = days.filter((d) => d.meals.length);
  const done = logged.filter((d) => !d.isToday); // today is still being eaten
  const out: string[] = [];
  if (!logged.length) return out;
  const meals = logged.reduce((n, d) => n + d.meals.length, 0);
  out.push(`You showed me ${meals} ${meals === 1 ? 'meal' : 'meals'} on ${logged.length} ${logged.length === 1 ? 'day' : 'days'}.`);
  if (done.length >= 2) {
    const top = done.reduce((a, b) => (b.total.protein > a.total.protein ? b : a));
    out.push(`${weekday(top)} grew the tallest fronds, with ${Math.round(top.total.protein)} g of protein.`);
    const avg = done.reduce((n, d) => n + d.total.protein, 0) / done.length;
    const gap = Math.round(who.target.protein - avg);
    out.push(gap > who.target.protein * 0.15 ? `About ${gap} g more protein a day would reach your plan. ${/vegan/i.test(who.diet) || /dairy|milk|lactose/i.test(who.avoid) ? 'Some dal or beans' : 'A bowl of dal or curd'} gets you part of the way.` : 'Your protein is right around your plan. Lovely and blue.');
  }
  return out;
}

const DAY = 86_400_000;

/** A made-up week, shown only when asked for and never saved. */
export function exampleWeek(who: Profile, now = new Date()) {
  const meal = (ago: number, hour: number, dish: string, kcal: number, protein: number, carbs: number, fat: number): Meal => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, hour);
    return { id: `ex-${ago}-${hour}`, at: d.getTime(), dish, cuisine: '', kcal, protein, carbs, fat, fiber: 5, sample: true };
  };
  // [protein, carbs, fat] leanings, so each day grows a different picture.
  const lean = [[1.3, 0.8, 1], [0.8, 1.2, 0.8], [1.5, 0.7, 1.2], [1, 1, 1], [0.7, 1.4, 0.7], [1.1, 1.1, 1.5], [1.2, 0.9, 0.7]];
  const day = (ago: number, n: number): Meal[] => {
    const [p, c, f] = lean[n];
    const eat = (hour: number, dish: string, protein: number, carbs: number, fat: number) =>
      meal(ago, hour, dish, protein * p * 4 + carbs * c * 4 + fat * f * 9, protein * p, carbs * c, fat * f);
    return [
      eat(9, ['Idli and sambar', 'Masala oats', 'Poha', 'Upma'][n % 4], 13, 50, 8),
      eat(13, ['Chole and rice', 'Veg thali', 'Bean burrito bowl', 'Dal and rotis'][n % 4], 26, 84, 19),
      ...(n % 3 ? [eat(17, 'Fruit and nuts', 6, 28, 7)] : []),
      ...(n === 2 ? [] : [eat(20, ['Khichdi', 'Tofu stir-fry', 'Rajma and rotis', 'Lentil soup'][n % 4], 30, 40, 20)]),
    ];
  };
  // Ends on Sunday so the whole week is filled in.
  const sunday = (now.getDay() + 6) % 7 === 6 ? 0 : ((now.getDay() + 6) % 7) + 1;
  const round = (m: Meal): Meal => ({ ...m, kcal: Math.round(m.kcal), protein: Math.round(m.protein), carbs: Math.round(m.carbs), fat: Math.round(m.fat) });
  // Sunday back to Monday, leaving Thursday unlogged because real weeks have gaps.
  const meals = lean.flatMap((_, i) => (i === 3 ? [] : day(sunday + i, i).map(round)));
  const feel: Mood[] = ['bright', 'okay', 'bright', 'tired', 'okay', 'stressed', 'okay'];
  const moods = Object.fromEntries(feel.map((m, i) => [dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - sunday - i, 12).getTime()), m]));
  const weights: Weight[] = [0.9, 1.1, 0.6, 0.7, 0.2, 0.3, 0].map((up, i) => ({ at: now.getTime() - (6 - i) * 5 * DAY, kg: Math.round((who.weightKg + up) * 10) / 10 }));
  const cravings: Craving[] = [0, 7, 14, 21].map((ago, i) => ({
    at: new Date(now.getFullYear(), now.getMonth(), now.getDate() - sunday - ago, 20, 30).getTime(),
    what: ['Ice cream', 'Chips', 'Ice cream', 'Pizza'][i],
    why: 'stress',
  }));
  return { meals, moods, weights, cravings, back: sunday ? 1 : 0 };
}
