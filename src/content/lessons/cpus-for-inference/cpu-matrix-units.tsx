"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, Bars, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, Code, Stepper,
} from "@/components/kit";
import { OneInstruction } from "@/components/figures/solids";

const r1 = (v: number) => +v.toFixed(1);

/* ----------------------------------------------------------------------------
 * 1. Work per instruction: vector FMA vs outer product vs tile multiply.
 * ------------------------------------------------------------------------- */
const KINDS = [
  { id: "fma", label: "Vector FMA (AVX-512)", macs: 16, inputs: 32, note: "16 lanes: c[i] += a[i] × b[i]" },
  { id: "outer", label: "Outer product (SME)", macs: 256, inputs: 32, note: "16 × 16 tile: C[i][j] += a[i] × b[j]" },
  { id: "tile", label: "Tile multiply (AMX)", macs: 8192, inputs: 1024, note: "C (16×16) += A (16×32) · B (32×16)" },
];

function WorkPerInstr() {
  const [k, setK] = useState("fma");
  const kd = KINDS.find((x) => x.id === k)!;
  const W = 640, s = 9;
  const vec = (x: number, y: number, n: number, horiz: boolean, tone: Tone, label: string) => (
    <g>
      {Array.from({ length: n }).map((_, i) => (
        <rect key={i} x={horiz ? x + i * s : x} y={horiz ? y : y + i * s} width={s - 1.5} height={s - 1.5} rx={1.5} fill={palette[tone]} fillOpacity={0.6} />
      ))}
      <Label x={horiz ? x + (n * s) / 2 : x + s / 2} y={horiz ? y - 6 : y - 6} size={11} tone={tone} bold>{label}</Label>
    </g>
  );
  const grid = (x: number, y: number, r: number, c: number, tone: Tone, label: string, op = 0.45, s = 9) => (
    <g>
      <motion.rect x={x} y={y} width={c * s} height={r * s} rx={2} fill={palette[tone]} fillOpacity={op} stroke={palette[tone]}
        initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.35 }} />
      {Array.from({ length: r - 1 }).map((_, i) => <line key={"r" + i} x1={x} x2={x + c * s} y1={y + (i + 1) * s} y2={y + (i + 1) * s} stroke={palette.card} strokeOpacity={0.6} strokeWidth={0.6} />)}
      {Array.from({ length: c - 1 }).map((_, i) => <line key={"c" + i} y1={y} y2={y + r * s} x1={x + (i + 1) * s} x2={x + (i + 1) * s} stroke={palette.card} strokeOpacity={0.6} strokeWidth={0.6} />)}
      <Label x={x + (c * s) / 2} y={y - 6} size={11} tone={tone} bold>{label}</Label>
    </g>
  );
  let body: ReactNode;
  if (k === "fma") {
    body = (
      <g>
        {vec(150, 60, 16, true, "blue", "a (16)")}
        {vec(150, 100, 16, true, "sage", "b (16)")}
        {vec(150, 160, 16, true, "clay", "c += a × b (16 MACs)")}
      </g>
    );
  } else if (k === "outer") {
    body = (
      <g>
        {vec(160, 46, 16, false, "blue", "a (16)")}
        {vec(190, 30, 16, true, "sage", "b (16)")}
        {grid(190, 46, 16, 16, "clay", "")}
        <Label x={420} y={120} anchor="start" size={12} tone="ink">every a[i] meets</Label>
        <Label x={420} y={138} anchor="start" size={12} tone="ink">every b[j]: 256 MACs</Label>
      </g>
    );
  } else {
    body = (
      <g>
        {grid(20, 80, 16, 32, "blue", "A: 16 × 32 (BF16)", 0.35, 6)}
        <Label x={232} y={132} size={18} tone="ink">·</Label>
        {grid(250, 36, 32, 16, "sage", "B: 32 × 16 (BF16)", 0.35, 6)}
        <Label x={366} y={132} size={18} tone="ink">→</Label>
        {grid(390, 80, 16, 16, "clay", "C: 16 × 16 (FP32)", 0.45, 6)}
        <Label x={500} y={110} anchor="start" size={11} tone="ink">each of the 256</Label>
        <Label x={500} y={126} anchor="start" size={11} tone="ink">outputs gets a</Label>
        <Label x={500} y={142} anchor="start" size={11} tone="ink">32-long dot product</Label>
      </g>
    );
  }
  return (
    <div>
      <Choice value={k} onChange={setK} options={KINDS.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={W} h={290} label="Inputs and outputs of one instruction for a vector FMA, an outer product and a tile multiply">
        {body}
        <Label x={W / 2} y={284} size={12}>{kd.note}</Label>
      </Svg>
      <Stats items={[["Multiply-adds per instruction", kd.macs.toLocaleString("en-US")], ["Input values read", kd.inputs.toLocaleString("en-US")], ["MACs per input value", (kd.macs / kd.inputs).toFixed(1)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. AMX step by step.
 * ------------------------------------------------------------------------- */
const TILE_ROLE = ["A0", "A1", "B0", "B1", "C00", "C01", "C10", "C11"];
const TILE_TONE: Tone[] = ["blue", "blue", "sage", "sage", "clay", "clay", "clay", "clay"];

function AmxDiagram({ step }: { step: number }) {
  const W = 640;
  const tx = 300, ty = 34, tw = 70, th = 54;
  const active = (i: number) => {
    if (step === 0) return true;
    if (step === 1) return i <= 1;
    if (step === 2) return i === 2 || i === 3;
    if (step === 3) return i === 0 || i === 2 || i === 4;
    if (step === 4) return true;
    return i >= 4;
  };
  const filled = (i: number) => (step >= 1 && i <= 1) || (step >= 2 && (i === 2 || i === 3)) || (step >= 3 && i >= 4);
  return (
    <Svg w={W} h={270} label="Eight AMX tile registers next to memory; tiles are loaded, multiplied and stored">
      {/* memory */}
      <rect x={14} y={30} width={220} height={200} rx={10} fill={palette.sunken} stroke={palette.line} />
      <Label x={124} y={22} size={12} bold tone="ink">memory (L1 / L2)</Label>
      <Box x={30} y={44} w={188} h={44} label="activations A" sub="BF16, rows of 32" tone="blue" fill size={12} />
      <Box x={30} y={100} w={188} h={44} label="weights B" sub="pre-packed in VNNI layout" tone="sage" fill size={12} />
      <Box x={30} y={156} w={188} h={44} label="outputs C" sub="FP32" tone="clay" fill size={12} active={step >= 5} />
      {/* tile file */}
      <Label x={tx + 2 * (tw + 10) - 5} y={22} size={12} bold tone="ink">8 tile registers (1 KB each)</Label>
      {TILE_ROLE.map((r, i) => {
        const x = tx + (i % 4) * (tw + 10), y = ty + Math.floor(i / 4) * (th + 30);
        return (
          <motion.g key={i} initial={false} animate={{ opacity: active(i) ? 1 : 0.3 }}>
            <rect x={x} y={y} width={tw} height={th} rx={6} fill={filled(i) ? palette[TILE_TONE[i]] : palette.card} fillOpacity={filled(i) ? 0.35 : 1}
              stroke={step === 0 ? palette.plum : palette[TILE_TONE[i]]} strokeWidth={1.5} strokeDasharray={step === 0 ? "4 3" : undefined} />
            {Array.from({ length: 7 }).map((_, k) => (
              <line key={k} x1={x + 4} x2={x + tw - 4} y1={y + 7 + k * 6.5} y2={y + 7 + k * 6.5} stroke={palette.line} strokeOpacity={0.35} strokeWidth={0.6} />
            ))}
            <text x={x + tw / 2} y={y + th / 2 + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{`tmm${i}`}</text>
            <text x={x + tw / 2} y={y + th + 14} textAnchor="middle" fontSize={11} fill={palette.muted}>{step === 0 ? "16 × 64 B" : r}</text>
          </motion.g>
        );
      })}
      {step === 1 && <line x1={220} y1={66} x2={296} y2={60} stroke={palette.blue} strokeWidth={2} markerEnd="url(#arrow)" />}
      {step === 2 && <line x1={220} y1={122} x2={456} y2={60} stroke={palette.sage} strokeWidth={2} markerEnd="url(#arrow)" />}
      {step === 5 && <line x1={296} y1={146} x2={220} y2={178} stroke={palette.clay} strokeWidth={2} markerEnd="url(#arrow)" />}
      <Label x={tx + 2 * (tw + 10) - 5} y={ty + 2 * (th + 30) + 14} size={12} tone="ink" bold>
        {["LDTILECFG: shape every tile", "TILELOADD × 2: activations", "TILELOADD × 2: weights", "TDPBF16PS tmm4, tmm0, tmm2", "4 × TDPBF16PS, repeat over K", "TILESTORED × 4: results out"][step]}
      </Label>
      <Label x={tx + 2 * (tw + 10) - 5} y={ty + 2 * (th + 30) + 32} size={11}>
        {["once per kernel: rows and bytes per row for each tile", "two 16 × 32 BF16 blocks of A", "two 32 × 16 BF16 blocks of B", "C00 (16×16 FP32) += A0 · B0 : 8,192 multiply-adds", "each A tile used twice, each B tile used twice", "a 32 × 32 block of C, finished"][step]}
      </Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 3. VNNI layout of B.
 * ------------------------------------------------------------------------- */
function VnniLayout() {
  const [packed, setPacked] = useState(false);
  const K = 4, N = 4, c = 52, x0 = 150, y0 = 16;
  const tones: Tone[] = ["blue", "sage", "ochre", "plum"];
  return (
    <div>
      <Choice value={packed ? "p" : "r"} onChange={(v) => setPacked(v === "p")} options={[{ value: "r", label: "Row-major B (K × N)" }, { value: "p", label: "VNNI-packed for AMX" }]} />
      <Svg w={640} h={262} label="A 4 by 4 matrix B shown row-major and then re-arranged so that pairs along K sit next to each other">
        {Array.from({ length: K }).flatMap((_, k) => Array.from({ length: N }).map((_, n) => {
          const px = packed ? x0 - 60 + (n * 2 + (k % 2)) * c : x0 + n * c;
          const py = packed ? y0 + Math.floor(k / 2) * c : y0 + k * c;
          return (
            <motion.g key={`${k}-${n}`} initial={false} animate={{ x: px, y: py }} transition={{ type: "spring", stiffness: 140, damping: 18 }}>
              <rect width={c - 4} height={c - 4} rx={6} fill={palette[tones[n]]} fillOpacity={0.15 + 0.3 * (k % 2 ? 0.5 : 1)} stroke={palette[tones[n]]} />
              <text x={(c - 4) / 2} y={(c - 4) / 2 + 4} textAnchor="middle" fontSize={12} fill={palette.ink}>{`k${k} n${n}`}</text>
            </motion.g>
          );
        }))}
        <Label x={320} y={250} size={12} tone="ink">
          {packed ? "Each packed row holds, for every column n, the pair (k, k+1) side by side: one 32-bit slot per column." : "Row-major: one row per k. The pair a column needs, (k0,n) and (k1,n), sits a whole row apart."}
        </Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. SME outer products accumulating into ZA.
 * ------------------------------------------------------------------------- */
const SA = [[1, 2, 0], [3, 1, 1], [0, 2, 2], [1, 0, 3]]; // 4 x 3
const SB = [[2, 1, 0, 1], [1, 0, 2, 1], [0, 3, 1, 2]]; // 3 x 4

function SmeDiagram({ step }: { step: number }) {
  const kDone = Math.min(step, 3);
  const C = (i: number, j: number) => SA[i].slice(0, kDone).reduce((s, a, k) => s + a * SB[k][j], 0);
  const cur = step >= 1 && step <= 3 ? step - 1 : -1;
  const c = 40, zx = 270, zy = 80;
  if (step === 4) {
    return (
      <Svg w={640} h={280} label="The real ZA storage on a 512-bit SME machine: a 64 by 64 byte array holding four 16 by 16 FP32 tiles">
        <rect x={170} y={22} width={240} height={240} rx={6} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
        {Array.from({ length: 16 }).map((_, r) => Array.from({ length: 16 }).map((_, q) => (
          <rect key={`${r}-${q}`} x={172 + q * 14.8} y={24 + r * 14.8} width={13} height={13} rx={2}
            fill={palette[(["clay", "blue", "sage", "ochre"] as Tone[])[r % 4]]} fillOpacity={0.35} />
        )))}
        <Label x={420} y={60} anchor="start" size={12} tone="ink" bold>ZA: 64 × 64 bytes = 4 KB</Label>
        <Label x={420} y={82} anchor="start" size={11}>holds four 16 × 16 FP32 tiles,</Label>
        <Label x={420} y={98} anchor="start" size={11}>ZA0–ZA3, interleaved by row</Label>
        <Label x={420} y={130} anchor="start" size={11}>one FMOPA: 16 × 16 = 256</Label>
        <Label x={420} y={146} anchor="start" size={11}>multiply-adds into one tile</Label>
        <Label x={420} y={178} anchor="start" size={11}>4 tiles let a kernel compute</Label>
        <Label x={420} y={194} anchor="start" size={11}>a 32 × 32 block of C at once</Label>
        <Label x={160} y={150} anchor="end" size={11}>colour = tile</Label>
      </Svg>
    );
  }
  return (
    <Svg w={640} h={280} label="A 4 by 4 accumulator tile built up as a sum of outer products of columns of A and rows of B">
      <Label x={60} y={26} size={12} bold tone="ink">A (4 × 3)</Label>
      {SA.map((row, i) => row.map((v, k) => (
        <g key={`a${i}${k}`}>
          <rect x={14 + k * 32} y={zy + i * c} width={28} height={c - 4} rx={4} fill={palette.blue} fillOpacity={k === cur ? 0.6 : 0.12} stroke={palette.blue} />
          <text x={28 + k * 32} y={zy + i * c + 22} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
        </g>
      )))}
      <Label x={zx + 80} y={20} size={12} bold tone="ink">B (3 × 4)</Label>
      {SB.map((row, k) => row.map((v, j) => (
        <g key={`b${k}${j}`}>
          <rect x={zx + j * c} y={28 + k * 16} width={c - 4} height={14} rx={3} fill={palette.sage} fillOpacity={k === cur ? 0.7 : 0.12} stroke={palette.sage} strokeWidth={0.6} />
          <text x={zx + j * c + 18} y={39 + k * 16} textAnchor="middle" fontSize={11} fill={palette.ink}>{v}</text>
        </g>
      )))}
      {Array.from({ length: 4 }).map((_, i) => Array.from({ length: 4 }).map((_, j) => (
        <g key={`c${i}${j}`}>
          <motion.rect x={zx + j * c} y={zy + i * c} width={c - 4} height={c - 4} rx={5} stroke={palette.plum} initial={false}
            animate={{ fill: palette.plum, fillOpacity: cur >= 0 && SA[i][cur] * SB[cur][j] !== 0 ? 0.45 : 0.12 }} />
          <text x={zx + j * c + 18} y={zy + i * c + 23} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{C(i, j)}</text>
        </g>
      )))}
      <Label x={zx + 80} y={zy + 4 * c + 18} size={11} tone="plum" bold>ZA tile (accumulators stay here)</Label>
      <Label x={180} y={zy + 2 * c} size={11} tone="ink">{cur >= 0 ? `column ${cur} of A` : ""}</Label>
      <Label x={180} y={zy + 2 * c + 16} size={11} tone="ink">{cur >= 0 ? `⊗ row ${cur} of B` : ""}</Label>
      <Label x={520} y={zy + 60} anchor="start" size={12} tone="ink" bold>{step === 0 ? "ZA = 0" : `after ${kDone} FMOPA`}</Label>
      <Label x={520} y={zy + 80} anchor="start" size={11}>{step === 0 ? "" : `${kDone * 16} multiply-adds`}</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. CPU roofline with and without AMX, against an H100.
 * ------------------------------------------------------------------------- */
const ROOFS = [
  { id: "avx", name: "Xeon 6980P, AVX-512 (FP32 math)", peak: 128 * 64 * 2.0e9, bw: 845e9, tone: "blue" as Tone },
  { id: "amx", name: "Xeon 6980P, AMX (BF16)", peak: 128 * 1024 * 2.0e9, bw: 845e9, tone: "clay" as Tone },
  { id: "h100", name: "H100 SXM (BF16)", peak: 989e12, bw: 3.35e12, tone: "plum" as Tone },
];

function CpuRoofline() {
  const [lb, setLb] = useState(0); // log2 batch
  const b = 2 ** lb;
  const I = b; // BF16 weights: ≈ B FLOP per byte
  const W = 640, H = 290, L = 64, R = 18, T = 16, B = 48;
  const xr = [-0.3, 4], yr = [11, 15.3];
  const X = (v: number) => r1(L + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - L - R));
  const Y = (v: number) => r1(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - B));
  const att = (r: (typeof ROOFS)[number], i: number) => Math.min(r.peak, r.bw * i);
  const ticksX = [1, 10, 100, 1000, 10000];
  const ticksY = [1e11, 1e12, 1e13, 1e14, 1e15];
  return (
    <div>
      <Svg w={W} h={H} label="Rooflines of a Xeon with AVX-512, the same Xeon with AMX, and an H100, with the operating point of a weight matmul at a chosen batch size">
        {ticksX.map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{fmt(v)}</Label></g>)}
        {ticksY.map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 12} size={12} bold>arithmetic intensity (FLOP/byte) ≈ batch size</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>FLOP/s</text>
        {ROOFS.map((r) => {
          const ridge = r.peak / r.bw;
          const i0 = 10 ** xr[0], i1 = 10 ** xr[1];
          const d = `M${X(i0)},${Y(r.bw * i0)} L${X(Math.min(ridge, i1))},${Y(Math.min(r.peak, r.bw * i1))} L${X(i1)},${Y(Math.min(r.peak, r.bw * i1))}`;
          return (
            <g key={r.id}>
              <path d={d} fill="none" stroke={palette[r.tone]} strokeWidth={2.2} />
              <motion.circle r={6} fill={palette[r.tone]} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(I), cy: Y(att(r, I)) }} />
            </g>
          );
        })}
        <Label x={X(9000)} y={Y(ROOFS[2].peak) - 6} anchor="end" size={11} tone="plum">H100 989 TFLOP/s</Label>
        <Label x={X(9000)} y={Y(ROOFS[1].peak) + 15} anchor="end" size={11} tone="clay">AMX 262 TFLOP/s (on paper)</Label>
        <Label x={X(9000)} y={Y(ROOFS[0].peak) - 6} anchor="end" size={11} tone="blue">AVX-512 16 TFLOP/s</Label>
      </Svg>
      <div className="mt-3"><Slider label="Batch (tokens per weight read)" value={lb} min={0} max={12} onChange={setLb} format={() => String(b)} /></div>
      <Stats items={ROOFS.map((r) => [r.name.replace(" SXM", "").replace("Xeon 6980P, ", ""), `${fmt(att(r, I))}FLOP/s`] as [string, string])} />
      <p className="mt-2 text-center text-xs text-muted">
        One socket at the 2.0 GHz base clock, MRDIMM-8800 memory (≈ 845 GB/s); AMX peak is 1,024 BF16 FLOP per cycle per core. Ridge points: AVX-512 ≈ 19, AMX ≈ 310, H100 ≈ 295 FLOP/byte.
        Achieved AMX speeds are usually far below this paper peak.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Where should this model run?
 * ------------------------------------------------------------------------- */
const HW = [
  { id: "laptop", name: "Laptop CPU", bw: 89.6, cap: 32, peak: 1.0e12, note: "8 cores, AVX2, dual-channel DDR5-5600, 32 GB" },
  { id: "xavx", name: "Xeon 6980P (AVX-512)", bw: 845, cap: 1536, peak: 16.4e12, note: "one socket, 1.5 TB of MRDIMM-8800" },
  { id: "xamx", name: "Xeon 6980P (AMX)", bw: 845, cap: 1536, peak: 262e12, note: "same socket, AMX BF16/INT8 tiles" },
  { id: "h100", name: "H100", bw: 3350, cap: 80, peak: 989e12, note: "one GPU, 80 GB HBM3" },
];
const MDL = [
  { id: "8b", name: "Llama 3 8B", total: 8.03, active: 8.03 },
  { id: "70b", name: "Llama 3 70B", total: 70.6, active: 70.6 },
  { id: "dsv3", name: "DeepSeek-V3 (MoE)", total: 671, active: 37 },
];
const FMT = [
  { id: 16, name: "BF16" },
  { id: 8, name: "INT8" },
  { id: 4.5, name: "4-bit" },
];

function WhereToRun() {
  const [hw, setHw] = useState("xamx");
  const [md, setMd] = useState("dsv3");
  const [bits, setBits] = useState(4.5);
  const h = HW.find((x) => x.id === hw)!;
  const m = MDL.find((x) => x.id === md)!;
  const totalGB = (m.total * bits) / 8;
  const activeGB = (m.active * bits) / 8;
  const fits = totalGB <= h.cap * 0.9;
  const tok = h.bw / activeGB;
  const prefill = (2 * m.active * 1e9 * 2000) / h.peak; // seconds for a 2,000-token prompt at peak
  const fmtS = (s: number) => (s < 1 ? `${(s * 1000).toFixed(0)} ms` : `${s.toFixed(1)} s`);
  const W = 640, BL = 150, BW = 460;
  const capFrac = Math.min(1, totalGB / h.cap);
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Hardware" value={hw} onChange={setHw} options={HW.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Model" value={md} onChange={setMd} options={MDL.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Weights" value={bits} onChange={setBits} options={FMT.map((x) => ({ value: x.id, label: x.name }))} />
      </div>
      <Svg w={W} h={110} label="How much of the hardware's memory the model's weights fill">
        <Label x={BL - 10} y={40} anchor="end" size={12} bold tone="ink">memory used</Label>
        <rect x={BL} y={24} width={BW} height={26} rx={6} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={BL} y={24} height={26} rx={6} initial={false} animate={{ width: r1(capFrac * BW) }} fill={palette[fits ? "sage" : "clay"]} fillOpacity={0.6} />
        <Label x={BL} y={72} anchor="start" size={12} tone={fits ? "sage" : "clay"} bold>
          {fits ? `${totalGB.toFixed(0)} GB of weights in ${h.cap.toLocaleString("en-US")} GB: fits` : `${totalGB.toFixed(0)} GB of weights > ${h.cap} GB: does not fit`}
        </Label>
        <Label x={BL} y={96} anchor="start" size={11}>{h.note}</Label>
      </Svg>
      <Stats items={[
        ["Decode ceiling, 1 user", fits ? `${tok.toFixed(tok < 10 ? 1 : 0)} tok/s` : "—"],
        ["Bytes read per token", `${activeGB.toFixed(1)} GB`],
        ["2,000-token prefill at peak", fits ? fmtS(prefill) : "—"],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        Ceilings from bandwidth ÷ active weight bytes and FLOPs ÷ peak compute. Real systems are slower (often 2–5× for prefill on CPUs); 4-bit ≈ 4.5 bits per weight with scales.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        Everything in the last three chapters squeezed more out of the same basic machine: wider vectors, smarter use of caches, more cores. Even so, a
        whole 128-core server socket reaches only about 16–26 TFLOP/s of FP32 on paper, while a single H100 offers about 989 TFLOP/s of dense BF16. GPUs got
        there with <em>tensor cores</em>, small units that multiply whole blocks of a matrix in one go. Since 2023, CPUs have been growing their own.
      </p>
      <p>
        Intel added <strong>AMX</strong> (Advanced Matrix Extensions) to its Xeons, and Arm defined <strong>SME</strong> (Scalable Matrix Extension), now
        shipping in Apple&apos;s M4 and in Arm&apos;s latest phone cores. This chapter shows why a matrix instruction can do hundreds of times more work than a
        vector one, walks through an AMX kernel and an SME outer product step by step, and then uses the roofline to answer the practical question: when is a
        CPU actually the right place to run a model?
      </p>

      <h2>Why vectors run out of steam</h2>
      <p>
        Look at what one vector FMA does with its inputs. It reads 16 values of <Tex>{"a"}</Tex> and 16 of <Tex>{"b"}</Tex> and does 16 multiply-adds: each
        input is used <em>once</em>. Everything that makes a core expensive (fetching, decoding, scheduling, reading the register file) is paid for those 16
        multiply-adds. To go faster with vectors you need wider registers, more pipes, or both, and each of those grows the costly parts too.
      </p>

      <Figure title="From one cell to a whole tower" caption="Drag to turn. Each small cell is one multiply-add. Switch between the three."><OneInstruction /></Figure>
      <p>
        Matrix multiplication offers far more reuse than that. Recall from <em>Matrix multiplication, the core operation</em> that every element of A meets a
        whole row of B. A hardware unit that exploits this inside one instruction can do far more arithmetic per value it reads. There are two shapes of such
        instructions: an <strong>outer product</strong>, which takes two vectors and adds every pairwise product into a square tile (what SME does), and a
        <strong> tile multiply</strong>, which takes two small matrices and adds their full product into a third (what AMX does).
      </p>
      <Figure title="A tile does 16 times more per value read" caption="Switch between the three instruction types. Notice how the multiply-adds per value read jump from 0.5 to 8: the same input bandwidth feeds 16× more arithmetic.">
        <WorkPerInstr />
      </Figure>
      <Analogy title="Shaking hands">
        <p>
          Put 16 people in a line facing another line of 16. If each person only shakes hands with the one opposite (a vector FMA), you get 16 handshakes. If
          everybody shakes hands with everybody in the other line (an outer product), you get 256, from the same 32 people. The people are the values you had to
          fetch; the handshakes are multiply-adds. Matrix units are machines for arranging everybody-meets-everybody.
        </p>
      </Analogy>

      <h2>Intel AMX: eight tiles and one big instruction</h2>
      <p>
        AMX arrived with 4th-generation Xeon Scalable (Sapphire Rapids) in January 2023 and is in every Xeon since, including Xeon 6. It adds three things to
        each core:
      </p>
      <ul>
        <li><strong>Eight tile registers</strong>, <code>tmm0</code> to <code>tmm7</code>, each up to 16 rows of 64 bytes (1 KB). That is 8 KB of new register storage per core, compared with 2 KB for all 32 AVX-512 registers.</li>
        <li>A <strong>tile configuration</strong>, loaded with <code>LDTILECFG</code>, that sets each tile&apos;s rows and bytes per row.</li>
        <li>A matrix unit called <strong>TMUL</strong> and instructions that drive it, such as <code>TDPBF16PS</code> (BF16 inputs, FP32 accumulators) and <code>TDPBSSD</code> (signed INT8 inputs, INT32 accumulators). Xeon 6 adds <code>TDPFP16PS</code> for FP16.</li>
      </ul>
      <p>
        One <code>TDPBF16PS</code> takes a 16 × 32 BF16 tile of A and a 32 × 16 tile of B and adds their product into a 16 × 16 FP32 tile of C:
        16 × 16 × 32 = <strong>8,192 multiply-adds</strong> in a single instruction. The TMUL completes 1,024 BF16 FLOPs (or 2,048 INT8 operations) per cycle
        per core, 16 times the 64 FP32 FLOPs per cycle of two AVX-512 FMA pipes.
      </p>
      <Figure title="The answer tiles stay in place" caption="Step through a typical AMX inner loop. Notice that the four C tiles never leave the tile registers until the very end, and each loaded A and B tile is used twice.">
        <Stepper
          steps={[
            { title: "Configure the tiles", text: "LDTILECFG reads a 64-byte description: for each of the eight tiles, how many rows (up to 16) and bytes per row (up to 64). It is done once per kernel." },
            { title: "Load two tiles of activations", text: "TILELOADD copies a 16 × 32 BF16 block of A (16 rows of 64 bytes, with a given stride between rows) into tmm0, and another into tmm1." },
            { title: "Load two tiles of weights", text: "Two 32 × 16 blocks of B go into tmm2 and tmm3. They were pre-packed at load time into the VNNI pair layout shown in the next figure, so each is a plain 16-row load." },
            { title: "One tile multiply", text: <>TDPBF16PS tmm4, tmm0, tmm2 computes C00 += A0 · B0: 8,192 multiply-adds, accumulating in FP32 inside tmm4.</> },
            { title: "Four multiplies, then the next K step", text: "C00 += A0·B0, C01 += A0·B1, C10 += A1·B0, C11 += A1·B1. Load the next K slice of A and B and repeat. This 2 × 2 blocking is the register-tile idea from the chapter on caches and data layout, one level up." },
            { title: "Store the results", text: "When K is exhausted, TILESTORED writes the four C tiles (a 32 × 32 FP32 block) back to memory, where AVX-512 code can add a bias or apply an activation." },
          ]}
          render={(s) => <AmxDiagram step={s} />}
        />
      </Figure>
      <p>
        One detail makes AMX different from a plain matrix multiply: the layout of B. The TMUL computes, for each output, dot products of <em>pairs</em> of
        BF16 values (or quadruples of INT8), exactly like the VNNI instructions in <em>SIMD: one instruction, many numbers</em>. So each row of a B tile must hold the pair{" "}
        <Tex>{"(B_{k,n}, B_{k+1,n})"}</Tex> side by side for every column <Tex>{"n"}</Tex>. A 32 × 16 BF16 block of B becomes 16 rows of 32 values.
      </p>
      <Figure title="Pair the values before the multiply" caption="Switch to the packed layout and watch the cells move. Notice that the two values each column needs for one pair step end up adjacent, so every 32-bit slot of a tile row feeds one output column.">
        <VnniLayout />
      </Figure>
      <Code title="the core of an AMX BF16 kernel (C intrinsics, simplified)">{`
#include <immintrin.h>
// Linux: a process must first ask for permission to use the 8 KB of tile state:
//   syscall(SYS_arch_prctl, ARCH_REQ_XCOMP_PERM, XFEATURE_XTILEDATA);

_tile_loadconfig(&cfg);                  // rows / bytes-per-row for tmm0..tmm7
_tile_zero(4); _tile_zero(5); _tile_zero(6); _tile_zero(7);
for (int k = 0; k < K; k += 32) {
  _tile_loadd(0, A + 0  * lda + k, lda * 2);   // A0: 16 x 32 bf16
  _tile_loadd(1, A + 16 * lda + k, lda * 2);   // A1
  _tile_loadd(2, Bp + (k / 2) * 64,      128); // B0: pre-packed pairs
  _tile_loadd(3, Bp + (k / 2) * 64 + 32, 128); // B1
  _tile_dpbf16ps(4, 0, 2);  _tile_dpbf16ps(5, 0, 3);   // C00, C01
  _tile_dpbf16ps(6, 1, 2);  _tile_dpbf16ps(7, 1, 3);   // C10, C11
}
_tile_stored(4, C, ldc * 4);  /* ... and tiles 5, 6, 7 */
_tile_release();`}</Code>
      <Callout kind="warn" title="AMX in practice">
        The 1,024-FLOP-per-cycle figure assumes the tiles are always fed. Each tile multiply needs 2 KB of fresh A and B every few instructions, which must
        come from L1 or L2, and the instruction has a fixed start-up cost that only pays off on big tiles. KTransformers, an engine that uses AMX for MoE
        experts, reports about 21 TFLOP/s BF16 from its tuned kernel on a 4th-gen Xeon, far below the paper peak but around 4× PyTorch&apos;s generic AMX
        path. It also <em>switches AMX off</em> when an expert sees only a few tokens, falling back to AVX-512, because a nearly empty tile wastes the unit.
      </Callout>

      <h2>Arm SME: outer products into a big accumulator</h2>
      <p>
        Arm took a different route. SME adds a <strong>streaming mode</strong> (entered with <code>SMSTART</code>) with its own vector length, and a large
        two-dimensional register called <strong>ZA</strong>. ZA is square: if a streaming vector is <Tex>{"S"}</Tex> bytes, ZA is <Tex>{"S \\times S"}</Tex>{" "}
        bytes. Apple&apos;s M4 uses 512-bit streaming vectors, so ZA is 64 × 64 bytes = 4 KB, viewed for FP32 as four 16 × 16 tiles, ZA0 to ZA3.
      </p>
      <p>
        The key instruction is <code>FMOPA</code>, floating-point outer product and accumulate: take a vector <Tex>{"a"}</Tex> (a column of A) and a vector{" "}
        <Tex>{"b"}</Tex> (a row of B) and add <Tex>{"a\\,b^{\\top}"}</Tex> into a tile. A matrix product is just a sum of such outer products, one per value
        of <Tex>{"k"}</Tex>:
      </p>
      <Tex block>{"C = \\sum_{k} A_{:,k}\\, B_{k,:}"}</Tex>
      <Figure title="Each step adds a whole layer" caption="Step through three outer products on a small 4 × 4 example. Notice that each step adds a whole layer to every cell of C at once, and that C never leaves the accumulator until the end. The last step shows the real size on an M4.">
        <Stepper
          steps={[
            { title: "Start with ZA = 0", text: "A is 4 × 3, B is 3 × 4, so C is 4 × 4 and needs 3 outer products (one per k)." },
            { title: "FMOPA with k = 0", text: "Column 0 of A times row 0 of B: every cell gets A[i][0] × B[0][j]. 16 multiply-adds from 8 input values." },
            { title: "FMOPA with k = 1", text: "Column 1 of A times row 1 of B is added on top. Cells whose product is zero do not change." },
            { title: "FMOPA with k = 2", text: "After the last outer product, ZA holds exactly C = A·B. Check one cell: C[1][0] = 3·2 + 1·1 + 1·0 = 7." },
            { title: "The real thing", text: "With 512-bit vectors, one FMOPA multiplies 16 FP32 values by 16 others: 256 multiply-adds into a 16 × 16 tile. Four tiles in ZA let a kernel keep a 32 × 32 block of C in place." },
          ]}
          render={(s) => <SmeDiagram step={s} />}
        />
      </Figure>
      <p>
        How fast is it? The authors of the paper &ldquo;Hello SME!&rdquo; measured about <strong>2,000 GFLOP/s</strong> of FP32 <code>FMOPA</code> from one M4
        performance core, and the same for BF16 and FP16 inputs with FP32 accumulation. The core&apos;s ordinary NEON units manage roughly 140 GFLOP/s of
        FP32 by the peak formula (4 pipes × 4 lanes × 2 × 4.4 GHz), so SME is more than ten times faster. There is a catch: on the M4 the SME unit is
        <strong> shared by a cluster of cores</strong>, not one per core. One thread can saturate it, and adding threads in the same cluster adds almost nothing.
      </p>
      <DataTable
        head={["", "Intel AMX", "Arm SME (Apple M4)"]}
        rows={[
          ["Shipping since", "Xeon Sapphire Rapids, 2023", "Apple M4, 2024; Arm C1 cores (SME2), 2025"],
          ["New storage", "8 tiles × 1 KB", "ZA: S × S bytes (4 KB on M4)"],
          ["Core instruction", "tile × tile (TDPBF16PS, TDPBSSD)", "outer product (FMOPA, BFMOPA, SMOPA)"],
          ["Per instruction (BF16 / FP32)", "16 × 16 × 32 = 8,192 MACs", "16 × 16 = 256 MACs"],
          ["Where the unit sits", "one TMUL per core", "one SME unit per cluster (M4)"],
          ["Peak (on paper or measured)", "1,024 BF16 FLOP/cycle/core", "≈ 2 TFLOP/s FP32 per P-cluster (measured)"],
        ]}
      />
      <p>
        Apple&apos;s M1 to M3 already had a similar, undocumented matrix coprocessor (confusingly also nicknamed &ldquo;AMX&rdquo;), reachable only through
        Apple&apos;s Accelerate library. SME is the standard, documented version of the same idea, and SME2, which adds multi-vector instructions useful for
        quantized inference, is in Arm&apos;s C1 cores used in 2025 flagship phones. AMD&apos;s current EPYC and Ryzen chips have no matrix unit of this
        kind; they rely on AVX-512.
      </p>

      <h2>How much faster, in one picture</h2>
      <Figure title="Two big jumps: vectors, then tiles" caption="Operations per cycle for one core, by unit (log scale). Notice the two big jumps: from scalar to vector, and from vector to tile.">
        <Bars log format={(v) => v.toLocaleString("en-US")} items={[
          { label: "Scalar FP32 FMA (2 pipes)", value: 4, tone: "muted" as Tone, note: "2 pipes × 1 lane × 2 FLOP" },
          { label: "AVX-512 FP32 FMA (2 pipes)", value: 64, tone: "blue", note: "2 pipes × 16 lanes × 2 FLOP" },
          { label: "AVX-512 VNNI INT8 (2 pipes)", value: 256, tone: "sage", note: "2 × 64 multiply-adds × 2 ops" },
          { label: "AMX BF16", value: 1024, tone: "clay", note: "Intel: 1,024 BF16 FLOP per cycle per core" },
          { label: "AMX INT8", value: 2048, tone: "clay", note: "Intel: 2,048 INT8 operations per cycle per core" },
        ]} />
      </Figure>

      <h2>Matrix units and the roofline</h2>
      <p>
        Here is the catch that decides everything else. A matrix unit raises the <em>compute</em> roof. It does nothing to the <em>memory</em> roof. Recall
        from <em>The roofline model</em> that attainable speed is <Tex>{"\\min(P,\\; B \\times I)"}</Tex>. Batch-1 decode reads every weight once per token,
        an intensity of about 1 FLOP per byte in BF16, far left of any ridge. For decode, AMX and SME change almost nothing.
      </p>
      <p>
        Worked example, one Xeon 6980P socket at its 2.0 GHz base clock: AVX-512 gives 128 × 64 × 2.0 × 10⁹ ≈ 16 TFLOP/s; AMX gives 128 × 1,024 × 2.0 × 10⁹ ≈
        262 TFLOP/s on paper. With MRDIMM-8800 (a faster kind of server memory), bandwidth is about 845 GB/s. The ridge moves from about 19 FLOP/byte to about 310, which is in the same
        place as an H100&apos;s (about 295). The CPU&apos;s roof now has a GPU-like shape, but a much lower memory slope.
      </p>
      <Figure title="AMX helps only with a batch" caption="Drag the batch size from 1 upwards. Notice that at batch 1 all three dots are pinned to their memory slopes (the two Xeon dots coincide), and AMX only pulls away from AVX-512 once the batch reaches the tens.">
        <CpuRoofline />
      </Figure>
      <Picture>
        <p>
          Picture the CPU roofline as a house whose sloping roof stayed where it was while the flat part was raised sixteen-fold. Work that lived on the slope
          (decode, one user) sees no change. Work that was pressed against the old flat ceiling (prefill, big batches, embeddings of long documents) suddenly has
          much more headroom. A matrix unit is a prefill accelerator.
        </p>
      </Picture>

      <Quiz
        q="A server switches its batch-1 decode from AVX-512 to AMX kernels. Roughly how much faster will token generation get?"
        choices={["About 16×", "About 4×", "Hardly at all", "It gets slower by 16×"]}
        answer={2}
        explain="Batch-1 decode is about 1 FLOP per byte, deep in the memory-bound region. Time per token is weight bytes ÷ bandwidth, which AMX does not change. Prefill, where intensity is in the hundreds, is what speeds up."
      />

      <h2>When is a CPU the right place to run a model?</h2>
      <p>
        You now have every piece needed to answer this honestly. A CPU server loses on bandwidth: about 0.6–0.85 TB/s per socket against 3.35 TB/s for an
        H100. It wins on <strong>capacity</strong> and <strong>availability</strong>: a socket can hold a terabyte or more of ordinary DRAM, it is already in
        every data centre and laptop, and it needs no separate device. With AMX or SME it is no longer hopeless at prefill.
      </p>
      <Figure title="The fastest chip is the one that fits the model" caption="Pick hardware, a model and a weight format. Notice that the H100 is fastest whenever the model fits, but DeepSeek-V3 does not fit in 80 GB, while a Xeon socket holds it and, because only 37B parameters are active per token, still decodes at a usable speed.">
        <WhereToRun />
      </Figure>
      <p>Putting it together, a CPU is a sensible home for inference when:</p>
      <ul>
        <li><strong>The model is small</strong> (small language models, or models that label or search text) and the traffic is modest: the CPU is already there, and latency is fine.</li>
        <li><strong>The model is huge but sparse</strong>: MoE models such as DeepSeek-V3 read only their active experts per token. Engines like KTransformers keep attention and shared layers on a GPU and run the routed experts on the CPU with AMX, so a single workstation can serve a 671B-parameter model.</li>
        <li><strong>It is one user on a laptop or phone</strong>: batch 1 is memory-bound anyway, so what matters is bandwidth per dollar and per watt, and the CPU (or SME unit) shares the memory you already have. The lesson <em>Running on your own device</em> in Part D continues this story.</li>
        <li><strong>GPUs are scarce or the load is spiky</strong>: idle CPU capacity is cheaper than a GPU waiting for requests.</li>
      </ul>
      <p>
        And it is the wrong home when you need high throughput for many users on a dense model: batching raises intensity until the GPU&apos;s much higher roof
        and four-times-faster memory win by a wide margin.
      </p>
      <Callout>
        Matrix units make CPUs good at the compute-bound half of inference (prefill and large batches) but cannot help the memory-bound half (decode). Choose a
        CPU for capacity, sparsity, availability or a single local user; choose a GPU when many users share a dense model.
      </Callout>

      <Quiz
        q="DeepSeek-V3 (671B total, 37B active parameters) in a 4-bit format is about 380 GB. Why can a single Xeon socket with 845 GB/s decode it at a usable speed for one user?"
        choices={[
          "Because AMX makes decode compute-bound",
          "Because each token only reads the active ~21 GB of weights, so the ceiling is about 845 ÷ 21 ≈ 40 tokens/s, and the full 380 GB fits in DRAM",
          "Because the whole model fits in the L3 cache",
          "Because CPUs have more bandwidth than GPUs",
        ]}
        answer={1}
        explain="Decode reads only the experts a token is routed to (plus shared layers), about 37B × 4.5 bits ≈ 21 GB. Bandwidth ÷ bytes gives a ceiling around 40 tokens/s. The capacity to hold all 380 GB is the CPU's real advantage; a single 80 GB GPU cannot hold it at all."
      />

      <Recap items={[
        <>A vector FMA uses each input once; an outer product (SME) or tile multiply (AMX) uses each input many times, so one instruction does 256 to 8,192 multiply-adds.</>,
        <>AMX: 8 tile registers of 1 KB, a tile multiply unit doing 1,024 BF16 FLOP or 2,048 INT8 ops per cycle per core, with B packed in VNNI pair layout.</>,
        <>SME: a streaming mode and a square ZA accumulator (4 KB on M4) updated by outer products; about 2 TFLOP/s FP32 measured from one M4 cluster&apos;s shared unit.</>,
        <>Matrix units raise the compute roof, not the memory roof: they speed up prefill and batched work, not batch-1 decode.</>,
        <>CPUs make sense for small models, huge sparse MoE models that need capacity, single local users and spare capacity; GPUs win for many users on dense models.</>,
      ]} />
      <p>
        You now know how a CPU runs a model: wide lanes, data kept close, work shared between cores, a matrix unit for the heavy sums, and a memory
        system that still sets the pace of decode.
      </p>
      <p>Next: <em>SIMT, warps and SMs</em>, because a GPU takes the same ideas and organises them in a very different way.</p>
    </>
  );
}
