"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tabs, MatrixGrid, Tex, palette, fmt, type Tone } from "@/components/kit";

function Fusion() {
  const [fused, setFused] = useState(false);
  const [ops, setOps] = useState(4);
  const [tokens, setTokens] = useState(4096);
  const hidden = 4096, bw = 3.35e12;
  const tensor = tokens * hidden * 2; // fp16 bytes
  const traffic = fused ? 2 * tensor : 2 * tensor * ops;
  const base = 2 * tensor * ops;
  const t = traffic / bw;
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {[false, true].map((f) => (
          <button key={String(f)} onClick={() => setFused(f)} className={`rounded-full border px-3 py-1 text-sm transition ${fused === f ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`}>{f ? "Fused" : "Unfused"}</button>
        ))}
      </div>
      <Svg w={600} h={170} label="Chain of elementwise kernels, with or without fusion, showing trips to HBM">
        <rect x={20} y={110} width={560} height={40} rx={10} fill={palette.sunken} stroke={palette.line} />
        <Label x={300} y={135} size={12} tone="ink" bold>HBM (slow, off-chip)</Label>
        {Array.from({ length: fused ? 1 : ops }).map((_, i, arr) => {
          const n = arr.length, w = fused ? 480 : Math.min(120, 520 / n - 10);
          const x = fused ? 60 : 30 + i * (560 / n) + (560 / n - w) / 2;
          return (
            <motion.g key={i} layout>
              <rect x={x} y={20} width={w} height={44} rx={8} fill={palette[fused ? "sage" : "blue"]} fillOpacity={0.3} stroke={palette[fused ? "sage" : "blue"]} />
              <Label x={x + w / 2} y={47} size={12} tone="ink" bold>{fused ? `1 kernel: ${ops} ops in registers` : `op ${i + 1}`}</Label>
              <line x1={x + w * 0.3} x2={x + w * 0.3} y1={110} y2={66} stroke={palette.clay} strokeWidth={1.8} markerEnd="url(#arrow)" />
              <line x1={x + w * 0.7} x2={x + w * 0.7} y1={66} y2={110} stroke={palette.clay} strokeWidth={1.8} markerEnd="url(#arrow)" />
            </motion.g>
          );
        })}
        <Label x={300} y={90} size={11}>arrows = read from / write to HBM</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Elementwise ops in chain" value={ops} min={2} max={8} onChange={setOps} />
        <Slider label="Tokens in batch" value={tokens} min={64} max={16384} step={64} onChange={setTokens} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["HBM traffic", fmt(traffic, "B")], ["Time at 3.35 TB/s", `${(t * 1e6).toFixed(0)} µs`], ["vs unfused", `${(base / traffic).toFixed(1)}× less`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function MemoryPlan() {
  // 5-op chain; tensor t_i is produced by op i and consumed by op i+1.
  const n = 5;
  const bufs = Array.from({ length: n }, (_, i) => i);
  const slotFor = (planned: boolean, i: number) => (planned ? i % 2 : i);
  const slots = (p: boolean) => (p ? 2 : n);
  return (
    <Tabs tabs={[false, true].map((planned) => ({
      label: planned ? "With memory planning" : "One buffer per tensor",
      content: (
        <Svg w={600} h={40 + slots(planned) * 34} label="Time on the x axis, buffer slots on the y axis; planned reuse needs fewer slots">
          {Array.from({ length: slots(planned) }).map((_, s) => (
            <rect key={s} x={70} y={20 + s * 34} width={510} height={28} rx={6} fill={palette.sunken} stroke={palette.line} strokeOpacity={0.5} />
          ))}
          {Array.from({ length: slots(planned) }).map((_, s) => <Label key={s} x={62} y={39 + s * 34} anchor="end" size={11}>slot {s}</Label>)}
          {bufs.map((i) => {
            const tones: Tone[] = ["blue", "sage", "ochre", "plum", "teal"];
            const x0 = 70 + i * 100 + 8, w = 190;
            return (
              <motion.g key={i} initial={false} animate={{ y: slotFor(planned, i) * 34 }} transition={{ type: "spring", stiffness: 120, damping: 18 }}>
                <rect x={x0} y={22} width={Math.min(w, 580 - x0)} height={24} rx={5} fill={palette[tones[i]]} fillOpacity={0.45} stroke={palette[tones[i]]} />
                <Label x={x0 + 8} y={38} anchor="start" size={11} tone="ink" bold>t{i + 1}</Label>
              </motion.g>
            );
          })}
          <Label x={325} y={34 + slots(planned) * 34} size={11}>time →  (each tensor lives from its producer until its last consumer)</Label>
        </Svg>
      ),
    }))} />
  );
}

function Autotune() {
  const sizes = [16, 32, 64, 128, 256];
  // illustrative cost surface: best near 128x64; too small wastes reuse, too large spills registers/shared mem
  const cost = (m: number, n: number) => {
    const reuse = 1 / Math.sqrt(m * n);
    const spill = m * n > 128 * 128 ? (m * n) / (128 * 128) : 0;
    return reuse * 100 + spill * 4;
  };
  const all = sizes.flatMap((m) => sizes.map((n) => cost(m, n)));
  const lo = Math.min(...all), hi = Math.max(...all);
  const [best, setBest] = useState<[number, number] | null>(null);
  const findBest = () => {
    let b: [number, number] = [0, 0];
    sizes.forEach((_, r) => sizes.forEach((__, c) => { if (cost(sizes[r], sizes[c]) < cost(sizes[b[0]], sizes[b[1]])) b = [r, c]; }));
    setBest(b);
  };
  return (
    <div>
      <button onClick={best ? () => setBest(null) : findBest} className="mb-2 rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover">{best ? "Reset" : "Run the search"}</button>
      <Svg w={400} h={190} label="Grid of tile size choices coloured by illustrative runtime; the best is highlighted">
        <MatrixGrid x={90} y={30} rows={5} cols={5} cell={30}
          hl={(r, c) => (best && best[0] === r && best[1] === c ? "sage" : (cost(sizes[r], sizes[c]) - lo) / (hi - lo) > 0.5 ? "clay" : (cost(sizes[r], sizes[c]) - lo) / (hi - lo) > 0.15 ? "ochre" : "blue")}
          values={(r, c) => cost(sizes[r], sizes[c]).toFixed(0)} />
        {sizes.map((s, i) => <Label key={s} x={105 + i * 30} y={190 - 8} size={11}>{s}</Label>)}
        {sizes.map((s, i) => <Label key={s} x={80} y={50 + i * 30} anchor="end" size={11}>{s}</Label>)}
        <Label x={235} y={20} size={11}>tile N →</Label>
        <Label x={40} y={100} size={11}>tile M ↓</Label>
        <Label x={340} y={100} anchor="start" size={11}>slower</Label>
        <Label x={340} y={120} anchor="start" size={11} tone="blue">faster</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Compilers earn their keep on three jobs: doing less memory traffic (<strong>fusion</strong>), using less memory (<strong>memory planning</strong>), and
        choosing good loop shapes without a human (<strong>autotuning</strong>).
      </p>

      <h2>Fusion: keep intermediates on-chip</h2>
      <p>
        Elementwise ops such as bias-add, GELU, dropout and residual-add do almost no math per byte. Run as separate kernels, each one reads its input from HBM and writes its result back, even though the next kernel
        immediately reads it again. A <strong>fused</strong> kernel loads once, applies all the ops in registers, and stores once.
      </p>
      <Figure caption="Traffic for a chain of k elementwise ops over a [tokens × 4096] FP16 tensor. Fusing turns 2k tensor transfers into 2.">
        <Fusion />
      </Figure>
      <p>
        Because these ops are bandwidth-bound, time scales with bytes, so the speed-up tracks the traffic reduction. Fusion into a matmul's epilogue works the same way. The real limits are registers, shared memory, and
        ops (like reductions or softmax) that need cross-element communication.
      </p>

      <h2>Memory planning: reuse buffers</h2>
      <p>
        Every intermediate tensor needs memory only between its producer and its last consumer. Once the compiler knows those lifetimes it can assign tensors with non-overlapping lifetimes to the same buffer, like register allocation for whole tensors.
      </p>
      <Figure caption="A chain where each tensor is used only by the next op. Without planning: 5 buffers. With lifetime-aware reuse: 2.">
        <MemoryPlan />
      </Figure>
      <p>This matters for activation memory in prefill, and for avoiding the allocator overhead of thousands of small allocations per step.</p>

      <h2>Autotuning: measure, don't guess</h2>
      <p>
        Even for one matmul there are many valid ways to tile loops, and the best choice depends on the exact shape and chip. Too small a tile wastes data reuse; too large spills registers or shared memory.
        An <strong>autotuner</strong> generates candidate configurations, benchmarks them on the real device, and keeps the winner, caching the result per shape.
      </p>
      <Figure caption="Illustrative cost surface (made-up numbers, but the shape is typical): a sweet spot in the middle, worse at both extremes.">
        <Autotune />
      </Figure>
      <Callout kind="warn">
        Tuning costs compile time, and results are shape-specific. Serving with many different batch sizes means either tuning for a few bucketed shapes or accepting generic kernels for the rest.
      </Callout>
      <p>
        The cost model for fusion is the same <Tex>{"\\text{time} \\approx \\text{bytes} / \\text{bandwidth}"}</Tex> from the roofline chapter, applied to intermediates.
        Next: how PyTorch packages all this in <code>torch.compile</code> and Triton.
      </p>
    </>
  );
}
