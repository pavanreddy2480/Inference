"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, DataTable, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* =============================================================================
 * Figure 1: energy of one FP16 multiply-accumulate vs the energy of fetching its weight.
 * Horowitz, ISSCC 2014, 45 nm: FP16 mult 1.1 pJ + FP16 add 0.4 pJ = 1.5 pJ per MAC.
 * 64-bit reads: 8 KB SRAM 10 pJ, 1 MB SRAM 100 pJ, DRAM 1.3–2.6 nJ (we use 2 nJ).
 * One 64-bit read carries four FP16 weights.
 * ========================================================================== */
const MAC_PJ = 1.5;
const SOURCES = [
  { id: "dram", label: "Off-chip DRAM", perWeight: 2000 / 4 },
  { id: "sram1m", label: "1 MB on-chip SRAM", perWeight: 100 / 4 },
  { id: "sram8k", label: "8 KB SRAM next to the ALU", perWeight: 10 / 4 },
] as const;

function EnergySplit() {
  const [src, setSrc] = useState<(typeof SOURCES)[number]["id"]>("dram");
  const [logReuse, setLogReuse] = useState(0);
  const reuse = 2 ** logReuse;
  const s = SOURCES.find((x) => x.id === src)!;
  const move = s.perWeight / reuse;
  const total = MAC_PJ + move;
  const W = 640, L = 30, BW = 580;
  const cw = Math.max(3, (MAC_PJ / total) * BW);
  const pct = ((move / total) * 100).toFixed(move / total > 0.99 ? 1 : 0);
  return (
    <div>
      <Choice label="Weight comes from" value={src} onChange={setSrc}
        options={SOURCES.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={W} h={130} label="One bar for the energy of a multiply-accumulate: the compute part and the part spent fetching the weight">
        <Label x={L} y={28} anchor="start" size={12} tone="ink" bold>Energy of one FP16 multiply-accumulate, including fetching its weight</Label>
        <rect x={L} y={42} width={BW} height={34} rx={6} fill={palette.sunken} />
        <motion.rect x={L} y={42} height={34} rx={6} fill={palette.sage} fillOpacity={0.7} initial={false} animate={{ width: cw }} transition={{ duration: 0.5 }} />
        <motion.rect y={42} height={34} rx={6} fill={palette.ochre} fillOpacity={0.6} initial={false}
          animate={{ x: L + cw, width: BW - cw }} transition={{ duration: 0.5 }} />
        <rect x={L} y={96} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.7} />
        <Label x={L + 18} y={106} anchor="start" size={12}>multiply + add: {MAC_PJ} pJ</Label>
        <rect x={L + 220} y={96} width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.6} />
        <Label x={L + 238} y={106} anchor="start" size={12}>fetching the weight: {move < 10 ? move.toFixed(2) : move.toFixed(0)} pJ</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Uses per fetched weight" value={logReuse} min={0} max={10} onChange={setLogReuse} format={() => `${reuse}`} />
      </div>
      <Stats items={[["Total per MAC", `${total < 10 ? total.toFixed(2) : total.toFixed(0)} pJ`], ["Spent moving data", `${pct}%`], ["Movement ÷ math", `${(move / MAC_PJ).toFixed(move / MAC_PJ < 10 ? 1 : 0)}×`]]} />
    </div>
  );
}

/* =============================================================================
 * Figure 2: inside a DRAM chip. A row of 8,192 bits opens at once, only 64 bits leave per burst.
 * (DDR4 x8 chip: 1 KB page, 16 banks, 8 data pins, burst length 8.)
 * ========================================================================== */
