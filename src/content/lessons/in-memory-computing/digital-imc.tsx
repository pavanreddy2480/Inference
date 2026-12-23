"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, DataTable, Figure, Slider, Stepper, Svg, Box, Arrow, Label, MatrixGrid, Tex, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Bars, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* =============================================================================
 * Figure 1: an SRAM array, and an ordinary read of one row.
 * ========================================================================== */
function SramArray() {
  const R = 4, C = 4;
  const bits = [[1, 0, 1, 1], [0, 1, 1, 0], [1, 1, 0, 0], [0, 0, 1, 1]];
  const row = 1;
  const x0 = 110, y0 = 60, dx = 100, dy = 50;
  return (
    <Svg w={660} h={360} label="An SRAM array: rows of cells on wordlines, columns on bitline pairs, sense amplifiers at the bottom; one wordline is raised to read a row">
      <Label x={330} y={24} size={12} tone="ink" bold>Reading row 1: raise one wordline, every column reports its bit</Label>
      {Array.from({ length: C }).map((_, c) => (
        <g key={c}>
          <line x1={x0 + c * dx - 14} x2={x0 + c * dx - 14} y1={40} y2={y0 + R * dy - 4} stroke={palette.blue} strokeWidth={1.5} />
          <line x1={x0 + c * dx + 54} x2={x0 + c * dx + 54} y1={40} y2={y0 + R * dy - 4} stroke={palette.blue} strokeWidth={1.5} strokeDasharray="4 3" />
          <Label x={x0 + c * dx - 14} y={y0 + R * dy + 10} size={11} tone="blue">BL</Label>
          <Label x={x0 + c * dx + 54} y={y0 + R * dy + 10} size={11} tone="blue">BLB</Label>
          <Box x={x0 + c * dx - 22} y={y0 + R * dy + 18} w={84} h={28} tone="plum" fill label="sense amp" size={11} />
          <Label x={x0 + c * dx + 20} y={y0 + R * dy + 66} size={13} tone="clay" bold>{bits[row][c]}</Label>
        </g>
      ))}
      {Array.from({ length: R }).map((_, r) => (
        <g key={r}>
          <line x1={50} x2={x0 + C * dx - 20} y1={y0 + r * dy + 12} y2={y0 + r * dy + 12} stroke={r === row ? palette.clay : palette.line} strokeWidth={r === row ? 3 : 1.5} />
          <Label x={40} y={y0 + r * dy + 16} anchor="end" size={11} tone={r === row ? "clay" : "muted"}>WL{r}</Label>
          {Array.from({ length: C }).map((_, c) => (
            <g key={c}>
              <rect x={x0 + c * dx} y={y0 + r * dy - 4} width={40} height={32} rx={5} fill={palette.card} />
              <rect x={x0 + c * dx} y={y0 + r * dy - 4} width={40} height={32} rx={5}
                fill={r === row ? palette.clay : palette.card} fillOpacity={r === row ? 0.2 : 1} stroke={palette.ink} strokeOpacity={0.5} />
              <Label x={x0 + c * dx + 20} y={y0 + r * dy + 17} size={13} tone="ink" bold>{bits[r][c]}</Label>
            </g>
          ))}
        </g>
      ))}
      <Label x={330} y={352} size={11}>the bits of row 1 come out at the bottom: 0 1 1 0</Label>
    </Svg>
  );
}

/* =============================================================================
 * Figure 2: open two rows at once. BL computes AND, BLB computes NOR.
 * ========================================================================== */
