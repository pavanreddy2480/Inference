"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. A dot product, counted one pair at a time.
 * ------------------------------------------------------------------------- */
const DA = [3, 1, 4, 1, 5, 9];
const DB = [2, 7, 1, 8, 2, 8];
function DotCounter() {
  const n = DA.length;
  const steps = [
    { title: "Start: nothing loaded, accumulator = 0", text: "Two vectors of 6 numbers each live in main memory, stored in FP16 (2 bytes per number). The processor has an empty running total." },
    ...DA.map((_, i) => ({
      title: `Pair ${i + 1}: load, multiply, add`,
      text: <>Fetch <strong>a{i + 1} = {DA[i]}</strong> and <strong>b{i + 1} = {DB[i]}</strong> (4 bytes). Multiply them (1 FLOP), add to the total (1 FLOP). That multiply-then-add is one <strong>MAC</strong> = 2 FLOPs.</>,
    })),
    { title: "Done: read the bill", text: <>6 MACs = 12 FLOPs of work, for 24 bytes of data moved. That is 0.5 FLOP per byte. Every number was used once and thrown away.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = Math.min(Math.max(s, 0), n); // pairs processed
      const acc = DA.slice(0, k).reduce((a, v, i) => a + v * DB[i], 0);
      const active = s >= 1 && s <= n ? s - 1 : -1;
      return (
        <Svg w={640} h={220} label="A dot product: each pair of numbers is loaded, multiplied and added to a running total, while FLOP and byte counters grow">
          <Label x={20} y={22} anchor="start" size={12} bold tone="ink">Main memory</Label>
          {DA.map((v, i) => (
            <g key={"a" + i}>
              <motion.rect x={20 + i * 40} y={34} width={34} height={30} rx={6} stroke={palette.blue} strokeWidth={1.2}
                animate={{ fill: i === active ? palette.blue : palette.card, fillOpacity: i === active ? 0.35 : i < k ? 0.4 : 1, opacity: i < k && i !== active ? 0.4 : 1 }} />
              <text x={37 + i * 40} y={54} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{v}</text>
            </g>
          ))}
          {DB.map((v, i) => (
            <g key={"b" + i}>
              <motion.rect x={20 + i * 40} y={74} width={34} height={30} rx={6} stroke={palette.sage} strokeWidth={1.2}
                animate={{ fill: i === active ? palette.sage : palette.card, fillOpacity: i === active ? 0.35 : 1, opacity: i < k && i !== active ? 0.4 : 1 }} />
              <text x={37 + i * 40} y={94} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{v}</text>
            </g>
          ))}
          <Label x={10} y={54} anchor="end" size={11}>a</Label>
          <Label x={10} y={94} anchor="end" size={11}>b</Label>
          {/* data path to the processor */}
          <line x1={262} y1={70} x2={330} y2={70} stroke={palette.line} strokeWidth={6} strokeLinecap="round" />
          {active >= 0 && (
            <motion.g key={active} initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
              <rect x={286} y={56} width={30} height={28} rx={6} fill={palette.ochre} fillOpacity={0.35} stroke={palette.ochre} />
              <text x={301} y={75} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>4 B</text>
            </motion.g>
          )}
          <rect x={340} y={30} width={170} height={84} rx={12} fill={palette.card} stroke={palette.clay} strokeWidth={1.8} />
          <Label x={425} y={50} size={12} bold tone="ink">Processor</Label>
          <text x={425} y={76} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.ink}>
            {active >= 0 ? `${DA[active]} × ${DB[active]} = ${DA[active] * DB[active]}` : "—"}
          </text>
          <text x={425} y={100} textAnchor="middle" fontSize={13} fontFamily="var(--font-code)" fill={palette.clay} fontWeight={700}>total = {acc}</text>
          {/* counters */}
          {[["MACs", k, "clay"], ["FLOPs", 2 * k, "clay"], ["Bytes moved", 4 * k, "ochre"], ["FLOP per byte", k ? (2 * k / (4 * k)).toFixed(2) : "–", "plum"]].map(([name, v, t], i) => (
            <g key={name as string}>
              <rect x={20 + i * 152} y={140} width={140} height={58} rx={10} fill={palette.sunken} />
              <Label x={90 + i * 152} y={161} size={11}>{name as string}</Label>
              <text x={90 + i * 152} y={186} textAnchor="middle" fontSize={18} fontWeight={700} fontFamily="var(--font-code)" fill={palette[t as Tone]}>{v as ReactNode}</text>
            </g>
          ))}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Matmul: where 2MNK comes from (kept from the first version).
 * ------------------------------------------------------------------------- */
function MatmulSteps() {
  const steps = [
    { title: "One output element", text: <>Output <Tex>{"C_{ij}"}</Tex> is a dot product of row <Tex>{"i"}</Tex> of A with column <Tex>{"j"}</Tex> of B: <Tex>{"K"}</Tex> MACs, so <Tex>{"2K"}</Tex> FLOPs.</> },
    { title: "One row of outputs", text: <>The same row of A meets every column of B. Row <Tex>{"i"}</Tex> of A is <em>reused</em> <Tex>{"N"}</Tex> times. Reuse is the whole story of this lesson.</> },
    { title: "The whole product", text: <>There are <Tex>{"M \\times N"}</Tex> outputs, each costing <Tex>{"2K"}</Tex>: <Tex>{"2MNK"}</Tex> FLOPs in total. In the ideal case, memory traffic is just: read A once, read B once, write C once.</> },
  ];
  const M = 4, K = 6, N = 5, cell = 26;
  return (
    <Stepper steps={steps} render={(s) => {
      const hlA = (r: number): Tone | undefined => (s === 2 ? "blue" : r === 1 ? "blue" : undefined);
      const hlB = (c: number): Tone | undefined => (s === 0 ? (c === 2 ? "sage" : undefined) : "sage");
      const hlC = (r: number, c: number): Tone | undefined => (s === 0 ? (r === 1 && c === 2 ? "clay" : undefined) : s === 1 ? (r === 1 ? "clay" : undefined) : "clay");
      return (
        <Svg w={580} h={240} label="Matrix multiply C = A times B, with the active row, column and output highlighted">
          <MatrixGrid x={40} y={50} rows={M} cols={K} cell={cell} hl={(r) => hlA(r)} label="A  (M × K)" />
          <Label x={215} y={110} size={22} tone="ink">×</Label>
          <MatrixGrid x={235} y={50} rows={K} cols={N} cell={cell} hl={(_, c) => hlB(c)} label="B  (K × N)" />
          <Label x={385} y={110} size={22} tone="ink">=</Label>
          <MatrixGrid x={405} y={50} rows={M} cols={N} cell={cell} hl={hlC} label="C  (M × N)" />
          <Label x={40 + (K * cell) / 2} y={50 + M * cell + 18} size={12}>K</Label>
          <Label x={235 + (N * cell) / 2} y={50 + K * cell + 18} size={12}>N</Label>
          <Label x={405 + (N * cell) / 2} y={50 + M * cell + 18} size={12}>N</Label>
          <Label x={28} y={50 + (M * cell) / 2 + 4} size={12}>M</Label>
          <Label x={223} y={50 + (K * cell) / 2 + 4} size={12}>K</Label>
        </Svg>
      );
    }} />
  );
}

const presets = [
  { name: "Decode, 1 token", m: 1, k: 4096, n: 4096 },
  { name: "Decode, 64 users", m: 64, k: 4096, n: 4096 },
  { name: "Prefill, 2048 tokens", m: 2048, k: 4096, n: 4096 },
  { name: "Square 8192³", m: 8192, k: 8192, n: 8192 },
];

function MatmulCalc() {
  const [m, setM] = useState(0);
  const [k, setK] = useState(12);
  const [n, setN] = useState(12);
  const [b, setB] = useState(2);
  const M = 2 ** m, K = 2 ** k, N = 2 ** n;
  const flops = 2 * M * N * K;
  const bytesA = b * M * K, bytesB = b * K * N, bytesC = b * M * N;
  const bytes = bytesA + bytesB + bytesC;
  const ai = flops / bytes;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  let x = 0;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button key={p.name} className={btn(M === p.m && K === p.k && N === p.n)}
            onClick={() => { setM(Math.log2(p.m)); setK(Math.log2(p.k)); setN(Math.log2(p.n)); }}>{p.name}</button>
        ))}
      </div>
      <div className="space-y-2">
        <Slider label="M (tokens / rows)" value={m} min={0} max={14} onChange={setM} format={() => String(M)} />
        <Slider label="K (input size)" value={k} min={4} max={14} onChange={setK} format={() => String(K)} />
        <Slider label="N (output size)" value={n} min={4} max={14} onChange={setN} format={() => String(N)} />
      </div>
      <div className="mt-3">
        <Choice label="Bytes per number" value={b} onChange={setB} options={[{ value: 1, label: "1 (FP8/INT8)" }, { value: 2, label: "2 (FP16)" }, { value: 4, label: "4 (FP32)" }]} />
      </div>
      <Stats items={[["FLOPs", fmt(flops)], ["Bytes moved", fmt(bytes, "B")], ["Intensity", `${ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B`]]} />
      <Svg w={600} h={70} label="Share of bytes moved for A, B and C">
        <Label x={10} y={14} anchor="start" size={11}>where the bytes go</Label>
        {([["A (activations in)", bytesA, "blue"], ["B (weights)", bytesB, "sage"], ["C (activations out)", bytesC, "clay"]] as const).map(([name, v, tone]) => {
          const w = (v / bytes) * 580;
          const el = (
            <g key={name}>
              <rect x={10 + x} y={22} width={Math.max(w, 0)} height={28} fill={palette[tone]} fillOpacity={0.45} stroke={palette.line} />
              {w > 120 && <Label x={10 + x + w / 2} y={41} size={12} tone="ink" bold>{name} {Math.round((v / bytes) * 100)}%</Label>}
            </g>
          );
          x += w;
          return el;
        })}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Convolution: a filter sliding over an image, with a counter.
 * ------------------------------------------------------------------------- */
function ConvSlide() {
  const [play, btn] = usePlay();
  const G = 6, k = 3, out = G - k + 1, cell = 26;
  const positions = Array.from({ length: out * out }, (_, i) => [Math.floor(i / out), i % out]);
  return (
    <div>
      <Svg w={600} h={220} label="A 3 by 3 filter slides over a 6 by 6 image; each position produces one output number">
        <MatrixGrid x={30} y={40} rows={G} cols={G} cell={cell} label="Input image (6×6, 1 channel)" />
        <motion.rect key={play} width={k * cell - 2} height={k * cell - 2} rx={6} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} strokeWidth={2}
          initial={{ x: 30, y: 40 }}
          animate={play ? { x: positions.map(([, c]) => 30 + c * cell), y: positions.map(([r]) => 40 + r * cell) } : { x: 30, y: 40 }}
          transition={{ duration: 6, ease: "linear" }} />
        <Label x={250} y={120} size={20} tone="ink">→</Label>
        <MatrixGrid x={290} y={66} rows={out} cols={out} cell={cell} label="Output (4×4)" />
        {positions.map(([r, c], i) => (
          <motion.rect key={`${play}-${i}`} x={290 + c * cell} y={66 + r * cell} width={cell - 2} height={cell - 2} rx={4} fill={palette.clay}
            initial={{ opacity: 0 }} animate={{ opacity: play ? 0.55 : 0 }} transition={{ delay: play ? (i / positions.length) * 6 + 0.2 : 0, duration: 0.2 }} />
        ))}
        <Label x={480} y={60} anchor="start" size={12} tone="ink" bold>Per output:</Label>
        <Label x={480} y={80} anchor="start" size={12}>3 × 3 = 9 MACs</Label>
        <Label x={480} y={104} anchor="start" size={12} tone="ink" bold>All outputs:</Label>
        <Label x={480} y={124} anchor="start" size={12}>16 × 9 = 144 MACs</Label>
        <Label x={480} y={148} anchor="start" size={12} tone="ink" bold>Weights:</Label>
        <Label x={480} y={168} anchor="start" size={12}>only 9, reused 16×</Label>
      </Svg>
      <div className="mt-2">{btn}</div>
    </div>
  );
}

