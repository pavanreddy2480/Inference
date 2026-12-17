"use client";
import { useMemo, useState } from "react";
import { Callout, Figure, Slider, Svg, Box, Arrow, Label, Tex, DataTable, palette } from "@/components/kit";

const N = 48;
/** Deterministic, roughly bell-shaped data with a positive mean. */
function makeData(outlier: boolean) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  return Array.from({ length: N }, (_, i) => {
    if (outlier && i === 20) return 11;
    return 0.5 + (rnd() + rnd() + rnd() + rnd() - 2) * 1.5;
  });
}

function quantGroup(x: number[], bits: number, sym: boolean) {
  if (sym) {
    const qmax = 2 ** (bits - 1) - 1;
    const amax = Math.max(...x.map(Math.abs));
    const s = amax === 0 ? 1 : amax / qmax;
    return { s, deq: x.map((v) => Math.min(qmax, Math.max(-qmax - 1, Math.round(v / s))) * s) };
  }
  const qmax = 2 ** bits - 1;
  const lo = Math.min(0, ...x), hi = Math.max(0, ...x);
  const s = hi === lo ? 1 : (hi - lo) / qmax;
  const z = Math.round(-lo / s);
  return { s, deq: x.map((v) => (Math.min(qmax, Math.max(0, Math.round(v / s) + z)) - z) * s) };
}

