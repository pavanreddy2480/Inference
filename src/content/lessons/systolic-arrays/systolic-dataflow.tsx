"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Tex, Code, DataTable, Svg, Box, Arrow, Label, palette, type Tone, Analogy, Picture, Recap, Quiz,
} from "@/components/kit";
import { FeedingBill } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * The running example: C = A·B for 3×3 matrices on an output-stationary array.
 * PE(i,j) owns C[i][j]. At cycle t (counted from 0) it receives A[i][k] from the
 * left and B[k][j] from above with k = t - i - j, multiplies them and adds.
 * ------------------------------------------------------------------------- */
const N = 3;
const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
const B = [[1, 0, 2], [0, 1, 1], [2, 1, 0]];

function sumsAfter(cycles: number) {
  return A.map((_, i) => A.map((__, j) => {
    let s = 0;
    for (let t = 0; t < cycles; t++) {
      const k = t - i - j;
      if (k >= 0 && k < N) s += A[i][k] * B[k][j];
    }
    return s;
  }));
}

function Mono({ children }: { children: React.ReactNode }) {
  return <span className="whitespace-pre font-mono text-[13px]">{children}</span>;
}

/** Cycle-by-cycle trace: who fires, what they compute, and every running sum. */
function TraceTable() {
  const total = 3 * N - 2;
  const rows = Array.from({ length: total }, (_, t) => {
    const fired: string[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = t - i - j;
      if (k >= 0 && k < N) fired.push(`(${i},${j}): ${A[i][k]}×${B[k][j]}`);
    }
    const s = sumsAfter(t + 1);
    return [
      <Mono key="c">{t + 1}</Mono>,
      <span key="f" className="font-mono text-[13px]">{fired.join("   ")}</span>,
      <Mono key="s">{s.map((r) => r.map((v) => String(v).padStart(2, " ")).join(" ")).join("\n")}</Mono>,
    ];
  });
  return <DataTable head={["Cycle", "Cells that fire: (row, col): A × B", "All nine running sums after the cycle"]} rows={rows} />;
}

/** What enters the edges of the array on each cycle (the skew). */
function ScheduleTable() {
  const total = 3 * N - 2;
  const cell = (v: number | undefined) => (v === undefined ? <span className="text-muted">·</span> : <Mono>{v}</Mono>);
  const rows = Array.from({ length: total }, (_, t) => [
    <Mono key="c">{t + 1}</Mono>,
    ...[0, 1, 2].map((i) => { const k = t - i; return <span key={`a${i}`}>{cell(k >= 0 && k < N ? A[i][k] : undefined)}</span>; }),
    ...[0, 1, 2].map((j) => { const k = t - j; return <span key={`b${j}`}>{cell(k >= 0 && k < N ? B[k][j] : undefined)}</span>; }),
  ]);
  return <DataTable head={["Cycle", "into row 0", "into row 1", "into row 2", "into col 0", "into col 1", "into col 2"]} rows={rows} />;
}

/** Feeding cost vs work: inputs per cycle grow like N, MACs like N². */
function EdgeVsArea() {
  const [n, setN] = useState(128);
  const macs = n * n;
  const inputs = 2 * n;
  return (
    <div>
      <Slider label="Array side N" value={n} min={2} max={256} step={2} onChange={setN} format={(v) => `${v}×${v}`} />
      <Stats items={[
        ["Multiply-accumulates per cycle", macs.toLocaleString("en-US")],
        ["New values entering per cycle (left + top edge)", inputs.toLocaleString("en-US")],
        ["MACs per value fetched", (macs / inputs).toFixed(1)],
        ["Bytes per cycle in BF16", `${(inputs * 2).toLocaleString("en-US")} B`],
      ]} />
    </div>
  );
}

