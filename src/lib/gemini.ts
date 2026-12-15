import type { z } from 'zod';
import { toJSONSchema } from 'zod';

// Server only: imported by the +api routes, so the key never reaches the phone.

const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
/**
 * All free, best first. Each has its own allowance (the first gave 5 a minute and 20 a day in December 2026),
 * so when one is used up the next takes over. Chat starts with the quickest and leaves the best one for photos.
 */
const BEST = ['gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'];
/** For chat: the free service sometimes hangs or is overloaded for a second, so the quick model gets several tries. */
const QUICK = ['gemini-3.5-flash-lite', 'gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen'];
/**
 * For photos: the quick model reads a plate in about 4 seconds and was right on real tests (December 2026),
 * while the best one often hung for minutes. The best one only joins in when the quick one is slow or down.
 */
const PHOTO = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
/** How long each try gets before another starts alongside it, and before it is dropped. */
const PACE = { quick: { patience: 4_000, longest: 13_000 }, photo: { patience: 8_000, longest: 25_000 } };

export type GeminiFault = 'bad_key' | 'busy' | 'overloaded' | 'offline' | 'upstream';
export class GeminiError extends Error {
  constructor(
    readonly fault: GeminiFault,
    readonly detail = '',
  ) {
    super(fault);
  }
}

type Part = { type: 'text'; text: string } | { type: 'image'; data: string; mime_type: string };
type Step = { type: string; content?: { type: string; text?: string }[] };

async function post(key: string, body: string, signal: AbortSignal) {
  try {
    return await fetch(URL, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body,
      signal,
    });
  } catch {
    throw new GeminiError('offline');
  }
}

const down = (r: Response) => r.status === 429 || r.status >= 500;

/** Best model first, moving on when one is used up. For photos, where waiting is fine. */
async function inTurn(models: string[], ask: (model: string) => Promise<Response>) {
  let res!: Response;
  let soonest = { wait: Infinity, model: models[0] };
  for (const model of models) {
    res = await ask(model);
    if (res.status === 429) soonest = [soonest, { wait: Number(res.headers.get('retry-after') ?? NaN) + 1, model }].reduce((a, b) => (b.wait < a.wait ? b : a));
    else if (res.status >= 500) soonest = { wait: 1.2, model };
    else return res;
  }
  // Every model is busy. A short wait beats an error.
  if (soonest.wait > 40) return res;
  await new Promise((r) => setTimeout(r, soonest.wait * 1000));
  return ask(soonest.model);
}

/** Asks one model, and if it is slow or down, another alongside it. The first real answer wins and the rest are dropped. */
function first(models: string[], patience: number, ask: (model: string, stop: AbortSignal) => Promise<Response>) {
  return new Promise<Response>((resolve, reject) => {
    const jobs = models.map(() => new AbortController());
    let next = 0;
    let open = 0;
    let timer: ReturnType<typeof setTimeout>;
    let failed: Response | undefined;
    const start = () => {
      clearTimeout(timer);
      if (next >= models.length) {
        if (!open) return failed ? resolve(failed) : reject(new GeminiError('offline'));
        return;
      }
      const mine = next++;
      open++;
      timer = setTimeout(start, patience);
      ask(models[mine], jobs[mine].signal)
        .then((r) => {
          open--;
          if (next >= models.length && !open && down(r)) return resolve(r);
          if (down(r)) {
            clearTimeout(timer);
            failed = r;
            // Give an overloaded service a moment, unless another try is already running.
            timer = setTimeout(start, open ? patience : 500);
            return;
          }
          clearTimeout(timer);
          next = models.length;
          jobs.forEach((j, i) => i !== mine && j.abort());
          resolve(r);
        })
        .catch(() => {
          open--;
          start();
        });
    };
    start();
  });
}

