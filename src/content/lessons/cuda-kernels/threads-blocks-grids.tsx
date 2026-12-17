"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Code, Figure, Slider, Svg, Label, palette, type Tone } from "@/components/kit";

const blockTones: Tone[] = ["blue", "sage", "plum", "ochre"];

/** 128 threads laid out as 4 rows of 32 (one row = one warp). */
function IndexDemo() {
  const N = 128;
  const [bd, setBd] = useState(64);
  const [sel, setSel] = useState(70);
  const grid = Math.ceil(N / bd);
  const blockIdx = Math.floor(sel / bd);
  const threadIdx = sel % bd;
  const warp = Math.floor(threadIdx / 32);
  const cell = 16;
  return (
    <div>
      <Svg w={560} h={172} label="128 threads coloured by thread block, one row per warp of 32">
        {Array.from({ length: N }).map((_, i) => {
          const b = Math.floor(i / bd);
          const r = Math.floor(i / 32), c = i % 32;
          const on = i === sel;
          return (
            <motion.rect key={i} x={24 + c * cell} y={30 + r * 28} width={cell - 2} height={22} rx={3}
              animate={{ fill: palette[blockTones[b % 4]], fillOpacity: on ? 1 : 0.35 }}
              stroke={on ? palette.clay : palette.line} strokeWidth={on ? 2.5 : 0.6} />
          );
        })}
        <Label x={24} y={18} anchor="start" size={12}>Global thread id →  (each row is 32 consecutive threads = one warp)</Label>
        <Label x={24} y={160} anchor="start" size={12} tone="ink">grid = {grid} block{grid > 1 ? "s" : ""} × {bd} threads each</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="blockDim.x" value={bd} min={32} max={128} step={32} onChange={(v) => setBd(Math.min(128, v))} format={(v) => `${v}`} />
        <Slider label="Pick a thread" value={sel} min={0} max={N - 1} onChange={setSel} format={(v) => `#${v}`} />
      </div>
      <div className="mt-3 rounded-xl bg-sunken p-3 text-center font-mono text-sm text-ink">
        i = blockIdx.x × blockDim.x + threadIdx.x = {blockIdx} × {bd} + {threadIdx} = <span className="text-clay">{sel}</span>
        <div className="mt-1 text-xs text-muted">lives in warp {warp} of block {blockIdx}</div>
      </div>
    </div>
  );
}

/** H100-like SM limits. */
function Occupancy() {
  const [tpb, setTpb] = useState(256);
  const [regs, setRegs] = useState(64);
  const [smem, setSmem] = useState(32);
  const byThreads = Math.floor(2048 / tpb);
  const byRegs = Math.floor(65536 / (regs * tpb));
  const bySmem = smem === 0 ? 32 : Math.floor(227 / smem);
  const blocks = Math.max(0, Math.min(byThreads, byRegs, bySmem, 32));
  const warps = (blocks * tpb) / 32;
  const occ = Math.min(1, warps / 64);
  const limiter = blocks === byRegs && byRegs <= Math.min(byThreads, bySmem) ? "registers" : blocks === bySmem && bySmem <= byThreads ? "shared memory" : "thread slots";
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Threads / block" value={tpb} min={32} max={1024} step={32} onChange={setTpb} />
        <Slider label="Registers / thread" value={regs} min={16} max={255} onChange={setRegs} />
        <Slider label="Shared mem / block" value={smem} min={0} max={160} step={4} onChange={setSmem} format={(v) => `${v} KB`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Blocks per SM", String(blocks)], ["Resident warps", `${warps} / 64`], ["Occupancy", `${(occ * 100).toFixed(0)}%`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-sunken"><motion.div className="h-full bg-clay" animate={{ width: `${occ * 100}%` }} /></div>
      <p className="mt-2 text-center text-sm text-soft">{blocks === 0 ? "This block cannot launch at all." : `Limited by ${limiter}.`}</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A GPU runs tens of thousands of threads at once, but you never write code for one of them by hand. You write one
        <strong> kernel</strong>, a function that every thread runs, and tell the GPU how many threads to launch. CUDA
        organises those threads in a hierarchy that mirrors the hardware.
      </p>

      <h2>Threads, blocks, grids</h2>
      <ul>
        <li>A <strong>thread</strong> runs the kernel once, with its own registers and its own index.</li>
        <li>A <strong>block</strong> groups up to 1024 threads. Threads in a block can share fast on-chip <em>shared memory</em> and synchronise with <code>__syncthreads()</code>.</li>
        <li>A <strong>grid</strong> is all the blocks of one kernel launch. Blocks cannot synchronise with each other during the kernel.</li>
      </ul>
      <p>
        Each thread finds its job by computing a global index from the built-in variables <code>blockIdx</code>,
        <code> blockDim</code> and <code>threadIdx</code>. Try it below: change the block size and pick any thread.
      </p>
      <Figure caption="128 threads. Colours are thread blocks; each row of 32 is a warp. The formula is the line you will write in almost every kernel.">
        <IndexDemo />
      </Figure>
      <Code title="vector_add.cu">{`
__global__ void add(const float* a, const float* b, float* c, int n) {
  int i = blockIdx.x * blockDim.x + threadIdx.x;   // my element
  if (i < n) c[i] = a[i] + b[i];                  // guard the ragged tail
}

// host: enough blocks to cover n elements
int threads = 256;
int blocks  = (n + threads - 1) / threads;
add<<<blocks, threads>>>(a, b, c, n);
`}</Code>

      <h2>How this maps to hardware</h2>
      <p>
        A GPU is built from <strong>streaming multiprocessors (SMs)</strong>; an H100 has up to 132. The hardware hands each
        block to one SM, and it stays there until it finishes. An SM can hold several blocks at once and picks them up in
        any order, which is why blocks must be independent: it lets the same kernel scale from a small GPU to a large one.
      </p>
      <p>
        Inside an SM, a block is cut into <strong>warps</strong> of 32 consecutive threads. A warp executes one instruction
        at a time for all 32 threads (SIMT). If threads in a warp take different branches, the warp runs both paths with the
        inactive lanes masked off, so divergence costs time. Neighbouring threads touching neighbouring addresses lets the
        hardware merge 32 loads into a few wide memory transactions (<em>coalescing</em>).
      </p>

      <Callout>
        Memory latency is hidden by switching warps, not by caches alone. While one warp waits for DRAM, the SM issues
        instructions from another. You want <em>enough resident warps</em> to cover that wait.
      </Callout>

      <h2>Occupancy: how many warps fit</h2>
      <p>
        <strong>Occupancy</strong> is resident warps divided by the SM maximum (64 on recent NVIDIA GPUs). Three budgets
        limit it: thread slots (2048 per SM), registers (64K 32-bit registers per SM) and shared memory (roughly 227 KB
        usable on H100). The block count is the smallest of the three.
      </p>
      <Figure caption="Approximate H100 SM limits. Raise registers per thread and watch occupancy fall.">
        <Occupancy />
      </Figure>
      <Callout kind="warn" title="Higher occupancy is not the goal">
        Good GEMM kernels often run at low occupancy on purpose, spending registers and shared memory on larger tiles that
        reuse data. Occupancy only needs to be high enough to hide latency, and that is the subject of the next chapter.
      </Callout>
      <p>
        Block sizes that are multiples of 32 avoid wasted lanes; 128 to 256 is a common starting point. Only profiling
        tells you what a given kernel achieves.
      </p>
    </>
  );
}
