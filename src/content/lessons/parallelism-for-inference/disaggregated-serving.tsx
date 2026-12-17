"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Slider, Svg, Box, Arrow, Label, DataTable, palette } from "@/components/kit";

function Flow() {
  const steps = [
    { title: "Request arrives", text: "A router sends the prompt to a prefill GPU." },
    { title: "Prefill (compute-bound)", text: "The whole prompt is processed in one large matrix multiply. This produces the first token and fills the KV cache." },
    { title: "KV cache transfer", text: "The KV cache is copied over a fast link to a decode GPU. This is the new cost that disaggregation introduces." },
    { title: "Decode (memory-bound)", text: "The decode GPU generates tokens one by one, batching many requests together, and never stalls to process someone else's long prompt." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={680} h={230} label="Prefill pool sends KV cache to decode pool">
        <Box x={10} y={80} w={90} h={60} label="Router" tone="line" active={s >= 0} />
        <Arrow x1={100} y1={110} x2={150} y2={110} active={s >= 1} />
        <Box x={150} y={30} w={170} h={160} tone="clay" fill active={s >= 1} />
        <Label x={235} y={52} size={13} tone="ink" bold>Prefill pool</Label>
        <Label x={235} y={70} size={11}>big GEMMs, compute-bound</Label>
        {[0, 1].map((i) => <Box key={i} x={170 + i * 70} y={95} w={60} h={50} label="GPU" tone="clay" active={s >= 1} size={12} />)}
        <Arrow x1={320} y1={110} x2={400} y2={110} active={s >= 2} tone="clay" />
        <motion.g animate={{ x: s === 2 ? 40 : 0, opacity: s === 2 ? 1 : 0 }} transition={{ duration: 0.6 }}>
          <rect x={332} y={96} width={26} height={28} rx={5} fill={palette.blue} fillOpacity={0.6} />
          <rect x={362} y={96} width={26} height={28} rx={5} fill={palette.plum} fillOpacity={0.6} />
        </motion.g>
        <Label x={360} y={150} size={11} tone="clay" bold>{s >= 2 ? "KV cache" : ""}</Label>
        <Box x={400} y={30} w={190} h={160} tone="blue" fill active={s >= 3 || s === 2} />
        <Label x={495} y={52} size={13} tone="ink" bold>Decode pool</Label>
        <Label x={495} y={70} size={11}>weight/KV reads, memory-bound</Label>
        {[0, 1, 2].map((i) => <Box key={i} x={412 + i * 56} y={95} w={50} h={50} label="GPU" tone="blue" active={s >= 2} size={12} />)}
        <Arrow x1={590} y1={110} x2={650} y2={110} active={s >= 3} />
        <Label x={640} y={96} size={11}>tokens</Label>
      </Svg>
    )} />
  );
}

const links: [string, number][] = [["NVLink (~450 GB/s)", 450], ["InfiniBand NDR 400 Gb/s (~50 GB/s)", 50], ["100 GbE (~12 GB/s)", 12]];

function TransferCalc() {
  const [ctx, setCtx] = useState(8000);
  const perTok = 2 * 80 * 8 * 128 * 2; // Llama-70B: 80 layers, 8 KV heads, d=128, FP16
  const bytes = perTok * ctx;
  // rough prefill time: 2*70e9 FLOPs per token at ~400 TFLOP/s effective
  const prefill = (2 * 70e9 * ctx) / 4e14;
  return (
    <div className="space-y-2">
      <Slider label="Prompt length" value={ctx} min={500} max={64000} step={500} onChange={setCtx} format={(v) => `${v} tok`} />
      <p className="text-sm text-soft">KV cache: <span className="font-mono text-ink">{(bytes / 1e9).toFixed(2)} GB</span> ({(perTok / 1024).toFixed(0)} KiB/token). Prefill compute: <span className="font-mono text-ink">≈{(prefill * 1000).toFixed(0)} ms</span> on one GPU.</p>
      <div className="space-y-2 pt-1">
        {links.map(([name, bw]) => {
          const t = bytes / (bw * 1e9);
          const frac = Math.min(1, t / (prefill * 2));
          return (
            <div key={name}>
              <div className="flex justify-between text-xs text-soft"><span>{name}</span><span className="font-mono text-ink">{(t * 1000).toFixed(0)} ms</span></div>
              <div className="h-3 rounded-full bg-sunken"><div className="h-3 rounded-full" style={{ width: `${frac * 100}%`, background: t > prefill ? palette.clay : palette.sage, opacity: 0.7 }} /></div>
            </div>
          );
        })}
      </div>
      <p className="text-xs text-muted">Bars are scaled to 2× the prefill time; red means the transfer takes longer than the prefill itself.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Serving a request has two phases with opposite appetites: <strong>prefill</strong> processes the whole prompt at once and
        is compute-bound; <strong>decode</strong> emits one token at a time and is memory-bandwidth-bound. Running both on the
        same GPUs makes them fight. <strong>Disaggregated serving</strong> gives each phase its own GPUs.
      </p>

      <h2>Why mixing hurts</h2>
      <p>
        When a long prompt is prefilled on a GPU that is also decoding, every in-flight decode step waits behind it, so
        users see their streaming output stall. Chunked prefill softens this by slicing the prompt, but the two phases still
        share one resource configuration. Separating them allows each pool to be sized, parallelised and tuned independently,
        for example more TP for latency-sensitive decode, or cheaper compute-heavy chips for prefill.
      </p>

      <Figure caption="A request flows router → prefill pool → KV transfer → decode pool.">
        <Flow />
      </Figure>

      <Callout>
        Disaggregation trades interference for a data transfer. It pays off when the KV cache moves faster than the stall it
        replaces, and when load is large enough to keep both pools busy.
      </Callout>

      <h2>The price: moving the KV cache</h2>
      <p>
        The KV cache of a long prompt is large: for a Llama-70B-class model it is roughly 320 KiB per token, so an 8,000-token
        prompt is about 2.6 GB. Compare transfer times on different links:
      </p>
      <Figure caption="Assumes 80 layers, 8 KV heads, head dim 128, FP16, and roughly 400 TFLOP/s effective prefill on one GPU. Both are approximations.">
        <TransferCalc />
      </Figure>
      <p>
        Fast scale-up links make this almost free, while slower networks need the transfer overlapped with prefill
        (sending each layer's KV as soon as it is computed) to hide the cost.
      </p>

      <DataTable
        head={["", "Colocated (chunked prefill)", "Disaggregated"]}
        rows={[
          ["Simplicity", "One pool, easy to scale", "Two pools, a router, a KV transport"],
          ["Decode latency", "Jitter from prefill work", "Steady, isolated"],
          ["Tuning", "One parallelism setup for both", "Independent per phase"],
          ["Extra cost", "None", "KV transfer, harder load balancing"],
        ]}
      />
      <Callout kind="warn" title="Not always a win">
        For short prompts, small clusters or modest traffic, the transfer and the complexity can outweigh the gains.
        Measure TTFT and per-token latency before committing.
      </Callout>
    </>
  );
}
