"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Code, Figure, Stepper, Svg, Box, Arrow, Label, palette } from "@/components/kit";

function TritonGrid() {
  const n = 10, block = 4;
  const [pid, setPid] = useState(1);
  const blocks = Math.ceil(n / block);
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-2 text-sm text-soft">
        <span>Click a program instance:</span>
        {Array.from({ length: blocks }).map((_, p) => (
          <button key={p} onClick={() => setPid(p)} className={`rounded-full border px-3 py-0.5 transition ${pid === p ? "border-clay bg-clay/10 text-ink" : "border-line2 hover:bg-hover"}`}>pid = {p}</button>
        ))}
      </div>
      <Svg w={600} h={130} label={`Vector of ${n} elements split into blocks of ${block}; the selected program instance handles one block`}>
        {Array.from({ length: blocks * block }).map((_, i) => {
          const mine = Math.floor(i / block) === pid;
          const masked = i >= n;
          return (
            <g key={i}>
              <motion.rect x={30 + i * 46} y={30} width={42} height={36} rx={6} stroke={palette.line} strokeDasharray={masked ? "3 3" : undefined}
                animate={{ fill: mine ? palette.clay : palette.sunken, fillOpacity: mine ? (masked ? 0.1 : 0.45) : 1 }} />
              <Label x={51 + i * 46} y={53} size={11} tone={masked ? "muted" : "ink"}>{masked ? "mask" : i}</Label>
            </g>
          );
        })}
        <Label x={300} y={95} size={12} tone="ink">offs = pid·BLOCK + arange(0, BLOCK) = [{pid * block}…{pid * block + block - 1}]</Label>
        <Label x={300} y={116} size={11}>The last block hangs past the end, so the mask (offs &lt; n) turns those lanes off.</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  const steps = [
    { title: "Your Python code", text: "You write ordinary PyTorch and wrap it: model = torch.compile(model). Nothing is compiled until the first call." },
    { title: "TorchDynamo captures a graph", text: "Dynamo hooks Python's bytecode evaluation and records the tensor operations into an FX graph. Code it cannot trace (some data-dependent control flow, unsupported calls) causes a graph break: the graph is split, and Python runs in between." },
    { title: "AOTAutograd and decomposition", text: "The graph is traced ahead of time through the backward pass too, and complex ops are decomposed into a smaller set of primitives, so the compiler sees forward and backward together." },
    { title: "Inductor schedules and fuses", text: "TorchInductor, the default backend, groups ops into fused kernels, plans memory, and generates loop-level code." },
    { title: "Triton kernels (GPU) or C++/OpenMP (CPU)", text: "On GPUs Inductor emits Triton source, which Triton compiles to PTX via MLIR/LLVM. Matmuls may instead call tuned libraries such as cuBLAS, selected by autotuning." },
  ];
  return (
    <>
      <p>
        For most engineers on NVIDIA GPUs, the practical compiler path is <code>torch.compile</code> for whole models and <strong>Triton</strong> for the
        few kernels worth writing yourself. They fit together: the first generates the second.
      </p>

      <h2>What torch.compile does</h2>
      <Figure caption="The torch.compile pipeline. Step through the stages.">
        <Stepper steps={steps} render={(s) => {
          const names = ["Python", "Dynamo", "AOTAutograd", "Inductor", "Triton"];
          return (
            <Svg w={600} h={100} label="Pipeline: Python, Dynamo, AOTAutograd, Inductor, Triton">
              {names.map((nm, i) => (
                <g key={nm}>
                  <Box x={10 + i * 120} y={24} w={100} h={50} label={nm} tone={i === s ? "clay" : "line"} fill={i === s} active={i <= s} size={12} />
                  {i < 4 && <Arrow x1={112 + i * 120} y1={49} x2={128 + i * 120} y2={49} active={i < s} />}
                </g>
              ))}
            </Svg>
          );
        }} />
      </Figure>
      <Code title="usage">{`model = torch.compile(model)           # default: Inductor
model = torch.compile(model, mode="max-autotune")  # slower compile, tries more kernel variants`}</Code>
      <ul>
        <li><strong>Speed-ups come from fusion</strong> of the memory-bound ops between matmuls, plus lower launch overhead, not from faster matmuls themselves.</li>
        <li><strong>Dynamic shapes</strong> are supported by tracing symbolic sizes, but varying shapes can trigger recompilation; serving stacks often pad or bucket sizes.</li>
        <li><strong>CUDA graphs</strong> (a recorded kernel sequence replayed with one launch) are often combined with it to remove CPU launch overhead in decode.</li>
      </ul>
      <Callout kind="warn">
        Graph breaks silently cost performance. Check with <code>torch._dynamo.explain</code> or <code>TORCH_LOGS=graph_breaks</code> when a compile gives less speed-up than expected.
      </Callout>

      <h2>Triton: write blocks, not threads</h2>
      <p>
        CUDA makes you program individual threads and manage shared memory and coalescing by hand. Triton raises the level: each <strong>program instance</strong> operates on a <em>block</em> of data, and the
        compiler decides how to map it to threads, stage it through shared memory, and use tensor cores.
      </p>
      <Code title="fused add + relu in Triton">{`@triton.jit
def add_relu(x_ptr, y_ptr, out_ptr, n, BLOCK: tl.constexpr):
    pid = tl.program_id(0)                       # which block am I?
    offs = pid * BLOCK + tl.arange(0, BLOCK)     # indices for my block
    mask = offs < n                              # guard the ragged tail
    x = tl.load(x_ptr + offs, mask=mask)
    y = tl.load(y_ptr + offs, mask=mask)
    tl.store(out_ptr + offs, tl.maximum(x + y, 0), mask=mask)

grid = (triton.cdiv(n, 1024),)
add_relu[grid](x, y, out, n, BLOCK=1024)`}</Code>
      <Figure caption="Each program instance owns one contiguous block of the vector. Pick an instance to see which elements it touches.">
        <TritonGrid />
      </Figure>
      <p>
        Block-level code is short enough to write fused kernels such as FlashAttention variants, custom quantized matmuls or MoE routing in tens of lines, and its <code>BLOCK</code> sizes plug straight into the autotuner from the last chapter.
        You give up some peak performance compared with expert CUDA, but for most kernels the gap is small and the productivity gain large.
      </p>
      <Callout>
        Use <code>torch.compile</code> to get fusion everywhere for free; drop to Triton for the one or two hot kernels the compiler does not generate well.
      </Callout>
    </>
  );
}
