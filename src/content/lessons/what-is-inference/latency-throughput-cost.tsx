"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt } from "@/components/kit";

// Illustrative decode model: step time = fixed weight read + per-request KV read
const WEIGHT_MS = 8; // time to stream the weights once (e.g. ~16 GB at ~2 TB/s)
const PER_REQ_MS = 0.12; // extra time per concurrent request (KV cache reads, attention)

function Tradeoff() {
  const [batch, setBatch] = useState(8);
  const [price, setPrice] = useState(3);
  const step = (b: number) => WEIGHT_MS + PER_REQ_MS * b;
  const perUser = (b: number) => 1000 / step(b);
  const system = (b: number) => (b * 1000) / step(b);
  const costM = (b: number) => (price / (system(b) * 3600)) * 1e6;

  const W = 620, H = 280, L = 60, R = 20, T = 20, Bm = 46;
  const maxB = 256, maxSys = system(maxB);
  const X = (b: number) => L + (Math.log2(b) / 8) * (W - L - R);
  const Ys = (v: number) => T + (1 - v / maxSys) * (H - T - Bm);
  const Yu = (v: number) => T + (1 - v / 130) * (H - T - Bm);
  const pts = Array.from({ length: 9 }, (_, i) => 2 ** i);
  const path = (f: (b: number) => number) => pts.map((b, i) => `${i ? "L" : "M"} ${X(b)} ${f(b)}`).join(" ");

  return (
    <div>
      <Svg w={W} h={H} label="Throughput rises with batch size while per-user speed falls">
        {pts.map((b) => <g key={b}><line x1={X(b)} x2={X(b)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(b)} y={H - Bm + 16} size={11}>{b}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Concurrent requests in the batch</Label>
        <path d={path((b) => Ys(system(b)))} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <path d={path((b) => Yu(perUser(b)))} fill="none" stroke={palette.blue} strokeWidth={2.5} />
        <Label x={L + 6} y={T + 14} anchor="start" size={12} tone="clay" bold>System throughput (tokens/s, all users)</Label>
        <Label x={W - R - 4} y={H - Bm - 12} anchor="end" size={12} tone="blue" bold>Per-user speed (tokens/s)</Label>
        <motion.line y1={T} y2={H - Bm} stroke={palette.ink} strokeDasharray="4 4" animate={{ x1: X(batch), x2: X(batch) }} />
        <motion.circle r={6} fill={palette.clay} animate={{ cx: X(batch), cy: Ys(system(batch)) }} />
        <motion.circle r={6} fill={palette.blue} animate={{ cx: X(batch), cy: Yu(perUser(batch)) }} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={Math.log2(batch)} min={0} max={8} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
        <Slider label="GPU price" value={price} min={1} max={8} step={0.5} onChange={setPrice} format={(v) => `$${v.toFixed(1)}/hr`} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["TPOT", `${step(batch).toFixed(1)} ms`], ["Per user", `${perUser(batch).toFixed(0)} tok/s`], ["System", `${fmt(system(batch))} tok/s`], ["Cost", `$${costM(batch).toFixed(2)}/M tok`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        "Fast" means different things to a user, an operator and a finance team. Four numbers cover most of it, and they pull against each other.
      </p>

      <h2>The metrics</h2>
      <DataTable
        head={["Metric", "Meaning", "Who cares"]}
        rows={[
          [<strong key="a">TTFT</strong>, "Time to first token: queue + prefill", "Interactive users"],
          [<strong key="b">TPOT</strong>, "Time per output token during decode (inverse: tokens/s per user)", "Anyone reading a stream"],
          [<strong key="c">Throughput</strong>, "Total tokens/s (or requests/s, QPS) the system produces across all users", "Operators"],
          [<strong key="d">Cost per token</strong>, "Hardware $ per hour ÷ tokens per hour", "The business"],
        ]}
      />
      <p>End-to-end latency for a reply of <Tex>{"n"}</Tex> tokens is roughly:</p>
      <Tex block>{"\\text{latency} \\approx \\text{TTFT} + (n-1)\\times \\text{TPOT}"}</Tex>

      <h2>Why they trade off</h2>
      <p>
        Decode reads all the weights every step no matter how many requests share the step. So adding requests to the batch is almost free
        at first: the step takes barely longer, but you emit many more tokens. Throughput rises and cost per token falls. Eventually each extra
        request adds its own KV-cache reads and the step slows, so every user's stream gets slower.
      </p>
      <Figure caption="Illustrative model: a ~8 ms weight read per step plus ~0.12 ms per request. Real numbers depend on model, GPU and context length. Try batch 1 versus 128.">
        <Tradeoff />
      </Figure>

      <Callout>
        You cannot maximize everything. Large batches give cheap tokens but slower streams; small batches give snappy streams on expensive,
        underused hardware. Serving means picking a point on this curve that meets a latency target (an SLO) at the lowest cost.
      </Callout>

      <Callout kind="warn">
        Quote latency as percentiles (p50, p99), not averages. A few slow requests, such as a very long prompt blocking a batch, dominate what users complain about.
      </Callout>
      <p>The next lesson looks at what the model itself is made of, from the hardware's point of view.</p>
    </>
  );
}
