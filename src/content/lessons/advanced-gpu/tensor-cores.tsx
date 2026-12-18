"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, MatrixGrid, DataTable, Code, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Operand reuse: register reads per multiply-add for different tile shapes.
 * ------------------------------------------------------------------------- */
const SHAPES = [
  { id: "fma", name: "Scalar FMA", m: 1, n: 1, k: 1, who: "one thread, one FMA" },
  { id: "volta", name: "4×4×4 (Volta core)", m: 4, n: 4, k: 4, who: "one Volta tensor core, one clock" },
  { id: "ampere", name: "16×8×16 (Ampere mma)", m: 16, n: 8, k: 16, who: "one warp, one mma.sync" },
  { id: "hopper", name: "64×256×16 (Hopper wgmma)", m: 64, n: 256, k: 16, who: "one warpgroup, one wgmma" },
] as const;

function OperandReuse() {
  const [id, setId] = useState<string>("ampere");
  const s = SHAPES.find((x) => x.id === id)!;
  const fmas = s.m * s.n * s.k;
  const reads = s.m * s.k + s.k * s.n + s.m * s.n;
  const perFma = reads / fmas;
  // Draw A (m×k), B (k×n), C (m×n) as rectangles, scaled to fit.
  const sc = Math.min(150 / (s.k + s.m), 330 / (s.k + s.n), 30);
  const aw = s.k * sc, ah = s.m * sc, bw = s.n * sc, bh = s.k * sc;
  const x0 = 40, y0 = 40;
  const ax = x0, ay = y0 + bh + 14, bx = x0 + aw + 14, by = y0, cx = bx, cy = ay;
  const grid = (x: number, y: number, rows: number, cols: number, tone: Tone) => (
    <g>
      <motion.rect initial={false} animate={{ x, y, width: Math.max(cols * sc, 3), height: Math.max(rows * sc, 3) }} rx={3}
        fill={palette[tone]} fillOpacity={0.22} stroke={palette[tone]} strokeWidth={1.5} />
      {rows * cols <= 300 && sc >= 6 && Array.from({ length: rows - 1 }).map((_, r) => (
        <line key={"r" + r} x1={x} x2={x + cols * sc} y1={y + (r + 1) * sc} y2={y + (r + 1) * sc} stroke={palette[tone]} strokeOpacity={0.35} />
      ))}
      {rows * cols <= 300 && sc >= 6 && Array.from({ length: cols - 1 }).map((_, c) => (
        <line key={"c" + c} y1={y} y2={y + rows * sc} x1={x + (c + 1) * sc} x2={x + (c + 1) * sc} stroke={palette[tone]} strokeOpacity={0.35} />
      ))}
    </g>
  );
  const rx = 440;
  const barMax = 3;
  return (
    <div>
      <Choice value={id} onChange={setId} options={SHAPES.map((x) => ({ value: x.id, label: x.name }))} />
      <Svg w={640} h={240} label="Operands A, B and C of one matrix operation, and how many register reads each multiply-add costs">
        {grid(ax, ay, s.m, s.k, "blue")}
        {grid(bx, by, s.k, s.n, "sage")}
        {grid(cx, cy, s.m, s.n, "clay")}
        <Label x={ax + aw / 2} y={ay - 5} size={11} tone="blue" bold>A {s.m}×{s.k}</Label>
        <Label x={bx + bw / 2} y={by - 6} size={11} tone="sage" bold>B {s.k}×{s.n}</Label>
        <Label x={cx + Math.max(bw, 60) / 2} y={cy + s.m * sc + 15} size={11} tone="clay" bold>C {s.m}×{s.n}</Label>
        <line x1={rx - 20} x2={rx - 20} y1={20} y2={220} stroke={palette.line} strokeOpacity={0.5} />
        <Label x={rx} y={34} anchor="start" size={12} tone="ink" bold>{s.who}</Label>
        <Label x={rx} y={60} anchor="start" size={12}>multiply-adds: <tspan fill={palette.ink} fontWeight={700}>{fmas.toLocaleString("en-US")}</tspan></Label>
        <Label x={rx} y={82} anchor="start" size={12}>operands read: <tspan fill={palette.ink} fontWeight={700}>{reads.toLocaleString("en-US")}</tspan></Label>
        <Label x={rx} y={116} anchor="start" size={12} tone="ink" bold>reads per multiply-add</Label>
        <rect x={rx} y={126} width={180} height={22} rx={5} fill={palette.sunken} />
        <motion.rect x={rx} y={126} height={22} rx={5} fill={palette.ochre} fillOpacity={0.7} initial={false} animate={{ width: Math.max(3, (perFma / barMax) * 180) }} />
        <Label x={rx + 6} y={142} anchor="start" size={12} tone="ink" bold>{perFma.toFixed(perFma < 0.1 ? 3 : 2)}</Label>
        <Label x={rx} y={176} anchor="start" size={12}>vs scalar FMA: <tspan fill={palette.sage} fontWeight={700}>{(3 / perFma).toFixed(0)}× fewer</tspan></Label>
        <Label x={rx} y={198} anchor="start" size={11}>each A value is used {s.n}×,</Label>
        <Label x={rx} y={214} anchor="start" size={11}>each B value {s.m}×</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Who holds what: the register fragments of mma.m16n8k16 across a warp.
 * ------------------------------------------------------------------------- */
function Fragments() {
  const [lane, setLane] = useState(5);
  const g = lane >> 2, t = lane % 4;
  const ownA = (r: number, c: number) => (r === g || r === g + 8) && (c === 2 * t || c === 2 * t + 1 || c === 2 * t + 8 || c === 2 * t + 9);
  const ownC = (r: number, c: number) => (r === g || r === g + 8) && (c === 2 * t || c === 2 * t + 1);
  const cell = 15;
  return (
    <div>
      <Svg w={640} h={300} label="The 16 by 16 A tile and 16 by 8 C tile of one mma instruction, with the cells held by one chosen thread highlighted">
        <MatrixGrid x={30} y={40} rows={16} cols={16} cell={cell} hl={(r, c) => (ownA(r, c) ? "blue" : undefined)} label="A fragment (16×16, FP16)" />
        <MatrixGrid x={330} y={40} rows={16} cols={8} cell={cell} hl={(r, c) => (ownC(r, c) ? "clay" : undefined)} label="C/D fragment (16×8, FP32)" />
        <Label x={285} y={164} size={18} tone="ink">→</Label>
        <Label x={480} y={60} anchor="start" size={12} tone="ink" bold>Thread (lane) {lane}</Label>
        <Label x={480} y={82} anchor="start" size={11}>group = lane ÷ 4 = {g}</Label>
        <Label x={480} y={100} anchor="start" size={11}>position in group = {t}</Label>
        <Label x={480} y={128} anchor="start" size={11} tone="blue">holds 8 values of A</Label>
        <Label x={480} y={146} anchor="start" size={11} tone="blue">(rows {g} and {g + 8})</Label>
        <Label x={480} y={172} anchor="start" size={11} tone="clay">holds 4 values of C</Label>
        <Label x={480} y={190} anchor="start" size={11} tone="clay">(cols {2 * t}–{2 * t + 1})</Label>
        <Label x={480} y={226} anchor="start" size={11}>32 lanes × 8 = 256 = 16×16 ✓</Label>
        <Label x={480} y={244} anchor="start" size={11}>32 lanes × 4 = 128 = 16×8 ✓</Label>
        <Label x={320} y={292} size={11}>B (16×8) is split the same way: 4 values per lane.</Label>
      </Svg>
      <div className="mt-3">
        <Slider label="Lane in the warp" value={lane} min={0} max={31} onChange={setLane} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The K loop: accumulate tile products into C.
 * ------------------------------------------------------------------------- */
function TileMma() {
  const K = 4;
  const steps = [
    { title: "Clear the accumulator", text: <>The output tile C lives in the warp&apos;s <strong>registers</strong>, in FP32. It starts at zero and never leaves the chip until the very end.</> },
    { title: "k = 1: C += A₁ · B₁", text: <>One <code>mma</code> multiplies the first 16-wide slice of A by the first 16-tall slice of B and adds the result into C. 2,048 multiply-adds, one instruction.</> },
    { title: "k = 2: slide along K", text: <>Next slice of A (one step right), next slice of B (one step down). Same C. The old A and B slices are no longer needed.</> },
    { title: "k = 3", text: <>Each step adds a partial product. Because C is FP32, thousands of small additions do not lose precision (more on that below).</> },
    { title: "k = 4: C is complete", text: <>After K / 16 steps the tile is finished, converted to BF16 if wanted, and written out once. A big GEMM is many of these loops running in parallel on every SM.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = s - 1;
      const hlA = (_r: number, c: number): Tone | undefined => (k >= 0 && c === k ? "blue" : k >= 0 && c < k ? "line" : undefined);
      const hlB = (r: number): Tone | undefined => (k >= 0 && r === k ? "sage" : k >= 0 && r < k ? "line" : undefined);
      const hlC = (): Tone | undefined => (s === 0 ? undefined : s === K ? "sage" : "clay");
      return (
        <Svg w={600} h={220} label="Matrix multiply-accumulate along K, one tile slice per tensor-core instruction">
          <MatrixGrid x={30} y={60} rows={4} cols={K} cell={32} hl={hlA} label="A (each column = 16 wide)" />
          <MatrixGrid x={230} y={30} rows={K} cols={4} cell={32} hl={(r) => hlB(r)} label="B" />
          <MatrixGrid x={430} y={60} rows={4} cols={4} cell={32} hl={hlC} label="C in registers (FP32)" />
          <Label x={196} y={130} size={20} tone="ink">×</Label>
          <Label x={398} y={130} size={20} tone="ink">→</Label>
          <Label x={300} y={208} size={12} tone="ink">{s === 0 ? "C = 0" : `${Math.min(s, K)} of ${K} slices accumulated · ${(Math.min(s, K) * 2048).toLocaleString("en-US")} multiply-adds so far`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Peak throughput by number format on H100 SXM.
 * ------------------------------------------------------------------------- */
const FORMATS = [
  { n: "FP64 (regular cores)", t: 34, bits: 64, tc: false },
  { n: "FP32 (regular cores)", t: 67, bits: 32, tc: false },
  { n: "TF32 (tensor)", t: 495, bits: 19, tc: true },
  { n: "BF16 / FP16 (tensor)", t: 989, bits: 16, tc: true },
  { n: "FP8 (tensor)", t: 1979, bits: 8, tc: true },
];

function Throughput() {
  const [i, setI] = useState(3);
  const max = 1979;
  const L = 170, BW = 380;
  return (
    <div>
      <Svg w={620} h={250} label="Peak dense throughput of an H100 SXM for each number format">
        {FORMATS.map((f, k) => (
          <g key={f.n} onClick={() => setI(k)} style={{ cursor: "pointer" }}>
            <Label x={L - 10} y={34 + k * 44} anchor="end" size={12} tone="ink" bold={k === i}>{f.n}</Label>
            <rect x={L} y={16 + k * 44} width={BW} height={28} rx={6} fill={palette.sunken} />
            <motion.rect x={L} y={16 + k * 44} height={28} rx={6} fill={f.tc ? palette.clay : palette.teal} initial={false}
              animate={{ width: Math.max(4, (f.t / max) * BW), fillOpacity: k === i ? 0.8 : 0.3 }} />
            <Label x={L + 8 + Math.max(4, (f.t / max) * BW)} y={35 + k * 44} anchor="start" size={12} tone="ink">{f.t.toLocaleString("en-US")}</Label>
          </g>
        ))}
        <Label x={L + BW} y={244} anchor="end" size={11}>TFLOP/s, dense (no sparsity)</Label>
      </Svg>
      <Stats items={[
        ["Format", FORMATS[i].n.split(" (")[0]],
        ["vs FP32 cores", `${(FORMATS[i].t / 67).toFixed(1)}×`],
        ["Bytes per value", `${FORMATS[i].bits === 19 ? "4 (stored)" : FORMATS[i].bits / 8}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Why the accumulator must be wide: FP16 vs FP32 running sums.
 * ------------------------------------------------------------------------- */
function toF16(x: number): number {
  if (x === 0) return 0;
  const a = Math.abs(x);
  const e = Math.floor(Math.log2(a));
  const ulp = Math.pow(2, Math.max(e, -14) - 10);
  return Math.sign(x) * Math.round(a / ulp) * ulp;
}
function makeTerms(n: number): number[] {
  let s = 12345;
  const r = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  return Array.from({ length: n }, () => toF16(r()) * toF16(r()));
}
const TERMS = makeTerms(16384);

function Accumulate() {
  const [lk, setLk] = useState(12);
  const K = 2 ** lk;
  let ex = 0, f32 = 0, f16 = 0;
  const pts: [number, number, number, number][] = [];
  const every = Math.max(1, Math.floor(K / 80));
  for (let i = 0; i < K; i++) {
    ex += TERMS[i];
    f32 = Math.fround(f32 + TERMS[i]);
    f16 = toF16(f16 + TERMS[i]);
    if ((i + 1) % every === 0 || i === K - 1) pts.push([i + 1, ex, f32, f16]);
  }
  const W = 620, H = 250, L = 60, R = 20, T = 16, B = 40;
  const X = (v: number) => (L + (v / K) * (W - L - R)).toFixed(1);
  const Y = (v: number) => (T + (1 - v / (ex * 1.08)) * (H - T - B)).toFixed(1);
  const path = (j: 1 | 2 | 3) => "M " + X(0) + " " + Y(0) + " " + pts.map((p) => `L ${X(p[0])} ${Y(p[j])}`).join(" ");
  const err16 = ((ex - f16) / ex) * 100, err32 = (Math.abs(ex - f32) / ex) * 100;
  return (
    <div>
      <Svg w={W} h={H} label="Running sum of many products, kept in FP16 versus FP32; the FP16 sum stalls and falls behind">
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke={palette.line} />
        <line x1={L} x2={L} y1={T} y2={H - B} stroke={palette.line} />
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={L} x2={W - R} y1={+Y(ex * f)} y2={+Y(ex * f)} stroke={palette.line} strokeOpacity={0.25} />
            <Label x={L - 6} y={+Y(ex * f) + 4} anchor="end" size={11}>{Math.round(ex * f)}</Label>
          </g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 12} size={12} bold>products added so far (out of {K.toLocaleString("en-US")})</Label>
        <path d={path(1)} fill="none" stroke={palette.ink} strokeWidth={2} strokeDasharray="5 4" />
        <path d={path(2)} fill="none" stroke={palette.sage} strokeWidth={2.5} />
        <path d={path(3)} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <rect x={L + 14} y={T + 6} width={12} height={4} fill={palette.sage} /><Label x={L + 32} y={T + 12} anchor="start" size={11}>FP32 accumulator (on top of the exact sum)</Label>
        <rect x={L + 14} y={T + 24} width={12} height={4} fill={palette.clay} /><Label x={L + 32} y={T + 30} anchor="start" size={11}>FP16 accumulator</Label>
      </Svg>
      <div className="mt-3">
        <Slider label="Dot-product length K" value={lk} min={6} max={14} onChange={setLk} format={() => K.toLocaleString("en-US")} />
      </div>
      <Stats items={[["Exact sum", ex.toFixed(1)], ["FP32 accumulator", `${f32.toFixed(1)} (${err32 < 0.01 ? "<0.01" : err32.toFixed(2)}% off)`], ["FP16 accumulator", `${f16.toFixed(1)} (${err16.toFixed(1)}% off)`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Small batches waste most of a tensor-core tile.
 * ------------------------------------------------------------------------- */
function SmallBatch() {
  const [lb, setLb] = useState(0);
  const b = 2 ** lb;
  const M = 64;
  const tiles = Math.ceil(b / M);
  const used = b / (tiles * M);
  const rowsInLast = b - (tiles - 1) * M;
  const ridge = 295;
  const shown = Math.min(tiles, 4);
  return (
    <div>
      <Svg w={620} h={220} label="A 64-row tensor-core tile with only as many rows filled as there are tokens in the batch">
        <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>wgmma tiles along M (64 rows each), one row per token in the batch</Label>
        {Array.from({ length: shown }).map((_, t) => {
          const filled = t < tiles - 1 ? M : rowsInLast;
          const x = 20 + t * 150;
          return (
            <g key={t}>
              <rect x={x} y={36} width={130} height={128} rx={6} fill={palette.sunken} stroke={palette.line} />
              <motion.rect x={x} y={36} width={130} rx={6} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ height: Math.max(2, (filled / M) * 128) }} />
              <Label x={x + 65} y={182} size={11}>tile {t + 1}: {filled} / 64 rows useful</Label>
            </g>
          );
        })}
        {tiles > shown && <Label x={610} y={104} anchor="end" size={12} tone="ink">+ {tiles - shown} more</Label>}
        <Label x={20} y={208} anchor="start" size={12} tone="ink">Arithmetic intensity of the weight matmul ≈ {b} FLOP/byte (BF16) · H100 ridge ≈ {ridge}</Label>
      </Svg>
      <div className="mt-3">
        <Slider label="Tokens in the batch" value={lb} min={0} max={9} onChange={setLb} format={() => String(b)} />
      </div>
      <Stats items={[["Useful tensor work", `${(used * 100).toFixed(used < 0.1 ? 1 : 0)}%`], ["Bound by", b < ridge ? "memory" : "compute"], ["Best case vs peak", `${Math.min(100, (b / ridge) * 100).toFixed(b < 30 ? 1 : 0)}%`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        An H100 has two kinds of arithmetic hardware. Its ordinary CUDA cores, the lanes you met in <em>SIMT, warps and SMs</em>, reach about
        67 TFLOP/s in FP32. Its <strong>tensor cores</strong> reach about 989 TFLOP/s in BF16, fifteen times more, on the same chip, at the same clock.
        Nearly every FLOP of a language model runs on them. This chapter opens them up: what a tensor core actually computes, why doing
        matrix math as one big instruction is so much cheaper than doing it as many small ones, how a warp feeds one, and why they compute
        in low precision but add up in high precision.
      </p>
      <p>
        By the end you will be able to read a tensor-core spec sheet, explain where the 15× comes from, and predict when those units sit idle,
        which, during decoding, is most of the time.
      </p>

      <h2>The tax on every instruction</h2>
      <p>
        Recall the fetch-decode-execute loop from <em>How a computer works</em>. To do one fused multiply-add (FMA, <Tex>{"c \\leftarrow a \\times b + c"}</Tex>)
        a GPU lane has to fetch and decode an instruction, schedule it, read three operands from the <strong>register file</strong>, run the
        multiplier and adder, and write the result back. Only the multiply and add are the work you wanted. The rest is overhead, and it is
        not small: the register file is an SRAM, and from <em>The cost of arithmetic</em> you know that reading SRAM costs several times more energy
        than an FP16 multiply (about 10 pJ for a 64-bit read from a small 8 KB array, against about 1.1 pJ for the multiply, in 45 nm numbers).
      </p>
      <p>
        So the trick is not a faster multiplier. It is to pay the overhead <em>once</em> for many multiply-adds. A matrix product is perfect for
        that, because every number in it is used many times. In <Tex>{"C = A \\times B"}</Tex> with an <Tex>{"m \\times k"}</Tex> A and a
        <Tex>{"k \\times n"}</Tex> B, each value of A meets all <Tex>{"n"}</Tex> columns of B. One instruction that takes whole tiles of A, B and C
        reads <Tex>{"mk + kn + mn"}</Tex> values and does <Tex>{"mnk"}</Tex> multiply-adds.
      </p>
      <Figure caption="Pick an instruction shape. Watch the ochre bar: operands read per multiply-add falls from 3 for a scalar FMA to 0.25 for Ampere's 16×8×16 and about 0.08 for Hopper's 64×256×16. That ratio, not a faster multiplier, is where the tensor core's advantage comes from.">
        <OperandReuse />
      </Figure>
      <Analogy title="Think of it like a square dance">
        <p>
          Line up 16 dancers facing 8 partners, and have every pair dance once: 128 dances, yet each person walked onto the floor only once.
          A scalar FMA is a dance where both people have to be called from the bar for every single turn. The walk from the bar is the
          register read; the dance is the multiply-add. A tensor core calls each dancer once and lets them dance with everyone opposite.
        </p>
      </Analogy>
      <p>
        Inside, a tensor core is a small fixed array of multipliers feeding adder trees, close to the systolic arrays you will meet in Part F.
        A Volta tensor core does a 4×4×4 product (64 FMAs) every clock; an Ampere one does 256 FP16 FMAs per clock; a Hopper one, 512.
        Each SM has four of them, one per scheduler quadrant.
      </p>

      <h2>One instruction, shared by a whole warp</h2>
      <p>
        A tensor core is not programmed by one thread. On Ampere, the instruction <code>mma.sync.m16n8k16</code> is issued by a whole
        <strong> warp</strong> (32 threads) together. It computes <Tex>{"D = A \\times B + C"}</Tex> with A of size 16×16, B 16×8 and C, D 16×8:
        2,048 multiply-adds. Where are the matrices? Spread across the 32 threads&apos; registers, in a fixed pattern called a
        <Term tip="The piece of a tile that one thread holds in its registers. The hardware defines exactly which elements each lane owns."> fragment</Term>.
        Each lane holds 8 FP16 values of A, 4 of B and 4 FP32 values of C.
      </p>
      <Figure caption="Drag the lane slider. Each thread owns two rows of A and two neighbouring columns of C. Notice that no single thread holds a whole row: the multiply only makes sense when all 32 lanes act together, which is why the instruction is warp-wide (the '.sync' in its name).">
        <Fragments />
      </Figure>
      <p>
        You rarely write <code>mma</code> by hand. CUDA&apos;s <code>wmma</code> API hides the fragment layout, and libraries like CUTLASS
        (from <em>cuBLAS, cuDNN and CUTLASS</em>) wrap the raw instructions. Here is the smallest complete use: one warp computing one 16×16 tile.
      </p>
      <Code title="one warp, one 16×16×16 tile on the tensor cores (CUDA wmma API)">{`
#include <mma.h>
using namespace nvcuda;

__global__ void tile_gemm(const half* A, const half* B, float* C, int K) {
  wmma::fragment<wmma::matrix_a, 16, 16, 16, half, wmma::row_major> a;
  wmma::fragment<wmma::matrix_b, 16, 16, 16, half, wmma::col_major> b;
  wmma::fragment<wmma::accumulator, 16, 16, 16, float> c; // FP32 regs
  wmma::fill_fragment(c, 0.0f);

  for (int k = 0; k < K; k += 16) {                // walk along K
    wmma::load_matrix_sync(a, A + k, K);           // 32 lanes load their pieces
    wmma::load_matrix_sync(b, B + k, K);
    wmma::mma_sync(c, a, b, c);                    // c += a*b (tensor cores)
  }
  wmma::store_matrix_sync(C, c, 16, wmma::mem_row_major);
}`}</Code>

      <h2>A big GEMM is a loop of small ones</h2>
      <p>
        That <code>for</code> loop over K is the heart of every tensor-core GEMM. In <em>Optimizing GEMM</em> you tiled a matrix multiply
        so that each block of threads loads a tile of A and B into shared memory and reuses it. Tensor cores add the innermost level of that
        hierarchy: each warp takes small slices of the shared-memory tiles into registers and hands them to an <code>mma</code>. The output tile
        stays in registers the whole time.
      </p>
      <Figure caption="Step through the K loop. Blue and green are the slices being multiplied now; red is the accumulator. Notice that C never moves: only A and B stream past it, which is what lets one tile of output soak up thousands of multiply-adds.">
        <TileMma />
      </Figure>
      <Picture>
        <p>
          Three nested tiles. A <strong>block</strong> tile (say 128×256) lives in shared memory. Each warp (or warpgroup) owns a slice of it and
          keeps its part of C in registers. Each <code>mma</code> chews through a 16-wide step of K. Data flows inward, HBM → shared memory →
          registers → tensor core, and every level reuses what it holds many times before asking for more.
        </p>
      </Picture>

      <h2>Four generations</h2>
      <p>
        Each NVIDIA generation has made the instruction bigger, so the overhead is shared by more math, and has moved more of the
        bookkeeping into hardware:
      </p>
      <DataTable
        head={["Generation", "Instruction", "Issued by", "Operands from", "Dense FP16 peak"]}
        rows={[
          ["Volta V100 (2017)", "mma m8n8k4 / wmma", "warp", "registers", "≈ 125 TFLOP/s"],
          ["Ampere A100 (2020)", "mma.sync m16n8k16", "warp (32 threads)", "registers", "312 TFLOP/s"],
          ["Hopper H100 (2022)", "wgmma m64nNk16, N ≤ 256", "warpgroup (4 warps, 128 threads), asynchronous", "A: registers or shared memory; B: shared memory", "≈ 989 TFLOP/s"],
          ["Blackwell B200 (2024)", "tcgen05.mma", "a single thread, asynchronous", "shared memory; accumulator in a new on-SM tensor memory", "≈ 2,250 TFLOP/s"],
        ]}
      />
      <p>
        Two changes in that table matter for the next two chapters. From Hopper on, the instruction is <strong>asynchronous</strong>: the warpgroup
        issues it and carries on, then waits for it later. And it reads B (and often A) <strong>straight from shared memory</strong>, so the
        threads no longer have to copy operands into registers first. Blackwell goes further: one thread launches the multiply and the 128×N FP32
        accumulator sits in a dedicated 256 KB <Term tip="Blackwell's per-SM 'tensor memory': 128 lanes × 512 columns of 32-bit cells, used for MMA accumulators instead of registers.">tensor memory</Term>,
        freeing the registers entirely.
      </p>
      <Figure caption="Dense FP16/BF16 tensor peak per flagship data-centre GPU, from NVIDIA datasheets. About 18× in seven years, far faster than memory bandwidth grew (0.9 → 8 TB/s, about 9×).">
        <Bars format={(v) => `${v.toLocaleString("en-US")} TFLOP/s`} items={[
          { label: "V100 SXM2 (2017)", value: 125, tone: "teal", note: "80 SMs × 8 tensor cores" },
          { label: "A100 SXM (2020)", value: 312, tone: "blue", note: "108 SMs × 4 tensor cores" },
          { label: "H100 SXM (2022)", value: 989, tone: "clay", note: "132 SMs × 4 tensor cores" },
          { label: "B200 (2024)", value: 2250, tone: "plum", note: "also runs FP4 at ≈ 9,000 TFLOP/s" },
        ]} />
      </Figure>

      <h2>Small inputs, wide accumulator</h2>
      <p>
        A multiplier&apos;s area and energy grow roughly with the square of the mantissa width (recall <em>The cost of arithmetic</em>). Halve the
        input bits and you can fit about twice as many multipliers, and move half the bytes. So tensor cores take <strong>low-precision inputs</strong>.
        On an H100 each halving of the input width doubles the peak:
      </p>
      <Figure caption="Click a bar. Teal bars are the regular cores, red bars the tensor cores. FP8 runs at twice BF16 and about 30× FP32 on the regular cores. TF32 is FP32-range with a 10-bit mantissa: it keeps FP32 storage but lets old FP32 code use the tensor cores.">
        <Throughput />
      </Figure>
      <DataTable
        head={["Format", "Sign / exponent / mantissa bits", "Largest value", "Typical use"]}
        rows={[
          ["FP32", "1 / 8 / 23", "≈ 3.4 × 10³⁸", "accumulators, softmax statistics"],
          ["TF32", "1 / 8 / 10", "≈ 3.4 × 10³⁸", "tensor-core input for FP32 code"],
          ["BF16", "1 / 8 / 7", "≈ 3.4 × 10³⁸", "default for weights and activations"],
          ["FP16", "1 / 5 / 10", "65,504", "more precision, much less range"],
          ["FP8 E4M3", "1 / 4 / 3", "448", "inference weights and activations, with scale factors"],
          ["FP8 E5M2", "1 / 5 / 2", "57,344", "gradients (more range, less precision)"],
        ]}
      />
      <p>
        The output is a different story. A dot product in a Llama 3 70B MLP adds up <Tex>{"K = 8{,}192"}</Tex> or even 28,672 products. If the running
        sum were kept in FP16, it would hit a wall: once the sum reaches 256, the gap between neighbouring FP16 numbers is 0.25, so any product
        smaller than 0.125 rounds away to nothing. The sum stalls. That is why tensor cores <strong>accumulate in FP32</strong> (for FP8 inputs,
        Hopper keeps somewhat fewer bits internally, which is why FP8 kernels such as DeepSeek-V3&apos;s periodically move partial sums into
        full FP32 registers).
      </p>
      <Figure caption="Drag K. The products are pseudo-random values between 0 and 1, rounded to FP16 (illustrative data). The FP32 accumulator (green) tracks the exact sum (dashed) to well under 0.1%. The FP16 accumulator (red) falls behind more and more as the sum grows and small products start rounding away.">
        <Accumulate />
      </Figure>
      <Callout>
        A tensor core is a <strong>mixed-precision</strong> machine: narrow numbers in, wide numbers out. Narrow inputs buy throughput and bandwidth;
        the wide accumulator keeps a long sum honest. When people say a model &ldquo;runs in FP8&rdquo; they mean the inputs; the adding-up still happens in
        about FP32.
      </Callout>
      <Quiz
        q="An H100 runs FP8 at about twice the BF16 rate. A decode step for one user is memory-bound. Roughly how much faster does it get if you switch the weights from BF16 to FP8?"
        choices={["About 4×: twice the FLOP/s and half the bytes", "About 2×, because the bytes to read halve", "No change, because decode does not use tensor cores", "About 30×, the FP8 vs FP32 ratio"]}
        answer={1}
        explain="When memory-bound, time ≈ bytes ÷ bandwidth. FP8 halves the weight bytes, so the step gets about 2× faster. The doubled FP8 FLOP/s is irrelevant: the tensor cores were already mostly idle, waiting for data."
      />

      <h2>What this means for inference</h2>
      <p>
        Tensor cores raise the compute ceiling of the roofline, so they also raise the <strong>ridge</strong>: an H100 needs about 295 FLOPs per byte
        to keep them busy in BF16, and about 590 in FP8. Prefill, with thousands of tokens per weight matrix, clears that easily. Decode does not.
        Recall from <em>Why decode is memory-bound</em> that a batch of <Tex>{"b"}</Tex> tokens gives the weight matmuls an intensity of about
        <Tex>{"b"}</Tex> FLOP per byte.
      </p>
      <p>
        There is a second, smaller effect. A Hopper <code>wgmma</code> always computes 64 rows. If your batch has 4 tokens, 60 of those rows are padding.
        (Kernels often swap the operands so the batch lands on the N side, where the minimum is 8, but the waste is still large.) At small batch this
        hardly matters, because the units would be waiting for memory anyway. It is one more reason why serving systems work so hard to batch
        many users together, the subject of Part E.
      </p>
      <Figure caption="Drag the batch. At 1 token, 1/64 of each tile does useful work, and the matmul can reach at most about 0.3% of peak because it is memory-bound. Only around 256+ tokens per weight matrix do the tensor cores start to earn their keep.">
        <SmallBatch />
      </Figure>
      <Callout kind="warn" title="Peak is a promise, not a measurement">
        Datasheet peaks assume perfectly fed units at boost clock. Large, well-shaped BF16 GEMMs typically reach roughly 60–80% of them, and
        heavy kernels may also lower the clock to stay inside the power limit. FlashAttention-3, among the best-tuned kernels on Hopper,
        reports up to about 740 TFLOP/s, 75% of peak. Shapes that are small or not multiples of the tile size do much worse.
      </Callout>
      <Quiz
        q="Why does a Hopper wgmma read its B operand directly from shared memory instead of from registers?"
        choices={[
          "Shared memory is faster than registers",
          "B is huge for a 64×256×16 instruction, and staging it through 128 threads' registers would cost register space and copy instructions",
          "Registers cannot hold FP16 values",
          "It is required for FP32 accumulation",
        ]}
        answer={1}
        explain="Registers are faster, but they are scarce and filling them costs instructions. A 16×256 B slice is 4,096 values; letting the tensor core fetch it from shared memory itself saves both the registers and the copy work, which leaves the registers for the large FP32 accumulator."
      />

      <Recap items={[
        <>A tensor core executes a whole tile product <Tex>{"D = A \\times B + C"}</Tex> per instruction, so the fixed cost of fetching, decoding and reading registers is shared by hundreds or thousands of multiply-adds.</>,
        <>The win is <strong>operand reuse</strong>: about <Tex>{"1/m + 1/n + 1/k"}</Tex> operand reads per multiply-add instead of 3.</>,
        <>The instruction is collective: a warp on Ampere (<code>mma.sync m16n8k16</code>), a 128-thread warpgroup on Hopper (<code>wgmma</code>, asynchronous, reading shared memory), a single thread on Blackwell.</>,
        <>Inputs are narrow (BF16, FP8, FP4) for throughput; the accumulator is wide (about FP32) so long sums do not stall.</>,
        <>Tensor cores raise the ridge to about 295 FLOP/byte (BF16, H100). Decode at small batch cannot reach it, so the units mostly wait for memory.</>,
      ]} />
      <p>
        Next, in <em>HBM controllers and async copy</em>, we look at the other side of the roofline: how the bytes get from HBM to those hungry tensor cores without anyone waiting.
      </p>
    </>
  );
}
