"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Scientific notation: the decimal point floats.
 * ------------------------------------------------------------------------- */
function FloatingPoint() {
  const [e, setE] = useState(3);
  const digits = "345";
  // Build the plain decimal string for 3.45 × 10^e.
  const full = (() => {
    const p = 1 + e; // digits before the point
    if (p <= 0) return "0." + "0".repeat(-p) + digits;
    if (p >= digits.length) return digits + "0".repeat(p - digits.length);
    return digits.slice(0, p) + "." + digits.slice(p);
  })();
  const chars = full.split("");
  const cw = 24, W = 640, x0 = (W - chars.length * cw) / 2;
  return (
    <div>
      <Svg w={W} h={170} label="The number 3.45 times ten to a power, with the decimal point moving as the exponent changes">
        {chars.map((c, i) => {
          const sig = digits.includes(c) && c !== "0" ? true : false;
          return (
            <motion.text key={`${e}-${i}`} initial={{ opacity: 0, y: 66 }} animate={{ opacity: 1, y: 58 }} transition={{ delay: i * 0.01 }}
              x={x0 + i * cw + cw / 2} textAnchor="middle" fontSize={c === "." ? 34 : 28} fontWeight={c === "." ? 800 : 600}
              fontFamily="var(--font-code)" fill={c === "." ? palette.clay : sig ? palette.sage : palette.muted}>{c}</motion.text>
          );
        })}
        <Label x={W / 2} y={96} size={12}>written out in full: {chars.length} characters, only 3 of them carry information</Label>
        <rect x={150} y={112} width={340} height={46} rx={10} fill={palette.card} stroke={palette.line} />
        <text x={320} y={142} textAnchor="middle" fontSize={22} fontWeight={700} fill={palette.ink}>
          <tspan fill={palette.sage}>3.45</tspan> × 10<tspan fontSize={14} dy={-10} fill={palette.blue}>{e}</tspan>
        </text>
      </Svg>
      <Slider label="Exponent" value={e} min={-8} max={10} onChange={setE} />
      <p className="mt-2 text-center font-sans text-xs text-muted">Green: the significant digits (the <strong>mantissa</strong>). Blue: the <strong>exponent</strong>, which only says where the point goes.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Where the values sit: 8-bit integer grid vs 8-bit float (E4M3), on a log axis.
 * ------------------------------------------------------------------------- */
function E4M3Values(): number[] {
  const out: number[] = [];
  for (let e = 0; e < 16; e++) for (let m = 0; m < 8; m++) {
    if (e === 15 && m === 7) continue; // NaN
    const v = e === 0 ? (m / 8) * 2 ** -6 : (1 + m / 8) * 2 ** (e - 7);
    if (v > 0) out.push(v);
  }
  return out;
}
function Density() {
  const [scale, setScale] = useState(4); // fixed point: values k / 2^scale, k = 1..127
  const lo = -10, hi = 9;
  const X = (v: number) => 20 + ((Math.log2(v) - lo) / (hi - lo)) * 600;
  const fp = useMemo(() => E4M3Values(), []);
  const ints = Array.from({ length: 127 }, (_, k) => (k + 1) / 2 ** scale);
  return (
    <div>
      <Svg w={640} h={190} label="Positive values of an 8-bit fixed-point format and of FP8 E4M3 on a logarithmic axis">
        {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((p) => p % 2 === 0).map((p) => (
          <g key={p}>
            <line x1={X(2 ** p).toFixed(1)} x2={X(2 ** p).toFixed(1)} y1={20} y2={150} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={X(2 ** p)} y={168} size={11}>{p >= 0 ? String(2 ** p) : `1/${2 ** -p}`}</Label>
          </g>
        ))}
        <Label x={20} y={36} anchor="start" size={12} tone="blue" bold>INT8 with a fixed scale (127 positive values)</Label>
        {ints.map((v, i) => <line key={i} x1={X(v).toFixed(1)} x2={X(v).toFixed(1)} y1={44} y2={72} stroke={palette.blue} strokeWidth={1} />)}
        <Label x={20} y={102} anchor="start" size={12} tone="clay" bold>FP8 E4M3 (126 positive values)</Label>
        {fp.map((v, i) => <line key={i} x1={X(v).toFixed(1)} x2={X(v).toFixed(1)} y1={110} y2={138} stroke={palette.clay} strokeWidth={1} />)}
        <Label x={320} y={186} size={11}>log scale: each grid line is 4× the previous</Label>
      </Svg>
      <Slider label="Integer scale" value={scale} min={0} max={8} onChange={setScale} format={(v) => `step 1/${2 ** v}`} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. FP4 E2M1: all 16 values.
 * ------------------------------------------------------------------------- */
function FP4Line() {
  const pos = [0, 0.5, 1, 1.5, 2, 3, 4, 6];
  const vals = [...pos.slice(1).map((v) => -v).reverse(), 0, ...pos.slice(1)];
  const X = (v: number) => 320 + (v / 6.4) * 290;
  const bits = (v: number) => {
    const i = pos.indexOf(Math.abs(v));
    return `${v < 0 ? 1 : 0}${i.toString(2).padStart(3, "0")}`;
  };
  return (
    <Svg w={640} h={120} label="All values of the 4-bit float FP4 E2M1 on a number line">
      <line x1={X(-6.4)} x2={X(6.4)} y1={50} y2={50} stroke={palette.line} strokeWidth={2} />
      {vals.map((v) => (
        <g key={v}>
          <circle cx={X(v).toFixed(1)} cy={50} r={6} fill={v === 0 ? palette.ink : palette.clay} />
          <Label x={X(v)} y={32} size={12} tone="ink" bold>{v}</Label>
          <text x={X(v).toFixed(1)} y={78} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.muted}
            transform={`rotate(-50 ${X(v).toFixed(1)} 78)`}>{bits(v)}</text>
        </g>
      ))}
      <Label x={320} y={114} size={11}>gaps: 0.5 near zero, then 1, then 2. (Both 0000 and 1000 mean zero, so 15 distinct values.)</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Range of each format on a log axis.
 * ------------------------------------------------------------------------- */
const RANGES = [
  { name: "FP32", lo: 1.4e-45, hi: 3.4e38, digits: "≈ 7.2", tone: "blue" as const },
  { name: "BF16", lo: 9.2e-41, hi: 3.39e38, digits: "≈ 2.4", tone: "blue" as const },
  { name: "FP16", lo: 5.96e-8, hi: 65504, digits: "≈ 3.3", tone: "sage" as const },
  { name: "FP8 E5M2", lo: 1.53e-5, hi: 57344, digits: "≈ 0.9", tone: "ochre" as const },
  { name: "FP8 E4M3", lo: 1.95e-3, hi: 448, digits: "≈ 1.2", tone: "ochre" as const },
  { name: "FP4 E2M1", lo: 0.5, hi: 6, digits: "≈ 0.6", tone: "clay" as const },
  { name: "INT8", lo: 1, hi: 127, digits: "—", tone: "plum" as const },
];
const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
const sup = (p: number) => String(p).split("").map((c) => SUP[c] ?? c).join("");
function RangeChart() {
  const lo = -46, hi = 40;
  const X = (v: number) => 110 + ((Math.log10(v) - lo) / (hi - lo)) * 400;
  return (
    <Svg w={640} h={RANGES.length * 30 + 50} label="Smallest and largest positive value of each number format, on a log scale">
      {[-40, -30, -20, -10, 0, 10, 20, 30].map((p) => (
        <g key={p}>
          <line x1={X(10 ** p).toFixed(1)} x2={X(10 ** p).toFixed(1)} y1={8} y2={RANGES.length * 30 + 10} stroke={palette.line} strokeOpacity={0.35} />
          <Label x={X(10 ** p)} y={RANGES.length * 30 + 26} size={11}>{p === 0 ? "1" : `10${sup(p)}`}</Label>
        </g>
      ))}
      <Label x={540} y={16} anchor="start" size={11} bold>digits</Label>
      {RANGES.map((r, i) => (
        <g key={r.name}>
          <Label x={100} y={i * 30 + 32} anchor="end" size={12} tone="ink" bold>{r.name}</Label>
          <motion.rect x={X(r.lo).toFixed(1)} y={i * 30 + 18} height={18} rx={4} initial={{ width: 0 }} whileInView={{ width: +(X(r.hi) - X(r.lo)).toFixed(1) }} viewport={{ once: true }}
            transition={{ duration: 0.7, delay: i * 0.08 }} fill={palette[r.tone]} fillOpacity={0.5} stroke={palette[r.tone]} />
          <Label x={560} y={i * 30 + 32} size={12}>{r.digits}</Label>
        </g>
      ))}
      <Label x={310} y={RANGES.length * 30 + 44} size={11}>smallest positive (incl. subnormals) to largest finite value · log scale</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Rounding stalls a sum: add 1 repeatedly in FP16 vs exactly.
 * ------------------------------------------------------------------------- */
function f16(x: number): number {
  if (x === 0 || !Number.isFinite(x)) return x;
  const sgn = x < 0 ? -1 : 1, a = Math.abs(x);
  let e = Math.floor(Math.log2(a));
  if (e < -14) e = -14;
  const ulp = 2 ** (e - 10);
  const q = a / ulp, fl = Math.floor(q);
  const r = q - fl > 0.5 ? fl + 1 : q - fl < 0.5 ? fl : fl % 2 === 0 ? fl : fl + 1;
  const v = r * ulp;
  return v > 65504 ? sgn * Infinity : sgn * v;
}
function SumStall() {
  const [n, setN] = useState(3000);
  const [inc, setInc] = useState<1 | 0.1>(1);
  const trace = useMemo(() => {
    let s = 0;
    const pts: [number, number][] = [];
    for (let i = 1; i <= n; i++) { s = f16(s + f16(inc)); if (i % Math.max(1, Math.floor(n / 120)) === 0 || i === n) pts.push([i, s]); }
    return { s, pts };
  }, [n, inc]);
  const exact = n * inc;
  const W = 640, H = 200, L = 50, R = 20, T = 14, B = 30;
  const X = (i: number) => L + (i / n) * (W - L - R), Y = (v: number) => T + (1 - v / exact) * (H - T - B);
  return (
    <div>
      <Svg w={W} h={H} label="Running sum computed in FP16 compared with the exact sum">
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke={palette.line} />
        <line x1={L} x2={L} y1={T} y2={H - B} stroke={palette.line} />
        <line x1={X(0)} y1={Y(0)} x2={X(n)} y2={Y(exact)} stroke={palette.muted} strokeDasharray="5 4" strokeWidth={2} />
        <path d={trace.pts.map(([i, v], k) => `${k ? "L" : "M"} ${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ")} fill="none" stroke={palette.clay} strokeWidth={3} />
        <Label x={L + 10} y={T + 12} anchor="start" size={11}>dashed: exact sum = {+exact.toFixed(1)}</Label>
        <Label x={W - R} y={Math.min(H - B - 6, Y(trace.s) + 16)} anchor="end" size={11} tone="clay" bold>FP16 sum: {+trace.s.toFixed(2)}</Label>
        <Label x={(L + W - R) / 2} y={H - 8} size={11}>number of additions</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Additions" value={n} min={100} max={8000} step={100} onChange={setN} />
        <Choice label="Add each time" value={inc} onChange={setInc} options={[{ value: 1, label: "1" }, { value: 0.1, label: "0.1" }]} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Block scaling (MX formats): one shared scale per block.
 * ------------------------------------------------------------------------- */
function BlockScale() {
  const vals = [0.5, -1, 0, 3, -0.5, 1, 1.5, -2, 0, 1, -0.5, 0.5, 2, 0, 0.5, -1.5];
  return (
    <Svg w={640} h={150} label="A block of small 4-bit values sharing one 8-bit scale">
      <rect x={14} y={40} width={86} height={50} rx={10} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} strokeWidth={1.6} />
      <text x={57} y={62} textAnchor="middle" fontSize={13} fontWeight={700} fill={palette.ink}>scale = 2</text>
      <text x={57} y={80} textAnchor="middle" fontSize={11} fill={palette.muted}>8 bits, once</text>
      {vals.map((v, i) => (
        <g key={i}>
          <rect x={116 + i * 32} y={40} width={28} height={50} rx={6} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} />
          <text x={130 + i * 32} y={70} textAnchor="middle" fontSize={11} fontFamily="var(--font-code)" fill={palette.ink}>{v}</text>
        </g>
      ))}
      <path d="M 57 92 C 57 122, 300 122, 300 96" fill="none" stroke={palette.plum} strokeDasharray="4 4" />
      <Label x={360} y={28} size={12} tone="clay" bold>FP4 elements, 4 bits each (MXFP4 blocks hold 32; 16 drawn)</Label>
      <Label x={360} y={112} size={12}>real values = 2 × elements: {vals.slice(0, 6).map((v) => 2 * v).join(", ")}, …</Label>
      <Label x={320} y={138} size={12}>the block shares one power-of-two scale; each element keeps a little precision</Label>
    </Svg>
  );
}

type Fmt = { name: string; e: number; m: number; bias: number; fn?: boolean; ns?: boolean };
const FORMATS: Fmt[] = [
  { name: "FP32", e: 8, m: 23, bias: 127 },
  { name: "FP16", e: 5, m: 10, bias: 15 },
  { name: "BF16", e: 8, m: 7, bias: 127 },
  { name: "FP8 E5M2", e: 5, m: 2, bias: 15 },
  { name: "FP8 E4M3", e: 4, m: 3, bias: 7, fn: true }, // OCP "FN" variant: no infinities, one NaN pattern
  { name: "FP4 E2M1", e: 2, m: 1, bias: 1, ns: true }, // OCP MX FP4: no infinities, no NaN
];

type Kind = "normal" | "subnormal" | "zero" | "inf" | "nan";
function decodeFields(f: Fmt, s: number, e: number, m: number): { value: number; kind: Kind } {
  const sign = s ? -1 : 1;
  const emax = 2 ** f.e - 1;
  if (e === 0) return m === 0 ? { value: sign * 0, kind: "zero" } : { value: sign * (m / 2 ** f.m) * 2 ** (1 - f.bias), kind: "subnormal" };
  if (f.ns) { /* no special values */ }
  else if (f.fn) { if (e === emax && m === 2 ** f.m - 1) return { value: NaN, kind: "nan" }; }
  else if (e === emax) return m === 0 ? { value: sign * Infinity, kind: "inf" } : { value: NaN, kind: "nan" };
  return { value: sign * (1 + m / 2 ** f.m) * 2 ** (e - f.bias), kind: "normal" };
}
function bitsToNum(bits: number[], from: number, len: number) {
  let v = 0;
  for (let i = 0; i < len; i++) v = v * 2 + bits[from + i];
  return v;
}
function decode(f: Fmt, bits: number[]) {
  const s = bits[0], e = bitsToNum(bits, 1, f.e), m = bitsToNum(bits, 1 + f.e, f.m);
  return { s, e, m, ...decodeFields(f, s, e, m) };
}
function toBits(f: Fmt, s: number, e: number, m: number) {
  const out = [s];
  for (let i = f.e - 1; i >= 0; i--) out.push(Math.floor(e / 2 ** i) % 2);
  for (let i = f.m - 1; i >= 0; i--) out.push(Math.floor(m / 2 ** i) % 2);
  return out;
}
/** Round x to the nearest value of the format (ties to even); overflow goes to Inf, or saturates for E4M3. */
function encode(f: Fmt, x: number): number[] {
  const emaxField = 2 ** f.e - 1;
  if (Number.isNaN(x)) return f.ns ? toBits(f, 0, emaxField, 2 ** f.m - 1) : toBits(f, 0, emaxField, f.fn ? 2 ** f.m - 1 : 2 ** (f.m - 1));
  const s = x < 0 || Object.is(x, -0) ? 1 : 0;
  const a = Math.abs(x);
  if (f.name === "FP32") {
    const dv = new DataView(new ArrayBuffer(4));
    dv.setFloat32(0, x);
    const u = dv.getUint32(0);
    return Array.from({ length: 32 }, (_, i) => (u >>> (31 - i)) & 1);
  }
  const sat = f.fn || f.ns; // formats without infinity saturate to their largest value
  const topE = sat ? emaxField : emaxField - 1; // largest exponent field used by finite numbers
  const topM = f.fn ? 2 ** f.m - 2 : 2 ** f.m - 1;
  const maxFinite = (1 + topM / 2 ** f.m) * 2 ** (topE - f.bias);
  const halfUlp = 2 ** (topE - f.bias - f.m - 1);
  if (a >= maxFinite + halfUlp) return sat ? toBits(f, s, topE, topM) : toBits(f, s, emaxField, 0);
  let best = 0, bestErr = Infinity;
  const total = 2 ** (f.e + f.m);
  for (let code = 0; code < total; code++) {
    const e = Math.floor(code / 2 ** f.m), m = code % 2 ** f.m;
    if (e > topE || (e === topE && m > topM)) break;
    const err = Math.abs(decodeFields(f, 0, e, m).value - a);
    if (err < bestErr || (err === bestErr && code % 2 === 0)) { best = code; bestErr = err; }
  }
  return toBits(f, s, Math.floor(best / 2 ** f.m), best % 2 ** f.m);
}
const pretty = (v: number) => (Number.isNaN(v) ? "NaN" : !Number.isFinite(v) ? (v < 0 ? "−∞" : "+∞") : Object.is(v, -0) ? "−0" : String(parseFloat(v.toPrecision(9))));

function BitLayout() {
  const [fi, setFi] = useState(1);
  const f = FORMATS[fi];
  const [bits, setBits] = useState<number[]>(() => encode(FORMATS[1], 1));
  const [target, setTarget] = useState<number | null>(1);
  const d = decode(f, bits);

  const change = (i: number) => { const v = decode(f, bits).value; setFi(i); setBits(encode(FORMATS[i], v)); };
  const set = (x: number) => { setTarget(x); setBits(encode(f, x)); };
  const flip = (i: number) => { setTarget(null); setBits(bits.map((b, k) => (k === i ? 1 - b : b))); };

  const n = bits.length, W = 620, cw = Math.min(40, Math.floor(580 / n)), x0 = (W - cw * n) / 2;
  const groups = [
    { from: 0, len: 1, label: "sign", tone: "clay" as const },
    { from: 1, len: f.e, label: `exponent (${f.e})`, tone: "blue" as const },
    { from: 1 + f.e, len: f.m, label: `mantissa (${f.m})`, tone: "sage" as const },
  ];
  const tone = (i: number) => (i === 0 ? "clay" : i <= f.e ? "blue" : "sage") as "clay" | "blue" | "sage";
  const err = target !== null && Number.isFinite(d.value) && target !== 0 ? Math.abs(d.value - target) / Math.abs(target) : null;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;

  let formula: string;
  if (d.kind === "normal") formula = `(−1)^${d.s} × 2^(${d.e} − ${f.bias}) × (1 + ${d.m}/${2 ** f.m})`;
  else if (d.kind === "subnormal") formula = `(−1)^${d.s} × 2^(1 − ${f.bias}) × (0 + ${d.m}/${2 ** f.m})   — subnormal: no hidden 1`;
  else if (d.kind === "zero") formula = "exponent and mantissa all zero → ±0";
  else if (d.kind === "inf") formula = "exponent all ones, mantissa zero → ±∞";
  else formula = "exponent all ones, mantissa non-zero → NaN (not a number)";

  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">{FORMATS.map((x, i) => <button key={x.name} className={btn(i === fi)} onClick={() => change(i)}>{x.name}</button>)}</div>
      <Svg w={W} h={118} label={`Bit layout of ${f.name}: click a bit to flip it`}>
        {groups.map((g) => (
          <g key={g.label}>
            <line x1={x0 + g.from * cw + 2} x2={x0 + (g.from + g.len) * cw - 2} y1={22} y2={22} stroke={palette[g.tone]} strokeWidth={2} />
            <Label x={x0 + (g.from + g.len / 2) * cw} y={14} size={11} tone={g.tone} bold>{g.label}</Label>
          </g>
        ))}
        {bits.map((b, i) => (
          <g key={i} onClick={() => flip(i)} style={{ cursor: "pointer" }} role="button" tabIndex={0} aria-label={`bit ${n - 1 - i}, value ${b}`}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(i); } }}>
            <motion.rect x={x0 + i * cw + 1} y={32} width={cw - 2} height={40} rx={5} stroke={palette[tone(i)]} strokeWidth={1.2}
              initial={false} animate={{ fill: palette[tone(i)], fillOpacity: b ? 0.6 : 0.1 }} />
            <text x={x0 + i * cw + cw / 2} y={57} textAnchor="middle" fontSize={cw < 24 ? 11 : 14} fontWeight={600} fill={palette.ink}>{b}</text>
          </g>
        ))}
        <Label x={W / 2} y={96} size={13} tone="ink" bold>{formula.split("   —")[0]}</Label>
        {formula.includes("—") && <Label x={W / 2} y={112} size={11}>subnormal: no implicit leading 1</Label>}
      </Svg>
      <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
        <div className="rounded-xl bg-sunken p-4 text-center">
          <div className="text-xs text-muted">stored value ({d.kind})</div>
          <div className="break-all font-mono text-lg text-ink">{pretty(d.value)}</div>
          {err !== null && target !== null && <div className="text-xs text-muted">you asked for {pretty(target)} · relative error {err === 0 ? "0 (exact)" : err.toExponential(1)}</div>}
        </div>
        <label className="text-sm text-soft">
          Encode a number
          <input type="text" inputMode="decimal" placeholder="e.g. 0.1"
            onChange={(e) => { const v = e.target.value.trim() === "" ? NaN : Number(e.target.value); if (!Number.isNaN(v)) set(v); }}
            className="mt-1 block w-full rounded-lg border border-line2 bg-card px-3 py-1.5 font-mono text-sm text-ink" />
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {[1, 0.1, 3.14159, 2049, 65504, 70000, 1e-8].map((v) => <button key={v} className={btn(false)} onClick={() => set(v)}>{v}</button>)}
      </div>
    </div>
  );
}

function FormatBars() {
  const u = 14;
  return (
    <Svg w={620} h={256} label="Bit budget of each format: sign, exponent and mantissa widths">
      {FORMATS.map((f, i) => {
        const y = 12 + i * 34;
        return (
          <g key={f.name}>
            <Label x={6} y={y + 19} anchor="start" size={12} tone="ink" bold>{f.name}</Label>
            <rect x={100} y={y} width={u} height={26} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
            <rect x={100 + u} y={y} width={f.e * u} height={26} fill={palette.blue} fillOpacity={0.5} stroke={palette.blue} />
            <rect x={100 + u + f.e * u} y={y} width={f.m * u} height={26} fill={palette.sage} fillOpacity={0.5} stroke={palette.sage} />
            <Label x={100 + u + f.e * u + f.m * u + 8} y={y + 18} anchor="start" size={12}>1 + {f.e} + {f.m}</Label>
          </g>
        );
      })}
      <rect x={400} y={224} width={12} height={12} fill={palette.clay} fillOpacity={0.5} /><Label x={416} y={235} anchor="start" size={11}>sign</Label>
      <rect x={456} y={224} width={12} height={12} fill={palette.blue} fillOpacity={0.5} /><Label x={472} y={235} anchor="start" size={11}>exponent: range</Label>
      <rect x={400} y={240} width={12} height={12} fill={palette.sage} fillOpacity={0.5} /><Label x={416} y={251} anchor="start" size={11}>mantissa: precision</Label>
    </Svg>
  );
}

function Binades() {
  const [mb, setMb] = useState(3);
  const k = 2 ** mb;
  const X = (v: number) => 20 + ((v - 1) / 7) * 580;
  return (
    <div>
      <Svg w={620} h={120} label="Representable numbers between 1 and 8 for a given mantissa width">
        {[1, 2, 4].map((lo, bi) => (
          <g key={lo}>
            <rect x={X(lo)} y={20} width={X(lo * 2) - X(lo)} height={50} fill={palette[bi % 2 ? "blue" : "sage"]} fillOpacity={0.1} />
            {Array.from({ length: k }, (_, j) => <line key={j} x1={X(lo + (j * lo) / k)} x2={X(lo + (j * lo) / k)} y1={26} y2={64} stroke={palette.ink} strokeWidth={1.4} />)}
            <Label x={(X(lo) + X(lo * 2)) / 2} y={88} size={11}>gap = {lo / k}</Label>
          </g>
        ))}
        {[1, 2, 4, 8].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={20} y2={74} stroke={palette.line} strokeWidth={1.5} /><Label x={X(v)} y={108} size={12} tone="ink" bold>{v}</Label></g>)}
      </Svg>
      <Slider label="Mantissa bits" value={mb} min={1} max={5} onChange={setMb} format={(v) => `${v} bits`} />
    </div>
  );
}

const maxFinite = (f: Fmt) => (f.ns ? (2 - 2 ** -f.m) * 2 ** (2 ** f.e - 1 - f.bias) : f.fn ? (2 - 2 ** (1 - f.m)) * 2 ** (2 ** f.e - 1 - f.bias) : (2 - 2 ** -f.m) * 2 ** (2 ** f.e - 2 - f.bias));
const sci = (v: number) => (v >= 1e4 || v < 1e-2 ? v.toExponential(2) : String(+v.toPrecision(5)));

export default function Chapter() {
  return (
    <>
      <p>
        The integers of the last chapter have one fixed spacing: with a scale of 0.01 they can say 0.47 but not 0.0047, and with a bigger scale they can reach 5,000
        but lose all the fine detail. Neural networks are full of numbers that span huge ranges: tiny gradients, medium weights,
        occasional enormous activations. <strong>Floating point</strong> handles all of them with the same bit budget by doing what
        scientists have done for centuries: writing numbers in scientific notation.
      </p>

      <h2>The idea: let the decimal point float</h2>
      <p>
        The speed of light is 299,792,458 m/s; the width of a hydrogen atom is about 0.000 000 000 1 m. Writing all those zeros is wasteful, so we
        write <Tex>{"3.0 \\times 10^{8}"}</Tex> and <Tex>{"1.0 \\times 10^{-10}"}</Tex>. Each number becomes two small parts: the
        <strong> significant digits</strong> and a <strong>power of ten</strong> that says where the decimal point goes. The point
        &ldquo;floats&rdquo; to wherever it is needed, which is where the name comes from.
      </p>
      <Figure title="The point floats, the digits stay" caption="Same three significant digits, very different sizes. Slide the exponent and watch the point float.">
        <FloatingPoint />
      </Figure>
      <Analogy>
        <p>
          It is like describing a distance with a number and a unit: &ldquo;3.45 millimetres&rdquo;, &ldquo;3.45 metres&rdquo;, &ldquo;3.45 kilometres&rdquo;.
          You always give three digits of detail, and the unit tells you the scale. Small things get small units, big things get big units,
          and the <em>relative</em> precision (three digits) stays the same.
        </p>
      </Analogy>

      <h2>The same thing in binary: sign, exponent, mantissa</h2>
      <p>
        A binary floating-point number splits its bits into three fields:
      </p>
      <ul>
        <li><strong>Sign</strong> (1 bit): 0 for positive, 1 for negative.</li>
        <li><strong>Exponent</strong> (a few bits): which power of <em>two</em> to multiply by. This sets the <em>size</em> of the number.</li>
        <li><strong>Mantissa</strong> (the rest; also called the fraction or significand): the significant binary digits. This sets the <em>detail</em>.</li>
      </ul>
      <Tex block>{"x = (-1)^{\\text{sign}} \\times 2^{\\,\\text{exponent} - \\text{bias}} \\times \\Bigl(1 + \\tfrac{\\text{mantissa}}{2^{M}}\\Bigr)"}</Tex>
      <p>
        Two small tricks make it work. In binary scientific notation the leading digit is always 1 (just as in decimal it is never 0),
        so it is not stored: a free extra bit of precision called the <strong>hidden 1</strong>. And the exponent is stored as an ordinary
        unsigned integer with a fixed <strong>bias</strong> subtracted, so that it can be negative (for numbers below 1). (This bias has nothing to do with
          the bias of a neuron; it is an unlucky reuse of the word.)
        </p>
        <p>
          Let&apos;s store the number 5 by hand in FP8 E4M3, a format with 4 exponent bits, 3 mantissa bits and a bias of 7. First, write 5 as a power of two times
          something between 1 and 2: 5 = 4 × 1.25, and 4 is <Tex>{"2^2"}</Tex>. So the exponent is 2, stored as 2 + 7 = 9, which is <code>1001</code>. The leading 1 of
          1.25 is hidden, so only 0.25 is left. Three bits count in eighths, and 0.25 is 2 eighths, so the mantissa is <code>010</code>. The sign is 0. All together:
          <code> 0 1001 010</code>.
        </p>
        <p>
          A few bit patterns are
        reserved: all zeros means zero (or a tiny <Term tip="Numbers smaller than the smallest normal value. They drop the hidden 1 so values can fade gradually to zero instead of jumping.">subnormal</Term> number),
        and in most formats all-ones in the exponent means infinity or <em>NaN</em> (&ldquo;not a number&rdquo;, the result of things like 0 ÷ 0).
      </p>
      <Figure title="Sign, exponent and fraction" caption="Click bits to flip them, switch formats, or type a number to encode it. Try 0.1 (no binary format stores it exactly), 2049 in FP16, and 70000 in FP16 versus BF16.">
        <BitLayout />
      </Figure>
      <Picture>
        <p>
          Picture the exponent as choosing which <em>shelf</em> a number sits on: 1 to 2, 2 to 4, 4 to 8, and so on, each shelf twice as wide as the one before.
          The mantissa then picks one of a fixed number of evenly spaced slots on that shelf. Every shelf has the same number of slots, so wide shelves have wide gaps.
        </p>
      </Picture>

      <h2>Where the values sit</h2>
      <p>
        That shelf picture is the most important fact about floating point. Between any two powers of two (a <strong>binade</strong>) a format with
        <Tex>{"M"}</Tex> mantissa bits has exactly <Tex>{"2^M"}</Tex> evenly spaced values. Go up one binade and the gaps double:
      </p>
      <Figure title="The gaps double at every shelf" caption="Values between 1 and 8. Each binade (shelf) holds the same number of values; the gap doubles from one to the next.">
        <Binades />
      </Figure>
      <p>
        So the <em>absolute</em> error grows with the size of the number, but the <em>relative</em> error (error divided by the value) stays about the same
        everywhere. Compare that with an integer grid, which has one fixed spacing. On a logarithmic axis, where every step is ×4, the difference is striking:
      </p>
      <Figure title="Floats keep detail near zero" caption="Both formats use 8 bits. The integer grid crowds its values at the top of its range and has nothing below its step size; the float spreads them evenly across 18 binades. Slide the integer scale: you can move its window, but not widen it.">
        <Density />
      </Figure>
      <Callout>
        Integers give the same <em>absolute</em> precision everywhere in a narrow range. Floats give the same <em>relative</em> precision across an enormous range.
        That is why floats are the default for values whose size you do not know in advance.
      </Callout>

      <h2>The family of formats</h2>
      <p>
        Every floating-point format is the same recipe with a different split of bits. More exponent bits buy <strong>range</strong> (how big and how small);
        more mantissa bits buy <strong>precision</strong> (how many significant digits).
      </p>
      <Figure title="Where each format spends its bits" caption="Bit budgets. BF16 keeps FP32's 8 exponent bits and cuts the mantissa; FP16 does the opposite; FP8 comes in two splits; FP4 has just 4 bits in total.">
        <FormatBars />
      </Figure>
      <Figure title="Range or precision, not both" caption="Range of each format (bars, log scale) and its precision in decimal digits. Note how FP16's range is tiny compared with BF16's, even though both use 16 bits.">
        <RangeChart />
      </Figure>
      <DataTable
        head={["Format", "Bits (s/e/m)", "Largest", "Smallest normal", "Typical use"]}
        rows={[
          ["FP32", "1 / 8 / 23", "3.4 × 10³⁸", "1.2 × 10⁻³⁸", "Running totals, and the master weights in training"],
          ["FP16", "1 / 5 / 10", "65,504", "6.1 × 10⁻⁵", "Inference weights and activations (older default)"],
          ["BF16", "1 / 8 / 7", "3.4 × 10³⁸", "1.2 × 10⁻³⁸", "Training and serving large models (today's default)"],
          ["FP8 E4M3", "1 / 4 / 3", "448", "0.0156 (2⁻⁶)", "Weights and activations in FP8 inference"],
          ["FP8 E5M2", "1 / 5 / 2", "57,344", "6.1 × 10⁻⁵ (2⁻¹⁴)", "Gradients in FP8 training"],
          ["FP4 E2M1", "1 / 2 / 1", "6", "1", "Weights (and activations) in newest chips, with block scales"],
        ]}
      />
      <ul>
        <li><strong>FP16</strong> has good precision but a small range: anything above 65,504 becomes infinity. Large models sometimes produce values that big, which is a real failure mode.</li>
        <li><strong>BF16</strong> (&ldquo;brain float&rdquo;) chops FP32&apos;s mantissa but keeps its full exponent. It is coarse (about 2–3 significant digits) but practically never overflows, and converting from FP32 is just dropping bits. That is why it took over.</li>
        <li><strong>FP8</strong> has two variants standardised by the Open Compute Project (OCP), a group of hardware companies: <strong>E4M3</strong> (more precision, max 448) and <strong>E5M2</strong> (more range).</li>
        <li><strong>FP4 E2M1</strong> has only 15 distinct values: ±0, 0.5, 1, 1.5, 2, 3, 4, 6. It is only usable together with a scale shared by a small block of values.</li>
      </ul>
      <Figure title="Even four bits are finer near zero" caption="Every value an FP4 E2M1 number can take. Even a 4-bit float keeps the 'denser near zero' shape.">
        <FP4Line />
      </Figure>

      <h2>Tiny floats need a shared scale</h2>
      <p>
        FP8 and especially FP4 have such small ranges that values are almost always stored with an extra <strong>scale</strong>, like the integer quantization of the last chapter. Newer formats share one scale across a small block, which is called <strong>block floating point</strong>. The OCP <strong>MX</strong> (microscaling) formats, for example,
        give every block of 32 values one shared 8-bit power-of-two scale; NVIDIA&apos;s NVFP4 uses blocks of 16 with an FP8 scale. The block scale handles the
        range; each tiny element only has to handle the detail.
      </p>
      <Figure title="One scale shared by a whole block" caption="Block scaling: one shared scale per block, plus a small element per value. The scale costs only 8 bits ÷ 32 values = 0.25 extra bits per value in MXFP4.">
        <BlockScale />
      </Figure>

      <h2>Rounding, and why sums need more bits</h2>
      <p>
        Every operation on floats rounds its result to the nearest representable value. Usually that is harmless, but it has a nasty effect on long sums.
        In FP16, numbers between 2048 and 4096 are spaced <strong>2</strong> apart. So 2048 + 1 = 2049 rounds right back to 2048, and a running total
        that keeps adding 1 gets stuck there forever:
      </p>
      <Figure title="The sum gets stuck" caption="Adding the same small number over and over, rounding to FP16 after each step. The red line stalls once the gap between FP16 values grows larger than the increment.">
        <SumStall />
      </Figure>
      <Callout kind="warn" title="Multiply small, accumulate big">
        A single dot product in a large model sums thousands of products. If the running total were kept in FP16 or FP8, small contributions would vanish in the same way.
        So AI hardware multiplies low-precision inputs but <strong>accumulates in FP32</strong> (or wider), and only rounds the final result back down.
      </Callout>

      <Quiz
        q="BF16 and FP16 are both 16 bits. Which statement is true?"
        choices={["BF16 has more precision", "BF16 has a much larger range but less precision", "They have the same range", "FP16 can represent 100,000"]}
        answer={1}
        explain="BF16 spends 8 bits on the exponent (same range as FP32, up to about 3.4 × 10³⁸) and only 7 on the mantissa. FP16 spends 5 on the exponent (max 65,504) and 10 on the mantissa."
      />
      <Quiz
        q="In a floating-point format, what happens to the gap between neighbouring values as numbers get bigger?"
        choices={["It stays the same", "It shrinks", "It doubles at each power of two", "It depends on the sign"]}
        answer={2}
        explain="Each binade (power-of-two interval) has the same number of values but is twice as wide as the previous one, so the gap doubles. Relative precision stays roughly constant."
      />
      <Quiz
        q="Why do chips keep the running sum of a dot product in FP32 even when inputs are FP8?"
        choices={["FP32 multipliers are faster", "Small additions to a large total would be rounded away in a narrow format", "FP8 cannot represent zero", "To save memory"]}
        answer={1}
        explain="Once the total is large, the gap between representable values exceeds each new product, so adding it changes nothing. A wide accumulator keeps those contributions."
      />

      <Recap items={[
        <>Floating point is binary scientific notation: <strong>sign</strong>, <strong>exponent</strong> (size) and <strong>mantissa</strong> (detail).</>,
        <>Each power-of-two interval holds the same number of values, so gaps grow with size and <strong>relative</strong> precision stays constant.</>,
        <>Exponent bits buy range; mantissa bits buy precision. FP16 = precise but small range (max 65,504); BF16 = FP32&apos;s range with ~2–3 digits.</>,
        <>FP8 (E4M3, E5M2) and FP4 (E2M1) need a <strong>scale</strong>, increasingly one per small block (MX formats).</>,
        <>Rounding makes long sums stall, so hardware multiplies in low precision and <strong>accumulates in FP32</strong>.</>,
      ]} />
      <p>Next: <em>Hardware cost of multipliers and MACs</em>. We know what each format can store; now we see what each one costs to build and to run.</p>
    </>
  );
}
