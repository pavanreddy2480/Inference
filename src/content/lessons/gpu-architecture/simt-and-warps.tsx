"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Box, DataTable, palette, type Tone } from "@/components/kit";

function Hierarchy() {
  return (
    <Svg w={640} h={250} label="CUDA hierarchy: a grid of blocks, each block split into warps of 32 threads, running on SMs">
      <Box x={10} y={10} w={190} h={230} tone="line" />
      <Label x={105} y={30} size={12} bold tone="ink">Grid (one kernel launch)</Label>
      {[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} x={24 + (i % 2) * 86} y={44 + Math.floor(i / 2) * 64} w={78} h={54} label={`Block ${i}`} tone="blue" fill size={12} />)}
      <Arrow2 />
      <Box x={250} y={10} w={190} h={230} tone="blue" />
      <Label x={345} y={30} size={12} bold tone="ink">Block (on one SM)</Label>
      {[0, 1, 2, 3].map((i) => <Box key={i} x={264} y={44 + i * 48} w={162} h={40} label={`Warp ${i}`} sub={`threads ${i * 32}–${i * 32 + 31}`} tone="sage" fill size={12} />)}
      <Arrow3 />
      <Box x={490} y={10} w={140} h={230} tone="sage" />
      <Label x={560} y={30} size={12} bold tone="ink">Warp</Label>
      {Array.from({ length: 32 }).map((_, i) => <rect key={i} x={502 + (i % 4) * 30} y={44 + Math.floor(i / 4) * 24} width={24} height={18} rx={3} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} />)}
      <Label x={560} y={242} size={11}>32 lanes, one PC</Label>
    </Svg>
  );
}
function Arrow2() { return <path d="M200 125 L248 125" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />; }
function Arrow3() { return <path d="M440 125 L488 125" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />; }

/** Warp scheduler hiding memory latency by switching to ready warps. */
function Scheduler() {
  const warps = ["W0", "W1", "W2", "W3"];
  // timeline cells per step: for each warp, state at 8 time slots.  r=running, m=waiting on memory, .=ready/idle
  const sched: string[][] = [
    ["r", "m", "m", "m", "m", "r", ".", "."],
    [".", "r", "m", "m", "m", "m", "r", "."],
    [".", ".", "r", "m", "m", "m", "m", "r"],
    [".", ".", ".", "r", "m", "m", "m", "m"],
  ];
  const col: Record<string, Tone> = { r: "clay", m: "line", ".": "line" };
  const steps = [
    { title: "Warp 0 issues a load", text: "It runs until it needs data from memory, which takes hundreds of cycles." },
    { title: "Scheduler switches to Warp 1", text: "Switching is free: each warp's registers stay resident on the SM, so there is no context to save." },
    { title: "Then Warp 2, then Warp 3", text: "Each warp's math fills the gap while the others wait on memory." },
    { title: "Warp 0's data has arrived", text: "It is ready again. With enough resident warps the execution units never sit idle." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={190} label="Four warps interleaved on one scheduler; time runs left to right">
        <Label x={40} y={16} anchor="start" size={11}>time →</Label>
        {warps.map((w, wi) => (
          <g key={w}>
            <Label x={30} y={50 + wi * 36} anchor="end" size={12} tone="ink" bold>{w}</Label>
            {sched[wi].map((st, t) => {
              const shown = t <= [1, 3, 5, 7][s];
              return <motion.rect key={t} x={40 + t * 68} y={34 + wi * 36} width={64} height={28} rx={6} animate={{ opacity: shown ? 1 : 0.12 }}
                fill={st === "r" ? palette.clay : palette.sunken} fillOpacity={st === "r" ? 0.6 : 1} stroke={st === "m" ? palette.muted : palette.line} strokeDasharray={st === "m" ? "4 3" : undefined} />;
            })}
          </g>
        ))}
        <rect x={40} y={176} width={14} height={10} fill={palette.clay} fillOpacity={0.6} /><Label x={60} y={185} anchor="start" size={11}>issuing instructions</Label>
        <rect x={190} y={176} width={14} height={10} fill="none" stroke={palette.muted} strokeDasharray="3 2" /><Label x={210} y={185} anchor="start" size={11}>waiting on memory</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A CPU makes one thread fast. A GPU makes <em>throughput</em> high: it keeps tens of thousands of threads in flight and switches among
        them so that some are always ready to compute while others wait for memory.
      </p>

      <h2>Threads, warps, blocks</h2>
      <p>
        You write a kernel for one thread; the launch creates a <strong>grid</strong> of <strong>blocks</strong>, each with up to 1024 threads. The hardware groups every
        32 consecutive threads of a block into a <strong>warp</strong>. A warp is the real unit of execution: its 32 lanes share one program counter
        and run the same instruction on different data. NVIDIA calls this <strong>SIMT</strong> (single instruction, multiple threads). It looks like
        independent threads to the programmer but executes like a 32-wide SIMD unit.
      </p>
      <Figure caption="A block lives on exactly one SM for its whole life; different blocks may run on different SMs.">
        <Hierarchy />
      </Figure>

      <h2>The streaming multiprocessor</h2>
      <p>
        The GPU is an array of <strong>streaming multiprocessors (SMs)</strong>. An H100 SXM has 132 SMs; each is split into four sub-partitions with their own warp
        scheduler, register file slice and execution lanes (32 FP32 lanes each, so 128 FP32 lanes per SM), plus tensor cores, load/store units
        and a block of on-chip shared memory. An SM can hold up to 64 resident warps (2048 threads).
      </p>
      <DataTable
        head={["Unit", "H100 SXM (approx.)"]}
        rows={[["SMs per GPU", "132"], ["FP32 lanes per SM", "128"], ["Warp schedulers per SM", "4 (1 instruction/cycle each)"], ["Max resident warps / SM", "64"], ["Register file per SM", "256 KB (64K 32-bit regs)"]]}
      />

      <h2>Hiding latency with warps</h2>
      <p>
        A global-memory load takes several hundred cycles. Instead of stalling like a CPU core, each scheduler picks another resident warp that is ready. Warp contexts
        live permanently in the register file, so switching costs nothing.
      </p>
      <Figure caption="Step through: with four warps the scheduler always has something to issue.">
        <Scheduler />
      </Figure>
      <Callout>
        GPUs do not make memory fast; they make waiting free by having far more threads than execution units. Performance depends on keeping enough warps resident,
        which the occupancy chapter quantifies.
      </Callout>
      <p>Next: the memory those warps are waiting on.</p>
    </>
  );
}
