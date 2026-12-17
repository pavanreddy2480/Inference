"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

function GptqDemo() {
  const steps = [
    { title: "Start: one row of weights", text: "Calibration data gives the layer's input statistics (the Hessian, roughly the covariance of the inputs). It tells GPTQ which weight errors hurt the output most." },
    { title: "Quantize the first column", text: "Round it to the grid. This leaves an error, shown in orange: the layer's output is now slightly off." },
    { title: "Compensate with the rest", text: "Spread the error over the columns not yet quantized, in proportion to how correlated their inputs are. They are still full precision, so they can absorb it." },
    { title: "Repeat for the next column", text: "Each column is rounded with the accumulated corrections already applied, then pushes its own error forward." },
    { title: "Done", text: "Every column is on the grid, and the rounding errors largely cancel in the layer's output, even though individual weights moved." },
  ];
  const nq = [0, 1, 1, 2, 6];
  const adjust = [false, false, true, false, false];
  const vals = ["0.42", "-0.31", "0.77", "0.12", "-0.55", "0.29"];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={150} label="GPTQ quantizing weight columns one at a time and adjusting the remaining columns">
        {vals.map((v, c) => {
          const done = c < nq[s];
          const adj = adjust[s] && c >= nq[s];
          const col = done ? palette.sage : adj ? palette.blue : palette.line;
          return (
            <g key={c}>
              <motion.rect x={20 + c * 102} y={40} width={90} height={50} rx={10} fill={palette.card} animate={{ stroke: col, strokeWidth: done || adj ? 2.5 : 1.5 }} />
              <Label x={65 + c * 102} y={62} size={14} tone="ink" bold>{done ? "INT4" : "FP16"}</Label>
              <Label x={65 + c * 102} y={80} size={11}>{done ? `q${c + 1} ✓` : adj ? `w${c + 1} + δ` : `w${c + 1} = ${v}`}</Label>
            </g>
          );
        })}
        <motion.g animate={{ opacity: s === 1 || s === 3 ? 1 : 0 }}>
          <rect x={20 + (nq[s] - 1) * 102 + 20} y={100} width={50} height={14} rx={3} fill={palette.ochre} fillOpacity={0.6} />
          <Label x={45 + (nq[s] - 1) * 102 + 20} y={135} size={11} tone="ochre" bold>rounding error</Label>
        </motion.g>
        <motion.g animate={{ opacity: s === 2 ? 1 : 0 }}>
          <path d="M 65 105 C 200 140, 400 140, 560 105" fill="none" stroke={palette.ochre} strokeWidth={2} markerEnd="url(#arrow)" />
          <Label x={310} y={140} size={11} tone="ochre" bold>push error into not-yet-quantized columns</Label>
        </motion.g>
      </Svg>
    )} />
  );
}

const XMAX = [1.2, 0.8, 1.0, 45, 1.5, 0.9, 1.1, 0.7];
const WMAX = [0.6, 0.5, 0.7, 0.4, 0.6, 0.5, 0.8, 0.5];

