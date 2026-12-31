"use client";
import { useState } from "react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Code, Tex, DataTable, Slider, fmt,
  Analogy, Picture, Recap, Stats, Bars, Term, type Tone,
} from "@/components/kit";
import { TensorTrays } from "@/components/figures/anatomy/trays";
import { FourOps } from "@/components/figures/anatomy/fourops";
import { CounterSpace } from "@/components/figures/anatomy/counter";
import { FusedFloor } from "@/components/figures/anatomy/fusion";

/* ----------------------------------------------------------------------------
 * 4. Which ops cost what: FLOPs share vs bytes share.
 * ------------------------------------------------------------------------- */
function OpCosts() {
  const [m, setM] = useState(1);
  const d = 4096, f = 4 * d, B = 2;
  const ops = [
    { name: "MatMul 1", flops: 2 * m * d * f, bytes: B * (d * f + m * d + m * f), tone: "clay" as Tone },
    { name: "GELU", flops: 8 * m * f, bytes: B * 2 * m * f, tone: "ochre" as Tone },
    { name: "MatMul 2", flops: 2 * m * f * d, bytes: B * (f * d + m * f + m * d), tone: "clay" as Tone },
    { name: "Add", flops: m * d, bytes: B * 3 * m * d, tone: "plum" as Tone },
  ];
  const tf = ops.reduce((a, o) => a + o.flops, 0), tb = ops.reduce((a, o) => a + o.bytes, 0);
  return (
    <div>
      <Slider label="Tokens processed together" value={Math.log2(m)} min={0} max={13} onChange={(v) => setM(2 ** v)} format={() => String(m)} />
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Share of arithmetic</div>
          <Bars max={1} format={(v) => `${(v * 100).toFixed(v < 0.01 ? 2 : 1)}%`} items={ops.map((o) => ({ label: o.name, value: o.flops / tf, tone: o.tone }))} />
        </div>
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Share of memory traffic</div>
          <Bars max={1} format={(v) => `${(v * 100).toFixed(1)}%`} items={ops.map((o) => ({ label: o.name, value: o.bytes / tb, tone: o.tone }))} />
        </div>
      </div>
      <Stats items={[["Total FLOPs", fmt(tf)], ["Total bytes (unfused)", fmt(tb, "B")], ["FLOP per byte", (tf / tb).toFixed(1)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. From code to hardware: the toolchain.
 * ------------------------------------------------------------------------- */
function Toolchain() {
  const steps = [
    { title: "You write Python", text: "In PyTorch or JAX you write ordinary-looking code that calls operators on tensors." },
    { title: "The graph is captured", text: "A tracer runs or inspects the code and records which operators are called on which tensors: the computational graph (for example torch.compile, torch.export, ONNX export, or JAX's jit)." },
    { title: "A compiler rewrites the graph", text: "It fuses neighbours, picks memory layouts, removes dead work and plans memory reuse. The maths stays identical." },
    { title: "Kernels are chosen or generated", text: "Each remaining node becomes a kernel: a hand-tuned library routine (cuBLAS, oneDNN) or code the compiler generated." },
    { title: "The hardware runs kernels in order", text: "The chip just executes kernels one after another, reading and writing tensors in memory. It never sees your Python." },
  ];
  const boxes: [string, string, Tone][] = [["Python code", "PyTorch / JAX", "blue"], ["Graph", "ops + tensors", "plum"], ["Compiler", "fuse · layout · plan", "ochre"], ["Kernels", "cuBLAS · generated", "clay"], ["Hardware", "GPU · CPU · NPU", "sage"]];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={120} label="Toolchain from Python code to graph to compiler to kernels to hardware">
        {boxes.map(([l, sub, t], i) => (
          <g key={l}>
            <Box x={6 + i * 124} y={30} w={104} h={56} label={l} sub={sub} tone={t} fill={i === s} active={i <= s} size={12} />
            {i < 4 && <Arrow x1={112 + i * 124} y1={58} x2={128 + i * 124} y2={58} active={i < s} />}
          </g>
        ))}
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter took one matrix multiply apart. A whole model has many of them, with smaller steps in between. How is all of that written down so that a machine can run it? So far we have described models as layers of neurons. But the software and hardware that actually run a model see it differently:
        as a <strong>computational graph</strong>, a diagram of operations connected by the data that flows between them. This is the view that <strong>compilers</strong> (programs that turn a model into fast code) work on, and it is how engineers count what a model costs.
      </p>

      <h2>Tensors: boxes of numbers with a shape</h2>
      <p>
        The data flowing through a model is stored in <strong>tensors</strong>. A tensor is a block of numbers arranged in a grid with
        some number of dimensions. Its <strong>shape</strong> lists the size of each dimension, and its <strong>dtype</strong> says how each
        number is stored (FP16, INT8, and so on, as in the number-format lesson).
      </p>
      <p>Think of packing eggs: one egg is one number.</p>
      <TensorTrays />
      <p>
        The size of a tensor in memory is easy to work out and you will do it often: multiply the sizes in the shape together, then
        multiply by the bytes per number. A batch of 32 colour photos of 224×224 pixels is
        <Tex>{"32 \\times 3 \\times 224 \\times 224 \\approx 4.8"}</Tex> million numbers, about 9.6 MB in FP16.
      </p>
      <Analogy>
        <p>
          A scalar is one egg. A vector is a row of eggs. A matrix is an egg tray. A 3D tensor is a stack of trays. A 4D tensor is a pallet of
          stacks. The shape is the label on the box telling you how many in each direction.
        </p>
      </Analogy>

      <h2>Operators: the things that transform tensors</h2>
      <p>
        An <strong>operator</strong> (or <strong>op</strong>) takes one or more tensors in and produces tensors out. There are only a few
        families, and they behave very differently on hardware:
      </p>
      <p>The two stacks count the cost of each small example: numbers read or written, and operations done.</p>
      <FourOps />
      <p>
        The most important difference is how much arithmetic an op does for each number it reads. A matrix multiply does a lot. An element-wise
        op does about one operation per number and then has to write the number back. A transpose (swapping the rows and columns of a grid) does no arithmetic at all. Keep this in mind:
        it decides which ops are limited by compute and which by memory.
      </p>

      <h2>A model is a recipe: the graph</h2>
      <p>
        Connect operators by the tensors that flow between them and you get a <strong>graph</strong>: operators are the
        <strong> nodes</strong> (boxes), tensors are the <strong>edges</strong> (arrows). Here is a small block that sits in every layer of a language model, written in <strong>PyTorch</strong>, the most popular toolkit for building models. The <code>@</code> sign means matrix multiply, and <strong>GELU</strong> is an activation function, a smoother cousin of ReLU:
      </p>
      <Code title="PyTorch">{`
h = x @ W1          # MatMul
g = gelu(h)         # element-wise
z = g @ W2          # MatMul
y = z + x           # element-wise Add (the "residual" or skip connection)
`}</Code>
      <p>The signs on the stations are the arrows of the graph: which tensor goes in, and which comes out.</p>
      <CounterSpace />
      <p>The result <code>y</code> feeds the next block. A real model repeats a block like this dozens of times.</p>
      <Analogy title="Think of it like a recipe">
        <p>
          A recipe is a graph too. Ingredients (tensors) go into steps (operators) that produce new ingredients: chop onions, fry them, add
          tomatoes. Some steps must wait for others; some can happen at the same time; and you need counter space for every half-finished
          bowl until it is used. The <em>order</em> you do things in changes how much counter space you need.
        </p>
      </Analogy>
      <p>Running inference means executing the graph in an order that respects the arrows. Two things follow from the picture:</p>
      <ul>
        <li><strong>Dependencies decide parallelism.</strong> An op can only start when all its inputs exist. Ops that do not depend on each other can run at the same time.</li>
        <li><strong>Intermediate tensors take memory.</strong> Each must live from the op that creates it until the last op that reads it. Long skip connections keep tensors alive longer. These intermediates are called <Term tip="The outputs of operators inside the network, as opposed to the weights. During inference they are created and thrown away as data flows through.">activations</Term>.</li>
      </ul>

      <h2>Where the cost really goes</h2>
      <p>
        For our feed-forward block at realistic size (512 replaced by 4,096, as in Llama-class models, and 2,048 by 16,384), almost all the
        <em> arithmetic</em> is in the two matrix multiplies. But <em>memory traffic</em> is a different story. Drag the number of tokens:
      </p>
      <Figure title="A few operations do most of the work" caption="Share of FLOPs and of bytes moved, per operator, FP16, with each op reading its inputs from memory and writing its output back.">
        <OpCosts />
      </Figure>
      <p>
        With one token, the weights dominate traffic: 2 × 4,096 × 16,384 × 2 bytes ≈ 268 MB must be read to do about 268 million FLOPs. As tokens
        grow, the matmuls reuse their weights, but GELU and Add move more and more data while doing almost no arithmetic. At large token counts
        those cheap-looking element-wise ops can take a noticeable share of the time, even though they are almost nothing in FLOPs.
      </p>
      <DataTable
        head={["Op family", "Examples", "Arithmetic per byte", "Usually limited by"]}
        rows={[
          ["Matrix multiply / convolution", "Layers of neurons, image filters (next chapter)", "High (grows with batch)", "Compute (at large batch)"],
          ["Element-wise", "GELU, ReLU, add, scale", "≈ 1 op per number", "Memory"],
          ["Reduction / normalization", "Sums, averages, rescaling a list", "Low", "Memory, plus waiting for the whole list"],
          ["Data movement", "Transpose, reshape, concat", "Zero", "Memory (or free)"],
        ]}
      />

      <h2>Fusion: skipping the pointless trips</h2>
      <p>
        If each operator runs as its own program (a <strong>kernel</strong>), every intermediate tensor is written to main memory by one kernel
        and read straight back by the next. For an element-wise op that is pure waste: the GELU could have been applied to each number while it
        was still sitting on the chip right after the matmul produced it. Merging operators into one kernel is called <strong>operator fusion</strong>.
      </p>
      <p>Below, upstairs is the chip and the cellar is main memory. Send the trips one by one and count them.</p>
      <FusedFloor />
      <Callout>
        Matrix multiplies hold nearly all the FLOPs, so hardware is built around them. But every operator also reads and writes whole tensors,
        and fusion is the main tool for making the cheap ones nearly free.
      </Callout>

      <h2>Who builds and runs the graph</h2>
      <p>
        You rarely draw the graph by hand. Frameworks record it from your code, compilers rewrite it, and the hardware only ever sees a list of
        kernels.
      </p>
      <Figure title="From Python down to the chip" caption="From Python to silicon. Step through.">
        <Toolchain />
      </Figure>
      <Picture>
        <p>
          Picture the model as a <strong>wiring diagram</strong> of boxes. Big boxes (matmuls) do the heavy arithmetic. Small boxes (element-wise,
          reductions) mostly shuffle data. Every arrow is a tensor that has to live somewhere in memory. Much of making a model faster is redrawing this diagram: merging boxes, shortening arrows, and keeping data on-chip.
        </p>
      </Picture>

      <Recap items={[
        <>A tensor is a grid of numbers with a shape and a dtype. Size in bytes = product of the shape × bytes per number.</>,
        <>Operators transform tensors. Four families: matrix multiply, element-wise, reduction, data movement. Only matmul does lots of arithmetic per byte.</>,
        <>A model is a graph: operators are nodes, tensors are edges. Execution follows the arrows; intermediates occupy memory until last used.</>,
        <>Matmuls dominate FLOPs; element-wise ops can still cost real time because they move data. Fusion keeps intermediates on-chip.</>,
        <>Frameworks capture the graph, compilers rewrite it, and hardware runs a sequence of kernels.</>,
      ]} />
      <p>Next: <em>CNN, RNN, Transformer patterns</em>, three famous graphs made of these same boxes, which reuse their data in very different ways.</p>
    </>
  );
}