function Quantizer() {
  const [bits, setBits] = useState(4);
  const [sym, setSym] = useState(true);
  const [outlier, setOutlier] = useState(false);
  const [group, setGroup] = useState(N);
  const data = useMemo(() => makeData(outlier), [outlier]);
  const { deq, scales } = useMemo(() => {
    const out: number[] = [], sc: number[] = [];
    for (let g = 0; g < N; g += group) {
      const r = quantGroup(data.slice(g, g + group), bits, sym);
      out.push(...r.deq); sc.push(r.s);
    }
    return { deq: out, scales: sc };
  }, [data, bits, sym, group]);
  const mse = data.reduce((a, v, i) => a + (v - deq[i]) ** 2, 0) / N;
  const power = data.reduce((a, v) => a + v * v, 0) / N;
  const sqnr = 10 * Math.log10(power / Math.max(mse, 1e-12));

  const W = 620, H = 230, T = 14, Bm = 22;
  const lo = Math.min(-2.5, ...data) - 0.3, hi = Math.max(3, ...data) + 0.3;
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - Bm);
  const slot = (W - 20) / N;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  return (
    <div>
      <Svg w={W} h={H} label="Original values as dots and their quantized reconstructions as bars">
        <line x1={10} x2={W - 10} y1={Y(0)} y2={Y(0)} stroke={palette.line} />
        {Array.from({ length: Math.ceil(N / group) }, (_, g) => g > 0 && (
          <line key={g} x1={10 + g * group * slot} x2={10 + g * group * slot} y1={T} y2={H - Bm} stroke={palette.line} strokeDasharray="3 4" strokeOpacity={0.6} />
        ))}
        {data.map((v, i) => (
          <g key={i}>
            <rect x={10 + i * slot + slot * 0.2} width={slot * 0.6} y={Math.min(Y(0), Y(deq[i]))} height={Math.abs(Y(deq[i]) - Y(0))} fill={palette.sage} fillOpacity={0.55} />
            <circle cx={10 + i * slot + slot / 2} cy={Y(v)} r={2.6} fill={palette.ink} />
          </g>
        ))}
        <Label x={14} y={H - 6} anchor="start" size={11}>● original value   ▮ value after quantize → dequantize</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Bits" value={bits} min={2} max={8} onChange={setBits} format={(v) => `INT${v}`} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-soft">
        <button className={btn(sym)} onClick={() => setSym(true)}>Symmetric</button>
        <button className={btn(!sym)} onClick={() => setSym(false)}>Asymmetric (zero-point)</button>
        <span className="mx-1 text-muted">|</span>
        <button className={btn(outlier)} onClick={() => setOutlier(!outlier)}>{outlier ? "Outlier on" : "Add outlier"}</button>
        <span className="mx-1 text-muted">|</span>
        {[N, 16, 8].map((g) => <button key={g} className={btn(group === g)} onClick={() => setGroup(g)}>{g === N ? "per-tensor" : `groups of ${g}`}</button>)}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Step size s", scales.length === 1 ? scales[0].toFixed(3) : `${Math.min(...scales).toFixed(3)}–${Math.max(...scales).toFixed(3)}`], ["SQNR", `${sqnr.toFixed(1)} dB`], ["Bits/value incl. FP16 scales", (bits + (16 * scales.length) / N).toFixed(2)]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function Int8Pipeline() {
  return (
    <Svg w={620} h={190} label="INT8 matrix multiply: quantize inputs, integer multiply, 32-bit accumulate, rescale">
      <Box x={10} y={20} w={100} h={46} label="x" sub="FP16 activations" tone="blue" />
      <Box x={10} y={110} w={100} h={46} label="W" sub="INT8 weights" tone="sage" />
      <Box x={150} y={20} w={100} h={46} label="quantize" sub="q = round(x/s)" tone="blue" fill />
      <Box x={290} y={65} w={110} h={56} label="INT8 × INT8" sub="integer MACs" tone="clay" fill />
      <Box x={440} y={65} w={80} h={56} label="INT32" sub="accumulator" tone="ochre" fill />
      <Box x={535} y={65} w={75} h={56} label="× sₓ·s_w" sub="→ FP16" tone="plum" fill />
      <Arrow x1={110} y1={43} x2={150} y2={43} />
      <Arrow x1={250} y1={43} x2={290} y2={85} />
      <Arrow x1={110} y1={133} x2={290} y2={103} />
      <Arrow x1={400} y1={93} x2={440} y2={93} />
      <Arrow x1={520} y1={93} x2={535} y2={93} />
      <Label x={345} y={150} size={12}>products need up to 16 bits, sums of thousands need 32</Label>
      <Label x={345} y={170} size={12}>so accumulation is INT32 and only the final result is rescaled</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Integers drop the exponent entirely. An INT8 value is just one of 256 evenly spaced levels, and INT4 one of 16. That uniform grid is cheap to compute with, and a
        per-tensor or per-group <strong>scale</strong> maps it onto the real range of the data.
      </p>

      <h2>Quantization: a scale and a zero-point</h2>
      <p>Real values <Tex>{"x"}</Tex> are approximated from an integer <Tex>{"q"}</Tex>:</p>
      <Tex block>{"q = \\operatorname{clamp}\\bigl(\\operatorname{round}(x/s) + z\\bigr), \\qquad \\hat x = s\\,(q - z)"}</Tex>
      <ul>
        <li><strong>Symmetric</strong>: <Tex>{"z = 0"}</Tex> and <Tex>{"s = \\max|x| / (2^{b-1}-1)"}</Tex>. Simple and fastest (no correction term), but wastes levels if the data is lopsided.</li>
        <li><strong>Asymmetric</strong>: <Tex>{"s = (x_{\\max}-x_{\\min})/(2^b-1)"}</Tex> and a zero-point <Tex>{"z"}</Tex> so that real 0 lands exactly on an integer. Uses every level, at the price of extra arithmetic.</li>
      </ul>
      <p>
        The step <Tex>{"s"}</Tex> is the largest rounding error you can make (half of it, after rounding). Fewer bits means a bigger step; one outlier stretches the range and so the step for everyone.
      </p>
      <Figure caption="48 values, quantized and dequantized. Lower the bits, add the outlier, then shrink the group size to see why LLM quantizers scale per group.">
        <Quantizer />
      </Figure>

      <Callout>
        Quantization error is set by the ratio of the range to the number of levels. Outliers inflate the range; smaller groups confine their damage to a few neighbours, at the cost of storing more scales.
      </Callout>

      <h2>How integer matmul works</h2>
      <p>
        Because <Tex>{"\\hat x = s_x q_x"}</Tex> and <Tex>{"\\hat w = s_w q_w"}</Tex>, a dot product factors into an integer sum and one rescale:
      </p>
      <Tex block>{"\\sum_i \\hat x_i \\hat w_i = s_x\\, s_w \\sum_i q_{x,i}\\, q_{w,i}"}</Tex>
      <Figure caption="The expensive inner loop is entirely integer; floating point appears once per output.">
        <Int8Pipeline />
      </Figure>

      <h2>Where integers win</h2>
      <DataTable
        head={["Format", "Levels", "Bytes per 70B-parameter model", "Notes"]}
        rows={[
          ["FP16 / BF16", "65,536 codes", "140 GB", "Baseline"],
          ["INT8", "256", "70 GB", "Usually near-lossless for weights; activations need care"],
          ["INT4", "16", "≈ 35 GB + scales", "Needs groups (e.g. 64–128) and good calibration"],
        ]}
      />
      <ul>
        <li><strong>Bytes.</strong> Decode is memory-bound, so reading 4-bit weights instead of 16-bit cuts the dominant traffic by up to 4×. <strong>Weight-only</strong> quantization (INT4 weights, FP16 activations) captures this: weights are unpacked and rescaled in registers just before the math.</li>
        <li><strong>Compute.</strong> Modern accelerators run INT8 tensor-core math at roughly twice their FP16 rate. This needs <strong>both</strong> operands in INT8 (W8A8), which helps compute-bound work such as prefill.</li>
        <li><strong>Silicon.</strong> Integer multipliers and adders are smaller and use less energy than floating-point ones (next chapter).</li>
      </ul>
      <Callout kind="warn" title="Where integers break">
        Activations in large language models contain a few channels with magnitudes far above the rest. Per-tensor INT8 activations lose the small values; techniques such as per-channel scaling, rotating or migrating the outliers into the weights, and keeping sensitive layers in higher precision exist for this reason. INT4 is rarely used for activations.
      </Callout>
      <p>Next: why the arithmetic units for these formats differ so much in area and energy.</p>
    </>
  );
}
