"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* The eight weights used throughout the chapter (illustrative values). */
const W8 = [0.62, -0.35, 0.18, 0.91, -0.77, 0.44, -0.12, 0.29];

/* Deterministic pseudo-random numbers (no Math.random in render). */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function gaussFrom(r: () => number) {
  return () => { const u = r() || 1e-9, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
}
const f2 = (v: number) => (v >= 0 ? " " : "") + v.toFixed(2);

/* ----------------------------------------------------------------------------
 * 1. Rounding damage grows fast below 4 bits.
 * ------------------------------------------------------------------------- */
function RoundingDamage() {
  const [bits, setBits] = useState(4);
  const qmax = 2 ** (bits - 1) - 1;
  const s = 0.91 / qmax;
  const q = W8.map((w) => Math.max(-qmax, Math.min(qmax, Math.round(w / s))) * s);
  const err = W8.map((w, i) => Math.abs(q[i] - w));
  const meanErr = err.reduce((a, b) => a + b, 0) / 8;
  const zeros = q.filter((v) => Math.abs(v) < 1e-9).length;
  const W = 640, L = 40, R = 600;
  const X = (v: number) => +(L + ((v + 1) / 2) * (R - L)).toFixed(1);
  const levels = Array.from({ length: 2 * qmax + 1 }, (_, k) => (k - qmax) * s);
  return (
    <div>
      <Svg w={W} h={250} label="Eight weights on a number line, each moved to the nearest grid level; the shift is the rounding error">
        <line x1={L} x2={R} y1={60} y2={60} stroke={palette.line} />
        <line x1={L} x2={R} y1={190} y2={190} stroke={palette.line} />
        <Label x={L} y={30} anchor="start" size={12} tone="ink" bold>original weights (FP16)</Label>
        <Label x={L} y={226} anchor="start" size={12} tone="ink" bold>after rounding to {bits}-bit ({2 * qmax + 1} levels)</Label>
        {levels.map((v, k) => (
          <line key={k} x1={X(v)} x2={X(v)} y1={182} y2={198} stroke={palette.plum} strokeWidth={levels.length > 40 ? 0.6 : 1.4} strokeOpacity={0.7} />
        ))}
        {[-1, 0, 1].map((v) => <Label key={v} x={X(v)} y={246} size={11}>{v}</Label>)}
        {W8.map((w, i) => (
          <g key={i}>
            <motion.line x1={X(w)} y1={66} initial={false} animate={{ x2: X(q[i]) }} y2={184} stroke={palette.ochre} strokeWidth={1.4} strokeDasharray="4 3" />
            <circle cx={X(w)} cy={60} r={6} fill={palette.blue} />
            <Label x={X(w)} y={i % 2 ? 84 : 46} size={11} tone="ink">{w}</Label>
            <motion.circle initial={false} animate={{ cx: X(q[i]) }} cy={190} r={6} fill={palette.clay} />
          </g>
        ))}
      </Svg>
      <div className="mt-3"><Slider label="Bits per weight" value={bits} min={2} max={8} onChange={setBits} format={(v) => `${v}-bit`} /></div>
      <Stats items={[
        ["Step between levels", s.toFixed(3)],
        ["Average error", meanErr.toFixed(3)],
        ["Error vs. average |weight|", `${((meanErr / 0.46) * 100).toFixed(0)}%`],
        ["Weights rounded to 0", `${zeros} of 8`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Fake quantization in a training step.
 * ------------------------------------------------------------------------- */
function FakeQuantStepper() {
  const steps = [
    { title: "Keep a full-precision copy", text: <>The optimizer owns a set of ordinary FP32 weights, called the <em>latent</em> weights. They can move by tiny amounts, like 0.62 → 0.618, which a 4-bit grid could never show.</> },
    { title: "Forward: round, then turn back into floats", text: <>Before the matmul, each weight is snapped to the grid and multiplied by the scale again: 0.62 → code 5 → 5 × 0.13 = 0.65. The layer now computes with exactly the error it will have after deployment. This is <strong>fake quantization</strong>: the numbers are still stored as floats, but only grid values are allowed.</> },
    { title: "Compute the loss as usual", text: <>The rest of the network, the loss and the data are unchanged. The loss now measures how well the <em>rounded</em> model does.</> },
    { title: "Backward: pass the gradient straight through", text: <>The gradient arrives at the rounded weights. Rounding has zero slope almost everywhere, so the true gradient through it would be 0. The trick (next section) is to pretend rounding was not there and hand the gradient on unchanged.</> },
    { title: "Update the latent weights", text: <>The small update lands on the FP32 copy. Most steps change nothing visible; but when a latent weight drifts past a midpoint (0.585 for this grid), its rounded value hops to the next level. After training, only the rounded weights are kept.</> },
  ];
  const Y = 96;
  const boxes: { x: number; w: number; label: string; sub: string; tone: Tone; on: number[] }[] = [
    { x: 14, w: 118, label: "latent W", sub: "FP32, 0.62", tone: "blue", on: [0, 1, 4] },
    { x: 172, w: 118, label: "fake-quant", sub: "round → 0.65", tone: "plum", on: [1, 3] },
    { x: 330, w: 118, label: "matmul ...", sub: "rest of model", tone: "clay", on: [1, 2, 3] },
    { x: 488, w: 136, label: "loss", sub: "vs. labels", tone: "ochre", on: [2, 3] },
  ];
  return (
    <Stepper steps={steps} render={(st) => (
      <Svg w={640} h={200} label="Training step with fake quantization: latent weights, fake-quant, matmul, loss; gradients flow back">
        {boxes.map((b) => (
          <motion.g key={b.label} initial={false} animate={{ opacity: b.on.includes(st) ? 1 : 0.3 }}>
            <rect x={b.x} y={Y - 30} width={b.w} height={60} rx={10} fill={palette[b.tone]} fillOpacity={0.12} stroke={palette[b.tone]} strokeWidth={1.5} />
            <text x={b.x + b.w / 2} y={Y - 4} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{b.label}</text>
            <text x={b.x + b.w / 2} y={Y + 14} textAnchor="middle" fontSize={11} fill={palette.muted}>{b.sub}</text>
          </motion.g>
        ))}
        {[[132, 172], [290, 330], [448, 488]].map(([a, b], i) => (
          <motion.line key={i} x1={a + 2} x2={b - 4} y1={Y - 8} y2={Y - 8} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)"
            initial={false} animate={{ opacity: st >= 1 && st <= 2 ? 1 : 0.25 }} />
        ))}
        <Label x={300} y={40} size={12} tone="clay" bold>forward pass →</Label>
        {[[488, 448], [330, 290], [172, 132]].map(([a, b], i) => (
          <motion.line key={"b" + i} x1={a - 2} x2={b + 4} y1={Y + 12} y2={Y + 12} stroke={palette.ochre} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)"
            initial={false} animate={{ opacity: st >= 3 ? 1 : 0.15 }} />
        ))}
        <motion.g initial={false} animate={{ opacity: st >= 3 ? 1 : 0.2 }}>
          <Label x={300} y={160} size={12} tone="ochre" bold>← gradient (backward pass)</Label>
          <Label x={231} y={182} size={11} tone="ochre">straight through: slope treated as 1</Label>
        </motion.g>
        {st === 4 && <motion.text x={73} y={150} textAnchor="middle" fontSize={12} fill={palette.blue} fontWeight={600} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>0.62 → 0.618</motion.text>}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The staircase and its gradient: true vs straight-through.
 * ------------------------------------------------------------------------- */
function Staircase() {
  const [bits, setBits] = useState(3);
  const [mode, setMode] = useState<"true" | "ste">("ste");
  const n = 2 ** (bits - 1) - 1;
  const W = 640, L = 60, T = 24, S = 220, GX = 380;
  const X = (v: number) => +(L + ((v + 1.3) / 2.6) * S).toFixed(1);
  const Y = (v: number) => +(T + (1 - (v + 1.3) / 2.6) * S).toFixed(1);
  let d = `M ${X(-1.3)} ${Y(-1)} L ${X(-1)} ${Y(-1)} `;
  for (let k = -n; k <= n; k++) {
    const a = Math.max(-1, (k - 0.5) / n), b = Math.min(1, (k + 0.5) / n);
    d += `L ${X(a)} ${Y(k / n)} L ${X(b)} ${Y(k / n)} `;
  }
  d += `L ${X(1.3)} ${Y(1)}`;
  /* gradient panel */
  const GXs = (v: number) => +(GX + ((v + 1.3) / 2.6) * 240).toFixed(1);
  const GY = (g: number) => +(T + 170 - g * 120).toFixed(1);
  let spikes = "";
  for (let k = -n; k < n; k++) { const m = (k + 0.5) / n; spikes += `M ${GXs(m)} ${GY(0)} L ${GXs(m)} ${GY(1.25)} `; }
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "true", label: "True gradient of round()" }, { value: "ste", label: "Straight-through estimate" }]} />
      <Svg w={W} h={290} label="Left: the rounding staircase. Right: its gradient, either zero almost everywhere or the straight-through estimate of 1 inside the clipping range">
        <line x1={L} x2={L + S} y1={Y(0)} y2={Y(0)} stroke={palette.line} />
        <line x1={X(0)} x2={X(0)} y1={T} y2={T + S} stroke={palette.line} />
        <line x1={X(-1)} y1={Y(-1)} x2={X(1)} y2={Y(1)} stroke={palette.muted} strokeWidth={1} strokeDasharray="3 4" />
        <path d={d} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={L + S / 2} y={T + S + 22} size={12}>latent weight (÷ scale)</Label>
        <Label x={L + S / 2} y={T + S + 40} size={12} tone="clay" bold>forward: quantize(w)</Label>
        <Label x={X(-1)} y={T + 14} size={11} tone="muted">clip</Label>
        <Label x={X(1)} y={T + S - 4} size={11} tone="muted">clip</Label>
        {/* gradient panel */}
        <line x1={GX} x2={GX + 240} y1={GY(0)} y2={GY(0)} stroke={palette.line} />
        <line x1={GXs(0)} x2={GXs(0)} y1={T} y2={GY(0) + 6} stroke={palette.line} />
        <Label x={GXs(0) - 6} y={GY(1) + 4} anchor="end" size={11}>1</Label>
        <Label x={GXs(0) - 6} y={GY(0) - 4} anchor="end" size={11}>0</Label>
        {mode === "true" ? (
          <g>
            <path d={`M ${GXs(-1.3)} ${GY(0)} L ${GXs(1.3)} ${GY(0)}`} stroke={palette.clay} strokeWidth={3} />
            <path d={spikes} stroke={palette.clay} strokeWidth={1.4} strokeDasharray="2 3" />
            <Label x={GX + 120} y={GY(0) + 26} size={11} tone="clay">0 everywhere; undefined at each jump</Label>
          </g>
        ) : (
          <g>
            <path d={`M ${GXs(-1.3)} ${GY(0)} L ${GXs(-1)} ${GY(0)} L ${GXs(-1)} ${GY(1)} L ${GXs(1)} ${GY(1)} L ${GXs(1)} ${GY(0)} L ${GXs(1.3)} ${GY(0)}`}
              fill="none" stroke={palette.ochre} strokeWidth={3} />
            <Label x={GXs(0.1)} y={GY(1) - 10} anchor="start" size={11} tone="ochre">1 inside the range</Label>
            <Label x={GX + 120} y={GY(0) + 26} size={11} tone="ochre">0 where the weight is clipped</Label>
          </g>
        )}
        <Label x={GX + 120} y={T + S + 22} size={12}>latent weight (÷ scale)</Label>
        <Label x={GX + 120} y={T + S + 40} size={12} tone={mode === "true" ? "clay" : "ochre"} bold>backward: gradient used</Label>
      </Svg>
      <div className="mt-3"><Slider label="Bits" value={bits} min={2} max={4} onChange={setBits} format={(v) => `${v}-bit (${2 * (2 ** (v - 1) - 1) + 1} levels)`} /></div>
      <p className="mt-2 text-center text-sm text-soft">
        {mode === "true"
          ? "With the true gradient, every weight receives 0. Nothing ever learns."
          : "With the straight-through estimate, the gradient passes unchanged, so the latent weights keep learning."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. A toy QAT run: 8 weights, a 4-level grid with a learnable scale.
 * ------------------------------------------------------------------------- */
const QAT_STEPS = 80;
function useQatRun() {
  return useMemo(() => {
    const r = lcg(7), g = gaussFrom(r);
    const N = 64;
    const X: number[][] = [];
    for (let i = 0; i < N; i++) { const c = g(); X.push(W8.map((_, j) => 0.9 * c * (j % 3 ? 1 : -1) + 0.45 * g())); }
    const code = (w: number, s: number) => Math.max(-2, Math.min(1, Math.floor(w / s)));
    const loss = (wq: number[]) => { let Ls = 0; for (const x of X) { let e = 0; for (let j = 0; j < 8; j++) e += (wq[j] - W8[j]) * x[j]; Ls += e * e; } return Ls / N; };
    let s = 0.91 / 1.5, lat = [...W8];
    const hist: { loss: number; s: number; wq: number[] }[] = [];
    const snap = () => { const wq = lat.map((w) => (code(w, s) + 0.5) * s); hist.push({ loss: loss(wq), s, wq }); };
    snap();
    for (let t = 1; t <= QAT_STEPS; t++) {
      const ks = lat.map((w) => code(w, s)), wq = ks.map((k) => (k + 0.5) * s);
      const gr = Array(8).fill(0); let gs = 0;
      for (const x of X) {
        let e = 0; for (let j = 0; j < 8; j++) e += (wq[j] - W8[j]) * x[j];
        for (let j = 0; j < 8; j++) { gr[j] += (2 * e * x[j]) / N; gs += (2 * e * x[j] * (ks[j] + 0.5)) / N; }
      }
      lat = lat.map((w, j) => w - 0.003 * gr[j]);
      s -= 0.004 * gs;
      snap();
    }
    return hist;
  }, []);
}
function QatRun() {
  const hist = useQatRun();
  const [t, setT] = useState(0);
  const h = hist[t];
  const W = 640, L = 56, R = 300, T = 30, B = 200;
  const maxL = Math.max(...hist.map((x) => x.loss)) * 1.1;
  const X = (i: number) => +(L + (i / QAT_STEPS) * (R - L)).toFixed(1);
  const Y = (v: number) => +(B - (v / maxL) * (B - T)).toFixed(1);
  const path = hist.map((x, i) => `${i ? "L" : "M"} ${X(i)} ${Y(x.loss)}`).join(" ");
  const NL = 350, NR = 620;
  const NX = (v: number) => +(NL + ((v + 1.1) / 2.2) * (NR - NL)).toFixed(1);
  const levels = [-1.5, -0.5, 0.5, 1.5].map((k) => k * h.s);
  return (
    <div>
      <Svg w={W} h={250} label="Left: output error versus QAT step, with the post-training rounding error as a dashed line. Right: the four grid levels and where each weight lands">
        <line x1={L} x2={R} y1={B} y2={B} stroke={palette.line} />
        <line x1={L} x2={L} y1={T} y2={B} stroke={palette.line} />
        <line x1={L} x2={R} y1={Y(hist[0].loss)} y2={Y(hist[0].loss)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={R} y={Y(hist[0].loss) - 6} anchor="end" size={11} tone="ochre">plain rounding (PTQ)</Label>
        <path d={path} fill="none" stroke={palette.clay} strokeWidth={2} />
        <motion.circle initial={false} animate={{ cx: X(t), cy: Y(h.loss) }} r={6} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={(L + R) / 2} y={B + 22} size={12}>QAT step</Label>
        <text transform={`translate(18 ${(T + B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={palette.muted}>output error (MSE)</text>
        <Label x={L} y={B + 16} size={11}>0</Label>
        <Label x={R} y={B + 16} size={11}>{QAT_STEPS}</Label>
        {/* right panel: weights on the grid */}
        <Label x={(NL + NR) / 2} y={T} size={12} tone="ink" bold>grid levels (scale = {h.s.toFixed(3)})</Label>
        <line x1={NL} x2={NR} y1={110} y2={110} stroke={palette.line} />
        <line x1={NL} x2={NR} y1={190} y2={190} stroke={palette.line} />
        {levels.map((v, k) => (
          <motion.line key={k} initial={false} animate={{ x1: NX(v), x2: NX(v) }} y1={182} y2={198} stroke={palette.plum} strokeWidth={2} />
        ))}
        {W8.map((w, i) => (
          <g key={i}>
            <circle cx={NX(w)} cy={110} r={5} fill={palette.blue} />
            <motion.line initial={false} animate={{ x2: NX(h.wq[i]) }} x1={NX(w)} y1={116} y2={184} stroke={palette.ochre} strokeDasharray="3 3" />
          </g>
        ))}
        <Label x={NL} y={96} anchor="start" size={11}>FP16 weights</Label>
        <Label x={NL} y={220} anchor="start" size={11}>quantized weights land on the plum ticks</Label>
      </Svg>
      <div className="mt-3"><Slider label="Training step" value={t} min={0} max={QAT_STEPS} onChange={setT} /></div>
      <Stats items={[["Output error now", h.loss.toFixed(4)], ["Plain rounding", hist[0].loss.toFixed(4)], ["Improvement", `${(hist[0].loss / h.loss).toFixed(1)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. How well a grid of N levels fits bell-shaped weights.
 * ------------------------------------------------------------------------- */
type GridKind = "4" | "3" | "2" | "t" | "1";
const GRIDS: Record<GridKind, { name: string; bits: number; levels: number[] }> = {
  "4": { name: "INT4", bits: 4, levels: Array.from({ length: 15 }, (_, k) => k - 7) },
  "3": { name: "INT3", bits: 3, levels: [-3, -2, -1, 0, 1, 2, 3] },
  "2": { name: "INT2", bits: 2, levels: [-1.5, -0.5, 0.5, 1.5] },
  t: { name: "Ternary", bits: Math.log2(3), levels: [-1, 0, 1] },
  "1": { name: "Binary", bits: 1, levels: [-1, 1] },
};
function useWeightSample() {
  return useMemo(() => { const g = gaussFrom(lcg(42)); return Array.from({ length: 4000 }, () => g()); }, []);
}
function GridFit() {
  const [k, setK] = useState<GridKind>("4");
  const ws = useWeightSample();
  const grid = GRIDS[k];
  const { scale, mse } = useMemo(() => {
    let best = { scale: 1, mse: Infinity };
    const top = Math.max(...grid.levels);
    for (let c = 0.3; c <= 4; c += 0.02) {
      const sc = c / top; let e = 0;
      for (const w of ws) {
        let bq = grid.levels[0] * sc, bd = Math.abs(w - bq);
        for (const l of grid.levels) { const d = Math.abs(w - l * sc); if (d < bd) { bd = d; bq = l * sc; } }
        e += bd * bd;
      }
      e /= ws.length;
      if (e < best.mse) best = { scale: sc, mse: e };
    }
    return best;
  }, [grid, ws]);
  const sqnr = 10 * Math.log10(1 / mse);
  const W = 640, L = 30, R = 610, B = 190;
  const X = (v: number) => +(L + ((v + 4) / 8) * (R - L)).toFixed(1);
  const bell = Array.from({ length: 161 }, (_, i) => { const v = -4 + i * 0.05; return `${i ? "L" : "M"} ${X(v)} ${(B - 140 * Math.exp(-v * v / 2)).toFixed(1)}`; }).join(" ");
  return (
    <div>
      <Choice value={k} onChange={setK} options={(Object.keys(GRIDS) as GridKind[]).map((g) => ({ value: g, label: GRIDS[g].name }))} />
      <Svg w={W} h={240} label="A bell-shaped weight distribution with the quantization levels drawn as vertical ticks at the error-minimizing scale">
        <path d={`${bell} L ${X(4)} ${B} L ${X(-4)} ${B} Z`} fill={palette.blue} fillOpacity={0.15} stroke={palette.blue} strokeWidth={1.5} />
        <line x1={L} x2={R} y1={B} y2={B} stroke={palette.line} />
        {[-3, -2, -1, 0, 1, 2, 3].map((v) => <Label key={v} x={X(v)} y={B + 18} size={11}>{v}σ</Label>)}
        {grid.levels.map((l, i) => (
          <motion.g key={`${k}-${i}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <line x1={X(l * scale)} x2={X(l * scale)} y1={36} y2={B} stroke={palette.clay} strokeWidth={2} />
            <circle cx={X(l * scale)} cy={36} r={4} fill={palette.clay} />
          </motion.g>
        ))}
        <Label x={W / 2} y={B + 42} size={12} tone="ink">{grid.levels.length} levels; every weight is replaced by the nearest red line</Label>
      </Svg>
      <Stats items={[["Bits per weight", grid.bits.toFixed(2)], ["Levels", String(grid.levels.length)], ["Error power (MSE)", mse.toFixed(4)], ["Signal-to-noise", `${sqnr.toFixed(1)} dB`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. What the bits buy: size, fit and decode ceiling.
 * ------------------------------------------------------------------------- */
const SIZES = [{ v: 8.03, n: "Llama 3 8B" }, { v: 70.6, n: "Llama 3 70B" }, { v: 405, n: "Llama 3.1 405B" }];
const BPW: { v: number; label: string }[] = [
  { v: 16, label: "BF16" }, { v: 8, label: "8-bit" }, { v: 4.25, label: "4-bit + scales" }, { v: 2.25, label: "2-bit + scales" }, { v: 1.58, label: "ternary" },
];
function SizeCalc() {
  const [m, setM] = useState(1);
  const P = SIZES[m].v * 1e9;
  const H100 = 3.35e12;
  const W = 640, L = 130, R = 560;
  const maxGB = (P * 16) / 8 / 1e9;
  const X = (gb: number) => +(L + (gb / maxGB) * (R - L)).toFixed(1);
  const marks = [24, 80, 160].filter((g) => g < maxGB * 1.02);
  return (
    <div>
      <Choice value={m} onChange={setM} options={SIZES.map((s, i) => ({ value: i, label: s.n }))} />
      <Svg w={W} h={60 + BPW.length * 40} label="Weight memory of the chosen model at different bits per weight, with GPU memory sizes marked">
        {marks.map((g) => (
          <g key={g}>
            <line x1={X(g)} x2={X(g)} y1={24} y2={30 + BPW.length * 40} stroke={palette.plum} strokeDasharray="4 4" />
            <Label x={X(g)} y={18} size={11} tone="plum">{g} GB</Label>
          </g>
        ))}
        {BPW.map((b, i) => {
          const gb = (P * b.v) / 8 / 1e9;
          const y = 34 + i * 40;
          return (
            <g key={b.label}>
              <Label x={L - 10} y={y + 17} anchor="end" size={12} tone="ink">{b.label}</Label>
              <motion.rect x={L} y={y} height={24} rx={5} fill={i === 0 ? palette.ochre : palette.clay} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, X(gb) - L) }} />
              <Label x={Math.min(X(gb) + 8, W - 150)} y={y + 17} anchor="start" size={11} tone="ink">{gb.toFixed(gb < 10 ? 1 : 0)} GB · ≤ {Math.round(H100 / (P * b.v / 8))} tok/s</Label>
            </g>
          );
        })}
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">tok/s = the single-user decode ceiling on one H100 if it could hold the weights (3.35 TB/s ÷ weight bytes); real kernels reach roughly 60–80% of it. Dashed lines: a 24 GB consumer card, an 80 GB H100, two H100s.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. BitNet's absmean quantization, step by step on our 8 weights.
 * ------------------------------------------------------------------------- */
function AbsmeanStepper() {
  const gamma = W8.reduce((a, w) => a + Math.abs(w), 0) / 8;
  const scaled = W8.map((w) => w / gamma);
  const tern = scaled.map((v) => Math.max(-1, Math.min(1, Math.round(v))));
  const steps = [
    { title: "Start with the weights", text: <>Eight latent FP32 weights from one row of a layer (illustrative values).</> },
    { title: "Measure their typical size: γ = mean |w|", text: <>Add the absolute values and divide by 8: (0.62 + 0.35 + 0.18 + 0.91 + 0.77 + 0.44 + 0.12 + 0.29) / 8 = 3.68 / 8 = <strong>0.46</strong>. BitNet uses one γ per whole weight matrix; we use one row to keep it small.</> },
    { title: "Divide every weight by γ", text: <>Now a &quot;typical&quot; weight is about ±1. 0.91 becomes 1.98 and −0.12 becomes −0.26.</> },
    { title: "Round, then clip to {−1, 0, +1}", text: <>1.98 rounds to 2 and is clipped to 1. −0.26 rounds to 0. Small weights vanish; everything else keeps only its sign. In memory each weight needs log₂3 ≈ 1.58 bits.</> },
    { title: "At inference: weight = γ × {−1, 0, +1}", text: <>The model behaves as if its weights were −0.46, 0 or +0.46. During training this is fake quantization with the straight-through estimator; the latent FP32 weights keep their fine values.</> },
  ];
  return (
    <Stepper steps={steps} render={(st) => {
      const row = (vals: (number | string)[], y: number, tone: Tone, label: string, show: boolean) => (
        <motion.g initial={false} animate={{ opacity: show ? 1 : 0.15 }}>
          <Label x={128} y={y + 22} anchor="end" size={12} tone="ink" bold>{label}</Label>
          {vals.map((v, i) => (
            <g key={i}>
              <rect x={140 + i * 60} y={y} width={54} height={34} rx={6} fill={palette[tone]} fillOpacity={0.13} stroke={palette[tone]} />
              <text x={167 + i * 60} y={y + 22} textAnchor="middle" fontSize={13} fill={palette.ink}>{v}</text>
            </g>
          ))}
        </motion.g>
      );
      return (
        <Svg w={640} h={232} label="Absmean ternary quantization of eight weights: original, divided by gamma, rounded and clipped">
          {row(W8.map((w) => w.toFixed(2)), 12, "blue", "w", true)}
          {row(scaled.map((v) => v.toFixed(2)), 66, "ochre", "w ÷ γ", st >= 2)}
          {row(tern.map((v) => (v > 0 ? "+1" : String(v))), 120, "clay", "ternary", st >= 3)}
          {row(tern.map((v) => (v * gamma).toFixed(2)), 174, "sage", "γ × ternary", st >= 4)}
          <motion.g initial={false} animate={{ opacity: st >= 1 ? 1 : 0 }}>
            <Label x={620} y={58} anchor="end" size={12} tone="plum" bold>γ = mean|w| = {gamma.toFixed(2)}</Label>
          </motion.g>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 8. A ternary dot product needs no multiplications.
 * ------------------------------------------------------------------------- */
const XS = [3, -1, 4, 1, -5, 9, -2, 6];
function TernaryDot() {
  const [w, setW] = useState<number[]>([1, -1, 0, 1, -1, 1, 0, 1]);
  const cycle = (i: number) => setW(w.map((v, j) => (j === i ? (v === 1 ? -1 : v + 1) : v)));
  const sum = XS.reduce((a, x, i) => a + x * w[i], 0);
  const adds = w.filter((v) => v === 1).length, subs = w.filter((v) => v === -1).length, skips = w.filter((v) => v === 0).length;
  const terms = XS.map((x, i) => (w[i] === 0 ? null : `${w[i] === 1 ? "+" : "−"} ${x < 0 ? `(${x})` : x}`)).filter(Boolean).join(" ").replace(/^\+ /, "");
  const tone = (v: number): Tone => (v === 1 ? "sage" : v === -1 ? "clay" : "muted");
  return (
    <div>
      <Svg w={640} h={190} label="Input activations above ternary weights; each weight either adds, subtracts or skips its input">
        <Label x={66} y={42} anchor="end" size={12} tone="ink" bold>input x</Label>
        <Label x={66} y={106} anchor="end" size={12} tone="ink" bold>weight</Label>
        {XS.map((x, i) => (
          <g key={i}>
            <rect x={80 + i * 66} y={20} width={56} height={34} rx={6} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} />
            <text x={108 + i * 66} y={42} textAnchor="middle" fontSize={14} fill={palette.ink}>{x}</text>
            <g onClick={() => cycle(i)} style={{ cursor: "pointer" }} role="button" aria-label={`weight ${i + 1}: ${w[i]}, click to change`}>
              <motion.rect x={80 + i * 66} y={84} width={56} height={34} rx={6} initial={false}
                animate={{ fill: palette[tone(w[i])], fillOpacity: w[i] === 0 ? 0.08 : 0.25 }} stroke={palette[tone(w[i])]} strokeWidth={1.5} />
              <text x={108 + i * 66} y={106} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{w[i] === 1 ? "+1" : w[i]}</text>
            </g>
            <Label x={108 + i * 66} y={140} size={11} tone={tone(w[i])}>{w[i] === 1 ? "add" : w[i] === -1 ? "subtract" : "skip"}</Label>
          </g>
        ))}
        <Label x={320} y={176} size={13} tone="ink" bold>{`sum = ${terms || "0"} = ${sum}`}</Label>
      </Svg>
      <Stats items={[["Additions", String(adds)], ["Subtractions", String(subs)], ["Skipped (zero)", String(skips)], ["Multiplications", "0"]]} />
      <p className="mt-2 text-center text-xs text-muted">Click a weight to cycle it through +1, −1 and 0. The single multiplication by γ (and the activation scale) happens once per output, not once per weight.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        In <em>Rounding cleverly: GPTQ, AWQ, SmoothQuant</em> you saw how far careful rounding can go without touching the training loop: 8-bit is nearly free, and
        4-bit weights work well with a calibration set and some cleverness. Below 4 bits that approach runs out of road. With only a handful of levels, the
        rounding errors are too large to repair after the fact.
      </p>
      <p>
        This chapter is about the other strategy: let the model <strong>learn</strong> with the rounding in place, so it ends up with weights that already sit
        comfortably on the grid. You will see why the obvious way to do that fails (the gradient of rounding is zero), the one-line trick that fixes it,
        what 4-bit, 2-bit and ternary weights really buy you on hardware, and how BitNet trains a model whose weights are only −1, 0 or +1.
      </p>

      <h2>Why rounding after training hurts more as bits shrink</h2>
      <p>
        Recall from <em>Quantization basics</em>: with <Tex>{"b"}</Tex> bits a symmetric integer grid has <Tex>{"2^{b-1}-1"}</Tex> positive levels, and the step
        between levels is the largest weight divided by that number. Every bit you remove halves the number of levels and doubles the step, so the
        average rounding error doubles too. Try it on eight real-looking weights.
      </p>
      <Figure title="Two bits leave three levels" caption="Drag the bits from 8 down to 2. Notice how the error grows: at 4 bits each weight moves a little, at 2 bits there are only three levels and five of the eight weights collapse to 0. Weights are illustrative.">
        <RoundingDamage />
      </Figure>
      <p>
        At 8 bits the error is well under 1% of a typical weight, which no model notices. At 4 bits it is around 6% per weight, and those errors pile up across thousands of weights in every dot product, which is why GPTQ and AWQ need their error-correcting tricks.
        At 2 bits it is about half a typical weight: the layer computes something quite different from what it was trained to compute. Post-training methods can only choose
        <em> which</em> grid point each weight goes to; they cannot change what the rest of the network expects. Training can.
      </p>

      <h2>Practising with the handicap: fake quantization</h2>
      <Analogy title="Rehearse on the real instrument">
        <p>
          A pianist who learns that the concert piano is missing a few keys does not practise on a perfect piano and hope for the best. They rehearse on the
          broken one, and over many sessions they rework the arrangement: a chord voiced differently here, a note moved an octave there. The piece still sounds right,
          using only the keys that exist.
        </p>
        <p>
          The missing keys are the quantization grid. Rehearsing is training with rounding in the forward pass. Reworking the arrangement is the rest of the network
          adjusting to compensate. Where it breaks: a pianist can reason about the arrangement; the network only follows gradients, which is exactly the difficulty below.
        </p>
      </Analogy>
      <p>
        <strong>Quantization-aware training</strong> (QAT) puts the rounding into the forward pass during training. Each step rounds the weights to the grid,
        converts them straight back to floats, and runs the normal computation. Because the stored numbers are still floats but only grid values are allowed,
        this is called <strong>fake quantization</strong>. Step through one training step:
      </p>
      <Figure title="Round going forward, learn on the exact copy" caption="Press Next to walk through one QAT step. Notice the two copies of each weight: a fine-grained FP32 latent weight that the optimizer updates, and its rounded version that the forward pass uses.">
        <FakeQuantStepper />
      </Figure>

      <h2>The gradient problem and the straight-through estimator</h2>
      <p>
        There is a catch in step 4. Training needs the derivative of the loss with respect to each latent weight, and the chain rule passes through the
        rounding function. Rounding is a staircase: flat everywhere except at the jumps. Its slope is 0 on every flat part and undefined at the jumps.
        Multiply any gradient by 0 and you get 0, so no learning signal would ever reach the latent weights.
      </p>
      <p>
        The <strong>straight-through estimator</strong> (STE; Bengio, Léonard and Courville, 2013) is a deliberate white lie: in the backward pass, treat rounding
        as if it were the identity function, slope 1. The forward pass still sees the staircase. The only exception is clipping: a weight pushed beyond the
        largest level gets gradient 0, so it cannot run off forever.
      </p>
      <Figure title="Pretend the stairs are a slope" caption="Switch between the true gradient and the straight-through estimate. Notice that the true gradient is useless (zero everywhere), while the estimate is the slope of the dotted diagonal the staircase follows.">
        <Staircase />
      </Figure>
      <p>Why does a lie work? Because the staircase follows the diagonal on average. Over many small updates, nudging the latent weight up does, eventually, push the rounded weight up. In PyTorch the whole trick is one line:</p>
      <Code title="fake quantization with a straight-through gradient (PyTorch)">{`
def fake_quant(w, scale, qmin=-8, qmax=7):
    # forward: snap to the grid
    q = torch.clamp(torch.round(w / scale), qmin, qmax) * scale
    # value is q, but the gradient flows to w as if q = w
    return w + (q - w).detach()

class QATLinear(nn.Linear):
    def forward(self, x):
        # one scale per output channel
        scale = self.weight.abs().amax(dim=1, keepdim=True) / 7
        return F.linear(x, fake_quant(self.weight, scale), self.bias)
`}</Code>
      <p>
        <code>(q - w).detach()</code> is a constant to autograd, so the output equals <code>q</code> in the forward pass, while its derivative with respect to <code>w</code> is exactly 1.
        A popular refinement, <Term tip="Learned Step Size Quantization (Esser et al., 2019): the scale of each quantizer is a trainable parameter with its own gradient.">LSQ</Term>,
        also makes the scale a trainable parameter, so the grid itself can stretch or shrink to fit the weights.
      </p>

      <h3>Watching it work</h3>
      <p>
        Here is a tiny QAT run you can scrub through. The &quot;layer&quot; is our eight weights on a 2-bit grid (four levels), fed with correlated inputs.
        The goal is to make the quantized layer&apos;s outputs match the original layer&apos;s outputs. Plain rounding gives the dashed error. QAT starts from there and descends.
      </p>
      <Figure title="Training with rounding shrinks the error" caption="Drag the training step. Notice the error falling well below plain rounding. In this small example the biggest win comes from the learnable scale: the plum grid ticks slide inward until the rounding errors of correlated inputs cancel. In a real model, many latent weights also hop to a neighbouring level.">
        <QatRun />
      </Figure>

      <h3>What QAT achieves on real models</h3>
      <p>
        Nobody trains a large model from scratch with QAT just to quantize it. The usual recipe is a short <strong>QAT fine-tune</strong> of an already trained model,
        often with the original model as a teacher (the student is trained to match the teacher&apos;s output distribution, so no labelled data is needed; this is called distillation, and <em>Knowledge distillation</em> explains it later in this part;
        LLM-QAT from Meta, 2023, did this with text the model generated itself). Published results:
      </p>
      <DataTable
        head={["Model and recipe", "Result", "Source"]}
        rows={[
          ["Gemma 3 27B, int4 (Q4_0) after about 5,000 QAT steps", "Weights shrink from 54 GB (BF16) to 14.1 GB; the perplexity drop from quantizing is cut by 54% versus plain Q4_0", "Google, Gemma 3 QAT release (2025)"],
          ["Llama 3 8B, int4 weights (groups of 256) + int8 dynamic activations", "Recovers 96% of the HellaSwag accuracy lost by PTQ and 68% of the WikiText perplexity loss; fine-tuning runs about 34% slower than normal", "PyTorch torchao QAT blog (2024)"],
          ["Weights, activations and KV cache at 4/8/4 bits", "Data-free distillation keeps accuracy far closer to FP16 than PTQ at the same bits", "LLM-QAT (Liu et al., 2023)"],
        ]}
      />
      <Callout>
        QAT does not make rounding errors smaller. It makes the <em>model</em> tolerant of them: the latent weights, the scales, and every unquantized part of the
        network shift until the rounded model computes nearly the same function. That is why it keeps working at bit widths where post-training repair fails.
      </Callout>

      <h2>How low can you go? 4-bit, 2-bit and ternary</h2>
      <p>
        Weights in a trained network roughly follow a bell curve: many small values, a few large ones. A grid with <Tex>{"N"}</Tex> levels has to cover that bell.
        Pick a grid below; the figure places it at the scale that gives the smallest average squared error, and reports the signal-to-noise ratio (how much louder
        the weights are than the rounding noise, in decibels; at high bit widths each extra bit adds about 6 dB).
      </p>
      <Figure title="Each lost bit costs about the same" caption="Switch between grids. Notice that going from 4 to 3 to 2 bits costs about 4–6 dB each time, and that ternary (3 levels) gives up only about 2 dB against INT2 (4 levels) while gaining an exact zero on the crowded centre of the bell. The weights are a simulated bell curve.">
        <GridFit />
      </Figure>
      <p>
        Two things fall out of this. First, below 4 bits each weight is little more than a sign and a rough size, so the network must be <em>trained</em> to store its
        knowledge that way. Second, a 0 level is valuable: it lets small weights switch off entirely instead of being forced to ±something. Ternary
        has a 0, INT2 does not. Real 2-bit schemes add per-group scales (making them about 2.25 bits per weight with one 16-bit scale per 64 weights) and
        often vector codebooks: QuIP# (2024) and AQLM (2024) quantize groups of 8 weights at a time against a learned codebook, which pushes post-training methods to about 2 bits on large models.
      </p>
      <p>
        Meta&apos;s ParetoQ study (2025) compared QAT at every width from 1 to 4 bits under the same recipe. It found a sharp change between 3 and 2 bits:
        at 3 bits and above the fine-tuned model stays close to the original, while at 2 bits and below the network reorganises its representations substantially.
        It also found that, for a fixed memory budget, ternary, 2-bit and 3-bit models were roughly on par and often beat 4-bit ones: a bigger model with fewer
        bits per weight can win over a smaller model with more.
      </p>

      <h3>What the bits buy on hardware</h3>
      <p>
        Recall from <em>Why decode is memory-bound</em>: generating one token for one user means reading every weight once, so the time per token is roughly
        the weight bytes divided by memory bandwidth. Halve the bits, halve the bytes, roughly double the single-user speed. Fewer bytes also means the model fits on fewer, cheaper GPUs.
      </p>
      <Figure title="Half the bits, about twice the speed" caption="Pick a model. Notice how 4-bit moves Llama 3 70B from two H100s to one, and how each halving of bits roughly doubles the decode ceiling. These are weight bytes only; the KV cache comes on top.">
        <SizeCalc />
      </Figure>
      <Callout kind="warn" title="Fewer bytes is not automatically faster">
        The decode ceiling above assumes the GPU can use the small weights directly. Tensor cores multiply FP16, FP8, INT8 and (on Blackwell) FP4 operands; they
        have no 2-bit or ternary mode. A 2-bit weight must be unpacked and converted on the fly, and that work can eat the savings. How kernels do this well is
        the subject of the next chapter.
      </Callout>

      <h2>BitNet: a model born ternary</h2>
      <p>
        If QAT lets a model adapt to a coarse grid, why not train with that grid from the very first step? That is the idea behind Microsoft&apos;s
        <strong> BitNet b1.58</strong> (Ma et al., 2024). Every weight in every linear layer is −1, 0 or +1, times one shared scale per matrix. Three values need
        <Tex>{"\\log_2 3 \\approx 1.58"}</Tex> bits, hence the name. The quantizer is called <strong>absmean</strong>:
      </p>
      <Tex block>{"\\gamma = \\frac{1}{nm}\\sum_{ij}|W_{ij}|, \\qquad \\widetilde W = \\operatorname{clip}\\big(\\operatorname{round}(W/\\gamma),\\,-1,\\,1\\big)"}</Tex>
      <Figure title="The typical weight sets the scale" caption="Step through absmean quantization of our eight weights. Notice that γ is set by the typical weight, not the largest, so the big weights clip to ±1 and the smallest ones become 0.">
        <AbsmeanStepper />
      </Figure>
      <p>
        Activations are quantized too, to 8-bit integers with one absmax scale per token, so BitNet is a <em>W1.58A8</em> model. Training uses exactly the
        fake-quantization-plus-STE recipe from above, with latent FP32 weights; only the ternary weights are shipped.
      </p>

      <h3>Matrix multiplication without multiplication</h3>
      <p>
        Here is the hardware payoff. A dot product with ternary weights is a sum where each input is added, subtracted or skipped. No multiplier is needed per weight;
        the one scale multiplication happens once per output. Recall from <em>Hardware cost of multipliers and MACs</em> that an 8-bit add costs about 0.03 pJ versus 0.2 pJ for an 8-bit multiply.
      </p>
      <Figure title="No multiplying, only adding and subtracting" caption="Click the weights to change them. Notice the sum only ever adds or subtracts inputs, and zeros are skipped entirely: a real dot product with 0 multiplications.">
        <TernaryDot />
      </Figure>
      <p>
        On a CPU, the BitNet team&apos;s <code>bitnet.cpp</code> packs weights and uses lookup tables and SIMD adds. The published results are real but come with fine print:
      </p>
      <DataTable
        head={["Comparison", "Quality", "Efficiency", "Source"]}
        rows={[
          ["BitNet b1.58 3B vs. LLaMA-architecture 3B (same data)", "Perplexity 9.91 vs. 10.04; zero-shot average 50.2 vs. 49.7", "3.55× less GPU memory (2.22 vs. 7.89 GB), 2.71× lower latency", "Ma et al., 2024"],
          ["BitNet b1.58 2B4T (2B params, 4T tokens) vs. Qwen2.5 1.5B", "Benchmark average 54.19 vs. 55.23", "0.4 GB vs. 2.6 GB non-embedding memory; 29 ms vs. 65 ms per token on CPU", "Microsoft model card, 2025"],
        ]}
      />
      <Callout kind="warn" title="The fine print">
        BitNet models are not quantized versions of existing models; they must be trained from scratch, which so far has been done at a few billion parameters,
        not hundreds. And the speed only appears with a dedicated kernel: the BitNet 2B4T model card notes that running it through the standard
        transformers library gives speed comparable to, or worse than, full precision. On GPUs there is no ternary tensor-core instruction, so the weights are expanded
        to INT8 or FP16 before the multiply and the gain is memory, not math.
      </Callout>

      <Picture>
        <p>
          Picture two copies of every weight. One is a smooth FP32 number that only the optimizer sees and that drifts a little each step. The other is its shadow on
          a coarse grid, which is what the network actually computes with. QAT is the process of letting the smooth copy drift until the shadow does the job well;
          the straight-through estimator is the string that connects them during the backward pass. When training ends, you throw the smooth copy away and ship the shadow.
        </p>
      </Picture>

      <Quiz
        q="During QAT you notice a latent weight sitting at 0.60 on a grid with levels …, 0.39, 0.65, … Its gradient keeps pointing downward by small amounts. What happens to the weight the network actually uses?"
        choices={[
          "Nothing ever, because the gradient of rounding is zero",
          "It stays at 0.65 for a while, then hops to 0.39 once the latent weight crosses the midpoint 0.52",
          "It moves smoothly from 0.65 toward 0.39 each step",
          "It is clipped to the largest level",
        ]}
        answer={1}
        explain="The straight-through estimator passes the gradient to the latent FP32 weight, which drifts down a little each step. The rounded weight is constant until the latent weight crosses the midpoint between the two levels, then jumps."
      />
      <Quiz
        q="A team serves a 70B model to one user at a time on an H100. They compare 4-bit weights (about 4.25 bits with scales) with a ternary BitNet-style model of the same size, run through an unoptimized path that expands weights to FP16 in HBM before each matmul. Which will decode faster?"
        choices={[
          "Ternary, because 1.58 bits is fewer bytes than 4.25",
          "Neither: decode speed depends only on FLOPs",
          "Probably the 4-bit model with a fused kernel: expanding to FP16 in memory means reading FP16-sized weights, losing the savings",
          "They are identical because both are quantized",
        ]}
        answer={2}
        explain="Decode is memory-bound, so what counts is the bytes actually read from HBM per token. If the ternary weights are expanded to FP16 in memory first, every token reads FP16-sized weights again. Small storage only helps if the kernel reads the small format and converts it on the chip, which is the topic of the next chapter."
      />

      <Recap items={[
        <>Each bit removed doubles the rounding step; below 4 bits, rounding after training changes what a layer computes too much to repair.</>,
        <>QAT uses <strong>fake quantization</strong>: the forward pass computes with rounded weights, while the optimizer updates full-precision latent weights.</>,
        <>The <strong>straight-through estimator</strong> treats rounding as slope 1 in the backward pass (0 where clipped), so gradients reach the latent weights.</>,
        <>A short QAT fine-tune recovers most of the PTQ loss at 4 bits (Gemma 3 QAT, torchao on Llama 3); at 2 bits and below, the network must reorganise and QAT becomes essential.</>,
        <>BitNet b1.58 trains ternary weights from scratch with absmean scaling; matmuls become additions, but the speedup needs dedicated kernels and so far small models.</>,
        <>Fewer bits only means faster decode if the kernel reads the small format directly; tensor cores have no 2-bit or ternary mode.</>,
      ]} />

      <p>Next: <em>Running quantized models fast</em>, because small weights on disk do not make a model fast by themselves: the GPU kernel has to use them well.</p>
    </>
  );
}
