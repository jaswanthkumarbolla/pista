/** Path builders for the paper cut-outs. Everything is drawn in a 100 x 140 box, growing up from (50,140). */

/** Seaweed-like frond with rounded lobes. */
export function frond(lobes = 5): string {
  const step = 116 / lobes;
  const side = (dir: 1 | -1, up: boolean) => {
    const parts: string[] = [];
    for (let k = 0; k < lobes; k++) {
      const i = up ? k : lobes - 1 - k;
      const y0 = 136 - i * step;
      const y1 = y0 - step;
      const reach = 42 * (1 - (i / lobes) * 0.5) * (i % 2 === (dir === 1 ? 0 : 1) ? 1 : 0.86);
      const tip = 50 + dir * reach;
      const stem = 50 + dir * 6;
      const tipY = y0 - step * 0.95;
      if (up) {
        parts.push(`C ${stem + dir * 8} ${y0 - 4} ${tip + dir * 3} ${y0 - 2} ${tip} ${tipY}`);
        parts.push(`C ${tip - dir * 3} ${tipY - 9} ${tip - dir * 14} ${tipY - 5} ${stem} ${y1}`);
      } else {
        parts.push(`C ${tip - dir * 14} ${tipY - 5} ${tip - dir * 3} ${tipY - 9} ${tip} ${tipY}`);
        parts.push(`C ${tip + dir * 3} ${y0 - 2} ${stem + dir * 8} ${y0 - 4} ${stem} ${y0}`);
      }
    }
    return parts.join(' ');
  };
  return `M 46 140 L 56 136 ${side(1, true)} C 60 6 54 2 49 3 C 43 4 41 12 44 20 ${side(-1, false)} Z`;
}

/** Wavy bloom centred on (50,50). */
export function bloom(petals = 7, depth = 0.2): string {
  const pts: string[] = [];
  const n = 84;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 40 * (1 + depth * Math.cos(a * petals));
    pts.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(50 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

/** Three leaves fanned from one point. */
export const LEAVES = [
  'M50 140 C22 116 4 84 10 52 C34 66 52 100 50 140 Z',
  'M50 140 C34 100 34 48 54 14 C72 50 70 102 50 140 Z',
  'M50 140 C52 104 66 78 92 64 C96 96 78 124 50 140 Z',
];

/** Curled tail: a spiral ribbon that tapers toward its tip. */
export function tail(): string {
  const cx = 62;
  const cy = 188;
  const n = 64;
  const turns = 1.55 * Math.PI * 2;
  const outer: string[] = [];
  const inner: string[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = -0.95 - t * turns;
    const r = 46 * (1 - t) ** 0.8 + 5;
    const w = 12 * (1 - t) + 3.2;
    outer.push(`${(cx + (r + w) * Math.cos(a)).toFixed(1)} ${(cy + (r + w) * Math.sin(a)).toFixed(1)}`);
    inner.push(`${(cx + (r - w) * Math.cos(a)).toFixed(1)} ${(cy + (r - w) * Math.sin(a)).toFixed(1)}`);
  }
  return `M ${outer.join(' L ')} L ${inner.reverse().join(' L ')} Z`;
}
