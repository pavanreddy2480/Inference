"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Arrow, Tex, DataTable, palette, type Tone } from "@/components/kit";

type Part = { id: string; label: string; tone: Tone; x: number; y: number; w: number; h: number; text: string };
const parts: Part[] = [
  { id: "hbm", label: "HBM", tone: "line", x: 20, y: 20, w: 120, h: 190, text: "Off-chip high-bandwidth memory holding weights, activations and KV caches. Modern TPUs have tens of GiB per chip at roughly 1 to 7 TB/s depending on generation; TPU v1 used DDR3 and was starved by it." },
  { id: "vmem", label: "On-chip SRAM", tone: "ochre", x: 180, y: 20, w: 160, h: 190, text: "A large software-managed scratchpad (the Unified Buffer in v1: 24 MiB). There is no cache: the compiler decides what is staged where and schedules DMA to overlap with compute. Predictable timing is the payoff." },
  { id: "mxu", label: "Matrix unit (MXU)", tone: "clay", x: 380, y: 20, w: 200, h: 84, text: "A systolic array of multiply-accumulate cells: 256×256 INT8 in TPU v1, 128×128 (BF16) in later generations, with several MXUs per core. This is where nearly all the FLOPs happen." },
  { id: "vpu", label: "Vector + scalar units", tone: "sage", x: 380, y: 126, w: 200, h: 84, text: "Programmable SIMD vector unit for activations, softmax, normalisation, residual adds, and a scalar unit that runs control flow and issues instructions. They are far smaller than the MXU, so non-matmul work can bottleneck." },
];

function Block() {
  const [sel, setSel] = useState("mxu");
  const p = parts.find((x) => x.id === sel)!;
  return (
    <div>
      <Svg w={600} h={250} label="TPU core block diagram: HBM, on-chip SRAM, matrix unit, and vector/scalar units; click a block">
        <Arrow x1={140} y1={115} x2={180} y2={115} />
        <Arrow x1={340} y1={62} x2={380} y2={62} />
        <Arrow x1={340} y1={168} x2={380} y2={168} />
        <Arrow x1={480} y1={104} x2={480} y2={126} />
        {parts.map((b) => (
          <g key={b.id} onClick={() => setSel(b.id)} style={{ cursor: "pointer" }}>
            <motion.rect x={b.x} y={b.y} width={b.w} height={b.h} rx={12} fill={palette[b.tone]} animate={{ fillOpacity: sel === b.id ? 0.3 : 0.1 }} stroke={palette[b.tone]} strokeWidth={sel === b.id ? 2.5 : 1.3} />
            <Label x={b.x + b.w / 2} y={b.y + b.h / 2 + 4} size={13} tone="ink" bold>{b.label}</Label>
          </g>
        ))}
        <Label x={300} y={240} size={11}>Schematic of one core. Click a block. Host CPU sends programs and data over PCIe or the network.</Label>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-soft"><span className="font-semibold text-ink">{p.label}. </span>{p.text}</div>
    </div>
  );
}

function PeakCalc() {
  const [n, setN] = useState(256);
  const [mhz, setMhz] = useState(700);
  const [m, setM] = useState(300);
  const peak = 2 * n * n * mhz * 1e6; // ops/s
  const padded = Math.ceil(m / n) * n;
  const eff = m / padded;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Array side N" value={n} min={64} max={512} step={64} onChange={setN} format={(v) => `${v}×${v}`} />
        <Slider label="Clock" value={mhz} min={500} max={1800} step={50} onChange={setMhz} format={(v) => `${v} MHz`} />
        <Slider label="Matrix dimension" value={m} min={8} max={1024} onChange={setM} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["MACs", (n * n).toLocaleString("en-US")], ["Peak", `${(peak / 1e12).toFixed(1)} TOPS`], ["Tile efficiency", `${(eff * 100).toFixed(0)}%`]].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{a}</div><div className="font-mono text-sm text-ink">{b}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-soft">A dimension of {m} is padded to {padded}, wasting {((1 - eff) * 100).toFixed(0)}% of the array in that direction.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Google's Tensor Processing Unit (TPU) is the best-known systolic design. It began in 2015 as a chip for neural-network
        <em> inference</em>, and the same ideas, much enlarged, run Gemini training and serving today. The architecture is
        a small number of big, simple units arranged so data moves as little as possible.
      </p>

      <h2>The pieces</h2>
      <Figure caption="Blocks are common to all generations; sizes differ.">
        <Block />
      </Figure>
      <p>
        There is no cache hierarchy, no out-of-order execution, no speculation. Spending that silicon on multipliers is the
        point: in the first TPU, a 256×256 array of 8-bit MACs took up about a quarter of the die, and the control logic only a
        few percent.
      </p>

      <h2>Weight-stationary matrix unit</h2>
      <p>
        The MXU is a <strong>weight-stationary</strong> systolic array. Weights for one tile are loaded into the cells (through a
        weight FIFO or double-buffered weight registers, so the next tile loads while the current one runs). Activations then stream in
        from the left, one row per cycle, partial sums flow down, and results come out of the bottom into accumulators. For a layer
        <Tex>{"Y = XW"}</Tex>, the weight tile is reused by every row of <Tex>{"X"}</Tex> that streams through it, which is why batch size or token count matters so much.
      </p>
      <Figure caption="Peak is 2 × MACs × clock (one multiply and one add each). Defaults reproduce TPU v1: 65,536 MACs at 700 MHz gives about 92 TOPS INT8.">
        <PeakCalc />
      </Figure>

      <h2>Consequences you can reason about</h2>
      <ul>
        <li><strong>Shapes matter.</strong> Dimensions that are not multiples of the array side (128 or 256) are padded, so odd head sizes or tiny batches waste cells.</li>
        <li><strong>Decode is bandwidth-bound.</strong> One token in flight means each loaded weight tile is used for a single row. HBM bandwidth, not MXU peak, sets the speed (the roofline view from earlier chapters).</li>
        <li><strong>Non-matmul ops are the tail.</strong> Softmax, layer norm and activations run on the much smaller vector unit, so fusing them with the matmul output matters.</li>
        <li><strong>Compiler is part of the hardware.</strong> With scratchpads and static schedules, XLA decides tiling, data placement and overlap.</li>
      </ul>

      <h2>Scaling out</h2>
      <p>
        One chip is not enough for large models, so TPUs are wired into <strong>pods</strong> by a dedicated inter-chip interconnect (ICI) in
        a 2D or 3D torus, with optical circuit switches in recent generations. Collectives such as all-reduce run over this fabric
        rather than a general network, which makes tensor and expert parallelism across hundreds or thousands of chips practical.
      </p>

      <DataTable
        head={["Generation", "Matrix unit", "Memory", "Notes"]}
        rows={[
          ["TPU v1 (2015)", "1 × 256×256 INT8", "8 GiB DDR3 + 24 MiB buffer", "Inference only; about 92 TOPS"],
          ["TPU v2/v3", "128×128 BF16 MXUs", "HBM", "Added training, bfloat16, pods"],
          ["TPU v4 onwards", "Multiple MXUs per core", "HBM, larger on-chip memory", "Optical interconnect; inference-focused variants later"],
        ]}
      />
      <Callout kind="warn">Figures are approximate and vary by variant; check the vendor's current documentation for a specific chip.</Callout>
      <p>
        Weight-stationary is one of several possible dataflows. The next lesson compares them and shows what each trades away.
      </p>
    </>
  );
}
