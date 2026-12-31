"use client";
/** A stud tray with room for FP32's 24 by 24 grid. A sliding fence sets the width n: a multiplier fills an n by n square, the adder's rail holds one row of n. */
import { useState } from "react";
import { Btn, Plate, useEase } from "@/components/kit";
import { Art, Name, Scene } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat, Plan, Point3, SolidPaths } from "@/components/iso/iso-kit";

/* n is the width the multiplier really sees: every bit of an integer, but only the significand of a float. */
const FORMATS = [
  { name: "FP32", bits: 32, n: 24 }, { name: "FP16", bits: 16, n: 11 }, { name: "BF16", bits: 16, n: 8 }, { name: "INT8", bits: 8, n: 8, int: true },
  { name: "FP8 E4M3", bits: 8, n: 4 }, { name: "FP8 E5M2", bits: 8, n: 3 }, { name: "INT4", bits: 4, n: 4, int: true }, { name: "FP4 E2M1", bits: 4, n: 2 },
];
const MOST = 24, FULL = MOST * MOST;

const W = 640, H = 396, C = 7.4, SPAN = MOST * C, FLOOR = 4;
const X0 = -132, Y1 = 66, Y0 = Y1 - SPAN; // the corner every square grows from is front left: X0, Y1
const RAIL = 92, GAUGE = { x: 116, y: -20, z: 46, r: 33, face: 9 };
const BENCH = box(-152, -130, 306, 246, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [GAUGE.x, GAUGE.y, 60]], W, H, { pad: 10, headroom: 4, azimuth: 62, elevation: 46 });
const K = kit(P);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const cellX = (i: number) => X0 + (i + 0.5) * C, cellY = (j: number) => Y1 - (j + 0.5) * C;

/** Many studs that never overlap on screen, drawn as one solid: one path for all tops, one for each side. */
const studs = (at: Flat[], z: number, h: number, hue?: Hue) => {
  const all = at.map(([x, y]) => k.slabOf(box(x - 2.6, y - 2.6, 5.2, 5.2, 0), z, h, P, 1));
  const join = (get: (p: SolidPaths) => string) => all.map(get).join("");
  return S({ fill: join((p) => p.fill), outline: join((p) => p.outline), crease: "", top: join((p) => p.top), shades: range(k.SHADES).map((i) => join((p) => p.shades[i])) }, { hue, tone: "hi" });
};
/** Shell `n` is what turns a square of n by n into one of n + 1 by n + 1. */
const SHELLS = range(MOST).map((n) => studs(range(n + 1).flatMap((q) => (q < n ? [[cellX(n), cellY(q)], [cellX(q), cellY(n)]] : [[cellX(n), cellY(n)]]) as Flat[]), FLOOR, 2.2, "clay"));
const ROW = range(MOST).map((n) => studs([[cellX(n), RAIL]], FLOOR, 2.2, "blue"));

