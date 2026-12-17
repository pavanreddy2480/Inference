"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, DataTable, palette, fmt } from "@/components/kit";

const chips = [
  { name: "Jetson Orin Nano 8GB", bw: 68, mem: 8, w: "7–15 W" },
  { name: "Jetson AGX Orin 64GB", bw: 204.8, mem: 64, w: "15–60 W" },
  { name: "L4 (cloud, small)", bw: 300, mem: 24, w: "72 W" },
  { name: "A100 80GB", bw: 2039, mem: 80, w: "300–400 W" },
  { name: "H100 SXM", bw: 3350, mem: 80, w: "up to 700 W" },
];

function Decode() {
  const [params, setParams] = useState(8);
  const [bits, setBits] = useState(4);
  const bytes = params * 1e9 * (bits / 8);
  const W = 600, rowH = 40;
  const maxTps = 3350e9 / bytes;
  return (
    <div>
      <Svg w={W} h={chips.length * rowH + 20} label="Upper bound on decode tokens per second for each chip, from memory bandwidth alone">
        {chips.map((c, i) => {
          const fits = bytes * 1.15 <= c.mem * 1e9;
          const tps = (c.bw * 1e9) / bytes;
          const w = fits ? Math.max(3, (tps / maxTps) * 300) : 0;
          return (
            <g key={c.name}>
              <Label x={170} y={i * rowH + 26} anchor="end" size={12} tone="ink">{c.name}</Label>
              <rect x={180} y={i * rowH + 8} width={300} height={26} rx={6} fill={palette.sunken} />
              <motion.rect x={180} y={i * rowH + 8} height={26} rx={6} fill={fits ? palette.clay : palette.line} fillOpacity={0.6} animate={{ width: w }} />
              <Label x={fits ? 188 + w : 188} y={i * rowH + 26} anchor="start" size={12} tone="ink" bold>{fits ? `${fmt(tps, "")} tok/s` : "does not fit"}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Model parameters" value={params} min={1} max={70} onChange={setParams} format={(v) => `${v}B`} />
        <Slider label="Bits per weight" value={bits} min={2} max={16} step={1} onChange={setBits} format={(v) => `${v}-bit`} />
      </div>
      <p className="mt-3 text-center text-sm text-muted">Weights: <span className="font-mono text-ink">{fmt(bytes, "B")}</span>. Bound = bandwidth ÷ weight bytes (batch 1, ignoring KV cache; real speeds are lower).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A Jetson module and an H100 both run CUDA, share the SM design from the earlier chapters, and differ mainly in <em>how much</em> of everything they have and how they are fed. That
        difference decides which models can run where.
      </p>

      <h2>What changes</h2>
      <DataTable
        head={["Chip", "Memory", "Bandwidth", "Power"]}
        rows={chips.map((c) => [c.name, `${c.mem} GB ${c.name.startsWith("Jetson") ? "LPDDR5 (shared with CPU)" : c.name.startsWith("L4") ? "GDDR6" : "HBM"}`, `${c.bw >= 1000 ? (c.bw / 1000).toFixed(2) + " TB/s" : c.bw + " GB/s"}`, c.w])}
      />
      <p>Figures are approximate and vary by SKU.</p>
      <ul>
        <li><strong>Memory type.</strong> Cloud GPUs use HBM: stacked dies on a wide bus next to the GPU (more in the next lesson). Edge modules use LPDDR, cheaper and lower power but 20–50× lower bandwidth.</li>
        <li><strong>Unified memory.</strong> A Jetson's CPU and GPU share one pool, so there are no PCIe copies, but the GPU competes with the OS and camera pipeline for the same bandwidth and capacity.</li>
        <li><strong>Power envelope.</strong> Edge parts run in watts and throttle under heat; data-center parts have hundreds of watts and liquid or forced-air cooling.</li>
        <li><strong>Scale-out.</strong> Cloud GPUs link with NVLink at several hundred GB/s per GPU, so a model can span 8 GPUs. Edge devices usually run alone.</li>
        <li><strong>Software.</strong> The same CUDA and TensorRT stack runs on both, but edge deployments lean on INT8/INT4 quantization and fixed-shape engines.</li>
      </ul>

      <h2>What it means for decoding</h2>
      <p>
        Batch-1 decoding reads every weight once per token, so token rate is bounded by bandwidth ÷ model bytes. Try different model sizes and precisions:
      </p>
      <Figure caption="Upper bounds only. Capacity decides whether the model fits at all; bandwidth decides how fast it runs once it does.">
        <Decode />
      </Figure>
      <Callout>
        On edge devices both limits bite: a 7B model in FP16 (14 GB) cannot even load on an 8 GB module, and 4-bit weights (about 3.5 GB) fit and also read 4× faster. Quantization
        is how edge inference becomes possible, not just a speed-up.
      </Callout>
      <Callout kind="warn">
        Compute differs too (an Orin is a few tens to a couple of hundred INT8 TOPS versus about 2000 for H100), but for batch-1 decoding bandwidth is the number that predicts speed.
      </Callout>
      <p>Next lesson: the tensor cores and memory engines that make the cloud numbers possible.</p>
    </>
  );
}
