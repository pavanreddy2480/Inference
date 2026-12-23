"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Deterministic "random" numbers (no Math.random: the page is pre-rendered).
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function gauss(r: () => number) {
  const u = Math.max(1e-9, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
/** Laplace-distributed sample: peaky in the middle with long tails, like trained weights. */
function laplace(r: () => number, b = 1) {
  const u = r() - 0.5;
  return -b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u) + 1e-12);
}
/** Symmetric round-to-nearest quantize-dequantize with a given clip value. */
function qdq(x: number, clip: number, bits: number) {
  const qmax = 2 ** (bits - 1) - 1;
  const s = clip / qmax;
  const q = Math.max(-qmax, Math.min(qmax, Math.round(x / s)));
  return q * s;
}
const sqnr = (xs: number[], ys: number[]) => {
  let sig = 0, err = 0;
  xs.forEach((x, i) => { sig += x * x; err += (x - ys[i]) ** 2; });
  return 10 * Math.log10(sig / Math.max(err, 1e-30));
};

/* ----------------------------------------------------------------------------
 * 1. Does the model fit, and how fast can it possibly decode?
 * ------------------------------------------------------------------------- */
const MODELS = [
  { id: "8b", name: "Llama 3 8B", params: 8.03e9 },
  { id: "70b", name: "Llama 3 70B", params: 70.6e9 },
  { id: "405b", name: "Llama 3.1 405B", params: 405e9 },
];
const GPUS = [
  { id: "4090", name: "RTX 4090", mem: 24, bw: 1.008 },
  { id: "h100", name: "H100", mem: 80, bw: 3.35 },
  { id: "h200", name: "H200", mem: 141, bw: 4.8 },
];
const BITS = [
  { v: 16, label: "BF16" },
  { v: 8, label: "8-bit" },
  { v: 4.25, label: "4-bit" },
  { v: 3.25, label: "3-bit" },
  { v: 2.25, label: "2-bit" },
];

