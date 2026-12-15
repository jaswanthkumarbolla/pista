import type { Macros } from './types';

const pick = <T,>(list: T[], seed: number) => list[Math.abs(Math.floor(seed)) % list.length];

export function greeting(name: string, d = new Date()) {
  const h = d.getHours();
  if (h < 5) return `Still up, ${name}?`;
  if (h < 12) return `Morning, ${name}`;
  if (h < 17) return `Afternoon, ${name}`;
  return `Evening, ${name}`;
}

const DAILY = [
  'Nobody paints a masterpiece in one lunch. Just add a bit today.',
  'You showed up. That was the hard part.',
  'Slow is fine. I walk like this on purpose.',
  'One good plate is enough to change a day.',
  'Eat the thing you like. Then tell me about it.',
  'A messy day still grows something.',
  'Your body has carried you all week. Feed it well.',
];

/** The big line on the landing page. A new one each day, the same all day. */
export const dailyLine = (d = new Date()) => (d.getHours() < 5 ? 'I will keep you company. Soft voices only.' : pick(DAILY, d.getDate() + d.getMonth()));

/** The food page. Encouraging, never scolding. */
export function foodLine(o: { eaten: Macros; target: Macros; meals: number }) {
  if (o.meals === 0) return 'Nothing yet. I am watching the kitchen.';
  if (o.eaten.kcal > o.target.kcal * 1.05) return 'Big day, lots of colour. Tomorrow is a fresh branch.';
  if (o.eaten.protein < o.target.protein * 0.35 && new Date().getHours() >= 15) return 'The blue fronds look short. Some protein next?';
  if (o.eaten.kcal > o.target.kcal * 0.85) return 'You fed us well today.';
  return 'Growing nicely. What is next?';
}
