"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Label, DataTable, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, MatrixGrid,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Inside an NPU: a weight-stationary MAC array fed from local SRAM.
 * ------------------------------------------------------------------------- */
function MacArray() {
  const steps = [
    { title: "Weights move into the array once", text: <>A 4 × 4 tile of weights is loaded from the NPU&apos;s local SRAM into the grid of multiply-accumulate (MAC) cells. Each cell holds one weight and keeps it.</> },
    { title: "Activations stream in from the left", text: <>An input vector of 4 numbers (activations) flows across the rows. Every cell multiplies the passing number by its weight: 16 multiplies at once, with no instructions fetched.</> },
    { title: "Partial sums flow down the columns", text: <>Each cell adds its product to the sum arriving from above and passes it down. At the bottom, each column has produced one dot product: 4 outputs.</> },
    { title: "Fixed-function post-processing", text: <>A small vector unit applies scale, bias and an activation function (for example SiLU) and rounds back to INT8 or FP16.</> },
    { title: "Results stay on chip for the next layer", text: <>Outputs go back to local SRAM, ready to be the next layer&apos;s input. Only weights that do not fit, and the final result, travel to main memory.</> },
  ];
  const x0 = 210, y0 = 50, cell = 38;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={260} label="A 4 by 4 grid of multiply-accumulate cells with activations entering from the left and sums leaving at the bottom">
        <rect x={10} y={40} width={130} height={170} rx={10} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
        <Label x={75} y={62} size={12} tone="ink" bold>Local SRAM</Label>
        <Label x={75} y={80} size={11}>a few MB, on chip</Label>
        {["weights", "inputs", "outputs"].map((t, i) => (
          <g key={t}>
            <motion.rect x={28} y={96 + i * 36} width={94} height={26} rx={6} initial={false}
              animate={{ fill: (s === 0 && i === 0) || (s === 1 && i === 1) || (s === 4 && i === 2) ? palette.plum : palette.card, fillOpacity: 0.35 }} stroke={palette.line} />
            <Label x={75} y={114 + i * 36} size={11} tone="ink">{t}</Label>
          </g>
        ))}
        <MatrixGrid x={x0} y={y0} rows={4} cols={4} cell={cell}
          hl={(r, c) => (s === 0 ? "plum" : s === 1 ? "clay" : s === 2 ? (r <= 3 ? (c >= 0 ? "ochre" : undefined) : undefined) : undefined)}
          values={(r, c) => (s === 0 ? `w${r}${c}` : s >= 1 && s <= 2 ? "×+" : "")} />
        {[0, 1, 2, 3].map((r) => (
          <g key={r}>
            <motion.line x1={150} x2={x0 - 4} y1={y0 + r * cell + 18} y2={y0 + r * cell + 18} stroke={palette.blue} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 1 ? 1 : 0.25 }} />
            <Label x={170} y={y0 + r * cell + 13} size={11} tone="blue">x{r}</Label>
          </g>
        ))}
        {[0, 1, 2, 3].map((c) => (
          <motion.line key={c} x1={x0 + c * cell + 18} x2={x0 + c * cell + 18} y1={y0 + 4 * cell} y2={y0 + 4 * cell + 26} stroke={palette.ochre} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 2 ? 1 : 0.25 }} />
        ))}
        {s === 1 && [0, 1, 2, 3].map((r) => (
          <motion.circle key={"a" + r} r={5} fill={palette.blue} cy={y0 + r * cell + 18} initial={{ cx: x0 }} animate={{ cx: x0 + 4 * cell - 8 }} transition={{ duration: 1.2, delay: r * 0.15 }} />
        ))}
        {s === 2 && [0, 1, 2, 3].map((c) => (
          <motion.circle key={"p" + c} r={5} fill={palette.ochre} cx={x0 + c * cell + 18} initial={{ cy: y0 }} animate={{ cy: y0 + 4 * cell + 10 }} transition={{ duration: 1.2, delay: c * 0.15 }} />
        ))}
        <Label x={x0 + 2 * cell} y={y0 + 4 * cell + 46} size={11} tone="ochre">4 dot products</Label>
        <Box x={430} y={80} w={190} h={56} label="Vector unit" sub="scale · bias · SiLU · round" tone="teal" fill active={s === 3} />
        <Box x={430} y={160} w={190} h={50} label="Main memory (DRAM)" sub="shared with the whole chip" tone="blue" active={s === 4} />
        <motion.path d="M 400 108 L 428 108" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s >= 3 ? 1 : 0.2 }} />
        <motion.path d="M 525 80 C 525 20, 75 10, 75 168" fill="none" stroke={palette.plum} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 4 ? 1 : 0 }} />
        <Label x={310} y={24} size={11} tone="plum">{s === 4 ? "back to SRAM: next layer's input" : ""}</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Energy per multiply-accumulate, illustrative (Horowitz 45 nm figures).
 * ------------------------------------------------------------------------- */
