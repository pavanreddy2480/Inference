"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, palette, type Tone } from "@/components/kit";

const levels: { name: string; sub: string; tone: Tone }[] = [
  { name: "Graph IR", sub: "operators on whole tensors", tone: "blue" },
  { name: "Tensor / loop IR", sub: "loop nests, tiling, memory scopes", tone: "ochre" },
  { name: "Hardware IR", sub: "instructions, registers, threads", tone: "clay" },
];

const code = [
  `%h = matmul(%x, %W)        // [B,K] x [K,N]
%b = add(%h, %bias)
%y = relu(%b)`,
  `for i in range(B):             # tiled, parallelized
  for j in range(N):
    acc = bias[j]
    for k in range(K):
      acc += x[i,k] * W[k,j]
    y[i,j] = max(acc, 0)       # relu fused in`,
  `ld.global.v4.f16  r0, [x + ...]
mma.sync.m16n8k16  acc, r0, r1, acc
max.f16            acc, acc, 0
st.global.v4.f16   [y + ...], acc`,
];

export default function Chapter() {
  const steps = [
    { title: "Graph IR: what to compute", text: "A framework hands the compiler a dataflow graph. Nodes are operators on whole tensors; shapes and dtypes are known. Here: matmul, add, relu." },
    { title: "Graph passes: rewrite the graph", text: "At this level the compiler sees structure it can exploit: fuse add and relu into the matmul, fold constants, remove redundant transposes, choose layouts. It does not yet know how a loop runs." },
    { title: "Lower to tensor IR: how to compute it", text: "Each operator becomes explicit loop nests over indices. Now there are choices: loop order, tile sizes, which loops map to parallel threads, what to stage in shared memory." },
    { title: "Lower to hardware IR: on this chip", text: "Loops turn into instructions: vector loads, tensor-core MMA, register allocation, thread-block launch. This is PTX/SASS on NVIDIA, or LLVM IR then machine code on CPUs." },
  ];
  const active = [0, 0, 1, 2];
  return (
    <>
      <p>
        A compiler for neural networks does not go straight from <code>torch.matmul</code> to machine code. It descends through a
        stack of <strong>intermediate representations</strong> (IRs), each one hiding some details and exposing others, so that each kind of optimization happens where it is easiest.
      </p>

      <h2>Three levels</h2>
      <p>
        High levels are good at <em>what</em>: operator semantics, whole-graph rewrites. Low levels are good at <em>how</em>: loops, memory, instructions.
        Moving down is called <strong>lowering</strong>; every step loses abstraction but gains control.
      </p>
      <Figure caption="One layer, y = relu(x·W + b), lowered through the stack. Step through to see what each level makes visible.">
        <Stepper steps={steps} render={(s) => (
          <div>
            <Svg w={560} h={190} label="Three IR levels stacked, with the current level highlighted">
              {levels.map((l, i) => (
                <g key={l.name}>
                  <motion.rect x={20} y={10 + i * 58} width={250} height={48} rx={10} fill={palette[l.tone]}
                    animate={{ fillOpacity: active[s] === i ? 0.3 : 0.07, stroke: palette[l.tone], strokeWidth: active[s] === i ? 2.5 : 1 }} />
                  <Label x={145} y={31 + i * 58} size={14} tone="ink" bold>{l.name}</Label>
                  <Label x={145} y={48 + i * 58} size={11}>{l.sub}</Label>
                  {i < 2 && <line x1={145} x2={145} y1={58 + i * 58} y2={68 + i * 58} stroke={palette.muted} markerEnd="url(#arrow)" />}
                </g>
              ))}
              <Label x={300} y={40} anchor="start" size={12} tone="ink" bold>Typical optimizations</Label>
              {[["Fusion, layout choice, constant folding", 0], ["Tiling, loop order, vectorization, memory scopes", 1], ["Instruction selection, register allocation", 2]].map(([t, i]) => (
                <motion.g key={String(i)} animate={{ opacity: active[s] === i ? 1 : 0.3 }}>
                  <Label x={300} y={78 + (i as number) * 40} anchor="start" size={12} tone="ink">{t as string}</Label>
                </motion.g>
              ))}
            </Svg>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-sunken p-3 font-mono text-[12.5px] leading-5 text-ink">{code[active[s]]}</pre>
          </div>
        )} />
      </Figure>

      <h2>Why not just one IR?</h2>
      <ul>
        <li>Operator fusion is trivial on a graph (merge two nodes) but awkward on loops and nearly impossible on assembly.</li>
        <li>Loop tiling is natural on loop nests, but meaningless on a graph that has no loops yet.</li>
        <li>Register allocation needs the hardware's actual registers.</li>
      </ul>
      <p>
        Real stacks add more rungs. PyTorch goes from FX graph to Inductor's loop-level IR to Triton to PTX. XLA goes from HLO to LLVM or to TPU code. MLIR formalizes the idea
        by letting you define many levels (“dialects”) in one framework.
      </p>

      <Callout>
        Each IR is a place where a family of optimizations lives. A compiler is mostly the discipline of putting each optimization at the level where it is cheap to express.
      </Callout>
      <p>Next: three real compiler families and how they arrange these levels.</p>
    </>
  );
}
