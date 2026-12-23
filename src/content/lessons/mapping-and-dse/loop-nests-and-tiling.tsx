"use client";
import { useState } from "react";
import {
  Callout, Code, Figure, Slider, Stats, Choice, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term,
  Svg, Box, Arrow, Label, MatrixGrid, palette,
} from "@/components/kit";
import { LoopWalk } from "@/components/figures/solids";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Traffic model for a tiled GEMM (C = A·B, A is M×K, B is K×N), output-stationary
 * tile loops (k innermost over tiles): every A tile is loaded once per column of
 * C tiles, every B tile once per row of C tiles, C written once.
 *   elements moved = M·K·(N/Tn) + K·N·(M/Tm) + M·N
 * ------------------------------------------------------------------------- */
function traffic(M: number, N: number, K: number, Tm: number, Tn: number) {
  return M * K * Math.ceil(N / Tn) + K * N * Math.ceil(M / Tm) + M * N;
}

/* Widget 1: tiny 4×4×4 GEMM, count element moves by hand. */
function TinyCounter() {
  const [plan, setPlan] = useState<"none" | "t2" | "t4">("none");
  const M = 4;
  const rows: Record<typeof plan, { a: number; b: number; c: number; buf: string; note: string }> = {
    none: { a: 64, b: 64, c: 16, buf: "3 numbers (one of A, B, C)", note: "Every multiply fetches a fresh A and B value." },
    t2: { a: traffic(M, M, M, 2, 2) - 16 - 32, b: 32, c: 16, buf: "12 numbers (three 2×2 tiles)", note: "Each tile is reused for 2 multiplies before it leaves." },
    t4: { a: 16, b: 16, c: 16, buf: "48 numbers (all of A, B, C)", note: "Everything is read once: the minimum possible." },
  };
  const r = rows[plan];
  return (
    <div>
      <Choice value={plan} onChange={setPlan} options={[
        { value: "none", label: "No tiling" }, { value: "t2", label: "2×2 tiles" }, { value: "t4", label: "Whole matrices fit" },
      ]} />
      <Stats items={[
        ["Buffer needed", r.buf],
        ["A values fetched", String(r.a)],
        ["B values fetched", String(r.b)],
        ["Total moves (incl. 16 C writes)", String(r.a + r.b + r.c)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">{r.note} The 64 multiplies never change; only the traffic does.</p>
    </div>
  );
}

/* Widget 2: one H100 SM, BF16, square tiles. */
function TileExplorer() {
  const [n, setN] = useState(4096);
  const [te, setTe] = useState(7); // tile = 2^te
  const [tk, setTk] = useState(64);
  const T = 2 ** te;
  const smem = (T * tk + tk * T) * 2; // A and B tiles in BF16
  const regs = T * T * 4; // FP32 accumulators
  const bytes = traffic(n, n, n, T, T) * 2;
  const flops = 2 * n ** 3;
  const ai = flops / bytes;
  const tms = (bytes / 3.35e12) * 1e3;
  const cms = (flops / 989e12) * 1e3;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Matrix size M = N = K" value={n} min={1024} max={16384} step={1024} onChange={setN} />
        <Slider label="Output tile Tm = Tn" value={te} min={4} max={10} onChange={setTe} format={() => `${T}`} />
        <Slider label="Reduction tile Tk" value={tk} min={16} max={256} step={16} onChange={setTk} />
      </div>
      <Stats items={[
        ["A + B tiles (shared memory)", `${(smem / 1024).toFixed(0)} KiB of ~228`],
        ["C accumulators (FP32)", `${(regs / 1024).toFixed(0)} KiB`],
        ["HBM traffic", `${(bytes / 1e9).toFixed(2)} GB`],
        ["FLOP per HBM byte", `${ai.toFixed(0)} (ridge ≈ 295)`],
        ["Time if memory-bound", `${tms.toFixed(2)} ms`],
        ["Time if compute-bound", `${cms.toFixed(2)} ms`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        {smem > 228 * 1024 ? "The A and B tiles alone overflow shared memory: this tile size is illegal. " : ""}
        {regs > 256 * 1024 ? "The accumulators exceed one SM's 256 KiB register file: illegal. " : ""}
        {ai < 295 ? "Below the ridge: from HBM alone this schedule would be memory-bound." : "Above the ridge: compute-bound."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures: loop order and what stays, tile reuse, nested tiles, spatial vs temporal.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

/** A 4×4 operand grid: `sweep` cells are walked by the inner loop, `pin` stays in a register. */
function Operand({ x, y, name, sweep, pin }: { x: number; y: number; name: string; sweep: (r: number, c: number) => boolean; pin?: [number, number] }) {
  const cell = 15;
  return (
    <g>
      <MatrixGrid x={x} y={y} rows={4} cols={4} cell={cell} label={name}
        hl={(r, c) => (pin && pin[0] === r && pin[1] === c ? "clay" : sweep(r, c) ? "blue" : undefined)} />
      {pin && (
        <g>
          <rect x={x + pin[1] * cell - 2} y={y + pin[0] * cell - 2} width={cell + 2} height={cell + 2} rx={4} fill="none" stroke={palette.clay} strokeWidth={2.6} />
          <line x1={x + pin[1] * cell + cell - 3} y1={y + pin[0] * cell - 1} x2={x + pin[1] * cell + cell + 3} y2={y + pin[0] * cell - 9} stroke={palette.clay} strokeWidth={1.6} />
          <circle cx={x + pin[1] * cell + cell + 4} cy={y + pin[0] * cell - 10} r={3.5} fill={palette.clay} />
        </g>
      )}
    </g>
  );
}

const ORDERS: { order: string; inner: string; name: string; pinned: string; a: (r: number, c: number) => boolean; b: (r: number, c: number) => boolean; cc: (r: number, c: number) => boolean; pin: "A" | "B" | "C" }[] = [
  // m = 1, n = 2, k = 1
  { order: "m, n, k", inner: "k", name: "output stationary", pinned: "C[m][n]", a: (r) => r === 1, b: (_, c) => c === 2, cc: () => false, pin: "C" },
  { order: "m, k, n", inner: "n", name: "input stationary", pinned: "A[m][k]", a: () => false, b: (r) => r === 1, cc: (r) => r === 1, pin: "A" },
  { order: "k, n, m", inner: "m", name: "weight stationary", pinned: "B[k][n]", a: (_, c) => c === 1, b: () => false, cc: (_, c) => c === 2, pin: "B" },
];

function LoopOrders() {
  return (
    <Svg w={660} h={214} label="Three loop orders: in each, the inner loop sweeps a row or column of two matrices while one value of the third stays in a register">
      {ORDERS.map((o, i) => {
        const x0 = 14 + i * 218;
        return (
          <g key={o.order}>
            <rect x={x0} y={6} width={206} height={200} rx={12} fill="none" stroke={palette.line} strokeWidth={1} />
            <Label x={x0 + 103} y={28} size={13} tone="ink" bold>{o.name}</Label>
            <Label x={x0 + 103} y={46} size={12}>loops {o.order} · inner loop: {o.inner}</Label>
            <Operand x={x0 + 12} y={84} name="A" sweep={o.a} pin={o.pin === "A" ? [1, 1] : undefined} />
            <Operand x={x0 + 76} y={84} name="B" sweep={o.b} pin={o.pin === "B" ? [1, 2] : undefined} />
            <Operand x={x0 + 140} y={84} name="C" sweep={o.cc} pin={o.pin === "C" ? [1, 2] : undefined} />
            <Label x={x0 + 103} y={168} size={12} tone="clay" bold>stays in a register: {o.pinned}</Label>
            <Label x={x0 + 103} y={186} size={11}>no {o.inner} in its indices</Label>
          </g>
        );
      })}
    </Svg>
  );
}

/** A, B and C of a tiled GEMM with one C tile shaded and its A and B strips. `across` = C tiles per row. */
function TileScene({ x, y, s, across }: { x: number; y: number; s: number; across: number }) {
  const K = 100 * s, M = 160 * s, N = 160 * s, g = 10 * s;
  const tm = M / 4, tn = N / across, tk = K / 4;
  const ax = x, cx = x + K + g, by = y, cy = y + K + g;
  const row = 1, col = Math.min(across - 1, Math.floor(across / 2));
  const R = (v: number) => r1(v);
  return (
    <g>
      {/* B */}
      <rect x={R(cx)} y={R(by)} width={R(N)} height={R(K)} fill={palette.sunken} stroke={palette.line} />
      <rect x={R(cx + col * tn)} y={R(by)} width={R(tn)} height={R(K)} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
      <rect x={R(cx + col * tn)} y={R(by)} width={R(tn)} height={R(tk)} fill={palette.blue} fillOpacity={0.55} />
      {/* A */}
      <rect x={R(ax)} y={R(cy)} width={R(K)} height={R(M)} fill={palette.sunken} stroke={palette.line} />
      <rect x={R(ax)} y={R(cy + row * tm)} width={R(K)} height={R(tm)} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
      <rect x={R(ax)} y={R(cy + row * tm)} width={R(tk)} height={R(tm)} fill={palette.blue} fillOpacity={0.55} />
      {/* C with tile grid */}
      <rect x={R(cx)} y={R(cy)} width={R(N)} height={R(M)} fill={palette.sunken} stroke={palette.line} />
      {Array.from({ length: across - 1 }).map((_, i) => <line key={`v${i}`} x1={R(cx + (i + 1) * tn)} y1={R(cy)} x2={R(cx + (i + 1) * tn)} y2={R(cy + M)} stroke={palette.line} strokeWidth={0.8} />)}
      {[1, 2, 3].map((i) => <line key={`h${i}`} x1={R(cx)} y1={R(cy + i * tm)} x2={R(cx + N)} y2={R(cy + i * tm)} stroke={palette.line} strokeWidth={0.8} />)}
      <rect x={R(cx + col * tn)} y={R(cy + row * tm)} width={R(tn)} height={R(tm)} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} strokeWidth={1.5} />
      {/* names */}
      <Label x={R(ax + K / 2)} y={R(cy + M + 16)} size={12} tone="ink" bold>A</Label>
      <Label x={R(cx + N / 2)} y={R(cy + M + 16)} size={12} tone="ink" bold>C</Label>
      <Label x={R(cx - 8)} y={R(by + K / 2 + 4)} anchor="end" size={12} tone="ink" bold>B</Label>
    </g>
  );
}

function TileReuse() {
  return (
    <Svg w={660} h={372} label="A tiled GEMM: one C tile, the A strip and B strip it needs, and an inset with a tile twice as wide">
      <TileScene x={60} y={20} s={1} across={4} />
      {/* Tk slide arrows */}
      <Arrow x1={60} y1={232} x2={150} y2={232} tone="blue" />
      <Label x={105} y={226} size={11} tone="blue">slides by Tk</Label>
      <Arrow x1={286} y1={20} x2={286} y2={112} tone="blue" />
      <Label x={292} y={70} anchor="start" size={11} tone="blue">slides by Tk</Label>
      <Label x={60} y={322} anchor="start" size={12} tone="ink">A strip (blue) is reused for Tn columns; B strip for Tm rows.</Label>
      <Label x={60} y={340} anchor="start" size={12} tone="ink">4 tiles across C → each A strip is loaded 4 times.</Label>
      <Label x={60} y={358} anchor="start" size={11}>Dark blue: the Tk chunk in the buffer right now.</Label>
      {/* inset */}
      <rect x={400} y={12} width={252} height={262} rx={12} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={526} y={32} size={12} tone="ink" bold>inset: tile twice as wide</Label>
      <TileScene x={440} y={48} s={0.68} across={2} />
      <Label x={526} y={300} size={12} tone="ink">2 tiles across → each A strip</Label>
      <Label x={526} y={316} size={12} tone="ink">is loaded half as often.</Label>
      <Label x={526} y={334} size={11}>Tk changes neither count.</Label>
    </Svg>
  );
}

const NEST: { title: string; lines: string[]; grid: [number, number]; hl: [number, number, number, number] }[] = [
  { title: "C: 4096 × 4096", lines: ["in HBM", "80 GB"], grid: [4, 4], hl: [1, 1, 1, 1] },
  { title: "8 × 8 block tiles", lines: ["shared through L2", "50 MB"], grid: [8, 8], hl: [3, 4, 1, 1] },
  { title: "one 128 × 128 tile", lines: ["smem 228 KiB / SM", "regs 256 KiB / SM"], grid: [8, 16], hl: [2, 5, 1, 1] },
  { title: "16 × 8 fragment", lines: ["one tensor-core op", "in registers"], grid: [16, 8], hl: [-1, -1, 0, 0] },
];

function NestedTiles() {
  const pw = 132, gap = 34, x0 = 16, y0 = 20;
  return (
    <Svg w={660} h={262} label="Nested tiles: the whole C in HBM, a group of block tiles sharing L2, one block tile in shared memory and registers, and one tensor-core fragment">
      {NEST.map((p, i) => {
        const x = x0 + i * (pw + gap);
        const [rows, cols] = p.grid;
        const ph = pw;
        const fw = i === 3 ? pw / 2 : pw; // fragment is 16 tall × 8 wide
        const fx = i === 3 ? x + pw / 4 : x;
        const cw = fw / cols, ch = ph / rows;
        const [hr, hc] = p.hl;
        const next = i < 3 ? x + pw + gap : 0;
        const nfx = i === 2 ? next + pw / 4 : next, nfw = i === 2 ? pw / 2 : pw;
        return (
          <g key={p.title}>
            <rect x={r1(fx)} y={y0} width={r1(fw)} height={ph} fill={i === 3 ? palette.clay : palette.sunken} fillOpacity={i === 3 ? 0.35 : 1} stroke={i === 3 ? palette.clay : palette.line} strokeWidth={1.3} />
            {Array.from({ length: cols - 1 }).map((_, k) => <line key={`c${k}`} x1={r1(fx + (k + 1) * cw)} y1={y0} x2={r1(fx + (k + 1) * cw)} y2={y0 + ph} stroke={palette.line} strokeWidth={0.6} />)}
            {Array.from({ length: rows - 1 }).map((_, k) => <line key={`r${k}`} x1={r1(fx)} y1={r1(y0 + (k + 1) * ch)} x2={r1(fx + fw)} y2={r1(y0 + (k + 1) * ch)} stroke={palette.line} strokeWidth={0.6} />)}
            {hr >= 0 && (
              <>
                <rect x={r1(fx + hc * cw)} y={r1(y0 + hr * ch)} width={r1(cw)} height={r1(ch)} fill={palette.clay} fillOpacity={0.55} stroke={palette.clay} strokeWidth={1.6} />
                <line x1={r1(fx + (hc + 1) * cw)} y1={r1(y0 + hr * ch)} x2={r1(nfx)} y2={y0} stroke={palette.clay} strokeWidth={1} strokeDasharray="3 3" />
                <line x1={r1(fx + (hc + 1) * cw)} y1={r1(y0 + (hr + 1) * ch)} x2={r1(nfx)} y2={y0 + ph} stroke={palette.clay} strokeWidth={1} strokeDasharray="3 3" />
                {nfw && null}
              </>
            )}
            <Label x={r1(x + pw / 2)} y={y0 + ph + 22} size={12} tone="ink" bold>{p.title}</Label>
            <Label x={r1(x + pw / 2)} y={y0 + ph + 40} size={11}>{p.lines[0]}</Label>
            <Label x={r1(x + pw / 2)} y={y0 + ph + 56} size={11} tone="ochre" bold>{p.lines[1]}</Label>
          </g>
        );
      })}
      <Label x={330} y={252} size={11}>not to scale: each panel zooms into the clay square of the one before</Label>
    </Svg>
  );
}

function SpatialTemporal() {
  const xs = [180, 300, 420, 540];
  return (
    <Svg w={660} h={340} label="The same four iterations of a loop: run one after another on one PE over four cycles, or side by side on four PEs in one cycle with the A value broadcast">
      <Label x={20} y={22} anchor="start" size={13} tone="ink" bold>temporal: one PE, four cycles</Label>
      <Box x={24} y={48} w={80} h={50} label="PE" sub="holds A[m][k]" tone="clay" fill size={13} />
      <line x1={130} y1={112} x2={630} y2={112} stroke={palette.muted} strokeWidth={1.5} markerEnd="url(#arrow)" />
      <Label x={636} y={130} anchor="end" size={11}>time</Label>
      <Arrow x1={106} y1={73} x2={136} y2={73} />
      {xs.map((x, i) => (
        <g key={x}>
          <Box x={x - 46} y={50} w={92} h={44} label={`n = ${i}`} tone="line" size={12} />
          <line x1={x} y1={106} x2={x} y2={118} stroke={palette.muted} strokeWidth={1.5} />
          <Label x={x} y={134} size={11}>t = {i}</Label>
        </g>
      ))}
      <line x1={20} y1={156} x2={640} y2={156} stroke={palette.line} strokeDasharray="4 4" />
      <Label x={20} y={182} anchor="start" size={13} tone="ink" bold>spatial: four PEs, one cycle</Label>
      <Box x={24} y={220} w={80} h={40} label="A[m][k]" tone="blue" fill size={12} />
      <path d={`M104 240 H136 V214 H${xs[3]}`} fill="none" stroke={palette.blue} strokeWidth={1.8} />
      {xs.map((x, i) => (
        <g key={x}>
          <Arrow x1={x} y1={214} x2={x} y2={244} tone="blue" />
          <Box x={x - 46} y={246} w={92} h={50} label="PE" sub={`n = ${i}`} tone="clay" fill size={13} />
        </g>
      ))}
      <Label x={360} y={206} size={11} tone="blue">one read, broadcast to all four</Label>
      <Label x={360} y={322} size={11}>all at t = 0</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every chip in the last lesson had fast memory that is far too small for a big layer. Someone has to decide which piece goes in, and when. How much can
        that choice matter?
      </p>
      <p>
        Here is a puzzle. Two engineers write a matrix multiply for the same chip. Both do exactly the same 137 billion floating-point operations, in the same precision,
        and get bit-for-bit similar answers. One runs ten times faster than the other. Nothing about the arithmetic differs. What differs is the <em>order</em> in which the
        work is done and <em>which pieces of data sit close to the multipliers</em> while it happens.
      </p>
      <p>
        This chapter is about that order. You will learn to read a computation as a <strong>loop nest</strong>, see why reordering and splitting the loops (<strong>tiling</strong>)
        changes how much data moves, count the traffic of a schedule by hand, and see the same idea written in plain Python, in Triton and in a compiler called TVM. The name for a choice of order, split and placement is a
        <strong> mapping</strong>, and the rest of this lesson is about finding good ones.
      </p>

      <h2>The same math, many programs</h2>
      <p>
        Recall from <em>Matrix multiplication, the core operation</em> that each output <Tex>{"C[m][n]"}</Tex> is a dot product of row <Tex>{"m"}</Tex> of A with column <Tex>{"n"}</Tex> of B.
        Written as code, it is three loops:
      </p>

      <Figure title="Same 64 blocks, different walk" caption="Drag the step slider, then switch the order. Green blocks are done and the red one is being done now."><LoopWalk /></Figure>
      <Code title="the specification: what to compute">{`
for m in range(M):          # rows of C
    for n in range(N):      # columns of C
        for k in range(K):  # the dot product
            C[m][n] += A[m][k] * B[k][n]
`}</Code>
      <p>
        Because addition is (almost) order-independent, you may write these three loops in any of <Tex>{"3! = 6"}</Tex> orders and get the same <Tex>{"C"}</Tex>.
        The arithmetic is identical. But the <strong>access pattern</strong> is not. Look at what the innermost loop touches in two of the orders:
      </p>
      <DataTable
        head={["Loop order (outer → inner)", "Inner loop walks along", "Stays fixed in the inner loop", "Natural name"]}
        rows={[
          ["m, n, k", "a row of A and a column of B", "C[m][n] (one accumulator)", "output stationary"],
          ["m, k, n", "a row of B and a row of C", "A[m][k] (one input value)", "input stationary"],
          ["k, n, m", "a column of A and a column of C", "B[k][n] (one weight)", "weight stationary"],
        ]}
      />
      <p>
        You met these names in <em>Weight, output, input and row stationary</em>. Now you can see where they come from: <strong>the operand whose indices do not appear in the innermost loop stays put</strong>.
        A loop order <em>is</em> a dataflow.
      </p>
      <Figure title="Loop order decides what stays put" caption={<>Notice that the pinned value (clay) belongs to the one operand whose indices do not include the inner loop variable; the blue rows and columns are what the inner loop sweeps through.</>}>
        <LoopOrders />
      </Figure>

      <h2>A tiny example you can count by hand</h2>
      <p>
        To see why order and splitting matter, picture a toy chip with a big slow memory (call it DRAM) and a tiny fast <Term tip="A small on-chip memory, like a GPU's shared memory or an accelerator's scratchpad, managed by software.">buffer</Term> next
        to one multiplier. Every number the multiplier uses must first be copied into the buffer. We will count the copies, because each copy costs time and energy
        (recall from <em>Hardware cost of multipliers and MACs</em> that a DRAM read costs hundreds of times more energy than the multiply itself).
      </p>

      <Picture3D scene="tiling" title="Eat the cube one box at a time" caption="Drag through the eight boxes. The total work never changes. Only the order does." />
      <p>Take 4 × 4 matrices, so <Tex>{"M = N = K = 4"}</Tex> and there are 64 multiplies.</p>
      <h3>No tiling: a buffer that holds three numbers</h3>
      <p>
        In the <code>m, n, k</code> order with a buffer that only holds one A value, one B value and the running C sum, every one of the 64 multiplies needs a fresh A value and a fresh B value.
        That is 64 + 64 reads, plus 16 writes of finished C values: <strong>144 moves</strong> for 64 multiplies. Each value of A is fetched 4 times, once for every column of C that needs it.
      </p>
      <h3>2 × 2 tiles: a buffer that holds twelve numbers</h3>
      <p>
        Now cut each matrix into 2 × 2 blocks, called <strong>tiles</strong>. Treat each tile as a single &ldquo;super-number&rdquo;: the 4 × 4 multiply becomes a 2 × 2 multiply of tiles,
        and the same three loops run over tiles instead of numbers. The buffer now holds one tile of A, one of B and one of C (3 × 4 = 12 numbers).
      </p>
      <Code title="tiled: outer loops over tiles, inner loops inside a tile">{`
T = 2
for m0 in range(0, 4, T):                 # which C tile (row)
    for n0 in range(0, 4, T):             # which C tile (column)
        c = zeros(T, T)                   # C tile lives in the buffer
        for k0 in range(0, 4, T):         # walk along the shared dimension
            a = load(A[m0:m0+T, k0:k0+T]) # 4 numbers from DRAM
            b = load(B[k0:k0+T, n0:n0+T]) # 4 numbers from DRAM
            for m in range(T):            # 8 multiplies, all from the buffer
                for n in range(T):
                    for k in range(T):
                        c[m][n] += a[m][k] * b[k][n]
        store(C[m0:m0+T, n0:n0+T], c)     # 4 numbers to DRAM
`}</Code>
      <p>
        Count it. There are 2 × 2 C tiles, and each needs 2 steps along <Tex>{"k"}</Tex>, so 8 tile-steps. Each step loads 4 A numbers and 4 B numbers: 32 + 32 reads. Add 16 C writes: <strong>80 moves</strong>.
        Each A value is now fetched twice instead of four times, because once it is in the buffer it is used for two columns of C before it leaves.
      </p>
      <h3>Everything fits: a buffer that holds 48 numbers</h3>
      <p>
        If the buffer could hold all three matrices, each number would be read once and each result written once: 16 + 16 + 16 = <strong>48 moves</strong>, the minimum possible.
      </p>
      <Figure title="The multiplies never change, the traffic does" caption="Pick a plan. The 64 multiplies never change. Notice that traffic falls as the tile grows, and that the price is a bigger buffer.">
        <TinyCounter />
      </Figure>
      <DataTable
        head={["Plan", "Buffer size", "DRAM moves", "Multiplies per move"]}
        rows={[
          ["No tiling", "3 numbers", "144", "0.44"],
          ["2 × 2 tiles", "12 numbers", "80", "0.80"],
          ["Whole matrices", "48 numbers", "48", "1.33"],
        ]}
      />
      <Picture>
        <p>
          A tile is a <strong>chunk of the problem small enough to sit next to the multipliers</strong>. While it sits there, every number in it gets used many times.
          Bigger tiles mean more uses per trip, so fewer trips. The buffer size caps how big a tile can be. Almost every performance trick in this lesson is a version of
          &ldquo;pick the biggest tiles that still fit, and order the loops so the expensive operand moves least&rdquo;.
        </p>
      </Picture>

      <h2>The traffic formula</h2>
      <p>The count generalises. With the tile loops in the order shown (C tile resident, walk along k), each A tile is reloaded once per column of C tiles and each B tile once per row of C tiles:</p>
      <Tex block>{"\\text{elements moved} \\;=\\; \\underbrace{MK\\cdot\\tfrac{N}{T_n}}_{A} \\;+\\; \\underbrace{KN\\cdot\\tfrac{M}{T_m}}_{B} \\;+\\; \\underbrace{MN}_{C}"}</Tex>
      <p>
        Check it against our toy: <Tex>{"16\\cdot\\tfrac{4}{2} + 16\\cdot\\tfrac{4}{2} + 16 = 80"}</Tex>. For square problems and square tiles, the FLOPs are <Tex>{"2N^3"}</Tex> and the A and B traffic is
        about <Tex>{"2N^3/T"}</Tex> elements, so in BF16 (2 bytes per element):
      </p>
      <Tex block>{"\\text{arithmetic intensity} \\approx \\frac{2N^3}{2\\cdot 2N^3/T} = \\frac{T}{2}\\ \\text{FLOP per byte}"}</Tex>
      <p>
        That is a lovely result. The intensity of a tiled GEMM, which you met in <em>The roofline model</em>, does not depend on the matrix size at all. It depends only on the <strong>tile size</strong>.
        Notice that <Tex>{"T_k"}</Tex>, the tile length along the reduction, does not appear: it changes how big each load is, not how many times a number is loaded.
      </p>
      <Figure title="A wider tile reuses each strip more" caption={<>Notice that the A strip is shared by every column of the C tile, so making the tile twice as wide halves how often each A strip is loaded. Changing Tk only changes the size of each load, not how many there are.</>}>
        <TileReuse />
      </Figure>

      <h2>Scale it up: one SM of an H100</h2>
      <p>
        Now the real thing. An H100 SXM does about 989 TFLOP/s of dense BF16 and reads HBM at 3.35 TB/s, so its ridge is about 295 FLOP per byte.
        On a GPU, one thread block computes one C tile. Its A and B tiles sit in the SM&rsquo;s <strong>shared memory</strong> (up to about 228 KiB per SM on H100) and the C tile sits in
        <strong> registers</strong> as FP32 accumulators (256 KiB of registers per SM). This is the tiled GEMM from <em>Making a matrix multiply fast</em>, seen through the traffic formula.
      </p>
      <p>
        A common choice is a 128 × 128 C tile with <Tex>{"T_k = 64"}</Tex>. The A and B tiles take <Tex>{"2 \\times 128 \\times 64 \\times 2"}</Tex> bytes = 32 KiB, the accumulators{" "}
        <Tex>{"128\\times128\\times4"}</Tex> bytes = 64 KiB. Plug a 4096-cubed GEMM into the formula: A and B are each reloaded 32 times, about 1.07 GB each, so about 2.2 GB of traffic for
        137 GFLOP. That is about <strong>64 FLOP per byte</strong>, a long way below the ridge of 295.
      </p>
      <Figure title="How big must the tile be?" caption="Grow the output tile and watch the FLOP per byte rise as T/2. Then try to reach the ridge of 295: notice the tile you need overflows the SM's registers long before you get there.">
        <TileExplorer />
      </Figure>
      <p>
        So how do real GEMMs on H100 reach 70% or more of peak? Because there is a <em>second</em> level of tiling you have not counted yet. The 50 MB L2 cache sits between HBM and the SMs.
        If the thread blocks running at the same moment work on neighbouring C tiles, they share A and B tiles through L2, and the HBM traffic drops far below what one SM&rsquo;s tile suggests.
        Libraries order their blocks on purpose (Triton calls this &ldquo;grouped ordering&rdquo;, CUTLASS calls it &ldquo;swizzling&rdquo;) so that a group of blocks covers a square patch of C.
        That is tiling again, one level up.
      </p>
      <Callout kind="idea" title="The big idea">
        Every level of the memory hierarchy gets its own tile. The registers hold a tile of the shared-memory tile, shared memory holds a tile of what L2 holds, and L2 holds a tile of HBM.
        At each level, reuse is set by the tile size and the loop order, and capped by that level&rsquo;s capacity.
      </Callout>
      <Figure title="Tiles inside tiles" caption={<>Notice that each level holds a tile of the level above it, from the whole matrix in HBM down to one tensor-core fragment in registers, and that capacity shrinks at every step.</>}>
        <NestedTiles />
      </Figure>

      <h2>Spatial and temporal loops</h2>
      <p>
        So far every loop ran one step after another in time. These are <strong>temporal</strong> loops. But a chip has many multipliers, so some loops can instead be spread out in space:
        every iteration runs at the same moment on a different processing element (PE). These are <strong>spatial</strong> loops. You have already used one: on the H100, the loops over C tiles are spread across the SMs.
      </p>
      <p>
        On a 4 × 4 systolic array (recall <em>How a systolic array computes</em>), a mapping might make the inner <code>m</code> and <code>n</code> loops spatial, one PE per output, and keep{" "}
        <code>k</code> temporal, with values flowing in over 4 cycles. Written as a loop nest, a spatial loop is often marked <code>parallel_for</code>:
      </p>
      <Code title="a mapping for a 4×4 PE array: two spatial loops, one temporal">{`
for m0 in range(0, M, 4):              # temporal, DRAM -> buffer
  for n0 in range(0, N, 4):            # temporal
    for k in range(K):                 # temporal: one step per cycle
      parallel_for m in range(4):      # spatial: PE row
        parallel_for n in range(4):    # spatial: PE column
          C[m0+m][n0+n] += A[m0+m][k] * B[k][n0+n]
`}</Code>
      <p>
        Spatial loops have their own reuse: when 4 PEs in a row all need the same <code>A[m][k]</code>, the value can be read from the buffer once and broadcast, or passed from neighbour to neighbour.
        The choice of which loops go spatial decides which operand is shared across the array, and what fraction of PEs have work. A 4 × 4 array running a problem with <Tex>{"N = 2"}</Tex> leaves half the PEs idle,
        a waste called low <strong>utilisation</strong>.
      </p>
      <Figure title="Repeat it in time or spread it in space" caption={<>Notice that both versions run the same four iterations: one spends time, the other spends hardware, and the spatial version reads A[m][k] once and shares it with all four PEs.</>}>
        <SpatialTemporal />
      </Figure>

      <h2>How you write a tiling: Triton and TVM</h2>
      <p>
        Tiling is a mechanical program transformation. A loop <code>for m in range(M)</code> is <strong>split</strong> into an outer loop over tiles and an inner loop within a tile,
        and then the loops are <strong>reordered</strong> so all the tile loops sit outside all the intra-tile loops. The arithmetic is untouched. Different tools let you say this in different ways.
      </p>
      <h3>Triton: you write one tile, the grid supplies the outer loops</h3>
      <p>
        Remember Triton from <em>cuBLAS, cuDNN and CUTLASS</em>, the language for writing GPU kernels in Python (a later chapter covers it in depth). You write the body for one C tile. The outer <code>m0, n0</code> loops become the launch grid, one program per tile;
        the <code>k0</code> loop is written explicitly; the inner loops are hidden inside <code>tl.dot</code>, which the compiler lowers to tensor-core instructions.
      </p>
      <Code title="Triton: the body of one 128×128 tile (simplified)">{`
@triton.jit
def matmul(A, B, C, M, N, K, BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr):
    pid_m, pid_n = tl.program_id(0), tl.program_id(1)    # = the m0, n0 tile loops
    rm = pid_m * BM + tl.arange(0, BM)
    rn = pid_n * BN + tl.arange(0, BN)
    rk = tl.arange(0, BK)
    acc = tl.zeros((BM, BN), dtype=tl.float32)          # C tile in registers
    for k0 in range(0, K, BK):                          # the k0 tile loop
        a = tl.load(A + rm[:, None] * K + (k0 + rk)[None, :])
        b = tl.load(B + (k0 + rk)[:, None] * N + rn[None, :])
        acc += tl.dot(a, b)                             # the m, n, k intra-tile loops
    tl.store(C + rm[:, None] * N + rn[None, :], acc)

# launch: one program per C tile
grid = (M // 128, N // 128)
matmul[grid](A, B, C, M, N, K, BM=128, BN=128, BK=64)
`}</Code>
      <h3>TVM: write the math once, then a schedule</h3>
      <p>
        TVM is an open-source compiler for models, and the next lesson has more on it. It separates the two ideas of this chapter cleanly: a <strong>compute</strong> definition says <em>what</em>, and a <strong>schedule</strong> says <em>in which order and pieces</em>.
        You can change the schedule as much as you like without touching the math, which is exactly what an auto-tuner needs.
      </p>
      <Code title="TVM tensor expression: the same tiling as a schedule (classic te API)">{`
k = te.reduce_axis((0, K), name="k")
C = te.compute((M, N), lambda m, n: te.sum(A[m, k] * B[k, n], axis=k))

s = te.create_schedule(C.op)
m, n = s[C].op.axis
mo, mi = s[C].split(m, factor=128)      # m -> m0, m
no, ni = s[C].split(n, factor=128)      # n -> n0, n
ko, ki = s[C].split(k, factor=64)       # k -> k0, k
s[C].reorder(mo, no, ko, mi, ni, ki)    # tile loops outside, intra-tile inside
s[C].bind(mo, te.thread_axis("blockIdx.y"))   # spatial: spread over SMs
s[C].bind(no, te.thread_axis("blockIdx.x"))
`}</Code>
      <p>
        Newer TVM versions express the same schedule on its TensorIR with <code>sch.split</code>, <code>sch.reorder</code> and <code>sch.bind</code>; Halide, where this compute/schedule split
        was popularised, uses the same verbs. Here <code>bind</code> is what makes a loop spatial: it spreads the tile loops over the GPU&rsquo;s SMs.
        The vocabulary is the point: <strong>split, reorder, bind, and cache into a buffer</strong>.
      </p>

      <h2>Convolutions and attention are loop nests too</h2>
      <p>
        A matrix multiply has three loops. A 2-D convolution has seven: batch, output channels, input channels, output rows, output columns, filter rows and filter columns.
        That is why accelerator papers talk about a &ldquo;7-D&rdquo; loop nest and why mapping convolutions is harder than mapping GEMMs: more loops to order and more ways to split each one.
      </p>
      <Code title="a convolution layer as a loop nest">{`
for n in range(N):              # batch
  for k in range(K):            # output channels (filters)
    for c in range(C):          # input channels
      for p in range(P):        # output rows
        for q in range(Q):      # output columns
          for r in range(R):    # filter rows
            for s in range(S):  # filter columns
              Out[n][k][p][q] += In[n][c][p+r][q+s] * W[k][c][r][s]
`}</Code>
      <p>
        Transformers are mostly GEMMs (the projections and MLP), so the three-loop picture covers most of their FLOPs. Attention adds a chain of two GEMMs with a softmax between them,
        and <em>FlashAttention</em> is precisely a mapping decision: tile the query and key loops so the score matrix lives in SRAM and is never written to HBM.
        The math of attention did not change. The loop nest did.
      </p>

      <h2>How many mappings are there?</h2>
      <p>
        Count the choices for our 4096-cubed GEMM on a chip with three memory levels (DRAM, buffer, registers). Each of the three loop bounds, 4096 = <Tex>{"2^{12}"}</Tex>, must be split into
        three factors, one per level, whose product is 4096. Splitting twelve factors of 2 into three groups can be done in <Tex>{"\\binom{14}{2} = 91"}</Tex> ways per loop, so <Tex>{"91^3 \\approx 754{,}000"}</Tex> tilings.
        At each of the three levels the loops can also be ordered in <Tex>{"3! = 6"}</Tex> ways: <Tex>{"6^3 = 216"}</Tex>. Together that is about <strong>160 million</strong> mappings, before even deciding which loops are spatial.
        For a convolution, with seven loops of awkward sizes, the count easily passes billions.
      </p>
      <DataTable
        head={["Decision", "What it controls", "What goes wrong if chosen badly"]}
        rows={[
          ["Tile sizes per level", "How much of each tensor is held at each memory level", "Too small: reloads everything. Too big: does not fit, illegal"],
          ["Loop order per level", "Which tensor stays put (the dataflow)", "The most expensive tensor gets reloaded most"],
          ["Spatial vs temporal", "Which loops spread over PEs", "Idle PEs, low utilisation"],
          ["Placement / bypass", "Which levels each tensor passes through", "Wasted buffer space, extra energy per access"],
        ]}
      />
      <p>
        Most of those 160 million are illegal (their tiles do not fit) or plainly bad. But many thousands are legal and differ by large factors. Nobody can build or run them all, which raises the
        question of the next chapter: how do you predict, quickly and without hardware, how fast and how energy-hungry a mapping will be?
      </p>
      <Analogy title="Packing for a long trip with a small suitcase">
        <p>
          Imagine a month-long trip with a carry-on suitcase (the buffer) and a storage unit at home (DRAM) you can visit, but each visit costs a day.
          What you pack for each week (the tile) and in which order you plan the weeks (the loop order) decide how many trips home you need.
          Pack the things you use every day, and plan weeks that use the same clothes back to back. The trip, like the math, is the same; the number of trips home is the cost.
          The analogy breaks in one place: a real chip has several suitcases nested inside each other, one per memory level.
        </p>
      </Analogy>

      <Quiz
        q={<>You double the output tile of a large square GEMM from 128 × 128 to 256 × 256 and keep <Tex>{"T_k"}</Tex> the same. Roughly what happens to the HBM traffic for A and B?</>}
        choices={["It doubles, because each load is bigger", "It halves, because each A and B value is reused twice as many times before it is reloaded", "It stays the same, because the FLOPs are the same", "It drops by four, because the tile area quadrupled"]}
        answer={1}
        explain={<>Each A strip is reloaded once per column of C tiles, and there are now half as many columns of tiles (and likewise for B). Traffic falls by 2, and intensity rises from about 64 to 128 FLOP/byte. The tile area quadruples, but the traffic only depends on its width and height separately, as <Tex>{"1/T_m + 1/T_n"}</Tex>.</>}
      />
      <Quiz
        q={<>In the loop order <code>k, n, m</code> (k outermost, m innermost), which operand can stay in a register during the innermost loop?</>}
        choices={["A[m][k]", "B[k][n]", "C[m][n]", "None of them"]}
        answer={1}
        explain={<>The innermost loop varies only <code>m</code>. <code>B[k][n]</code> has no <code>m</code> in its indices, so it is the same value for the whole inner loop: a weight-stationary order. A and C change with every step.</>}
      />

      <Recap items={[
        <>A loop nest is a program for the chip: reordering loops never changes the result, but it changes which data stays close to the multipliers.</>,
        <>The operand whose indices are missing from the innermost loop stays put; that is where the stationary-dataflow names come from.</>,
        <>Tiling splits each loop into a tile loop and an intra-tile loop; a tiled GEMM moves about <Tex>{"MK\\,N/T_n + KN\\,M/T_m + MN"}</Tex> elements, so intensity grows as <Tex>{"T/2"}</Tex> in BF16.</>,
        <>Every memory level gets its own tile; on an H100, registers and shared memory hold the block tile and L2 gives a second level of reuse.</>,
        <>Loops can be temporal (in sequence) or spatial (across PEs); a mapping is the full choice of tiles, order, spatial loops and placement, and there are millions of them.</>,
      ]} />
      <p>Next: <em>Timeloop and Accelergy cost models</em>, which predict the latency and energy of a mapping by counting, without running it.</p>
    </>
  );
}
