"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Box, Arrow, DataTable, palette, type Tone } from "@/components/kit";

function Roles() {
  const steps = [
    { title: "Producer warp: wait for an empty slot", text: "The producer owns data movement. It waits on the slot's 'empty' barrier, which consumers signal when they are done with it." },
    { title: "Producer: issue TMA copy into the slot", text: "One thread issues a bulk copy; the hardware fills the slot and flips its 'full' barrier when the bytes land." },
    { title: "Consumers: wait on 'full', run tensor-core MMA", text: "Consumer warpgroups never touch global memory. They block on the barrier, then multiply the tile from shared memory." },
    { title: "Consumers: signal 'empty'", text: "The slot is released, and the producer can reuse it. Both roles run continuously and independently." },
  ];
  const slot: { tone: Tone; t: string }[][] = [
    [{ tone: "line", t: "empty" }, { tone: "line", t: "empty" }, { tone: "line", t: "empty" }],
    [{ tone: "plum", t: "filling" }, { tone: "line", t: "empty" }, { tone: "line", t: "empty" }],
    [{ tone: "sage", t: "full" }, { tone: "plum", t: "filling" }, { tone: "line", t: "empty" }],
    [{ tone: "clay", t: "in use" }, { tone: "sage", t: "full" }, { tone: "plum", t: "filling" }],
  ];
  const prodActive = [true, true, false, false];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={250} label="Producer warp fills shared-memory slots through barriers; consumer warps compute from them">
        <Box x={10} y={20} w={150} h={100} label="Producer warp" sub="loads via TMA" tone="plum" fill active={prodActive[s] || s === 3} />
        <Box x={460} y={20} w={150} h={100} label="Consumer warps" sub="tensor-core MMA" tone="clay" fill active={s >= 2} />
        {slot[s].map((c, i) => <Box key={i} x={200 + i * 70} y={40} w={62} h={60} label={`S${i}`} sub={c.t} tone={c.tone} fill size={13} />)}
        <Label x={310} y={30} size={12} tone="ink" bold>shared memory ring</Label>
        <Arrow x1={160} y1={70} x2={198} y2={70} active={s <= 1} tone="plum" />
        <Arrow x1={410} y1={70} x2={458} y2={70} active={s >= 2} tone="clay" />
        <Arrow x1={535} y1={122} x2={535} y2={160} active={s === 3} dashed />
        <motion.path d="M535 160 L85 160 L85 124" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" animate={{ opacity: s === 3 ? 1 : 0.2 }} />
        <Label x={310} y={180} size={11}>"empty" barrier: consumers → producer (slot free)</Label>
        <Label x={310} y={150} size={11}>"full" barrier: producer → consumers (data ready)</Label>
        <Label x={310} y={225} size={12}>HBM → (TMA) → shared memory → tensor cores → registers</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In ordinary CUDA code every warp does the same job: load, wait, compute. <strong>Warp specialization</strong> gives different warps different jobs so that
        data movement and math each run at full speed without waiting on one another.
      </p>

      <h2>Why split the roles</h2>
      <p>
        With asynchronous copies the loading is cheap to issue, but a single instruction stream still has to interleave it with math, address calculation and barriers, which can leave bubbles.
        Splitting the work removes the need to interleave:
      </p>
      <ul>
        <li><strong>Producer warps</strong> issue TMA or <code>cp.async</code> copies and track which buffer slots are free.</li>
        <li><strong>Consumer warps</strong> wait for data, run tensor-core MMAs, and then release the slot.</li>
      </ul>
      <p>
        They coordinate through <strong>barriers in shared memory</strong> (Hopper's <code>mbarrier</code>): the copy hardware itself completes a barrier when the expected number of bytes has
        arrived, so consumers sleep until data is really there.
      </p>
      <Figure caption="Step through one slot's life. Producer and consumers only communicate through two barriers per slot.">
        <Roles />
      </Figure>

      <h2>Register budgets differ</h2>
      <p>
        Consumers need many registers for large accumulator tiles; a producer needs very few. Hopper lets a kernel reallocate registers between warpgroups at run time (<code>setmaxnreg</code>),
        so the producer shrinks to, say, 40 per thread and the consumers grow to over 200. Without this, every warp would be sized for the worst case and occupancy would suffer.
      </p>
      <DataTable
        head={["", "Producer", "Consumer"]}
        rows={[["Job", "Address generation, TMA issue, barrier wait", "MMA, epilogue (scale, activation, store)"], ["Registers / thread", "few (e.g. ~40)", "many (200+)"], ["Touches HBM", "yes", "only to store outputs"]]}
      />
      <Callout>
        Warp specialization turns a kernel into a software pipeline across warps: the loop-carried state is the ring of buffers. This is the structure of Hopper's best GEMM and attention
        kernels (CUTLASS's warp-specialized kernels, FlashAttention-3), and it makes <em>ping-pong</em> variants possible, in which two consumer groups alternate so one's epilogue overlaps the other's math.
      </Callout>
      <Callout kind="warn">
        This is more complex to write and tune: slot counts, tile shapes and register splits interact. Most people get it by using CUTLASS or a library kernel rather than writing it from scratch, which is
        what the CUDA lesson covers next.
      </Callout>
    </>
  );
}
