"use client";
/** Four families of operators on one machine: a bridge on rails with a changeable head. Two stacks count the numbers moved and the arithmetic done. */
import { useState } from "react";
import { Btn, num, Plate } from "@/components/kit";
import { Art, Name, Scene, stage, useClip } from "@/components/iso/scene";
import { box, D, k, kit, L, type Hue } from "@/components/iso/parts";

/* The four small examples. Every count below is taken from these numbers. */
const LIST = [3, -1, 2, -2, 1, 0], RELU = LIST.map((v) => Math.max(0, v)), TOTALS = LIST.map((_, i) => LIST.slice(0, i + 1).reduce((a, v) => a + v, 0));
const A = [[1, 2, 0, 1], [0, 1, 3, 1], [2, 0, 1, 2]], B = [[1, 0, 2], [2, 1, 0], [0, 1, 1], [1, 2, 1]];
const cellOf = (i: number) => ({ r: Math.floor(i / 3), c: i % 3 });
const terms = (i: number) => { const { r, c } = cellOf(i); return A[r].map((a, j) => [a, B[j][c]]); };
const C = Array.from({ length: 9 }, (_, i) => terms(i).reduce((s, [a, b]) => s + a * b, 0));
type Op = "each" | "mat" | "sum" | "move";
const COUNT: Record<Op, number> = { each: 1, mat: 9, sum: 6, move: 8 }, TAIL = 0.6; // work items per run, and the drive home
const RUN: Record<Op, number> = { each: 3200, mat: 6000, sum: 5000, move: 6000 }, STEP: Record<Op, number> = { each: 3200, mat: 2200, sum: 1700, move: 2000 };

const W = 640, H = 404;
const BENCH = box(-108, -90, 272, 176, 8), T = 4, BLOCK = 9, SIZE = 17, HOME = -76, UP = 20;
const P = k.fitProjection([...k.boxCorners(BENCH, -16, 0), [-90, -80, 50]], W, H, { pad: 12, headroom: 24, azimuth: 62 });
const K = kit(P);
const BRIDGE = 40, LEFT = -99, RIGHT = 74;

/* Where every block sits on the bed. */
const rowX = (i: number) => -73 + i * 24, IN_Y = -24, OUT_Y = 42;
const matA = (r: number, c: number) => [-79 + c * 19, 22 + r * 19] as const, matB = (r: number, c: number) => [12 + c * 19, -62 + r * 19] as const, matC = (i: number) => [12 + cellOf(i).c * 19, 22 + cellOf(i).r * 19] as const;
const srcAt = (i: number) => [-76 + (i % 4) * 19, -10 + Math.floor(i / 4) * 19] as const, dstAt = (i: number) => [30 + Math.floor(i / 4) * 19, -29 + (i % 4) * 19] as const;

const well = (x: number, y: number) => L(k.planOutline(box(x - 9, y - 9, 18, 18, 1.6), T, P), { tone: "lo" });
const tray = (x: number, y: number, w: number, d: number) => { const b = box(x, y, w, d, 3); return K.slab(b, 0, T, { tone: "hi", bevel: 0.6 }) + k.corners(b, 3.4).map(([a, c]) => K.screw(a, c, T, 0.9)).join(""); };
const around = (list: readonly (readonly [number, number])[]) => { const xs = list.map((q) => q[0]), ys = list.map((q) => q[1]), x = Math.min(...xs) - 14, y = Math.min(...ys) - 14; return tray(x, y, Math.max(...xs) + 14 - x, Math.max(...ys) + 14 - y) + list.map(([a, b]) => well(a, b)).join(""); };
const eight = [0, 1, 2, 3, 4, 5, 6, 7], six = [0, 1, 2, 3, 4, 5];
const lane = (i: number) => K.slab(box(rowX(i) - 6, IN_Y + 14, 12, OUT_Y - IN_Y - 28, 0.6), 0, T, { bevel: 0 }) + L([-3, 3].map((q) => k.lineOnTop([rowX(i) + q, IN_Y + 14], [rowX(i) + q, OUT_Y - 14], T, P)).join(""), { tone: "lo" });
const BED: Record<Op, string> = {
  each: around(six.map((i) => [rowX(i), IN_Y] as const)) + six.map(lane).join("") + around(six.map((i) => [rowX(i), OUT_Y] as const)),
  mat: around([0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => matB(r, c)))) + around([0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((c) => matA(r, c)))) + around(C.map((_, i) => matC(i))),
  sum: around(six.map((i) => [rowX(i), IN_Y] as const)) + lane(5) + around([[rowX(5), OUT_Y]]),
  move: around(eight.map(srcAt)) + around(eight.map(dstAt)),
};
const BACK = (() => {
  const out = [K.bench(BENCH, { ruler: true })];
  for (const x of [LEFT, RIGHT]) {
    for (let y = -78; y <= 66; y += 18) out.push(K.slab(box(x - 2, y, 12, 5, 0.8), 0, 1.4, { tone: "lo", bevel: 0 }));
    out.push(K.slab(box(x + 1.5, -82, 5, 156, 1), 1.4, 2.6, { bevel: 0.3 }));
    for (const y of [-86, 72]) out.push(K.slab(box(x - 1, y, 10, 5, 1), 0, 8), D([K.at([x + 4, y + 2.5, 8])], { size: 0.7 }));
  }
  return out.join("");
})();