function TwoRowLogic() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);
  const and = a & b, nor = a | b ? 0 : 1, xor = a ^ b;
  const btn = (v: number, set: (x: number) => void, n: string) => (
    <button onClick={() => set(1 - v)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">
      cell {n} = <strong className="text-ink">{v}</strong>
    </button>
  );
  const level = (hi: number, x: number, name: string) => (
    <g>
      <rect x={x - 22} y={44} width={44} height={170} rx={6} fill={palette.sunken} stroke={palette.line} />
      <motion.rect x={x - 16} width={32} rx={4} fill={palette.blue} fillOpacity={0.55} initial={false}
        animate={{ y: hi ? 52 : 196, height: hi ? 154 : 10 }} transition={{ duration: 0.45 }} />
      <Label x={x} y={234} size={12} tone="ink" bold>{name}</Label>
      <Label x={x} y={252} size={11}>{hi ? "stays high = 1" : "pulled low = 0"}</Label>
    </g>
  );
  return (
    <div>
      <div className="flex flex-wrap gap-2 font-sans">{btn(a, setA, "A")}{btn(b, setB, "B")}</div>
      <Svg w={640} h={270} label="Two cells on the same bitline pair are read together; the true bitline gives AND, the complement bitline gives NOR">
        <Label x={150} y={30} size={12} tone="ink" bold>Two wordlines raised together</Label>
        {[["A", a, 90], ["B", b, 160]].map(([n, v, y]) => (
          <g key={n as string}>
            <line x1={40} x2={260} y1={y as number} y2={y as number} stroke={palette.clay} strokeWidth={2.5} />
            <rect x={120} y={(y as number) - 20} width={60} height={40} rx={6} fill={palette.card} />
            <rect x={120} y={(y as number) - 20} width={60} height={40} rx={6} fill={v ? palette.blue : palette.card} fillOpacity={v ? 0.35 : 1} stroke={palette.ink} strokeOpacity={0.5} />
            <Label x={150} y={(y as number) + 5} size={13} tone="ink" bold>{`${n}=${v}`}</Label>
          </g>
        ))}
        {level(and, 360, "BL")}
        {level(nor, 450, "BLB")}
        <Label x={540} y={80} anchor="start" size={12} tone="ink" bold>AND = {and}</Label>
        <Label x={540} y={100} anchor="start" size={11}>from BL</Label>
        <Label x={540} y={140} anchor="start" size={12} tone="ink" bold>NOR = {nor}</Label>
        <Label x={540} y={160} anchor="start" size={11}>from BLB</Label>
        <Label x={540} y={200} anchor="start" size={12} tone="clay" bold>XOR = {xor}</Label>
        <Label x={540} y={220} anchor="start" size={11}>neither AND</Label>
        <Label x={540} y={236} anchor="start" size={11}>nor NOR</Label>
      </Svg>
    </div>
  );
}

/* =============================================================================
 * Figure 3: bit-serial addition, one number per column.
 * ========================================================================== */
const A = [5, 3, 7, 2];
const B = [3, 6, 1, 2];
const bit = (v: number, k: number) => (v >> k) & 1;
const ADD_STEPS = [
  { title: "Layout: one number per column, bits down the rows", text: <>The four values of A sit in four columns, bit 0 in the top row and bit 3 in the bottom row. B is stored the same way in the next block of rows, and S (the answer) gets its own empty rows. This sideways layout is called <strong>transposed</strong>.</> },
  { title: "Cycle 1: add bit 0 in every column at once", text: <>Rows a0 and b0 are opened together. Each column&apos;s bitlines give AND and NOR, a little logic below the sense amps forms the sum bit (XOR) and the carry, and the sum bit is written into row s0. The carry waits in a one-bit latch under the column.</> },
  { title: "Cycle 2: add bit 1", text: <>The same operation one row down, now including the carry from the latch. Notice that every column does its own addition in the same cycle.</> },
  { title: "Cycle 3: add bit 2", text: <>Still one row pair per cycle. The work per cycle does not depend on how many columns there are.</> },
  { title: "Cycle 4: add bit 3, done", text: <>After 4 cycles all four sums are finished: 8, 9, 8, 4. A real cache sub-array has hundreds of columns, and a whole cache has many sub-arrays, so the same 4 cycles would finish tens of thousands of additions.</> },
];

