"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, Tabs, Box, Arrow, palette } from "@/components/kit";

function Staircase() {
  const [bits, setBits] = useState(3);
  const n = 2 ** (bits - 1) - 1;
  const W = 420, H = 300, L = 40, T = 20, S = 240;
  const X = (v: number) => L + ((v + 1) / 2) * S;
  const Y = (v: number) => T + (1 - (v + 1) / 2) * S;
  let d = "";
  for (let k = -n; k <= n; k++) {
    const a = Math.max(-1, (k - 0.5) / n), b = Math.min(1, (k + 0.5) / n);
    d += `${k === -n ? "M" : "L"} ${X(a)} ${Y(k / n)} L ${X(b)} ${Y(k / n)} `;
  }
  return (
    <div>
      <Svg w={W} h={H} label="Fake quantization staircase with the straight-through gradient as a dashed diagonal">
        <line x1={L} x2={L + S} y1={Y(0)} y2={Y(0)} stroke={palette.line} />
        <line x1={X(0)} x2={X(0)} y1={T} y2={T + S} stroke={palette.line} />
        <line x1={X(-1)} y1={Y(-1)} x2={X(1)} y2={Y(1)} stroke={palette.ochre} strokeWidth={2} strokeDasharray="6 5" />
        <path d={d} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={L + S + 8} y={Y(1) + 4} anchor="start" size={12} tone="clay" bold>forward:</Label>
        <Label x={L + S + 8} y={Y(1) + 19} anchor="start" size={12} tone="clay">round()</Label>
        <Label x={L + S + 8} y={Y(0.5) + 4} anchor="start" size={12} tone="ochre" bold>backward:</Label>
        <Label x={L + S + 8} y={Y(0.5) + 19} anchor="start" size={12} tone="ochre">slope 1</Label>
        <Label x={X(0.0)} y={T + S + 22} size={12}>real-valued weight</Label>
      </Svg>
      <div className="mt-3"><Slider label="Bits" value={bits} min={2} max={4} onChange={setBits} format={(v) => `${v}-bit (${2 ** (v - 1) * 2 - 1} levels)`} /></div>
    </div>
  );
}

function NumberLine({ pts, labelAll = true, note }: { pts: number[]; labelAll?: boolean; note: string }) {
  const m = Math.max(...pts.map(Math.abs));
  const X = (v: number) => 40 + ((v / m + 1) / 2) * 540;
  return (
    <div>
      <Svg w={620} h={110} label={note}>
        <line x1={30} x2={590} y1={50} y2={50} stroke={palette.line} />
        {pts.map((p, i) => (
          <g key={i}>
            <circle cx={X(p)} cy={50} r={5} fill={palette.clay} />
            {(labelAll || Math.abs(p) === m || p === 0) && <Label x={X(p)} y={(i % 2 ? 80 : 32)} size={11} tone="ink">{p}</Label>}
          </g>
        ))}
        <Label x={310} y={104} size={12}>{note}</Label>
      </Svg>
    </div>
  );
}

const fp4Pos = [0, 0.5, 1, 1.5, 2, 3, 4, 6];
const fp4 = [...fp4Pos.slice(1).map((v) => -v).reverse(), ...fp4Pos];
const int4 = Array.from({ length: 16 }, (_, i) => i - 8);

export default function Chapter() {
  return (
    <>
      <p>
        Post-training methods hit a wall around 4 bits: rounding errors become too large to repair after the fact. <strong>Quantization-aware training</strong> (QAT)
        removes the wall by letting the model <em>learn</em> weights that survive rounding, and new number formats make the grid itself smarter.
      </p>

      <h2>Training through rounding</h2>
      <p>
        QAT inserts <strong>fake-quantization</strong> into the forward pass: weights are rounded to the grid and immediately converted back to floats, so the network
        computes with the same error it will have at inference. The snag is the gradient. <Tex>{"\\operatorname{round}"}</Tex> is a staircase: its derivative is zero almost everywhere,
        so no learning signal reaches the weights. The fix is the <strong>straight-through estimator</strong> (STE): in the backward pass, pretend rounding was the identity.
      </p>
      <Figure caption="Forward uses the staircase; backward uses the dashed diagonal. A full-precision copy of the weights is kept and updated; only the forward pass sees the rounded copy.">
        <Staircase />
      </Figure>
      <Callout>
        QAT works because the optimizer can move weights toward the nearest grid point <em>and</em> reshape the rest of the network to compensate. It costs a real
        training run (usually a short fine-tune of a pretrained model), which is why PTQ remains the default when it is good enough.
      </Callout>

      <h2>Formats below 8 bits</h2>
      <p>
        With 16 or fewer levels, <em>where</em> the levels sit matters. Integer grids are uniform. Floating-point grids are denser near zero, matching bell-shaped weight distributions.
      </p>
      <Figure caption="Representable values of three tiny formats (before applying a scale). FP4 here is E2M1: 1 sign, 2 exponent, 1 mantissa bit.">
        <Tabs tabs={[
          { label: "INT4", content: <NumberLine pts={int4} labelAll={false} note="INT4: 16 evenly spaced integers, −8…7" /> },
          { label: "FP4 (E2M1)", content: <NumberLine pts={fp4} note="FP4: 15 distinct values, dense near 0, sparse near ±6" /> },
          { label: "Ternary", content: <NumberLine pts={[-1, 0, 1]} note="Ternary: {−1, 0, +1} ≈ 1.58 bits (log₂ 3)" /> },
        ]} />
      </Figure>
      <p>
        A 4-bit float has too little range to cover real tensors on its own, so the <strong>microscaling</strong> formats attach a scale to each small block:
        MXFP4 shares an 8-bit power-of-two scale across 32 values; NVFP4 uses a finer block of 16 values with an FP8 scale (plus a per-tensor scale), which tracks local magnitude better at a cost of about 0.5 bit per value.
      </p>
      <DataTable
        head={["Format", "Bits", "Notes"]}
        rows={[
          ["INT8", "8", "Uniform; supported on nearly all accelerators; PTQ is usually enough"],
          ["FP8 (E4M3 / E5M2)", "8", "Native tensor-core support on Hopper-class GPUs and newer"],
          ["INT4 + group scales", "≈ 4.25", "Weight-only in practice; dequantized to FP16 for the matmul"],
          ["MXFP4 / NVFP4", "≈ 4.25 – 4.5", "Native FP4 tensor cores on Blackwell-class GPUs"],
          ["Ternary (BitNet b1.58)", "≈ 1.58", "Trained from scratch with QAT; matmul becomes additions"],
        ]}
      />
      <Callout kind="warn">
        Ternary and 1-bit models are not quantized versions of existing models. They are trained that way from the start, and today's evidence is mostly at small scale.
        A format is only fast if hardware multiplies it natively; otherwise it is dequantized first and you save memory but not math.
      </Callout>
      <p>Next: the other big tenant of GPU memory, the KV cache.</p>
    </>
  );
}
