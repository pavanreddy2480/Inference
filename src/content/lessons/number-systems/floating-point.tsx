"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

type Fmt = { name: string; e: number; m: number; bias: number; fn?: boolean };
const FORMATS: Fmt[] = [
  { name: "FP32", e: 8, m: 23, bias: 127 },
  { name: "FP16", e: 5, m: 10, bias: 15 },
  { name: "BF16", e: 8, m: 7, bias: 127 },
  { name: "FP8 E5M2", e: 5, m: 2, bias: 15 },
  { name: "FP8 E4M3", e: 4, m: 3, bias: 7, fn: true }, // OCP "FN" variant: no infinities, one NaN pattern
];

type Kind = "normal" | "subnormal" | "zero" | "inf" | "nan";
function decodeFields(f: Fmt, s: number, e: number, m: number): { value: number; kind: Kind } {
  const sign = s ? -1 : 1;
  const emax = 2 ** f.e - 1;
  if (e === 0) return m === 0 ? { value: sign * 0, kind: "zero" } : { value: sign * (m / 2 ** f.m) * 2 ** (1 - f.bias), kind: "subnormal" };
  if (f.fn) { if (e === emax && m === 2 ** f.m - 1) return { value: NaN, kind: "nan" }; }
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
  if (Number.isNaN(x)) return toBits(f, 0, emaxField, f.fn ? 2 ** f.m - 1 : 2 ** (f.m - 1));
  const s = x < 0 || Object.is(x, -0) ? 1 : 0;
  const a = Math.abs(x);
  if (f.name === "FP32") {
    const dv = new DataView(new ArrayBuffer(4));
    dv.setFloat32(0, x);
    const u = dv.getUint32(0);
    return Array.from({ length: 32 }, (_, i) => (u >>> (31 - i)) & 1);
  }
  const topE = f.fn ? emaxField : emaxField - 1; // largest exponent field used by finite numbers
  const topM = f.fn ? 2 ** f.m - 2 : 2 ** f.m - 1;
  const maxFinite = (1 + topM / 2 ** f.m) * 2 ** (topE - f.bias);
  const halfUlp = 2 ** (topE - f.bias - f.m - 1);
  if (a >= maxFinite + halfUlp) return f.fn ? toBits(f, s, topE, topM) : toBits(f, s, emaxField, 0);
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
    <Svg w={620} h={190} label="Bit budget of each format: sign, exponent and mantissa widths">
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
      <rect x={400} y={160} width={12} height={12} fill={palette.clay} fillOpacity={0.5} /><Label x={416} y={171} anchor="start" size={11}>sign</Label>
      <rect x={456} y={160} width={12} height={12} fill={palette.blue} fillOpacity={0.5} /><Label x={472} y={171} anchor="start" size={11}>exponent: range</Label>
      <rect x={400} y={178} width={12} height={12} fill={palette.sage} fillOpacity={0.5} /><Label x={416} y={189} anchor="start" size={11}>mantissa: precision</Label>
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
      <Slider label="Mantissa bits" value={mb} min={1} max={5} onChange={setMb} format={(v) => `${v} → ${2 ** v} per binade`} />
    </div>
  );
}

const maxFinite = (f: Fmt) => (f.fn ? (2 - 2 ** (1 - f.m)) * 2 ** (2 ** f.e - 1 - f.bias) : (2 - 2 ** -f.m) * 2 ** (2 ** f.e - 2 - f.bias));
const sci = (v: number) => (v >= 1e4 || v < 1e-2 ? v.toExponential(2) : String(+v.toPrecision(5)));

export default function Chapter() {
  return (
    <>
      <p>
        Every number in a neural network is stored in some format, and that format sets the memory footprint, the speed of the multipliers and how much error creeps in.
        Floating-point formats all follow one recipe; they differ only in how many bits go to each part.
      </p>

      <h2>Scientific notation in binary</h2>
      <p>A floating-point number has three fields: a <strong>sign</strong> bit, an <strong>exponent</strong> that scales the number by a power of two, and a <strong>mantissa</strong> (fraction) that supplies the significant digits.</p>
      <Tex block>{"x = (-1)^{s} \\times 2^{\\,e - \\text{bias}} \\times \\Bigl(1 + \\tfrac{m}{2^{M}}\\Bigr)"}</Tex>
      <p>
        The leading 1 is implied (not stored), so a mantissa of <Tex>{"M"}</Tex> bits gives <Tex>{"M+1"}</Tex> bits of precision. The bias lets the stored exponent be an unsigned integer. Reserved
        patterns cover zero, subnormals (tiny numbers with no implicit 1), infinities and NaN. Flip bits below and watch the value change; try 0.1, which no binary format can store exactly.
      </p>
      <Figure caption="Click bits to flip them, pick a format, or encode a number. E4M3 follows the common OCP 'FN' variant: no infinity, one NaN pattern, max 448.">
        <BitLayout />
      </Figure>

      <h2>Range versus precision</h2>
      <p>The exponent field sets how large and small the numbers can get; the mantissa sets how finely they are resolved. With a fixed bit budget, one is bought with the other:</p>
      <Figure caption="Bit budgets. BF16 keeps FP32's exponent and trims the mantissa; FP16 trades range for precision; FP8 splits two ways.">
        <FormatBars />
      </Figure>
      <DataTable
        head={["Format", "Bits", "Max finite", "Min normal", "Rel. spacing 2^−M"]}
        rows={FORMATS.map((f) => [f.name, 1 + f.e + f.m, sci(maxFinite(f)), sci(2 ** (1 - f.bias)), `2^−${f.m} ≈ ${sci(2 ** -f.m)}`])}
      />
      <p>
        Within every power-of-two interval (a <em>binade</em>) a format has exactly <Tex>{"2^M"}</Tex> evenly spaced values. The next binade has the same count but twice the spacing.
        Absolute error therefore grows with magnitude while <em>relative</em> error stays roughly constant, which is exactly what you want for values spanning many scales.
      </p>
      <Figure caption="Values between 1 and 8. Each binade holds 2^M values; the gap doubles from one binade to the next.">
        <Binades />
      </Figure>

      <Callout>
        Exponent bits buy range, mantissa bits buy precision, and the number of distinct codes is always <Tex>{"2^{\\text{bits}}"}</Tex>.
        Choosing a format is choosing where to spend those codes.
      </Callout>

      <h2>Which format where</h2>
      <ul>
        <li><strong>FP32</strong>: the safe default; used for accumulation, normalisation and optimizer state.</li>
        <li><strong>FP16</strong>: 3 decimal digits, but it overflows past 65504 and underflows below ~6e−5 (normal), so training needs loss scaling. Fine for most inference.</li>
        <li><strong>BF16</strong>: same range as FP32, only ~2–3 digits. No overflow worries, which is why it became the default for training and serving large models.</li>
        <li><strong>FP8</strong>: <strong>E4M3</strong> (more precision, range up to 448) for weights and activations, <strong>E5M2</strong> (more range) for gradients. The tiny range means values are rescaled by a stored scale factor per tensor or block.</li>
      </ul>

      <Callout kind="warn" title="Rounding bites in sums">
        In FP16, numbers in [2048, 4096) are spaced 2 apart, so adding 1 to 2048 rounds straight back to 2048. Try 2049 in the visualizer. Long dot products would stall like this, so hardware multiplies in low precision
        but <strong>accumulates in FP32</strong>.
      </Callout>
      <p>Integers sidestep the exponent entirely; the next chapter covers INT8 and INT4.</p>
    </>
  );
}
