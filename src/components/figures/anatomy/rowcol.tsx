"use client";
/** Matrix times matrix as a machine: a row bar leaves rack A, a column bar leaves rack B and turns on its side, they meet in a press, and the sum goes to its place in rack C. */
import { useState } from "react";
import { Btn, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, G, k, kit, L, S, type Hue } from "@/components/iso/parts";
import type { Flat } from "@/components/iso/iso-kit";

const A = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 0, 1, 0]], B = [[1, 0, 2], [0, 1, 1], [1, 1, 0], [2, 0, 1]];
type Cell = [number, number];
const N = [0, 1, 2], CELLS: Cell[] = N.flatMap((i) => N.map((j): Cell => [i, j]));
const column = (j: number) => B.map((r) => r[j]);
const terms = ([i, j]: Cell) => A[i].map((a, q) => [a, B[q][j]]);
const sumOf = (c: Cell, n = 4) => terms(c).slice(0, n).reduce((s, [a, b]) => s + a * b, 0);
const spell = (c: Cell) => terms(c).map(([a, b]) => `${a}×${b}`).join(" + ");

const W = 640, H = 420, U = 19; // one number block is U wide and U high, everywhere
const BENCH = box(-138, -56, 276, 118, 8), WALL = -20, BASE = 28, M = 5;
const RACK = { A: { x: -122, cols: 4, rows: 3 }, B: { x: -26, cols: 3, rows: 4 }, C: { x: 51, cols: 3, rows: 3 } };
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-26, -44, 122], [-122, -44, 96]], W, H, { pad: 8, headroom: 14, azimuth: 62 });
const K = kit(P);
type Rack = keyof typeof RACK;
/** Middle of the place in row `i` (from the top) and column `j` of a rack. */
const placeOf = (r: Rack, i: number, j: number): Flat => [RACK[r].x + M + (j + 0.5) * U, BASE + M + (RACK[r].rows - i - 0.5) * U];
const PRESS = { x: -69, y: 30, low: 16.5, high: 36, open: 42 }, LEFT = PRESS.x - 2 * U; // `x` is the middle of both bars, `y` their back
const FACE = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);

const digit = (x: number, y: number, z: number, v: number | string, size = 15) => k.faceTextSvg(k.sideMatrix([x, y], z - 0.36 * size, P, "left"), String(v), { size, tone: "hi", anchor: "middle" });
/** A block with a number on its front. */
const block = (x: number, z: number, y0: number, y1: number, v: number, hue: Hue) => K.slab(box(x - 8.6, y0, 17.2, y1 - y0, 1), z - 8.6, 17.2, { hue, tone: "hi", bevel: 0 }) + digit(x, y1, z, v);
/** A bar of four blocks round (x, z). `turn` 0 lies along x, 1 stands upright with its first block on top. */
const bar = (x: number, z: number, front: number, deep: number, values: number[], hue: Hue, upright: number) => {
  const a = -(upright * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), at = ([u, v]: Flat): Flat => [x + u * c - v * s, z + u * s + v * c];
  const quad = (u0: number, u1: number, v: number): Flat[] => ([[u0, -v], [u1, -v], [u1, v], [u0, v]] as Flat[]).map(at);
  const out = [S(G.prismOf(FACE, quad(-2 * U + 0.4, 2 * U - 0.4, 9.1), front - deep, front - deep + 2.6, P), { tone: "hi" })];
  const order = values.map((v, q) => ({ v, u: (q - 1.5) * U })).sort((p, q) => { const [m, n] = [at([p.u, 0]), at([q.u, 0])]; return k.depthOf([m[0], 0, m[1]], P) - k.depthOf([n[0], 0, n[1]], P); });
  for (const { v, u } of order) { const [bx, bz] = at([u, 0]); out.push(S(G.prismOf(FACE, quad(u - 8.6, u + 8.6, 8.6), front - deep + 2.6, front, P), { hue, tone: "hi" }), digit(bx, front, bz, v)); }
  return out.join("");
};
const TUCK = 5, DEEP = 13, HOME = WALL + TUCK, OUT = PRESS.y + DEEP;
/** Bars on their way from the rack (p = 0) to the press (p = 1). */
const rowBar = (i: number, p: number, hue: Hue = "blue") => {
  const [, z] = placeOf("A", i, 0), x = RACK.A.x + M + 2 * U, out = stage(p, 0, 0.45), over = stage(p, 0.35, 1), front = HOME + (OUT - HOME) * out;
  return bar(x + (PRESS.x - x) * over, z + (PRESS.low - z) * over, front, Math.min(DEEP, front - WALL), A[i], hue, 0);
};
const colBar = (j: number, p: number, shut: number) => {
  const [x] = placeOf("B", 0, j), z = BASE + M + 2 * U, out = stage(p, 0, 0.35), front = HOME + (OUT - HOME) * out, down = stage(p, 0.6, 1);
  return bar(x + (PRESS.x - x) * stage(p, 0.4, 0.9), z + 8 * stage(p, 0.25, 0.5) * (1 - down) + (PRESS.open - 6 * shut - z) * down, front, Math.min(DEEP, front - WALL), column(j), "clay", 1 - stage(p, 0.3, 0.65));
};
const ROWS = N.map((i) => rowBar(i, 0)), COLS = N.map((j) => colBar(j, 0, 0));

