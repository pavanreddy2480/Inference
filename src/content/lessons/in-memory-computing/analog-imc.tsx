"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, DataTable, Figure, Slider, Stepper, Svg, Label, Box, Arrow, Tex, palette,
  Analogy, Picture, Recap, Quiz, Stats, Bars, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* =============================================================================
 * Figure 1: Ohm's law in one cell. I = V × G (V in volts, G in microsiemens → I in µA).
 * ========================================================================== */
function OhmCell() {
  const [v, setV] = useState(0.2);
  const [g, setG] = useState(30);
  const i = v * g;
  const thick = 1.5 + i * 0.9;
  return (
    <div>
      <Svg w={640} h={220} label="One memory cell: a voltage on top, a conductance in the middle, and the resulting current below">
        <line x1={120} x2={320} y1={50} y2={50} stroke={palette.clay} strokeWidth={3} />
        <Label x={110} y={55} anchor="end" size={13} tone="clay" bold>V = {v.toFixed(2)} V</Label>
        <Label x={220} y={38} size={11}>input as a voltage (the row wire)</Label>
        <line x1={220} x2={220} y1={50} y2={80} stroke={palette.ink} strokeWidth={1.5} />
        <rect x={196} y={80} width={48} height={64} rx={8} fill={palette.blue} fillOpacity={0.12 + g / 120} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={220} y={117} size={12} tone="ink" bold>G</Label>
        <Label x={256} y={108} anchor="start" size={12} tone="ink" bold>G = {g} µS</Label>
        <Label x={256} y={126} anchor="start" size={11}>the weight, stored as a conductance</Label>
        <motion.line x1={220} x2={220} y1={144} y2={196} stroke={palette.ochre} initial={false} animate={{ strokeWidth: thick }} />
        <Label x={236} y={182} anchor="start" size={13} tone="ochre" bold>I = V × G = {i.toFixed(1)} µA</Label>
        <Label x={236} y={200} anchor="start" size={11}>the product, as a current (the column wire)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Input voltage V" value={v} min={0} max={0.3} step={0.01} onChange={setV} format={(x) => `${x.toFixed(2)} V`} />
        <Slider label="Conductance G" value={g} min={0} max={50} onChange={setG} format={(x) => `${x} µS`} />
      </div>
      <Stats items={[["Input (×0.1 V)", (v / 0.1).toFixed(1)], ["Weight (×10 µS)", (g / 10).toFixed(1)], ["Product (×1 µA)", i.toFixed(1)]]} />
    </div>
  );
}

/* =============================================================================
 * Figure 2: a 2×2 crossbar computing a dot product by hand.
 * x = [2, 1] → V = [0.2, 0.1] V.  W columns: [3, 1] and [1, 4] → G in units of 10 µS.
 * Column currents: 0.2·30 + 0.1·10 = 7 µA; 0.2·10 + 0.1·40 = 6 µA.
 * ========================================================================== */
const XV = [0.2, 0.1];
const GG = [[30, 10], [10, 40]]; // GG[row][col] in µS
const XB_STEPS = [
  { title: "Store the weights as conductances", text: <>The weight matrix has columns (3, 1) and (1, 4). With 10 µS per unit, the four cells are programmed to 30, 10, 10 and 40 µS. This is done once, before any input arrives.</> },
  { title: "Apply the inputs as voltages", text: <>The input vector is (2, 1). With 0.1 V per unit, row 1 is driven at 0.2 V and row 2 at 0.1 V. The columns are held at 0 V, so every cell sees its row&apos;s voltage across it.</> },
  { title: "Ohm's law: every cell multiplies", text: <>Each cell passes a current equal to its voltage times its conductance: 0.2 × 30 = 6 µA, 0.2 × 10 = 2 µA, 0.1 × 10 = 1 µA and 0.1 × 40 = 4 µA. All four multiplications happen at the same instant.</> },
  { title: "Kirchhoff's law: every column adds", text: <>Currents flowing into the same wire add up. Column 1 carries 6 + 1 = <strong>7 µA</strong>; column 2 carries 2 + 4 = <strong>6 µA</strong>. Check by hand: 2·3 + 1·1 = 7 and 2·1 + 1·4 = 6. The whole matrix–vector product came out of one read.</> },
];

