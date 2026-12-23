"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, palette, Code,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Stepper, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. Three patterns for 50% zeros on a 4×8 matrix.
 * ------------------------------------------------------------------------- */
const M = [
  [0.9, -0.1, 0.05, -0.7, 0.02, 0.6, -0.8, 0.1],
  [0.3, 0.8, -0.6, 0.2, -0.05, 0.04, 0.5, -0.9],
  [-0.4, 0.06, 0.7, 0.65, 0.3, -0.2, 0.1, 0.03],
  [0.08, -0.5, 0.02, 0.1, 0.9, 0.75, -0.6, 0.4],
];
const ME = M.flat().reduce((a, v) => a + v * v, 0);
type Pat = "dense" | "unstructured" | "24";

function maskFor(p: Pat): boolean[][] {
  if (p === "dense") return M.map((r) => r.map(() => true));
  if (p === "unstructured") {
    const all = M.flatMap((r, i) => r.map((v, j) => [Math.abs(v), i, j] as const)).sort((a, b) => b[0] - a[0]).slice(0, 16);
    const k = M.map((r) => r.map(() => false));
    all.forEach(([, i, j]) => { k[i][j] = true; });
    return k;
  }
  return M.map((r) => r.map((_, j) => {
    const g = Math.floor(j / 4) * 4;
    const grp = r.slice(g, g + 4).map((v, t) => [Math.abs(v), g + t] as const).sort((a, b) => b[0] - a[0]).slice(0, 2).map((x) => x[1]);
    return grp.includes(j);
  }));
}

