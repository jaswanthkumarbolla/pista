import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import type { Analysis, Answer, Profile } from './types';

export type Photo = { uri: string; width: number; height: number; data: string };

export class AnalyzeError extends Error {}

/** Shrink to what the model can use: faster upload, same answer. */
export async function preparePhoto(uri: string, width: number, height: number): Promise<Photo> {
  const ctx = ImageManipulator.manipulate(uri);
  const long = Math.max(width, height);
  if (long > 1024) ctx.resize(width >= height ? { width: 1024 } : { height: 1024 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ format: SaveFormat.JPEG, compress: 0.7, base64: true });
  if (!out.base64) throw new AnalyzeError('That photo could not be opened. Try another one.');
  return { uri: out.uri, width: out.width, height: out.height, data: out.base64.replace(/^data:[^,]+,/, '') };
}

export async function analyze(o: {
  photo?: Photo;
  text?: string;
  answers?: Answer[];
  final?: boolean;
  profile: Profile;
  signal?: AbortSignal;
}): Promise<Analysis> {
  const { petName, diet, cuisines, avoid } = o.profile;
  let res: Response;
  try {
    res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: o.signal,
      body: JSON.stringify({
        image: o.photo && { data: o.photo.data, mediaType: 'image/jpeg' },
        text: o.text,
        answers: o.answers ?? [],
        final: !!o.final,
        eater: { petName, diet, cuisines, avoid },
      }),
    });
  } catch (e) {
    if (o.signal?.aborted) throw e;
    throw new AnalyzeError('No connection to the server. Check that your phone and computer share the same Wi-Fi.');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new AnalyzeError(body?.message ?? 'The server did not answer properly. Try again.');
  return body as Analysis;
}

/** A fixed example so the whole flow can be tried without a key. Values are hand-written, not from the AI. */
export const SAMPLE: Analysis = {
  isFood: true,
  dish: 'Home-style veg thali',
  cuisine: 'North Indian',
  confidence: 'medium',
  items: [
    { name: 'Roti', portion: '2 medium', grams: 80, kcal: 224, protein: 7, carbs: 44, fat: 2, fiber: 6 },
    { name: 'Dal tadka', portion: '1 katori', grams: 150, kcal: 159, protein: 8, carbs: 20, fat: 5, fiber: 5 },
    { name: 'Jeera rice', portion: '1 small cup', grams: 120, kcal: 173, protein: 3, carbs: 32, fat: 4, fiber: 1 },
    { name: 'Palak paneer', portion: '1 katori', grams: 140, kcal: 218, protein: 11, carbs: 8, fat: 16, fiber: 3 },
  ],
  kcalLow: 660,
  kcalHigh: 960,
  questions: [
    { question: 'Any ghee on those rotis?', why: 'Ghee adds up fast', options: ['No, dry', 'A light brush', 'Generous'] },
    { question: 'How was the paneer cooked?', why: 'Restaurants add more cream', options: ['At home', 'Restaurant'] },
  ],
  petLine: 'Four colours on one plate. I have never felt so seen.',
};

export function answerSample(answers: Answer[]): Analysis {
  const items = SAMPLE.items.map((i) => ({ ...i }));
  const said = answers.map((a) => a.answer);
  const ghee = said.includes('Generous') ? 10 : said.includes('A light brush') ? 5 : 0;
  items[0].fat += ghee;
  items[0].kcal += ghee * 9;
  if (said.includes('Restaurant')) {
    items[3].fat += 7;
    items[3].kcal += 63;
  }
  const total = items.reduce((a, i) => a + i.kcal, 0);
  return { ...SAMPLE, items, questions: [], confidence: 'high', kcalLow: Math.round(total * 0.92), kcalHigh: Math.round(total * 1.09) };
}

/** Applies the tapped answers to the estimate on the phone: no second request, no wait. */
export function applyAnswers(a: Analysis, picked: Record<number, string>): Analysis {
  const items = a.items.map((i) => ({ ...i }));
  const r1 = (x: number) => Math.round(x * 10) / 10;
  let answered = 0;
  a.questions.forEach((q, qi) => {
    const k = q.options.indexOf(picked[qi]);
    const e = k < 0 ? undefined : q.effects?.[k];
    if (!e || e.item < -1) return;
    answered++;
    for (const [i, it] of items.entries()) {
      if (e.item !== -1 && e.item !== i) continue;
      if (e.scale !== 1) {
        for (const key of ['grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber'] as const) it[key] = r1(it[key] * e.scale);
      }
      if (e.addFat) {
        const fat = Math.max(-it.fat, e.item === -1 ? e.addFat / items.length : e.addFat);
        it.fat = r1(it.fat + fat);
        it.kcal = r1(it.kcal + fat * 9);
      }
      if (e.portion && e.item !== -1) it.portion = e.portion;
      if (e.rename && e.item !== -1) it.name = e.rename;
    }
  });
  for (const it of items) for (const key of ['grams', 'kcal', 'protein', 'carbs', 'fat', 'fiber'] as const) it[key] = Math.round(it[key]);
  const before = a.items.reduce((s, i) => s + i.kcal, 0) || 1;
  const total = items.reduce((s, i) => s + i.kcal, 0);
  // Each answer narrows the range a little.
  const tighten = Math.max(0.4, 1 - answered * 0.25);
  const low = Math.round(total - (before - a.kcalLow) * (total / before) * tighten);
  const high = Math.round(total + (a.kcalHigh - before) * (total / before) * tighten);
  return { ...a, items, questions: [], confidence: answered ? 'high' : a.confidence, kcalLow: Math.min(low, total), kcalHigh: Math.max(high, total) };
}