function ConvCalc() {
  const [hw, setHw] = useState(56);
  const [cin, setCin] = useState(64);
  const [cout, setCout] = useState(64);
  const [k, setK] = useState(3);
  const s = 2;
  const flops = 2 * hw * hw * cin * k * k * cout;
  const inB = s * hw * hw * cin, wB = s * k * k * cin * cout, outB = s * hw * hw * cout;
  const bytes = inB + wB + outB;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Image size (H = W)" value={hw} min={7} max={224} onChange={setHw} />
        <Slider label="Input channels" value={cin} min={3} max={2048} onChange={setCin} />
        <Slider label="Output channels (filters)" value={cout} min={8} max={2048} onChange={setCout} />
        <Slider label="Filter size k×k" value={k} min={1} max={7} step={2} onChange={setK} format={(v) => `${v}×${v}`} />
      </div>
      <Stats items={[["FLOPs", fmt(flops)], ["Bytes (FP16)", fmt(bytes, "B")], ["Intensity", `${(flops / bytes).toFixed(0)} FLOP/B`]]} />
      <div className="mt-4">
        <Bars format={(v) => fmt(v, "B")} items={[
          { label: "Input activations", value: inB, tone: "blue" },
          { label: "Filter weights", value: wB, tone: "sage" },
          { label: "Output activations", value: outB, tone: "clay" },
        ]} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Output size equals input size here ("same" padding, stride 1). Try 224 / 3 / 64 (an early layer) vs 7 / 2048 / 512 (a late layer).</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Attention: shapes, then three intensities.
 * ------------------------------------------------------------------------- */
function AttnShapes() {
  const steps = [
    { title: "Q times K-transpose: the score table", text: <>Every token&apos;s query is compared with every token&apos;s key. For <Tex>{"n"}</Tex> tokens that is an <Tex>{"n \\times n"}</Tex> table of scores, each one a dot product of length <Tex>{"d"}</Tex>: <Tex>{"2n^2 d"}</Tex> FLOPs.</> },
    { title: "Softmax: turn scores into weights", text: "Each row is turned into percentages that add up to 1. Very few FLOPs, but the whole n×n table has to be touched." },
    { title: "P times V: blend the values", text: <>Each token mixes all <Tex>{"n"}</Tex> value vectors using its row of weights: another <Tex>{"2n^2 d"}</Tex> FLOPs. Total ≈ <Tex>{"4n^2 d"}</Tex> per head.</> },
  ];
  const cell = 22, n = 6, d = 3;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={230} label="Attention shapes: Q times K transpose makes an n by n score matrix, softmax, then times V">
        {s === 0 && <>
          <MatrixGrid x={20} y={50} rows={n} cols={d} cell={cell} hl={() => "blue"} label="Q (n×d)" />
          <Label x={100} y={120} size={18} tone="ink">×</Label>
          <MatrixGrid x={115} y={84} rows={d} cols={n} cell={cell} hl={() => "sage"} label="Kᵀ (d×n)" />
          <Label x={260} y={120} size={18} tone="ink">=</Label>
        </>}
        {s === 2 && <>
          <MatrixGrid x={430} y={50} rows={n} cols={d} cell={cell} hl={() => "ochre"} label="V (n×d)" />
          <Label x={415} y={120} size={18} tone="ink">×</Label>
        </>}
        <MatrixGrid x={280} y={50} rows={n} cols={n} cell={cell} label={s === 0 ? "scores S (n×n)" : "weights P (n×n)"}
          hl={(r, c) => (s === 0 ? "clay" : s === 1 ? (c <= r ? "plum" : undefined) : "plum")}
          values={s >= 1 ? (r, c) => (c <= r ? "%" : "") : undefined} />
        {s === 2 && <Label x={500} y={210} size={12} tone="ink" bold>= output (n×d)</Label>}
        {s === 1 && <Label x={346} y={210} size={11}>each row sums to 100% (here: a causal mask, tokens only look back)</Label>}
        {s === 0 && <Label x={346} y={210} size={11}>n² cells, each a d-long dot product</Label>}
      </Svg>
    )} />
  );
}

