"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, Box, Arrow, Stepper, palette } from "@/components/kit";

function HbmPackage() {
  return (
    <Svg w={600} h={210} label="HBM stacks sit beside the GPU die on a silicon interposer, connected by a very wide bus">
      <rect x={20} y={150} width={560} height={40} rx={8} fill={palette.sunken} stroke={palette.line} />
      <Label x={300} y={175} size={12}>Silicon interposer + package substrate</Label>
      {[0, 1].map((s) => (
        <g key={s}>
          {[0, 1, 2, 3].map((d) => <rect key={d} x={40 + s * 450} y={40 + d * 20} width={90} height={16} rx={3} fill={palette.plum} fillOpacity={0.35 + d * 0.1} stroke={palette.plum} />)}
          <rect x={40 + s * 450} y={122} width={90} height={22} rx={3} fill={palette.sunken} stroke={palette.plum} />
          <Label x={85 + s * 450} y={138} size={11} tone="ink">base die</Label>
          <Label x={85 + s * 450} y={30} size={12} bold tone="ink">HBM stack</Label>
        </g>
      ))}
      <Box x={190} y={44} w={220} h={100} label="GPU die" sub="SMs · L2 · memory controllers" tone="clay" fill />
      <Arrow x1={190} y1={133} x2={132} y2={133} tone="plum" /><Arrow x1={410} y1={133} x2={448} y2={133} tone="plum" />
      <Label x={160} y={118} size={11} tone="plum" bold>1024-bit</Label><Label x={430} y={118} size={11} tone="plum" bold>per stack</Label>
      <Label x={300} y={18} size={12}>H100 SXM: 5 active HBM3 stacks → 5120-bit bus ≈ 3.35 TB/s (drawn: 2 of 5)</Label>
    </Svg>
  );
}

/** Timeline: synchronous vs pipelined tile loads. */
function Pipeline() {
  const [load, setLoad] = useState(6);
  const [comp, setComp] = useState(4);
  const n = 5;
  const sync = n * (load + comp);
  const pipedTotal = Math.max(load, comp) * n + Math.min(load, comp);
  const W = 600, scale = 560 / Math.max(sync, pipedTotal);
  const bar = (x: number, w: number, y: number, tone: "plum" | "clay", k: string) => <motion.rect key={k} initial={false} animate={{ x: 20 + x * scale, width: w * scale - 2 }} y={y} height={24} rx={4} fill={palette[tone]} fillOpacity={0.55} stroke={palette[tone]} />;
  return (
    <div>
      <Svg w={W} h={210} label="Timeline comparing load-then-compute with overlapped loads and compute">
        <Label x={20} y={18} anchor="start" size={12} bold tone="ink">Synchronous: load, wait, compute, repeat</Label>
        {Array.from({ length: n }).flatMap((_, i) => [bar(i * (load + comp), load, 26, "plum", `sl${i}`), bar(i * (load + comp) + load, comp, 26, "clay", `sc${i}`)])}
        <Label x={20} y={96} anchor="start" size={12} bold tone="ink">Pipelined: load tile i+1 while computing tile i</Label>
        {Array.from({ length: n }).map((_, i) => bar(i * Math.max(load, comp), load, 104, "plum", `pl${i}`))}
        {Array.from({ length: n }).map((_, i) => bar(load + i * Math.max(load, comp), comp, 134, "clay", `pc${i}`))}
        <rect x={20} y={176} width={12} height={10} fill={palette.plum} fillOpacity={0.55} /><Label x={38} y={185} anchor="start" size={11}>copy tile from HBM</Label>
        <rect x={180} y={176} width={12} height={10} fill={palette.clay} fillOpacity={0.55} /><Label x={198} y={185} anchor="start" size={11}>tensor-core math</Label>
        <Label x={20} y={205} anchor="start" size={12} tone="ink">Total: {sync} vs {pipedTotal} time units → {(sync / pipedTotal).toFixed(2)}× faster</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Copy time / tile" value={load} min={1} max={10} onChange={setLoad} />
        <Slider label="Math time / tile" value={comp} min={1} max={10} onChange={setComp} />
      </div>
    </div>
  );
}

