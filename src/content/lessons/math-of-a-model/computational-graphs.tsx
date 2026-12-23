"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Box, Arrow, Label, Code, Tex, DataTable, Slider, Tabs, MatrixGrid, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Tensors of rank 0 to 4.
 * ------------------------------------------------------------------------- */
const RANKS = [
  { r: 0, name: "Scalar", shape: "[ ]", n: 1, ex: "one number: a temperature, a loss value" },
  { r: 1, name: "Vector", shape: "[4096]", n: 4096, ex: "one token's embedding in Llama 3 8B" },
  { r: 2, name: "Matrix", shape: "[28, 28]", n: 784, ex: "a small grayscale image, or a weight matrix" },
  { r: 3, name: "3D tensor", shape: "[3, 224, 224]", n: 3 * 224 * 224, ex: "a colour photo: red, green and blue layers" },
  { r: 4, name: "4D tensor", shape: "[32, 3, 224, 224]", n: 32 * 3 * 224 * 224, ex: "a batch of 32 colour photos" },
];
function TensorRanks() {
  const [r, setR] = useState(2);
  const t = RANKS[r];
  const cell = 16;
  const grid = (x: number, y: number, rows: number, cols: number, tone: Tone, key: string, op = 1) => (
    <g key={key} opacity={op}>
      {Array.from({ length: rows }).flatMap((_, i) => Array.from({ length: cols }).map((__, j) => (
        <rect key={`${i}-${j}`} x={x + j * cell} y={y + i * cell} width={cell - 2} height={cell - 2} rx={3} fill={palette[tone]} fillOpacity={0.3} stroke={palette[tone]} strokeWidth={0.8} />
      )))}
    </g>
  );
  const tones: Tone[] = ["clay", "sage", "blue"];
  return (
    <div>
      <Choice value={r} onChange={setR} options={RANKS.map((k) => ({ value: k.r, label: `${k.r}D` }))} />
      <Svg w={620} h={220} label={`A ${t.name}: ${t.ex}`}>
        <motion.g key={r} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.3 }}>
          {r === 0 && grid(150, 100, 1, 1, "clay", "s")}
          {r === 1 && grid(40, 100, 1, 16, "clay", "v")}
          {r === 2 && grid(100, 30, 8, 8, "clay", "m")}
          {r === 3 && [2, 1, 0].map((k) => grid(80 + k * 22, 40 - k * 14 + 14, 8, 8, tones[k], `c${k}`))}
          {r === 4 && [0, 1, 2, 3].map((b) => [2, 1, 0].map((k) => grid(20 + b * 70 + k * 8, 60 - k * 6 + 6, 6, 3, tones[k], `b${b}${k}`)))}
        </motion.g>
        <Label x={460} y={70} size={20} tone="ink" bold>{t.name}</Label>
        <text x={460} y={100} textAnchor="middle" fontSize={15} fontFamily="var(--font-code)" fill={palette.clay}>{`shape ${t.shape}`}</text>
        <Label x={460} y={130} size={12}>{t.ex}</Label>
        <Label x={460} y={160} size={12} tone="ink">{`${t.n.toLocaleString("en-US")} numbers`}</Label>
        <Label x={460} y={180} size={12}>{`= ${fmt(t.n * 2, "B")} in FP16`}</Label>
        <Label x={160} y={212} size={11}>{r === 1 ? "drawing shows 16 of 4,096" : r >= 2 ? "drawing is shrunk; the shape is real" : ""}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The four kinds of operators, each as a tiny animated picture.
 * ------------------------------------------------------------------------- */
