"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, DataTable, fmt, type Tone } from "@/components/kit";

/** 8x8 matrices, 2x2 tiles -> 4x4 tile grid; step through the k-loop for one C tile, then the next. */
function TileWalk() {
  const T = 2, cell = 24;
  // Order: m, n outer; k inner. Show first C tile (0,0) over 4 k-steps, then C tile (0,1) first k-step.
  const seq = [[0, 0, 0], [0, 0, 1], [0, 0, 2], [0, 0, 3], [0, 1, 0]];
  const steps = [
    { title: "Load A and B tiles into shared memory", text: "A thread block owns one output tile of C. For k-step 0 it copies one tile of A and one tile of B from global memory into shared memory." },
    { title: "Multiply the tiles, accumulate in registers", text: "Every value in shared memory is used T times (once per row or column of the tile). The partial sums stay in registers; nothing is written back yet." },
    { title: "Slide along K", text: "The block moves to the next A tile (right) and next B tile (down), reusing the same accumulators." },
    { title: "Last k-step", text: "After K/T steps the accumulators hold the finished C tile. Only now is C written to global memory, once." },
    { title: "Another block, another tile", text: "A different block computes the neighbouring C tile at the same time. A tiles are re-read by blocks in the same row of C, so L2 cache matters too." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const [m, n, k] = seq[s];
      const hlA = (r: number, c: number): Tone | undefined => (Math.floor(r / T) === m && Math.floor(c / T) === k ? "blue" : undefined);
      const hlB = (r: number, c: number): Tone | undefined => (Math.floor(r / T) === k && Math.floor(c / T) === n ? "plum" : undefined);
      const hlC = (r: number, c: number): Tone | undefined => (Math.floor(r / T) === m && Math.floor(c / T) === n ? (s === 3 ? "sage" : "clay") : undefined);
      return (
        <Svg w={620} h={250} label="Tiled matrix multiply: one tile of A and one of B combine into a tile of C">
          <MatrixGrid x={20} y={40} rows={8} cols={8} cell={cell} hl={hlA} label="A (M×K)" />
          <MatrixGrid x={250} y={40} rows={8} cols={8} cell={cell} hl={hlB} label="B (K×N)" />
          <MatrixGrid x={440} y={40} rows={8} cols={8} cell={cell} hl={hlC} label="C (M×N)" />
          <Label x={232} y={140} size={20} tone="ink">×</Label>
          <Label x={426} y={140} size={20} tone="ink">=</Label>
          <Label x={310} y={244} size={12}>k-step {k + 1} of 4 · C tile ({m},{n})</Label>
        </Svg>
      );
    }} />
  );
}

