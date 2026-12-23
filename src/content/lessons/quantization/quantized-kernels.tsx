"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* Llama 3 8B, H100 SXM (dense peaks, datasheet). Weight matmuls only. */
const P8B = 8.03e9;
const H100 = { name: "H100", bf16: 989e12, fp8: 1979e12, fp4: 0, bw: 3.35e12 };
const B200 = { name: "B200", bf16: 2250e12, fp8: 4500e12, fp4: 9000e12, bw: 8e12 };
const fmtT = (s: number) => (s >= 1e-3 ? `${(s * 1e3).toFixed(s >= 1e-2 ? 1 : 2)} ms` : `${(s * 1e6).toFixed(0)} µs`);

/* ----------------------------------------------------------------------------
 * 1. Decode vs prefill: which bar shrinks when weights go to 4 bits.
 * ------------------------------------------------------------------------- */
const JOBS = [
  { id: "d1", label: "Decode, 1 user", tokens: 1 },
  { id: "d64", label: "Decode, 64 users", tokens: 64 },
  { id: "pre", label: "Prefill, 2,048 tokens", tokens: 2048 },
];
function PhaseBars() {
  const [job, setJob] = useState("d1");
  const [w, setW] = useState<"bf16" | "int4">("bf16");
  const j = JOBS.find((x) => x.id === job)!;
  const flops = 2 * P8B * j.tokens;
  const bytesOf = (k: "bf16" | "int4") => (k === "bf16" ? 2 : 4.25 / 8) * P8B;
  const tc = flops / H100.bf16;
  const tm = bytesOf(w) / H100.bw;
  const tBf = Math.max(tc, bytesOf("bf16") / H100.bw);
  const t = Math.max(tc, tm);
  const scale = Math.max(tc, bytesOf("bf16") / H100.bw);
  const L = 150, BW = 440;
  const bar = (y: number, label: string, v: number, tone: Tone, note: string) => (
    <g>
      <Label x={L - 10} y={y + 18} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={L} y={y} width={BW} height={28} rx={6} fill={palette.sunken} />
      <motion.rect x={L} y={y} height={28} rx={6} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, (v / scale) * BW) }} transition={{ duration: 0.5 }} />
      <Label x={L + 6} y={y + 46} anchor="start" size={11}>{note}: {fmtT(v)}</Label>
    </g>
  );
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Job" value={job} onChange={setJob} options={JOBS.map((x) => ({ value: x.id, label: x.label }))} />
        <Choice label="Weights" value={w} onChange={setW} options={[{ value: "bf16", label: "BF16 (16 bits)" }, { value: "int4", label: "INT4 + scales (4.25 bits)" }]} />
      </div>
      <Svg w={640} h={190} label="Arithmetic time and weight-reading time for the chosen job; the longer bar sets the step time">
        {bar(16, "Arithmetic", tc, "clay", `${(flops / 1e12).toFixed(2)} TFLOP ÷ 989 TFLOP/s`)}
        {bar(86, "Read weights", tm, "ochre", `${(bytesOf(w) / 1e9).toFixed(1)} GB ÷ 3.35 TB/s`)}
        <Label x={320} y={172} size={13} tone="ink" bold>Step time ≈ {fmtT(t)} · limited by {tm > tc ? "memory" : "arithmetic"}</Label>
      </Svg>
      <Stats items={[["Step time, BF16", fmtT(tBf)], ["Step time, now", fmtT(t)], ["Speedup from 4-bit", `${(tBf / t).toFixed(2)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Llama 3 8B weight matmuls on one H100 (989 TFLOP/s dense BF16, 3.35 TB/s). Ideal times; attention and KV-cache traffic left out.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Where the dequantization happens: in HBM or on the chip.
 * ------------------------------------------------------------------------- */
type Path = "bf16" | "naive" | "fused";
function DequantWhere() {
  const [p, setP] = useState<Path>("naive");
  const w4 = (4.25 / 8) * P8B / 1e9, w16 = 2 * P8B / 1e9;
  const flows: Record<Path, { label: string; gb: number; dir: "r" | "w"; tone: Tone }[]> = {
    bf16: [{ label: `read BF16 weights ${w16.toFixed(1)} GB`, gb: w16, dir: "r", tone: "ochre" }],
    naive: [
      { label: `1. read INT4 ${w4.toFixed(1)} GB`, gb: w4, dir: "r", tone: "ochre" },
      { label: `2. write BF16 copy ${w16.toFixed(1)} GB`, gb: w16, dir: "w", tone: "clay" },
      { label: `3. read BF16 copy ${w16.toFixed(1)} GB`, gb: w16, dir: "r", tone: "ochre" },
    ],
    fused: [{ label: `read INT4 ${w4.toFixed(1)} GB, unpack in registers`, gb: w4, dir: "r", tone: "sage" }],
  };
  const f = flows[p];
  const total = f.reduce((a, x) => a + x.gb, 0);
  return (
    <div>
      <Choice value={p} onChange={setP} options={[
        { value: "bf16", label: "BF16 weights" },
        { value: "naive", label: "INT4, separate dequant kernel" },
        { value: "fused", label: "INT4, dequant inside the GEMM" },
      ]} />
      <Svg w={640} h={240} label="Traffic between HBM and the GPU chip for three ways of using the weights">
        <rect x={16} y={30} width={150} height={170} rx={12} fill={palette.ochre} fillOpacity={0.08} stroke={palette.ochre} />
        <Label x={91} y={54} size={12} tone="ink" bold>HBM</Label>
        <Label x={91} y={72} size={11}>3.35 TB/s</Label>
        <rect x={474} y={30} width={150} height={170} rx={12} fill={palette.clay} fillOpacity={0.08} stroke={palette.clay} />
        <Label x={549} y={54} size={12} tone="ink" bold>GPU chip</Label>
        <Label x={549} y={72} size={11}>SMs, tensor cores</Label>
        {f.map((x, i) => {
          const y = 100 + i * 36;
          const sw = 2 + (x.gb / w16) * 10;
          return (
            <motion.g key={`${p}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.35 }}>
              <line x1={x.dir === "r" ? 172 : 468} x2={x.dir === "r" ? 452 : 188} y1={y} y2={y} stroke={palette[x.tone]} strokeWidth={sw} strokeOpacity={0.55} />
              <polygon points={x.dir === "r" ? `450,${(y - sw / 2 - 4).toFixed(1)} 466,${y} 450,${(y + sw / 2 + 4).toFixed(1)}` : `190,${(y - sw / 2 - 4).toFixed(1)} 174,${y} 190,${(y + sw / 2 + 4).toFixed(1)}`} fill={palette[x.tone]} fillOpacity={0.75} />
              <Label x={320} y={y - sw / 2 - 5} size={11} tone="ink">{x.label}</Label>
            </motion.g>
          );
        })}
        <Label x={320} y={228} size={13} tone="ink" bold>HBM traffic per decode step: {total.toFixed(1)} GB → {fmtT(total * 1e9 / H100.bw)}</Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Llama 3 8B, one decode step, H100 bandwidth. Line thickness is proportional to bytes moved.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. One tile's journey through a fused W4A16 GEMM.
 * ------------------------------------------------------------------------- */