function OpKinds() {
  const [run, btn] = usePlay();
  const vals = [3, -1, 2, -2, 1, 0];
  const relu = vals.map((v) => Math.max(0, v));
  const mini = (content: ReactNode, label: string) => (
    <div>
      <Svg w={600} h={150} label={label}>{content}</Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
  return (
    <Tabs tabs={[
      {
        label: "Element-wise",
        content: mini(
          <g>
            <Label x={110} y={24} size={12} tone="ink" bold>input</Label>
            {vals.map((v, i) => (
              <g key={i}>
                <rect x={40 + i * 26} y={34} width={24} height={24} rx={4} fill={palette.sunken} stroke={palette.line} />
                <text x={52 + i * 26} y={51} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
                <motion.line key={`${run}-${i}`} x1={52 + i * 26} y1={60} x2={52 + i * 26} y2={92} stroke={palette.clay} strokeWidth={2} markerEnd="url(#arrow)"
                  initial={{ pathLength: run ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ delay: i * 0.12 }} />
                <rect x={40 + i * 26} y={96} width={24} height={24} rx={4} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
                <text x={52 + i * 26} y={113} textAnchor="middle" fontSize={12} fill={palette.ink}>{relu[i]}</text>
              </g>
            ))}
            <Label x={110} y={142} size={12} tone="ink" bold>ReLU(input)</Label>
            <Label x={420} y={60} size={13} tone="ink" bold>Each output depends on one input.</Label>
            <Label x={420} y={82} size={12}>ReLU, GELU, add, multiply-by-a-number</Label>
            <Label x={420} y={104} size={12}>≈ 1 operation per number moved</Label>
          </g>, "Element-wise operator: each number transformed on its own"),
      },
      {
        label: "Matrix multiply",
        content: mini(
          <g>
            <MatrixGrid x={40} y={30} rows={3} cols={4} cell={22} hl={(r) => (r === 1 ? "blue" : undefined)} />
            <Label x={145} y={70} size={16} tone="ink">×</Label>
            <MatrixGrid x={160} y={20} rows={4} cols={3} cell={22} hl={(_, c) => (c === 2 ? "plum" : undefined)} />
            <Label x={240} y={70} size={16} tone="ink">=</Label>
            <MatrixGrid x={256} y={30} rows={3} cols={3} cell={22} hl={(r, c) => (r === 1 && c === 2 ? "clay" : undefined)} />
            <Label x={460} y={60} size={13} tone="ink" bold>Each output reads a whole row and column.</Label>
            <Label x={460} y={82} size={12}>linear layers, attention scores, convolutions</Label>
            <Label x={460} y={104} size={12}>many operations per number moved</Label>
          </g>, "Matrix multiply operator"),
      },
      {
        label: "Reduction",
        content: mini(
          <g>
            {vals.map((v, i) => (
              <g key={i}>
                <rect x={40 + i * 26} y={34} width={24} height={24} rx={4} fill={palette.sunken} stroke={palette.line} />
                <text x={52 + i * 26} y={51} textAnchor="middle" fontSize={12} fill={palette.ink}>{v}</text>
                <motion.line key={`${run}-${i}`} x1={52 + i * 26} y1={60} x2={105} y2={94} stroke={palette.ochre} strokeWidth={1.5}
                  initial={{ pathLength: run ? 0 : 1 }} animate={{ pathLength: 1 }} transition={{ delay: 0.1 + i * 0.1 }} />
              </g>
            ))}
            <rect x={90} y={96} width={30} height={26} rx={4} fill={palette.ochre} fillOpacity={0.3} stroke={palette.ochre} />
            <text x={105} y={114} textAnchor="middle" fontSize={12} fill={palette.ink}>{vals.reduce((a, b) => a + b, 0)}</text>
            <Label x={105} y={142} size={12} tone="ink" bold>sum</Label>
            <Label x={420} y={60} size={13} tone="ink" bold>Many inputs squeezed into one.</Label>
            <Label x={420} y={82} size={12}>sum, max, mean; inside softmax and LayerNorm</Label>
            <Label x={420} y={104} size={12}>few operations, and parts must wait for each other</Label>
          </g>, "Reduction operator"),
      },
      {
        label: "Data movement",
        content: mini(
          <g>
            <MatrixGrid x={40} y={30} rows={2} cols={4} cell={24} values={(r, c) => r * 4 + c} />
            <Arrow x1={145} y1={55} x2={185} y2={55} />
            <motion.g key={run} initial={{ opacity: run ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}>
              <MatrixGrid x={195} y={10} rows={4} cols={2} cell={24} values={(r, c) => c * 4 + r} hl={() => "teal"} />
            </motion.g>
            <Label x={145} y={130} size={12} tone="ink" bold>transpose: same numbers, new arrangement</Label>
            <Label x={450} y={60} size={13} tone="ink" bold>No arithmetic at all.</Label>
            <Label x={450} y={82} size={12}>transpose, reshape, concatenate, copy</Label>
            <Label x={450} y={104} size={12}>pure memory traffic (or free, if just relabelled)</Label>
          </g>, "Data-movement operator"),
      },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The MLP block as a graph, with live memory.
 * ------------------------------------------------------------------------- */
type N = { id: string; x: number; label: string; sub: string; tone: Tone };
const nodes: N[] = [
  { id: "x", x: 10, label: "x", sub: "[4, 512]", tone: "blue" },
  { id: "mm1", x: 110, label: "MatMul", sub: "× W1", tone: "clay" },
  { id: "act", x: 226, label: "GELU", sub: "[4, 2048]", tone: "ochre" },
  { id: "mm2", x: 330, label: "MatMul", sub: "× W2", tone: "clay" },
  { id: "add", x: 446, label: "Add", sub: "+ x (skip)", tone: "plum" },
  { id: "y", x: 546, label: "y", sub: "[4, 512]", tone: "sage" },
];
// Live activation tensors (in thousands of numbers) after each step.
const LIVE: { name: string; size: number; tone: Tone }[][] = [
  [{ name: "x", size: 2048, tone: "blue" }],
  [{ name: "x", size: 2048, tone: "blue" }, { name: "h", size: 8192, tone: "clay" }],
  [{ name: "x", size: 2048, tone: "blue" }, { name: "g", size: 8192, tone: "ochre" }],
  [{ name: "x", size: 2048, tone: "blue" }, { name: "z", size: 2048, tone: "clay" }],
  [{ name: "y", size: 2048, tone: "sage" }],
  [{ name: "y", size: 2048, tone: "sage" }],
];
function Graph() {
  const steps = [
    { title: "Inputs are tensors", text: "x holds 4 tokens with 512 numbers each. The weights W1 and W2 are tensors too, already sitting in memory." },
    { title: "Operator 1: MatMul", text: "h = x × W1 makes a [4, 2048] tensor. Operators are the boxes (nodes); tensors flow along the arrows (edges)." },
    { title: "Operator 2: GELU", text: "An element-wise bend. Once GELU has produced g, h is no longer needed and its memory can be reused." },
    { title: "Operator 3: MatMul", text: "z = g × W2 projects back down to 512 numbers per token." },
    { title: "Operator 4: Add (residual)", text: "y = z + x. Notice x had to stay alive the whole time because of this skip connection." },
    { title: "Output", text: "y feeds the next block. A real model repeats a block like this dozens of times." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const live = LIVE[s];
      const total = live.reduce((a, t) => a + t.size, 0);
      let acc = 0;
      return (
        <Svg w={630} h={250} label="Computational graph of a small MLP block with a residual connection, and the tensors alive in memory at each step">
          {nodes.slice(0, -1).map((n, i) => (
            <Arrow key={n.id} x1={n.x + (i === 0 ? 70 : 86)} y1={95} x2={nodes[i + 1].x - 2} y2={95} active={i < s} />
          ))}
          <motion.path d="M 45 70 V 28 H 481 V 68" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" animate={{ opacity: s >= 4 ? 1 : s >= 1 ? 0.5 : 0.25 }} />
          <Label x={263} y={22} size={11}>skip connection: x is kept for later</Label>
          {nodes.map((n, i) => <Box key={n.id} x={n.x} y={70} w={i === 0 || i === 5 ? 70 : 86} h={50} label={n.label} sub={n.sub} tone={n.tone} fill={i === s} active={i <= s} size={12} />)}
          <Label x={10} y={160} anchor="start" size={12} tone="ink" bold>Activations alive in memory</Label>
          <rect x={10} y={170} width={610} height={30} rx={6} fill={palette.sunken} />
          {live.map((t) => {
            const w = (t.size / 12288) * 610;
            const x = 10 + acc; acc += w;
            return (
              <motion.g key={t.name} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <motion.rect animate={{ x, width: w }} y={170} height={30} rx={6} fill={palette[t.tone]} fillOpacity={0.45} />
                <motion.text animate={{ x: x + w / 2 }} y={190} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{t.name}</motion.text>
              </motion.g>
            );
          })}
          <Label x={620} y={225} anchor="end" size={12}>{`${(total / 1024).toFixed(0)}K numbers = ${fmt(total * 2, "B")} in FP16 (weights not counted)`}</Label>
        </Svg>
      );
    }} />
  );
}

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
 * 5. Fusion: unfused vs fused trips to memory.
 * ------------------------------------------------------------------------- */
function Fusion() {
  const [mode, setMode] = useState<"unfused" | "fused">("unfused");
  const [run, btn] = usePlay();
  const chipY = 100, memY = 160;
  // [x, direction (up = read into chip, down = write to memory), label]
  const trips: [number, "up" | "down", string][] = mode === "unfused"
    ? [[150, "up", "read x"], [330, "down", "write h"], [330, "up", "read h"], [500, "down", "write g"], [500, "up", "read g"]]
    : [[150, "up", "read x"], [500, "down", "write g"], [500, "up", "read g"]];
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "unfused", label: "Separate operators" }, { value: "fused", label: "Fused MatMul + GELU" }]} />
      <Svg w={620} h={240} label="Without fusion, intermediate tensors make round trips to main memory; with fusion they stay on chip">
        <rect x={20} y={30} width={580} height={70} rx={12} fill={palette.card} stroke={palette.teal} strokeWidth={1.5} />
        <Label x={30} y={24} anchor="start" size={11} tone="teal" bold>on-chip (fast, small)</Label>
        <rect x={20} y={160} width={580} height={60} rx={12} fill={palette.sunken} stroke={palette.ochre} strokeWidth={1.5} />
        <Label x={30} y={236} anchor="start" size={11} tone="ochre" bold>main memory (slow, big)</Label>
        {mode === "unfused" ? (
          <g>
            <Box x={100} y={45} w={110} h={40} label="MatMul kernel" tone="clay" fill size={12} />
            <Box x={280} y={45} w={110} h={40} label="GELU kernel" tone="ochre" fill size={12} />
            <Box x={450} y={45} w={110} h={40} label="next kernel" tone="line" size={12} />
          </g>
        ) : (
          <g>
            <Box x={100} y={45} w={290} h={40} label="MatMul + GELU in one kernel" sub="h never leaves the chip" tone="clay" fill size={12} />
            <Box x={450} y={45} w={110} h={40} label="next kernel" tone="line" size={12} />
          </g>
        )}
        {[["x", 150], ["h", 330], ["g", 500]].map(([n, x]) => (
          <g key={n as string} opacity={mode === "fused" && n === "h" ? 0.2 : 1}>
            <rect x={(x as number) - 22} y={176} width={44} height={28} rx={6} fill={palette.card} stroke={palette.line} />
            <text x={x as number} y={195} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{n}</text>
          </g>
        ))}
        
        {trips.map(([x, dir, lab], i) => {
          const up = dir === "up";
          const dx = up ? -14 : 14;
          return (
            <motion.g key={`${mode}-${run}-${i}`} initial={{ opacity: 0 }}
              animate={run ? { opacity: [0, 1, 1, 0.35] } : { opacity: 0.35 }} transition={{ duration: 0.8, delay: run ? i * 0.8 : 0 }}>
              <motion.circle cx={x + dx} r={6} fill={up ? palette.blue : palette.clay}
                initial={{ cy: up ? memY : chipY }} animate={run ? { cy: up ? [memY, chipY] : [chipY, memY] } : { cy: up ? chipY : memY }}
                transition={{ duration: 0.7, delay: run ? i * 0.8 : 0 }} />
              <text x={x + dx * 2} y={134} textAnchor={up ? "end" : "start"} fontSize={11} fill={palette.ink}>{`${up ? "↑" : "↓"} ${lab}`}</text>
            </motion.g>
          );
        })}
        <Label x={600} y={22} anchor="end" size={12} tone="ink" bold>{mode === "unfused" ? "5 trips to memory" : "3 trips: h's round trip is gone"}</Label>
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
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
      <Figure title="A tensor is a grid with any number of sides" caption="Pick a number of dimensions. Same idea every time: a grid of numbers, and a shape that says how big each side is.">
        <TensorRanks />
      </Figure>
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
      <Figure title="Four families of operations" caption="The four families of operators. Switch tabs and press Play.">
        <OpKinds />
      </Figure>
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
      <Figure title="Some results must wait in memory" caption="Step through the block. The bar underneath shows which intermediate tensors must be kept in memory at each moment.">
        <Graph />
      </Figure>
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
      <Figure title="Fused steps make fewer trips" caption="Switch modes and press Play. Fusion gives the same answer with fewer trips to slow memory.">
        <Fusion />
      </Figure>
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

      <Quiz
        q="What is the size of a tensor of shape [8, 1024, 4096] stored in FP16?"
        choices={["32 MB", "64 MB", "128 MB", "8 MB"]}
        answer={1}
        explain="8 × 1,024 × 4,096 = 33.6 million numbers, × 2 bytes = about 67 million bytes, roughly 64 MiB."
      />
      <Quiz
        q="Why does fusing a GELU into the preceding matmul speed things up, even though it does not reduce FLOPs?"
        choices={["GELU becomes a matmul", "The intermediate tensor no longer has to be written to and read back from main memory", "It uses fewer weights", "It lets the model skip layers"]}
        answer={1}
        explain="Element-wise ops are limited by memory traffic. Fusion removes the round trip of the intermediate tensor, which was most of GELU's cost."
      />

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