const hues: (Hue | undefined)[] = ["blue", undefined, "sage", "ochre"];
const BLOCKS = hues.map((hue) => K.slab(box(-SIZE / 2, -SIZE / 2, SIZE, SIZE, 1.4), 0, BLOCK, { tone: "hi", hue, bevel: 0.4 }));
/** A block with its number on top. `tall` below 1 means it is still coming up out of its well. */
function Block({ x, y, z = T, hue = "blue", v, tall = 1 }: { x: number; y: number; z?: number; hue?: Hue | "plain"; v: number; tall?: number }) {
  if (tall <= 0.03) return null;
  const art = tall < 1 ? K.slab(box(-SIZE / 2, -SIZE / 2, SIZE, SIZE, 1.4), 0, BLOCK * tall, { tone: "hi", hue: hue === "plain" ? undefined : hue, bevel: 0 }) : BLOCKS[hue === "blue" ? 0 : hue === "plain" ? 1 : hue === "sage" ? 2 : 3];
  return <g transform={k.translateAlong(P, [x, y, z])}><Art html={art} /><text transform={k.topMatrix([0, 5.2], BLOCK * tall, P)} fontSize={15} fontWeight={700} textAnchor="middle" fill="var(--ink)">{num(v, 0)}</text></g>;
}

/* The bridge, built with its head over y = 0. The rods slide through the carriage. */
const LEGS = [LEFT, RIGHT].map((x) => K.slab(box(x - 1, -15, 10, 18, 1.6), 4, 5) + K.slab(box(x + 1, -11, 6, 8, 1), 9, BRIDGE - 9, { crease: "none" }) + D([[x + 1.5, 0], [x + 6.5, 0]].map(([a, b]) => K.at([a, b, 9])), { size: 0.6 })).join("");
const BEAM = K.slab(box(LEFT - 3, -11, RIGHT - LEFT + 15, 6, 1.2), BRIDGE, 6, { tone: "hi" }) + D([LEFT + 1, LEFT + 6, RIGHT + 2, RIGHT + 7].map((x) => K.at([x, -8, BRIDGE + 6])), { size: 0.6 });
const FOOT = K.slab(box(-6, -6, 12, 12, 2), 0, 4, { tone: "hi", hue: "clay", bevel: 0.4 }) + K.post(0, 0, 1.9, 4, 34, { crease: "none" });
const CUP = K.post(0, 0, 5.4, 0, 2.4, { tone: "hi" }) + K.post(0, 0, 3.4, 2.4, 3) + K.post(0, 0, 1.9, 5.4, 33, { crease: "none" });
const CLAMP = K.slab(box(-7, -5, 14, 9, 1.4), BRIDGE - 2, 10, { tone: "hi" }) + D([[-4.6, 4], [4.6, 4]].map(([x, y]) => K.at([x, y, BRIDGE + 3])), { size: 0.7 });
const TIP = K.post(0, 0, 1.9, 0, 5) + K.post(0, 0, 3.6, 5, 2.4, { tone: "hi" });
const COUNTER = K.slab(box(-15, -5, 30, 10, 1.8), BRIDGE - 5, 21, { tone: "hi", bevel: 0.6 }) + `<path d="${K.pane("left", 5, -12, 12, BRIDGE - 2.5, BRIDGE + 13)}" class="iso-line" data-tone="mid" style="fill:var(--card)"/>`;