const cabinet = (r: Rack) => {
  const { x, cols, rows } = RACK[r], b = box(x, -46, cols * U + 2 * M, WALL + 46, 2.4), top = BASE + rows * U + 2 * M, out: string[] = [];
  out.push(K.slab(box(b.x + 3, -43, b.w - 6, WALL + 40, 2), 0, BASE), K.slab(b, BASE, top - BASE, { tone: "hi", bevel: 0.8 }), L(k.planOutline(k.insetPlan(b, 3.5), top, P), { tone: "faint" }), ...k.corners(b, 6.5).map(([p, q]) => K.screw(p, q, top, 1.4)));
  const hole = (x0: number, x1: number, z0: number, z1: number) => `<path class="iso-hole" d="${K.pane("left", WALL, x0 + 0.5, x1 - 0.5, z0 + 0.5, z1 - 0.5)}"/>`, x0 = x + M, z0 = BASE + M;
  if (r === "A") for (const i of N) out.push(hole(x0, x0 + 4 * U, z0 + i * U, z0 + (i + 1) * U));
  if (r === "B") for (const j of N) out.push(hole(x0 + j * U, x0 + (j + 1) * U, z0, z0 + 4 * U));
  if (r === "C") for (const [i, j] of CELLS) out.push(`<path d="${K.pane("left", WALL, x0 + j * U + 1, x0 + (j + 1) * U - 1, z0 + i * U + 1, z0 + (i + 1) * U - 1)}" class="iso-line" data-tone="mid" style="fill:var(--anatomy-shade-0)"/>`);
  return out.join("");
};
const COUNT = box(-20, 20, 34, 30, 2.4);
const BACK = K.bench(BENCH) + cabinet("A") + cabinet("B") + cabinet("C") + (() => {
  const out: string[] = [], bed = box(LEFT - 12, 16, 4 * U + 20, 36, 2.4);
  // the press: a bed, a back plate with a rail on top, and a sill that holds the row bar
  out.push(K.slab(bed, 0, 5), ...k.corners(bed, 4.4).map(([x, y]) => K.screw(x, y, 5, 1.3)));
  out.push(K.slab(box(LEFT - 4, 23, 4 * U + 6, 5, 1), 5, 40, { tone: "hi" }), K.slab(box(LEFT - 20, 23.6, 4 * U + 22, 3.6, 0.8), 45, 3, { tone: "mid" }));
  out.push(K.post(LEFT - 17, 25.4, 2, 0, 45, { crease: "none" }), K.post(LEFT - 17, 25.4, 4, 0, 3));
  out.push(K.slab(box(LEFT, 29, 4 * U, 15, 0.8), 5, 2.4));
  const plate = box(60, 14, 58, 26, 2); // the nameplate
  out.push(K.slab(plate, 0, 1.6), L(k.planOutline(k.insetPlan(plate, 2.4), 1.6, P), { tone: "faint" }), D([63.6, 114.4].map((x) => K.at([x, 27, 1.6])), { size: 0.8 }), k.faceTextSvg(k.topMatrix([89, 32], 1.6, P), "A × B = C", { size: 11, tone: "mid", anchor: "middle" }));
  return out.join("");
})();
/** The counter keeps the running sum and lets the finished block out on its right. */
const COUNTER = (() => {
  const y = COUNT.y + COUNT.d, out = [K.slab(COUNT, 0, 36, { tone: "hi", bevel: 0.8, inner: L(k.sideSeam(COUNT, 5, P, 4), { tone: "faint" }) }), L(k.planOutline(k.insetPlan(COUNT, 3.5), 36, P), { tone: "faint" })];
  out.push(L(K.pane("left", y, -16, 10, 8, 32), { tone: "mid" }), `<path d="${K.pane("left", y, -14, 8, 10, 30)}" class="iso-line" data-tone="lo" style="fill:var(--card)"/>`, D([-17.6, 11.6].map((x) => K.at([x, y, 33.4])), { size: 0.7 }));
  out.push(`<path class="iso-hole" d="${K.pane("right", COUNT.x + COUNT.w, 25, 45, 3, 23)}"/>`, K.slab(box(14.4, 24, 32, 22, 1.4), 0, 3));
  return out.join("");
})();
/** The finder: a gold frame on the rail that closes round one pair at a time. */
const FINDER = (() => {
  const s = { hue: "ochre" as const, tone: "hi" as const, bevel: 0 }, y = OUT + 1;
  return K.slab(box(-3, 22.4, 6, 6, 1), 48, 4, s) + K.slab(box(-2, 28, 4, y - 26, 0.6), 49, 3, s) + K.slab(box(-U / 2 - 1.1, y, 2.2, 2.6, 0.4), 5.5, 44, s) + K.slab(box(U / 2 - 1.1, y, 2.2, 2.6, 0.4), 5.5, 44, s)
    + K.slab(box(-U / 2 - 1.4, y, U + 2.8, 3, 0.6), 47, 14, s) + digit(0, y + 3, 54.2, "×", 16);
})();
const fourth = (u: number, a: number, b: number) => Math.max(0, Math.min(3.999, ((u - a) / (b - a)) * 4));

