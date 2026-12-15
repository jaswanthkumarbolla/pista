import type { FoodItem, Meal, Note, Profile } from './types';

/** Looks closer at a logged meal: what each food is, and for older meals, what the total is made of. */
export async function lookCloser(m: Meal, p: Profile, signal: AbortSignal): Promise<{ items: FoodItem[]; notes: Note[] }> {
  const res = await fetch('/api/meal', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      dish: m.dish.slice(0, 160),
      cuisine: m.cuisine.slice(0, 80),
      total: { kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: m.fiber },
      items: (m.items ?? []).slice(0, 12),
      diet: p.diet.slice(0, 60),
      avoid: p.avoid.slice(0, 200),
    }),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !Array.isArray(body?.items)) throw new Error(body?.message ?? 'I could not look closer just now.');
  return body;
}
