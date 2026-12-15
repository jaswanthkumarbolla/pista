/** Geometry for the vine down the landing page. Pista walks on it, so it is kept as points as well as a drawing. */

export type Vine = { d: string; x: number[]; y: number[]; turn: number[]; len: number[]; total: number; start: number };
type P = [number, number];

/** `feet` are the page positions where each of the four sections ends. */
export function vine(w: number, feet: number[]): Vine {
  const [a, b, c, e] = feet;
  const branch = a - 74; // the hero branch
  const right = w - 80;
  const left = 18;
  const cross = b + 6; // passes under section two, where Pista hangs upside down
  const ground = e - 26;
  const first: P = [-w * 0.7, branch + 26];
  const curves: [P, P, P][] = [
    [[-w * 0.35, branch + 30], [-w * 0.1, branch - 14], [w * 0.2, branch]],
    [[w * 0.36, branch + 8], [w * 0.5, branch - 8], [w * 0.62, branch - 2]],
    [[right - 22, branch + 4], [right + 4, branch + 50], [right, branch + 130]],
    [[right - 10, branch + (b - branch) * 0.5], [right + 12, b - 190], [right, b - 96]],
    [[right - 6, cross - 16], [right - 46, cross + 6], [right - 120, cross - 2]],
    [[w * 0.5, cross - 12], [w * 0.4, cross + 10], [left + 100, cross]],
    [[left + 26, cross - 6], [left - 8, cross + 44], [left, cross + 124]],
    [[left + 14, (b + c) / 2 + 40], [left - 10, c - 70], [left, c + 40]],
    [[left + 8, c + (e - c) * 0.35], [left - 8, ground - 190], [left, ground - 120]],
    [[left + 4, ground - 30], [left + 34, ground], [left + 104, ground]],
    [[w * 0.45, ground], [w * 0.5, ground], [w * 0.56, ground]],
  ];
  let d = `M${first}`;
  let from = first;
  const x = [first[0]];
  const y = [first[1]];
  const len = [0];
  for (const [p, q, to] of curves) {
    d += ` C${p} ${q} ${to}`;
    for (let i = 1; i <= 22; i++) {
      const t = i / 22;
      const k = 1 - t;
      const at = (n: 0 | 1) => k * k * k * from[n] + 3 * k * k * t * p[n] + 3 * k * t * t * q[n] + t * t * t * to[n];
      x.push(at(0));
      y.push(at(1));
      len.push(len[len.length - 1] + Math.hypot(x[x.length - 1] - x[x.length - 2], y[y.length - 1] - y[y.length - 2]));
    }
    from = to;
  }
  // Headings, unwound so he never spins the long way round, and eased over a body length.
  const turn: number[] = [];
  x.forEach((_, i) => {
    const lo = Math.max(0, i - 5);
    const hi = Math.min(x.length - 1, i + 5);
    let h = Math.atan2(y[hi] - y[lo], x[hi] - x[lo]);
    const was = turn[i - 1] ?? h;
    while (h - was > Math.PI) h -= Math.PI * 2;
    while (h - was < -Math.PI) h += Math.PI * 2;
    turn.push(h);
  });
  return { d, x, y, turn, len, total: len[len.length - 1], start: len[x.findIndex((v) => v >= w * 0.56)] };
}

/** Index and fraction along a list of rising lengths. */
export function locate(len: number[], at: number) {
  'worklet';
  let lo = 0;
  let hi = len.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (len[mid] <= at) lo = mid;
    else hi = mid;
  }
  return { i: lo, t: Math.min(1, Math.max(0, (at - len[lo]) / Math.max(0.001, len[hi] - len[lo]))) };
}
