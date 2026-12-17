"use client";
import { useState } from "react";
import { Callout, Figure, Tabs, Svg, Box, Arrow, Label, Slider, DataTable, Tex, palette, fmt } from "@/components/kit";

function Loops() {
  return (
    <Tabs tabs={[
      {
        label: "Training step",
        content: (
          <Svg w={640} h={190} label="Training loop: forward, loss, backward, optimizer update, repeat">
            <Box x={10} y={40} w={110} h={50} label="Batch" sub="inputs + labels" tone="blue" fill />
            <Box x={160} y={40} w={110} h={50} label="Forward" sub="activations saved" tone="clay" fill />
            <Box x={310} y={40} w={90} h={50} label="Loss" sub="vs. label" tone="ochre" fill />
            <Box x={440} y={40} w={110} h={50} label="Backward" sub="gradients" tone="plum" fill />
            <Box x={440} y={130} w={190} h={46} label="Optimizer update" sub="weights ← weights − step" tone="sage" fill />
            <Arrow x1={120} y1={65} x2={158} y2={65} />
            <Arrow x1={270} y1={65} x2={308} y2={65} />
            <Arrow x1={400} y1={65} x2={438} y2={65} />
            <Arrow x1={495} y1={90} x2={495} y2={128} />
            <path d="M 440 153 H 215 V 94" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" />
            <Label x={325} y={170} size={12}>new weights used next step</Label>
          </Svg>
        ),
      },
      {
        label: "Inference request",
        content: (
          <Svg w={640} h={190} label="Inference: input goes through a frozen network and returns an output">
            <Box x={10} y={40} w={110} h={50} label="Request" sub="prompt / image" tone="blue" fill />
            <Box x={170} y={40} w={170} h={50} label="Forward pass" sub="weights are read-only" tone="clay" fill />
            <Box x={390} y={40} w={110} h={50} label="Output" sub="token / label" tone="sage" fill />
            <Arrow x1={120} y1={65} x2={168} y2={65} />
            <Arrow x1={340} y1={65} x2={388} y2={65} />
            <Box x={170} y={125} w={170} h={40} label="Frozen weights" tone="line" />
            <Arrow x1={255} y1={125} x2={255} y2={92} dashed />
            <Label x={570} y={70} size={12} anchor="middle">no loss,</Label>
            <Label x={570} y={86} size={12} anchor="middle">no gradients,</Label>
            <Label x={570} y={102} size={12} anchor="middle">no update</Label>
          </Svg>
        ),
      },
    ]} />
  );
}

function MemCalc() {
  const [b, setB] = useState(8);
  const params = b * 1e9;
  // Mixed-precision Adam: FP16 weights 2 + FP16 grads 2 + FP32 master 4 + Adam m,v 8 = 16 B/param (activations excluded)
  const train = params * 16;
  const inf = params * 2;
  const gpus = (x: number) => Math.ceil(x / 80e9);
  const rows = [["Training (mixed precision + Adam)", train, "#clay"], ["Inference (FP16 weights)", inf, "#blue"]] as const;
  const max = train;
  return (
    <div>
      <Slider label="Model size" value={b} min={1} max={70} onChange={setB} format={(v) => `${v}B params`} />
      <div className="mt-4 space-y-3">
        {rows.map(([name, val, c]) => (
          <div key={name}>
            <div className="mb-1 flex justify-between text-xs text-soft"><span>{name}</span><span className="font-mono text-ink">{fmt(val, "B")} · ≥{gpus(val)}×80 GB GPU</span></div>
            <div className="h-5 overflow-hidden rounded-md bg-sunken">
              <div className="h-full rounded-md transition-all" style={{ width: `${(val / max) * 100}%`, background: c === "#clay" ? palette.clay : palette.blue, opacity: 0.7 }} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Excludes activations (training) and KV cache (inference), which add more.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A neural network is the same set of weights in both phases, but the job around it is different. <strong>Training</strong> adjusts
        the weights until the outputs are good. <strong>Inference</strong> uses the finished weights to answer new inputs. That difference
        changes what the hardware has to be good at.
      </p>

      <h2>Two loops</h2>
      <p>
        A training step runs a <em>forward pass</em> (compute outputs), measures a <em>loss</em>, runs a <em>backward pass</em> to get a
        gradient for every weight, then updates the weights. Inference is just the forward pass, with weights frozen.
      </p>
      <Figure caption="Training closes a loop that rewrites the weights. Inference only reads them.">
        <Loops />
      </Figure>

      <h2>What changes for the hardware</h2>
      <DataTable
        head={["", "Training", "Inference"]}
        rows={[
          ["Work per example", <>Forward + backward ≈ <Tex>{"3\\times"}</Tex> the forward FLOPs</>, "Forward only"],
          ["Memory", "Weights, gradients, optimizer state, saved activations", "Weights (+ KV cache for LLMs)"],
          ["Batching", "Large, fixed batches you choose", "Requests arrive when users send them"],
          ["Goal", "Time to a trained model (throughput)", "Latency per request and cost per request"],
          ["Lifetime", "Weeks, once", "Months or years, continuously"],
          ["Precision", "BF16/FP16 with FP32 accumulation, FP8 emerging", "Often INT8, FP8 or INT4 weights"],
        ]}
      />
      <p>
        The last two rows matter most. Training cost is paid once and is dominated by how fast you can crunch big batches. Inference cost
        is paid on <em>every</em> request, forever, and someone is waiting for the answer. For popular models, total inference spend
        eventually exceeds training spend.
      </p>

      <h2>Memory: the clearest difference</h2>
      <p>
        With the common Adam optimizer and mixed precision, training keeps roughly 16 bytes per parameter (FP16 weights and gradients,
        an FP32 master copy, and two FP32 optimizer moments). Inference needs only the weights, 2 bytes per parameter in FP16, and less once quantized.
      </p>
      <Figure caption="Rule-of-thumb bytes per parameter, ignoring activations and KV cache.">
        <MemCalc />
      </Figure>

      <Callout>
        Training is a throughput problem on big, predictable batches. Inference is a latency-and-cost problem on unpredictable,
        small ones, which is why it gets its own hardware and software techniques.
      </Callout>
      <p>Next, we follow a single inference request from API call to answer.</p>
    </>
  );
}
