import type { Macros } from './types';

export type Part = { label: string; share: number; says: string };
export type Rating = { score: number; word: string; parts: Part[] };

const clamp = (x: number) => Math.min(1, Math.max(0, x));

/**
 * How well a food fuels you, worked out on the phone from its numbers, so the same food always gets the same score.
 * Three parts: does it keep you full, are the macros balanced, and how much food do you get for the calories.
 * It is a rough guide and knows nothing about vitamins or how the food makes you feel.
 */
export function rate(f: Macros & { grams?: number }): Rating | null {
  const energy = f.protein * 4 + f.carbs * 4 + f.fat * 9;
  if (energy < 5 || f.kcal < 5) return null; // water, black tea
  const protein = (f.protein * 4) / energy;
  const fat = (f.fat * 9) / energy;
  const carbs = (f.carbs * 4) / energy;
  const full = clamp(protein / 0.3 + f.fiber / (f.kcal / 100) / 4);
  // Whole ranges count as balanced: carbs up to 60% of the energy, fat up to 30%.
  const even = clamp(1 - Math.max(0, fat - 0.3) * 2 - Math.max(0, carbs - 0.6) * 1.8);
  const light = f.grams ? clamp((420 - (f.kcal / f.grams) * 100) / 300) : null;
  const total = light === null ? full * 0.57 + even * 0.43 : full * 0.4 + even * 0.3 + light * 0.3;
  const score = Math.round((1 + total * 9) * 10) / 10;
  const parts: Part[] = [
    { label: 'Keeps you full', share: full, says: full > 0.66 ? 'Good protein or fibre' : full > 0.33 ? 'Some protein and fibre' : 'Goes quickly, so pair it' },
    { label: 'Balance', share: even, says: even > 0.8 ? 'Nothing takes over' : fat > 0.3 ? 'Leans on fat' : 'Leans on carbs' },
  ];
  if (light !== null) parts.push({ label: 'Lightness', share: light, says: light > 0.66 ? 'Plenty of food for the calories' : light > 0.33 ? 'Middling' : 'A lot packed into a little' });
  return { score, word: score >= 7.5 ? 'Fuels you well' : score >= 5 ? 'Good company' : 'For the joy of it', parts };
}
