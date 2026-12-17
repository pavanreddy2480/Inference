"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, DataTable, Figure, Slider, Svg, Label, palette, type Tone } from "@/components/kit";

const PER_TOK = 131072; // 128 KiB, 8B-class model
const RECOMP_TPS = 25000; // prefill tokens/s on an H100-class GPU for an 8B model (rough)

const tiers: { name: string; bw: number; cap: string; tone: Tone }[] = [
  { name: "GPU HBM", bw: 3350, cap: "80 GB", tone: "clay" },
  { name: "CPU DRAM (PCIe 5)", bw: 55, cap: "0.5–2 TB", tone: "ochre" },
  { name: "NVMe SSD", bw: 7, cap: "several TB", tone: "blue" },
  { name: "Remote cache (400 Gb network)", bw: 40, cap: "pooled, very large", tone: "plum" },
];

function Pyramid() {
  return (
    <Svg w={600} h={200} label="Memory hierarchy for KV cache: GPU HBM, CPU DRAM, SSD, remote, with bandwidth and capacity">
      {tiers.map((t, i) => {
        const w = 160 + i * 60;
        return (
          <g key={t.name}>
            <rect x={200 - w / 2} y={10 + i * 46} width={w} height={38} rx={8} fill={palette[t.tone]} fillOpacity={0.22} stroke={palette[t.tone]} />
            <Label x={200} y={34 + i * 46} size={12} tone="ink" bold>{t.name}</Label>
            <Label x={400} y={28 + i * 46} anchor="start" size={11} tone="ink">≈ {t.bw >= 1000 ? `${(t.bw / 1000).toFixed(2)} TB/s` : `${t.bw} GB/s`}</Label>
            <Label x={400} y={43 + i * 46} anchor="start" size={11}>{t.cap}</Label>
          </g>
        );
      })}
      <Label x={580} y={196} anchor="end" size={11}>faster, smaller ↑   slower, larger ↓</Label>
    </Svg>
  );
}

function Tradeoff() {
  const [ctx, setCtx] = useState(8192);
  const bytes = ctx * PER_TOK;
  const recompute = (ctx / RECOMP_TPS) * 1000;
  const opts = [
    { name: "Recompute (prefill)", ms: recompute, tone: "clay" as Tone },
    ...tiers.slice(1).map((t) => ({ name: `Load from ${t.name.split(" (")[0]}`, ms: (bytes / (t.bw * 1e9)) * 1000, tone: t.tone })),
  ];
  const maxLog = Math.log10(Math.max(...opts.map((o) => o.ms)) * 1.2), minLog = -1;
  const bar = (ms: number) => ((Math.log10(Math.max(ms, 0.1)) - minLog) / (maxLog - minLog)) * 330;
  return (
    <div>
      <Slider label="Cached context" value={ctx} min={512} max={65536} step={512} onChange={setCtx} format={(v) => `${v} tok`} />
      <Svg w={600} h={170} label="Time to restore a cached prefix by recompute or by loading from each tier (log scale)">
        {opts.map((o, i) => (
          <g key={o.name}>
            <Label x={160} y={30 + i * 38} anchor="end" size={12} tone="ink">{o.name}</Label>
            <motion.rect x={170} y={14 + i * 38} height={26} rx={6} fill={palette[o.tone]} fillOpacity={0.5} stroke={palette[o.tone]} animate={{ width: Math.max(4, bar(o.ms)) }} />
            <motion.text fontSize={12} fill={palette.ink} y={32 + i * 38} animate={{ x: 178 + Math.max(4, bar(o.ms)) }}>{o.ms < 10 ? o.ms.toFixed(1) : o.ms.toFixed(0)} ms</motion.text>
          </g>
        ))}
        <Label x={170} y={165} anchor="start" size={11}>log scale; shorter is better</Label>
      </Svg>
      <p className="text-center text-sm text-soft">KV to move: {(bytes / 1e9).toFixed(2)} GB. Moving it is faster than recomputing it whenever a bar is shorter than the red one.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        GPU memory holds the model, the running requests' KV, and cached prefixes, and it fills up. Instead of dropping cache and recomputing it later, a system can <strong>offload</strong> it to a slower, bigger tier, or <strong>compress</strong> it so less is needed.
      </p>

      <h2>A hierarchy for KV</h2>
      <Figure caption="Rough, order-of-magnitude numbers for a single server. Real values depend on hardware generation and interconnect.">
        <Pyramid />
      </Figure>
      <p>
        Blocks that are idle (a chat paused between turns, a cached system prompt, a preempted request) can be demoted to CPU memory or SSD and promoted back when needed. Block-based allocation makes this natural: the unit moved is a block, and the block table just points to a new location.
        Some platforms with fast CPU–GPU links (such as NVIDIA's Grace Hopper) make the CPU tier especially attractive; shared remote stores let many servers reuse each other's caches.
      </p>

      <h2>Load or recompute?</h2>
      <p>
        An evicted prefix can always be recomputed by prefilling it again. Offloading only pays if loading is faster than that. For a modest model, prefill runs at tens of thousands of tokens per second, while each token's KV is only about 128 KiB, so moving it is usually quicker.
      </p>
      <Figure caption="8B-class model (128 KiB KV per token); recompute assumed at ~25k tokens/s on an H100-class GPU. Both numbers are rough, and recompute gets slower at long context because of attention.">
        <Tradeoff />
      </Figure>
      <Callout kind="warn">
        Transfers compete with everything else on the same link, and they must overlap with compute to be free: load the next layers' KV while the current layer runs. Large models with grouped-query attention or MLA have small KV per token, which shifts the balance toward recompute.
      </Callout>

      <h2>Making the cache smaller</h2>
      <DataTable
        head={["Technique", "Idea", "Cost"]}
        rows={[
          ["KV quantization", "Store K and V in FP8 or INT4 instead of FP16: 2–4× smaller.", "Accuracy loss, especially at 4 bits and in long contexts; needs dequantize in the kernel."],
          ["Fewer KV heads (GQA / MQA / MLA)", "Change the model so many query heads share fewer K/V heads, or compress K/V into a latent vector.", "Decided at training time, not serving time."],
          ["Eviction / sparse attention", "Keep only 'attention sinks' plus a recent window, or the most-attended tokens, and drop the rest.", "Information loss; quality depends on the task."],
          ["Sliding-window layers", "Some layers only ever attend to a fixed window, so their cache is bounded.", "Architecture-specific."],
        ]}
      />
      <Callout>
        KV cache management is a memory-hierarchy problem. Keep hot blocks on the GPU, demote cold ones to cheaper tiers when moving is faster than recomputing, and shrink what you store when you can afford the accuracy.
      </Callout>
      <p>Next lesson: when one GPU is not enough, how to split the model across several.</p>
    </>
  );
}