function Patterns() {
  const [p, setP] = useState<Pat>("24");
  const k = maskFor(p);
  const energy = M.flatMap((r, i) => r.map((v, j) => (k[i][j] ? v * v : 0))).reduce((a, b) => a + b, 0) / ME;
  let ok = 0;
  const bad: boolean[][] = M.map((r, i) => [0, 1].map((g) => {
    const n = k[i].slice(g * 4, g * 4 + 4).filter(Boolean).length;
    if (n <= 2) ok++;
    return n > 2;
  }));
  const cw = 64, ch = 40, x0 = 40, y0 = 30;
  return (
    <div>
      <Choice value={p} onChange={setP} options={[{ value: "dense", label: "Dense" }, { value: "unstructured", label: "50% unstructured" }, { value: "24", label: "50% as 2:4" }]} />
      <Svg w={640} h={240} label="A 4 by 8 weight matrix split into groups of four; the chosen pattern zeroes half of the weights">
        {bad.map((row, i) => row.map((b, g) => (
          <motion.rect key={`g${i}${g}`} x={x0 + g * (4 * cw + 24) - 4} y={y0 + i * (ch + 6) - 3} width={4 * cw + 6} height={ch + 6} rx={8}
            fill="none" initial={false} animate={{ stroke: b ? palette.ochre : palette.line, strokeOpacity: b ? 1 : 0.5 }} strokeWidth={b ? 2.5 : 1} strokeDasharray={b ? undefined : "3 3"} />
        )))}
        {M.map((r, i) => r.map((v, j) => {
          const on = k[i][j];
          const x = x0 + j * cw + (j >= 4 ? 24 : 0);
          return (
            <g key={`${i}${j}`}>
              <motion.rect x={x} y={y0 + i * (ch + 6)} width={cw - 6} height={ch} rx={6} initial={false}
                animate={{ fill: on ? palette.blue : palette.sunken, fillOpacity: on ? 0.15 + Math.abs(v) * 0.7 : 1 }} stroke={palette.line} strokeWidth={0.6} />
              <Label x={x + (cw - 6) / 2} y={y0 + i * (ch + 6) + 25} size={13} tone={on ? "ink" : "muted"}>{on ? v.toFixed(2) : "0"}</Label>
            </g>
          );
        }))}
        <Label x={x0 + 2 * cw - 3} y={y0 - 12} size={11}>group of 4</Label>
        <Label x={x0 + 6 * cw + 21} y={y0 - 12} size={11}>group of 4</Label>
        <Label x={320} y={232} size={11} tone={ok === 8 ? "sage" : "ochre"} bold>
          {p === "dense" ? "no zeros: every group has 4 values" : ok === 8 ? "every group has at most 2 non-zeros: valid 2:4" : `${8 - ok} of 8 groups have more than 2 non-zeros (orange): not 2:4`}
        </Label>
      </Svg>
      <Stats items={[["Non-zeros", `${k.flat().filter(Boolean).length} / 32`], ["Weight energy kept (Σw²)", `${(energy * 100).toFixed(0)}%`], ["Groups fitting 2:4", `${ok} / 8`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Prune, compress, multiply: one row, by hand.
 * ------------------------------------------------------------------------- */
const RW = [0.9, -0.1, 0.05, -0.7, 0.02, 0.6, -0.8, 0.1];
const RX = [1, 2, 3, 0.5, 4, 1, 0.5, 2];
const KEPT = [0, 3, 5, 6];
const DENSE_DOT = RW.reduce((a, w, i) => a + w * RX[i], 0);
const SPARSE_DOT = KEPT.reduce((a, i) => a + RW[i] * RX[i], 0);

function Compress() {
  const steps = [
    { title: "A dense row of weights", text: "Eight FP16 weights, split into two groups of four consecutive values. Below them, the eight activations they will multiply." },
    { title: "Keep the 2 largest |w| in each group", text: "In group 1 keep 0.9 and −0.7; in group 2 keep 0.6 and −0.8. The others become zero. This happens once, offline." },
    { title: "Compress: values plus 2-bit indices", text: "Store only the 4 survivors and, for each, its position inside its group (0–3), which fits in 2 bits. Group 1 → slots 0 and 3; group 2 → slots 1 and 2." },
    { title: "Multiply: select, then compute", text: <>The indices pick which activations each stored weight meets: x₀, x₃, x₅, x₆. Four multiplies instead of eight: 0.9·1 − 0.7·0.5 + 0.6·1 − 0.8·0.5 = <b>{SPARSE_DOT.toFixed(2)}</b>. The dense row gave {DENSE_DOT.toFixed(2)}; that gap is the pruning error that fine-tuning later shrinks.</> },
  ];
  const slotX = (slot: number) => 110 + slot * 100 + (slot >= 2 ? 40 : 0);
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={280} label="2:4 sparsity on one row: prune, compress with indices, select activations">
        {RW.map((v, i) => {
          const isKept = KEPT.includes(i);
          const gx = 24 + i * 72 + (i >= 4 ? 24 : 0);
          const comp = s >= 2;
          const slot = KEPT.indexOf(i);
          const cx = comp && isKept ? slotX(slot) : gx;
          return (
            <motion.g key={i} initial={false} animate={{ opacity: comp && !isKept ? 0 : s >= 1 && !isKept ? 0.3 : 1 }}>
              <motion.rect initial={false} animate={{ x: cx }} y={40} width={62} height={40} rx={8} fill={palette.card}
                stroke={s >= 1 && isKept ? palette.sage : palette.line} strokeWidth={s >= 1 && isKept ? 2.5 : 1.5} />
              <motion.text initial={false} animate={{ x: cx + 31 }} y={65} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{s >= 1 && !isKept ? "0" : v}</motion.text>
            </motion.g>
          );
        })}
        {s < 2 && <>
          <Label x={24 + 1.5 * 72 + 31} y={28} size={11}>group 1</Label>
          <Label x={24 + 5.5 * 72 + 24 + 31} y={28} size={11}>group 2</Label>
          {RX.map((x, i) => {
            const gx = 24 + i * 72 + (i >= 4 ? 24 : 0);
            return (
              <g key={i}>
                <rect x={gx} y={180} width={62} height={34} rx={8} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} />
                <Label x={gx + 31} y={202} size={13} tone="ink">x{"₀₁₂₃₄₅₆₇"[i]}={x}</Label>
              </g>
            );
          })}
          <Label x={320} y={240} size={12}>{s === 0 ? "dense dot product: 8 multiplies" : "half the weights are now zero, but stored dense they still cost 8 multiplies"}</Label>
        </>}
        {s >= 2 && KEPT.map((k, slot) => (
          <g key={slot}>
            <rect x={slotX(slot) + 8} y={88} width={46} height={22} rx={5} fill={palette.plum} fillOpacity={0.25} stroke={palette.plum} />
            <Label x={slotX(slot) + 31} y={104} size={12} tone="ink">idx {k % 4}</Label>
          </g>
        ))}
        {s === 2 && <>
          <Label x={320} y={150} size={12}>FP16: 4 values × 16 bits + 4 indices × 2 bits = 72 bits</Label>
          <Label x={320} y={170} size={12}>dense: 8 × 16 = 128 bits → 56% of the size</Label>
        </>}
        {s === 3 && KEPT.map((k, slot) => (
          <g key={"x" + slot}>
            <line x1={slotX(slot) + 31} x2={slotX(slot) + 31} y1={112} y2={170} stroke={palette.muted} strokeDasharray="3 3" markerEnd="url(#arrow)" />
            <rect x={slotX(slot)} y={172} width={62} height={34} rx={8} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={2} />
            <Label x={slotX(slot) + 31} y={194} size={13} tone="ink" bold>x{"₀₁₂₃₄₅₆₇"[k]}={RX[k]}</Label>
          </g>
        ))}
        {s === 3 && <Label x={320} y={240} size={12}>x₁, x₂, x₄, x₇ are never fetched into the multipliers. Result = {SPARSE_DOT.toFixed(2)}</Label>}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Storage per group of four.
 * ------------------------------------------------------------------------- */
function Storage() {
  const [bits, setBits] = useState(16);
  const dense = 4 * bits, val = 2 * bits, meta = 4, sp = val + meta;
  const W = 640, H = 150, L = 130, S = 460 / 64;
  return (
    <div>
      <Choice label="Weight format" value={bits} onChange={setBits} options={[{ value: 16, label: "FP16 / BF16" }, { value: 8, label: "FP8 / INT8" }, { value: 4, label: "4-bit" }]} />
      <Svg w={W} h={H} label="Bits needed for one group of four weights, dense versus 2:4 compressed">
        <Label x={L - 10} y={42} anchor="end" size={12} tone="ink" bold>dense</Label>
        <motion.rect x={L} y={24} height={30} rx={5} fill={palette.blue} fillOpacity={0.55} initial={false} animate={{ width: dense * S }} />
        <motion.text y={44} fontSize={12} fill={palette.ink} initial={false} animate={{ x: L + dense * S + 8 }}>{dense} bits</motion.text>
        <Label x={L - 10} y={98} anchor="end" size={12} tone="ink" bold>2:4</Label>
        <motion.rect x={L} y={80} height={30} rx={5} fill={palette.blue} fillOpacity={0.55} initial={false} animate={{ width: val * S }} />
        <motion.rect y={80} height={30} rx={5} fill={palette.plum} fillOpacity={0.6} initial={false} animate={{ x: L + val * S + 1, width: meta * S }} />
        <motion.text y={100} fontSize={12} fill={palette.ink} initial={false} animate={{ x: L + sp * S + 10 }}>{val} value + {meta} index = {sp} bits</motion.text>
        <Label x={L} y={138} anchor="start" size={11}>blue = weight values · plum = metadata (2 bits per kept weight)</Label>
      </Svg>
      <Stats items={[["Compressed / dense", `${((sp / dense) * 100).toFixed(1)}%`], ["Bytes saved", `${(100 - (sp / dense) * 100).toFixed(1)}%`], ["Llama 3 8B linear weights", `${((6.98e9 * bits / 8) / 1e9).toFixed(1)} → ${((6.98e9 * bits / 8) * sp / dense / 1e9).toFixed(1)} GB`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Inside the sparse tensor core: a multiplexer in front of the multipliers.
 * ------------------------------------------------------------------------- */
function TensorCore() {
  const [mode, setMode] = useState<"dense" | "sparse">("sparse");
  const [cycle, setCycle] = useState(0);
  const sparse = mode === "sparse";
  const used = sparse ? KEPT : cycle === 0 ? [0, 1, 2, 3] : [4, 5, 6, 7];
  const ax = (i: number) => 40 + i * 72 + (i >= 4 ? 16 : 0);
  const mx = (m: number) => 110 + m * 120;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={mode} onChange={(v) => { setMode(v); setCycle(0); }} options={[{ value: "dense", label: "Dense weights" }, { value: "sparse", label: "2:4 weights" }]} />
        {!sparse && <button onClick={() => setCycle((cycle + 1) % 2)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Next cycle →</button>}
      </div>
      <Svg w={640} h={270} label="Eight activations feed four multipliers; with 2:4 weights a selector picks the right four in one cycle">
        <Label x={20} y={20} anchor="start" size={11}>activations along K (the reduction dimension)</Label>
        {RX.map((x, i) => (
          <motion.g key={i} initial={false} animate={{ opacity: used.includes(i) ? 1 : 0.3 }}>
            <rect x={ax(i)} y={30} width={56} height={32} rx={7} fill={palette.blue} fillOpacity={0.18} stroke={palette.blue} />
            <Label x={ax(i) + 28} y={51} size={12} tone="ink">x{"₀₁₂₃₄₅₆₇"[i]}</Label>
          </motion.g>
        ))}
        {sparse && <>
          <rect x={30} y={88} width={590} height={34} rx={8} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} />
          <Label x={325} y={110} size={12} tone="ink" bold>selector (mux), driven by the 2-bit indices: picks 2 of every 4</Label>
        </>}
        {used.map((i, m) => (
          <motion.line key={`${mode}-${cycle}-${m}`} x1={ax(i) + 28} y1={sparse ? 122 : 62} x2={mx(m) + 40} y2={160}
            stroke={palette.clay} strokeWidth={1.8} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: m * 0.08 }} />
        ))}
        {sparse && used.map((i) => <line key={"s" + i} x1={ax(i) + 28} y1={62} x2={ax(i) + 28} y2={88} stroke={palette.clay} strokeWidth={1.8} />)}
        {[0, 1, 2, 3].map((m) => {
          const w = sparse ? RW[KEPT[m]] : RW[used[m]];
          return <Box key={m} x={mx(m)} y={160} w={80} h={44} label={`× ${w}`} sub="multiplier" tone="clay" fill />;
        })}
        <Label x={320} y={232} size={12} tone="ink" bold>
          {sparse ? "1 cycle covers all 8 K positions (zeros skipped)" : `cycle ${cycle + 1} of 2: dense weights need 2 cycles for 8 K positions`}
        </Label>
        <Label x={320} y={254} size={11}>same 4 multipliers either way; the selector is the only extra hardware</Label>
      </Svg>
      <Stats items={[["Multipliers", "4"], ["Cycles for K = 8", sparse ? "1" : "2"], ["Useful work per cycle", sparse ? "8 K positions" : "4 K positions"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Roofline: where the speedup comes from, as batch grows.
 * ------------------------------------------------------------------------- */
function Speedup() {
  const [lb, setLb] = useState(0);
  const B = 2 ** lb;
  const K = 4096, Nn = 14336, P = 989e12, BW = 3.35e12;
  const flops = 2 * B * K * Nn;
  const act = B * (K + Nn) * 2;
  const wD = K * Nn * 2, wS = wD * 36 / 64;
  const tcD = flops / P, tmD = (wD + act) / BW;
  const tcS = flops / (2 * P), tmS = (wS + act) / BW;
  const tD = Math.max(tcD, tmD), tS = Math.max(tcS, tmS);
  const us = (t: number) => (t * 1e6).toFixed(t * 1e6 < 100 ? 1 : 0) + " µs";
  const L = 150, BWd = 440;
  const bar = (y: number, label: string, tc: number, tm: number, tone: Tone) => (
    <g>
      <Label x={L - 10} y={y + 13} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <motion.rect x={L} y={y} height={18} rx={4} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ width: Math.max(2, (tc / tD) * BWd) }} />
      <motion.rect x={L} y={y + 22} height={18} rx={4} fill={palette.ochre} fillOpacity={0.55} initial={false} animate={{ width: Math.max(2, (tm / tD) * BWd) }} />
      <Label x={L - 10} y={y + 35} anchor="end" size={11} tone={tone}>{us(Math.max(tc, tm))}</Label>
    </g>
  );
  return (
    <div>
      <Svg w={640} h={190} label="Compute and memory time of one FFN matmul, dense versus 2:4, on an H100">
        {bar(20, "Dense FP16", tcD, tmD, "muted")}
        {bar(90, "2:4 FP16", tcS, tmS, "muted")}
        <Label x={L} y={160} anchor="start" size={11} tone="clay">■ math time</Label>
        <Label x={L + 100} y={160} anchor="start" size={11} tone="ochre">■ memory time</Label>
        <Label x={L} y={180} anchor="start" size={11}>the longer bar of each pair sets the time (perfect kernels assumed)</Label>
      </Svg>
      <div className="mt-2"><Slider label="Batch (tokens)" value={lb} min={0} max={12} onChange={setLb} format={() => String(B)} /></div>
      <Stats items={[["Bound by", tmD > tcD ? "memory" : "compute"], ["Dense", us(tD)], ["2:4", us(tS)], ["Ideal speedup", `${(tD / tS).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Amdahl: the end-to-end speedup.
 * ------------------------------------------------------------------------- */
function Amdahl() {
  const [frac, setFrac] = useState(75);
  const [s, setS] = useState(1.6);
  const f = frac / 100;
  const total = 1 / ((1 - f) + f / s);
  const W = 640, L = 20, BWd = 600;
  return (
    <div>
      <Svg w={W} h={130} label="Time of one decode step before and after speeding up only the linear layers">
        <Label x={L} y={18} anchor="start" size={12} tone="ink" bold>dense step</Label>
        <rect x={L} y={26} width={BWd * f} height={26} rx={4} fill={palette.clay} fillOpacity={0.55} />
        <rect x={L + BWd * f} y={26} width={BWd * (1 - f)} height={26} rx={4} fill={palette.muted} fillOpacity={0.35} />
        <Label x={L} y={78} anchor="start" size={12} tone="ink" bold>2:4 step</Label>
        <motion.rect x={L} y={86} height={26} rx={4} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ width: (BWd * f) / s }} />
        <motion.rect y={86} height={26} rx={4} fill={palette.muted} fillOpacity={0.35} initial={false} animate={{ x: L + (BWd * f) / s, width: BWd * (1 - f) }} />
        <Label x={L + 6} y={44} anchor="start" size={11} tone="ink">linear layers</Label>
        <Label x={W - 24} y={44} anchor="end" size={11} tone="ink">attention, norms, KV…</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Share of time in linear layers" value={frac} min={30} max={95} onChange={setFrac} format={(v) => `${v}%`} />
        <Slider label="Matmul speedup from 2:4" value={s} min={1} max={2} step={0.05} onChange={setS} format={(v) => `${v.toFixed(2)}×`} />
      </div>
      <Stats items={[["End-to-end speedup", `${total.toFixed(2)}×`], ["Time saved", `${((1 - 1 / total) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. What the pattern costs: perplexity vs model size (Wanda paper, Table 3).
 * ------------------------------------------------------------------------- */
const SIZES = ["7B", "13B", "30B", "65B"];
const ACC = {
  wanda: { dense: [5.68, 5.09, 4.77, 3.56], u50: [7.26, 6.15, 5.24, 4.57], n48: [8.57, 7.4, 5.97, 5.3], n24: [11.53, 9.58, 6.9, 6.25] },
  sgpt: { dense: [5.68, 5.09, 4.77, 3.56], u50: [7.22, 6.21, 5.31, 4.57], n48: [8.61, 7.4, 6.17, 5.38], n24: [11.0, 9.11, 7.16, 6.28] },
};
function AccuracyCost() {
  const [m, setM] = useState<"wanda" | "sgpt">("wanda");
  const d = ACC[m];
  const W = 640, H = 280, L = 56, R = 150, T = 20, B = 44;
  const X = (i: number) => L + (i / 3) * (W - L - R);
  const Y = (v: number) => +(T + (1 - (v - 3) / 9.5) * (H - T - B)).toFixed(1);
  const series: [keyof typeof d, string, Tone][] = [["dense", "dense", "sage"], ["u50", "50% unstructured", "blue"], ["n48", "4:8", "plum"], ["n24", "2:4", "clay"]];
  // spread the end labels so they never overlap (bottom to top: dense, u50, n48, n24)
  const labelY: Record<string, number> = {};
  let prev = Infinity;
  series.forEach(([k]) => { const y = Math.min(Y(d[k][3]) + 4, prev - 15); labelY[k] = +y.toFixed(1); prev = y; });
  return (
    <div>
      <Choice label="One-shot method" value={m} onChange={setM} options={[{ value: "wanda", label: "Wanda" }, { value: "sgpt", label: "SparseGPT" }]} />
      <Svg w={W} h={H} label="WikiText perplexity versus LLaMA model size for dense, unstructured, 4:8 and 2:4 sparsity">
        {[4, 6, 8, 10, 12].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
        {SIZES.map((s, i) => <Label key={s} x={X(i)} y={H - B + 18} size={11}>LLaMA-{s}</Label>)}
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>perplexity (lower is better)</text>
        {series.map(([k, name, tone]) => (
          <g key={k}>
            <motion.path initial={false} animate={{ d: d[k].map((v, i) => `${i ? "L" : "M"} ${X(i).toFixed(1)} ${Y(v)}`).join(" ") }} fill="none" stroke={palette[tone]} strokeWidth={2.5} />
            {d[k].map((v, i) => <motion.circle key={i} cx={X(i)} r={4} fill={palette[tone]} initial={false} animate={{ cy: Y(v) }} />)}
            <motion.text x={W - R + 10} fontSize={11} fontWeight={600} fill={palette[tone]} initial={false} animate={{ y: labelY[k] }}>{name} ({d[k][3]})</motion.text>
          </g>
        ))}
        <Label x={X(0) + 6} y={Y(d.n24[0]) - 10} anchor="start" size={11} tone="clay">{d.n24[0]}</Label>
      </Svg>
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
        <em>Pruning: removing weights</em> left us with a dilemma. Zeros scattered anywhere keep the most accuracy but give the hardware nothing regular to exploit.
        Deleting whole rows gives a smaller dense matrix that runs fast everywhere, but costs much more accuracy. In 2020 NVIDIA&apos;s Ampere GPUs added a pattern designed to sit in between:
        <strong> 2:4 sparsity</strong>, in which <em>every group of four consecutive weights contains at most two non-zeros</em>.
      </p>
      <p>
        This chapter shows how that rule turns into a compressed format, how a tensor core skips the zeros with one small extra circuit, where the advertised &quot;2×&quot; actually comes from,
        and what the pattern costs a real LLM in accuracy.
      </p>

      <h2>The rule: two out of every four</h2>
      <p>
        2:4 is exactly 50% sparsity, the same number of zeros as removing half the weights wherever you like. The difference is a guarantee about <em>where</em> the zeros fall: no group of four may hold more than two values.
        Unstructured pruning is free to leave three or four large weights in one group and none in the next. 2:4 forbids that, so it sometimes has to drop a large weight.
      </p>
      <Figure title="Two of every four must go" caption="Same matrix, three patterns. Switch to '50% unstructured' and see which groups break the rule (orange). Then compare weight energy kept: 2:4 loses a little more than unstructured, but far less than deleting whole rows would.">
        <Patterns />
      </Figure>
      <Analogy title="Seats in a row of four">
        <p>
          Picture a cinema where every row of four seats may seat at most two people. An usher does not need a seating chart for the whole hall: for each row of four, two small seat numbers
          (0–3) say exactly where everyone is. That is the metadata. The rule costs a little flexibility (a family of three cannot sit together) in exchange for a seating chart that is tiny and has the same size for every row.
        </p>
      </Analogy>

      <h2>Compress, then multiply: one row by hand</h2>
      <p>
        Because every group keeps exactly two values, the compressed layout has a fixed size: two values per group, plus a 2-bit index for each saying which of the four slots it came from.
        No pointers, no variable-length rows, nothing that depends on the data. That predictability is what makes it buildable in silicon.
      </p>

      <Picture3D scene="pairs" title="Two stay, two go, and the rest move up" caption="Compare the left board with the right one. The red bars are the same." />
      <Figure title="Keep the survivors and their addresses" caption="Step through one row of eight weights. Watch the survivors slide into a compact array with their 2-bit indices, then see the indices pick out which activations get multiplied.">
        <Compress />
      </Figure>

      <h2>How many bytes it saves</h2>
      <p>
        Count it for one group of four. Dense FP16 is <Tex>{"4 \\times 16 = 64"}</Tex> bits. Compressed it is two values and two indices: <Tex>{"2 \\times 16 + 2 \\times 2 = 36"}</Tex> bits, 56% of the size.
        With smaller numbers the fixed 4 bits of metadata weigh more, so the saving shrinks.
      </p>
      <Figure title="The addresses eat some of the saving" caption="Pick a weight format. Notice the plum metadata stays at 4 bits per group, so 2:4 saves 44% of bytes in FP16 but only 37.5% in 8-bit. The last tile applies it to the ≈ 7B parameters in Llama 3 8B's linear layers.">
        <Storage />
      </Figure>

      <h2>Inside the sparse tensor core</h2>
      <p>
        Recall from <em>Tensor cores and mixed precision</em> that a tensor core multiplies small tiles: each instruction reduces along a fixed number of K positions (the dimension that gets summed).
        A sparse tensor core keeps the same multipliers and adds a <strong>selector</strong> (a multiplexer, a switch that routes one of several inputs to its output) in front of them. The 2-bit indices drive the switches, so each stored weight meets exactly the right activation.
        Since half the weights are gone, the same multipliers now cover twice as many K positions per instruction. In PTX this is the <code>mma.sp</code> instruction: its sparse FP16 shape has K = 32 where the dense one has K = 16.
      </p>
      <Figure title="Half the inputs, half the cycles" caption="Four multipliers, eight activations. In dense mode click 'Next cycle': it takes two cycles to cover K = 8. Switch to 2:4 and the selector routes the four needed activations in one cycle.">
        <TensorCore />
      </Figure>
      <p>That is where every datasheet&apos;s &quot;with sparsity&quot; number comes from: exactly twice the dense number.</p>
      <DataTable
        head={["GPU", "FP16/BF16 dense", "FP16/BF16 with 2:4", "INT8 dense → sparse"]}
        rows={[
          ["A100 SXM", "312 TFLOP/s", "624 TFLOP/s", "624 → 1,248 TOPS"],
          ["H100 SXM", "≈ 989 TFLOP/s", "≈ 1,979 TFLOP/s", "≈ 1,979 → 3,958 TOPS"],
        ]}
      />
      <Callout kind="warn" title="Read datasheets carefully">
        Vendors (NVIDIA for Ampere, Hopper and Blackwell, AMD for MI300X) often print the sparse number in the headline. It only applies to matmuls whose weights already follow 2:4.
        For everything else, halve it. This course always quotes dense peaks.
      </Callout>

      <h2>Where the speedup really comes from</h2>
      <p>
        A 2× faster tensor core only helps if math is the bottleneck. Recall the roofline: time is the longer of math time and memory time. In decode at small batch, a matmul is memory-bound,
        so the doubled math does nothing; what helps is that the compressed weights are 44% smaller in FP16, so there are fewer bytes to read. At large batch the matmul becomes compute-bound
        and the 2× math finally matters.
      </p>
      <Figure title="In decode, only the bytes shrink" caption="One FFN up-projection of Llama 3 8B (4096 × 14336, FP16) on an H100, assuming perfect kernels. Drag the batch from 1 to 4096 tokens. Notice the ideal speedup is about 1.78× when memory-bound (64 ÷ 36 bytes) and 2× once compute-bound.">
        <Speedup />
      </Figure>
      <p>
        Real kernels land below this ideal. The Wanda authors measured 2:4 FP16 matmuls of LLaMA-65B&apos;s layers at batch 1 on an A6000 GPU: 1.54× to 1.63× faster than dense.
        But a whole model is more than its linear layers. Attention over the KV cache, normalisations, activations and sampling are untouched, and they cap the end-to-end gain (Amdahl&apos;s law, from <em>Doing many things at once</em>).
      </p>
      <Figure title="The untouched part limits the gain" caption="Speed up only the linear layers. Move the share of time they take and their speedup, and watch the end-to-end gain. With 75% of time in matmuls running 1.6× faster, the whole step is only about 1.4× faster.">
        <Amdahl />
      </Figure>
      <p>
        Measured end-to-end results agree: Wanda reports LLaMA-7B running 1.24× faster with 2:4 weights. Red Hat&apos;s 2:4 Sparse Llama 3.1 8B, combined with FP8 weights, ran single requests about 1.7× faster than the dense BF16 model on an H100,
        with most of that coming from FP8 rather than from sparsity.
      </p>
      <Picture>
        <p>
          Picture the weight matrix as a stack of egg cartons with four cups per row, where every row holds exactly two eggs. The shipping crate (memory) gets lighter because the empty cups are not shipped,
          and the cook (tensor core) cracks only the eggs that exist, reading a two-bit label on each to know which cup it came from. Lighter crates help when shipping is slow (decode); faster cracking helps only when the cook is the bottleneck (prefill, big batches).
        </p>
      </Picture>

      <h2>What it costs in accuracy</h2>
      <p>
        Forcing exactly 50% sparsity in a rigid pattern is a big ask. NVIDIA&apos;s recipe for vision and BERT-sized models is: train dense, prune each group of four to its two largest weights,
        then retrain with the mask fixed. With that, ResNet-50 kept its ImageNet accuracy (76.1% dense vs 76.2% sparse) and BERT-Large kept its score on SQuAD, a question-answering test (91.9 vs 91.9).
      </p>
      <Code title="Making a 2:4 layer in PyTorch (simplified)">{`
# groups of 4 along the input dimension
w = W.reshape(-1, 4)
# keep the 2 largest |w| in each group
keep = w.abs().topk(2, dim=1).indices
mask = torch.zeros_like(w, dtype=torch.bool).scatter_(1, keep, True)
W24 = (w * mask).reshape(W.shape)          # now valid 2:4

# fine-tune with the mask held fixed, then compress
# into the layout the sparse tensor cores read:
from torch.sparse import to_sparse_semi_structured
layer.weight = torch.nn.Parameter(
    to_sparse_semi_structured(W24.half().cuda()))
`}</Code>
      <p>
        LLMs are harder, because retraining them is expensive. One-shot methods from the previous chapter can target 2:4 directly, by choosing the two survivors within each group instead of anywhere in the row:
      </p>
      <Figure title="More order, more damage" caption="WikiText perplexity of LLaMA models after one-shot pruning, no retraining (Wanda paper, Table 3). Notice the order: the more rigid the pattern, the higher the perplexity, and the gap shrinks as models grow. Switch the method; the picture barely changes.">
        <AccuracyCost />
      </Figure>
      <p>
        At 7B, one-shot 2:4 doubles the perplexity (5.68 → 11.5), which is too much to deploy. At 65B the damage is far smaller, and a looser <strong>4:8</strong> pattern (four non-zeros in every eight) would help,
        though current tensor cores only accelerate 2:4. The practical fix is to retrain after pruning: Sparse Llama 3.1 8B 2:4 was pruned with SparseGPT and then retrained on 13 billion tokens with
        distillation from the dense model (it learned to copy the dense model&apos;s outputs, as the next chapter explains), recovering about 98% of the dense model&apos;s average score on the Open LLM Leaderboard tasks.
      </p>
      <Callout kind="warn">
        2:4 applies to <em>weights</em> in matmuls, in a fixed pattern and a specific compressed layout. Activations and the KV cache change every token and are not covered. Before investing in a 2:4 model,
        check that your serving stack ships sparse kernels for your GPU and number format.
      </Callout>
      <Callout>
        2:4 sparsity works because the pattern is fixed: constant-size metadata and a small selector in front of the multipliers. The headline 2× is a compute number; in memory-bound decode
        the real gain comes from reading 44% fewer weight bytes, and the end-to-end gain is smaller still.
      </Callout>

      <Quiz
        q="A group of four weights is [0.5, 0.4, 0.3, 0.01]. Which 2:4 compression keeps the most weight energy?"
        choices={["Keep 0.5 and 0.01", "Keep 0.5 and 0.4, indices 0 and 1", "Keep 0.5, 0.4 and 0.3", "Keep 0.4 and 0.3"]}
        answer={1}
        explain="Exactly two survivors per group; the two largest are 0.5 and 0.4, at slots 0 and 1. Keeping three would break the rule. Note that 0.3, a fairly large weight, is lost: that is the price of the rigid pattern."
      />
      <Quiz
        q="You serve an FP16 2:4 model at batch 1 on an H100. Which saving mostly sets the matmul speedup?"
        choices={["The 2× faster sparse tensor cores", "Reading about 44% fewer weight bytes", "Fewer kernel launches", "A smaller KV cache"]}
        answer={1}
        explain="At batch 1 the matmul is memory-bound, so faster math is idle. Time is set by bytes read: 36 bits instead of 64 per group of four, an ideal 1.78× on the matmul. The KV cache is not affected by weight sparsity at all."
      />

      <Recap items={[
        <>2:4 sparsity: in every group of four consecutive weights, at most two are non-zero. That is 50% sparsity with a fixed, hardware-friendly pattern.</>,
        <>The compressed form stores two values and two 2-bit indices per group: 36 bits instead of 64 in FP16 (56%).</>,
        <>A sparse tensor core adds a selector driven by the indices, covering twice the K per instruction: that is the datasheet&apos;s 2× &quot;with sparsity&quot;.</>,
        <>Memory-bound decode gains from fewer bytes (ideal ≈ 1.78× in FP16); compute-bound prefill from faster math (ideal 2×). Measured end-to-end gains are about 1.2–1.4×.</>,
        <>One-shot 2:4 hurts small LLMs badly; retraining (often with distillation) is what makes it deployable.</>,
      ]} />
      <p>Next: <em>Knowledge distillation</em>, where instead of removing parts of a big model we teach a small one to imitate it.</p>
    </>
  );
}
