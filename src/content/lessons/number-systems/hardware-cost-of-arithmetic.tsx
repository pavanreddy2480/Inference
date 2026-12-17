"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, MatrixGrid, Tex, DataTable, palette, type Tone } from "@/components/kit";

const FORMATS = [
  { name: "INT4", n: 4 },
  { name: "FP8 E5M2", n: 3 },
  { name: "FP8 E4M3", n: 4 },
  { name: "INT8", n: 8 },
  { name: "BF16", n: 8 },
  { name: "FP16", n: 11 },
  { name: "FP32", n: 24 },
];

/** Partial-product array of an n×n multiplier, next to relative area of each format. */
function MultiplierArea() {
  const [sel, setSel] = useState(5);
  const f = FORMATS[sel];
  const cell = Math.floor(230 / f.n);
  const maxN2 = 24 * 24;
  return (
    <div>
      <Svg w={620} h={300} label="Partial product array for the selected multiplier width next to relative multiplier size of each format">
        <MatrixGrid x={20 + (230 - cell * f.n) / 2} y={44} rows={f.n} cols={f.n} cell={cell} hl={() => "clay"} label={`${f.name}: ${f.n}×${f.n} partial products`} />
        <Label x={135} y={44 + 230 + 22} size={12} tone="ink" bold>{f.n * f.n} AND gates, then summed</Label>
        {FORMATS.map((x, i) => {
          const y = 28 + i * 36, w = (x.n * x.n / maxN2) * 250;
          return (
            <g key={x.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Select ${x.name}`}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(i); } }}>
              <Label x={300} y={y + 17} anchor="start" size={12} tone="ink" bold={i === sel}>{x.name}</Label>
              <motion.rect x={385} y={y} height={24} rx={4} initial={false} animate={{ width: Math.max(w, 3) }} fill={palette.clay} fillOpacity={i === sel ? 0.6 : 0.25} stroke={palette.clay} />
              <Label x={391 + Math.max(w, 3)} y={y + 17} anchor="start" size={11}>{x.n * x.n}</Label>
            </g>
          );
        })}
        <Label x={500} y={286} size={11}>significand width² (relative multiplier size)</Label>
      </Svg>
    </div>
  );
}

const ENERGY: { name: string; pj: number; tone: Tone; label?: string }[] = [
  { name: "INT8 add", pj: 0.03, tone: "blue" },
  { name: "INT32 add", pj: 0.1, tone: "blue" },
  { name: "FP16 add", pj: 0.4, tone: "blue" },
  { name: "FP32 add", pj: 0.9, tone: "blue" },
  { name: "INT8 multiply", pj: 0.2, tone: "clay" },
  { name: "FP16 multiply", pj: 1.1, tone: "clay" },
  { name: "FP32 multiply", pj: 3.7, tone: "clay" },
  { name: "INT32 multiply", pj: 3.1, tone: "clay" },
  { name: "8 KB SRAM read (64 b)", pj: 10, tone: "ochre" },
  { name: "DRAM read (64 b)", pj: 1300, tone: "ochre", label: "≥ 1300" },
];

function EnergyChart() {
  const lo = Math.log10(0.02), hi = Math.log10(3000);
  const X = (v: number) => 170 + ((Math.log10(v) - lo) / (hi - lo)) * 330;
  return (
    <Svg w={620} h={ENERGY.length * 28 + 44} label="Energy per operation on a log scale: arithmetic versus memory access">
      {[0.1, 1, 10, 100, 1000].map((v) => (
        <g key={v}><line x1={X(v)} x2={X(v)} y1={4} y2={ENERGY.length * 28 + 6} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={ENERGY.length * 28 + 24} size={11}>{v}</Label></g>
      ))}
      <Label x={X(30)} y={ENERGY.length * 28 + 40} size={11}>picojoules (log scale)</Label>
      {ENERGY.map((r, i) => (
        <g key={r.name}>
          <Label x={160} y={i * 28 + 22} anchor="end" size={12} tone="ink">{r.name}</Label>
          <rect x={170} y={i * 28 + 8} width={X(r.pj) - 170} height={18} rx={3} fill={palette[r.tone]} fillOpacity={0.5} stroke={palette[r.tone]} />
          <Label x={X(r.pj) + 6} y={i * 28 + 22} anchor="start" size={11}>{r.label ?? r.pj}</Label>
        </g>
      ))}
    </Svg>
  );
}

/** Energy per MAC when the weight comes from DRAM and is reused `reuse` times. */
function MacEnergy() {
  const [bits, setBits] = useState(16);
  const [lg, setLg] = useState(0);
  const reuse = 2 ** lg;
  const compute = 1.5; // FP16 multiply + FP32-ish add, rough (pJ)
  const fetch = (1300 / 64) * bits; // pJ per weight from DRAM
  const mem = fetch / reuse;
  const total = compute + mem;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  const W = 520;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm text-soft">Weight stored as:
        {[16, 8, 4].map((b) => <button key={b} className={btn(bits === b)} onClick={() => setBits(b)}>{b}-bit</button>)}
      </div>
      <Slider label="MACs per weight fetched" value={lg} min={0} max={10} onChange={setLg} format={() => String(reuse)} />
      <Svg w={620} h={90} label="Energy per multiply-accumulate split into compute and memory fetch">
        <motion.rect x={20} y={24} height={34} initial={false} animate={{ width: (compute / total) * W }} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
        <motion.rect y={24} height={34} initial={false} animate={{ x: 20 + (compute / total) * W, width: (mem / total) * W }} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
        <Label x={20} y={16} anchor="start" size={12} tone="clay" bold>compute {compute} pJ</Label>
        <Label x={20 + W} y={16} anchor="end" size={12} tone="ochre" bold>weight fetch {mem < 1 ? mem.toFixed(2) : mem.toFixed(0)} pJ</Label>
        <Label x={20} y={80} anchor="start" size={12} tone="ink">total ≈ {total < 10 ? total.toFixed(1) : total.toFixed(0)} pJ per MAC · memory is {Math.round((mem / total) * 100)}% of it</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Number formats are not only a storage choice. They decide what circuits sit under the matrix engine, and therefore how many multiply-accumulates fit on a die and how much energy each one costs.
        This is the hardware reason low-precision formats are fast.
      </p>

      <h2>A multiplier is a grid of partial products</h2>
      <p>
        Multiplying two <Tex>{"n"}</Tex>-bit integers by hand produces <Tex>{"n"}</Tex> shifted rows of <Tex>{"n"}</Tex> bits, which are then added. In silicon that is an <Tex>{"n\\times n"}</Tex> array of AND gates plus a tree of adders,
        so multiplier area and energy grow roughly as <Tex>{"n^2"}</Tex>, while an adder grows only as <Tex>{"n"}</Tex>.
      </p>
      <p>
        A floating-point multiplier multiplies the <em>significands</em> (mantissa plus the hidden 1) and merely adds the exponents. So the size that matters is the significand width:
        24 for FP32, 11 for FP16, 8 for BF16, 4 for FP8 E4M3. This is why BF16, despite the same 16 bits as FP16, has a much smaller multiplier.
      </p>
      <Figure caption="Click a format. FP32's multiplier array is roughly 36× the size of an FP8 E4M3 one.">
        <MultiplierArea />
      </Figure>
      <p>
        Floating-point <em>adders</em> are costlier than integer adders for a different reason: operands must be aligned by their exponents, added, then renormalised and rounded. That is why an FP16 add costs several times an INT8 add in the chart below.
      </p>

      <h2>Energy per operation</h2>
      <Figure caption="Approximate energy per operation from Horowitz's 2014 survey at 45 nm. Absolute numbers are far lower in modern processes; the ratios are the point.">
        <EnergyChart />
      </Figure>
      <p>Three things stand out:</p>
      <ul>
        <li>Narrower is much cheaper: an INT8 multiply costs a fraction of an FP32 multiply.</li>
        <li>Adds are cheaper than multiplies, and integer cheaper than float at the same width.</li>
        <li>Going off-chip dwarfs everything. Fetching one 64-bit word from DRAM costs hundreds of times more than a multiply.</li>
      </ul>

      <Callout>
        Arithmetic is cheap; moving data is expensive. A lower-precision format helps twice: smaller multipliers, <em>and</em> fewer bytes to move per value.
      </Callout>

      <h2>Reuse decides who wins</h2>
      <p>
        Combine the two effects for one multiply-accumulate (MAC) whose weight comes from DRAM. With no reuse, memory dominates by two orders of magnitude, so shrinking the stored weight (16 → 4 bits)
        helps far more than any multiplier trick. With heavy reuse, as in a batched GEMM, compute dominates and cheaper arithmetic wins.
      </p>
      <Figure caption="Rough model: FP16 MAC ≈ 1.5 pJ, DRAM ≈ 1300 pJ per 64 bits. Slide reuse from decode-like (1) to GEMM-like (1000).">
        <MacEnergy />
      </Figure>
      <p>This is the roofline, expressed in joules instead of seconds.</p>

      <h2>What it buys on real chips</h2>
      <DataTable
        head={["Precision (tensor cores)", "Approx. dense peak, H100 SXM", "Relative"]}
        rows={[
          ["FP32 (non-tensor)", "~67 TFLOP/s", "—"],
          ["TF32", "~495 TFLOP/s", "—"],
          ["FP16 / BF16", "~990 TFLOP/s", "1×"],
          ["FP8 / INT8", "~1980 TFLOP/s (TOPS)", "2×"],
        ]}
      />
      <p>
        Halving the operand width roughly doubles matrix throughput on the same silicon, even though a multiplier shrinks by about 4×: the engine also needs registers, wiring and accumulators that scale linearly,
        and the die is not spent on multipliers alone.
      </p>
      <Callout kind="warn" title="Accumulators stay wide">
        Low-precision multiplies feed accumulators that are much wider (FP32 or INT32). A narrow accumulator would lose small contributions, as in the 2048 + 1 example earlier.
        So the product of two FP8 numbers is cheap, but the unit is not an all-FP8 datapath, and the scale factors must still be applied.
      </Callout>
      <p>
        That closes the number-systems lesson: formats trade range, precision, bytes and silicon, and the next lessons use those trade-offs to speed up real transformer inference.
      </p>
    </>
  );
}