function AttnCalc() {
  const [n, setN] = useState(11);
  const d = 128, b = 2;
  const len = 2 ** n;
  const flops = 4 * len * len * d;
  const fused = b * 4 * len * d;
  const naive = b * (4 * len * d + 4 * len * len);
  const dFlops = 4 * len * d, dBytes = b * 2 * len * d;
  return (
    <div>
      <Slider label="Sequence length n" value={n} min={6} max={16} onChange={setN} format={() => String(len)} />
      <div className="mt-4">
        <Bars log format={(v) => `${v.toFixed(v < 10 ? 1 : 0)} FLOP/B`} items={[
          { label: "Prefill, fused (scores never leave the chip)", value: flops / fused, tone: "sage" },
          { label: "Prefill, naive (score table written to memory)", value: flops / naive, tone: "ochre" },
          { label: "Decode (1 new query reads the whole cache)", value: dFlops / dBytes, tone: "clay" },
        ]} />
      </div>
      <p className="mt-2 text-center text-sm text-muted">One head, <Tex>{"d = 128"}</Tex>, FP16. Total prefill FLOPs {fmt(flops)}; naive traffic {fmt(naive, "B")} vs fused {fmt(fused, "B")}.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. A whole transformer layer: where the FLOPs go, per token.
 * ------------------------------------------------------------------------- */
function LayerBudget() {
  const [dl, setDl] = useState(12); // log2 d_model
  const [nl, setNl] = useState(11); // log2 context
  const d = 2 ** dl, n = 2 ** nl;
  // Per token, standard (non-gated) MLP with 4d hidden, full multi-head attention.
  const parts: { label: string; v: number; tone: Tone }[] = [
    { label: "Q, K, V projections (3 · d×d)", v: 2 * 3 * d * d, tone: "blue" },
    { label: "Attention scores Q·Kᵀ", v: 2 * n * d, tone: "clay" },
    { label: "Attention mix P·V", v: 2 * n * d, tone: "clay" },
    { label: "Output projection (d×d)", v: 2 * d * d, tone: "blue" },
    { label: "MLP up (d×4d)", v: 2 * 4 * d * d, tone: "sage" },
    { label: "MLP down (4d×d)", v: 2 * 4 * d * d, tone: "sage" },
  ];
  const total = parts.reduce((a, p) => a + p.v, 0);
  const attn = 4 * n * d;
  let x = 0;
  return (
    <div>
      <Svg w={620} h={190} label="Stacked bar of FLOPs per token in one transformer layer, split by component">
        <Label x={10} y={18} anchor="start" size={12} bold tone="ink">FLOPs for one token through one layer: {fmt(total)}</Label>
        {parts.map((p) => {
          const w = (p.v / total) * 600;
          const el = (
            <motion.rect key={p.label} initial={false} animate={{ x: 10 + x, width: Math.max(w - 1, 0) }} y={30} height={44} rx={4}
              fill={palette[p.tone]} fillOpacity={p.label.startsWith("MLP down") || p.label.includes("mix") || p.label.startsWith("Output") ? 0.35 : 0.6} stroke={palette[p.tone]} />
          );
          x += w;
          return el;
        })}
        {parts.map((p, i) => (
          <g key={"l" + i}>
            <rect x={10 + (i % 2) * 310} y={92 + Math.floor(i / 2) * 26} width={14} height={14} rx={3} fill={palette[p.tone]} fillOpacity={0.5} />
            <Label x={30 + (i % 2) * 310} y={104 + Math.floor(i / 2) * 26} anchor="start" size={12}>{p.label}: {Math.round((p.v / total) * 100)}%</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Model width d" value={dl} min={9} max={14} onChange={setDl} format={() => String(d)} />
        <Slider label="Context length n" value={nl} min={7} max={17} onChange={setNl} format={() => n.toLocaleString("en-US")} />
      </div>
      <Stats items={[["Weights in layer", fmt(12 * d * d)], ["2 × weights", fmt(24 * d * d)], ["Attention share", `${Math.round((attn / total) * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Elementwise: almost no work, all traffic.
 * ------------------------------------------------------------------------- */
function Elementwise() {
  return (
    <Svg w={600} h={150} label="Elementwise add: read two numbers, do one addition, write one number">
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <rect x={30 + i * 36} y={20} width={30} height={26} rx={5} fill={palette.card} stroke={palette.blue} />
          <rect x={30 + i * 36} y={56} width={30} height={26} rx={5} fill={palette.card} stroke={palette.blue} />
          <Label x={45 + i * 36} y={98} size={14} tone="ink">+</Label>
          <rect x={30 + i * 36} y={106} width={30} height={26} rx={5} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />
        </g>
      ))}
      <Label x={230} y={38} anchor="start" size={12}>x  (read 2 bytes each)</Label>
      <Label x={230} y={74} anchor="start" size={12}>y  (read 2 bytes each)</Label>
      <Label x={230} y={124} anchor="start" size={12}>x + y  (write 2 bytes each)</Label>
      <rect x={410} y={34} width={170} height={84} rx={12} fill={palette.sunken} />
      <Label x={495} y={58} size={12} tone="ink" bold>per element</Label>
      <Label x={495} y={80} size={12}>1 FLOP, 6 bytes</Label>
      <Label x={495} y={102} size={13} tone="clay" bold>≈ 0.17 FLOP/B</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far we have said, loosely, that AI hardware is limited by arithmetic and by data movement. Now we make it precise.
        Before running a single line of code, you can sit down with a pencil and work out two numbers for any piece of a model:
        <strong> how much arithmetic it does</strong> and <strong>how many bytes it must move</strong>. Those two numbers, and their ratio,
        predict whether the chip will be busy or bored. This chapter teaches you to count them for every operation that matters in a neural network.
      </p>

      <h2>Every operation sends two bills</h2>
      <Analogy>
        <p>
          Think of a kitchen. Cooking takes time (chopping, stirring), and so do grocery deliveries. A recipe that needs one onion
          for an hour of slow cooking keeps the cook busy and the delivery driver idle. A recipe that needs a whole truckload of
          ingredients for one quick stir leaves the cook waiting at the door. To plan a kitchen you need both numbers: how much
          cooking, and how many deliveries.
        </p>
      </Analogy>
      <p>For a computer, the two bills are:</p>
      <ul>
        <li>
          <strong>FLOPs</strong>: the number of <Term tip="Floating-point operation: one addition or one multiplication on floating-point numbers. Not to be confused with FLOP/s, which is a rate (operations per second).">floating-point operations</Term>.
          One add is 1 FLOP; one multiply is 1 FLOP. The workhorse <strong>multiply-accumulate (MAC)</strong>, <Tex>{"c \\leftarrow c + a\\times b"}</Tex>, is therefore <strong>2 FLOPs</strong>.
        </li>
        <li>
          <strong>Bytes</strong>: data moved between main memory (the GPU&apos;s HBM or a CPU&apos;s DRAM) and the chip. We count the <em>ideal</em> case,
          where every input is read once and every output written once. Real code can only do worse.
        </li>
      </ul>
      <p>Their ratio has a name, and it is the single most useful number in performance work:</p>
      <Tex block>{"\\text{arithmetic intensity } I = \\frac{\\text{FLOPs}}{\\text{bytes moved}} \\quad \\left[\\tfrac{\\text{FLOP}}{\\text{byte}}\\right]"}</Tex>
      <Picture>
        <p>
          Intensity is &ldquo;how much cooking per grocery bag&rdquo;. High intensity: each byte that arrives is used for lots of arithmetic. Low intensity: bytes arrive,
          get used once, and leave. Keep this picture; the next two chapters are built on it.
        </p>
      </Picture>
      <Callout kind="warn" title="FLOPs vs FLOP/s vs MACs">
        <strong>FLOPs</strong> (a count) is how much work a job contains. <strong>FLOP/s</strong> (a rate) is how fast a chip can do work. Vendors quote FLOP/s
        counting a MAC as 2; some papers count MACs instead and get numbers half as large. Always check which one you are reading.
      </Callout>

      <h2>The simplest case: a dot product</h2>
      <p>
        Multiply two lists pairwise and add up the results. Watch the counters: each pair costs 4 bytes to bring in (two FP16 numbers) and buys 2 FLOPs of work.
      </p>
      <Figure caption="Step through a 6-element dot product. Each pair is fetched, used once and discarded.">
        <DotCounter />
      </Figure>
      <p>
        However long the vectors are, the ratio never changes: 2 FLOPs per 4 bytes, <strong>0.5 FLOP/byte</strong>. Nothing is reused. That makes a dot product
        on its own a &ldquo;grocery-heavy&rdquo; recipe, and as we will see, a modern GPU needs hundreds of FLOPs per byte to stay busy.
      </p>

      <h2>Matrix multiply: the operation that dominates</h2>
      <p>
        A layer of neurons multiplies an activation matrix <Tex>{"A"}</Tex> (<Tex>{"M"}</Tex> tokens × <Tex>{"K"}</Tex> inputs) by a weight matrix
        <Tex>{"B"}</Tex> (<Tex>{"K"}</Tex> inputs × <Tex>{"N"}</Tex> outputs). Each output element is one dot product of length <Tex>{"K"}</Tex>.
      </p>
      <Figure caption="Step through where 2MNK comes from. Notice how each row of A is used again and again.">
        <MatmulSteps />
      </Figure>
      <Tex block>{"\\text{FLOPs} = 2MNK \\qquad \\text{bytes} = s\\,(MK + KN + MN)"}</Tex>
      <p>
        where <Tex>{"s"}</Tex> is bytes per number (2 for FP16). The crucial difference from a dot product: the work grows as a <em>product</em> of three sizes,
        while the data only grows as products of two. Every number in A is used <Tex>{"N"}</Tex> times and every weight in B is used <Tex>{"M"}</Tex> times.
        That reuse is free intensity.
      </p>
      <h3>Worked example: one layer of a 7B-class model</h3>
      <p>
        Take a weight matrix of size 4096 × 4096 (typical for a model with ~7 billion parameters) in FP16, and push one token through it (<Tex>{"M = 1"}</Tex>):
      </p>
      <ul>
        <li>FLOPs: <Tex>{"2 \\times 1 \\times 4096 \\times 4096 \\approx 33.6"}</Tex> million.</li>
        <li>Bytes: weights <Tex>{"2 \\times 4096^2 \\approx 33.6"}</Tex> MB, plus a tiny 8 KB in and 8 KB out.</li>
        <li>Intensity: <strong>≈ 1 FLOP/byte</strong>. The weights dominate, and each is used exactly once.</li>
      </ul>
      <p>
        Now push 2,048 tokens through the same weights at once (a long prompt). FLOPs grow 2,048×, but the weights are still read only once:
        intensity jumps to about <strong>1,000 FLOP/byte</strong>. Same layer, a thousand times more &ldquo;cooking per bag&rdquo;. Try it:
      </p>
      <Figure caption="Matmul calculator. Click the presets, then watch where the bytes go: at M = 1 almost all traffic is weights.">
        <MatmulCalc />
      </Figure>
      <Callout>
        FLOPs scale with <Tex>{"M \\cdot N \\cdot K"}</Tex>; bytes scale with <Tex>{"MK + KN + MN"}</Tex>. When one dimension is tiny (<Tex>{"M = 1"}</Tex>),
        intensity collapses to about <Tex>{"2/s"}</Tex>, no matter how large the matrix. When all three are large, intensity grows roughly with the smallest of them.
      </Callout>

      <h2>Convolution: a matmul in disguise</h2>
      <p>
        Image models use convolutions: a small filter (say 3×3) slides across the image, and at each position it does a little dot product with the pixels underneath.
        A layer has many filters (output channels), and each filter looks through many input channels at once.
      </p>
      <Figure caption="Press Play: one 3×3 filter visits 16 positions. Its 9 weights are reused at every stop.">
        <ConvSlide />
      </Figure>
      <p>
        Unroll the sliding windows and the arithmetic is exactly a matmul with <Tex>{"M = H_o W_o"}</Tex> (output pixels), <Tex>{"K = C_{in} k^2"}</Tex> (pixels under a filter) and
        <Tex>{"N = C_{out}"}</Tex> (filters):
      </p>
      <Tex block>{"\\text{FLOPs} = 2\\, H_o W_o \\cdot C_{in} k^2 \\cdot C_{out}"}</Tex>
      <p>
        Bytes are counted from the real tensors (input image, filters, output image), not the unrolled copy, because good kernels never build it in memory.
        Early layers have big images and few channels, so <em>activations</em> dominate traffic; late layers have tiny images and many channels, so <em>weights</em> dominate.
      </p>
      <Figure caption="Convolution calculator (batch 1, FP16). Compare an early layer with a late one.">
        <ConvCalc />
      </Figure>

      <h2>Attention: work that grows with the square of the length</h2>
      <p>
        Attention, which you met in the Transformer chapter, compares every token with every other token. For one head with <Tex>{"n"}</Tex> tokens and head size
        <Tex>{"d"}</Tex>, it does two matmuls whose shapes are worth seeing:
      </p>
      <Figure caption="Step through the shapes of attention for one head.">
        <AttnShapes />
      </Figure>
      <Tex block>{"\\text{FLOPs} \\approx 4 n^2 d \\quad\\text{per head}"}</Tex>
      <p>The bytes depend on <em>how</em> it is computed, which is why attention is a favourite target for clever kernels:</p>
      <ul>
        <li><strong>Naive:</strong> write the <Tex>{"n\\times n"}</Tex> score table to memory, read it back for the softmax, write the result, read it again. That <Tex>{"n^2"}</Tex> traffic dominates.</li>
        <li><strong>Fused</strong> (the FlashAttention idea, covered later): keep scores on-chip in small tiles. Traffic is just Q, K, V and the output, <Tex>{"4nds"}</Tex> bytes, so intensity grows with <Tex>{"n"}</Tex>.</li>
        <li><strong>Decode:</strong> generating one new token means one query against <Tex>{"n"}</Tex> cached keys and values. FLOPs <Tex>{"4nd"}</Tex>, bytes <Tex>{"2nds"}</Tex>: intensity is stuck at about 1, however long the context.</li>
      </ul>
      <Figure caption="Same operation, three very different intensities (log scale). Drag the sequence length.">
        <AttnCalc />
      </Figure>

      <h2>The cheap-looking operations: elementwise</h2>
      <p>
        Activation functions, residual additions, scaling and normalisation touch every number but do only a handful of FLOPs each. They look free on a FLOP count,
        but they are pure grocery runs:
      </p>
      <Figure caption="Adding two tensors: 1 FLOP for every 6 bytes. On a GPU this is limited entirely by memory speed.">
        <Elementwise />
      </Figure>
      <p>This is why compilers work so hard to <em>fuse</em> such operations into the matmul next to them: if the data is already on-chip, the extra trip disappears.</p>

      <h2>Putting it together: one Transformer layer</h2>
      <p>
        A classic Transformer layer of width <Tex>{"d"}</Tex> has four <Tex>{"d\\times d"}</Tex> attention projections and an MLP that expands to
        <Tex>{"4d"}</Tex> and back. That is <Tex>{"4d^2 + 8d^2 = 12d^2"}</Tex> weights. Each token does one MAC per weight, so
      </p>
      <Tex block>{"\\text{FLOPs per token per layer} \\approx \\underbrace{24\\,d^2}_{\\text{weights: } 2 \\times 12d^2} + \\underbrace{4\\,n\\,d}_{\\text{attention over } n \\text{ tokens}}"}</Tex>
      <Figure caption="Where the work goes for one token that attends to n earlier tokens. At short context the weight matmuls (blue, green) dominate; push the context up and attention (red) takes over.">
        <LayerBudget />
      </Figure>

      <h3>The whole-model rule of thumb</h3>
      <p>
        Add up every layer and you get one of the most useful approximations in the field. For a dense model with <Tex>{"P"}</Tex> parameters, ignoring attention:
      </p>
      <Tex block>{"\\text{FLOPs per token} \\approx 2P \\qquad \\text{weight bytes per decode step} \\approx s\\,P"}</Tex>
      <DataTable
        head={["Model (FP16)", "FLOPs per token", "Weight bytes read per step", "Intensity at 1 token"]}
        rows={[
          ["8B parameters", "≈ 16 GFLOP", "≈ 16 GB", "≈ 1"],
          ["70B parameters", "≈ 140 GFLOP", "≈ 140 GB", "≈ 1"],
          ["405B parameters", "≈ 810 GFLOP", "≈ 810 GB", "≈ 1"],
        ]}
      />
      <p>
        Generating one token for one user reads every weight once and uses it once. That intensity of about 1 is the single most important number in LLM inference,
        and the next two chapters explain why it is so bad, and what to do about it.
      </p>
      <Callout kind="warn" title="What counting leaves out">
        Ideal byte counts assume perfect reuse through caches and on-chip memory; real kernels move more. FLOP counts ignore whether the chip has a fast unit
        for that kind of FLOP (a softmax&apos;s exponentials do not run on matrix units). Counting gives you a floor on bytes and a fixed amount of work; it is a
        starting point, not a stopwatch.
      </Callout>

      <Quiz
        q="A matmul multiplies a 1 × 8192 activation by an 8192 × 8192 FP16 weight matrix. Roughly what is its arithmetic intensity?"
        choices={["About 1 FLOP/byte", "About 8 FLOP/byte", "About 4,000 FLOP/byte", "It depends on the GPU"]}
        answer={0}
        explain="FLOPs = 2 × 8192² ≈ 134M; bytes ≈ 2 × 8192² ≈ 134 MB (the weights). One FLOP per byte. Intensity is a property of the operation, not the chip."
      />
      <Quiz
        q="Which of these has the highest arithmetic intensity?"
        choices={["Adding two large tensors", "A dot product of two long vectors", "Prefill of a 2,048-token prompt through a 4096 × 4096 layer", "Decode attention over a 100,000-token cache"]}
        answer={2}
        explain="Prefill reuses each weight for every one of the 2,048 tokens, giving roughly 1,000 FLOP/byte. The other three use each byte about once."
      />

      <Recap items={[
        <>Every operation has two costs: <strong>FLOPs</strong> (arithmetic) and <strong>bytes</strong> (data moved to and from memory). A MAC is 2 FLOPs.</>,
        <><strong>Arithmetic intensity</strong> = FLOPs ÷ bytes: how much work each byte buys. It belongs to the operation, not the chip.</>,
        <>Matmul: <Tex>{"2MNK"}</Tex> FLOPs over <Tex>{"s(MK+KN+MN)"}</Tex> bytes. Reuse makes intensity grow with size; a skinny dimension kills it.</>,
        <>Convolution is a matmul in disguise; attention costs <Tex>{"4n^2d"}</Tex> FLOPs per head, and its bytes depend on how it is computed.</>,
        <>A dense model does ≈ <Tex>{"2P"}</Tex> FLOPs per token and decoding reads ≈ <Tex>{"sP"}</Tex> bytes: intensity ≈ 1 for a single user.</>,
      ]} />
      <p>Next: the three families of linear-algebra routines, and why matrix-vector and matrix-matrix behave so differently.</p>
    </>
  );
}
