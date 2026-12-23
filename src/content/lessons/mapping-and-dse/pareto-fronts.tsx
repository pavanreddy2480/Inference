"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Svg, Box, Arrow, Label, palette,
  Callout, Figure, Slider, Stats, Choice, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { WorseOnBoth } from "@/components/figures/hardware";

/* ----------------------------------------------------------------------------
 * Toy design-space model (illustrative constants, not a real chip):
 * one Llama 3 8B MLP up-projection, K = 4096, N = 14336, BF16, clock 1 GHz.
 * Knobs: P×P MAC array, on-chip SRAM S (MiB), DRAM bandwidth BW (TB/s).
 *  - tiles: three square T×T BF16 tiles must fit in S
 *  - traffic: tiled-GEMM formula from "Loop nests and tiling"
 *  - utilisation: the array needs at least P tokens to fill its rows
 *  - dynamic energy: MAC cost grows with array size (longer wires), SRAM cost per byte grows as sqrt(S), DRAM 30 pJ/byte
 *  - static power: 0.2 W fixed + 0.05 mW per MAC + 0.1 W per MiB + 1.5·BW^1.5 W for the memory interface
 * ------------------------------------------------------------------------- */
type Pt = { P: number; S: number; BW: number; t: number; e: number; mem: boolean };

function evaluate(P: number, S: number, BW: number, M: number): Pt {
  const K = 4096, N = 14336;
  const macs = M * K * N;
  const T = Math.floor(Math.sqrt((S * 1048576) / 6));
  const Tm = Math.min(T, M), Tn = Math.min(T, N);
  const bytes = 2 * (K * N * Math.ceil(M / Tm) + M * K * Math.ceil(N / Tn) + M * N);
  const util = Math.min(1, M / P);
  const tc = macs / (P * P * util) / 1e9;
  const tm = bytes / (BW * 1e12);
  const t = Math.max(tc, tm);
  const eSram = 0.4 * Math.sqrt(S);
  const dyn = macs * (0.2 + 0.003 * P) + ((2 * macs) / P) * 2 * eSram + bytes * 30; // pJ
  const stat = (0.2 + P * P * 0.05e-3 + S * 0.1 + 1.5 * Math.pow(BW, 1.5)) * t; // J
  return { P, S, BW, t: t * 1e3, e: dyn * 1e-9 + stat * 1e3, mem: tm > tc };
}

function space(M: number) {
  const pts: Pt[] = [];
  for (const P of [16, 32, 64, 128, 256]) for (const S of [1, 4, 16, 64]) for (const BW of [0.25, 0.5, 1, 2, 4]) pts.push(evaluate(P, S, BW, M));
  const front = pts
    .filter((p) => !pts.some((q) => q !== p && q.t <= p.t && q.e <= p.e && (q.t < p.t || q.e < p.e)))
    .sort((a, b) => a.t - b.t);
  return { pts, front };
}

const ms = (v: number) => (v < 1 ? v.toFixed(3) : v.toFixed(1));

