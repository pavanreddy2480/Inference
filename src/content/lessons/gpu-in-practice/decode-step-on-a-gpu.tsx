"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Code, DataTable, palette, fmt, type Tone,
  Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";

/* Llama 3 8B (official config) on an H100 SXM (datasheet), BF16 weights and KV cache. */
const D = 4096, KVD = 1024, F = 14336, V = 128256, LAYERS = 32;
const BW = 3.35e12, PEAK = 989e12, EFF = 0.85, FIXED = 2; // FIXED: µs per kernel (ramp-up, tail, gap); illustrative
const KV_PER_TOKEN_LAYER = 2 * KVD * 2; // K and V, 2 bytes each: 4 KiB

type Kern = { id: string; name: string; bytes: (ctx: number) => number; flops: (ctx: number) => number; cat: Cat };
type Cat = "small" | "proj" | "mlp" | "attn" | "head";
const CAT: Record<Cat, { name: string; tone: Tone }> = {
  mlp: { name: "MLP GEMVs", tone: "clay" },
  proj: { name: "Attention projections", tone: "ochre" },
  attn: { name: "Attention (KV cache)", tone: "blue" },
  head: { name: "LM head", tone: "plum" },
  small: { name: "Small kernels", tone: "teal" },
};
const LAYER: Kern[] = [
  { id: "norm1", name: "RMSNorm", bytes: () => 3 * D * 2, flops: () => 4 * D, cat: "small" },
  { id: "qkv", name: "QKV GEMV", bytes: () => D * (D + 2 * KVD) * 2, flops: () => 2 * D * (D + 2 * KVD), cat: "proj" },
  { id: "rope", name: "RoPE", bytes: () => (D + KVD) * 4, flops: () => 6 * (D + KVD), cat: "small" },
  { id: "kvw", name: "KV write", bytes: () => KV_PER_TOKEN_LAYER * 2, flops: () => 0, cat: "small" },
  { id: "attn", name: "Attention", bytes: (c) => c * KV_PER_TOKEN_LAYER, flops: (c) => 4 * D * c, cat: "attn" },
  { id: "o", name: "O proj", bytes: () => D * D * 2, flops: () => 2 * D * D, cat: "proj" },
  { id: "add1", name: "Residual add", bytes: () => 3 * D * 2, flops: () => D, cat: "small" },
  { id: "norm2", name: "RMSNorm", bytes: () => 3 * D * 2, flops: () => 4 * D, cat: "small" },
  { id: "gu", name: "Gate+up GEMV", bytes: () => D * 2 * F * 2, flops: () => 2 * D * 2 * F, cat: "mlp" },
  { id: "act", name: "SiLU × mul", bytes: () => 3 * F * 2, flops: () => 5 * F, cat: "small" },
  { id: "down", name: "Down GEMV", bytes: () => F * D * 2, flops: () => 2 * F * D, cat: "mlp" },
  { id: "add2", name: "Residual add", bytes: () => 3 * D * 2, flops: () => D, cat: "small" },
];
const TAIL: Kern[] = [
  { id: "fnorm", name: "Final RMSNorm", bytes: () => 3 * D * 2, flops: () => 4 * D, cat: "small" },
  { id: "head", name: "LM head GEMV", bytes: () => V * D * 2, flops: () => 2 * V * D, cat: "head" },
  { id: "sample", name: "Sampling", bytes: () => V * 4, flops: () => 4 * V, cat: "small" },
];
const kTime = (k: Kern, ctx: number) => (k.bytes(ctx) / (BW * EFF)) * 1e6 + FIXED; // µs
const usf = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} ms` : `${v.toFixed(v >= 10 ? 0 : 1)} µs`);

/* Fused layer: residual add folded into the next RMSNorm, RoPE and KV write in one kernel. */
const FUSED_IDS = new Set(["add1", "add2", "kvw"]);
function stepKernels(fused: boolean): Kern[] {
  const layer = fused ? LAYER.filter((k) => !FUSED_IDS.has(k.id)) : LAYER;
  const out: Kern[] = [{ id: "embed", name: "Embedding lookup", bytes: () => D * 2, flops: () => 0, cat: "small" }];
  for (let l = 0; l < LAYERS; l++) out.push(...layer);
  out.push(...TAIL);
  return out;
}
type Span = { s: number; e: number };
function simulate(durs: number[], cpuCost: number) {
  const gpu: Span[] = [];
  let t = 0, gEnd = 0;
  for (const d of durs) {
    t += cpuCost;
    const gs = Math.max(t, gEnd);
    gpu.push({ s: gs, e: gs + d });
    gEnd = gs + d;
  }
  return { gpu, total: gEnd };
}

/* ----------------------------------------------------------------------------
 * 1. Follow the token through one layer.
 * ------------------------------------------------------------------------- */
function OneLayer() {
  const ctx = 4096;
  const seq = [
    { k: { id: "embed", name: "Embedding", bytes: () => D * 2, flops: () => 0, cat: "small" as Cat }, shape: "token id → vector of 4,096", what: <>Look up the token&apos;s row in the 128,256 × 4,096 embedding table. Only one 8 KB row is read, not the whole 1 GB table.</> },
    { k: LAYER[0], shape: "4,096 → 4,096", what: <>Scale the vector so its root-mean-square is 1, times a learned weight per element (<em>MLP blocks, norms and residuals</em>). Tiny: 4,096 numbers.</> },
    { k: LAYER[1], shape: "4,096 → 4,096 + 1,024 + 1,024", what: <>One matrix-vector product makes the query (32 heads × 128), key and value (8 KV heads × 128 each, thanks to GQA). The three weight matrices are stored side by side, so this is one kernel reading 50 MB.</> },
    { k: LAYER[2], shape: "rotate q and k", what: <>Rotary position embedding: rotate pairs of numbers in q and k by angles that depend on the token&apos;s position.</> },
    { k: LAYER[3], shape: "append k, v to cache", what: <>Write this token&apos;s new key and value (4 KB) into the KV cache, so future tokens can attend to it (<em>The KV cache</em>).</> },
    { k: LAYER[4], shape: "q × all cached k, v", what: <>Each of the 32 query heads scores against every cached key of its KV group and averages the values. With 4,096 tokens of context this reads 16.8 MB of cache. Decode attention kernels split the context across SMs so that one query can still use the whole GPU.</> },
    { k: LAYER[5], shape: "4,096 → 4,096", what: <>Output projection mixes the 32 heads&apos; results back into one vector: a 4,096 × 4,096 GEMV, 33.6 MB.</> },
    { k: LAYER[6], shape: "x + attention output", what: <>Add the result onto the residual stream. Another tiny element-wise kernel.</> },
    { k: LAYER[7], shape: "4,096 → 4,096", what: <>The second RMSNorm, before the MLP.</> },
    { k: LAYER[8], shape: "4,096 → 2 × 14,336", what: <>The biggest kernel of the layer: the gate and up projections stored together, 4,096 × 28,672 weights, 235 MB. More than half of the layer&apos;s bytes.</> },
    { k: LAYER[9], shape: "2 × 14,336 → 14,336", what: <>SwiGLU activation: SiLU of the gate times the up value, element by element.</> },
    { k: LAYER[10], shape: "14,336 → 4,096", what: <>Down projection back to the model width: 117 MB. Then the second residual add closes the layer.</> },
    { k: TAIL[1], shape: "4,096 → 128,256 scores", what: <>After all 32 layers and a final RMSNorm, the LM head turns the vector into one score per vocabulary entry. Its 1.05 GB weight matrix makes it the single largest kernel of the step.</> },
    { k: TAIL[2], shape: "128,256 scores → 1 token", what: <>Softmax, temperature, top-p and a random draw pick the next token on the GPU (<em>From scores to the next word</em>). Its id is the only thing the CPU needs back.</> },
  ];
  return (
    <Stepper steps={seq.map((x) => ({ title: x.k.name, text: x.what }))} render={(s) => {
      const cur = seq[s];
      const b = cur.k.bytes(ctx), t = kTime(cur.k, ctx);
      return (
        <Svg w={660} h={226} label="The kernels of one decode step in order, with the current kernel's shape, bytes read and estimated time">
          {seq.map((x, i) => {
            const col = i % 7, row = Math.floor(i / 7);
            const bx = 12 + col * 92, by = 14 + row * 50;
            const on = i === s;
            const tone = CAT[x.k.cat].tone;
            return (
              <g key={i}>
                <motion.rect x={bx} y={by} width={84} height={38} rx={8} stroke={palette[tone]} strokeWidth={on ? 2.2 : 1.2} initial={false}
                  animate={{ fill: on ? palette[tone] : palette.card, fillOpacity: on ? 0.3 : 1, opacity: i <= s ? 1 : 0.4 }} />
                <text x={bx + 42} y={by + 23} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{x.k.name.replace(" GEMV", "")}</text>
              </g>
            );
          })}
                    <Label x={330} y={128} size={11} tone="muted">{s >= 1 && s <= 11 ? "inside every one of the 32 layers" : s === 0 ? "once per step, before layer 1" : "once per step, after layer 32"}</Label>
          <line x1={12} x2={648} y1={142} y2={142} stroke={palette.line} />
          <Label x={20} y={166} anchor="start" size={12} tone="ink" bold>{cur.k.name}</Label>
          <Label x={20} y={186} anchor="start" size={11}>{cur.shape}</Label>
          <Label x={420} y={166} anchor="start" size={11}>reads</Label>
          <Label x={640} y={166} anchor="end" size={12} tone="ochre" bold>{fmt(b, "B")}</Label>
          <Label x={420} y={186} anchor="start" size={11}>FLOPs</Label>
          <Label x={640} y={186} anchor="end" size={12} tone="clay" bold>{cur.k.flops(ctx) ? fmt(cur.k.flops(ctx)) : "≈ 0"}</Label>
          <Label x={420} y={206} anchor="start" size={11}>est. time on H100</Label>
          <Label x={640} y={206} anchor="end" size={12} tone="ink" bold>{usf(t)}</Label>
          <Label x={20} y={214} anchor="start" size={11}>context 4,096 tokens · batch 1 · BF16</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Per-kernel cost inside one layer, with a context slider.
 * ------------------------------------------------------------------------- */
function LayerBars() {
  const [lc, setLc] = useState(12); // log2(context)
  const ctx = 2 ** lc;
  const items = LAYER.map((k) => ({ label: k.name, value: +kTime(k, ctx).toFixed(1), tone: CAT[k.cat].tone }));
  const total = items.reduce((a, b) => a + b.value, 0);
  const smalls = LAYER.filter((k) => k.cat === "small").reduce((a, k) => a + kTime(k, ctx), 0);
  return (
    <div>
      <Bars items={items} format={(v) => `${v} µs`} />
      <div className="mt-4 space-y-2">
        <Slider label="Context length" value={lc} min={9} max={17} onChange={setLc} format={() => ctx.toLocaleString("en-US")} />
      </div>
      <Stats items={[["One layer", usf(total)], ["× 32 layers", usf(total * 32)], ["Small kernels' share", `${Math.round((smalls / total) * 100)}%`], ["Attention's share", `${Math.round((kTime(LAYER[4], ctx) / total) * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The whole step as a timeline.
 * ------------------------------------------------------------------------- */
function StepTimeline() {
  const [mode, setMode] = useState<"graph" | "eager">("graph");
  const [zoom, setZoom] = useState<"step" | "layer">("step");
  const [cpu, setCpu] = useState(20);
  const ctx = 4096;
  const ks = stepKernels(false);
  const durs = ks.map((k) => kTime(k, ctx));
  const sim = simulate(durs, mode === "graph" ? 0 : cpu);
  const graphLaunch = mode === "graph" ? 3 : 0;
  const end = sim.total + graphLaunch;
  const viewEnd = zoom === "step" ? end : sim.gpu[13].e + graphLaunch + 2;
  const L = 14, W = 650, span = W - 2 * L;
  const X = (t: number) => +(L + (Math.min(t, viewEnd) / viewEnd) * span).toFixed(1);
  const work = durs.reduce((a, b) => a + b, 0);
  const bytes = ks.reduce((a, k) => a + k.bytes(ctx), 0);
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Launch" value={mode} onChange={setMode} options={[{ value: "graph", label: "CUDA graph" }, { value: "eager", label: "Eager, one launch per kernel" }]} />
        <Choice label="Zoom" value={zoom} onChange={setZoom} options={[{ value: "step", label: "Whole step" }, { value: "layer", label: "Layer 1" }]} />
      </div>
      <Svg w={W} h={150} label="Timeline of every kernel in one decode step, coloured by kind">
        <rect x={L} y={30} width={span} height={44} rx={4} fill={palette.sunken} />
        {sim.gpu.map((g, i) => {
          const s0 = g.s + graphLaunch, e0 = g.e + graphLaunch;
          if (s0 > viewEnd) return null;
          return <rect key={i} x={X(s0)} y={32} width={Math.max(0.8, X(e0) - X(s0) - (zoom === "layer" ? 1 : 0.15))} height={40} fill={palette[CAT[ks[i].cat].tone]} fillOpacity={0.7} />;
        })}
        {zoom === "step" && [0, 8, 16, 24, 31].map((l) => {
          const i = 1 + l * 12;
          return <g key={l}><line x1={X(sim.gpu[i].s + graphLaunch)} x2={X(sim.gpu[i].s + graphLaunch)} y1={76} y2={86} stroke={palette.muted} /><Label x={X(sim.gpu[i].s + graphLaunch)} y={98} size={11}>L{l + 1}</Label></g>;
        })}
        {zoom === "layer" && sim.gpu.slice(1, 13).map((g, i) => (X(g.e) - X(g.s) > 40) && (
          <text key={i} x={(X(g.s + graphLaunch) + X(g.e + graphLaunch)) / 2} y={56} textAnchor="middle" fontSize={11} fill={palette.ink}>{LAYER[i].name.replace(" GEMV", "")}</text>
        ))}
        <Label x={L} y={20} anchor="start" size={11} tone="ink" bold>GPU</Label>
        <Label x={W - L} y={20} anchor="end" size={11}>{zoom === "step" ? `0 → ${usf(end)}` : `first ${usf(viewEnd)}`}</Label>
        {Object.entries(CAT).map(([c, v], i) => (
          <g key={c}>
            <rect x={L + i * 128} y={116} width={12} height={12} rx={3} fill={palette[v.tone]} fillOpacity={0.7} />
            <Label x={L + 18 + i * 128} y={126} anchor="start" size={11}>{v.name}</Label>
          </g>
        ))}
        <Label x={W / 2} y={146} size={11}>white gaps between bars = GPU idle</Label>
      </Svg>
      {mode === "eager" && <div className="mt-3 space-y-2"><Slider label="CPU cost per launch" value={cpu} min={2} max={40} onChange={setCpu} format={(v) => `${v} µs`} /></div>}
      <Stats items={[["Kernels", ks.length], ["Step time", usf(end)], ["Tokens/s", (1e6 / end).toFixed(0)], ["Average bandwidth", `${((bytes / (end * 1e-6)) / 1e12).toFixed(2)} TB/s`]]} />
      <p className="mt-2 text-center text-xs text-muted">Model: each kernel takes bytes ÷ (85% of 3.35 TB/s) + 2 µs. Illustrative, not a measured trace; GPU busy {Math.round((work / end) * 100)}%.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Where the time goes, three configurations.
 * ------------------------------------------------------------------------- */
function Breakdown() {
  const [cfg, setCfg] = useState<"eager" | "graph" | "fused">("eager");
  const ctx = 4096, cpu = 20;
  const ks = stepKernels(cfg === "fused");
  const durs = ks.map((k) => kTime(k, ctx));
  const sim = simulate(durs, cfg === "eager" ? cpu : 0);
  const total = sim.total + (cfg === "eager" ? 0 : 3);
  const per: Record<string, number> = { mlp: 0, proj: 0, attn: 0, head: 0, small: 0 };
  ks.forEach((k, i) => { per[k.cat] += k.cat === "small" ? durs[i] : durs[i] - FIXED; per.small += k.cat === "small" ? 0 : FIXED; });
  const busy = durs.reduce((a, b) => a + b, 0);
  const idle = total - busy;
  const parts: { name: string; v: number; tone: Tone }[] = [
    ...(["mlp", "proj", "attn", "head"] as Cat[]).map((c) => ({ name: CAT[c].name, v: per[c], tone: CAT[c].tone })),
    { name: "Fixed per-kernel cost", v: per.small, tone: "teal" as Tone },
    { name: "GPU idle (waiting for launches)", v: idle, tone: "line" as Tone },
  ];
  const ideal = ks.reduce((a, k) => a + k.bytes(ctx), 0) / BW * 1e6;
  const W = 640, L = 14, span = W - 2 * L;
  const maxT = 13000;
  let acc = 0;
  return (
    <div>
      <Choice value={cfg} onChange={setCfg} options={[{ value: "eager", label: "Eager, unfused" }, { value: "graph", label: "+ CUDA graph" }, { value: "fused", label: "+ fusion" }]} />
      <Svg w={W} h={210} label="A stacked bar of one decode step's time split into weight reads, attention, fixed kernel costs and idle time">
        <rect x={L} y={24} width={span} height={40} rx={6} fill={palette.sunken} />
        {parts.map((p) => {
          const x = L + (acc / maxT) * span, w = (p.v / maxT) * span;
          acc += p.v;
          return <motion.rect key={p.name} y={24} height={40} initial={false} animate={{ x: +x.toFixed(1), width: +Math.max(0, w - 0.5).toFixed(1) }} transition={{ duration: 0.5 }}
            fill={p.tone === "line" ? palette.sunken : palette[p.tone]} fillOpacity={0.75} stroke={p.tone === "line" ? palette.muted : "none"} strokeDasharray="3 2" />;
        })}
        <line x1={L + (ideal / maxT) * span} x2={L + (ideal / maxT) * span} y1={14} y2={74} stroke={palette.ink} strokeWidth={1.5} strokeDasharray="4 3" />
        <Label x={L + (ideal / maxT) * span + 4} y={12} anchor="start" size={11} tone="ink">bandwidth limit {usf(ideal)}</Label>
        {parts.map((p, i) => (
          <g key={"lg" + p.name}>
            <rect x={L + (i % 2) * 320} y={92 + Math.floor(i / 2) * 22} width={12} height={12} rx={3} fill={p.tone === "line" ? palette.sunken : palette[p.tone]} fillOpacity={0.75} stroke={p.tone === "line" ? palette.muted : "none"} />
            <Label x={L + 18 + (i % 2) * 320} y={102 + Math.floor(i / 2) * 22} anchor="start" size={11} tone="ink">{p.name}</Label>
            <Label x={L + 300 + (i % 2) * 320} y={102 + Math.floor(i / 2) * 22} anchor="end" size={11} tone="ink" bold>{usf(p.v)}</Label>
          </g>
        ))}
        <Label x={W / 2} y={190} size={13} tone="ink" bold>{ks.length} kernels · {usf(total)} per token · {(1e6 / total).toFixed(0)} tokens/s</Label>
        <Label x={W / 2} y={206} size={11}>{Math.round((ideal / total) * 100)}% of the bandwidth limit · eager launches cost 20 µs each (illustrative)</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The decode kernels on the roofline; batch moves some of them.
 * ------------------------------------------------------------------------- */
function DecodeRoofline() {
  const [lb, setLb] = useState(0);
  const B = 2 ** lb;
  const W = 640, H = 300, Lm = 62, R = 18, T = 20, Bm = 50;
  const xr = [-1, 3.5], yr = [11, 15.3];
  const X = (v: number) => +(Lm + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - Lm - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - Bm)).toFixed(1);
  const gemvAI = (n: number, k: number) => (2 * B * n * k) / (2 * n * k + 2 * B * (n + k));
  const pts = [
    { name: "weight GEMVs (MLP, projections, LM head)", ai: gemvAI(28672, 4096), tone: "clay" as Tone, dy: 24, left: false },
    { name: "attention", ai: 4, tone: "blue" as Tone, dy: -12, left: true },
    { name: "norms, adds, activation", ai: 0.6, tone: "teal" as Tone, dy: -12, left: true },
  ];
  const roof = `M ${X(0.1)} ${Y(BW * 0.1)} L ${X(PEAK / BW)} ${Y(PEAK)} L ${X(3000)} ${Y(PEAK)}`;
  return (
    <div>
      <Svg w={W} h={H} label="H100 roofline with three groups of decode kernels; the weight GEMVs move right as batch size grows">
        {[0.1, 1, 10, 100, 1000].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - Bm + 16} size={11}>{v < 1 ? v : fmt(v)}</Label></g>)}
        {[1e11, 1e12, 1e13, 1e14, 1e15].map((v) => <g key={v}><line x1={Lm} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={Lm - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
        <Label x={(Lm + W - R) / 2} y={H - 10} size={12} bold>Arithmetic intensity (FLOP/byte)</Label>
        <text transform={`translate(14 ${(T + H - Bm) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>attainable FLOP/s</text>
        <path d={roof} fill="none" stroke={palette.ink} strokeWidth={2.4} />
        <Label x={X(PEAK / BW)} y={Y(PEAK) - 8} anchor="end" size={11} tone="plum" bold>ridge ≈ 295</Label>
        {pts.map((p) => {
          const perf = Math.min(PEAK, BW * p.ai);
          return (
            <g key={p.name}>
              <motion.circle initial={false} animate={{ cx: X(p.ai), cy: Y(perf) }} r={7} fill={palette[p.tone]} stroke="var(--card-strong)" strokeWidth={1.5} />
              <motion.text initial={false} animate={{ x: X(p.ai) + (p.left || p.ai > 60 ? -10 : 10), y: Y(perf) + p.dy }} textAnchor={p.left || p.ai > 60 ? "end" : "start"} fontSize={11} fontWeight={600} fill={palette[p.tone]}>{p.name}</motion.text>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={lb} min={0} max={9} onChange={setLb} format={() => String(B)} />
      </div>
      <Stats items={[["GEMV intensity", `${pts[0].ai.toFixed(1)} FLOP/B`], ["Attention intensity", "≈ 4 FLOP/B"], ["GEMVs' share of peak", `${((Math.min(PEAK, BW * pts[0].ai) / PEAK) * 100).toFixed(1)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Batch and context: what one step costs and what it yields.
 * ------------------------------------------------------------------------- */
function BatchScaling() {
  const [lb, setLb] = useState(4);
  const [lc, setLc] = useState(12);
  const B = 2 ** lb, C = 2 ** lc;
  const wBytes = 2 * (LAYERS * (D * (D + 2 * KVD) + D * D + 3 * D * F) + V * D);
  const kvBytes = B * C * KV_PER_TOKEN_LAYER * LAYERS;
  const flops = 2 * 8.03e9 * B + B * LAYERS * 4 * D * C;
  const tw = (wBytes / (BW * EFF)) * 1e3, tc = (2 * 8.03e9 * B / (PEAK * 0.6)) * 1e3;
  const tkv = (kvBytes / (BW * EFF)) * 1e3;
  const tfix = ((LAYERS * 9 + 4) * FIXED) / 1e3;
  const tGemv = Math.max(tw, tc);
  const step = tGemv + tkv + tfix;
  const fits = wBytes + kvBytes < 80e9;
  const W = 640, L = 150, BWd = 440, maxMs = Math.max(step, 10);
  const parts = [
    { n: tw >= tc ? "Weights (read once)" : "Weights (compute-bound)", v: tGemv, tone: "clay" as Tone },
    { n: "KV cache (per sequence)", v: tkv, tone: "blue" as Tone },
    { n: "Fixed kernel costs", v: tfix, tone: "teal" as Tone },
  ];
  let acc = 0;
  return (
    <div>
      <Svg w={W} h={150} label="A stacked bar of one decode step's time for the chosen batch size and context length">
        <Label x={L - 10} y={42} anchor="end" size={12} tone="ink" bold>One step</Label>
        <rect x={L} y={24} width={BWd} height={30} rx={6} fill={palette.sunken} />
        {parts.map((p) => {
          const x = L + (acc / maxMs) * BWd, w = (p.v / maxMs) * BWd;
          acc += p.v;
          return <motion.rect key={p.n} y={24} height={30} initial={false} animate={{ x: +x.toFixed(1), width: +Math.max(0, w).toFixed(1) }} fill={palette[p.tone]} fillOpacity={0.7} transition={{ duration: 0.4 }} />;
        })}
        {parts.map((p, i) => (
          <g key={"l" + p.n}>
            <rect x={L + i * 150 - 130 + (i === 0 ? 0 : 0)} y={72} width={12} height={12} rx={3} fill={palette[p.tone]} fillOpacity={0.7} />
            <Label x={L + i * 150 - 112} y={82} anchor="start" size={11} tone="ink">{p.n}</Label>
            <Label x={L + i * 150 - 112} y={98} anchor="start" size={11}>{p.v.toFixed(2)} ms</Label>
          </g>
        ))}
        <Label x={W / 2} y={134} size={13} tone={fits ? "ink" : "clay"} bold>
          {fits ? `${step.toFixed(2)} ms per step · ${(B / step * 1e3).toFixed(0)} tokens/s in total · ${(1e3 / step).toFixed(0)} tokens/s per user`
            : `Does not fit: weights + KV cache = ${((wBytes + kvBytes) / 1e9).toFixed(0)} GB > 80 GB of HBM`}
        </Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={lb} min={0} max={8} onChange={setLb} format={() => String(B)} />
        <Slider label="Context per user" value={lc} min={9} max={15} onChange={setLc} format={() => C.toLocaleString("en-US")} />
      </div>
      <Stats items={[["Weights read", fmt(wBytes, "B")], ["KV cache read", fmt(kvBytes, "B")], ["FLOPs", fmt(flops)], ["Memory needed", fmt(wBytes + kvBytes, "B")]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Between two steps: the round trip to the CPU.
 * ------------------------------------------------------------------------- */
function Handshake() {
  const steps = [
    { title: "The GPU runs step n", text: <>One graph launch, about 300 kernels, 6 ms of reading weights. The CPU has nothing to do but wait.</> },
    { title: "Sampling writes one token id", text: <>The last kernel leaves a single integer per sequence in GPU memory: the chosen token.</> },
    { title: "Copy 4 bytes back, and wait", text: <>The CPU needs that id, so it copies it back and synchronizes. This is the one unavoidable round trip of each step.</> },
    { title: "CPU bookkeeping, GPU idle", text: <>Detokenize and stream the text to the user, check stop conditions, and let the scheduler add new requests and remove finished ones. In a simple loop the GPU sits idle for all of this.</> },
    { title: "Launch step n+1", text: <>The next graph launch goes out and the cycle repeats. At 6 ms per step, a 0.5 ms CPU gap costs nearly 8% of throughput.</> },
    { title: "Overlap: prepare the next step early", text: <>Modern engines overlap the bookkeeping with the GPU&apos;s work: they prepare step n+1&apos;s inputs and launch it as soon as the token is known, and do the slower text work while the GPU is already busy. The gap shrinks to the round trip itself.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const overlap = s === 5;
      const L = 70, W = 640;
      const gpu1 = { s: 0, e: 300 }, samp = { s: 300, e: 312 };
      const copy = { s: 312, e: 322 };
      const book = overlap ? { s: 338, e: 400 } : { s: 322, e: 384 };
      const launch = overlap ? { s: 322, e: 330 } : { s: 384, e: 392 };
      const gpu2 = { s: launch.e + 4, e: 520 }; // runs on past the edge of the drawing
      const X = (t: number) => +(L + (t / 520) * (W - L - 14)).toFixed(1);
      const show = (k: number) => s >= k || overlap;
      const seg = (sp: Span, y: number, tone: Tone, on: boolean, label?: string) => (
        <motion.g initial={false} animate={{ opacity: on ? 1 : 0.12 }}>
          <rect x={X(sp.s)} y={y} width={Math.max(3, X(sp.e) - X(sp.s))} height={30} rx={4} fill={palette[tone]} fillOpacity={0.6} stroke={palette[tone]} />
          {label && X(sp.e) - X(sp.s) > 50 && <text x={(X(sp.s) + X(sp.e)) / 2} y={y + 19} textAnchor="middle" fontSize={11} fill={palette.ink}>{label}</text>}
        </motion.g>
      );
      return (
        <Svg w={W} h={190} label="CPU and GPU timelines around the boundary between two decode steps">
          <Label x={L - 10} y={54} anchor="end" size={12} tone="ink" bold>CPU</Label>
          <Label x={L - 10} y={124} anchor="end" size={12} tone="ink" bold>GPU</Label>
          <rect x={L} y={34} width={W - L - 14} height={34} rx={4} fill={palette.sunken} />
          <rect x={L} y={104} width={W - L - 14} height={34} rx={4} fill={palette.sunken} />
          {seg(gpu1, 106, "clay", true, "step n: ~300 kernels")}
          {seg(samp, 106, "plum", show(1))}
          {seg(copy, 36, "ochre", show(2))}
          {seg(book, 36, "blue", show(3), "bookkeeping")}
          {seg(launch, 36, "teal", show(4))}
          {seg(gpu2, 106, "clay", show(4), "step n+1")}
          {show(2) && <line x1={X(copy.s)} x2={X(copy.s)} y1={104} y2={70} stroke={palette.ochre} strokeWidth={1.5} markerEnd="url(#arrow)" />}
          {show(4) && <line x1={X(launch.e)} x2={X(launch.e)} y1={70} y2={104} stroke={palette.teal} strokeWidth={1.5} markerEnd="url(#arrow)" />}
          {show(4) && <rect x={X(samp.e)} y={140} width={X(gpu2.s) - X(samp.e)} height={4} fill={palette.ochre} />}
          {show(4) && <Label x={(X(samp.e) + X(gpu2.s)) / 2} y={160} size={11} tone="ochre" bold>GPU idle {overlap ? "(short)" : ""}</Label>}
          <Label x={W - 14} y={184} anchor="end" size={11}>not to scale: a real step is far longer than the gap</Label>
        </Svg>
      );
    }} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You type a question and the answer streams back, one token every few milliseconds. Part B told you <em>what</em> the model computes for each of those
        tokens, and this part has shown you <em>how</em> a GPU runs kernels. So where do those few milliseconds go? This chapter, the last of Part C, puts everything together. We follow one decode step of Llama 3 8B
        on an H100, kernel by kernel, and account for every microsecond.
      </p>
      <p>
        By the end you will be able to sketch the timeline of a decode step from the model&apos;s config file alone, predict roughly how fast it runs, say
        where each part of the time goes, and know which of the techniques you met (fusion, CUDA graphs, batching, better kernels) attacks which part.
      </p>

      <h2>The kernels of one layer: about a dozen</h2>
      <p>
        Remember from <em>MLP blocks, norms and residuals</em> that each of the 32 layers does the same thing: normalize, attend, add back, normalize, run the MLP, add
        back. On a GPU each of those operations is one or more kernels. Here is the whole sequence for one token, with sizes from Llama 3 8B&apos;s published
        config (model width 4,096, 32 query heads and 8 KV heads of size 128, MLP width 14,336, vocabulary 128,256).
      </p>
      <Figure title="A few kernels read almost everything" caption="Step through one decode step. Watch the bytes column: a few kernels read hundreds of megabytes, most read a few kilobytes. Times are estimates for an H100 (bytes at 85% of 3.35 TB/s, plus about 2 µs per kernel).">
        <OneLayer />
      </Figure>
      <Code title="one decode step, as the sequence of kernels the GPU sees">{`
x = embed[token]                                   # 1 kernel
for layer in range(32):                            # 12 kernels per layer
    h      = rmsnorm(x, w_norm1)
    q,k,v  = h @ W_qkv                             # 50 MB of weights
    q,k    = rope(q, k, pos)
    cache.append(k, v)
    a      = attention(q, cache)                   # reads the whole KV cache
    x      = x + a @ W_o                           # 34 MB (GEMV, then an add)
    h      = rmsnorm(x, w_norm2)
    g,u    = h @ W_gate_up                         # 235 MB
    x      = x + (silu(g) * u) @ W_down            # 117 MB (two kernels, then an add)
logits = rmsnorm(x) @ W_head                       # 1.05 GB
token  = sample(logits)                            # 388 kernels in total`}</Code>

      <h2>Counting the bytes</h2>
      <p>
        At batch size 1 every weight is used for exactly one multiply-add, so each GEMV&apos;s time is set by its bytes (<em>Why decode is memory-bound</em>).
        Add up the weight matrices:
      </p>
      <DataTable
        head={["Kernel", "Weight shape", "Bytes (BF16)", "Time at 85% of 3.35 TB/s"]}
        rows={[
          ["QKV GEMV", "4,096 × 6,144", "50.3 MB", "≈ 18 µs"],
          ["O projection", "4,096 × 4,096", "33.6 MB", "≈ 12 µs"],
          ["Gate + up GEMV", "4,096 × 28,672", "234.9 MB", "≈ 82 µs"],
          ["Down GEMV", "14,336 × 4,096", "117.4 MB", "≈ 41 µs"],
          [<strong key="l">One layer</strong>, "", <strong key="b">436 MB</strong>, <strong key="t">≈ 153 µs</strong>],
          ["× 32 layers", "", "13.96 GB", "≈ 4.9 ms"],
          ["LM head", "4,096 × 128,256", "1.05 GB", "≈ 0.37 ms"],
          ["KV cache, 4,096 tokens", "32 layers × 4 KiB per token", "0.54 GB", "≈ 0.19 ms"],
        ]}
      />
      <p>
        Everything else (norms, RoPE, adds, the activation) reads a few kilobytes and would finish in nanoseconds if data movement were all that mattered.
        It is not. Every kernel also has a <strong>fixed cost</strong> of a couple of microseconds: the time to start blocks on the SMs, wait for the slowest
        one to finish, and hand over to the next kernel. For the tiny kernels that fixed cost is the entire run time.
      </p>
      <Figure title="Long contexts make attention the biggest part" caption="Estimated time of each kernel in one layer. Drag the context length to 128K and watch attention grow from a sliver into the biggest bar. Small kernels are all about 2 µs, their fixed cost.">
        <LayerBars />
      </Figure>
      <p>
        Two observations to keep. First, at short context the MLP alone is more than half of the layer, and the projections most of the rest. Second,
        attention&apos;s cost grows with context: each token in the cache adds 4 KiB per layer to read, so by 128K tokens attention outweighs the MLP. Long
        context changes which kernel you should optimize.
      </p>

      <h2>The whole step on a timeline</h2>
      <p>
        Now lay all 388 kernels end to end. This is roughly what Nsight Systems would show you for one step of a well-run engine (<em>Profiling with
        Nsight</em>), simplified to our cost model:
      </p>
      <Figure title="One step is hundreds of small kernels" caption="Each sliver is a kernel, coloured by kind. Zoom into layer 1 to see the dozen kernels. Then switch to eager launches and raise the CPU cost: white gaps appear between the small kernels.">
        <StepTimeline />
      </Figure>
      <p>
        Zoomed out, the step looks like 32 near-identical stripes, each dominated by the red MLP GEMVs, then one large purple LM head at the end. Zoomed in,
        you can see the tiny teal kernels squeezed between the large ones. Under a CUDA graph they cost their 2 µs each. Under eager launches, every one of
        them gives the CPU a chance to fall behind, which is exactly the problem from <em>Launch overhead and CUDA graphs</em>.
      </p>

      <h2>Where the time goes, and what each fix removes</h2>
      <p>
        Group the timeline by kind and stack it up against the bandwidth limit (all bytes ÷ 3.35 TB/s, about 4.6 ms). Each technique from this part
        removes a different slice:
      </p>
      <Figure title="Graphs and fusion squeeze out the gaps" caption="Start from eager, unfused launches, then add a CUDA graph, then fusion. Notice which slice each step shrinks, and how close the final bar comes to the dashed bandwidth limit.">
        <Breakdown />
      </Figure>
      <ul>
        <li><strong>CUDA graphs</strong> remove the idle slice: the GPU never waits for the CPU within a step.</li>
        <li><strong>Fusion</strong> removes kernels, and with them their fixed costs: folding each residual add into the following RMSNorm and the KV write into RoPE cuts 12 kernels to 9 per layer. Production engines fuse more (for example the activation into the down GEMV&apos;s input).</li>
        <li><strong>Better GEMV kernels</strong> push the 85% bandwidth efficiency toward 90%, shrinking the big slices slightly (<em>Profiling with Nsight</em>).</li>
        <li>What remains, the weight reads, can only shrink by reading fewer bytes: <strong>quantization</strong>, storing each weight in fewer bits (Part D), halves it with 8-bit weights.</li>
      </ul>
      <Picture>
        <p>
          Picture the decode step as a train of 32 identical carriages, each about 180 µs long, followed by one long LM-head wagon. Inside each carriage,
          two big boxes (the MLP GEMVs) take most of the room, two medium ones (QKV and O) most of the rest, and a string of tiny boxes fills the cracks.
          Almost the whole train is <em>reading weights from HBM</em>. The GPU&apos;s tensor cores barely notice it is there.
        </p>
      </Picture>

      <h2>The roofline view: batching moves only some kernels</h2>
      <p>
        Put the step&apos;s kernels on the H100&apos;s roofline (<em>The roofline model</em>). At batch 1 every one of them sits far to the left. Now serve several
        users at once. Every user&apos;s token goes through the same weight matrices, so the GEMVs turn into thin GEMMs that reuse each weight once per user: their
        intensity rises with the batch. Attention does not move. Each user has their own KV cache, so each cached byte is still used only by that user&apos;s
        query heads (four per KV head in Llama 3 8B, which gives about 4 FLOP per byte).
      </p>
      <Figure title="Batching moves the weights, not the cache" caption="Drag the batch size. The red dot (all weight GEMVs) slides right toward the ridge; the blue attention dot and the teal small kernels stay put.">
        <DecodeRoofline />
      </Figure>
      <Callout>
        One decode step is a sequence of memory-bound kernels. Batching multiplies the useful work done per weight byte, so the weight GEMVs get cheaper per token as
        the batch grows. Attention reads a separate KV cache for each user and gets no such discount, which is why long contexts and big batches make attention, not
        the MLP, the bottleneck.
      </Callout>
      <p>The step-time calculator below makes that concrete. Try a batch of 16 at 4K context, then 64 at 32K:</p>
      <Figure title="At first the weights dominate, later the cache" caption="Drag batch size and context. At small batch, weights dominate and throughput grows almost for free. At large batch and long context, the KV cache dominates, and eventually it no longer fits in 80 GB. Compute assumes 60% of the BF16 peak once GEMMs become compute-bound.">
        <BatchScaling />
      </Figure>
      <p>
        This is the economics of LLM serving in one picture. Going from 1 to 16 users barely changes the step time, so total throughput rises about 15×
        while each user still gets roughly the same speed. Push further and the KV cache grows until it dominates the step and then overflows memory. Managing
        that cache, and choosing who joins the batch (both in Part E), is what serving engines spend most of their effort on.
      </p>

      <h2>Between steps: the one round trip</h2>
      <p>
        One piece is missing: the CPU. Each step ends with a token that the CPU must see, to stream text to the user and to decide what runs next. That
        creates a small gap at every step boundary.
      </p>
      <Figure title="The GPU idles while the CPU tidies up" caption="Step through the boundary between two decode steps. Watch the ochre idle bar on the GPU row, then see how overlapping the CPU's bookkeeping in the last step shrinks it.">
        <Handshake />
      </Figure>
      <p>
        At batch 1 the gap is small next to a 6 ms step. At large batch with a busy scheduler, the CPU&apos;s per-step work grows (more requests to
        track, more text to detokenize), and engines have measured CPU bookkeeping eating a noticeable share of throughput. That is why modern engines
        schedule step <em>n</em>+1 while step <em>n</em> is still on the GPU.
      </p>

      <h2>What this picture leaves out</h2>
      <Callout kind="warn" title="Simplifications">
        The per-kernel times here come from a simple model (bytes at 85% of peak bandwidth plus a 2 µs fixed cost), not from a measured trace; real kernels vary
        by tens of percent. Real engines fuse more than shown, use split-K and Flash-Decoding (from <em>FlashAttention</em>) to
        keep all 132 SMs busy at batch 1, and often run with quantized weights or KV cache. A model too big for one GPU adds communication kernels to every
        layer (Part E). And prefill, which processes thousands of tokens at once, has a completely different, compute-bound timeline.
      </Callout>

      <Quiz
        q="At batch 1 and 4K context, which single change would cut the Llama 3 8B decode step time the most?"
        choices={["Fusing every RMSNorm into the next GEMV", "Storing the weights in 8 bits instead of 16", "Halving the attention kernel's run time", "Doubling the tensor cores' FLOP/s"]}
        answer={1}
        explain="Reading weights is about 5.3 ms of a roughly 6 ms step. 8-bit weights halve those bytes and save about 2.6 ms. Fusion saves a few hundred microseconds, attention is about 0.2 ms at this context, and the tensor cores are nearly idle already."
      />
      <Quiz
        q="You raise the batch from 8 to 64 users, all at 32K context. Which slice of the step grows the most?"
        choices={["The weight GEMVs", "The KV-cache reads in attention", "The LM head", "Launch overhead"]}
        answer={1}
        explain="The weights are read once per step whatever the batch size, so the GEMVs barely change. Each user's KV cache is read separately: 64 users × 32K tokens × 128 KiB is about 275 GB per step, which does not even fit in memory. At long context, batching is limited by the KV cache."
      />

      <Recap items={[
        <>A Llama 3 8B decode step is about 390 kernels: around a dozen per layer, plus embedding, LM head and sampling.</>,
        <>Almost all the time goes to reading weights: the MLP GEMVs are over half of each layer, and the 1 GB LM head is the largest single kernel.</>,
        <>Tiny kernels take about their fixed cost of a couple of microseconds each; fusion removes them and CUDA graphs keep the CPU from leaving gaps.</>,
        <>A well-run step at batch 1 lands near the bandwidth limit (about 4.6 ms on an H100); only fewer bytes, via quantization, go much further.</>,
        <>Batching moves the weight GEMVs right on the roofline but not attention, whose per-user KV reads come to dominate at long context and large batch.</>,
      ]} />
      <p>
        That is the end of Part C. You know how CPUs and GPUs are built, how fast kernels are written, and where every millisecond of a decode step goes: almost all of it is
        spent reading weights and the KV cache. The hardware side is squeezed nearly dry, so Part D changes the model itself, to give the chip fewer bytes to read.
      </p>
      <p>Next: <em>MHA, MQA and GQA</em>, because the KV cache is the part that grows with every token and every user, so it is the first thing to shrink.</p>
    </>
  );
}
