"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, palette, DataTable, Term, type Tone,
  Analogy, Picture, Recap, Stats, Choice, Bars,
} from "@/components/kit";
import { Draw, Text, pill } from "@/components/kit/plate";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;
const int = (v: number) => Math.round(v).toLocaleString("en-US");

/* ----------------------------------------------------------------------------
 * 1. A lookup table that can be any gate.
 * ------------------------------------------------------------------------- */
const GATES = { AND: [0, 0, 0, 1], OR: [0, 1, 1, 1], XOR: [0, 1, 1, 0] } as const;
function Lut() {
  const [t, setT] = useState<number[]>([...GATES.AND]);
  const [a, setA] = useState(1), [b, setB] = useState(0);
  const row = a * 2 + b, name = Object.entries(GATES).find(([, g]) => g.every((x, i) => x === t[i]))?.[0];
  return (
    <div>
      <div className="flex flex-wrap gap-2">{Object.entries(GATES).map(([n, g]) => <button key={n} type="button" aria-pressed={name === n} className={pill(name === n)} onClick={() => setT([...g])}>{n}</button>)}</div>
      <div className="mt-5 grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-6">
        <div className="flex flex-col gap-3">
          {([["A", a, setA], ["B", b, setB]] as const).map(([n, v, set]) => <button key={n} type="button" aria-label={`Input ${n} is ${v}, switch it`} onClick={() => set(1 - v)} className={pill(v === 1)}>{n} = {v}</button>)}
        </div>
        <div className="rounded-xl bg-sunken p-3">
          <div className="grid grid-cols-3 px-2 text-center text-xs text-muted"><span>A</span><span>B</span><span>bit</span></div>
          {t.map((v, i) => (
            <motion.div key={i} initial={false} animate={{ backgroundColor: i === row ? tint("ochre", 45) : tint("ochre", 0) }} className="grid grid-cols-3 items-center rounded-md px-2 py-1 text-center font-mono text-ink">
              <span>{i >> 1}</span><span>{i & 1}</span>
              <button type="button" aria-label={`Stored value for A ${i >> 1}, B ${i & 1} is ${v}, change it`} onClick={() => setT(t.map((x, k) => (k === i ? 1 - x : x)))} className="mx-auto min-h-9 w-11 cursor-pointer rounded-md bg-card font-semibold ring-1 ring-line">{v}</button>
            </motion.div>
          ))}
        </div>
        <div className="text-center"><div className="text-xs text-muted">out</div><div className="text-3xl font-semibold" style={{ color: t[row] ? palette.clay : palette.muted }}>{t[row]}</div></div>
      </div>
      <div className="mt-4 text-sm text-soft">This cell is now {name ? <>an <strong className="text-ink">{name}</strong> gate</> : <strong className="text-ink">a gate of your own</strong>}.</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The same tiles, wired as another machine.
 * ------------------------------------------------------------------------- */
type Plan = "blank" | "matrix" | "network";
const NEED: Record<Plan, { say: string; cell: (r: number, c: number) => Tone | null }> = {
  blank: { say: "Fresh from the factory: thousands of small parts, connected to nothing.", cell: () => null },
  matrix: { say: "A matrix engine: a block of multipliers in the middle, memory on both sides to feed it, and a little control logic.", cell: (r, c) => (r === 0 ? "ochre" : c < 2 || c > 9 ? "sage" : "clay") },
  network: { say: "A network filter: packets go in on the left, pass a row of checks, and leave on the right. Hardly any multipliers.", cell: (r, c) => (r === 0 || r === 5 ? null : c % 3 === 2 ? "sage" : "blue") },
};
function Rewire() {
  const [p, setP] = useState<Plan>("blank");
  return (
    <div>
      <Choice value={p} onChange={setP} options={[{ value: "blank", label: "Blank" }, { value: "matrix", label: "Matrix engine" }, { value: "network", label: "Network filter" }]} />
      <div className="mt-4 grid grid-cols-12 gap-1 rounded-xl bg-sunken p-3" role="img" aria-label={NEED[p].say}>
        {Array.from({ length: 72 }, (_, i) => {
          const t = NEED[p].cell(Math.floor(i / 12), i % 12);
          return <motion.span key={i} initial={false} animate={{ backgroundColor: t ? tint(t, 65) : palette.line, opacity: t ? 1 : 0.55 }} transition={{ delay: (i % 12) * 0.03, duration: 0.3 }} className="aspect-square rounded-sm" />;
        })}
      </div>
      <div className="mt-3 min-h-12 text-sm text-soft">{NEED[p].say}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">{([["multiply", "clay"], ["memory", "sage"], ["logic", "blue"], ["control", "ochre"]] as [string, Tone][]).map(([n, t]) => <span key={n}><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette[t] }} />{n}</span>)}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Cost against volume. Illustrative dollars.
 * ------------------------------------------------------------------------- */
function CostLines() {
  const [e, setE] = useState(3);
  const [d, setD] = useState(50);
  const n = 10 ** e, fpga = 8000, chip = 1000, cross = (d * 1e6) / (fpga - chip);
  const cf = n * fpga, ca = d * 1e6 + n * chip;
  const lo = 5.9, hi = 9.4;
  return (
    <div>
      <Draw h={250} label={`At ${int(n)} pieces, programmable cards cost ${(cf / 1e6).toFixed(1)} million dollars and an own chip ${(ca / 1e6).toFixed(1)} million`}>
        {(w) => {
          const L = 44, R = w - 8, T = 12, B = 214;
          const X = (v: number) => L + ((v - 2) / 3.4) * (R - L), Y = (v: number) => B - ((Math.max(lo, Math.min(hi, Math.log10(v))) - lo) / (hi - lo)) * (B - T);
          const path = (f: (q: number) => number) => Array.from({ length: 35 }, (_, i) => 2 + i * 0.1).map((v, i) => `${i ? "L" : "M"}${X(v).toFixed(1)} ${Y(f(10 ** v)).toFixed(1)}`).join(" ");
          return (
            <>
              {[6, 7, 8, 9].map((v) => <g key={v}><line x1={L} x2={R} y1={Y(10 ** v)} y2={Y(10 ** v)} stroke={palette.line} strokeOpacity={0.6} /><Text x={L - 6} y={Y(10 ** v) + 4} a="end" size={12} c="var(--muted)">{["$1M", "$10M", "$100M", "$1B"][v - 6]}</Text></g>)}
              {[2, 3, 4, 5].map((v) => <Text key={v} x={X(v)} y={B + 20} size={12} a={v === 2 ? "start" : "middle"} c="var(--muted)">{int(10 ** v)}</Text>)}
              <path d={path((q) => q * fpga)} fill="none" stroke={palette.blue} strokeWidth={3} />
              <path d={path((q) => d * 1e6 + q * chip)} fill="none" stroke={palette.clay} strokeWidth={3} />
              <line x1={X(e)} x2={X(e)} y1={T} y2={B} stroke={palette.ink} strokeDasharray="4 4" />
              <circle cx={X(e)} cy={Y(cf)} r={6} fill={palette.blue} /><circle cx={X(e)} cy={Y(ca)} r={6} fill={palette.clay} />
            </>
          );
        }}
      </Draw>
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft"><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.blue }} />programmable cards</span><span><i className="mr-2 inline-block size-3 rounded-sm" style={{ background: palette.clay }} />your own chip</span></div>
      <div className="space-y-2">
        <Slider label="How many you need" value={e} min={2} max={5.4} step={0.05} onChange={setE} format={(v) => int(10 ** v)} />
        <Slider label="Cost to design" value={d} min={10} max={500} step={10} onChange={setD} format={(v) => `$${v}M`} />
      </div>
      <Stats items={[["Cheaper at this number", cf < ca ? "Programmable" : "Own chip"], ["Lines cross at", `${int(cross)} pieces`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. How much is fixed?
 * ------------------------------------------------------------------------- */
const FIX = ["Kind of math", "Shape of the model", "The weights"];
const LADDER: { n: string; ex: string; fixed: boolean[]; say: string }[] = [
  { n: "CPU", ex: "any laptop", fixed: [false, false, false], say: "Runs anything, one short instruction after another. Much of the energy goes into deciding what to do." },
  { n: "GPU", ex: "H100", fixed: [false, false, false], say: "Still runs any program, but it is happiest when thousands of threads do the same thing." },
  { n: "Matrix chip", ex: "TPU, Trainium", fixed: [true, false, false], say: "Big matrix engines take most of the space. Any model made of matrix multiplies will do." },
  { n: "One kind of model", ex: "transformer-only chips", fixed: [true, true, false], say: "The steps of a transformer are built in. New weights are fine. A new kind of model is not." },
  { n: "One single model", ex: "Taalas HC1", fixed: [true, true, true], say: "The weights themselves are part of the circuit. There is no big weight memory to read from." },
];
function Ladder() {
  const [i, setI] = useState(1);
  const l = LADDER[i];
  return (
    <div>
      <div className="grid grid-cols-5 items-end gap-1.5" role="img" aria-label={`${l.n}: step ${i + 1} of 5 towards a fixed chip`}>
        {LADDER.map((x, k) => <motion.div key={x.n} initial={false} animate={{ opacity: k === i ? 1 : 0.35 }} className="rounded-t-lg" style={{ height: 34 + k * 26, background: palette[k === i ? "clay" : "blue"] }} />)}
      </div>
      <div className="mt-3"><Slider label="Step" value={i} min={0} max={4} onChange={setI} format={(v) => `${v + 1} of 5`} /></div>
      <div className="mt-4 min-h-28 rounded-xl bg-sunken p-4">
        <div className="font-semibold text-ink">{l.n} <span className="font-normal text-muted">({l.ex})</span></div>
        <div className="mt-1 text-sm text-soft">{l.say}</div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
        {FIX.map((f, k) => <motion.div key={f} initial={false} animate={{ backgroundColor: tint(l.fixed[k] ? "clay" : "sage", 26) }} className="rounded-lg px-2 py-2 text-ink">{f}<div className="font-semibold">{l.fixed[k] ? "fixed" : "free"}</div></motion.div>)}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The model moves on while the chip is being made.
 * ------------------------------------------------------------------------- */
function Clock() {
  const [make, setMake] = useState(18);
  const [life, setLife] = useState(24);
  const use = Math.max(0, life - make);
  return (
    <div>
      <Draw h={120} label={`The chip takes ${make} months. The model stays in demand for ${life}. ${use} months of use remain`}>
        {(w) => {
          const u = w / 48;
          return (
            <>
              <Text x={0} y={14} a="start" size={13} c="var(--ink-soft)">People want this model</Text>
              <rect x={0} y={20} width={w} height={24} rx={6} fill={palette.sunken} />
              <motion.rect x={0} y={20} height={24} rx={6} initial={false} animate={{ width: life * u }} fill={palette.sage} fillOpacity={0.65} />
              <Text x={0} y={72} a="start" size={13} c="var(--ink-soft)">Making the chip, then using it</Text>
              <rect x={0} y={78} width={w} height={24} rx={6} fill={palette.sunken} />
              <motion.rect x={0} y={78} height={24} rx={6} initial={false} animate={{ width: make * u }} fill={palette.ochre} fillOpacity={0.6} />
              <motion.rect y={78} height={24} initial={false} animate={{ x: make * u, width: use * u }} fill={palette.clay} fillOpacity={0.75} />
              {[12, 24, 36].map((m) => <Text key={m} x={m * u} y={118} size={12} c="var(--muted)">{`month ${m}`}</Text>)}
            </>
          );
        }}
      </Draw>
      <div className="mt-3 space-y-2">
        <Slider label="Months to make the chip" value={make} min={2} max={36} onChange={setMake} />
        <Slider label="Months people want it" value={life} min={6} max={48} onChange={setLife} />
      </div>
      <Stats items={[["Months of real use", String(use)], ["Verdict", use === 0 ? "too late" : use < 12 ? "hard to earn back" : "worth a look"]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every chip in this part so far was finished the day it left the factory. Its multipliers, its memories and the wires between them never change. Only the program does. This chapter looks at the two ends beyond that. At one end is a chip whose <em>wiring</em> you can change on your desk. At the other is a chip built for one single
        model, with the weights cast into the metal.
      </p>
      <p>
        Between them lies the question behind all of Part F: how much freedom should you give up for speed? By the end you will be able to say when each choice makes sense, and why GPUs sit in the middle.
      </p>

      <h2>A chip you can rewire</h2>
      <p>
        Recall from Part A that every circuit is built from tiny gates such as AND and OR. In a normal chip a gate is a fixed group of transistors. But there is another way to make a gate: write its answers into a very small memory, and look them up.
      </p>
      <Figure title="Four stored bits can be any gate" caption="Pick a gate, then switch A and B. The inputs only choose a row, and the stored bit in that row comes out. Click the stored bits to invent your own gate. Real chips use tables with up to six inputs.">
        <Lut />
      </Figure>
      <p>
        Such a cell is called a <strong>lookup table</strong>. Put a million of them on a chip, add wires with switches at every crossing, and you can turn the whole chip into almost any circuit by loading a file. That is an{" "}
        <Term tip="Field-programmable gate array: a grid of gates that can be programmed in the field, after it has left the factory."><strong>FPGA</strong></Term>.
      </p>
      <Figure title="The same parts become a different machine" caption="Choose what to load. The parts never move. Only their stored tables and the switches between them change. Schematic, not to scale.">
        <Rewire />
      </Figure>
      <p>
        Be careful with the word &quot;program&quot; here. A program on a GPU is a list of steps that fixed hardware carries out. A design on an FPGA <em>is</em> the hardware. If your model wants 5-bit numbers, you can build 5-bit multipliers.
      </p>
      <Analogy title="Building bricks and a cast toy">
        <p>
          An FPGA is a box of building bricks. Today it is a car and tomorrow a crane. A fixed chip is a toy car cast in one piece: smaller, stronger and cheaper to copy, but you need an expensive mould first, and it will never be a crane.
        </p>
      </Analogy>

      <h2>What the freedom costs</h2>
      <p>
        Bricks are bulky. A gate made from a lookup table needs far more transistors than a real one, and the signal has to pass a switch at every turn. A well-known study built the same circuits both ways, in the same generation of factory, and compared them. A chip with a fixed circuit is called an{" "}
        <Term tip="Application-specific integrated circuit: a chip whose circuit is made for one job and cannot be changed."><strong>ASIC</strong></Term>.
      </p>
      <Figure title="A rewirable circuit is 40 times larger" caption="FPGA compared with a fixed chip, for circuits made only of logic. The delay was between 3 and 4 times longer. Source: Kuon and Rose, 2006, both made with 90 nm technology.">
        <Bars format={(v) => `${v}×`} items={[
          { label: "Area", value: 40, tone: "clay" },
          { label: "Power when switching", value: 12, tone: "ochre" },
          { label: "Delay", value: 3.5, tone: "blue" },
        ]} />
      </Figure>
      <p>
        This is why FPGAs are no longer bricks alone. They also contain ready-made, fixed blocks for the things everybody needs: small multipliers, called <strong>DSP blocks</strong>, and small memories. In the same study those blocks cut the difference in area from about 40 times to as little as 21.
      </p>

      <h2>Can an FPGA run a language model?</h2>
      <p>
        Let us take a real card. The AMD Alveo U280 has 9,024 DSP blocks and 8 GB of HBM at 460 GB/s, and draws up to 215 W. Compare it with an H100 on the two numbers that matter most, as you did with the roofline.
      </p>
      <ul>
        <li><strong>Math.</strong> Suppose each DSP block does one multiply and one add per tick, at 225 million ticks per second. That is 9,024 × 2 × 225 million ≈ 4 trillion operations per second. An H100 does about 989 trillion: <strong>240 times more</strong>.</li>
        <li><strong>Memory.</strong> 460 GB/s against 3,350 GB/s: <strong>7 times more</strong>.</li>
      </ul>
      <p>
        The gap in math is hopeless. The gap in memory is much smaller. And you know which job is limited by memory: writing tokens for one user. There the FPGA has a chance, especially as it can use strange number formats that a GPU has no circuits for. A project called FlightLLM ran a 7-billion-weight Llama 2 on this card, with weights
        of 3.5 bits on average, and reported 6 times more tokens per joule than an older V100S GPU.
      </p>
      <p>
        For a full batch or a long prompt, which are limited by math, the GPU wins easily. So FPGAs are found in narrower places:
      </p>
      <DataTable head={["Where", "Why an FPGA fits"]} rows={[
        ["Answers in millionths of a second", "Data flows straight through the circuit. There is no program to start and no batch to wait for"],
        ["Next to a sensor or a network cable", "The wires can go directly into the circuit"],
        ["Unusual number formats", "You build exactly the multiplier you need"],
        ["A few hundred pieces", "No factory order needed"],
        ["Trying out a new chip", "Test the design on FPGAs before paying to have it made"],
      ]} />
      <p>
        Microsoft used them at large scale for a while. Its Brainwave system ran the neural networks of its time on FPGAs in its datacenters, one request at a time without batching, at 10 to 35 trillion operations per second. The price was paid by engineers: building a fast circuit takes far longer than writing a fast program.
      </p>

      <h2>When to pay for the mould</h2>
      <p>
        Your own chip is smaller, faster and cheaper per piece. But first you pay to design it, test it and make the masks. For a small design in an older factory that may be tens of millions of dollars. For a large chip in the newest generation, designed from nothing, one estimate reached $725 million. More than half of that went into
        software and testing.
      </p>
      <p>
        So the question is how many you need. Take $8,000 for a programmable card, $1,000 for a chip of your own that does the same job, and $50 million to design it. The extra $7,000 per card pays for the design after 50,000,000 ÷ 7,000 ≈ <strong>7,100 pieces</strong>.
      </p>
      <Figure title="Few pieces: program it. Many: build it" caption="Drag the number of pieces past the crossing. Then raise the design cost and watch the crossing move to the right. The prices are illustrative.">
        <CostLines />
      </Figure>

      <h2>How far can you go?</h2>
      <p>
        &quot;Your own chip&quot; is not one choice but a ladder. Each step up fixes one more thing, removes the parts that kept it flexible, and uses the space for more math.
      </p>
      <Figure title="Each step gives up freedom for speed" caption="Climb the ladder and watch the three boxes. Green can still be changed after the chip is made. The steps are not drawn to scale.">
        <Ladder />
      </Figure>
      <p>
        The top step sounds absurd, but it exists. In early 2026 a company called <strong>Taalas</strong> showed the HC1, a chip with Llama 3.1 8B built into it. It is as large as a big GPU (815 mm², 53 billion transistors), and is reported to write about <strong>17,000 tokens per second for one user</strong>. Compare our best case for an
        H100 with the same model in 16-bit and one user, from <em>Why decode is memory-bound</em>: about 210.
      </p>
      <p>
        You can explain that gap yourself. An H100 spends almost the whole step fetching weights from memory. In the HC1 the weights are part of the circuit that uses them, so there is nothing to fetch. The memory wall is gone because the memory is gone. There is a price in quality too: this first version stores weights in 3 and 6 bits. Small
        changes are still possible through LoRA adapters, but the model itself can never be replaced.
      </p>
      <Callout>
        Every step towards a fixed chip removes some cost of being flexible. The last thing you can remove is <strong>reading the weights</strong>, and for one user that was nearly all of the time.
      </Callout>

      <h2>The risk is time</h2>
      <p>
        A chip takes months or years to make, and models are replaced quickly. A chip for one model only earns money while people still want that model.
      </p>
      <Figure title="A chip can be finished too late" caption="Yellow is the wait, terracotta is real use. Make the chip in 6 months instead of 24 and see what happens to the useful time. The months are illustrative.">
        <Clock />
      </Figure>
      <p>
        That is why companies at the top of the ladder work so hard on making chips <em>quickly</em>, for example by changing only a few layers of the chip for each new model. And it is why most of the industry stays one or two steps lower. A chip that can run any transformer can also run next year&apos;s. A GPU can run whatever comes after
        transformers.
      </p>
      <DataTable head={["Choose", "When"]} rows={[
        ["A GPU", "Models change often, or you are not sure what you will run. This is most people"],
        ["A matrix chip", "Huge, steady demand for models built from matrix multiplies"],
        ["An FPGA", "Few pieces, very short delays, or odd formats and connections"],
        ["A chip for one kind of model", "Very large demand, and a firm belief that the design will last"],
        ["A chip for one single model", "The model is good enough to keep for years, and speed or energy per token decides"],
      ]} />
      <Callout kind="warn" title="Simplifications">
        The 40× study is from 2006, and modern FPGAs have many more fixed blocks, so the gap depends on the design. Our DSP count ignores tricks that fit two small multiplies into one block. The Taalas numbers come from the company and early reports, and 17,000 against 210 compares a 3-bit and a 16-bit version of the model.
      </Callout>
      <Picture>
        <p>
          A long shelf. On the left stands a box of bricks that can become anything, slowly. On the right stands a single cast piece that does one thing at amazing speed. Every chip in this course has its place somewhere on that shelf, and moving it to the right always means a promise that the world will not change too soon.
        </p>
      </Picture>

      <Recap items={[
        <>An FPGA is made of small lookup tables and switchable wires, so you can load a new circuit into it after it is made.</>,
        <>That freedom costs a lot of area, power and speed. FPGAs suit small numbers, very short delays and unusual formats.</>,
        <>A fixed chip is cheap per piece but expensive to design, so it pays only above a certain number.</>,
        <>Each step up the ladder fixes more: the kind of math, then the kind of model, then the weights themselves.</>,
        <>With the weights in the circuit there is nothing to fetch, which makes one user very fast. But the chip is tied to one model.</>,
      ]} />
      <p>
        You now know the main chips on offer and how far each one is specialised. Most of them share one limit: a big layer does not fit into the fast memory on the chip. Someone has to decide which piece goes where, and when.
      </p>
      <p className="text-[0.9rem]">Sources: <a href="https://www.cl.cam.ac.uk/research/srg/han/ACS-P35/readinglist/kuonfpga06.pdf" target="_blank" rel="noreferrer">Kuon and Rose on FPGAs and ASICs</a>, <a href="https://docs.amd.com/r/en-US/ds963-u280/Alveo-Product-Details" target="_blank" rel="noreferrer">the Alveo U280 data sheet</a>, <a href="https://arxiv.org/abs/2401.03868v2" target="_blank" rel="noreferrer">FlightLLM</a>, <a href="https://www.microsoft.com/en-us/research/publication/a-configurable-cloud-scale-dnn-processor-for-real-time-ai/" target="_blank" rel="noreferrer">Brainwave</a>, <a href="https://www.tomshardware.com/news/firm-estimates-a-2nm-chip-now-costs-dollar725-million-to-design" target="_blank" rel="noreferrer">the $725 million estimate</a>, <a href="https://www.cnx-software.com/2026/02/22/taalas-hc1-hardwired-llama-3-1-8b-ai-accelerator-delivers-up-to-17000-tokens-s/?amp=1" target="_blank" rel="noreferrer">a report on the Taalas HC1</a>.</p>
      <p>
        Next: <em>Loop nests and tiling</em>, the way to write down those decisions so that you can count what each one costs.
      </p>
    </>
  );
}
