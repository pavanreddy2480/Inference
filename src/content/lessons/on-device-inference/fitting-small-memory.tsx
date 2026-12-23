"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Models (official configs) and quantization types (average bits per weight).
 * ------------------------------------------------------------------------- */
const MODELS = [
  { id: "1b", name: "Llama 3.2 1B", params: 1.24e9, layers: 16, kvPerTok: 32768 },
  { id: "3b", name: "Llama 3.2 3B", params: 3.21e9, layers: 28, kvPerTok: 114688 },
  { id: "8b", name: "Llama 3.1 8B", params: 8.03e9, layers: 32, kvPerTok: 131072 },
  { id: "14b", name: "Qwen2.5 14B", params: 14.7e9, layers: 48, kvPerTok: 196608 },
  { id: "70b", name: "Llama 3.3 70B", params: 70.6e9, layers: 80, kvPerTok: 327680 },
];
type Model = (typeof MODELS)[number];
const QUANTS = [
  { id: "F16", bpw: 16 },
  { id: "Q8_0", bpw: 8.5 },
  { id: "Q6_K", bpw: 6.56 },
  { id: "Q4_K_M", bpw: 4.9 },
  { id: "Q3_K_M", bpw: 4.0 },
  { id: "IQ2_XXS", bpw: 2.2 },
];
const KVT = [
  { id: "f16", label: "F16", bytes: 2 },
  { id: "q8", label: "Q8_0", bytes: 1.0625 },
  { id: "q4", label: "Q4_0", bytes: 0.5625 },
];
const DEVICES = [
  { id: "mac", name: "8 GB Mac (M2)", bw: 100, reserve: 3, note: "macOS + apps; the GPU may use only part of RAM by default" },
  { id: "phone", name: "8 GB phone", bw: 51, reserve: 4.5, note: "OS + other apps; per-app memory limits" },
  { id: "gpu", name: "8 GB GPU (RTX 4060)", bw: 272, reserve: 0.6, note: "driver, CUDA context and display" },
  { id: "ddr", name: "Laptop CPU, 8 GB DDR5", bw: 89.6, reserve: 3, note: "OS + apps" },
];
const BUF = 0.4e9; // compute buffers, roughly
const weightsB = (m: Model, bpw: number) => (m.params * bpw) / 8;
const kvB = (m: Model, ctx: number, kvBytes: number) => (m.kvPerTok / 2) * kvBytes * ctx;
const gbs = (b: number) => `${(b / 1e9).toFixed(b >= 10e9 ? 0 : 1)} GB`;

/* ----------------------------------------------------------------------------
 * 1. The memory budget.
 * ------------------------------------------------------------------------- */
