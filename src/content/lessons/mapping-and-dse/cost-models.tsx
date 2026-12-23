"use client";
import { useState } from "react";
import {
  Callout, Code, Figure, Slider, Stats, Choice, Bars, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term, Svg, Arrow, Label, palette, type Tone,
} from "@/components/kit";
import { PriceList } from "@/components/figures/hardware";

/* ----------------------------------------------------------------------------
 * Energy per action, 16-bit data, 45 nm (Horowitz, ISSCC 2014), per 16-bit word:
 *   FP16 MAC  ≈ 1.1 (mult) + 0.4 (add)                    = 1.5 pJ
 *   register file read/write (small, inside the PE)        ≈ 0.5 pJ (illustrative)
 *   SRAM buffer 64-bit read ≈ 20 pJ (32 KB) -> /4 per word ≈ 5 pJ;  ≈ 100 pJ (1 MB) -> 25 pJ
 *   DRAM 64-bit ≈ 1.3–2.6 nJ -> /4 per word ≈ 320–640 pJ; we use 480 pJ
 * ------------------------------------------------------------------------- */
const E_MAC = 1.5, E_RF = 0.5, E_DRAM = 480;

/* Widget: one GEMM on a toy accelerator, priced level by level. */
function GemmCost() {
  const [n, setN] = useState(4096);
  const [te, setTe] = useState(7);
  const [pe, setPe] = useState(32);
  const [bufKind, setBufKind] = useState<"small" | "big">("small");
  const T = 2 ** te;
  const eBuf = bufKind === "small" ? 5 : 25;
  const bufBytes = bufKind === "small" ? 32 * 1024 : 1024 * 1024;
  const macs = n ** 3;
  // DRAM: tiled GEMM traffic (elements)
  const dram = n * n * Math.ceil(n / T) * 2 + n * n;
  // buffer: each value sent to the PE array is shared along one array dimension
  const buf = (2 * macs) / pe + n * n;
  // register files: every MAC reads A, B and the partial sum, and writes the sum
  const rf = 4 * macs;
  const parts = [
    { label: "MACs", value: macs * E_MAC, tone: "clay" as const },
    { label: "Register files", value: rf * E_RF, tone: "sage" as const },
    { label: "Buffer (SRAM)", value: buf * eBuf, tone: "blue" as const },
    { label: "DRAM", value: dram * E_DRAM, tone: "ochre" as const },
  ];
  const total = parts.reduce((s, p) => s + p.value, 0);
  const tileBytes = 3 * T * T * 2;
  const fits = tileBytes <= bufBytes;
  // latency at 1 GHz, DRAM 64 bytes/cycle
  const computeCyc = macs / (pe * pe);
  const memCyc = (dram * 2) / 64;
  const cyc = Math.max(computeCyc, memCyc);
  return (
    <div>
      <Choice value={bufKind} onChange={setBufKind} options={[{ value: "small", label: "32 KiB buffer (5 pJ/word)" }, { value: "big", label: "1 MiB buffer (25 pJ/word)" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Matrix size M = N = K" value={n} min={512} max={8192} step={512} onChange={setN} />
        <Slider label="Tile T (C, A and B tiles are T×T)" value={te} min={3} max={9} onChange={setTe} format={() => `${T}`} />
        <Slider label="PE array side" value={pe} min={4} max={128} step={4} onChange={setPe} format={(v) => `${v}×${v}`} />
      </div>
      <div className="mt-4">
        <Bars items={parts.map((p) => ({ ...p, note: `${((p.value / total) * 100).toFixed(0)}% of total` }))} format={(v) => `${(v / 1e9).toFixed(1)} mJ`} />
      </div>
      <Stats items={[
        ["Total energy", `${(total / 1e9).toFixed(1)} mJ`],
        ["Energy per MAC", `${(total / macs).toFixed(1)} pJ`],
        ["Latency at 1 GHz", `${(cyc / 1e6).toFixed(1)} ms`],
        ["Bound by", computeCyc >= memCyc ? "compute (PE array)" : "memory (DRAM, 64 B/cycle)"],
      ]} />
      <p className={`mt-2 font-sans text-sm ${fits ? "text-muted" : "text-clay"}`}>
        {fits
          ? `Three ${T}×${T} BF16 tiles need ${(tileBytes / 1024).toFixed(0)} KiB: this mapping fits.`
          : `Three ${T}×${T} BF16 tiles need ${(tileBytes / 1024).toFixed(0)} KiB, more than the buffer. A mapper would reject this mapping.`}
      </p>
    </div>
  );
}

/* ---- figs inserted ---- */
/* ----------------------------------------------------------------------------
 * Figures (static diagrams). Helper: a rounded box with several lines of text.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

function TextBox({ x, y, w, h, lines, tone, fill = true, mono = false }: { x: number; y: number; w: number; h: number; lines: string[]; tone: Tone; fill?: boolean; mono?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={fill ? palette[tone] : palette.card} fillOpacity={fill ? 0.14 : 1} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={mono ? x + 12 : r1(x + w / 2)} y={r1(y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 16)} textAnchor={mono ? "start" : "middle"}
          fontSize={12} fontWeight={i === 0 && !mono ? 600 : 400} fill={i === 0 || mono ? palette.ink : palette.muted}
          style={mono ? { fontFamily: "var(--font-mono)", whiteSpace: "pre" } : undefined}>{l}</text>
      ))}
    </g>
  );
}

/* 1. Count, then price: the 4 x 4 multiply with 2 x 2 tiles. */
const PRICED: { name: string; n: string; e: string; pj: number; tone: Tone }[] = [
  { name: "DRAM", n: "80", e: "480 pJ", pj: 38400, tone: "ochre" },
  { name: "Buffer", n: "208", e: "5 pJ", pj: 1040, tone: "blue" },
  { name: "Register file", n: "256", e: "0.5 pJ", pj: 128, tone: "sage" },
  { name: "MAC", n: "64", e: "1.5 pJ", pj: 96, tone: "clay" },
];
function CountThenPrice() {
  const ry = (i: number) => 150 + i * 30;
  return (
    <Svg w={680} h={300} label="A loop nest goes into a count step that produces action counts; the counts are multiplied by a menu of energies per action and summed; DRAM is by far the largest line">
      <TextBox x={20} y={20} w={260} h={74} tone="line" fill={false} mono lines={["for m, n, k tiles (2×2):", "  load A, B tiles; C tile", "  for m, n, k: mac()"]} />
      <Arrow x1={284} y1={57} x2={330} y2={57} />
      <TextBox x={334} y={34} w={120} h={46} tone="plum" lines={["count", "no simulation"]} />
      <path d="M394 82 V112 H115 V128" fill="none" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />
      <Label x={20} y={140} anchor="start" size={12} tone="ink" bold>action counts</Label>
      <Label x={312} y={140} anchor="middle" size={12} tone="ink" bold>× menu</Label>
      <Label x={420} y={140} anchor="start" size={12} tone="ink" bold>= energy (pJ)</Label>
      {PRICED.map((p, i) => {
        const bw = Math.max(2, r1((p.pj / 38400) * 150));
        return (
          <g key={p.name}>
            <rect x={14} y={ry(i) - 4} width={652} height={26} rx={5} fill={palette[p.tone]} fillOpacity={0.08} />
            <Label x={24} y={ry(i) + 13} anchor="start" size={12} tone="ink">{p.name}</Label>
            <Label x={210} y={ry(i) + 13} anchor="end" size={12} tone="ink" bold>{p.n}</Label>
            <Label x={260} y={ry(i) + 13} size={12}>×</Label>
            <Label x={312} y={ry(i) + 13} size={12} tone={p.tone} bold>{p.e}</Label>
            <Label x={366} y={ry(i) + 13} size={12}>=</Label>
            <Label x={480} y={ry(i) + 13} anchor="end" size={12} tone="ink" bold>{p.pj.toLocaleString("en-US")}</Label>
            <rect x={492} y={ry(i) + 2} width={bw} height={14} rx={3} fill={palette[p.tone]} fillOpacity={0.75} />
          </g>
        );
      })}
      <line x1={420} y1={ry(4) - 2} x2={660} y2={ry(4) - 2} stroke={palette.line} />
      <Label x={360} y={ry(4) + 16} anchor="start" size={12} tone="ink" bold>total</Label>
      <Label x={480} y={ry(4) + 16} anchor="end" size={12} tone="ink" bold>≈ 39,700</Label>
      <Label x={492} y={ry(4) + 16} anchor="start" size={11}>DRAM is 97%</Label>
    </Svg>
  );
}

/* 2. The energy ladder: rings around a PE plus a log-scale bar chart. */
const LADDER: { name: string; lo: number; hi: number; txt: string; tone: Tone }[] = [
  { name: "MAC (the math)", lo: 1, hi: 1, txt: "1×", tone: "clay" },
  { name: "register file", lo: 0.3, hi: 1, txt: "≈ 0.3–1×", tone: "sage" },
  { name: "neighbouring PE", lo: 2, hi: 2, txt: "≈ 2×", tone: "plum" },
  { name: "SRAM buffer (32 KB–1 MB)", lo: 3, hi: 17, txt: "≈ 3–17×", tone: "blue" },
  { name: "DRAM", lo: 200, hi: 400, txt: "≈ 200–400×", tone: "ochre" },
];
function EnergyLadder() {
  const cx = 160, cy = 172;
  const rings: [number, string, Tone][] = [[146, "DRAM", "ochre"], [106, "SRAM buffer", "blue"], [74, "neighbour PEs", "plum"], [48, "register file", "sage"]];
  const LXs = (v: number) => r1(400 + ((Math.log10(v) + 1) / 4) * 240); // 0.1 .. 1000
  return (
    <Svg w={680} h={340} label="Concentric rings around a PE: register file, neighbouring PEs, SRAM buffer and DRAM, with a log-scale chart of the energy of each access relative to one MAC">
      {rings.map(([r, name, tone]) => (
        <g key={name}>
          <circle cx={cx} cy={cy} r={r} fill={palette.card} stroke={palette[tone]} strokeWidth={1.5} />
          <circle cx={cx} cy={cy} r={r} fill={palette[tone]} fillOpacity={0.14} />
        </g>
      ))}
      {rings.map(([r, name, tone], i) => {
        const inner = i < 3 ? rings[i + 1][0] : 26;
        return <Label key={name} x={cx} y={r1(cy - (r + inner) / 2 + 4)} size={11} tone="ink" bold>{name}</Label>;
      })}
      <rect x={cx - 24} y={cy - 24} width={48} height={48} rx={6} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={cx} y={cy - 2} size={12} tone="ink" bold>PE</Label>
      <Label x={cx} y={cy + 13} size={11} tone="ink">MAC</Label>
      {/* log chart */}
      <Label x={344} y={30} anchor="start" size={12} tone="ink" bold>energy per 16-bit access, relative to one MAC (log)</Label>
      {[0.1, 1, 10, 100, 1000].map((v) => (
        <g key={v}>
          <line x1={LXs(v)} y1={44} x2={LXs(v)} y2={300} stroke={palette.line} strokeOpacity={0.35} strokeDasharray="2 4" />
          <Label x={LXs(v)} y={318} size={11}>{v >= 1 ? `${v}×` : "0.1×"}</Label>
        </g>
      ))}
      {LADDER.map((L, i) => {
        const y = 60 + i * 48;
        const x1 = LXs(0.1), x2 = LXs(L.hi);
        return (
          <g key={L.name}>
            <Label x={344} y={y + 2} anchor="start" size={12} tone="ink">{L.name}</Label>
            <rect x={x1} y={y + 10} width={r1(x2 - x1)} height={16} rx={3} fill={palette[L.tone]} fillOpacity={0.3} />
            {L.lo !== L.hi && <rect x={LXs(L.lo)} y={y + 10} width={r1(x2 - LXs(L.lo))} height={16} rx={3} fill={palette[L.tone]} fillOpacity={0.75} />}
            {L.lo === L.hi && <rect x={r1(x2 - 4)} y={y + 10} width={4} height={16} rx={1} fill={palette[L.tone]} />}
            {x2 > 600 ? <Label x={x2} y={y + 2} anchor="end" size={12} tone="ink" bold>{L.txt}</Label> : <Label x={x2 + 6} y={y + 23} anchor="start" size={12} tone="ink" bold>{L.txt}</Label>}
          </g>
        );
      })}
    </Svg>
  );
}

/* 3. How Timeloop and Accelergy fit together. */
function ToolFlow() {
  return (
    <Svg w={680} h={372} label="Problem, architecture and mapping constraints feed a mapper that repeatedly calls Timeloop for action counts; Accelergy supplies energy per action; the output is the best mapping with its costs">
      <TextBox x={10} y={30} w={160} h={56} tone="blue" lines={["Architecture", "levels, sizes, PE array"]} />
      <TextBox x={10} y={156} w={160} h={56} tone="blue" lines={["Problem", "the loop nest"]} />
      <TextBox x={10} y={276} w={160} h={56} tone="blue" lines={["Mapping", "or constraints"]} />
      <TextBox x={236} y={20} w={200} h={76} tone="teal" lines={["Accelergy", "energy per action (ERT)", "plug-ins: CACTI, tables"]} />
      <TextBox x={236} y={150} w={200} h={60} tone="plum" lines={["Timeloop", "tile analysis → action counts"]} />
      <TextBox x={236} y={276} w={200} h={56} tone="plum" lines={["Mapper", "proposes mappings"]} />
      <TextBox x={500} y={250} w={170} h={108} tone="clay" lines={["best mapping", "latency, energy,", "utilisation,", "per-level breakdown"]} />
      <Arrow x1={172} y1={52} x2={232} y2={52} />
      <Arrow x1={172} y1={72} x2={232} y2={164} />
      <Arrow x1={172} y1={196} x2={232} y2={290} />
      <Arrow x1={172} y1={304} x2={232} y2={304} />
      <Arrow x1={336} y1={98} x2={336} y2={147} tone="teal" />
      <Label x={344} y={127} anchor="start" size={11} tone="ink">price list</Label>
      <Arrow x1={290} y1={274} x2={290} y2={213} />
      <Label x={282} y={248} anchor="end" size={11} tone="ink">mapping</Label>
      <Arrow x1={384} y1={213} x2={384} y2={274} />
      <Label x={392} y={248} anchor="start" size={11} tone="ink">cost</Label>
      <Label x={336} y={352} size={12} tone="plum" bold>↻ thousands of times per layer</Label>
      <Arrow x1={438} y1={304} x2={496} y2={304} />
      <Label x={72} y={110} size={11}>goes to both tools</Label>
    </Svg>
  );
}

/* 4. Speed vs fidelity. */
const MODELS_SPEC: { name: string; t: number; up: boolean; tone: Tone }[] = [
  { name: "roofline", t: 3e-7, up: true, tone: "clay" },
  { name: "learned models", t: 1e-5, up: false, tone: "plum" },
  { name: "MAESTRO", t: 1e-4, up: true, tone: "plum" },
  { name: "Timeloop + Accelergy", t: 5e-4, up: false, tone: "plum" },
  { name: "SCALE-Sim", t: 30, up: true, tone: "blue" },
  { name: "RTL simulation", t: 3600, up: false, tone: "ochre" },
  { name: "real chip", t: 1e5, up: true, tone: "sage" },
];
function SpeedFidelity() {
  const SX = (t: number) => r1(50 + ((Math.log10(t) + 7) / 12.5) * 580); // 1e-7 .. ~3e5 s
  const AY = 110;
  return (
    <Svg w={680} h={262} label="Log axis of time per evaluation from microseconds to hours with cost models placed on it, and a funnel below narrowing from millions of candidates to a handful">
      <Label x={50} y={22} anchor="start" size={12} tone="ink" bold>fast, rough</Label>
      <Label x={640} y={22} anchor="end" size={12} tone="ink" bold>slow, exact</Label>
      <line x1={40} y1={AY} x2={650} y2={AY} stroke={palette.line} strokeWidth={1.5} markerEnd="url(#arrow)" />
      {([[1e-6, "1 µs"], [1e-3, "1 ms"], [1, "1 s"], [60, "1 min"], [3600, "1 h"]] as [number, string][]).map(([t, l]) => (
        <g key={l}>
          <line x1={SX(t)} y1={AY - 4} x2={SX(t)} y2={AY + 4} stroke={palette.line} strokeWidth={1.5} />
          <Label x={SX(t)} y={AY - 10} size={11}>{l}</Label>
        </g>
      ))}
      {MODELS_SPEC.map((m) => (
        <g key={m.name}>
          <circle cx={SX(m.t)} cy={AY} r={6} fill={palette[m.tone]} stroke={palette.card} strokeWidth={1.5} />
          <Label x={SX(m.t)} y={m.up ? AY - 28 : AY + 26} anchor={m.name === "real chip" || m.name === "learned models" ? "end" : m.name === "roofline" || m.name.startsWith("Timeloop") ? "start" : "middle"} size={12} tone="ink" bold>{m.name}</Label>
        </g>
      ))}
      <Label x={345} y={22} size={11}>← time per evaluation (log scale) →</Label>
      <path d={`M50 186 L630 214 L630 226 L50 254 Z`} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} />
      <Label x={60} y={224} anchor="start" size={12} tone="ink" bold>millions of candidates: prune</Label>
      <Label x={620} y={224} anchor="end" size={12} tone="ink" bold>a handful: confirm</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with about 160 million ways to run one matrix multiply. Suppose you are designing an accelerator. You also have to choose the size of the PE array,
        the size of each buffer and the memory bandwidth, and for each candidate chip you want the <em>best</em> mapping of every layer of a model. You cannot fabricate a chip to try each idea.
        You cannot even simulate them cycle by cycle: a detailed simulation of one layer can take minutes, and you need millions of evaluations.
      </p>
      <p>
        What you need is a <strong>cost model</strong>: a fast formula that takes a layer, a chip description and a mapping, and returns latency and energy in a millisecond or less.
        This chapter builds one by hand, then shows the best-known open tools for the job, <strong>Timeloop</strong> (which counts) and <strong>Accelergy</strong> (which prices).
        By the end you will be able to estimate where the energy of a layer goes and why the answer is almost always &ldquo;moving data&rdquo;.
      </p>

      <h2>The key insight: count, do not simulate</h2>
      <p>
        A general program is hard to predict: branches depend on data, and you must run it to know what it does. A tensor loop nest is different. Its loop bounds are fixed numbers and it has no data-dependent branches,
        so the exact number of times every value is read and written at every memory level follows from the loop bounds and tile sizes alone. You did this by hand in <em>Loop nests and tiling</em>{" "}
        when you counted 80 DRAM moves for a 4 × 4 multiply with 2 × 2 tiles. Nothing was simulated; you multiplied.
      </p>
      <p>That gives a two-step recipe:</p>
      <ol>
        <li><strong>Count the actions.</strong> For each component (DRAM, each buffer, each register file, the MAC units, the wires between PEs), how many reads, writes and operations does this mapping cause?</li>
        <li><strong>Price the actions.</strong> Multiply each count by the energy that one action costs on that component, and add everything up. For time, divide each level&rsquo;s traffic by its bandwidth and the MACs by the number of PEs, and take the slowest.</li>
      </ol>
      <Tex block>{"E = \\sum_{\\text{components } c}\\ \\sum_{\\text{actions } a} N_{c,a}\\cdot e_{c,a} \\qquad\\qquad T \\approx \\max\\Big(\\frac{\\text{MACs}}{\\text{PEs}\\cdot\\text{utilisation}},\\ \\max_{\\text{levels }\\ell}\\frac{\\text{bytes moved at }\\ell}{\\text{bandwidth}_\\ell}\\Big)"}</Tex>
      <p>
        The time formula is the roofline from <em>The roofline model</em>, applied at every level of the memory hierarchy instead of only at DRAM. It assumes compute and data movement overlap perfectly,
        so the slowest resource sets the pace.
      </p>
      <Analogy title="A restaurant bill">
        <p>
          Pricing a meal does not require watching it being cooked. You count what was ordered (two coffees, one soup, three slices of cake) and multiply by the menu prices.
          A cost model does the same: the mapping is the order, the action counts are the quantities, the energy table is the menu. Where the analogy fits less well is time:
          a kitchen can cook several dishes at once, and the bill for time is set by the slowest station, not the sum.
        </p>
      </Analogy>
      <Figure title="Count the accesses, then price them" caption="Notice that energy is just a sum of count × price, with no cycle-by-cycle simulation anywhere, and that the DRAM line dwarfs the 64 useful MACs.">
        <CountThenPrice />
      </Figure>

      <h2>The menu: what one action costs</h2>
      <p>
        Recall the energy numbers from <em>Hardware cost of multipliers and MACs</em> (Horowitz, 45 nm). Per 16-bit value they become:
      </p>
      <DataTable
        head={["Action (16-bit value)", "Energy", "Relative to one MAC"]}
        rows={[
          ["FP16 multiply-accumulate", "≈ 1.5 pJ (1.1 multiply + 0.4 add)", "1×"],
          ["Register file inside the PE", "≈ 0.5 pJ (illustrative)", "≈ 0.3×"],
          ["SRAM buffer, 32 KB", "≈ 5 pJ (20 pJ per 64 bits)", "≈ 3×"],
          ["SRAM buffer, 1 MB", "≈ 25 pJ (100 pJ per 64 bits)", "≈ 17×"],
          ["DRAM", "≈ 320–640 pJ (1.3–2.6 nJ per 64 bits)", "≈ 200–400×"],
        ]}
      />
      <p>
        The Eyeriss accelerator papers from MIT summarise the same shape with round ratios relative to a MAC: register file about 1×, a neighbouring PE about 2×, the global buffer about 6×, DRAM about 200×.
        The exact numbers move with the process node and the memory technology (HBM costs less per bit than the DRAM in these tables), but the <strong>ladder</strong> persists: each level further away costs several times more than the one before it.
        Notice also that a bigger SRAM costs more per access, because the signal travels down longer wires. Capacity is not free.
      </p>

      <Figure title="Each step out costs several times more" caption="Notice that each ring outward costs several times more per access, and that DRAM sits two orders of magnitude above the arithmetic. Ratios from Horowitz (45 nm) and Eyeriss.">
        <EnergyLadder />
      </Figure>

      <h2>A worked example: the 4 × 4 multiply, priced</h2>
      <p>
        Take the 2 × 2 tiled multiply from the last chapter, on a toy chip with DRAM, a 32 KB buffer and a single PE with a register file. Count every action:
      </p>
      <DataTable
        head={["Component", "What happens", "Count", "× energy", "= pJ"]}
        rows={[
          ["DRAM", "A and B tiles read (32 + 32), C written (16)", "80", "480 pJ", "38,400"],
          ["Buffer", "the same 80 values written in, then every MAC reads one A and one B value from it", "80 + 128 = 208", "5 pJ", "1,040"],
          ["Register file", "per MAC: read A, B and the sum, write the sum", "4 × 64 = 256", "0.5 pJ", "128"],
          ["MAC unit", "multiply-accumulates", "64", "1.5 pJ", "96"],
          ["Total", "", "", "", "≈ 39,700 pJ"],
        ]}
      />
      <p>
        The 64 multiplies, the useful work, are <strong>a quarter of one percent</strong> of the energy. DRAM is 97%. Now redo it with the no-tiling plan (144 DRAM moves):
        DRAM alone is about 69,000 pJ, so the same math costs about 1.8 times as much energy. With all three matrices on chip (48 moves), DRAM drops to about 23,000 pJ.
        Even this toy shows the main lesson of every accelerator paper of the past decade: <strong>the mapping decides the energy, because the mapping decides the data movement</strong>.
      </p>
      <Picture>
        <p>
          Picture the energy of a layer as a stack of bricks, one brick per level of the memory hierarchy. The MAC brick is small and fixed: the math is the math. The brick that changes size is the one for
          the farthest memory each value has to come from. Good mappings and good chips shrink the far-memory brick by reusing each value many times once it is close.
        </p>
      </Picture>

      <h2>Scale it up: a real-sized GEMM</h2>
      <p>
        Now a 4096-cubed GEMM (about 69 billion MACs, the size of a big transformer projection at batch 4096) on a toy accelerator at 1 GHz with a square PE array, one on-chip buffer and DRAM at 64 bytes per cycle.
        The model below uses the counting rules you just applied: the tiled-GEMM formula for DRAM, values shared along one side of the PE array for the buffer, and four register-file accesses per MAC.
      </p>
      <Figure title="Better tiles remove the DRAM bill" caption="Drag the tile size from 8 up. Notice DRAM's share of energy collapse and the bound flip from memory to compute. Then switch to the 1 MiB buffer: larger tiles become legal, but every buffer access now costs five times more. The constants are Horowitz-style 45 nm numbers; the model is deliberately simple.">
        <GemmCost />
      </Figure>
      <p>Three things to try, and what they show:</p>
      <ul>
        <li><strong>Small tile, small array.</strong> With 8 × 8 tiles, DRAM is almost all of the energy and the chip waits on memory. The arithmetic intensity is too low.</li>
        <li><strong>Grow the tile until it no longer fits.</strong> DRAM falls with every doubling until the 32 KiB buffer runs out at 64 × 64 (three tiles take 24 KiB). The capacity of the buffer caps the reuse, exactly as in the last chapter.</li>
        <li><strong>Grow the PE array.</strong> Buffer energy falls (each value read from the buffer is shared by more PEs) and the compute time falls, but past a point the chip becomes memory-bound and a bigger array only adds idle silicon.</li>
      </ul>

      <h2>Timeloop: the counting engine</h2>
      <p>
        <strong>Timeloop</strong> (Parashar et al., ISPASS 2019, from NVIDIA and MIT) does the counting rigorously for any loop nest, any memory hierarchy and any mapping.
        You give it three separate descriptions, which is the design choice that makes it useful: you can change one while holding the other two fixed.
      </p>
      <DataTable
        head={["Input", "Describes", "Example"]}
        rows={[
          ["Problem (workload)", "The loop nest: dimensions, their sizes, and which dimensions index each tensor", "GEMM with M = N = K = 1024"],
          ["Architecture", "The memory levels, their sizes and bandwidths, and the PE array", "DRAM → 256 KiB buffer → 16 × 16 PEs with register files"],
          ["Mapping (or constraints)", "Tile factors and loop order at each level; which loops are spatial", "DRAM: K outer; buffer: M, N tiles; PEs: M, N spatial"],
        ]}
      />
      <p>
        Its core is <strong>tile analysis</strong>. For each level, Timeloop works out which slice of each tensor (the tile) is needed, how that slice changes from one iteration of the
        outer loop to the next, and so how many new values must be fetched, how many can be kept, and how many partial sums must be written back. Overlap between consecutive tiles counts as reuse.
        It also models spatial reuse: multicast of one value to many PEs and partial sums reduced across PEs.
      </p>
      <Code title="the three inputs, in the style of Timeloop's YAML (simplified)">{`
problem:
  shape:
    name: GEMM
    dimensions: [M, N, K]
    data_spaces:
      - {name: A, projection: [[[M]], [[K]]]}
      - {name: B, projection: [[[K]], [[N]]]}
      - {name: C, projection: [[[M]], [[N]]], read_write: True}
  instance: {M: 1024, N: 1024, K: 1024}

architecture:              # outermost level first
  - {name: DRAM,   class: DRAM, attributes: {width: 64, datawidth: 16}}
  - {name: buffer, class: SRAM, attributes: {depth: 16384, width: 64, datawidth: 16}}
  - {name: PE,     spatial: {meshX: 16, meshY: 16}}
  - {name: regs,   class: regfile, attributes: {depth: 4, datawidth: 16}}
  - {name: mac,    class: intmac,  attributes: {datawidth: 16}}

mapping:
  - {target: DRAM,   type: temporal, factors: M=8 N=8 K=16, permutation: KNM}
  - {target: buffer, type: temporal, factors: M=8 N=8 K=64}
  - {target: buffer, type: spatial,  factors: M=16 N=16 K=1}
`}</Code>
      <p>
        Read the mapping from the top: at DRAM, the outer loops run 8 × 8 × 16 times; inside the buffer, further loops over an 8 × 8 × 64 tile; and a 16 × 16 slice of M and N is spread across the PE array.
        Multiply each dimension&rsquo;s factors and you get back 1024. Usually you do not write the mapping by hand; you write <strong>constraints</strong> (for example &ldquo;weights must stay in the PEs&rdquo;)
        and let Timeloop&rsquo;s <strong>mapper</strong> search the legal mappings, evaluating each one in well under a millisecond.
      </p>
      <Figure title="Two tools share one description" caption="Notice that the architecture description feeds both tools, and that the mapper calls Timeloop thousands of times while searching.">
        <ToolFlow />
      </Figure>

      <h2>Accelergy: the price list</h2>
      <p>
        Counting gives you &ldquo;3.2 million buffer reads&rdquo;; you still need to know what one buffer read costs on <em>this</em> buffer. <strong>Accelergy</strong> (Wu, Emer and Sze, ICCAD 2019) answers that.
        From the architecture description it builds an <strong>energy reference table</strong> (ERT): for each component and each kind of action, an energy per action. It gets the numbers from
        <Term tip="Accelergy's estimators: CACTI models SRAMs and caches from their size and width; Aladdin and table-based plug-ins cover arithmetic units and other components."> plug-ins</Term>: a memory model such as CACTI for SRAMs of a given size and width,
        published tables for arithmetic units, or your own measured numbers. Timeloop multiplies its counts by this table.
      </p>

      <Figure title="Count, then multiply by the price" caption="Switch the buffer size. The counts stay the same here, and only one price changes."><PriceList /></Figure>
      <p>
        A detail that matters: Accelergy distinguishes <em>kinds</em> of action, not only components. A read of a value that sits in the same SRAM row as the last one, or a MAC whose input is zero
        (which some hardware can gate off), can have a different price. That is how these tools model features like sparsity support. Keeping counting and pricing separate also lets you
        re-run the same mapping study for a new process node by swapping only the price list.
      </p>

      <h2>Other cost models, and where they sit</h2>
      <p>
        Timeloop and Accelergy are one point on a spectrum that trades speed for fidelity. All of them are used in practice, often together: a fast model to prune, a slow one to confirm.
      </p>
      <DataTable
        head={["Model", "Kind", "Speed per evaluation", "Good for"]}
        rows={[
          ["Roofline", "Two numbers: peak FLOP/s and bandwidth", "Instant", "First sanity check of any layer on any chip"],
          ["Timeloop + Accelergy", "Analytical counting + energy tables", "Sub-millisecond", "Mapping search and hardware sweeps for loop-nest accelerators"],
          ["MAESTRO (Kwon et al., MICRO 2019)", "Analytical, described by dataflow directives", "Sub-millisecond", "Comparing dataflows quickly"],
          ["SCALE-Sim (Samajdar et al.)", "Cycle-level simulator of systolic arrays", "Seconds to minutes", "Detailed timing of systolic designs"],
          ["Learned cost models (such as those in the TVM compiler)", "A model trained on measured runs", "Microseconds, after training", "Ranking candidate kernels on real chips"],
          ["RTL simulation / measurement", "The circuit description itself, or the finished chip", "Hours / real time", "Final validation"],
        ]}
      />
      <p>
        The compilers you will meet in the next lesson use the same trick for real GPUs and TPUs: rather than run every candidate kernel, they predict with a cost model (analytical or learned) and only measure the best few.
      </p>
      <Figure title="Quick guesses first, slow truth last" caption="Notice that real design flows use the fast models on the left to prune millions of candidates and the slow ones on the right to confirm a handful. Positions are rough.">
        <SpeedFidelity />
      </Figure>

      <h2>What analytical models leave out</h2>
      <Callout kind="warn" title="Rank, do not predict to the joule">
        Analytical models assume dense, regular loop nests and perfect overlap of compute and data movement. Unless you model them explicitly, they miss control overhead, bank conflicts,
        network-on-chip congestion, DRAM refresh and page effects, pipeline fill and drain, and data-dependent behaviour such as sparsity. Their strength is <em>ranking</em>: if mapping X uses half the DRAM traffic
        of mapping Y, it will almost certainly be better on the real chip, even if neither absolute number is exact. Calibrate against measurements before quoting absolute values.
      </Callout>
      <p>
        For transformers, two gaps matter most. Decode is memory-bound with tiny batches, so the model must get bandwidth and latency of the far memory right rather than PE utilisation.
        And non-GEMM operations (softmax, normalisation, the KV cache reads in attention) do not fit the dense loop-nest template neatly, so a model that only covers GEMMs can look rosier than reality.
      </p>
      <Callout kind="idea" title="The big idea">
        For tensor workloads, latency and energy can be predicted by <strong>counting</strong> actions from the loop nest and <strong>pricing</strong> them per component. That turns a question no one could
        simulate (which of millions of designs is best?) into arithmetic that runs in milliseconds, and it shows you <em>which level</em> of the hierarchy the cost comes from.
      </Callout>

      <Quiz
        q="A cost model says mapping X uses 30% less DRAM traffic than mapping Y on the same chip, but its absolute energy estimate is 20% off from measurements. Which conclusion is safest?"
        choices={["Ignore the model, since it is 20% wrong", "Prefer X; analytical models are much more reliable at ranking mappings than at predicting absolute energy", "Prefer Y, because models over-estimate savings", "X and Y must have the same energy, because the MAC count is the same"]}
        answer={1}
        explain="Errors such as control overhead or calibration constants tend to affect both mappings similarly, so the ranking survives even when the absolute number is off. The MAC energy is the same for both, but MACs are a small share of the total; DRAM dominates."
      />
      <Quiz
        q="You double the size of an on-chip SRAM buffer. Which statement is most accurate?"
        choices={["Energy always falls, because there is more reuse", "Bigger tiles become legal, cutting DRAM traffic, but every buffer access gets more expensive; the net effect can go either way", "Nothing changes; only the PE array matters", "Latency doubles"]}
        answer={1}
        explain="Capacity buys reuse (fewer DRAM accesses) but costs energy per access, because the wires in a bigger SRAM are longer. Once the tiles needed for good reuse already fit, a bigger buffer mostly adds cost. Try the 1 MiB option in the calculator."
      />

      <Recap items={[
        <>Tensor loop nests have fixed bounds and no data-dependent branches, so their data movement can be counted exactly without simulation.</>,
        <>Energy is a sum of action counts times energy per action; time is the slowest of compute and each level&rsquo;s traffic over its bandwidth, a roofline at every level.</>,
        <>Data movement dominates: in a small worked example the useful multiplies were well under 1% of the energy and DRAM was 97%.</>,
        <>Timeloop counts actions from separate problem, architecture and mapping descriptions and searches mappings; Accelergy supplies the energy per action from plug-ins such as CACTI.</>,
        <>Analytical models are best at ranking designs quickly; they miss control, congestion and data-dependent effects, so calibrate before trusting absolute numbers.</>,
      ]} />
      <p>Next: <em>Picking the best design</em>, where we run a cost model over thousands of designs and learn to read the trade-offs.</p>
    </>
  );
}
