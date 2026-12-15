import { dayKey, slotAt, sum } from './store';
import { shouldNotCut } from './targets';
import type { Draft, FoodItem, Goal, Meal, Mood, Profile, Slot, Turn, Why } from './types';

export class ChatError extends Error {}

export type Reply = {
  say: string;
  lang: string;
  help: boolean;
  door: 'none' | 'breathe' | 'nearby' | 'week' | 'scan';
  mood: Mood | '';
  craving: { what: string; why: Why } | null;
  meal: { action: 'draft' | 'log'; target: string; slot: Slot; dish: string; cuisine: string; items: FoodItem[] } | { action: 'remove'; target: string } | null;
};

const GOAL: Record<Goal, string> = { lose: 'lose some weight', muscle: 'build muscle', steady: 'stay where they are', energy: 'have more energy', peace: 'feel better about food' };

/** The last meal worked out in the chat today that has not been added yet. */
export const onTheTable = (talks: Turn[]): Draft | undefined => {
  const t = talks.findLast((x) => x.draft || x.mealId);
  return t?.draft && !t.mealId && dayKey(t.at) === dayKey() ? t.draft : undefined;
};

/** Only what a good answer needs. Their name, their reasons, age, weight and height stay on the phone. */
export async function chat(o: {
  say: string;
  talks: Turn[];
  profile: Profile;
  meals: Meal[];
  moods: Record<string, Mood>;
  viewing?: string;
  pattern?: string;
  signal: AbortSignal;
  /** Pista's sentence so far, while it is being written. */
  onWords?: (words: string) => void;
  /** The finished sentence, before the rest of the answer arrives, so it can be spoken sooner. */
  onSaid?: (said: string) => void;
}): Promise<Reply> {
  const p = o.profile;
  const today = o.meals.filter((m) => dayKey(m.at) === dayKey()).slice(-12);
  const ref = (id?: string) => {
    const i = today.findIndex((m) => m.id === id);
    return i < 0 ? '' : `m${i + 1}`;
  };
  const eaten = sum(today);
  const moods = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    return o.moods[dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i, 12).getTime())];
  }).filter(Boolean);
  const pending = onTheTable(o.talks);
  let res: Response;
  try {
    res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/x-ndjson' },
      signal: o.signal,
      body: JSON.stringify({
        say: o.say,
        before: o.talks.filter((t) => Date.now() - t.at < 36 * 3_600_000).slice(-8).map(({ you, pista }) => ({ you, pista })),
        pending: pending ? { dish: pending.dish, slot: pending.slot, target: ref(pending.target), items: pending.items } : null,
        viewing: ref(o.viewing),
        about: {
          petName: p.petName.slice(0, 40),
          goal: GOAL[p.goal],
          diet: p.diet.slice(0, 60),
          cuisines: p.cuisines.slice(0, 20).map((c) => c.slice(0, 40)),
          avoid: p.avoid.slice(0, 200),
          noCutting: shouldNotCut(p) || p.goal === 'peace',
          now: new Date().toLocaleString('en-GB', { weekday: 'long', hour: '2-digit', minute: '2-digit' }),
          target: { kcal: p.target.kcal, protein: p.target.protein },
          eaten: { kcal: Math.round(eaten.kcal), protein: Math.round(eaten.protein) },
          meals: today.map((m) => ({ ref: ref(m.id), slot: m.slot ?? slotAt(m.at), dish: m.dish.slice(0, 160), kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, items: (m.items ?? []).slice(0, 12) })),
          moods,
          pattern: (o.pattern ?? '').slice(0, 300),
        },
      }),
    });
  } catch (e) {
    if (o.signal.aborted) throw e;
    throw new ChatError('I cannot hear the server. Check that your phone and computer share the same Wi-Fi.');
  }
  const body = await read(res, o).catch((e) => {
    if (o.signal.aborted) throw e;
    return null;
  });
  if (!body || typeof body.say !== 'string') throw new ChatError((body?.message as string) ?? 'Something got tangled. Try again in a moment.');
  const r = body as unknown as Reply;
  // Refs become real ids here, so nothing else has to know about them.
  if (r.meal?.target) r.meal.target = today[Number(r.meal.target.slice(1)) - 1]?.id ?? '';
  return r;
}

/** Reads the answer line by line as it arrives, or whole when the server or phone does not stream. */
async function read(res: Response, o: { onWords?: (w: string) => void; onSaid?: (s: string) => void }): Promise<Record<string, unknown> | null> {
  const lines = (res.headers.get('content-type') ?? '').includes('ndjson');
  if (!lines) return res.json().catch(() => null);
  let end: Record<string, unknown> | null = null;
  const take = (l: string) => {
    if (!l.trim()) return;
    const x = JSON.parse(l) as { words?: string; said?: string; reply?: Record<string, unknown>; error?: Record<string, unknown> };
    if (x.words) o.onWords?.(x.words);
    if (x.said) o.onSaid?.(x.said);
    if (x.reply) end = x.reply;
    if (x.error) end = x.error;
  };
  const reader = res.body?.getReader();
  if (!reader) {
    (await res.text()).split('\n').forEach(take);
    return end;
  }
  const words = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += words.decode(value, { stream: true });
    const parts = buffer.split('\n');
    buffer = parts.pop() ?? '';
    parts.forEach(take);
  }
  take(buffer);
  return end;
}