/** One question, one typed answer. Null means it replied with nothing usable, such as a declined or cut-off answer. */
export async function askGemini<T extends z.ZodType>(o: {
  key: string;
  system: string;
  input: Part[];
  schema: T;
  thinking: 'minimal' | 'low' | 'medium' | 'high';
  timeout: number;
  readsUrls?: boolean;
  /** For chat, where a fast answer matters more than a deep one. */
  quick?: boolean;
  /** For photos: fast first, the best model only as a backup. */
  photo?: boolean;
  /** Gets the answer so far, as it is written, so the app can show words before the end. Quick only. */
  onText?: (soFar: string) => void;
}): Promise<z.infer<T> | null> {
  const { $schema: _unused, ...schema } = toJSONSchema(o.schema) as Record<string, unknown>;
  const body = (model: string) => JSON.stringify({
    model,
    store: false, // otherwise Google keeps the conversation for later turns
    system_instruction: o.system,
    input: o.input,
    generation_config: { thinking_level: o.thinking },
    response_format: { type: 'text', mime_type: 'application/json', schema },
    ...(o.onText ? { stream: true } : {}),
    ...(o.readsUrls ? { tools: [{ type: 'url_context' }] } : {}),
  });
  const signal = AbortSignal.timeout(o.timeout);
  const pace = o.photo ? PACE.photo : o.quick ? PACE.quick : null;
  const res = pace
    ? await first(o.photo ? PHOTO : QUICK, pace.patience, async (model, stop) => {
        const r = await post(o.key, body(model), AbortSignal.any([signal, stop, AbortSignal.timeout(pace.longest)]));
        // A streamed answer counts once it starts. Otherwise a half-sent answer does not count.
        if (o.onText && r.ok) return r;
        return new Response(await r.text(), { status: r.status, headers: r.headers });
      })
    : await inTurn(BEST, (model) => post(o.key, body(model), signal));
  if (!res.ok) {
    const why = await res.text().catch(() => '');
    if (res.status === 401 || res.status === 403 || why.includes('API_KEY_INVALID')) throw new GeminiError('bad_key');
    if (res.status === 429) throw new GeminiError('busy');
    if (res.status === 503) throw new GeminiError('overloaded');
    throw new GeminiError('upstream', `${res.status} ${why.match(/"message":\s*"([^"]*)"/)?.[1] ?? ''}`.trim());
  }
  const text = o.onText ? await follow(res, o.onText) : await whole(res);
  try {
    const out = o.schema.safeParse(JSON.parse(text ?? ''));
    return out.success ? out.data : null;
  } catch {
    return null;
  }
}

async function whole(res: Response) {
  const { steps } = (await res.json().catch(() => {
    throw new GeminiError('offline');
  })) as { steps?: Step[] };
  // With tools there can be several outputs; the last one is the answer.
  return (steps ?? [])
    .filter((s) => s.type === 'model_output')
    .at(-1)
    ?.content?.map((c) => (c.type === 'text' ? (c.text ?? '') : ''))
    .join('');
}

/** Reads a streamed answer (server-sent events), passing on the text as it grows. */
async function follow(res: Response, onText: (soFar: string) => void) {
  const reader = res.body?.getReader();
  if (!reader) return whole(res);
  const words = new TextDecoder();
  let buffer = '';
  let text = '';
  for (;;) {
    let chunk: ReadableStreamReadResult<Uint8Array>;
    try {
      chunk = await reader.read();
    } catch {
      throw new GeminiError('offline');
    }
    if (chunk.done) break;
    buffer += words.decode(chunk.value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    let grew = false;
    for (const event of events) {
      const data = event.split('\n').find((l) => l.startsWith('data:'));
      if (!data) continue;
      try {
        const e = JSON.parse(data.slice(5)) as { event_type?: string; delta?: { type?: string; text?: string }; error?: { code?: number } };
        if (e.event_type === 'step.delta' && e.delta?.type === 'text' && e.delta.text) {
          text += e.delta.text;
          grew = true;
        }
        if (e.event_type === 'error') throw new GeminiError(e.error?.code === 429 ? 'busy' : 'overloaded');
      } catch (err) {
        if (err instanceof GeminiError) throw err;
      }
    }
    if (grew) onText(text);
  }
  return text;
}
