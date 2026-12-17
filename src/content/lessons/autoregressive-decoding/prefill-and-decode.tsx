"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Box, MatrixGrid, Tex, palette, fmt } from "@/components/kit";

function Shapes() {
  return (
    <Svg w={640} h={250} label="Prefill multiplies a many-row activation matrix by the weights; decode multiplies a single row">
      <Label x={160} y={22} size={14} tone="clay" bold>Prefill: all prompt tokens at once</Label>
      <MatrixGrid x={40} y={50} rows={6} cols={4} cell={24} hl={() => "clay"} label="activations 6×d" />
      <Label x={150} y={130} size={20} tone="ink">×</Label>
      <MatrixGrid x={175} y={50} rows={4} cols={4} cell={24} hl={() => "blue"} label="weights d×d" />
      <Label x={160} y={226} size={12}>matrix × matrix (GEMM): each weight is reused 6×</Label>

      <Label x={480} y={22} size={14} tone="sage" bold>Decode: one new token</Label>
      <MatrixGrid x={360} y={50} rows={1} cols={4} cell={24} hl={() => "sage"} label="activation 1×d" />
      <Label x={470} y={68} size={20} tone="ink">×</Label>
      <MatrixGrid x={495} y={50} rows={4} cols={4} cell={24} hl={() => "blue"} label="weights d×d" />
      <Label x={480} y={226} size={12}>vector × matrix (GEMV): each weight used once</Label>
    </Svg>
  );
}

function Timeline() {
  const [prompt, setPrompt] = useState(2000);
  const [out, setOut] = useState(300);
  // 8B-parameter FP16 model on an H100-class GPU (rough, ignores attention and overheads)
  const params = 8e9, peak = 990e12 * 0.5, bw = 3.35e12;
  const prefill = (2 * params * prompt) / peak;
  const step = Math.max((2 * params) / peak, (2 * params) / bw); // 2 bytes per weight
  const total = prefill + step * out;
  const W = 600, pw = Math.max(6, (prefill / total) * W), dw = W - pw;
  return (
    <div>
      <Svg w={640} h={120} label="Timeline of one request: one long prefill block then many short decode steps">
        <rect x={20} y={30} width={pw} height={40} rx={6} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} />
        <rect x={20 + pw} y={30} width={dw} height={40} rx={6} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} />
        {Array.from({ length: 40 }).map((_, i) => (
          <line key={i} x1={20 + pw + ((i + 1) * dw) / 41} x2={20 + pw + ((i + 1) * dw) / 41} y1={30} y2={70} stroke={palette.sage} strokeOpacity={0.5} />
        ))}
        <Label x={20 + pw / 2} y={90} size={12} tone="clay" bold>prefill</Label>
        <Label x={20 + pw + dw / 2} y={90} size={12} tone="sage" bold>{out} decode steps</Label>
        <Label x={20} y={20} anchor="start" size={11}>request starts</Label>
        <Label x={620} y={20} anchor="end" size={11}>done</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Prompt length" value={prompt} min={100} max={16000} step={100} onChange={setPrompt} format={(v) => `${v} tok`} />
        <Slider label="Output length" value={out} min={10} max={2000} step={10} onChange={setOut} format={(v) => `${v} tok`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["TTFT (prefill)", `${(prefill * 1000).toFixed(0)} ms`], ["Per output token", `${(step * 1000).toFixed(1)} ms`], ["Total", `${total.toFixed(2)} s`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-2 text-center text-xs text-muted">Assumes 8B params, FP16, ≈1000 TFLOP/s peak at 50% utilization, 3.35 TB/s. Roughly right, not a benchmark.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        An LLM request is served in two phases that look alike on paper, both are forward passes through the same network,
        but stress the hardware in opposite ways. Understanding the split explains most serving design.
      </p>

      <h2>Two phases</h2>
      <p>
        <strong>Prefill</strong> processes the whole prompt in one pass. All <Tex>{"N"}</Tex> prompt tokens are known up
        front, so they run through each layer together, and the pass ends by producing the first output token and filling the
        KV cache. <strong>Decode</strong> then generates one token per pass: feed back the last token, attend to the cache,
        sample the next. Each step depends on the previous one, so it cannot be parallelized across time.
      </p>
      <Figure caption="Same weights, different shapes. Prefill's tall activation matrix reuses every weight many times; decode's single row does not.">
        <Shapes />
      </Figure>

      <h2>Why the bottlenecks differ</h2>
      <p>
        A forward pass over <Tex>{"n"}</Tex> tokens does about <Tex>{"2 P n"}</Tex> FLOPs for a model with <Tex>{"P"}</Tex> parameters, but
        must read all <Tex>{"P"}</Tex> weights once regardless of <Tex>{"n"}</Tex>. So arithmetic intensity is roughly <Tex>{"n"}</Tex> FLOPs per
        weight byte pair (see the roofline chapter).
      </p>
      <ul>
        <li><strong>Prefill</strong>: <Tex>{"n"}</Tex> is hundreds or thousands, far above a GPU's ridge point of a few hundred FLOP/byte. It is <strong>compute-bound</strong>. Its latency is the <em>time to first token</em> (TTFT) and grows roughly linearly with prompt length.</li>
        <li><strong>Decode</strong>: <Tex>{"n = 1"}</Tex> per request, intensity near 1. It is <strong>memory-bound</strong>: the GPU spends the step streaming weights and cache from HBM. Its latency is the <em>time per output token</em> (TPOT), roughly constant per step.</li>
      </ul>

      <Figure caption="Drag prompt and output length. Long prompts hurt TTFT; long outputs dominate total time because every token costs a full weight read.">
        <Timeline />
      </Figure>

      <Callout>
        Prefill is limited by compute, decode by memory bandwidth. A single GPU is rarely well used by both at once, which
        motivates batching decode requests together and, at scale, running the phases on separate hardware.
      </Callout>

      <Callout kind="warn">
        The timeline ignores attention cost, which grows with context, and kernel and scheduling overhead. Real prefill also
        runs below peak utilization. Treat the numbers as orders of magnitude.
      </Callout>

      <p>Next, the sampling step that turns each decode pass's output into an actual token.</p>
    </>
  );
}