function Budget() {
  const [dev, setDev] = useState("mac");
  const [mid, setMid] = useState("8b");
  const [q, setQ] = useState("Q4_K_M");
  const [ctx, setCtx] = useState(8);
  const d = DEVICES.find((x) => x.id === dev)!;
  const m = MODELS.find((x) => x.id === mid)!;
  const qt = QUANTS.find((x) => x.id === q)!;
  const parts = [
    { k: "OS + apps", v: d.reserve * 1e9, tone: "line" as Tone },
    { k: "Weights", v: weightsB(m, qt.bpw), tone: "clay" as Tone },
    { k: "KV cache (F16)", v: kvB(m, ctx * 1024, 2), tone: "ochre" as Tone },
    { k: "Buffers", v: BUF, tone: "plum" as Tone },
  ];
  const total = parts.reduce((a, p) => a + p.v, 0);
  const cap = 8e9;
  const scaleMax = Math.max(cap * 1.25, total * 1.02);
  const W = 640, L = 20, BW = 600;
  const sx = (v: number) => (v / scaleMax) * BW;
  let acc = 0;
  const fits = total <= cap;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Device" value={dev} onChange={setDev} options={DEVICES.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Model" value={mid} onChange={setMid} options={MODELS.slice(0, 4).map((x) => ({ value: x.id, label: x.name.replace("Llama ", "") }))} />
        <Choice label="Weights" value={q} onChange={setQ} options={QUANTS.map((x) => ({ value: x.id, label: x.id }))} />
      </div>
      <Svg w={W} h={150} label="A stacked bar of memory use: OS, weights, KV cache and buffers, against an 8 GB limit">
        {parts.map((p) => {
          const x = L + sx(acc); acc += p.v;
          return (
            <g key={p.k}>
              <motion.rect y={40} height={44} initial={false} animate={{ x, width: Math.max(0.5, sx(p.v)) }} transition={{ duration: 0.45 }} fill={palette[p.tone]} fillOpacity={p.tone === "line" ? 0.35 : 0.6} stroke="var(--card-strong)" />
            </g>
          );
        })}
        <line x1={L + sx(cap)} x2={L + sx(cap)} y1={24} y2={100} stroke={palette.ink} strokeWidth={2} strokeDasharray="5 3" />
        <Label x={L + sx(cap)} y={18} size={12} tone="ink" bold>8 GB</Label>
        <Label x={L} y={120} anchor="start" size={12} tone={fits ? "sage" : "clay"} bold>{fits ? `Fits: ${gbs(total)} used, ${gbs(cap - total)} spare` : `Does not fit: ${gbs(total)} needed, ${gbs(total - cap)} over`}</Label>
        {parts.map((p, i) => (
          <g key={"lg" + p.k}>
            <rect x={L + i * 150} y={132} width={11} height={11} rx={3} fill={palette[p.tone]} fillOpacity={p.tone === "line" ? 0.35 : 0.6} />
            <Label x={L + 16 + i * 150} y={142} anchor="start" size={11}>{p.k}: {gbs(p.v)}</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-2"><Slider label="Context length" value={ctx} min={1} max={64} onChange={setCtx} format={(v) => `${v}K tokens`} /></div>
      <p className="mt-2 text-center text-xs text-muted">Reserve for this device: {d.reserve} GB ({d.note}); a rough figure. Buffers ≈ 0.4 GB for activations and scratch space.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. KV cache vs context length.
 * ------------------------------------------------------------------------- */
function KvGrowth() {
  const [kt, setKt] = useState("f16");
  const [ctx, setCtx] = useState(8);
  const kv = KVT.find((x) => x.id === kt)!;
  const W = 640, H = 280, L = 56, R = 120, T = 20, B = 44;
  const maxC = 128, maxY = 18;
  const X = (c: number) => +(L + (c / maxC) * (W - L - R)).toFixed(1);
  const Y = (g: number) => +(T + (1 - Math.min(g, maxY) / maxY) * (H - T - B)).toFixed(1);
  const tones: Tone[] = ["teal", "blue", "clay", "plum"];
  const ms = MODELS.slice(0, 4);
  return (
    <div>
      <Choice label="KV cache type" value={kt} onChange={setKt} options={KVT.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={W} h={H} label="KV cache size in gigabytes growing linearly with context length for four models">
        {[0, 32, 64, 96, 128].map((c) => <g key={c}><line x1={X(c)} x2={X(c)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(c)} y={H - B + 16} size={11}>{c}K</Label></g>)}
        {[0, 4, 8, 12, 16].map((g) => <g key={g}><line x1={L} x2={W - R} y1={Y(g)} y2={Y(g)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(g) + 4} anchor="end" size={11}>{g} GB</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Context length (tokens)</Label>
        <rect x={L} y={Y(8)} width={W - L - R} height={Y(0) - Y(8)} fill={palette.sage} fillOpacity={0.06} />
        <line x1={L} x2={W - R} y1={Y(8)} y2={Y(8)} stroke={palette.ink} strokeDasharray="5 3" />
        <Label x={L + 6} y={Y(8) - 6} anchor="start" size={11} tone="ink">a whole 8 GB device</Label>
        {ms.map((m, i) => {
          const end = Math.min(maxC, (maxY * 1e9) / (kvB(m, 1024, kv.bytes)));
          const yEnd = kvB(m, end * 1024, kv.bytes) / 1e9;
          return (
            <g key={m.id}>
              <motion.line x1={X(0)} y1={Y(0)} initial={false} animate={{ x2: X(end), y2: Y(yEnd) }} stroke={palette[tones[i]]} strokeWidth={2.5} />
              <motion.text initial={false} animate={{ x: X(end) + 6, y: Y(yEnd) + 4 + (end >= maxC ? 0 : -6) }} fontSize={11} fontWeight={600} fill={palette[tones[i]]}>{m.name.replace("Llama ", "")}</motion.text>
            </g>
          );
        })}
        <motion.line initial={false} animate={{ x1: X(ctx), x2: X(ctx) }} y1={T} y2={H - B} stroke={palette.clay} strokeDasharray="3 3" />
      </Svg>
      <div className="mt-2"><Slider label="Context" value={ctx} min={1} max={128} onChange={setCtx} format={(v) => `${v}K`} /></div>
      <Stats items={ms.map((m) => [m.name.replace("Llama ", ""), gbs(kvB(m, ctx * 1024, kv.bytes))])} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Speed estimator.
 * ------------------------------------------------------------------------- */
function Speed() {
  const [dev, setDev] = useState("mac");
  const [mid, setMid] = useState("8b");
  const [q, setQ] = useState("Q4_K_M");
  const [ctx, setCtx] = useState(4);
  const [eff, setEff] = useState(70);
  const d = DEVICES.find((x) => x.id === dev)!;
  const m = MODELS.find((x) => x.id === mid)!;
  const qt = QUANTS.find((x) => x.id === q)!;
  const w = weightsB(m, qt.bpw), kv = kvB(m, ctx * 1024, 2);
  const bound = (d.bw * 1e9) / (w + kv);
  const exp = bound * (eff / 100);
  const fits = d.reserve * 1e9 + w + kv + BUF <= 8e9;
  const W = 640, H = 120, L = 20, BW = 600, maxT = 120;
  const x = (t: number) => L + (Math.min(t, maxT) / maxT) * BW;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Device" value={dev} onChange={setDev} options={DEVICES.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Model" value={mid} onChange={setMid} options={MODELS.slice(0, 4).map((x) => ({ value: x.id, label: x.name.replace("Llama ", "") }))} />
        <Choice label="Weights" value={q} onChange={setQ} options={QUANTS.map((x) => ({ value: x.id, label: x.id }))} />
      </div>
      <Svg w={W} h={H} label="A speed scale in tokens per second with the bound and the expected speed marked">
        {[0, 10, 20, 40, 60, 80, 100, 120].map((t) => <g key={t}><line x1={x(t)} x2={x(t)} y1={40} y2={70} stroke={palette.line} strokeOpacity={0.4} /><Label x={x(t)} y={88} size={11}>{t}</Label></g>)}
        <rect x={L} y={44} width={BW} height={22} rx={6} fill={palette.sunken} />
        <rect x={x(5)} y={44} width={x(10) - x(5)} height={22} fill={palette.ochre} fillOpacity={0.15} />
        <rect x={x(10)} y={44} width={x(maxT) - x(10)} height={22} fill={palette.sage} fillOpacity={0.12} />
        <motion.rect x={L} y={44} height={22} rx={6} initial={false} animate={{ width: x(exp) - L }} fill={palette.clay} fillOpacity={0.6} />
        <motion.line y1={36} y2={74} initial={false} animate={{ x1: x(bound), x2: x(bound) }} stroke={palette.ink} strokeWidth={2} strokeDasharray="4 3" />
        <motion.text y={30} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink} initial={false} animate={{ x: Math.min(x(bound), W - 60) }}>bound {bound.toFixed(0)}{bound > maxT ? " (off scale)" : ""}</motion.text>
        <Label x={W / 2} y={110} size={11}><tspan fill={palette.ochre}>ochre band 5–10 tok/s: readable</tspan> · <tspan fill={palette.sage}>green: faster than most people read</tspan></Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Context in use" value={ctx} min={0} max={32} onChange={setCtx} format={(v) => `${v}K tokens`} />
        <Slider label="Efficiency vs bound" value={eff} min={40} max={90} step={5} onChange={setEff} format={(v) => `${v}%`} />
      </div>
      <Stats items={[["Bytes per token", fmt(w + kv, "B")], ["Bandwidth", `${d.bw} GB/s`], ["Bound", `${bound.toFixed(1)} tok/s`], ["Expected", `≈ ${exp.toFixed(1)} tok/s`]]} />
      <p className={`mt-2 text-center text-xs ${fits ? "text-muted" : "text-clay"}`}>{fits ? "Fits in 8 GB with this device's usual reserve." : "Speed shown as if it fit: with this device's reserve it needs more than 8 GB (a 16 GB version would run it)."}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Offloading: some layers on the GPU, the rest on the CPU.
 * ------------------------------------------------------------------------- */
const OFF = [
  { id: "8q8", label: "8B at Q8_0", m: MODELS[2], bpw: 8.5 },
  { id: "14q4", label: "14B at Q4_K_M", m: MODELS[3], bpw: 4.9 },
  { id: "8f16", label: "8B at F16", m: MODELS[2], bpw: 16 },
];
function Offload() {
  const [id, setId] = useState("14q4");
  const o = OFF.find((x) => x.id === id)!;
  const N = o.m.layers;
  const [ng, setNg] = useState(30);
  const g = Math.min(ng, N);
  const perLayer = weightsB(o.m, o.bpw) / N;
  const gpuBw = 272e9, cpuBw = 60e9; // RTX 4060; dual-channel DDR5 as achieved by the CPU, roughly
  const gpuFree = 7.2e9 - kvB(o.m, 4096, 2) - BUF; // 8 GB card, 4K context KV on GPU
  const maxFit = Math.max(0, Math.min(N, Math.floor(gpuFree / perLayer)));
  const tps = (k: number) => 1 / ((k * perLayer) / gpuBw + ((N - k) * perLayer) / cpuBw);
  const W = 640, H = 260, L = 50, R = 20, T = 20, B = 44;
  const top = tps(N) * 1.08;
  const X = (k: number) => +(L + (k / N) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - v / top) * (H - T - B)).toFixed(1);
  const pts = Array.from({ length: N + 1 }, (_, k) => `${k ? "L" : "M"} ${X(k)} ${Y(tps(k))}`).join(" ");
  const ok = g <= maxFit;
  return (
    <div>
      <Choice label="Model" value={id} onChange={(v) => { setId(v); setNg(Math.min(ng, OFF.find((x) => x.id === v)!.m.layers)); }} options={OFF.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={W} h={H} label="Tokens per second as more layers are placed on the GPU; the curve rises slowly then sharply">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => <g key={f}><line x1={X(f * N)} x2={X(f * N)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(f * N)} y={H - B + 16} size={11}>{Math.round(f * N)}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Layers on the GPU (-ngl), out of {N}</Label>
        <rect x={X(maxFit)} y={T} width={X(N) - X(maxFit)} height={H - T - B} fill={palette.clay} fillOpacity={0.07} />
        {maxFit < N && <Label x={(X(maxFit) + X(N)) / 2} y={T + 16} size={11} tone="clay">GPU memory full</Label>}
        <path d={pts} fill="none" stroke={palette.clay} strokeWidth={3} />
        {[5, 10, 20, 30].filter((v) => v < top).map((v) => <Label key={v} x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label>)}
        <Label x={L - 8} y={T + 4} anchor="end" size={11}>tok/s</Label>
        <motion.circle initial={false} animate={{ cx: X(g), cy: Y(tps(g)) }} r={8} fill={ok ? palette.sage : palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-2"><Slider label="Layers on GPU" value={g} min={0} max={N} onChange={setNg} /></div>
      <Stats items={[["On GPU", gbs(g * perLayer)], ["On CPU", gbs((N - g) * perLayer)], ["Speed", ok ? `≈ ${tps(g).toFixed(1)} tok/s` : "won't load"], ["Share of time on CPU", `${Math.round(((((N - g) * perLayer) / cpuBw) * tps(g)) * 100)}%`]]} />
      <p className="mt-2 text-center text-xs text-muted">Bound model: 8 GB RTX 4060 (272 GB/s) plus dual-channel DDR5 achieving about 60 GB/s on the CPU. 4K context, KV cache on the GPU. Per-token transfers between the two are small and ignored.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Where the bytes come from: speed of each tier.
 * ------------------------------------------------------------------------- */
function Tiers() {
  const [gb, setGb] = useState(4.9);
  const tiers = [
    { label: "GPU memory, RTX 4060 (GDDR6)", bw: 272, tone: "clay" as Tone },
    { label: "Unified memory, M2", bw: 100, tone: "plum" as Tone },
    { label: "DDR5-5600, dual channel", bw: 89.6, tone: "blue" as Tone },
    { label: "Phone LPDDR5 (approx.)", bw: 51, tone: "teal" as Tone },
    { label: "PCIe 4.0 x16 (streaming from host RAM)", bw: 32, tone: "ochre" as Tone },
    { label: "NVMe SSD, PCIe 4.0 (fast)", bw: 7, tone: "ochre" as Tone },
    { label: "SATA SSD", bw: 0.55, tone: "line" as Tone },
  ];
  return (
    <div>
      <Slider label="Bytes read per token" value={gb} min={0.5} max={16} step={0.1} onChange={setGb} format={(v) => `${v.toFixed(1)} GB`} />
      <div className="mt-4">
        <Bars log format={(v) => (v >= 1 ? `${v.toFixed(v >= 10 ? 0 : 1)} tok/s` : `${(1 / v).toFixed(1)} s/token`)} items={tiers.map((t) => ({ label: `${t.label} · ${t.bw} GB/s`, value: t.bw / gb, tone: t.tone }))} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Upper bound if every byte for a token came from that tier at its peak sequential rate. Real SSD reads of scattered pages are slower still.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Planner: every model × quantization on one device.
 * ------------------------------------------------------------------------- */
function Planner() {
  const [dev, setDev] = useState("mac");
  const [ctx, setCtx] = useState(4);
  const [target, setTarget] = useState(10);
  const d = DEVICES.find((x) => x.id === dev)!;
  const cw = 88, ch = 40, x0 = 130, y0 = 40;
  return (
    <div>
      <Choice label="Device" value={dev} onChange={setDev} options={DEVICES.map((x) => ({ value: x.id, label: x.name }))} />
      <Svg w={660} h={y0 + MODELS.length * ch + 20} label="A grid of models by quantization type, coloured by whether each fits and how fast it runs">
        {QUANTS.map((q, j) => <Label key={q.id} x={x0 + j * cw + cw / 2} y={y0 - 12} size={12} tone="ink" bold>{q.id}</Label>)}
        {MODELS.map((m, i) => (
          <g key={m.id}>
            <Label x={x0 - 10} y={y0 + i * ch + ch / 2 + 4} anchor="end" size={12} tone="ink">{m.name}</Label>
            {QUANTS.map((q, j) => {
              const w = weightsB(m, q.bpw), kv = kvB(m, ctx * 1024, 2);
              const fits = d.reserve * 1e9 + w + kv + BUF <= 8e9;
              const t = (0.7 * d.bw * 1e9) / (w + kv);
              const tone: Tone = !fits ? "line" : t >= target ? "sage" : "ochre";
              return (
                <g key={q.id}>
                  <motion.rect x={x0 + j * cw} y={y0 + i * ch} width={cw - 4} height={ch - 4} rx={6} initial={false}
                    animate={{ fill: palette[tone], fillOpacity: fits ? 0.4 : 0.12 }} stroke={palette.line} strokeWidth={0.6} />
                  <Label x={x0 + j * cw + (cw - 4) / 2} y={y0 + i * ch + ch / 2 + 2} size={11} tone={fits ? "ink" : "muted"}>{fits ? `${t.toFixed(t >= 10 ? 0 : 1)} tok/s` : gbs(w)}</Label>
                </g>
              );
            })}
          </g>
        ))}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Context" value={ctx} min={1} max={32} onChange={setCtx} format={(v) => `${v}K tokens`} />
        <Slider label="Speed you need" value={target} min={2} max={40} onChange={setTarget} format={(v) => `${v} tok/s`} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Green: fits and meets your speed. Ochre: fits but slower. Grey: does not fit (cell shows the weight size). Speeds = 70% of bandwidth ÷ bytes per token; rough, single user, F16 KV cache.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>llama.cpp and GGUF</em> gave you the engine and the file. Now the practical question. You have an ordinary machine with 8 GB of memory: a base-model laptop, a phone, or a gaming card with 8 GB of video memory. You want a capable language model running on it, privately and
        offline. Which model? Which quantization? How much context? And how fast will it actually be?
      </p>
      <p>
        This chapter turns everything from the lesson into a plan you can do on the back of an envelope. Two questions decide everything: <strong>does it fit?</strong> (capacity) and
        <strong> how fast does it go?</strong> (bandwidth). We will answer both with real model dimensions, then look at what to do when a model does not quite fit.
      </p>

      <h2>The budget: who gets the 8 GB</h2>
      <p>
        &ldquo;8 GB&rdquo; is the size of the memory, not what your model gets. Four things share it:
      </p>
      <ul>
        <li><strong>The system.</strong> The operating system, the screen and every open app. On a laptop or phone that is easily 3–5 GB. On an 8 GB graphics card it is only a few hundred megabytes for the driver and display, because the OS lives in system RAM.</li>
        <li><strong>The weights.</strong> Parameters × bits per weight ÷ 8, using the average bits of the GGUF type from <em>llama.cpp and GGUF</em>.</li>
        <li><strong>The KV cache.</strong> From <em>The KV cache</em>: 2 (K and V) × layers × KV heads × head size × bytes, per token of context.</li>
        <li><strong>Working buffers.</strong> Activations and scratch space for one step, a few hundred megabytes.</li>
      </ul>
      <Figure title="What fits in your device?" caption="Pick a device, a model and a weight type, then drag the context. Notice how differently the same model fits on a Mac (shared memory) and on an 8 GB GPU (the OS lives elsewhere), and how the KV cache creeps up as context grows.">
        <Budget />
      </Figure>
      <p>
        <strong>Worked example.</strong> Llama 3.1 8B at Q4_K_M: 8.03 × 10⁹ × 4.9 ÷ 8 ≈ 4.9 GB of weights. Its KV cache: 2 × 32 layers × 8 KV heads × 128 × 2 bytes = 131,072 bytes = 128 KiB
        per token, so 8,192 tokens take 1.07 GB. Add 0.4 GB of buffers: 6.4 GB. On a GPU with 8 GB that leaves room; on an 8 GB Mac, where macOS and your browser already hold about 3 GB,
        it does not. (macOS also lets the GPU use only part of RAM by default, roughly two-thirds to three-quarters.)
      </p>

      <h2>The KV cache: the part that grows</h2>
      <p>
        Weights are a fixed cost. The KV cache grows with every token of context, and modern models advertise contexts of 128K tokens. On a small device you will never use that much.
        llama.cpp allocates the cache for the context size you ask for (<code>-c</code>), so asking for less saves memory immediately. The cache can also use fewer bits (<em>KV cache quantization</em>): Q8_0 or Q4_0, the same
        block formats as the weights (<code>--cache-type-k</code> and <code>--cache-type-v</code>).
      </p>
      <Figure title="The cache grows with every word" caption="Drag the context and switch the cache type. Notice that at 128K tokens the 8B model's F16 cache alone is 16 GB, twice the whole device; Q8_0 halves every line.">
        <KvGrowth />
      </Figure>
      <Callout kind="warn" title="Grouped-query attention is why this works at all">
        All four models let several heads share keys and values (<em>MHA, MQA and GQA</em>): 8 KV heads instead of 32 or 40. Without that, the 8B model would need 512 KiB per token instead of 128 KiB,
        and an 8K context alone would take 4 GB.
      </Callout>

      <h2>The speed: bandwidth divided by bytes</h2>
      <p>
        Once it fits, you already know the rule from this whole lesson. Each new token reads all the weights and the KV cache in use:
      </p>
      <Tex block>{"\\text{tokens/s} \\;\\approx\\; \\eta \\times \\frac{\\text{bandwidth}}{\\text{weight bytes} + \\text{KV bytes in use}}"}</Tex>
      <p>
        where <Tex>{"\\eta"}</Tex> (eta) is the efficiency, the share of peak bandwidth the engine actually achieves, typically 60–85%. For the 8B model at Q4_K_M on an M2 (100 GB/s; it needs the 16 GB version, as you just saw) with a 4K
        context in use: 100 ÷ (4.9 + 0.5) ≈ 18.5 tokens/s bound, about 13 tokens/s expected. On an 8 GB RTX 4060 (272 GB/s): about 50 bound, 35 expected.
      </p>
      <Figure title="Speed follows the size of the file" caption="Change the device, model and weight type. Notice that the clay bar moves almost exactly in proportion to bytes: Q8_0 is about half the speed of Q4_K_M, and the 3B model is about 2.5× faster than the 8B.">
        <Speed />
      </Figure>
      <p>
        The first token is different. Prefill is compute-bound (<em>Prefill vs decode</em>), so a long prompt on a small device can take seconds before any text appears. A laptop CPU might process
        tens to a few hundred prompt tokens per second on an 8B model; a laptop or phone GPU or NPU, several hundred to a few thousand. Keep prompts short, and reuse the KV cache of a fixed system
        prompt across turns (llama.cpp does this automatically in a conversation).
      </p>

      <h2>When it does not fit: offloading</h2>
      <p>
        What if the model is a little too big for the GPU? llama.cpp can split it by layers: <code>-ngl 30</code> puts 30 layers in GPU memory and leaves the rest in system RAM, where the CPU
        computes them. Each token then flows through the GPU layers and the CPU layers in turn. Only the small activation vector crosses between them, so the cost is the time to read each part
        from its own memory:
      </p>
      <Tex block>{"t_{\\text{token}} \\approx \\frac{\\text{bytes on GPU}}{B_{\\text{GPU}}} + \\frac{\\text{bytes on CPU}}{B_{\\text{CPU}}}"}</Tex>
      <Figure title="A small part on the CPU slows everything" caption="Drag the layer count up from 0. The speed barely moves at first, then rises steeply near the end: the slow CPU part dominates the time until almost nothing is left on it. Notice where GPU memory runs out.">
        <Offload />
      </Figure>
      <Analogy title="A relay race with one slow runner">
        <p>
          Offloading is a relay where each runner carries the baton over their share of the track. The GPU runs 4–5 times faster than the CPU, but if the CPU still has to cover a quarter of the distance, the
          team&apos;s time is mostly the CPU&apos;s. Giving the fast runner more of the track only pays off once the slow runner&apos;s share gets small.
        </p>
      </Analogy>
      <p>
        <strong>Worked example.</strong> Qwen2.5 14B at Q4_K_M is about 9.0 GB, too big for an 8 GB card. With about 6 GB of the weights on the GPU and 3 GB on the CPU:
        6 ÷ 272 + 3 ÷ 60 ≈ 22 + 50 = 72 ms per token, about 14 tokens/s. A third of the bytes take over two-thirds of the time.
      </p>
      <p>
        Mixture-of-experts models change the picture. From <em>Mixture of experts</em>, each token uses only a few experts, so it reads only a fraction of the weights. A popular trick is to keep
        the attention and shared layers on the GPU and the large, rarely-touched expert weights in system RAM, where each token reads only the few experts it is routed to.
      </p>

      <h2>The last resort: streaming from storage</h2>
      <p>
        If the model is bigger than all your RAM, mmap from <em>llama.cpp and GGUF</em> still lets it run: pages are read from the SSD as needed and evicted to make room for others. But every token
        then re-reads most of the model from storage, which is tens to hundreds of times slower than memory.
      </p>
      <Figure title="Falling out of memory is a cliff" caption="Drag the bytes per token. Notice the cliff between memory (tens to hundreds of GB/s) and storage (a few GB/s): the same 4.9 GB model goes from tens of tokens per second to over half a second per token.">
        <Tiers />
      </Figure>
      <p>
        Research systems push this frontier by reading less. Apple&apos;s &ldquo;LLM in a flash&rdquo; work (2023) predicts which MLP neurons will be active for a token and loads only those rows from
        flash storage, reusing recently loaded ones. It only works because ReLU-style models leave most neurons inactive per token. For ordinary dense models, the practical rule stands: the weights
        you need every token must live in memory.
      </p>

      <h2>Putting it together: choosing a model</h2>
      <p>
        Now you can plan the whole thing. For your device and context, list each model at each quantization, cross out what does not fit, and estimate the speed of the rest:
      </p>
      <Figure title="Find a setting that fits and is fast enough" caption="Pick a device, then drag the context and the speed you need. Notice the diagonal frontier: moving right (fewer bits) lets a bigger model fit. On a phone only the 1B and 3B survive; the 8 GB GPU fits the 8B model up to Q4_K_M and runs it fast.">
        <Planner />
      </Figure>
      <DataTable
        head={["Your 8 GB device", "A good starting point", "Rough speed"]}
        rows={[
          ["Phone (≈ 3–4 GB usable)", "1B–3B at Q4_K_M, 4K context", "tens of tok/s for 1B, ≈ 10–15 tok/s for 3B"],
          ["8 GB Mac or laptop (≈ 4–5 GB usable)", "3B at Q6_K or Q8_0, or 8B at Q3_K_M with a short context", "≈ 10–25 tok/s"],
          ["8 GB GPU (≈ 7 GB usable)", "8B at Q4_K_M, 8K context", "≈ 30–40 tok/s"],
          ["8 GB GPU + 32 GB RAM", "14B at Q4_K_M with partial offload", "≈ 10–15 tok/s"],
        ]}
      />
      <Picture>
        <p>
          Picture a suitcase and a conveyor belt. The suitcase is your memory: the weights, the KV cache and the system all have to go in, or nothing travels. The belt is your bandwidth: every token,
          everything you packed rides past once, so the more you pack the slower the trip. Quantization shrinks every item, which helps both at once. Offloading puts some items in a second, slower suitcase;
          storage streaming carries them by post.
        </p>
      </Picture>
      <Callout>
        Fit first, then speed. Capacity is a yes-or-no wall set by weights + KV cache + system; speed is bandwidth ÷ bytes per token. Shrinking the bytes (fewer bits, shorter context, a quantized
        cache) is the only lever that improves both.
      </Callout>
      <Callout kind="warn" title="Simplifications">
        All speeds here are single-user estimates from bandwidth alone. Real engines lose time to kernel launches, sampling and attention over long contexts, and small devices throttle when hot.
        Quality also changes with quantization; the planner shows what fits and how fast, not how well the model answers. For that, use the checks from <em>Is the faster model still good?</em>
      </Callout>

      <Quiz
        q="An 8B model at Q4_K_M (4.9 GB) runs at 12 tok/s on a laptop with 4K context. You switch to Q8_0 (8.5 GB) on a machine with enough memory. Roughly what speed do you expect?"
        choices={["About 24 tok/s", "About 12 tok/s", "About 7 tok/s", "About 3 tok/s"]}
        answer={2}
        explain="Bytes per token go from about 5.4 GB to about 9 GB (weights plus a 0.5 GB cache), so speed drops by about 9 ÷ 5.4 ≈ 1.7×: 12 ÷ 1.7 ≈ 7 tok/s."
      />
      <Quiz
        q="With 90% of a model's bytes on a 272 GB/s GPU and 10% on a 60 GB/s CPU, what share of each token's time is spent on the CPU part?"
        choices={["10%", "About 20%", "About a third", "About 90%"]}
        answer={2}
        explain="Per GB of model: GPU 0.9 ÷ 272 ≈ 3.3 ms, CPU 0.1 ÷ 60 ≈ 1.7 ms. The CPU's 10% of bytes takes about 1.7 ÷ 5.0 ≈ 34% of the time."
      />
      <Quiz
        q={<>You need a 32K-token context for long documents on an 8 GB GPU with Llama 3.1 8B. What is the most effective change?</>}
        choices={["Use more CPU threads", "Quantize the KV cache to Q8_0 (or Q4_0) and keep weights at Q4_K_M", "Switch from Q4_K_M to F16 weights", "Increase -ngl"]}
        answer={1}
        explain="At 32K tokens the F16 cache is 4.3 GB, too much next to 4.9 GB of weights. A Q8_0 cache is about 2.3 GB, bringing the total to about 7.6 GB: just squeezed in. A Q4_0 cache (about 1.2 GB) leaves comfortable room."
      />

      <Recap items={[
        <>Memory needed ≈ system share + weights (params × bits ÷ 8) + KV cache (per-token size × context) + a few hundred MB of buffers.</>,
        <>The KV cache grows linearly with context: 128 KiB per token for Llama 3.1 8B in F16, so set the context you need and consider a quantized cache.</>,
        <>Single-user speed ≈ 60–85% of bandwidth ÷ bytes read per token; every halving of bytes roughly doubles speed.</>,
        <>Offloading splits layers between GPU and CPU; time adds up per part, so the slow part dominates until it is small.</>,
        <>Streaming weights from an SSD works but runs at storage speed: seconds per token instead of tokens per second.</>,
      ]} />
      <p>
        That ends Part D. You can now make a model cheaper in every way that matters: a smaller memory, a different design, fewer bits, fewer weights and fewer steps. You can check that it is still
        good, and you can plan how to run it on a small machine for one person. The next part goes the other way: one big GPU, and a crowd.
      </p>
      <p>Next: <em>Why batching works</em>, because serving many people at once is what makes a big GPU worth its price.</p>
    </>
  );
}