function DramInside() {
  const banks = Array.from({ length: 4 });
  return (
    <Svg w={660} h={330} label="Inside a DRAM chip: banks of cells, a full row copied into the sense amplifiers, and a narrow set of data pins">
      <rect x={10} y={10} width={480} height={310} rx={12} fill={palette.blue} fillOpacity={0.05} stroke={palette.line} strokeDasharray="4 4" />
      <Label x={22} y={30} anchor="start" size={12} tone="ink" bold>One DRAM chip (4 of its 16 banks drawn)</Label>
      {banks.map((_, b) => {
        const x = 26 + b * 116;
        return (
          <g key={b}>
            {Array.from({ length: 9 }).flatMap((_, r) => Array.from({ length: 10 }).map((_, c) => (
              <rect key={`${r}-${c}`} x={x + c * 10} y={46 + r * 13} width={8} height={10} rx={1.5}
                fill={r === 4 && b === 1 ? palette.ochre : palette.blue} fillOpacity={r === 4 && b === 1 ? 0.7 : 0.18} />
            )))}
            <rect x={x - 3} y={168} width={104} height={20} rx={4} fill={b === 1 ? palette.ochre : palette.sunken} fillOpacity={b === 1 ? 0.35 : 1} stroke={palette.line} />
            <Label x={x + 49} y={182} size={11} tone={b === 1 ? "ink" : "muted"}>sense amps</Label>
            <Label x={x + 49} y={204} size={11}>bank {b}</Label>
          </g>
        );
      })}
      <Label x={190} y={232} size={12} tone="ochre" bold>opened row: 8,192 bits land in the sense amplifiers</Label>
      {/* funnel to pins */}
      <path d="M 142 192 L 220 262 L 260 262 L 248 192 Z" fill={palette.ochre} fillOpacity={0.12} />
      <rect x={200} y={262} width={80} height={22} rx={4} fill={palette.card} stroke={palette.clay} />
      <Label x={240} y={277} size={11} tone="ink">column select</Label>
      <line x1={240} y1={284} x2={240} y2={300} stroke={palette.clay} strokeWidth={2} />
      {Array.from({ length: 8 }).map((_, i) => (
        <line key={i} x1={212 + i * 8} x2={212 + i * 8} y1={300} y2={318} stroke={palette.clay} strokeWidth={2} />
      ))}
      <Label x={300} y={312} anchor="start" size={11} tone="clay">8 data pins</Label>
      {/* right column numbers */}
      <Label x={510} y={64} anchor="start" size={12} tone="ink" bold>Bits per row opened</Label>
      <Label x={510} y={84} anchor="start" size={20} tone="ochre" bold>8,192</Label>
      <Label x={510} y={124} anchor="start" size={12} tone="ink" bold>Bits leaving per burst</Label>
      <Label x={510} y={144} anchor="start" size={20} tone="clay" bold>64</Label>
      <Label x={510} y={162} anchor="start" size={11}>(8 pins × 8 beats)</Label>
      <Label x={510} y={204} anchor="start" size={12} tone="ink" bold>Banks that can work</Label>
      <Label x={510} y={220} anchor="start" size={12} tone="ink" bold>at the same time</Label>
      <Label x={510} y={240} anchor="start" size={20} tone="blue" bold>16</Label>
      <Label x={510} y={278} anchor="start" size={11}>The array side is wide;</Label>
      <Label x={510} y={294} anchor="start" size={11}>the pin side is a straw.</Label>
    </Svg>
  );
}

/* =============================================================================
 * Figure 3: conventional vs PIM data path for a matrix–vector product.
 * ========================================================================== */
const PIM_STEPS = [
  { title: "Today: every weight crosses the bus", text: <>For a matrix–vector product the processor asks for every weight. Each one leaves its bank, squeezes through the pins, travels centimetres (or millimetres, for HBM) to the GPU, is used <strong>once</strong>, and is thrown away.</> },
  { title: "PIM, step 1: send the small vector in", text: <>The input vector is tiny (4,096 numbers for one Llama 3 8B layer, about 8 KB). The host broadcasts it to the processing units sitting beside the banks.</> },
  { title: "PIM, step 2: multiply where the weights live", text: <>Each bank opens weight rows and its own unit multiplies them by the vector, at the bank&apos;s wide internal bandwidth. All banks do this at the same time, and the weights never touch the pins.</> },
  { title: "PIM, step 3: only results leave", text: <>Each unit sends back a handful of partial sums. Gigabytes of weights stayed put; kilobytes moved.</> },
];

