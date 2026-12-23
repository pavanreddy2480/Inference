"use client";
import { useState, type ReactNode } from "react";
import {
  Svg, Arrow, Label, palette, type Tone,
  Callout, Figure, Slider, Stats, Choice, Bars, Tex, Code, DataTable,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";
import { ThreeReuses } from "@/components/figures/hardware";

/* ----------------------------------------------------------------------------
 * Global-buffer traffic of one GEMM, O[M×N] = I[M×K] · W[K×N], on a P×P array,
 * for the three classic dataflows. Simple counting model (see the text):
 *  - the stationary tensor is read once;
 *  - a streamed tensor is re-read once per tile of the *other* spatial dimension;
 *  - when K is split across tiles, partial sums are written and read back
 *    between tiles, unless an accumulator memory beside the array holds them.
 * Inputs and weights are BF16 (2 bytes), partial sums FP32 (4 bytes).
 * ------------------------------------------------------------------------- */
const P = 128;
type Shape = "q" | "up";
const SHAPES: Record<Shape, { label: string; K: number; N: number }> = {
  q: { label: "Q projection, 4096 → 4096", K: 4096, N: 4096 },
  up: { label: "MLP up projection, 4096 → 14336", K: 4096, N: 14336 },
};

function traffic(M: number, K: number, N: number, acc: boolean) {
  const c = (x: number) => Math.ceil(x / P);
  const psum = acc ? M * N * 2 : (M * N * c(K) + M * N * (c(K) - 1)) * 4; // bytes
  const out = M * N * 2;
  return {
    ws: { I: M * K * c(N) * 2, W: K * N * 2, O: acc ? out : psum },
    os: { I: M * K * c(N) * 2, W: K * N * c(M) * 2, O: out },
    is: { I: M * K * 2, W: K * N * c(M) * 2, O: acc ? out : psum },
    min: M * K * 2 + K * N * 2 + out,
  };
}

function TrafficCalc() {
  const [shape, setShape] = useState<Shape>("q");
  const [logM, setLogM] = useState(0);
  const [acc, setAcc] = useState<"yes" | "no">("no");
  const M = 2 ** logM;
  const { K, N } = SHAPES[shape];
  const t = traffic(M, K, N, acc === "yes");
  const mb = (b: number) => b / 1e6;
  const tot = (x: { I: number; W: number; O: number }) => x.I + x.W + x.O;
  const f = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} GB` : `${v.toFixed(v < 10 ? 2 : 0)} MB`);
  return (
    <div>
      <Choice value={shape} onChange={setShape} options={(Object.keys(SHAPES) as Shape[]).map((k) => ({ value: k, label: SHAPES[k].label }))} />
      <div className="mt-2" />
      <Choice label="Accumulator memory beside the array?" value={acc} onChange={setAcc}
        options={[{ value: "no", label: "No: partial sums go back to the buffer" }, { value: "yes", label: "Yes: partial sums stay local" }]} />
      <div className="mt-3" />
      <Slider label="Tokens in the batch, M" value={logM} min={0} max={13} onChange={setLogM} format={() => M.toLocaleString("en-US")} />
      <div className="mt-3" />
      <Bars format={f} items={[
        { label: "Weight stationary", value: mb(tot(t.ws)), tone: "blue", note: `W ${f(mb(t.ws.W))}, I ${f(mb(t.ws.I))}, sums ${f(mb(t.ws.O))}` },
        { label: "Output stationary", value: mb(tot(t.os)), tone: "sage", note: `W ${f(mb(t.os.W))}, I ${f(mb(t.os.I))}, sums ${f(mb(t.os.O))}` },
        { label: "Input stationary", value: mb(tot(t.is)), tone: "plum", note: `W ${f(mb(t.is.W))}, I ${f(mb(t.is.I))}, sums ${f(mb(t.is.O))}` },
        { label: "Floor: every tensor moved once", value: mb(t.min), tone: "muted" },
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified counting model on a 128×128 array, BF16 inputs and weights, FP32 partial sums. Traffic to the on-chip global buffer, not DRAM.</p>
    </div>
  );
}

/** Which dataflows can fill a P×P array when M is small. */
function FillCalc() {
  const [m, setM] = useState(1);
  const used = (a: number) => Math.min(a, P) / P;
  return (
    <div>
      <Slider label="Tokens in the batch, M" value={m} min={1} max={256} onChange={setM} />
      <Stats items={[
        ["Weight stationary (array holds K × N)", `${(used(4096) * used(4096) * 100).toFixed(0)}% of cells hold data, but each loaded tile is used by only ${m} row${m > 1 ? "s" : ""}`],
        ["Output stationary (array holds M × N)", `${(used(m) * 100).toFixed(m < 13 ? 1 : 0)}% of cells hold an output`],
        ["Input stationary (array holds M × K)", `${(used(m) * 100).toFixed(m < 13 ? 1 : 0)}% of cells hold an input`],
      ]} />
    </div>
  );
}

const ROW_FILTER = [1, 2, 1];
const ROW_INPUT = [3, 1, 4, 1, 5];

/* ----------------------------------------------------------------------------
 * Figures. `Cell` draws a small square holding one value (with an optional pin
 * for "stays put"); reused by every figure below.
 * ------------------------------------------------------------------------- */
function Cell({ x, y, s = 26, tone, children, pin = false, strong = false }: {
  x: number; y: number; s?: number; tone: Tone; children?: ReactNode; pin?: boolean; strong?: boolean;
}) {
  return (
    <g>
      <rect x={x} y={y} width={s} height={s} rx={4} fill={palette[tone]} fillOpacity={strong ? 0.6 : 0.22} stroke={palette[tone]} strokeWidth={strong ? 2 : 1.2} />
      <text x={x + s / 2} y={y + s / 2 + 4.5} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{children}</text>
      {pin && (
        <g>
          <line x1={x + s - 2} y1={y + 2} x2={x + s + 4} y2={y - 6} stroke={palette.ink} strokeWidth={1.4} />
          <circle cx={x + s + 5} cy={y - 7} r={3.5} fill={palette.clay} stroke={palette.ink} strokeWidth={1} />
        </g>
      )}
    </g>
  );
}

/** 1. The energy ladder: relative cost of fetching one operand. */
function EnergyLadder() {
  const rungs: { y: number; name: string; cost: number; tone: Tone }[] = [
    { y: 62, name: "DRAM (off-chip)", cost: 200, tone: "blue" },
    { y: 138, name: "global buffer (SRAM)", cost: 6, tone: "ochre" },
    { y: 200, name: "neighbour PE", cost: 2, tone: "plum" },
    { y: 262, name: "register file", cost: 1, tone: "sage" },
  ];
  const BX = 330, BW = 290;
  const bw = (v: number) => +(24 + (Math.log10(v) / Math.log10(200)) * (BW - 24)).toFixed(1);
  return (
    <Svg w={660} h={330} label="A ladder of four places an operand can come from, cheapest at the bottom: register file 1 times a MAC, neighbour PE 2 times, global buffer 6 times, DRAM 200 times, with log-scale bars showing the costs.">
      <rect x={20} y={104} width={270} height={190} rx={12} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={28} y={120} anchor="start" size={11}>the chip</Label>
      {/* DRAM: big block outside the chip */}
      <rect x={60} y={34} width={190} height={50} rx={8} fill={palette.blue} fillOpacity={0.2} stroke={palette.blue} strokeWidth={1.5} />
      <Label x={155} y={64} size={12} tone="ink" bold>DRAM</Label>
      {/* global buffer: wide ochre bar */}
      <rect x={60} y={126} width={190} height={22} rx={5} fill={palette.ochre} fillOpacity={0.25} stroke={palette.ochre} strokeWidth={1.5} />
      <Label x={155} y={141} size={12} tone="ink" bold>global buffer</Label>
      {/* neighbour PE: two PEs and an arrow */}
      <rect x={90} y={184} width={46} height={32} rx={6} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
      <rect x={174} y={184} width={46} height={32} rx={6} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
      <Label x={113} y={204} size={11} tone="ink">PE</Label><Label x={197} y={204} size={11} tone="ink">PE</Label>
      <Arrow x1={138} y1={200} x2={170} y2={200} tone="plum" />
      {/* register file inside a PE */}
      <rect x={120} y={240} width={70} height={42} rx={6} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
      <rect x={130} y={252} width={22} height={18} rx={3} fill={palette.sage} fillOpacity={0.55} stroke={palette.sage} />
      <Label x={170} y={265} size={11} tone="ink">PE</Label>
      <Label x={110} y={265} anchor="end" size={11}>registers</Label>
      {rungs.map((r) => (
        <g key={r.name}>
          <line x1={262} y1={r.y} x2={BX - 6} y2={r.y} stroke={palette.line} strokeDasharray="2 3" />
          <rect x={BX} y={r.y - 11} width={bw(r.cost)} height={22} rx={4} fill={palette[r.tone]} fillOpacity={0.5} stroke={palette[r.tone]} />
          <Label x={BX + bw(r.cost) + 8} y={r.y + 4} anchor="start" size={13} tone="ink" bold>{r.cost}×</Label>
          <Label x={BX} y={r.y - 16} anchor="start" size={11}>{r.name}</Label>
        </g>
      ))}
      <Label x={BX} y={316} anchor="start" size={11}>energy per fetch, relative to one MAC (log scale)</Label>
      <Label x={155} y={318} size={11} tone="clay" bold>the arithmetic itself (one MAC): 1×</Label>
    </Svg>
  );
}

/** 2. Weight, output and input stationary: one thing pinned, two things move. */
type DF = { name: string; pinned: ["W" | "O" | "I", Tone]; lines: [string, string]; down: Tone[]; hop: boolean };
const DFS: DF[] = [
  { name: "Weight stationary", pinned: ["W", "blue"], lines: ["weights read once,", "sums travel"], down: ["clay"], hop: true },
  { name: "Output stationary", pinned: ["O", "sage"], lines: ["sums never travel,", "two tensors stream"], down: ["blue", "clay"], hop: false },
  { name: "Input stationary", pinned: ["I", "plum"], lines: ["inputs read once,", "sums travel"], down: ["blue"], hop: true },
];
function ThreeDataflows() {
  const PH = 128, PX = 190, PW = 84, PP = 112;
  return (
    <Svg w={660} h={3 * PH + 40} label="Three panels. Weight stationary: each PE pins a weight, inputs are broadcast down, partial sums hop from PE to PE and go up to the buffer at the end. Output stationary: each PE pins its output, weights and inputs both stream in, each PE writes its result up once. Input stationary: each PE pins an input, weights stream in, partial sums hop.">
      {DFS.map((d, k) => {
        const y0 = 8 + k * PH;
        return (
          <g key={d.name}>
            {k > 0 && <line x1={10} y1={y0 - 6} x2={650} y2={y0 - 6} stroke={palette.line} strokeDasharray="3 4" />}
            <Label x={16} y={y0 + 34} anchor="start" size={13} tone={d.pinned[1]} bold>{d.name}</Label>
            <Label x={16} y={y0 + 60} anchor="start" size={11}>{d.lines[0]}</Label>
            <Label x={16} y={y0 + 76} anchor="start" size={11}>{d.lines[1]}</Label>
            <rect x={170} y={y0 + 10} width={470} height={22} rx={5} fill={palette.ochre} fillOpacity={0.2} stroke={palette.ochre} />
            <Label x={405} y={y0 + 25} size={11} tone="ink">global buffer</Label>
            {[0, 1, 2, 3].map((i) => {
              const x = PX + i * PP, py = y0 + 70;
              return (
                <g key={i}>
                  {d.down.map((t, j) => <Arrow key={j} x1={x + 10 + j * 14} y1={y0 + 34} x2={x + 10 + j * 14} y2={py - 2} tone={t} />)}
                  {!d.hop && <Arrow x1={x + 72} y1={py - 2} x2={x + 72} y2={y0 + 36} tone="sage" dashed />}
                  {d.hop && i === 3 && <Arrow x1={x + 72} y1={py - 2} x2={x + 72} y2={y0 + 36} tone="sage" />}
                  <rect x={x} y={py} width={PW} height={42} rx={8} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
                  <Cell x={x + 30} y={py + 9} s={24} tone={d.pinned[1]} pin strong>{d.pinned[0]}</Cell>
                  {d.hop && i < 3 && <Arrow x1={x + PW + 2} y1={py + 21} x2={x + PP - 3} y2={py + 21} tone="sage" />}
                </g>
              );
            })}
            {!d.hop && <Label x={16} y={y0 + 100} anchor="start" size={11} tone="sage">dashed: written once, at the end</Label>}
          </g>
        );
      })}
      <g transform={`translate(170 ${3 * PH + 22})`}>
        <line x1={0} y1={0} x2={22} y2={0} stroke={palette.blue} strokeWidth={2} /><Label x={28} y={4} anchor="start" size={11}>weights move</Label>
        <line x1={130} y1={0} x2={152} y2={0} stroke={palette.clay} strokeWidth={2} /><Label x={158} y={4} anchor="start" size={11}>inputs move</Label>
        <line x1={250} y1={0} x2={272} y2={0} stroke={palette.sage} strokeWidth={2} /><Label x={278} y={4} anchor="start" size={11}>partial sums move</Label>
      </g>
    </Svg>
  );
}

/** 3. One PE doing a 1D convolution: filter pinned, input window slides. */
function RowStationaryPE() {
  const outs = [0, 1, 2].map((o) => ROW_INPUT.slice(o, o + 3).reduce((a, v, i) => a + v * ROW_FILTER[i], 0));
  const S = 30;
  return (
    <Svg w={660} h={330} label="One PE holds the filter row 1, 2, 1 and a sliding window of three inputs, currently 3, 1, 4. The remaining inputs 1 and 5 queue on the left. A partial-sum register on the right emits outputs 9, 10 and 11. Three snapshots below show the window at positions 0, 1 and 2, each bringing in one new input.">
      <rect x={150} y={20} width={330} height={156} rx={14} fill={palette.card} stroke={palette.line} strokeWidth={1.8} />
      <Label x={162} y={40} anchor="start" size={12} tone="ink" bold>one PE</Label>
      <Label x={186} y={78} anchor="start" size={11} tone="blue">filter row</Label>
      {ROW_FILTER.map((v, i) => <Cell key={i} x={256 + i * (S + 4)} y={58} s={S} tone="blue" pin={i === 2}>{v}</Cell>)}
      <Label x={186} y={133} anchor="start" size={11} tone="clay">window</Label>
      {ROW_INPUT.slice(0, 3).map((v, i) => <Cell key={i} x={256 + i * (S + 4)} y={112} s={S} tone="clay">{v}</Cell>)}
      <Label x={60} y={104} size={11}>rest of the row</Label>
      {ROW_INPUT.slice(3).map((v, i) => <Cell key={i} x={34 + i * (S + 4)} y={112} s={S} tone="clay">{v}</Cell>)}
      <Arrow x1={106} y1={127} x2={146} y2={127} tone="clay" />
      <rect x={400} y={96} width={52} height={52} rx={8} fill={palette.sage} fillOpacity={0.22} stroke={palette.sage} strokeWidth={1.5} />
      <Label x={426} y={128} size={18} tone="ink" bold>Σ</Label>
      <Arrow x1={360} y1={122} x2={396} y2={122} tone="sage" />
      <Arrow x1={454} y1={122} x2={500} y2={122} tone="sage" />
      <Label x={560} y={100} size={11}>outputs leave</Label>
      {outs.map((v, i) => <Cell key={i} x={506 + i * (S + 4)} y={107} s={S} tone="sage">{v}</Cell>)}
      {[0, 1, 2].map((o) => {
        const x0 = 30 + o * 210, y0 = 214;
        const win = ROW_INPUT.slice(o, o + 3);
        return (
          <g key={o}>
            <rect x={x0} y={y0} width={190} height={96} rx={10} fill={palette.sunken} stroke={palette.line} />
            <Label x={x0 + 12} y={y0 + 20} anchor="start" size={12} tone="ink" bold>position {o}</Label>
            {win.map((v, i) => <Cell key={i} x={x0 + 14 + i * 32} y={y0 + 34} s={28} tone="clay" strong={o > 0 && i === 2}>{v}</Cell>)}
            <Label x={x0 + 124} y={y0 + 53} size={14} tone="ink">→</Label>
            <Cell x={x0 + 140} y={y0 + 34} s={28} tone="sage" strong>{outs[o]}</Cell>
            <Label x={x0 + 12} y={y0 + 84} anchor="start" size={11} tone={o > 0 ? "clay" : "muted"}>{o === 0 ? "first three inputs loaded" : "one new input arrives"}</Label>
          </g>
        );
      })}
    </Svg>
  );
}

/** 4. Row stationary on a 3×3 PE array. */
function RowStationaryArray() {
  const X0 = 150, PW = 110, PH = 54, DX = 140, DY = 82, Y0 = 94;
  const pe = (r: number, c: number) => ({ x: X0 + c * DX, y: Y0 + r * DY });
  const mid = (r: number, c: number) => ({ x: pe(r, c).x + PW / 2, y: pe(r, c).y + PH / 2 });
  const diag = [1, 2, 3].map((k) => [0, 1, 2].flatMap((r) => [0, 1, 2].filter((c) => r + c === k).map((c) => mid(r, c))));
  return (
    <Svg w={660} h={380} label="A 3 by 3 grid of PEs. PE in row r and column c holds filter row r and receives input row r plus c. Filter rows are shared across each grid row, input rows are shared along diagonals, and partial sums flow up each column into output rows 0, 1 and 2.">
      {diag.map((pts, k) => (
        <polyline key={k} points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke={palette.clay} strokeWidth={2.2} strokeDasharray="6 4" />
      ))}
      {[0, 1, 2].map((c) => (
        <g key={c}>
          <rect x={pe(0, c).x} y={20} width={PW} height={32} rx={8} fill={palette.sage} fillOpacity={0.22} stroke={palette.sage} strokeWidth={1.5} />
          <Label x={pe(0, c).x + PW / 2} y={41} size={12} tone="ink" bold>output row {c}</Label>
          {[0, 1, 2].map((r) => <Arrow key={r} x1={pe(r, c).x + PW - 16} y1={pe(r, c).y - 1} x2={pe(r, c).x + PW - 16} y2={r === 0 ? 55 : pe(r - 1, c).y + PH + 3} tone="sage" />)}
        </g>
      ))}
      {[0, 1, 2].map((r) => (
        <g key={r}>
          <Label x={X0 - 14} y={pe(r, 0).y + PH / 2 + 4} anchor="end" size={12} tone="blue" bold>filter row {r} →</Label>
          {[0, 1].map((c) => <Arrow key={c} x1={pe(r, c).x + PW + 2} y1={pe(r, c).y + 14} x2={pe(r, c + 1).x - 3} y2={pe(r, c).y + 14} tone="blue" />)}
          {[0, 1, 2].map((c) => {
            const { x, y } = pe(r, c);
            return (
              <g key={c}>
                <rect x={x} y={y} width={PW} height={PH} rx={8} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
                <rect x={x + 8} y={y + 16} width={36} height={22} rx={4} fill={palette.blue} fillOpacity={0.22} stroke={palette.blue} />
                <Label x={x + 26} y={y + 31} size={12} tone="ink" bold>F{r}</Label>
                <rect x={x + 50} y={y + 16} width={44} height={22} rx={4} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} />
                <Label x={x + 72} y={y + 31} size={12} tone="ink" bold>In{r + c}</Label>
              </g>
            );
          })}
        </g>
      ))}
      <Label x={560} y={pe(2, 2).y + PH + 20} anchor="end" size={11} tone="clay">In2 goes to (2,0), (1,1), (0,2)</Label>
      <g transform="translate(150 362)">
        <line x1={0} y1={-4} x2={22} y2={-4} stroke={palette.blue} strokeWidth={2} /><Label x={28} y={0} anchor="start" size={11}>filters: across</Label>
        <line x1={130} y1={-4} x2={152} y2={-4} stroke={palette.clay} strokeWidth={2} strokeDasharray="6 4" /><Label x={158} y={0} anchor="start" size={11}>inputs: diagonally</Label>
        <line x1={280} y1={-4} x2={302} y2={-4} stroke={palette.sage} strokeWidth={2} /><Label x={308} y={0} anchor="start" size={11}>partial sums: up</Label>
      </g>
      <Label x={16} y={30} anchor="start" size={11}>5×5 input,</Label>
      <Label x={16} y={45} anchor="start" size={11}>3×3 filter →</Label>
      <Label x={16} y={60} anchor="start" size={11}>3×3 output</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The TPU keeps its weights still and lets everything else move. Is that the best choice? This chapter compares it with the others.
      </p>
      <p>
        Every multiply-accumulate in a neural network touches three numbers: a <strong>weight</strong>, an <strong>input</strong> activation, and a
        <strong> partial sum</strong> that it reads, adds to, and writes back. In <em>How a systolic array computes</em> you saw two ways to arrange this on
        a grid: keep the outputs still and stream the rest (output stationary), or keep the weights still and stream the rest (weight stationary). Those are
        two members of a small family of <strong>dataflows</strong>.
      </p>
      <p>
        A dataflow is a decision about which of the three numbers stays put inside each processing element (PE) while the other two move. That sounds like
        a detail. It is not: on a modern accelerator, moving a number costs more energy than multiplying it, so the dataflow decides how much of the chip&rsquo;s
        power goes into arithmetic and how much into shuffling data. In this chapter you will see where the energy goes, meet the four classic dataflows,
        count the memory traffic each one causes for a real Llama layer, work through Eyeriss&rsquo;s clever row-stationary dataflow by hand, and see which
        dataflows hide inside chips and kernels you already know.
      </p>

      <h2>Where the energy goes</h2>
      <p>
        In <em>Hardware cost of multipliers and MACs</em> you compared the energy of arithmetic with the energy of memory. Researchers at MIT who designed the
        Eyeriss accelerator measured the same thing from the point of view of a single MAC in a spatial chip. Normalising the cost of one MAC to 1, they
        reported roughly these relative energies to fetch one operand:
      </p>
      <DataTable
        head={["Where the operand comes from", "Typical size", "Energy relative to one MAC"]}
        rows={[
          ["The PE's own register file", "under 1 KB", "about 1×"],
          ["A neighbouring PE", "(one hop on the array)", "about 2×"],
          ["The on-chip global buffer", "100 to 500 KB", "about 6×"],
          ["Off-chip DRAM", "gigabytes", "about 200×"],
        ]}
      />
      <p>
        Now count. A MAC needs a weight, an input and a partial sum, and writes the partial sum back: four accesses. If all four went to DRAM, one MAC
        would cost about <Tex>{"4 \\times 200 = 800"}</Tex> times the arithmetic itself. If all four came from the PE&rsquo;s registers, about 4 times. The two
        hundred-fold gap between those is what a dataflow is trying to close. The goal is simple to state: <strong>serve as many accesses as possible from the
        cheap levels</strong>, by reusing each value many times once it has climbed down the hierarchy.
      </p>
      <Figure title="One trip to DRAM costs as much as hundreds of multiplies" caption="Notice how lopsided the ladder is: on the log scale the DRAM bar dwarfs the rest, because one DRAM fetch costs as much as two hundred multiply-adds.">
        <EnergyLadder />
      </Figure>

      <h2>Three kinds of reuse</h2>
      <p>
        Take one layer, <Tex>{"O = I \\cdot W"}</Tex>, with <Tex>{"M"}</Tex> tokens, <Tex>{"K"}</Tex> input features and <Tex>{"N"}</Tex> output features:
      </p>

      <Figure title="Three numbers worth holding on to" caption="Pick a kind of reuse. The strongly coloured square stays while its partners pass by."><ThreeReuses /></Figure>
      <Tex block>{"O_{mn} = \\sum_{k=1}^{K} I_{mk}\\, W_{kn}"}</Tex>
      <p>Each of the three tensors can be reused, in a different way:</p>
      <ul>
        <li><strong>Weight reuse.</strong> Weight <Tex>{"W_{kn}"}</Tex> is used once for every token: <Tex>{"M"}</Tex> times. For the Q projection of
          Llama 3 8B in a 2,048-token prefill, that is 2,048 uses per weight. In a decode step with one sequence, it is one use.</li>
        <li><strong>Input reuse.</strong> Input <Tex>{"I_{mk}"}</Tex> is used once for every output feature: <Tex>{"N"}</Tex> times, 4,096 times for the
          Q projection, regardless of batch size.</li>
        <li><strong>Partial-sum reuse.</strong> Output <Tex>{"O_{mn}"}</Tex> is built up from <Tex>{"K"}</Tex> products. Its running sum is read and written{" "}
          <Tex>{"K"}</Tex> times, 4,096 times, before it is final.</li>
      </ul>
      <p>
        A PE only has room for a few numbers, so it cannot exploit all three kinds of reuse at once. It can pin one kind of number in its registers and use it
        until its reuse is exhausted. The other two must travel: between PEs (cheap), or to and from the global buffer (less cheap). That choice is the
        dataflow.
      </p>
      <Analogy title="A kitchen with one tiny counter">
        <p>
          Return to the kitchen from Part A. Each cook (PE) has a counter with room for one item. A cook making many sandwiches can keep the <em>knife and
          butter</em> on the counter and have bread brought over (one thing stays, the others come and go), or keep the <em>sandwich being built</em> on the
          counter and have each ingredient brought over in turn. Either way someone is walking to the pantry. The dataflow decides who walks, for what,
          and how often.
        </p>
      </Analogy>

      <h2>The four classic dataflows</h2>
      <p>
        Vivienne Sze, Yu-Hsin Chen, Joel Emer and colleagues, who built Eyeriss, sorted accelerators into a few families by what stays in the PE. Here
        they are, in the order they are easiest to understand.
      </p>
      <h3>Weight stationary (WS)</h3>
      <p>
        Each PE loads a weight once and keeps it. Inputs are broadcast or passed along so that every PE holding a weight that needs them sees them, and partial
        sums flow from PE to PE (down a column, in a systolic array) collecting one product from each. This is the TPU&rsquo;s MXU and NVIDIA&rsquo;s open-source
        NVDLA. It is natural for inference, where weights are the one tensor that is the same for every request.
      </p>
      <h3>Output stationary (OS)</h3>
      <p>
        Each PE owns one output and keeps its running sum in a register from the first product to the last. Inputs and weights both stream past. The 3×3
        example in <em>How a systolic array computes</em> was output stationary, as was the ShiDianNao vision accelerator. Partial sums never travel, which saves the accesses
        that happen most often (<Tex>{"K"}</Tex> per output), at the cost of streaming two tensors instead of one.
      </p>
      <h3>Input stationary (IS)</h3>
      <p>
        Each PE holds an input activation and keeps it while weights stream past and partial sums move on to be finished elsewhere. It is the mirror image of
        weight stationary, with inputs and weights swapped. It is rarer, but useful when inputs are reused far more than weights, as in the sparse CNN
        accelerator SCNN.
      </p>
      <h3>Row stationary (RS)</h3>
      <p>
        Eyeriss&rsquo;s own dataflow, designed for convolutions. Instead of maximising one kind of reuse, each PE holds a <em>row</em> of filter weights, slides a row
        of the input past it, and passes rows of partial sums to its neighbour. It tries to exploit all three kinds of reuse a little. It gets its own
        section below.
      </p>
      <Figure title="One thing stays, the other two move" caption="Notice that in every panel exactly one thing is pinned in the PEs and the other two move; the dataflows differ only in which tensor gets to stay.">
        <ThreeDataflows />
      </Figure>

      <h2>Counting the traffic for a real layer</h2>
      <p>
        Let us make this quantitative for a 128×128 array, the size of an MXU in most TPUs, running a Llama 3 8B projection. A 2D array has room for two of the
        three GEMM dimensions; the third streams through over time. Each dataflow picks a different pair:
      </p>
      <DataTable
        head={["Dataflow", "Array holds a tile of", "Streams through time", "Tensor read once"]}
        rows={[
          ["Weight stationary", "W: K × N (128 × 128)", "the M token rows", "W"],
          ["Output stationary", "O: M × N", "the K reduction", "O (written once)"],
          ["Input stationary", "I: M × K", "the N output columns", "I"],
        ]}
      />
      <p>
        Now think about the tensors that are <em>not</em> stationary. Take weight stationary. The array holds a 128×128 tile of <Tex>{"W"}</Tex>, so to cover a
        4096×4096 weight matrix it must be loaded with <Tex>{"32 \\times 32 = 1024"}</Tex> tiles. Each time, all <Tex>{"M"}</Tex> token rows must stream through
        with the matching 128 input values. So each input value is read once for every tile in its row of tiles: <Tex>{"N/128 = 32"}</Tex> times. That gives a
        simple rule:
      </p>
      <Tex block>{"\\text{reads of a streamed tensor} = (\\text{its size}) \\times \\frac{\\text{the other spatial dimension}}{128}"}</Tex>
      <p>
        Apply it to all three dataflows, with <Tex>{"\\lceil \\cdot \\rceil"}</Tex> meaning &ldquo;round up&rdquo; (a partial tile still costs a full pass):
      </p>
      <DataTable
        head={["Dataflow", "Weight reads", "Input reads", "Partial-sum traffic"]}
        rows={[
          ["Weight stationary", <Tex key="a">{"KN"}</Tex>, <Tex key="b">{"MK \\lceil N/128 \\rceil"}</Tex>, <>write and re-read <Tex>{"MN"}</Tex> sums about <Tex>{"\\lceil K/128 \\rceil"}</Tex> times</>],
          ["Output stationary", <Tex key="c">{"KN \\lceil M/128 \\rceil"}</Tex>, <Tex key="d">{"MK \\lceil N/128 \\rceil"}</Tex>, <>write <Tex>{"MN"}</Tex> results once</>],
          ["Input stationary", <Tex key="e">{"KN \\lceil M/128 \\rceil"}</Tex>, <Tex key="f">{"MK"}</Tex>, <>write and re-read <Tex>{"MN"}</Tex> sums about <Tex>{"\\lceil K/128 \\rceil"}</Tex> times</>],
        ]}
      />
      <p>
        Work through the Q projection (<Tex>{"K = N = 4096"}</Tex>) with a 4,096-token prefill, counting elements. The weights are 16.8 million values. Any streamed
        tensor costs <Tex>{"4096 \\times 4096 \\times 32 \\approx 537"}</Tex> million reads. So:
      </p>
      <ul>
        <li><strong>Output stationary:</strong> two streamed tensors, about 537 M + 537 M reads, plus 16.8 M result writes. About 1.09 billion accesses.</li>
        <li><strong>Weight stationary:</strong> 16.8 M weight reads plus 537 M input reads, but partial sums: 32 tiles along <Tex>{"K"}</Tex> each produce 16.8 M
          partial sums that must be written and read back. That adds about a billion accesses, in 4-byte FP32 at that.</li>
        <li><strong>Weight stationary with an accumulator memory:</strong> if a dedicated SRAM beside the array holds the partial sums while the 32 tiles are
          added (as the TPU&rsquo;s accumulators do), the partial-sum traffic to the global buffer disappears. Total: about 16.8 M + 537 M + 16.8 M, roughly half
          of output stationary.</li>
      </ul>
      <p>Try it yourself, including the case that matters most for LLM serving, a single decode token:</p>
      <Figure title="With one token, every choice costs the same" caption="Start at M = 1 (one decode token): all three dataflows land on the same floor, the cost of reading every weight once. Then raise M to 4,096 and switch the accumulator on and off. Notice that the dataflows only differ once there is reuse to exploit.">
        <TrafficCalc />
      </Figure>
      <Callout title="What the calculator shows">
        <p>
          At decode, <Tex>{"M = 1"}</Tex>, every dataflow is dominated by reading the weights once, and no choice of what stays put can avoid that: the weights
          have no reuse to exploit. Dataflows only matter when there is reuse, which in LLM inference means prefill or large decode batches. And the best
          real designs are hybrids: weight stationary in the array, output stationary in the accumulators beside it.
        </p>
      </Callout>
      <p>
        Traffic is not the only issue at small <Tex>{"M"}</Tex>. Look at what each dataflow places in the array. Output and input stationary put the <Tex>{"M"}</Tex> dimension
        across one side of the array, so with a single token only one row out of 128 has anything to do. Weight stationary fills the whole array with weights, but
        each loaded tile is used for only <Tex>{"M"}</Tex> ticks before the next one is needed, so the array waits on weight loading (the TPU v1 bottleneck from
        <em> TPU architecture</em>).
      </p>
      <Figure title="A thin job cannot fill the array" caption="Drag M from 1 upwards. Notice that output and input stationary cannot even occupy the array until M reaches the array side, while weight stationary occupies it but starves for weights.">
        <FillCalc />
      </Figure>
      <Quiz
        q="In the simple counting model, why does output stationary read the weights ⌈M/128⌉ times while weight stationary reads them once?"
        choices={[
          "Output stationary stores weights in FP32, so it needs more reads",
          "Output stationary holds a tile of outputs, so every 128 tokens form a new tile that needs all the weights streamed through again",
          "Weight stationary compresses the weights",
          "Output stationary has no global buffer",
        ]}
        answer={1}
        explain={<>An output-stationary array covers 128 tokens × 128 output features at a time. To finish those outputs, all K weights of those 128 columns must stream past.
          The next group of 128 tokens is a new tile, and the same weights must stream past again. Weight stationary instead loads each weight once and streams all M tokens
          through it.</>}
      />

      <h2>Row stationary, by hand</h2>
      <p>
        Transformers are mostly plain matrix multiplies, but convolutions dominated vision models when Eyeriss was built (2016), and they have a richer reuse
        structure. In a convolution, a small filter slides across an image, so every weight is reused at many positions, every input pixel is used by several
        overlapping filter positions, and every output sums many products. Eyeriss&rsquo;s <strong>row stationary</strong> dataflow tries to catch all three.
      </p>
      <h3>One PE: a 1D convolution</h3>
      <p>
        The building block is a one-dimensional convolution done entirely inside one PE. The PE keeps one row of the filter in its registers, here three
        weights <Tex>{"[1, 2, 1]"}</Tex>, and one row of the input, <Tex>{"[3, 1, 4, 1, 5]"}</Tex>, slides past. Each output is the dot product of the filter
        with a window of three inputs:
      </p>
      <DataTable
        head={["Output", "Input window in the PE", "Products with the filter row", "Partial sum"]}
        rows={[0, 1, 2].map((o) => {
          const win = ROW_INPUT.slice(o, o + 3);
          const prods = win.map((v, i) => `${ROW_FILTER[i]}×${v}`);
          const s = win.reduce((a, v, i) => a + v * ROW_FILTER[i], 0);
          return [String(o), `[${win.join(", ")}]`, prods.join(" + "), <strong key={o}>{s}</strong>];
        })}
      />
      <p>
        Notice the reuse inside this one PE. The three weights were loaded once and used three times each (weight reuse). Each new output needed only
        <em> one</em> new input, because the window slides by one and two of its three values are already in the registers (input reuse). And the partial
        sum for each output stayed in the PE while its three products were added (partial-sum reuse). All of it from the cheapest level, the register file.
      </p>
      <Figure title="The filter stays and one new value arrives" caption="Notice that the filter never moves and each new output needs just one new input, because two of the three window values are already in the PE.">
        <RowStationaryPE />
      </Figure>
      <h3>Many PEs: a 2D convolution</h3>
      <p>
        A 2D convolution is a sum of 1D convolutions. Take a 3×3 filter over a 5×5 image, which gives a 3×3 output. Output row 0 is: filter row 0 convolved
        with input row 0, plus filter row 1 with input row 1, plus filter row 2 with input row 2. Output row 1 uses the same filter rows with input rows 1, 2 and
        3. Eyeriss arranges a 3×3 block of PEs so that:
      </p>
      <ul>
        <li>PE <Tex>{"(r, c)"}</Tex> holds <strong>filter row</strong> <Tex>{"r"}</Tex> and receives <strong>input row</strong> <Tex>{"r + c"}</Tex>.</li>
        <li>Each PE produces one row of partial sums, and these flow <strong>vertically</strong> through column <Tex>{"c"}</Tex>, adding up the three rows into
          <strong> output row</strong> <Tex>{"c"}</Tex>.</li>
        <li>Filter rows are reused <strong>horizontally</strong>: all three PEs in grid row <Tex>{"r"}</Tex> hold the same filter row.</li>
        <li>Input rows are reused <strong>diagonally</strong>: input row 2 is needed by PEs (2,0), (1,1) and (0,2), so it is sent to all three.</li>
      </ul>
      <Figure title="Three kinds of reuse at once" caption="Notice the three directions of reuse: filter rows shared across each grid row, input rows shared along the diagonals, partial sums summed up each column.">
        <RowStationaryArray />
      </Figure>
      <p>
        The real Eyeriss chip (65 nm, 2016) has 168 PEs in a 12 × 14 grid and a 108 KB global buffer, and a mapping step folds layers of any size onto that grid.
        In the authors&rsquo; comparison on AlexNet&rsquo;s convolution layers, row stationary used about 1.4 to 2.5 times less energy than the weight-, output- and
        input-stationary alternatives on the same hardware budget, because it balances the three kinds of reuse instead of maximising one.
      </p>
      <Callout kind="warn" title="Why transformers care less about row stationary">
        <p>
          Row stationary shines on convolutions, where every tensor has local, sliding-window reuse. A transformer layer is a plain matrix multiply: no
          sliding window, so the extra cleverness has little to catch, and its control is more complex. For LLMs, the simpler three dataflows (plus accumulators)
          are what you will find. Eyeriss v2 went further and made the dataflow flexible per layer.
        </p>
      </Callout>

      <h2>Dataflows you have already met</h2>
      <p>
        The vocabulary of dataflows is not only for exotic chips. It describes the GPU kernels from Part C just as well, once you think of a
        streaming multiprocessor&rsquo;s registers and shared memory as the &ldquo;PE&rdquo; and HBM as the far memory.
      </p>
      <DataTable
        head={["Hardware or kernel", "What stays put", "Dataflow"]}
        rows={[
          ["Google TPU MXU, AWS Trainium, NVDLA", "A tile of weights in the array; sums in accumulators beside it", "Weight stationary (+ output stationary accumulators)"],
          ["Tiled GEMM on a GPU (cuBLAS, CUTLASS)", "Each warp's output tile in registers, while A and B tiles stream through shared memory", "Output stationary"],
          ["FlashAttention", "A block of queries and its output accumulator in on-chip memory, while K and V blocks stream past", "Query and output stationary"],
          ["ShiDianNao", "One output pixel per PE", "Output stationary"],
          ["SCNN", "Input activations (sparse)", "Input stationary"],
          ["Eyeriss", "Filter rows and sliding input rows", "Row stationary"],
        ]}
      />
      <p>
        Recall <em>FlashAttention</em>: the kernel loads a block of queries into SRAM once, keeps a running output and running softmax statistics for it, and
        streams every block of keys and values past it. That is a dataflow choice: the output is stationary, exactly to avoid writing the huge attention matrix
        (a gigantic set of partial results) back to HBM.
      </p>
      <p>Here is the matrix multiply from the last two chapters as nested loops, written two ways. The arithmetic is identical; only the order of the loops, and so what stays put, changes:</p>
      <Code title="The same GEMM, two dataflows (P = array side)">{`# Weight stationary: the W tile is the outer thing; tokens stream through it
for n0 in range(0, N, P):
    for k0 in range(0, K, P):
        w_tile = W[k0:k0+P, n0:n0+P]          # loaded once, held in the PEs
        for m in range(M):                     # stream every token
            acc[m, n0:n0+P] += X[m, k0:k0+P] @ w_tile    # sums go to accumulators

# Output stationary: the O tile is the outer thing; K streams through it
for m0 in range(0, M, P):
    for n0 in range(0, N, P):
        o_tile = zeros(P, P)                   # held in the PEs until finished
        for k in range(K):                     # stream the reduction
            o_tile += outer(X[m0:m0+P, k], W[k, n0:n0+P])
        O[m0:m0+P, n0:n0+P] = o_tile           # written once`}</Code>
      <p>
        Seeing a dataflow as a loop order is the key to a later lesson of this part, <em>Laying a layer out on a chip</em>: tools there describe a dataflow
        precisely as a loop nest, and search over loop orders and tile sizes for the cheapest one.
      </p>
      <Picture>
        <p>
          Every MAC needs a weight, an input and a partial sum. A PE can keep only one kind close; the other two must be fetched from farther away. A dataflow is that
          choice: weights still (great when many tokens share them), outputs still (partial sums never travel), inputs still (rarely), or a balanced mix (row
          stationary, for convolutions). The best choice depends on which dimension of the layer is large, and when there is no reuse at all, as in single-token
          decode, no choice can save you from reading every weight.
        </p>
      </Picture>
      <Quiz
        q="A team builds a weight-stationary accelerator for an LLM chat service. At low traffic, most decode steps have a batch of 2. What will the chip's efficiency mostly depend on?"
        choices={[
          "The size of the PE register files",
          "Whether it uses row stationary instead",
          "How fast it can load weights from memory, because each loaded tile is used by only 2 rows",
          "The precision of the partial sums",
        ]}
        answer={2}
        explain={<>With M = 2, each weight is used twice per load. The array finishes its work in 2 ticks and then waits for the next tile. Memory bandwidth for weights sets the
          speed, as on TPU v1 and on every GPU during small-batch decode. Changing the dataflow cannot create reuse that the workload does not have; batching can.</>}
      />

      <Recap items={[
        <>A dataflow chooses which of the three operands of a MAC (weight, input, partial sum) stays in each PE while the other two move.</>,
        <>Fetching from DRAM costs about 200 times a MAC and from the global buffer about 6 times, so dataflows try to serve accesses from registers and neighbouring PEs.</>,
        <>On a P×P array each streamed tensor is re-read once per tile of the other spatial dimension, and splitting K spills partial sums unless accumulators hold them.</>,
        <>Weight stationary with output-stationary accumulators (the TPU recipe) suits LLM prefill; at single-token decode, every dataflow is bound by reading the weights once.</>,
        <>Row stationary (Eyeriss) balances weight, input and partial-sum reuse for convolutions; GPU GEMMs and FlashAttention are output-stationary designs in disguise.</>,
      ]} />
      <p>Next: <em>Cerebras, Groq and SambaNova</em>, three companies that escape that last limit by keeping all the weights on the chip, so that nothing has to be loaded.</p>
    </>
  );
}
