"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, Arrow, palette, Code,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Stepper, Term,
} from "@/components/kit";
import { CutTheShort } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * Seeded "random" numbers (no Math.random: the page is pre-rendered).
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ----------------------------------------------------------------------------
 * 1. Most weights are small: a histogram of a (synthetic) trained layer.
 * ------------------------------------------------------------------------- */
const HIST_N = 4000;
const HIST_W: number[] = (() => {
  const r = lcg(7);
  // sum of uniforms ≈ bell curve, std ≈ 0.02 (typical scale for a 4096-wide layer)
  return Array.from({ length: HIST_N }, () => ((r() + r() + r() + r() + r() + r() - 3) / Math.sqrt(0.5)) * 0.02);
})();
const HIST_ABS_SORTED = HIST_W.map(Math.abs).sort((a, b) => a - b);
const HIST_E = HIST_W.reduce((a, w) => a + w * w, 0);
const BINS = 48, LO = -0.08, HI = 0.08;
const BIN_W = (HI - LO) / BINS;
const COUNTS = (() => {
  const c = Array(BINS).fill(0);
  HIST_W.forEach((w) => { const b = Math.floor((w - LO) / BIN_W); if (b >= 0 && b < BINS) c[b]++; });
  return c as number[];
})();
const MAXC = Math.max(...COUNTS);

