"use client";
import { useState } from "react";
import { Callout, Figure, Svg, Box, Arrow, Label, DataTable, type Tone } from "@/components/kit";

const layers = [
  { key: "api", name: "API and frontend", sub: "HTTP, chat templates, structured output" },
  { key: "sched", name: "Scheduler", sub: "continuous batching, admission, chunked prefill" },
  { key: "kv", name: "KV-cache manager", sub: "paging, prefix reuse, offload" },
  { key: "kern", name: "Kernels and compiler", sub: "attention, GEMM, quantization, graphs" },
  { key: "hw", name: "Hardware backends", sub: "NVIDIA, AMD, TPU, CPU, Apple…" },
];

const engines: { id: string; name: string; tone: Tone; hot: string[]; blurb: string; best: string }[] = [
  { id: "vllm", name: "vLLM", tone: "clay", hot: ["sched", "kv", "hw"],
    blurb: "Popularised PagedAttention (KV cache in fixed-size blocks) and continuous batching. Broad model and hardware coverage, fast to adopt new models.",
    best: "General-purpose, high-throughput serving of many different models." },
  { id: "trt", name: "TensorRT-LLM", tone: "sage", hot: ["kern", "sched"],
    blurb: "NVIDIA's engine: models are compiled with heavily tuned kernels and low-precision (FP8, FP4 on newer GPUs) support. Typically best peak performance on NVIDIA hardware, with more build-time work and less portability.",
    best: "Squeezing maximum performance from a fixed model on NVIDIA GPUs." },
  { id: "sglang", name: "SGLang", tone: "blue", hot: ["api", "kv", "sched"],
    blurb: "Pairs a fast runtime with a frontend for programs that make many LLM calls. RadixAttention keeps a tree of cached prefixes so shared prompts, few-shot examples and agent loops reuse KV; strong structured-output support.",
    best: "Workloads with heavy prefix sharing: agents, RAG, multi-turn chat, constrained JSON." },
  { id: "llama", name: "llama.cpp", tone: "ochre", hot: ["kern", "hw"],
    blurb: "A C/C++ engine built around the GGUF format and aggressive quantization (roughly 2–8 bits). Runs on laptops, phones and CPUs, with Metal, CUDA, Vulkan and more.",
    best: "Local, single-user or few-user inference on modest or unusual hardware." },
];

function Stack({ hot, tone }: { hot: string[]; tone: Tone }) {
  return (
    <Svg w={560} h={300} label="Layers of an LLM serving engine with the layers a given engine emphasises highlighted">
      <Label x={280} y={20} size={12} bold tone="ink">Request in</Label>
      <Arrow x1={280} y1={26} x2={280} y2={44} />
      {layers.map((l, i) => {
        const on = hot.includes(l.key);
        return <Box key={l.key} x={60} y={46 + i * 50} w={440} h={42} label={l.name} sub={l.sub} tone={on ? tone : "line"} fill={on} active size={13} />;
      })}
    </Svg>
  );
}

export default function Chapter() {
  const [i, setI] = useState(0);
  const e = engines[i];
  return (
    <>
      <p>
        Every LLM server is the same machine at heart: accept requests, batch them continuously, manage a KV cache, and run
        fast kernels. Engines differ in <em>which layer they invest in</em>, and that decides what each is best at.
      </p>

      <h2>The anatomy of an engine</h2>
      <p>
        Pick an engine below. The highlighted layers are where its design effort is most distinctive, a simplification, since all four have all five layers.
      </p>

      <Figure caption="Highlighted = where this engine's identity lies.">
        <div className="mb-4 inline-flex flex-wrap gap-1 rounded-full border border-line bg-sunken p-1 text-sm">
          {engines.map((x, k) => (
            <button key={x.id} onClick={() => setI(k)}
              className={`rounded-full px-3 py-1 transition ${k === i ? "bg-[var(--card-strong)] text-ink shadow-sm" : "text-muted hover:text-ink"}`}>{x.name}</button>
          ))}
        </div>
        <Stack hot={e.hot} tone={e.tone} />
        <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
          <p>{e.blurb}</p>
          <p className="mt-2"><strong className="text-ink">Reach for it when:</strong> {e.best}</p>
        </div>
      </Figure>

      <h2>Choosing</h2>
      <DataTable
        head={["Engine", "Strength", "Cost"]}
        rows={[
          ["vLLM", "Breadth, community, fast model support", "Not always the peak on one GPU"],
          ["TensorRT-LLM", "Peak NVIDIA performance, FP8/FP4", "Compile step, NVIDIA only"],
          ["SGLang", "Prefix caching, structured output, agents", "Smaller ecosystem than vLLM"],
          ["llama.cpp", "Runs anywhere, small footprint", "Not designed for large-scale batching"],
        ]}
      />
      <Callout>
        Engines change fast and borrow each other's best ideas, so rankings go stale. Decide by benchmarking <em>your</em> model,
        prompt mix and hardware, and check the latest release notes before trusting any comparison, including this one.
      </Callout>
      <p>Next: turning a traffic forecast into a GPU count.</p>
    </>
  );
}
