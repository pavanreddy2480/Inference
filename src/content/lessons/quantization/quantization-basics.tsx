"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, Tabs, palette } from "@/components/kit";

const BASE = [-0.92, -0.71, -0.58, -0.49, -0.41, -0.33, -0.27, -0.22, -0.18, -0.14, -0.11, -0.08, -0.05, -0.02,
  0.01, 0.04, 0.07, 0.1, 0.13, 0.17, 0.21, 0.26, 0.31, 0.38, 0.46, 0.55, 0.68, 0.85];

/** Interactive quantization grid: original values (top) snap to the nearest grid point (bottom). */
function GridDemo() {
  const [bits, setBits] = useState(4);
  const [outlier, setOutlier] = useState(1);
  const [asym, setAsym] = useState(false);

  const vals = outlier > 1 ? [...BASE, outlier] : BASE;
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const absmax = Math.max(Math.abs(mn), Math.abs(mx));
  const n = 2 ** bits;

  let step: number, zero: number, qmin: number, qmax: number;
  if (asym) { step = (mx - mn) / (n - 1); zero = Math.round(-mn / step); qmin = 0; qmax = n - 1; }
  else { qmax = 2 ** (bits - 1) - 1; qmin = -qmax; step = absmax / qmax; zero = 0; }
  const quant = (v: number) => {
    const q = Math.min(qmax, Math.max(qmin, Math.round(v / step) + zero));
    return (q - zero) * step;
  };
  const deq = vals.map(quant);
  const mse = vals.reduce((a, v, i) => a + (v - deq[i]) ** 2, 0) / vals.length;
  const used = new Set(deq.map((d) => d.toFixed(6))).size;

  const W = 640, H = 250, L = 30, R = 30;
  const dom = absmax * 1.04;
  const X = (v: number) => L + ((v + dom) / (2 * dom)) * (W - L - R);
  const ticks: number[] = [];
  for (let q = qmin; q <= qmax; q++) ticks.push((q - zero) * step);
  const yTop = 62, yBot = 190;

  return (
    <div>
      <Svg w={W} h={H} label="Original values on a number line snapping to the nearest point of a uniform grid">
        {ticks.map((t, i) => <line key={i} x1={X(t)} x2={X(t)} y1={yTop + 14} y2={yBot - 14} stroke={palette.line} strokeOpacity={0.5} />)}
        <Label x={L} y={20} anchor="start" size={12} bold tone="ink">Original (FP16)</Label>
        <Label x={L} y={H - 18} anchor="start" size={12} bold tone="ink">Quantized then dequantized</Label>
        <line x1={X(0)} x2={X(0)} y1={30} y2={H - 30} stroke={palette.muted} strokeDasharray="2 4" />
        {vals.map((v, i) => (
          <g key={i}>
            <motion.line animate={{ x1: X(v), x2: X(deq[i]) }} y1={yTop} y2={yBot} stroke={palette.ochre} strokeOpacity={0.5} />
            <circle cx={X(v)} cy={yTop} r={4.5} fill={i === BASE.length ? palette.plum : palette.blue} />
            <motion.circle animate={{ cx: X(deq[i]) }} cy={yBot} r={4.5} fill={i === BASE.length ? palette.plum : palette.clay} />
          </g>
        ))}
        <Label x={W - R} y={20} anchor="end" size={12}>{n} levels · step {step.toFixed(3)}</Label>
      </Svg>
      <div className="mt-4 space-y-2">
        <Slider label="Bits" value={bits} min={2} max={8} onChange={setBits} format={(v) => `${v}-bit`} />
        <Slider label="Outlier value" value={outlier} min={1} max={12} step={0.5} onChange={setOutlier} format={(v) => (v <= 1 ? "none" : `${v}`)} />
        <div className="flex items-center gap-3 text-sm text-soft">
          <span className="w-36 shrink-0">Scheme</span>
          <button onClick={() => setAsym(false)} className={`rounded-full border px-3 py-1 ${!asym ? "border-clay text-ink" : "border-line2"}`}>Symmetric</button>
          <button onClick={() => setAsym(true)} className={`rounded-full border px-3 py-1 ${asym ? "border-clay text-ink" : "border-line2"}`}>Asymmetric</button>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Mean squared error", mse.toExponential(1)], ["Step size", step.toFixed(3)], ["Distinct outputs used", `${used} of ${vals.length} values`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function Granularity() {
  // 4 rows x 8 cols weight matrix; each coloured block shares one scale
  const cell = 28;
  const draw = (group: (r: number, c: number) => number, label: string) => (
    <Svg w={420} h={190} label={label}>
      {Array.from({ length: 4 }).flatMap((_, r) => Array.from({ length: 8 }).map((_, c) => {
        const g = group(r, c);
        const tones = [palette.blue, palette.clay, palette.sage, palette.plum, palette.ochre, palette.teal, palette.blue, palette.clay];
        return <rect key={`${r}${c}`} x={90 + c * cell} y={30 + r * cell} width={cell - 3} height={cell - 3} rx={4} fill={tones[g % tones.length]} fillOpacity={0.35} stroke={tones[g % tones.length]} />;
      }))}
      <Label x={90 + 4 * cell} y={20} size={12} tone="ink" bold>input channels →</Label>
      <text transform="translate(60 90) rotate(-90)" textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>output rows</text>
    </Svg>
  );
  return (
    <Tabs tabs={[
      { label: "Per-tensor", content: <div>{draw(() => 0, "One scale for the whole matrix")}<p className="text-center text-sm text-muted">1 scale. Cheapest; one big weight stretches the grid for everyone.</p></div> },
      { label: "Per-channel", content: <div>{draw((r) => r, "One scale per output row")}<p className="text-center text-sm text-muted">1 scale per output row. The standard for INT8 weights.</p></div> },
      { label: "Per-group", content: <div>{draw((r, c) => r * 2 + Math.floor(c / 4), "One scale per group of 4 values")}<p className="text-center text-sm text-muted">1 scale per group (typically 32–128 values). Standard for 4-bit weights.</p></div> },
    ]} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A trained model stores billions of numbers, usually as 16-bit floats. <strong>Quantization</strong> stores them with fewer bits,
        by snapping each number to the nearest point on a small, evenly spaced grid. Fewer bits means fewer bytes to read, and
        since decoding is memory-bound, fewer bytes means faster tokens.
      </p>

      <h2>The mapping</h2>
      <p>
        Pick a <strong>scale</strong> <Tex>{"s"}</Tex> (the grid spacing) and, optionally, a <strong>zero-point</strong> <Tex>{"z"}</Tex> (which integer stands for 0.0).
        Quantizing a real value <Tex>{"x"}</Tex> and recovering an approximation of it:
      </p>
      <Tex block>{"q = \\operatorname{clamp}\\!\\left(\\operatorname{round}\\!\\left(\\tfrac{x}{s}\\right) + z,\\; q_{\\min},\\, q_{\\max}\\right), \\qquad \\hat{x} = s\\,(q - z)"}</Tex>
      <p>
        Only the small integer <Tex>{"q"}</Tex> is stored, plus the shared <Tex>{"s"}</Tex> and <Tex>{"z"}</Tex>. The difference <Tex>{"x - \\hat{x}"}</Tex> is the
        <strong> rounding error</strong>, at most <Tex>{"s/2"}</Tex> for values inside the range. With <Tex>{"b"}</Tex> bits there are <Tex>{"2^b"}</Tex> grid points.
      </p>
      <ul>
        <li><strong>Symmetric</strong>: <Tex>{"z=0"}</Tex>, grid centred on zero, <Tex>{"s = \\max|x| / q_{\\max}"}</Tex>. Simple and fast; wastes half a level if the data is lopsided.</li>
        <li><strong>Asymmetric</strong>: the grid spans exactly <Tex>{"[\\min x, \\max x]"}</Tex> using a zero-point. Better for skewed data such as post-ReLU activations.</li>
      </ul>

      <Figure caption="Blue dots are original values; red dots are where they land after rounding. Lower the bits to see the grid coarsen, then add an outlier.">
        <GridDemo />
      </Figure>

      <Callout>
        The grid spacing is set by the <em>largest</em> value, not the typical one. One outlier stretches the grid, and the many ordinary values
        collapse onto a handful of levels. Most of quantization research is about handling outliers.
      </Callout>

      <h2>Granularity: how many values share a scale</h2>
      <p>
        The fix for outliers is to limit their blast radius. Give each small group its own scale, so an outlier only hurts its neighbours.
        Finer groups cost extra storage for the scales (a 16-bit scale per 64 weights adds about 0.25 bits per weight).
      </p>
      <Figure caption="Each colour is a block of weights sharing one scale.">
        <Granularity />
      </Figure>

      <h2>What gets quantized, and why it matters</h2>
      <p>
        <strong>Weight-only</strong> quantization (e.g. W4A16) stores weights in 4 bits but dequantizes them to 16-bit on the fly before the matmul.
        It saves memory and bandwidth, the bottleneck in decoding, but the arithmetic is still 16-bit. <strong>Weight-and-activation</strong> quantization
        (e.g. W8A8) also quantizes the inputs, so the matmul itself runs on INT8 or FP8 tensor cores at higher throughput. That helps compute-bound work such as prefill and large batches.
      </p>
      <DataTable
        head={["70B-parameter model", "Bits/weight", "Weights size"]}
        rows={[["FP16 / BF16", "16", "≈ 140 GB"], ["INT8 / FP8", "8", "≈ 70 GB"], ["INT4 (group scales)", "≈ 4.25", "≈ 37 GB"]]}
      />
      <p>The 4-bit row is the difference between needing two 80 GB GPUs and fitting on one.</p>

      <Callout kind="warn">
        Lower error on the weights is not the goal; unchanged model output is. Two quantizations with the same weight error can differ a lot in perplexity,
        which is why the next chapter uses calibration data.
      </Callout>
    </>
  );
}
