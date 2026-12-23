"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Tabs, Term,
} from "@/components/kit";
import { OneFusedKernel, FourWays } from "@/components/figures/basics";

const PEAK = 989e12, BW = 3.35e12, SMS = 132; // H100 SXM

/* ----------------------------------------------------------------------------
 * 1. The software stack, clickable.
 * ------------------------------------------------------------------------- */
const LAYERS: { name: string; tone: Tone; who: string; text: string }[] = [
  { name: "Framework op: torch.matmul, F.scaled_dot_product_attention", tone: "ink", who: "PyTorch, JAX, vLLM, TensorRT-LLM",
    text: "You call an operation on tensors. The framework looks at dtype, shapes, strides and GPU, and dispatches to a backend: a cuBLAS or cuBLASLt call for a matmul, a FlashAttention, cuDNN or memory-efficient kernel for attention." },
  { name: "Vendor libraries: cuBLAS, cuBLASLt, cuDNN", tone: "blue", who: "Closed source, from NVIDIA",
    text: "Precompiled, heavily tuned kernels for standard operations, plus a heuristic that picks one variant per shape. cuBLASLt adds fused epilogues (bias, GELU, scaling) and FP8 paths; cuDNN covers convolutions, normalization and fused attention through a graph API." },
  { name: "Templates: CUTLASS / CuTe", tone: "sage", who: "Open-source C++ headers, from NVIDIA",
    text: "The building blocks of fast GEMM-like kernels, exposed as templates: tile shapes, pipeline stages, data layouts, epilogues. You assemble a kernel from parts; the compiler generates it for your exact choices." },
  { name: "DSLs and hand-written CUDA: Triton, CUDA C++", tone: "clay", who: "Your code",
    text: "Triton lets you write a kernel at the level of tiles, in Python, and its compiler handles shared memory, Tensor Core instructions and pipelining. Hand-written CUDA gives control over every thread and instruction, at the cost of the most effort." },
  { name: "PTX / SASS: mma, wgmma, cp.async, TMA", tone: "plum", who: "The machine",
    text: "PTX is NVIDIA's virtual instruction set; SASS is the real machine code for one GPU generation. Every layer above ends up here, as Tensor Core and async-copy instructions." },
];
function Stack() {
  const [sel, setSel] = useState(1);
  return (
    <div>
      <Svg w={640} h={276} label="Software stack from framework call down to machine instructions; click a layer">
        {LAYERS.map((l, i) => (
          <g key={l.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <motion.rect x={20 + i * 14} y={10 + i * 48} width={600 - i * 28} height={40} rx={10} fill={palette[l.tone]}
              initial={false} animate={{ fillOpacity: sel === i ? 0.3 : 0.08 }} stroke={palette[l.tone]} strokeWidth={sel === i ? 2.5 : 1.2} />
            <Label x={320} y={35 + i * 48} size={12} tone="ink" bold>{l.name}</Label>
          </g>
        ))}
        <Label x={40} y={268} anchor="start" size={11}>↑ easier, less control</Label>
        <Label x={600} y={268} anchor="end" size={11}>more control, more work ↓</Label>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-soft">
        <div className="font-semibold text-ink">{LAYERS[sel].name.split(":")[0]} <span className="font-normal text-muted">· {LAYERS[sel].who}</span></div>
        {LAYERS[sel].text}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The same GEMM at four levels (code tabs).
 * ------------------------------------------------------------------------- */
function FourLevels() {
  return (
    <Tabs tabs={[
      { label: "PyTorch", content: <Code title="one line; dispatches to cuBLASLt">{`
import torch
A = torch.randn(4096, 4096, device="cuda", dtype=torch.bfloat16)
B = torch.randn(4096, 4096, device="cuda", dtype=torch.bfloat16)
C = A @ B          # picks a tuned kernel for this shape, dtype and GPU
`}</Code> },
      { label: "cuBLAS", content: <Code title="the library call (column-major!)">{`
// C = alpha * op(A) * op(B) + beta * C,   all matrices column-major
cublasGemmEx(handle, CUBLAS_OP_N, CUBLAS_OP_N,
             m, n, k, &alpha,
             A, CUDA_R_16BF, lda,
             B, CUDA_R_16BF, ldb, &beta,
             C, CUDA_R_16BF, ldc,
             CUBLAS_COMPUTE_32F,          // accumulate in FP32
             CUBLAS_GEMM_DEFAULT);        // let the heuristic choose
`}</Code> },
      { label: "CUTLASS", content: <Code title="choose the parts, get a kernel (abridged)">{`
using TileShape    = Shape<_128, _256, _64>;   // block tile M x N x K
using ClusterShape = Shape<_2, _1, _1>;        // Hopper thread-block cluster
using Mainloop = cutlass::gemm::collective::CollectiveBuilder<
    cutlass::arch::Sm90, cutlass::arch::OpClassTensorOp,
    bfloat16_t, RowMajor, 8,  bfloat16_t, ColumnMajor, 8,  float,
    TileShape, ClusterShape,
    StageCountAuto, KernelScheduleAuto>::CollectiveOp;
// + an epilogue (bias, activation, scaling) built the same way
`}</Code> },
      { label: "Triton", content: <Code title="a kernel written at the level of tiles">{`
@triton.jit
def matmul(A, B, C, M, N, K, BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr):
    pid_m, pid_n = tl.program_id(0), tl.program_id(1)    # one program = one C tile
    rm = pid_m * BM + tl.arange(0, BM)
    rn = pid_n * BN + tl.arange(0, BN)
    rk = tl.arange(0, BK)
    acc = tl.zeros((BM, BN), dtype=tl.float32)
    for k in range(0, K, BK):
        a = tl.load(A + rm[:, None] * K + (k + rk)[None, :])
        b = tl.load(B + (k + rk)[:, None] * N + rn[None, :])
        acc += tl.dot(a, b)                               # Tensor Cores
    tl.store(C + rm[:, None] * N + rn[None, :], acc.to(tl.bfloat16))
`}</Code> },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Row-major vs column-major: the cuBLAS transpose trick.
 * ------------------------------------------------------------------------- */
function ColumnMajor() {
  const [view, setView] = useState<"row" | "col">("row");
  const mem = [1, 2, 3, 4, 5, 6];
  const rowMajor = view === "row";
  const R = rowMajor ? 2 : 3, C = rowMajor ? 3 : 2;
  const pos = (i: number) => (rowMajor ? [Math.floor(i / 3), i % 3] : [i % 3, Math.floor(i / 3)]);
  const cell = 50, gx = 400, gy = 60;
  return (
    <div>
      <Choice label="Read the same 6 numbers as" value={view} onChange={setView}
        options={[{ value: "row", label: "row-major 2 × 3 (C, PyTorch)" }, { value: "col", label: "column-major (cuBLAS, Fortran)" }]} />
      <Svg w={640} h={230} label="Six numbers in memory; read row by row they form a 2 by 3 matrix, read column by column they form its 3 by 2 transpose">
        <Label x={30} y={30} anchor="start" size={12} tone="ink" bold>memory (one long line)</Label>
        {mem.map((v, i) => (
          <g key={i}>
            <rect x={30 + i * 50} y={44} width={44} height={36} rx={6} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
            <Label x={52 + i * 50} y={68} size={14} tone="ink" bold>{v}</Label>
            <Label x={52 + i * 50} y={96} size={11}>addr {i}</Label>
          </g>
        ))}
        <Label x={gx + (C * cell) / 2} y={gy - 18} size={12} tone="ink" bold>{rowMajor ? "A: 2 × 3" : "what cuBLAS sees: Aᵀ, 3 × 2"}</Label>
        {mem.map((v, i) => {
          const [r, c] = pos(i);
          return (
            <motion.g key={"g" + i} initial={false} animate={{ x: gx + c * cell, y: gy + r * cell }} transition={{ duration: 0.6 }}>
              <rect width={cell - 6} height={cell - 6} rx={6} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} />
              <text x={(cell - 6) / 2} y={(cell - 6) / 2 + 5} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{v}</text>
            </motion.g>
          );
        })}
        <Label x={30} y={140} anchor="start" size={12}>{rowMajor ? "Row-major: fill row 0 first, then row 1." : "Column-major: fill column 0 first, then column 1."}</Label>
        <Label x={30} y={162} anchor="start" size={12}>{rowMajor ? "Element (r, c) lives at r × 3 + c." : "Same bytes, but element (r, c) lives at r + c × 3."}</Label>
        <Label x={30} y={196} anchor="start" size={12} tone="clay" bold>{rowMajor ? "" : "No copy happened: a row-major matrix IS its transpose in column-major."}</Label>
        <Label x={30} y={196 + (rowMajor ? 0 : 0)} anchor="start" size={12} tone="ink">{rowMajor ? "Toggle to see how cuBLAS would read these bytes." : ""}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Why the heuristic picks different tiles: wave quantization.
 * ------------------------------------------------------------------------- */
const TILES = [
  { value: "128x256", bm: 128, bn: 256 },
  { value: "128x128", bm: 128, bn: 128 },
  { value: "64x128", bm: 64, bn: 128 },
];
function util(m: number, n: number, bm: number, bn: number) {
  const tm = Math.ceil(m / bm), tn = Math.ceil(n / bn);
  const tiles = tm * tn;
  const waves = Math.ceil(tiles / SMS);
  return { tiles, waves, u: (tiles / (waves * SMS)) * (m / (tm * bm)) * (n / (tn * bn)) };
}
function WaveQuant() {
  const [tile, setTile] = useState("128x128");
  const [m, setM] = useState(1152);
  const N = 4096;
  const t = TILES.find((x) => x.value === tile)!;
  const W = 640, H = 230, L = 56, R = 16, T = 20, B = 44;
  const X = (v: number) => +(L + ((v - 64) / (4096 - 64)) * (W - L - R)).toFixed(1);
  const Y = (u: number) => +(T + (1 - u) * (H - T - B)).toFixed(1);
  const pts = (bm: number, bn: number) => Array.from({ length: 64 }).map((_, i) => {
    const mm = 64 * (i + 1);
    return `${i ? "L" : "M"} ${X(mm)} ${Y(util(mm, N, bm, bn).u)}`;
  }).join(" ");
  const cur = util(m, N, t.bm, t.bn);
  const best = TILES.map((x) => ({ ...x, u: util(m, N, x.bm, x.bn).u })).sort((a, b) => b.u - a.u)[0];
  return (
    <div>
      <Choice label="Block tile (M × N)" value={tile} onChange={setTile} options={TILES.map((x) => ({ value: x.value, label: x.value.replace("x", " × ") }))} />
      <Svg w={W} h={H} label="Share of SM time doing useful work as the number of tokens M changes, for a GEMM with N = 4096 on 132 SMs">
        {[0.25, 0.5, 0.75, 1].map((u) => (
          <g key={u}><line x1={L} x2={W - R} y1={Y(u)} y2={Y(u)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(u) + 4} anchor="end" size={11}>{u * 100}%</Label></g>
        ))}
        {[512, 1024, 2048, 3072, 4096].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>tokens M (output is M × 4096)</Label>
        {TILES.filter((x) => x.value !== tile).map((x) => (
          <path key={x.value} d={pts(x.bm, x.bn)} fill="none" stroke={palette.line} strokeWidth={1.2} />
        ))}
        <motion.path d={pts(t.bm, t.bn)} fill="none" stroke={palette.clay} strokeWidth={2.4} initial={false} animate={{ d: pts(t.bm, t.bn) }} />
        <motion.circle r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(m), cy: Y(cur.u) }} />
      </Svg>
      <Slider label="Tokens M" value={m} min={64} max={4096} step={64} onChange={setM} />
      <Stats items={[["Tiles", String(cur.tiles)], ["Waves on 132 SMs", String(cur.waves)], ["Useful SM time", `${Math.round(cur.u * 100)}%`], ["Best of the three here", `${best.value.replace("x", " × ")} (${Math.round(best.u * 100)}%)`]]} />
      <p className="mt-2 text-center text-xs text-muted">Simple model: one tile per SM at a time, equal time per tile, padding in partly filled tiles counted as waste. Grey lines are the other tile shapes.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Epilogue fusion: GEMM + bias + GELU.
 * ------------------------------------------------------------------------- */
function Epilogue() {
  const [lg, setLg] = useState(9);
  const [fused, setFused] = useState<"no" | "yes">("no");
  const M = 2 ** lg, K = 4096, N = 14336;
  const flops = 2 * M * K * N;
  const gemmBytes = 2 * (M * K + K * N + M * N);
  const tGemm = Math.max(flops / PEAK, gemmBytes / BW);
  const extraBytes = 2 * (2 * M * N * 2); // bias kernel R+W, GELU kernel R+W, BF16
  const tExtra = fused === "no" ? extraBytes / BW : 0;
  const total = tGemm + tExtra;
  const max = Math.max(...[fused === "no" ? total : tGemm + extraBytes / BW]);
  const us = (s: number) => `${(s * 1e6).toFixed(s < 1e-4 ? 1 : 0)} µs`;
  const sc = 500 / max;
  return (
    <div>
      <Choice value={fused} onChange={setFused} options={[{ value: "no", label: "GEMM, then bias kernel, then GELU kernel" }, { value: "yes", label: "One GEMM with a bias + GELU epilogue" }]} />
      <Svg w={640} h={120} label="Time bar: the GEMM itself plus the extra memory round trips of separate bias and activation kernels">
        <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>[{M} × 4096] · [4096 × 14336], BF16, ideal times on an H100 SXM</Label>
        <motion.rect x={20} y={40} height={30} rx={6} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ width: tGemm * sc }} />
        <motion.rect y={40} height={30} rx={6} fill={palette.ochre} fillOpacity={0.55} initial={false} animate={{ x: 20 + tGemm * sc + 2, width: Math.max(0, tExtra * sc) }} />
        <Label x={20} y={92} anchor="start" size={11} tone="clay">■ GEMM: {us(tGemm)}</Label>
        <Label x={200} y={92} anchor="start" size={11} tone="ochre">■ bias + GELU round trips: {us(tExtra)}</Label>
        <Label x={20} y={112} anchor="start" size={12} tone="ink">total ≈ {us(total)}</Label>
      </Svg>
      <Slider label="Tokens M" value={lg} min={0} max={13} onChange={setLg} format={() => String(M)} />
      <Stats items={[["Output C", fmt(2 * M * N, "B")], ["Extra traffic if unfused", fmt(extraBytes, "B")], ["Share of time wasted", fused === "no" ? `${Math.round((tExtra / total) * 100)}%` : "0%"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. CUTLASS's tile hierarchy, clickable.
 * ------------------------------------------------------------------------- */
const LEVELS = [
  { label: "Thread-block tile", sub: "128 × 256 × 64 · staged in shared memory", tone: "blue" as Tone, w: 600,
    text: "Which part of C one block (one SM) owns, and how deep along K each pipeline stage reaches. Set by TileShape. Bigger tiles mean more reuse but fewer blocks, so more wave quantization on small problems." },
  { label: "Warp (or warpgroup) tile", sub: "e.g. 64 × 64 per warp · accumulators in registers", tone: "sage" as Tone, w: 440,
    text: "How the block tile is divided among warps. Each warp keeps its slice of C in registers for the whole K loop: the register tiling of 'Making a matrix multiply fast', one level up." },
  { label: "Instruction tile", sub: "mma 16 × 8 × 16 (Ampere) · wgmma 64 × N × 16 (Hopper)", tone: "plum" as Tone, w: 300,
    text: "The shape of one Tensor Core instruction. Fixed by the hardware; CUTLASS's job (via CuTe layouts) is to get the right data into the right registers for it, without shared-memory bank conflicts." },
  { label: "Epilogue", sub: "scale, bias, activation, convert, store", tone: "clay" as Tone, w: 300,
    text: "What happens to the accumulators before they leave the chip. A custom epilogue is how you fuse bias, activation, residual add or FP8 rescaling into the GEMM for free." },
];
function CutlassLevels() {
  const [sel, setSel] = useState(0);
  return (
    <div>
      <Svg w={640} h={232} label="CUTLASS levels: thread-block tile contains warp tiles, which are walked by Tensor Core instruction tiles, followed by an epilogue">
        {LEVELS.slice(0, 3).map((l, i) => (
          <g key={l.label} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <motion.rect x={(640 - l.w) / 2} y={10 + i * 50} width={l.w} height={180 - i * 100 > 50 ? 180 - i * 50 : 46} rx={12}
              fill={palette[l.tone]} initial={false} animate={{ fillOpacity: sel === i ? 0.25 : 0.08 }} stroke={palette[l.tone]} strokeWidth={sel === i ? 2.5 : 1.2} />
            <Label x={320} y={30 + i * 50} size={12} tone="ink" bold>{l.label}</Label>
            <Label x={320} y={46 + i * 50} size={11}>{l.sub}</Label>
          </g>
        ))}
        <g onClick={() => setSel(3)} style={{ cursor: "pointer" }}>
          <motion.rect x={170} y={196} width={300} height={30} rx={10} fill={palette.clay} initial={false} animate={{ fillOpacity: sel === 3 ? 0.25 : 0.08 }} stroke={palette.clay} strokeWidth={sel === 3 ? 2.5 : 1.2} />
          <Label x={320} y={216} size={12} tone="ink" bold>then: epilogue → global memory</Label>
        </g>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-soft">
        <div className="font-semibold text-ink">{LEVELS[sel].label}</div>
        {LEVELS[sel].text}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Grouped GEMM for many small experts.
 * ------------------------------------------------------------------------- */
function Grouped() {
  const [mode, setMode] = useState<"loop" | "grouped">("loop");
  const E = 8, tilesPer = 16; // N = 2048 / 128-wide tiles
  const T = 40, GAP = 10; // illustrative units
  const rows = 132, rh = 1.3, y0 = 28;
  const loop = mode === "loop";
  const end = loop ? E * T + (E - 1) * GAP : T;
  const sc = 520 / (E * T + (E - 1) * GAP);
  const tones: Tone[] = ["blue", "sage", "plum", "ochre", "teal", "clay", "blue", "sage"];
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "loop", label: "One launch per expert" }, { value: "grouped", label: "One grouped launch" }]} />
      <Svg w={640} h={236} label="SM timeline: separate expert GEMMs each use 16 of 132 SMs one after another; a grouped GEMM runs all experts' tiles at once">
        <Label x={86} y={y0 + (rows * rh) / 2} anchor="end" size={11}>132 SMs</Label>
        <rect x={100} y={y0} width={530} height={rows * rh} rx={4} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: E }).map((_, e) => (
          <motion.rect key={e} height={tilesPer * rh} rx={2} fill={palette[tones[e]]} fillOpacity={0.6} initial={false}
            animate={{ x: 100 + (loop ? e * (T + GAP) : 0) * sc, y: y0 + (loop ? 0 : e * tilesPer * rh), width: T * sc - 1 }} transition={{ duration: 0.6 }} />
        ))}
        <motion.line y1={y0 - 6} y2={y0 + rows * rh + 6} stroke={palette.ink} strokeDasharray="4 3" initial={false} animate={{ x1: 100 + end * sc, x2: 100 + end * sc }} />
        <Label x={100} y={y0 + rows * rh + 22} anchor="start" size={11}>time →  (each coloured bar = one expert&apos;s 16 tiles; empty = idle SMs)</Label>
        <Label x={100} y={18} anchor="start" size={12} tone="ink" bold>{loop ? "8 launches, each fills 16 of 132 SMs, with gaps between" : "1 launch: 8 × 16 = 128 tiles fill one wave"}</Label>
      </Svg>
      <Stats items={[["SMs busy while running", loop ? "16 of 132 (12%)" : "128 of 132 (97%)"], ["Launches", loop ? "8" : "1"], ["Relative time", loop ? `${(end / T).toFixed(1)}×` : "1×"]]} />
      <p className="mt-2 text-center text-xs text-muted">Illustrative: 8 of DeepSeek-V3&apos;s routed experts, each an expert matrix of width 2,048 cut into 128-wide tiles, with a few tokens each. Equal time per tile; launch gaps are drawn for scale, not measured.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 8. Which layer should I use?
 * ------------------------------------------------------------------------- */
const CASES = [
  { value: "gemm", label: "Plain BF16/FP8 GEMM", layer: 1, why: "Vendor GEMMs are within a few percent of the hardware on regular shapes. Nothing to gain by writing your own; benchmark your actual shapes to be sure." },
  { value: "epi", label: "GEMM + bias/activation", layer: 1, why: "cuBLASLt already has fused epilogues for bias, GELU, ReLU and scaling. Reach for CUTLASS only if your epilogue is unusual (a custom activation, dequantization, a residual add)." },
  { value: "attn", label: "Attention", layer: 0, why: "Call the framework's attention (SDPA) or a FlashAttention / FlashInfer kernel; they are tuned per GPU and head size. Write your own only for a genuinely new attention variant." },
  { value: "moe", label: "MoE expert GEMMs", layer: 2, why: "Many small GEMMs of different sizes need a grouped GEMM: one launch over all experts. CUTLASS provides grouped GEMM templates; serving engines also ship Triton versions." },
  { value: "quant", label: "4-bit weights, new format", layer: 3, why: "Dequantizing inside the GEMM main loop (mixed-input GEMM) is often not in the libraries yet. Triton for fast prototyping; CUTLASS or CUDA for the last 20%." },
  { value: "fuse", label: "Fuse small element-wise ops", layer: 3, why: "A chain like RMSNorm + scale + quantize is memory-bound and easy to fuse. Triton (or torch.compile, which generates Triton) is the quickest route." },
];
function WhichLayer() {
  const [c, setC] = useState("moe");
  const it = CASES.find((x) => x.value === c)!;
  const names = ["Framework or library", "cuBLASLt or cuDNN", "CUTLASS / CuTe", "Triton or CUDA"];
  const tones: Tone[] = ["ink", "blue", "sage", "clay"];
  return (
    <div>
      <Choice label="I need" value={c} onChange={setC} options={CASES.map((x) => ({ value: x.value, label: x.label }))} />
      <Svg w={640} h={84} label="Four layers of the stack with the recommended one highlighted">
        {names.map((n, i) => (
          <g key={n}>
            <motion.rect x={10 + i * 157} y={14} width={150} height={56} rx={10} fill={palette[tones[i]]} stroke={palette[tones[i]]} initial={false}
              animate={{ fillOpacity: it.layer === i ? 0.3 : 0.05, strokeWidth: it.layer === i ? 2.5 : 1 }} />
            <Label x={85 + i * 157} y={46} size={11} tone="ink" bold>{n}</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-2 rounded-xl bg-sunken p-3 text-sm leading-relaxed text-soft">{it.why}</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last lesson built a matrix multiply and an attention kernel by hand. It took a whole ladder of fixes to get the matrix multiply close to
        cuBLAS, and that was for one shape, one data type and one GPU. Real serving stacks run dozens of shapes, three or four number formats,
        and must be fast on each new GPU generation the day it ships. Nobody rewrites all of that per model.
      </p>
      <p>
        So in practice the question is not <em>how</em> to write a kernel, but <em>whether</em> to. This chapter maps the libraries that already
        contain the kernels you studied, explains the two or three things they do that you would not think of (a heuristic that picks a kernel per
        shape, extra steps joined onto the end of a matrix multiply, many small problems in one launch), and gives you a rule for when it is worth stepping off the library and writing your own.
      </p>

      <h2>From one line of Python down to one instruction</h2>
      <p>
        When you write <code>A @ B</code> in PyTorch on a GPU, nothing in PyTorch multiplies matrices. The call passes through several layers, each
        built from the one below it.
      </p>
      <Figure title="Easy at the top, control at the bottom" caption="Click each layer. Higher layers are easier to use and cover the common cases; lower layers give more control over exactly what the GPU does.">
        <Stack />
      </Figure>
      <p>Here is the same 4096 × 4096 BF16 matrix multiply written at four of those levels. Notice how much each level decides for you.</p>
      <Figure title="The same multiply at four levels" caption="Switch tabs. PyTorch decides everything; cuBLAS lets you pick types and layouts; CUTLASS lets you pick tile shapes, pipeline and epilogue; Triton lets you write the tile loop yourself, in Python.">
        <FourLevels />
      </Figure>

      <h2>cuBLAS: the ready-made matrix multiply, with a quirk</h2>
      <p>
        <strong>cuBLAS</strong> is NVIDIA&apos;s implementation of the BLAS interface you met in <em>Matrix times vector, or matrix times matrix?</em>. Its routines
        compute <Tex>{"C = \\alpha\\,\\text{op}(A)\\,\\text{op}(B) + \\beta C"}</Tex>, where op is &ldquo;as is&rdquo; or &ldquo;transposed&rdquo;.
        It inherits one quirk from BLAS&apos;s Fortran origins: matrices are <strong>column-major</strong>, stored one column after another,
        while C, C++ and PyTorch store them row by row.
      </p>
      <Figure title="Same bytes, read the other way" caption="Toggle the reading order. The same six bytes are a 2 × 3 matrix to PyTorch and its 3 × 2 transpose to cuBLAS. Nothing moves in memory; only the interpretation changes.">
        <ColumnMajor />
      </Figure>
      <p>
        That turns out to be free to work around. If cuBLAS sees every row-major matrix as its transpose, ask it for
        <Tex>{"C^\\top = B^\\top A^\\top"}</Tex>: pass B first and A second. The result it writes, column-major <Tex>{"C^\\top"}</Tex>, is exactly
        row-major <Tex>{"C"}</Tex>. Frameworks do this swap for you; if you call cuBLAS directly, forgetting it gives a wrong answer or an error about
        dimensions, not a slow kernel.
      </p>

      <h3>One call, many kernels</h3>
      <p>
        A single <code>cublasGemmEx</code> call hides a menu of precompiled kernels: different block tiles, pipeline depths, split-K factors and
        instruction types for each GPU generation. A <strong>heuristic</strong> picks one based on M, N, K, data types and layout. Why not one best
        kernel? Because of the waves you met in <em>Occupancy and divergence</em>: the number of tiles must suit the number of SMs, and that depends on the shape.
      </p>
      <Figure title="One tile too many starts a new wave" caption="Drag the token count M for a GEMM with N = 4,096 on an H100's 132 SMs, and switch tile shapes. The saw-tooth is wave quantization: one tile too many starts a nearly empty wave. Notice that the best tile shape changes as M changes.">
        <WaveQuant />
      </Figure>
      <p>
        This is why the same library can be excellent at one shape and mediocre at a neighbouring one, and why <strong>cuBLASLt</strong>, the
        lightweight, more flexible API, lets you ask for several candidate kernels for a shape and time them yourself. Inference engines often
        do exactly this once at start-up for the shapes their model uses (a step called <em>autotuning</em>).
      </p>

      <h3>Fused epilogues</h3>
      <p>
        cuBLASLt also lets you attach an <strong>epilogue</strong>, the closing step you saw in <em>Warp specialization</em>: work applied to the accumulators while they are still in registers, before the
        result is written. Bias add, GELU or ReLU, scaling for FP8, and conversion to the output type all fit there. Without it, each of those is a
        separate memory-bound kernel that reads and writes the whole output again, the same waste as the separate passes in <em>Softmax and fused attention</em>.
      </p>
      <Figure title="Finish the job before writing it out" caption="Toggle fusion, then drag the token count for one MLP up-projection of Llama 3 8B (4,096 → 14,336). At small M the GEMM is dominated by reading weights, so the extra passes are a small cost; at large M the output itself is big and the separate passes add about a fifth.">
        <Epilogue />
      </Figure>

      <h2>cuDNN: graphs of operations</h2>
      <p>
        <strong>cuDNN</strong> began as the convolution library behind image models and grew into a general library of deep-learning building
        blocks: convolutions, normalizations and, since version 8.9, fused flash-style attention for forward and backward passes. Its modern
        interface is a <strong>graph API</strong>: you describe a small graph (say, matmul → scale → mask → softmax → matmul) and cuDNN finds an
        <em> engine</em> that runs the whole pattern as one fused kernel, if it has one for that pattern on your GPU.
      </p>

      <Figure title="One kernel instead of five" caption="Switch between the two. When fused, results stay on the chip between the steps."><OneFusedKernel /></Figure>
      <p>
        For LLM inference you mostly meet cuDNN indirectly: PyTorch&apos;s <code>scaled_dot_product_attention</code> chooses between several
        backends (FlashAttention, a memory-efficient kernel, a cuDNN attention kernel and a plain math fallback) based on the GPU, data type, head
        size and mask. The fastest choice differs between versions and GPUs, which is one more reason to measure.
      </p>

      <h2>CUTLASS: the parts box</h2>
      <p>
        Libraries are closed: you get the kernels and fusions NVIDIA chose to build. <strong>CUTLASS</strong> is the open alternative, a C++ template
        library that exposes the same building blocks as parameters. Its lower layer, <Term tip="CuTe ('CUDA Tensors') is CUTLASS 3's layout algebra: a way to describe how a tile of data maps onto threads, registers and memory addresses, so that copies and Tensor Core instructions line up without hand-written index arithmetic.">CuTe</Term>,
        describes how tiles map onto threads and memory. You choose the shapes; the compiler builds the kernel. The hierarchy is the one you built by hand in <em>Making a matrix multiply fast</em>.
      </p>
      <Figure title="Each loop level lands on a piece of the chip" caption="Click each level. Choosing these tile shapes, the number of pipeline stages and the epilogue is most of the work of tuning a CUTLASS kernel.">
        <CutlassLevels />
      </Figure>
      <p>
        CUTLASS is where new hardware features usually appear first in reusable form: Hopper&apos;s <code>wgmma</code>, TMA copies, thread-block
        clusters, warp-specialized persistent kernels, and Blackwell&apos;s block-scaled FP4. Much of FlashAttention-3 is written with CuTe.
      </p>

      <h3>Grouped GEMM: many small problems, one launch</h3>
      <p>
        Remember the mixture-of-experts model from <em>Parameter and FLOP budget</em>: the MLP is split into many small experts, and each token visits only a few of them.
        So one big GEMM breaks into many small ones, one per expert, each with a different number of tokens. DeepSeek-V3 has 256 routed experts per layer, each with an intermediate width of 2,048.
        Launched one at a time, a small expert GEMM produces too few tiles to fill the GPU, and the launches add gaps.
      </p>
      <Figure title="Launch many small jobs as one" caption="Toggle between a loop of launches and one grouped launch. Each expert's GEMM is only 16 tiles wide, so on its own it leaves 116 SMs idle. A grouped GEMM puts every expert's tiles in one grid, and the scheduler packs them into full waves.">
        <Grouped />
      </Figure>
      <p>
        A <strong>grouped GEMM</strong> takes a list of problems (pointers, shapes) and treats all their tiles as one grid. CUTLASS ships grouped
        GEMM templates, cuBLAS has grouped batched GEMM calls, and the programs that serve such models (<strong>serving engines</strong>, the subject of Part E) carry their own tuned versions, often in Triton, which is next.
      </p>

      <h2>Triton: kernels at the level of tiles</h2>
      <p>
        <strong>Triton</strong> (from OpenAI, first described by Philippe Tillet and colleagues in 2019) sits between a library and raw CUDA. You
        write Python where the unit of work is a <em>tile</em>, not a thread: load a block, <code>tl.dot</code> two blocks, store a block. The compiler
        decides how threads share the tile, stages it through shared memory, emits Tensor Core instructions and pipelines the loads. You lose some
        control, especially over the newest Hopper and Blackwell scheduling tricks, and gain enormous speed of development.
      </p>

      <Figure title="More control means more work" caption="A rough comparison, not a measurement."><FourWays /></Figure>
      <p>
        Triton matters for inference far beyond hand-written kernels: <code>torch.compile</code> generates Triton code for the fused element-wise
        and reduction kernels it creates, and engines such as vLLM and SGLang carry Triton kernels for MoE, quantized GEMMs and attention variants.
      </p>
      <Analogy title="Buying, assembling or machining">
        <p>
          A vendor library is buying furniture: fast, solid, but only in the catalogue&apos;s sizes. CUTLASS is a box of high-quality parts with a
          manual: you choose the dimensions, and the joints are already engineered. Triton is a workshop with power tools; hand-written CUDA is
          machining every part yourself. Professionals use all four, and pick by how unusual the piece is.
        </p>
      </Analogy>

      <h2>When to leave the library</h2>
      <p>
        The libraries cover the common case superbly. You write or assemble your own kernel for one of four reasons, all of which you have now seen:
      </p>
      <ul>
        <li><strong>A fusion the library lacks</strong>: a custom epilogue, unpacking 4-bit weights inside the matrix multiply (Part D), a new attention variant. Every unfused pass is a full round trip of the data.</li>
        <li><strong>A shape the heuristic handles badly</strong>: skinny decode GEMMs, many small expert GEMMs, odd head sizes.</li>
        <li><strong>A new data type or layout</strong>: 4-bit weights with per-group scales, paged KV caches, block-scaled FP4.</li>
        <li><strong>A new hardware feature</strong> that general libraries do not exploit yet.</li>
      </ul>
      <Figure title="Which layer do you need?" caption="Pick a need and see where on the stack it usually lands. These are rules of thumb from current practice, not laws.">
        <WhichLayer />
      </Figure>
      <DataTable
        head={["Tool", "Best at", "Costs"]}
        rows={[
          ["cuBLAS / cuBLASLt", "Dense GEMM in every common type (BF16, FP8, INT8), standard epilogues", "Closed; fixed menu of fusions; heuristic may misjudge unusual shapes"],
          ["cuDNN", "Convolutions, normalization, fused attention engines via a graph API", "Supported patterns vary by version and GPU"],
          ["CUTLASS / CuTe", "Custom GEMM-like kernels: grouped GEMM, mixed-input, custom epilogues, newest hardware features", "Steep C++ template learning curve; long compile times"],
          ["Triton", "Fast iteration on fused, quantized and attention kernels; generated by torch.compile", "Less control over the newest scheduling features"],
          ["CUDA C++", "Anything", "All of the work, for every GPU generation"],
        ]}
      />
      <Picture>
        <p>
          A ladder leaning against the GPU. You start on the top rung (a framework call), measure, and climb down one rung only where a measurement
        shows a real gap between what you get and what the roofline says is possible. Most of a fast inference engine stands on the top two rungs;
          a handful of hot kernels (attention, MoE, quantized GEMM) are where the engineers climbed all the way down.
        </p>
      </Picture>
      <Callout>
        Use the library first, measure against the roofline, and write a kernel only where a fusion, a shape or a data type leaves a measurable
        gap. The kernels worth writing are the ones that run on every token.
      </Callout>
      <Callout kind="warn" title="Libraries move fast">
        Which backend is fastest for a given shape changes with each library release and GPU generation, and so do the fusions each library
        supports. Treat any table like the one above as a starting point, and re-benchmark when you upgrade.
      </Callout>

      <Quiz
        q="You want row-major C = A·B but cuBLAS assumes column-major storage. What is the standard trick?"
        choices={["Transpose A and B in memory first", "Call cuBLAS with the operands swapped, computing Bᵀ·Aᵀ = Cᵀ, which is row-major C", "Use FP32 instead", "Call cuBLAS twice"]}
        answer={1}
        explain="A row-major matrix read as column-major is its transpose. So cuBLAS computing Cᵀ = Bᵀ·Aᵀ from your unchanged buffers writes Cᵀ in column-major, which is exactly C in row-major. No copies."
      />
      <Quiz
        q="A GEMM with 133 equal tiles runs on 132 SMs, one tile per SM. Roughly how much of the SM time is used?"
        choices={["About 99%", "About 50%", "About 75%", "Exactly 100%"]}
        answer={1}
        explain="132 tiles fill the first wave and the 133rd runs alone in a second wave, so the kernel takes two waves of time for 1.01 waves of work: about 50%. A tile shape giving 132 or fewer tiles would be nearly twice as fast."
      />
      <Quiz
        q="Why does a mixture-of-experts layer benefit from a grouped GEMM?"
        choices={["Experts need higher precision", "Each expert's GEMM is small and alone cannot fill the GPU; one grouped launch runs all experts' tiles together", "It reduces the number of FLOPs", "cuBLAS cannot multiply small matrices"]}
        answer={1}
        explain="The FLOPs are the same. The win is full waves and fewer launches: many small, differently sized problems become one grid that fills every SM, instead of a series of launches that each leave most SMs idle."
      />

      <Recap items={[
        <>A framework call passes through vendor libraries (cuBLAS, cuBLASLt, cuDNN), template libraries (CUTLASS/CuTe) or small kernel languages (Triton) down to Tensor Core instructions.</>,
        <>cuBLAS is column-major; frameworks get row-major results for free by swapping operands and computing <Tex>{"C^\\top = B^\\top A^\\top"}</Tex>.</>,
        <>One cuBLAS call chooses among many kernels with a heuristic, because the best tile shape depends on the problem shape (wave quantization, split-K).</>,
        <>Fused epilogues (bias, activation, scaling) and grouped GEMMs remove round trips and empty SMs; cuDNN fuses graphs such as attention.</>,
        <>CUTLASS exposes the tile hierarchy as parameters; Triton lets you write tile-level kernels in Python. Climb down the stack only where measurement shows a gap.</>,
      ]} />
      <p>Next: <em>Launch overhead and CUDA graphs</em>, because even with the best kernels, time can leak away in the gaps between them.</p>
    </>
  );
}
