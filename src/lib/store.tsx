import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { Craving, Macros, Meal, Mood, Profile, Slot, Turn, Weight } from './types';

const KEY = 'pista.v1';

type Saved = { profile: Profile | null; meals: Meal[]; moods: Record<string, Mood>; weights: Weight[]; talks: Turn[]; voice: boolean; cravings: Craving[] };
const EMPTY: Saved = { profile: null, meals: [], moods: {}, weights: [], talks: [], voice: true, cravings: [] };

type Store = Saved & {
  ready: boolean;
  saveProfile: (p: Profile) => void;
  addMeal: (m: Omit<Meal, 'id' | 'at'>) => string;
  updateMeal: (id: string, change: Partial<Meal>) => void;
  /** Puts a meal back exactly as it was, whether it was changed or removed. */
  restoreMeal: (m: Meal) => void;
  removeMeal: (id: string) => void;
  setMood: (m: Mood) => void;
  addWeight: (kg: number) => void;
  addTalk: (t: Turn) => void;
  changeTalk: (at: number, change: Partial<Turn>) => void;
  forgetTalks: () => void;
  addCraving: (c: Craving) => void;
  setVoice: (on: boolean) => void;
  startOver: () => void;
};

const Ctx = createContext<Store | null>(null);

export const dayKey = (t: number = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export const slotAt = (t: number = Date.now()): Slot => {
  const h = new Date(t).getHours();
  return h >= 4 && h < 11 ? 'breakfast' : h >= 11 && h < 16 ? 'lunch' : h >= 19 && h < 23 ? 'dinner' : 'snack';
};

/** Logging lunch in the evening should not look like a late-night meal. A meal still to come keeps the time now. */
function timeFor(slot: Slot) {
  const now = Date.now();
  if (slot === 'snack' || slotAt(now) === slot) return now;
  const then = new Date(now).setHours({ breakfast: 9, lunch: 13, dinner: 20 }[slot], 0, 0, 0);
  return then < now ? then : now;
}

export const ZERO: Macros = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export const sum = (list: Macros[]): Macros =>
  list.reduce(
    (a, b) => ({
      kcal: a.kcal + b.kcal,
      protein: a.protein + b.protein,
      carbs: a.carbs + b.carbs,
      fat: a.fat + b.fat,
      fiber: a.fiber + b.fiber,
    }),
    ZERO,
  );

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => raw && setSaved({ ...EMPTY, ...JSON.parse(raw) }))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, ready]);

  const patch = useCallback((fn: (s: Saved) => Partial<Saved>) => setSaved((s) => ({ ...s, ...fn(s) })), []);

  const value = useMemo<Store>(
    () => ({
      ...saved,
      ready,
      saveProfile: (profile) => patch(() => ({ profile, weights: [{ at: Date.now(), kg: profile.weightKg }] })),
      addMeal: (m) => {
        const slot = m.slot ?? slotAt();
        const meal = { ...m, slot, at: timeFor(slot), id: `${Date.now()}-${Math.round(Math.random() * 1e6)}` };
        patch((s) => ({ meals: [...s.meals, meal] }));
        return meal.id;
      },
      updateMeal: (id, change) => patch((s) => ({ meals: s.meals.map((m) => (m.id === id ? { ...m, ...change } : m)) })),
      restoreMeal: (m) => patch((s) => ({ meals: [...s.meals.filter((x) => x.id !== m.id), m].sort((a, b) => a.at - b.at) })),
      removeMeal: (id) => patch((s) => ({ meals: s.meals.filter((m) => m.id !== id) })),
      setMood: (m) => patch((s) => ({ moods: { ...s.moods, [dayKey()]: m } })),
      // A second reading on the same day replaces the first.
      addWeight: (kg) => patch((s) => ({ weights: [...s.weights.filter((w) => dayKey(w.at) !== dayKey()), { at: Date.now(), kg }] })),
      addTalk: (t) => patch((s) => ({ talks: [...s.talks, t].slice(-30) })),
      changeTalk: (at, change) => patch((s) => ({ talks: s.talks.map((t) => (t.at === at ? { ...t, ...change } : t)) })),
      forgetTalks: () => patch(() => ({ talks: [] })),
      addCraving: (c) => patch((s) => ({ cravings: [...s.cravings, c].slice(-200) })),
      setVoice: (voice) => patch(() => ({ voice })),
      startOver: () => setSaved(EMPTY),
    }),
    [saved, ready, patch],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore needs StoreProvider');
  return s;
}