/** Fill and drain: utilisation of a big array on a short or long stream. */
function FillDrain() {
  const [n, setN] = useState(128);
  const [len, setLen] = useState(512);
  const cycles = len + 2 * (n - 1);
  const util = len / cycles;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Array side N" value={n} min={4} max={256} step={4} onChange={setN} format={(v) => `${v}×${v}`} />
        <Slider label="Length of the stream (K)" value={len} min={8} max={8192} step={8} onChange={setLen} />
      </div>
      <Stats items={[
        ["Cycles of useful streaming", len.toLocaleString("en-US")],
        ["Extra cycles to fill and drain, 2(N−1)", (2 * (n - 1)).toLocaleString("en-US")],
        ["Total cycles", cycles.toLocaleString("en-US")],
        ["Average share of cells busy", `${(util * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. One small helper for the repeated PE square.
 * ------------------------------------------------------------------------- */
function PeSquare({ x, y, s, tone, text, sub, dim }: { x: number; y: number; s: number; tone?: Tone; text?: string; sub?: string; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.55 : 1}>
      <rect x={x} y={y} width={s} height={s} rx={6} fill={tone ? palette[tone] : palette.sunken} fillOpacity={tone ? 0.3 : 1}
        stroke={tone ? palette[tone] : palette.line} strokeWidth={1.3} />
      {text && <text x={x + s / 2} y={y + s / 2 + (sub ? -1 : 4)} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{text}</text>}
      {sub && <text x={x + s / 2} y={y + s / 2 + 14} textAnchor="middle" fontSize={11} fill={palette.muted}>{sub}</text>}
    </g>
  );
}

function Pin({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 8} stroke={palette.ink} strokeWidth={1.4} />
      <circle cx={x} cy={y} r={3.5} fill={palette.blue} stroke={palette.ink} strokeWidth={1} />
    </g>
  );
}

/** pe-anatomy: one PE, drawn large. */
function PeAnatomy() {
  const wire = { stroke: palette.muted, strokeWidth: 1.8, fill: "none" } as const;
  return (
    <Svg w={640} h={390} label="Inside one processing element: registers a and b, a multiplier, an adder and an accumulator register c">
      <rect x={150} y={50} width={340} height={262} rx={14} fill={palette.card} stroke={palette.clay} strokeWidth={1.8} />
      <Label x={160} y={68} anchor="start" size={11} tone="muted">one PE</Label>
      {/* a: in from the left, through register a, out on the right */}
      <Arrow x1={70} y1={120} x2={168} y2={120} tone="clay" />
      <Label x={100} y={110} tone="clay" bold>a in</Label>
      <Box x={170} y={103} w={44} h={34} label="a" tone="clay" fill />
      <line x1={214} y1={120} x2={490} y2={120} stroke={palette.clay} strokeWidth={1.8} />
      <Arrow x1={490} y1={120} x2={548} y2={120} tone="clay" />
      <Label x={556} y={116} anchor="start" tone="clay" bold>a out</Label>
      <Label x={556} y={131} anchor="start" size={11}>→ next cell</Label>
      {/* b: in from the top, through register b, out at the bottom (hops over a) */}
      <Arrow x1={262} y1={12} x2={262} y2={63} tone="blue" />
      <Label x={272} y={30} anchor="start" tone="blue" bold>b in</Label>
      <Box x={240} y={65} w={44} h={34} label="b" tone="blue" fill />
      <path d="M262 99 V114 A6 6 0 0 1 262 126 V312" stroke={palette.blue} strokeWidth={1.8} fill="none" />
      <Arrow x1={262} y1={312} x2={262} y2={350} tone="blue" />
      <Label x={272} y={343} anchor="start" tone="blue" bold>b out → cell below</Label>
      {/* taps into the multiplier */}
      <circle cx={370} cy={120} r={3} fill={palette.clay} />
      <Arrow x1={370} y1={120} x2={370} y2={168} tone="clay" />
      <circle cx={262} cy={190} r={3} fill={palette.blue} />
      <Arrow x1={262} y1={190} x2={348} y2={190} tone="blue" />
      <circle cx={370} cy={190} r={19} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
      <Label x={370} y={196} size={17} tone="ink" bold>×</Label>
      <Arrow x1={370} y1={209} x2={370} y2={234} />
      <circle cx={370} cy={254} r={19} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
      <Label x={370} y={260} size={17} tone="ink" bold>+</Label>
      {/* accumulator c and its feedback loop */}
      <Arrow x1={389} y1={254} x2={398} y2={254} />
      <Box x={400} y={232} w={82} h={44} label="c" sub="running sum" tone="sage" fill />
      <path d="M441 276 V296 H370 V275" {...wire} markerEnd="url(#arrow)" />
      {/* clock */}
      <path d="M432 72 h8 v-10 h10 v10 h10 v-10 h8" stroke={palette.plum} strokeWidth={1.5} fill="none" />
      <Label x={450} y={88} size={11} tone="plum">clock</Label>
      <Label x={320} y={380} size={13} tone="ink" bold>every tick: c ← c + a·b, pass a right, pass b down</Label>
    </Svg>
  );
}

/** skewed-inputs: the 3×3 array with its input staircases. */
function SkewedInputs() {
  const X0 = 250, Y0 = 178, S = 56, G = 66, SL = 30;
  return (
    <Svg w={600} h={390} label="A 3 by 3 array of PEs with the rows of A queued on the left and the columns of B queued on top, each shifted by one slot per row or column">
      {[0, 1, 2].map((i) => [0, 1, 2].map((j) => <PeSquare key={`${i}${j}`} x={X0 + j * G} y={Y0 + i * G} s={S} text="Σ = 0" />))}
      {/* A queues: slot 0 is nearest the grid */}
      {[0, 1, 2].map((i) => [0, 1, 2, 3, 4].slice(0, 3 + i).map((s) => {
        const x = X0 - 14 - (s + 1) * SL + SL / 2, y = Y0 + i * G + S / 2 + 5;
        const v = s < i ? "·" : String(A[i][s - i]);
        return <Label key={`a${i}${s}`} x={x} y={y} size={14} tone={s < i ? "muted" : "clay"} bold>{v}</Label>;
      }))}
      {/* B queues: slot 0 is nearest the grid */}
      {[0, 1, 2].map((j) => [0, 1, 2, 3, 4].slice(0, 3 + j).map((s) => {
        const x = X0 + j * G + S / 2, y = Y0 - 14 - s * 26;
        const v = s < j ? "·" : String(B[s - j][j]);
        return <Label key={`b${j}${s}`} x={x} y={y} size={14} tone={s < j ? "muted" : "blue"} bold>{v}</Label>;
      }))}
      <Arrow x1={36} y1={Y0 + 3 * G + 14} x2={110} y2={Y0 + 3 * G + 14} tone="clay" />
      <Label x={36} y={Y0 + 3 * G + 2} anchor="start" size={12} tone="clay" bold>A moves right</Label>
      <Arrow x1={X0 + 3 * G + 20} y1={30} x2={X0 + 3 * G + 20} y2={90} tone="blue" />
      <Label x={X0 + 3 * G + 30} y={50} anchor="start" size={12} tone="blue" bold>B moves</Label>
      <Label x={X0 + 3 * G + 30} y={65} anchor="start" size={12} tone="blue" bold>down</Label>
      <Label x={40} y={Y0 - 10} anchor="start" size={11}>row i of A waits i slots</Label>
      <Label x={X0 + 3 * G + 30} y={130} anchor="start" size={11}>column j of B</Label>
      <Label x={X0 + 3 * G + 30} y={144} anchor="start" size={11}>waits j slots</Label>
    </Svg>
  );
}

/** wavefront-snapshots: which PEs fire on ticks 1–7. */
function WavefrontSnapshots() {
  const C = 38, GW = 3 * C;
  const C_FINAL = [[7, 5, 4], [16, 11, 13], [25, 17, 22]];
  return (
    <Svg w={600} h={380} label="Seven snapshots of the 3 by 3 array, ticks 1 to 7, showing a diagonal band of busy cells sweeping from top-left to bottom-right">
      {Array.from({ length: 7 }).map((_, t) => {
        const row = t < 4 ? 0 : 1;
        const col = t < 4 ? t : t - 4;
        const ox = (row === 0 ? 24 : 24 + 75) + col * 150, oy = 30 + row * 180;
        let busy = 0;
        const cells = [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => {
          const k = t - i - j;
          const firing = k >= 0 && k < 3;
          const done = t - i - j > 2;
          if (firing) busy++;
          const tone: Tone | undefined = firing ? "clay" : done ? "sage" : undefined;
          const text = firing ? `${A[i][k]}×${B[k][j]}` : done ? String(C_FINAL[i][j]) : "";
          return (
            <g key={`${i}${j}`}>
              <rect x={ox + j * C} y={oy + i * C} width={C - 3} height={C - 3} rx={5} fill={tone ? palette[tone] : palette.sunken}
                fillOpacity={tone ? (firing ? 0.45 : 0.3) : 1} stroke={tone ? palette[tone] : palette.line} strokeWidth={1} />
              {text && <text x={ox + j * C + (C - 3) / 2} y={oy + i * C + C / 2 + 3} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={palette.ink}>{text}</text>}
            </g>
          );
        }));
        return (
          <g key={t}>
            <Label x={ox + GW / 2} y={oy - 10} size={12} tone="ink" bold>tick {t + 1}</Label>
            {cells}
            <Label x={ox + GW / 2} y={oy + GW + 16} size={12} tone="clay">{busy} busy</Label>
          </g>
        );
      })}
      <g transform="translate(150 368)">
        <rect width={12} height={12} rx={2} y={-10} fill={palette.clay} fillOpacity={0.45} /><Label x={18} y={0} anchor="start" size={11}>fires (shows A × B)</Label>
        <rect x={150} width={12} height={12} rx={2} y={-10} fill={palette.sage} fillOpacity={0.3} /><Label x={168} y={0} anchor="start" size={11}>finished (final C)</Label>
        <rect x={290} width={12} height={12} rx={2} y={-10} fill={palette.sunken} stroke={palette.line} /><Label x={308} y={0} anchor="start" size={11}>idle</Label>
      </g>
    </Svg>
  );
}

/** edge-vs-area: 4×4 vs 8×8 at the same cell size. */
function EdgeAreaGrids() {
  const C = 22;
  const grid = (ox: number, oy: number, n: number) => (
    <g>
      {Array.from({ length: n }).flatMap((_, i) => Array.from({ length: n }).map((__, j) => (
        <rect key={`${i}-${j}`} x={ox + j * C} y={oy + i * C} width={C - 3} height={C - 3} rx={3} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} strokeWidth={0.8} />
      )))}
      {Array.from({ length: n }).map((_, i) => <Arrow key={`l${i}`} x1={ox - 24} y1={oy + i * C + 9.5} x2={ox - 5} y2={oy + i * C + 9.5} tone="clay" />)}
      {Array.from({ length: n }).map((_, j) => <Arrow key={`t${j}`} x1={ox + j * C + 9.5} y1={oy - 24} x2={ox + j * C + 9.5} y2={oy - 5} tone="blue" />)}
    </g>
  );
  return (
    <Svg w={600} h={330} label="A 4 by 4 and an 8 by 8 array at the same cell size, with input arrows on the left and top edges">
      {grid(110, 108, 4)}
      <Label x={154} y={220} size={12} tone="ink" bold>4 × 4</Label>
      <Label x={154} y={238} size={12}>8 inputs per tick, 16 MACs</Label>
      {grid(360, 64, 8)}
      <Label x={448} y={262} size={12} tone="ink" bold>8 × 8</Label>
      <Label x={448} y={280} size={12}>16 inputs per tick, 64 MACs</Label>
      <Label x={300} y={318} size={13} tone="clay" bold>double the side → 2× the feeding, 4× the work</Label>
    </Svg>
  );
}

/** weight-stationary-flow: weights pinned, x moves right, partial sums move down. */
function WeightStationaryFlow() {
  const X0 = 250, Y0 = 60, S = 58, G = 84, SL = 34;
  const x = [1, 2, 3];
  const ps = [[1, 0, 2], [1, 2, 4], [7, 5, 4]]; // running sums leaving rows 0, 1, 2 in each column
  return (
    <Svg w={620} h={360} label="Weight-stationary 3 by 3 array: each PE holds a fixed weight, activations enter from the left and move right, partial sums move down to the outputs">
      {[0, 1, 2].map((k) => [0, 1, 2].map((j) => (
        <g key={`${k}${j}`}>
          <rect x={X0 + j * G} y={Y0 + k * G} width={S} height={S} rx={8} fill={palette.blue} fillOpacity={0.14} stroke={palette.blue} strokeWidth={1.4} />
          <Pin x={X0 + j * G + S - 10} y={Y0 + k * G + 8} />
          <text x={X0 + j * G + S / 2 - 4} y={Y0 + k * G + S / 2 + 7} textAnchor="middle" fontSize={18} fontWeight={600} fill={palette.blue}>{B[k][j]}</text>
          {/* partial sum arrow below this PE */}
          <Arrow x1={X0 + j * G + S / 2} y1={Y0 + k * G + S + 1} x2={X0 + j * G + S / 2} y2={Y0 + (k + 1) * G - 3} tone="sage" />
          <Label x={X0 + j * G + S / 2 + 8} y={Y0 + k * G + S + 18} anchor="start" size={12} tone="sage" bold>{ps[k][j]}</Label>
        </g>
      )))}
      {/* activations: row k waits k slots */}
      {[0, 1, 2].map((k) => (
        <g key={`x${k}`}>
          {Array.from({ length: k }).map((_, s) => <Label key={s} x={X0 - 22 - s * SL} y={Y0 + k * G + S / 2 + 5} size={14}>·</Label>)}
          <circle cx={X0 - 22 - k * SL} cy={Y0 + k * G + S / 2} r={13} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
          <Label x={X0 - 22 - k * SL} y={Y0 + k * G + S / 2 + 5} size={13} tone="ink" bold>{x[k]}</Label>
          <g opacity={0.4}>
            <circle cx={X0 - 22 - (k + 1) * SL} cy={Y0 + k * G + S / 2} r={12} fill="none" stroke={palette.clay} strokeDasharray="3 2" />
            <Label x={X0 - 22 - (k + 1) * SL} y={Y0 + k * G + S / 2 + 4} size={11} tone="clay">x{["₀", "₁", "₂"][k]}′</Label>
          </g>
          {[0, 1, 2].map((j) => (
            <line key={j} x1={X0 + j * G - (j === 0 ? 8 : 25)} y1={Y0 + k * G + S / 2} x2={X0 + j * G - 3} y2={Y0 + k * G + S / 2}
              stroke={palette.clay} strokeWidth={1.8} markerEnd="url(#arrow)" />
          ))}
        </g>
      ))}
      <Label x={X0 - 60} y={Y0 - 22} size={12} tone="clay" bold>token x = [1, 2, 3] →</Label>
      <Label x={20} y={Y0 + 3 * G + 10} anchor="start" size={11}>faint: the next token, one tick behind</Label>
      <Label x={X0 + G + S / 2} y={Y0 - 22} size={12} tone="blue" bold>weights from B, loaded once</Label>
      {[7, 5, 4].map((v, j) => (
        <Box key={j} x={X0 + j * G + 1} y={Y0 + 3 * G} w={S - 2} h={32} label={`y${["₀", "₁", "₂"][j]} = ${v}`} tone="sage" fill size={12} />
      ))}
      <Label x={X0 + 3 * G + 2} y={Y0 + G + 20} anchor="start" size={11} tone="sage">partial sums</Label>
      <Label x={X0 + 3 * G + 2} y={Y0 + G + 35} anchor="start" size={11} tone="sage">flow down</Label>
    </Svg>
  );
}

/** tiling-onto-array: a 4096×4096 W cut into 1024 tiles of 128×128. */
function TilingOntoArray() {
  const WX = 20, WY = 44, T = 8; // 32 tiles × 8 px = 256 px
  return (
    <Svg w={640} h={350} label="A 4096 by 4096 weight matrix cut into a 32 by 32 grid of 128 by 128 tiles; one tile is loaded into a 128 by 128 systolic array while token rows stream through it">
      <rect x={WX} y={WY} width={256} height={256} fill={palette.blue} fillOpacity={0.05} stroke={palette.blue} strokeWidth={1.4} />
      {Array.from({ length: 31 }).map((_, i) => (
        <g key={i} stroke={palette.line} strokeWidth={0.5} opacity={0.6}>
          <line x1={WX + (i + 1) * T} y1={WY} x2={WX + (i + 1) * T} y2={WY + 256} />
          <line x1={WX} y1={WY + (i + 1) * T} x2={WX + 256} y2={WY + (i + 1) * T} />
        </g>
      ))}
      <rect x={WX + 29 * T} y={WY + 1 * T} width={T} height={T} fill={palette.blue} fillOpacity={0.85} stroke={palette.blue} />
      <Label x={WX + 128} y={WY - 12} size={13} tone="ink" bold>W, 4096 × 4096</Label>
      <path d={`M${WX + 30 * T} ${WY + 1.5 * T} H520 V96`} stroke={palette.blue} strokeWidth={1.6} fill="none" strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <Label x={330} y={WY + 4} anchor="start" size={12} tone="blue" bold>one 128×128 tile</Label>
      <rect x={465} y={98} width={110} height={110} rx={8} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} strokeWidth={1.6} />
      <Label x={520} y={150} size={12} tone="ink" bold>systolic array</Label>
      <Label x={520} y={166} size={12}>128 × 128</Label>
      <rect x={396} y={98} width={24} height={110} rx={4} fill={palette.clay} fillOpacity={0.4} stroke={palette.clay} />
      <Arrow x1={422} y1={153} x2={462} y2={153} tone="clay" />
      <Label x={408} y={226} size={12} tone="clay" bold>X rows</Label>
      <Label x={408} y={241} size={11}>(M tokens)</Label>
      <Arrow x1={520} y1={209} x2={520} y2={246} />
      <Box x={450} y={248} w={170} h={44} label="accumulators" sub="add 32 tiles along K" tone="ochre" fill size={12} />
      <Label x={320} y={334} size={12} tone="ink" bold>1024 tiles; each loaded once, reused by all M tokens</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far you have met two kinds of chip, the CPU and the GPU, and seen how to serve many people with them. Both can run any program. This
        part is about chips built for one job: running neural networks. It starts with the idea that most of them share, and with one question:
        if a chip only had to multiply matrices, what would it look like?
      </p>
      <p>
        Multiplying two numbers is cheap. Fetching them is not. Recall from <em>Hardware cost of multipliers and MACs</em> that an 8-bit multiply
        costs about 0.2 pJ on a 45 nm chip, while reading 64 bits from even a small 8 KB SRAM costs about 10 pJ, fifty times more, and DRAM costs
        a thousand times more again. A chip that fetched both operands from memory for every multiply would spend almost all its energy and
        time moving data, not computing.
      </p>
      <p>
        In 1978 H. T. Kung and Charles Leiserson proposed a way out: wire many small multiply-accumulate cells into a grid and let the data
        flow from cell to cell, so that each number fetched from memory is used again and again on its way across the chip. Kung called these
        designs <strong>systolic arrays</strong>, after <em>systole</em>, the beat of the heart that pushes blood through the body in rhythmic
        pulses. Forty years later the same idea sits at the heart of Google&rsquo;s TPU, Amazon&rsquo;s Trainium, Tesla&rsquo;s FSD chip and many phone NPUs.
      </p>
      <p>
        In this chapter you will multiply two 3×3 matrices on a systolic array by hand, one clock tick at a time.
        Then you will see why it scales so well, what it costs, and how a real array handles matrices with thousands of rows.
      </p>

      <h2>The problem: feeding the multipliers</h2>
      <p>
        Think about a single matrix multiply <Tex>{"C = AB"}</Tex> with all three matrices 4096×4096, the size of one projection in
        Llama 3 8B during a long prefill. It needs <Tex>{"4096^3 \\approx 68.7"}</Tex> billion multiply-accumulates (MACs). Each MAC reads
        one element of <Tex>{"A"}</Tex>, one of <Tex>{"B"}</Tex>, and updates one element of <Tex>{"C"}</Tex>. If every MAC fetched its two
        inputs from memory, that would be 137 billion fetches. But the matrices only hold <Tex>{"3 \\times 4096^2 \\approx 50"}</Tex> million
        distinct numbers. Each element of <Tex>{"A"}</Tex> is used 4096 times, once for every column of <Tex>{"B"}</Tex>.
      </p>

      <Figure title="Each number is needed thousands of times" caption="Multiplying two 4,096 × 4,096 matrices."><FeedingBill /></Figure>
      <p>
        You met this in <em>Matrix multiplication, the core operation</em>: there is enormous <strong>reuse</strong> available, and the game is to exploit it. A CPU
        exploits it with caches and registers; a GPU with shared memory, registers and tensor-core fragments, each level a programmer or
        compiler has to manage. A systolic array exploits it with <em>wires</em>. Once a number enters the grid, it hops to the neighbouring
        cell on the next clock tick, and that cell uses it too. Nobody goes back to memory for it.
      </p>
      <Analogy title="A bucket brigade">
        <p>
          Picture a line of people putting out a fire. Nobody walks to the well; each person takes the bucket from their neighbour, does their
          bit, and passes it on. The well (memory) is visited once per bucket, however long the line is. A systolic array is a grid of such
          lines: numbers from <Tex>{"A"}</Tex> are passed rightwards along each row, numbers from <Tex>{"B"}</Tex> are passed downwards along
          each column, and every person where two buckets meet does one multiply and keeps a running total.
        </p>
        <p>
          Where the analogy breaks: in a real array everybody passes at exactly the same instant, on the clock edge. That lockstep timing is
          what makes the right numbers meet at the right place without anybody coordinating.
        </p>
      </Analogy>

      <h2>One cell, one tick</h2>
      <p>
        Each cell of the grid is called a <strong>processing element</strong> (PE). In the version we will build first, a PE contains four things:
      </p>
      <ul>
        <li>a <strong>multiplier and an adder</strong> (one MAC unit),</li>
        <li>a register <Tex>{"a"}</Tex> that holds the number that arrived from the left,</li>
        <li>a register <Tex>{"b"}</Tex> that holds the number that arrived from above,</li>
        <li>an <strong>accumulator</strong> register <Tex>{"c"}</Tex> that holds this PE&rsquo;s running sum.</li>
      </ul>
      <p>On every clock tick, every PE does the same three things at once:</p>
      <Tex block>{"c \\leftarrow c + a \\cdot b, \\qquad a \\to \\text{right neighbour}, \\qquad b \\to \\text{neighbour below}"}</Tex>
      <p>
        That is the whole program. There is no instruction fetch per PE, no address calculation, no cache lookup. The PE only talks to the
        cells touching it, so the wires are short, which keeps them fast and cheap in energy. All the cleverness lies in <em>when</em> each
        number enters the grid.
      </p>
      <Figure title="One cell talks only to its neighbours" caption="One PE. Notice that every wire goes to a neighbouring cell; the PE never touches memory.">
        <PeAnatomy />
      </Figure>

      <h2>A 3×3 multiply, by hand</h2>
      <p>Here are the two matrices we will multiply:</p>
      <Tex block>{"A = \\begin{bmatrix}1&2&3\\\\4&5&6\\\\7&8&9\\end{bmatrix}, \\qquad B = \\begin{bmatrix}1&0&2\\\\0&1&1\\\\2&1&0\\end{bmatrix}"}</Tex>
      <p>
        We use a 3×3 grid of PEs. PE <Tex>{"(i,j)"}</Tex>, in row <Tex>{"i"}</Tex> and column <Tex>{"j"}</Tex> (counting from 0), is responsible
        for one output, <Tex>{"C_{ij} = A_{i0}B_{0j} + A_{i1}B_{1j} + A_{i2}B_{2j}"}</Tex>. It keeps that sum in its own accumulator from start
        to finish, so this layout is called <strong>output stationary</strong>: the output stays put while the inputs move.
      </p>
      <p>
        Row <Tex>{"i"}</Tex> of <Tex>{"A"}</Tex> is fed into the left end of grid row <Tex>{"i"}</Tex>, one element per tick, and drifts right.
        Column <Tex>{"j"}</Tex> of <Tex>{"B"}</Tex> is fed into the top of grid column <Tex>{"j"}</Tex> and drifts down. If we pushed everything
        in at once, the wrong numbers would meet. Take PE (0,1). Element <Tex>{"B_{01}"}</Tex> enters column 1 right at that PE, on tick 1, but{" "}
        <Tex>{"A_{00}"}</Tex> must first hop through PE (0,0) and arrives a tick later, by which time <Tex>{"B_{01}"}</Tex> has moved on and{" "}
        <Tex>{"B_{11}"}</Tex> is waiting. The PE would compute <Tex>{"A_{00}B_{11}"}</Tex>, a product that belongs to no output. So we <strong>skew</strong> the inputs: row <Tex>{"i"}</Tex> of <Tex>{"A"}</Tex> starts{" "}
        <Tex>{"i"}</Tex> ticks late, and column <Tex>{"j"}</Tex> of <Tex>{"B"}</Tex> starts <Tex>{"j"}</Tex> ticks late.
      </p>
      <p>Here is exactly what enters each edge on each tick. A dot means nothing enters (a zero, or an idle slot):</p>
      <ScheduleTable />
      <p>
        Read the &ldquo;into row 1&rdquo; column: <Tex>{"A_{1}"}</Tex> = 4, 5, 6 enters on ticks 2, 3, 4, one tick behind row 0. And &ldquo;into col 2&rdquo;
        enters <Tex>{"B"}</Tex>&rsquo;s third column, 2, 1, 0, starting on tick 3. The input matrices look like they have been pushed over into a
        parallelogram, which is why diagrams of systolic arrays always show slanted staircases of numbers waiting at the edges.
      </p>
      <Figure title="The inputs arrive in a staircase" caption="The array before tick 1. Notice the staircase: row i of A and column j of B each wait i or j extra slots, so the right pairs meet.">
        <SkewedInputs />
      </Figure>
      <p>
        Why do the right pairs always meet? Follow the arithmetic, counting ticks from 0 this time (so the table&rsquo;s tick 1 is tick 0 here). With this skew, element <Tex>{"A_{ik}"}</Tex> reaches PE <Tex>{"(i,j)"}</Tex> after entering at tick <Tex>{"i + k"}</Tex>{" "}
        and hopping <Tex>{"j"}</Tex> cells to the right, so it arrives on tick <Tex>{"i + j + k"}</Tex>. Element <Tex>{"B_{kj}"}</Tex> enters at tick{" "}
        <Tex>{"j + k"}</Tex> and hops <Tex>{"i"}</Tex> cells down, so it also arrives on tick <Tex>{"i + j + k"}</Tex>. They always meet. That one line
        of algebra is the entire correctness proof of the array.
      </p>
      <Tex block>{"\\text{PE}(i,j)\\text{ computes } A_{ik}\\,B_{kj} \\text{ on tick } t = i + j + k \\quad(\\text{ticks counted from } 0)"}</Tex>
      <p>
        Below is the full trace, tick by tick. The middle column lists the PEs that have a pair of numbers that tick, and what they multiply.
        The right column shows all nine accumulators as a 3×3 block after the tick (top row is PEs (0,0), (0,1), (0,2)).
      </p>
      <TraceTable />
      <p>Walk through a few ticks yourself:</p>
      <ul>
        <li><strong>Tick 1.</strong> Only PE (0,0) has both inputs: <Tex>{"A_{00}=1"}</Tex> and <Tex>{"B_{00}=1"}</Tex>. Its sum becomes 1. It then passes the 1 from A
          to the right and the 1 from B downwards.</li>
        <li><strong>Tick 2.</strong> PE (0,0) gets the next pair, 2 × 0. PE (0,1) gets the A-value 1 that PE (0,0) passed right, and B&rsquo;s first column-1
          element, 0. PE (1,0) gets the B-value 1 passed down, and A&rsquo;s row-1 first element, 4. Three cells work.</li>
        <li><strong>Tick 3.</strong> Six cells are busy at once, a band across the top-left half of the grid. PE (1,1) sees its first pair, 4 × 0. PE (0,0) finishes:
          its sum is 1 + 0 + 6 = 7, which is <Tex>{"C_{00}"}</Tex>.</li>
        <li><strong>Ticks 4 to 7.</strong> The busy wave moves toward the bottom-right corner and thins out. On tick 7 only PE (2,2) works, adding
          its last product 9 × 0.</li>
      </ul>
      <p>The final accumulators hold the answer, which you can check with ordinary row-times-column arithmetic:</p>
      <Tex block>{"C = AB = \\begin{bmatrix}7&5&4\\\\16&11&13\\\\25&17&22\\end{bmatrix}"}</Tex>
      <Figure title="Work sweeps across as a wave" caption="Notice the diagonal band that sweeps from top-left to bottom-right, thin at both ends (1, 3, 6, 7, 6, 3, 1 busy cells). Each PE fires exactly 3 times.">
        <WavefrontSnapshots />
      </Figure>
      <Callout title="Count the memory reads">
        <p>
          The array did 27 multiply-accumulates. It read 9 numbers of <Tex>{"A"}</Tex> and 9 numbers of <Tex>{"B"}</Tex> from memory, 18 reads in all,
          and wrote 9 results. Every input was used by 3 PEs as it travelled. In a naive loop that fetches both operands for every MAC, the same work
          needs 54 reads. And the advantage grows with the size of the grid.
        </p>
      </Callout>

      <h2>Why it scales: the edge versus the area</h2>
      <p>
        Look at the grid from the outside. New numbers only enter along two edges, the left edge and the top edge. An <Tex>{"N \\times N"}</Tex> array
        therefore takes in <Tex>{"2N"}</Tex> new values per tick. But all <Tex>{"N^2"}</Tex> cells inside are working. So each value fetched from
        memory feeds <Tex>{"N^2 / 2N = N/2"}</Tex> multiply-accumulates. Double the side of the array and you get four times the compute for only
        twice the memory traffic.
      </p>
      <Figure title="Work grows with the area, reading with the edge" caption="Drag the array size. Notice that MACs per tick grow like the square of N while the inputs per tick grow only linearly, so the reuse per fetched value keeps climbing.">
        <EdgeVsArea />
      </Figure>
      <p>
        At 128×128, the size of the arrays in most TPU generations, the grid does 16,384 MACs per tick while taking in only 256 new values, 64 MACs per
        value. At 256×256, as in the first TPU and the newest ones, it is 128 MACs per value. That ratio is the reason systolic arrays are so
        efficient: compared with fetching operands per MAC, most of the energy that would go into moving data is saved by the short
        neighbour-to-neighbour wires.
      </p>
      <Figure title="Double the side, four times the work" caption="Notice that doubling the side doubles the arrows at the edges but quadruples the busy cells inside.">
        <EdgeAreaGrids />
      </Figure>
      <Picture>
        <p>
          A systolic array is a square of tiny calculators fed only along its edges. Numbers march in from the left and the top, one step per clock
          tick, and wherever an <Tex>{"A"}</Tex>-number and a <Tex>{"B"}</Tex>-number meet, the cell multiplies them into its running total. The skew
          at the edges is what makes the right pairs meet. Memory only has to keep the edges supplied.
        </p>
      </Picture>

      <h2>The price: filling and draining</h2>
      <p>
        The trace also shows the cost. On tick 1 only one PE out of nine worked, and on tick 7 only one again. A systolic array takes time to fill up
        with data (the <strong>fill</strong>) and time to empty (the <strong>drain</strong>). Our 3×3 multiply took 7 ticks to do 3 ticks&rsquo; worth of work per
        cell: on average only <Tex>{"27 / (9 \\times 7) \\approx 43\\%"}</Tex> of the cells were busy.
      </p>
      <p>
        In general, an <Tex>{"N \\times N"}</Tex> array that streams <Tex>{"K"}</Tex> pairs through each cell needs about
      </p>
      <Tex block>{"T \\approx K + 2(N - 1) \\text{ ticks}"}</Tex>
      <p>
        (plus a few ticks to shift the finished sums out). For our example, <Tex>{"K = 3"}</Tex> and <Tex>{"N = 3"}</Tex> give <Tex>{"3 + 4 = 7"}</Tex>.
        The fill and drain cost <Tex>{"2(N-1)"}</Tex> is fixed, so it hurts most when the stream is short. Transformer matrices have <Tex>{"K"}</Tex> in the thousands,
        and real chips start the next block of work while the previous one drains, so in practice a well-fed array stays busy most of the time.
      </p>
      <Figure title="A long stream hides the start and end" caption="Set a 256×256 array and a stream of 64. Then raise the stream to 4096. The same fixed fill-and-drain cost becomes negligible.">
        <FillDrain />
      </Figure>
      <Quiz
        q="A 128×128 output-stationary array multiplies two 128×128 matrices (so K = 128). Roughly what fraction of the time is the average cell busy?"
        choices={["About 99%", "About 50%", "About 33%", "About 1%"]}
        answer={2}
        explain={<>The work is K = 128 ticks per cell, but the job takes about 128 + 2 × 127 = 382 ticks, so each cell is busy about 128 / 382 ≈ 34% of the time.
          With K = 4096 the same array would be about 94% busy. Small, square-ish matrices are a poor fit for a big array unless the next job is overlapped with the drain.</>}
      />

      <h2>Keeping the weights still instead</h2>
      <p>
        Output stationary is one choice of what stays put. For neural networks there is a more popular one. In a layer <Tex>{"Y = XW"}</Tex>, the weights{" "}
        <Tex>{"W"}</Tex> are the same for every token, while the activations <Tex>{"X"}</Tex> change with every request. So the TPU and many other chips load a
        block of weights into the PEs once, one weight per PE, and keep it there while many rows of activations stream through. This is called
        <strong> weight stationary</strong>.
      </p>
      <p>
        In a weight-stationary array, PE <Tex>{"(k,j)"}</Tex> holds <Tex>{"W_{kj}"}</Tex>. An activation <Tex>{"x_k"}</Tex> enters row <Tex>{"k"}</Tex> from the left
        and moves right, visiting every column. Partial sums move <em>down</em> each column: a PE takes the partial sum from above, adds its own
        product <Tex>{"x_k W_{kj}"}</Tex>, and passes it on. When a partial sum falls out of the bottom of column <Tex>{"j"}</Tex>, it has collected{" "}
        <Tex>{"\\sum_k x_k W_{kj} = y_j"}</Tex>, one finished output.
      </p>
      <p>
        Try it with one token, <Tex>{"x = [1, 2, 3]"}</Tex>, and the same <Tex>{"B"}</Tex> as before as the weights. Row <Tex>{"k"}</Tex> gets its value{" "}
        <Tex>{"k"}</Tex> ticks late (the skew again), so the partial sum for column 0 picks up <Tex>{"1 \\times 1"}</Tex> in row 0, then <Tex>{"2 \\times 0"}</Tex> in row 1
        one tick later, then <Tex>{"3 \\times 2"}</Tex> in row 2:
      </p>
      <DataTable
        head={["Column j", "Row 0 adds", "Row 1 adds", "Row 2 adds", "Falls out of the bottom"]}
        rows={[
          ["0", "1 × 1 = 1", "2 × 0 = 0", "3 × 2 = 6", <strong key="a">y₀ = 7</strong>],
          ["1", "1 × 0 = 0", "2 × 1 = 2", "3 × 1 = 3", <strong key="b">y₁ = 5</strong>],
          ["2", "1 × 2 = 2", "2 × 1 = 2", "3 × 0 = 0", <strong key="c">y₂ = 4</strong>],
        ]}
      />
      <p>
        The answer <Tex>{"[7, 5, 4]"}</Tex> is the first row of the <Tex>{"C"}</Tex> we computed before, as it should be. Now stream a second token right behind
        the first, then a third, one per tick. The weights never move. With <Tex>{"M"}</Tex> tokens streaming through, every weight that was loaded once is used{" "}
        <Tex>{"M"}</Tex> times.
      </p>
      <Figure title="The weights stay, the rest flows" caption="Notice that only activations (right) and partial sums (down) move. The weights are loaded once and reused by every token that streams through.">
        <WeightStationaryFlow />
      </Figure>
      <p>
        Now let the clock run. Here the same idea is an object you can step through:
      </p>
      <Picture3D scene="systolic" title="Tick by tick, the numbers march through" caption="Drag the clock from 0 to 10. Three tokens (blue, plum and green) flow through a grid whose weights never move." />
      <p>
        That one sentence explains a lot about inference. During prefill, a prompt of thousands of tokens streams through each loaded weight block, and the
        array is busy. During decode, each sequence contributes one token per step, so a weight block is loaded, used for one row, and replaced. The
        array spends its time waiting for weights. This is the same story as in <em>Why decode is memory-bound</em> in Part B, now seen at the level of wires,
        and it is why batching many sequences together matters so much on systolic hardware.
      </p>
      <Callout kind="note" title="The next lesson goes deeper">
        <p>
          Output stationary and weight stationary are two members of a family; there is also input stationary and Eyeriss&rsquo;s row stationary. The chapter
          <em> Weight, output, input and row stationary</em> compares them properly and counts the memory traffic of each.
        </p>
      </Callout>

      <h2>Big matrices on a fixed-size array</h2>
      <p>
        A real array is fixed in silicon, say 128×128. A real layer is not: the query projection of Llama 3 8B has a 4096×4096 weight matrix. The
        solution is the same tiling you met in <em>Matrix multiplication, the core operation</em>. Cut the weight matrix into 128×128 tiles, <Tex>{"32 \\times 32 = 1024"}</Tex>{" "}
        tiles in all. For each tile:
      </p>
      <ol>
        <li>Load the tile&rsquo;s 16,384 weights into the array (on real chips this overlaps with the previous tile&rsquo;s work, using a second set of
          weight registers).</li>
        <li>Stream all <Tex>{"M"}</Tex> token rows through it. Each row brings the 128 activations that match this tile&rsquo;s rows of <Tex>{"W"}</Tex>.</li>
        <li>Out of the bottom come <Tex>{"M"}</Tex> partial results, 128 numbers each. They are added into an accumulator memory beside the array,
          because the full dot product needs the 32 tiles stacked along <Tex>{"K"}</Tex>.</li>
      </ol>
      <p>
        Here is the same schedule as a loop nest. It is plain Python, but it is close to what a compiler (a program that turns your model into chip instructions) generates for a weight-stationary
        array:
      </p>
      <Code title="Tiling Y = X @ W onto a P×P weight-stationary array (sketch)">{`P = 128                       # array side, fixed in silicon
M, K, N = X.shape[0], *W.shape

for n0 in range(0, N, P):                 # which 128 output columns
    acc = zeros(M, P)                     # accumulator memory next to the array
    for k0 in range(0, K, P):             # which 128 rows of W
        array.load_weights(W[k0:k0+P, n0:n0+P])   # 16,384 weights, loaded once
        for m in range(M):                # stream every token row through
            acc[m] += array.push(X[m, k0:k0+P])   # one row in per tick
    Y[:, n0:n0+P] = acc`}</Code>
      <p>
        Count the weight loads: each of the 16.8 million weights is loaded into the array exactly once per pass over <Tex>{"X"}</Tex>, and then used{" "}
        <Tex>{"M"}</Tex> times. With a 2,048-token prompt, each weight load pays for 2,048 MACs. With one decode token, it pays for one.
      </p>
      <Figure title="Load a tile, then stream the tokens" caption="Notice that the tile is the unit that gets loaded, and the token rows are what streams through it.">
        <TilingOntoArray />
      </Figure>

      <h2>What a systolic array cannot do</h2>
      <p>
        The simplicity that makes the array efficient also makes it rigid. Keep these limits in mind; the rest of this part keeps coming back to them.
      </p>
      <ul>
        <li><strong>It only does dense matrix products.</strong> Softmax, layer norm, activation functions, rotary embeddings and residual adds need
          other hardware next to the array: a vector unit, as you will see in <em>TPU architecture</em>.</li>
        <li><strong>Odd shapes waste cells.</strong> A dimension of 100 on a 128-wide array leaves 28 rows of PEs multiplying zeros. Model designers
          choose sizes like 128, 4096 and 14,336 partly for this reason.</li>
        <li><strong>Sparsity does not help for free.</strong> A zero still marches through the grid and occupies a tick. Skipping zeros needs extra logic,
          which is why structured patterns like 2:4 (from <em>2:4 structured sparsity</em>) are the ones hardware supports.</li>
        <li><strong>Small batches starve it.</strong> As the weight-stationary example showed, the array is only efficient when many rows share each
          loaded block.</li>
      </ul>
      <Callout kind="warn" title="What the picture leaves out">
        <p>
          Real arrays work on low-precision inputs (INT8, BF16, FP8) but accumulate in wider formats (INT32 or FP32), so the accumulator registers are
          bigger than the input registers. They are double-buffered so the next weight tile loads while the current one computes. And the skew is
          produced by small delay buffers at the edges, not by software. The principle is unchanged.
        </p>
      </Callout>
      <Quiz
        q="A chip designer doubles the side of a systolic array from 128 to 256 at the same clock speed. What happens to peak compute and to the bandwidth needed to keep the edges fed?"
        choices={[
          "Both double",
          "Compute ×4, edge bandwidth ×2",
          "Compute ×2, edge bandwidth ×4",
          "Both ×4",
        ]}
        answer={1}
        explain={<>Compute scales with the number of cells, N², so it grows 4×. Inputs enter along the edges, 2N values per tick, so the feeding bandwidth only doubles.
          That favourable ratio is why systolic arrays tend to be big. The catch is that the matrices must be big too, or the extra cells sit idle.</>}
      />

      <Recap items={[
        <>A systolic array is a grid of multiply-accumulate cells that pass numbers to their neighbours on every clock tick, so each value fetched from memory is reused across a whole row or column.</>,
        <>Skewing the inputs (row i starts i ticks late, column j starts j ticks late) makes A<sub>ik</sub> and B<sub>kj</sub> meet at cell (i,j) on tick i + j + k.</>,
        <>An N×N array takes in 2N values per tick but does N² MACs, so reuse per fetched value grows like N/2.</>,
        <>Fill and drain cost about 2(N − 1) ticks, so arrays need long streams (large K or many tokens) to stay busy.</>,
        <>Weight-stationary arrays keep a tile of weights in place and stream token rows through it: wonderful for prefill and large batches, starved during small-batch decode.</>,
      ]} />
      <p>Next: <em>TPU architecture</em>, where Google puts this grid at the centre of a real chip and has to find a way to keep it fed.</p>
    </>
  );
}
