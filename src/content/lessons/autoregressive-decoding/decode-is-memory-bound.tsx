"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt } from "@/components/kit";

function StepTime() {
  const [paramsB, setParamsB] = useState(8);
  const [bits, setBits] = useState(16);
  const [batch, setBatch] = useState(1);
  const [bwT, setBwT] = useState(3.35);
  const [peakT, setPeakT] = useState(990);
  const [ctx, setCtx] = useState(4096);

  const P = paramsB * 1e9;
  const weightBytes = (P * bits) / 8;
  // KV cache per token for a Llama-3-8B-like shape (128 KiB at FP16); scaled loosely with model size
  const kvPerTok = 131072 * (paramsB / 8) ** 0.5;
  const kvBytes = kvPerTok * ctx * batch;
  const flops = 2 * P * batch;
  const tMem = (weightBytes + kvBytes) / (bwT * 1e12);
  const tCmp = flops / (peakT * 1e12 * 0.6);
  const t = Math.max(tMem, tCmp);
  const bound = tMem >= tCmp ? "memory-bound" : "compute-bound";
  const maxT = Math.max(tMem, tCmp, 1e-9);

  const bar = (y: number, v: number, name: string, tone: "blue" | "ochre") => (
    <g>
      <Label x={10} y={y + 20} anchor="start" size={12} tone="ink" bold>{name}</Label>
      <motion.rect x={130} y={y} height={30} rx={6} fill={palette[tone]} fillOpacity={0.5} animate={{ width: Math.max(4, (v / maxT) * 400) }} transition={{ duration: 0.25 }} />
      <Label x={540} y={y + 20} anchor="start" size={12}>{(v * 1000).toFixed(2)} ms</Label>
    </g>
  );

  return (
    <div>
      <Svg w={640} h={110} label="Time to move bytes versus time to do the math for one decode step">
        {bar(10, tMem, "Read bytes", "blue")}
        {bar(60, tCmp, "Do the math", "ochre")}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Model size" value={paramsB} min={1} max={140} onChange={setParamsB} format={(v) => `${v}B params`} />
        <Slider label="Weight precision" value={bits} min={4} max={16} step={4} onChange={setBits} format={(v) => `${v}-bit`} />
        <Slider label="Batch (requests)" value={Math.log2(batch)} min={0} max={10} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
        <Slider label="Context per request" value={ctx} min={0} max={32768} step={512} onChange={setCtx} format={(v) => `${v} tok`} />
        <Slider label="HBM bandwidth" value={bwT} min={0.5} max={8} step={0.05} onChange={setBwT} format={(v) => `${v.toFixed(2)} TB/s`} />
        <Slider label="Peak compute" value={peakT} min={100} max={2000} step={10} onChange={setPeakT} format={(v) => `${v} TFLOP/s`} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["Weights read", fmt(weightBytes, "B")], ["KV cache read", fmt(kvBytes, "B")], ["Tokens/s per request", (1 / t).toFixed(0)], ["Tokens/s total", fmt(batch / t, "")]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm font-medium" style={{ color: bound === "memory-bound" ? palette.clay : palette.sage }}>This step is {bound}.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Generating one token needs only a few billion multiply-adds, which a modern GPU does in microseconds, yet each token
        takes milliseconds. The gap is the time spent reading the model out of memory. This chapter turns that observation into a
        formula you can use to predict decode speed.
      </p>

      <h2>One token, one full read</h2>
      <p>
        With a single request, every weight in the model participates in exactly one multiply-add per generated token (a
        matrix-vector product). That is 2 FLOPs for each weight, which is 2 bytes in FP16, so
      </p>
      <Tex block>{"\\text{intensity} \\approx \\frac{2\\ \\text{FLOP}}{2\\ \\text{bytes}} = 1\\ \\text{FLOP/byte}"}</Tex>
      <p>
        An H100 has a ridge point near 300 FLOP/byte (about 990 TFLOP/s over 3.35 TB/s). At intensity 1 the chip can use well under 1% of its
        compute; memory bandwidth sets the speed.
      </p>

      <h2>A speed limit from bandwidth alone</h2>
      <p>
        If each step must stream the weights (and the KV cache) once, the step takes at least their size divided by bandwidth:
      </p>
      <Tex block>{"t_{\\text{token}} \\gtrsim \\frac{\\text{weight bytes} + \\text{KV bytes}}{\\text{bandwidth}}"}</Tex>
      <p>
        For an 8B model in FP16 (16 GB) on 3.35 TB/s: <Tex>{"16/3350 \\approx 4.8"}</Tex> ms, so at most ~210 tokens/s for one user,
        no matter how many FLOP/s the chip has. A 70B model (140 GB) needs several GPUs just to hold it, and each GPU reads its share, so
        speed depends on aggregate bandwidth.
      </p>

      <Figure caption="Both bars are time for one decode step. At batch 1 the memory bar dwarfs the compute bar. Raise the batch until they cross, or lower precision to shrink the weights.">
        <StepTime />
      </Figure>

      <h2>What moves the needle</h2>
      <DataTable
        head={["Lever", "Effect on a decode step"]}
        rows={[
          ["Quantize weights (FP16 → INT4)", "4× fewer bytes read, so up to ~4× faster when memory-bound"],
          ["Bigger batch", "Weights are read once for all requests: tokens/s total scales almost linearly until the ridge point"],
          ["Faster memory (HBM3e, more stacks)", "Directly proportional while memory-bound"],
          ["Longer context", "KV cache bytes grow per request and are not shared across the batch; eventually they dominate"],
          ["Fewer sequential steps (speculation)", "Amortizes one weight read over several tokens"],
        ]}
      />

      <Callout>
        Decode throughput is <em>bytes per token</em> divided into <em>bandwidth</em>. Batching and speculation raise FLOPs per byte,
        quantization lowers bytes; all of them aim at the same bottleneck.
      </Callout>

      <Callout kind="warn">
        Batching helps total throughput, not per-user speed: each request still waits for a step that is at least as slow, and it is
        slower once the batch becomes compute-bound or the KV reads pile up. The model above also ignores attention FLOPs, overheads
        and imperfect bandwidth utilization (real kernels reach perhaps 60–90% of peak).
      </Callout>

      <p>Next lesson: how attention variants shrink the KV cache that this chapter showed growing with context.</p>
    </>
  );
}