function PimSteps() {
  return (
    <Stepper steps={PIM_STEPS} render={(s) => (
      <Svg w={640} h={240} label="Data path for a matrix-vector product, conventional versus processing-in-memory">
        <rect x={16} y={16} width={300} height={208} rx={12} fill={palette.blue} fillOpacity={0.06} stroke={palette.blue} strokeWidth={1.2} />
        <Label x={166} y={38} size={12} tone="ink" bold>DRAM device</Label>
        {[0, 1, 2].map((b) => (
          <g key={b}>
            <Box x={32 + b * 94} y={52} w={82} h={70} tone="blue" label={`bank ${b}`} sub="weights" size={12} />
            <Box x={32 + b * 94} y={150} w={82} h={36} tone="clay" fill label="MAC unit" size={11} active={s >= 1} />
            <Arrow x1={73 + b * 94} y1={123} x2={73 + b * 94} y2={148} tone="clay" active={s === 2} />
          </g>
        ))}
        <Label x={166} y={210} size={11}>{s === 0 ? "MAC units unused (or absent)" : "one small unit per bank (or bank pair)"}</Label>
        <Box x={470} y={70} w={150} h={100} tone="sage" fill label="Host GPU / CPU" size={13} />
        {/* conventional: thick weight flow */}
        <motion.g animate={{ opacity: s === 0 ? 1 : 0.12 }}>
          <line x1={316} y1={92} x2={466} y2={92} stroke={palette.ochre} strokeWidth={10} strokeOpacity={0.55} />
          <Label x={392} y={80} size={12} tone="ochre" bold>all weights (GB)</Label>
        </motion.g>
        <motion.g animate={{ opacity: s === 1 ? 1 : 0.12 }}>
          <Arrow x1={468} y1={128} x2={320} y2={128} tone="blue" />
          <Label x={392} y={122} size={11} tone="blue">vector (KB)</Label>
        </motion.g>
        <motion.g animate={{ opacity: s === 3 ? 1 : 0.12 }}>
          <Arrow x1={320} y1={160} x2={468} y2={160} tone="clay" />
          <Label x={392} y={178} size={11} tone="clay">results (KB)</Label>
        </motion.g>
      </Svg>
    )} />
  );
}

/* =============================================================================
 * Figure 4: triple-row activation (Ambit). Three cells share a bitline; the bitline
 * settles towards the majority, and the sense amplifier snaps it to 0 or 1.
 * ========================================================================== */
function TripleRow() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(0);
  const [c, setC] = useState(0);
  const sum = a + b + c;
  const maj = sum >= 2 ? 1 : 0;
  // bitline starts at VDD/2 (y=150). Each charged cell pulls up, each empty cell pulls down.
  const dev = (sum - 1.5) * 22;
  const bit = (v: number, set: (x: number) => void, name: string, sub: string) => (
    <button onClick={() => set(1 - v)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">
      {name} = <strong className="text-ink">{v}</strong> <span className="text-xs text-muted">{sub}</span>
    </button>
  );
  const cells = [["A", a], ["B", b], ["C", c]] as const;
  return (
    <div>
      <div className="flex flex-wrap gap-2 font-sans">
        {bit(a, setA, "A", "data")}
        {bit(b, setB, "B", "data")}
        {bit(c, setC, "C", "control row")}
      </div>
      <Svg w={640} h={250} label="Three DRAM cells on one bitline are opened together; the bitline moves towards the majority value">
        <line x1={120} y1={30} x2={120} y2={220} stroke={palette.ink} strokeWidth={2.5} />
        <Label x={120} y={20} size={12} tone="ink" bold>bitline</Label>
        {cells.map(([n, v], i) => {
          const y = 56 + i * 52;
          return (
            <g key={n}>
              <line x1={120} y1={y} x2={150} y2={y} stroke={palette.ink} strokeWidth={1.5} />
              <rect x={150} y={y - 16} width={34} height={32} rx={5} fill={v ? palette.blue : palette.card} fillOpacity={v ? 0.5 : 1} stroke={palette.blue} strokeWidth={1.3} />
              <Label x={167} y={y + 5} size={13} tone="ink" bold>{v}</Label>
              <Label x={196} y={y + 5} anchor="start" size={12} tone="ink">row {n}</Label>
              <Label x={250} y={y + 5} anchor="start" size={11}>{v ? "charged: pushes bitline up" : "empty: pulls bitline down"}</Label>
            </g>
          );
        })}
        {/* bitline voltage gauge */}
        <rect x={470} y={40} width={30} height={160} rx={6} fill={palette.sunken} stroke={palette.line} />
        <line x1={462} y1={120} x2={508} y2={120} stroke={palette.muted} strokeDasharray="3 3" />
        <Label x={516} y={124} anchor="start" size={11}>VDD/2 (start)</Label>
        <motion.rect x={474} width={22} rx={4} fill={palette.ochre} fillOpacity={0.7} initial={false}
          animate={{ y: dev >= 0 ? 120 - dev : 120, height: Math.abs(dev) }} transition={{ duration: 0.4 }} />
        <Label x={485} y={30} size={11}>bitline voltage</Label>
        <Label x={516} y={60} anchor="start" size={11}>towards 1</Label>
        <Label x={516} y={196} anchor="start" size={11}>towards 0</Label>
        <rect x={60} y={222} width={120} height={24} rx={5} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} />
        <Label x={120} y={238} size={11} tone="ink">sense amp → {maj}</Label>
      </Svg>
      <Stats items={[["Charged cells", `${sum} of 3`], ["Result (majority)", `${maj}`], ["With C = " + c + ", this is", c === 0 ? `A AND B = ${a & b}` : `A OR B = ${a | b}`]]} />
    </div>
  );
}

