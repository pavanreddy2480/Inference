"use client";
import { useState } from "react";
import {
  Analogy, Callout, Choice, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* Vendor figures, dense (no sparsity):
 * H100 SXM: 989 TFLOP/s BF16, 80 GB, 3.35 TB/s (NVIDIA).
 * H200 SXM: 989, 141 GB, 4.8 TB/s (NVIDIA).
 * MI300X: 1307.4 TFLOP/s BF16, 192 GB HBM3, 5.3 TB/s (AMD ROCm docs / datasheet).
 * MI325X: same compute as MI300X, 256 GB HBM3E, 6 TB/s (AMD datasheet).
 * MI355X: 2.5 PFLOP/s BF16, 288 GB HBM3E, 8 TB/s (AMD product page). */
const GPUS = {
  h100: { name: "H100 SXM", mem: 80, bw: 3.35, bf16: 989 },
  h200: { name: "H200 SXM", mem: 141, bw: 4.8, bf16: 989 },
  mi300x: { name: "MI300X", mem: 192, bw: 5.3, bf16: 1307 },
  mi325x: { name: "MI325X", mem: 256, bw: 6.0, bf16: 1307 },
  mi355x: { name: "MI355X", mem: 288, bw: 8.0, bf16: 2500 },
} as const;
type Gpu = keyof typeof GPUS;

function FitWidget() {
  const [gpu, setGpu] = useState<Gpu>("mi300x");
  const [params, setParams] = useState(70);
  const [bytes, setBytes] = useState(2);
  const g = GPUS[gpu];
  const weightsGB = params * bytes * 1.0; // 1e9 params × bytes = GB
  const usable = 0.9; // leave about 10% for activations, workspace and the runtime
  const n = Math.max(1, Math.ceil(weightsGB / (g.mem * usable)));
  const kvRoom = Math.max(0, n * g.mem * usable - weightsGB);
  // Llama 3 70B KV cache ≈ 320 KiB per token in FP16; scale by parameter count as an approximation.
  const kvPerTokGB = (327680 * (params / 70)) / 1e9;
  const kvTokens = kvRoom / kvPerTokGB;
  // Ideal batch-1 decode with tensor parallelism over n GPUs: each reads weights/n.
  const ms = (weightsGB / n / (g.bw * 1000)) * 1000;
  return (
    <div>
      <Choice label="GPU" value={gpu} onChange={setGpu} options={(Object.keys(GPUS) as Gpu[]).map((k) => ({ value: k, label: GPUS[k].name }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Model parameters" value={params} min={8} max={405} onChange={setParams} format={(v) => `${v} B`} />
        <Slider label="Bytes per weight" value={bytes} min={0.5} max={2} step={0.5} onChange={setBytes} format={(v) => (v === 2 ? "2 (BF16)" : v === 1 ? "1 (FP8)" : v === 0.5 ? "0.5 (FP4)" : "1.5")} />
      </div>
      <Stats items={[
        ["Weights", `${weightsGB.toFixed(0)} GB`],
        ["GPUs needed (90% usable)", `${n}`],
        ["Left for KV cache", `${kvRoom.toFixed(0)} GB ≈ ${Math.round(kvTokens / 1000).toLocaleString("en-US")}K tokens`],
        ["Ideal batch-1 decode step", `${ms.toFixed(1)} ms`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In December 2023 AMD launched the <strong>Instinct MI300X</strong>. On paper it beat NVIDIA&apos;s H100 on almost every line of the spec sheet:
        192 GB of HBM against 80 GB, 5.3 TB/s of bandwidth against 3.35 TB/s, about 1,307 dense BF16 TFLOP/s against about 989. Llama 3 70B in BF16
        (about 141 GB) fits on one MI300X; on H100s it needs two. And yet, for the next year, most people serving models kept buying NVIDIA.
      </p>
      <p>
        The reason fits in one word: software. This chapter is about the most important alternative to NVIDIA GPUs. You will learn how the MI300
        family is built (out of chiplets), how its vocabulary maps onto the CUDA ideas you learned in Part C, what changes when you port a kernel
        (the famous 64-wide wavefront), how ROCm, AMD&apos;s software stack, lines up against CUDA&apos;s, and how to reason about when the extra
        memory is worth it.
      </p>

      <h2>The Instinct family in one table</h2>
      <p>
        AMD&apos;s data-centre GPUs are called <strong>Instinct</strong> and use an architecture called <strong>CDNA</strong> (Compute DNA), separate from the
        RDNA architecture in its gaming cards. The table lists the generations most relevant to inference, next to their NVIDIA counterparts. All
        numbers are vendor peak values without sparsity.
      </p>
      <DataTable
        head={["GPU (year)", "Architecture", "Dense BF16", "FP8", "Low-bit", "HBM", "Bandwidth"]}
        rows={[
          ["MI300X (2023)", "CDNA 3", "≈ 1.3 PFLOP/s", "≈ 2.6 PFLOP/s", "–", "192 GB HBM3", "5.3 TB/s"],
          ["MI325X (2024)", "CDNA 3", "≈ 1.3 PFLOP/s", "≈ 2.6 PFLOP/s", "–", "256 GB HBM3E", "6 TB/s"],
          ["MI355X (2025)", "CDNA 4", "2.5 PFLOP/s", "5 PFLOP/s", "MXFP6 / MXFP4 ≈ 10 PFLOP/s", "288 GB HBM3E", "8 TB/s"],
          ["MI455X (2026)", "CDNA 5", "–", "≈ 20 PFLOP/s", "FP4 ≈ 40 PFLOP/s", "432 GB HBM4", "up to ≈ 23 TB/s"],
          ["H100 SXM (2022)", "Hopper", "≈ 0.99 PFLOP/s", "≈ 2 PFLOP/s", "–", "80 GB HBM3", "3.35 TB/s"],
          ["B200 (2024)", "Blackwell", "≈ 2.25 PFLOP/s", "≈ 4.5 PFLOP/s", "FP4 ≈ 9 PFLOP/s", "≈ 180 GB HBM3E", "≈ 8 TB/s"],
        ]}
      />
      <p>
        Two patterns stand out. First, AMD has consistently offered <strong>more memory per GPU</strong> than the NVIDIA part of the same generation.
        Second, the compute numbers are close, generation for generation. The MI455X figures come from AMD&apos;s announcement of its 72-GPU
        <em> Helios</em> rack, with volume deployments planned for the second half of 2026; treat them as announced, not measured.
      </p>
      <p>
        Recall the ridge point from <em>The roofline model</em>: peak FLOP/s divided by bandwidth. For the MI300X it is
      </p>
      <Tex block>{"\\frac{1307\\ \\text{TFLOP/s}}{5.3\\ \\text{TB/s}} \\approx 247\\ \\text{FLOP/byte}"}</Tex>
      <p>
        a bit lower than the H100&apos;s 295. A lower ridge means the MI300X reaches its compute roof at a smaller batch, because it has relatively more bandwidth.
        For decode, which lives far left of the ridge, what matters most is the bandwidth: 5.3 versus 3.35 TB/s, about 1.6× more.
      </p>

      <h2>Built from chiplets</h2>
      <p>
        An H100 is one large die. An MI300X is a stack of smaller dies, called <strong>chiplets</strong>, packaged together. AMD&apos;s documentation describes it this way:
      </p>
      <ul>
        <li><strong>8 XCDs</strong> (accelerator complex dies), each with 40 compute units of which 38 are enabled, so <strong>304 CUs</strong> in total. Each XCD has its own 4 MB L2 cache.</li>
        <li>The XCDs sit on top of <strong>4 IODs</strong> (I/O dies) that hold the memory controllers, the links between dies and a 256 MB <strong>Infinity Cache</strong>, a last-level cache shared by everything.</li>
        <li><strong>8 stacks of HBM3</strong> around the edge, 24 GB each, for 192 GB and 5.3 TB/s.</li>
      </ul>
      <ImageSlot
        id="mi300x-chiplets"
        title="MI300X: eight compute chiplets on four I/O dies, ringed by HBM"
        brief={<>Top-down package view. In the centre, 4 large rectangles (IODs, plum) in a 2×2 grid, joined by short thick links labelled &ldquo;Infinity Fabric&rdquo;. On
          top of each IOD, 2 smaller rectangles (XCDs, clay) labelled &ldquo;XCD: 38 CUs + 4 MB L2&rdquo;, 8 in total. A label across the IODs: &ldquo;256 MB Infinity Cache
          (shared)&rdquo;. Around the edge, 8 HBM3 stacks (blue), 4 on each long side, each labelled &ldquo;24 GB&rdquo;. A side legend: &ldquo;304 CUs · 192 GB · 5.3 TB/s&rdquo;.
          A small inset to the right: one H100 drawn as a single big die with 5 active HBM stacks for contrast. The reader should notice that one MI300X is
          really eight GPUs&apos; worth of compute glued onto a shared memory system.</>}
      />
      <p>
        Why chiplets? Small dies have better manufacturing <Term tip="Yield: the fraction of dies on a wafer that work. A defect ruins the die it lands on, so smaller dies lose less silicon per defect.">yield</Term> than one huge die, different
        parts can use different processes (the compute dies use a newer, more expensive process than the I/O dies), and the same chiplets can be reused
        in other products: the MI300A swaps two XCDs for CPU cores to make a combined CPU-GPU chip used in the El Capitan supercomputer.
      </p>
      <p>
        The cost is distance. Data that one XCD needs might sit in an L2 cache on another XCD, or in HBM attached to a far IOD. Software sees one
        GPU, but performance can depend on which XCD runs which work. The MI300X can also be split into several smaller logical GPUs (compute
        partitioning, for example one per XCD), which some deployments use to serve small models, similar in spirit to NVIDIA&apos;s MIG from
        <em> NVLink, NVSwitch and MIG</em>.
      </p>
      <Analogy title="Eight kitchens sharing one pantry">
        An H100 is one enormous kitchen. An MI300X is eight smaller kitchens in one building, each with its own fridge (L2), sharing a big pantry in the basement
        (Infinity Cache) and a loading dock (HBM). Cooks can fetch from another kitchen&apos;s fridge, but it is a longer walk. Good recipes (kernels) keep each
        kitchen working mostly from its own fridge.
      </Analogy>

      <h2>Translating CUDA words to AMD words</h2>
      <p>
        The good news from Part C is that almost every idea carries over. AMD GPUs are also SIMT machines with many cores, a register file, a small
        programmer-managed scratchpad, and matrix units. Mostly only the names change:
      </p>
      <DataTable
        head={["Idea (Part C chapter)", "NVIDIA / CUDA", "AMD / ROCm"]}
        rows={[
          ["Core that runs thread blocks (SIMT and warps)", "SM (streaming multiprocessor)", "CU (compute unit)"],
          ["Threads that execute in lockstep", "warp = 32 threads", "wavefront = 64 threads on Instinct"],
          ["Programmer-managed on-chip memory", "shared memory (up to 228 KB per SM on H100)", "LDS, local data share (64 KB per CU on MI300X, 160 KB on MI355X)"],
          ["Matrix units (Tensor cores)", "Tensor Cores, mma / wgmma", "Matrix Cores, MFMA instructions"],
          ["Programming language", "CUDA C++, nvcc", "HIP C++, hipcc (Clang)"],
          ["Dense linear algebra (cuBLAS and cuDNN)", "cuBLAS, cuBLASLt", "rocBLAS, hipBLASLt"],
          ["Neural-network primitives", "cuDNN", "MIOpen"],
          ["Kernel templates", "CUTLASS, CuTe", "Composable Kernel (CK)"],
          ["Collectives (Collectives chapter)", "NCCL", "RCCL"],
          ["GPU-to-GPU links", "NVLink, NVSwitch", "Infinity Fabric links (7 per MI300X in an 8-GPU board)"],
          ["Profiling (Profiling with Nsight)", "Nsight Systems / Compute", "rocprof, ROCm Systems / Compute Profiler"],
          ["Command-line status tool", "nvidia-smi", "amd-smi (rocm-smi)"],
        ]}
      />
      <p>
        One row deserves special attention: the wavefront is <strong>64</strong> threads wide on Instinct GPUs, not 32. (AMD&apos;s gaming GPUs can run
        32-wide, which adds to the confusion.) Everything you learned about divergence, coalescing and occupancy still applies, but the unit is twice as big.
      </p>

      <h2>HIP: CUDA with the serial numbers filed off</h2>
      <p>
        AMD&apos;s answer to CUDA C++ is <strong>HIP</strong> (Heterogeneous-computing Interface for Portability). It was designed so that CUDA code can be
        translated almost line by line. Compare a vector-add kernel, the &ldquo;hello world&rdquo; from <em>Threads, blocks and grids</em>:
      </p>
      <Code title="CUDA">{`__global__ void add(const float* a, const float* b, float* c, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) c[i] = a[i] + b[i];
}

cudaMalloc(&d_a, n * sizeof(float));
cudaMemcpy(d_a, h_a, n * sizeof(float), cudaMemcpyHostToDevice);
add<<<(n + 255) / 256, 256>>>(d_a, d_b, d_c, n);
cudaDeviceSynchronize();`}</Code>
      <Code title="HIP: the same program for AMD (and, via a thin layer, NVIDIA)">{`#include <hip/hip_runtime.h>

__global__ void add(const float* a, const float* b, float* c, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;   // identical
    if (i < n) c[i] = a[i] + b[i];
}

hipMalloc(&d_a, n * sizeof(float));
hipMemcpy(d_a, h_a, n * sizeof(float), hipMemcpyHostToDevice);
add<<<(n + 255) / 256, 256>>>(d_a, d_b, d_c, n);
hipDeviceSynchronize();`}</Code>
      <p>
        The kernel body is unchanged; the runtime calls swap <code>cuda</code> for <code>hip</code>. AMD ships tools called <code>hipify-perl</code> and
        <code> hipify-clang</code> that do this renaming automatically across a code base. The same HIP source can even be compiled for NVIDIA GPUs, where
        the HIP calls become thin wrappers around CUDA.
      </p>

      <h3>The trap: code that assumes 32</h3>
      <p>
        The renaming is easy. The real porting work is in code that quietly assumes NVIDIA&apos;s hardware. The classic example is a warp reduction, which
        sums a value across the threads of a warp using shuffles (recall <em>Softmax and fused attention</em>, where each row&apos;s maximum and sum were
        found this way):
      </p>
      <Code title="A reduction written for 32-wide warps">{`// Works on NVIDIA: 5 steps (16, 8, 4, 2, 1) cover 32 lanes.
float warp_sum(float v) {
    for (int offset = 16; offset > 0; offset /= 2)
        v += __shfl_xor_sync(0xffffffff, v, offset);
    return v;
}`}</Code>
      <p>
        Translated mechanically and run on a 64-wide wavefront, the loop still does only 5 steps. Work it out for lanes 0–63 each holding the value 1:
        after the steps with offsets 16, 8, 4, 2 and 1, each lane has combined only with lanes inside its own group of 32, so lane 0 ends up with
        <strong> 32</strong>, not 64. The answer is silently half of the right one. Nothing crashes. The fix is to start at
        <code> warpSize / 2</code> (HIP exposes <code>warpSize</code>, which is 64 on Instinct) and to use 64-bit masks for ballots:
      </p>
      <Code title="Portable version">{`float wave_sum(float v) {
    for (int offset = warpSize / 2; offset > 0; offset /= 2)
        v += __shfl_xor(v, offset);   // 6 steps on a 64-wide wavefront
    return v;
}`}</Code>
      <p>
        The same kind of assumption hides in tile sizes chosen for 32-wide warps, in shared-memory budgets sized for 228 KB instead of 64 KB, and above all
        in inline PTX and Tensor Core <code>mma</code> instructions, which have no direct translation: they must be rewritten with AMD&apos;s MFMA
        instructions or replaced by a library call. This is why porting <em>FlashAttention</em> or a fast FP8 GEMM to AMD took real engineering, not a
        search-and-replace.
      </p>
      <Quiz
        q={<>A kernel uses 48 KB of shared memory per block and runs 4 blocks per SM on an H100. Ported to an MI300X, how many such blocks can share one CU&apos;s LDS?</>}
        choices={[<>4, the same</>, <>1</>, <>2</>, <>It depends only on the number of threads</>]}
        answer={1}
        explain={<>An MI300X CU has 64 KB of LDS, so only one 48 KB block fits at a time (two would need 96 KB). Occupancy drops, and with it the GPU&apos;s ability to hide
          memory latency, as you saw in <em>Occupancy and divergence</em>. A good port re-tiles the kernel for the smaller scratchpad, which is exactly what
          AMD-tuned libraries do.</>}
      />

      <h2>ROCm: the whole stack</h2>
      <p>
        <strong>ROCm</strong> is AMD&apos;s name for its complete open-source GPU software stack: drivers, the HIP compiler and runtime, the math and
        communication libraries in the table above, profilers, and the integrations with frameworks. Its 7.x releases arrived in 2025 and 2026.
        From the top down, a model served on AMD usually passes through these layers:
      </p>
      <ImageSlot
        id="rocm-stack"
        title="The ROCm stack next to the CUDA stack"
        brief={<>Two tall columns of stacked boxes, same heights so rows line up. Left column &ldquo;NVIDIA&rdquo;, right column &ldquo;AMD&rdquo;. Rows from top: &ldquo;Serving engine:
          vLLM, SGLang, TensorRT-LLM&rdquo; | &ldquo;vLLM, SGLang&rdquo;; &ldquo;Framework: PyTorch, JAX&rdquo; (spanning both columns); &ldquo;Kernel languages: Triton, CUDA C++,
          CUTLASS&rdquo; | &ldquo;Triton, HIP C++, Composable Kernel&rdquo;; &ldquo;Libraries: cuBLAS, cuDNN, NCCL&rdquo; | &ldquo;hipBLASLt, rocBLAS, MIOpen, RCCL, AITER&rdquo;;
          &ldquo;Compiler + runtime: nvcc, CUDA runtime&rdquo; | &ldquo;hipcc (Clang/LLVM), HIP runtime&rdquo;; &ldquo;Driver&rdquo; | &ldquo;amdgpu driver&rdquo;; bottom &ldquo;H100 / B200&rdquo; |
          &ldquo;MI300X / MI355X&rdquo;. Shade the shared rows (PyTorch, Triton) in sage with a note &ldquo;same code runs on both&rdquo;. The reader should notice that the higher you
          go, the more the two stacks converge.</>}
      />
      <ul>
        <li>
          <strong>Frameworks.</strong> PyTorch has official ROCm builds. Remarkably, they keep the <code>torch.cuda</code> API and the device name
          <code> &quot;cuda&quot;</code>, so most Python model code runs unchanged.
        </li>
        <li>
          <strong>Kernel languages.</strong> Triton compiles to AMD GPUs as well as NVIDIA ones. A kernel written in Triton (as in <em>Optimized GEMM</em>
          and <em>Softmax and fused attention</em>) is often the fastest route to a portable custom kernel.
        </li>
        <li>
          <strong>Tuned kernel libraries.</strong> hipBLASLt for GEMMs, Composable Kernel for templates, and <strong>AITER</strong> (AI Tensor Engine for ROCm),
          a collection of AMD-tuned attention, MoE and GEMM kernels that engines can call.
        </li>
        <li>
          <strong>Serving engines.</strong> vLLM and SGLang both support ROCm, with AMD-specific kernels for attention and FP8. NVIDIA&apos;s own TensorRT-LLM, of course, does not.
        </li>
      </ul>
      <Code title="The same PyTorch code on an AMD GPU">{`import torch

print(torch.cuda.is_available())     # True on a ROCm build, too
print(torch.version.hip)             # e.g. '7.x...' on ROCm, None on CUDA builds
print(torch.cuda.get_device_name())  # 'AMD Instinct MI300X'

x = torch.randn(8192, 8192, device="cuda", dtype=torch.bfloat16)
y = x @ x                            # dispatched to hipBLASLt, not cuBLAS`}</Code>
      <Picture title="The core picture">
        AMD&apos;s hardware speaks almost the same language as NVIDIA&apos;s, with a 64-wide accent and different-sized pockets. Near the top of the stack
        (PyTorch, Triton, vLLM) the two look nearly identical; near the bottom (hand-written kernels, inline assembly, tuned libraries) every
        fast path has to be built twice.
      </Picture>

      <h2>When the extra memory pays off</h2>
      <p>
        Memory capacity is AMD&apos;s clearest advantage, and you can reason about it with tools from earlier chapters. Take Llama 3 70B in BF16, about
        141 GB of weights, and leave about 10% of each GPU for activations and the runtime.
      </p>
      <ul>
        <li>
          <strong>On H100s</strong> you need 2 GPUs (2 × 72 GB usable = 144 GB). Only about 3 GB is left for the KV cache, roughly 10,000 tokens at
          320 KiB per token. That is a handful of users. In practice you would use 4 H100s or quantize to FP8.
        </li>
        <li>
          <strong>On one MI300X</strong> (about 173 GB usable) about 32 GB remains, roughly 100,000 tokens of KV cache, on a single GPU with no tensor parallelism and no all-reduce.
        </li>
      </ul>
      <p>
        The ideal batch-1 decode step on one MI300X is 141 GB ÷ 5.3 TB/s ≈ <strong>27 ms</strong>. On two H100s with tensor parallelism each reads half:
        70.5 GB ÷ 3.35 TB/s ≈ 21 ms, faster per token, but using two GPUs plus the all-reduce cost from <em>Tensor parallelism</em>. Which is better
        depends on what you are paying for: per-user speed, or tokens per second per GPU.
      </p>
      <Figure caption="Pick a GPU and drag the model size. Notice how the bigger memory lowers the GPU count and leaves room for KV cache (more users per GPU). The decode step assumes ideal tensor parallelism and peak bandwidth; real numbers are lower. KV per token is scaled from Llama 3 70B by parameter count, an approximation.">
        <FitWidget />
      </Figure>
      <Callout kind="idea" title="Capacity buys batch size">
        A GPU with more HBM holds a model on fewer chips and keeps more KV cache next to it. From <em>Why batching works</em>, more users per weight read
        means more tokens per second per GPU. That, more than peak FLOP/s, is the main reason inference providers buy MI300-class GPUs.
      </Callout>

      <h2>Peak numbers and real numbers</h2>
      <p>
        Specs are the ceiling; software decides how close you get. In 2024 several independent evaluations found that the MI300X&apos;s out-of-the-box
        performance in training and some inference setups fell well short of its paper advantage, mostly because kernels, libraries and communication
        had been tuned for years on NVIDIA and only months on AMD. AMD&apos;s first MLPerf Inference submission (v4.1, 2024) showed the MI300X roughly level with the H100 on Llama 2 70B,
        competitive but not the 1.3–1.6× the spec sheet suggests. Since then AMD has invested heavily in the software, and engines like vLLM and SGLang
        ship tuned ROCm kernels. The gap now depends on the workload: well-trodden paths (standard dense and MoE models, FP8, popular engines) are
        close; new models, new data types and custom kernels often arrive on CUDA first.
      </p>
      <ImageSlot
        id="peak-vs-achieved"
        title="Paper advantage versus delivered advantage"
        brief={<>Two grouped horizontal bars for &ldquo;MI300X relative to H100&rdquo;. Group 1 &ldquo;On paper&rdquo;: bandwidth 1.6×, BF16 compute 1.3×, memory 2.4× (clay). Group 2
          &ldquo;Delivered (depends on software)&rdquo;: a single bar drawn as a range from about 0.8× to about 1.4× with a fuzzy end, labelled &ldquo;varies by model, engine
          and kernel maturity&rdquo;. A dashed vertical line at 1.0× labelled &ldquo;H100&rdquo;. Note: &ldquo;illustrative range, not a benchmark&rdquo;. The reader should
          notice that the software gap can eat most of the hardware lead.</>}
      />
      <Callout kind="warn" title="Read benchmarks carefully">
        Compare the same model, precision, batch size, sequence lengths and software versions. A benchmark from three months ago may already be out of
        date on either side, and vendor-run results are tuned harder than what you will see on day one.
      </Callout>
      <Quiz
        q={<>Your team serves a 70B model in BF16 to many users with long contexts. Which property of the MI300X helps you most?</>}
        choices={[<>Its higher peak BF16 FLOP/s</>, <>Its 192 GB of HBM, which fits the model on one GPU with room for a large KV cache</>, <>Its 64-wide wavefronts</>]}
        answer={1}
        explain={<>Long contexts and many users are a KV-cache problem. Fitting the weights on one GPU avoids tensor-parallel communication and leaves tens of GB for
          KV cache, so you can batch more users per GPU. Peak FLOP/s matters little for decode, and wavefront width is a porting detail, not a benefit.</>}
      />

      <h2>What the picture leaves out</h2>
      <p>
        We compared single GPUs. At scale, the network matters as much: NVIDIA&apos;s NVL72 rack links 72 GPUs in one NVLink domain, and AMD&apos;s answer is the
        72-GPU Helios rack built around the MI400 series and open standards such as UALink and Ultra Ethernet, which you will meet in the <em>Systems at scale</em> part.
        We also skipped the MI300A (the CPU-GPU chip) and AMD&apos;s client NPUs. Finally, &ldquo;CUDA compatibility&rdquo; is a moving target: every new CUDA
        feature (like the TMA and warp specialization from <em>HBM and async copy</em> and <em>Warp specialization</em>) needs its own AMD equivalent, and the fastest kernels use them.
      </p>

      <Recap items={[
        <>AMD Instinct GPUs (MI300X, MI325X, MI355X, MI400 series) match NVIDIA&apos;s compute generation for generation and offer more HBM per GPU: 192, 256, 288 and 432 GB.</>,
        <>The MI300X is built from chiplets: 8 compute dies (304 CUs) on 4 I/O dies with a 256 MB Infinity Cache and 8 HBM3 stacks.</>,
        <>CUDA ideas map one to one (CU, LDS, Matrix Cores, RCCL), and HIP is nearly a rename of CUDA, but wavefronts are 64 wide and the LDS is smaller.</>,
        <>Porting effort hides in code that assumes 32-wide warps, NVIDIA-sized shared memory, or Tensor Core instructions.</>,
        <>Higher in the stack (PyTorch, Triton, vLLM, SGLang) the same code runs on both; the extra memory pays off as fewer GPUs and more KV cache per model.</>,
      ]} />
      <p>
        Next, <em>TPUs, Inferentia, Trainium and Gaudi</em> leaves GPUs behind for the custom chips that cloud companies build for themselves.
      </p>
    </>
  );
}
