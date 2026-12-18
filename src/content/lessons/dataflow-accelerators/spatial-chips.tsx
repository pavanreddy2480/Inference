"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Arrow, Tabs, DataTable, Tex, fmt, palette, type Tone } from "@/components/kit";

function Rdu() {
  const R = 3, C = 8, s = 56;
  const path = new Set(["0-0", "0-1", "0-2", "1-2", "1-3", "1-4", "2-4", "2-5", "2-6", "2-7"]);
  const stage: Record<string, string> = { "0-1": "GEMM", "1-3": "softmax", "2-5": "GEMM", "2-7": "add" };
  return (
    <div>
      <Svg w={600} h={200} label="Reconfigurable dataflow unit: a checkerboard of compute and memory tiles with one fused pipeline mapped across it">
        {Array.from({ length: R }).flatMap((_, r) => Array.from({ length: C }).map((__, c) => {
          const compute = (r + c) % 2 === 0;
          const on = path.has(`${r}-${c}`);
          const tone: Tone = compute ? "clay" : "blue";
          return (
            <g key={`${r}${c}`}>
              <motion.rect x={20 + c * 70} y={14 + r * 62} width={s} height={s - 6} rx={8} fill={palette[tone]} animate={{ fillOpacity: on ? 0.4 : 0.08 }} stroke={palette[tone]} strokeWidth={on ? 2 : 1} />
              <Label x={48 + c * 70} y={46 + r * 62} size={11} tone="ink">{stage[`${r}-${c}`] ?? (compute ? "PCU" : "PMU")}</Label>
            </g>
          );
        }))}
        <Label x={300} y={208} size={11}>Orange: compute units (PCU). Blue: memory units (PMU). Highlighted tiles form one pipeline: data flows tile to tile with no round trip to DRAM.</Label>
      </Svg>
    </div>
  );
}

function Wafer() {
  const R = 6, C = 12;
  return (
    <Svg w={600} h={210} label="Wafer-scale chip: a mesh of many small cores, each with its own memory and a router">
      <rect x={90} y={6} width={420} height={186} rx={18} fill={palette.sage} fillOpacity={0.08} stroke={palette.sage} strokeWidth={2} />
      {Array.from({ length: R }).flatMap((_, r) => Array.from({ length: C }).map((__, c) => (
        <rect key={`${r}${c}`} x={104 + c * 33} y={18 + r * 28} width={24} height={20} rx={4} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
      )))}
      {Array.from({ length: R }).map((_, r) => <line key={`h${r}`} x1={104} x2={494} y1={28 + r * 28} y2={28 + r * 28} stroke={palette.line} strokeOpacity={0.5} />)}
      <Label x={300} y={206} size={11}>Each tile: core + local SRAM + router. Nearest-neighbour mesh; no off-chip hop between cores.</Label>
    </Svg>
  );
}

function Lpu() {
  const cols = ["MEM", "VXM", "MXM", "SXM", "MXM", "VXM", "MEM"];
  const tones: Tone[] = ["ochre", "sage", "clay", "plum", "clay", "sage", "ochre"];
  return (
    <Svg w={600} h={210} label="Groq-style tensor streaming: functional slices in columns, data streaming east-west, instructions issued downward on a fixed schedule">
      {cols.map((c, i) => (
        <g key={i}>
          <rect x={20 + i * 80} y={44} width={68} height={116} rx={10} fill={palette[tones[i]]} fillOpacity={0.15} stroke={palette[tones[i]]} strokeWidth={1.5} />
          <Label x={54 + i * 80} y={106} size={13} tone="ink" bold>{c}</Label>
          <Arrow x1={54 + i * 80} y1={10} x2={54 + i * 80} y2={42} tone="muted" />
        </g>
      ))}
      <Arrow x1={26} y1={176} x2={574} y2={176} tone="clay" />
      <Label x={300} y={196} size={11}>Tensors stream across slices every cycle; the compiler fixes exactly when each value is where.</Label>
      <Label x={300} y={8} size={11}>instructions issued in fixed order</Label>
    </Svg>
  );
}

const chips = [
  { name: "H100 (GPU baseline)", cap: 80e9, bw: 3.35e12, tone: "line" as Tone, where: "HBM" },
  { name: "Cerebras WSE-3", cap: 44e9, bw: 21e15, tone: "sage" as Tone, where: "on-wafer SRAM" },
  { name: "Groq LPU", cap: 230e6, bw: 80e12, tone: "plum" as Tone, where: "on-chip SRAM" },
];