function Crossbar2x2() {
  return (
    <Stepper steps={XB_STEPS} render={(s) => {
      const cx = [260, 420], ry = [80, 170];
      return (
        <Svg w={640} h={300} label="A two by two crossbar: two row voltages, four conductances, two column currents">
          {ry.map((y, r) => (
            <g key={r}>
              <motion.line x1={110} x2={480} y1={y} y2={y} stroke={palette.clay} initial={false} animate={{ strokeWidth: s >= 1 ? 3 : 1.5, opacity: s >= 1 ? 1 : 0.4 }} />
              <Label x={100} y={y - 6} anchor="end" size={12} tone="ink" bold>row {r + 1}</Label>
              <Label x={100} y={y + 12} anchor="end" size={12} tone={s >= 1 ? "clay" : "muted"} bold>{s >= 1 ? `${XV[r]} V` : "0 V"}</Label>
            </g>
          ))}
          {cx.map((x, c) => (
            <g key={c}>
              <line x1={x} x2={x} y1={40} y2={230} stroke={palette.blue} strokeWidth={2} />
              <Label x={x} y={30} size={12} tone="ink" bold>column {c + 1}</Label>
              {ry.map((y, r) => {
                const cur = XV[r] * GG[r][c];
                return (
                  <g key={r}>
                    <rect x={x - 26} y={y - 18} width={52} height={36} rx={7} fill={palette.card} />
                    <rect x={x - 26} y={y - 18} width={52} height={36} rx={7} fill={palette.blue} fillOpacity={0.1 + GG[r][c] / 100} stroke={palette.blue} />
                    <Label x={x} y={y + 5} size={12} tone="ink" bold>{GG[r][c]} µS</Label>
                    <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }}>
                      <Label x={x + 32} y={y + 30} anchor="start" size={12} tone="ochre" bold>{cur.toFixed(0)} µA ↓</Label>
                    </motion.g>
                  </g>
                );
              })}
              <motion.g initial={false} animate={{ opacity: s >= 3 ? 1 : 0.15 }}>
                <rect x={x - 46} y={240} width={92} height={40} rx={8} fill={palette.ochre} fillOpacity={0.15} stroke={palette.ochre} />
                <Label x={x} y={265} size={14} tone="ink" bold>{s >= 3 ? `I = ${(XV[0] * GG[0][c] + XV[1] * GG[1][c]).toFixed(0)} µA` : "I = ?"}</Label>
              </motion.g>
            </g>
          ))}
          <Label x={560} y={110} size={11}>1 unit</Label>
          <Label x={560} y={126} size={11}>= 0.1 V</Label>
          <Label x={560} y={150} size={11}>= 10 µS</Label>
          <Label x={560} y={174} size={11}>→ 1 µA</Label>
        </Svg>
      );
    }} />
  );
}

/* =============================================================================
 * Figure 3: a full tile with its periphery and signed weights as cell pairs.
 * ========================================================================== */
