"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, Code, DataTable, MatrixGrid, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Small linear-algebra helpers (4×4 only, for the GPTQ demo).
 * ------------------------------------------------------------------------- */
function inv(M: number[][]): number[][] {
  const n = M.length;
  const A = M.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const d = A[c][c];
    for (let j = 0; j < 2 * n; j++) A[c][j] /= d;
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = A[r][c];
      for (let j = 0; j < 2 * n; j++) A[r][j] -= f * A[c][j];
    }
  }
  return A.map((r) => r.slice(n));
}

/* ----------------------------------------------------------------------------
 * 1. The PTQ pipeline: calibrate and quantize one layer at a time.
 * ------------------------------------------------------------------------- */
function Pipeline() {
  const steps = [
    { title: "Collect a little calibration data", text: <>A few hundred ordinary text samples, for example 128 sequences of 2,048 tokens. No labels, no training: they only need to make the layers produce realistic activations.</> },
    { title: "Run them up to layer 1 and record its inputs", text: <>The recorded inputs <Tex>{"X_1"}</Tex> say which input channels are large and which move together. That is everything the method will know about the data.</> },
    { title: "Quantize layer 1, using X₁", text: <>Choose the rounded weights <Tex>{"\\hat W_1"}</Tex> so that <Tex>{"\\hat W_1 X_1"}</Tex> stays close to <Tex>{"W_1 X_1"}</Tex>. This is a small optimisation for one layer, with no gradients through the rest of the model.</> },
    { title: "Feed the quantized layer's output forward", text: <>The calibration data now passes through the <em>quantized</em> layer 1, so layer 2 is calibrated on the slightly wrong inputs it will really receive, and can partly correct for them.</> },
    { title: "Repeat, one layer at a time", text: <>Only one layer and its recorded inputs need to sit on the GPU at once. That is why GPTQ could quantize 175-billion-parameter models on a single GPU in about four hours.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const L = [0, 1, 2, 3];
      const x = (i: number) => 150 + i * 120;
      const quantized = (i: number) => (i === 0 && s >= 2) || (i === 1 && s >= 4);
      const working = (i: number) => (i === 0 && (s === 1 || s === 2)) || (i === 1 && s === 3);
      const active = (i: number) => s === 0 || s === 4 || i <= (s === 3 ? 1 : 0);
      const state = (i: number): Tone => (quantized(i) ? "sage" : working(i) ? "clay" : "line");
      return (
        <Svg w={640} h={170} label="Calibration data flowing through a stack of layers that are quantized one at a time">
          <Box x={10} y={55} w={100} h={50} label="calibration" sub="128 × 2,048 tok" tone="blue" fill active />
          {L.map((i) => (
            <g key={i}>
              <Box x={x(i)} y={55} w={90} h={50} label={`layer ${i + 1}`} sub={quantized(i) ? "quantized" : "BF16"} tone={state(i)} fill={state(i) !== "line"}
                active={active(i)} />
              {i < 3 && <Arrow x1={x(i) + 92} y1={80} x2={x(i + 1) - 4} y2={80} active={(s >= 3 && i === 0) || s >= 4} />}
            </g>
          ))}
          <Arrow x1={112} y1={80} x2={x(0) - 4} y2={80} active={s >= 1} />
          <motion.g initial={false} animate={{ opacity: s >= 1 && s < 4 ? 1 : 0 }}>
            <Label x={x(s >= 3 ? 1 : 0) + 45} y={40} size={12} tone="ochre" bold>{s >= 3 ? "record X₂" : "record X₁"}</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }}>
            <Label x={x(0) + 45} y={128} size={11} tone="sage" bold>min ‖WX − ŴX‖²</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 4 ? 1 : 0 }}>
            <Label x={x(2) + 105} y={128} size={11}>… and so on to the last layer</Label>
          </motion.g>
          <Label x={320} y={160} size={11}>{s === 0 ? "a trained BF16 model" : s >= 4 ? "memory needed: one layer plus its recorded inputs" : ""}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. GPTQ on one row of four weights, with real arithmetic.
 * ------------------------------------------------------------------------- */
const GX = [
  [1.0, 0.9, 0.2, -0.3], [0.8, 1.0, -0.4, 0.1], [-0.6, -0.5, 0.9, 0.8],
  [0.3, 0.2, -1.0, -0.9], [-1.0, -0.8, 0.5, 0.6], [0.5, 0.6, 0.7, 0.5],
];
const GW = [-0.28, -0.77, 0.3, 0.77];
const STEP = 0.5;
const qz = (v: number) => Math.round(v / STEP) * STEP;
const outErr = (wq: number[]) => GX.reduce((a, x) => a + x.reduce((t, xi, j) => t + xi * (GW[j] - wq[j]), 0) ** 2, 0);

const GPTQ_TRACE = (() => {
  const H = [0, 1, 2, 3].map((i) => [0, 1, 2, 3].map((j) => GX.reduce((a, x) => a + x[i] * x[j], 0)));
  let Hi = inv(H);
  const W = [...GW];
  const Q: number[] = [];
  const snaps: { W: number[]; Q: number[]; push: number[] }[] = [{ W: [...W], Q: [], push: [0, 0, 0, 0] }];
  for (let i = 0; i < 4; i++) {
    Q[i] = qz(W[i]);
    const err = (W[i] - Q[i]) / Hi[i][i];
    const push = [0, 0, 0, 0];
    for (let j = i + 1; j < 4; j++) { push[j] = -err * Hi[i][j]; W[j] += push[j]; }
    const col = Hi.map((r) => r[i]), row = [...Hi[i]], d = Hi[i][i];
    Hi = Hi.map((r, a) => r.map((v, b) => v - (col[a] * row[b]) / d));
    snaps.push({ W: [...W], Q: [...Q], push });
  }
  const corr = H.map((r, i) => r.map((v, j) => v / Math.sqrt(H[i][i] * H[j][j])));
  return { snaps, corr };
})();

