"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* H100 SXM, dense, from the NVIDIA datasheet. */
const H100 = { fp32: 67e12, bf16: 989e12, bw: 3.35e12 };

/* ----------------------------------------------------------------------------
 * 1. The naive kernel: one thread, one output, a whole row and column.
 * ------------------------------------------------------------------------- */
function NaiveCell() {
  const [sel, setSel] = useState<[number, number]>([2, 5]);
  const [r, c] = sel;
  const cell = 24, n = 8;
  const N = 4096;
  const traffic = 2 * N ** 3 * 4; // every FMA loads two floats from DRAM, no reuse
  return (
    <div>
      <Svg w={640} h={256} label="Naive matrix multiply: the thread for one output cell of C reads a full row of A and a full column of B">
        <MatrixGrid x={20} y={40} rows={n} cols={n} cell={cell} label="A (row i)" hl={(rr) => (rr === r ? "blue" : undefined)} />
        <Label x={232} y={140} size={20} tone="ink">×</Label>
        <MatrixGrid x={250} y={40} rows={n} cols={n} cell={cell} label="B (column j)" hl={(_, cc) => (cc === c ? "plum" : undefined)} />
        <Label x={462} y={140} size={20} tone="ink">=</Label>
        <g>
          {Array.from({ length: n * n }).map((_, k) => {
            const rr = Math.floor(k / n), cc = k % n, me = rr === r && cc === c;
            return (
              <motion.rect key={k} x={430 + 50 + cc * cell} y={40 + rr * cell} width={cell - 2} height={cell - 2} rx={4} style={{ cursor: "pointer" }}
                onClick={() => setSel([rr, cc])} initial={false}
                animate={{ fill: me ? palette.clay : palette.sunken, fillOpacity: me ? 0.7 : 1 }} stroke={palette.line} strokeWidth={0.8} />
            );
          })}
          <Label x={480 + (n * cell) / 2} y={32} size={12} tone="ink" bold>C (click a cell)</Label>
        </g>
        <Label x={320} y={246} size={12} tone="ink">thread ({r}, {c}): C[{r}][{c}] = Σₖ A[{r}][k] · B[k][{c}] → 2 loads for every multiply-add</Label>
      </Svg>
      <Stats items={[
        ["Loads per thread (K = 4096)", "8,192 floats"],
        ["DRAM traffic if nothing is reused", fmt(traffic, "B")],
        ["Time to move that at 3.35 TB/s", `${((traffic / H100.bw) * 1e3).toFixed(0)} ms`],
        ["Time for the math at 67 TFLOP/s", `${((2 * N ** 3 / H100.fp32) * 1e3).toFixed(1)} ms`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Same naive kernel, two mappings of threadIdx.x.
 * ------------------------------------------------------------------------- */
function NaiveCoalesce() {
  const [mode, setMode] = useState<"row" | "col">("row");
  const bug = mode === "row";
  const k = 3, cell = 22, n = 8;
  const lanes = (rr: number, cc: number, which: "A" | "B"): Tone | undefined => {
    if (which === "A") return cc === k && (bug ? true : rr === 2) ? "blue" : undefined;
    return rr === k && (bug ? cc === 5 : true) ? "plum" : undefined;
  };
  const sectorsA = bug ? 32 : 1, sectorsB = bug ? 1 : 4;
  return (
    <div>
      <Choice label="threadIdx.x selects the" value={mode} onChange={setMode}
        options={[{ value: "row", label: "row of C (the bug)" }, { value: "col", label: "column of C (the fix)" }]} />
      <Svg w={640} h={250} label="What one warp reads from A and B at one step of the k loop, for two mappings of threads to outputs">
        <MatrixGrid x={30} y={44} rows={n} cols={n} cell={cell} label="A" hl={(rr, cc) => lanes(rr, cc, "A")} />
        <MatrixGrid x={260} y={44} rows={n} cols={n} cell={cell} label="B" hl={(rr, cc) => lanes(rr, cc, "B")} />
        <MatrixGrid x={470} y={44} rows={n} cols={n} cell={cell} label="C: the warp's outputs" hl={(rr, cc) => (bug ? cc === 5 : rr === 2) ? "clay" : undefined} />
        <Label x={118} y={240} size={11} tone="blue" bold>{bug ? "column: 32 lanes, 32 rows apart" : "one value, broadcast to all lanes"}</Label>
        <Label x={348} y={240} size={11} tone="plum" bold>{bug ? "one value, broadcast" : "a row: 32 neighbours, coalesced"}</Label>
        <Label x={558} y={240} size={11}>(8 of the warp&apos;s 32 lanes drawn)</Label>
      </Svg>
      <Stats items={[["Sectors per load, A", String(sectorsA)], ["Sectors per load, B", String(sectorsB)], ["Measured (FP32, Ampere)", bug ? "309 GFLOP/s" : "1,987 GFLOP/s"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Shared-memory tiling, step by step.
 * ------------------------------------------------------------------------- */
function TileWalk() {
  const T = 2, cell = 22;
  const seq = [[0, 0, 0], [0, 0, 0], [0, 0, 1], [0, 0, 3], [1, 2, 0]];
  const steps = [
    { title: "One block owns one tile of C", text: <>The block for C tile (0, 0) has one thread per output in that tile. To finish it, it needs the matching <em>strip</em> of rows of A and strip of columns of B.</> },
    { title: "Load a tile of A and a tile of B into shared memory", text: <>All threads cooperate: each copies one element of the A tile and one of the B tile from global memory into <code>__shared__</code> arrays, then <code>__syncthreads()</code>.</> },
    { title: "Multiply out of shared memory, slide along K", text: <>Each thread adds the products for its output, reading only shared memory. Every loaded value is used by T threads. Barrier, then the next pair of tiles replaces the old one.</> },
    { title: "Last step: write C once", text: <>After K / T steps the running sums are complete and each thread writes its one result to global memory. A and B were each read once per tile, not once per output.</> },
    { title: "Many blocks at once", text: <>Other blocks work on other C tiles in parallel on other SMs. Blocks in the same row of C reread the same A strip; the 50 MB L2 cache catches much of that.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const [m, nn, k] = seq[s];
      const showA = s > 0;
      const hlA = (r: number, c: number): Tone | undefined => (Math.floor(r / T) === m ? (showA && Math.floor(c / T) === k ? "blue" : s === 0 ? "blue" : undefined) : undefined);
      const hlB = (r: number, c: number): Tone | undefined => (Math.floor(c / T) === nn ? (showA && Math.floor(r / T) === k ? "plum" : s === 0 ? "plum" : undefined) : undefined);
      const hlC = (r: number, c: number): Tone | undefined => {
        if (s === 4 && Math.floor(r / T) === 0 && Math.floor(c / T) === 0) return "sage";
        return Math.floor(r / T) === m && Math.floor(c / T) === nn ? (s === 3 ? "sage" : "clay") : undefined;
      };
      return (
        <Svg w={640} h={262} label="Tiled matrix multiply: one tile of A and one tile of B combine into a tile of C">
          <MatrixGrid x={20} y={40} rows={8} cols={8} cell={cell} hl={hlA} label="A (M × K)" />
          <Label x={212} y={130} size={20} tone="ink">×</Label>
          <MatrixGrid x={232} y={40} rows={8} cols={8} cell={cell} hl={hlB} label="B (K × N)" />
          <Label x={424} y={130} size={20} tone="ink">=</Label>
          <MatrixGrid x={444} y={40} rows={8} cols={8} cell={cell} hl={hlC} label="C (M × N)" />
          <Label x={320} y={240} size={12} tone="ink">
            {s === 0 ? "needed: the whole strip" : s === 4 ? "block for C tile (1, 2) starts its own k loop" : `k-step ${k + 1} of 4 · tiles in shared memory: 2 × (2 × 2)`}
          </Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Tile size → arithmetic intensity vs the ridge.
 * ------------------------------------------------------------------------- */
function TileIntensity() {
  const [e, setE] = useState(5);
  const [prec, setPrec] = useState<"fp32" | "bf16">("fp32");
  const T = 2 ** e, BK = 32;
  const bytes = prec === "fp32" ? 4 : 2;
  const ai = T / bytes; // FLOP per byte from global memory
  const peak = prec === "fp32" ? H100.fp32 : H100.bf16;
  const ridge = peak / H100.bw;
  const att = Math.min(peak, ai * H100.bw);
  const smem = 2 * T * BK * bytes;
  const X = (v: number) => +(40 + ((Math.log10(v) - Math.log10(0.1)) / (Math.log10(1000) - Math.log10(0.1))) * 560).toFixed(1);
  return (
    <div>
      <Choice label="Number format" value={prec} onChange={setPrec} options={[{ value: "fp32", label: "FP32 on CUDA cores" }, { value: "bf16", label: "BF16 on Tensor Cores" }]} />
      <Svg w={640} h={130} label="A log scale of arithmetic intensity with the chip's ridge point and the kernel's intensity marked">
        <line x1={40} x2={600} y1={60} y2={60} stroke={palette.line} strokeWidth={2} />
        {[0.1, 1, 10, 100, 1000].map((v) => (
          <g key={v}><line x1={X(v)} x2={X(v)} y1={54} y2={66} stroke={palette.line} /><Label x={X(v)} y={84} size={11}>{v}</Label></g>
        ))}
        <rect x={40} y={50} width={X(ridge) - 40} height={20} fill={palette.ochre} fillOpacity={0.15} />
        <line x1={X(ridge)} x2={X(ridge)} y1={36} y2={72} stroke={palette.plum} strokeWidth={2} strokeDasharray="4 3" />
        <Label x={X(ridge)} y={30} size={11} tone="plum" bold>ridge ≈ {ridge.toFixed(0)}</Label>
        <Label x={50} y={44} anchor="start" size={11} tone="ochre">memory-bound</Label>
        <motion.circle cy={60} r={9} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(ai) }} />
        <motion.text y={110} fontSize={12} fontWeight={600} fill={palette.clay} textAnchor="middle" initial={false} animate={{ x: Math.min(560, Math.max(90, X(ai))) }}>
          tile {T}×{T}: {ai < 1 ? ai.toFixed(2) : ai.toFixed(0)} FLOP/byte
        </motion.text>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Tile size T" value={e} min={0} max={8} onChange={setE} format={() => `${T} × ${T}`} />
      </div>
      <Stats items={[["Global reads cut by", `${T}×`], ["Intensity", `${ai < 1 ? ai.toFixed(2) : ai.toFixed(0)} FLOP/B`], ["Best possible", fmt(att, "FLOP/s")], ["Shared mem (BK = 32)", fmt(smem, "B")]]} />
      <p className="mt-2 text-center text-xs text-muted">H100 SXM: 67 TFLOP/s FP32, 989 TFLOP/s dense BF16, 3.35 TB/s. Intensity counts global-memory bytes only, with perfect reuse inside a tile.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Register tiling: each thread computes TM × TN outputs as an outer product.
 * ------------------------------------------------------------------------- */
function RegisterTile() {
  const [tm, setTm] = useState(4);
  const [tn, setTn] = useState(4);
  const cell = 24;
  const loads = tm + tn, fmas = tm * tn;
  const regs = tm * tn + tm + tn;
  return (
    <div>
      <Svg w={640} h={268} label="One thread loads a column slice of A and a row slice of B from shared memory into registers and multiplies every pair into a grid of accumulators">
        <Label x={60} y={22} size={12} tone="ink" bold>a: {tm} values of A</Label>
        {Array.from({ length: tm }).map((_, i) => (
          <motion.rect key={"a" + i} x={48} y={60 + i * cell} width={cell - 2} height={cell - 2} rx={4} fill={palette.blue} fillOpacity={0.5} stroke={palette.blue}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        ))}
        <Label x={250} y={22} size={12} tone="ink" bold>b: {tn} values of B</Label>
        {Array.from({ length: tn }).map((_, j) => (
          <motion.rect key={"b" + j} x={150 + j * cell} y={30} width={cell - 2} height={cell - 2} rx={4} fill={palette.plum} fillOpacity={0.5} stroke={palette.plum}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        ))}
        {Array.from({ length: tm * tn }).map((_, k) => {
          const i = Math.floor(k / tn), j = k % tn;
          return (
            <motion.rect key={`c${i}-${j}`} x={150 + j * cell} y={60 + i * cell} width={cell - 2} height={cell - 2} rx={4} fill={palette.clay} stroke={palette.clay}
              initial={{ fillOpacity: 0 }} animate={{ fillOpacity: 0.45 }} transition={{ delay: k * 0.01 }} />
          );
        })}
        <Label x={150 + (tn * cell) / 2} y={60 + tm * cell + 18} size={11}>{tm * tn} accumulators</Label>
        <rect x={400} y={40} width={226} height={190} rx={12} fill={palette.sunken} stroke={palette.line} />
        <Label x={513} y={62} size={12} tone="ink" bold>per step of k, one thread:</Label>
        <Label x={416} y={90} anchor="start" size={12}>reads from shared memory</Label>
        <Label x={610} y={90} anchor="end" size={13} tone="blue" bold>{loads}</Label>
        <Label x={416} y={116} anchor="start" size={12}>does multiply-adds</Label>
        <Label x={610} y={116} anchor="end" size={13} tone="clay" bold>{fmas}</Label>
        <Label x={416} y={142} anchor="start" size={12}>FMAs per shared load</Label>
        <Label x={610} y={142} anchor="end" size={13} tone="sage" bold>{(fmas / loads).toFixed(2)}</Label>
        <Label x={416} y={168} anchor="start" size={12}>registers for the tile</Label>
        <Label x={610} y={168} anchor="end" size={13} tone="plum" bold>≈ {regs}</Label>
        <Label x={513} y={210} size={11}>(limit: 255 per thread)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Rows per thread TM" value={tm} min={1} max={8} onChange={setTm} />
        <Slider label="Cols per thread TN" value={tn} min={1} max={8} onChange={setTn} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The ladder of kernels (Simon Boehm's SGEMM worklog).
 * ------------------------------------------------------------------------- */
function Ladder() {
  const rows: [string, number, Tone][] = [
    ["1. Naive", 309, "ochre"],
    ["2. Coalesced global loads", 1987, "ochre"],
    ["3. Shared-memory tiles", 2980, "blue"],
    ["4. 1D register tiling (8 outputs/thread)", 8475, "blue"],
    ["5. 2D register tiling (8 × 8 outputs/thread)", 15972, "sage"],
    ["6. Vectorized 128-bit loads", 18237, "sage"],
    ["9. Autotuned tile sizes", 19721, "sage"],
    ["10. Warp tiling", 21779, "sage"],
    ["cuBLAS", 23250, "clay"],
  ];
  return (
    <Bars max={23250} format={(v) => `${(v / 1000).toFixed(1)} TFLOP/s · ${((v / 23250) * 100).toFixed(1)}%`}
      items={rows.map(([label, value, tone]) => ({ label, value, tone }))} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Double buffering: overlap the next load with this compute.
 * ------------------------------------------------------------------------- */
function Pipeline() {
  const [mode, setMode] = useState<"one" | "two">("one");
  const [ratio, setRatio] = useState(80);
  const C = 10, Ld = (C * ratio) / 100, n = 5;
  type Seg = { x: number; w: number; i: number };
  const loads: Seg[] = [], comps: Seg[] = [];
  if (mode === "one") {
    let t = 0;
    for (let i = 0; i < n; i++) { loads.push({ x: t, w: Ld, i }); t += Ld; comps.push({ x: t, w: C, i }); t += C; }
  } else {
    let tl = 0, tc = 0;
    for (let i = 0; i < n; i++) {
      const ls = Math.max(tl, i >= 2 ? comps[i - 2].x + comps[i - 2].w : 0); // 2 buffers
      loads.push({ x: ls, w: Ld, i }); tl = ls + Ld;
      const cs = Math.max(tc, tl); comps.push({ x: cs, w: C, i }); tc = cs + C;
    }
  }
  const end = Math.max(...comps.map((c) => c.x + c.w));
  const worst = n * (C + 20);
  const sc = 520 / worst;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "one", label: "One buffer: load, then compute" }, { value: "two", label: "Two buffers: load k+1 while computing k" }]} />
      <Svg w={640} h={150} label="Timeline of tile loads and tile computations; with two buffers they overlap">
        <Label x={96} y={46} anchor="end" size={12} tone="ink" bold>copy unit</Label>
        <Label x={96} y={96} anchor="end" size={12} tone="ink" bold>math units</Label>
        {loads.map((l) => (
          <g key={"l" + l.i}>
            <motion.rect y={30} height={26} rx={4} fill={palette.ochre} fillOpacity={0.55} initial={false} animate={{ x: 104 + l.x * sc, width: Math.max(2, l.w * sc - 2) }} />
            <motion.text y={47} fontSize={11} textAnchor="middle" fill={palette.ink} initial={false} animate={{ x: 104 + (l.x + l.w / 2) * sc }}>{l.w * sc > 22 ? `k${l.i}` : ""}</motion.text>
          </g>
        ))}
        {comps.map((c) => (
          <g key={"c" + c.i}>
            <motion.rect y={80} height={26} rx={4} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ x: 104 + c.x * sc, width: c.w * sc - 2 }} />
            <motion.text y={97} fontSize={11} textAnchor="middle" fill={palette.ink} initial={false} animate={{ x: 104 + (c.x + c.w / 2) * sc }}>k{c.i}</motion.text>
          </g>
        ))}
        <motion.line y1={20} y2={118} stroke={palette.ink} strokeDasharray="4 3" initial={false} animate={{ x1: 104 + end * sc, x2: 104 + end * sc }} />
        <Label x={104} y={140} anchor="start" size={11}>five k-steps · math units busy {Math.round(((n * C) / end) * 100)}% of the time</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Load time vs math" value={ratio} min={20} max={200} step={10} onChange={setRatio} format={(v) => `${v}%`} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 8. One instruction, how much work? FMA vs mma.sync vs wgmma.
 * ------------------------------------------------------------------------- */
const INSTR = [
  { value: "ffma", label: "FFMA (CUDA cores)", per: 32, who: "one warp", count: 2048 },
  { value: "mma", label: "mma.sync m16n8k16", per: 2048, who: "one warp", count: 32 },
  { value: "wgmma", label: "wgmma m64n64k16", per: 65536, who: "a warpgroup (4 warps)", count: 1 },
] as const;
function TensorCoreCount() {
  const [v, setV] = useState<(typeof INSTR)[number]["value"]>("ffma");
  const it = INSTR.find((x) => x.value === v)!;
  const cols = it.count >= 2048 ? 64 : it.count >= 32 ? 8 : 1;
  const rows = Math.ceil(it.count / cols);
  const size = it.count >= 2048 ? 8 : it.count >= 32 ? 40 : 120;
  const w = cols * size, h = rows * size;
  const ox = (640 - w) / 2;
  return (
    <div>
      <Choice value={v} onChange={setV} options={INSTR.map((x) => ({ value: x.value, label: x.label }))} />
      <Svg w={640} h={330} label="Squares showing how many instructions it takes to do the 65,536 multiply-adds of a 64 by 64 by 16 tile">
        <Label x={320} y={20} size={12} tone="ink" bold>A 64 × 64 × 16 tile = 65,536 multiply-adds. Each square is one instruction.</Label>
        {Array.from({ length: it.count }).map((_, k) => (
          <motion.rect key={`${v}-${k}`} x={ox + (k % cols) * size} y={36 + Math.floor(k / cols) * size} width={size - (size > 10 ? 3 : 1)} height={size - (size > 10 ? 3 : 1)} rx={size > 10 ? 5 : 1}
            fill={v === "ffma" ? palette.teal : palette.clay} fillOpacity={0.6}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(0.6, k * 0.0004) }} />
        ))}
        <Label x={320} y={36 + h + 24} size={12} tone="ink">{it.count.toLocaleString("en-US")} instruction{it.count > 1 ? "s" : ""} issued by {it.who}, {it.per.toLocaleString("en-US")} multiply-adds each</Label>
      </Svg>
      <Stats items={[["H100 SXM, FP32 on CUDA cores", "67 TFLOP/s"], ["H100 SXM, BF16 on Tensor Cores", "989 TFLOP/s"], ["Ratio", "≈ 15×"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 9. Decode-shaped GEMMs: a few rows in a 128-row tile.
 * ------------------------------------------------------------------------- */
function SkinnyGemm() {
  const [m, setM] = useState(8);
  const BM = 128;
  const used = m / (Math.ceil(m / BM) * BM);
  const N = 4096, K = 4096;
  const flops = 2 * m * N * K, bytes = 2 * (m * K + K * N + m * N);
  const ai = flops / bytes;
  const ridge = H100.bf16 / H100.bw;
  const att = Math.min(H100.bf16, ai * H100.bw);
  const rowsShown = 32, rh = 5;
  return (
    <div>
      <Svg w={640} h={220} label="A 128-row output tile with only the rows that hold real tokens shaded">
        <Label x={160} y={20} size={12} tone="ink" bold>One 128 × 128 tile of C</Label>
        <rect x={60} y={30} width={200} height={rowsShown * rh} rx={6} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={60} y={30} width={200} rx={6} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ height: Math.max(3, Math.min(1, used) * rowsShown * rh) }} />
        <Label x={160} y={30 + rowsShown * rh + 18} size={11}>{Math.min(m, BM)} of 128 rows hold real tokens</Label>
        <Label x={300} y={60} anchor="start" size={12} tone="ink">Layer: [{m} × 4096] · [4096 × 4096], BF16</Label>
        <Label x={300} y={88} anchor="start" size={12}>FLOPs: {fmt(flops)}  ·  bytes: {fmt(bytes, "B")}</Label>
        <Label x={300} y={116} anchor="start" size={12}>intensity ≈ <tspan fontWeight={700} fill={ai < ridge ? palette.ochre : palette.sage}>{ai.toFixed(1)} FLOP/B</tspan> (ridge ≈ 295)</Label>
        <Label x={300} y={144} anchor="start" size={12}>best possible ≈ <tspan fontWeight={700}>{fmt(att, "FLOP/s")}</tspan> = {((att / H100.bf16) * 100).toFixed(1)}% of peak</Label>
        <Label x={300} y={172} anchor="start" size={12} tone={ai < ridge ? "ochre" : "sage"} bold>{ai < ridge ? "memory-bound: the weights dominate the bytes" : "compute-bound: tiles are full and busy"}</Label>
      </Svg>
      <Slider label="Tokens in the batch (M)" value={Math.log2(m)} min={0} max={12} onChange={(v) => setM(2 ** v)} format={() => String(m)} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You can now write a kernel. The first one worth writing well is the matrix multiply, because almost every FLOP of a transformer is one:
        the Q, K, V and output projections, the two or three MLP matrices, the
        final vocabulary projection. In the words of <em>Matrix times vector, or matrix times matrix?</em>, these are <strong>GEMMs</strong>{" "}
        (GEneral Matrix Multiplies). If GEMM is slow, everything is slow.
      </p>
      <p>
        Here is the surprise that drives this chapter. The textbook triple loop, turned into a CUDA kernel in the most obvious way, reaches
        about <strong>1%</strong> of what NVIDIA&apos;s own library, called <strong>cuBLAS</strong>, achieves on the same GPU. The arithmetic is identical. The whole gap comes from
        <em> where the numbers are</em> when the arithmetic needs them. We will close that gap one rung at a time, using a published worklog
        as our scoreboard, and you will see that each rung is the same idea, <strong>reuse</strong>, applied one level closer to the math units.
      </p>

      <h2>The naive kernel: one thread, one output</h2>
      <p>
        With what you learned in <em>Threads, blocks and grids</em>, the obvious kernel gives every element of <Tex>{"C = AB"}</Tex> its own
        thread. Thread <Tex>{"(i, j)"}</Tex> walks along row <Tex>{"i"}</Tex> of A and column <Tex>{"j"}</Tex> of B, multiplying and adding.
      </p>
      <Code title="sgemm_naive.cu">{`
__global__ void sgemm_naive(int M, int N, int K,
                            const float* A, const float* B, float* C) {
    int row = blockIdx.x * blockDim.x + threadIdx.x;
    int col = blockIdx.y * blockDim.y + threadIdx.y;
    if (row < M && col < N) {
        float acc = 0.0f;
        for (int k = 0; k < K; ++k)
            acc += A[row * K + k] * B[k * N + col];   // 2 loads, 1 FMA
        C[row * N + col] = acc;
    }
}
`}</Code>
      <Figure title="Two reads for every multiply" caption="Click any cell of C. Its thread reads a whole row of A and a whole column of B: two loads for every multiply-add. The numbers are for 4096 × 4096 FP32 matrices on an H100 SXM if no load were ever reused.">
        <NaiveCell />
      </Figure>
      <p>
        One multiply-add is 2 FLOPs and needs two 4-byte floats: an arithmetic intensity of <Tex>{"2/8 = 0.25"}</Tex> FLOP per byte. Remember from
        <em> The roofline model</em> that an H100 needs about 20 FLOP per byte just to keep its FP32 units busy. If every load really went to HBM, the
        kernel would spend about 160 ms moving data for 2 ms of math. Caches rescue part of that, but the kernel is still starving.
      </p>
      <p>
        Notice something else: thread (2, 5) and thread (2, 6) read the <em>same</em> row of A. Across the whole matrix, every element of A is
        read by N different threads, and every element of B by M. All that repeated reading is the opportunity.
      </p>

      <h2>Rung 1: let warps read neighbours</h2>
      <p>
        Look again at the code. <code>threadIdx.x</code> picks the <em>row</em>. The 32 threads of a warp therefore have 32 different rows and
        the same column, which is exactly the uncoalesced pattern from the previous chapter: at each step of <code>k</code> they read 32 values of A
        that are a whole row apart.
      </p>
      <Figure title="Swap the loop, fix the reads" caption="Toggle the mapping and look at what one warp reads in one step of the loop. Putting threadIdx.x on the column turns the B reads into one contiguous run and the A read into a single broadcast value. In the worklog this alone was worth 6.4×.">
        <NaiveCoalesce />
      </Figure>
      <p>
        Swapping two lines of index arithmetic took the kernel from 309 to 1,987 GFLOP/s in Simon Boehm&apos;s well-known SGEMM worklog
        (FP32, 4092 × 4092 matrices on an Ampere-generation NVIDIA GPU), the scoreboard we will follow. It is still only 8.5% of cuBLAS,
        because nothing has yet been <em>reused</em>.
      </p>

      <h2>Rung 2: tiles in shared memory</h2>
      <p>
        Reuse needs a place to keep numbers that is closer than HBM. That place is <strong>shared memory</strong>. You saw the plan
        in <em>GPU memory hierarchy</em>; now we measure what it buys. We make each block responsible for a <Tex>{"T \\times T"}</Tex> tile of C and walk along K in steps, staging one tile
        of A and one tile of B at a time.
      </p>
      <Figure title="One tile walks across the answer" caption="Step through one block's life. Blue and purple are the tiles sitting in shared memory at that moment; red is the C tile accumulating in registers; green means written to global memory.">
        <TileWalk />
      </Figure>
      <Code title="sgemm_smem.cu: the inner loop (T = 32)">{`
__shared__ float As[32][32], Bs[32][32];
float acc = 0.0f;
for (int k0 = 0; k0 < K; k0 += 32) {
    As[ty][tx] = A[(row) * K + k0 + tx];      // each thread copies one element
    Bs[ty][tx] = B[(k0 + ty) * N + col];      // of each tile (coalesced)
    __syncthreads();                          // tiles complete
    for (int k = 0; k < 32; ++k)
        acc += As[ty][k] * Bs[k][tx];         // 32 FMAs from shared memory
    __syncthreads();                          // done before overwriting
}
C[row * N + col] = acc;
`}</Code>
      <p>
        Each element brought in from global memory is now used by <Tex>{"T"}</Tex> threads, so global traffic falls by a factor of
        <Tex>{"T"}</Tex>, and arithmetic intensity grows with the tile:
      </p>
      <Tex block>{"I_{\\text{global}} \\approx \\frac{2T^2 \\cdot BK}{2T \\cdot BK \\cdot b} = \\frac{T}{b}\\ \\text{FLOP/byte}"}</Tex>
      <p>where <Tex>{"b"}</Tex> is bytes per number (4 for FP32, 2 for BF16) and <Tex>{"BK"}</Tex> is the depth of each tile along K.</p>
      <Figure title="Bigger tiles earn more math per byte" caption="Drag the tile size and watch the dot move along the intensity axis. In FP32, a 128 × 128 tile already clears the H100's ridge of 20. Switch to BF16 Tensor Cores: the ridge jumps to about 295, and you need much larger tiles, or more reuse inside the chip, to stay compute-bound.">
        <TileIntensity />
      </Figure>
      <p>
        Yet in the worklog this rung only reached 2,980 GFLOP/s. The bottleneck moved: the inner loop does one FMA for every two
        <em> shared-memory</em> reads. Shared memory is fast, but not as fast as the math units, and each FMA still waits on it.
      </p>

      <h2>Rung 3: tiles in registers</h2>
      <p>
        The fix is the same trick one level further in. Registers are the only storage the math units read at full speed, and each thread has
        up to 255 of them. So let each thread compute not one output but a small <Tex>{"TM \\times TN"}</Tex> patch. At every step of k it
        loads <Tex>{"TM"}</Tex> values of A and <Tex>{"TN"}</Tex> values of B into registers and multiplies <em>every pair</em>: an outer product.
      </p>
      <Figure title="A square block of registers reuses the most" caption="Drag TM and TN. Loads grow like TM + TN, multiply-adds like TM × TN. At 8 × 8 a thread does 4 FMAs per shared-memory read instead of 0.5, at the cost of about 80 registers.">
        <RegisterTile />
      </Figure>
      <Code title="the register-tiled inner loop (TM = TN = 8)">{`
float acc[8][8] = {0};          // 64 accumulators live in registers
float a[8], b[8];
for (int k = 0; k < BK; ++k) {
    for (int i = 0; i < 8; ++i) a[i] = As[k][ty * 8 + i];   // 8 loads
    for (int j = 0; j < 8; ++j) b[j] = Bs[k][tx * 8 + j];   // 8 loads
    for (int i = 0; i < 8; ++i)
        for (int j = 0; j < 8; ++j)
            acc[i][j] += a[i] * b[j];                       // 64 FMAs
}
`}</Code>
      <p>
        This is the biggest single jump in the worklog: 1D register tiling reached 8,475 GFLOP/s and 2D tiling 15,972 GFLOP/s, about 69% of cuBLAS.
        The remaining rungs are polish: loading 128 bits at a time with <code>float4</code>, transposing a tile so those loads are contiguous,
        autotuning the tile sizes, and adding a <strong>warp tile</strong> level so that each warp works on a compact region and its shared-memory
        reads do not collide in the same memory banks.
      </p>
      <Figure title="Each idea closes part of the gap" caption="The whole ladder, from Simon Boehm's SGEMM worklog (FP32, 4092 × 4092). Bars are throughput as a share of cuBLAS on the same GPU. Notice that the big jumps come from reuse (kernels 3 to 5), not from cleverer arithmetic.">
        <Ladder />
      </Figure>
      <Picture>
        <p>
          A pyramid of reuse. HBM at the bottom feeds shared memory, which feeds registers, which feed the math units. Each level is smaller
          and faster than the one below, and each tile is chosen so that every number climbing one level gets used many times before it is
          thrown away. A fast GEMM is the same blocking pattern repeated at every level of the pyramid.
        </p>
      </Picture>
      <Analogy title="The cook and the pantry">
        <p>
          The naive kernel is a cook who walks to the pantry for every single ingredient of every single dish. Shared-memory tiling is bringing
          a crate to the kitchen counter that the whole team shares. Register tiling is each cook holding a handful of ingredients and making
          eight plates at once with them. Nobody cooks faster; they just stop walking.
        </p>
      </Analogy>

      <h2>Rung 4: never let the math wait for a load</h2>
      <p>
        Even with perfect reuse, the loop has a rhythm problem: load a tile, barrier, compute on it, barrier, load the next. While the tile loads,
        the math units sit idle; while they compute, the memory system sits idle. The fix is <strong>double buffering</strong>: keep two sets of
        tiles in shared memory and fetch tile <Tex>{"k+1"}</Tex> into one while computing on tile <Tex>{"k"}</Tex> from the other.
      </p>
      <p>
        Since the Ampere generation, GPUs have an asynchronous copy instruction (<code>cp.async</code>) that moves data from global to shared
        memory without passing through registers, and Hopper adds the <Term tip="Tensor Memory Accelerator: a hardware unit on Hopper and Blackwell that copies whole multi-dimensional tiles between global and shared memory from a single instruction.">TMA</Term> engine
        that copies an entire tile from one instruction. Real kernels use three to five buffers (<em>stages</em>) to absorb variation in memory latency.
      </p>
      <Figure title="With two buffers, loading hides behind math" caption="Toggle one buffer vs two, then drag the load time. With one buffer the time is load + math, every step. With two, the loads hide behind the math, and once a load takes longer than the math, the kernel is memory-bound again, so the math units idle anyway.">
        <Pipeline />
      </Figure>

      <h2>Rung 5: Tensor Cores</h2>
      <p>
        Everything so far used the ordinary FP32 lanes, one multiply-add per thread per instruction. An H100 SXM peaks at
        67 TFLOP/s that way. Now we bring in the <strong>tensor cores</strong> from the last lesson: 989 TFLOP/s in dense BF16, about 15× more, because one instruction performs
        a whole small matrix multiply. Remember the two instructions: <code>mma</code>, issued by one warp (2,048 multiply-adds), and Hopper&apos;s <code>wgmma</code>,
        issued by a warpgroup of four warps, with tiles up to 64 × 256 × 16.
      </p>
      <Figure title="2,048 instructions become one" caption="Pick an instruction and count the squares needed for the same 64 × 64 × 16 piece of work. From 2,048 instructions to 32 to one. The math is the same; the issue rate is not.">
        <TensorCoreCount />
      </Figure>
      <p>
        You rarely write <code>mma</code> by hand. CUDA&apos;s <code>wmma</code> functions hide which thread holds which numbers. Here is the smallest complete
        use: one warp computing one 16 × 16 tile of C by walking along K, 16 steps at a time.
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
      <p>
        Tensor Cores change the balance of the whole pyramid. The math now runs 15× faster, so every level below must deliver 15× more data. The
        ridge in BF16 is about 295 FLOP/byte instead of 20, which is why tensor-core kernels use large block tiles (128 × 128 or 128 × 256),
        swizzled shared-memory layouts that avoid bank conflicts, the TMA for loads, and deep pipelines. Loading tiles in the background gets
        its own chapter later in this lesson, <em>HBM controllers and async copy</em>. Hand-writing all of this is hard, which is why most people use ready-made libraries,
        the subject of the next lesson.
      </p>
      <Callout>
        A fast GEMM is not a better loop, it is a better <em>data path</em>: global → shared → registers → math units, with a tile at every level
        sized so that each number is reused many times, and copies overlapped with math so the fastest units never wait.
      </Callout>

      <h2>What changes in decode: tiles that are mostly empty</h2>
      <p>
        Benchmarks love square 4096 × 4096 matrices. Inference does not always provide them. During prefill, M (the number of tokens) is in the
        thousands and the tiles are full. During decode, M is the batch size: often 1 to 64 tokens. A 128-row tile then holds a handful of real rows,
        and, more importantly, every weight is read from HBM to be used only M times.
      </p>
      <Figure title="Decode is too thin to tile" caption="Drag the batch from 1 to 4,096 for one 4096 × 4096 BF16 weight matrix (the size of a Llama 3 8B attention projection). Below a few hundred tokens the layer is memory-bound no matter how well the kernel is tiled: intensity is roughly M FLOP per byte.">
        <SkinnyGemm />
      </Figure>
      <p>
        For these skinny shapes, kernel libraries switch strategy: smaller tiles in M, and <strong>split-K</strong>, which cuts the K dimension across
        several blocks so that enough blocks exist to fill all 132 SMs, then adds their partial sums. The goal is no longer to hit the compute roof
        (impossible here) but to stream the weights at close to full HBM bandwidth, the same lesson as <em>Why decode is memory-bound</em>.
      </p>
      <Callout kind="warn" title="Benchmarks vs your shapes">
        A GEMM that reaches 75% of peak at 4096³ can reach under 1% of the compute peak at M = 8. That is not a bad kernel; it is the roofline.
        Always judge a decode GEMM by achieved <em>bandwidth</em> (bytes of weights per second), not by FLOP/s.
      </Callout>

      <Quiz
        q="A thread computes an 8 × 8 register tile. Per step of k it loads 8 values of A and 8 of B from shared memory. How many FMAs does it do per shared-memory load?"
        choices={["0.5", "1", "4", "64"]}
        answer={2}
        explain="64 FMAs (every pair of the 8 + 8 values) for 16 loads: 4 FMAs per load, eight times better than the 0.5 of the shared-memory-only kernel. That is why register tiling was the biggest jump on the ladder."
      />
      <Quiz
        q="A shared-memory-tiled BF16 GEMM uses 64 × 64 tiles. Roughly where does it sit on an H100's roofline?"
        choices={["Compute-bound: 32 FLOP/B is above the ridge", "Memory-bound: about 32 FLOP/B, well below the BF16 ridge of about 295", "Exactly at the ridge", "It depends only on the clock speed"]}
        answer={1}
        explain="Intensity ≈ T / b = 64 / 2 = 32 FLOP/byte. Tensor Cores need about 295, so the kernel can use at most about 11% of peak. Bigger tiles, and L2 reuse between blocks, are needed to feed Tensor Cores."
      />

      <Recap items={[
        <>The naive one-thread-per-output GEMM has an intensity of about 0.25 FLOP/byte in FP32 and reaches about 1% of cuBLAS.</>,
        <>Putting <code>threadIdx.x</code> on the column coalesces the loads (6.4× in the worklog) but reuses nothing.</>,
        <>Shared-memory tiles cut global traffic by the tile size T; register tiles let each thread do TM × TN FMAs per TM + TN loads. Reuse, level by level, is where the speed comes from.</>,
        <>Double buffering with async copies (<code>cp.async</code>, TMA) hides load time behind math.</>,
        <>Tensor Cores (<code>mma</code>, <code>wgmma</code>) do whole tile products per instruction, about 15× the FP32 rate on an H100, which forces bigger tiles and deeper pipelines.</>,
        <>Decode GEMMs with few tokens stay memory-bound however good the kernel; split-K and small tiles aim at full bandwidth instead.</>,
      ]} />
      <p>Next: <em>Softmax and fused attention</em>, because once the matrix multiplies are fast, the cheap-looking step between two of them becomes the slow part.</p>
    </>
  );
}
