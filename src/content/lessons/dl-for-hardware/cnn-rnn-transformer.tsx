"use client";
import { useState } from "react";
import { Callout, Figure, Tabs, Svg, Box, Arrow, Label, MatrixGrid, Slider, DataTable, fmt } from "@/components/kit";

function CNNDiagram() {
  return (
    <Svg w={560} h={190} label="A small filter slides across an image, reusing the same weights at every position">
      <MatrixGrid x={20} y={40} rows={6} cols={6} cell={24} label="Input feature map" hl={(r, c) => (r >= 1 && r <= 3 && c >= 2 && c <= 4 ? "clay" : undefined)} />
      <MatrixGrid x={230} y={70} rows={3} cols={3} cell={24} label="3×3 filter (9 weights)" hl={() => "plum"} />
      <MatrixGrid x={390} y={40} rows={4} cols={4} cell={24} label="Output" hl={(r, c) => (r === 1 && c === 2 ? "clay" : undefined)} />
      <Arrow x1={168} y1={100} x2={226} y2={110} />
      <Arrow x1={310} y1={110} x2={386} y2={100} />
      <Label x={280} y={178} size={12}>the same 9 weights are used at every output position</Label>
    </Svg>
  );
}
function RNNDiagram() {
  const xs = [0, 1, 2, 3];
  return (
    <Svg w={560} h={190} label="A recurrent network applies the same cell step after step, each depending on the last">
      {xs.map((i) => (
        <g key={i}>
          <Box x={30 + i * 130} y={70} w={90} h={50} label="Cell" sub={`step ${i + 1}`} tone="clay" fill size={12} />
          <Arrow x1={75 + i * 130} y1={155} x2={75 + i * 130} y2={122} />
          <Label x={75 + i * 130} y={172} size={12}>x{i + 1}</Label>
          {i < 3 && <Arrow x1={122 + i * 130} y1={95} x2={158 + i * 130} y2={95} tone="clay" />}
        </g>
      ))}
      <Label x={280} y={40} size={12}>hidden state h passes along: step t must wait for step t−1</Label>
    </Svg>
  );
}
function TFDiagram() {
  const n = 5;
  return (
    <Svg w={560} h={190} label="A transformer processes all tokens at once; attention connects every pair">
      <MatrixGrid x={30} y={50} rows={n} cols={1} cell={26} label="tokens" hl={() => "blue"} />
      <Box x={110} y={60} w={130} h={100} label="Same weights" sub="applied to all rows" tone="clay" fill size={12} />
      <Arrow x1={60} y1={110} x2={108} y2={110} />
      <Arrow x1={242} y1={110} x2={290} y2={110} />
      <MatrixGrid x={300} y={50} rows={n} cols={n} cell={26} label="attention scores (N × N)" hl={(r, c) => (c <= r ? "ochre" : undefined)} />
      <Label x={290} y={180} size={12}>parallel across tokens, but pairwise cost grows as N²</Label>
    </Svg>
  );
}

function Reuse() {
  const [hw, setHw] = useState(56);
  const [batch, setBatch] = useState(1);
  const [tok, setTok] = useState(512);
  const cnn = hw * hw * batch;
  const rnn = batch;
  const tfPrefill = tok * batch;
  const tfDecode = batch;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Feature map (H=W)" value={hw} min={7} max={112} onChange={setHw} />
        <Slider label="Batch / requests" value={Math.log2(batch)} min={0} max={8} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
        <Slider label="Prompt tokens" value={tok} min={1} max={4096} onChange={setTok} />
      </div>
      <p className="mt-4 text-sm text-soft">Times each loaded weight is used before it is reloaded:</p>
      <div className="mt-2 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
        {[["CNN conv layer", cnn], ["RNN step", rnn], ["Transformer prefill", tfPrefill], ["Transformer decode", tfDecode]].map(([k, v]) => (
          <div key={k as string} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{fmt(v as number)}×</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        All three architectures are mostly matrix multiplies, yet they behave very differently on hardware. The reason is
        <strong> data reuse</strong>: how many times a number fetched from memory is used before it is thrown away. High reuse keeps
        arithmetic units busy; low reuse leaves them waiting for memory.
      </p>
      <Figure caption="Three ways of structuring computation. Use the tabs.">
        <Tabs tabs={[
          { label: "CNN", content: <CNNDiagram /> },
          { label: "RNN", content: <RNNDiagram /> },
          { label: "Transformer", content: <TFDiagram /> },
        ]} />
      </Figure>

      <h2>Convolutional networks: reuse by sliding</h2>
      <p>
        A small filter (say 3×3) slides over the whole image. The same few weights are used at every position, and neighbouring outputs
        share input pixels. Weight reuse is huge (every output pixel of the map) and the weights are small enough to sit on-chip. CNNs are
        compute-friendly, which is why early accelerators targeted them.
      </p>

      <h2>Recurrent networks: reuse blocked by dependency</h2>
      <p>
        An RNN processes a sequence one step at a time, feeding a hidden state forward. Step <em>t</em> needs the result of step <em>t−1</em>,
        so steps cannot run in parallel. At batch 1, each step re-reads all the weights for one vector's worth of work. Low reuse and a serial
        chain make RNNs poor fits for wide parallel hardware.
      </p>

      <h2>Transformers: parallel across tokens, until decoding</h2>
      <p>
        A transformer applies the same weights to every token independently, then mixes tokens with attention. During
        <em> prefill</em> or training, all tokens go through together, so reuse is high, just like a CNN. During autoregressive
        <em> decoding</em> only one new token is processed per step, so reuse falls to the batch size, just like an RNN. Attention also
        adds its own <em>N × N</em> scores and a KV cache that grows with context.
      </p>
      <Figure caption="Weight reuse for each pattern. Notice how decoding collapses to the batch size.">
        <Reuse />
      </Figure>

      <DataTable
        head={["", "Parallelism", "Weight reuse", "Hardware verdict"]}
        rows={[
          ["CNN", "Across pixels and batch", "Very high", "Compute-bound"],
          ["RNN", "Across batch only", "= batch size", "Memory-bound, serial"],
          ["Transformer prefill", "Across tokens", "Prompt length × batch", "Compute-bound"],
          ["Transformer decode", "Across batch only", "= batch size", "Memory-bound"],
        ]}
      />
      <Callout>
        The transformer is two workloads in one model: a CNN-like prefill and an RNN-like decode. Inference systems work hard to give decode more reuse, mainly by batching.
      </Callout>
      <p>Next, why low reuse is so costly: moving data is far more expensive than computing on it.</p>
    </>
  );
}