function RingBuffer() {
  const steps = [
    { title: "Prologue: issue copies for tiles 0 and 1", text: "Asynchronous copy instructions return immediately; the copy engine moves data from HBM into shared-memory stages in the background." },
    { title: "Compute on stage 0 while stage 2 loads", text: "Threads wait only on a barrier saying stage 0 is full, then run tensor-core math on it. Meanwhile the next load is already in flight." },
    { title: "Stage 0 freed, refilled with tile 3", text: "Once math finishes with a stage, a new copy overwrites it. The stages form a ring." },
    { title: "Steady state", text: "Copy and math overlap continuously; time per tile is max(copy, math), not their sum." },
  ];
  const state = [["load", "load", "empty"], ["compute", "ready", "load"], ["load", "compute", "ready"], ["ready", "load", "compute"]];
  const tone = { load: "plum", compute: "clay", ready: "sage", empty: "line" } as const;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={130} label="Three shared-memory stages cycling between loading, ready and computing">
        {state[s].map((st, i) => (
          <g key={i}>
            <Box x={40 + i * 180} y={24} w={150} h={56} label={`Stage ${i}`} sub={st} tone={tone[st as keyof typeof tone]} fill size={13} />
          </g>
        ))}
        <Label x={300} y={110} size={12}>Shared memory ring buffer (3 stages)</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Tensor cores can consume operands much faster than a conventional memory could deliver them. Two features close that gap: HBM provides the
        bandwidth, and asynchronous copies let the SM overlap the transfer with computation.
      </p>

      <h2>HBM: bandwidth by width</h2>
      <p>
        <strong>High Bandwidth Memory</strong> stacks several DRAM dies vertically and connects each stack through a 1024-bit interface. Instead of a few very fast
        pins, as in GDDR, HBM uses a huge number of moderately fast ones, and the stacks sit millimetres from the GPU on a silicon interposer. Short wires keep energy per bit low.
        The cost is capacity per dollar and packaging complexity, which is why HBM GPUs are expensive and supply-limited.
      </p>
      <Figure caption="Bandwidth ≈ bus width × per-pin rate. HBM wins on width.">
        <HbmPackage />
      </Figure>
      <p>
        Even 3.35 TB/s is small next to tensor-core speed: 990 TFLOP/s dense FP16 needs about 300 FLOP per byte to stay busy, which is why data must be reused from shared memory and
        registers rather than re-read from HBM. DRAM also loves long sequential bursts; scattered small reads reach only a fraction of peak.
      </p>

      <h2>Hiding the copy</h2>
      <p>
        The classic way to fill shared memory is: every thread loads a value into a register, then stores it to shared memory, then waits at a barrier. The thread is blocked
        and the math units idle during the copy. Since Ampere, <strong>asynchronous copy</strong> (<code>cp.async</code>) moves data from global to shared memory without going
        through registers, and the issuing thread keeps running. Hopper adds the <strong>Tensor Memory Accelerator (TMA)</strong>: one thread issues a single instruction describing a whole
        multi-dimensional tile, and dedicated hardware generates the addresses and moves it, freeing the threads from address arithmetic entirely.
      </p>
      <Figure caption="Overlapping needs several shared-memory buffers (stages) so a copy can target one while math reads another.">
        <RingBuffer />
      </Figure>
      <Figure caption="With copy and math overlapped, total time approaches n × max(copy, math) instead of n × (copy + math). Make them equal for the biggest win.">
        <Pipeline />
      </Figure>
      <Callout>
        Software pipelining trades shared memory (more stages) for latency hiding. That is how a tensor-core GEMM runs well even at low occupancy: the
        pipeline, not extra warps, keeps the units fed.
      </Callout>
      <Callout kind="warn">
        If copy time is the larger one the kernel is memory-bound and no amount of overlap makes it faster than the bandwidth allows; overlapping only hides the <em>shorter</em> of the two,
        <Tex>{"\\;T \\approx n \\cdot \\max(T_{copy}, T_{math})"}</Tex>.
      </Callout>
      <p>Last in this lesson: assigning those jobs to different warps.</p>
    </>
  );
}