function ModelFit() {
  const [m, setM] = useState("70b");
  const [g, setG] = useState("h100");
  const [b, setB] = useState(16);
  const model = MODELS.find((x) => x.id === m)!;
  const gpu = GPUS.find((x) => x.id === g)!;
  const gb = (bits: number) => (model.params * bits) / 8 / 1e9;
  const size = gb(b);
  const n = Math.ceil(size / gpu.mem);
  const n16 = Math.ceil(gb(16) / gpu.mem);
  const scale = 560 / Math.max(gb(16), n16 * gpu.mem);
  const ms = (size / (n * gpu.bw * 1000)) * 1000; // ideal: each GPU reads its share in parallel
  const X0 = 40;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Model" value={m} onChange={setM} options={MODELS.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="GPU" value={g} onChange={setG} options={GPUS.map((x) => ({ value: x.id, label: `${x.name} (${x.mem} GB)` }))} />
        <Choice label="Weights" value={b} onChange={setB} options={BITS.map((x) => ({ value: x.v, label: x.label }))} />
      </div>
      <Svg w={640} h={170} label="The model's weights drawn as a bar against the memory of one or more GPUs">
        <Label x={X0} y={30} anchor="start" size={12} tone="ink" bold>GPU memory ({n16 > 1 ? "boxes = GPUs" : "one GPU"})</Label>
        {Array.from({ length: Math.max(n16, 1) }).map((_, i) => (
          <motion.rect key={i} x={(X0 + i * gpu.mem * scale).toFixed(1)} y={40} width={(gpu.mem * scale - 4).toFixed(1)} height={44} rx={8}
            fill={palette.blue} fillOpacity={0.08} stroke={palette.blue} strokeWidth={1.5}
            initial={false} animate={{ opacity: i < n ? 1 : 0.3 }} />
        ))}
        <motion.rect x={X0} y={52} height={20} rx={5} fill={palette.clay} fillOpacity={0.7}
          initial={false} animate={{ width: Math.max(2, size * scale) }} transition={{ duration: 0.5 }} />
        <Label x={X0} y={110} anchor="start" size={12} tone="clay" bold>weights: {size.toFixed(size < 10 ? 1 : 0)} GB</Label>
        <Label x={X0} y={130} anchor="start" size={12}>{n === 1 ? "fits on one GPU" : `needs ${n} GPUs just for the weights`}{n16 > n ? ` (BF16 needed ${n16})` : ""}</Label>
        <Label x={600} y={110} anchor="end" size={12} tone="ochre" bold>read once per token: ≈ {ms.toFixed(ms < 10 ? 1 : 0)} ms</Label>
        <Label x={600} y={130} anchor="end" size={12}>ceiling ≈ {(1000 / ms).toFixed(0)} tokens/s for one user</Label>
        <Label x={320} y={160} size={11}>Weights only; the KV cache and activations need room too.</Label>
      </Svg>
      <Stats items={[["Bits per weight", `${b}`], ["Weight bytes", `${size.toFixed(1)} GB`], ["GPUs (weights only)", `${n}`], ["vs BF16", `${(16 / b).toFixed(1)}× smaller`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. A worked example by hand: eight weights to INT4.
 * ------------------------------------------------------------------------- */
const W8 = [0.82, -0.31, 0.07, -1.47, 0.45, -0.12, 0.29, -0.66];

function HandWorked() {
  const steps = [
    { title: "Eight weights from a trained layer", text: <>Stored in BF16 these take 8 × 16 = 128 bits. We will store them in INT4: symmetric, 15 usable levels from −7 to +7.</> },
    { title: "Pick the scale from the largest magnitude", text: <>The biggest |w| is 1.47 (the fourth weight). Map it to the top level, 7: <Tex>{"s = 1.47 / 7 = 0.21"}</Tex>. The grey ticks are the 15 values we can now represent: 0, ±0.21, ±0.42, … ±1.47.</> },
    { title: "Divide by s and round", text: <>Each weight is divided by 0.21, then rounded to the nearest whole number. For example 0.82 / 0.21 = 3.90, which rounds to 4. Only these integers are kept.</> },
    { title: "Count the bits", text: <>Eight 4-bit integers (32 bits) plus one 16-bit scale is 48 bits, instead of 128. Share the scale across 128 weights instead of 8 and the cost falls to about 4.1 bits per weight.</> },
    { title: "Read back and measure the error", text: <>Multiply each integer by 0.21 to recover an approximation. Every error is at most half a step (0.105). The mean squared error (MSE) is about 0.004.</> },
    { title: "Now make one weight an outlier", text: <>Change the fourth weight to −4.0. The scale becomes 4.0 / 7 ≈ 0.571, and all seven other weights collapse onto −1, 0 or +1 steps. MSE jumps about 8×. This is the problem the rest of the lesson keeps solving.</> },
  ];
  return (
    <Stepper steps={steps} render={(st) => {
      const w = st === 5 ? W8.map((x, i) => (i === 3 ? -4.0 : x)) : W8;
      const amax = Math.max(...w.map(Math.abs));
      const s = amax / 7;
      const q = w.map((x) => Math.round(x / s));
      const dq = q.map((k) => k * s);
      const mse = w.reduce((a, x, i) => a + (x - dq[i]) ** 2, 0) / w.length;
      const dom = st === 5 ? 4.2 : 1.6;
      const XL = (v: number) => +(320 + (v / dom) * 290).toFixed(1);
      const cx = (i: number) => 150 + i * 60;
      const show = (k: number) => st >= k;
      const rows: [string, (i: number) => string, number, Tone][] = [
        ["weight w", (i) => w[i].toFixed(2), 0, "blue"],
        ["w ÷ s", (i) => (w[i] / s).toFixed(2), 2, "muted"],
        ["stored q", (i) => String(q[i]), 2, "plum"],
        ["read back ŵ", (i) => dq[i].toFixed(2), 4, "clay"],
        ["error", (i) => Math.abs(w[i] - dq[i]).toFixed(2), 4, "ochre"],
      ];
      return (
        <Svg w={640} h={300} label="Eight weights on a number line with the INT4 grid, and a worksheet table of quantized values">
          <line x1={30} x2={610} y1={50} y2={50} stroke={palette.line} strokeWidth={1.5} />
          {(st === 5 ? [-4, -2, 0, 2, 4] : [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]).map((v) => <Label key={v} x={XL(v)} y={78} size={11}>{v}</Label>)}
          {show(1) && Array.from({ length: 15 }, (_, k) => k - 7).map((k) => (
            <line key={k} x1={XL(k * s)} x2={XL(k * s)} y1={40} y2={60} stroke={palette.muted} strokeOpacity={0.6} />
          ))}
          {w.map((x, i) => (
            <circle key={i} cx={XL(x)} cy={50} r={5.5} fill={palette.blue} opacity={st === 1 && Math.abs(x) !== amax ? 0.35 : 0.9} />
          ))}
          {show(4) && dq.map((x, i) => <circle key={"d" + i} cx={XL(x)} cy={50} r={3.5} fill={palette.clay} />)}
          {st === 1 && <circle cx={XL(-amax)} cy={50} r={11} fill="none" stroke={palette.ochre} strokeWidth={2.5} />}
          <Label x={30} y={26} anchor="start" size={12} tone="ink" bold>{show(1) ? `INT4 grid, step s = ${s.toFixed(3)}` : "the weights on a number line"}</Label>
          {rows.map(([name, f, from, tone], r) => (
            <g key={name}>
              <Label x={20} y={124 + r * 30} anchor="start" size={12} tone="ink" bold>{name}</Label>
              {w.map((_, i) => (
                <motion.text key={i} x={cx(i)} y={124 + r * 30} textAnchor="middle" fontSize={13} fill={palette[tone]}
                  fontFamily="var(--font-code)" initial={false} animate={{ opacity: show(from) ? 1 : 0 }} transition={{ delay: i * 0.04 }}>
                  {f(i)}
                </motion.text>
              ))}
            </g>
          ))}
          <line x1={20} x2={620} y1={104} y2={104} stroke={palette.line} strokeOpacity={0.5} />
          {show(3) && st < 5 && <Label x={620} y={282} anchor="end" size={12} tone="sage" bold>48 bits instead of 128 (2.7× smaller)</Label>}
          {show(4) && <Label x={20} y={282} anchor="start" size={12} tone="ochre" bold>MSE ≈ {mse.toFixed(4)}</Label>}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Clipping: trade a little clipping error for much less rounding error.
 * ------------------------------------------------------------------------- */
const CLIP_DATA = (() => {
  const r = lcg(7);
  return Array.from({ length: 4000 }, () => laplace(r, 1));
})();
const CLIP_AMAX = Math.max(...CLIP_DATA.map(Math.abs));

function errParts(clipFrac: number, bits: number) {
  const clip = clipFrac * CLIP_AMAX;
  let rnd = 0, clp = 0, nclip = 0;
  for (const x of CLIP_DATA) {
    const e = (x - qdq(x, clip, bits)) ** 2;
    if (Math.abs(x) > clip) { clp += e; nclip++; } else rnd += e;
  }
  const n = CLIP_DATA.length;
  return { rnd: rnd / n, clp: clp / n, tot: (rnd + clp) / n, frac: nclip / n };
}

function ClipTradeoff() {
  const [bits, setBits] = useState(4);
  const [c, setC] = useState(1);
  const curve = useMemo(() => Array.from({ length: 48 }, (_, i) => {
    const f = 0.06 + (i / 47) * 0.94;
    return { f, ...errParts(f, bits) };
  }), [bits]);
  const cur = errParts(c, bits);
  const best = curve.reduce((a, p) => (p.tot < a.tot ? p : a));
  const full = errParts(1, bits);
  const qmax = 2 ** (bits - 1) - 1;
  const clip = c * CLIP_AMAX;
  const s = clip / qmax;

  // histogram (top panel)
  const W = 640, L = 50, R = 20;
  const XH = (v: number) => +(L + ((v + CLIP_AMAX) / (2 * CLIP_AMAX)) * (W - L - R)).toFixed(1);
  const NB = 60;
  const hist = useMemo(() => {
    const h = new Array(NB).fill(0);
    for (const x of CLIP_DATA) h[Math.min(NB - 1, Math.floor(((x + CLIP_AMAX) / (2 * CLIP_AMAX)) * NB))]++;
    return h;
  }, []);
  const hmax = Math.max(...hist);
  const bw = (W - L - R) / NB;
  // MSE curve (bottom panel), log y
  const ys = curve.flatMap((p) => [p.tot, Math.max(p.rnd, 1e-6), Math.max(p.clp, 1e-6)]);
  const ylo = Math.log10(Math.max(1e-6, Math.min(...curve.map((p) => p.tot)) / 8)), yhi = Math.log10(Math.max(...ys) * 1.5);
  const XC = (f: number) => +(L + ((f - 0.06) / 0.94) * (W - L - R)).toFixed(1);
  const YC = (v: number) => +(300 - ((Math.log10(Math.max(v, 10 ** ylo)) - ylo) / (yhi - ylo)) * 120).toFixed(1);
  const path = (k: "tot" | "rnd" | "clp") => curve.map((p, i) => `${i ? "L" : "M"} ${XC(p.f)} ${YC(p[k])}`).join(" ");
  return (
    <div>
      <Choice label="Bits" value={bits} onChange={setBits} options={[{ value: 3, label: "3-bit" }, { value: 4, label: "4-bit" }, { value: 8, label: "8-bit" }]} />
      <Svg w={W} h={330} label="Top: histogram of 4000 weights with the quantization grid and clipped regions. Bottom: error versus clipping range">
        <Label x={L} y={16} anchor="start" size={12} tone="ink" bold>4,000 weights (bell-shaped with long tails) and the {2 * qmax + 1}-level grid</Label>
        <rect x={XH(-CLIP_AMAX)} y={24} width={Math.max(0, XH(-clip) - XH(-CLIP_AMAX))} height={110} fill={palette.ochre} fillOpacity={0.12} />
        <rect x={XH(clip)} y={24} width={Math.max(0, XH(CLIP_AMAX) - XH(clip))} height={110} fill={palette.ochre} fillOpacity={0.12} />
        {hist.map((h, i) => (
          <rect key={i} x={(L + i * bw).toFixed(1)} y={(134 - (h / hmax) * 100).toFixed(1)} width={(bw - 1).toFixed(1)} height={((h / hmax) * 100).toFixed(1)} fill={palette.blue} fillOpacity={0.55} />
        ))}
        {bits < 8 && Array.from({ length: 2 * qmax + 1 }, (_, k) => k - qmax).map((k) => (
          <line key={k} x1={XH(k * s)} x2={XH(k * s)} y1={24} y2={138} stroke={palette.clay} strokeWidth={1.2} strokeOpacity={0.8} />
        ))}
        {bits === 8 && <Label x={W - R} y={40} anchor="end" size={11} tone="clay">255 grid lines: too dense to draw</Label>}
        <line x1={L} x2={W - R} y1={138} y2={138} stroke={palette.line} />
        <Label x={XH(clip)} y={152} size={11} tone="ochre" bold>{c < 0.97 ? "clip" : ""}</Label>
        <Label x={XH(-clip)} y={152} size={11} tone="ochre" bold>{c < 0.97 ? "clip" : ""}</Label>
        {/* bottom panel */}
        <Label x={L} y={170} anchor="start" size={12} tone="ink" bold>Mean squared error vs where you clip (log scale)</Label>
        <path d={path("rnd")} fill="none" stroke={palette.blue} strokeWidth={1.6} strokeDasharray="5 4" />
        <path d={path("clp")} fill="none" stroke={palette.ochre} strokeWidth={1.6} strokeDasharray="5 4" />
        <path d={path("tot")} fill="none" stroke={palette.clay} strokeWidth={2.4} />
        <line x1={L} x2={W - R} y1={300} y2={300} stroke={palette.line} />
        <circle cx={XC(best.f)} cy={YC(best.tot)} r={4} fill="none" stroke={palette.sage} strokeWidth={2} />
        <motion.circle initial={false} animate={{ cx: XC(c), cy: YC(cur.tot) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={L} y={318} anchor="start" size={11}>clip at 6% of max</Label>
        <Label x={W - R} y={318} anchor="end" size={11}>clip at max (no clipping)</Label>
        <Label x={W - R} y={190} anchor="end" size={11} tone="blue">- - rounding error</Label>
        <Label x={W - R} y={206} anchor="end" size={11} tone="ochre">- - clipping error</Label>
        <Label x={W - R} y={222} anchor="end" size={11} tone="clay">— total</Label>
      </Svg>
      <div className="mt-3"><Slider label="Clip range (of max |w|)" value={c} min={0.06} max={1} step={0.01} onChange={setC} format={(v) => `${Math.round(v * 100)}%`} /></div>
      <Stats items={[["Values clipped", `${(cur.frac * 100).toFixed(1)}%`], ["MSE vs no clipping", `${(cur.tot / full.tot).toFixed(2)}×`], ["Best clip (green ring)", `${Math.round(best.f * 100)}% of max`], ["Best MSE vs no clipping", `${(best.tot / full.tot).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Activations: outlier channels, and which scales can be used in a matmul.
 * ------------------------------------------------------------------------- */
const T = 8, C = 16;
const ACT = (() => {
  const r = lcg(11);
  return Array.from({ length: T }, () => Array.from({ length: C }, (_, c) => {
    const g = gauss(r);
    if (c === 3) return 58 + 8 * g;
    if (c === 11) return -42 - 6 * g;
    return 0.9 * g;
  }));
})();
type Gran = "tensor" | "token" | "channel";

function ActHeat() {
  const [gran, setGran] = useState<Gran>("tensor");
  const scaleOf = (t: number, c: number) => {
    if (gran === "tensor") return Math.max(...ACT.flat().map(Math.abs));
    if (gran === "token") return Math.max(...ACT[t].map(Math.abs));
    return Math.max(...ACT.map((row) => Math.abs(row[c])));
  };
  const dq = ACT.map((row, t) => row.map((x, c) => qdq(x, scaleOf(t, c), 8)));
  const ordX: number[] = [], ordY: number[] = [];
  ACT.forEach((row, t) => row.forEach((x, c) => { if (c !== 3 && c !== 11) { ordX.push(x); ordY.push(dq[t][c]); } }));
  const db = sqnr(ordX, ordY);
  const stepNormal = scaleOf(0, 0) / 127;
  const cell = 36, X0 = 60, Y0 = 40;
  return (
    <div>
      <Choice label="One INT8 scale per" value={gran} onChange={setGran}
        options={[{ value: "tensor", label: "whole tensor" }, { value: "token", label: "token (row)" }, { value: "channel", label: "channel (column)" }]} />
      <Svg w={640} h={392} label="Heatmap of activations, 8 tokens by 16 channels, coloured by quantization error">
        <Label x={X0 + (C * cell) / 2} y={22} size={12} tone="ink" bold>channels (hidden dimensions) →</Label>
        <text transform={`translate(26 ${Y0 + (T * cell) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>tokens →</text>
        {ACT.map((row, t) => row.map((x, c) => {
          const err = Math.abs(x - dq[t][c]);
          const bad = Math.min(1, err / 0.2);
          return (
            <g key={`${t}-${c}`}>
              <motion.rect x={X0 + c * cell} y={Y0 + t * cell} width={cell - 2} height={cell - 2} rx={4}
                initial={false} animate={{ fill: bad > 0.15 ? palette.clay : palette.sage, fillOpacity: +(0.12 + 0.55 * (bad > 0.15 ? bad : 0.4)).toFixed(3) }}
                stroke={c === 3 || c === 11 ? palette.plum : palette.line} strokeWidth={c === 3 || c === 11 ? 1.6 : 0.6} />
              <text x={X0 + c * cell + (cell - 2) / 2} y={Y0 + t * cell + cell / 2 + 3} textAnchor="middle" fontSize={11} fill={palette.ink}>
                {Math.abs(x) >= 10 ? x.toFixed(0) : x.toFixed(1)}
              </text>
            </g>
          );
        }))}
        <Label x={X0 + 3 * cell + cell / 2} y={Y0 + T * cell + 16} size={11} tone="plum" bold>outlier</Label>
        <Label x={X0 + 11 * cell + cell / 2} y={Y0 + T * cell + 16} size={11} tone="plum" bold>outlier</Label>
        <rect x={X0} y={Y0 + T * cell + 34} width={14} height={14} rx={3} fill={palette.sage} fillOpacity={0.35} />
        <Label x={X0 + 20} y={Y0 + T * cell + 45} anchor="start" size={11}>small error</Label>
        <rect x={X0 + 120} y={Y0 + T * cell + 34} width={14} height={14} rx={3} fill={palette.clay} fillOpacity={0.6} />
        <Label x={X0 + 140} y={Y0 + T * cell + 45} anchor="start" size={11}>error ≥ 0.2 (a typical value is about 1)</Label>
        <Label x={X0 + C * cell} y={Y0 + T * cell + 45} anchor="end" size={11} tone={gran === "channel" ? "clay" : "sage"} bold>
          {gran === "channel" ? "✗ scale sits on the summed dimension" : "✓ scale factors out of X·W"}
        </Label>
      </Svg>
      <Stats items={[["INT8 step for ordinary values", gran === "channel" ? "≈ 0.02" : stepNormal.toFixed(2)], ["SQNR, ordinary channels", `${db.toFixed(0)} dB`], ["Usable in a fast matmul?", gran === "channel" ? "not directly" : "yes"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Granularity: one scale per tensor, row, or group.
 * ------------------------------------------------------------------------- */
const GR = 8, GC = 512;
const GW = (() => {
  const r = lcg(23);
  const m = Array.from({ length: GR }, () => Array.from({ length: GC }, () => laplace(r, 0.02)));
  [[1, 37], [1, 300], [4, 130], [6, 451]].forEach(([i, j]) => { m[i][j] = (j % 2 ? -1 : 1) * 0.6; });
  return m;
})();
const GRANS = [
  { id: "tensor", label: "per tensor", g: GR * GC },
  { id: "row", label: "per row", g: GC },
  { id: "g128", label: "group 128", g: 128 },
  { id: "g64", label: "group 64", g: 64 },
  { id: "g32", label: "group 32", g: 32 },
];

function Granularity() {
  const [id, setId] = useState("row");
  const gsel = GRANS.find((x) => x.id === id)!;
  const res = useMemo(() => {
    const scales: number[][] = [];
    const xs: number[] = [], ys: number[] = [];
    const tmax = Math.max(...GW.flat().map(Math.abs));
    for (let i = 0; i < GR; i++) {
      const row: number[] = [];
      for (let j0 = 0; j0 < GC; j0 += Math.min(gsel.g, GC)) {
        const seg = GW[i].slice(j0, j0 + Math.min(gsel.g, GC));
        const amax = gsel.id === "tensor" ? tmax : Math.max(...seg.map(Math.abs));
        row.push(amax);
        seg.forEach((x) => { xs.push(x); ys.push(qdq(x, amax, 4)); });
      }
      scales.push(row);
    }
    return { scales, db: sqnr(xs, ys) };
  }, [gsel]);
  const cellW = 9, X0 = 36, Y0 = 34, rowH = 24;
  const gCells = Math.min(gsel.g, GC) / 8; // each drawn cell = 8 weights
  const lo = Math.log10(0.03), hi = Math.log10(0.6);
  const shade = (a: number) => Math.min(1, Math.max(0, (Math.log10(a) - lo) / (hi - lo)));
  const bpw = 4 + 16 / gsel.g;
  const realBpw = gsel.id === "row" ? 4 + 16 / 8192 : gsel.id === "tensor" ? 4 : bpw;
  return (
    <div>
      <Choice value={id} onChange={setId} options={GRANS.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={640} h={270} label="A weight matrix with blocks that share one scale, shaded by how large that scale is">
        <Label x={X0} y={20} anchor="start" size={12} tone="ink" bold>8 rows × 512 weights (each cell = 8 weights); darker = larger scale = coarser grid</Label>
        {res.scales.map((row, i) => row.map((a, k) => {
          const wCells = gsel.id === "tensor" ? 64 : gCells;
          const x = X0 + k * wCells * cellW;
          return (
            <motion.rect key={`${id}-${i}-${k}`} x={x} y={Y0 + i * rowH} width={wCells * cellW - 2} height={rowH - 4} rx={3}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: (i * row.length + k) * 0.002 }}
              fill={palette.clay} fillOpacity={+(0.12 + 0.7 * shade(a)).toFixed(3)} stroke={palette.clay} strokeOpacity={0.5} strokeWidth={0.8} />
          );
        }))}
        {GW.flatMap((row, i) => row.map((x, j) => Math.abs(x) >= 0.5 ? (
          <circle key={`o${i}-${j}`} cx={+(X0 + (j / 8) * cellW + 4).toFixed(1)} cy={Y0 + i * rowH + (rowH - 4) / 2} r={4.5} fill={palette.plum} stroke="var(--card-strong)" strokeWidth={1.2} />
        ) : null))}
        <circle cx={X0 + 6} cy={Y0 + GR * rowH + 18} r={4.5} fill={palette.plum} />
        <Label x={X0 + 16} y={Y0 + GR * rowH + 22} anchor="start" size={11}>outlier weight (30× the typical size)</Label>
        <Label x={604} y={Y0 + GR * rowH + 22} anchor="end" size={11}>{gsel.id === "tensor" ? "1 scale" : `${res.scales.length * res.scales[0].length} scales`} for these 4,096 weights</Label>
      </Svg>
      <Stats items={[
        ["INT4 SQNR (higher is better)", `${res.db.toFixed(1)} dB`],
        ["Bits per weight (16-bit scales)", realBpw.toFixed(realBpw < 4.01 ? 3 : 3)],
        ["Scale overhead, 70B model", `${((70.6e9 * (realBpw - 4)) / 8 / 1e9).toFixed(2)} GB`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Weights are synthetic (Laplace-shaped, four planted outliers). &ldquo;Per row&rdquo; bits assume a real 8,192-wide row.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. What to quantize: weight-only vs weights and activations, by batch size.
 * ------------------------------------------------------------------------- */
const SCHEMES = [
  { id: "bf16", name: "BF16 (no quantization)", bits: 16, peak: 989e12 },
  { id: "w8a16", name: "W8A16: 8-bit weights, BF16 math", bits: 8, peak: 989e12 },
  { id: "w4a16", name: "W4A16: 4-bit weights, BF16 math", bits: 4.25, peak: 989e12 },
  { id: "w8a8", name: "W8A8 FP8: 8-bit weights and activations", bits: 8, peak: 1979e12 },
];

function SchemeRace() {
  const [lb, setLb] = useState(0);
  const B = 2 ** lb;
  const P = 8.03e9;
  const rows = SCHEMES.map((s) => {
    const tm = (P * s.bits) / 8 / 3.35e12;
    const tc = (2 * P * B) / s.peak;
    return { ...s, tm, tc, t: Math.max(tm, tc) };
  });
  const tmaxAll = Math.max(...rows.map((r) => r.t));
  const best = rows.reduce((a, r) => (r.t < a.t ? r : a));
  const L = 210, BW = 290;
  return (
    <div>
      <Svg w={640} h={250} label="Time per decode step on an H100 for four quantization schemes at the chosen batch size">
        <Label x={L} y={18} anchor="start" size={12} tone="ink" bold>time per decode step (bar), tokens/s for the whole batch (right)</Label>
        {rows.map((r, i) => {
          const y = 36 + i * 50;
          const memBound = r.tm >= r.tc;
          return (
            <g key={r.id}>
              <Label x={L - 10} y={y + 17} anchor="end" size={12} tone="ink" bold={r.id === best.id}>{r.name.split(":")[0]}</Label>
              <Label x={L - 10} y={y + 32} anchor="end" size={11}>{r.name.includes(":") ? r.name.split(": ")[1] : "16-bit everything"}</Label>
              <rect x={L} y={y + 4} width={BW} height={26} rx={6} fill={palette.sunken} />
              <motion.rect x={L} y={y + 4} height={26} rx={6} fill={memBound ? palette.ochre : palette.clay} fillOpacity={0.7}
                initial={false} animate={{ width: Math.max(3, (r.t / tmaxAll) * BW) }} transition={{ duration: 0.5 }} />
              <Label x={L + BW + 10} y={y + 15} anchor="start" size={12} tone="ink" bold>{(r.t * 1000).toFixed(2)} ms</Label>
              <Label x={L + BW + 10} y={y + 30} anchor="start" size={11}>{(B / r.t).toFixed(0)} tok/s · {memBound ? "memory" : "compute"}</Label>
            </g>
          );
        })}
        <rect x={L} y={238} width={12} height={10} rx={2} fill={palette.ochre} fillOpacity={0.7} />
        <Label x={L + 16} y={247} anchor="start" size={11}>waiting on weight bytes</Label>
        <rect x={L + 170} y={238} width={12} height={10} rx={2} fill={palette.clay} fillOpacity={0.7} />
        <Label x={L + 186} y={247} anchor="start" size={11}>waiting on tensor cores</Label>
      </Svg>
      <div className="mt-3"><Slider label="Batch (tokens per step)" value={lb} min={0} max={10} onChange={setLb} format={() => String(B)} /></div>
      <p className="mt-2 text-center text-sm font-medium text-ink">At batch {B}, the fastest is {best.name.split(":")[0]}.</p>
      <p className="mt-1 text-center text-xs text-muted">Llama 3 8B on one H100 (3.35 TB/s, 989 TFLOP/s BF16, 1,979 FP8). Ideal roofline times: weight reads only, no KV cache, no dequantization overhead.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. What it costs in quality: published perplexities for plain rounding.
 * ------------------------------------------------------------------------- */
function Quality() {
  const [m, setM] = useState("l7");
  const data: Record<string, { items: { label: string; value: number; tone: Tone; note?: string }[]; log?: boolean; src: string }> = {
    l7: { src: "Llama-2-7B, WikiText-2 perplexity, from the AWQ paper (Lin et al., 2024).", items: [
      { label: "FP16", value: 5.47, tone: "sage" },
      { label: "INT4, groups of 128, round-to-nearest", value: 5.73, tone: "ochre" },
      { label: "INT3, groups of 128, round-to-nearest", value: 6.66, tone: "clay" },
    ] },
    l70: { src: "Llama-2-70B, WikiText-2 perplexity, from the AWQ paper.", items: [
      { label: "FP16", value: 3.32, tone: "sage" },
      { label: "INT4, groups of 128, round-to-nearest", value: 3.46, tone: "ochre" },
      { label: "INT3, groups of 128, round-to-nearest", value: 3.98, tone: "clay" },
    ] },
    opt: { log: true, src: "OPT-175B, WikiText-2 perplexity, one scale per row, from the GPTQ paper (Frantar et al., 2023).", items: [
      { label: "FP16", value: 8.34, tone: "sage" },
      { label: "INT4, per-row, round-to-nearest", value: 10.54, tone: "ochre" },
      { label: "INT3, per-row, round-to-nearest", value: 7300, tone: "clay", note: "the model outputs gibberish" },
    ] },
  };
  const d = data[m];
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "l7", label: "Llama-2-7B" }, { value: "l70", label: "Llama-2-70B" }, { value: "opt", label: "OPT-175B (per-row)" }]} />
      <div className="mt-4">
        <Bars key={m} log={d.log} items={d.items} format={(v) => (v >= 100 ? v.toLocaleString("en-US") : v.toFixed(2))} />
      </div>
      <p className="mt-3 text-center text-xs text-muted">{d.src} Lower is better.</p>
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
        The last two lessons changed the design of a model before it was trained. Now take a model that already exists and ask: can it be made cheaper to read? Llama 3 70B has 70.6 billion weights. Stored in BF16, two bytes each, that is about 141 GB: more than one 80 GB H100 can hold.
        And recall from <em>Why decode is memory-bound</em> that every generated token reads <em>all</em> of those bytes. At 3.35 TB/s,
        that is about 42 ms per token on one H100, before any other work.
      </p>
      <p>
        So here is the question that drives this whole lesson: <strong>do the weights really need 16 bits each?</strong> If we could store each weight
        in 4 bits instead, the model would shrink to about 37 GB, fit on one GPU, and every token would read a quarter of the bytes.
        Storing numbers with fewer bits is called <strong>quantization</strong>. This chapter builds the idea from a hand-worked example up to
        the choices real systems make: how to pick the grid, how many numbers share it, which tensors to quantize, and what it costs in quality.
      </p>

      <h2>Fewer bits, fewer bytes, faster tokens</h2>
      <p>
        Start with the payoff, because it explains why people go to so much trouble. Pick a model, a GPU and a weight format below. The bar is the weights;
        the boxes are GPU memory. The number on the right is the <em>ceiling</em> on decode speed for one user: weight bytes divided by bandwidth.
      </p>
      <Figure title="From two GPUs to one" caption="Pick Llama 3 70B on an H100 and step the weights from BF16 down to 4-bit. Watch the bar drop from two GPUs to one, and the time per token fall roughly in proportion to the bits.">
        <ModelFit />
      </Figure>
      <p>
        Two separate wins hide in that figure. <strong>Capacity</strong>: fewer GPUs to hold the model, or room left over for a bigger KV cache and more users.
        <strong> Speed</strong>: decode at small batch sizes is limited by reading weights, so time per token scales with bytes per weight.
        Both come from the same place: fewer bits per weight. The catch is that each weight becomes slightly wrong, and the rest of this chapter is about keeping
        &ldquo;slightly&rdquo; small.
      </p>
      <p>
        This is what &ldquo;slightly wrong&rdquo; looks like. The bars on the left are the exact weights. On the right, each one is rounded to the nearest level that its bits allow:
      </p>
      <Picture3D scene="rounding" title="Fewer bits mean fewer places to stop" caption="Drag from 16 bits down to 2. Down to 4 bits the shape hardly changes. At 2 bits, many different weights end up at the same height." />

      <h2>Quantizing eight weights by hand</h2>
      <p>
        You met the basic recipe in <em>Integer formats</em>: choose a <strong>scale</strong> <Tex>{"s"}</Tex>, divide, round to the nearest integer, and multiply
        back by <Tex>{"s"}</Tex> when you need the value. Let&apos;s do it once more on real-looking numbers and keep track of every bit, because the same worksheet
        underlies every method in this lesson.
      </p>
      <Figure title="Eight weights share one scale" caption="Step through the worksheet. Notice which rows are stored (only q and the one scale), and watch what one outlier does to everyone else in step 6.">
        <HandWorked />
      </Figure>
      <Tex block>{"q = \\operatorname{clamp}\\!\\Big(\\operatorname{round}\\big(\\tfrac{w}{s}\\big),\\,-q_{\\max},\\,q_{\\max}\\Big), \\qquad \\hat w = s\\,q, \\qquad s = \\frac{\\text{clip}}{q_{\\max}}"}</Tex>
      <p>
        Two numbers decide the quality: the number of levels (set by the bits: <Tex>{"q_{\\max} = 7"}</Tex> for INT4, 127 for INT8) and the <strong>clip range</strong>, the
        largest magnitude the grid can reach. So far we set the clip range to the largest weight, which is called <strong>absmax</strong> scaling. That choice is not always best.
      </p>

      <h2>Where to put the edges: clipping</h2>
      <p>
        Trained weights are bell-shaped with long thin tails: most sit near zero, a few wander far out. Absmax stretches the grid to reach the farthest one, so the
        crowded middle gets coarse steps. The alternative is to <strong>clip</strong>: set the range smaller than the maximum, accept that the rare tail values get clamped to
        the edge (a big error for a few), and in exchange get finer steps for everyone else (a small error for the many).
      </p>
      <Analogy title="Think of it like a camera exposure">
        <p>
          Photographing a room with a bright lamp in it: expose for the lamp and the whole room comes out dark and muddy; expose for the room and the lamp
          becomes a white blob. Most photographers let a few highlights blow out to get the room right. Clipping does the same with numbers: the &ldquo;exposure&rdquo;
          is the clip range, the room is the bulk of the weights, and the lamp is the tail. The analogy breaks in one place: in a model, some of those &ldquo;lamps&rdquo;
          matter a lot (you will meet them shortly), so you cannot always blow them out.
        </p>
      </Analogy>
      <Figure title="Clip a little to round better" caption="Drag the clip range down from 100%. The blue dashed rounding error falls, the ochre clipping error rises, and their sum (red) has a minimum well inside the maximum. Switch to 8-bit: with 255 levels the best clip moves out toward the max. Data are synthetic.">
        <ClipTradeoff />
      </Figure>
      <p>
        Real toolkits search for that minimum automatically: try a few dozen clip ranges per tensor or group and keep the one with the lowest error. The fewer the bits,
        the more it pays, because rounding error grows with the step size while clipping error does not depend on bits at all.
      </p>

      <h2>How many numbers share a scale</h2>
      <p>
        Clipping softens the harm done by an outlier. There is a second way: let fewer numbers share the outlier&apos;s scale, so that it spoils the steps of only
        a few neighbours. How many numbers share one scale is called the <strong>granularity</strong>, and it is a ladder:
      </p>
      <ul>
        <li><strong>Per tensor</strong>: one scale for the whole matrix. Almost free, but any outlier anywhere coarsens everything.</li>
        <li><strong>Per channel</strong> (per output row): one scale per row. The standard for 8-bit weights.</li>
        <li><strong>Per group</strong>: one scale per block of consecutive weights along the row, usually 32 to 128. The standard for 4-bit weights; the GGUF files that people run on laptops, which you will meet in
          <em> llama.cpp and GGUF</em>, use groups of 32.</li>
      </ul>
      <Figure title="Smaller groups, less damage" caption="Choose a granularity and watch the dark (coarse) region shrink around the purple outliers. Then read the cost: each step down halves the blast radius of an outlier but adds scale bytes.">
        <Granularity />
      </Figure>
      <p>
        The cost is easy to compute. A 16-bit scale shared by <Tex>{"g"}</Tex> weights adds <Tex>{"16/g"}</Tex> bits per weight: 0.125 bits at <Tex>{"g = 128"}</Tex>,
        0.5 bits at <Tex>{"g = 32"}</Tex>. Groups of 128 are the most common default for 4-bit weights. If each group also stores a 16-bit zero-point, that is 0.25 bits, which is why the earlier calculator used 4.25 bits rather than 4.
      </p>
      <Picture>
        <p>
          Picture every tensor as a field of numbers tiled by small rulers. Each ruler has the same few tick marks (set by the bits) and is stretched just far enough to
          reach the biggest number on its own tile. Quantization quality is about choosing how big the tiles are and how far to stretch each ruler; the bytes are the
          ticks plus one label per ruler.
        </p>
      </Picture>

      <h2>Weights are easy, activations are not</h2>
      <p>
        So far we quantized <strong>weights</strong>: fixed numbers you can study offline for as long as you like. The other inputs to every matmul are the
        <strong> activations</strong>, the values flowing between layers, which change with every token. They behave very differently.
        In large language models a handful of hidden dimensions (<em>channels</em>) carry values tens or even a hundred times larger than the rest, and they do it
        for almost <em>every token</em>. Dettmers and colleagues (LLM.int8(), 2022) found these outlier features appear systematically once models pass about 6.7B parameters;
        the SmoothQuant authors measured outliers about 100× larger than typical activation values.
      </p>
      <p>
        That matters because of where a scale can go. In <Tex>{"Y = XW"}</Tex>, each output is a sum over the channel dimension. A scale per <em>token</em> (a row of <Tex>{"X"}</Tex>)
        or per <em>output column</em> of <Tex>{"W"}</Tex> is constant within each sum and factors out, exactly as in <em>Integer formats</em>. A scale per <em>input channel</em> changes
        inside the sum, so it cannot be pulled out, and the fast integer matmul no longer works.
      </p>
      <Figure title="One hot token spoils the whole scale" caption="Each cell is one activation value; red cells are badly rounded. Start with one scale for the whole tensor, then try one per token: nothing improves, because every token contains the outliers. Per channel fixes the error but puts the scales on the summed dimension.">
        <ActHeat />
      </Figure>
      <Callout>
        A scale is cheap to apply only if it is constant along the dimension the matmul sums over. Weight scales go per output row (a kernel can also use groups along the row, if it applies each scale to its own slice of the sum); activation scales go per token.
        Activation outliers live in <em>channels</em>, the one direction neither can follow. That single fact is why INT8 activations are hard, and it motivates SmoothQuant
        and rotations in <em>Rounding cleverly: GPTQ, AWQ, SmoothQuant</em>.
      </Callout>

      <h2>What to quantize, and when it pays</h2>
      <p>
        Each matmul has two inputs, so there are two families of schemes, named by the bits of each: <strong>W</strong> for weights, <strong>A</strong> for activations.
      </p>
      <ul>
        <li><strong>Weight-only</strong>, such as W4A16 or W8A16. Weights are stored small and expanded back to BF16 inside the kernel, right before the tensor cores multiply.
          The arithmetic is still BF16, so the only gain is bytes, which is exactly what memory-bound decode needs.</li>
        <li><strong>Weights and activations</strong>, such as W8A8 (INT8 or FP8). Both inputs are 8-bit, so the matmul runs on the 8-bit tensor cores at twice the BF16 rate.
          Activations get a scale per token, computed on the fly (<Term tip="Scale computed from each token's actual values at run time. Accurate, but costs a small reduction per token.">dynamic</Term>)
          or fixed ahead of time from sample data (<Term tip="Scale measured once on calibration data and frozen. Free at run time, but a surprising input can overflow it.">static</Term>).</li>
        <li><strong>The KV cache</strong> is a third target, with its own tricks, covered in <em>KV cache quantization</em>.</li>
      </ul>
      <Figure title="The best scheme depends on the batch" caption="Drag the batch size up from 1. At small batches the 4-bit weight-only scheme wins (fewest bytes). Past roughly 150 tokens the BF16 math becomes the limit and W8A8 FP8, the only scheme with faster arithmetic, takes over.">
        <SchemeRace />
      </Figure>
      <p>
        This is the roofline from <em>The roofline model</em> again. A decode step with batch <Tex>{"B"}</Tex> does about <Tex>{"2B"}</Tex> FLOPs per weight. Weight-only
        quantization moves the memory roof; only low-bit activations move the compute roof. Chat serving at modest batch sizes lives on the left of the figure, which is why
        W4A16 is so popular for it; high-throughput serving and prefill live on the right, which is why FP8 W8A8 is the default on H100-class GPUs. The real kernels behind
        both, and why W4A16 gets slower at large batches than this ideal picture shows, are the topic of <em>Running quantized models fast</em>.
      </p>
      <DataTable
        head={["Scheme", "Bytes per weight", "Matmul runs in", "Helps most"]}
        rows={[
          ["BF16", "2", "BF16 tensor cores", "baseline"],
          ["W8A16 (INT8 weights)", "1 + scales", "BF16 (after expanding)", "decode, small batch"],
          ["W4A16 (INT4 weights, groups of 128)", "≈ 0.53", "BF16 (after expanding)", "decode, small batch; fitting in memory"],
          ["W8A8 (INT8 or FP8)", "1", "8-bit tensor cores, 2× BF16 rate", "prefill and large-batch decode"],
          ["W4A4 (FP4 on Blackwell)", "≈ 0.56", "4-bit tensor cores", "both, if accuracy holds"],
        ]}
      />
      <Quiz
        q="A chat service runs Llama 3 70B on H100s at batch 4. Moving from BF16 to W4A16 roughly does what to the time per decode step?"
        choices={[
          "Nothing: the matmuls still run in BF16",
          "Cuts it by about 3–4×, because the step is limited by reading weight bytes",
          "Cuts it by about 2×, because INT4 math is twice as fast as INT8",
          "Makes it slower, because weights must be expanded",
        ]}
        answer={1}
        explain="At batch 4 a decode step is deep in the memory-bound region: about 4 FLOPs per weight, far below the H100's ridge of about 295. Time ≈ bytes ÷ bandwidth, and 4.25-bit weights are about 3.8× fewer bytes than 16-bit ones. The BF16 arithmetic was never the bottleneck. Expanding the weights does cost something, but good kernels hide it at small batches."
      />

      <h2>What it costs in quality</h2>
      <p>
        Quantization error is measured where it matters, at the model&apos;s output. The usual quick check is <strong>perplexity</strong> on a held-out text such as WikiText-2:
        roughly, how surprised the model is by each next token (lower is better; a change of a few hundredths is usually invisible, a change of 1 is serious).
        Serious evaluations add task accuracy (MMLU, GSM8K, code benchmarks), because perplexity can hide damage to reasoning or rare skills.
      </p>
      <Figure title="Small groups keep the quality" caption="Switch between models. Plain rounding with groups of 128 costs little at 4 bits and noticeably more at 3. Then look at OPT-175B with one scale per row: 4-bit hurts, and 3-bit destroys the model (log scale).">
        <Quality />
      </Figure>
      <p>
        Three lessons hide in those bars. Eight bits with sensible scales is close to free. Four bits works, but only with small groups or with smarter rounding. And the cliff
        below 4 bits is steep for plain round-to-nearest. The next chapters push on exactly these edges: better number formats for the grid, better rounding that uses data
        from the model, and training that expects the rounding.
      </p>
      <Callout kind="warn" title="What this picture leaves out">
        Small weight error is not the goal; unchanged outputs are. Two quantizations with the same average weight error can differ a lot in perplexity, because some weights are
        multiplied by large activations and matter more. Also, some layers are much more sensitive than others: embeddings, the final output projection, and often the first and
        last transformer blocks are commonly left in higher precision.
      </Callout>
      <Quiz
        q="Why does clipping help more at 3 bits than at 8 bits?"
        choices={[
          "Clipping error is larger at 8 bits",
          "Rounding error grows with the step size, so at 3 bits there is much more rounding error to trade away; clipping error does not depend on the bits",
          "8-bit formats cannot be clipped",
          "At 3 bits there are no outliers",
        ]}
        answer={1}
        explain="With 7 levels the steps are huge and rounding error dominates, so shrinking the range buys a lot. With 255 levels rounding error is already tiny and clipping the tail mostly adds error, so the best clip sits near the maximum."
      />
      <Quiz
        q="Activation outliers sit in a few fixed channels of every token. Why can't you give each channel its own INT8 scale and be done?"
        choices={[
          "INT8 has too few levels for per-channel scales",
          "It would use too much memory",
          "Channels are the dimension the matmul sums over, so a per-channel scale does not factor out of the sum and the integer matmul breaks",
          "Per-channel scales only work for weights in FP8",
        ]}
        answer={2}
        explain="In Y = XW each output sums over channels. A scale per token or per output column is constant within that sum and can be applied once at the end. A per-input-channel scale differs inside the sum, so you would have to rescale every product. The fix (SmoothQuant) is to move that per-channel scale into the weights instead."
      />

      <Recap items={[
        <>Decode reads every weight per token, so bits per weight set both the memory footprint and the speed ceiling: 4-bit weights are about 3.8× fewer bytes than BF16.</>,
        <>Quantizing is divide by a scale, round, clamp; reading back is multiply. Only the small integers and the shared scales are stored.</>,
        <>Clipping trades a little error on rare tail values for finer steps everywhere else; it pays most at low bit widths.</>,
        <>Weights are tame; activations have outlier channels in every token. Scales must be constant along the summed dimension: per output row for weights, per token for activations.</>,
        <>Weight-only schemes (W4A16) speed up memory-bound decode; W8A8 also doubles tensor-core throughput for prefill and large batches. 8 bits is near free, 4 bits needs care, 3 bits needs better methods.</>,
      ]} />
      <p>Next: <em>Low-bit number formats: FP8, MXFP4, NVFP4</em>, because the marks on our ruler do not have to be evenly spaced, and a better grid makes the same bits go further.</p>
    </>
  );
}