const DIAL = G.frameOf([GAUGE.x, GAUGE.y, GAUGE.z], [0, 1, 0], [1, 0, 0], [0, 0, -1]);
const turn = (share: number) => -2.2 + 4.4 * share;
const TRAY = box(X0 - 9, Y0 - 9, SPAN + 18, SPAN + 18, 4), STRIP: Plan = box(X0 - 9, RAIL - 8, SPAN + 18, 16, 3);
const BIN = box(92, 36, 50, 60, 4);
/** Spare studs, sixteen to a block. */
const SPARE = range(36).map((i) => studs([[BIN.x + 10.5 + (i % 6) * 5.8, BIN.y + 11 + Math.floor(i / 6) * 7.6]], 10.6, 3.4));
const BACK = (() => {
  const out = [K.bench(BENCH)];
  // the tray: a floor with one hole for each cell of FP32, and a wall on its two far sides
  out.push(K.slab(TRAY, 0, FLOOR, { tone: "hi", inner: L(k.sideSeam(TRAY, 1.6, P, 4), { tone: "faint" }) }));
  const holes = range(FULL).map((q) => { const [x, y] = K.at([cellX(q % MOST), cellY(Math.floor(q / MOST)), FLOOR]); return `M${x.toFixed(1)} ${y.toFixed(1)}h.01`; }).join("");
  out.push(`<path class="iso-line" data-tone="mid" data-free="" d="${holes}" style="stroke-width:2.2"/>`);
  out.push(K.slab(box(TRAY.x, TRAY.y, TRAY.w, 6, 2), FLOOR, 5, { tone: "hi" }), K.slab(box(TRAY.x, TRAY.y, 6, TRAY.d, 2), FLOOR, 5, { tone: "hi" }));
  for (const [x, y] of [[TRAY.x + 3, TRAY.y + 3], [TRAY.x + TRAY.w - 4, TRAY.y + 3], [TRAY.x + 3, TRAY.y + TRAY.d - 4]]) out.push(K.screw(x, y, FLOOR + 5, 1.4));
  // the rail for the adder: one row of holes in line with the columns above it
  out.push(K.slab(STRIP, 0, FLOOR, { tone: "hi" }), L(k.planOutline(k.insetPlan(STRIP, 2.4), FLOOR, P), { tone: "faint" }), D([X0 - 5, X0 + SPAN + 5].map((x) => K.at([x, RAIL, FLOOR])), { size: 0.8 }));
  out.push(`<path class="iso-line" data-tone="mid" data-free="" d="${range(MOST).map((i) => { const [x, y] = K.at([cellX(i), RAIL, FLOOR]); return `M${x.toFixed(1)} ${y.toFixed(1)}h.01`; }).join("")}" style="stroke-width:2.2"/>`);
  // the gauge: how many studs, on a scale that ends at FP32's 576
  const { x, y, z, r, face } = GAUGE, foot = box(x - 20, y - 16, 40, 34, 3);
  out.push(K.slab(foot, 0, 7), ...k.corners(foot, 5).map(([a, b]) => K.screw(a, b, 7, 1.4)), K.slab(box(x - 7, y - 4, 14, 10, 1.5), 7, z - r - 4, { crease: "lo" }));
  out.push(S(G.disc(-3, face, r, DIAL, P, { bevel: 0.8 }), { tone: "hi", crease: "lo" }), L(G.circleOf(DIAL, face, r - 3.6, P), { tone: "mid" }));
  for (const v of range(25)) { const a = turn(v / 24) - Math.PI / 2; out.push(L(G.spokesOf(DIAL, face, r - (v % 6 ? 6.4 : 9), r - 3.6, 1, P, { from: a, to: a }), { tone: v % 6 ? "lo" : "hi", free: true })); }
  for (const [v, dx] of [[0, -13], [FULL, 11.5]]) out.push(k.faceTextSvg(k.sideMatrix([x + dx, y + face], z - 25, P, "left"), String(v), { size: 9, tone: "hi", anchor: "middle" }));
  out.push(K.post(x, y + 2, 3, z + r - 0.6, 3.4), K.post(x, y + 2, 4.8, z + r + 2.8, 3.4));
  // a bin for the studs that are not in use
  const bin = BIN;
  out.push(K.slab(bin, 0, 13, { tone: "hi", inner: L(k.sideSeam(bin, 9, P, 4), { tone: "faint" }) }), `<path class="iso-hole" d="${k.planOutline(k.insetPlan(bin, 5), 13, P)}"/>`, L(k.planOutline(k.insetPlan(bin, 2), 13, P), { tone: "faint" }), L(K.pane("right", bin.x + bin.w, 54, 76, 4, 8), { tone: "mid" }));
  return out.join("");
})();
const NEEDLE = (share: number) => {
  const a = turn(share), { x, y, z, r, face } = GAUGE, pt = (q: number): Point3 => [x + q * Math.sin(a), y + face + 0.4, z + q * Math.cos(a)];
  return `<path class="iso-line" data-tone="lit" data-free="both" d="${k.segment(pt(-6), pt(r - 9), P)}" style="stroke-width:2.4"/>` + S(G.disc(face, face + 1.6, 2.6, DIAL, P), { tone: "hi" });
};
/* The fence: one bar behind the square and one to its right. Both slide on the tray's edges and stop at n. */
const bar = (plan: Plan) => K.slab(plan, FLOOR, 4.6, { tone: "hi", lit: true, bevel: 0.4 });
const FAR = bar(box(X0 - 9, -2, SPAN + 18, 2, 0.6)) + K.slab(box(X0 + SPAN + 1, -4.4, 8, 7, 1), FLOOR + 4.6, 2.4, { lit: true }) + K.slab(box(X0 - 9, -4.4, 8, 7, 1), FLOOR + 4.6, 2.4, { lit: true });
const SIDE = bar(box(0, Y0 - 3, 2, SPAN + 12, 0.6)) + K.slab(box(-2.4, Y1 + 1, 7, 8, 1), FLOOR + 4.6, 2.4, { lit: true });
const STOP = K.slab(box(0, RAIL - 7, 2, 14, 0.6), FLOOR, 4.6, { lit: true, bevel: 0.4 });