function BitSerialAdd() {
  return (
    <Stepper steps={ADD_STEPS} render={(s) => {
      const k = s - 1;
      const sums = A.map((a, i) => a + B[i]);
      const carry = (c: number, kk: number) => {
        const m = (1 << (kk + 1)) - 1;
        return ((A[c] & m) + (B[c] & m)) >> (kk + 1);
      };
      const cell = 32;
      return (
        <Svg w={640} h={270} label="Bit-serial addition across four columns">
          {[["A", A, 60, undefined], ["B", B, 230, undefined], ["S = A + B", sums, 400, true]].map(([name, vals, x, isS]) => (
            <g key={name as string}>
              <MatrixGrid x={x as number} y={60} rows={4} cols={4} cell={cell} label={name as string}
                values={(r, c) => (isS ? (r <= k ? bit((vals as number[])[c], r) : "·") : bit((vals as number[])[c], r))}
                hl={(r) => (isS ? (r === k ? "sage" : r < k ? "teal" : undefined) : r === k ? "clay" : undefined)} />
              {(vals as number[]).map((v, c) => (
                <Label key={c} x={(x as number) + c * cell + 15} y={208} size={11} tone="ink">{isS && k < 3 ? "?" : v}</Label>
              ))}
            </g>
          ))}
          <Label x={50} y={212} anchor="end" size={11}>value</Label>
          {[0, 1, 2, 3].map((r) => <Label key={r} x={50} y={80 + r * cell} anchor="end" size={11}>bit {r}</Label>)}
          <MatrixGrid x={400} y={222} rows={1} cols={4} cell={cell}
            values={(_, c) => (k >= 0 ? carry(c, k) : "·")} hl={() => (k >= 0 ? "ochre" : undefined)} />
          <Label x={390} y={242} anchor="end" size={11}>carry latch</Label>
          <Label x={60} y={258} anchor="start" size={12} tone="ink" bold>{k < 0 ? "No operation yet" : `Cycle ${s}: row pair ${k}, all 4 columns together`}</Label>
        </Svg>
      );
    }} />
  );
}

/* =============================================================================
 * Figure 4: precision vs parallelism for bit-serial arithmetic.
 * ========================================================================== */
function Throughput() {
  const [bits, setBits] = useState(8);
  const [lanes, setLanes] = useState(8192);
  const addCycles = bits + 1;
  const mulCycles = bits * bits + 3 * bits;
  const ghz = 2;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Operand precision" value={bits} min={2} max={16} onChange={setBits} format={(v) => `${v} bit`} />
        <Slider label="Columns working" value={lanes} min={256} max={65536} step={256} onChange={setLanes} format={(v) => fmt(v)} />
      </div>
      <Stats items={[["Add takes", `≈ ${addCycles} cycles`], ["Multiply takes", `≈ ${mulCycles} cycles`], ["Multiplies per cycle", (lanes / mulCycles).toFixed(0)], [`At ${ghz} GHz`, `${fmt((lanes / mulCycles) * ghz * 1e9)} mul/s`]]} />
      <p className="mt-2 text-center text-xs text-muted">Cycle counts follow the rough rule n + 1 for an add and n² + 3n for a multiply (illustrative); exact numbers depend on the design.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 5: weight-stationary digital CIM macro, worked example.
 * One column: weights w = [2,3,1,2]; inputs x = [1,3,2,1] (2-bit), fed bit by bit.
 * ========================================================================== */
const W = [2, 3, 1, 2];
const X = [1, 3, 2, 1];
const MAC_STEPS = [
  { title: "The weights sit in the column and never move", text: <>Four weights, 2, 3, 1 and 2, are stored in one column of the array. The inputs are 1, 3, 2 and 1. We want the dot product 2·1 + 3·3 + 1·2 + 2·1 = 15.</> },
  { title: "Cycle 1: send bit 0 of every input", text: <>The lowest bits of the inputs are 1, 1, 0, 1. Each row&apos;s gate passes its weight if the input bit is 1 and passes 0 otherwise (a 1-bit multiply is just AND). The adder tree adds 2 + 3 + 0 + 2 = <strong>7</strong>. The accumulator holds 7.</> },
  { title: "Cycle 2: send bit 1, and weight it by 2", text: <>The next bits are 0, 1, 1, 0. The tree adds 0 + 3 + 1 + 0 = <strong>4</strong>. This bit is worth 2, so the accumulator shifts it left one place (4 → 8) and adds: 7 + 8 = <strong>15</strong>. Two cycles for 2-bit inputs; 8-bit inputs would take 8.</> },
];

function MacroSteps() {
  return (
    <Stepper steps={MAC_STEPS} render={(s) => {
      const k = s - 1;
      const xb = X.map((x) => (k >= 0 ? bit(x, k) : null));
      const passed = W.map((w, i) => (xb[i] === null ? null : xb[i] ? w : 0));
      const treeSum = passed.every((p) => p !== null) ? (passed as number[]).reduce((a, b) => a + b, 0) : null;
      const acc = s === 0 ? 0 : s === 1 ? 7 : 15;
      return (
        <Svg w={640} h={330} label="A weight-stationary digital compute-in-memory column: input bits on the rows, AND gates, an adder tree and a shift-accumulator">
          <Label x={70} y={24} size={12} tone="ink" bold>input bit</Label>
          <Label x={250} y={24} size={12} tone="ink" bold>stored weight</Label>
          <Label x={370} y={24} size={12} tone="ink" bold>AND</Label>
          {W.map((w, i) => {
            const y = 40 + i * 50;
            return (
              <g key={i}>
                <Label x={20} y={y + 22} anchor="start" size={11}>x{i}={X[i]}</Label>
                <rect x={60} y={y + 4} width={28} height={28} rx={5} fill={xb[i] ? palette.clay : palette.sunken} fillOpacity={xb[i] ? 0.4 : 1} stroke={palette.line} />
                <Label x={74} y={y + 23} size={13} tone="ink" bold>{xb[i] === null ? "·" : xb[i]}</Label>
                <line x1={90} x2={225} y1={y + 18} y2={y + 18} stroke={xb[i] ? palette.clay : palette.line} strokeWidth={xb[i] ? 2.5 : 1.5} />
                <rect x={225} y={y} width={50} height={36} rx={6} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} />
                <Label x={250} y={y + 23} size={14} tone="ink" bold>{w}</Label>
                <line x1={275} x2={350} y1={y + 18} y2={y + 18} stroke={palette.line} strokeWidth={1.5} />
                <rect x={350} y={y + 4} width={40} height={28} rx={14} fill={palette.card} stroke={palette.ink} strokeOpacity={0.5} />
                <Label x={370} y={y + 23} size={12} tone="ink" bold>{passed[i] === null ? "·" : passed[i]}</Label>
                <line x1={390} x2={440} y1={y + 18} y2={130} stroke={palette.muted} strokeWidth={1.2} />
              </g>
            );
          })}
          <Box x={440} y={106} w={80} h={48} tone="teal" fill label="adder" sub="tree" size={12} />
          <Label x={480} y={178} size={13} tone="ink" bold>{treeSum === null ? "·" : `= ${treeSum}`}</Label>
          <Arrow x1={480} y1={186} x2={480} y2={222} />
          <Box x={410} y={226} w={140} h={50} tone="sage" fill label="shift + accumulate" sub={s === 2 ? "7 + (4 × 2)" : s === 1 ? "0 + 7" : "empty"} size={12} />
          <Label x={480} y={306} size={14} tone="clay" bold>accumulator = {acc}</Label>
          <Label x={160} y={306} size={11}>{k < 0 ? "no input bits sent yet" : `cycle ${s}: bit ${k} of each input on the rows`}</Label>
        </Svg>
      );
    }} />
  );
}