function TileAnatomy() {
  const n = 4;
  return (
    <Svg w={660} h={330} label="An analog tile: DACs on the rows, a grid of cell pairs, ADCs on the columns, and digital logic after them">
      {Array.from({ length: n }).map((_, i) => (
        <g key={i}>
          <Box x={14} y={52 + i * 46} w={56} h={30} tone="clay" fill label="DAC" size={11} />
          <line x1={70} x2={500} y1={67 + i * 46} y2={67 + i * 46} stroke={palette.clay} strokeWidth={1.8} />
        </g>
      ))}
      <Label x={42} y={36} size={11}>digital in</Label>
      {Array.from({ length: n }).map((_, j) => {
        const x = 120 + j * 96;
        return (
          <g key={j}>
            <line x1={x} x2={x} y1={44} y2={240} stroke={palette.blue} strokeWidth={1.6} />
            <line x1={x + 34} x2={x + 34} y1={44} y2={240} stroke={palette.blue} strokeWidth={1.6} strokeDasharray="4 3" />
            {Array.from({ length: n }).map((_, i) => (
              <g key={i}>
                <rect x={x - 9} y={58 + i * 46} width={18} height={18} rx={4} fill={palette.card} stroke={palette.ink} strokeOpacity={0.6} />
                <rect x={x + 25} y={58 + i * 46} width={18} height={18} rx={4} fill={palette.card} stroke={palette.ink} strokeOpacity={0.6} />
              </g>
            ))}
            <Label x={x} y={38} size={11} tone="ink">G⁺</Label>
            <Label x={x + 34} y={38} size={11} tone="ink">G⁻</Label>
            <path d={`M ${x} 240 L ${x + 17} 254 L ${x + 34} 240`} fill="none" stroke={palette.muted} strokeWidth={1.4} />
            <Box x={x - 12} y={256} w={58} h={28} tone="plum" fill label="ADC" size={11} />
          </g>
        );
      })}
      <Box x={108} y={296} w={346} h={26} tone="sage" fill label="digital: scale, add partial sums, activation" size={11} />
      <Label x={520} y={80} anchor="start" size={12} tone="ink" bold>Each weight is</Label>
      <Label x={520} y={98} anchor="start" size={12} tone="ink" bold>a pair of cells</Label>
      <Label x={520} y={116} anchor="start" size={11}>w ∝ G⁺ − G⁻</Label>
      <Label x={520} y={154} anchor="start" size={12} tone="ink" bold>Column pair</Label>
      <Label x={520} y={172} anchor="start" size={11}>subtracts its two</Label>
      <Label x={520} y={188} anchor="start" size={11}>currents</Label>
      <Label x={520} y={226} anchor="start" size={12} tone="ink" bold>Real tiles</Label>
      <Label x={520} y={244} anchor="start" size={11}>256 × 256 or larger</Label>
    </Svg>
  );
}

/* =============================================================================
 * Figure 4: how many bits does the ADC need, and what does each bit cost?
 * ========================================================================== */
