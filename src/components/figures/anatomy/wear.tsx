"use client";
/** The three BLAS levels on a ring machine: every loaded number is a peg, and every multiply-add drops one ring on each of the two numbers it uses. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, type Hue } from "@/components/iso/parts";

/* Size 4, as in the chapter. Each answer is one row of the first grid met by one column of the second: 4 multiply-adds, 8 FLOPs. */
const N = 4;
type Level = 1 | 2 | 3;
/** Rows of the first grid, columns of the second. */
const SHAPE: Record<Level, [number, number]> = { 1: [1, 1], 2: [N, 1], 3: [N, N] };
const LEVELS: Record<Level, { moved: number; flops: number; ms: number }> = {
  1: { flops: 2 * N, moved: 2 * N + 1, ms: 2600 }, 2: { flops: 2 * N * N, moved: N * N + N + N, ms: 4200 }, 3: { flops: 2 * N ** 3, moved: 3 * N * N, ms: 6000 },
};
const ratio = (l: Level) => LEVELS[l].flops / LEVELS[l].moved;
/** The order of the answers: one column of the second grid at a time, and the arm sweeps there and back. */
const ORDER = (l: Level) => { const [r, c] = SHAPE[l]; return Array.from({ length: r * c }, (_, s) => { const j = Math.floor(s / r), i = s % r; return { i: j % 2 ? r - 1 - i : i, j }; }); };

const W = 640, H = 392;
const BENCH = box(-204, -88, 372, 152, 8);
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [70, -80, 112], [164, -80, 112]], W, H, { pad: 10, headroom: 4, azimuth: 60 });
const K = kit(P);
const U = 20, FLOOR = 5, RING = 5.2, PEG = 24, CHUTE = FLOOR + PEG + 2, AX = -172, BX = -34, CX = 82;
const rowY = (i: number) => -30 + i * U, IDX = [0, 1, 2, 3];
const PARK_A = -54, PARK_B = BX - 27;

const tray = (x0: number) => {
  const t = box(x0 - 13, -43, 86, 86, 4), out = [K.slab(k.insetPlan(t, 2.5), 0, 1.6, { tone: "lo" }), K.slab(t, 1.6, FLOOR - 1.6, { tone: "hi", bevel: 0.6 })];
  for (const i of IDX) for (const j of IDX) { const x = x0 + j * U, y = rowY(i); out.push(L(k.ring(x, y, 8, FLOOR, P, 28), { tone: "faint" }), `<path class="iso-hole" d="${k.ring(x, y, 2.3, FLOOR, P, 14)}"/>`); }
  return out.join("");
};
const railY = (x: number) => K.slab(box(x - 2.5, -62, 5, 108, 1), 0, 7, { bevel: 0.4 }) + D([-58, 42].map((y) => K.at([x, y, 7])), { size: 0.6 });
const railX = (y: number) => K.slab(box(BX - 35, y - 2.5, 109, 5, 1), 0, 7, { bevel: 0.4 }) + D([BX - 31, BX + 70].map((x) => K.at([x, y, 7])), { size: 0.6 });
const RA = [AX - 18, AX + 78], RB = [-49, 49];

/* The board: FLOPs for each number moved, one column for each level. */
const COLS: Record<Level, number> = { 1: 87, 2: 118, 3: 149 }, FOOT = 17, TALL = 29;
const BOARD = (() => {
  const foot = box(70, -82, 95, 20, 2), plate = box(70, -82, 95, 5, 0.01), out = [K.slab(plate, 0, 108, { tone: "hi" }), K.slab(foot, 0, FOOT, { tone: "hi" })];
  out.push(L([1, 2, 3].map((v) => k.sideSeam(plate, FOOT + v * TALL, P, 4)).join(""), { tone: "lo" }), D([75, 160].map((x) => K.at([x, -77, 104])), { size: 0.7 }));
  for (const l of [1, 2, 3] as Level[]) out.push(k.faceTextSvg(k.sideMatrix([COLS[l], -62], 3, P, "left"), `${l}`, { size: 15, tone: "hi", anchor: "middle" }));
  return out.join("");
})();
const bar = (l: Level, v: number, on: boolean) => L(k.planOutline(box(COLS[l] - 9, -74, 18, 10, 1), FOOT, P), { tone: "mid" }) + (v > 0.02 ? K.slab(box(COLS[l] - 8, -73.5, 16, 9, 1), FOOT, v * TALL, { tone: "hi", hue: on ? "ochre" : undefined, bevel: 0 }) : "");

const BACK = K.bench(BENCH) + BOARD + tray(AX) + railY(RA[0]) + railY(RA[1]);
const B_BASE = railX(RB[0]) + tray(BX), C_BASE = tray(CX);

