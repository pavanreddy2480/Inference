/**
 * A real, tiny neural network that reads handwritten digits: 64 inputs (an 8×8 image) → 12 ReLU neurons → 10 scores.
 * It runs and trains in the browser, and the Foundations chapters use it as their running example.
 *
 * weights.json: trained offline on 1,500 scans from the UCI "Optical Recognition of Handwritten Digits" set (CC BY 4.0)
 * plus 700 generated pen drawings. It reads 95% of 297 held-out scans correctly.
 * digits.json: 700 training images (600 scans, 100 drawings) and 200 held-out scans, one base-17 character per pixel. Load it lazily.
 */
import trained from "./weights.json";

export type Net = { W: number[][]; b: number[]; V: number[][]; c: number[] };
export const TRAINED: Net = trained;
export const HIDDEN = 12;
export const PARAMS = 64 * HIDDEN + HIDDEN + HIDDEN * 10 + 10; // 910

const dot = (a: number[], x: number[]) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * x[i]; return s; };

export function forward(n: Net, x: number[]) {
  const h = n.W.map((r, i) => Math.max(0, dot(r, x) + n.b[i]));
  const z = n.V.map((r, i) => dot(r, h) + n.c[i]);
  const m = Math.max(...z), e = z.map((v) => Math.exp(v - m)), s = e.reduce((a, b) => a + b);
  const p = e.map((v) => v / s); // scores turned into shares that add up to 1
  return { h, z, p, best: p.indexOf(Math.max(...p)) };
}

/** Average loss and gradient over a batch: the backward pass, written out by hand. */
export function backward(n: Net, xs: number[][], ys: number[]): { loss: number; g: Net } {
  const g: Net = { W: n.W.map((r) => r.map(() => 0)), b: n.b.map(() => 0), V: n.V.map((r) => r.map(() => 0)), c: n.c.map(() => 0) };
  let loss = 0;
  const k = 1 / xs.length;
  xs.forEach((x, q) => {
    const { h, p } = forward(n, x);
    loss -= Math.log(Math.max(1e-9, p[ys[q]])) * k;
    const d = p.map((v, i) => (v - (i === ys[q] ? 1 : 0)) * k);
    d.forEach((e, i) => { g.c[i] += e; for (let j = 0; j < h.length; j++) g.V[i][j] += e * h[j]; });
    h.forEach((a, j) => {
      if (a <= 0) return;
      let e = 0; for (let i = 0; i < 10; i++) e += d[i] * n.V[i][j];
      g.b[j] += e; const row = g.W[j]; for (let i = 0; i < 64; i++) row[i] += e * x[i];
    });
  });
  return { loss, g };
}

/** Move every weight a small step against its gradient. Returns a new network. */
export const update = (n: Net, g: Net, lr: number): Net => ({
  W: n.W.map((r, i) => r.map((v, j) => v - lr * g.W[i][j])), b: n.b.map((v, i) => v - lr * g.b[i]),
  V: n.V.map((r, i) => r.map((v, j) => v - lr * g.V[i][j])), c: n.c.map((v, i) => v - lr * g.c[i]),
});

/** An untrained network: small random numbers from a fixed seed, so server and browser agree. */
export function randomNet(seed = 7): Net {
  let s = seed;
  const r = (k: number) => { s = (s * 16807) % 2147483647; return Math.round((s / 1073741823.5 - 1) * k * 1000) / 1000; };
  const row = (n: number, k: number) => Array.from({ length: n }, () => r(k));
  return { W: Array.from({ length: HIDDEN }, () => row(64, 0.15)), b: Array(HIDDEN).fill(0.1), V: Array.from({ length: 10 }, () => row(HIDDEN, 0.3)), c: Array(10).fill(0) };
}

export const decode = (s: string) => Array.from(s, (c) => parseInt(c, 17) / 16);

/* ------------------------------ drawing → 8×8 ------------------------------ */

export type Stroke = [number, number][]; // points in a 0..1 square

/** Centres and scales a drawing, then measures how much ink lands in each of 8×8 cells (0 to 1, in sixteenths). */
export function rasterize(strokes: Stroke[]): number[] {
  const pts = strokes.flat();
  if (!pts.length) return Array(64).fill(0);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const R = 2.3, k = (32 - 2 * R) / Math.max(x1 - x0, y1 - y0, 0.25);
  const segs = strokes.flatMap((s) => {
    const q = s.map(([x, y]) => [16 + (x - (x0 + x1) / 2) * k, 16 + (y - (y0 + y1) / 2) * k]);
    return q.length === 1 ? [[...q[0], ...q[0]]] : q.slice(1).map((b, i) => [...q[i], ...b]);
  });
  const out = Array(64).fill(0);
  for (let r = 0; r < 32; r++) for (let c = 0; c < 32; c++) {
    const px = c + 0.5, py = r + 0.5;
    if (segs.some(([ax, ay, bx, by]) => {
      const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
      return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2 < R * R;
    })) out[(r >> 2) * 8 + (c >> 2)] += 1 / 16;
  }
  return out;
}

const arc = (cx: number, cy: number, rx: number, ry: number, a: number, b: number, n = 18): Stroke =>
  Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [+(cx + rx * Math.cos(t)).toFixed(3), +(cy + ry * Math.sin(t)).toFixed(3)]; });

/** One handwritten-looking example of each digit. */
export const SAMPLES: Stroke[][] = [
  [arc(0.5, 0.5, 0.24, 0.36, -80, 285, 30)],
  [[[0.4, 0.26], [0.53, 0.14], [0.51, 0.86]]],
  [[...arc(0.48, 0.32, 0.22, 0.18, -165, 35), [0.28, 0.84], [0.76, 0.82]]],
  [[...arc(0.46, 0.32, 0.22, 0.18, -150, 80), ...arc(0.46, 0.67, 0.26, 0.19, -85, 150)]],
  [[[0.46, 0.13], [0.24, 0.56], [0.78, 0.55]], [[0.62, 0.36], [0.57, 0.87]]],
  [[[0.74, 0.14], [0.34, 0.15], [0.31, 0.46], ...arc(0.47, 0.64, 0.25, 0.21, -110, 140)]],
  [[[0.6, 0.13], [0.42, 0.3], [0.31, 0.52], ...arc(0.49, 0.67, 0.19, 0.19, 180, -190, 26)]],
  [[[0.25, 0.17], [0.75, 0.15], [0.58, 0.46], [0.43, 0.87]]],
  [[...arc(0.5, 0.31, 0.17, 0.17, 80, -270, 24), ...arc(0.5, 0.68, 0.2, 0.19, -90, 275, 26)]],
  [[...arc(0.48, 0.33, 0.19, 0.19, 10, -345, 26), [0.67, 0.36], [0.62, 0.62], [0.5, 0.87]]],
];
