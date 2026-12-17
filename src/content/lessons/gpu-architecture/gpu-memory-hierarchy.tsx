"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Svg, Label, Box, DataTable, palette, type Tone } from "@/components/kit";

const levels: { name: string; scope: string; size: string; lat: string; bw: string; tone: Tone; bwNum: number; note: string }[] = [
  { name: "Registers", scope: "per thread", size: "256 KB / SM", lat: "~1 cycle", bw: "highest", tone: "clay", bwNum: 100, note: "Private to a thread. Fastest storage. Using too many registers per thread reduces how many warps fit on the SM, and overflow spills to slow local memory." },
  { name: "Shared memory / L1", scope: "per block (SM)", size: "up to 228 KB / SM", lat: "~20–30 cycles", bw: "tens of TB/s aggregate", tone: "ochre", bwNum: 33, note: "Programmer-managed scratchpad shared by all threads of a block, in the same SRAM as L1. Used to stage tiles so global memory is read once and reused many times." },
  { name: "L2 cache", scope: "whole GPU", size: "50 MB (H100)", lat: "~200 cycles", bw: "~5–10 TB/s", tone: "sage", bwNum: 8, note: "Shared by all SMs and the point of coherence for global memory. Weights re-read by many blocks are often served from here." },
  { name: "HBM (global memory)", scope: "whole GPU", size: "80 GB (H100)", lat: "~400–800 cycles", bw: "3.35 TB/s (H100 SXM)", tone: "plum", bwNum: 3.35, note: "Off-chip stacked DRAM holding weights, activations and the KV cache. The bandwidth number that bounds most inference decoding." },
];

function Pyramid({ sel, setSel }: { sel: number; setSel: (i: number) => void }) {
  return (
    <Svg w={600} h={230} label="GPU memory hierarchy; select a level to see details">
      {levels.map((l, i) => {
        const w = 150 + i * 90;
        return (
          <g key={l.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <motion.rect x={300 - w / 2} y={10 + i * 54} width={w} height={46} rx={10} fill={palette[l.tone]} animate={{ fillOpacity: sel === i ? 0.38 : 0.12 }} stroke={palette[l.tone]} strokeWidth={sel === i ? 2.5 : 1.2} />
            <Label x={300} y={30 + i * 54} size={13} tone="ink" bold>{l.name}</Label>
            <Label x={300} y={46 + i * 54} size={11}>{l.size} · {l.lat}</Label>
          </g>
        );
      })}
      <Label x={20} y={30} anchor="start" size={11}>small, fast</Label>
      <Label x={20} y={206} anchor="start" size={11}>big, slow</Label>
    </Svg>
  );
}

function Explorer() {
  const [sel, setSel] = useState(1);
  const l = levels[sel];
  return (
    <div>
      <Pyramid sel={sel} setSel={setSel} />
      <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <div className="mb-1 font-semibold text-ink">{l.name} <span className="font-normal text-muted">· scope: {l.scope} · bandwidth: {l.bw}</span></div>
        {l.note}
      </div>
    </div>
  );
}

/** Coalescing: 32 threads hitting global memory. */
function Coalesce() {
  const [stride, setStride] = useState(1);
  const lines = Math.min(32, Math.max(1, Math.ceil((32 * stride * 4) / 128)));
  const useful = Math.round(100 / lines);
  return (
    <div>
      <Svg w={600} h={150} label="Warp threads reading consecutive or strided addresses; each 128-byte line is one transaction">
        {Array.from({ length: 32 }).map((_, i) => <motion.circle key={i} cx={20 + i * 17.5} cy={22} r={6} fill={palette.clay} fillOpacity={0.7} />)}
        {Array.from({ length: 32 }).map((_, i) => {
          const addr = i * stride * 4; const line = Math.floor(addr / 128);
          return <motion.line key={i} x1={20 + i * 17.5} y1={30} animate={{ x2: 20 + (line % 32) * 17.5 }} y2={86} stroke={palette.muted} strokeOpacity={0.5} />;
        })}
        {Array.from({ length: 32 }).map((_, i) => <rect key={i} x={12 + i * 17.5} y={86} width={16} height={22} rx={3} fill={i < lines ? palette.plum : palette.sunken} fillOpacity={i < lines ? 0.55 : 1} stroke={palette.line} />)}
        <Label x={300} y={128} size={12} tone="ink">{lines} × 128-byte transaction{lines > 1 ? "s" : ""} for 32 floats (≈{useful}% of bytes fetched are used)</Label>
        <Label x={300} y={145} size={11}>threads (top) → memory lines (bottom)</Label>
      </Svg>
      <label className="mt-2 flex items-center gap-3 text-sm text-soft">
        <span className="w-36">Stride between threads</span>
        <input type="range" min={0} max={5} value={Math.log2(stride)} onChange={(e) => setStride(2 ** +e.target.value)} className="h-1 flex-1 accent-[var(--clay)]" />
        <span className="w-20 text-right font-mono text-xs text-ink">{stride} float{stride > 1 ? "s" : ""}</span>
      </label>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every GPU kernel is a story about moving data between a few levels of memory. The levels differ by roughly 100× in size and in speed, and
        good kernels keep each value in the fastest level that can hold it for as long as it is useful.
      </p>
      <h2>Four levels</h2>
      <Figure caption="Click a level. Numbers are for an H100-class GPU and approximate; latencies vary by generation.">
        <Explorer />
      </Figure>
      <DataTable
        head={["Level", "Who can see it", "Managed by"]}
        rows={[["Registers", "one thread", "compiler"], ["Shared memory", "threads in one block", "programmer (explicit)"], ["L2", "all SMs", "hardware"], ["HBM", "everyone, incl. host copies", "programmer (allocations)"]]}
      />

      <h2>Why shared memory exists</h2>
      <p>
        In a matmul, each element of a tile is needed by many threads. Loading it from HBM for each would waste bandwidth. Instead, a block cooperatively copies a tile
        into shared memory once, synchronizes, then every thread reads it from there at register-like speed. This is the GPU analogue of cache blocking on CPUs, but
        explicit rather than automatic. Shared memory is split into 32 <strong>banks</strong>; threads of a warp hitting different banks proceed together, while several
        threads hitting the same bank (but different addresses) are serialized, a <em>bank conflict</em>.
      </p>

      <h2>Coalescing</h2>
      <p>
        Global memory is served in 32-, 64- or 128-byte segments. When the 32 threads of a warp read consecutive addresses, the hardware merges them into the minimum number
        of segments (<strong>coalescing</strong>). Strided access touches many segments to deliver the same useful data.
      </p>
      <Figure caption="Each thread reads one 4-byte float. Increase the stride and the same warp pulls in more memory lines.">
        <Coalesce />
      </Figure>
      <Callout>
        Bandwidth is only achieved if the access pattern is coalesced. Layout decisions (for example storing a tensor so the thread index runs along its contiguous dimension) often
        matter more than arithmetic tricks.
      </Callout>
      <p>Next: how many warps you can actually keep on an SM, and what happens when threads of a warp disagree.</p>
    </>
  );
}