/** One loaded number: a peg with a ring for every use. `fall` is the height of a ring on its way down. */
const tower = (x: number, y: number, hue: Hue, n: number, fall: number) => {
  const out: string[] = [], top = FLOOR + PEG; let z = FLOOR + n * RING;
  for (let i = 0; i < n; i++) out.push(K.post(x, y, 7.6, FLOOR + i * RING, RING - 0.5, { tone: "hi", hue }));
  if (!n) out.push(K.post(x, y, 4, FLOOR, 1.4, { hue }));
  if (fall > z) { out.push(K.post(x, y, 2.3, z, Math.max(0.1, Math.min(top, fall) - z), { hue, crease: "none" }), K.post(x, y, 7.6, fall, RING - 0.5, { tone: "hi", hue })); z = fall + RING; }
  if (z < top) out.push(K.post(x, y, 2.3, z - 0.5, top - z + 0.5, { tone: "hi", hue }));
  return out.join("");
};
/** A loader arm: four ring tubes on a beam, with a leg at each end that rides on a rail. Built at 0. */
const tube = (x: number, y: number) => K.post(x, y, 6.6, CHUTE, 5);
const hopper = (x: number, y: number) => K.post(x, y, 5.6, CHUTE + 10, 9, { tone: "hi" }) + L([3, 6].map((z) => k.sideArc(x, y, 5.6, CHUTE + 10 + z, P, 20)).join(""), { tone: "lo" });
const leg = (x: number, y: number) => K.slab(box(x - 5, y - 5, 10, 10, 1.5), 7, 5) + K.post(x, y, 2.6, 12, CHUTE - 7, { crease: "none" });
const A_FAR = leg(RA[0], 0), A_NEAR = leg(RA[1], 0) + IDX.map((j) => tube(AX + j * U, 0)).join("") + K.slab(box(RA[0] - 5, -5, RA[1] - RA[0] + 10, 10, 2), CHUTE + 5, 5, { tone: "hi" }) + IDX.map((j) => hopper(AX + j * U, 0)).join("") + D(RA.map((x) => K.at([x, 0, CHUTE + 10])), { size: 0.8 });
const B_FAR = leg(0, RB[0]), B_NEAR = IDX.map((i) => tube(0, rowY(i))).join("") + leg(0, RB[1]) + K.slab(box(-5, RB[0] - 5, 10, RB[1] - RB[0] + 10, 2), CHUTE + 5, 5, { tone: "hi" }) + IDX.map((i) => hopper(0, rowY(i))).join("") + D(RB.map((y) => K.at([0, y, CHUTE + 10])), { size: 0.8 });

/** Everything on the machine at step `p`, counted in answers. */
function stateAt(l: Level, p: number) {
  const list = ORDER(l), [rows, cols] = SHAPE[l], s = Math.min(list.length, Math.floor(p + 1e-9)), q = p - s, now = list[s];
  const a = Array.from({ length: rows }, (_, i) => list.slice(0, s).filter((o) => o.i === i).length), b = Array.from({ length: cols }, (_, j) => list.slice(0, s).filter((o) => o.j === j).length);
  const drop = IDX.map((m) => stage(q, 0.24 + m * 0.15, 0.52 + m * 0.15));
  return { list, rows, cols, s, q, now, a, b, drop, landed: now ? drop.filter((d) => d >= 1).length : 0 };
}
const HEAD = 0.07, TAIL = 0.93;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