/* =============================================================================
 * Figure 6: capacity. On-chip SRAM vs the weights of real models (log scale).
 * ========================================================================== */
function Capacity() {
  return (
    <Bars log format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(0)} GB` : `${v} MB`)} items={[
      { label: "H100 L2 cache (SRAM)", value: 50, tone: "blue" },
      { label: "Groq LPU chip: all of its SRAM", value: 230, tone: "blue" },
      { label: "d-Matrix Corsair card: SRAM 'performance memory'", value: 2000, tone: "blue" },
      { label: "Llama 3 8B weights at INT8", value: 8000, tone: "clay" },
      { label: "Llama 3 70B weights at INT8", value: 70000, tone: "clay" },
    ]} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended on a frustration. DRAM has enormous bandwidth hiding inside it, but it is built in a process that makes
        logic slow, so processing-in-DRAM gets weak compute. What if we tried the same trick in a memory that is made of fast logic
        transistors to begin with? That memory exists, and every chip already has lots of it: <strong>SRAM</strong>, the memory used for caches,
        register files and GPU shared memory.
      </p>
      <p>
        <strong>Digital in-memory computing</strong> (digital IMC, also called digital compute-in-memory or CIM) adds a little logic inside or right beside an
        SRAM array, so that reading it produces a <em>computed</em> result, such as a dot product, instead of raw bits. Everything stays exact binary logic.
        In this chapter you will build it from the memory cell up: first an ordinary SRAM read, then logic on the bitlines, then two complete ways to
        do arithmetic in the array, with small examples you can check by hand. Then we look at real chips and at the one limit that decides where
        this idea can go.
      </p>

      <h2>How an ordinary SRAM read works</h2>
      <p>
        An SRAM cell stores one bit in two tiny inverters wired in a loop: each one&apos;s output feeds the other&apos;s input, so the pair holds either
        0 or 1 for as long as power is on. Two more transistors connect the loop to the outside world, so the classic cell has six transistors and is called
        <strong> 6T</strong>. (A DRAM cell needs only one transistor and one capacitor, which is why DRAM is far denser.)
      </p>
      <p>
        Cells are arranged in a grid. Each <strong>row</strong> shares a wire called the <strong>wordline</strong> (WL); raising it connects every cell in that row. Each
        <strong> column</strong> shares a pair of wires called <strong>bitlines</strong>: BL, which carries the bit, and BLB (bitline-bar), which carries its opposite.
        To read, both bitlines are first charged high. Then one wordline is raised. A cell holding 1 pulls BLB down a little; a cell holding 0 pulls BL down.
        The <strong>sense amplifier</strong> at the bottom of each column sees which line dropped and reports the bit.
      </p>
      <Figure title="One wire reads a whole row" caption="Notice that raising one wordline (clay) reads the whole row at once: every column reports its bit in the same cycle. That built-in parallelism is what in-memory computing exploits.">
        <SramArray />
      </Figure>

      <h2>Two rows at once: logic on the bitline</h2>
      <p>
        Here is the key trick, a cousin of opening three DRAM rows at once. What happens if you raise <em>two</em> wordlines at the same time, so two cells in the same column share the bitlines?
      </p>
      <ul>
        <li>BL is pulled down if <em>either</em> cell holds 0. It stays high only if both hold 1. So BL reads out <strong>A AND B</strong>.</li>
        <li>BLB is pulled down if either cell holds 1. It stays high only if both hold 0. So BLB reads out <strong>A NOR B</strong>.</li>
        <li>If neither line stayed high, the bits differ: that is <strong>A XOR B</strong>, which one extra gate below the sense amplifier can produce.</li>
      </ul>
      <p>
        AND, NOR and XOR are enough to build an adder, and adders are enough to build a multiplier. So a plain memory read, done on two rows at once, has
        become a logic operation on every column of the array in parallel.
      </p>
      <Figure title="Open two rows and the wire does logic" caption="Click the two cells. BL stays high only when both are 1 (AND); BLB stays high only when both are 0 (NOR). Try all four combinations.">
        <TwoRowLogic />
      </Figure>
      <Callout kind="note">
        Opening two rows of a standard 6T array can disturb the cells (a strongly pulled bitline may flip one), so real designs usually use cells with a separate
        read port (8T cells), lower the wordline voltage, or put a small gate next to each cell instead. The principle is the same.
      </Callout>

      <h2>Style 1: bit-serial, one number per column</h2>
      <p>
        The first way to do arithmetic with this trick stores each number <em>down</em> a column, one bit per row, instead of along a row as a normal memory
        would. Then one cycle can process one bit position of every number in the array at once. Adding two 4-bit numbers takes four cycles, one per bit,
        just like adding by hand from right to left, but every column does its own addition in the same four cycles.
      </p>
      <Figure title="One bit per cycle, every column at once" caption="Step through the cycles. Each cycle opens one row of A and the matching row of B (clay) and writes one sum bit (sage). Notice all four columns move together, and the carry waits in the latch.">
        <BitSerialAdd />
      </Figure>
      <p>
        Research groups proposed turning a processor&apos;s existing cache into this kind of giant parallel calculator: <strong>Compute Caches</strong> (Aga and
        colleagues, HPCA 2017) and <strong>Neural Cache</strong> (Eckert and colleagues, ISCA 2018), which ran neural-network layers inside a server CPU&apos;s
        last-level cache. The cache stays a cache most of the time and becomes a vector processor with tens of thousands of lanes when asked.
      </p>
      <p>
        The price is time. An <Tex>{"n"}</Tex>-bit add takes about <Tex>{"n"}</Tex> cycles, and a multiply, which is a series of shifted adds, about{" "}
        <Tex>{"n^2"}</Tex> cycles. The gift is flexibility: precision is a loop count. A 4-bit multiply takes roughly a quarter of the cycles of an 8-bit one, and any odd width is allowed,
        which fits well with the low-bit formats from <em>Training with rounding: QAT and below 4 bits</em>.
      </p>
      <Figure title="Slow per sum, fast in bulk" caption="Drag the precision from 8 to 4 bits and notice the multiply time drop by more than half. Then drag the columns: parallelism, not speed per operation, is where the throughput comes from.">
        <Throughput />
      </Figure>

      <h2>Style 2: weights stay put, inputs stream in</h2>
      <p>
        For inference there is a better layout. The weights of a layer do not change between requests, so store them in the array once and leave them there
        (this is the <strong>weight-stationary</strong> idea from <em>How a systolic array computes</em>, now inside the memory). The inputs, which change every time, are fed in
        <strong> one bit at a time</strong> on the rows.
      </p>

      <Picture3D scene="addertree" title="The adders come to the weights" caption="Follow the lines from the cells at the back to the one large block at the front." />
      <p>
        Multiplying a stored weight by a single input bit is easy: if the bit is 1 the answer is the weight, and if it is 0 the answer is 0. That is an AND gate.
        So each row gets a small AND (or NOR) gate next to its cell, an <strong>adder tree</strong> under the column adds up everything the gates let through, and a
        <strong> shift-and-accumulate</strong> register combines the cycles, giving each input bit its place value (×1, ×2, ×4, …).
      </p>
      <Figure title="The weights stay and the bits stream in" caption="Step through a 4-row dot product. Notice that the weights (blue) never move: only the input bits change from cycle to cycle, and the accumulator ends at 15, the exact answer.">
        <MacroSteps />
      </Figure>
      <p>
        In a real macro each weight has several bits, stored in neighbouring columns; each column computes its own partial sum, and one more shift-and-add combines
        the columns. The general rule for <Tex>{"B_x"}</Tex>-bit inputs is:
      </p>
      <Tex block>{"y = \\sum_{k=0}^{B_x-1} 2^k \\sum_i w_i \\, x_i^{(k)}"}</Tex>
      <p>
        where <Tex>{"x_i^{(k)}"}</Tex> is bit <Tex>{"k"}</Tex> of input <Tex>{"i"}</Tex>. The inner sum is what the adder tree does in one cycle; the outer sum is
        the shift-and-accumulate over <Tex>{"B_x"}</Tex> cycles. Nothing is approximate: this is ordinary binary arithmetic, rearranged so the weights never travel.
      </p>
      <Picture>
        <p>
          A tall bookcase of weights, one per shelf. Each cycle, a row of lamps along the left switches on or off (the input bits). Every lit shelf pushes its
          weight down a funnel (the adder tree), and a counter at the bottom adds the total, doubling the value of each new round. The books never leave the shelves.
        </p>
      </Picture>

      <h3>Why this saves energy</h3>
      <p>
        In a conventional accelerator, a weight sits in a big SRAM buffer and is read out over a bus to a separate MAC array every time it is used. In digital IMC
        the &quot;read&quot; and the &quot;multiply&quot; happen in the same place, and the wires from the cells to the gates are micrometres long. The costly part that remains is
        the adder tree. Even a read from a big on-chip SRAM costs several times more than the multiply-add that uses it, and digital IMC attacks exactly that.
      </p>

      <h2>Real chips</h2>
      <DataTable
        head={["Chip", "What it is", "Published numbers (vendor or paper)"]}
        rows={[
          ["TSMC test macro (ISSCC 2021, 22 nm)", "256 inputs × 16 slices of 4-bit weights; each 6T cell feeds a NOR gate (an AND in disguise), inputs bit-serial, adder tree per slice", "89 TOPS/W and 16.3 TOPS/mm² in the paper's title, measured on the macro alone"],
          ["Axelera Metis (edge AI chip)", "An accelerator whose matrix cores use digital in-memory compute", "About 214 TOPS INT8 (vendor peak), about 15 TOPS/W claimed"],
          ["d-Matrix Corsair (datacenter card, 6 nm)", "8 chiplets of digital in-memory compute on SRAM, plus LPDDR5X for capacity", "2 GB of SRAM per card, 150 TB/s, 2,400 TFLOP/s 8-bit peak, up to 256 GB LPDDR5X; vendor claims are preliminary"],
        ]}
      />
      <p>
        Treat the efficiency numbers with care. A macro figure such as 89 TOPS/W counts only the array: no data loading, no control, no off-chip memory, and usually at
        low precision. Whole-chip figures are lower, and they depend heavily on whether the model fits on the chip.
      </p>

      <h2>The limit that decides everything: capacity</h2>
      <p>
        Digital IMC only saves weight movement for weights that <em>live</em> in the array. And SRAM is big: six (or eight) transistors per bit, plus, in a CIM macro, gates and adder trees
        that take space away from storage. A DRAM die holds many times more bits per square millimetre.
      </p>
      <p>
        Do the sum for a real model. Llama 3 70B at INT8 is about 70 GB of weights. A Corsair card holds 2 GB of SRAM, so just holding the weights needs 70 ÷ 2 = 35 cards,
        before any KV cache. That is how d-Matrix pitches it: a rack of cards with the model spread across all of them (the same strategy Groq uses with 230 MB per chip, as you saw in
        <em> Cerebras, Groq and SambaNova</em>). Anything that does not fit is streamed in from LPDDR or HBM, and for those bytes the memory wall is back.
      </p>
      <Figure title="Model weights are far bigger than on-chip memory" caption="Log scale: each step to the right is ×10. Notice the gap between the blue bars (SRAM on one chip or card) and the clay bars (real model weights).">
        <Capacity />
      </Figure>
      <Quiz
        q="A digital IMC chip is very efficient on a 7B-parameter model that fits in its SRAM across a few cards. You load a model ten times larger on the same number of cards. What happens?"
        choices={[
          "Efficiency stays the same, because the in-memory arithmetic is exact",
          "Most weights no longer fit in the arrays, so they must be streamed from external memory every step, and speed and efficiency fall back towards an ordinary accelerator's",
          "The chip automatically compresses the weights by 10×",
        ]}
        answer={1}
        explain="Exactness is not the issue; location is. The whole benefit comes from weights being stored where they are used. Weights streamed in from LPDDR or HBM pay the full trip, and the arrays spend time waiting to be refilled."
      />

      <h2>Strengths, limits and verdict</h2>
      <DataTable
        head={["Strengths", "Limits"]}
        rows={[
          ["Exact results: no noise, no retraining, no converters", "SRAM is large per bit, so capacity per chip is small"],
          ["Built from ordinary logic, so it improves with every process node", "Gates and adder trees take area from storage"],
          ["Precision is flexible: run as many bit-cycles as you need", "Bit-serial inputs cost cycles; 8-bit inputs take 8 passes"],
          ["Fits well with low-bit weights (4-bit, ternary)", "Models bigger than the on-chip SRAM bring the memory wall back"],
        ]}
      />
      <Analogy>
        <p>
          Digital IMC is like giving every bookshelf in a small, very fast library its own calculator. Looking things up and calculating become one step. But the
          library is small: when you need a book it does not own, you are back to waiting for interlibrary loan.
        </p>
      </Analogy>
      <Callout kind="warn" title="Honest verdict">
        Digital IMC is the most practical in-memory approach today: it is exact, it works in standard processes, and it is shipping in real products (edge chips such as
        Axelera Metis, and datacenter cards such as d-Matrix Corsair). Its efficiency claims are strongest at the macro level and at low precision. For large language
        models the binding constraint is SRAM capacity, so these systems either target small models or spread a large one over many chips.
      </Callout>
      <Quiz
        q="In the weight-stationary macro, why are the inputs fed one bit at a time rather than as whole 8-bit numbers?"
        choices={[
          "Because SRAM cannot store 8-bit numbers",
          "Because multiplying a weight by a single bit is only an AND gate, which is tiny enough to put beside every cell; the place value is restored later by shift-and-add",
          "Because bit-serial input is more accurate than parallel input",
        ]}
        answer={1}
        explain="A full 8×8 multiplier beside every weight would be enormous. A one-bit AND is a couple of transistors. Paying 8 cycles instead of 1 buys a design where every cell can take part in the arithmetic."
      />

      <Recap items={[
        <>Raising two wordlines makes a bitline compute AND (and its partner NOR), so an SRAM read can become logic on every column at once.</>,
        <>Bit-serial style stores numbers down columns and processes one bit position per cycle across thousands of columns: slow per operation, massively parallel, any precision.</>,
        <>Weight-stationary macros keep weights in the cells, stream input bits on the rows, AND them with the weights and sum with an adder tree plus shift-and-accumulate.</>,
        <>Results are exact, the logic scales with the process node, and real products ship (Axelera Metis, d-Matrix Corsair).</>,
        <>The binding limit is SRAM capacity: a 70B model needs tens of gigabytes, far more than any one chip holds.</>,
      ]} />
      <p>
        Next: <em>Analog in-memory computing</em>, which drops the gates and adder trees too, and lets the physics of the cells do the multiplying and adding.
      </p>
    </>
  );
}