function TrafficCalc() {
  const [e, setE] = useState(5); // tile = 2^e
  const [dim, setDim] = useState(4096);
  const T = 2 ** e;
  const flops = 2 * dim ** 3;
  const bytes = 2 * (2 * dim ** 3) / T; // FP16: A and B each re-read dim/T times
  const bytesNaive = 2 * (2 * dim ** 3);
  const smem = 2 * 2 * T * T; // A and B tile, FP16
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Square tile size T" value={e} min={0} max={8} onChange={setE} format={() => `${T}×${T}`} />
        <Slider label="Matrix size M=N=K" value={dim} min={1024} max={16384} step={1024} onChange={setDim} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["Global traffic", fmt(bytes, "B")], ["vs. no tiling", `${T}× less`], ["FLOP per byte", (flops / bytes).toFixed(1)], ["Shared mem / block", fmt(smem, "B")]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-muted">Untiled traffic would be {fmt(bytesNaive, "B")}. Larger tiles help until shared memory or registers run out.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Matrix multiply is where most transformer FLOPs live, so it is the kernel worth studying. The math is three nested
        loops; the performance comes entirely from <em>how data moves</em> through the memory hierarchy.
      </p>

      <h2>Naive: every thread streams from DRAM</h2>
      <p>
        The simplest kernel gives each thread one element of <Tex>{"C"}</Tex>. It loops over <Tex>{"K"}</Tex>, reading one value of
        A and one of B per multiply-add. That is two loads for two FLOPs, an arithmetic intensity of about 0.5 FLOP/byte in FP16, far
        below the ridge point of any modern GPU (see the roofline chapter). The kernel runs at a small fraction of peak because it
        is waiting on memory.
      </p>

      <h2>Tiling through shared memory</h2>
      <p>
        Neighbouring outputs need the same inputs: all of row <Tex>{"i"}</Tex> of A is used for every column of C. A thread block
        therefore computes a whole <Tex>{"T\\times T"}</Tex> tile of C, stages tiles of A and B in shared memory, and lets all its threads reuse them.
      </p>
      <Figure caption="One thread block's view. Highlighted tiles are what sits in shared memory at that moment.">
        <TileWalk />
      </Figure>
      <p>Each element loaded is used <Tex>{"T"}</Tex> times, so global traffic drops by a factor of <Tex>{"T"}</Tex>:</p>
      <Tex block>{"\\text{traffic} \\approx \\frac{2\\,M N K}{T}\\ \\text{elements},\\qquad \\text{intensity} \\approx \\frac{T}{2}\\ \\text{FLOP/byte (FP16)}"}</Tex>
      <Figure caption="FP16 traffic for a square GEMM. Real kernels use block tiles around 128×128 or 128×256, built from smaller per-warp tiles.">
        <TrafficCalc />
      </Figure>

      <h2>Going further, one level at a time</h2>
      <p>
        The same reuse trick repeats at each level of the hierarchy. Shared memory is faster than DRAM but still slower than
        registers, so a block tile is split into <strong>warp tiles</strong> and each thread keeps a small
        <strong> register tile</strong> of accumulators, loading a column of A and a row of B and doing an outer product.
      </p>
      <DataTable
        head={["Step", "What changes", "What it fixes"]}
        rows={[
          ["Naive", "One output per thread, all operands from global", "Baseline: memory-bound"],
          ["Coalesced access", "Consecutive threads read consecutive addresses", "Wasted DRAM transactions"],
          ["Shared-memory tiling", "Block stages A/B tiles on chip", "Global traffic ÷ T"],
          ["Register tiling", "Each thread computes e.g. 8×8 outputs", "Shared-memory bandwidth"],
          ["Async copies, double buffering", "Load tile k+1 while computing tile k", "Exposed load latency"],
          ["Tensor cores", "Warp-level matrix instructions", "FMA issue rate (the compute ceiling)"],
        ]}
      />

      <h2>Tensor cores</h2>
      <p>
        Ordinary FMA instructions top out far below what the chip can do. <strong>Tensor cores</strong> execute a small
        matrix multiply-accumulate (for example 16×8×16 for FP16 on <code>mma.sync</code>) as one warp-wide instruction. On H100,
        FP16 tensor-core peak is roughly 15× the FP32 CUDA-core peak. To feed them, a kernel must:
      </p>
      <ul>
        <li>move tiles from global to shared memory asynchronously (<code>cp.async</code>, or the TMA engine on Hopper), without tying up registers;</li>
        <li>load fragments from shared memory with layouts that avoid bank conflicts (<code>ldmatrix</code>, swizzled layouts);</li>
        <li>overlap copy and compute with a multi-stage pipeline, so the tensor cores never idle.</li>
      </ul>
      <Callout>
        A fast GEMM is a pipeline, not a loop: global → shared → registers → tensor cores, with every stage reusing data
        before the next one starves. Each rung of the table above raises the intensity seen by the level below.
      </Callout>
      <Callout kind="warn">
        Tile choice depends on matrix shape. Decode-time GEMMs with a handful of rows cannot fill a 128×128 tile; they
        need skinny tiles or split-K, and they stay memory-bound regardless.
      </Callout>
      <p>Next, a kernel that is not a GEMM: attention, where fusion is the whole story.</p>
    </>
  );
}