export function ThreeLevels() {
  const [level, setLevel] = useState<Level>(2);
  const [go, setGo] = useState(0);
  const t = useClip(go, LEVELS[level].ms), busy = t < 1, { flops, moved } = LEVELS[level];
  const run = (l: Level) => { setLevel(l); setGo(go + 1); };
  const all = SHAPE[level][0] * SHAPE[level][1], p = t >= TAIL ? all : Math.max(0, ((t - HEAD) / (TAIL - HEAD)) * all);
  const { list, rows, cols, s, q, now, a, b, drop, landed } = stateAt(level, p), count = s * 2 * N + landed * 2;
  const before = list[s - 1], ride = s ? stage(q, 0, 0.24) : 1;
  let ay = PARK_A, bx = PARK_B;
  if (busy && t < HEAD) { const e = stage(t, 0, HEAD); ay = mix(PARK_A, rowY(0), e); bx = mix(PARK_B, BX, e); }
  else if (busy && now) { ay = mix(rowY((before ?? now).i), rowY(now.i), ride); bx = BX + U * mix((before ?? now).j, now.j, ride); }
  else if (busy) { const e = stage(t, TAIL, 1); ay = mix(rowY(list[all - 1].i), PARK_A, e); bx = mix(BX + U * list[all - 1].j, PARK_B, e); }
  ay = Math.round(ay * 10) / 10; bx = Math.round(bx * 10) / 10;
  const uses = (base: number, active: boolean, m: number): [number, number] => !active || !drop[m] ? [base, 0] : drop[m] >= 1 ? [base + 1, 0] : [base, mix(CHUTE, FLOOR + base * RING, drop[m])];
  const made = (i: number, j: number) => { const at = list.findIndex((o) => o.i === i && o.j === j); return at < 0 || at >= s ? 0 : at === s - 1 && now ? stage(q, 0, 0.3) : 1; };
  const per = (l: Level) => (l === level ? count / moved : ratio(l)), one = level === 1;
  return (
    <Plate title="Level 3 reuses every number it fetches"
      controls={<>{([[1, "Level 1"], [2, "Level 2 (GEMV)"], [3, "Level 3 (GEMM)"]] as [Level, string][]).map(([l, name]) => <Btn key={l} on={level === l} disabled={busy} onClick={() => run(l)}>{name}</Btn>)}<Btn main disabled={busy} onClick={() => run(level)}>Run again</Btn></>}
      say={busy ? <><b>{one ? "A list meets a list." : level === 2 ? "A matrix meets one list." : "A matrix meets a matrix, which is four lists side by side."}</b> Each multiply-add uses two numbers, so it drops one ring on each. {one ? "" : "Watch which pegs are visited again."}</>
        : <><b>{flops} FLOPs ÷ {moved} numbers moved = {ratio(level).toFixed(2)} FLOPs per number.</b> {one ? "Every number was fetched, used once and thrown away." : level === 2 ? "The 16 matrix numbers were used only once, the short list 4 times." : "All 32 fetched numbers were used 4 times."} Fetching a number costs the same whether it is used once or a hundred times, so {level === 3 ? "tall stacks mean cheap fetches." : "a low stack is a poor deal."}</>}>
      <Scene w={W} h={H} label={`A ring machine at level ${level}. Each fetched number is a peg with one ring for every use. ${count} FLOPs done, ${moved} numbers loaded or stored, ${per(level).toFixed(2)} FLOPs per number.`}>
        {(f) => <>
          <Art html={BACK} />
          {([1, 2, 3] as Level[]).map((l) => <Art key={l} html={bar(l, Math.round(per(l) * 100) / 100, l === level)} />)}
          <Art html={A_FAR} transform={k.translateAlong(P, [0, ay, 0])} />
          {IDX.slice(0, rows).flatMap((i) => IDX.map((j) => { const [n, z] = uses(a[i], now?.i === i, j); return <Art key={`${i}${j}`} html={tower(AX + j * U, rowY(i), "clay", n, z)} />; }))}
          <Art html={A_NEAR} transform={k.translateAlong(P, [0, ay, 0])} />
          <Art html={B_BASE} /><Art html={B_FAR} transform={k.translateAlong(P, [bx, 0, 0])} />
          {IDX.flatMap((i) => IDX.slice(0, cols).map((j) => { const [n, z] = uses(b[j], now?.j === j, i); return <Art key={`${i}${j}`} html={tower(BX + j * U, rowY(i), "blue", n, z)} />; }))}
          <Art html={railX(RB[1])} /><Art html={B_NEAR} transform={k.translateAlong(P, [bx, 0, 0])} />
          <Art html={C_BASE} />
          {IDX.slice(0, rows).flatMap((i) => IDX.slice(0, cols).map((j) => { const m = made(i, j); return m > 0.05 && <Art key={`${i}${j}`} html={K.post(CX + j * U, rowY(i), 7.6, FLOOR, 7 * m, { tone: "hi", hue: "sage" })} />; }))}
          <Name at={[6, K.at([AX + 10, 66, -16])[1]]} f={f} dy={35} a="start" c="var(--clay)">{one ? "List" : "Matrix"}{!busy && `: used ${level === 3 ? "4 times" : "once"}`}</Name>
          <Name at={K.at([BX + 16, 66, -16])} f={f} dy={36} c="var(--ink-blue)">{level === 3 ? "4 lists" : "List"}{!busy && `: used ${one ? "once" : "4 times"}`}</Name>
          <Name at={K.at([CX + 50, 66, -16])} f={f} dy={28} c="var(--sage)">Answers: {s}</Name>
          <Name at={[632, K.at([70, -82, 108])[1]]} f={f} dy={-12} a="end" c="var(--ochre)">{per(level).toFixed(2)} FLOPs per number</Name>
        </>}
      </Scene>
    </Plate>
  );
}
