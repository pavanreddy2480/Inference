"use client";
import { useState } from "react";
import { Callout, Figure, Svg, Box, Arrow, Label, Slider, Tex, DataTable, palette, fmt } from "@/components/kit";

// Approximate energy per operation, 45 nm process (Horowitz, ISSCC 2014). Order of magnitude; newer nodes shrink all, ratios persist.
const ops = [
  { n: "8-bit integer add", pj: 0.03 },
  { n: "16-bit FP multiply", pj: 1.1 },
  { n: "32-bit FP multiply", pj: 3.7 },
  { n: "32-bit read, small on-chip SRAM", pj: 5 },
  { n: "32-bit read, large on-chip SRAM", pj: 50 },
  { n: "32-bit read, off-chip DRAM", pj: 640 },
];

function EnergyBars() {
  const W = 620, rowH = 34, L = 210, H = ops.length * rowH + 40;
  const x = (v: number) => L + ((Math.log10(v) + 2) / 5) * (W - L - 20); // 0.01 .. 1000 pJ
  return (
    <Svg w={W} h={H} label="Energy per operation on a log scale: DRAM access costs hundreds of times more than arithmetic">
      {[0.01, 0.1, 1, 10, 100, 1000].map((v) => (
        <g key={v}><line x1={x(v)} x2={x(v)} y1={4} y2={H - 28} stroke={palette.line} strokeOpacity={0.35} /><Label x={x(v)} y={H - 12} size={11}>{v} pJ</Label></g>
      ))}
      {ops.map((o, i) => (
        <g key={o.n}>
          <Label x={L - 10} y={i * rowH + 26} anchor="end" size={12} tone="ink">{o.n}</Label>
          <rect x={L} y={i * rowH + 10} width={Math.max(2, x(o.pj) - L)} height={20} rx={4} fill={i >= 3 ? palette.clay : palette.blue} fillOpacity={0.6} />
          <Label x={x(o.pj) + 6} y={i * rowH + 25} anchor="start" size={11} tone="ink">{o.pj}</Label>
        </g>
      ))}
    </Svg>
  );
}

function Hierarchy() {
  const lv = [
    { n: "Registers", cap: "~KBs / core", bw: "fastest", tone: "clay" as const },
    { n: "Shared mem / L1", cap: "~100s KB / SM", bw: "~10s TB/s total", tone: "ochre" as const },
    { n: "L2 cache", cap: "~50 MB", bw: "~several TB/s", tone: "sage" as const },
    { n: "HBM (DRAM)", cap: "~80 GB", bw: "~3.35 TB/s", tone: "blue" as const },
  ];
  return (
    <Svg w={620} h={150} label="Memory hierarchy: smaller and faster near the compute, larger and slower further away (H100-class, approximate)">
      {lv.map((l, i) => (
        <g key={l.n}>
          <Box x={10 + i * 152} y={30} w={130} h={64} label={l.n} sub={l.cap} tone={l.tone} fill size={13} />
          <Label x={75 + i * 152} y={112} size={11}>{l.bw}</Label>
          {i < 3 && <Arrow x1={142 + i * 152} y1={62} x2={160 + i * 152} y2={62} />}
        </g>
      ))}
      <Label x={75} y={20} size={11} bold tone="clay">close to ALUs</Label>
      <Label x={535} y={20} size={11} bold tone="blue">far, big, slow</Label>
      <Label x={310} y={140} size={12}>values in H100 are approximate</Label>
    </Svg>
  );
}

function ReuseEnergy() {
  const [reuse, setReuse] = useState(1);
  const dram = 640 / 2; // per 16-bit value ~ half of a 32-bit access (rough)
  const compute = 1.1 + 0.4; // 16-bit multiply + add, rough
  const move = dram / reuse;
  const total = compute + move;
  return (
    <div>
      <Slider label="Uses per DRAM fetch" value={Math.log2(reuse)} min={0} max={10} onChange={(v) => setReuse(2 ** v)} format={() => `${reuse}×`} />
      <div className="mt-4 flex h-8 overflow-hidden rounded-lg">
        <div style={{ width: `${(compute / total) * 100}%`, background: palette.blue, opacity: 0.7 }} />
        <div style={{ width: `${(move / total) * 100}%`, background: palette.clay, opacity: 0.7 }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-soft">
        <span style={{ color: palette.blue }}>arithmetic {compute.toFixed(1)} pJ</span>
        <span style={{ color: palette.clay }}>data movement {move.toFixed(1)} pJ</span>
      </div>
      <p className="mt-3 text-center text-sm text-soft">
        Data movement is <span className="font-mono text-ink">{(move / compute).toFixed(1)}×</span> the energy of the math
        {move > compute ? "." : ", so the arithmetic now dominates."}
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the classic von Neumann design, a processor fetches data from a separate memory, computes, and writes back. Arithmetic
        has become extremely cheap; the trip to and from memory has not. For AI inference, that gap is the central fact of life.
      </p>

      <h2>Moving costs more than computing</h2>
      <Figure caption="Approximate energy per operation (45 nm figures from Horowitz, ISSCC 2014; log scale). Newer chips are more efficient across the board, but the ratios are similar.">
        <EnergyBars />
      </Figure>
      <p>
        Reading one value from off-chip DRAM costs on the order of a hundred times the energy of multiplying it. The same gap shows up
        in time: an accelerator may offer hundreds of TFLOP/s of arithmetic but only a few TB/s of memory bandwidth, so it can do on the order of a hundred operations in the time it takes to bring in one value.
      </p>

      <h2>The memory hierarchy is the fix</h2>
      <p>
        Hardware adds layers of smaller, faster memory close to the compute units. If a value fetched once is used many times from a nearby
        layer, the expensive trip is amortized.
      </p>
      <Figure caption="Capacity grows and speed falls as you move right.">
        <Hierarchy />
      </Figure>

      <h2>Reuse pays for the trip</h2>
      <p>
        That is why the previous chapter's data reuse matters. If each fetched weight is used <Tex>{"r"}</Tex> times, the movement cost per
        operation is divided by <Tex>{"r"}</Tex>.
      </p>
      <Figure caption="Rough 16-bit multiply-accumulate with DRAM operand fetch. Batch-1 decoding sits at the left edge.">
        <ReuseEnergy />
      </Figure>

      <DataTable
        head={["Technique", "How it fights the bottleneck"]}
        rows={[
          ["Batching", "Each weight fetch serves many requests"],
          ["Operator fusion / tiling", "Keep intermediates in on-chip memory"],
          ["Quantization", "Fewer bytes per value, so more values per fetch"],
          ["High-bandwidth memory (HBM)", "Raises the bandwidth ceiling itself"],
          ["Caching (e.g. KV cache, prefix cache)", "Trade memory for recomputation"],
        ]}
      />
      <Callout>
        For LLM decoding, the question is rarely "how fast can the chip multiply?" but "how fast can it stream the weights?" Most of this
        course is about ways to move fewer bytes or reuse them more.
      </Callout>
      <Callout kind="warn">
        Energy figures here are from an old process node and meant for ratios only. Do not quote them as current absolute numbers.
      </Callout>
      <p>Next: how agent-style workloads change the shape of requests the serving stack sees.</p>
    </>
  );
}