/* =============================================================================
 * Figure 5: the ladder from "near" to "in" memory.
 * ========================================================================== */
function Ladder() {
  const rungs: { y: number; t: string; s: string; ex: string; tone: Tone }[] = [
    { y: 26, t: "Processor beside memory", s: "today's GPU + HBM: data crosses an interface", ex: "H100, MI300X", tone: "sage" },
    { y: 90, t: "Logic die under the stack", s: "compute in the base die of a memory stack", ex: "research; custom HBM4 base dies", tone: "teal" },
    { y: 154, t: "Unit beside each bank", s: "small ALUs at the bank edge, inside the memory die", ex: "HBM-PIM, GDDR6-AiM, UPMEM", tone: "clay" },
    { y: 218, t: "The cells compute", s: "open several rows at once; the bitline does logic", ex: "RowClone, Ambit (research)", tone: "plum" },
  ];
  return (
    <Svg w={660} h={290} label="Four levels of moving compute towards memory, from a separate processor down to the memory cells themselves">
      {rungs.map((r) => (
        <g key={r.t}>
          <rect x={70} y={r.y} width={360} height={52} rx={10} fill={palette[r.tone]} fillOpacity={0.12} stroke={palette[r.tone]} strokeWidth={1.4} />
          <Label x={86} y={r.y + 22} anchor="start" size={13} tone="ink" bold>{r.t}</Label>
          <Label x={86} y={r.y + 41} anchor="start" size={11}>{r.s}</Label>
          <Label x={442} y={r.y + 31} anchor="start" size={11} tone={r.tone}>{r.ex}</Label>
        </g>
      ))}
      <line x1={40} y1={30} x2={40} y2={262} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />
      <text transform="translate(26 146) rotate(-90)" textAnchor="middle" fontSize={11} fill={palette.muted}>less data movement</text>
      <Label x={280} y={284} size={11}>going down: weights travel less, but the compute gets weaker and harder to program</Label>
    </Svg>
  );
}

/* =============================================================================
 * Figure 6: when does PIM win? Llama 3 8B decode step (16 GB of FP16 weights),
 * H100-like host vs an imagined H100 whose 5 stacks are PIM stacks.
 * PIM assumptions (illustrative): 4× internal bandwidth, 1.2 TFLOP/s per stack (HBM-PIM paper).
 * ========================================================================== */
