"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Tex, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Switches: how many patterns do N switches make?
 * ------------------------------------------------------------------------- */
function Bulb({ x, y, on, r = 16 }: { x: number; y: number; on: boolean; r?: number }) {
  return (
    <g>
      <motion.circle cx={x} cy={y} r={r} stroke={palette.ochre} strokeWidth={1.8} initial={false}
        animate={{ fill: on ? palette.ochre : palette.card, fillOpacity: on ? 0.75 : 1 }} transition={{ duration: 0.25 }} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={palette.ink}>{on ? 1 : 0}</text>
    </g>
  );
}

function SwitchPatterns() {
  const steps = [1, 2, 3, 4].map((n) => ({
    title: `${n} switch${n > 1 ? "es" : ""} → ${2 ** n} patterns`,
    text: n === 1
      ? <>One switch can be off or on. That is <strong>2</strong> patterns: we write them 0 and 1. One switch is one <strong>bit</strong>.</>
      : <>Adding a switch doubles the list: every old pattern appears once with the new switch off and once with it on. {2 ** (n - 1)} × 2 = <strong>{2 ** n}</strong>.</>,
  }));
  return (
    <Stepper steps={steps} render={(s) => {
      const n = s + 1, count = 2 ** n;
      const cols = n <= 2 ? count : 4;
      const cw = 150, ch = 46;
      return (
        <Svg w={640} h={Math.max(70, 20 + Math.ceil(count / cols) * ch)} label={`All ${count} on/off patterns of ${n} switches`}>
          {Array.from({ length: count }, (_, k) => {
            const cx = 20 + (k % cols) * cw + (n <= 2 ? (640 - 40 - cols * cw) / 2 : 0);
            const cy = 14 + Math.floor(k / cols) * ch;
            const isNew = n > 1 && k >= count / 2;
            return (
              <motion.g key={`${n}-${k}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.03 }}>
                <rect x={cx} y={cy} width={cw - 12} height={ch - 8} rx={8} fill={isNew ? palette.ochre : palette.sunken} fillOpacity={isNew ? 0.08 : 1} stroke={palette.line} />
                {Array.from({ length: n }, (_, b) => {
                  const bit = (k >> (n - 1 - b)) & 1;
                  return <Bulb key={b} x={cx + 18 + b * 30} y={cy + (ch - 8) / 2} on={bit === 1} r={11} />;
                })}
                <text x={cx + cw - 22} y={cy + (ch - 8) / 2 + 4} textAnchor="end" fontSize={12} fill={palette.muted}>#{k}</text>
              </motion.g>
            );
          })}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Byte flipper: 8 bulbs, place values, decimal and hex.
 * ------------------------------------------------------------------------- */
function ByteFlipper() {
  const [bits, setBits] = useState([0, 0, 1, 0, 1, 0, 1, 0]);
  const value = bits.reduce((a, b) => a * 2 + b, 0);
  const W = 640, cw = 72, x0 = (W - cw * 8) / 2;
  const hex = value.toString(16).toUpperCase().padStart(2, "0");
  return (
    <div>
      <Svg w={W} h={210} label="Eight bits with place values 128 down to 1; click a bulb to flip it">
        {bits.map((b, i) => {
          const pv = 2 ** (7 - i);
          const cx = x0 + i * cw + cw / 2;
          return (
            <g key={i} onClick={() => setBits(bits.map((v, k) => (k === i ? 1 - v : v)))} style={{ cursor: "pointer" }}
              role="button" tabIndex={0} aria-label={`bit worth ${pv}, currently ${b}`}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setBits(bits.map((v, k) => (k === i ? 1 - v : v))); } }}>
              <text x={cx} y={22} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.blue}>{pv}</text>
              <Bulb x={cx} y={60} on={b === 1} r={22} />
              <motion.text x={cx} y={112} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)" initial={false}
                animate={{ opacity: b ? 1 : 0.3 }} fill={palette.ink}>{b ? `+${pv}` : "+0"}</motion.text>
            </g>
          );
        })}
        <line x1={x0} x2={x0 + cw * 8} y1={126} y2={126} stroke={palette.line} />
        <line x1={x0 + cw * 4} x2={x0 + cw * 4} y1={34} y2={90} stroke={palette.line} strokeDasharray="3 4" />
        <Label x={x0 + cw * 2} y={146} size={12} tone="plum" bold>hex digit: {hex[0]}</Label>
        <Label x={x0 + cw * 6} y={146} size={12} tone="plum" bold>hex digit: {hex[1]}</Label>
        <text x={W / 2} y={186} textAnchor="middle" fontSize={20} fontWeight={700} fill={palette.ink}>
          {bits.join("")} <tspan fill={palette.muted} fontSize={14}>in binary</tspan>  =  {value} <tspan fill={palette.muted} fontSize={14}>in decimal</tspan>  =  0x{hex}
        </text>
      </Svg>
      <div className="mt-3 flex flex-wrap justify-center gap-2 font-sans text-sm">
        {[0, 1, 2, 7, 42, 128, 255].map((v) => (
          <button key={v} onClick={() => setBits(Array.from({ length: 8 }, (_, i) => (v >> (7 - i)) & 1))}
            className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">{v}</button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Counting: the odometer. Each bit flips half as often as the one to its right.
 * ------------------------------------------------------------------------- */
function Odometer() {
  const [v, setV] = useState(5);
  const W = 640;
  return (
    <div>
      <Svg w={W} h={150} label="Counting from 0 to 15 in binary with 4 bits">
        {[3, 2, 1, 0].map((b, i) => {
          const on = ((v >> b) & 1) === 1;
          const cx = 160 + i * 100;
          return (
            <g key={b}>
              <Label x={cx} y={20} size={12} tone="blue" bold>{2 ** b}s</Label>
              <motion.rect x={cx - 30} y={30} width={60} height={70} rx={10} stroke={palette.ochre} strokeWidth={1.8} initial={false}
                animate={{ fill: on ? palette.ochre : palette.card, fillOpacity: on ? 0.6 : 1 }} />
              <motion.text key={`${b}-${on}`} initial={{ y: 52 }} animate={{ y: 76 }} x={cx} textAnchor="middle" fontSize={30} fontWeight={700} fill={palette.ink}>{on ? 1 : 0}</motion.text>
              <Label x={cx} y={122} size={11}>{2 ** b === 1 ? "every step" : `every ${2 ** b} steps`}</Label>
            </g>
          );
        })}
        <text x={580} y={76} textAnchor="middle" fontSize={30} fontWeight={700} fill={palette.clay}>= {v}</text>
      </Svg>
      <Slider label="Count" value={v} min={0} max={15} onChange={setV} />
      <p className="mt-2 text-center font-sans text-xs text-muted">Drag slowly: the rightmost bit flips every step, the next every 2 steps, the next every 4, like an odometer with only the digits 0 and 1.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. N bits -> 2^N values, as a dot field.
 * ------------------------------------------------------------------------- */
function HowManyValues() {
  const [n, setN] = useState(4);
  const count = 2 ** n;
  const lit = Math.min(count, 256);
  const cols = 32, cell = 18;
  return (
    <div>
      <Svg w={640} h={190} label={`${n} bits can hold ${count} different values`}>
        {Array.from({ length: 256 }, (_, k) => (
          <motion.circle key={k} cx={42 + (k % cols) * cell} cy={16 + Math.floor(k / cols) * cell} r={6} initial={false}
            animate={{ fillOpacity: k < lit ? 0.75 : 0.12 }} transition={{ duration: 0.25, delay: k < lit ? Math.min(k, 128) * 0.003 : 0 }} fill={palette.clay} />
        ))}
        <Label x={320} y={178} size={12} tone="ink" bold>
          {count <= 256 ? `${count} of these 256 dots are reachable with ${n} bit${n > 1 ? "s" : ""}` : `the whole grid ×${(count / 256).toLocaleString("en-US")} = ${count.toLocaleString("en-US")} values`}
        </Label>
      </Svg>
      <Slider label="Number of bits" value={n} min={1} max={16} onChange={setN} />
      <Stats items={[["Bits", n], ["Different values", count.toLocaleString("en-US")], ["Unsigned range", `0 … ${(count - 1).toLocaleString("en-US")}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Model memory calculator.
 * ------------------------------------------------------------------------- */
function ModelBytes() {
  const [p, setP] = useState(70);
  const [bits, setBits] = useState<32 | 16 | 8 | 4>(16);
  const bytes = p * 1e9 * (bits / 8);
  const gpus = Math.ceil(bytes / 80e9);
  const readMs = (bytes / 3.35e12) * 1000;
  const maxBytes = p * 1e9 * 4;
  const fmts: { b: 32 | 16 | 8 | 4; name: string }[] = [{ b: 32, name: "FP32" }, { b: 16, name: "FP16" }, { b: 8, name: "8-bit" }, { b: 4, name: "4-bit" }];
  return (
    <div>
      <Svg w={640} h={150} label="Bytes needed to store a model at different numbers of bits per weight">
        {fmts.map((f, i) => {
          const v = p * 1e9 * (f.b / 8), w = (v / maxBytes) * 430;
          const sel = f.b === bits;
          return (
            <g key={f.b} onClick={() => setBits(f.b)} style={{ cursor: "pointer" }}>
              <Label x={86} y={28 + i * 32} anchor="end" size={12} tone="ink" bold={sel}>{f.name}</Label>
              <motion.rect x={96} y={14 + i * 32} height={22} rx={5} initial={false} animate={{ width: w }} fill={palette.blue} fillOpacity={sel ? 0.65 : 0.22} stroke={palette.blue} />
              <Label x={102 + w} y={30 + i * 32} anchor="start" size={12}>{fmt(v, "B")}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Parameters" value={p} min={1} max={405} onChange={setP} format={(v) => `${v}B`} />
        <Choice label="Bits per weight" value={bits} onChange={setBits} options={fmts.map((f) => ({ value: f.b, label: `${f.b}` }))} />
      </div>
      <Stats items={[["Weights in memory", fmt(bytes, "B")], ["80 GB GPUs just to hold them", gpus], ["Time to read once at 3.35 TB/s", `${readMs.toFixed(1)} ms`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Hex: one hex digit = 4 bits.
 * ------------------------------------------------------------------------- */
function HexTable() {
  return (
    <Svg w={640} h={150} label="The 16 hex digits and the 4-bit patterns they stand for">
      {Array.from({ length: 16 }, (_, k) => {
        const x = 14 + (k % 8) * 78, y = 10 + Math.floor(k / 8) * 70;
        return (
          <g key={k}>
            <rect x={x} y={y} width={70} height={60} rx={8} fill={palette.card} stroke={k >= 10 ? palette.plum : palette.line} />
            <text x={x + 35} y={y + 26} textAnchor="middle" fontSize={20} fontWeight={700} fill={k >= 10 ? palette.plum : palette.ink}>{k.toString(16).toUpperCase()}</text>
            <text x={x + 35} y={y + 48} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)" fill={palette.muted}>{k.toString(2).padStart(4, "0")}</text>
          </g>
        );
      })}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last lesson we saw that a neural network is a huge pile of numbers (the weights) and a lot of multiply-adds on them. But
        what <em>is</em> a number inside a computer? A chip has no digits, no pencil, no paper. It only has billions of tiny switches that
        are either off or on. This chapter shows how those switches store numbers, and why the number of switches per number is one of the
        most important dials in AI inference.
      </p>

      <h2>One switch, two states: the bit</h2>
      <p>
        Inside a chip, a <Term tip="A tiny electronic switch. A modern AI chip has tens of billions of them, each a few nanometres across.">transistor</Term> lets
        current through or blocks it, and a memory cell holds a charge or doesn&apos;t. Either way, it has exactly two states. We call them
        <strong> 0</strong> and <strong>1</strong>, and one such two-state thing is a <strong>bit</strong> (short for <em>binary digit</em>).
      </p>
      <p>
        One bit can only answer a yes/no question. The trick is to use several bits together. Every extra bit <em>doubles</em> the number of
        different patterns you can make:
      </p>
      <Figure title="Each new switch doubles the patterns" caption="Step through: each new switch doubles the list of patterns. The shaded ones are the old patterns with the new switch turned on.">
        <SwitchPatterns />
      </Figure>
      <Tex block>{"N \\text{ bits} \\;\\Rightarrow\\; 2^N \\text{ different patterns}"}</Tex>
      <Analogy>
        <p>
          Think of a row of light bulbs on a shelf. With one bulb you can signal two things. With two bulbs, four: off-off, off-on, on-off, on-on.
          With 8 bulbs you can signal 256 different things, and with 32 bulbs, over 4 billion. A computer&apos;s memory is nothing but an
          enormous shelf of these bulbs.
        </p>
      </Analogy>

      <h2>Patterns become numbers: binary</h2>
      <p>
        A pattern is only useful once we agree what it means. The most natural agreement is <strong>binary counting</strong>. You already
        know decimal: in <code>347</code>, the 7 counts ones, the 4 counts tens, the 3 counts hundreds. Each place is worth 10× the place to
        its right, because we have ten digits (0 to 9).
      </p>
      <p>
        Binary is the same idea with only two digits, so each place is worth <strong>2×</strong> the one to its right: 1, 2, 4, 8, 16, 32,
        64, 128. To read a binary number, add up the place values wherever there is a 1.
      </p>
      <Figure title="Add up the lit bulbs" caption="Click the bulbs to flip bits (or pick a number below). Add up the place values of the lit bulbs to get the number.">
        <ByteFlipper />
      </Figure>
      <p>
        For example, <code>00101010</code> has 1s in the 32, 8 and 2 places: <Tex>{"32 + 8 + 2 = 42"}</Tex>. Counting up in binary works
        just like a car&apos;s odometer, except each wheel only has 0 and 1 on it, so it rolls over after every single step:
      </p>
      <Figure title="Each bit flips half as often as the next" caption="Count from 0 to 15 with 4 bits. Each bit flips half as often as the one to its right.">
        <Odometer />
      </Figure>

      <h2>How many values fit in N bits?</h2>
      <p>
        Because each bit doubles the count, the number of values grows explosively. 4 bits hold 16 values, 8 bits hold 256, 16 bits hold
        65,536, and 32 bits hold about 4.3 billion. Remember these four sizes. The number formats in the rest of this lesson all use one of them. In the table, a name that starts with INT is a whole-number format, and FP or BF means a format with a decimal point. The next two chapters explain both.
      </p>
      <Figure title="More bits, more values" caption="Each dot is one value the bits can represent. Slide from 1 bit to 16 bits.">
        <HowManyValues />
      </Figure>
      <DataTable
        head={["Bits", "Different values", "Where you will see it"]}
        rows={[
          ["4", "16", "INT4 / FP4 weights in heavily compressed LLMs"],
          ["8", "256", "INT8 / FP8: the workhorse of efficient inference; also one byte"],
          ["16", "65,536", "FP16 / BF16: the standard format for LLM weights"],
          ["32", "≈ 4.3 billion", "FP32: the classic full-precision float; also accumulators"],
        ]}
      />
      <Callout>
        Bits are a budget. With <Tex>{"N"}</Tex> bits you get exactly <Tex>{"2^N"}</Tex> distinct patterns, no more. Every number format,
        integer or floating point, is just a different rule for which real number each pattern stands for.
      </Callout>

      <h2>Bytes, and the units of memory</h2>
      <p>
        Bits are usually handled in groups of 8, called a <strong>byte</strong>. Memory is sized in bytes, and bandwidth (how fast memory
        delivers data) is measured in bytes per second. The bigger units go up by a thousand each time:
      </p>
      <DataTable
        head={["Unit", "Bytes", "Something that size"]}
        rows={[
          ["1 byte (B)", "1", "One letter of English text, or one INT8 weight"],
          ["kilobyte (KB)", "1,000", "A short email"],
          ["megabyte (MB)", "1,000,000", "A phone photo is a few MB"],
          ["gigabyte (GB)", "10⁹", "An HD movie is a few GB; one GPU holds 80–192 GB"],
          ["terabyte (TB)", "10¹²", "A laptop drive; a GPU's memory delivers a few TB every second"],
        ]}
      />
      <Callout kind="note" title="1000 or 1024?">
        Because memory comes in powers of two, people sometimes mean 1024 by "kilo". The strict names for those are KiB, MiB and GiB
        (1 GiB = 1,073,741,824 bytes, about 7% more than 1 GB). In this course, KB/MB/GB mean powers of 1000 unless we say otherwise.
      </Callout>
      <Figure title="Models are huge next to everyday files" caption="Familiar things versus AI models, measured in bytes (log scale: each step is 10× more). Model sizes are parameters × 2 bytes (FP16).">
        <Bars log format={(v) => fmt(v, "B")} items={[
          { label: "A text message", value: 140, tone: "blue" },
          { label: "A phone photo", value: 3e6, tone: "blue" },
          { label: "An HD movie", value: 4e9, tone: "blue" },
          { label: "Llama 3 8B in FP16", value: 16e9, tone: "clay" },
          { label: "Llama 3 70B in FP16", value: 140e9, tone: "clay" },
          { label: "Llama 3.1 405B in FP16", value: 810e9, tone: "clay" },
        ]} />
      </Figure>

      <h2>Why fewer bits per number matters so much</h2>
      <p>
        A model&apos;s size in bytes is simple arithmetic:
      </p>
      <Tex block>{"\\text{bytes} = \\text{parameters} \\times \\frac{\\text{bits per parameter}}{8}"}</Tex>
      <p>
        A 70-billion-parameter model stored with 16 bits (2 bytes) per weight is <Tex>{"70 \\times 10^9 \\times 2 = 140"}</Tex> GB.
        That does not fit on a single 80 GB GPU. Store each weight in 4 bits instead and it is 35 GB, which fits comfortably.
      </p>
      <p>
        Size is only half the story. Remember from the first lesson that generating <em>each word</em> requires reading every weight from memory.
        If memory delivers about 3.35 TB per second (a top datacenter GPU, the NVIDIA H100 SXM), then just reading 140 GB once takes about
        42 milliseconds, so at most about 24 words per second for one user, however fast the arithmetic is. Halve the bits, and you halve that time.
      </p>
      <Figure title="Fewer bits, smaller model" caption="Pick a model size and a number of bits per weight. Fewer bits means less memory and less time spent just reading the weights.">
        <ModelBytes />
      </Figure>
      <Picture>
        <p>
          Picture the weights as boxes on a conveyor belt running from memory to the arithmetic units. The belt moves at a fixed speed
          (bytes per second). Making each box smaller (fewer bits per weight) gets more weights across per second, without touching the belt.
          Much of the work in AI inference is shrinking the boxes without losing what is inside them.
        </p>
      </Picture>
      <p>
          But nothing is free. Fewer bits means fewer patterns, so each number becomes less exact. How to spend a small number of bits well is the
          question of this whole lesson.
        </p>

      <h2>One last tool: a short way to write bits</h2>
      <p>
        Long strings of 0s and 1s are hard to read, so engineers often write bits in <strong>hexadecimal</strong> (base 16). Each hex digit
        stands for exactly 4 bits, using 0–9 and then A–F for 10–15. One byte is always two hex digits, written with a <code>0x</code> prefix:
        <code> 00101010</code> = <code>0x2A</code>. You will see hex in memory addresses, file dumps and format specs.
      </p>
      <Figure title="One hex digit stands for four bits" caption="The 16 hex digits and the 4 bits each one stands for. A byte is two of them side by side.">
        <HexTable />
      </Figure>

      <Quiz
        q="How many different values can 6 bits represent?"
        choices={["6", "12", "36", "64"]}
        answer={3}
        explain={<>Each bit doubles the count: 2 × 2 × 2 × 2 × 2 × 2 = 2⁶ = 64.</>}
      />
      <Quiz
        q="A 13-billion-parameter model is stored with 8 bits per weight. Roughly how much memory do the weights need?"
        choices={["1.6 GB", "13 GB", "26 GB", "104 GB"]}
        answer={1}
        explain="8 bits is 1 byte, so 13 billion weights take 13 billion bytes, about 13 GB. At 16 bits it would be 26 GB."
      />

      <Recap items={[
        <>A <strong>bit</strong> is one on/off switch. <Tex>{"N"}</Tex> bits make <Tex>{"2^N"}</Tex> patterns: 4 bits → 16, 8 → 256, 16 → 65,536.</>,
        <><strong>Binary</strong> counting gives each place twice the value of the one to its right (1, 2, 4, 8, …).</>,
        <>A <strong>byte</strong> is 8 bits. Memory is measured in bytes; bandwidth in bytes per second.</>,
        <>Model size = parameters × bits per weight ÷ 8. A 70B model is 140 GB at 16 bits, 35 GB at 4 bits.</>,
        <>Every generated word reads all the weights, so fewer bits per weight means faster inference, at the price of less exact numbers.</>,
      ]} />
      <p>Next: <em>Integer formats: INT8 and INT4</em>, the simplest way to turn bit patterns into numbers, and a trick that lets whole numbers stand in for weights like 0.47.</p>
    </>
  );
}