function GptqDemo() {
  const rtn = GW.map(qz);
  const steps = [
    { title: "Four weights, a grid with steps of 0.5", text: <>One row of a layer: w = (−0.28, −0.77, 0.30, 0.77), to be rounded to multiples of 0.5. Plain rounding gives (−0.5, −1, 0.5, 1). Measured on six calibration inputs, the layer&apos;s output is then off by a total squared error of 1.48.</> },
    { title: "Round the first weight", text: <>−0.28 becomes −0.5: this weight is now 0.22 too negative. On its own that would shift the output whenever input 1 is large.</> },
    { title: "Push the error into the weights not yet rounded", text: <>Inputs 1 and 2 rise and fall together (correlation 0.98 in the small matrix). So making w₂ less negative cancels most of the damage: w₂ moves from −0.77 to −0.56. w₃ and w₄ get small corrections too. The sizes come from the inverse of <Tex>{"H = XX^\\top"}</Tex>.</> },
    { title: "Round the second weight, push again", text: <>−0.56 rounds to −0.5, not to −1 as plain rounding chose. Its small error is pushed into w₃ and w₄.</> },
    { title: "Round the third, push into the last", text: <>0.34 rounds to 0.5. Inputs 3 and 4 also move together, so w₄ absorbs that error and drops from 0.71 to 0.55.</> },
    { title: "Round the last weight: done", text: <>Result (−0.5, −0.5, 0.5, 0.5). The weights are <em>further</em> from the originals than plain rounding (mean squared weight error 0.059 vs 0.049), yet the layer&apos;s output error falls from 1.48 to 0.03, about 50× smaller. The errors cancel inside the dot products.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const nq = s === 0 ? 0 : s === 1 ? 1 : s === 5 ? 4 : s - 1;
      const qNow = s === 1 ? [qz(GW[0])] : GPTQ_TRACE.snaps[Math.min(4, nq)].Q.slice(0, nq);
      const vals = s <= 1 ? GW : GPTQ_TRACE.snaps[Math.min(4, s - 1)].W;
      const push = s >= 2 && s <= 4 ? GPTQ_TRACE.snaps[s - 1].push : [0, 0, 0, 0];
      const err = outErr([...qNow, ...vals.slice(qNow.length)]);
      const bx = (j: number) => 20 + j * 112;
      return (
        <div>
          <Svg w={640} h={210} label="Four weights being rounded one at a time, with errors pushed into the remaining weights, and the input correlation matrix">
            {GW.map((w0, j) => {
              const done = j < qNow.length;
              const tone: Tone = done ? "sage" : push[j] !== 0 ? "blue" : "line";
              return (
                <g key={j}>
                  <motion.rect x={bx(j)} y={40} width={100} height={62} rx={10} fill={palette.card} initial={false}
                    animate={{ stroke: palette[tone], strokeWidth: tone === "line" ? 1.5 : 2.5 }} />
                  <Label x={bx(j) + 50} y={30} size={11} tone="muted">{`w${j + 1} (was ${w0.toFixed(2)})`}</Label>
                  <Label x={bx(j) + 50} y={68} size={16} tone="ink" bold>{done ? qNow[j].toFixed(1) : vals[j].toFixed(2)}</Label>
                  <Label x={bx(j) + 50} y={90} size={11} tone={done ? "sage" : "muted"}>{done ? "rounded" : "full precision"}</Label>
                  {push[j] !== 0 && (
                    <g>
                      <Label x={bx(j) + 50} y={124} size={12} tone="blue" bold>{`${push[j] > 0 ? "+" : "−"}${Math.abs(push[j]).toFixed(2)}`}</Label>
                    </g>
                  )}
                  <Label x={bx(j) + 50} y={150} size={11} tone="muted">{`plain rounding: ${rtn[j].toFixed(1)}`}</Label>
                </g>
              );
            })}
            {s >= 2 && s <= 4 && (
              <path d={`M ${bx(s - 2) + 50} 108 C ${bx(s - 2) + 50} 135, ${bx(s - 1) + 20} 135, ${bx(s - 1) + 30} 118`} fill="none" stroke={palette.blue} strokeWidth={1.5} markerEnd="url(#arrow)" />
            )}
            <Label x={575} y={30} size={11} tone="plum" bold>input correlation</Label>
            <MatrixGrid x={520} y={44} rows={4} cols={4} cell={28} values={(r, c) => (r === c ? "1" : GPTQ_TRACE.corr[r][c].toFixed(2).replace("0.", "."))}
              hl={(r, c) => (r !== c && Math.abs(GPTQ_TRACE.corr[r][c]) > 0.8 ? "plum" : undefined)} />
            <Label x={575} y={172} size={11}>inputs 1–4</Label>
            <Label x={20} y={190} anchor="start" size={12} tone="clay" bold>{`output error right now: ${err.toFixed(2)}`}</Label>
            <Label x={630} y={190} anchor="end" size={12} tone="ochre" bold>{`plain rounding: ${outErr(rtn).toFixed(2)}`}</Label>
          </Svg>
        </div>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. AWQ: scale up the salient channel before rounding.
 * ------------------------------------------------------------------------- */
const AW = [0.82, -0.31, 0.07, -1.47, 0.45, -0.12, 0.29, -0.66];
const AX = [8, 1, 1, 1, 1, 1, 1, 1]; // channel 1 sees activations 8× larger

function AwqDemo() {
  const [s, setS] = useState(1);
  const delta = (k: number) => Math.max(Math.abs(AW[0]) * k, 1.47) / 7;
  const E = (k: number) => (delta(k) ** 2 / 12) * (AX[0] ** 2 / k ** 2 + AX.slice(1).reduce((a, x) => a + x * x, 0));
  const keep = (delta(1) ** 2 / 12) * AX.slice(1).reduce((a, x) => a + x * x, 0);
  const e1 = E(1);
  const ks = Array.from({ length: 61 }, (_, i) => 1 + i * 0.05);
  const best = ks.reduce((b, k) => (E(k) < E(b) ? k : b), 1);
  const PX = (k: number) => +(360 + ((k - 1) / 3) * 250).toFixed(1);
  const PY = (e: number) => +(170 - (e / e1) * 130).toFixed(1);
  const path = ks.map((k, i) => `${i ? "L" : "M"} ${PX(k)} ${PY(E(k))}`).join(" ");
  const d = delta(s);
  const XL = (v: number) => +(30 + ((v + 3.6) / 7.2) * 290).toFixed(1);
  const scaled = AW.map((w, j) => (j === 0 ? w * s : w));
  return (
    <div>
      <Slider label="Scale s on channel 1" value={s} min={1} max={4} step={0.05} onChange={setS} format={(v) => `${v.toFixed(2)}×`} />
      <Svg w={640} h={210} label="Left: the weight group with the salient weight scaled up and the INT4 grid. Right: expected output error as a function of the scale">
        <Label x={175} y={22} size={12} tone="ink" bold>weight group of 8 (INT4 grid)</Label>
        <line x1={30} x2={320} y1={90} y2={90} stroke={palette.line} />
        {Array.from({ length: 15 }, (_, k) => k - 7).map((k) => (
          <motion.line key={k} y1={80} y2={100} stroke={palette.muted} strokeOpacity={0.6} initial={false} animate={{ x1: XL(k * d), x2: XL(k * d) }} />
        ))}
        {scaled.map((w, j) => (
          <motion.circle key={j} cy={90} r={j === 0 ? 7 : 4.5} fill={j === 0 ? palette.clay : palette.blue} fillOpacity={0.85} initial={false} animate={{ cx: XL(w) }} />
        ))}
        <Label x={175} y={124} size={11}>{`grid step Δ = ${d.toFixed(3)}${s * 0.82 > 1.47 ? " (channel 1 now sets the range)" : ""}`}</Label>
        <Label x={175} y={144} size={11} tone="clay" bold>{`channel 1: ${(0.82 * s).toFixed(2)} stored, ÷ ${s.toFixed(2)} on the way back`}</Label>
        <Label x={175} y={164} size={11}>its error is divided by s; its activation is 8× larger</Label>
        {[-3, 0, 3].map((v) => <Label key={v} x={XL(v)} y={112} size={11}>{v}</Label>)}
        <line x1={360} x2={610} y1={170} y2={170} stroke={palette.line} />
        <line x1={360} x2={360} y1={36} y2={170} stroke={palette.line} />
        <path d={path} fill="none" stroke={palette.clay} strokeWidth={2} />
        <line x1={360} x2={610} y1={PY(keep)} y2={PY(keep)} stroke={palette.sage} strokeDasharray="5 4" />
        <Label x={606} y={PY(keep) - 6} anchor="end" size={11} tone="sage">keep channel 1 in FP16</Label>
        <motion.circle r={6} fill={palette.clay} initial={false} animate={{ cx: PX(s), cy: PY(E(s)) }} />
        {[1, 2, 3, 4].map((k) => <Label key={k} x={PX(k)} y={188} size={11}>{`${k}×`}</Label>)}
        <Label x={485} y={30} size={12} tone="ink" bold>expected output error</Label>
        <Label x={485} y={205} size={11}>scale s</Label>
      </Svg>
      <Stats items={[["Output error vs s = 1", `${((E(s) / e1) * 100).toFixed(0)}%`], ["Best s in this example", `${best.toFixed(2)}×`], ["Extra bits or kernels", "none"]]} />
      <p className="mt-2 text-center text-xs text-muted">Expected error assumes rounding errors uniform within ±Δ/2. Weights are the eight from <em>Quantization basics</em>; activation sizes are illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. SmoothQuant: migrate the outlier from activations into weights.
 * ------------------------------------------------------------------------- */
const XMAX = [1.2, 0.8, 1.0, 45, 1.5, 0.9, 1.1, 0.7];
const WMAX = [0.6, 0.5, 0.7, 0.4, 0.6, 0.5, 0.8, 0.5];

function SmoothDemo() {
  const [alpha, setAlpha] = useState(0);
  const on = alpha > 0;
  const s = XMAX.map((x, j) => (on ? x ** alpha / WMAX[j] ** (1 - alpha) : 1));
  const xs = XMAX.map((x, j) => x / s[j]);
  const ws = WMAX.map((w, j) => w * s[j]);
  const median = (a: number[]) => { const b = [...a].sort((p, q) => p - q); return (b[3] + b[4]) / 2; };
  const levels = (a: number[]) => Math.max(1, Math.round((127 * median(a)) / Math.max(...a)));
  const panel = (data: number[], x0: number, title: string, tone: Tone) => {
    const m = Math.max(...data);
    return (
      <g>
        <Label x={x0 + 140} y={20} size={12} tone="ink" bold>{title}</Label>
        {data.map((d, j) => (
          <g key={j}>
            <motion.rect x={x0 + j * 34 + 4} width={26} rx={3} fill={palette[tone]} fillOpacity={j === 3 ? 0.85 : 0.55} initial={false}
              animate={{ y: +(190 - (d / m) * 150).toFixed(1), height: +((d / m) * 150).toFixed(1) }} />
            <Label x={x0 + j * 34 + 17} y={206} size={11}>{j + 1}</Label>
          </g>
        ))}
      </g>
    );
  };
  return (
    <div>
      <Slider label="Migration strength α" value={alpha} min={0} max={1} step={0.05} onChange={setAlpha} format={(v) => (v === 0 ? "off" : v.toFixed(2))} />
      <Svg w={640} h={230} label="Per-channel maximum of activations and weights, each scaled to its own tallest bar, before and after SmoothQuant">
        {panel(xs, 20, "activations: max per channel", "clay")}
        {panel(ws, 340, "weights: max per input channel", "blue")}
        <Label x={160} y={224} size={11}>input channel</Label><Label x={480} y={224} size={11}>input channel</Label>
      </Svg>
      <Stats items={[
        ["Activation spread (max ÷ min)", `${(Math.max(...xs) / Math.min(...xs)).toFixed(1)}×`],
        ["INT8 levels for a typical activation", `≈ ${levels(xs)}`],
        ["Weight spread (max ÷ min)", `${(Math.max(...ws) / Math.min(...ws)).toFixed(1)}×`],
        ["INT8 levels for a typical weight", `≈ ${levels(ws)}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Rotations: a Hadamard transform spreads one outlier over all channels.
 * ------------------------------------------------------------------------- */
const RX = [0.4, -0.7, 0.2, 0.9, -0.3, 10, -0.6, 0.1, 0.5, -0.4, 0.8, -0.2, 0.3, -0.9, 0.6, -0.5];
const HAD = Array.from({ length: 16 }, (_, i) => Array.from({ length: 16 }, (_, j) => {
  let b = i & j, c = 0;
  while (b) { c += b & 1; b >>= 1; }
  return (c % 2 ? -1 : 1) / 4;
}));
const mv = (M: number[][], v: number[]) => M.map((r) => r.reduce((a, m, j) => a + m * v[j], 0));
const q4 = (v: number[]) => { const s = Math.max(...v.map(Math.abs)) / 7; return v.map((t) => Math.round(t / s) * s); };

function RotateDemo() {
  const [rot, setRot] = useState(false);
  const y = useMemo(() => mv(HAD, RX), []);
  const shown = rot ? y : RX;
  const back = rot ? mv(HAD, q4(y)) : q4(RX);
  const ordinary = (b: number[]) => {
    let e = 0, s = 0;
    RX.forEach((t, i) => { if (i !== 5) { e += (t - b[i]) ** 2; s += t * t; } });
    return Math.sqrt(e / s);
  };
  const rms = (v: number[]) => Math.sqrt(v.reduce((a, t) => a + t * t, 0) / v.length);
  const M = 10.5;
  const Y = (v: number) => +(110 - (v / M) * 80).toFixed(1);
  const step = Math.max(...shown.map(Math.abs)) / 7;
  return (
    <div>
      <Choice value={rot ? "r" : "o"} onChange={(v) => setRot(v === "r")} options={[{ value: "o", label: "original activations" }, { value: "r", label: "after a Hadamard rotation" }]} />
      <Svg w={640} h={220} label="Sixteen activation values as bars, before and after multiplying by a Hadamard matrix, with the INT4 grid">
        {Array.from({ length: 15 }, (_, k) => k - 7).map((k) => (
          <motion.line key={k} x1={40} x2={620} stroke={palette.muted} strokeOpacity={k === 0 ? 0.8 : 0.25} initial={false}
            animate={{ y1: Y(k * step), y2: Y(k * step) }} transition={{ duration: 0.4 }} />
        ))}
        {shown.map((v, i) => (
          <motion.rect key={i} x={48 + i * 36} width={24} rx={3} fill={i === 5 && !rot ? palette.plum : palette.clay} fillOpacity={0.7} initial={false}
            animate={{ y: v >= 0 ? Y(v) : 110, height: +Math.abs((v / M) * 80).toFixed(1) }} transition={{ duration: 0.5 }} />
        ))}
        {shown.map((_, i) => <Label key={i} x={60 + i * 36} y={206} size={11}>{i + 1}</Label>)}
        <Label x={40} y={22} anchor="start" size={11}>grey lines: the 15 INT4 levels for this token (one scale)</Label>
      </Svg>
      <Stats items={[
        ["Largest ÷ typical (RMS)", `${(Math.max(...shown.map(Math.abs)) / rms(shown)).toFixed(1)}×`],
        ["INT4 error on the 15 ordinary channels", `${(ordinary(back) * 100).toFixed(0)}%`],
        ["Values rounded to exactly 0", `${(rot ? q4(y) : q4(RX)).filter((t) => t === 0).length} of 16`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Errors are measured after rotating back. Activation values are illustrative; a real hidden size of 4,096 spreads an outlier far thinner.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Published results.
 * ------------------------------------------------------------------------- */
function Results() {
  const [m, setM] = useState("l7-3");
  const data: Record<string, { items: { label: string; value: number; tone: Tone; note?: string }[]; log?: boolean; src: string; abs?: boolean }> = {
    "l7-4": { src: "Llama-2-7B, INT4 weights, groups of 128. FP16 perplexity 5.47. AWQ paper (Lin et al., 2024), Table 4.", items: [
      { label: "Round-to-nearest", value: 0.26, tone: "ochre" }, { label: "GPTQ", value: 0.22, tone: "blue" }, { label: "AWQ", value: 0.13, tone: "sage" },
    ] },
    "l7-3": { src: "Llama-2-7B, INT3 weights, groups of 128. FP16 perplexity 5.47. AWQ paper, Table 4.", items: [
      { label: "Round-to-nearest", value: 1.19, tone: "ochre" }, { label: "GPTQ", value: 0.96, tone: "blue" }, { label: "AWQ", value: 0.77, tone: "sage" },
    ] },
    "l70-3": { src: "Llama-2-70B, INT3 weights, groups of 128. FP16 perplexity 3.32. AWQ paper, Table 4.", items: [
      { label: "Round-to-nearest", value: 0.66, tone: "ochre" }, { label: "GPTQ", value: 0.56, tone: "blue" }, { label: "AWQ", value: 0.42, tone: "sage" },
    ] },
    opt: { abs: true, log: true, src: "OPT-175B, one scale per row (no groups), WikiText-2 perplexity. GPTQ paper (Frantar et al., 2023), Tables 3 and 5.", items: [
      { label: "FP16", value: 8.34, tone: "sage" },
      { label: "4-bit, round-to-nearest", value: 10.54, tone: "ochre" },
      { label: "4-bit, GPTQ", value: 8.37, tone: "blue" },
      { label: "3-bit, round-to-nearest", value: 7300, tone: "clay", note: "the model is broken" },
      { label: "3-bit, GPTQ", value: 8.68, tone: "blue" },
      { label: "3-bit, GPTQ, groups of 128", value: 8.45, tone: "blue" },
    ] },
  };
  const d = data[m];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[
        { value: "l7-4", label: "Llama-2-7B, 4-bit" }, { value: "l7-3", label: "Llama-2-7B, 3-bit" },
        { value: "l70-3", label: "Llama-2-70B, 3-bit" }, { value: "opt", label: "OPT-175B" },
      ]} />
      <div className="mt-4">
        <Bars key={m} log={d.log} items={d.items}
          format={(v) => (d.abs ? (v >= 100 ? v.toLocaleString("en-US") : v.toFixed(2)) : `+${v.toFixed(2)}`)} />
      </div>
      <p className="mt-3 text-center text-xs text-muted">{d.abs ? "WikiText-2 perplexity (log scale)." : "Perplexity added on top of FP16 (WikiText-2)."} Lower is better. {d.src}</p>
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
        At the end of <em>Quantization basics</em> you saw the cliff: plain round-to-nearest costs little at 8 bits, a bit at 4 bits, and at 3 bits it can turn
        a 175-billion-parameter model into a gibberish generator. <em>Low-bit number formats</em> then gave us better grids. This chapter is about the other lever:
        <strong> rounding smarter</strong> onto whichever grid you chose.
      </p>
      <p>
        The methods here are <strong>post-training quantization</strong> (PTQ): they take a finished model and a small sample of ordinary text, and produce a quantized
        model in minutes to hours, with no training run. You will meet three ideas, each fixing a different failure of plain rounding: <strong>GPTQ</strong> lets rounding errors
        cancel each other, <strong>AWQ</strong> protects the few weights that matter most, and <strong>SmoothQuant</strong> (with its successor, rotations) makes activations
        quantizable for W8A8 and W4A4. Each one is simple once you see the problem it solves.
      </p>

      <h2>The goal is the output, not the weights</h2>
      <p>
        Plain rounding makes each weight as close as possible to its original. But nobody reads the weights; the model only uses them through matrix products.
        For one layer with weights <Tex>{"W"}</Tex> and inputs <Tex>{"X"}</Tex>, what matters is the output <Tex>{"WX"}</Tex>. So the real problem is:
      </p>
      <Tex block>{"\\hat W = \\arg\\min_{\\hat W \\text{ on the grid}} \\; \\big\\lVert WX - \\hat W X \\big\\rVert_2^2"}</Tex>
      <p>
        This needs <Tex>{"X"}</Tex>, which is where the <strong>calibration data</strong> comes in: run a few hundred samples through the model and record what each layer actually sees.
        Two facts about <Tex>{"X"}</Tex> will matter. Some input channels are much <em>larger</em> than others, so errors in the weights they multiply hurt more. And some channels
        <em> move together</em>, so an error in one weight can be cancelled by an opposite error in a correlated neighbour.
      </p>
      <Figure title="One layer at a time" caption="Press Next to walk through the pipeline. Notice that each layer is calibrated on the outputs of the already-quantized layers before it, and that only one layer needs to be in memory at a time.">
        <Pipeline />
      </Figure>

      <h2>GPTQ: let the errors cancel</h2>
      <p>
        GPTQ (Frantar and colleagues, 2023) builds on a 1990s idea called Optimal Brain Surgeon, made for removing weights rather than rounding them: when you damage one weight, adjust the others to compensate.
        It walks along a row one weight (column) at a time. Round the current weight to the grid; it is now off by some error. Then nudge every weight <em>not yet rounded</em> to
        cancel that error&apos;s effect on the output, as far as the calibration data allows. Those weights are still full precision, so they can absorb the nudge, and will be rounded later.
      </p>
      <p>
        How much to nudge each one comes from the matrix <Tex>{"H = 2XX^\\top"}</Tex>, which measures how strongly the inputs of each pair of channels move together (it is the Hessian
        of the error above, the curvature of the loss surface). Here is the whole algorithm on a row of four weights, small enough to check by hand.
      </p>
      <Figure title="Push the error onto the neighbours" caption="Step through GPTQ. Notice the blue nudges go mostly to the weight whose input is correlated with the one just rounded (purple cells), and that the final weights differ from plain rounding in two places yet produce about 50× less output error.">
        <GptqDemo />
      </Figure>
      <p>
        The final step is the surprising part: the GPTQ weights are individually <em>worse</em> than plain rounding, and the layer is far better. In formulas, after rounding weight
        <Tex>{"q"}</Tex> with error <Tex>{"e_q = w_q - \\operatorname{quant}(w_q)"}</Tex>, the remaining weights move by
      </p>
      <Tex block>{"\\delta = -\\,\\frac{e_q}{[H^{-1}]_{qq}}\\;[H^{-1}]_{q,:}"}</Tex>
      <p>
        and <Tex>{"H^{-1}"}</Tex> is updated to forget the rounded column. Three engineering tricks turned this into something that runs on a 175B model: every row of the matrix uses the
        same column order, so <Tex>{"H^{-1}"}</Tex> is shared by all rows; updates are applied lazily in batches of 128 columns so the GPU does large matmuls instead of tiny ones; and
        the inverse is computed once with a Cholesky decomposition, which is numerically stable. The paper quantized OPT-175B in about 4.2 hours on one A100.
      </p>
      <Code title="GPTQ for one layer (sketch)">{`
H = 2 * X @ X.T                    # [K, K], from calibration inputs
H += damp * mean(diag(H)) * I      # a little damping
Hinv = cholesky_upper(inverse(H))  # update directions
for i in range(K):                 # one input column at a time
    q[:, i] = quant(W[:, i])       # round it (all rows at once)
    err = (W[:, i] - q[:, i]) / Hinv[i, i]
    W[:, i+1:] -= outer(err, Hinv[i, i+1:])  # nudge the rest
# real code: lazy blocks of 128 columns; group scales are
# chosen as the walk reaches each group
`}</Code>
      <p>
        One popular option, <strong>act-order</strong> (<code>desc_act</code> in GPTQ tools), processes columns in order of decreasing <Tex>{"H_{ii}"}</Tex>: the channels with the largest
        inputs are rounded first, while plenty of unrounded weights are left to absorb their errors. It helps most at 3 bits.
      </p>

      <h2>AWQ: protect the weights that matter</h2>
      <p>
        Activation-aware Weight Quantization (Lin and colleagues, MIT, 2024) starts from an observation. Since every weight is multiplied by its input, a rounding error in a weight
        whose input channel is large does far more damage than the same error elsewhere. The authors found that keeping just <strong>1% of the weight channels</strong>, chosen by
        <em> activation</em> magnitude, in FP16 recovers most of the quality lost by 4-bit rounding. Choosing them by weight magnitude instead barely helps.
      </p>
      <p>
        But a few FP16 channels scattered through an INT4 matrix are awkward for kernels. AWQ&apos;s trick avoids mixed precision entirely: multiply the salient weight channel by a factor
        <Tex>{" s > 1"}</Tex> before rounding, and divide its input by <Tex>{"s"}</Tex>. The product is unchanged, <Tex>{"(w s)(x/s) = wx"}</Tex>. The weight is still rounded with the
        same group step <Tex>{"\\Delta"}</Tex>, so its absolute rounding error is the same, but on the way back it is divided by <Tex>{"s"}</Tex>, so its effect on the output shrinks by
        <Tex>{"s"}</Tex>. The limit: scale too far and the salient weight becomes the largest in its group, stretching <Tex>{"\\Delta"}</Tex> for everyone.
      </p>
      <Figure title="Protect the weights that matter most" caption="Drag s up from 1. Notice the clay weight sliding outward and the output error falling, until the weight passes the group's largest (about 1.8×) and the whole grid starts to stretch. The best scale cuts the error about 2.6×, with no extra bits.">
        <AwqDemo />
      </Figure>
      <p>
        AWQ picks the scales with a tiny search instead of gradients: <Tex>{"s = \\bar{|x|}^{\\alpha}"}</Tex> per input channel (the average activation size raised to a power),
        trying about twenty values of <Tex>{"\\alpha"}</Tex> between 0 and 1 and keeping the one with the lowest output error on the calibration data. The division by <Tex>{"s"}</Tex> is
        folded into whatever produces the input (the preceding normalization or linear layer), so it costs nothing at run time. Because it only uses average magnitudes, AWQ needs little
        calibration data and is less prone to overfitting it, which made it popular for instruction-tuned and multimodal models. The paper&apos;s TinyChat runtime reported more than 3×
        speedup over FP16 Hugging Face code on desktop and mobile GPUs.
      </p>
      <Analogy title="Think of it like a recipe card">
        <p>
          You must copy a recipe using only round numbers. Most ingredients are forgiving: 47 g of flour written as 50 g is fine. But salt is used in tiny amounts and matters a lot,
          so rounding 3 g to 5 g ruins the dish. AWQ&apos;s fix is to write salt in different units: &ldquo;30 pinches&rdquo; instead of &ldquo;3 g&rdquo;, with a note to divide by ten.
          The rounding error per number is the same, but for salt it is now a tenth as large. The analogy breaks in one place: in a weight group, the units also set the grid for the
          other numbers, which is why the scale cannot grow forever.
        </p>
      </Analogy>
      <Quiz
        q="Why does AWQ scale salient channels instead of simply keeping them in FP16?"
        choices={[
          "FP16 weights would make the model larger than the original",
          "Scaling keeps every weight in the same INT4 format, so the fast uniform kernels still work; scattered FP16 channels need awkward mixed-precision kernels",
          "Scaling makes the activations INT4 too",
          "FP16 channels cannot be multiplied by INT4 activations",
        ]}
        answer={1}
        explain="The paper shows that 1% FP16 channels work well for accuracy, but a matrix with a few FP16 columns scattered through INT4 is slow to multiply. Scaling gets most of the benefit while the matrix stays uniformly 4-bit; the inverse scale is folded into the previous operation for free."
      />

      <h2>SmoothQuant: making activations quantizable</h2>
      <p>
        GPTQ and AWQ quantize weights only (W4A16): ideal for memory-bound decode. To use 8-bit tensor cores, the <em>activations</em> must be quantized too (W8A8), and as you saw in
        <em> Quantization basics</em>, activations have outlier channels, roughly 100× larger than the rest, in almost every token. A per-token INT8 scale must cover the outlier, which leaves
        the ordinary channels only a handful of levels. A per-channel scale would fix it, but it runs along the summed dimension, so the integer matmul cannot use it.
      </p>
      <p>
        SmoothQuant (Xiao and colleagues, 2023) moves the per-channel scale <em>into the weights</em>, where per-channel spread is harmless. Divide each activation channel <Tex>{"j"}</Tex>
        by <Tex>{"s_j"}</Tex> and multiply the matching weight row by <Tex>{"s_j"}</Tex>; the product is mathematically unchanged:
      </p>
      <Tex block>{"Y = \\big(X\\,\\mathrm{diag}(s)^{-1}\\big)\\big(\\mathrm{diag}(s)\\,W\\big), \\qquad s_j = \\frac{\\max|X_j|^{\\alpha}}{\\max|W_j|^{1-\\alpha}}"}</Tex>
      <p>
        The <strong>migration strength</strong> <Tex>{"\\alpha"}</Tex> decides how much difficulty moves: at 0.5 the two are balanced, at 1 all of it lands in the weights.
      </p>
      <Figure title="Move the difficulty from inputs to weights" caption="Start with smoothing off: channel 4 dwarfs the others, so a typical activation gets only about 3 INT8 levels. Drag α to 0.5. Notice both spreads become moderate and both tensors keep plenty of levels. Push α to 1 and the weights become the problem instead. Numbers are illustrative.">
        <SmoothDemo />
      </Figure>
      <p>
        The division <Tex>{"X\\,\\mathrm{diag}(s)^{-1}"}</Tex> is folded into the LayerNorm or RMSNorm weights just before the layer, so at run time there is no extra operation at all;
        the scales are computed once, offline, from 512 calibration sentences. On OPT-175B, naive W8A8 drops zero-shot accuracy from 66.9% to 35.5%, essentially random, while SmoothQuant keeps
        66.8%. The paper reports up to 1.56× speedup and 2× memory reduction over FP16. It used <Tex>{"\\alpha = 0.5"}</Tex> for OPT and BLOOM, and higher values such as 0.8 for Llama.
      </p>
      <Callout>
        All three methods exploit the same fact: a matmul does not care how a factor is split between its two inputs, or how errors are distributed, as long as the product is preserved.
        GPTQ moves error between weights, AWQ moves scale from activations into weights to protect important channels, and SmoothQuant moves outliers from activations into weights.
      </Callout>

      <h2>Rotations: spreading outliers out</h2>
      <p>
        SmoothQuant is enough for 8 bits. For 4-bit activations (W4A4) the outliers must go entirely. The newer idea is to <strong>rotate</strong> the hidden space. Multiply the activations by an
        orthogonal matrix <Tex>{"R"}</Tex> (one that preserves lengths) and the weights by <Tex>{"R^\\top"}</Tex>: since <Tex>{"RR^\\top = I"}</Tex>, the product is unchanged. A
        <Term tip="A square matrix of +1s and −1s (scaled) whose rows are all orthogonal. Multiplying by it mixes every input into every output with equal weight, and fast algorithms do it in n log n steps.">Hadamard matrix</Term> mixes every channel
        into every other with equal weight, so one huge value is spread evenly over all of them.
      </p>
      <Figure title="Spread the outlier over everyone" caption="Switch between the original and the rotated activations. Notice the purple outlier disappears into sixteen similar bars, the INT4 levels get finer, and the error on the ordinary channels falls from 84% to 33%.">
        <RotateDemo />
      </Figure>
      <p>
        QuaRot (2024) applies Hadamard rotations throughout the network, most of them folded into the weights offline, plus a few fast ones at run time. Combined with GPTQ for the
        weights, its 4-bit Llama-2-70B (weights, activations and KV cache) lost at most 0.47 WikiText-2 perplexity and kept 99% of zero-shot accuracy. SpinQuant (Meta, 2024)
        <em> learns</em> the rotations on calibration data instead, and was one of the methods behind Meta&apos;s official quantized Llama 3.2 1B and 3B models. Rotations also help
        the FP4 formats of the previous chapter, especially MXFP4 with its coarse power-of-two scales.
      </p>
      <Picture>
        <p>
          Picture each layer as a product of two matrices that you may reshape freely, as long as the product stays the same. Plain rounding ignores that freedom. PTQ methods use it:
          shift error from one weight to a correlated neighbour (GPTQ), shift scale onto the weights that matter (AWQ), shift outliers from activations into weights (SmoothQuant), or turn
          the whole space so that no single direction is extreme (rotations). The calibration data tells you which shifts are safe.
        </p>
      </Picture>

      <h2>What they achieve</h2>
      <p>
        Here are the published numbers, as the extra perplexity each method adds on top of the FP16 model. Perplexity differences of a few hundredths are invisible in use; tenths start to show.
      </p>
      <Figure title="At 3 bits, the method matters" caption="Switch between settings. Notice that at 4 bits all three methods are close and AWQ halves the loss of plain rounding; at 3 bits the gaps widen. Then look at OPT-175B with one scale per row: 3-bit plain rounding breaks the model, GPTQ keeps it within a third of a point (log scale).">
        <Results />
      </Figure>
      <DataTable
        head={["Method", "Quantizes", "Key idea", "Typical use", "Cost to run"]}
        rows={[
          ["Round-to-nearest", "anything", "nearest grid point, good scales", "FP8 W8A8; 8-bit weights", "seconds"],
          ["GPTQ", "weights", "round column by column, push error into unrounded columns using H⁻¹", "W4A16, W3A16; also inside W4A4 recipes", "minutes to a few GPU-hours"],
          ["AWQ", "weights", "scale up channels with large activations before rounding", "W4A16", "minutes"],
          ["SmoothQuant", "weights + activations", "move activation outliers into the weights", "W8A8 INT8", "minutes"],
          ["QuaRot / SpinQuant", "weights + activations + KV", "rotate the hidden space so no channel is extreme", "W4A4, FP4", "minutes (learned rotations: hours)"],
        ]}
      />
      <p>
        In practice these come packaged: tools such as llm-compressor, AutoAWQ, GPTQModel and NVIDIA&apos;s Model Optimizer produce checkpoints that serving engines such as vLLM, SGLang and TensorRT-LLM load directly, and the resulting INT4 weights run through special kernels you will meet in <em>Running quantized models fast</em>. For FP8 on Hopper, plain rounding with
        per-row and per-token scales is usually enough; the methods here earn their keep at 4 bits and below, and for INT8 activations.
      </p>
      <Callout kind="warn" title="Calibration data shapes the result">
        Every method here fits the model to its calibration set. A model calibrated only on English Wikipedia can lose more accuracy on code, maths or other languages than the
        perplexity numbers suggest. Use samples that resemble your real traffic (chat transcripts for a chat model), and evaluate on tasks you care about, not only perplexity.
      </Callout>
      <Quiz
        q="In the GPTQ example, the final weights are further from the originals than plain rounding, yet the layer's output error is 50× smaller. How is that possible?"
        choices={[
          "GPTQ uses more bits for some weights",
          "Errors in weights whose inputs are correlated can cancel in the dot product, so a set of individually worse weights can produce a much better output",
          "The calibration data was different from the test data",
          "GPTQ changes the activations to match",
        ]}
        answer={1}
        explain="The output is a sum of weight × input. When inputs 1 and 2 rise and fall together, a weight that is 0.22 too negative and a neighbour that is about 0.2 too positive almost cancel for every input. GPTQ deliberately chooses such pairs, using the correlations in H."
      />
      <Quiz
        q="With SmoothQuant at α = 1, what happens?"
        choices={[
          "Nothing changes",
          "All the per-channel spread moves into the weights: the activations become flat but the weights inherit the outlier channel and become hard to quantize",
          "Both tensors become perfectly flat",
          "The model's output changes because the scales no longer cancel",
        ]}
        answer={1}
        explain="At α = 1, s_j = max|X_j|, so every activation channel is divided down to the same maximum and the weights are multiplied by the full outlier factor. The product is still exact, but now the weight rows have a 45× spread. α ≈ 0.5 balances the two."
      />

      <Recap items={[
        <>PTQ quantizes a finished model using a few hundred calibration samples, one layer at a time, aiming to keep each layer&apos;s <strong>output</strong> <Tex>{"WX"}</Tex> unchanged, not each weight.</>,
        <>GPTQ rounds weights column by column and pushes each rounding error into the not-yet-rounded weights, using the input correlations in <Tex>{"H = 2XX^\\top"}</Tex>; 175B models quantize in about four GPU-hours.</>,
        <>AWQ protects the ~1% of weight channels with large activations by scaling them up before rounding and dividing their inputs, with no mixed precision and no extra bits.</>,
        <>SmoothQuant moves activation outliers into the weights with a per-channel scale folded into the preceding norm, making W8A8 INT8 accurate; rotations (QuaRot, SpinQuant) spread outliers out for W4A4.</>,
        <>At 4 bits good PTQ costs about 0.1–0.2 perplexity; at 3 bits the gap widens, and calibration data should match real traffic.</>,
      ]} />
      <p>Next: <em>Training with rounding: QAT and below 4 bits</em>, because below 4 bits even careful rounding is not enough, and the model must learn to expect it.</p>
    </>
  );
}
