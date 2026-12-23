"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, MatrixGrid, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { EnergyCubes } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * 1. Adding by hand: the ripple-carry adder.
 * ------------------------------------------------------------------------- */
const A = [0, 1, 1, 0]; // 6, MSB first
const B = [0, 1, 1, 1]; // 7
function rippleSteps() {
  // column i from the right (LSB) = index 3-i
  const sums: (number | null)[] = [null, null, null, null];
  const carries: number[] = [0, 0, 0, 0, 0]; // carry INTO column k (k from right), carries[0]=0
  const out: { sums: (number | null)[]; carry: number[] }[] = [];
  for (let k = 0; k < 4; k++) {
    const idx = 3 - k;
    const s = A[idx] + B[idx] + carries[k];
    sums[idx] = s % 2;
    carries[k + 1] = s >= 2 ? 1 : 0;
    out.push({ sums: [...sums], carry: [...carries] });
  }
  return out;
}
const RIPPLE = rippleSteps();

function RippleAdder() {
  const steps = [
    { title: "Two 4-bit numbers", text: <>0110 (6) + 0111 (7). Like school addition, we start at the right-hand column.</> },
    ...RIPPLE.map((_, k) => ({
      title: `Column ${k + 1} (worth ${2 ** k})`,
      text: k === 0
        ? <>0 + 1 = 1, no carry. One small circuit, a <strong>full adder</strong>, handles one column: two bits plus a carry in, giving a sum bit and a carry out.</>
        : <>{A[3 - k]} + {B[3 - k]} + carry {RIPPLE[k - 1].carry[k]} → write {RIPPLE[k].sums[3 - k]}, carry {RIPPLE[k].carry[k + 1]}. Each column must wait for the carry from its right-hand neighbour.</>,
    })),
    { title: "Result: 1101 = 13", text: <>Four full adders in a row, one per bit. An 8-bit adder needs 8, a 32-bit adder 32: the cost of adding grows in a <strong>straight line</strong> with the number of bits.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = Math.min(s, 4); // columns done
      const st = k > 0 ? RIPPLE[k - 1] : { sums: [null, null, null, null], carry: [0, 0, 0, 0, 0] };
      const colX = (idx: number) => 170 + idx * 90;
      return (
        <Svg w={620} h={250} label="A 4-bit ripple carry adder adding 0110 and 0111 column by column">
          <Label x={70} y={62} size={13} tone="ink" bold>A = 6</Label>
          <Label x={70} y={104} size={13} tone="ink" bold>B = 7</Label>
          <Label x={70} y={200} size={13} tone="ink" bold>A + B</Label>
          {[0, 1, 2, 3].map((idx) => {
            const active = s >= 1 && s <= 4 && idx === 4 - s;
            const carryIn = st.carry[3 - idx];
            return (
              <g key={idx}>
                <Label x={colX(idx)} y={30} size={11}>{`×${2 ** (3 - idx)}`}</Label>
                <text x={colX(idx)} y={66} textAnchor="middle" fontSize={20} fontFamily="var(--font-code)" fill={palette.ink}>{A[idx]}</text>
                <text x={colX(idx)} y={108} textAnchor="middle" fontSize={20} fontFamily="var(--font-code)" fill={palette.ink}>{B[idx]}</text>
                <motion.rect x={colX(idx) - 32} y={124} width={64} height={46} rx={10} stroke={palette.plum} strokeWidth={1.5}
                  animate={{ fill: active ? palette.plum : palette.card, fillOpacity: active ? 0.25 : 1 }} />
                <text x={colX(idx)} y={152} textAnchor="middle" fontSize={11} fill={palette.ink}>full adder</text>
                <motion.text x={colX(idx)} y={206} textAnchor="middle" fontSize={22} fontWeight={700} fontFamily="var(--font-code)" fill={palette.clay}
                  animate={{ opacity: st.sums[idx] === null ? 0 : 1 }}>{st.sums[idx] ?? 0}</motion.text>
                {idx > 0 && (
                  <g>
                    <motion.path d={`M ${colX(idx) - 32} 147 L ${colX(idx - 1) + 34} 147`} stroke={palette.ochre} strokeWidth={2} markerEnd="url(#arrow)"
                      animate={{ opacity: 3 - idx < k ? 1 : 0.2 }} />
                    <motion.text x={(colX(idx) + colX(idx - 1)) / 2} y={140} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ochre}
                      animate={{ opacity: 3 - idx < k ? 1 : 0 }}>{`carry ${carryIn === undefined ? 0 : st.carry[4 - idx]}`}</motion.text>
                  </g>
                )}
              </g>
            );
          })}
          <line x1={120} x2={500} y1={180} y2={180} stroke={palette.line} />
          <Label x={310} y={240} size={11}>carries ripple right to left, one column at a time</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Multiplying by hand: partial products.
 * ------------------------------------------------------------------------- */
const MA = [1, 0, 1, 1]; // 11
const MB = [1, 1, 0, 1]; // 13
function LongMultiply() {
  // rows: for each bit of MB from the right, row = MA if bit==1 else 0000, shifted
  const rows = [3, 2, 1, 0].map((j) => MA.map((a) => a & MB[j]));
  const steps = [
    { title: "11 × 13 in binary", text: "1011 × 1101. Binary long multiplication is simpler than decimal: each digit of the bottom number is either 0 or 1." },
    ...rows.map((r, i) => ({
      title: `Partial product ${i + 1}`,
      text: <>Bit {i + 1} of 1101 (from the right) is <strong>{MB[3 - i]}</strong>, so this row is {MB[3 - i] ? "a copy of 1011" : "all zeros"}, shifted left by {i}. Each of its 4 bits is one AND gate: a AND b is 1 only if both are 1.</>,
    })),
    { title: "Add the rows: 10001111 = 143", text: <>4 rows × 4 bits = <strong>16 AND gates</strong>, then a tree of adders to sum the rows. For n-bit numbers it is n × n: the cost of multiplying grows with the <strong>square</strong> of the width.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const cell = 30, x0 = 330, y0 = 70;
      return (
        <Svg w={620} h={290} label="Binary long multiplication showing shifted partial products">
          {MA.map((b, i) => <text key={"a" + i} x={x0 + (i + 4) * cell} y={30} textAnchor="middle" fontSize={18} fontFamily="var(--font-code)" fill={palette.ink}>{b}</text>)}
          <text x={x0 + 2.5 * cell} y={56} textAnchor="middle" fontSize={18} fill={palette.ink}>×</text>
          {MB.map((b, i) => <text key={"b" + i} x={x0 + (i + 4) * cell} y={56} textAnchor="middle" fontSize={18} fontFamily="var(--font-code)" fill={palette.ink}
            fontWeight={s >= 1 && s <= 4 && i === 4 - s ? 800 : 400}>{b}</text>)}
          <line x1={x0 + 3.5 * cell} x2={x0 + 7.6 * cell} y1={64} y2={64} stroke={palette.line} />
          {rows.map((r, i) => r.map((b, j) => {
            const col = 4 + j - i;
            return (
              <motion.g key={`${i}-${j}`} animate={{ opacity: s > i ? 1 : 0 }}>
                <rect x={x0 + col * cell - 13} y={y0 + i * 32 + 2} width={26} height={26} rx={5} fill={palette.clay} fillOpacity={b ? 0.3 : 0.06} stroke={palette.clay} strokeOpacity={0.5} />
                <text x={x0 + col * cell} y={y0 + i * 32 + 21} textAnchor="middle" fontSize={16} fontFamily="var(--font-code)" fill={palette.ink}>{b}</text>
              </motion.g>
            );
          }))}
          <motion.g animate={{ opacity: s >= 5 ? 1 : 0 }}>
            <line x1={x0 + 0.5 * cell} x2={x0 + 7.6 * cell} y1={y0 + 132} y2={y0 + 132} stroke={palette.line} />
            {[1, 0, 0, 0, 1, 1, 1, 1].map((b, i) => <text key={i} x={x0 + i * cell} y={y0 + 160} textAnchor="middle" fontSize={18} fontWeight={700} fontFamily="var(--font-code)" fill={palette.clay}>{b}</text>)}
          </motion.g>
          <MatrixGrid x={40} y={70} rows={4} cols={4} cell={34} hl={(r) => (s > r ? "clay" : undefined)} label="AND gates used" />
          <Label x={108} y={232} size={12} tone="ink" bold>{Math.min(s, 4) * 4} of 16</Label>
          <Label x={310} y={280} size={11}>each square on the left is one AND gate making one bit of one row</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Area grows with width²: compare formats.
 * ------------------------------------------------------------------------- */
const FORMATS = [
  { name: "FP4 E2M1", n: 2, kind: "float" },
  { name: "INT4", n: 4, kind: "int" },
  { name: "FP8 E5M2", n: 3, kind: "float" },
  { name: "FP8 E4M3", n: 4, kind: "float" },
  { name: "INT8", n: 8, kind: "int" },
  { name: "BF16", n: 8, kind: "float" },
  { name: "FP16", n: 11, kind: "float" },
  { name: "FP32", n: 24, kind: "float" },
];

function MultiplierArea() {
  const [sel, setSel] = useState(6);
  const f = FORMATS[sel];
  const cell = Math.floor(230 / f.n);
  const maxN2 = 24 * 24;
  return (
    <div>
      <Svg w={620} h={330} label="Partial product array for the selected multiplier width next to relative multiplier size of each format">
        <MatrixGrid x={20 + (230 - cell * f.n) / 2} y={44} rows={f.n} cols={f.n} cell={cell} hl={() => "clay"} label={`${f.name}: ${f.n}×${f.n} grid`} />
        <Label x={135} y={44 + 230 + 22} size={12} tone="ink" bold>{f.n * f.n} AND gates + adder tree</Label>
        {FORMATS.map((x, i) => {
          const y = 28 + i * 34, w = (x.n * x.n / maxN2) * 190;
          return (
            <g key={x.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`Select ${x.name}`}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(i); } }}>
              <rect x={290} y={y - 3} width={320} height={30} rx={6} fill={i === sel ? palette.clay : "transparent"} fillOpacity={0.08} />
              <Label x={298} y={y + 16} anchor="start" size={12} tone="ink" bold={i === sel}>{x.name}</Label>
              <motion.rect x={378} y={y + 2} height={20} rx={4} initial={false} animate={{ width: Math.max(w, 3) }} fill={palette.clay} fillOpacity={i === sel ? 0.6 : 0.25} stroke={palette.clay} />
              <Label x={384 + Math.max(w, 3)} y={y + 16} anchor="start" size={11}>{x.n * x.n}</Label>
            </g>
          );
        })}
        <Label x={450} y={316} size={11}>significand width² ≈ relative multiplier size</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Floating-point multiply vs add pipelines.
 * ------------------------------------------------------------------------- */
function FloatPipelines() {
  return (
    <Choice3 />
  );
}
function Choice3() {
  const [op, setOp] = useState<"mul" | "add">("mul");
  const mul = [
    ["Split", "sign · exponent · significand", "blue"],
    ["Multiply significands", "the n×n grid (big)", "clay"],
    ["Add exponents", "a small adder", "sage"],
    ["Normalise + round", "shift by ≤ 1, round", "plum"],
  ] as const;
  const add = [
    ["Compare exponents", "which number is bigger?", "blue"],
    ["Align", "shift the smaller one right", "ochre"],
    ["Add significands", "a small adder", "sage"],
    ["Normalise + round", "count zeros, shift, round", "plum"],
  ] as const;
  const st = op === "mul" ? mul : add;
  return (
    <div>
      <Choice value={op} onChange={setOp} options={[{ value: "mul", label: "Float multiply" }, { value: "add", label: "Float add" }]} />
      <Svg w={640} h={150} label="The stages of a floating point multiply or add">
        {st.map(([t, sub, tone], i) => (
          <g key={op + i}>
            <motion.g initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.15 }}>
              <Box x={10 + i * 158} y={40} w={136} h={62} label={t} sub={sub} tone={tone as Tone} fill size={12} />
            </motion.g>
            {i < 3 && <Arrow x1={146 + i * 158} y1={71} x2={166 + i * 158} y2={71} />}
          </g>
        ))}
        <Label x={320} y={130} size={12} tone="ink">
          {op === "mul" ? "Expensive part: the significand multiplier. Exponents are just added." : "No big multiplier, but shifting and normalising make it far costlier than an integer add."}
        </Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Energy per operation (Horowitz, ISSCC 2014, 45 nm).
 * ------------------------------------------------------------------------- */
const ENERGY: { name: string; pj: number; tone: Tone; label?: string }[] = [
  { name: "INT8 add", pj: 0.03, tone: "blue" },
  { name: "INT32 add", pj: 0.1, tone: "blue" },
  { name: "FP16 add", pj: 0.4, tone: "blue" },
  { name: "FP32 add", pj: 0.9, tone: "blue" },
  { name: "INT8 multiply", pj: 0.2, tone: "clay" },
  { name: "FP16 multiply", pj: 1.1, tone: "clay" },
  { name: "INT32 multiply", pj: 3.1, tone: "clay" },
  { name: "FP32 multiply", pj: 3.7, tone: "clay" },
  { name: "SRAM read, 8 KB (64 bit)", pj: 10, tone: "ochre" },
  { name: "SRAM read, 32 KB (64 bit)", pj: 20, tone: "ochre" },
  { name: "SRAM read, 1 MB (64 bit)", pj: 100, tone: "ochre" },
  { name: "DRAM read (64 bit)", pj: 1300, tone: "ochre", label: "1300–2600" },
];

function EnergyChart() {
  const lo = Math.log10(0.02), hi = Math.log10(3000);
  const X = (v: number) => 200 + ((Math.log10(v) - lo) / (hi - lo)) * 330;
  const n = ENERGY.length;
  return (
    <Svg w={640} h={n * 28 + 44} label="Energy per operation on a log scale: arithmetic versus memory access">
      {[0.1, 1, 10, 100, 1000].map((v) => (
        <g key={v}><line x1={X(v)} x2={X(v)} y1={4} y2={n * 28 + 6} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={n * 28 + 24} size={11}>{v}</Label></g>
      ))}
      <Label x={X(30)} y={n * 28 + 40} size={11}>picojoules (log scale)</Label>
      {ENERGY.map((r, i) => (
        <g key={r.name}>
          <Label x={190} y={i * 28 + 22} anchor="end" size={12} tone="ink">{r.name}</Label>
          <motion.rect x={200} y={i * 28 + 8} height={18} rx={3} fill={palette[r.tone]} fillOpacity={0.5} stroke={palette[r.tone]}
            initial={{ width: 0 }} whileInView={{ width: X(r.pj) - 200 }} viewport={{ once: true }} transition={{ duration: 0.7, delay: i * 0.05 }} />
          <Label x={X(r.pj) + 6} y={i * 28 + 22} anchor="start" size={11}>{r.label ?? r.pj}</Label>
        </g>
      ))}
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Why accumulators stay wide: summing many small numbers.
 * ------------------------------------------------------------------------- */
/** Round to an FP16-like grid (11-bit significand; ignores range limits, fine for values 1e-4..6e4). */
function f16(x: number) {
  if (x === 0) return 0;
  const e = Math.floor(Math.log2(Math.abs(x)));
  const ulp = 2 ** (e - 10);
  return Math.round(x / ulp) * ulp;
}
function Accumulate() {
  const [n, setN] = useState(8000);
  const v = 0.001;
  let a16 = 0, a32 = 0;
  for (let i = 0; i < n; i++) { a16 = f16(a16 + f16(v)); a32 = Math.fround(a32 + Math.fround(v)); }
  const truth = n * v;
  const W = 560, X = (x: number) => 40 + (x / 10) * W;
  return (
    <div>
      <Svg w={640} h={150} label="Running total of many small numbers in a 16-bit versus 32-bit accumulator">
        <line x1={40} x2={40 + W} y1={110} y2={110} stroke={palette.line} />
        {[0, 2, 4, 6, 8, 10].map((t) => <g key={t}><line x1={X(t)} x2={X(t)} y1={106} y2={114} stroke={palette.muted} /><Label x={X(t)} y={130} size={11}>{t}</Label></g>)}
        <motion.rect x={40} y={20} height={22} rx={4} fill={palette.sage} fillOpacity={0.5} stroke={palette.sage} animate={{ width: X(Math.min(a32, 10)) - 40 }} />
        <Label x={46} y={36} anchor="start" size={12} tone="ink" bold>{`32-bit accumulator: ${a32.toFixed(3)}`}</Label>
        <motion.rect x={40} y={56} height={22} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} animate={{ width: X(Math.min(a16, 10)) - 40 }} />
        <Label x={46} y={72} anchor="start" size={12} tone="ink" bold>{`16-bit accumulator: ${a16.toFixed(3)}`}</Label>
        <motion.line y1={14} y2={86} stroke={palette.ink} strokeDasharray="4 3" animate={{ x1: X(Math.min(truth, 10)), x2: X(Math.min(truth, 10)) }} />
        <Label x={320} y={146} size={11}>dashed line: the true sum</Label>
      </Svg>
      <Slider label="Numbers added (each 0.001)" value={n} min={100} max={10000} step={100} onChange={setN} />
      <Stats items={[["True sum", truth.toFixed(3)], ["FP16 total", a16.toFixed(3)], ["FP32 total", a32.toFixed(3)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. A MAC unit.
 * ------------------------------------------------------------------------- */
function MacUnit() {
  const steps = [
    { title: "Two narrow inputs", text: "A weight and an activation arrive, say in FP8 or INT8: 8 bits each." },
    { title: "Multiply", text: "The small multiplier produces a product. Two 8-bit integers give up to a 16-bit result, so the product is already wider than the inputs." },
    { title: "Add to the running total", text: "The product is added into an accumulator that is much wider (32 bits). This is the 'accumulate' in multiply-accumulate." },
    { title: "Repeat thousands of times", text: "The same unit loops over a whole row of a matrix. Only at the end is the total rounded back down to a narrow format and written out." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={200} label="A multiply-accumulate unit: narrow inputs, a multiplier, and a wide accumulator in a loop">
        <Box x={20} y={30} w={110} h={44} label="weight" sub="8 bits" tone="blue" fill active={s >= 0} />
        <Box x={20} y={110} w={110} h={44} label="activation" sub="8 bits" tone="blue" fill active={s >= 0} />
        <Arrow x1={130} y1={52} x2={188} y2={82} active={s >= 1} />
        <Arrow x1={130} y1={132} x2={188} y2={102} active={s >= 1} />
        <Box x={190} y={66} w={90} h={52} label="×" sub="multiplier" tone="clay" fill active={s >= 1} size={18} />
        <Arrow x1={280} y1={92} x2={338} y2={92} active={s >= 2} />
        <Label x={309} y={84} size={11}>16 bits</Label>
        <Box x={340} y={66} w={80} h={52} label="+" sub="adder" tone="sage" fill active={s >= 2} size={18} />
        <Arrow x1={420} y1={92} x2={468} y2={92} active={s >= 2} />
        <Box x={470} y={60} w={130} h={64} label="accumulator" sub="32 bits wide" tone="plum" fill active={s >= 2} />
        <motion.path d="M 535 124 V 170 H 380 V 120" fill="none" stroke={palette.plum} strokeWidth={2} markerEnd="url(#arrow)" animate={{ opacity: s >= 3 ? 1 : 0.15 }} />
        <Label x={458} y={188} size={11} tone="plum">running total fed back in</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 8. Energy per MAC with and without reuse.
 * ------------------------------------------------------------------------- */
function MacEnergy() {
  const [bits, setBits] = useState(16);
  const [lg, setLg] = useState(0);
  const reuse = 2 ** lg;
  const compute = 1.5; // FP16 multiply + add, rough (pJ, 45 nm)
  const fetch = (1300 / 64) * bits; // pJ per weight from DRAM
  const mem = fetch / reuse;
  const total = compute + mem;
  const W = 560;
  return (
    <div>
      <Choice label="Weight stored as" value={bits} onChange={setBits} options={[16, 8, 4].map((b) => ({ value: b, label: `${b}-bit` }))} />
      <div className="mt-3"><Slider label="Times each fetched weight is reused" value={lg} min={0} max={10} onChange={setLg} format={() => String(reuse)} /></div>
      <Svg w={620} h={96} label="Energy per multiply-accumulate split into compute and memory fetch">
        <motion.rect x={20} y={28} height={34} initial={false} animate={{ width: (compute / total) * W }} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
        <motion.rect y={28} height={34} initial={false} animate={{ x: 20 + (compute / total) * W, width: (mem / total) * W }} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
        <Label x={20} y={18} anchor="start" size={12} tone="clay" bold>arithmetic {compute} pJ</Label>
        <Label x={20 + W} y={18} anchor="end" size={12} tone="ochre" bold>fetching the weight {mem < 1 ? mem.toFixed(2) : mem.toFixed(0)} pJ</Label>
        <Label x={20} y={86} anchor="start" size={12} tone="ink">total ≈ {total < 10 ? total.toFixed(1) : total.toFixed(0)} pJ per MAC · data movement is {Math.round((mem / total) * 100)}% of it</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far, number formats have been about <em>storage</em>: how many bits a value takes and which values it can hold. But a chip does not only store numbers. It computes with them, using physical circuits etched into silicon. Every format choice becomes a choice of
        circuit, and circuits cost <strong>area</strong> (space on the chip) and <strong>energy</strong> (electricity, which becomes heat).
        This chapter opens up those circuits. By the end you will understand why low-precision formats like FP8 and INT4 make AI chips so
        much faster, and why, surprisingly, the arithmetic itself is rarely the expensive part.
      </p>

      <h2>The building block: a circuit that adds two bits</h2>
      <p>
        Inside a chip, bits are wires carrying high or low voltage, and tiny switches called <strong>transistors</strong> combine them into
        <strong> logic gates</strong>. An AND gate outputs 1 only if both inputs are 1; an XOR gate outputs 1 if exactly one input is 1. A
        handful of these gates make a <strong>full adder</strong>: a circuit that adds two bits plus a carry, producing a sum bit and a carry out.
        (The next chapter shows how transistors become gates. For now, think of a full adder as a small box of a few dozen transistors.)
      </p>
      <p>
        To add two whole numbers, line up one full adder per bit, exactly like column addition at school:
      </p>
      <Figure title="Add column by column" caption="Step through a 4-bit addition. One full adder per column; the carry passes leftward.">
        <RippleAdder />
      </Figure>
      <Picture>
        <p>
          An n-bit adder is a <strong>row</strong> of n small boxes. Double the bits, double the boxes. Adding is cheap and grows in a straight line.
        </p>
      </Picture>

      <h2>Multiplying is a whole grid</h2>
      <p>
        Now multiply. Binary long multiplication works like the decimal version you learned, but it is simpler: each digit of the bottom number
        is 0 or 1, so each row is either a copy of the top number or all zeros. Producing one bit of one row is a single AND gate. Then all the
        rows must be added together.
      </p>
      <Figure title="Multiplying is a grid of tiny ANDs" caption="Step through 1011 × 1101 (11 × 13 = 143). The grid on the left counts the AND gates.">
        <LongMultiply />
      </Figure>
      <p>
        Two n-bit numbers make n rows of n bits: an <Tex>{"n \\times n"}</Tex> grid of AND gates, plus adders to sum the rows. So
        a multiplier grows with the <strong>square</strong> of the width:
      </p>
      <Tex block>{"\\text{adder cost} \\propto n \\qquad\\qquad \\text{multiplier cost} \\propto n^2"}</Tex>
      <Analogy>
        <p>
          Adding two 8-digit numbers by hand takes one pass across 8 columns. Multiplying them takes 8 rows of 8 digits, then adding all the rows.
          You already know multiplication is the slow one on paper; silicon feels it the same way.
        </p>
      </Analogy>

      <h2>From grids to number formats</h2>
      <p>
        For integers, <Tex>{"n"}</Tex> is the bit width: INT8 → 8×8 = 64, INT4 → 4×4 = 16. For floating point, the multiplier only multiplies the
        <strong> significands</strong> (the mantissa bits plus the hidden leading 1); the exponents are only <em>added</em>. So the width that matters is the
        significand: 24 for FP32, 11 for FP16, 8 for BF16, 4 for FP8 E4M3. That is why BF16, with the same 16 bits as FP16, needs a noticeably smaller multiplier.
      </p>
      <Figure title="Half the bits, a quarter of the area" caption="Click a format to draw its multiplier grid. FP32's is about 36× the size of FP8 E4M3's, and about 9× BF16's.">
        <MultiplierArea />
      </Figure>
      <p>
        Floating-point <em>addition</em> has its own cost. Before two floats can be added, the one with the smaller exponent must be shifted
        to line up the binary points, and afterwards the result must be shifted again and rounded. Those shifters are a big part of a float adder.
      </p>
      <Figure title="Floats pay for shifting" caption="Switch between the two operations. A float multiply's cost is its significand multiplier; a float add's cost is all the shifting.">
        <FloatPipelines />
      </Figure>

      <h2>What each operation costs in energy</h2>
      <p>
        Every time a circuit switches, it charges and discharges tiny wires, and that costs energy. A widely quoted set of measurements comes
        from Mark Horowitz&apos;s 2014 ISSCC keynote, for a 45 nm chip manufacturing process. Modern processes use much less energy per operation,
        but the <strong>ratios</strong> between operations have stayed broadly similar, and the ratios are what matter here.
      </p>
      <Figure title="Memory makes every calculation look cheap" caption="Energy per operation, 45 nm (Horowitz, ISSCC 2014). Log scale: each grid line is 10× more. Blue: adds; clay: multiplies; ochre: reading memory.">
        <EnergyChart />
      </Figure>
      <p>The unit is the picojoule (pJ), a millionth of a millionth of a joule. <strong>SRAM</strong> is small, fast memory on the chip itself. <strong>DRAM</strong> is the big main memory outside it. Read the chart top to bottom and three things stand out:</p>
      <ol>
        <li><strong>Narrow is cheap.</strong> An INT8 multiply (0.2 pJ) costs about 18× less than an FP32 multiply (3.7 pJ).</li>
        <li><strong>Integers are cheaper than floats</strong> at the same width, and adds are cheaper than multiplies.</li>
        <li><strong>Memory dwarfs arithmetic.</strong> Reading 64 bits from off-chip DRAM costs over 1,000 pJ: hundreds of multiplies&apos; worth. Even a large on-chip SRAM read costs more than any arithmetic.</li>
      </ol>
      <Analogy title="In everyday money">
        <p>
          If an INT8 add cost one cent, an FP32 multiply would cost about $1.20, reading from a small on-chip memory about $3,
          and fetching the same data from DRAM about <strong>$430</strong>. You would reorganise your whole life to avoid that last trip,
          and chip designers do exactly that.
        </p>
      </Analogy>

      <h2>The multiply-accumulate unit</h2>
      <p>
        Remember that neural networks are mostly <strong>multiply-accumulate</strong> (MAC) operations: multiply a weight by an
        input and add it to a running total. In hardware, a MAC unit is a multiplier feeding an adder that keeps a running total in a tiny storage slot called the <strong>accumulator</strong>. AI chips contain thousands to hundreds of thousands of them, packed into grids.
      </p>
      <Figure title="Narrow inputs, a wide total" caption="Step through one MAC unit. Inputs are narrow; the accumulator is wide.">
        <MacUnit />
      </Figure>

      <h3>Why the accumulator stays wide</h3>
      <p>
        Remember the stalled sum from the last chapter: in a narrow format, a large total swallows small additions and gets stuck. A layer adds up thousands of small products, so this would really happen. Here it is once more, with numbers the size of a typical product:
      </p>
      <Figure title="Small additions vanish in a big total" caption="Add 0.001 again and again. The FP16 total stalls at 4, because near 4 the gap between FP16 values is about 0.004 and 0.001 rounds away to nothing.">
        <Accumulate />
      </Figure>
      <p>
        That is why low-precision hardware multiplies narrow numbers but accumulates in FP32 (for floats) or INT32 (for integers), and only rounds
        down at the very end. The narrow format saves cost where it is safe, in the multiplier and in storage, and not where it would break the answer.
      </p>

      <h2>What narrow formats buy on real chips</h2>
      <p>
        A chip is full of these MAC units. Because multipliers shrink so fast with width, chip makers can pack in more of them for narrower formats. Peak matrix throughput
        roughly <strong>doubles each time the width halves</strong>. (The B200 is the generation after the H100. A tensor core is a block of the GPU made of many MAC units, and TF32 is an NVIDIA format that computes with FP32 numbers cut to 19 bits.)
      </p>
      <Figure title="Smaller numbers, higher peak" caption="Dense (non-sparse) tensor-core peaks from NVIDIA's published specs, H100 SXM and B200 (DGX configuration). Log scale.">
        <Bars log format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 0 : 1)} PFLOP/s` : `${v} TFLOP/s`)} items={[
          { label: "H100 · FP32 (no tensor cores)", value: 67, tone: "blue" },
          { label: "H100 · TF32", value: 495, tone: "blue" },
          { label: "H100 · BF16 / FP16", value: 990, tone: "sage" },
          { label: "H100 · FP8", value: 1980, tone: "ochre" },
          { label: "B200 · BF16 / FP16", value: 2250, tone: "sage" },
          { label: "B200 · FP8", value: 4500, tone: "ochre" },
          { label: "B200 · FP4", value: 9000, tone: "clay" },
        ]} />
      </Figure>
      <p>
        Why only 2× per halving, when the multiplier shrinks about 4×? A matrix engine is more than multipliers: registers, wiring and the wide
        accumulators all grow in a straight line with width, and the chip also has to move the data in. Doubling is the practical result.
      </p>
      <DataTable
        head={["Format", "Bytes per value", "Multiplier size (relative)", "Typical use"]}
        rows={[
          ["FP32", "4", "576", "Accumulators, sensitive operations"],
          ["BF16 / FP16", "2", "64 / 121", "Default for weights and activations"],
          ["FP8 / INT8", "1", "16 / 64", "Quantized inference, FP8 training"],
          ["FP4 / INT4", "0.5", "4 / 16", "Aggressively quantized weights"],
        ]}
      />

      <h2>Arithmetic is cheap; moving data is expensive</h2>
      <p>
        So the chip can multiply very fast. Can we feed it? Put the pieces together for a single MAC whose weight comes from DRAM. If the weight is used once and thrown away, fetching it costs
        far more than multiplying it. If the chip can keep the weight nearby and <strong>reuse</strong> it for many inputs (for example, many users&apos;
        requests at once), the fetch cost is shared and the arithmetic starts to matter.
      </p>

      <Figure title="The memory trip dwarfs the math" caption="Drag to turn. The volume of each cube is its energy, with the smallest on the left. Rough numbers for an older 45 nm chip."><EnergyCubes /></Figure>
      <Figure title="Reuse makes the memory trip cheap" caption="Rough 45 nm model: an FP16 MAC ≈ 1.5 pJ; DRAM ≈ 1,300 pJ per 64 bits. Slide reuse from 1 (one input per weight) up to 1,024.">
        <MacEnergy />
      </Figure>
      <Callout>
        Lower precision helps twice. Fewer bits per weight means fewer bytes fetched from memory (the big cost), and smaller multipliers mean more
        MACs fit in the same silicon and power budget (the small cost). With little reuse, the first effect is what matters.
      </Callout>
      <p>
        You will meet this balance again in <em>The roofline model</em>, at the end of this part, measured in seconds instead of joules.
      </p>

      <Quiz
        q="Going from a 16-bit to an 8-bit integer multiplier, roughly how much smaller does the multiplier get?"
        choices={["2× smaller", "4× smaller", "8× smaller", "No change"]}
        answer={1}
        explain="Multiplier cost grows with the square of the width: (16/8)² = 4. Adders, which grow linearly, only get 2× smaller."
      />
      <Quiz
        q="A chip spends 1 pJ on a multiply and 500 pJ fetching the weight from DRAM. Which change saves the most energy?"
        choices={["A faster multiplier", "Storing weights in 4 bits instead of 16", "Using FP32 instead of FP16", "Adding more multipliers"]}
        answer={1}
        explain="Data movement is 99.8% of the cost here. Shrinking each weight 4× cuts the dominant term 4×; improving the multiplier barely registers."
      />

      <Recap items={[
        <>An adder is a row of n small circuits; cost grows with <strong>n</strong>. A multiplier is an n × n grid; cost grows with <strong>n²</strong>.</>,
        <>For floats, the multiplier width is the significand: 24 (FP32), 11 (FP16), 8 (BF16), 4 (FP8 E4M3). Exponents are just added.</>,
        <>Narrow arithmetic is far cheaper in energy and area, so chips pack in more MACs: peak throughput roughly doubles per halving of width.</>,
        <>Accumulators stay wide (FP32/INT32), otherwise long sums stall.</>,
        <>Fetching a number from DRAM costs hundreds of times more energy than computing with it. Reuse and fewer bytes per value are what really save energy.</>,
      ]} />
      <p>
          That ends the lesson on numbers. You now know how a number is stored, what you lose when you give it fewer bits, and what you save in
          silicon and energy.
        </p>
        <p>Next: <em>How a computer works</em>, because a multiplier alone does nothing. Something has to bring it numbers and tell it what to do.</p>
    </>
  );
}