function WhenPimWins() {
  const [logB, setLogB] = useState(0);
  const [pimT, setPimT] = useState(1.2);
  const B = 2 ** logB;
  const bytes = 16e9, flops = 16e9 * B;
  const gpuC = flops / 989e12, gpuM = bytes / 3.35e12;
  const gpu = Math.max(gpuC, gpuM);
  const pimC = flops / (5 * pimT * 1e12), pimM = bytes / (4 * 3.35e12);
  const pim = Math.max(pimC, pimM);
  const maxT = Math.max(gpu, pim);
  const ms = (t: number) => `${(t * 1e3).toFixed(t * 1e3 < 10 ? 2 : 1)} ms`;
  const L = 150, BW = 440;
  const bar = (y: number, name: string, t: number, tone: Tone, why: string) => (
    <g>
      <Label x={L - 10} y={y + 20} anchor="end" size={12} tone="ink" bold>{name}</Label>
      <rect x={L} y={y} width={BW} height={30} rx={6} fill={palette.sunken} />
      <motion.rect x={L} y={y} height={30} rx={6} fill={palette[tone]} fillOpacity={0.6} initial={false}
        animate={{ width: Math.max(3, (t / maxT) * BW) }} transition={{ duration: 0.5 }} />
      <Label x={L + 8} y={y + 48} anchor="start" size={11}>{ms(t)} · limited by {why}</Label>
    </g>
  );
  const winner = pim < gpu ? "PIM" : "GPU";
  return (
    <div>
      <Svg w={640} h={160} label="Time per decode step on a GPU versus PIM memory as batch size changes">
        {bar(16, "GPU reads HBM", gpu, "sage", gpuM >= gpuC ? "bandwidth (3.35 TB/s)" : "compute (989 TFLOP/s)")}
        {bar(90, "PIM in the stacks", pim, "clay", pimM >= pimC ? "internal bandwidth" : `PIM compute (${(5 * pimT).toFixed(0)} TFLOP/s)`)}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Batch size" value={logB} min={0} max={7} onChange={setLogB} format={() => `${B}`} />
        <Slider label="PIM compute per stack" value={pimT} min={1.2} max={60} step={0.2} onChange={setPimT} format={(v) => `${v.toFixed(1)} TFLOP/s`} />
      </div>
      <Stats items={[["Intensity", `${B} FLOP/B`], ["GPU", ms(gpu)], ["PIM", ms(pim)], ["Faster", `${winner} by ${(Math.max(gpu, pim) / Math.min(gpu, pim)).toFixed(1)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">
        Illustrative model: one Llama 3 8B decode step (16 GB of FP16 weights, 2 FLOPs per weight per sequence).
        The PIM side imagines an H100 whose five stacks are PIM stacks with 4× the internal bandwidth and Samsung HBM-PIM&apos;s 1.2 TFLOP/s per stack.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter followed the electricity and found that, at batch 1, almost all of a token&apos;s energy goes into moving weights. Time tells the same
        story. To write one word, Llama 3 8B reads all 16 GB of its weights out of memory, and each weight does a single multiply and
        a single add before it is forgotten. On an H100 the reading takes about 4.8 ms; the arithmetic, done at full speed, would
        take about 0.016 ms. The multipliers spend more than 99% of the step waiting. This gap between how fast and cheaply a chip can compute and how fast and cheaply it can be fed is called
        the <strong>memory wall</strong>.
      </p>
      <p>
        This lesson is about a radical answer to it: stop carrying the data to the arithmetic, and put the arithmetic where the data
        already lives. In this chapter you will see where the energy really goes, find the huge bandwidth hiding inside every DRAM chip,
        meet the real processing-in-memory products that try to use it, and learn the simple test that tells you when they can help
        and when they cannot.
      </p>

      <h2>The trip costs more than the math</h2>
      <p>
        Remember the energy table from <em>Hardware cost of multipliers and MACs</em>. On that 45 nm chip a 16-bit multiply-add costs about 1.5 pJ. Reading
        64 bits from off-chip DRAM costs about 2,000 pJ. Those 64 bits hold four FP16 weights, so each weight costs about 500 pJ to fetch.
      </p>
      <Tex block>{"\\frac{\\text{fetch}}{\\text{math}} \\approx \\frac{500\\ \\text{pJ}}{1.5\\ \\text{pJ}} \\approx 330"}</Tex>
      <p>
        Fetching a weight from DRAM costs over three hundred times more than using it. Modern chips at 4 nm are cheaper on both sides,
        but the ratio has stayed roughly the same, because wires do not shrink as gracefully as transistors. The only way the fetch
        stops dominating is if each fetched weight is used many times: then its 500 pJ is shared among many MACs.
      </p>
      <Figure title="The trip uses nearly all the energy" caption="Start at DRAM with 1 use per weight: almost all the energy is the trip. Drag the reuse up and watch the ochre part shrink. Then switch to a small SRAM: closeness does what reuse does.">
        <EnergySplit />
      </Figure>
      <p>
        At batch size 1, decode is the left end of this slider: every weight is used exactly once per token. That is why
        <em> Why decode is memory-bound</em> found decode sitting far to the left of the roofline&apos;s ridge.
      </p>

      <h2>A wall that keeps getting taller</h2>
      <p>
        The phrase &quot;memory wall&quot; comes from a 1995 paper by Wulf and McKee, who noticed that processor speed was growing much
        faster than memory speed. Thirty years later the same thing is happening in AI chips. Compare two NVIDIA generations from
        <em> The roofline model</em>:
      </p>
      <DataTable
        head={["Chip", "Dense BF16 compute", "Memory bandwidth", "Ridge (FLOP per byte)"]}
        rows={[
          ["A100 SXM (2020)", "312 TFLOP/s", "2.04 TB/s", "≈ 153"],
          ["B200 (2024)", "≈ 2,250 TFLOP/s", "≈ 8 TB/s", "≈ 281"],
          ["Growth", "≈ 7.2×", "≈ 3.9×", "the ridge moves right"],
        ]}
      />
      <p>
        Compute grew about seven times, bandwidth about four. Every generation, a kernel needs <em>more</em> reuse per byte just to keep
        the arithmetic busy, and a batch-1 decode step falls further behind.
      </p>
      <Picture>
        <p>
          Picture a huge, fast kitchen (the compute) at the end of a long, narrow corridor from the pantry (the memory). Every year the
          kitchen gets more chefs, but the corridor only gets a little wider. Most of the time, the chefs stand waiting for ingredients.
        </p>
      </Picture>
      <p>There are only three ways to deal with a corridor like that:</p>
      <ul>
        <li><strong>Use each ingredient more times.</strong> Batching, tiling and FlashAttention all raise reuse. You met these in Parts B to E.</li>
        <li><strong>Make the corridor shorter and wider.</strong> HBM stacks next to the GPU, large on-chip SRAM, wafer-scale chips. You met these in Parts F and G.</li>
        <li><strong>Cook in the pantry.</strong> Put small amounts of compute inside the memory itself, so the ingredients barely move. That is this lesson.</li>
      </ul>
      <Analogy>
        <p>
          Instead of carrying every vegetable down the corridor to the chefs, you give each pantry shelf a small cutting board and a junior
          cook. The junior cooks are slow and can only chop, but there are many of them, they never walk anywhere, and only the chopped
          results travel down the corridor. The analogy breaks in one place: a real pantry shelf has room for a cutting board. A memory
          chip mostly does not, as you will see.
        </p>
      </Analogy>

      <h2>The bandwidth hidden inside a DRAM chip</h2>
      <p>
        Why would computing inside memory be faster? Because a DRAM chip already moves far more data internally than it can send out.
        Remember that DRAM stores each bit as charge on a tiny capacitor, and the
        cells are arranged in large grids called <strong>banks</strong>. To read anything, the chip <strong>opens a row</strong>: it connects a whole row of
        capacitors to the <strong>sense amplifiers</strong>, small circuits at the bottom of the bank that detect each cell&apos;s tiny charge and
        hold it as a clean 0 or 1.
      </p>
      <Picture3D scene="dram" title="Each bit is a tiny cup of charge" caption="A tiny corner of a memory chip: 20 cells out of billions. One row is open. Tap 4, 5 and 6 to follow its bits out." />
      <p>
        In a typical DDR4 chip, one row is 1 KB, or 8,192 bits, all copied into the sense amplifiers at once. But the chip has only 8 data
        pins, and a read sends 8 beats down them: 64 bits. So the chip opens 8,192 bits to hand you 64. And it has 16 banks that could each be
        doing this in parallel.
      </p>
      <Figure title="8,192 bits open, 64 bits leave" caption="Notice the shape: the opened row (ochre) is 8,192 bits wide, while only 64 bits squeeze out through the pins per burst. Processing-in-memory tries to use the wide side.">
        <DramInside />
      </Figure>
      <p>
        The same is true of HBM. Each stack has many banks per die and many dies per stack, and the total bandwidth between the banks and
        their sense amplifiers is several times what the stack&apos;s 1,024 data wires can carry. Samsung, for example, reports that putting
        compute next to the banks in its HBM-PIM gives about 4× the processing bandwidth of reading the same data from outside.
      </p>

      <h2>The idea: put small calculators next to the banks</h2>
      <p>
        <strong>Processing-in-memory (PIM)</strong> means placing small arithmetic units inside the memory chip, at the edge of each bank (or pair
        of banks), right after the sense amplifiers. For a matrix–vector product the work then flips around: instead of the big matrix travelling
        to the processor, the small vector travels to the matrix.
      </p>
      <Figure title="Send the short vector, not the big matrix" caption="Step through. In step 1 the thick ochre band is the whole weight matrix leaving the chip. In the PIM steps only the thin vector goes in and thin results come out.">
        <PimSteps />
      </Figure>

      <h3>Real chips</h3>
      <p>
        This is not only an idea. Three memory products have put compute next to DRAM banks:
      </p>
      <DataTable
        head={["Product", "What sits next to the banks", "Published numbers"]}
        rows={[
          ["Samsung HBM-PIM (Aquabolt-XL, ISSCC 2021)", "A programmable unit among the banks: 16-wide FP16 SIMD at 300 MHz, 32 per die", "1.2 TFLOP/s per 6 GB stack; claimed about 2× system speed and over 70% less energy on selected workloads"],
          ["SK hynix GDDR6-AiM (ISSCC 2022)", "A multiply-accumulate unit per bank in a GDDR6 chip", "Claimed up to 16× faster and 80% lower energy on selected operations (vendor preliminary tests)"],
          ["UPMEM PIM DIMM (shipping since about 2019)", "A tiny general-purpose 32-bit core per 64 MB bank, 8 per chip", "350 MHz; 2,560 cores in a 20-DIMM server; about 1.7 TB/s total internal bandwidth"],
        ]}
      />
      <p>
        You can check Samsung&apos;s headline with the numbers in the table. Each unit does 16 FP16 MACs per cycle, and a MAC is 2 FLOPs:
      </p>
      <Tex block>{"32\\ \\text{units} \\times 16\\ \\text{lanes} \\times 2\\ \\text{FLOP} \\times 300\\ \\text{MHz} \\approx 307\\ \\text{GFLOP/s per die}"}</Tex>
      <p>
        A stack has four PIM dies (it mixes them with four plain dies), which gives about 1.2 TFLOP/s. Now put that next to the H100&apos;s 989 TFLOP/s.
        A PIM stack is a very weak processor sitting on a very good data supply. Hold on to that contrast; the whole verdict follows from it.
      </p>
      <p>
        UPMEM&apos;s chips show the other side of the trade. Their cores are general-purpose (you program them in C), but a researcher benchmark from
        ETH Zürich found they have no full 32-bit hardware multiplier: a multiply is done in several steps. Logic built in a DRAM process is slow,
        because that process is tuned for dense, leak-free capacitors, not fast transistors.
      </p>

      <h2>When does PIM actually help?</h2>
      <p>
        The test is the one from <em>The roofline model</em>: <strong>arithmetic intensity</strong>, the FLOPs done per byte read. PIM raises the bandwidth
        roof (the units see the internal bandwidth), but it lowers the compute roof enormously (a few TFLOP/s instead of nearly a thousand).
        So PIM can only win where a GPU would be starved for bandwidth and doing almost no arithmetic per byte.
      </p>
      <p>
        Work through decode for Llama 3 8B, 16 GB of FP16 weights. On an H100 at batch 1, reading takes 16 GB ÷ 3.35 TB/s ≈ 4.8 ms. Now imagine the
        five HBM stacks were PIM stacks with 4× internal bandwidth and Samsung&apos;s 1.2 TFLOP/s each. Reading would take 16 GB ÷ 13.4 TB/s ≈ 1.2 ms,
        but the 16 GFLOP of arithmetic would take 16 GFLOP ÷ 6 TFLOP/s ≈ 2.7 ms. PIM wins, about 1.8× faster. At batch 2 the arithmetic doubles to
        5.3 ms and the GPU, still at 4.8 ms, is already ahead.
      </p>
      <Figure title="Computing in memory wins for one user" caption="Start at batch 1: PIM wins. Move to batch 2 and it loses. Then drag the PIM compute up to see how strong the in-memory units would need to be to stay ahead at batch 16.">
        <WhenPimWins />
      </Figure>
      <Callout kind="idea">
        PIM trades compute for bandwidth. It only wins on work with very low arithmetic intensity: batch-1 matrix–vector products, embedding lookups,
        some attention-over-the-KV-cache, database scans. As soon as batching raises reuse, the GPU&apos;s enormous compute takes over.
      </Callout>
      <p>
        That makes the most interesting target for LLMs the <strong>attention part of decode</strong>. Each sequence has its own KV cache, so batching does not
        create reuse there: the intensity stays near 1 FLOP per byte no matter how many users share the GPU. Research systems such as AttAcc (ASPLOS 2024) aim HBM-PIM exactly at that:
        the GPU keeps the batched weight matmuls, and the memory does the per-user attention.
      </p>
      <Quiz
        q="A team proposes PIM memory to speed up prefill of 2,000-token prompts. What is the likely result?"
        choices={[
          "A big win, because prefill reads all the weights too",
          "Little or no win, because prefill reuses each weight about 2,000 times, so it is compute-bound and needs the GPU's arithmetic",
          "A big win, because PIM has more bandwidth than HBM",
        ]}
        answer={1}
        explain="Prefill does about 2,000 MACs per weight read, far to the right of the ridge. The bottleneck is arithmetic, and PIM units have a tiny fraction of a GPU's arithmetic. Extra bandwidth does nothing for a kernel that is not waiting on bandwidth."
      />

      <h2>What stands in the way</h2>
      <ul>
        <li><strong>The process is wrong for logic.</strong> DRAM is made for dense, low-leakage capacitors. Transistors there are slow, and there are only a few metal layers for wiring, so PIM units run at hundreds of MHz, not GHz.</li>
        <li><strong>Area costs capacity.</strong> Samsung&apos;s PIM dies hold 4 Gb instead of 8 Gb: half the memory was given up to make room for the compute. A 6 GB PIM stack replaces an 8 GB normal one.</li>
        <li><strong>Heat.</strong> A memory stack has a small power budget, and its cells leak faster when hot, which forces more frequent refresh.</li>
        <li><strong>Data layout and software.</strong> Each unit only sees its own bank. The matrix has to be split carefully across banks, partial sums gathered, and the host has to orchestrate everything. There is no standard programming model yet.</li>
        <li><strong>A narrow sweet spot.</strong> As the last figure showed, the win disappears at modest batch sizes, and serving systems batch aggressively.</li>
      </ul>
      <Callout kind="warn" title="Honest verdict">
        Processing-in-DRAM works and has shipped in niche products (UPMEM) and prototypes (HBM-PIM, GDDR6-AiM). Speedups such as &quot;2×&quot; or &quot;16×&quot;
        are vendor-reported, on selected low-intensity kernels. It is not in any mainstream GPU or AI accelerator today. Its most realistic future is a
        helper for the bandwidth-bound slivers of inference, such as decode attention, not a replacement for the GPU.
      </Callout>
      <Quiz
        q="Why can a bank-side PIM unit read weights faster than the GPU can, even though both read the same DRAM cells?"
        choices={[
          "The PIM unit runs at a higher clock speed",
          "Every opened row lands thousands of bits in the sense amplifiers, and many banks do this at once, but only a narrow stream fits through the chip's pins; the PIM unit reads from the wide side",
          "PIM uses a special faster kind of DRAM cell",
        ]}
        answer={1}
        explain="The cells and the clock are the same (in fact PIM units are slower). The difference is where you tap the data: right after the 8,192-bit-wide sense amplifiers, across many banks in parallel, instead of after the narrow interface."
      />

      <h2>One step closer: let the cells do the work</h2>
      <p>
        Everything so far put a calculator <em>beside</em> the cells. You can go one step closer still and let the memory cells do the work, with no added
        logic at all. The trick, from research papers
        called <strong>RowClone</strong> (2013) and <strong>Ambit</strong> (2017) by Seshadri, Mutlu and colleagues, uses the way a DRAM read works.
      </p>
      <p>
        Before a read, the bitline (the wire shared by a column of cells) is set halfway, to VDD/2. When a row opens, its cell shares its charge
        with the bitline and nudges it up (if the cell holds 1) or down (if it holds 0); the sense amplifier then snaps it fully to 1 or 0. Ambit
        opens <strong>three</strong> rows at once. The three cells pull together, and the bitline goes whichever way the majority pulls. Majority of three bits
        is a logic function: if you fix the third row to 0 you get <strong>A AND B</strong>, and if you fix it to 1 you get <strong>A OR B</strong>. With the
        8,192-bit rows from earlier, one triple activation does 8,192 ANDs at once.
      </p>
      <Figure title="Three rows vote on every wire" caption="Click the bits. Notice the bitline always ends up on the side of the majority. Set the control row C to 0 and the result is A AND B; set it to 1 and it is A OR B.">
        <TripleRow />
      </Figure>
      <p>
        This is wonderful for bulk bitwise work (database bitmaps, set operations) and for copying whole rows without using the bus. It is much
        less useful for neural networks, which need multiplies of 8- or 16-bit numbers; building those from row-wide ANDs takes hundreds of row
        operations. No mainstream DRAM ships with it today.
      </p>
      <p>Putting the options side by side gives a ladder, from today&apos;s GPU down to the cells:</p>
      <Figure title="Each step moves the math closer to the data" caption="Read top to bottom. Each step down moves the compute closer to the data, so less data travels, but the compute gets weaker and harder to program.">
        <Ladder />
      </Figure>

      <Recap items={[
        <>Fetching a weight from DRAM costs hundreds of times more energy than the multiply-add that uses it; with no reuse, almost all energy is data movement.</>,
        <>The memory wall keeps rising: compute grows faster than bandwidth (A100 → B200: about 7× compute, 4× bandwidth).</>,
        <>A DRAM chip opens thousands of bits per row but sends out only a few dozen per burst; PIM puts compute on the wide, internal side.</>,
        <>Real PIM (Samsung HBM-PIM, SK hynix AiM, UPMEM) pairs good bandwidth with very weak compute, and gives up memory capacity for it.</>,
        <>PIM helps only at very low arithmetic intensity (batch-1 GEMV, decode attention); once batching adds reuse, the GPU wins.</>,
      ]} />
      <p>
        Next: <em>Digital in-memory computing</em>, which tries the same trick in SRAM, a memory made of fast transistors, where good logic is easy to build.
      </p>
    </>
  );
}