function FusedStepper() {
  const steps = [
    { title: "Copy a tile of packed weights into shared memory", text: <>A thread block asks the copy engine (cp.async or TMA, from <em>HBM controllers and async copy</em>) to fetch the next tile: for example 64 × 256 weights packed eight per 32-bit word, plus their group scales. Only 4.25 bits per weight cross the HBM bus.</> },
    { title: "Load packed words into registers", text: <>Each thread pulls a few 32-bit words into its registers. Because the weights were shuffled offline into the exact order the tensor-core fragments need, one wide load gives each thread precisely the weights it will multiply, with no shuffling at run time.</> },
    { title: "Unpack: 4-bit codes to FP16", text: <>A few integer instructions per word split out the eight 4-bit codes and turn each into an FP16 number (the bit trick in the next figure). This happens in registers, right next to the tensor cores; the BF16 version of the weights never exists in memory.</> },
    { title: "Apply zero point and group scale", text: <>w = (code − zero) × scale, one fused multiply-add per pair of weights. The scale is shared by a group of 128 weights, so it is loaded once and reused.</> },
    { title: "Tensor-core multiply in FP16", text: <>The now-FP16 weight fragment and the FP16 activation fragment go into an ordinary mma instruction (from <em>Tensor cores and mixed precision</em>), accumulating in FP32. From here on it is a normal GEMM.</> },
    { title: "Overlap: the next tile is already on its way", text: <>While the tensor cores work on tile k, tile k+1 (and k+2, k+3) are being copied in. When this pipeline is deep enough, HBM never idles, and the unpacking cost hides behind the memory time.</> },
  ];
  const stages: { x: number; label: string; sub: string; tone: Tone; on: number[] }[] = [
    { x: 10, label: "HBM", sub: "INT4 packed", tone: "ochre", on: [0, 5] },
    { x: 136, label: "shared mem", sub: "tile k, k+1…", tone: "blue", on: [0, 1, 5] },
    { x: 262, label: "registers", sub: "packed words", tone: "plum", on: [1, 2, 3] },
    { x: 388, label: "→ FP16", sub: "× scale", tone: "sage", on: [2, 3] },
    { x: 514, label: "tensor core", sub: "FP16 × FP16", tone: "clay", on: [4, 5] },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={170} label="Pipeline of a fused dequantizing GEMM: HBM, shared memory, registers, conversion to FP16, tensor core">
        {stages.map((st, i) => (
          <g key={st.label}>
            <motion.g initial={false} animate={{ opacity: st.on.includes(s) ? 1 : 0.28 }}>
              <rect x={st.x} y={50} width={114} height={62} rx={10} fill={palette[st.tone]} fillOpacity={0.14} stroke={palette[st.tone]} strokeWidth={1.5} />
              <text x={st.x + 57} y={78} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{st.label}</text>
              <text x={st.x + 57} y={96} textAnchor="middle" fontSize={11} fill={palette.muted}>{st.sub}</text>
            </motion.g>
            {i < 4 && <line x1={st.x + 116} x2={st.x + 132} y1={81} y2={81} stroke={palette.muted} strokeWidth={1.6} markerEnd="url(#arrow)" />}
          </g>
        ))}
        <Label x={130} y={34} size={11} tone="ochre">4.25 bits/weight over the bus</Label>
        <Label x={450} y={34} size={11} tone="sage">16 bits only inside the chip</Label>
        {s === 5 && (
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <rect x={10} y={128} width={240} height={22} rx={5} fill={palette.ochre} fillOpacity={0.3} />
            <Label x={130} y={143} size={11} tone="ink">loading tile k+1</Label>
            <rect x={262} y={128} width={366} height={22} rx={5} fill={palette.clay} fillOpacity={0.3} />
            <Label x={445} y={143} size={11} tone="ink">computing tile k (same moment)</Label>
          </motion.g>
        )}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. The FP16 "magic number" trick that turns a nibble into a float.
 * ------------------------------------------------------------------------- */
function NibbleTrick() {
  const [n, setN] = useState(11);
  const scale = 0.013, zero = 8;
  const bits = (0x6400 | n).toString(2).padStart(16, "0").split("");
  const val = (n - zero) * scale;
  const tone = (i: number): Tone => (i === 0 ? "muted" : i <= 5 ? "plum" : i >= 12 ? "clay" : "blue");
  return (
    <div>
      <Svg w={640} h={210} label="The 16 bits of an FP16 number: exponent fixed so that the low mantissa bits hold the 4-bit code directly">
        <Label x={20} y={26} anchor="start" size={12} tone="ink" bold>FP16 bits of 0x6400 | code</Label>
        {bits.map((b, i) => (
          <g key={i}>
            <motion.rect x={20 + i * 37} y={38} width={33} height={36} rx={5} initial={false}
              animate={{ fill: palette[tone(i)], fillOpacity: i >= 12 ? 0.35 : 0.14 }} stroke={palette[tone(i)]} />
            <text x={36.5 + i * 37} y={62} textAnchor="middle" fontSize={15} fontWeight={600} fill={palette.ink}>{b}</text>
          </g>
        ))}
        <Label x={36} y={92} size={11}>sign</Label>
        <Label x={20 + 3 * 37 + 16} y={92} size={11} tone="plum">exponent = 2¹⁰</Label>
        <Label x={20 + 8.5 * 37 + 16} y={92} size={11} tone="blue">mantissa (step of 1 at this exponent)</Label>
        <Label x={20 + 13.5 * 37 + 16} y={108} size={11} tone="clay">code</Label>
        <Label x={20} y={138} anchor="start" size={13} tone="ink">as an FP16 number this is 1024 + {n} = {1024 + n}</Label>
        <Label x={20} y={162} anchor="start" size={13} tone="ink">subtract 1024 + zero ({1024 + zero}): {1024 + n} − {1024 + zero} = {n - zero}</Label>
        <Label x={20} y={186} anchor="start" size={13} tone="ink">multiply by the group scale {scale}: weight = <tspan fontWeight={700} fill={palette.clay}>{val.toFixed(3)}</tspan></Label>
      </Svg>
      <div className="mt-3"><Slider label="4-bit code" value={n} min={0} max={15} onChange={setN} format={(v) => `${v} (0b${v.toString(2).padStart(4, "0")})`} /></div>
      <p className="mt-2 text-center text-xs text-muted">No int-to-float conversion instruction is needed: one bitwise OR (real kernels place two codes at once with a single <code>lop3</code>) and one fused multiply-add per pair of weights. Scale and zero point are illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The batch-size crossover.
 * ------------------------------------------------------------------------- */
type Fmt = { id: string; name: string; bpw: number; peak: (c: typeof H100) => number; tone: Tone; overhead?: boolean };
const FORMATS: Fmt[] = [
  { id: "bf16", name: "BF16", bpw: 16, peak: (c) => c.bf16, tone: "muted" },
  { id: "w4a16", name: "W4A16 (INT4 weights, FP16 math)", bpw: 4.25, peak: (c) => c.bf16, tone: "clay", overhead: true },
  { id: "fp8", name: "W8A8 FP8", bpw: 8.03, peak: (c) => c.fp8, tone: "blue" },
  { id: "nvfp4", name: "W4A4 NVFP4", bpw: 4.5, peak: (c) => c.fp4, tone: "sage" },
];
function Crossover() {
  const [chip, setChip] = useState<"h100" | "b200">("h100");
  const [lb, setLb] = useState(0);
  const [ov, setOv] = useState(15);
  const c = chip === "h100" ? H100 : B200;
  const fmts = FORMATS.filter((f) => f.peak(c) > 0);
  const time = (f: Fmt, B: number) => Math.max((2 * P8B * B) / (f.peak(c) / (f.overhead ? 1 + ov / 100 : 1)), (P8B * f.bpw / 8) / c.bw);
  const sp = (f: Fmt, B: number) => time(FORMATS[0], B) / time(f, B);
  const W = 640, H = 300, L = 50, R = 20, T = 20, Bm = 46;
  const X = (lg: number) => +(L + (lg / 12) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - v / 4.5) * (H - T - Bm)).toFixed(1);
  const curve = (f: Fmt) => Array.from({ length: 121 }, (_, i) => { const lg = i / 10; return `${i ? "L" : "M"} ${X(lg)} ${Y(sp(f, 2 ** lg))}`; }).join(" ");
  const B = 2 ** lb;
  return (
    <div>
      <Choice value={chip} onChange={setChip} options={[{ value: "h100", label: "H100 (Hopper)" }, { value: "b200", label: "B200 (Blackwell)" }]} />
      <Svg w={W} h={H} label="Speedup over BF16 versus batch size for several quantization schemes">
        {[0, 1, 2, 3, 4].map((v) => (
          <g key={v}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={v === 1 ? 0.9 : 0.3} />
            <Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}×</Label>
          </g>
        ))}
        {[0, 2, 4, 6, 8, 10, 12].map((lg) => <Label key={lg} x={X(lg)} y={H - Bm + 16} size={11}>{2 ** lg}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>batch size (tokens per weight read, log scale)</Label>
        {fmts.slice(1).map((f) => <path key={f.id} d={curve(f)} fill="none" stroke={palette[f.tone]} strokeWidth={2.5} />)}
        <motion.line initial={false} animate={{ x1: X(lb), x2: X(lb) }} y1={T} y2={H - Bm} stroke={palette.ink} strokeDasharray="4 4" />
        {fmts.slice(1).map((f) => (
          <motion.circle key={f.id} initial={false} animate={{ cx: X(lb), cy: Y(sp(f, B)) }} r={5} fill={palette[f.tone]} stroke="var(--card-strong)" strokeWidth={1.5} />
        ))}
        <Label x={W - R - 4} y={Y(1) - 6} anchor="end" size={11}>BF16 = 1×</Label>
      </Svg>
      <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-soft">
        {fmts.slice(1).map((f) => <span key={f.id}><span className="mr-1 inline-block h-2 w-4 rounded" style={{ background: palette[f.tone] }} />{f.name}</span>)}
      </div>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={lb} min={0} max={12} onChange={setLb} format={() => String(B)} />
        <Slider label="W4A16 unpack overhead" value={ov} min={0} max={60} step={5} onChange={setOv} format={(v) => `+${v}% math`} />
      </div>
      <Stats items={fmts.map((f) => [f.id === "bf16" ? "BF16 step" : f.name.split(" (")[0], f.id === "bf16" ? fmtT(time(f, B)) : `${sp(f, B).toFixed(2)}×`] as [ReactNode, ReactNode])} />
      <p className="mt-2 text-center text-xs text-muted">Roofline model of Llama 3 8B weight matmuls (time = max(math, weight bytes)); dense datasheet peaks. Real kernels fall short of these ideal curves, especially W4A16 at large batch.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Scheme picker: what is low-precision, and what gets faster.
 * ------------------------------------------------------------------------- */
const SCHEMES = [
  { id: "w8a16", name: "W8A16", w: "INT8", a: "BF16", core: "BF16", wBits: 8, math: "1×", note: "Weight-only. Halves weight bytes; very safe accuracy. Dequantize in the GEMM.", where: "Any GPU" },
  { id: "w4a16", name: "W4A16", w: "INT4", a: "BF16", core: "BF16", wBits: 4.25, math: "1×", note: "Weight-only. GPTQ/AWQ checkpoints, Marlin kernels, llama.cpp. Best for small-batch decode.", where: "Any GPU, CPUs" },
  { id: "w8a8i", name: "W8A8 INT8", w: "INT8", a: "INT8", core: "INT8", wBits: 8, math: "2×", note: "Activations need per-token scales and outlier handling (SmoothQuant). Integer accumulate, rescale in the epilogue.", where: "A100, H100, most NPUs" },
  { id: "w8a8f", name: "W8A8 FP8", w: "FP8", a: "FP8", core: "FP8", wBits: 8, math: "2×", note: "The common datacenter default on Hopper and newer. Wider range than INT8, so activations quantize more easily.", where: "H100/H200, MI300X, B200" },
  { id: "w4a8", name: "W4A8", w: "INT4", a: "INT8/FP8", core: "INT8/FP8", wBits: 4.25, math: "2×", note: "4-bit storage, 8-bit math: unpack 4→8 bits in registers (QServe). Cheaper unpack than 4→16.", where: "A100, H100, L40S" },
  { id: "w4a4", name: "W4A4 NVFP4", w: "FP4", a: "FP4", core: "FP4", wBits: 4.5, math: "4×", note: "Both operands 4-bit floats with per-16-value scales applied inside the tensor core.", where: "Blackwell (B200, RTX 50)" },
];
function SchemePicker() {
  const [id, setId] = useState("w4a16");
  const s = SCHEMES.find((x) => x.id === id)!;
  const op = (x: number, label: string, fmt: string, tone: Tone) => (
    <g>
      <rect x={x} y={40} width={150} height={66} rx={10} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      <text x={x + 75} y={66} textAnchor="middle" fontSize={12} fill={palette.muted}>{label}</text>
      <text x={x + 75} y={90} textAnchor="middle" fontSize={16} fontWeight={700} fill={palette.ink}>{fmt}</text>
    </g>
  );
  const conv = s.w !== s.core && !s.core.includes(s.w);
  return (
    <div>
      <Choice value={id} onChange={setId} options={SCHEMES.map((x) => ({ value: x.id, label: x.name }))} />
      <Svg w={640} h={170} label="The two operands of the matrix multiply and the precision the tensor core runs at">
        {op(20, "weights stored as", s.w, "ochre")}
        {op(20 + 170, "activations as", s.a, "blue")}
        <line x1={346} x2={420} y1={73} y2={73} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />
        {conv && <><Label x={383} y={62} size={11} tone="clay">unpack</Label><Label x={383} y={92} size={11} tone="clay">{s.w}→{s.core.split("/")[0]}</Label></>}
        <rect x={426} y={30} width={194} height={86} rx={12} fill={palette.clay} fillOpacity={0.14} stroke={palette.clay} strokeWidth={1.5} />
        <text x={523} y={58} textAnchor="middle" fontSize={12} fill={palette.muted}>tensor core multiplies in</text>
        <text x={523} y={84} textAnchor="middle" fontSize={16} fontWeight={700} fill={palette.ink}>{s.core}</text>
        <text x={523} y={104} textAnchor="middle" fontSize={11} fill={palette.muted}>math rate {s.math} BF16</text>
        <Label x={320} y={150} size={12} tone="ink">{s.where}</Label>
      </Svg>
      <Stats items={[["Weight bytes vs BF16", `${((s.wBits / 16) * 100).toFixed(0)}%`], ["Decode (memory-bound) gain", `≈ ${(16 / s.wBits).toFixed(1)}×`], ["Prefill (compute-bound) gain", `≈ ${s.math}`]]} />
      <p className="mt-3 text-center text-sm text-soft">{s.note}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. The capacity effect: smaller weights leave room for more KV cache.
 * ------------------------------------------------------------------------- */
const CAP_MODELS = [
  { id: "8b", name: "Llama 3 8B", P: 8.03e9, kv: 128 * 1024 },
  { id: "70b", name: "Llama 3 70B", P: 70.6e9, kv: 320 * 1024 },
];
function Capacity() {
  const [mid, setMid] = useState("70b");
  const [ctx, setCtx] = useState(8);
  const m = CAP_MODELS.find((x) => x.id === mid)!;
  const HBM = 80, reserve = 4;
  const rows = [{ n: "BF16", b: 16 }, { n: "FP8", b: 8 }, { n: "INT4", b: 4.25 }].map((r) => {
    const wGB = (m.P * r.b) / 8 / 1e9;
    const free = HBM - reserve - wGB;
    const perSeq = (m.kv * ctx * 1024) / 1e9;
    return { ...r, wGB, free, seqs: free > 0 ? Math.floor(free / perSeq) : 0 };
  });
  const L = 70, R = 620, X = (gb: number) => +(L + (gb / HBM) * (R - L)).toFixed(1);
  return (
    <div>
      <Choice value={mid} onChange={setMid} options={CAP_MODELS.map((x) => ({ value: x.id, label: x.name }))} />
      <Svg w={640} h={190} label="One 80 GB H100 split into weights, runtime reserve and KV cache for three weight formats">
        {rows.map((r, i) => {
          const y = 22 + i * 52;
          const fits = r.free > 0;
          return (
            <g key={r.n}>
              <Label x={L - 10} y={y + 20} anchor="end" size={12} tone="ink" bold>{r.n}</Label>
              <rect x={L} y={y} width={R - L} height={30} rx={6} fill={palette.sunken} stroke={palette.line} />
              <motion.rect x={L} y={y} height={30} rx={6} fill={fits ? palette.ochre : palette.clay} fillOpacity={0.55} initial={false} animate={{ width: X(Math.min(HBM, r.wGB)) - L }} />
              {fits && <motion.rect y={y} height={30} fill={palette.sage} fillOpacity={0.45} initial={false} animate={{ x: X(r.wGB + reserve), width: X(HBM) - X(r.wGB + reserve) }} />}
              <Label x={L + 6} y={y + 44} anchor="start" size={11}>
                {fits ? `weights ${r.wGB.toFixed(0)} GB · KV room ${r.free.toFixed(0)} GB → ${r.seqs} sequences of ${ctx}K tokens` : `weights ${r.wGB.toFixed(0)} GB: does not fit on one 80 GB GPU`}
              </Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3"><Slider label="Context per sequence" value={ctx} min={1} max={32} onChange={setCtx} format={(v) => `${v}K tokens`} /></div>
      <p className="mt-2 text-center text-xs text-muted">One H100 (80 GB), about 4 GB reserved for activations and the runtime. KV cache in BF16: 128 KiB/token for 8B, 320 KiB/token for 70B. Ochre = weights, green = KV cache.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        You now know how to make good 4-bit weights. Suppose you have quantized Llama 3 8B to 4 bits with GPTQ. The checkpoint shrank from 16 GB to about 4.3 GB. You load it into a server, send one request, and
        the tokens stream out nearly four times faster. Then you send 64 requests at once, with long prompts, and the speedup is gone. Sometimes the 4-bit model is
        even a little <em>slower</em> than the original.
      </p>
      <p>
        Nothing is broken. Quantization saves two different things, <strong>bytes</strong> and <strong>arithmetic</strong>, and which one you saved decides when it
        helps. This chapter follows the 4-bit weights from HBM into the tensor cores, shows how a fused kernel like Marlin turns fewer bytes into real speed,
        when FP8 and FP4 tensor cores make the math itself cheaper, and where the batch-size crossover lies between them.
      </p>

      <h2>Two regimes: reading weights or doing math</h2>
      <p>
        Recall <em>The roofline model</em>: a kernel takes at least as long as its arithmetic (FLOPs ÷ peak FLOP/s) and at least as long as its memory traffic
        (bytes ÷ bandwidth), and the larger of the two wins. For the weight matmuls of a model, the bytes are the weights, read once per step no matter how many
        tokens share that step; the FLOPs are 2 × parameters × tokens. Change the job and the weight format and watch which bar shrinks.
      </p>
      <Figure title="4-bit weights shorten only the reading" caption="Pick a job, then flip the weights between BF16 and INT4. Notice that 4-bit weights shrink only the ochre memory bar. For one-user decode that is the whole story (about 3.8× faster); for a 2,048-token prefill the clay arithmetic bar is in charge and nothing changes.">
        <PhaseBars />
      </Figure>
      <p>
        This is the first rule of quantized inference: <strong>weight-only quantization speeds up memory-bound work and does nothing for compute-bound work</strong>.
        Decode with a small batch is memory-bound (each weight is used by one or a few tokens per read). Prefill, and decode at large batch, is compute-bound.
        To speed those up you must make the <em>math</em> cheaper, which means the tensor cores must multiply low-precision numbers directly.
      </p>

      <h2>Tensor cores only multiply matching types</h2>
      <p>
        The obvious problem: what does a GPU do with a 4-bit integer weight? Recall from <em>Tensor cores and mixed precision</em> that an <code>mma</code> instruction takes two
        operand fragments of the same kind: FP16 × FP16, BF16 × BF16, INT8 × INT8, FP8 × FP8, and on Blackwell FP4 × FP4. There is no &quot;INT4 weight × FP16 activation&quot; instruction
        (A100 had an INT4 × INT4 mode; Hopper dropped it). A <strong>W4A16</strong> model (4-bit weights, 16-bit activations) must therefore turn each weight back into an FP16 number
        before the tensor core sees it. The whole question is <em>where</em> that conversion happens.
      </p>
      <Figure title="Unpack at the last moment" caption="Switch between the three paths. Notice that converting in a separate kernel writes a full BF16 copy to HBM and reads it back: 36 GB of traffic, worse than plain BF16. Only converting on the chip keeps the 4.3 GB.">
        <DequantWhere />
      </Figure>
      <Analogy title="Flat-pack furniture">
        <p>
          A furniture maker ships flat packs because a flat pack takes a quarter of the truck space, and the road between warehouse and house is the bottleneck.
          The pieces are assembled in the room where the furniture will stand. Nobody would assemble the furniture at the warehouse and then truck the bulky result:
          that uses the narrow road for the full-size version and loses the whole point.
        </p>
        <p>
          The road is the HBM bus, the flat pack is the 4-bit weight, the room is the SM&apos;s registers next to the tensor cores, and assembling is dequantization.
          Where it breaks: furniture is assembled once, while a weight is unpacked again every time it is read, so the assembly must be very cheap.
        </p>
      </Analogy>

      <h2>Dequantizing inside the GEMM</h2>
      <p>
        A <strong>fused dequantizing GEMM</strong> is an ordinary tiled matrix multiply (from <em>Making a matrix multiply fast</em>) with two extra steps inserted between &quot;load the
        weight tile&quot; and &quot;feed the tensor core&quot;: unpack the 4-bit codes and apply the scale. Step through one tile.
      </p>
      <Figure title="Weights stay packed until the registers" caption="Press Next to follow one weight tile. Notice that the weights travel at 4.25 bits all the way into the registers, and that the last step overlaps loading with computing, which is how the unpack work gets hidden.">
        <FusedStepper />
      </Figure>
      <p>
        How cheap can unpacking be? The classic trick, used by FasterTransformer and Marlin, avoids any integer-to-float conversion instruction. An FP16 number
        whose exponent bits say &quot;2¹⁰&quot; has a mantissa that counts in steps of exactly 1. So if you write the 4-bit code into the lowest mantissa bits of the
        constant <code>0x6400</code> (which is 1024.0), the result <em>is</em> the float 1024 + code. Subtract 1024 plus the zero point and multiply by the
        scale, and you have the weight.
      </p>
      <Figure title="A bit trick replaces the conversion" caption="Drag the 4-bit code. Notice that only the four red bits change, and the FP16 value is always 1024 + code: two cheap instructions replace a conversion.">
        <NibbleTrick />
      </Figure>
      <Code title="the inner loop of a W4A16 GEMM (pseudocode, one thread block)">{`
acc = zeros(tile_M, tile_N, dtype=fp32)             # accumulators live in registers
for k in range(0, K, tile_K):
    async_copy(B_packed[k + 3*tile_K], smem_stage[(k//tile_K + 3) % 4])  # prefetch ahead
    wait_for(smem_stage[k//tile_K % 4])
    a = load_fragment(A_fp16, k)                     # activations: FP16, as usual
    words = load_fragment(smem_stage[...])           # 8 int4 codes per 32-bit word
    for word in words:
        h = (word & 0x000F000F) | 0x64006400         # two codes -> two FP16 "1024 + q"
        w = (h - (1024 + zero)) * scale[group]       # one half2 fused multiply-add
        acc = mma_fp16(a, w, acc)                    # ordinary tensor-core instruction
        word >>= 4                                   # next pair of codes
store(C, acc * 1.0)                                  # epilogue (bias, activation...)
`}</Code>

      <h3>Marlin: holding the speedup up to batch 32</h3>
      <p>
        A naive fused kernel is easy to write and still disappointing: at batch 1 it reaches only part of the 4× ideal, and by batch 16 it often loses to cuBLAS on
        BF16. <strong>Marlin</strong> (Frantar, Castro and colleagues at IST Austria, PPoPP 2025) is the kernel that showed the ideal is reachable. Its main ideas:
      </p>
      <ul>
        <li><strong>Offline weight shuffling.</strong> The checkpoint is reordered once so that each thread&apos;s 128-bit load delivers exactly the codes its tensor-core fragment needs, already in the order the unpack trick wants.</li>
        <li><strong>A deep asynchronous pipeline.</strong> Several weight tiles are in flight at once, so HBM is always busy and the unpacking hides under memory time.</li>
        <li><strong>Activations stay on chip and are reused.</strong> At batch up to 16–32 the activations are small, so they are loaded once into shared memory and reused against every weight tile.</li>
        <li><strong>Work split across all SMs.</strong> Small decode matmuls do not have enough output tiles to fill 100+ SMs, so Marlin also splits the K dimension and adds partial results, keeping every SM pulling bytes.</li>
      </ul>
      <p>
        The result, measured on NVIDIA A10 GPUs: close to the ideal 4× speedup over FP16 up to batch sizes of 16–32, still a significant but shrinking speedup at
        64–128, and up to 2.8× end-to-end in vLLM. Marlin-style kernels now back GPTQ and AWQ checkpoints in vLLM and similar engines.
      </p>

      <h2>The batch-size crossover</h2>
      <p>
        Now combine the two regimes. As the batch grows, each weight read is shared by more tokens, so the arithmetic per byte rises (recall the
        rule of thumb from <em>The roofline model</em>: in BF16, decode at batch B does about B FLOPs per byte). With 4-bit weights each byte holds four times as
        many weights, so the same batch is four times more arithmetic-heavy per byte, and the kernel hits the compute roof four times sooner.
      </p>
      <Figure title="The gain fades as the batch grows" caption="Drag the batch size. Notice the clay W4A16 curve: about 3.8× at batch 1, flat until roughly 64–80, then sliding to 1× or below once BF16 itself becomes compute-bound (around 300 on H100). Raise the unpack overhead and the large-batch end drops below 1×. FP8 and FP4, which also make the math cheaper, keep their speedup at large batch.">
        <Crossover />
      </Figure>
      <p>
        Read off the crossovers on an H100 for Llama 3 8B. W4A16 stays memory-bound up to a batch of about 989 ÷ 3.35 × 4.25/16 ≈ 78, where its
        math time catches up with its tiny memory time. BF16 stays memory-bound until about 295. Between those two, W4A16&apos;s advantage melts away; beyond 295 both
        are compute-bound on the same FP16 tensor cores, and the unpack work makes W4A16 slightly slower. That is exactly the &quot;64 users and long prompts&quot;
        surprise from the opening. The QServe paper (MIT, 2024) measured the cost: existing INT4 methods spent 20–90% extra runtime on dequantization in large-batch serving.
      </p>
      <Callout>
        Weight-only quantization makes the <em>bytes</em> cheaper. Weight-and-activation quantization makes the <em>math</em> cheaper. Decode at small batch needs the first;
        prefill and large-batch decode need the second.
      </Callout>

      <h2>W8A8 and FP8: making the math cheaper too</h2>
      <p>
        If both operands are 8-bit, the tensor core can multiply them natively, and it does so at twice the BF16 rate: an H100 delivers about 1,979 dense TFLOP/s in FP8
        (and about 1,979 TOPS in INT8) versus 989 in BF16. Weights are quantized offline as before. Activations are quantized on the fly, usually with one scale
        per token computed from that token&apos;s largest value, and outlier channels are tamed with tricks like SmoothQuant from <em>Rounding cleverly: GPTQ, AWQ, SmoothQuant</em>.
      </p>
      <p>
        The scales come back in the <strong>epilogue</strong>, the last stage of the GEMM. The tensor core accumulates the product of the raw codes in a wide
        accumulator (INT32 for INT8, FP32 for FP8). Because scales factor out of a sum, the true output is that accumulator times the activation scale of its row and
        the weight scale of its column. A worked example with one output: activation codes (100, −50) with scale 0.01 (so the real activations are 1.0 and −0.5), weight codes (20, 10)
        with scale 0.05 (real weights 1.0 and 0.5). The integer dot product is 100·20 + (−50)·10 = 1,500, and the output is 1,500 × 0.01 × 0.05 = 0.75, exactly
        1.0·1.0 + (−0.5)·0.5. One rescale per output, not per product.
      </p>
      <Code title="W8A8 GEMM with per-token and per-channel scales">{`
x_q, s_x = quantize_per_token(x)     # s_x: one scale per row (token), computed now
# w_q, s_w were computed offline: one scale per output channel
acc = tensor_core_gemm(x_q, w_q)     # FP8 x FP8 -> FP32  (or INT8 x INT8 -> INT32)
y = acc * s_x[:, None] * s_w[None, :]  # epilogue: rescale, then add bias, etc.
`}</Code>
      <p>
        Finer scales cost a little more epilogue work but hold more accuracy. DeepSeek-V3 trained and served with FP8 using one scale per 1 × 128 block of
        activations and per 128 × 128 block of weights. Blackwell tensor cores go one step further and apply per-block scales inside the instruction itself, which is what makes MXFP8,
        MXFP4 and NVFP4 (from <em>Low-bit number formats: FP8, MXFP4, NVFP4</em>) run at full speed: a B200 reaches about 9 PFLOP/s dense in FP4, four times its BF16 rate.
      </p>
      <Figure title="Which side is small?" caption="Pick a scheme. Notice which operand is low-precision, whether an unpack step is needed before the tensor core, and how that splits into a decode gain (from bytes) and a prefill gain (from math). Gains are ideal roofline ratios, not measurements.">
        <SchemePicker />
      </Figure>
      <p>
        Hybrids try to get both. <strong>W4A8</strong> stores 4-bit weights but multiplies in 8-bit, so the unpack is 4→8 bits (cheap) and the math runs at the 8-bit rate.
        QServe&apos;s W4A8 kernels with a 4-bit KV cache improved maximum serving throughput over TensorRT-LLM by 1.2× (A100) and 1.4× (L40S) on Llama 3 8B, and by 2.4× and 3.5× on Qwen1.5-72B.
      </p>

      <h2>The capacity effect</h2>
      <p>
        There is one more way small weights help, even at batch sizes where the speed curves above say they should not. GPU memory is shared between weights and
        the KV cache (from <em>The KV cache</em>), and the batch you can run is limited by how many sequences&apos; caches fit. Shrink the weights and you free room for more sequences.
      </p>
      <Figure title="Smaller weights leave room for users" caption="Pick Llama 3 70B and drag the context. Notice that in BF16 the model does not fit on one H100 at all, FP8 leaves room for a modest batch, and INT4 leaves room for several times more. A bigger batch means more tokens per weight read, which is throughput.">
        <Capacity />
      </Figure>
      <p>
        This is often the deciding factor in practice. A 70B model in FP8 or INT4 on one GPU instead of BF16 on two removes the cost of splitting the model
        across GPUs, and the extra KV room raises the batch. The KV cache itself can be quantized too, which is the next chapter.
      </p>

      <h2>Choosing in practice</h2>
      <DataTable
        head={["Situation", "Usually the right choice", "Why"]}
        rows={[
          ["One user, laptop or single GPU, chat latency", "W4A16 (GPTQ/AWQ + Marlin), or 4-bit GGUF files on CPU/Apple (see llama.cpp and GGUF, later in this part)", "Purely memory-bound; bytes are everything"],
          ["High-throughput serving on H100/H200/MI300X", "W8A8 FP8, often with FP8 KV cache", "Large batches are compute-bound; FP8 doubles the math rate with little accuracy loss"],
          ["Serving on Blackwell", "NVFP4 or MXFP4 weights and activations", "4× BF16 math rate plus 4-bit bytes, with block scales handled in hardware"],
          ["Huge model that barely fits", "W4A16 or W4A8 to fit fewer GPUs", "Capacity: fewer GPUs and more KV room"],
          ["Long prompts (whole documents) dominate cost", "Anything that speeds up the math: FP8/FP4", "Prefill is compute-bound; weight-only does nothing"],
        ]}
      />
      <Callout kind="warn" title="Benchmark at your batch size">
        Published &quot;4× faster&quot; numbers are almost always single-batch decode. Measure your real mix of prompt lengths and concurrency: a format that wins at batch 1
        can lose at batch 128. Also check that the engine actually uses a fused kernel for your GPU; a fallback path that dequantizes to HBM (or runs on CUDA
        cores) can be slower than BF16.
      </Callout>

      <Picture>
        <p>
          Picture a narrow pipe from HBM into a room full of fast calculators. Weight-only quantization squeezes more weights through the pipe per second, and the
          weights are unfolded right next to the calculators. That helps whenever the calculators are waiting on the pipe (small batch). Once enough tokens share each
          weight that the calculators are the bottleneck, only faster calculators help: 8-bit or 4-bit tensor-core math, which requires quantizing the activations too.
        </p>
      </Picture>

      <Quiz
        q="A W4A16 Llama 3 8B serves a summarization workload: 8,000-token documents in, 200 tokens out, batch of 8. Where does the 4-bit format help?"
        choices={[
          "Equally in prefill and decode",
          "Mostly in decode; the 8,000-token prefill is compute-bound and gets little or nothing",
          "Mostly in prefill, because it processes more tokens",
          "Nowhere, because batch 8 is compute-bound",
        ]}
        answer={1}
        explain="Prefill of 8,000 tokens does thousands of FLOPs per weight byte, far past the ridge, so it is limited by FP16 tensor-core math, which W4A16 does not change. Decode at batch 8 is memory-bound, so reading 4× fewer weight bytes speeds it up nearly 4×. Since prefill is a big share of this workload, FP8 or FP4 math would help more."
      />
      <Quiz
        q="A separate kernel converts INT4 weights to BF16 in HBM before each cuBLAS call. Compared with simply storing BF16 weights, one decode step is:"
        choices={[
          "About 4× faster, because the checkpoint is 4× smaller",
          "The same speed",
          "Slower: it reads the INT4 weights, writes a BF16 copy and reads it again, more than twice the traffic of plain BF16",
          "Faster, because cuBLAS is well optimized",
        ]}
        answer={2}
        explain="Decode time is bytes moved. Reading 4.3 GB, writing 16 GB and reading 16 GB is about 36 GB per step versus 16 GB for BF16. The benefit of 4-bit weights only appears when the conversion happens in registers, inside the GEMM."
      />

      <Recap items={[
        <>Weight-only quantization (W4A16, W8A16) reduces <strong>bytes</strong>: it speeds up memory-bound decode, not compute-bound prefill.</>,
        <>Tensor cores multiply matching types, so 4-bit weights must become FP16 before the mma; doing that in HBM makes things slower, doing it in registers inside the GEMM keeps the savings.</>,
        <>Fused kernels like Marlin pre-shuffle weights, pipeline async copies, and unpack with bit tricks, reaching close to 4× up to batch 16–32.</>,
        <>With 4-bit weights the compute roof arrives about 4× sooner in batch size; beyond the crossover W4A16 gives no speedup and its unpack cost can make it slower.</>,
        <>W8A8 (FP8/INT8) and FP4 make the <strong>math</strong> cheaper (2× and 4× the BF16 rate) with scales applied in the epilogue or inside the tensor core; they help prefill and large batches.</>,
        <>Smaller weights also free memory for the KV cache, raising the batch you can serve.</>,
      ]} />

      <p>Next: <em>KV cache quantization</em>, because the weights are now small, and the KV cache is the other big thing that every decode step reads.</p>
    </>
  );
}