function AdcBits() {
  const [rows, setRows] = useState(256);
  const [xb, setXb] = useState(4);
  const [wb, setWb] = useState(4);
  const full = xb + wb + Math.log2(rows);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Rows summed" value={Math.log2(rows)} min={4} max={10} onChange={(v) => setRows(2 ** v)} format={() => `${rows}`} />
        <Slider label="Input bits" value={xb} min={1} max={8} onChange={setXb} format={(v) => `${v} bit`} />
        <Slider label="Weight bits" value={wb} min={1} max={8} onChange={setWb} format={(v) => `${v} bit`} />
      </div>
      <Stats items={[["Bits to keep every sum exact", `${full.toFixed(0)}`], ["Typical ADC", "≈ 6–8 bits"], ["Bits thrown away", `${Math.max(0, full - 8).toFixed(0)}+`], ["ADC energy vs 8-bit, roughly", `${2 ** Math.max(0, full - 8) >= 1000 ? (2 ** (full - 8)).toExponential(0) : (2 ** Math.max(0, full - 8)).toFixed(0)}×`]]} />
      <div className="mt-5">
        <Bars log format={(v) => `${v}×`} items={[6, 8, 10, 12, 14].map((b) => ({
          label: `${b}-bit ADC, energy per conversion`, value: 2 ** (b - 6), tone: b <= 8 ? "sage" : "clay",
        }))} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Energy per conversion relative to a 6-bit ADC, using the common rule of thumb that it at least doubles per extra bit (it grows faster at high resolution). Illustrative.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 5: noise and ADC resolution on a random 8-column slice (seeded).
 * ========================================================================== */
function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const MAXR = 64, COLS = 8;
const DATA = (() => {
  const r = rng(7);
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(2 * Math.PI * r());
  return {
    W: Array.from({ length: MAXR }, () => Array.from({ length: COLS }, () => r() * 2 - 1)),
    N: Array.from({ length: MAXR }, () => Array.from({ length: COLS }, () => gauss())),
    x: Array.from({ length: MAXR }, () => r()),
  };
})();

function NoiseDemo() {
  const [rows, setRows] = useState(32);
  const [sigma, setSigma] = useState(5);
  const [bits, setBits] = useState(6);
  const res = useMemo(() => {
    const ideal: number[] = [], raw: number[] = [];
    for (let j = 0; j < COLS; j++) {
      let a = 0, b = 0;
      for (let i = 0; i < rows; i++) { a += DATA.x[i] * DATA.W[i][j]; b += DATA.x[i] * (DATA.W[i][j] + (sigma / 100) * DATA.N[i][j]); }
      ideal.push(a); raw.push(b);
    }
    // ADC full scale must cover the worst case the column could produce, which grows with rows.
    const fs = 0.25 * rows;
    const step = (2 * fs) / (2 ** bits - 1);
    const q = raw.map((v) => Math.max(-fs, Math.min(fs, Math.round(v / step) * step)));
    const rms = (a: number[]) => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
    const err = rms(q.map((v, k) => v - ideal[k])) / rms(ideal);
    const show = Math.max(...ideal.map(Math.abs), ...q.map(Math.abs)) * 1.1 + 1e-9;
    return { ideal, q, show, err, step };
  }, [rows, sigma, bits]);
  const y = (v: number) => +(110 - (v / res.show) * 90).toFixed(1);
  return (
    <div>
      <Svg w={640} h={256} label="Eight column outputs: the exact digital value as a dashed outline and the analog value after noise and ADC as a filled bar">
        <line x1={30} x2={610} y1={110} y2={110} stroke={palette.line} />
        {res.ideal.map((v, k) => {
          const x = 50 + k * 70;
          return (
            <g key={k}>
              <rect x={x} y={Math.min(110, y(v))} width={40} height={Math.abs(y(v) - 110)} fill="none" stroke={palette.ink} strokeOpacity={0.6} strokeDasharray="4 3" />
              <motion.rect x={x + 8} width={24} fill={palette.clay} fillOpacity={0.6} initial={false}
                animate={{ y: Math.min(110, y(res.q[k])), height: Math.max(1, Math.abs(y(res.q[k]) - 110)) }} transition={{ duration: 0.3 }} />
              <Label x={x + 20} y={216} size={11}>col {k + 1}</Label>
            </g>
          );
        })}
        <rect x={160} y={238} width={12} height={10} fill="none" stroke={palette.ink} strokeOpacity={0.6} strokeDasharray="3 2" />
        <Label x={178} y={247} anchor="start" size={11}>exact</Label>
        <rect x={250} y={238} width={12} height={10} fill={palette.clay} fillOpacity={0.6} />
        <Label x={268} y={247} anchor="start" size={11}>analog, after noise and ADC</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Rows summed" value={rows} min={8} max={64} step={8} onChange={setRows} />
        <Slider label="Weight error σ" value={sigma} min={0} max={20} onChange={setSigma} format={(v) => `${v}% of range`} />
        <Slider label="ADC resolution" value={bits} min={2} max={10} onChange={setBits} format={(v) => `${v} bit`} />
      </div>
      <Stats items={[["Relative error (RMS)", `${(res.err * 100).toFixed(1)}%`], ["ADC step", res.step.toFixed(3)], ["Rows per column", `${rows}`]]} />
      <p className="mt-2 text-center text-xs text-muted">Random weights in [−1, 1] and inputs in [0, 1] (seeded, illustrative). The ADC range is set to cover the largest sum the column could produce, so it widens as rows are added.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 6: PCM conductance drift. G(t) = G0 · (t / t0)^(−ν), ν ≈ 0.05 (illustrative).
 * ========================================================================== */
const DRIFT_T = [1, 60, 3600, 86400, 2592000, 31536000];
const DRIFT_LBL = ["1 s", "1 min", "1 hour", "1 day", "1 month", "1 year"];
function Drift() {
  const [k, setK] = useState(3);
  const [comp, setComp] = useState(false);
  const nu = 0.05;
  const t = DRIFT_T[k];
  const f = Math.pow(t, -nu);
  const G0 = [40, 28, 18, 10, 4];
  const ch = (g: number) => +(170 - g * 3.4).toFixed(1);
  return (
    <div>
      <div className="flex flex-wrap gap-2 font-sans">
        <button onClick={() => setComp(!comp)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">
          Global drift compensation: <strong className="text-ink">{comp ? "on" : "off"}</strong>
        </button>
      </div>
      <Svg w={640} h={210} label="Programmed conductances shrinking over time because of drift, with and without a global correction">
        <line x1={60} x2={600} y1={170} y2={170} stroke={palette.line} />
        <Label x={50} y={174} anchor="end" size={11}>0</Label>
        <Label x={50} y={ch(40) + 4} anchor="end" size={11}>40 µS</Label>
        {G0.map((g, i) => {
          const x = 100 + i * 100;
          const now = comp ? g : g * f;
          return (
            <g key={i}>
              <rect x={x} y={ch(g)} width={44} height={170 - ch(g)} fill="none" stroke={palette.ink} strokeOpacity={0.6} strokeDasharray="4 3" />
              <motion.rect x={x + 8} width={28} fill={palette.blue} fillOpacity={0.55} initial={false}
                animate={{ y: ch(now), height: 170 - ch(now) }} transition={{ duration: 0.4 }} />
              <Label x={x + 22} y={190} size={11}>{now.toFixed(1)} µS</Label>
            </g>
          );
        })}
        <Label x={330} y={22} size={12} tone="ink" bold>{comp ? "Read values scaled back up by one common factor" : `After ${DRIFT_LBL[k]}: every conductance is ${((1 - f) * 100).toFixed(0)}% lower`}</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Time since programming" value={k} min={0} max={DRIFT_T.length - 1} onChange={setK} format={(v) => DRIFT_LBL[v]} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Drift law G(t) = G₀ (t/t₀)^−ν with ν = 0.05 for every cell (illustrative; real ν varies from cell to cell, which a single global factor cannot fix).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last two chapters we moved compute closer to the weights: next to DRAM banks, then inside SRAM arrays. Both still did arithmetic
        the usual way, with digital gates adding bits. This chapter takes the final step. What if the memory cell itself <em>is</em> the multiplier,
        and the wire it sits on <em>is</em> the adder? No gates, no adder trees: just two laws of physics you may remember from school.
      </p>
      <p>
        That is <strong>analog in-memory computing</strong>. A grid of memory cells can compute an entire matrix–vector product in a single step, in
        the same place the weights are stored, with almost no data movement. You will work out a tiny example by hand, then see the real devices,
        the real chips, and the three things that keep this beautiful idea from replacing GPUs: converters, noise and precision.
      </p>

      <h2>Two laws that multiply and add</h2>
      <p>
        <strong>Ohm&apos;s law</strong> says that the current through a resistor equals the voltage across it divided by its resistance. It is neater to use the
        opposite of resistance, <strong>conductance</strong> <Tex>{"G = 1/R"}</Tex>, measured in siemens (S). Then Ohm&apos;s law is a multiplication:
      </p>
      <Tex block>{"I = V \\times G"}</Tex>
      <p>
        So if a memory cell can hold a chosen conductance, and you apply a voltage to it, the current that flows out is the product of the two. Put the
        weight in the conductance and the input in the voltage, and the cell multiplies.
      </p>
      <Figure title="Current is voltage times conductance" caption="Drag either slider. Notice the current is always the product: 0.2 V across 30 µS gives 6 µA. In units (0.1 V, 10 µS, 1 µA) that is 2 × 3 = 6.">
        <OhmCell />
      </Figure>
      <p>
        <strong>Kirchhoff&apos;s current law</strong> says that the currents flowing into a junction add up: charge does not vanish. Join several cells to one wire and
        the wire carries the sum of their currents. That is the addition.
      </p>
      <Analogy>
        <p>
          Think of pipes draining into one gutter. Each pipe&apos;s flow is its water pressure (the voltage) times how wide it is (the conductance). The gutter at the
          bottom carries the total of all the pipes. Measure the gutter and you have the sum of products, without ever measuring a single pipe.
        </p>
      </Analogy>

      <h2>A dot product by hand</h2>
      <p>
        Arrange cells in a grid, called a <strong>crossbar</strong>: input wires run across as rows, output wires run down as columns, and a cell sits at every crossing.
        Let us compute a 2×2 example, with inputs <Tex>{"x = (2, 1)"}</Tex> and a weight matrix whose columns are <Tex>{"(3, 1)"}</Tex> and <Tex>{"(1, 4)"}</Tex>. Choose
        the scale 1 unit = 0.1 V for inputs and 1 unit = 10 µS for weights; then 1 unit of current is 0.1 V × 10 µS = 1 µA.
      </p>
      <Figure title="One pulse does all the multiplies" caption="Step through. Notice that steps 3 and 4 happen at the same instant in real hardware: every cell multiplies and every column adds at once.">
        <Crossbar2x2 />
      </Figure>
      <p>
        A larger crossbar works in the same way. This one is drawn as the small structure it really is:
      </p>
      <Picture3D scene="crossbar" title="Weights stored where wires cross" caption="Six inputs, six outputs and 36 weights. Tap 1 to 5 to follow a number through the grid." />
      <p>Written as a formula, each column <Tex>{"j"}</Tex> produces:</p>
      <Tex block>{"I_j = \\sum_i V_i \\, G_{ij}"}</Tex>
      <p>
        which is exactly one entry of a matrix–vector product. A 256×256 crossbar does 65,536 multiply-accumulates in a single read that takes on the order of
        tens to hundreds of nanoseconds, and the weights never move. Compare that with <em>The memory wall</em>, where fetching each weight cost hundreds of times
        more than using it. Here fetching is not needed at all.
      </p>
      <Picture>
        <p>
          A grid of dimmer switches. Each switch is set once to a weight. Push a voltage into every row, and the light (current) that pours out of the bottom of each column
          is the dot product of the inputs with that column&apos;s weights. One flash computes the whole layer.
        </p>
      </Picture>

      <h2>A real tile needs translators at both ends</h2>
      <p>
        The crossbar is the easy part. Everything around it is digital, so the tile needs translators at both ends:
      </p>
      <ul>
        <li>A <strong>DAC</strong> (<Term tip="A circuit that turns a digital number into a voltage or a pulse.">digital-to-analog converter</Term>) on each row turns the input number into a voltage, or, in many chips, into a pulse whose <em>duration</em> encodes the value.</li>
        <li>An <strong>ADC</strong> (<Term tip="A circuit that measures a voltage or current and turns it into a digital number.">analog-to-digital converter</Term>) on each column measures the summed current and turns it back into a number.</li>
        <li>Conductance cannot be negative, so a signed weight uses <strong>two cells</strong>: <Tex>{"w \\propto G^+ - G^-"}</Tex>. The two column currents are subtracted before (or after) conversion.</li>
      </ul>
      <Figure title="Numbers go in and out through translators" caption="Follow a number through the tile: DAC on the left, crossbar in the middle, ADC at the bottom, digital logic after. Notice each weight is a pair of cells on a pair of columns.">
        <TileAnatomy />
      </Figure>
      <p>
        Real tiles are about 256×256 (or larger), and a big layer is split across many tiles. Each tile produces partial sums, which digital logic adds together, scales and passes
        through the activation function.
      </p>

      <h2>Which cells can hold a conductance?</h2>
      <p>
        The cell must store an analog value, keep it without power (so the weights survive), and be dense. Several kinds of
        <Term tip="Memory that keeps its contents with the power off, like flash."> nonvolatile memory</Term> are used:
      </p>
      <DataTable
        head={["Device", "How it holds a weight", "Main problems"]}
        rows={[
          ["PCM (phase-change memory)", "A tiny region of glass-like material is part amorphous (resists current) and part crystalline (conducts); the mix sets G", "Conductance drifts down over time; writing takes high current"],
          ["ReRAM / RRAM (resistive)", "A thin conductive filament grows or shrinks inside an oxide", "Large cell-to-cell variation, noisy writes, limited endurance"],
          ["Flash (floating gate)", "Charge trapped on a transistor gate sets how much current it passes", "Slow to program, mature and dense; used by Mythic"],
          ["MRAM (magnetic)", "Two resistance states only, so 1 bit per cell", "Small on/off ratio; multi-bit weights need several cells"],
          ["Capacitors (charge domain)", "Not a conductance: inputs switch charge onto small metal capacitors and charge sharing does the sum", "Weights still kept in digital SRAM; less device noise, used by EnCharge"],
        ]}
      />
      <p>
        PCM shows the typical trouble well. After programming, its amorphous material slowly relaxes and its conductance falls, roughly as a power law in time.
        If every cell drifted by the same factor you could simply scale all the outputs back up, and real chips do apply such a global correction. But cells drift
        by slightly different amounts, and that spread cannot be undone by one factor.
      </p>
      <Figure title="Stored weights slowly fade" caption="Drag the time between 1 second and 1 year: every programmed conductance sinks, and the later you read, the lower it is. Then switch on global compensation, which fixes the common shrinkage (but not the cell-to-cell differences that real chips also have).">
        <Drift />
      </Figure>

      <h2>Where the accuracy goes</h2>
      <p>
        A digital multiply-add is exact. An analog one is a measurement, and every measurement has errors. There are three main sources:
      </p>
      <ul>
        <li><strong>Device errors.</strong> A cell programmed to 30 µS ends up at 29 or 31 µS, it wanders with temperature, and (for PCM) it drifts.</li>
        <li><strong>Circuit errors.</strong> Wires have resistance, so cells far from the driver see a little less voltage (called <Term tip="The voltage lost along a wire because the wire itself has resistance (current × resistance).">IR drop</Term>). Thermal noise adds random jitter to every current.</li>
        <li><strong>Converter limits.</strong> The ADC can only report a fixed number of levels.</li>
      </ul>
      <p>
        The converter limit is the deepest problem, so it is worth counting. Multiply a 4-bit input by a 4-bit weight and the product needs 8 bits. Add 256 of those and the
        sum needs 8 more bits (because 256 = 2⁸), so 16 bits to be exact. ADCs that fast and that precise are far too large and power-hungry to put on every column. Real
        chips use roughly 6 to 8 bits, so the low bits of every sum are simply thrown away.
      </p>
      <Figure title="Exact sums need too many bits" caption="Raise the rows summed or the bits of the inputs and weights, and watch the bits needed to stay exact climb past what any practical ADC gives. The bars show why designers stop at about 8 bits.">
        <AdcBits />
      </Figure>
      <p>
        Now put it together on a small slice of a real-looking layer. Notice two things as you play: more rows give a bigger sum range for the same ADC, so each ADC step becomes
        coarser; and device error adds up across rows, like the error of many slightly wrong measurements added together.
      </p>
      <Figure title="Rough readings and wobbly weights add error" caption="Start at 6 bits with 5% weight error. Drop the ADC to 3 bits and the bars snap to a few coarse levels. Raise the weight error to 15% and they wander off even at high ADC resolution.">
        <NoiseDemo />
      </Figure>
      <Callout kind="idea">
        In analog IMC the crossbar is almost free; the converters are not. Published designs often spend most of their area and energy in the ADCs and DACs, which is why
        they use few bits, share one ADC between several columns, or split each input into bits and convert many small partial sums.
      </Callout>
      <p>
        To survive the noise, networks are usually trained or fine-tuned for it: <strong>hardware-aware training</strong> adds random noise to the weights during training (like the
        trick of training through rounding from <em>Training with rounding: QAT and below 4 bits</em>), so the network learns to cope with it. Chips also calibrate each column and re-check weights periodically.
      </p>
      <Quiz
        q="A designer doubles the tile from 256 to 512 rows to do more work per read, keeping the same 8-bit ADC. What happens to precision?"
        choices={[
          "Nothing, because the ADC still has 8 bits",
          "It gets worse: the column sum can now be twice as large, so each of the ADC's 256 levels covers twice as much, and one more low bit of every result is lost",
          "It gets better, because averaging over more rows cancels noise",
        ]}
        answer={1}
        explain="The ADC has a fixed number of levels spread across the possible range of the sum. Doubling the rows doubles that range, so each level becomes twice as coarse. Device errors also add up over more rows. This is why tiles stay around 256 rows and big layers are split."
      />

      <h2>Real chips and results</h2>
      <DataTable
        head={["Chip", "Technology", "Published results"]}
        rows={[
          ["IBM HERMES (Nature Electronics, 2023)", "64 cores of 256×256 PCM unit cells, 14 nm, 256 ADCs per core", "63.1 TOPS and 9.76 TOPS/W peak at 8-bit inputs and outputs; ResNet-9 on CIFAR-10 at 92.8% vs 93.7% in software"],
          ["NeuRRAM (Nature, 2022)", "48 cores of 256×256 RRAM, about 3 million cells, 130 nm", "CIFAR-10 at 85.7% vs 87.0% for the same 4-bit model in software; about 2× better energy-delay than earlier RRAM chips"],
          ["Mythic M1076 (product)", "Analog compute in flash cells, 76 tiles", "Up to 25 TOPS, up to 80 million weights on chip, typically 3–4 W"],
          ["EnCharge EN100 (product, 2025)", "Charge-domain analog compute with capacitors", "Vendor figure: 200+ TOPS in an 8.25 W laptop module"],
        ]}
      />
      <p>
        Look at the accuracy column. The analog results are close to software but not equal: about one point below on a small image task, after careful calibration. For an edge
        camera running a fixed network, that is often fine. For a 70-billion-parameter language model, small per-layer errors compound across dozens of layers and thousands of
        generated tokens. Also notice the capacity: 80 million weights on Mythic&apos;s chip, about 4 million unit cells on all of HERMES. A model with billions of weights would need
        hundreds of chips, plus a way to update the weights when the model changes, and writing analog cells is slow and wears them out.
      </p>
      <Quiz
        q="Why is analog IMC a better fit for a security camera's object detector than for a chatbot's large language model today?"
        choices={[
          "Cameras need more bits of precision than chatbots",
          "A detector is small, fixed, and tolerant of slight errors, so it fits on-chip and can be written once; an LLM has billions of weights, needs high accuracy over many layers, and would span hundreds of chips",
          "Analog chips cannot do matrix multiplication for text",
        ]}
        answer={1}
        explain="Analog crossbars do any matrix–vector product. The issue is fit: weights must live in the cells (capacity), stay put (slow writes), and tolerate noise (accuracy). Small, fixed, error-tolerant models tick all three boxes."
      />

      <h2>The verdict</h2>
      <ul>
        <li><strong>What works:</strong> the physics. Lab chips from IBM, universities and others run real networks at close to software accuracy, with very high energy efficiency in the array itself.</li>
        <li><strong>What is hype:</strong> headline TOPS/W numbers that count only the crossbar at low precision, and claims of running large language models soon. No published analog chip runs a modern LLM end to end.</li>
        <li><strong>What blocks it:</strong> the ADCs and DACs (area and energy), noise and drift (precision of about 4–8 effective bits), limited capacity per chip, slow and wearing writes, and a software stack that must train for and calibrate each chip.</li>
      </ul>
      <Callout kind="warn" title="Honest verdict">
        Analog IMC is the most efficient idea in this lesson and the furthest from datacenter LLM inference. Its near-term home is small, fixed, edge models. Its commercial record is
        mixed: Mythic had a rocky path (it was reported to have nearly run out of money in 2022 before raising new funding), while others such as EnCharge are only now sampling products.
      </Callout>

      <Recap items={[
        <>Ohm&apos;s law multiplies (current = voltage × conductance) and Kirchhoff&apos;s law adds (currents into one wire sum), so a crossbar computes a matrix–vector product in one read.</>,
        <>Weights are stored as conductances, inputs applied as voltages or pulses, signed weights as cell pairs (G⁺ − G⁻); DACs and ADCs translate at the edges.</>,
        <>Devices (PCM, RRAM, flash, MRAM, capacitors) each trade density, drift, variation and endurance.</>,
        <>Precision is limited to a few effective bits: device error, IR drop, thermal noise, and ADCs that cannot afford the 16+ bits an exact sum would need.</>,
        <>Real chips (IBM HERMES, NeuRRAM, Mythic, EnCharge) reach near-software accuracy on small models; large language models remain a research problem.</>,
      ]} />
      <p>
        You now know three ways to bring the math to the memory: beside the DRAM banks, inside an SRAM array with exact logic, and in the cells themselves
        with a little physics and a little noise. Each one moves less data and gives something up for it.
      </p>
      <p>Next: <em>Spiking neural networks</em>, which ask a different question: instead of making every multiply cheaper, can we skip most of them?</p>
    </>
  );
}