const bump = (u: number, a: number, b: number, c: number, d: number) => stage(u, a, b) - stage(u, c, d);
/** Head position and reach (0 up, 1 down on a block) when `c` work items are done. A run starts at item `first`; `back` parks the bridge between single steps. */
function pose(op: Op, c: number, first: number, back: number) {
  const n = COUNT[op], i = Math.min(n - 1, c === first ? Math.floor(c) : Math.ceil(c) - 1), u = Math.min(1, c - i), home = Math.max(back, stage(c, n, n + TAIL)), go = (from: number, to: number, p: number) => from + (to - from) * p;
  const spot = (j: number): readonly [number, number] => j < 0 ? [op === "each" ? 0 : op === "sum" ? rowX(0) : op === "mat" ? 12 : -76, HOME] : op === "each" ? [0, IN_Y] : op === "sum" ? [rowX(j), IN_Y] : op === "mat" ? matC(j) : dstAt(j);
  const a = spot(i === first ? -1 : i - 1), b = spot(i), end = (x: number, y: number, d: number) => { const h = spot(-1); return { i, u, x: go(x, h[0], home), y: go(y, h[1], home), d, home }; };
  if (op === "each") return end(0, go(HOME, IN_Y, stage(u, 0, 0.32)), bump(u, 0.32, 0.46, 0.52, 0.66));
  if (op === "move") { const s = srcAt(i), p = stage(u, 0, 0.3), q = stage(u, 0.48, 0.76); return end(go(go(a[0], s[0], p), b[0], q), go(go(a[1], s[1], p), b[1], q), bump(u, 0.28, 0.38, 0.4, 0.5) + bump(u, 0.74, 0.84, 0.88, 1)); }
  if (op === "sum" && i === n - 1) { const p = stage(u, 0, 0.22), q = stage(u, 0.5, 0.74); return end(go(a[0], b[0], p), go(go(a[1], b[1], p), OUT_Y, q), bump(u, 0.22, 0.34, 0.38, 0.5) + bump(u, 0.74, 0.84, 0.86, 1)); }
  const p = stage(u, 0, 0.42);
  return end(go(a[0], b[0], p), go(a[1], b[1], p), bump(u, 0.45, 0.62, 0.68, 0.9));
}
/** Numbers read or written so far, and operations done so far. */
function tally(op: Op, c: number) {
  const n = COUNT[op]; let moved = 0, math = 0;
  for (let i = 0; i < n; i++) {
    const u = c - i;
    if (op === "each") { moved += (u >= 0.46 ? 6 : 0) + (u >= 0.95 ? 6 : 0); math += u >= 0.5 ? 6 : 0; }
    if (op === "sum") { moved += (u >= (i === n - 1 ? 0.34 : 0.6) ? 1 : 0) + (i === n - 1 && u >= 0.95 ? 1 : 0); math += u >= (i === n - 1 ? 0.36 : 0.64) ? 1 : 0; }
    if (op === "move") moved += (u >= 0.4 ? 1 : 0) + (u >= 0.86 ? 1 : 0);
    if (op === "mat") { const { r, c: q } = cellOf(i); moved += (u >= 0.4 ? (q ? 0 : 4) + (r ? 0 : 4) : 0) + (u >= 0.88 ? 1 : 0); math += u >= 0.65 ? 8 : 0; }
  }
  return { moved, math };
}

/* Two posts: one thin ring for each number moved and for each operation. */
const RING = 1.28, POSTS = [{ x: 108, hue: "ochre" as Hue }, { x: 140, hue: "clay" as Hue }], POST_Y = 2;
const STAND = K.slab(box(92, POST_Y - 17, 64, 34, 4), 0, 5, { tone: "hi", bevel: 0.8 }) + k.corners(box(92, POST_Y - 17, 64, 34, 4), 4.4).map(([x, y]) => K.screw(x, y, 5, 1.2)).join("") + POSTS.map(({ x }) => K.post(x, POST_Y, 12, 5, 2)).join("");
const stack = (j: number, n: number) => {
  const { x, hue } = POSTS[j], seams: string[] = [];
  for (let q = 1; q < n; q++) seams.push(k.sideArc(x, POST_Y, 9.4, 7 + q * RING, P, 14));
  return (n ? K.post(x, POST_Y, 9.4, 7, n * RING, { tone: "hi", hue }) + L(seams.join(""), { tone: "faint" }) : "") + K.post(x, POST_Y, 2.6, 7 + n * RING, 98 - n * RING, { crease: "none" }) + K.post(x, POST_Y, 4, 105, 3, { tone: "hi" });
};