function Histogram() {
  const [p, setP] = useState(50);
  const k = Math.round((p / 100) * HIST_N);
  const th = k > 0 ? HIST_ABS_SORTED[k - 1] : 0;
  const lostE = HIST_ABS_SORTED.slice(0, k).reduce((a, v) => a + v * v, 0) / HIST_E;
  const W = 640, H = 250, L = 40, R = 20, T = 24, B = 44;
  const X = (v: number) => +(L + ((v - LO) / (HI - LO)) * (W - L - R)).toFixed(1);
  const bw = (W - L - R) / BINS;
  return (
    <div>
      <Svg w={W} h={H} label="Histogram of weight values in one layer; a band around zero is pruned">
        <motion.rect initial={false} animate={{ x: X(-th), width: Math.max(0, X(th) - X(-th)) }} y={T} height={H - T - B} fill={palette.sunken} />
        {COUNTS.map((c, i) => {
          const mid = LO + (i + 0.5) * BIN_W;
          const pruned = Math.abs(mid) < th;
          const h = +((c / MAXC) * (H - T - B - 10)).toFixed(1);
          return (
            <motion.rect key={i} x={+(L + i * bw + 0.5).toFixed(1)} width={+(bw - 1).toFixed(1)} y={H - B - h} height={h} rx={1.5}
              initial={false} animate={{ fill: pruned ? palette.muted : palette.blue, fillOpacity: pruned ? 0.3 : 0.75 }} transition={{ duration: 0.25 }} />
          );
        })}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke={palette.line} />
        {[-0.08, -0.04, 0, 0.04, 0.08].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v.toFixed(2)}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>weight value</Label>
        {th > 0.002 && <>
          <motion.line initial={false} animate={{ x1: X(th), x2: X(th) }} y1={T} y2={H - B} stroke={palette.clay} strokeWidth={2} strokeDasharray="4 3" />
          <motion.line initial={false} animate={{ x1: X(-th), x2: X(-th) }} y1={T} y2={H - B} stroke={palette.clay} strokeWidth={2} strokeDasharray="4 3" />
        </>}
        <Label x={X(0)} y={12} size={11} tone="clay" bold>{th > 0.002 ? `zeroed: |w| < ${th.toFixed(3)}` : "nothing pruned yet"}</Label>
      </Svg>
      <div className="mt-3"><Slider label="Fraction pruned" value={p} min={0} max={95} step={5} onChange={setP} format={(v) => `${v}%`} /></div>
      <Stats items={[["Weights removed", `${p}%`], ["Threshold |w|", th.toFixed(4)], ["Weight energy lost (Σw²)", `${(lostE * 100).toFixed(1)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One neuron, pruned by hand: magnitude vs Wanda.
 * ------------------------------------------------------------------------- */
const NW = [0.42, -0.05, 0.31, 0.08, -0.36, 0.03, -0.12, 0.06];
const NX = [1.0, 0.8, -0.5, 9.0, 0.6, -1.2, 0.9, 0.7];
const DENSE_Y = NW.reduce((a, w, i) => a + w * NX[i], 0);
const pickSmallest = (score: number[]) => {
  const idx = score.map((s, i) => [s, i] as const).sort((a, b) => a[0] - b[0]).slice(0, 4).map((p) => p[1]);
  return NW.map((_, i) => idx.includes(i));
};

function Neuron() {
  const [pruned, setPruned] = useState<boolean[]>(NW.map(() => false));
  const y = NW.reduce((a, w, i) => a + (pruned[i] ? 0 : w * NX[i]), 0);
  const err = Math.abs(y - DENSE_Y);
  const n = pruned.filter(Boolean).length;
  const btn = "min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover";
  const W = 640, H = 270, colX = (i: number) => 76 + i * 72;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 font-sans">
        <button className={btn} onClick={() => setPruned(pickSmallest(NW.map(Math.abs)))}>Prune 4 smallest |w|</button>
        <button className={btn} onClick={() => setPruned(pickSmallest(NW.map((w, i) => Math.abs(w * NX[i]))))}>Prune 4 smallest |w|·|x| (Wanda)</button>
        <button className={btn} onClick={() => setPruned(NW.map(() => false))}>Reset</button>
      </div>
      <Svg w={W} h={H} label="Eight inputs times eight weights summed into one output; click weights to prune them">
        <Label x={8} y={44} anchor="start" size={11} bold>x</Label>
        <Label x={8} y={104} anchor="start" size={11} bold>w</Label>
        <Label x={8} y={160} anchor="start" size={11} bold>w·x</Label>
        {NW.map((w, i) => {
          const off = pruned[i];
          const big = Math.abs(NX[i]) > 5;
          return (
            <g key={i} style={{ cursor: "pointer" }} onClick={() => setPruned(pruned.map((v, j) => (j === i ? !v : v)))}>
              <rect x={colX(i) - 30} y={22} width={60} height={34} rx={7} fill={palette.blue} fillOpacity={big ? 0.45 : 0.15} stroke={palette.blue} />
              <Label x={colX(i)} y={44} size={13} tone="ink" bold={big}>{NX[i].toFixed(1)}</Label>
              <motion.rect x={colX(i) - 30} y={82} width={60} height={34} rx={7} initial={false}
                animate={{ fillOpacity: off ? 0.05 : 0.2 + Math.min(1, Math.abs(w) / 0.45) * 0.6 }}
                fill={w >= 0 ? palette.sage : palette.clay} stroke={off ? palette.line : w >= 0 ? palette.sage : palette.clay} strokeDasharray={off ? "4 3" : undefined} />
              <Label x={colX(i)} y={104} size={13} tone={off ? "muted" : "ink"} bold>{off ? "0" : w.toFixed(2)}</Label>
              <Label x={colX(i)} y={160} size={12} tone={off ? "muted" : "ink"}>{off ? "0" : (w * NX[i]).toFixed(3)}</Label>
              <motion.line x1={colX(i)} y1={168} x2={320} y2={206} stroke={palette.muted} strokeWidth={1.2} initial={false} animate={{ opacity: off ? 0.12 : 0.6 }} />
            </g>
          );
        })}
        <circle cx={320} cy={222} r={16} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} strokeWidth={1.5} />
        <Label x={320} y={227} size={14} tone="ink" bold>Σ</Label>
        <Label x={350} y={226} anchor="start" size={13} tone="ink" bold>y = {y.toFixed(3)}</Label>
        <Label x={350} y={246} anchor="start" size={11}>dense y = {DENSE_Y.toFixed(3)}</Label>
        <Label x={40} y={226} anchor="start" size={11}>click any weight to prune or restore it</Label>
      </Svg>
      <Stats items={[["Weights pruned", `${n} of 8`], ["Output y", y.toFixed(3)], ["Error vs dense", err.toFixed(3)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The prune–heal loop.
 * ------------------------------------------------------------------------- */
const LOOP_M = (() => { const r = lcg(3); return Array.from({ length: 36 }, () => r() * 2 - 1); })();
const LOOP_ORDER = LOOP_M.map((v, i) => [Math.abs(v), i] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);

function PruneLoop() {
  const steps = [
    { title: "Train the dense network", text: "Start from a fully trained model. Every weight is present; darker cells are larger weights." },
    { title: "Score every weight", text: "Give each weight an importance score: |w| for magnitude pruning, |w|·‖x‖ for Wanda, or an estimate of how much the loss would rise without it." },
    { title: "Remove the lowest scores", text: "Set the lowest-scoring 30% to zero and freeze them there with a mask. Accuracy drops a little, because some of those weights did matter." },
    { title: "Fine-tune to heal", text: "Train the survivors for a while longer with the mask held fixed. They shift to cover for the missing weights, and most of the lost accuracy comes back." },
    { title: "Repeat until the target", text: "Score, remove and heal again, now to 60%. Small bites with healing in between damage the network far less than removing 60% in one go." },
  ];
  const frac = [0, 0, 0.3, 0.3, 0.6];
  const acc = ["76.1%", "76.1%", "≈ 73%", "≈ 76%", "≈ 75.8%"];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = Math.round(frac[s] * 36);
      const gone = new Set(LOOP_ORDER.slice(0, k));
      const boxes = ["train", "score", "prune", "fine-tune"];
      const active = [0, 1, 2, 3, 1][s];
      return (
        <Svg w={640} h={240} label="The prune and fine-tune loop next to a small weight matrix that becomes sparser">
          {boxes.map((b, i) => {
            const pos = [[30, 30], [200, 30], [200, 140], [30, 140]][i];
            return <Box key={b} x={pos[0]} y={pos[1]} w={130} h={50} label={b} tone={i === 2 ? "clay" : i === 3 ? "sage" : "blue"} fill={i === active} active={i === active || s === 4} />;
          })}
          <Arrow x1={160} y1={55} x2={198} y2={55} active={s === 1} />
          <Arrow x1={265} y1={80} x2={265} y2={138} active={s === 2} />
          <Arrow x1={200} y1={165} x2={162} y2={165} active={s === 3} />
          <Arrow x1={232} y1={140} x2={232} y2={82} active={s === 4} dashed />
          <Label x={240} y={116} anchor="end" size={11} tone={s === 4 ? "clay" : "muted"}>repeat</Label>
          {LOOP_M.map((v, i) => {
            const r = Math.floor(i / 6), c = i % 6;
            const off = gone.has(i);
            const shade = s === 1 ? 0.15 + Math.abs(v) * 0.8 : 0.2 + Math.abs(v) * 0.7;
            return (
              <motion.rect key={i} x={400 + c * 30} y={30 + r * 30} width={27} height={27} rx={4} initial={false}
                animate={{ fill: off ? palette.sunken : s === 1 ? palette.plum : palette.blue, fillOpacity: off ? 1 : shade }}
                stroke={palette.line} strokeWidth={0.6} transition={{ duration: 0.35, delay: off ? (i % 6) * 0.03 : 0 }} />
            );
          })}
          <Label x={489} y={230} size={12} tone="ink" bold>sparsity {Math.round(frac[s] * 100)}% · accuracy {acc[s]}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. One-shot LLM pruning results (Wanda paper, Table: WikiText perplexity).
 * ------------------------------------------------------------------------- */
const PPL: Record<string, { dense: number; mag: number; sgpt: number; wanda: number }> = {
  "7B": { dense: 5.68, mag: 17.29, sgpt: 7.22, wanda: 7.26 },
  "13B": { dense: 5.09, mag: 20.21, sgpt: 6.21, wanda: 6.15 },
  "30B": { dense: 4.77, mag: 7.54, sgpt: 5.31, wanda: 5.24 },
  "65B": { dense: 3.56, mag: 5.9, sgpt: 4.57, wanda: 4.57 },
};

function LlmPruneBars() {
  const [m, setM] = useState("7B");
  const d = PPL[m];
  return (
    <div>
      <Choice label="LLaMA model" value={m} onChange={setM} options={Object.keys(PPL).map((k) => ({ value: k, label: k }))} />
      <div className="mt-4">
        <Bars max={21} format={(v) => v.toFixed(2)} items={[
          { label: "Dense (nothing removed)", value: d.dense, tone: "sage" },
          { label: "50% magnitude pruning", value: d.mag, tone: "ochre", note: "smallest |w| removed, no repair" },
          { label: "50% SparseGPT", value: d.sgpt, tone: "clay", note: "removes weights and repairs the survivors with a GPTQ-style solve" },
          { label: "50% Wanda", value: d.wanda, tone: "plum", note: "scores |w|·‖x‖, no weight updates at all" },
        ]} />
      </div>
      <Stats items={[["Perplexity rise (Wanda)", `+${(((d.wanda - d.dense) / d.dense) * 100).toFixed(0)}%`], ["Perplexity rise (magnitude)", `+${(((d.mag - d.dense) / d.dense) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Granularity: same sparsity, three patterns.
 * ------------------------------------------------------------------------- */
const N = 12;
const ROWSCALE = [1, 0.2, 0.9, 0.15, 0.7, 1.1, 0.25, 0.8, 0.3, 1, 0.2, 0.6];
const GW: number[][] = (() => {
  const r = lcg(11);
  return Array.from({ length: N }, (_, i) => Array.from({ length: N }, () => (r() * 2 - 1) * ROWSCALE[i]));
})();
const GTOTAL = GW.flat().reduce((a, w) => a + w * w, 0);
type Mode = "unstructured" | "rows" | "blocks";

function mask(mode: Mode, sp: number): boolean[][] {
  const keep = Array.from({ length: N }, () => Array<boolean>(N).fill(true));
  if (mode === "unstructured") {
    const flat = GW.flatMap((row, r) => row.map((w, c) => [Math.abs(w), r, c] as const)).sort((a, b) => a[0] - b[0]);
    flat.slice(0, Math.round(sp * N * N)).forEach(([, r, c]) => { keep[r][c] = false; });
  } else if (mode === "rows") {
    const norms = GW.map((row, r) => ({ r, e: row.reduce((a, w) => a + w * w, 0) })).sort((a, b) => a.e - b.e);
    norms.slice(0, Math.round(sp * N)).forEach(({ r }) => { for (let c = 0; c < N; c++) keep[r][c] = false; });
  } else {
    const Bk = 4;
    const blocks = Array.from({ length: 9 }, (_, b) => {
      const br = Math.floor(b / 3) * Bk, bc = (b % 3) * Bk;
      let e = 0; for (let r = 0; r < Bk; r++) for (let c = 0; c < Bk; c++) e += GW[br + r][bc + c] ** 2;
      return { br, bc, e };
    }).sort((a, b) => a.e - b.e);
    blocks.slice(0, Math.round(sp * 9)).forEach(({ br, bc }) => { for (let r = 0; r < Bk; r++) for (let c = 0; c < Bk; c++) keep[br + r][bc + c] = false; });
  }
  return keep;
}

function Granularity() {
  const [mode, setMode] = useState<Mode>("unstructured");
  const [sp, setSp] = useState(0.5);
  const keep = mask(mode, sp);
  const kept = keep.flat().filter(Boolean).length;
  const energy = GW.flatMap((row, r) => row.map((w, c) => (keep[r][c] ? w * w : 0))).reduce((a, b) => a + b, 0) / GTOTAL;
  const cell = 24;
  const mat = (x: number, k?: boolean[][]) => GW.map((row, r) => row.map((w, c) => {
    const on = k ? k[r][c] : true;
    return (
      <motion.rect key={`${x}-${r}-${c}`} x={x + c * cell} y={36 + r * cell} width={cell - 2} height={cell - 2} rx={3}
        fill={on ? palette.blue : palette.sunken} stroke={palette.line} strokeWidth={0.6}
        initial={false} animate={{ fillOpacity: on ? 0.12 + Math.min(1, Math.abs(w) / 0.9) * 0.78 : 1 }} transition={{ duration: 0.25 }} />
    );
  }));
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[
        { value: "unstructured", label: "Unstructured" }, { value: "rows", label: "Whole rows (neurons)" }, { value: "blocks", label: "4×4 blocks" },
      ]} />
      <Svg w={640} h={340} label="A weight matrix before and after pruning with the chosen granularity">
        <Label x={20 + 6 * cell} y={24} size={13} tone="ink" bold>Original (darker = larger |w|)</Label>
        <Label x={340 + 6 * cell} y={24} size={13} tone="ink" bold>After pruning (grey = zero)</Label>
        {mat(20)}
        {mat(340, keep)}
      </Svg>
      <div className="mt-3"><Slider label="Target sparsity" value={sp} min={0} max={0.9} step={0.05} onChange={setSp} format={(v) => `${Math.round(v * 100)}%`} /></div>
      <Stats items={[
        ["Weights kept", `${kept} / ${N * N}`],
        ["Weight energy kept", `${(energy * 100).toFixed(0)}%`],
        ["What hardware sees", mode === "unstructured" ? "irregular holes" : mode === "rows" ? "a smaller dense matrix" : "whole tiles to skip"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Bytes per weight of sparse storage formats.
 * ------------------------------------------------------------------------- */
function Formats() {
  const [s, setS] = useState(50);
  const f = s / 100;
  const dense = 2, csr = 4 * (1 - f), bitmap = 2 * (1 - f) + 0.125;
  const W = 640, H = 270, L = 56, R = 120, T = 20, B = 44;
  const X = (v: number) => +(L + v * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - v / 4.2) * (H - T - B)).toFixed(1);
  const line = (fn: (x: number) => number) => Array.from({ length: 21 }, (_, i) => i / 20).map((x, i) => `${i ? "L" : "M"} ${X(x)} ${Y(fn(x))}`).join(" ");
  const params = 8.03e9;
  const gb = (bpw: number) => `${((bpw * params) / 1e9).toFixed(1)} GB`;
  return (
    <div>
      <Svg w={W} h={H} label="Bytes stored per original weight versus sparsity for dense, CSR and bitmap formats">
        {[0, 1, 2, 3, 4].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v} B</Label></g>)}
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v * 100}%</Label>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>sparsity (fraction of weights that are zero)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>bytes per weight</text>
        <path d={line(() => dense)} stroke={palette.blue} strokeWidth={2.5} fill="none" />
        <path d={line((x) => 4 * (1 - x))} stroke={palette.ochre} strokeWidth={2.5} fill="none" />
        <path d={line((x) => 2 * (1 - x) + 0.125)} stroke={palette.sage} strokeWidth={2.5} fill="none" />
        <Label x={W - R + 6} y={Y(2) + 4} anchor="start" size={11} tone="blue" bold>dense FP16</Label>
        <Label x={X(0.14)} y={Y(4 * 0.86) - 10} anchor="start" size={11} tone="ochre" bold>CSR (value + index)</Label>
        <Label x={X(0.14)} y={Y(2 * 0.86 + 0.125) + 22} anchor="start" size={11} tone="sage" bold>bitmap (value + 1 bit)</Label>
        <motion.line initial={false} animate={{ x1: X(f), x2: X(f) }} y1={T} y2={H - B} stroke={palette.clay} strokeDasharray="4 3" />
        {[[dense, "blue"], [csr, "ochre"], [bitmap, "sage"]].map(([v, t]) => (
          <motion.circle key={t as string} r={6} fill={palette[t as "blue"]} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(f), cy: Y(v as number) }} />
        ))}
      </Svg>
      <div className="mt-3"><Slider label="Sparsity" value={s} min={0} max={95} step={5} onChange={setS} format={(v) => `${v}%`} /></div>
      <Stats items={[["8B model, dense FP16", gb(dense)], ["CSR (FP16 + 16-bit index)", gb(csr)], ["Bitmap (FP16 + 1 bit/weight)", gb(bitmap)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Structured pruning: delete a neuron, delete a row and a column.
 * ------------------------------------------------------------------------- */
function NeuronRemoval() {
  const [gone, setGone] = useState<boolean[]>([false, false, true, false, false, false]);
  const [keepPct, setKeepPct] = useState(100);
  const hid = gone.filter((g) => !g).length;
  const inX = 40, hidX = 200, outX = 360;
  const ys = (n: number, i: number) => 26 + i * (170 / (n - 1));
  const mlp = 3 * 4096 * 14336 * 32;
  const total = 8.03e9 - mlp * (1 - keepPct / 100);
  const ms = ((total * 2) / 3.35e12) * 1e3;
  const toggle = (i: number) => setGone(gone.map((g, j) => (j === i ? !g : g)));
  return (
    <div>
      <Svg w={640} h={250} label="A tiny MLP; removing a hidden neuron deletes one row of the first matrix and one column of the second">
        {Array.from({ length: 4 }).map((_, i) => Array.from({ length: 6 }).map((_, j) => (
          <motion.line key={`a${i}${j}`} x1={inX} y1={ys(4, i) + 15} x2={hidX} y2={ys(6, j)} stroke={palette.muted} initial={false} animate={{ opacity: gone[j] ? 0.06 : 0.35 }} />
        )))}
        {Array.from({ length: 6 }).map((_, j) => Array.from({ length: 4 }).map((_, k) => (
          <motion.line key={`b${j}${k}`} x1={hidX} y1={ys(6, j)} x2={outX} y2={ys(4, k) + 15} stroke={palette.muted} initial={false} animate={{ opacity: gone[j] ? 0.06 : 0.35 }} />
        )))}
        {Array.from({ length: 4 }).map((_, i) => <circle key={`i${i}`} cx={inX} cy={ys(4, i) + 15} r={10} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} />)}
        {Array.from({ length: 4 }).map((_, i) => <circle key={`o${i}`} cx={outX} cy={ys(4, i) + 15} r={10} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />)}
        {gone.map((g, j) => (
          <g key={`h${j}`} style={{ cursor: "pointer" }} onClick={() => toggle(j)}>
            <motion.circle cx={hidX} cy={ys(6, j)} r={12} stroke={palette.plum} strokeWidth={1.5} strokeDasharray={g ? "3 3" : undefined}
              initial={false} animate={{ fill: g ? palette.card : palette.plum, fillOpacity: g ? 1 : 0.35 }} />
            {g && <Label x={hidX} y={ys(6, j) + 4} size={12} tone="clay" bold>✕</Label>}
          </g>
        ))}
        <Label x={inX} y={244} size={11}>in (4)</Label>
        <Label x={hidX} y={244} size={11}>hidden ({hid})</Label>
        <Label x={outX} y={244} size={11}>out (4)</Label>
        {/* the two matrices */}
        <Label x={470} y={24} size={11} tone="ink" bold>W_up ({hid}×4)</Label>
        {gone.map((g, j) => Array.from({ length: 4 }).map((_, c) => (
          <motion.rect key={`u${j}${c}`} x={436 + c * 17} y={34 + j * 17} width={15} height={15} rx={2} initial={false}
            animate={{ fill: g ? palette.sunken : palette.plum, fillOpacity: g ? 1 : 0.45 }} stroke={g ? palette.clay : palette.line} strokeWidth={g ? 1 : 0.5} strokeDasharray={g ? "2 2" : undefined} />
        )))}
        <Label x={580} y={24} size={11} tone="ink" bold>W_down (4×{hid})</Label>
        {Array.from({ length: 4 }).map((_, r) => gone.map((g, j) => (
          <motion.rect key={`d${r}${j}`} x={530 + j * 17} y={34 + r * 17} width={15} height={15} rx={2} initial={false}
            animate={{ fill: g ? palette.sunken : palette.plum, fillOpacity: g ? 1 : 0.45 }} stroke={g ? palette.clay : palette.line} strokeWidth={g ? 1 : 0.5} strokeDasharray={g ? "2 2" : undefined} />
        )))}
        <Label x={530} y={170} size={11}>dashed = a whole row / column gone,</Label>
        <Label x={530} y={186} size={11}>so the matrices are simply smaller</Label>
        <Label x={530} y={210} size={11} tone="clay">click hidden neurons to remove them</Label>
      </Svg>
      <div className="mt-3"><Slider label="Llama 3 8B: FFN width kept" value={keepPct} min={25} max={100} step={5} onChange={setKeepPct} format={(v) => `${Math.round(14336 * v / 100)}`} /></div>
      <Stats items={[["Parameters", `${(total / 1e9).toFixed(2)}B`], ["BF16 weights", `${((total * 2) / 1e9).toFixed(1)} GB`], ["Decode floor, H100", `${ms.toFixed(2)} ms/token`], ["Special kernels needed", "none"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The chapter.
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        The quantization lesson made each weight cheaper: fewer bits, fewer bytes to read for every token. This lesson asks a blunter question. Do we
        need every weight at all? A trained network is full of weights that are close to zero and barely affect the output. <strong>Pruning</strong> removes them.
      </p>
      <p>
        Removing them is the easy part. The real question of this chapter is when removal actually makes the model <em>faster</em>, and the answer depends
        entirely on <em>which</em> weights you remove and in what pattern. By the end you will be able to prune a neuron by hand, read published pruning
        results for LLMs, and predict whether a pruned model will run any faster on a GPU.
      </p>

      <h2>Most weights are small</h2>
      <p>
        Recall from <em>A neural network from zero</em> that a neuron computes a weighted sum <Tex>{"y = \\sum_i w_i x_i"}</Tex>. A weight of 0.001 multiplies its input by almost nothing, so
        setting it to exactly zero changes <Tex>{"y"}</Tex> very little. After training, the weights of a layer usually form a bell curve centred on zero: most weights are small and a few are large.
      </p>

      <Figure title="Cut the short ones and little is lost" caption="Drag to turn. Each bar is one made-up weight, without its sign. Move the slider and watch the short bars disappear first."><CutTheShort /></Figure>
      <Figure title="Most weights are close to zero" caption="A synthetic layer of 4,000 weights shaped like a trained one. Drag the slider to zero the band of smallest weights. Notice that removing half of them removes less than 8% of the weight energy Σw².">
        <Histogram />
      </Figure>
      <p>
        That is the whole hope of pruning in one picture: the bulk of the count sits near zero, while most of the &quot;signal&quot; lives in the tails.
        Remove the bulk and the layer still does nearly the same job, at least approximately. Removing 90% is another story: now you cut into weights that matter.
      </p>

      <h2>Pruning one neuron by hand</h2>
      <p>
        The simplest rule is <strong>magnitude pruning</strong>: score each weight by <Tex>{"|w|"}</Tex> and remove the smallest. It is cheap, but it ignores the other half of the product.
        A small weight that multiplies a huge input still makes a big contribution. Recall from the quantization lesson that LLM activations have
        <Term tip="A few input channels whose values are 10–100× larger than the rest, consistently across tokens. They show up in every large LLM."> outlier channels</Term>.
        <strong> Wanda</strong> (Sun et al., 2023) fixes this by scoring each weight by <Tex>{"|w_{ij}| \\cdot \\lVert x_j \\rVert_2"}</Tex>: its size times the typical size of the input it meets,
        measured on a few hundred calibration sentences. That is the same insight AWQ used to decide which weights to protect.
      </p>
      <Figure title="A small weight can matter a lot" caption="One neuron with 8 inputs. Input x₃ is an outlier (9.0). Click 'Prune 4 smallest |w|' and watch the output collapse, then try Wanda's score. You can also click weights yourself to find a better set.">
        <Neuron />
      </Figure>
      <p>
        Work it through. The dense output is <Tex>{"y = 0.627"}</Tex>. Magnitude pruning removes the four smallest weights, including <Tex>{"w_3 = 0.08"}</Tex>, whose product with the outlier input
        is <Tex>{"0.08 \\times 9.0 = 0.72"}</Tex>, the largest term in the sum. The output becomes <Tex>{"-0.059"}</Tex>, wrong even in sign. Wanda scores <Tex>{"w_3"}</Tex> at 0.72 and keeps it; its output is
        0.769, off by 0.142. Both removed half the weights; only one removed the half that did not matter. The share of weights that are zero is called the <strong>sparsity</strong>, so here it is 50%.
      </p>
      <Callout kind="note">
        A real Wanda run compares weights within each output row and uses <Tex>{"\\lVert x_j \\rVert_2"}</Tex> over many tokens, not one input. The principle is the one you just saw.
      </Callout>

      <h2>Prune, then heal</h2>
      <p>
        Removing weights always costs some accuracy, because even small weights carried a bit of information. The classic remedy is to let the network adapt:
        after pruning, train the surviving weights a little more, with the removed ones held at zero by a <strong>mask</strong> (a 0/1 array the same shape as the weights).
        The survivors shift to compensate. Doing this in several small rounds works better than one big cut.
      </p>
      <Figure title="Cut, retrain, cut again" caption="Step through the loop. Notice that accuracy dips after each cut and recovers during fine-tuning; the matrix gets sparser each round. Accuracy values are illustrative of the classic ImageNet results.">
        <PruneLoop />
      </Figure>
      <p>
        With this recipe, Han et al. (2015) removed about 89% of AlexNet&apos;s weights (9× fewer) and 92% of VGG-16&apos;s (13× fewer) with no loss of ImageNet accuracy.
        Frankle and Carbin&apos;s <em>lottery ticket hypothesis</em> (2019) later showed something stranger: inside a large network there are small sub-networks that, trained from the
        right starting point, match the full network. Large networks seem to be large partly so that training can find a good small one inside them.
      </p>
      <Analogy title="Pruning a hedge">
        <p>
          A gardener does not cut a hedge to half its size in one afternoon. They trim a little, let it regrow to fill the gaps, then trim again. Each round the plant reorganises around
          what is left. Fine-tuning is the regrowth. The analogy breaks in one place: a network never regrows the cut weights, only the remaining ones get stronger.
        </p>
      </Analogy>

      <h2>Pruning a large language model in one shot</h2>
      <p>
        Fine-tuning a 70-billion-parameter model after every pruning round costs a training run each time. So LLM pruning methods aim for <strong>one-shot</strong> pruning: prune once, using only a small
        calibration set, with little or no retraining. Two methods set the standard:
      </p>
      <ul>
        <li><strong>SparseGPT</strong> (Frantar &amp; Alistarh, 2023) walks through each layer, removes weights, and updates the remaining ones in the same row to cancel the error, using the
          same second-order solve as GPTQ from the quantization lesson. It pruned the 175B-parameter OPT and BLOOM models to 50% in a few hours on one GPU.</li>
        <li><strong>Wanda</strong> skips the repair entirely. It scores, masks, and is done; computing its score for LLaMA-65B took about 6 seconds versus about 22 minutes for SparseGPT.</li>
      </ul>
      <Code title="Wanda, the whole algorithm for one linear layer (PyTorch-style)">{`
# W: [out, in] weights
# X: [tokens, in] calibration inputs to this layer
norm = X.norm(p=2, dim=0)                 # ‖x_j‖ per input channel, shape [in]
score = W.abs() * norm                    # |w_ij| · ‖x_j‖, shape [out, in]
k = int(W.shape[1] * 0.5)                 # remove 50% of each row
drop = score.topk(k, dim=1, largest=False).indices
W.scatter_(1, drop, 0.0)                  # zero them; no weight updates
`}</Code>
      <Figure title="Ignoring the inputs ruins the model" caption="Real one-shot results: WikiText perplexity of LLaMA models after removing 50% of the weights in every linear layer, with no retraining (lower is better; Wanda paper, Table 3). Switch model sizes and notice that bigger models lose much less.">
        <LlmPruneBars />
      </Figure>
      <p>
        Two lessons stand out. Plain magnitude pruning falls apart on LLMs (7B perplexity triples), because of the outlier channels you saw above. And larger models are more forgiving:
        at 65B, Wanda&apos;s half-empty model (4.57) beats the dense 13B (5.09) and comes close to the dense 30B (4.77). Bigger networks have more redundancy to remove.
      </p>

      <h2>Single weights, or whole rows?</h2>
      <p>
        So far we have removed individual weights anywhere in the matrix. That is <strong>unstructured</strong> pruning, and it gives the best accuracy for a given number of zeros because it has total freedom.
        The alternative is <strong>structured</strong> pruning: remove whole rows (output neurons), columns, attention heads, or even whole layers. Freedom drops, so accuracy drops faster, but the shape of what is left changes completely.
      </p>
      <Figure title="The bigger the chunks, the more you lose" caption="Same matrix, same sparsity, three granularities. Switch between them and watch the weight energy kept: unstructured keeps the most because it can pick any weight; coarser patterns must throw out some large weights with the small ones.">
        <Granularity />
      </Figure>

      <h2>Why scattered zeros rarely run faster</h2>
      <p>
        Here is the catch. If you prune 50% of an FP16 model unstructured and store the result as an ordinary tensor, the zeros are still stored, still read from memory, and still multiplied.
        The model is exactly as big and as slow as before. To save anything, you must store only the non-zeros, and then you also have to store <em>where</em> each one sits.
      </p>
      <p>
        The classic sparse format, <Term tip="Compressed Sparse Row: for each non-zero, store its value and its column index; plus one pointer per row saying where that row starts.">CSR</Term>, stores a value and a column index per non-zero.
        With FP16 values and 16-bit indices, each surviving weight now costs 4 bytes instead of 2. A <strong>bitmap</strong> format instead stores one bit per original position plus the packed values.
      </p>
      <Figure title="Listing the zeros costs space too" caption="Bytes per original weight, FP16. Drag the sparsity. CSR only breaks even with dense at 50%; a bitmap does better but still needs custom kernels. The tiles show the size of an 8B-parameter model.">
        <Formats />
      </Figure>
      <p>
        Memory is only half of it. Recall from <em>Tensor cores and mixed precision</em> that the fast units multiply dense tiles, like 16×8×16 blocks. Scattered non-zeros do not form tiles, so the GPU must
        gather inputs from irregular addresses, which breaks coalescing and leaves the tensor cores idle. General sparse matrix kernels usually beat dense ones only above roughly 90% sparsity, far beyond what LLMs tolerate.
      </p>
      <p>
        There is one partial escape, and it comes straight from the roofline. Decode is memory-bound, so what matters is bytes read, not multiplies. Kernels such as Flash-LLM (2023) store weights in a bitmap-like sparse format,
        load them compressed, expand them to dense tiles in shared memory, and run ordinary tensor-core math. At the 70–90% sparsity it targets, that reads far fewer bytes than dense. It works, but it needs a custom kernel for every format and
        GPU, and it does nothing when the batch is large enough to be compute-bound.
      </p>
      <Callout kind="warn" title="Zeros are not savings">
        A model with 50% zeros stored in a dense tensor is exactly as large and as slow as before. Savings appear only when the storage format, the kernel and the hardware all exploit the pattern of zeros.
      </Callout>

      <h2>Structured pruning: a smaller dense model</h2>
      <p>
        Structured pruning sidesteps all of that. Remove one hidden neuron of an MLP (also called a feed-forward network, or FFN) and you delete one row of the up-projection and one column of the down-projection. What remains is still a perfectly
        ordinary dense matrix, just smaller. Every GPU, CPU, kernel library and file format runs it at full speed with no special support.
      </p>
      <Figure title="Remove a neuron and three matrices shrink" caption="Click hidden neurons to remove them and watch whole rows and columns disappear from both matrices. Then drag the slider to shrink every FFN of Llama 3 8B and see the parameters and the bandwidth-bound decode time (BF16, 3.35 TB/s) fall.">
        <NeuronRemoval />
      </Figure>
      <p>
        The price is accuracy: deleting whole neurons removes large weights along with small ones, so structured pruning without retraining damages a model more than unstructured pruning at the same parameter count.
        In practice it is almost always paired with a lot of retraining, usually by <strong>distillation</strong>: the small model practises by copying the answers of the original one (<em>Knowledge distillation</em>, two chapters on, shows how). That pairing works very well:
      </p>
      <ul>
        <li><strong>Minitron</strong> (NVIDIA, 2024) pruned the width, depth, attention heads and MLP of a trained 15B model to 8B and 4B, then retrained with distillation. Each smaller model needed up to 40× fewer training
          tokens than training from scratch and scored up to 16% higher on MMLU (a large multiple-choice knowledge exam) than same-size models trained from scratch.</li>
        <li><strong>Llama 3.2 1B and 3B</strong> (Meta, 2024) were made by structured pruning of Llama 3.1 8B in one shot, then recovering quality with distillation from the 8B and 70B models.</li>
      </ul>
      <DataTable
        head={["Granularity", "Accuracy at equal sparsity", "Speedup on ordinary hardware", "Needs"]}
        rows={[
          ["Unstructured", "Best", "Usually none; some memory-bound gain with custom kernels", "Sparse formats and kernels"],
          ["Structured (rows, heads, layers)", "Worst without retraining", "Direct: the matrices are smaller", "Nothing special"],
          ["Semi-structured (2:4)", "In between", "Up to 2× in matmuls on supporting GPUs", "Sparse tensor cores"],
        ]}
      />
      <Picture>
        <p>
          Picture the weight matrix as a grid of lights. Unstructured pruning switches off the dimmest bulbs wherever they are: the room barely darkens, but the wiring is unchanged and the electricity bill is the same.
          Structured pruning removes whole rows of fixtures: the room darkens more, but now there is genuinely less to power. The next chapter finds a pattern in between that the hardware can wire for.
        </p>
      </Picture>

      <Quiz
        q="You prune 50% of an FP16 LLM's weights with Wanda and save it as a normal PyTorch checkpoint. How does decode speed change on an H100?"
        choices={["About 2× faster: half the weights", "About 1.4× faster: fewer non-zero multiplies", "No change: the zeros are still stored, read and multiplied", "Slower: sparse kernels have overhead"]}
        answer={2}
        explain="A dense tensor stores zeros like any other number. The bytes read per token, and therefore decode time, are identical. You would need a sparse format plus a kernel that exploits it."
      />
      <Quiz
        q="Why does plain magnitude pruning hurt LLMs so much more than Wanda?"
        choices={["LLM weights are all the same size", "Some input channels are huge outliers, so small weights on those channels still produce large products", "Magnitude pruning removes more weights", "Wanda retrains the model"]}
        answer={1}
        explain="A weight's effect on the output is w × x. On outlier channels a small |w| still gives a large product. Wanda's score |w|·‖x‖ measures that product directly; magnitude alone cannot see it."
      />

      <Recap items={[
        <>Trained weights cluster near zero; pruning removes the least important ones. Removing half of them often costs little, removing 90% usually costs a lot.</>,
        <>Score by effect, not size: Wanda uses <Tex>{"|w| \\cdot \\lVert x \\rVert"}</Tex>, SparseGPT also repairs the survivors. Pruning is classically followed by fine-tuning to heal.</>,
        <>Large LLMs tolerate 50% one-shot unstructured pruning reasonably well; small ones and plain magnitude pruning much less.</>,
        <>Scattered zeros save nothing unless the format, kernel and hardware exploit them; CSR only breaks even at 50% in FP16.</>,
        <>Structured pruning yields a smaller dense model that is faster everywhere, at a larger accuracy cost, usually repaired by distillation (Minitron, Llama 3.2 1B/3B).</>,
      ]} />
      <p>Next: <em>2:4 structured sparsity</em>, the pattern of zeros that GPU tensor cores were built to skip.</p>
    </>
  );
}