export function RowMeetsColumn() {
  const [made, setMade] = useState<Cell[]>([]); // every cell the machine has made, in order
  const [run, setRun] = useState({ from: 0, key: 0 });
  const [pick, setPick] = useState<Cell | null>(null);
  const count = made.length - run.from, t = useClip(run.key, count > 1 ? 660 * count : 3800), busy = t < 1;
  const c = run.from + count * t, n = busy ? Math.floor(c) : made.length - 1, u = busy ? c - n : 1;
  const now = n >= 0 ? made[n] : null, before = n > 0 ? made[n - 1] : null;
  const has = (list: Cell[], [i, j]: Cell) => list.some(([p, q]) => p === i && q === j), left = CELLS.filter((q) => !has(made, q));
  const next = pick ?? left[0] ?? [0, 0];
  const make = (cells: Cell[]) => { if (busy) return; setRun({ from: made.length, key: run.key + 1 }); setMade([...made, ...cells]); setPick(null); };
  // one cell: bars that are not needed go home, new ones come, the finder visits four pairs, the sum leaves for its place
  const home = stage(u, 0, 0.17), come = stage(u, 0.13, 0.4), shut = stage(u, 0.4, 0.46), spot = fourth(u, 0.48, 0.76), at = Math.floor(spot);
  const same = { row: !!before && !!now && before[0] === now[0], col: !!before && !!now && before[1] === now[1] };
  const visit = stage(u, 0.44, 0.49) - stage(u, 0.77, 0.86), hop = at + stage(spot - at, 0.72, 1), stopX = LEFT + (Math.min(3, hop) + 0.5) * U, finder = LEFT - 9 + (stopX - LEFT + 9) * visit;
  const seen = !now ? 0 : u < 0.13 && before ? sumOf(before) : u < 0.5 ? 0 : u >= 0.76 ? sumOf(now) : sumOf(now, at + (spot - at > 0.3 ? 1 : 0));
  const go = stage(u, 0.78, 0.88), up = stage(u, 0.86, 0.95), put = stage(u, 0.93, 1), there = now ? placeOf("C", ...now) : [0, 0];
  const settled = busy ? made.slice(0, n) : made, hot = busy ? null : pick ?? left[0];
  const rowsOut = new Map<number, number>(), colsOut = new Map<number, number>();
  if (before && !same.row && home < 1) rowsOut.set(before[0], 1 - home); if (now) rowsOut.set(now[0], same.row ? 1 : come);
  if (before && !same.col && home < 1) colsOut.set(before[1], 1 - home); if (now) colsOut.set(now[1], same.col ? 1 : come);
  const lift = 1 - stage(u, 0, 0.05) * (before ? 1 : 0), many = busy && count > 1;
  const outX = 14 + 21 * go, sumX = outX + (there[0] - outX) * up, sumZ = 12 + (there[1] - 12) * up, sumY = 41 + (HOME - 41) * put;
  const show = busy && now ? now : next;
  const pickRow = (i: number) => setPick([i, next[1]]), pickCol = (j: number) => setPick([next[0], j]);
  return (
    <Plate title="One row meets one column"
      controls={<><Btn main disabled={busy} onClick={() => make([next])}>{`Row ${show[0] + 1} × column ${show[1] + 1}`}</Btn><Btn disabled={busy || !left.length} onClick={() => make(left)}>{made.length ? "Run the rest" : "Run all nine"}</Btn><Btn disabled={busy || !made.length} onClick={() => { setMade([]); setPick(null); setRun({ from: 0, key: run.key }); }}>Start over</Btn>
        <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 text-[0.95rem] text-ink">
          <span className="flex items-center gap-2" role="group" aria-label="Row of A">Row {N.map((i) => <Btn key={i} on={show[0] === i} disabled={busy} label={`Row ${i + 1}`} onClick={() => pickRow(i)}>{i + 1}</Btn>)}</span>
          <span className="flex items-center gap-2" role="group" aria-label="Column of B">Column {N.map((j) => <Btn key={j} on={show[1] === j} disabled={busy} label={`Column ${j + 1}`} onClick={() => pickCol(j)}>{j + 1}</Btn>)}</span>
        </div></>}
      say={many ? <><b>One cell after another.</b> Each time one row and one column meet, and one sum goes to the place where that row and that column cross.</>
        : busy && now ? <><b>{spell(now)} = ?</b> Row {now[0] + 1} of A meets column {now[1] + 1} of B. The column turns on its side, so its numbers face the numbers of the row.</>
        : pick ? <><b>Next: row {pick[0] + 1} and column {pick[1] + 1}.</b> Their sum belongs in the marked place of C. You can take the cells in any order, because no cell needs another.</>
        : !now ? <><b>A is 3×4 and B is 4×3.</b> A row of A and a column of B both hold 4 numbers, so they can pair up. C gets one place for each row and column: 3×3.</>
        : !left.length ? <><b>9 cells × 4 multiply-adds = 36.</b> {count === 1 && <>The last one was {spell(now)} = {sumOf(now)}. </>}No cell needed another cell, so all nine could be made at the same time.</>
        : <><b>{spell(now)} = {sumOf(now)}.</b> Row {now[0] + 1} met column {now[1] + 1}, so after 4 multiply-adds the {sumOf(now)} goes in row {now[0] + 1}, column {now[1] + 1} of C.</>}>
      <Scene w={W} h={H} label={`Rack A holds 3 rows of 4 numbers, rack B holds 3 columns of 4 numbers, and rack C has 9 places, ${new Set(settled.map(String)).size} of them filled. ${now ? `In the press: row ${now[0] + 1} of A and column ${now[1] + 1} of B, sum so far ${seen}.` : "The press is empty."}`}>
        {(f) => <>
          <Art html={BACK} />
          {[2, 1, 0].map((i) => rowsOut.get(i) ? null : <Art key={`r${i}`} html={ROWS[i]} />)}
          {N.map((j) => colsOut.get(j) ? null : <Art key={`c${j}`} html={COLS[j]} />)}
          {[2, 1, 0].flatMap((i) => N.map((j) => has(settled, [i, j]) && !(busy && now && now[0] === i && now[1] === j) ? <Art key={`${i}${j}`} html={block(...placeOf("C", i, j), WALL, HOME, sumOf([i, j]), "sage")} /> : null))}
          {hot && (() => { const [x, z] = placeOf("C", ...hot), y = has(made, hot) ? HOME : WALL; return <path className="iso-line" d={K.pane("left", y, x - 9, x + 9, z - 9, z + 9)} style={{ stroke: "var(--ochre)", strokeWidth: 3 }} />; })()}
          {[...rowsOut].map(([i, p]) => p ? <Art key={`ro${i}`} html={rowBar(i, p)} /> : null)}
          <Art html={COUNTER} /><Art html={digit(-3, COUNT.y + COUNT.d, 20, seen, 19)} />
          {[...colsOut].map(([j, p]) => p ? <Art key={`co${j}`} html={colBar(j, p, before && u < 0.13 ? lift : shut)} /> : null)}
          <Art html={FINDER} transform={k.translateAlong(P, [finder, 0, 0])} />
          {busy && now && go > 0.02 && (go < 1
            ? <Art html={K.slab(box(14, 28, 17.2 * go, 13, 0.4), 3.4, 17.2, { hue: "sage", tone: "hi", bevel: 0 }) + (go > 0.8 ? digit(14 + 8.6 * go, 41, 12, sumOf(now)) : "")} />
            : <Art html={block(sumX - 12.4 * (1 - up), sumZ, sumY - (put > 0.8 ? TUCK : 13), sumY, sumOf(now), "sage")} />)}
          {CELLS.map(([i, j]) => { const [x, z] = placeOf("C", i, j); return <path key={`hit${i}${j}`} d={K.pane("left", HOME, x - U / 2, x + U / 2, z - U / 2, z + U / 2)} fill="transparent" role="button" tabIndex={busy ? -1 : 0} aria-disabled={busy} aria-label={`Make row ${i + 1}, column ${j + 1} of C`} style={{ cursor: busy ? "default" : "pointer" }} className="outline-none focus-visible:outline-2 focus-visible:outline-[var(--focus)]" onClick={() => make([[i, j]])} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); make([[i, j]]); } }} />; })}
          <Name at={K.at([RACK.A.x + 33, -46, BASE + 3 * U + 10])} f={f} dy={-12} c="var(--ink-blue)">A: rows</Name>
          <Name at={K.at([RACK.B.x + 38, -46, BASE + 4 * U + 10])} f={f} dy={-12} c="var(--clay)">B: columns</Name>
          <Name at={K.at([RACK.C.x + 56, -46, BASE + 3 * U + 10])} f={f} dy={-12} c="var(--sage)">C: answers</Name>
          <Name at={K.at([-80, 62, -16])} f={f} dy={26}>Press</Name>
          <Name at={K.at([0, 62, -16])} f={f} dy={26}>Sum</Name>
        </>}
      </Scene>
    </Plate>
  );
}
