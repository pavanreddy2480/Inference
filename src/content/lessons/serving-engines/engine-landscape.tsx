"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Analogy, Picture, Recap, Quiz, Term, Arrow, Box, Label, Svg, palette, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget: how much a shared prefix changes a benchmark.
 * ------------------------------------------------------------------------- */
function PrefixBenchmark() {
  const [share, setShare] = useState(70);
  const [len, setLen] = useState(2000);
  const N = 100;
  const shared = Math.round((len * share) / 100);
  const noCache = N * len;
  const withCache = shared + N * (len - shared);
  // Llama 3.1 8B: about 16 GFLOP per prompt token; assume about 500 TFLOP/s achieved on an H100 (about half of peak).
  const usPerTok = 16e9 / 500e12 * 1e6;
  const sec = (t: number) => ((t * usPerTok) / 1e6).toFixed(2);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Share of each prompt that is the same for every request" value={share} min={0} max={95} step={5} onChange={setShare} format={(v) => `${v}%`} />
        <Slider label="Prompt length" value={len} min={500} max={8000} step={500} onChange={setLen} format={(v) => `${v} tokens`} />
      </div>
      <Stats items={[
        ["Prompt tokens, no prefix cache", noCache.toLocaleString("en-US")],
        ["Prompt tokens, with prefix cache", withCache.toLocaleString("en-US")],
        ["Prefill work saved", `${Math.round((1 - withCache / noCache) * 100)}%`],
        ["Prefill GPU time: off → on", `${sec(noCache)} s → ${sec(withCache)} s`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        100 requests to Llama 3.1 8B on one H100. Prefill is compute-bound: about 16 GFLOP per prompt token, at an assumed 500 TFLOP/s
        (about half of the 989 TFLOP/s peak). Illustrative, not a measurement of any engine.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Widget: which engine fits which job.
 * ------------------------------------------------------------------------- */
const JOBS = {
  api: {
    label: "Public chat API, many models",
    pick: "vLLM (or SGLang)",
    why: "You need new models on day one, an OpenAI-compatible server, and support for whatever GPUs you can buy. Breadth matters more than the last 10% of speed.",
  },
  agent: {
    label: "Agents with long shared prompts",
    pick: "SGLang (or vLLM with prefix caching)",
    why: "Every call repeats a long system prompt, tool list and history. An engine that finds and reuses shared prefixes automatically skips most prefill work.",
  },
  peak: {
    label: "One model, NVIDIA fleet, max tokens per dollar",
    pick: "TensorRT-LLM (benchmark against vLLM and SGLang)",
    why: "The model is fixed for months and the GPUs are all NVIDIA. NVIDIA's own kernels and FP8/FP4 paths are often fastest on its newest chips.",
  },
  local: {
    label: "A laptop, a phone, one user",
    pick: "llama.cpp (or Ollama / LM Studio on top of it; MLX on a Mac)",
    why: "There is no datacenter GPU, memory is small, and batch size is one. You want 4-bit weights, a single binary and CPU, Metal or Vulkan support.",
  },
} as const;

function Picker() {
  const [j, setJ] = useState<keyof typeof JOBS>("api");
  const J = JOBS[j];
  return (
    <div>
      <Choice value={j} onChange={setJ} options={(Object.keys(JOBS) as (keyof typeof JOBS)[]).map((k) => ({ value: k, label: JOBS[k].label }))} />
      <div className="mt-4 rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-soft">
        <p><strong className="text-ink">Start with:</strong> {J.pick}</p>
        <p className="mt-2">{J.why}</p>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure helpers: multi-line nodes for diagrams.
 * ------------------------------------------------------------------------- */
function Node({ x, y, w, h, lines, tone = "line", fill = false, size = 12 }: {
  x: number; y: number; w: number; h: number; lines: string[]; tone?: Tone; fill?: boolean; size?: number;
}) {
  const lh = size + 3;
  const y0 = y + h / 2 - ((lines.length - 1) * lh) / 2 + size * 0.35;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} fill={fill ? palette[tone] : palette.card} fillOpacity={fill ? 0.16 : 1} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={+(y0 + i * lh).toFixed(1)} textAnchor="middle" fontSize={size} fontWeight={i === 0 ? 600 : 400} fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </g>
  );
}

const LAYERS = ["API and frontend", "Scheduler", "KV cache manager", "Model runner and kernels", "Hardware backends"];
const ENGINES: { name: string; strong: Record<number, string[]> }[] = [
  { name: "vLLM", strong: { 1: ["continuous", "batching"], 2: ["PagedAttention"], 4: ["NVIDIA, AMD,", "TPU, more"] } },
  { name: "SGLang", strong: { 0: ["frontend", "language"], 1: ["zero-overhead", "scheduler"], 2: ["RadixAttention"] } },
  { name: "TensorRT-LLM", strong: { 3: ["FP8/FP4,", "NVIDIA only"] } },
  { name: "llama.cpp", strong: { 3: ["GGUF", "quant kernels"], 4: ["CPU/Metal/", "Vulkan"] } },
];

function LayerStack() {
  const top = 40, rh = 46, gap = 6, cx0 = 230, cw = 100, cg = 6;
  return (
    <Svg w={660} h={top + 5 * (rh + gap) + 8} label="Five engine layers on the left; four engine columns show where vLLM, SGLang, TensorRT-LLM and llama.cpp are strongest">
      <Label x={12} y={24} anchor="start" size={12} tone="ink" bold>the same five layers</Label>
      {ENGINES.map((e, j) => <Label key={e.name} x={cx0 + j * (cw + cg) + cw / 2} y={24} size={12} tone="clay" bold>{e.name}</Label>)}
      {LAYERS.map((l, i) => {
        const y = top + i * (rh + gap);
        return (
          <g key={l}>
            <rect x={12} y={y} width={206} height={rh} rx={8} fill={palette.plum} fillOpacity={0.1} stroke={palette.plum} strokeWidth={1.2} />
            <Label x={24} y={y + rh / 2 + 4} anchor="start" size={12} tone="ink" bold>{l}</Label>
            {ENGINES.map((e, j) => {
              const s = e.strong[i];
              const x = cx0 + j * (cw + cg);
              return (
                <g key={e.name}>
                  <rect x={x} y={y} width={cw} height={rh} rx={7} fill={s ? palette.clay : palette.sunken} fillOpacity={s ? 0.28 : 1}
                    stroke={s ? palette.clay : palette.line} strokeWidth={s ? 1.5 : 0.8} />
                  {s ? s.map((t, k) => <Label key={k} x={x + cw / 2} y={y + rh / 2 + 4 + (k - (s.length - 1) / 2) * 14} size={11} tone="ink" bold={k === 0}>{t}</Label>)
                    : <Label x={x + cw / 2} y={y + rh / 2 + 4} size={11}>has it</Label>}
                </g>
              );
            })}
          </g>
        );
      })}
    </Svg>
  );
}

function ClusterLayer() {
  const reps = [
    { x: 14, role: "prefill" }, { x: 166, role: "prefill" }, { x: 360, role: "decode" }, { x: 512, role: "decode" },
  ];
  const ry = 214, rw = 134, rh = 84;
  return (
    <Svg w={660} h={360} label="A router above a dashed line sends requests to four engine replicas below it; KV blocks move from a prefill replica to a decode replica">
      <Label x={14} y={20} anchor="start" size={12} tone="ink" bold>cluster layer: many machines</Label>
      {[60, 82, 104, 126].map((y, i) => <Arrow key={i} x1={24} y1={y} x2={150} y2={y} tone="blue" />)}
      <Label x={86} y={148} size={11} tone="blue">user requests</Label>
      <rect x={168} y={36} width={330} height={118} rx={12} fill={palette.plum} fillOpacity={0.1} stroke={palette.plum} strokeWidth={1.5} />
      <Label x={333} y={58} size={13} tone="ink" bold>Router / gateway</Label>
      <Label x={333} y={75} size={11}>(Dynamo, llm-d, KServe)</Label>
      {[["prefix-aware", "routing"], ["autoscaling"], ["prefill/decode", "split"]].map((t, i) => (
        <g key={i}>
          <rect x={186 + i * 104} y={94} width={98} height={42} rx={7} fill={palette.card} stroke={palette.plum} strokeWidth={1} />
          {t.map((w, k) => <Label key={w} x={235 + i * 104} y={119 + (k - (t.length - 1) / 2) * 14} size={11} tone="ink">{w}</Label>)}
        </g>
      ))}
      <line x1={8} y1={180} x2={652} y2={180} stroke={palette.muted} strokeWidth={1.2} strokeDasharray="6 5" />
      <Label x={14} y={348} anchor="start" size={12} tone="ink" bold>engine: one replica each</Label>
      {reps.map((r) => <Arrow key={r.x} x1={333} y1={156} x2={r.x + rw / 2} y2={ry - 4} />)}
      {reps.map((r) => (
        <g key={r.x}>
          <rect x={r.x} y={ry} width={rw} height={rh} rx={10} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
          <rect x={r.x + 8} y={ry + 8} width={60} height={18} rx={9} fill={palette[r.role === "prefill" ? "ochre" : "blue"]} fillOpacity={0.22} />
          <Label x={r.x + 38} y={ry + 21} size={11} tone="ink" bold>{r.role}</Label>
          <Label x={r.x + rw / 2} y={ry + 44} size={12} tone="ink" bold>engine</Label>
          <Label x={r.x + rw / 2} y={ry + 58} size={11}>vLLM/SGLang/TRT-LLM</Label>
          <rect x={r.x + 8} y={ry + 64} width={rw - 16} height={14} rx={4} fill={palette.sunken} stroke={palette.line} strokeWidth={0.8} />
          <Label x={r.x + rw / 2} y={ry + 75} size={11}>GPUs</Label>
        </g>
      ))}
      <line x1={302} y1={ry + 42} x2={342} y2={ry + 42} stroke={palette.ochre} strokeWidth={6} />
      <path d={`M340 ${ry + 32} L356 ${ry + 42} L340 ${ry + 52} Z`} fill={palette.ochre} />
      <Label x={652} y={ry + 108} anchor="end" size={11} tone="ochre" bold>KV blocks over NVLink/RDMA (NIXL)</Label>
      <path d={`M327 ${ry + 50} V${ry + 98} H440`} fill="none" stroke={palette.ochre} strokeWidth={1} strokeDasharray="3 3" />
    </Svg>
  );
}

/* Illustrative throughput–latency curves for two engines. */
const thrX = (t: number) => 3000 * (1 - Math.exp(-(t - 4) / 18));
const thrY = (t: number) => 4400 * (1 - Math.exp(-(t - 8) / 55));
function EqualLatencyChart() {
  const X0 = 70, X1 = 620, Y0 = 280, Y1 = 30, TMAX = 120, VMAX = 4000;
  const px = (t: number) => +(X0 + (t / TMAX) * (X1 - X0)).toFixed(1);
  const py = (v: number) => +(Y0 - (Math.max(0, v) / VMAX) * (Y0 - Y1)).toFixed(1);
  const path = (f: (t: number) => number, t0: number) => {
    const pts: string[] = [];
    for (let t = t0; t <= TMAX; t += 2) pts.push(`${px(t)},${py(f(t))}`);
    return "M" + pts.join(" L");
  };
  const ax = thrX(50), ay = thrY(50);
  return (
    <Svg w={660} h={330} label="Throughput against time per output token for two engines; X wins at the 50 ms SLO, Y has the higher peak at huge batches">
      {[0, 1000, 2000, 3000, 4000].map((v) => (
        <g key={v}>
          <line x1={X0} y1={py(v)} x2={X1} y2={py(v)} stroke={palette.line} strokeWidth={0.6} opacity={0.6} />
          <Label x={X0 - 8} y={py(v) + 4} anchor="end" size={11}>{v.toLocaleString("en-US")}</Label>
        </g>
      ))}
      {[0, 20, 40, 60, 80, 100, 120].map((t) => <Label key={t} x={px(t)} y={Y0 + 18} size={11}>{t}</Label>)}
      <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke={palette.muted} strokeWidth={1.2} />
      <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke={palette.muted} strokeWidth={1.2} />
      <Label x={(X0 + X1) / 2} y={Y0 + 40} size={12}>time per output token (ms) → each user waits longer</Label>
      <text x={18} y={(Y0 + Y1) / 2} transform={`rotate(-90 18 ${(Y0 + Y1) / 2})`} textAnchor="middle" fontSize={12} fill={palette.muted}>output tokens/s per GPU</text>
      <path d={path(thrX, 5)} fill="none" stroke={palette.clay} strokeWidth={2.5} />
      <path d={path(thrY, 9)} fill="none" stroke={palette.blue} strokeWidth={2.5} />
      <Label x={px(26)} y={py(thrX(26)) - 10} anchor="end" size={12} tone="clay" bold>engine X</Label>
      <Label x={px(96)} y={py(thrY(96)) + 22} size={12} tone="blue" bold>engine Y</Label>
      <line x1={px(50)} y1={Y0} x2={px(50)} y2={Y1 - 4} stroke={palette.ink} strokeWidth={1.4} strokeDasharray="5 4" />
      <Label x={px(50) + 6} y={Y1 + 6} anchor="start" size={12} tone="ink" bold>your SLO: 50 ms</Label>
      <circle cx={px(50)} cy={py(ax)} r={6} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} />
      <circle cx={px(50)} cy={py(ay)} r={6} fill={palette.blue} stroke={palette.card} strokeWidth={1.5} />
      <Label x={px(50) - 10} y={py(ax) - 8} anchor="end" size={11} tone="clay" bold>X ≈ {Math.round(ax / 50) * 50} ✓ wins here</Label>
      <Label x={px(50) + 10} y={py(ay) + 16} anchor="start" size={11} tone="blue">Y ≈ {Math.round(ay / 50) * 50}</Label>
      <circle cx={px(120)} cy={py(thrY(120))} r={6} fill={palette.blue} stroke={palette.card} strokeWidth={1.5} />
      <Label x={px(120) - 4} y={py(thrY(120)) - 14} anchor="end" size={11} tone="blue" bold>the number in the press release</Label>
      <Label x={X1} y={Y0 - 8} anchor="end" size={11}>illustrative data</Label>
    </Svg>
  );
}

function Edge({ x1, y1, x2, y2, label, lx, ly, anchor = "middle" }: { x1: number; y1: number; x2: number; y2: number; label?: string; lx?: number; ly?: number; anchor?: "start" | "middle" | "end" }) {
  return (
    <g>
      <Arrow x1={x1} y1={y1} x2={x2} y2={y2} />
      {label && <Label x={lx ?? (x1 + x2) / 2} y={ly ?? (y1 + y2) / 2} anchor={anchor} size={11} tone="ink" bold>{label}</Label>}
    </g>
  );
}

function DecisionTree() {
  const tag = (cx: number, y: number) => <Label x={cx} y={y} size={11} tone="sage" bold>then: run your own load test</Label>;
  return (
    <Svg w={660} h={386} label="Decision tree: first ask where the model runs, then whether it is NVIDIA-only and cost-driven, then whether prompts share prefixes">
      <Node x={230} y={10} w={200} h={40} lines={["Where does it run?"]} tone="plum" fill />
      <Edge x1={290} y1={50} x2={140} y2={98} label="laptop / phone / CPU" lx={206} ly={70} anchor="end" />
      <Edge x1={370} y1={50} x2={470} y2={98} label="datacenter GPUs" lx={428} ly={70} anchor="start" />
      <Node x={16} y={100} w={210} h={52} lines={["llama.cpp, Ollama, MLX"]} tone="clay" fill />
      <Node x={300} y={100} w={344} h={52} lines={["Only NVIDIA, one fixed model,", "cost is everything?"]} tone="plum" fill />
      <Edge x1={420} y1={152} x2={300} y2={198} label="yes" lx={350} ly={178} anchor="end" />
      <Edge x1={545} y1={152} x2={525} y2={198} label="no" lx={542} ly={180} anchor="start" />
      <Node x={196} y={200} w={196} h={52} lines={["TensorRT-LLM", "(benchmark vs vLLM/SGLang)"]} tone="clay" fill />
      {tag(294, 272)}
      <Node x={404} y={200} w={244} h={52} lines={["Lots of shared prompt", "prefix (agents, RAG)?"]} tone="plum" fill />
      <Edge x1={470} y1={252} x2={390} y2={298} label="yes" lx={420} ly={280} anchor="end" />
      <Edge x1={585} y1={252} x2={578} y2={298} label="no" lx={588} ly={280} anchor="start" />
      <Node x={290} y={300} w={196} h={52} lines={["SGLang, or vLLM", "with prefix caching"]} tone="clay" fill />
      <Node x={506} y={300} w={144} h={52} lines={["vLLM"]} tone="clay" fill />
      {tag(388, 372)}
      {tag(576, 372)}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In <em>Inside a serving engine</em> you followed one request through a frontend, a scheduler, a KV block manager, a model runner and a sampler.
        That skeleton is the same in every modern engine. Yet if you ask five engineers which engine to run, you will hear five names: vLLM, SGLang,
        TensorRT-LLM, llama.cpp, and something built on top of one of them.
      </p>
      <p>
        This chapter explains why there are several engines, what each one bet on, and how to pick between them without trusting a
        marketing chart. You will not need to memorise feature lists, which change every month. You will learn to ask the questions that do not change:
        <em> where does this engine spend its effort, and does my workload reward that?</em>
      </p>

      <h2>Same skeleton, different bets</h2>
      <p>
        Every engine has the same five layers. At the top is the <strong>API</strong>: an HTTP server that speaks OpenAI&rsquo;s request format, applies chat templates
        and streams tokens back. Below it sits the <strong>scheduler</strong>, which builds a new batch every step (continuous batching and chunked prefill, from the
        <em> Batching and scheduling</em> lesson). Next comes the <strong>KV cache manager</strong>, which hands out memory blocks and reuses shared prefixes
        (<em>Fragmentation and PagedAttention</em>, <em>Prefix and radix caching</em>). Then the <strong>model runner and kernels</strong>: attention, matrix multiplies,
        quantized formats, CUDA graphs. At the bottom are the <strong>hardware backends</strong>: NVIDIA, AMD, TPU, Apple, plain CPUs.
      </p>
      <p>
        Nobody can be the best at all five layers at once, because they pull in different directions. Hand-tuned kernels for one chip make a second chip harder to support.
        A clever scheduler written in Python is easy to change but costs CPU time on every step. A single C++ binary runs anywhere but is harder to extend with new research ideas.
        So each engine picks a layer to be excellent at, and that choice explains most of its reputation.
      </p>
      <Figure caption={<>Notice that all four columns sit on the same five layers, but each engine lights up in a different place. The pale cells still exist; they are just not where that engine invests.</>}>
        <LayerStack />
      </Figure>
      <Analogy title="Restaurants with the same kitchen layout">
        <p>
          Every restaurant kitchen has an order desk, a head chef, shelves and stoves. A fast-food chain invests in the order desk and shelving so it can serve
          huge crowds of similar orders. A fine-dining place invests in the stoves and the chef&rsquo;s skill for one menu. A food truck invests in fitting everything into
          a tiny space. Same kitchen parts, different bets, and each is &ldquo;the best&rdquo; for a different customer. The analogy breaks in one way: engines copy each other&rsquo;s good ideas within months, so the differences are smaller than between restaurants.
        </p>
      </Analogy>
      <p>
        One thing every engine agrees on is the front door. They all expose the same OpenAI-style HTTP API, <code>/v1/chat/completions</code> and friends. That means your
        application code does not care which engine is behind it, and you can switch engines by changing one URL. It also makes fair comparisons possible: one benchmark client can talk to all of them.
      </p>

      <h2>vLLM: the broad default</h2>
      <p>
        vLLM began at UC Berkeley. Its 2023 paper introduced <strong>PagedAttention</strong>, which stores the KV cache in fixed-size blocks like an operating system&rsquo;s memory pages,
        and reported 2 to 4 times the throughput of the best systems of the time (FasterTransformer and Orca) at the same latency. The reason was memory, not arithmetic:
        with almost no wasted KV space, many more requests fit in a batch, and a bigger batch makes each weight read pay for more tokens (recall <em>Why batching works</em>).
      </p>
      <p>
        Since then vLLM&rsquo;s bet has been <strong>breadth</strong>. New open models usually run on vLLM the day they are released. It supports NVIDIA and AMD GPUs, Google TPUs, Intel accelerators,
        AWS Trainium and Inferentia, and CPUs, mostly through hardware <em>plugins</em> maintained by the chip makers themselves. It has most of the features this part of the course describes:
        continuous batching, chunked prefill, prefix caching, speculative decoding, many quantization formats, multi-LoRA, structured output, tensor and pipeline parallelism.
        The V1 rewrite of early 2025 is the architecture you studied in the previous chapter.
      </p>
      <Code title="serve Llama 3.1 8B with vLLM on one GPU">{`pip install vllm
vllm serve meta-llama/Llama-3.1-8B-Instruct \\
    --max-model-len 16384 \\
    --gpu-memory-utilization 0.90 \\
    --enable-prefix-caching
# now an OpenAI-compatible server is listening on http://localhost:8000/v1`}</Code>
      <p>
        The price of breadth is that the code is mostly Python on top of kernels borrowed from many places (FlashAttention, FlashInfer, CUTLASS, Triton). On a specific model and chip,
        a more specialised engine can be faster. For many teams that trade is worth it: a server that runs every model on every card is a safe first choice.
      </p>

      <h2>SGLang: built around reuse</h2>
      <p>
        SGLang came from the LMSYS group (Berkeley and Stanford) and started with an observation about how people actually use models. Real programs rarely send one isolated prompt.
        An agent calls the model twenty times with the same long system prompt and a growing history. A RAG app pastes the same documents into many questions.
        Few-shot prompts repeat the same examples. Most of the prompt tokens in such workloads have been seen before.
      </p>
      <p>
        SGLang&rsquo;s answer is <strong>RadixAttention</strong>: it keeps the KV cache of past requests in a tree keyed by token prefixes (a <Term tip="A tree where each edge holds a run of tokens; requests that start the same share the same path from the root.">radix tree</Term>),
        and every new request walks the tree to find the longest prefix it can reuse. You met this idea in <em>Prefix and radix caching</em>. The 2024 SGLang paper reported up to 6.4 times
        higher throughput than earlier systems on workloads with lots of sharing. The same bet on the frontend shows up elsewhere: SGLang was early with fast structured output
        (the subject of the last chapter of this lesson) and with a scheduler that plans the next batch while the GPU runs the current one.
      </p>
      <Code title="the same model with SGLang">{`pip install sglang
python -m sglang.launch_server \\
    --model-path meta-llama/Llama-3.1-8B-Instruct \\
    --port 30000 --tp 1
# also OpenAI-compatible: http://localhost:30000/v1`}</Code>
      <p>
        How much does reuse matter? It depends entirely on how much of each prompt is shared. Try it.
      </p>
      <Figure caption="Drag the shared share from 0% to 90%. Notice that with no sharing the prefix cache saves nothing, and with heavy sharing it removes almost all prefill work. A benchmark full of shared prefixes will flatter a reuse-focused engine; one with random prompts will not.">
        <PrefixBenchmark />
      </Figure>
      <p>
        SGLang has also become a common choice for very large mixture-of-experts models such as DeepSeek-V3, where its team published recipes for spreading one model across
        dozens of GPUs with expert parallelism and separate prefill and decode machines (recall <em>Serving MoE</em> and <em>Disaggregated prefill and decode</em>).
      </p>

      <h2>TensorRT-LLM: NVIDIA&rsquo;s own</h2>
      <p>
        TensorRT-LLM is NVIDIA&rsquo;s open-source engine. Its bet is the <strong>kernel layer</strong> on NVIDIA hardware. The people who design the tensor cores also write its attention,
        GEMM and communication kernels, and new number formats arrive here first: FP8 on Hopper, and NVFP4 on Blackwell (recall <em>Low-bit number formats: FP8, MXFP4, NVFP4</em>). When NVIDIA submits results to
        <Term tip="An industry benchmark suite run by MLCommons. Vendors submit measured throughput and latency for fixed models and rules, so results can be compared."> MLPerf Inference</Term>,
        TensorRT-LLM is the software underneath.
      </p>
      <p>
        Its history explains its reputation for being harder to use. Early versions <em>compiled</em> each model into a TensorRT engine file for one GPU type, one precision and fixed maximum
        shapes, using a tool called <code>trtllm-build</code>. Compiling took time and had to be repeated for every change. Version 1.0 (2025) made a PyTorch-based runtime the default,
        and later releases removed the old compile path, so today it starts much more like vLLM:
      </p>
      <Code title="TensorRT-LLM's OpenAI-compatible server">{`pip install tensorrt_llm
trtllm-serve meta-llama/Llama-3.1-8B-Instruct --port 8000`}</Code>
      <p>
        The trade-off is simple: it runs only on NVIDIA GPUs, and new open models sometimes arrive later than on vLLM or SGLang. For a company that serves one model on a large NVIDIA
        fleet for months, a few percent more tokens per GPU is worth a lot of money, and that is exactly the customer it is built for. It is also one of the engines that NVIDIA&rsquo;s cluster-level
        system, Dynamo, can drive (more on that below).
      </p>

      <h2>llama.cpp and the local engines</h2>
      <p>
        llama.cpp started in March 2023 as a weekend project to run Llama on a MacBook, in plain C and C++ with no Python at all. Its bet is the <strong>bottom two layers for small machines</strong>:
        the GGUF file format, a family of block-quantized weight types from 2 to 8 bits (recall <em>llama.cpp and GGUF</em>), and backends for CPUs with SIMD, Apple Metal, CUDA, Vulkan and more.
        Ollama and LM Studio, the friendly desktop apps many people use, are built on its GGML library.
      </p>
      <p>
        It does have a server, and the server does batch. You give it a total context and a number of parallel <em>slots</em>, and it splits the context evenly between them:
      </p>
      <Code title="llama.cpp's built-in server">{`llama-server -m Llama-3.1-8B-Instruct-Q4_K_M.gguf \\
    -c 16384 -np 4 --port 8080
# 4 slots, each with 16384 / 4 = 4096 tokens of context`}</Code>
      <p>
        Notice the difference from vLLM. Here memory is divided up front, so a slot with a short chat wastes most of its 4,096 tokens while a long document cannot borrow them.
        That is exactly the fragmentation problem PagedAttention solved. It is a fine choice for a handful of users and a poor one for thousands, and that is the point: llama.cpp optimises for
        one user on modest hardware, where batch size is one and the speed limit is memory bandwidth. A 4.9 GB Q4_K_M copy of an 8B model on a GPU with about 1 TB/s of bandwidth
        can write at most about 1000 / 4.9 ≈ 200 tokens per second, for the reason you learned in <em>Why decode is memory-bound</em>.
      </p>
      <p>
        On Apple silicon, Apple&rsquo;s own <strong>MLX</strong> framework is the other common local option. On phones, vendors ship their own runtimes built on the NPUs you met in <em>NPUs and Apple silicon</em>.
      </p>

      <h2>Others you will meet</h2>
      <DataTable
        head={["Name", "From", "In one line"]}
        rows={[
          ["TGI (Text Generation Inference)", "Hugging Face", "Was a popular server; now in maintenance mode, and its README points users to vLLM, SGLang, llama.cpp or MLX."],
          ["LMDeploy", "Shanghai AI Lab (InternLM)", "Has its own C++ engine, TurboMind, with strong 4-bit (AWQ) support."],
          ["MLC LLM", "CMU / MLC community", "Compiles models with Apache TVM for many targets, including phones and browsers (WebGPU)."],
          ["ExLlamaV2 / V3", "Community", "Very fast single-GPU inference with its own EXL quantization formats; popular with hobbyists."],
          ["Triton Inference Server", "NVIDIA", "A general model server (not an LLM engine itself) that can host TensorRT-LLM, vLLM and others."],
        ]}
      />

      <h2>Above the engine: the cluster layer</h2>
      <p>
        An engine serves one model on one machine (or a few GPUs joined by NVLink). A real service runs many copies, called <strong>replicas</strong>, across many machines.
        Someone has to decide which replica gets each request, start new replicas when traffic grows, and move KV cache between machines. That is a new layer of software that sits <em>above</em> the engines:
      </p>
      <ul>
        <li><strong>NVIDIA Dynamo</strong> (announced March 2025, open source): a distributed layer that drives vLLM, SGLang or TensorRT-LLM workers. It adds disaggregated prefill and decode,
          a router that knows which replica already holds a request&rsquo;s prefix in its KV cache, and a library (NIXL) for moving KV blocks quickly between GPUs.</li>
        <li><strong>llm-d</strong> (launched May 2025 by Red Hat with Google, IBM, CoreWeave, NVIDIA and others): the same ideas built natively on Kubernetes, with vLLM as the engine.</li>
        <li><strong>KServe</strong>, <strong>AIBrix</strong> (from ByteDance) and vLLM&rsquo;s production stack: other Kubernetes-based options for routing, autoscaling and adapter management.</li>
      </ul>
      <Figure caption={<>Notice that the engine is one box inside a bigger system: routing, autoscaling and moving KV blocks between prefill and decode replicas all happen above the dashed line.</>}>
        <ClusterLayer />
      </Figure>
      <p>
        You will study what this layer does in the next lesson, <em>Operating inference in production</em>. For now, remember that &ldquo;which engine?&rdquo; and &ldquo;which cluster layer?&rdquo; are separate choices.
      </p>
      <Picture>
        <p>
          Picture the engine as a single, very good stove. The engine landscape is a choice between stoves that are tuned for different kitchens. The cluster layer is the restaurant manager who
          decides which stove gets each order, opens new stoves at lunchtime, and sends half-cooked dishes from one stove to another.
        </p>
      </Picture>

      <h2>Comparing engines honestly</h2>
      <p>
        Every engine publishes charts where it wins. Usually they are all telling the truth, about different workloads. Three things decide who wins a benchmark:
      </p>
      <ol>
        <li><strong>The workload.</strong> Prompt and output lengths, how much prefix is shared, and how many requests arrive per second. You saw above how sharing alone can change prefill work by ten times.</li>
        <li><strong>The settings.</strong> Precision (BF16, FP8, FP4), tensor parallelism, batch caps, whether CUDA graphs and prefix caching are on. Comparing FP8 on one engine with BF16 on another measures the format, not the engine.</li>
        <li><strong>The latency target.</strong> Throughput is easy to raise by letting each user wait longer (bigger batches). The honest number is throughput <em>at a fixed latency limit</em>, such as &ldquo;time to first token under 500 ms and under 50 ms per output token for 99% of requests&rdquo; (recall <em>Scheduling, queues and SLOs</em>).</li>
      </ol>
      <Figure caption={<>Notice that engine Y has the bigger peak, but only at latencies no user would accept. At your 50 ms limit engine X delivers more; the winner depends on where the line sits.</>}>
        <EqualLatencyChart />
      </Figure>
      <p>
        The practical recipe is to run the same client against each engine with your own prompts. vLLM and SGLang both ship a load generator, and NVIDIA&rsquo;s AIPerf (formerly GenAI-Perf) works with any OpenAI-compatible server:
      </p>
      <Code title="a load test with random 1,024-token prompts at 8 requests per second">{`vllm bench serve \\
    --model meta-llama/Llama-3.1-8B-Instruct \\
    --dataset-name random --random-input-len 1024 --random-output-len 256 \\
    --request-rate 8 --num-prompts 500
# reports TTFT, time per output token (TPOT), inter-token latency and throughput,
# with mean, median and p99 for each`}</Code>
      <p>
        Repeat it at several request rates, plot throughput against p99 latency for each engine, and read off the winner at your latency limit. Then use your real prompt mix, because random prompts share no prefixes at all.
      </p>
      <Quiz
        q="A blog post shows engine A serving 3× more requests per second than engine B. The test sent 200 questions about the same 6,000-token document. What should you conclude for your coding assistant, whose prompts share little?"
        choices={[
          "Engine A will also be about 3× faster for you",
          "Very little: the test rewards prefix reuse, which your workload barely has, so you need to measure with your own prompts",
          "Engine B must have a bug",
          "Engine A uses better tensor cores",
        ]}
        answer={1}
        explain="With 200 requests sharing a 6,000-token prefix, an engine with good prefix caching skips almost all prefill. That is a real strength, but it is a strength on that workload. With little sharing, both engines must do the full prefill, and the gap may disappear or reverse."
      />

      <h2>Choosing</h2>
      <p>
        Put it together as a starting point, then measure:
      </p>
      <Figure caption="Pick the job that looks most like yours. Notice that the advice always names a second engine to benchmark against: the first pick is where to start, not the final answer.">
        <Picker />
      </Figure>
      <DataTable
        head={["Engine", "Its bet", "Strengths", "Costs"]}
        rows={[
          ["vLLM", "Breadth", "Day-one model support, many chips, every major feature", "Not always the fastest on one model and one chip"],
          ["SGLang", "Reuse and frontend", "Radix prefix cache, structured output, large-MoE recipes", "Slightly smaller ecosystem than vLLM"],
          ["TensorRT-LLM", "NVIDIA kernels", "Peak NVIDIA speed, FP8/NVFP4 first, MLPerf-grade tuning", "NVIDIA only; new models can arrive later"],
          ["llama.cpp", "Small machines", "Runs anywhere, GGUF 2–8-bit, one binary", "Fixed slots, not built for thousands of users"],
        ]}
      />
      <Figure caption={<>Notice that the first question is about hardware and the second about workload. Every datacenter answer still ends in your own load test.</>}>
        <DecisionTree />
      </Figure>
      <Callout>
        Every engine has the same skeleton. What differs is which layer it invests in: vLLM in breadth, SGLang in reuse, TensorRT-LLM in NVIDIA kernels, llama.cpp in small machines.
        Choose by matching that bet to your hardware and your workload, then confirm with a load test at your latency target.
      </Callout>
      <Callout kind="warn" title="This chapter will age">
        Engines borrow each other&rsquo;s ideas quickly: prefix caching, chunked prefill, overlapped scheduling and FP8 are now everywhere. Treat any ranking, including the table above, as a snapshot,
        and check current release notes before you decide.
      </Callout>
      <Quiz
        q="Why does llama.cpp's server, with -c 16384 -np 4, run out of room for a 6,000-token document even when the other three slots are idle?"
        choices={[
          "GGUF files cannot hold long contexts",
          "The context is split evenly up front, so each slot has only 4,096 tokens and cannot borrow from idle slots",
          "The CPU is too slow",
          "Quantization limits the context length",
        ]}
        answer={1}
        explain="The 16,384-token budget is cut into four fixed 4,096-token slots when the server starts. That is the reserve-in-advance style of KV memory that PagedAttention replaced with blocks handed out on demand."
      />
      <Recap items={[
        <>All serving engines share one skeleton (API, scheduler, KV manager, kernels, hardware backends); they differ in which layer they invest in.</>,
        <>vLLM bets on breadth (models, chips, features); SGLang on reusing shared prefixes and a fast frontend; TensorRT-LLM on NVIDIA&rsquo;s own kernels and newest formats; llama.cpp on small machines and low-bit GGUF weights.</>,
        <>They all speak the OpenAI HTTP API, so applications can switch engines and one benchmark client can test them all.</>,
        <>Cluster layers such as Dynamo and llm-d sit above the engines and handle routing, scaling and moving KV cache between replicas.</>,
        <>Benchmarks depend on workload, settings and latency target; compare throughput at your own SLO with your own prompts.</>,
      ]} />
      <p>Next: <em>Multi-LoRA serving</em>, where one engine serves hundreds of fine-tuned versions of the same model at once.</p>
    </>
  );
}