function SmoothDemo() {
  const [alpha, setAlpha] = useState(0.5);
  const s = XMAX.map((x, j) => x ** alpha / WMAX[j] ** (1 - alpha));
  const xs = XMAX.map((x, j) => x / s[j]);
  const ws = WMAX.map((w, j) => w * s[j]);
  const spread = (a: number[]) => Math.max(...a) / Math.min(...a);
  const panel = (data: number[], x0: number, title: string, tone: "clay" | "blue") => {
    const m = Math.max(...data);
    return (
      <g>
        <Label x={x0 + 140} y={20} size={13} tone="ink" bold>{title}</Label>
        {data.map((d, j) => (
          <g key={j}>
            <motion.rect x={x0 + j * 34 + 4} width={26} rx={3} fill={palette[tone]} fillOpacity={0.6}
              animate={{ y: 200 - (d / m) * 150, height: (d / m) * 150 }} />
            <Label x={x0 + j * 34 + 17} y={218} size={11}>{j + 1}</Label>
          </g>
        ))}
      </g>
    );
  };
  return (
    <div>
      <Svg w={640} h={240} label="Per-channel maximum of activations and weights before and after SmoothQuant scaling">
        {panel(xs, 20, "Activation max per channel", "clay")}
        {panel(ws, 340, "Weight max per channel", "blue")}
        <Label x={160} y={236} size={11}>input channel</Label><Label x={480} y={236} size={11}>input channel</Label>
      </Svg>
      <div className="mt-3"><Slider label="Migration strength α" value={alpha} min={0} max={1} step={0.05} onChange={setAlpha} format={(v) => v.toFixed(2)} /></div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Activation max / min across channels</div><div className="font-mono text-sm">{spread(xs).toFixed(1)}×</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Weight max / min across channels</div><div className="font-mono text-sm">{spread(ws).toFixed(1)}×</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <strong>Post-training quantization</strong> (PTQ) compresses a finished model without training it again: you run a few hundred
        sample sequences through it (<strong>calibration data</strong>), and use what you observe to choose the grid. The simplest
        approach, <em>round-to-nearest</em> (RTN), works at 8 bits but degrades quickly at 4 bits. Three methods fix different failure modes.
      </p>

      <h2>GPTQ: round, then repair</h2>
      <p>
        The goal is not to make each weight close to its original, but to keep the layer's <em>output</em> <Tex>{"WX"}</Tex> close. Formally,
        for each layer minimize <Tex>{"\\lVert WX - \\hat{W}X \\rVert_2^2"}</Tex> over weights on the grid. GPTQ does it greedily: quantize one weight
        column at a time, and use second-order information from the calibration inputs to adjust the remaining columns so they cancel the error.
      </p>
      <Figure caption="GPTQ processes columns left to right; unquantized columns absorb earlier errors.">
        <GptqDemo />
      </Figure>
      <p>
        It needs one pass per layer and no gradient training, so a 70B model quantizes in hours on a single GPU. It is weight-only, typically 4-bit with group size 128.
      </p>

      <h2>AWQ: protect the weights that matter</h2>
      <p>
        Not all weights are equally important. A weight multiplied by a large activation magnitude changes the output more, so its rounding error matters more.
        Activation-aware Weight Quantization finds that roughly 1% of input channels are <em>salient</em>, judged by activation magnitude, not weight magnitude.
        Instead of keeping them in FP16 (awkward mixed-precision kernels), AWQ multiplies those weight channels by a factor <Tex>{"s>1"}</Tex> before rounding,
        and divides the matching activations by <Tex>{"s"}</Tex>. The product is unchanged, but the scaled weight spans more grid levels, so its relative error shrinks.
      </p>

      <h2>SmoothQuant: making activations quantizable</h2>
      <p>
        Quantizing activations (W8A8) is harder than weights: in large LLMs a few <em>channels</em> carry values dozens of times larger than the rest, in every token.
        A per-tensor INT8 grid sized for them leaves ordinary channels with only a few levels. Weights, however, are flat and easy.
        SmoothQuant rescales per channel <Tex>{"j"}</Tex>, which is mathematically free because the scale cancels in the matmul:
      </p>
      <Tex block>{"Y = (X\\,\\mathrm{diag}(s)^{-1})\\,(\\mathrm{diag}(s)\\,W), \\qquad s_j = \\frac{\\max|X_j|^{\\alpha}}{\\max|W_j|^{1-\\alpha}}"}</Tex>
      <p>
        The scale <Tex>{"s"}</Tex> can be folded into the previous layer's norm weights, so it adds no runtime cost. It moves quantization difficulty from activations to weights.
      </p>
      <Figure caption="Channel 4 starts as an activation outlier. Increase α to flatten the activations; weights absorb the spread. Illustrative numbers.">
        <SmoothDemo />
      </Figure>

      <DataTable
        head={["Method", "Targets", "Key idea", "Typical use"]}
        rows={[
          ["GPTQ", "Weights", "Layer-wise error minimization with error compensation", "W4A16, W3A16"],
          ["AWQ", "Weights", "Scale up salient channels, found from activations", "W4A16"],
          ["SmoothQuant", "Weights + activations", "Move activation outliers into weights", "W8A8"],
        ]}
      />

      <Callout kind="warn">
        Calibration data shapes the result. A model calibrated only on Wikipedia text may lose accuracy on code or other languages, so use data resembling your workload.
      </Callout>
      <p>Next: when PTQ is not enough at very low bit-widths, the model can be trained to expect rounding.</p>
    </>
  );
}
