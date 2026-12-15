import type { Activity, Goal, Macros, Sex } from './types';

type Body = { age: number; heightCm: number; weightKg: number; sex: Sex; activity: Activity; goal: Goal };

const ACTIVITY: Record<Activity, number> = { desk: 1.3, light: 1.45, active: 1.6, athlete: 1.8 };
const SEX_OFFSET: Record<Sex, number> = { male: 5, female: -161, unsaid: -78 };
const FLOOR: Record<Sex, number> = { male: 1500, female: 1200, unsaid: 1350 };

/** True when eating below maintenance would be a bad idea, whatever goal was picked. */
export function shouldNotCut({ age, heightCm, weightKg }: Pick<Body, 'age' | 'heightCm' | 'weightKg'>) {
  const bmi = weightKg / (heightCm / 100) ** 2;
  return age < 18 || bmi < 20;
}

/** Split a calorie target into macros. Protein is per kg, capped so it stays sane at higher weights. */
export function macrosFor(kcal: number, b: Body): Macros {
  const refKg = Math.min(b.weightKg, 27 * (b.heightCm / 100) ** 2);
  const perKg = b.goal === 'muscle' ? 1.7 : b.goal === 'lose' ? 1.5 : 1.1;
  const protein = Math.round(Math.min(refKg * perKg, (kcal * 0.35) / 4));
  const fat = Math.round((kcal * 0.28) / 9);
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  return { kcal, protein, carbs, fat, fiber: Math.round((kcal / 1000) * 14) };
}

/** Mifflin-St Jeor resting energy x activity, then a gentle nudge for the goal. */
export function targetFor(b: Body): Macros {
  const rest = 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age + SEX_OFFSET[b.sex];
  let kcal = rest * ACTIVITY[b.activity];
  if (b.goal === 'lose' && !shouldNotCut(b)) kcal = Math.max(kcal * 0.85, Math.min(FLOOR[b.sex], kcal));
  if (b.goal === 'muscle') kcal *= 1.08;
  return macrosFor(Math.round(kcal / 10) * 10, b);
}