const STYLES = [
  { id: "cpu", name: "CPU core, scalar FP32", control: 70, operand: 20, arith: 4.6, wbytes: 4 },
  { id: "simd", name: "CPU SIMD, 16 FP32 lanes", control: 70 / 16, operand: 20, arith: 4.6, wbytes: 4 },
  { id: "gpu", name: "GPU tensor core, FP16", control: 0.15, operand: 2, arith: 1.5, wbytes: 2 },
  { id: "npu", name: "NPU MAC array, INT8", control: 0.02, operand: 0.2, arith: 0.23, wbytes: 1 },
];
function EnergyPerMac() {
  const [dram, setDram] = useState<"no" | "yes">("no");
  const perByteDram = 250; // ≈ 2 nJ per 64-bit DRAM access
  const rows = STYLES.map((s) => {
    const parts = [
      { k: "Instruction control", v: s.control, tone: "plum" as Tone },
      { k: "Moving operands on chip", v: s.operand, tone: "ochre" as Tone },
      { k: "The arithmetic itself", v: s.arith, tone: "clay" as Tone },
      ...(dram === "yes" ? [{ k: "Fetching the weight from DRAM", v: s.wbytes * perByteDram, tone: "blue" as Tone }] : []),
    ];
    return { s, parts, total: parts.reduce((a, p) => a + p.v, 0) };
  });
  const max = Math.max(...rows.map((r) => r.total));
  const W = 640, L = 180, BW = 330;
  return (
    <div>
      <Choice label="Each weight used once, fetched from DRAM (like decode)?" value={dram} onChange={setDram} options={[{ value: "no", label: "No: data already on chip" }, { value: "yes", label: "Yes: include DRAM" }]} />
      <Svg w={W} h={rows.length * 48 + 50} label="Stacked bars of energy per multiply-accumulate for four kinds of processor">
        {rows.map(({ s, parts, total }, i) => {
          let acc = 0;
          return (
            <g key={s.id}>
              <Label x={L - 10} y={i * 48 + 32} anchor="end" size={12} tone="ink">{s.name}</Label>
              {parts.map((p) => {
                const x = L + (acc / max) * BW, w = (p.v / max) * BW;
                acc += p.v;
                return <motion.rect key={p.k} y={i * 48 + 14} height={28} initial={false} animate={{ x, width: Math.max(0.5, w) }} transition={{ duration: 0.5 }} fill={palette[p.tone]} fillOpacity={0.65} />;
              })}
              <Label x={L + (total / max) * BW + 8} y={i * 48 + 32} anchor="start" size={12} tone="ink" bold>{total >= 10 ? total.toFixed(0) : total.toFixed(2)} pJ</Label>
            </g>
          );
        })}
        {[["Instruction control", "plum"], ["Operands on chip", "ochre"], ["Arithmetic", "clay"], ["Weight from DRAM", "blue"]].map(([k, t], i) => (
          <g key={k}>
            <rect x={40 + i * 150} y={rows.length * 48 + 22} width={12} height={12} rx={3} fill={palette[t as Tone]} fillOpacity={0.65} />
            <Label x={58 + i * 150} y={rows.length * 48 + 32} anchor="start" size={11}>{k}</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-2 text-center text-xs text-muted">Illustrative energy per multiply-accumulate, built from Horowitz&apos;s 45 nm figures (instruction overhead ≈ 70 pJ, FP32 multiply 3.7 pJ, INT8 multiply 0.2 pJ, DRAM ≈ 2 nJ per 64 bits). Modern chips are several times lower across the board; the ratios are what matter.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The SoC: CPU, GPU and Neural Engine share one memory.
 * ------------------------------------------------------------------------- */
const UNITS = [
  { id: "cpu", label: "CPU", sub: "performance + efficiency cores", x: 30, w: 170, tone: "blue" as Tone },
  { id: "gpu", label: "GPU", sub: "10 cores", x: 220, w: 170, tone: "clay" as Tone },
  { id: "npu", label: "Neural Engine", sub: "16 cores, NPU", x: 410, w: 200, tone: "plum" as Tone },
];
function Soc() {
  const [who, setWho] = useState<string>("all");
  const on = (id: string) => who === "all" || who === id;
  const n = who === "all" ? 3 : 1;
  return (
    <div>
      <Choice label="Who is reading the model?" value={who} onChange={setWho} options={[{ value: "all", label: "All three" }, ...UNITS.map((u) => ({ value: u.id, label: u.label }))]} />
      <Svg w={640} h={270} label="A system-on-chip with CPU, GPU and Neural Engine connected through a shared cache to one pool of unified memory">
        <rect x={14} y={14} width={612} height={168} rx={14} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
        <Label x={30} y={34} anchor="start" size={12} tone="muted" bold>One chip (e.g. Apple M4)</Label>
        {UNITS.map((u) => <Box key={u.id} x={u.x} y={46} w={u.w} h={56} label={u.label} sub={u.sub} tone={u.tone} fill active={on(u.id)} />)}
        <rect x={30} y={128} width={580} height={40} rx={8} fill={palette.teal} fillOpacity={0.12} stroke={palette.teal} />
        <Label x={320} y={153} size={12} tone="ink">System level cache + memory controllers (fabric)</Label>
        {UNITS.map((u) => (
          <motion.line key={u.id} x1={u.x + u.w / 2} x2={u.x + u.w / 2} y1={102} y2={128} stroke={palette.ochre} initial={false} animate={{ strokeWidth: on(u.id) ? 4 : 1, opacity: on(u.id) ? 1 : 0.3 }} />
        ))}
        <rect x={60} y={206} width={520} height={50} rx={10} fill={palette.blue} fillOpacity={0.1} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={320} y={228} size={13} tone="ink" bold>Unified memory: LPDDR5X in the same package</Label>
        <Label x={320} y={246} size={11}>up to 32 GB · 120 GB/s total, shared</Label>
        {[160, 320, 480].map((x) => <line key={x} x1={x} x2={x} y1={168} y2={206} stroke={palette.ochre} strokeWidth={3} />)}
      </Svg>
      <Stats items={[["Bandwidth each unit can get", who === "all" ? "≈ 40 GB/s each" : "up to ≈ 120 GB/s"], ["Copies of the weights", "1"], ["Units reading", `${n}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Capacity vs bandwidth: which devices fit a model, and how fast.
 * ------------------------------------------------------------------------- */
const DEVICES = [
  { name: "iPhone 15 Pro", bw: 51, mem: 8, tone: "teal" as Tone, approx: true, dy: 16 },
  { name: "M1", bw: 68.25, mem: 16, tone: "plum" as Tone, dy: -10 },
  { name: "M4", bw: 120, mem: 32, tone: "plum" as Tone, dy: -10 },
  { name: "M5", bw: 153, mem: 32, tone: "plum" as Tone, dy: 18 },
  { name: "M4 Pro", bw: 273, mem: 64, tone: "plum" as Tone, dy: -10 },
  { name: "M4 Max", bw: 546, mem: 128, tone: "plum" as Tone, dy: -10 },
  { name: "M3 Ultra", bw: 819, mem: 512, tone: "plum" as Tone, dy: -10 },
  { name: "Orin Nano", bw: 102, mem: 8, tone: "sage" as Tone, dy: 18 },
  { name: "RTX 4090", bw: 1008, mem: 24, tone: "clay" as Tone, dy: 18 },
  { name: "H100", bw: 3350, mem: 80, tone: "clay" as Tone, dy: -10 },
];
function FitMap() {
  const [params, setParams] = useState(70);
  const [bits, setBits] = useState(4.5);
  const gb = (params * bits) / 8;
  const W = 640, H = 330, L = 60, R = 20, T = 20, B = 50;
  const X = (v: number) => +(L + ((Math.log10(v) - Math.log10(30)) / (Math.log10(5000) - Math.log10(30))) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - Math.log10(4)) / (Math.log10(800) - Math.log10(4))) * (H - T - B)).toFixed(1);
  const need = gb * 1.15 + 1.5; // weights + KV/buffers + OS share, roughly
  const fits = DEVICES.filter((d) => d.mem >= need);
  const best = fits.length ? fits.reduce((a, b) => (b.bw > a.bw ? b : a)) : null;
  return (
    <div>
      <Svg w={W} h={H} label="Devices plotted by memory bandwidth and memory capacity, with a line showing the memory a model needs">
        {[50, 100, 200, 500, 1000, 2000].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{v >= 1000 ? `${v / 1000} TB/s` : `${v}`}</Label></g>)}
        {[8, 16, 32, 64, 128, 256, 512].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>Memory bandwidth (GB/s, log) → speed</Label>
        <text transform={`translate(16 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>Memory (GB, log) → what fits</text>
        <motion.rect x={L} width={W - R - L} initial={false} animate={{ y: T, height: Math.max(0, Math.min(H - B, Y(Math.max(4, need))) - T) }} fill={palette.sage} fillOpacity={0.08} />
        <motion.line x1={L} x2={W - R} initial={false} animate={{ y1: Y(Math.min(800, Math.max(4, need))), y2: Y(Math.min(800, Math.max(4, need))) }} stroke={palette.sage} strokeWidth={2} strokeDasharray="6 4" />
        <motion.text x={W - R - 4} textAnchor="end" fontSize={11} fontWeight={600} fill={palette.sage} initial={false} animate={{ y: Y(Math.min(800, Math.max(4, need))) - 6 }}>needs ≈ {need.toFixed(0)} GB: devices above this line fit</motion.text>
        {DEVICES.map((d) => {
          const ok = d.mem >= need;
          return (
            <g key={d.name}>
              <motion.circle cx={X(d.bw)} cy={Y(d.mem)} r={7} fill={palette[d.tone]} initial={false} animate={{ fillOpacity: ok ? 0.85 : 0.15 }} stroke={palette[d.tone]} strokeWidth={1.5} />
              <Label x={X(d.bw)} y={Y(d.mem) + d.dy} size={11} tone={ok ? "ink" : "muted"}>{d.name}{ok ? ` · ${(d.bw / gb).toFixed(d.bw / gb >= 10 ? 0 : 1)} tok/s` : ""}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Model parameters" value={params} min={1} max={400} onChange={setParams} format={(v) => `${v}B`} />
        <Slider label="Bits per weight" value={bits} min={2.5} max={16} step={0.5} onChange={setBits} format={(v) => `${v}`} />
      </div>
      <Stats items={[["Weights", `${gb.toFixed(1)} GB`], ["Devices that fit", `${fits.length} of ${DEVICES.length}`], ["Fastest that fits", best ? `${best.name}, ≤ ${(best.bw / gb).toFixed(0)} tok/s` : "none"]]} />
      <p className="mt-2 text-center text-xs text-muted">Apple and NVIDIA figures from their product pages (maximum memory configuration). iPhone values are approximate. Speeds are the single-user bound bandwidth ÷ weight bytes.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Three compute roofs, one memory roof (M4, approximate).
 * ------------------------------------------------------------------------- */
const ROOFS = [
  { id: "cpu", name: "CPU (rough)", peak: 1e12, tone: "blue" as Tone },
  { id: "gpu", name: "GPU (rough)", peak: 4e12, tone: "clay" as Tone },
  { id: "npu", name: "Neural Engine (38 TOPS)", peak: 38e12, tone: "plum" as Tone },
];
function SharedRoof() {
  const [lt, setLt] = useState(0);
  const tokens = 2 ** lt;
  const bw = 120e9;
  const ai = 4 * tokens; // 4-bit weights: 2 FLOP per weight per token, 0.5 byte per weight
  const W = 640, H = 300, L = 62, R = 18, T = 20, B = 50;
  const xr = [0, 4], yr = [10, 14];
  const X = (v: number) => +(L + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - B)).toFixed(1);
  const att = (p: number) => Math.min(p, bw * ai);
  return (
    <div>
      <Svg w={W} h={H} label="Roofline of an M4-class chip: one memory slope shared by CPU, GPU and Neural Engine, each with its own compute ceiling">
        {[1, 10, 100, 1000, 10000].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{fmt(v)}</Label></g>)}
        {[1e10, 1e11, 1e12, 1e13, 1e14].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>Arithmetic intensity (FLOP per byte)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>attainable op/s</text>
        <path d={`M ${X(1)} ${Y(bw)} L ${X(1e14 / bw)} ${Y(1e14)}`} stroke={palette.ochre} strokeWidth={2} strokeDasharray="5 4" fill="none" />
        <Label x={X(8)} y={Y(bw * 8) - 10} size={11} tone="ochre" bold anchor="end">shared memory roof: 120 GB/s</Label>
        {ROOFS.map((r) => (
          <g key={r.id}>
            <line x1={X(r.peak / bw)} x2={X(1e4)} y1={Y(r.peak)} y2={Y(r.peak)} stroke={palette[r.tone]} strokeWidth={2.5} />
            <Label x={X(9000)} y={Y(r.peak) - 6} anchor="end" size={11} tone={r.tone} bold>{r.name}</Label>
            <motion.circle initial={false} animate={{ cx: X(ai), cy: Y(att(r.peak)) }} r={6} fill={palette[r.tone]} stroke="var(--card-strong)" strokeWidth={1.5} />
          </g>
        ))}
        <motion.line initial={false} animate={{ x1: X(ai), x2: X(ai) }} y1={T} y2={H - B} stroke={palette.ink} strokeDasharray="3 3" strokeOpacity={0.5} />
      </Svg>
      <div className="mt-3"><Slider label="Tokens per weight read" value={lt} min={0} max={11} onChange={setLt} format={() => `${tokens}${tokens === 1 ? " (decode)" : " (prefill)"}`} /></div>
      <Stats items={ROOFS.map((r) => [r.name.split(" (")[0], fmt(att(r.peak), "op/s")] as [ReactNode, ReactNode])} />
      <p className="mt-2 text-center text-xs text-muted">4-bit weights, so 1 token = 2 operations per 0.5 byte = 4 op/byte. Neural Engine peak is Apple&apos;s figure (precision not stated); CPU and GPU peaks are rough estimates for illustration.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Graph partitioning: unsupported ops break the NPU graph into pieces.
 * ------------------------------------------------------------------------- */
const OPS = [
  { id: "norm1", name: "RMSNorm", npu: true },
  { id: "qkv", name: "QKV matmul", npu: true },
  { id: "rope", name: "RoPE", npu: false },
  { id: "attn", name: "Attention + KV", npu: false },
  { id: "o", name: "Out proj", npu: true },
  { id: "norm2", name: "RMSNorm", npu: true },
  { id: "up", name: "Up / gate", npu: true },
  { id: "silu", name: "SiLU × gate", npu: true },
  { id: "down", name: "Down proj", npu: true },
];
function Partition() {
  const [sup, setSup] = useState<boolean[]>(OPS.map((o) => o.npu));
  const toggle = (i: number) => setSup(sup.map((v, k) => (k === i ? !v : v)));
  let switches = 0;
  for (let i = 1; i < sup.length; i++) if (sup[i] !== sup[i - 1]) switches++;
  // the block repeats: the last op hands to the first op of the next layer
  if (sup[sup.length - 1] !== sup[0]) switches++;
  const layers = 32;
  const handoffs = switches * layers;
  const usPer = 50; // rough cost per hand-off (sync + layout change), microseconds
  const w = 64, gap = 5, x0 = 10;
  return (
    <div>
      <Svg w={640} h={190} label="One transformer block as a row of operations, coloured by whether they run on the NPU or fall back to the CPU or GPU">
        <Label x={18} y={24} anchor="start" size={12} tone="ink" bold>One transformer block (repeats {layers}×). Click an op to change where it runs.</Label>
        {OPS.map((o, i) => {
          const x = x0 + i * (w + gap);
          const on = sup[i];
          return (
            <g key={o.id + i} onClick={() => toggle(i)} style={{ cursor: "pointer" }}>
              <motion.rect x={x} y={50} width={w} height={70} rx={8} initial={false} animate={{ fill: on ? palette.plum : palette.blue, fillOpacity: on ? 0.3 : 0.18 }} stroke={on ? palette.plum : palette.blue} strokeWidth={1.5} />
              {o.name.split(" ").map((t, k) => <Label key={k} x={x + w / 2} y={78 + k * 14} size={11} tone="ink">{t}</Label>)}
              <Label x={x + w / 2} y={140} size={11} tone={on ? "plum" : "blue"} bold>{on ? "NPU" : "CPU/GPU"}</Label>
              {i > 0 && sup[i] !== sup[i - 1] && <text x={x - gap / 2} y={44} textAnchor="middle" fontSize={14} fill={palette.clay}>⚡</text>}
            </g>
          );
        })}
        <Label x={320} y={176} size={12} tone="clay">⚡ = hand-off: wait for one unit to finish, maybe convert the data layout, start the other</Label>
      </Svg>
      <Stats items={[["Hand-offs per block", switches], ["Per token (32 layers)", handoffs], ["Overhead at ~50 µs each", `${((handoffs * usPer) / 1000).toFixed(1)} ms/token`]]} />
      <div className="mt-3 flex gap-2 text-sm">
        <button className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover" onClick={() => setSup(OPS.map(() => true))}>Everything on the NPU</button>
        <button className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover" onClick={() => setSup(OPS.map((o) => o.npu))}>Reset</button>
      </div>
      <p className="mt-2 text-center text-xs text-muted">The 50 µs hand-off cost is an illustrative round number; real costs vary widely by chip and driver.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Small chips and big chips</em> looked at small GPUs. The device in your pocket has something else as well. Open the spec sheet of a recent phone or laptop and you will find a number like &ldquo;38 TOPS&rdquo; or &ldquo;45 TOPS&rdquo; next to a part called a <strong>Neural Engine</strong> or
        <strong> NPU</strong>. These chips already have a CPU and a GPU. Why add a third kind of processor just for neural networks? And if that NPU is so fast, why do most people running
        language models on a Mac use the GPU instead?
      </p>
      <p>
        This chapter answers both questions. You will see what an NPU is inside, why it is so energy-efficient, how Apple silicon and similar chips put everything on one piece of silicon around
        one shared memory, and where the limits are. By the end, you will be able to predict which part of a phone or laptop chip should run which part of a model.
      </p>

      <h2>What an NPU is</h2>
      <p>
        An <Term tip="Neural Processing Unit: a processor specialised for the tensor operations of neural networks, mainly matrix multiplication at low precision.">NPU</Term> is a
        processor built for one job: multiplying matrices of small numbers (usually INT8 or FP16) with as little energy as possible. Its heart is a grid of{" "}
        <Term tip="Multiply-accumulate: compute a × b and add it to a running sum. A matrix multiply is nothing but MACs.">multiply-accumulate (MAC)</Term> cells, often arranged so data flows from cell to cell like
        the systolic arrays you will meet in Part F. Around it sit a few megabytes of local SRAM, a small vector unit for activation functions, and a DMA engine that fetches tiles from main memory.
      </p>
      <p>
        What it does <em>not</em> have matters just as much: no instruction fetched per operation, no branch predictor, no out-of-order machinery, no thousands of thread contexts. The
        sequence of operations is fixed ahead of time by a compiler.
      </p>
      <Figure title="The data flows with no instructions" caption="Step through one tile of a matrix-vector product on a tiny 4 × 4 MAC array. Notice that no instructions appear anywhere: the data simply flows, and the results stay on chip for the next layer.">
        <MacArray />
      </Figure>

      <h2>Why it saves energy</h2>
      <p>
        Recall from <em>Hardware cost of multipliers and MACs</em>: an INT8 multiply costs about 0.2 pJ and an FP32 multiply about 3.7 pJ (at 45 nm), but fetching and decoding an instruction on a general
        CPU core costs tens of picojoules, and reading DRAM costs thousands. A CPU spends most of its energy deciding <em>what</em> to do and moving data, not doing arithmetic. SIMD amortizes
        the instruction cost over 16 lanes; a GPU tensor core over hundreds of MACs; an NPU array over thousands, and it keeps operands in tiny local buffers.
      </p>
      <Figure title="The NPU's edge vanishes if data comes from far away" caption="First compare the four processors with data already on chip: the NPU is about a hundred times cheaper per MAC than a scalar CPU. Then switch on DRAM. Notice how fetching the weight from main memory swamps everything, and the gap shrinks to the ratio of bytes per weight.">
        <EnergyPerMac />
      </Figure>
      <Callout>
        An NPU makes the <em>arithmetic</em> nearly free. It cannot make <em>memory</em> cheaper. For work where each weight is used many times (vision models, prefill), the NPU shines. For LLM decode,
        where each weight is read from DRAM and used once, the DRAM read dominates whichever unit does the math; only fewer bytes per weight (quantization) really helps.
      </Callout>

      <h2>One chip, one memory</h2>
      <p>
        Phone chips (Apple A-series, Qualcomm Snapdragon, Google Tensor) and Apple&apos;s M-series laptop chips are <strong>systems-on-chip</strong>: CPU cores, a GPU, an NPU, media engines
        and the memory controllers all on one die, with LPDDR memory packaged right beside it. Like the Jetson in <em>Small chips and big chips</em>, every unit reads the same physical memory,
        which Apple calls <strong>unified memory</strong>. There is no separate &ldquo;video memory&rdquo; to copy into, so the model is loaded once and any unit can use it.
      </p>
      <Picture3D scene="soc" title="Every engine shares one memory" caption="A laptop-style chip, simplified. Notice that every engine reaches memory through the same narrow strip of controllers (5)." />
      <Figure title="One memory feeds every engine" caption="Choose who reads the model. Each unit has its own path into the shared cache, but they all drink from the same 120 GB/s. Two units decoding at once each get only part of it.">
        <Soc />
      </Figure>
      <Analogy title="One fridge, three cooks">
        <p>
          A household kitchen with one fridge and three cooks (CPU, GPU, NPU) never needs to carry food between kitchens; every cook opens the same door. But only so many hands fit through the
          door at once. Adding a faster cook does not help if everyone is waiting at the fridge, and that is exactly the situation during decode.
        </p>
      </Analogy>

      <h2>Apple silicon in numbers</h2>
      <p>
        Apple sells the same architecture at very different sizes. The base M4 has a 128-bit-class LPDDR5X interface with 120 GB/s; the M4 Pro doubles it to 273 GB/s; the M4 Max reaches 546 GB/s
        with up to 128 GB; the M3 Ultra (two Max dies joined) reaches 819 GB/s with up to 512 GB. The 2025 M5 raises the base chip to 153 GB/s. The Neural Engine on M4 is rated at 38 trillion
        operations per second.
      </p>
      <p>
        The unusual thing is the <em>capacity</em>. A gaming GPU like the RTX 4090 has twice the bandwidth of an M4 Max but only 24 GB of memory. A Mac with 128 or 512 GB of unified memory can
        hold models that otherwise need several datacenter GPUs, at a fraction of the bandwidth.
      </p>
      <Figure title="Does it fit, and how fast is it?" caption="Slide the model size. Devices above the green line can hold the model; their label shows the single-user speed bound. Try 70B at 4.5 bits: only the bigger Macs and the H100 fit, and their speeds differ more than ten-fold. Then try 8B: almost everything fits.">
        <FitMap />
      </Figure>
      <p>
        <strong>Worked example.</strong> Llama 3 70B at about 4.5 bits per weight is 70.6 × 10⁹ × 4.5 ÷ 8 ≈ 40 GB. It fits in an M4 Max with 64 or 128 GB. The bound is 546 ÷ 40 ≈ 14 tokens/s:
        slow next to an H100 cluster, but a 70B model running on a laptop is remarkable. The same model needs two 24 GB gaming cards (or one H100) to fit at all.
      </p>

      <h2>So which unit should run the model?</h2>
      <p>
        Here is the puzzle from the start. If the Neural Engine has ten times the compute of the GPU, why do popular Mac inference engines (llama.cpp and Apple&apos;s MLX) run LLMs on the GPU?
        Draw all three units on one roofline, using what you learned in <em>The roofline model</em>:
      </p>
      <Figure title="One token at a time, all three are equal" caption="Start at 1 token per weight read (decode): all three dots sit at the same height on the shared memory roof. Drag right (a longer prompt in prefill). Notice where each dot leaves the slope: only then does the bigger roof pay off.">
        <SharedRoof />
      </Figure>
      <p>
        During decode, the CPU, GPU and NPU are all pinned to the same memory slope, so they reach nearly the same speed. The NPU&apos;s compute only matters for compute-bound work:
        prefill of long prompts, image and audio models, and features that run constantly in the background where energy is what counts. Apple&apos;s own on-device language model uses the
        Neural Engine for exactly these reasons, and Apple&apos;s M5 adds matrix units (&ldquo;neural accelerators&rdquo;) inside each GPU core to speed up prefill on the GPU too.
      </p>
      <Picture>
        <p>
          Picture one memory pipe feeding three workers of different speeds. When each byte carries only a little work (decode), the pipe sets the pace and the workers are
          interchangeable. When each byte carries a lot of work (prefill, vision), the fastest worker wins. An NPU is the fastest, most frugal worker, but it cannot widen the pipe.
        </p>
      </Picture>

      <h2>The limits of NPUs</h2>
      <p>
        If NPUs are so efficient, why not run everything on them? Because their efficiency comes from being inflexible, and LLMs are awkward guests:
      </p>
      <ul>
        <li><strong>A fixed menu of operations.</strong> The NPU supports a list of ops known to its compiler. A new activation function, a custom attention variant or an unusual quantization format may not be on it.</li>
        <li><strong>Static shapes.</strong> NPU compilers plan every tile and buffer ahead of time, which needs fixed tensor sizes. A KV cache that grows by one token every step is the opposite of that. Workarounds include fixed-size cache buffers and compiling a few shape variants.</li>
        <li><strong>Formats.</strong> NPUs favour INT8 or FP16 with specific layouts. Formats like the 4-bit blocks in the next chapter need conversion or are not supported.</li>
        <li><strong>Hand-offs.</strong> Anything unsupported falls back to the CPU or GPU, and every switch costs synchronisation and sometimes a data-layout conversion.</li>
        <li><strong>Closed toolchains.</strong> Each vendor has its own compiler (Core ML for Apple, QNN for Qualcomm, OpenVINO for Intel), and low-level access is limited.</li>
      </ul>
      <Figure title="Every hand-off costs time" caption="Click ops to move them on or off the NPU. Notice that the number of hand-offs, not the number of unsupported ops, drives the overhead, and that it is multiplied by every layer for every token.">
        <Partition />
      </Figure>
      <Callout kind="warn" title="TOPS is not tokens per second">
        A TOPS rating is a peak count of low-precision operations (often INT8, sometimes with sparsity) under ideal conditions. Microsoft&apos;s &ldquo;Copilot+ PC&rdquo; label asks for an NPU of
        at least 40 TOPS; Qualcomm&apos;s Snapdragon X Elite offers 45 TOPS with 135 GB/s of memory bandwidth. For LLM decode the bandwidth number predicts speed far better than the TOPS number.
      </Callout>

      <h2>A real example: Apple&apos;s on-device model</h2>
      <p>
        Apple has described its 2024 on-device foundation model in some detail. It has about 3 billion parameters and is compressed to an average of 3.7 bits per weight with a mix of 2-bit and
        4-bit weights. On an iPhone 15 Pro Apple reports about 0.6 ms of time-to-first-token per prompt token and about 30 tokens/s of generation (before speculative decoding). Feature-specific{" "}
        <Term tip="Low-rank adapters: small extra matrices trained for one task and added to the frozen base model. They can be swapped in at runtime.">LoRA adapters</Term> of tens of megabytes
        are swapped in on top of one shared base model.
      </p>
      <p>
        Check it with the bandwidth rule. 3 × 10⁹ × 3.7 ÷ 8 ≈ 1.4 GB of weights. At 30 tokens/s that is about 42 GB/s of weight reads, close to what a phone&apos;s LPDDR5 interface can deliver
        (roughly 50 GB/s). The phone is running at its memory roof, exactly as the roofline predicts. A 500-token prompt at 0.6 ms per token takes about 0.3 s: prefill is compute-bound and
        benefits from the Neural Engine.
      </p>
      <DataTable
        head={["Chip", "NPU rating", "Memory bandwidth", "Max memory"]}
        rows={[
          ["Apple M4", "38 TOPS", "120 GB/s", "32 GB"],
          ["Apple M5", "not stated (16-core)", "153 GB/s", "32 GB"],
          ["Apple M4 Max", "38 TOPS", "546 GB/s", "128 GB"],
          ["Snapdragon X Elite", "45 TOPS", "135 GB/s", "varies by laptop"],
          ["Jetson Orin Nano Super", "67 TOPS (INT8, sparse, GPU + DLA)", "102 GB/s", "8 GB"],
        ]}
      />

      <Quiz
        q="You move single-user decode of an 8B, 4-bit model from the GPU to the Neural Engine on an M4 (10× the peak compute). Roughly how much faster does it generate tokens?"
        choices={["About 10× faster", "About 3× faster", "About the same speed, though possibly using less energy", "Slower, because NPUs cannot run language models"]}
        answer={2}
        explain="Decode sits on the shared memory slope: tokens/s ≈ 120 GB/s ÷ 4.5 GB on either unit. The NPU may save energy per token, but it cannot read memory faster."
      />
      <Quiz
        q="Why does a growing KV cache cause trouble for many NPU compilers?"
        choices={["NPUs cannot store FP16 numbers", "The compiler plans buffers and tiles for fixed tensor shapes, and the cache changes size every token", "KV caches are too small for an NPU", "Attention has no matrix multiplication in it"]}
        answer={1}
        explain="NPU efficiency comes from planning everything ahead of time. A shape that changes each step forces fixed-size buffers, several compiled variants, or a fallback to the CPU/GPU."
      />

      <Recap items={[
        <>An NPU is a grid of MAC cells with local SRAM and almost no control logic: arithmetic becomes nearly free in energy.</>,
        <>Phone and laptop chips are systems-on-chip: CPU, GPU and NPU share one unified memory, so there are no copies, but also one shared bandwidth.</>,
        <>Apple silicon trades bandwidth for capacity: an M4 Max has 546 GB/s and up to 128 GB, enough to hold a 70B 4-bit model on a laptop.</>,
        <>For decode, all units sit on the same memory roof; the NPU helps prefill, vision and always-on features, mostly by saving energy.</>,
        <>NPUs need supported ops, fixed shapes and specific formats; every fallback costs a hand-off, multiplied across layers and tokens.</>,
      ]} />
      <p>Next: <em>llama.cpp and GGUF</em>, the open-source engine that runs these models on CPUs and GPUs of every kind, and the file format that makes 4-bit weights practical.</p>
    </>
  );
}
