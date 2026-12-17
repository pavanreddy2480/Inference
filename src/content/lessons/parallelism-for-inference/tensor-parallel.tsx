"use client";
import { useState } from "react";
import { Callout, Figure, Stepper, Slider, Svg, Box, Arrow, Label, Tex, palette } from "@/components/kit";

function SplitDiagram() {
  const steps = [
    { title: "Replicate the input", text: "Both GPUs hold the same activations X (one row per token in the batch)." },
    { title: "Column-split the first matrix", text: "W₁ is cut by columns. Each GPU multiplies X by its own half and gets half of the hidden features. No communication yet." },
    { title: "Apply the activation locally", text: "GeLU/SwiGLU acts element by element, so each GPU can apply it to its own slice. This is why the first split is by columns." },
    { title: "Row-split the second matrix", text: "W₂ is cut by rows so each GPU's slice lines up with the features it already has. Each GPU produces a partial result of full output size." },
    { title: "All-reduce", text: "The partial results must be summed. One all-reduce per MLP block (and one per attention block) is the only communication in a layer." },
  ];
  const lanes = [40, 140];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={680} h={230} label="Tensor-parallel MLP across two GPUs">
        {lanes.map((y, g) => (
          <g key={g}>
            <Label x={14} y={y - 8} anchor="start" size={12} bold>GPU {g}</Label>
            <Box x={14} y={y} w={70} h={56} label="X" sub="full copy" tone="blue" fill active={s >= 0} />
            <Arrow x1={84} y1={y + 28} x2={116} y2={y + 28} active={s >= 1} />
            <Box x={120} y={y} w={110} h={56} label="X · W₁" sub={g ? "right cols" : "left cols"} tone="clay" fill active={s >= 1} />
            <Arrow x1={230} y1={y + 28} x2={262} y2={y + 28} active={s >= 2} />
            <Box x={266} y={y} w={80} h={56} label="GeLU" sub="local" tone="ochre" fill active={s >= 2} />
            <Arrow x1={346} y1={y + 28} x2={378} y2={y + 28} active={s >= 3} />
            <Box x={382} y={y} w={110} h={56} label="· W₂" sub={g ? "bottom rows" : "top rows"} tone="plum" fill active={s >= 3} />
            <Arrow x1={492} y1={y + 28} x2={534} y2={y + 28} active={s >= 4} />
          </g>
        ))}
        <Arrow x1={437} y1={96} x2={437} y2={138} active={s >= 4} tone="clay" />
        <Arrow x1={447} y1={138} x2={447} y2={96} active={s >= 4} tone="clay" />
        <Box x={538} y={40} w={128} h={156} label="Y = Σ partials" sub="all-reduce" tone="sage" fill active={s >= 4} />
        <Label x={437} y={124} size={11} tone="clay" bold>{s >= 4 ? "exchange" : ""}</Label>
      </Svg>
    )} />
  );
}

function Calc() {
  const [tpExp, setTpExp] = useState(3);
  const [batch, setBatch] = useState(8);
  const [link, setLink] = useState(450);
  const tp = 2 ** tpExp;
  const weights = 140e9; // 70B params, FP16
  const hbm = 3.35e12;
  const read = weights / tp / hbm;
  const layers = 80, hidden = 8192;
  const size = batch * hidden * 2;
  const lat = 10e-6; // assumed fixed cost per all-reduce
  const one = tp === 1 ? 0 : lat + ((2 * (tp - 1)) / tp) * size / (link * 1e9);
  const comm = one * layers * 2;
  const total = read + comm;
  const base = weights / hbm;
  const ms = (v: number) => (v * 1000).toFixed(2);
  return (
    <div className="space-y-2">
      <Slider label="TP degree" value={tpExp} min={0} max={3} onChange={setTpExp} format={() => String(tp)} />
      <Slider label="Batch (tokens/step)" value={batch} min={1} max={256} onChange={setBatch} />
      <Slider label="NVLink bandwidth" value={link} min={25} max={450} step={25} onChange={setLink} format={(v) => `${v} GB/s`} />
      <div className="mt-3 flex h-8 overflow-hidden rounded-lg bg-sunken text-xs text-ink">
        <div style={{ width: `${(read / base) * 100}%`, background: palette.blue, opacity: 0.55 }} className="flex items-center justify-center">weights</div>
        <div style={{ width: `${(comm / base) * 100}%`, background: palette.clay, opacity: 0.6 }} className="flex items-center justify-center">comm</div>
      </div>
      <div className="mt-2 grid grid-cols-3 gap-3 text-center">
        {[["Weight read", `${ms(read)} ms`], ["All-reduces (160)", `${ms(comm)} ms`], ["Step time", `${ms(total)} ms`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="text-center text-sm text-soft">Speed-up over one GPU (bar length = 1 GPU step): <span className="font-mono text-ink">{(base / total).toFixed(2)}×</span></p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A 70B-parameter model in FP16 needs about 140 GB for weights, more than one 80 GB GPU holds. Even when a model
        fits, reading its weights is what limits decode speed. <strong>Tensor parallelism (TP)</strong> splits each layer's
        matrices across GPUs so every GPU stores, and reads, only a slice.
      </p>

      <h2>Splitting one MLP</h2>
      <p>
        A transformer MLP is <Tex>{"Y = \\sigma(XW_1)\\,W_2"}</Tex>. The trick (from Megatron-LM) is to split the two matrices in
        complementary ways so that no communication is needed in between:
      </p>
      <ul>
        <li><strong>Column-parallel</strong> <Tex>{"W_1"}</Tex>: each GPU computes a distinct slice of the hidden features.</li>
        <li><strong>Row-parallel</strong> <Tex>{"W_2"}</Tex>: each GPU consumes exactly the slice it already holds and emits a partial sum.</li>
      </ul>
      <p>Attention works the same way: heads are divided among GPUs, and the output projection is row-parallel.</p>

      <Figure caption="Step through one MLP on two GPUs. The only communication is the final all-reduce.">
        <SplitDiagram />
      </Figure>

      <Callout>
        TP divides both weight memory and weight-read time by the number of GPUs, at the price of two all-reduces per layer
        that sit on the critical path of every token.
      </Callout>

      <h2>The cost: communication on every layer</h2>
      <p>
        An all-reduce over <Tex>{"N"}</Tex> GPUs with a ring algorithm moves about <Tex>{"2\\tfrac{N-1}{N}"}</Tex> times the message
        size through each link. For decode the message is small (batch × hidden × 2 bytes), so <em>latency</em> matters as much as
        bandwidth, and 160 of them per token (80 layers × 2) add up. This is why TP is used inside a node, over NVLink,
        and rarely across slower networks.
      </p>

      <Figure caption="Rough model for Llama-70B-class decode on H100-like GPUs: 3.35 TB/s HBM, 10 µs fixed cost per all-reduce (assumed). Try lowering the link bandwidth.">
        <Calc />
      </Figure>

      <Callout kind="warn" title="Diminishing returns">
        Returns shrink as TP grows: weight time falls as 1/N, but communication time does not. In practice TP 4–8 inside one
        NVLink domain is the norm. For a model that already fits comfortably, extra TP mostly adds overhead.
      </Callout>

      <p>Next: splitting by depth and by experts, which trade less communication for other costs.</p>
    </>
  );
}
