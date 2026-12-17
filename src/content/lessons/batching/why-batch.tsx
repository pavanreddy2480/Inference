"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, palette, fmt } from "@/components/kit";

// 8B-class model on an H100-class GPU (approximate)
const P = 8e9, WBYTES = P * 2, BW = 3.35e12, PEAK = 600e12; // realistic achievable FP16 FLOP/s
const KV_PER_TOK = 131072; // 128 KiB, Llama-3-8B style

function model(b: number, ctx: number) {
  const bytes = WBYTES + b * ctx * KV_PER_TOK;
  const tMem = bytes / BW;
  const tCompute = (2 * P * b) / PEAK;
  const t = Math.max(tMem, tCompute);
  return { t, tMem, tCompute, tps: b / t };
}

function Chart() {
  const [bExp, setBExp] = useState(0);
  const [ctx, setCtx] = useState(1024);
  const b = 2 ** bExp;
  const cur = model(b, ctx);
  const W = 600, H = 250, L = 56, R = 16, T = 16, Bm = 40;
  const pts = Array.from({ length: 12 }, (_, i) => 2 ** i);
  const maxTps = Math.max(...pts.map((p) => model(p, ctx).tps), 1);
  const X = (v: number) => L + (Math.log2(v) / 11) * (W - L - R);
  const Y = (v: number) => T + (1 - v / (maxTps * 1.05)) * (H - T - Bm);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${X(p)} ${Y(model(p, ctx).tps)}`).join(" ");
  const ridge = (2 * P) / PEAK * BW / 2; // batch where compute time == weight-read time (approx.)
  return (
    <div>
      <Svg w={W} h={H} label="Throughput in tokens per second versus batch size, rising then flattening">
        {pts.map((p) => (
          <g key={p}><line x1={X(p)} x2={X(p)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(p)} y={H - Bm + 16} size={11}>{p}</Label></g>
        ))}
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}><line x1={L} x2={W - R} y1={Y(maxTps * f)} y2={Y(maxTps * f)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 6} y={Y(maxTps * f) + 4} anchor="end" size={11}>{fmt(maxTps * f)}</Label></g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Batch size (concurrent sequences)</Label>
        <text transform={`translate(12 ${(T + H - Bm) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>tokens/s</text>
        <path d={path} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <motion.circle animate={{ cx: X(b), cy: Y(cur.tps) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={bExp} min={0} max={11} onChange={setBExp} format={() => String(b)} />
        <Slider label="Context per request" value={ctx} min={128} max={16384} step={128} onChange={setCtx} format={(v) => `${v} tok`} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["Step time", `${(cur.t * 1000).toFixed(1)} ms`], ["Throughput", `${fmt(cur.tps)} tok/s`], ["Per-user speed", `${(1 / cur.t).toFixed(0)} tok/s`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm" style={{ color: cur.tCompute > cur.tMem ? palette.sage : palette.clay }}>
        {cur.tCompute > cur.tMem ? "Compute-bound: more batch no longer helps." : `Memory-bound: weights + KV reads set the step time (compute-bound near batch ≈ ${ridge.toFixed(0)}+ with short contexts).`}
      </p>
    </div>
  );
}

function Amortize() {
  const [n, setN] = useState(3);
  return (
    <div>
      <Slider label="Requests sharing a pass" value={n} min={1} max={6} onChange={setN} />
      <Svg w={600} h={150} label="One stream of weights from memory serving several requests at once">
        <rect x={20} y={20} width={140} height={44} rx={10} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
        <Label x={90} y={47} size={13} tone="ink" bold>Weights (16 GB)</Label>
        <rect x={230} y={20} width={140} height={44} rx={10} fill={palette.card} stroke={palette.ink} />
        <Label x={300} y={47} size={13} tone="ink" bold>GPU math units</Label>
        <line x1={162} x2={228} y1={42} y2={42} stroke={palette.clay} strokeWidth={3} markerEnd="url(#arrow)" />
        <Label x={195} y={34} size={11} tone="clay">read once</Label>
        {Array.from({ length: 6 }).map((_, i) => (
          <motion.g key={i} animate={{ opacity: i < n ? 1 : 0.12 }}>
            <rect x={30 + i * 56} y={100} width={46} height={30} rx={6} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} />
            <Label x={53 + i * 56} y={120} size={11} tone="ink">req {i + 1}</Label>
            <line x1={53 + i * 56} x2={300} y1={100} y2={66} stroke={palette.sage} strokeOpacity={0.6} />
          </motion.g>
        ))}
        <Label x={480} y={90} size={12} tone="ink" bold>{n} tokens per weight read</Label>
        <Label x={480} y={110} size={12}>{(16 / n).toFixed(1)} GB of weights per token</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Decoding one sequence leaves a GPU almost idle: it streams all the weights from memory to produce a single token. <strong>Batching</strong> serves many sequences with that same stream, and it is the single largest lever on serving cost.
      </p>

      <h2>One weight read, many tokens</h2>
      <p>
        In a decode step, each layer's weight matrix multiplies a matrix of activations with one row per sequence. Reading the weights costs the same whether there is 1 row or 100.
        So the weight traffic per token falls as <Tex>{"1/B"}</Tex> for batch size <Tex>{"B"}</Tex>.
      </p>
      <Figure caption="Weights are read once per step regardless of how many requests share it.">
        <Amortize />
      </Figure>

      <h2>Throughput versus latency</h2>
      <p>
        Step time is roughly <Tex>{"\\max(\\underbrace{(W + B\\cdot C\\cdot k)/\\text{BW}}_{\\text{memory}},\\ \\underbrace{2PB/\\text{FLOPs}}_{\\text{compute}})"}</Tex>, where <Tex>{"W"}</Tex> is weight bytes,
        <Tex>{"C"}</Tex> context length and <Tex>{"k"}</Tex> KV bytes per token. While memory dominates and weights are the bulk of it, step time barely grows with <Tex>{"B"}</Tex>, so throughput scales almost linearly.
      </p>
      <Figure caption="Model: 8B parameters in FP16 on an H100-class GPU (3.35 TB/s, ~600 TFLOP/s achievable), KV 128 KiB/token. Increase the context and watch the curve flatten earlier.">
        <Chart />
      </Figure>
      <p>
        Two things limit how far you can push <Tex>{"B"}</Tex>:
      </p>
      <ul>
        <li><strong>KV cache memory.</strong> Each sequence's cache must fit in GPU memory; longer contexts mean fewer sequences. Each sequence also adds its own cache reads, which do not amortize.</li>
        <li><strong>Latency.</strong> Past the knee, step time grows with batch, so each user sees slower tokens. You trade per-user speed for total throughput.</li>
      </ul>
      <Callout>
        Batching works because decode is memory-bound: extra sequences are nearly free until compute or KV traffic catches up. The goal of a serving system is to keep batches full without breaking latency targets.
      </Callout>
      <Callout kind="warn">
        The numbers are a simplified model: real kernels reach well under peak bandwidth and compute, and attention, communication and framework overhead add time. Use it for shape, not forecasting.
      </Callout>
      <p>Next: how to keep that batch full when requests arrive and finish at different times.</p>
    </>
  );
}
