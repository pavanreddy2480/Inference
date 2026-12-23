"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";
import { ScoreDrop } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * Helpers: seeded random numbers and a generic small-float rounder.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function laplace(r: () => number, b = 1) {
  const u = r() - 0.5;
  return -b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u) + 1e-12);
}
function gauss(r: () => number) {
  const u = Math.max(1e-9, r()), v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

type Fmt = { e: number; m: number; bias: number; max: number; sat: boolean };
const E4M3: Fmt = { e: 4, m: 3, bias: 7, max: 448, sat: true };
const E5M2: Fmt = { e: 5, m: 2, bias: 15, max: 57344, sat: false };
const E2M1: Fmt = { e: 2, m: 1, bias: 1, max: 6, sat: true };

/** Round x to the nearest value of a small float format. Overflow saturates (or becomes Infinity). */
function roundFP(x: number, f: Fmt): number {
  const a = Math.abs(x);
  if (a === 0) return 0;
  const E = Math.max(Math.floor(Math.log2(a)), 1 - f.bias);
  const step = 2 ** (E - f.m);
  let r = Math.round(a / step) * step;
  if (r > f.max) r = f.sat ? f.max : Infinity;
  return Math.sign(x) * r;
}
/** All non-negative values of a format (subnormals included). */
function fpValues(f: Fmt): number[] {
  const out = new Set<number>([0]);
  for (let E = 1 - f.bias; E <= 2 ** f.e - 1 - f.bias; E++) {
    for (let k = 0; k < 2 ** f.m; k++) {
      const v = E === 1 - f.bias ? (k / 2 ** f.m) * 2 ** E : (1 + k / 2 ** f.m) * 2 ** E;
      if (v <= f.max) out.add(v);
    }
  }
  return [...out].sort((a, b) => a - b);
}
const sqnr = (xs: number[], ys: number[]) => {
  let sig = 0, err = 0;
  xs.forEach((x, i) => { sig += x * x; err += (x - ys[i]) ** 2; });
  return 10 * Math.log10(sig / Math.max(err, 1e-30));
};
const FP4_POS = [0, 0.5, 1, 1.5, 2, 3, 4, 6];

/* ----------------------------------------------------------------------------
 * 1. Same number of levels, different placement: INT vs FP grids.
 * ------------------------------------------------------------------------- */
const BULK = (() => {
  const r = lcg(11);
  return Array.from({ length: 3000 }, () => laplace(r, 0.22));
})();

function FormatGrid() {
  const [bits, setBits] = useState<4 | 8>(4);
  const [kind, setKind] = useState<"int" | "fp">("int");
  const [outlier, setOutlier] = useState(false);
  const data = useMemo(() => (outlier ? [...BULK, 7.5] : BULK), [outlier]);
  const amax = Math.max(...data.map(Math.abs));
  const quant = (x: number) => {
    if (kind === "int") {
      const qm = bits === 4 ? 7 : 127;
      const s = amax / qm;
      return Math.max(-qm, Math.min(qm, Math.round(x / s))) * s;
    }
    const f = bits === 4 ? E2M1 : E4M3;
    const s = amax / f.max;
    return roundFP(x / s, f) * s;
  };
  const dq = data.map(quant);
  const db = sqnr(data, dq);
  const zeros = data.filter((x, i) => x !== 0 && dq[i] === 0).length / data.length;
  // grid ticks
  const ticks: number[] = (() => {
    if (kind === "int") {
      const qm = bits === 4 ? 7 : 127;
      return Array.from({ length: 2 * qm + 1 }, (_, k) => ((k - qm) * amax) / qm);
    }
    const f = bits === 4 ? E2M1 : E4M3;
    const s = amax / f.max;
    const pos = fpValues(f).map((v) => v * s);
    return [...pos.map((v) => -v), ...pos];
  })();
  const R = 1.2; // visible range
  const X = (v: number) => +(320 + (v / R) * 290).toFixed(1);
  const NB = 60;
  const hist = new Array(NB).fill(0);
  data.forEach((x) => { const b = Math.floor(((x + R) / (2 * R)) * NB); if (b >= 0 && b < NB) hist[b]++; });
  const hmax = Math.max(...hist);
  const vis = ticks.filter((t) => Math.abs(t) <= R);
  const fmtName = kind === "int" ? `INT${bits}` : bits === 4 ? "FP4 E2M1" : "FP8 E4M3";
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Bits" value={bits} onChange={setBits} options={[{ value: 4, label: "4-bit" }, { value: 8, label: "8-bit" }]} />
        <Choice label="Grid" value={kind} onChange={setKind} options={[{ value: "int", label: "integer (evenly spaced)" }, { value: "fp", label: "float (denser near 0)" }]} />
        <Choice label="Tensor" value={outlier ? "o" : "n"} onChange={(v) => setOutlier(v === "o")} options={[{ value: "n", label: "bell-shaped weights" }, { value: "o", label: "plus one outlier (7.5)" }]} />
      </div>
      <Svg w={640} h={200} label="Histogram of weights with the representable values of the chosen format drawn as tick marks">
        {hist.map((h, i) => {
          const hh = (h / hmax) * 100;
          return <rect key={i} x={(30 + (i * 580) / NB).toFixed(1)} y={(120 - hh).toFixed(1)} width={(580 / NB - 1).toFixed(1)} height={hh.toFixed(1)} fill={palette.blue} fillOpacity={0.35} />;
        })}
        <line x1={30} x2={610} y1={120} y2={120} stroke={palette.line} />
        {vis.map((t, i) => (
          <line key={i} x1={X(t)} x2={X(t)} y1={126} y2={146} stroke={palette.clay} strokeWidth={bits === 4 ? 2 : 1} strokeOpacity={bits === 4 ? 0.9 : 0.5} />
        ))}
        {[-1, -0.5, 0, 0.5, 1].map((v) => <Label key={v} x={X(v)} y={164} size={11}>{v}</Label>)}
        <Label x={30} y={22} anchor="start" size={12} tone="blue" bold>3,000 weights (histogram)</Label>
        <Label x={610} y={22} anchor="end" size={12} tone="clay" bold>{fmtName} values, scale set by the largest |w| = {amax.toFixed(2)}</Label>
        <Label x={320} y={190} size={11}>{vis.length} of the {ticks.length} grid values fall inside this ±1.2 window{outlier ? " (the outlier at 7.5 is off to the right)" : ""}</Label>
      </Svg>
      <Stats items={[["Format", fmtName], ["Signal-to-noise (higher is better)", `${db.toFixed(1)} dB`], ["Weights rounded to 0", `${(zeros * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Hand-worked: eight weights into FP4 E2M1.
 * ------------------------------------------------------------------------- */
const W8 = [0.82, -0.31, 0.07, -1.47, 0.45, -0.12, 0.29, -0.66];

function HandFP4() {
  const steps = [
    { title: "The same eight weights as before", text: <>These are the weights from <em>Quantization basics</em>. With INT4 and one absmax scale we got a mean squared error (MSE) of about 0.0040. Now we try FP4 E2M1, which also has 15 values: ±0, ±0.5, ±1, ±1.5, ±2, ±3, ±4, ±6.</> },
    { title: "Pick the scale: largest |w| maps to 6", text: <>The biggest magnitude is 1.47, and FP4&apos;s largest value is 6, so <Tex>{"s = 1.47 / 6 = 0.245"}</Tex>. The plum ticks are the grid: 0, ±0.12, ±0.25, ±0.37, ±0.49, ±0.74, ±0.98, ±1.47. Notice they crowd towards zero.</> },
    { title: "Divide by s and round to the nearest FP4 value", text: <>0.82 / 0.245 = 3.35, and the nearest FP4 value is 3. −0.31 / 0.245 = −1.27, nearest is −1.5. Small weights land on the fine steps near zero: 0.07 becomes 0.5, not 0.</> },
    { title: "Read back and measure", text: <>Multiply each code by 0.245. The MSE is about 0.0028, roughly 30% lower than INT4&apos;s 0.0040, with the same 4 bits. The big weights pay a little (0.82 lands between the coarse 3 and 4 steps), the many small ones gain more.</> },
    { title: "Now add the outlier", text: <>Change the fourth weight to −4.0 again. The scale becomes 4.0 / 6 ≈ 0.667. INT4 had crushed the others onto three levels (MSE ≈ 0.031); FP4 still has 0.33 and 0.67 steps near zero, so its MSE is about 0.0074, roughly 4× better.</> },
  ];
  return (
    <Stepper steps={steps} render={(st) => {
      const w = st === 4 ? W8.map((x, i) => (i === 3 ? -4.0 : x)) : W8;
      const amax = Math.max(...w.map(Math.abs));
      const s = amax / 6;
      const q = w.map((x) => roundFP(x / s, E2M1));
      const dq = q.map((k) => k * s);
      const mse = w.reduce((a, x, i) => a + (x - dq[i]) ** 2, 0) / w.length;
      const dom = st === 4 ? 4.2 : 1.6;
      const XL = (v: number) => +(320 + (v / dom) * 290).toFixed(1);
      const cx = (i: number) => 150 + i * 60;
      const rows: [string, (i: number) => string, number, Tone][] = [
        ["weight w", (i) => w[i].toFixed(2), 0, "blue"],
        ["w ÷ s", (i) => (w[i] / s).toFixed(2), 2, "muted"],
        ["FP4 code", (i) => String(q[i]), 2, "plum"],
        ["read back ŵ", (i) => dq[i].toFixed(2), 3, "clay"],
        ["error", (i) => Math.abs(w[i] - dq[i]).toFixed(3), 3, "ochre"],
      ];
      const grid = FP4_POS.flatMap((v) => (v === 0 ? [0] : [-v, v])).map((v) => v * s);
      return (
        <Svg w={640} h={290} label="Eight weights on a number line with the FP4 grid, and a worksheet table">
          <line x1={30} x2={610} y1={50} y2={50} stroke={palette.line} strokeWidth={1.5} />
          {(st === 4 ? [-4, -2, 0, 2, 4] : [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]).map((v) => <Label key={v} x={XL(v)} y={76} size={11}>{v}</Label>)}
          {st >= 1 && grid.map((g, k) => (
            <line key={k} x1={XL(g)} x2={XL(g)} y1={38} y2={62} stroke={palette.plum} strokeWidth={2} strokeOpacity={0.7} />
          ))}
          {w.map((x, i) => (
            <motion.circle key={i} r={5} cy={50} initial={false} animate={{ cx: XL(st >= 3 ? dq[i] : x) }} transition={{ duration: 0.5 }}
              fill={st >= 3 ? palette.clay : palette.blue} fillOpacity={0.85} />
          ))}
          {rows.map(([name, f, from, tone], r) => (
            <g key={name}>
              <Label x={20} y={118 + r * 32} anchor="start" size={12} tone={st >= from ? tone : "muted"} bold>{name}</Label>
              {w.map((_, i) => (
                <motion.text key={i} x={cx(i) + 30} y={118 + r * 32} textAnchor="middle" fontSize={12} fontFamily="var(--font-code)"
                  fill={palette.ink} initial={false} animate={{ opacity: st >= from ? 1 : 0.12 }}>{f(i)}</motion.text>
              ))}
            </g>
          ))}
          <Label x={630} y={22} anchor="end" size={12} tone="plum" bold>{st >= 1 ? `scale s = ${s.toFixed(3)}` : "FP4 E2M1, one shared scale"}</Label>
          {st >= 3 && <Label x={20} y={22} anchor="start" size={12} tone="ochre" bold>MSE ≈ {mse.toFixed(4)} (INT4: {st === 4 ? "0.0314" : "0.0040"})</Label>}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. FP8: fitting a tensor into the format's window (log axis).
 * ------------------------------------------------------------------------- */
const ACTS = (() => {
  const r = lcg(5);
  // magnitudes spread over many powers of two, like real activations (log-normal), with a few big outliers.
  const xs = Array.from({ length: 4000 }, () => (r() < 0.5 ? -1 : 1) * 2 ** (-11 + 2.2 * gauss(r)));
  for (let i = 0; i < 12; i++) xs[i * 300] = 2 ** (-3.5 + r());
  return xs;
})();

function Fp8Window() {
  const [f, setF] = useState<"e4m3" | "e5m2">("e4m3");
  const [k, setK] = useState(0);
  const fmt = f === "e4m3" ? E4M3 : E5M2;
  const mult = 2 ** k;
  const amax = Math.max(...ACTS.map(Math.abs));
  const best = Math.floor(Math.log2(fmt.max / amax));
  const res = useMemo(() => {
    let flush = 0, over = 0, rel = 0, n = 0;
    ACTS.forEach((x) => {
      const y = x * mult;
      const q = roundFP(y, fmt);
      if (q === 0) flush++;
      else if (!isFinite(q) || Math.abs(y) > fmt.max) over++;
      else { rel += Math.abs(q - y) / Math.abs(y); n++; }
    });
    return { flush: flush / ACTS.length, over: over / ACTS.length, rel: n ? rel / n : 0 };
  }, [mult, fmt]);
  const L0 = -22, L1 = 18;
  const X = (l: number) => +(30 + ((l - L0) / (L1 - L0)) * 580).toFixed(1);
  const NB = 80;
  const hist = new Array(NB).fill(0);
  ACTS.forEach((x) => {
    const l = Math.log2(Math.abs(x) * mult);
    const b = Math.floor(((l - L0) / (L1 - L0)) * NB);
    if (b >= 0 && b < NB) hist[b]++;
  });
  const hmax = Math.max(...hist);
  const sub = -fmt.bias + 1 - fmt.m; // log2 of smallest subnormal
  const nrm = 1 - fmt.bias;
  const top = Math.log2(fmt.max);
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Format" value={f} onChange={(v) => { setF(v); }} options={[{ value: "e4m3", label: "E4M3 (max 448)" }, { value: "e5m2", label: "E5M2 (max 57,344)" }]} />
        <Slider label="Scale (× 2^k)" value={k} min={-6} max={20} onChange={setK} format={(v) => `2^${v}`} />
      </div>
      <div className="mt-2 flex justify-end">
        <button onClick={() => setK(best)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Set scale: largest value → {fmt.max.toLocaleString("en-US")}</button>
      </div>
      <Svg w={640} h={200} label="Histogram of activation magnitudes on a log axis, with the range a FP8 format can represent">
        <rect x={X(sub)} y={30} width={(X(nrm) - X(sub)).toFixed(1)} height={110} fill={palette.plum} fillOpacity={0.08} />
        <rect x={X(nrm)} y={30} width={(X(top) - X(nrm)).toFixed(1)} height={110} fill={palette.sage} fillOpacity={0.14} />
        <rect x={X(top)} y={30} width={(610 - X(top)).toFixed(1)} height={110} fill={palette.clay} fillOpacity={0.08} />
        <rect x={30} y={30} width={(X(sub) - 30).toFixed(1)} height={110} fill={palette.ochre} fillOpacity={0.08} />
        <Label x={X(sub) - 4} y={46} anchor="end" size={11} tone="ochre" bold>→ 0</Label>
        <Label x={(X(nrm) + X(top)) / 2} y={46} size={11} tone="sage" bold>normal range</Label>
        <Label x={X(top) + 4} y={46} anchor="start" size={11} tone="clay" bold>{fmt.sat ? "saturates" : "→ ∞"}</Label>
        {hist.map((h, i) => {
          const hh = (h / hmax) * 85;
          return <motion.rect key={i} x={(30 + (i * 580) / NB).toFixed(1)} width={(580 / NB - 1).toFixed(1)} fill={palette.blue} fillOpacity={0.55}
            initial={false} animate={{ y: +(140 - hh).toFixed(1), height: +hh.toFixed(1) }} transition={{ duration: 0.25 }} />;
        })}
        <line x1={30} x2={610} y1={140} y2={140} stroke={palette.line} />
        {[-20, -15, -10, -5, 0, 5, 10, 15].map((l) => <Label key={l} x={X(l)} y={158} size={11}>{`2^${l}`}</Label>)}
        <Label x={320} y={186} size={11}>magnitude of each activation after scaling (log axis; each label is ×32)</Label>
      </Svg>
      <Stats items={[["Flushed to zero", `${(res.flush * 100).toFixed(1)}%`], ["Overflowed", `${(res.over * 100).toFixed(1)}%`], ["Average relative error (the rest)", `${(res.rel * 100).toFixed(2)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Block size: how many values share one scale (FP4 elements, exact scales).
 * ------------------------------------------------------------------------- */
const ROW = (() => {
  const r = lcg(23);
  const xs = Array.from({ length: 512 }, () => laplace(r, 0.3));
  [37, 141, 290, 455].forEach((i, k) => { xs[i] = (k % 2 ? -1 : 1) * (3.2 + k * 0.4); });
  return xs;
})();
const BLOCKS = [8, 16, 32, 64, 128, 512];

function quantBlocks(xs: number[], g: number, scaleKind: "exact" | "e4m3" | "pow2") {
  const out: number[] = [];
  for (let b = 0; b < xs.length; b += g) {
    const blk = xs.slice(b, b + g);
    const am = Math.max(...blk.map(Math.abs)) || 1;
    let s = am / 6;
    if (scaleKind === "e4m3") s = roundFP(am / 6, E4M3) || 2 ** -9;
    if (scaleKind === "pow2") s = 2 ** (Math.floor(Math.log2(am)) - 2); // OCP MX rule: exponent of amax minus emax(E2M1)=2
    blk.forEach((x) => out.push(roundFP(x / s, E2M1) * s));
  }
  return out;
}

function BlockSize() {
  const [gi, setGi] = useState(2);
  const g = BLOCKS[gi];
  const dq = useMemo(() => quantBlocks(ROW, g, "exact"), [g]);
  const db = sqnr(ROW, dq);
  const COLS = 64, cell = 9.2;
  const errs = ROW.map((x, i) => Math.abs(x - dq[i]));
  const emax = 0.3;
  return (
    <div>
      <Slider label="Values per scale" value={gi} min={0} max={BLOCKS.length - 1} onChange={setGi} format={(v) => (BLOCKS[v] === 512 ? "whole row" : String(BLOCKS[v]))} />
      <Svg w={640} h={150} label="512 weights of one row drawn as a grid of cells, coloured by rounding error, with block boundaries">
        {ROW.map((x, i) => {
          const r = Math.floor(i / COLS), c = i % COLS;
          const big = Math.abs(x) > 3;
          const t = Math.min(1, errs[i] / emax);
          return <motion.rect key={i} x={(26 + c * cell).toFixed(1)} y={(14 + r * 14).toFixed(1)} width={(cell - 1.2).toFixed(1)} height={12} rx={1.5}
            initial={false} animate={{ fillOpacity: big ? 0.9 : +(0.08 + 0.85 * t).toFixed(2) }} transition={{ duration: 0.3 }}
            fill={big ? palette.plum : palette.clay} />;
        })}
        {g < 512 && Array.from({ length: 512 / g }, (_, b) => {
          const i = b * g, r = Math.floor(i / COLS), c = i % COLS;
          return <line key={b} x1={(26 + c * cell - 0.6).toFixed(1)} x2={(26 + c * cell - 0.6).toFixed(1)} y1={12 + r * 14} y2={28 + r * 14} stroke={palette.ink} strokeWidth={1.2} />;
        })}
        <Label x={26} y={140} anchor="start" size={11} tone="plum" bold>■ outliers</Label>
        <Label x={110} y={140} anchor="start" size={11} tone="clay" bold>■ darker = larger rounding error</Label>
        <Label x={614} y={140} anchor="end" size={11}>| = block boundary · 8 rows × 64 = one 512-wide row</Label>
      </Svg>
      <Stats items={[["Values per scale", g === 512 ? "512 (per row)" : String(g)], ["Signal-to-noise", `${db.toFixed(1)} dB`], ["Scale cost (8-bit scale)", `+${(8 / g).toFixed(3)} bits/value`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Scale encoding: power-of-two (MXFP4) vs FP8 E4M3 (NVFP4) on one block.
 * ------------------------------------------------------------------------- */
const SHAPE = [1, -0.62, 0.41, -0.33, 0.27, 0.18, -0.15, 0.52, -0.08, 0.71, -0.24, 0.12, 0.36, -0.47, 0.05, -0.29];

function ScaleSnap() {
  const [amax, setAmax] = useState(1.9);
  const vals = SHAPE.map((v) => v * amax);
  const sMX = 2 ** (Math.floor(Math.log2(amax)) - 2);
  const sNV = roundFP(amax / 6, E4M3);
  const qMX = vals.map((x) => roundFP(x / sMX, E2M1) * sMX);
  const qNV = vals.map((x) => roundFP(x / sNV, E2M1) * sNV);
  const dMX = sqnr(vals, qMX), dNV = sqnr(vals, qNV);
  const D = 4.4;
  const X = (v: number) => +(40 + (v / D) * 570).toFixed(1);
  const lane = (y: number, s: number, q: number[], name: string, tone: Tone) => {
    const top = 6 * s;
    return (
      <g>
        <Label x={40} y={y - 20} anchor="start" size={12} tone={tone} bold>{name}</Label>
        <line x1={40} x2={610} y1={y} y2={y} stroke={palette.line} />
        {FP4_POS.map((v) => (
          <motion.line key={v} y1={y - 10} y2={y + 10} stroke={palette[tone]} strokeWidth={2} initial={false}
            animate={{ x1: X(v * s), x2: X(v * s), opacity: v * s <= D ? 0.85 : 0 }} transition={{ duration: 0.25 }} />
        ))}
        {vals.map((x, i) => (
          <circle key={i} cx={X(Math.abs(x))} cy={y} r={3.5} fill={palette.blue} fillOpacity={0.8} />
        ))}
        {vals.map((x, i) => Math.abs(x) > top + 1e-9 ? (
          <line key={`c${i}`} x1={X(Math.abs(x))} x2={X(top)} y1={y + 16} y2={y + 16} stroke={palette.ochre} strokeWidth={3} />
        ) : null)}
        <Label x={610} y={y - 20} anchor="end" size={11}>top value 6 × s = {top.toFixed(2)}{amax > top * 1.03 ? " (largest values clipped)" : ""}</Label>
      </g>
    );
  };
  return (
    <div>
      <Slider label="Block's largest |value|" value={amax} min={0.9} max={4} step={0.05} onChange={setAmax} format={(v) => v.toFixed(2)} />
      <Svg w={640} h={210} label="One block of sixteen values with the MXFP4 grid and the NVFP4 grid drawn underneath">
        {lane(60, sMX, qMX, `MXFP4: scale must be a power of two → s = ${sMX}`, "clay")}
        {lane(150, sNV, qNV, `NVFP4: scale stored in FP8 E4M3 → s ≈ ${+sNV.toFixed(4)}`, "sage")}
        {[0, 1, 2, 3, 4].map((v) => <Label key={v} x={X(v)} y={200} size={11}>{v}</Label>)}
      </Svg>
      <Stats items={[["MXFP4: largest value ÷ s", (amax / sMX).toFixed(2)], ["MXFP4 signal-to-noise", `${dMX.toFixed(1)} dB`], ["NVFP4 signal-to-noise", `${dNV.toFixed(1)} dB`]]} />
      <p className="mt-2 text-center text-xs text-muted">Dots are the magnitudes of the 16 values in the block; ticks are the 8 FP4 magnitudes times each scale. Orange bars mark clipping. Block values are illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Inside a block-scaled matrix instruction.
 * ------------------------------------------------------------------------- */
function BlockMMA() {
  const steps = [
    { title: "Two operands, split into blocks along K", text: <>One row of activations (clay) and one column of weights (blue), K = 64 values each, both in FP4. Each 16-value block carries its own scale (the small chips). The output is their dot product: a sum over K.</> },
    { title: "Multiply within one block", text: <>The tensor core multiplies the 16 pairs of 4-bit codes and adds them up. The codes are tiny (at most ±6 × ±6 = 36), so this partial sum <Tex>{"p_1"}</Tex> is exact and cheap.</> },
    { title: "Apply that block's two scales", text: <>The partial sum is multiplied by <Tex>{"a_1 \\cdot b_1"}</Tex>. Recall from <em>Quantization basics</em>: a scale that changes along the summed dimension cannot be pulled out of the whole sum. So the hardware applies it here, block by block, inside the instruction.</> },
    { title: "Repeat for every block, accumulating in FP32", text: <>Blocks 2, 3 and 4 do the same, and the scaled partial sums are added in an FP32 accumulator. No extra instructions, no trip through registers: this is what &ldquo;block-scaled&rdquo; tensor cores on Blackwell and MI355X add.</> },
    { title: "Finish with the per-tensor scale", text: <>NVFP4 has one more FP32 scale per tensor. It is constant over the whole sum, so it is applied once, in the epilogue, like the per-token and per-row scales of FP8 on Hopper.</> },
  ];
  return (
    <Stepper steps={steps} render={(st) => {
      const bx = (k: number) => 70 + k * 120;
      const activeBlk = (k: number) => st === 0 ? true : st === 1 || st === 2 ? k === 0 : true;
      return (
        <Svg w={640} h={250} label="Two vectors split into four blocks with their scales, multiplied block by block and accumulated">
          <Label x={20} y={72} anchor="start" size={12} tone="clay" bold>x</Label>
          <Label x={20} y={142} anchor="start" size={12} tone="blue" bold>w</Label>
          {[0, 1, 2, 3].map((k) => (
            <motion.g key={k} initial={false} animate={{ opacity: activeBlk(k) ? 1 : 0.28 }} transition={{ duration: 0.3 }}>
              {Array.from({ length: 16 }).map((_, j) => (
                <g key={j}>
                  <rect x={bx(k) + j * 7} y={60} width={6} height={20} rx={1.5} fill={palette.clay} fillOpacity={0.5} />
                  <rect x={bx(k) + j * 7} y={130} width={6} height={20} rx={1.5} fill={palette.blue} fillOpacity={0.5} />
                </g>
              ))}
              <rect x={bx(k) + 30} y={30} width={52} height={20} rx={6} fill={palette.plum} fillOpacity={0.16} stroke={palette.plum} />
              <Label x={bx(k) + 56} y={44} size={11} tone="plum" bold>{`a${k + 1}`}</Label>
              <rect x={bx(k) + 30} y={160} width={52} height={20} rx={6} fill={palette.plum} fillOpacity={0.16} stroke={palette.plum} />
              <Label x={bx(k) + 56} y={174} size={11} tone="plum" bold>{`b${k + 1}`}</Label>
              <motion.g initial={false} animate={{ opacity: st >= 1 && activeBlk(k) ? 1 : 0 }}>
                <line x1={bx(k) + 56} x2={bx(k) + 56} y1={84} y2={126} stroke={palette.muted} strokeDasharray="3 3" />
                <rect x={bx(k) + 22} y={94} width={68} height={22} rx={6} fill={palette.card} stroke={palette.clay} />
                <Label x={bx(k) + 56} y={109} size={11} tone="ink" bold>{st >= 2 ? `a${k + 1}b${k + 1}·p${k + 1}` : `p${k + 1}`}</Label>
              </motion.g>
            </motion.g>
          ))}
          <motion.g initial={false} animate={{ opacity: st >= 3 ? 1 : 0 }}>
            <path d="M 126 196 L 126 210 L 486 210 L 486 196" fill="none" stroke={palette.sage} strokeWidth={1.5} />
            <line x1={306} x2={306} y1={210} y2={222} stroke={palette.sage} strokeWidth={1.5} />
            <Label x={306} y={240} size={12} tone="sage" bold>FP32 accumulator = Σ aₖbₖ·pₖ{st >= 4 ? "   then × per-tensor scale (epilogue)" : ""}</Label>
          </motion.g>
          <Label x={620} y={44} anchor="end" size={11}>K →</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Which GPUs run which formats natively (dense peak, per GPU).
 * ------------------------------------------------------------------------- */
const FORMATS = ["BF16", "INT8", "FP8", "MXFP8", "MXFP6", "MXFP4", "NVFP4"] as const;
type Gpu = { id: string; name: string; note: string; peaks: Partial<Record<(typeof FORMATS)[number], number>> };
const GPUS: Gpu[] = [
  { id: "a100", name: "A100", note: "Ampere (2020). No FP8: low-bit weights must be converted to BF16 or INT8 before the multiply.", peaks: { BF16: 312, INT8: 624 } },
  { id: "h100", name: "H100 / H200", note: "Hopper (2022). FP8 (E4M3 and E5M2) at 2× BF16. Scales are applied outside the instruction, per tensor, row or token.", peaks: { BF16: 989, INT8: 1979, FP8: 1979 } },
  { id: "b200", name: "B200", note: "Blackwell (2024). Block-scaled MX formats and NVFP4 inside the tensor core; FP4 at 4× BF16.", peaks: { BF16: 2250, INT8: 4500, FP8: 4500, MXFP8: 4500, MXFP6: 4500, MXFP4: 9000, NVFP4: 9000 } },
  { id: "b300", name: "B300", note: "Blackwell Ultra (2025). FP4 raised to about 13.5 PFLOP/s, while INT8 tensor throughput was cut to a small fraction: the industry has moved to small floats.", peaks: { BF16: 2250, INT8: 188, FP8: 4500, MXFP8: 4500, MXFP6: 4500, MXFP4: 13500, NVFP4: 13500 } },
  { id: "mi300x", name: "MI300X", note: "AMD CDNA 3 (2023). FP8 at 2× BF16, in a slightly different FP8 variant (\"FNUZ\": E4M3 tops out at 240, not 448). No FP4.", peaks: { BF16: 1307, INT8: 2615, FP8: 2615 } },
  { id: "mi355x", name: "MI355X", note: "AMD CDNA 4 (2025). OCP FP8 and the MX formats; FP6 runs at the same rate as FP4.", peaks: { BF16: 2500, INT8: 5000, FP8: 5000, MXFP8: 5000, MXFP6: 10100, MXFP4: 10100 } },
];

function HardwareFormats() {
  const [id, setId] = useState("h100");
  const g = GPUS.find((x) => x.id === id)!;
  const tone = (f: string): Tone => (f === "BF16" ? "muted" : f === "INT8" ? "blue" : f.includes("4") ? "sage" : f.includes("6") ? "teal" : "ochre");
  return (
    <div>
      <Choice value={id} onChange={setId} options={GPUS.map((x) => ({ value: x.id, label: x.name }))} />
      <div className="mt-4 flex flex-wrap gap-2 font-sans text-xs">
        {FORMATS.map((f) => {
          const on = g.peaks[f] !== undefined;
          return (
            <span key={f} className="rounded-full border px-3 py-1" style={{
              borderColor: on ? palette.sage : "var(--line)", color: on ? palette.ink : palette.muted,
              background: on ? `color-mix(in srgb, ${palette.sage} 14%, transparent)` : "transparent", textDecoration: on ? "none" : "line-through",
            }}>{f}</span>
          );
        })}
      </div>
      <div className="mt-4">
        <Bars key={id} max={13500} items={FORMATS.filter((f) => g.peaks[f] !== undefined).map((f) => ({ label: f, value: g.peaks[f]!, tone: tone(f) }))}
          format={(v) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)} PFLOP/s` : `${v} TFLOP/s`)} />
      </div>
      <p className="mt-3 text-sm text-soft">{g.note}</p>
      <p className="mt-1 text-center text-xs text-muted">Dense tensor-core peaks per GPU (INT8 in TOPS), from NVIDIA and AMD spec sheets. Sparse figures are 2× and not shown.</p>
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
        In <em>Quantization basics</em> every grid was a ruler with evenly spaced ticks: INT8, INT4, a scale, and a rule for how many numbers share it.
        That is not the only way to spend 4 or 8 bits. Trained weights and activations are bell-shaped, with most values crowded near zero and a few far out,
        and an evenly spaced ruler wastes ticks where hardly any values live.
      </p>
      <p>
        This chapter is about grids with a different shape: <strong>small floating-point formats</strong> (FP8 and FP4), and the trick that makes the
        tiny ones usable, <strong>block scaling</strong>, where every 16 or 32 values carry their own scale. Those two ideas are now built into the silicon:
        Hopper GPUs multiply FP8 natively, and Blackwell GPUs multiply block-scaled FP4. By the end you will be able to read a name like
        &ldquo;MXFP4&rdquo; or &ldquo;NVFP4&rdquo;, say exactly how many bits each weight costs, and know which GPUs can run it at full speed.
      </p>

      <h2>A grid that bunches up near zero</h2>
      <p>
        Recall from <em>Floating point: FP32, FP16, BF16, FP8</em> that a float is a sign, an exponent (which power of two) and a few mantissa bits (where inside that power of two).
        Every power-of-two interval holds the same number of values, so the gaps grow with the size of the number. The 4-bit float <strong>E2M1</strong>{" "}
        (2 exponent bits, 1 mantissa bit) has exactly these magnitudes: 0, 0.5, 1, 1.5, 2, 3, 4, 6. With the sign that is 15 distinct values, the same count as INT4&apos;s
        −7 … +7. Same bits, same number of levels; only the <em>placement</em> differs.
      </p>
      <p>
        So which placement is better? It depends on where the data is. Try both on a few thousand weight-like numbers.
      </p>
      <Figure title="Float grids put values where the weights are" caption="Start with 4-bit integer, then switch the grid to float. Notice the clay ticks crowd into the middle where the blue histogram is tall, and signal-to-noise rises by about 4 dB. Then add the outlier: the integer grid sends 90% of the weights to 0. Finally try 8-bit with and without the outlier. Data are synthetic.">
        <FormatGrid />
      </Figure>
      <p>
        At 4 bits the float grid wins by about 4 dB on these weights (every 3 dB is half the error), and it keeps its lead once an outlier stretches the range, because a float&apos;s
        fine steps near zero survive the stretch. The integer grid makes the error the same size everywhere; the float grid makes it roughly the same <em>fraction</em> of each value.
        At 8 bits the picture is more even: on tame weights INT8&apos;s 255 evenly spaced steps actually beat FP8 by a few dB, but a single outlier flips the result. That is the situation of activations: remember from the last chapter that a few of their channels are far larger than the rest.
      </p>

      <h3>The same eight weights, in FP4</h3>
      <p>
        Here is the worksheet from <em>Quantization basics</em> again, with the integer grid swapped for E2M1. Only one thing changes: instead of rounding <Tex>{"w/s"}</Tex>
        to the nearest integer, you round it to the nearest of the eight FP4 magnitudes, and the scale maps the largest weight to 6 instead of 7.
      </p>
      <Figure title="Eight weights in 4-bit floats" caption="Step through. Notice the plum grid ticks are uneven: fine near zero, coarse at the ends. The total error drops about 30% with no outlier, and about 4× with one.">
        <HandFP4 />
      </Figure>

      <h2>FP8: two flavours, one scale per tensor</h2>
      <p>
        At 8 bits the industry settled on two float layouts, proposed by NVIDIA, Arm and Intel in 2022 and standardised by the Open Compute Project (OCP):
      </p>
      <ul>
        <li><strong>E4M3</strong>: 4 exponent bits, 3 mantissa bits. Largest value 448, smallest 2<sup>−9</sup> (about 0.002). Each value is rounded to within about 6% of itself.</li>
        <li><strong>E5M2</strong>: 5 exponent bits, 2 mantissa bits. Largest value 57,344, smallest 2<sup>−16</sup>. Twice the relative error (about 12%), but a range about 128× wider at each end.</li>
      </ul>
      <p>
        Even E5M2 spans far less than BF16, whose range runs from about 10<sup>−38</sup> to 10<sup>38</sup>. So FP8 values still carry a <strong>scale</strong>, exactly as integers do:
        divide the tensor by <Tex>{"s"}</Tex> before rounding, multiply by <Tex>{"s"}</Tex> after. The difference is what the scale is for. For INT8 it sets the step size;
        for FP8 it only slides the tensor into the format&apos;s window. Once inside, every value gets the same relative precision, whatever its size.
      </p>
      <Figure title="Slide the values into the window" caption="Start with E4M3 and no scaling: about two thirds of the small activations fall off the left edge and become 0. Drag the scale up, or press the button, until the histogram sits in the green band. Then switch to E5M2: it fits almost without scaling, but the error of every value doubles. Data are synthetic.">
        <Fp8Window />
      </Figure>
      <p>
        That is why inference uses <strong>E4M3</strong> for both weights and activations: with a good scale, range is not the problem, precision is.
        E5M2&apos;s extra range is mainly useful in training, for gradients, whose size is hard to predict and can change by orders of magnitude during a run.
      </p>
      <p>
        In practice an FP8 checkpoint uses the scale granularities you already know: one scale per weight row (or per tensor), and one per token for activations,
        computed on the fly. Meta&apos;s official FP8 version of Llama 3.1 405B does exactly this, with row-wise weight scales and dynamic per-token activation scales,
        applied to the feed-forward layers only; attention and the first and last blocks stay in BF16. That brought the 810 GB BF16 model down to fit one 8-GPU H100 node
        with up to about 50% more prefill throughput, and reward-model scores of its answers were almost identical to BF16.
      </p>
      <Callout>
        For FP8, the scale&apos;s job is to place the tensor inside the format&apos;s window; the float grid then gives every value about the same relative precision.
        That is why FP8 is far more forgiving of activation outliers than INT8, and why W8A8 FP8 became the default on Hopper-class GPUs with little or no calibration.
      </Callout>

      <h2>Why FP4 needs a scale every 16 or 32 values</h2>
      <p>
        FP4 E2M1 covers a range of only 12× between its smallest and largest nonzero magnitudes (0.5 to 6). A whole tensor, or even a whole row, spans far more than that, so
        one scale per row would push most values to zero or crush them onto a few steps. The fix is the ladder from <em>Quantization basics</em>, taken all the way down:
        give a scale to every small <strong>block</strong> of neighbouring values along the row. A block of 16 or 32 values rarely spans much range, so 15 levels are enough
        within it.
      </p>
      <Figure title="Smaller blocks contain the damage" caption="Drag the block size down from a whole row to 8. Notice how the dark cells (large errors) shrink to the blocks that contain a purple outlier, and signal-to-noise climbs. Then read the price: an 8-bit scale every 16 values costs 0.5 extra bits per value. Weights are synthetic.">
        <BlockSize />
      </Figure>
      <p>
        This is the same idea as the small groups that share a scale in 4-bit integer weights. What is new is that two block formats are now
        <strong> standardised and executed by tensor cores</strong>, so activations can use them too, not only weights stored in memory.
      </p>

      <h2>MXFP4 and NVFP4: how the scale is stored</h2>
      <p>
        In 2023 the OCP published the <strong>Microscaling (MX)</strong> specification, backed by AMD, Arm, Intel, Meta, Microsoft, NVIDIA and Qualcomm. An MX block is 32 elements
        plus one shared 8-bit scale in a format called <strong>E8M0</strong>: 8 exponent bits and no mantissa, so the scale can only be a power of two. The spec defines several
        element types:
      </p>
      <DataTable
        head={["Format", "Element", "Block size", "Scale", "Bits per value"]}
        rows={[
          ["MXFP8", "FP8 E4M3 or E5M2", "32", "E8M0 (power of two)", "8 + 8/32 = 8.25"],
          ["MXFP6", "FP6 E2M3 or E3M2", "32", "E8M0", "6.25"],
          ["MXFP4", "FP4 E2M1", "32", "E8M0", "4.25"],
          ["MXINT8", "INT8", "32", "E8M0", "8.25"],
          ["NVFP4 (NVIDIA)", "FP4 E2M1", "16", "FP8 E4M3, plus one FP32 scale per tensor", "4 + 8/16 = 4.5"],
        ]}
      />
      <p>
        A power-of-two scale is cheap: applying it is an exponent addition, not a multiplication. But it is coarse. The MX rule picks the power of two from the exponent of
        the block&apos;s largest value, so that largest value lands somewhere between 4 and 8 on the E2M1 grid instead of exactly at 6. Below 6, the top of the grid goes unused;
        above 6, it clips. NVIDIA&apos;s <strong>NVFP4</strong>, introduced with Blackwell, stores the scale in FP8 E4M3 instead, with 3 mantissa bits, so the block&apos;s largest value
        lands within a few percent of 6. It also halves the block to 16 values.
      </p>
      <Figure title="A finer scale loses less" caption="At 1.9 MXFP4 clips the largest value (orange) and loses about 6 dB to NVFP4. Drag slowly from 0.9 to 4. Notice the MXFP4 grid (clay) jumps at each power of two while the NVFP4 grid (green) stretches smoothly: just below a power of two MXFP4 clips, just above one it leaves the top ticks empty. Only near 1.5 and 3 do the two match.">
        <ScaleSnap />
      </Figure>
      <p>
        NVFP4&apos;s second-level FP32 scale exists because E4M3 itself has limited range (up to 448). The per-tensor scale is set so that the largest block scale lands near the
        top of E4M3; it is constant over the whole tensor, so it costs nothing per value.
      </p>
      <Code title="quantizing one tensor to NVFP4 (sketch)">{`
# x: [rows, K] in BF16, K a multiple of 16
def quantize_nvfp4(x):
    g = x.abs().max() / (6 * 448)      # FP32, one per tensor
    blocks = x.reshape(rows, K // 16, 16)
    amax = blocks.abs().amax(-1, keepdim=True)
    s = to_fp8_e4m3(amax / 6 / g)      # FP8, one per 16 values
    q = round_to_e2m1(blocks / (s * g))  # 4-bit codes
    return q, s, g                     # 4 + 8/16 = 4.5 bits

# MXFP4: blocks of 32, and a power-of-two scale (E8M0):
#   s = 2 ** (floor(log2(amax)) - 2)
`}</Code>
      <Analogy title="Think of it like an atlas">
        <p>
          Every page of an atlas is drawn with the same small set of symbols, and each page prints its own scale bar: 1 cm is 1 km on a city page, 100 km on a country page.
          Blocks work the same way: every block uses the same 15 FP4 values, and its scale says what they mean here. MX is an atlas that only allows scale bars of 1, 2, 4, 8 …
          km per cm, so some maps leave a wide blank margin or crop the edge; NVFP4 allows almost any scale bar, so every map fills its page. The analogy breaks in one place:
          an atlas page shows a region, while a block is 16 or 32 neighbouring numbers along the dimension a matrix multiplication sums over, which matters for the hardware, next.
        </p>
      </Analogy>

      <h2>Where the scales go in the hardware</h2>
      <p>
        Block scales have a catch. They run <em>along</em> the summed dimension <Tex>{"K"}</Tex> of a matmul, and recall from <em>Quantization basics</em> that such a scale cannot be
        factored out of the sum. On Hopper, where the FP8 instruction knows nothing about scales, finer blocks along <Tex>{"K"}</Tex> mean the kernel must stop every block, scale
        the partial sum on ordinary CUDA cores and add it to a separate total. DeepSeek-V3 did exactly this for its FP8 training and inference (1 × 128 activation blocks), also
        because Hopper&apos;s FP8 tensor cores keep only about 14 bits of precision in their internal accumulator, so promoting partial sums to FP32 every 128 values recovered accuracy.
      </p>
      <p>
        Blackwell&apos;s fifth-generation tensor cores, and AMD&apos;s CDNA 4 matrix cores in the MI355X, move that work inside the instruction. They take the two operands plus their block scales,
        and apply each scale to its own slice of the sum as part of the multiply.
      </p>
      <Figure title="Every block brings its own scale" caption="Press Next to follow one dot product through a block-scaled instruction. Notice that the scales are applied per block, before the blocks are added together, and only the per-tensor scale waits until the end.">
        <BlockMMA />
      </Figure>
      <Picture>
        <p>
          Picture a long row of numbers cut into short blocks. Each block is a tiny FP4 ruler with 15 marks, its own stretch factor written on a tag beside it. When the tensor core
          multiplies two rows, it reads the tags along with the marks: multiply the marks, multiply the tags, add into an FP32 total. Bytes stay at about 4.5 bits per number all the way
          into the multiplier.
        </p>
      </Picture>

      <h2>Which GPUs run which formats</h2>
      <p>
        A format only makes the <em>arithmetic</em> faster on hardware that multiplies it natively. Elsewhere it can still save memory and bandwidth (decode is memory-bound, so
        that alone is a large win), but the weights must be converted to a format the tensor core does accept before every multiply, as you will see in <em>Running quantized models fast</em>.
      </p>
      <Figure title="Each generation adds a smaller format" caption="Pick a GPU. Notice that each generation adds a smaller format at twice the rate of the previous one: A100 stops at INT8, H100 adds FP8, B200 and MI355X add block-scaled FP4. Then compare B200 with B300: INT8 almost disappears.">
        <HardwareFormats />
      </Figure>
      <DataTable
        head={["Hardware", "FP8", "Block-scaled FP4 (MXFP4 / NVFP4)"]}
        rows={[
          ["A100, older GPUs, most CPUs", "no (convert to BF16 or INT8)", "no"],
          ["H100 / H200, L40S, RTX 4090 (Ada)", "yes", "no (store 4-bit, convert before the multiply)"],
          ["B200 / B300, GB200 / GB300", "yes", "yes, both, at 2× the FP8 rate"],
          ["RTX 50 series (consumer Blackwell)", "yes", "yes"],
          ["AMD MI300X / MI325X", "yes (FNUZ variant)", "no"],
          ["AMD MI355X", "yes (OCP), plus MXFP8", "MXFP4 and MXFP6 at 2× the FP8 rate"],
        ]}
      />
      <Quiz
        q="You serve an NVFP4 checkpoint on an H100. What do you get compared with an FP8 checkpoint?"
        choices={[
          "4× faster math, because NVFP4 is 4 bits",
          "Fewer weight bytes to read (helps memory-bound decode), but no faster math: the weights must be converted to FP8 or BF16 before the tensor core multiplies them",
          "Nothing at all: the H100 cannot load the file",
          "The same speed and memory as FP8, because the H100 pads FP4 to 8 bits in HBM",
        ]}
        answer={1}
        explain="Hopper's tensor cores have no FP4 instruction, so the kernel must unpack and rescale the 4-bit weights on the chip and multiply in FP8 or BF16. The bytes read from HBM still shrink (4.5 bits instead of 8), which speeds up small-batch decode. The 4× arithmetic rate needs a Blackwell-class GPU."
      />

      <h2>What it costs in accuracy</h2>
      <p>
        Three data points show where these formats stand today:
      </p>

      <Figure title="About one point lost at half the size" caption="DeepSeek-R1-0528 on two hard tests, as reported by NVIDIA."><ScoreDrop /></Figure>
      <ul>
        <li><strong>FP8 (W8A8)</strong> with per-row and per-token scales is close to lossless on large language models; Meta shipped Llama 3.1 405B that way, and FP8 is the
          usual serving format on H100-class GPUs.</li>
        <li><strong>MXFP4 weights</strong>: OpenAI released gpt-oss-120b (2025) with its mixture-of-experts weights, over 90% of all parameters, stored in MXFP4 at
          4.25 bits per parameter. The 117B-parameter model is a 61 GiB checkpoint that fits on a single 80 GB GPU.</li>
        <li><strong>NVFP4 weights and activations</strong>: NVIDIA reports DeepSeek-R1-0528 losing at most about 1 point on its benchmarks going from FP8 to NVFP4
          (for example MMLU-Pro 85% → 84%, GPQA Diamond 81% → 80%), with weights about 1.8× smaller than FP8.</li>
      </ul>
      <Callout kind="warn" title="What this picture leaves out">
        Direct rounding to FP4 is not free: on small models and on activations with strong outliers, MXFP4 in particular can lose noticeable accuracy, and published
        recipes pair it with the error-correcting and outlier-taming methods of the next chapter (GPTQ-style rounding, rotations) or with a short fine-tune. Also, a format
        name says nothing about <em>which</em> tensors were quantized: many &ldquo;FP4&rdquo; checkpoints keep attention, embeddings and the output layer in FP8 or BF16.
      </Callout>
      <Quiz
        q="An MXFP4 block's largest value is 3.1. Its power-of-two scale is 2^(floor(log2 3.1) − 2) = 0.5, so 3.1 becomes 6.2 on the E2M1 grid. What happens, and how does NVFP4 avoid it?"
        choices={[
          "Nothing: 6.2 is representable in E2M1",
          "6.2 is above E2M1's maximum of 6, so it clips to 6 (and if the value had been 2.1, the top grid values would sit unused). NVFP4's E4M3 scale can be about 3.1 / 6 ≈ 0.52, putting the largest value almost exactly at 6",
          "The block is converted to FP8 automatically",
          "NVFP4 avoids it by using 32-value blocks",
        ]}
        answer={1}
        explain="With a power-of-two scale, the largest value lands anywhere between 4 and 8 on the grid, so it either clips (above 6) or wastes the top levels (below 6). An E4M3 scale has 3 mantissa bits, so it can match the block's range to within a few percent. NVFP4 also uses smaller blocks (16), not larger."
      />
      <Quiz
        q="Why does FP8 inference use E4M3 rather than E5M2 for weights and activations?"
        choices={[
          "E4M3 has a wider range",
          "With a per-tensor or per-token scale the values already fit in E4M3's window, so the extra mantissa bit (half the relative error) is worth more than E5M2's extra range",
          "E5M2 is not supported by H100",
          "E4M3 uses fewer bits",
        ]}
        answer={1}
        explain="Both are 8 bits. The scale slides each tensor into the format's range, so range is rarely the limit at inference time; precision is. E5M2's wide range pays off for gradients in training, whose magnitudes are hard to predict."
      />

      <Recap items={[
        <>A float grid has the same number of levels as an integer grid of the same width, but packs them near zero, so it suits bell-shaped data and survives outliers better.</>,
        <>FP8 comes as E4M3 (more precision, max 448: used for inference) and E5M2 (more range: gradients). A per-tensor, per-row or per-token scale slides values into its window.</>,
        <>FP4 E2M1 has only 15 values over a 12× range, so it needs a scale for every small block: 32 values with a power-of-two scale in MXFP4 (4.25 bits), 16 values with an FP8 scale in NVFP4 (4.5 bits).</>,
        <>Block scales run along the summed dimension, so the hardware must apply them inside the matmul; Blackwell and MI355X do, Hopper and MI300X do not.</>,
        <>Native support doubles throughput per halving of bits: H100 adds FP8 at 2× BF16, B200 adds FP4 at 4× BF16. Without native support a small format still saves bytes, but not math.</>,
      ]} />
      <p>Next: <em>Rounding cleverly: GPTQ, AWQ, SmoothQuant</em>, because once the grid is chosen, there is still a better way to round onto it than taking the nearest mark each time.</p>
    </>
  );
}