const TABS: [Op, string][] = [["each", "Element-wise"], ["mat", "Matrix multiply"], ["sum", "Reduction"], ["move", "Data movement"]];
const ABOUT: Record<Op, string> = {
  each: "Each output needs only the one input behind it. ReLU, GELU and add work like this.",
  mat: "Each output needs a whole row of the left grid and a whole column of the back grid. Linear layers and attention scores work like this.",
  sum: "Many inputs become one output. Sum, max and mean work like this, also inside softmax and LayerNorm.",
  move: "This one is a transpose: each row becomes a column. Reshape and concatenate (joining tensors) also only rearrange numbers.",
};
export function FourOps() {
  const [op, setOp] = useState<Op>("each");
  const [run, setRun] = useState({ from: 0, to: 0, ms: 0, key: 0, solo: false });
  const t = useClip(run.key, run.ms), busy = t < 1, n = COUNT[op], solo = run.solo && run.to < n, c = busy ? run.from + (run.to - run.from) * (solo ? Math.min(1, t / 0.72) : t) : run.to, done = c >= n && !busy;
  const go = (to: number, ms: number, one = false) => setRun({ from: run.to >= n ? 0 : run.to, to: to >= n ? n + TAIL : to, ms, key: run.key + 1, solo: one });
  const pick = (q: Op) => { setOp(q); setRun({ from: 0, to: 0, ms: 0, key: run.key + 1, solo: false }); };
  const at = pose(op, c, run.from, solo ? stage(t, 0.72, 1) : 0), { moved, math } = tally(op, c), { i, u } = at, foot = T + BLOCK + UP * (1 - at.d);
  const printed = (j: number) => stage(c - j, 0.68, 0.9), lift = (on: boolean, was: boolean) => (on ? (was ? 1 : stage(u, 0, 0.3)) : was ? 1 - stage(u, 0, 0.3) : 0) * (c > 0 ? 1 - stage(c, n, n + TAIL) : 0) * 6;
  const here = cellOf(i), last = i ? cellOf(i - 1) : { r: -1, c: -1 }, total = TOTALS[u >= (i === 5 ? 0.36 : 0.64) ? i : i - 1];
  const heads = op === "each" ? six.map(rowX) : [at.x];
  const out = stage(c, 0.56, 0.94), held = op === "move" && u >= 0.39 && u < 0.86;
  const next = (Math.floor(run.to) >= n ? 0 : run.to) + 1;
  const sum = terms(i).map(([a, b]) => `${a}×${b}`).join(" + ");
  const say = c === 0 ? ABOUT[op]
    : op === "each" ? (done ? <><b>12 numbers moved, 6 operations.</b> Six numbers were read, six were compared with 0, and six were written.</> : <><b>ReLU.</b> All six presses work at once: keep a positive number, turn a negative one into 0.</>)
    : op === "sum" ? (done ? <><b>7 numbers moved, 6 operations: the sum is 3.</b> The total starts at 0. Six numbers went in, one came out, and each addition had to wait for the total before it.</> : <><b>Running total{u >= (i === 5 ? 0.36 : 0.64) || i > 0 ? `: ${num(total ?? 0, 0)}` : ""}.</b> The head reads one number after another and adds it to the total.</>)
    : op === "move" ? (done ? <><b>16 numbers moved, 0 operations.</b> Each number was read once and written once, and the blue row is now a column.</> : <><b>Moving {i + 1}.</b> The arm picks it up and sets it down in its new place. There is nothing to work out.</>)
    : done ? <><b>33 numbers moved, 72 operations.</b> Each of the 9 outputs took 4 multiply-adds, which count as 8, and bigger grids do even more arithmetic for each number moved.</>
    : <><b>Output {i + 1} of 9: {sum}{u >= 0.88 ? ` = ${C[i]}` : ""}.</b> The raised row and the raised column meet at this output.</>;
  return (
    <Plate title="Four kinds of work, four different costs"
      controls={<><div className="flex w-full flex-wrap gap-2">{TABS.map(([q, name]) => <Btn key={q} on={op === q} disabled={busy} onClick={() => pick(q)}>{name}</Btn>)}</div>
        <Btn main disabled={busy} onClick={() => go(n, RUN[op] * (run.to >= n ? 1 : Math.max(0.35, 1 - run.to / n)))}>{done ? "Run again" : "Run"}</Btn>
        {op !== "each" && <Btn disabled={busy} onClick={() => go(next, STEP[op], true)}>One step</Btn>}</>}
      say={say}>
      <Scene w={W} h={H} label={`A bridge on two rails over a bed of number blocks, set up for: ${TABS.find((q) => q[0] === op)?.[1]}. Two stacks count the cost: ${moved} numbers moved and ${math} operations done.`}>
        {(f) => <>
          <Art html={BACK} /><Art html={BED[op]} />
          {op === "each" && six.map((j) => <Block key={j} x={rowX(j)} y={IN_Y} v={LIST[j]} />)}
          {op === "each" && out > 0 && six.map((j) => { const y = IN_Y + (OUT_Y - IN_Y) * out, from = Math.max(IN_Y + SIZE / 2, y - SIZE / 2);
            return out > 0.27 ? <Block key={j} x={rowX(j)} y={y} v={RELU[j]} hue="sage" /> : <Art key={j} html={K.slab(box(rowX(j) - SIZE / 2, from, SIZE, Math.max(0.3, y + SIZE / 2 - from), 0.3), T, BLOCK, { tone: "hi", hue: "sage", bevel: 0 })} />; })}
          {op === "sum" && six.map((j) => <Block key={j} x={rowX(j)} y={IN_Y} v={LIST[j]} />)}
          {op === "sum" && <Block x={rowX(5)} y={OUT_Y} v={3} hue="sage" tall={stage(c, 5.86, 6)} />}
          {op === "mat" && B.map((row, r) => row.map((v, q) => { const [x, y] = matB(r, q); return <Block key={`${r}${q}`} x={x} y={y} z={T + lift(q === here.c, q === last.c)} v={v} />; }))}
          {op === "mat" && [0, 1, 2].map((r) => <g key={r}>{A[r].map((v, q) => { const [x, y] = matA(r, q); return <Block key={q} x={x} y={y} z={T + lift(r === here.r, r === last.r)} v={v} />; })}
            {[0, 1, 2].map((q) => { const j = r * 3 + q, [x, y] = matC(j); return <Block key={q} x={x} y={y} v={C[j]} hue="sage" tall={printed(j)} />; })}</g>)}
          {op === "move" && eight.map((j) => { const gone = c - j >= 0.39, landed = c - j >= 0.86, [x, y] = landed ? dstAt(j) : srcAt(j); return (landed || !gone) && <Block key={j} x={x} y={y} v={j + 1} hue={j < 4 ? "blue" : "plain"} />; })}
          <g transform={k.translateAlong(P, [0, at.y, 0])}>
            <Art html={LEGS} />
            {held && <Block x={at.x} y={0} z={foot - BLOCK} v={i + 1} hue={i < 4 ? "blue" : "plain"} />}
            {heads.map((x, j) => <Art key={j} html={op === "move" ? CUP : FOOT} transform={k.translateAlong(P, [x, 0, foot])} />)}
            <Art html={BEAM} />
            {heads.map((x, j) => <g key={j}><Art html={op === "sum" ? COUNTER : CLAMP} transform={k.translateAlong(P, [x, 0, 0])} />
              {op === "sum" ? c > 0 && total !== undefined && <text transform={k.sideMatrix([x, 5], BRIDGE + 0.2, P, "left")} fontSize={15} fontWeight={700} textAnchor="middle" fill="var(--ink)">{num(total, 0)}</text>
                : <Art html={TIP} transform={k.translateAlong(P, [x, 0, BRIDGE + 8 - 4 * at.d])} />}</g>)}
          </g>
          <Art html={STAND} /><Art html={stack(0, moved)} /><Art html={stack(1, math)} />
          <Name at={[628, K.at([140, POST_Y, 108])[1]]} a="end" f={f} dy={-28} c="var(--ochre)">Moved: {moved}</Name>
          <Name at={[628, K.at([140, POST_Y, 108])[1]]} a="end" f={f} dy={-10} c="var(--clay)">Math: {math}</Name>
        </>}
      </Scene>
    </Plate>
  );
}
