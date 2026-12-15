import { dayKey } from './store';
import type { Craving, Meal, Mood, Why } from './types';

// All of this runs on the phone. Nothing here is sent anywhere.

export type Pattern = { text: string; from: string };

const PART = [
  { name: 'morning', until: 12 },
  { name: 'afternoon', until: 17 },
  { name: 'evening', until: 21 },
  { name: 'night', until: 24 },
];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const HEAVY: Mood[] = ['stressed', 'low'];
const FEW = 3; // below this it is a coincidence, not a pattern

const WHY: Record<Why, string> = { hungry: 'plain hunger', stress: 'stress', tired: 'tiredness', bored: 'boredom', lonely: 'feeling alone', joy: 'simply fancying it' };

/** After midnight still belongs to the night before. */
const slot = (at: number) => {
  const d = new Date(at - 4 * 3_600_000);
  const hour = d.getHours() + 4;
  const part = PART.findIndex((p) => hour < p.until);
  return { day: d.getDay(), part: part < 0 ? 3 : part };
};

const most = <T,>(list: T[]) => {
  const n = new Map<T, number>();
  list.forEach((x) => n.set(x, (n.get(x) ?? 0) + 1));
  return [...n].sort((a, b) => b[1] - a[1])[0] as [T, number] | undefined;
};

/** The time of the week that keeps being hard: the same day and part of day, in at least three different weeks. */
export function hardTime(cravings: Craving[]) {
  const felt = cravings.filter((c) => c.why !== 'hungry' && c.why !== 'joy');
  const seen = new Map(felt.map((c) => [dayKey(c.at), slot(c.at)])); // one per date
  const top = most([...seen.values()].map((s) => `${s.day}.${s.part}`));
  if (!top || top[1] < FEW) return null;
  const [day, part] = top[0].split('.').map(Number);
  const why = most(felt.filter((c) => slot(c.at).day === day && slot(c.at).part === part).map((c) => c.why))![0];
  return { day, part, times: top[1], why, label: `${DAYS[day]} ${PART[part].name}s` };
}

export const isNow = (h: ReturnType<typeof hardTime>, at = Date.now()) => !!h && slot(at).day === h.day && slot(at).part === h.part;

/** Days with a heavy mood against the other days. Days without meals are unknown, so they are left out. */
function heavyDays(meals: Meal[], moods: Record<string, Mood>): Pattern | null {
  const days = new Map<string, number[]>();
  meals.forEach((m) => {
    const key = dayKey(m.at);
    days.set(key, [...(days.get(key) ?? []), new Date(m.at).getHours()]);
  });
  days.delete(dayKey()); // today is not over
  const heavy = [...days].filter(([k]) => HEAVY.includes(moods[k]));
  const light = [...days].filter(([k]) => moods[k] && !HEAVY.includes(moods[k]));
  if (heavy.length < FEW || light.length < FEW) return null;
  const share = (list: typeof heavy, test: (h: number[]) => boolean) => list.filter(([, h]) => test(h)).length / list.length;
  const from = `From ${heavy.length} heavy days and ${light.length} lighter ones`;
  const tests: [(h: number[]) => boolean, string][] = [
    [(h) => h.some((x) => x >= 21), 'On heavy days you often eat late at night. On lighter days, much less.'],
    [(h) => !h.some((x) => x >= 11 && x < 16), 'On heavy days, lunch often goes missing.'],
  ];
  const hit = tests.find(([test]) => share(heavy, test) >= 0.6 && share(heavy, test) - share(light, test) >= 0.35);
  return hit ? { text: hit[1], from } : null;
}

export function patterns(o: { meals: Meal[]; moods: Record<string, Mood>; cravings: Craving[] }): Pattern[] {
  const out: Pattern[] = [];
  const hard = hardTime(o.cravings);
  if (hard) out.push({ text: `${hard.label} tend to be hard. The craving is usually about ${WHY[hard.why]}.`, from: `From ${hard.times} different weeks` });
  const days = heavyDays(o.meals, o.moods);
  if (days) out.push(days);
  const top = most(o.cravings.map((c) => c.why));
  if (!hard && top && o.cravings.length >= 4 && top[1] / o.cravings.length >= 0.5)
    out.push({ text: top[0] === 'hungry' ? 'Most of your cravings are plain hunger. Eating sooner might be all you need.' : `Your cravings are mostly about ${WHY[top[0]]}, not food.`, from: `From ${top[1]} of ${o.cravings.length} cravings` });
  return out;
}