const times = (n: number) => { const v = FULL / (n * n); return Number.isInteger(v) ? String(v) : `about ${Math.round(v)}`; };
export function MultiplierGrid() {
  const [pick, setPick] = useState(0);
  const now = FORMATS[pick], n = now.n;
  const [u] = useEase([n], 1100);
  const part = (i: number) => Math.max(0, Math.min(1, u - i)); // a ring of studs comes down as the fence passes it
  const near = Math.round(u);
  return (
    <Plate title="Half the bits, a quarter of the studs"
      controls={<>{FORMATS.map((x, i) => <Btn key={x.name} on={i === pick} label={`${x.name}: ${x.n * x.n} studs`} onClick={() => setPick(i)}>{x.name} <span style={{ opacity: 0.75 }}>{x.n * x.n}</span></Btn>)}</>}
      say={<><b>{now.name}: {n} × {n} = {n * n} studs to multiply, {n} to add.</b>{" "}
        {now.int ? <>All {now.bits} bits of an integer go into the grid.</> : <>It stores {now.bits} bits, but only its {n}-bit significand goes into the grid. The exponents are only added.</>}{" "}
        {n === MOST ? "FP32 fills the whole tray, so the tray shows its size." : <>FP32 needs 576, {times(n)} times as many.</>} A red stud is one AND gate and its share of the adders, a blue stud one full adder. Real sizes follow this roughly.</>}>
      <Scene w={W} h={H} label={`A tray with room for 24 by 24 studs. ${now.name} fills a square of ${n} by ${n}, which is ${n * n} studs. The adder's rail beside it holds ${n}. A gauge reads ${n * n} of 576.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={NEEDLE((u * u) / FULL)} />
          {SPARE.slice(0, Math.round((FULL - near * near) / 16)).map((s, i) => <Art key={i} html={s} />)}
          <Art html={FAR} transform={k.translateAlong(P, [0, Y1 - u * C - 0.3, 0])} />
          {range(MOST).reverse().map((i) => { const p = part(i); return p > 0.02 ? <Art key={i} html={SHELLS[i]} transform={p < 1 ? k.translateAlong(P, [0, 0, 26 * (1 - p)]) : undefined} opacity={p < 1 ? +p.toFixed(2) : undefined} /> : null; })}
          <Art html={SIDE} transform={k.translateAlong(P, [X0 + u * C + 0.3, 0, 0])} />
          {range(MOST).map((i) => { const p = part(i); return p > 0.02 ? <Art key={i} html={ROW[i]} transform={p < 1 ? k.translateAlong(P, [0, 0, 26 * (1 - p)]) : undefined} opacity={p < 1 ? +p.toFixed(2) : undefined} /> : null; })}
          <Art html={STOP} transform={k.translateAlong(P, [X0 + u * C + 0.3, 0, 0])} />
          <Name at={K.at([GAUGE.x + 3, GAUGE.y, GAUGE.z + GAUGE.r + 10])} f={f} a="start" dy={-8} c="var(--clay)">{`${near * near} studs`}</Name>
          <Name at={K.at([-60, 116, -16])} f={f} dy={38} c="var(--ink-blue)">{`Adder: a row of ${near}`}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