function Explorer() {
  const [phase, setPhase] = useState<"prefill" | "decode">("prefill");
  const [pos, setPos] = useState(100);
  const M = phase === "prefill" ? 2048 : 16;
  const { pts, front } = useMemo(() => space(M), [M]);
  const lo = front[0].t, hi = front[front.length - 1].t;
  const budget = lo * Math.pow(hi / lo, pos / 100);
  const ok = front.filter((p) => p.t <= budget * 1.0001);
  const pick = ok.reduce((a, b) => (b.e < a.e ? b : a), ok[0]);
  const fastest = front[0];
  return (
    <div>
      <Choice value={phase} onChange={(v) => { setPhase(v); setPos(100); }} options={[
        { value: "prefill", label: "Prefill: 2048 tokens" }, { value: "decode", label: "Decode: batch of 16 tokens" },
      ]} />
      <div className="mt-3"><Slider label="Latency budget" value={pos} min={0} max={100} onChange={setPos} format={() => `${ms(budget)} ms`} /></div>
      <Stats items={[
        ["Designs evaluated", String(pts.length)],
        ["On the Pareto front", String(front.length)],
        ["Cheapest design within budget", `${pick.P}×${pick.P} array, ${pick.S} MiB, ${pick.BW} TB/s`],
        ["Its latency / energy", `${ms(pick.t)} ms / ${pick.e.toFixed(2)} mJ`],
        ["vs the fastest design", `${(pick.t / fastest.t).toFixed(1)}× slower, ${(((fastest.e - pick.e) / fastest.e) * 100).toFixed(0)}% less energy`],
      ]} />
      <div className="mt-3">
        <DataTable
          head={["", "PE array", "SRAM", "DRAM BW", "Latency (ms)", "Energy (mJ)", "Bound by"]}
          rows={front.map((p) => [
            p === pick ? "▶" : "",
            `${p.P}×${p.P}`, `${p.S} MiB`, `${p.BW} TB/s`, ms(p.t), p.e.toFixed(2), p.mem ? "memory" : "compute",
          ])}
        />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. `Axes` draws a labelled plot frame with ticks; reused by every plot below.
 * ------------------------------------------------------------------------- */
function Axes({ x0, x1, y0, y1, xt, yt, xl, yl }: {
  x0: number; x1: number; y0: number; y1: number; xt: [number, string][]; yt: [number, string][]; xl: string; yl: string;
}) {
  return (
    <g>
      <line x1={x0} y1={y1} x2={x1} y2={y1} stroke={palette.line} strokeWidth={1.4} />
      <line x1={x0} y1={y1} x2={x0} y2={y0} stroke={palette.line} strokeWidth={1.4} />
      {xt.map(([p, s]) => (
        <g key={`x${s}`}>
          <line x1={p} y1={y1} x2={p} y2={y1 + 4} stroke={palette.line} />
          <Label x={p} y={y1 + 17} size={11}>{s}</Label>
        </g>
      ))}
      {yt.map(([p, s]) => (
        <g key={`y${s}`}>
          <line x1={x0 - 4} y1={p} x2={x0} y2={p} stroke={palette.line} />
          <Label x={x0 - 7} y={p + 4} anchor="end" size={11}>{s}</Label>
        </g>
      ))}
      <Label x={x1} y={y1 + 34} anchor="end" size={11} tone="ink">{xl}</Label>
      <Label x={x0 + 6} y={y0 + 4} anchor="start" size={11} tone="ink">{yl}</Label>
    </g>
  );
}

const SEVEN: { n: string; L: number; E: number; by?: string }[] = [
  { n: "A", L: 1.0, E: 11.0 }, { n: "B", L: 2.0, E: 5.0 }, { n: "C", L: 4.0, E: 3.0 }, { n: "D", L: 3.0, E: 6.0, by: "B" },
  { n: "E", L: 8.0, E: 2.5 }, { n: "F", L: 2.5, E: 4.6 }, { n: "G", L: 6.0, E: 4.0, by: "C" },
];

/** 1. The seven designs, their front, and the boxes that dominated points sit in. */
function SevenDesigns() {
  const X0 = 64, X1 = 630, Y0 = 26, Y1 = 280;
  const sx = (v: number) => +(X0 + (v / 9) * (X1 - X0)).toFixed(1);
  const sy = (v: number) => +(Y1 - (v / 12) * (Y1 - Y0)).toFixed(1);
  const get = (n: string) => SEVEN.find((p) => p.n === n)!;
  const front = ["A", "B", "F", "C", "E"].map(get);
  return (
    <Svg w={660} h={320} label="Scatter of seven designs, latency in milliseconds to the right and energy in millijoules up. A, B, F, C and E form the Pareto front. D sits inside the box of designs worse than B, and G inside the box of designs worse than C.">
      <Axes x0={X0} x1={X1} y0={Y0} y1={Y1} xl="latency (ms) →" yl="energy (mJ)"
        xt={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((v) => [sx(v), String(v)])} yt={[0, 2, 4, 6, 8, 10, 12].map((v) => [sy(v), String(v)])} />
      {SEVEN.filter((p) => p.by).map((p) => {
        const d = get(p.by!);
        return (
          <g key={p.n}>
            <rect x={sx(d.L)} y={sy(p.E + 1.1)} width={sx(p.L + 0.9) - sx(d.L)} height={sy(d.E) - sy(p.E + 1.1)} fill={palette.muted} fillOpacity={0.12} stroke={palette.muted} strokeDasharray="3 3" />
            <Label x={sx(p.L + 0.9) + 6} y={sy(p.E + 1.1) + 12} anchor="start" size={11}>worse than {d.n}</Label>
          </g>
        );
      })}
      <polyline points={front.map((p) => `${sx(p.L)},${sy(p.E)}`).join(" ")} fill="none" stroke={palette.clay} strokeWidth={2.2} />
      <Label x={sx(6)} y={sy(2.75) + 22} size={12} tone="clay" bold>Pareto front</Label>
      {SEVEN.map((p) => (
        <g key={p.n}>
          <circle cx={sx(p.L)} cy={sy(p.E)} r={6} fill={p.by ? palette.card : palette.clay} stroke={p.by ? palette.muted : palette.clay} strokeWidth={1.8} />
          <Label x={sx(p.L) + (p.n === "F" || p.n === "A" ? 9 : -9)} y={sy(p.E) + (p.n === "A" ? 5 : -9)} anchor={p.n === "F" || p.n === "A" ? "start" : "end"} size={13} tone={p.by ? "muted" : "ink"} bold>{p.n}</Label>
        </g>
      ))}
      <Arrow x1={sx(1.2)} y1={sy(1.7)} x2={sx(0.25)} y2={sy(0.35)} tone="sage" />
      <Label x={sx(1.3)} y={sy(1.7) + 4} anchor="start" size={12} tone="sage" bold>better</Label>
    </Svg>
  );
}

/** 2. A budget finds F; a weighted score never does. */
function BudgetVsScore() {
  const [w, setW] = useState(0.3);
  const X0 = 64, X1 = 610, Y0 = 26, Y1 = 270;
  const L0 = 1.5, L1 = 4.5, E0 = 2.6, E1 = 5.4;
  const sx = (v: number) => +(X0 + ((v - L0) / (L1 - L0)) * (X1 - X0)).toFixed(1);
  const sy = (v: number) => +(Y1 - ((v - E0) / (E1 - E0)) * (Y1 - Y0)).toFixed(1);
  const front = SEVEN.filter((p) => !p.by);
  const score = (p: { L: number; E: number }) => w * p.L + (1 - w) * p.E;
  const best = Math.min(...front.map(score));
  const winners = front.filter((p) => score(p) - best < 1e-9).map((p) => p.n);
  const F = SEVEN.find((p) => p.n === "F")!;
  // equal-score line w·L + (1−w)·E = s, drawn across the view
  const line = (s: number) => {
    const e = (l: number) => (s - w * l) / (1 - w);
    return `M${sx(L0 - 1)} ${sy(e(L0 - 1))} L${sx(L1 + 1)} ${sy(e(L1 + 1))}`;
  };
  const pts = ["B", "F", "C"].map((n) => SEVEN.find((p) => p.n === n)!);
  return (
    <div>
      <Svg w={660} h={318} label="Zoom on designs B, F and C. The dashed line from B to C passes 4.5 mJ at 2.5 ms, just below F. Equal-score lines of a weighted sum first touch B or C, never F. A vertical latency budget at 2.5 ms picks F.">
        <defs><clipPath id="pf-budget-clip"><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} /></clipPath></defs>
        <Axes x0={X0} x1={X1} y0={Y0} y1={Y1} xl="latency (ms) →" yl="energy (mJ)"
          xt={[1.5, 2, 2.5, 3, 3.5, 4, 4.5].map((v) => [sx(v), v.toFixed(1)])} yt={[3, 3.5, 4, 4.5, 5].map((v) => [sy(v), v.toFixed(1)])} />
        <g clipPath="url(#pf-budget-clip)">
          <rect x={X0} y={Y0} width={sx(2.5) - X0} height={Y1 - Y0} fill={palette.sage} fillOpacity={0.07} />
          {[0.5, 0.25].map((d) => <path key={d} d={line(best - d)} stroke={palette.plum} strokeWidth={1.3} strokeDasharray="2 4" opacity={0.7} />)}
          <motion.path initial={false} animate={{ d: line(best) }} transition={{ duration: 0.25 }} stroke={palette.plum} strokeWidth={2} fill="none" />
        </g>
        <line x1={sx(2.5)} y1={Y0} x2={sx(2.5)} y2={Y1} stroke={palette.sage} strokeWidth={2} />
        <Label x={sx(2.5) + 8} y={Y0 + 14} anchor="start" size={12} tone="sage" bold>latency budget 2.5 ms</Label>
        <line x1={sx(2)} y1={sy(5)} x2={sx(4)} y2={sy(3)} stroke={palette.muted} strokeWidth={1.4} strokeDasharray="6 4" />
        <circle cx={sx(2.5)} cy={sy(4.5)} r={3.5} fill={palette.muted} />
        <Label x={sx(2.5) - 8} y={sy(4.5) + 30} anchor="end" size={11}>line B–C: 4.5 mJ at 2.5 ms</Label>
        <circle cx={sx(F.L)} cy={sy(F.E)} r={14} fill="none" stroke={palette.sage} strokeWidth={2} />
        {pts.map((p) => (
          <g key={p.n}>
            <circle cx={sx(p.L)} cy={sy(p.E)} r={6} fill={palette.clay} stroke={winners.includes(p.n) ? palette.ink : palette.clay} strokeWidth={winners.includes(p.n) ? 2.2 : 1.5} />
            <Label x={sx(p.L) + 10} y={sy(p.E) - 10} anchor="start" size={13} tone="ink" bold>{p.n}</Label>
          </g>
        ))}
        <Label x={X1} y={Y0 + 14} anchor="end" size={11}>A and E lie outside this zoom</Label>
        <Label x={X1} y={Y0 + 30} anchor="end" size={12} tone="plum" bold>score line first touches {winners.join(" and ")}</Label>
      </Svg>
      <div className="mt-2">
        <Slider label="Weight on latency, w" value={w} min={0.12} max={0.85} step={0.01} onChange={setW} format={(v) => v.toFixed(2)} />
      </div>
      <Stats items={[
        ["Weighted sum picks", winners.join(" = ")],
        ["F's score minus the winner's", (score(F) - best).toFixed(3)],
        ["2.5 ms budget picks", "F (4.6 mJ)"],
      ]} />
    </div>
  );
}

/** 3. The prefill and decode fronts of the same 100 designs (computed with the chapter's model). */
function FrontPanel({ M, y, title, tag }: { M: number; y: number; title: string; tag: (p: Pt) => string }) {
  const { pts, front } = space(M);
  const X0 = 64, X1 = 420, Y0 = y + 26, Y1 = y + 196;
  const ts = pts.map((p) => p.t), es = pts.map((p) => p.e);
  const lt0 = Math.floor(Math.log10(Math.min(...ts)) * 2) / 2, lt1 = Math.ceil(Math.log10(Math.max(...ts)) * 2) / 2;
  const le0 = Math.floor(Math.log10(Math.min(...es)) * 2) / 2, le1 = Math.ceil(Math.log10(Math.max(...es)) * 2) / 2;
  const sx = (v: number) => +(X0 + ((Math.log10(v) - lt0) / (lt1 - lt0)) * (X1 - X0)).toFixed(1);
  const sy = (v: number) => +(Y1 - ((Math.log10(v) - le0) / (le1 - le0)) * (Y1 - Y0)).toFixed(1);
  const dec = (a: number, b: number) => Array.from({ length: Math.floor(b) - Math.ceil(a) + 1 }, (_, i) => 10 ** (Math.ceil(a) + i));
  const num = (v: number) => (v >= 1 ? v.toLocaleString("en-US") : String(v));
  // group front points that would overlap on screen
  const groups: number[][] = [];
  front.forEach((p, i) => {
    const g = groups[groups.length - 1];
    const q = g && front[g[g.length - 1]];
    if (q && Math.abs(sx(p.t) - sx(q.t)) < 16 && Math.abs(sy(p.e) - sy(q.e)) < 16) g.push(i); else groups.push([i]);
  });
  return (
    <g>
      <Label x={X0} y={y + 12} anchor="start" size={13} tone="ink" bold>{title}</Label>
      <Axes x0={X0} x1={X1} y0={Y0} y1={Y1} xl="latency (ms, log) →" yl="energy (mJ, log)"
        xt={dec(lt0, lt1).map((v) => [sx(v), num(v)])} yt={dec(le0, le1).map((v) => [sy(v), num(v)])} />
      {pts.map((p, i) => <circle key={i} cx={sx(p.t)} cy={sy(p.e)} r={2.6} fill={palette.muted} fillOpacity={0.45} />)}
      <polyline points={front.map((p) => `${sx(p.t)},${sy(p.e)}`).join(" ")} fill="none" stroke={palette.clay} strokeWidth={2} />
      {front.map((p, i) => <circle key={i} cx={sx(p.t)} cy={sy(p.e)} r={5} fill={p.mem ? palette.ochre : palette.clay} stroke={palette.ink} strokeWidth={1} />)}
      {groups.map((g) => {
        const p = front[g[0]];
        return <Label key={g[0]} x={sx(p.t) + 4} y={sy(p.e) - 10} anchor="start" size={12} tone="ink" bold>{g.length > 1 ? `${g[0] + 1}–${g[g.length - 1] + 1}` : String(g[0] + 1)}</Label>;
      })}
      {front.map((p, i) => (
        <Label key={i} x={444} y={y + 50 + i * 18} anchor="start" size={11} tone={p.mem ? "ochre" : "clay"}>{`${i + 1}  ${tag(p)} · ${p.mem ? "memory" : "compute"}`}</Label>
      ))}
    </g>
  );
}
function PrefillDecodeFronts() {
  const knee = space(2048).front[1];
  return (
    <Svg w={660} h={500} label="Two log-log scatter plots of the same 100 designs. Prefill with 2048 tokens: a front of three compute-bound designs, 256, 128 and 64 squared arrays, with the knee at the 128 by 128 array. Decode with 16 tokens: six front designs led by bandwidth and array size, a mix of memory-bound and compute-bound, much closer together in energy.">
      <FrontPanel M={2048} y={0} title="Prefill (2048 tokens): the array size moves you along the front" tag={(p) => `${p.P}² array, ${p.BW} TB/s`} />
      <Label x={444} y={34} anchor="start" size={11} tone="ink" bold>front designs</Label>
      <Label x={444} y={120} anchor="start" size={11}>{`knee: ${knee.P}², ${knee.t.toFixed(1)} ms`}</Label>
      <line x1={10} y1={234} x2={650} y2={234} stroke={palette.line} strokeDasharray="3 4" />
      <Label x={330} y={252} size={12} tone="plum" bold>the best chip for one phase is not the best for the other</Label>
      <FrontPanel M={16} y={262} title="Decode (16 tokens): bandwidth and array size move together" tag={(p) => `${p.BW} TB/s, ${p.P}²`} />
      <Label x={444} y={296} anchor="start" size={11} tone="ink" bold>front designs</Label>
    </Svg>
  );
}

/** 4. DSE as two nested loops. */
function loopArc(cx: number, cy: number, rx: number, ry: number) {
  const p = (deg: number) => [+(cx + rx * Math.cos((deg * Math.PI) / 180)).toFixed(1), +(cy + ry * Math.sin((deg * Math.PI) / 180)).toFixed(1)];
  const [a, b] = p(-66), [c, d] = p(-114);
  return `M${a} ${b} A${rx} ${ry} 0 1 1 ${c} ${d}`;
}
const DSE_DOTS: [number, number][] = [[0.9, 0.2], [0.75, 0.3], [0.6, 0.35], [0.8, 0.55], [0.5, 0.5], [0.35, 0.6], [0.65, 0.7], [0.3, 0.8], [0.45, 0.75], [0.2, 0.9], [0.55, 0.9], [0.85, 0.85], [0.15, 0.95]];
function NestedDse() {
  const front = DSE_DOTS.filter(([a, b]) => !DSE_DOTS.some(([c, d]) => c <= a && d <= b && (c < a || d < b))).sort((p, q) => p[0] - q[0]);
  const PX0 = 492, PX1 = 650, PY0 = 90, PY1 = 250;
  const px = (v: number) => +(PX0 + (1 - v) * (PX1 - PX0) * 0.9 + 8).toFixed(1);
  const py = (v: number) => +(PY1 - (1 - v) * (PY1 - PY0) * 0.9 - 8).toFixed(1);
  return (
    <Svg w={660} h={330} label="An outer loop, hardware search over array, SRAM and bandwidth, contains an inner loop, a mapper that finds the best mapping for each layer, which calls a cost model such as Timeloop plus Accelergy. Each hardware design becomes one point on a scatter plot that gradually forms a Pareto front.">
      <path d={loopArc(220, 172, 196, 132)} fill="none" stroke={palette.clay} strokeWidth={2.4} markerEnd="url(#arrow)" />
      <Label x={220} y={30} size={12} tone="clay" bold>hardware search (array, SRAM, bandwidth)</Label>
      <Label x={220} y={66} size={11}>100s–1000s of chips</Label>
      <path d={loopArc(220, 190, 118, 72)} fill="none" stroke={palette.plum} strokeWidth={2.2} markerEnd="url(#arrow)" />
      <Label x={220} y={110} size={12} tone="plum" bold>mapper: best mapping for each layer</Label>
      <Label x={220} y={276} size={11}>1000s of mappings per layer</Label>
      <Box x={140} y={160} w={160} h={46} label="cost model" sub="Timeloop + Accelergy" tone="teal" fill />
      <Label x={220} y={228} size={11} tone="teal">&lt; 1 ms per evaluation</Label>
      <Arrow x1={418} y1={172} x2={PX0 - 8} y2={172} tone="clay" />
      <Label x={454} y={160} size={11}>each chip</Label>
      <Label x={454} y={192} size={11}>→ one point</Label>
      <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke={palette.line} strokeWidth={1.4} />
      <line x1={PX0} y1={PY1} x2={PX0} y2={PY0 - 6} stroke={palette.line} strokeWidth={1.4} />
      <Label x={PX1} y={PY1 + 16} anchor="end" size={11}>latency →</Label>
      <Label x={PX0 + 4} y={PY0 - 12} anchor="start" size={11}>energy</Label>
      {DSE_DOTS.map(([a, b], i) => <circle key={i} cx={px(a)} cy={py(b)} r={4} fill={palette.muted} fillOpacity={0.5} />)}
      <polyline points={front.map(([a, b]) => `${px(a)},${py(b)}`).join(" ")} fill="none" stroke={palette.clay} strokeWidth={2} />
      {front.map(([a, b], i) => <circle key={i} cx={px(a)} cy={py(b)} r={4.5} fill={palette.clay} />)}
      <Label x={(PX0 + PX1) / 2} y={PY1 + 40} size={12} tone="clay" bold>Pareto front forms</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now have the two tools of the last chapters: a mapping says how a layer runs, and a cost model predicts its latency and energy in a millisecond.
        Put them in a loop, try thousands of chip designs, and you get thousands of (latency, energy) pairs. Which design should you build?
      </p>
      <p>
        There is rarely a single answer, because the two numbers pull in opposite directions: the fastest design is almost never the most frugal. This chapter teaches the tool engineers use to
        reason about that tension, the <strong>Pareto front</strong>. You will find one by hand, learn why the obvious shortcuts (a weighted score, a single figure of merit) can hide good designs,
        and then explore the design space of a real transformer layer and see that prefill and decode want very different chips. This loop of propose, evaluate and keep the good ones is called
        <strong> design-space exploration</strong>, or DSE.
      </p>

      <h2>When better on one axis means worse on another</h2>
      <p>
        Recall the trade-offs you met in the last chapter&rsquo;s calculator. A bigger PE array finishes sooner, but its longer wires cost more energy per MAC and it leaks power whether or not it is busy.
        Faster memory cuts the time of a memory-bound layer, but a wide, fast memory interface draws more power. A bigger SRAM allows bigger tiles and less DRAM traffic, but every access to it costs more.
        Each knob moves latency and energy, and not in the same direction.
      </p>
      <p>
        When you have two goals that conflict, a ranking from best to worst stops making sense. Is a design that takes 2 ms and 5 mJ better than one that takes 4 ms and 3 mJ? It depends on what you need.
        What you <em>can</em> say is that some designs are worse than others on every count, and those can be thrown away.
      </p>

      <Figure title="C can go, but A and B both stay" caption="Pick a design. The shaded box holds everything that is faster and uses less energy."><WorseOnBoth /></Figure>

      <h2>Dominance, by hand</h2>
      <p>
        Design X <strong>dominates</strong> design Y if X is at least as good as Y on every goal and strictly better on at least one. If X dominates Y, nobody should ever pick Y: X is as fast or faster and uses as little energy or less.
        The designs that no other design dominates form the <strong>Pareto front</strong> (named after the economist Vilfredo Pareto).
      </p>
      <p>Here are seven candidate designs for one layer. Lower is better for both columns. Try to find the front before reading on.</p>
      <DataTable
        head={["Design", "Latency (ms)", "Energy (mJ)", "Energy × delay", "Dominated by"]}
        rows={[
          ["A", "1.0", "11.0", "11.0", "nobody: on the front"],
          ["B", "2.0", "5.0", "10.0", "nobody: on the front"],
          ["C", "4.0", "3.0", "12.0", "nobody: on the front"],
          ["D", "3.0", "6.0", "18.0", "B (faster and cheaper)"],
          ["E", "8.0", "2.5", "20.0", "nobody: on the front"],
          ["F", "2.5", "4.6", "11.5", "nobody: on the front"],
          ["G", "6.0", "4.0", "24.0", "C (faster and cheaper)"],
        ]}
      />
      <p>
        The method: for each design, scan the others for one that beats it on both columns. D loses to B (2.0 &lt; 3.0 ms and 5.0 &lt; 6.0 mJ). G loses to C. Everyone else survives.
        So the front is A, B, F, C, E, in order of increasing latency. Notice the pattern along the front: every step to the right (slower) buys a step down (less energy). That is what a trade-off looks like.
      </p>
      <Tex block>{"\\text{front} = \\{\\,x : \\text{there is no } y \\text{ with } L(y)\\le L(x),\\ E(y)\\le E(x),\\ \\text{and one of them strict}\\,\\}"}</Tex>
      <Figure title="Some designs are beaten on both counts" caption="Notice that each dominated design (D, G) sits inside a box owned by a front point: anything up and to the right of B or C is slower and hungrier at once.">
        <SevenDesigns />
      </Figure>
      <Picture>
        <p>
          Picture the front as the <strong>lower-left edge of a cloud of dots</strong>. Every dot is a design; better is down and to the left. The dots on the edge are the only ones worth arguing about.
          Everything behind the edge is a design that wastes either time or energy for nothing. The edge itself is a menu: it tells you exactly how much energy each millisecond of speed costs.
        </p>
      </Picture>

      <h2>Choosing a point: budgets, scores and the knee</h2>
      <p>
        The front narrows the choice, but someone still has to choose. There are three common ways, and they do not always agree.
      </p>
      <h3>A budget on one goal</h3>
      <p>
        Often one goal is a hard limit. An interactive service might need each layer to finish within 2.5 ms to meet its time-to-first-token target (recall <em>Scheduling, queues and SLOs</em>);
        a phone has a strict energy budget per token. Then you pick the best design that meets the limit. With a 2.5 ms budget, the candidates are A, B and F, and the cheapest is <strong>F</strong> at 4.6 mJ.
      </p>
      <h3>A single score</h3>
      <p>
        Another habit is to collapse both goals into one number. Architects often use the <strong>energy-delay product</strong> (EDP), energy times latency, because it rewards designs that are both fast and frugal.
        In the table, the lowest EDP is <strong>B</strong> (10.0). Or you might use a weighted sum, <Tex>{"w\\cdot L + (1-w)\\cdot E"}</Tex>, and choose the weight.
      </p>
      <p>
        Here is the catch. Try any weight you like in the weighted sum: you will get A, B, C or E, but <strong>never F</strong>. F lies slightly above the straight line from B to C (that line passes 4.5 mJ at 2.5 ms; F is at 4.6 mJ),
        so it sits in a dent of the front, and a straight-line score always prefers one of the corners on either side. Yet F is exactly what the 2.5 ms budget asked for. A weighted score can hide good designs that a budget would find.
        This is one reason DSE tools keep the whole front rather than a single winner.
      </p>
      <Figure title="A weighted score can miss a good design" caption="Drag the weight from one end to the other. Notice that the score line jumps straight from C to B and never rests on F, while the 2.5 ms budget picks F at once.">
        <BudgetVsScore />
      </Figure>
      <h3>The knee</h3>
      <p>
        Fronts usually have a <strong>knee</strong>: a bend where, on one side, a little more latency saves a lot of energy, and on the other side, a lot more latency saves very little. Going from A to B doubles latency (1 → 2 ms) but cuts energy by more than half (11 → 5 mJ).
        Going from C to E doubles latency again (4 → 8 ms) and saves only 0.5 mJ. B to C is the region of the knee. Without a hard budget, a design near the knee is the sensible default.
      </p>
      <Analogy title="Buying a flight">
        <p>
          Flight search sites show a version of this. You can sort by price or by duration, but the useful list is the set of flights where no other flight is both cheaper and shorter.
          A flight that is more expensive <em>and</em> longer than another is never worth booking. Among the rest, you pick by your constraint (&ldquo;must land before 6 pm&rdquo;) or by the knee
          (&ldquo;the nonstop costs only a little more than the one-stop, so take it&rdquo;). The analogy maps closely; chips just have more than two goals, as you will see.
        </p>
      </Analogy>

      <h2>A real layer: one transformer projection, 100 chip designs</h2>
      <p>
        Now apply this to a transformer. The workload is the up-projection of one Llama 3 8B MLP block: a 4096 × 14336 weight matrix in BF16, about 117 MB. The design knobs are the
        PE array (16 × 16 up to 256 × 256 MACs at 1 GHz), the on-chip SRAM (1 to 64 MiB) and the DRAM bandwidth (0.25 to 4 TB/s): 5 × 4 × 5 = 100 designs. Each is evaluated with the counting
        model of the last chapter, using the best tile that fits its SRAM, plus static power for the time it runs. The constants are illustrative, not a real chip, but the structure is the real one.
      </p>
      <p>
        The same chip runs two very different phases of inference (recall <em>Prefill vs decode</em>). In prefill, the layer multiplies 2048 prompt tokens at once, so each weight read is reused 2048 times.
        In decode, a batch of 16 requests each brings one token, so each weight is used only 16 times per read.
      </p>
      <Figure title="Few designs survive" caption="Start in prefill with the budget at its loosest, then drag it down to the tightest. Notice how few designs survive, and the knee: a 4× slower design saves about a quarter of the energy, but another 4× saves almost nothing. Then switch to decode and look at which knob changes along the front. All constants are illustrative.">
        <Explorer />
      </Figure>
      <p>What the model shows, and why each result follows from what you already know:</p>
      <ul>
        <li>
          <strong>Out of 100 designs, only a handful are on the front.</strong> Most combinations waste something: a big array starved by slow memory, a huge SRAM whose tiles are bigger than needed,
          fast memory feeding a layer that was compute-bound anyway. DSE is largely the job of throwing these away.
        </li>
        <li>
          <strong>Prefill wants a big array and little bandwidth.</strong> With 2048 tokens, the arithmetic intensity is high (recall <em>The roofline model</em>): every front design is compute-bound,
          and the cheapest memory on offer is enough. The knob that moves you along the front is the array size.
        </li>
        <li>
          <strong>Decode wants bandwidth.</strong> With 16 tokens, the layer must read all 117 MB of weights to do very little math, so time is set by DRAM bandwidth, and a 256 × 256 array is mostly idle (it needs 256 tokens to fill its rows).
          Moving along the decode front mostly trades bandwidth and array size together. Doubling the array without more bandwidth buys nothing. (In this toy model the fastest decode designs also hit a second wall: a 256 × 256 array filled only 16 rows deep runs at 1/16 of its peak, so it becomes the limit once bandwidth reaches 1 TB/s.)
        </li>
        <li>
          <strong>The fronts disagree.</strong> The best prefill chip and the best decode chip are different machines. That is the hardware version of the argument for <em>Disaggregated prefill and decode</em>:
          if the two phases want different chips, running them on different hardware can sit closer to both fronts.
        </li>
      </ul>
      <Figure title="Prefill and decode want different chips" caption="Notice that the knob that moves you along the front differs: array size in prefill (all compute-bound), bandwidth together with array size in decode, where the front designs lie close together in energy. Computed with the same toy model as the explorer above.">
        <PrefillDecodeFronts />
      </Figure>

      <h2>More than two goals, and a whole model</h2>
      <p>
        Real DSE rarely has only two goals. Chip <strong>area</strong> sets cost per chip (a bigger die yields fewer good chips per wafer), <strong>peak power</strong> must fit the cooling and the rack,
        and memory <strong>capacity</strong> must fit the model and its KV cache. With three or four goals the front becomes a surface, but the definition of dominance is unchanged: at least as good on all, strictly better on one.
        Often the extra goals are applied as budgets (&ldquo;area under 600 mm²&rdquo;, &ldquo;power under 700 W&rdquo;) and the front is drawn for the remaining two.
      </p>

      <Picture3D scene="tradeoff" title="With three goals the front is a surface" caption="Drag to turn. The best corner is where the three coloured lines meet. The designs are made up." />
      <p>
        The workload also matters. Our example optimised one layer. A real model has many layer shapes (attention projections, MLPs, the attention itself, the output head),
        run in both phases, at many batch sizes, with a traffic mix that changes over the day. A design chosen for one layer can be poor on the rest.
        Serious studies evaluate the whole model under a realistic mix of prefill and decode, often weighting each layer by how much of the total time it represents.
      </p>
      <p>
        You can see the result in the products vendors sell. Rather than one chip, they sell a line of chips at different points of a front: for example, Google offers TPU v5e for cost-efficient
        serving alongside the larger TPU v5p, and NVIDIA sells low-power cards for inference next to its flagship data-centre GPUs. Each product is a bet on which point of the front its customers need.
      </p>

      <h2>How the search is done</h2>
      <p>
        Our 100 designs can be evaluated exhaustively in a blink. Real spaces cannot: add a dozen more knobs and the count explodes, and for each hardware design you also need the best mapping of every layer,
        itself a search over millions (recall <em>Loop nests and tiling</em>). So DSE is usually two nested searches: an outer search over hardware, and for each hardware candidate an inner <strong>mapper</strong> that finds good mappings.
      </p>
      <DataTable
        head={["Method", "Idea", "Good for"]}
        rows={[
          ["Exhaustive / grid", "Evaluate every combination", "Small spaces, like the 100 designs above"],
          ["Random sampling with pruning", "Sample candidates, discard any whose tiles do not fit", "Mapping search; a few thousand samples often find near-best mappings"],
          ["Mathematical optimisation", "Formulate tile sizes as an integer program and solve it (e.g. CoSA, ISCA 2021)", "Finding one good mapping fast, without sampling"],
          ["Evolutionary (e.g. NSGA-II)", "Mutate and recombine good designs, keep a population that spreads along the front", "Multi-objective hardware parameters"],
          ["Bayesian optimisation", "Fit a cheap surrogate of the cost model, then evaluate where it predicts promise", "Expensive evaluations, such as cycle-level simulation"],
          ["Learned models", "Train a model to predict cost from features, then search on the prediction", "Very large spaces, repeated over many workloads"],
        ]}
      />
      <p>
        <Term tip="Non-dominated Sorting Genetic Algorithm II (Deb et al., 2002). It ranks a population by how many fronts deep each design sits, and prefers designs that are spread out along the front.">NSGA-II</Term> is worth knowing by name:
        it is the classic algorithm for finding a whole front at once instead of one winner, and it appears in many hardware DSE papers. The important idea is the one this chapter started with: keep the set of non-dominated designs, not a single score.
      </p>
      <Figure title="Every chip needs its own search" caption="Notice that every hardware point on the right needs its own mapping search inside, which is why the cost model at the centre must answer in well under a millisecond.">
        <NestedDse />
      </Figure>

      <h2>Pitfalls</h2>
      <Callout kind="warn" title="A front is only as good as its model and its workload">
        If the cost model misses something (network congestion, control overhead, sparsity), the front moves, and points near each other may swap places. If the workload is one layer at one batch size,
        the front answers the wrong question. Before committing to a design, re-evaluate the finalists with a more detailed model and with the whole model&rsquo;s layers in both prefill and decode.
      </Callout>
      <Callout kind="idea" title="The big idea">
        There is no single &ldquo;best chip&rdquo;. There is a front of designs where each gain costs something, and a choice on it set by your budget and workload.
        Keeping the front, instead of a single score, turns an argument about what to build into a measured trade-off.
      </Callout>

      <Quiz
        q="Design P: 3 ms, 4 mJ. Design Q: 3 ms, 5 mJ. Design R: 2 ms, 6 mJ. Which are on the Pareto front?"
        choices={["Only P", "P and R", "P, Q and R", "Only R"]}
        answer={1}
        explain="Q is dominated by P: same latency, more energy. P and R do not dominate each other (R is faster, P uses less energy), so both stay on the front."
      />
      <Quiz
        q="Your inference service is decode-heavy with small batches, and profiling shows the chip is memory-bound during decode. Which upgrade most improves decode latency?"
        choices={["A bigger PE array", "A bigger on-chip SRAM", "More DRAM bandwidth", "A higher clock for the PE array"]}
        answer={2}
        explain="With 16 tokens per weight read, the layer is memory-bound: its time is the 117 MB of weights divided by bandwidth. A bigger array or a faster clock only makes the array wait longer. More SRAM helps only if it holds the weights, which 117 MB per layer would not."
      />

      <Recap items={[
        <>Latency and energy usually conflict, so instead of one best design there is a set of good ones.</>,
        <>A design dominates another if it is at least as good on every goal and better on one; the designs nobody dominates form the Pareto front.</>,
        <>Pick from the front with a budget, a score such as energy-delay product, or the knee; a weighted score can miss front points that sit in a dent.</>,
        <>For a transformer layer, prefill fronts are compute-bound and favour big arrays, while decode fronts are memory-bound and favour bandwidth: the best chip for one is not the best for the other.</>,
        <>Real DSE nests a mapping search inside a hardware search, uses fast cost models, and must evaluate the whole model and traffic mix before trusting a front.</>,
      ]} />
      <p>
        You can now write a layer as loops, count what each choice costs, and pick a good design from thousands. So far you made those choices by hand, for one layer.
        A real model has hundreds of operations, and nobody maps each one by hand.
      </p>
      <p>Next: <em>How a compiler steps down</em>, about the program that takes a whole model and makes these choices for you.</p>
    </>
  );
}