function Capacity() {
  const [bp, setBp] = useState(70);
  const [bytes, setBytes] = useState(2);
  const w = bp * 1e9 * bytes;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Parameters" value={bp} min={1} max={700} onChange={setBp} format={(v) => `${v} B`} />
        <Slider label="Bytes per weight" value={bytes} min={0.5} max={2} step={0.5} onChange={setBytes} format={(v) => (v === 2 ? "2 (FP16)" : v === 1 ? "1 (FP8)" : v === 0.5 ? "0.5 (4-bit)" : "1.5")} />
      </div>
      <div className="mt-2 text-center text-sm text-soft">Weights: <span className="font-mono text-ink">{fmt(w, "B")}</span></div>
      <div className="mt-3 overflow-x-auto rounded-xl border border-line text-sm">
        <table className="w-full text-left">
          <thead className="bg-sunken text-xs uppercase tracking-wider text-muted"><tr><th className="px-3 py-2">Chip</th><th className="px-3 py-2">Holds weights in</th><th className="px-3 py-2">Chips to hold model</th><th className="px-3 py-2">Memory sweeps / s</th></tr></thead>
          <tbody className="divide-y divide-line">
            {chips.map((c) => (
              <tr key={c.name}>
                <td className="px-3 py-2 text-ink">{c.name}</td><td className="px-3 py-2 text-soft">{c.where}</td>
                <td className="px-3 py-2 font-mono text-soft">{Math.ceil(w / c.cap).toLocaleString("en-US")}</td>
                <td className="px-3 py-2 font-mono text-soft">{fmt(c.bw / c.cap)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-center text-sm text-muted">Bandwidth ÷ capacity bounds how often the whole model can be read per second, so roughly tokens/s at batch 1 if memory were the only limit.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A GPU runs a model as a sequence of kernels, each reading and writing off-chip memory. <strong>Spatial</strong> accelerators
        take the opposite view: lay the computation out across the chip, let data flow directly from one operation to the next, and keep as much as
        possible in on-chip SRAM. Three companies build quite different machines on that premise.
      </p>

      <Figure caption="Schematic sketches, not floorplans.">
        <Tabs tabs={[
          { label: "SambaNova RDU", content: <Rdu /> },
          { label: "Cerebras WSE", content: <Wafer /> },
          { label: "Groq LPU", content: <Lpu /> },
        ]} />
      </Figure>

      <h2>SambaNova: reconfigurable dataflow</h2>
      <p>
        The Reconfigurable Dataflow Unit is a grid of compute tiles and memory tiles joined by a programmable network. The compiler maps a whole
        subgraph (say attention plus its neighbours) onto the grid as a pipeline, so intermediate tensors pass tile-to-tile and never visit DRAM.
        This is operator fusion taken to hardware level. Its recent SN40L adds a three-tier memory: a few hundred MiB of SRAM, tens of GiB of HBM, and
        about a TiB or more of DDR, aimed at serving many large models or experts from one node.
      </p>

      <h2>Cerebras: the whole wafer is one chip</h2>
      <p>
        Instead of cutting a silicon wafer into hundreds of dies, Cerebras keeps it whole. WSE-3 is roughly 46,000 mm² with about 900,000 cores and 44 GB of
        SRAM spread among them, giving on the order of 20 PB/s of memory bandwidth, thousands of times a GPU's HBM. Cores are connected by an on-wafer mesh, so
        communication between them stays on silicon. A model that does not fit is split across wafers, with layers pipelined or weights streamed in.
      </p>

      <h2>Groq: deterministic scheduling</h2>
      <p>
        The Groq LPU has no caches, no arbitration and no dynamic scheduling. Functional slices for memory, vector, matrix and switching work are laid out in
        columns and data streams across them. Because every operation's timing is known, the compiler schedules every cycle of the chip and, across multiple chips, of
        the network too. The result is very low and predictable latency. The cost is capacity: each chip has only about 230 MB of SRAM, so a large model spans hundreds of chips.
      </p>

      <h2>The memory trade, in numbers</h2>
      <Figure caption="Capacities and bandwidths are approximate public figures; treat as order of magnitude.">
        <Capacity />
      </Figure>
      <p>
        SRAM-centric designs are 10 to 1000 times faster per byte but hold far less per chip, so they trade chip count for speed. At batch 1, decode
        is bandwidth-bound and these designs shine; at large batch, a GPU's capacity and compute density win on throughput per dollar.
      </p>

      <DataTable
        head={["", "Compute style", "Main memory idea", "Strength", "Constraint"]}
        rows={[
          ["SambaNova", "Reconfigurable pipelines", "SRAM + HBM + DDR tiers", "Fusion, many models per node", "Mapping complexity"],
          ["Cerebras", "Mesh of small cores", "Huge on-wafer SRAM", "Bandwidth, low latency", "Wafer cost, cooling, fit"],
          ["Groq", "Statically scheduled slices", "SRAM only, no cache", "Deterministic latency", "Capacity per chip"],
        ]}
      />
      <Callout>
        These chips remove the memory wall by making memory local to compute. The price is capacity and flexibility, and every one of them depends on a
        compiler that finds a good mapping, which is the next lesson.
      </Callout>
      <Callout kind="warn" title="Treat claims carefully">
        Peak numbers are vendor figures. Real results depend on model size, precision, batch size and how many chips are used, and a sweep like
        <Tex>{"\\text{BW}/\\text{capacity}"}</Tex> ignores compute and interconnect limits.
      </Callout>
    </>
  );
}
