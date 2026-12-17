"use client";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Box, Arrow, Label, Code, Tex, DataTable, Slider, fmt } from "@/components/kit";

type N = { id: string; x: number; y: number; w: number; label: string; sub: string; tone: "blue" | "clay" | "sage" | "plum" | "ochre" };
// A tiny 2-layer MLP block, batch B=4, d=512 -> 2048 -> 512
const nodes: N[] = [
  { id: "x", x: 10, y: 70, w: 70, label: "x", sub: "[4, 512]", tone: "blue" },
  { id: "mm1", x: 110, y: 70, w: 86, label: "MatMul", sub: "W1 [512,2048]", tone: "clay" },
  { id: "act", x: 226, y: 70, w: 74, label: "GELU", sub: "[4, 2048]", tone: "ochre" },
  { id: "mm2", x: 330, y: 70, w: 86, label: "MatMul", sub: "W2 [2048,512]", tone: "clay" },
  { id: "add", x: 446, y: 70, w: 70, label: "Add", sub: "+ x (skip)", tone: "plum" },
  { id: "y", x: 546, y: 70, w: 70, label: "y", sub: "[4, 512]", tone: "sage" },
];

function Graph() {
  const steps = [
    { title: "Inputs are tensors", text: "A tensor is an n-dimensional array with a shape and a data type. Here x holds 4 vectors of 512 numbers. The weights are also tensors, stored in memory." },
    { title: "Operator 1: MatMul", text: "Multiplies x by W1 to get a [4, 2048] tensor. Operators are the nodes of the graph; tensors are the edges." },
    { title: "Operator 2: GELU", text: "An element-wise nonlinearity. Almost no arithmetic per element, so its cost is mostly reading and writing the tensor." },
    { title: "Operator 3: MatMul", text: "Projects back down to 512 dimensions with W2." },
    { title: "Operator 4: Add (residual)", text: "Adds the original x back. The graph is not a simple chain: x has to be kept alive until here." },
    { title: "Output", text: "The result feeds the next layer. A full model is this pattern repeated, from a handful to hundreds of times." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={630} h={190} label="Computational graph of a small MLP block with a residual connection">
        {nodes.slice(0, -1).map((n, i) => (
          <Arrow key={n.id} x1={n.x + n.w} y1={95} x2={nodes[i + 1].x - 2} y2={95} active={i < s} />
        ))}
        <path d="M 45 70 V 28 H 481 V 68" fill="none" stroke="var(--muted)" strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" opacity={s >= 4 ? 1 : 0.25} />
        <Label x={263} y={22} size={11}>skip connection</Label>
        {nodes.map((n, i) => <Box key={n.id} x={n.x} y={n.y} w={n.w} h={50} label={n.label} sub={n.sub} tone={n.tone} fill={i === s} active={i <= s} size={12} />)}
        <Label x={315} y={170} size={12}>nodes = operators · edges = tensors</Label>
      </Svg>
    )} />
  );
}

function Cost() {
  const [b, setB] = useState(1);
  const d = 4096, f = 4 * d; // one transformer-style MLP
  const flops = 2 * b * d * f * 2; // two matmuls
  const wBytes = 2 * d * f * 2; // FP16 weights
  const aBytes = 2 * b * (d + f + d) * 1; // rough activations FP16 (in, hidden, out)
  return (
    <div>
      <Slider label="Batch (rows of x)" value={Math.log2(b)} min={0} max={10} onChange={(v) => setB(2 ** v)} format={() => String(b)} />
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["FLOPs", fmt(flops)], ["Weight bytes", fmt(wBytes, "B")], ["FLOP per weight byte", (flops / wBytes).toFixed(1)]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">One MLP with d=4096 and hidden 16384, FP16 weights (~268 MB). Activations ({fmt(aBytes, "B")} here) are tiny next to the weights at small batch.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        To a compiler or an accelerator, a neural network is not a stack of layers. It is a <strong>computational graph</strong>: operators
        connected by tensors. Hardware sees the graph, so the graph is where we find the work to count and the data to move.
      </p>

      <h2>Tensors and operators</h2>
      <p>
        A <strong>tensor</strong> is a block of numbers with a shape (like <code>[4, 512]</code>) and a dtype (FP16, INT8...). An
        <strong> operator</strong> (op) takes tensors in and produces tensors out. A trained model is a fixed graph plus a large set of
        weight tensors. Running inference means executing the ops in dependency order.
      </p>
      <Figure caption="A small MLP block. Step through it and watch which tensors must be stored along the way.">
        <Graph />
      </Figure>

      <p>The same block in code is just ops on tensors; frameworks like PyTorch trace or export it into this graph form:</p>
      <Code title="PyTorch">{`
h = x @ W1          # MatMul
h = gelu(h)         # element-wise
y = h @ W2 + x      # MatMul, then residual Add
`}</Code>

      <h2>Not all ops are equal</h2>
      <p>Hardware cares about two properties of each op: how many arithmetic operations it does, and how many bytes it reads and writes.</p>
      <DataTable
        head={["Op type", "Examples", "Arithmetic per byte", "Typical cost"]}
        rows={[
          ["Matrix multiply / convolution", "Linear layers, attention projections", "High (grows with batch)", "Dominates FLOPs"],
          ["Element-wise", "GELU, add, scale", "Very low (≈ 1 op per element)", "Pure memory traffic"],
          ["Reduction / normalization", "Softmax, LayerNorm", "Low", "Memory traffic + sync"],
          ["Data movement", "Transpose, reshape, concat", "Zero", "Memory traffic only"],
        ]}
      />
      <Figure caption="Cost of the two MatMuls in one large MLP. At batch 1, each weight byte supports only ~1 FLOP.">
        <Cost />
      </Figure>

      <Callout>
        Matrix multiplies hold nearly all the FLOPs, so accelerators are built around them. But every op, even a trivial one, reads and
        writes whole tensors. Compilers fuse neighbours (for example MatMul+GELU) so intermediates stay in fast on-chip memory instead of making a trip to DRAM.
      </Callout>
      <p>Next, three famous graph shapes (CNN, RNN, Transformer) and how differently they reuse data.</p>
    </>
  );
}
