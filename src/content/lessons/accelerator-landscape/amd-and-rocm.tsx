"use client";
import {
  useState } from "react";
import {
  Analogy, Callout, Choice, Code, DataTable, Figure, Picture, Quiz, Recap, Slider, Stats, Tex, Term, Svg, Box, Label, palette,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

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

/* ----------------------------------------------------------------------------
 * Figures: MI300X package, ROCm vs CUDA stack, paper vs delivered advantage.
 * ------------------------------------------------------------------------- */
function HbmStack({ x, y, w, h, label, dim = false }: { x: number; y: number; w: number; h: number; label?: string; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.3 : 1}>
      {[0, 1, 2, 3].map((d) => (
        <rect key={d} x={x} y={+(y + (d * h) / 4).toFixed(1)} width={w} height={+(h / 4 - 1).toFixed(1)} rx={2}
          fill={palette.blue} fillOpacity={0.15 + d * 0.08} stroke={palette.blue} strokeWidth={0.8} />
      ))}
      {label && <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{label}</text>}
    </g>
  );
}

function Chiplets() {
  const iods = [[22, 74], [253, 74], [22, 168], [253, 168]];
  const hbmX = [22, 139, 256, 373];
  return (
    <Svg w={680} h={340} label="MI300X package: four I/O dies in a 2 by 2 grid, two compute dies on each, eight HBM stacks around the edge; an H100 inset with one die and five active HBM stacks">
      <rect x={10} y={10} width={470} height={300} rx={12} fill={palette.sunken} fillOpacity={0.5} stroke={palette.line} />
      {hbmX.map((x) => <HbmStack key={"t" + x} x={x} y={20} w={95} h={42} label="HBM3 · 24 GB" />)}
      {hbmX.map((x) => <HbmStack key={"b" + x} x={x} y={256} w={95} h={42} label="HBM3 · 24 GB" />)}
      {/* Infinity Fabric links between I/O dies */}
      <rect x={232} y={100} width={26} height={22} fill={palette.plum} fillOpacity={0.55} />
      <rect x={232} y={194} width={26} height={22} fill={palette.plum} fillOpacity={0.55} />
      <rect x={110} y={145} width={36} height={28} fill={palette.plum} fillOpacity={0.55} />
      <rect x={345} y={145} width={36} height={28} fill={palette.plum} fillOpacity={0.55} />
      {iods.map(([x, y], i) => (
        <g key={i}>
          <rect x={x} y={y} width={215} height={76} rx={8} fill={palette.plum} fillOpacity={0.16} stroke={palette.plum} strokeWidth={1.5} />
          {[0, 1].map((k) => (
            <g key={k}>
              <rect x={x + 6 + k * 105} y={y + 6} width={98} height={46} rx={6} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} strokeWidth={1.3} />
              <text x={x + 55 + k * 105} y={y + 25} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>XCD</text>
              <text x={x + 55 + k * 105} y={y + 41} textAnchor="middle" fontSize={11} fill={palette.muted}>38 CUs · 4 MB L2</text>
            </g>
          ))}
          <text x={x + 107} y={y + 68} textAnchor="middle" fontSize={11} fill={palette.plum} fontWeight={600}>I/O die</text>
        </g>
      ))}
      <rect x={150} y={150} width={190} height={18} rx={9} fill={palette.card} stroke={palette.plum} />
      <Label x={245} y={163} size={11} tone="ink" bold>256 MB Infinity Cache (shared)</Label>
      <rect x={22} y={319} width={16} height={10} fill={palette.plum} fillOpacity={0.55} />
      <Label x={44} y={328} anchor="start" size={11}>Infinity Fabric links between dies</Label>
      <Label x={470} y={328} anchor="end" size={12} tone="ink" bold>MI300X: 304 CUs · 192 GB · 5.3 TB/s</Label>

      {/* H100 inset */}
      <rect x={496} y={70} width={176} height={210} rx={12} fill="none" stroke={palette.line} strokeDasharray="5 4" />
      <Label x={584} y={92} size={12} tone="ink" bold>H100, for contrast</Label>
      {[0, 1, 2].map((r) => <HbmStack key={"l" + r} x={504} y={110 + r * 40} w={34} h={34} />)}
      {[0, 1, 2].map((r) => <HbmStack key={"r" + r} x={630} y={110 + r * 40} w={34} h={34} dim={r === 2} />)}
      <Box x={546} y={110} w={76} h={114} label="one die" sub="132 SMs" tone="clay" fill size={12} />
      <Label x={584} y={250} size={11}>5 active HBM3 stacks</Label>
      <Label x={584} y={266} size={11}>80 GB · 3.35 TB/s</Label>
    </Svg>
  );
}

const STACK_ROWS: { cat: string; nv: string; amd?: string; shared?: boolean; hw?: boolean }[] = [
  { cat: "Serving engine", nv: "vLLM, SGLang, TensorRT-LLM", amd: "vLLM, SGLang" },
  { cat: "Framework", nv: "PyTorch, JAX · same code runs on both", shared: true },
  { cat: "Kernel language", nv: "Triton · same code runs on both", shared: true },
  { cat: "", nv: "CUDA C++, CUTLASS", amd: "HIP C++, Composable Kernel" },
  { cat: "Libraries", nv: "cuBLAS, cuDNN, NCCL", amd: "hipBLASLt, rocBLAS, MIOpen, RCCL, AITER" },
  { cat: "Compiler + runtime", nv: "nvcc, CUDA runtime", amd: "hipcc (Clang/LLVM), HIP runtime" },
  { cat: "Driver", nv: "NVIDIA driver", amd: "amdgpu driver" },
  { cat: "Hardware", nv: "H100 / B200", amd: "MI300X / MI355X", hw: true },
];

function StackCompare() {
  const top = 40, rh = 34, gap = 7, lx = 128, cw = 258, gx = 8;
  return (
    <Svg w={660} h={top + STACK_ROWS.length * (rh + gap) + 10} label="The NVIDIA and AMD software stacks side by side; the framework and Triton rows are shared">
      <Label x={lx + cw / 2} y={26} size={13} tone="ink" bold>NVIDIA (CUDA)</Label>
      <Label x={lx + cw + gx + cw / 2} y={26} size={13} tone="ink" bold>AMD (ROCm)</Label>
      {STACK_ROWS.map((r, i) => {
        const y = top + i * (rh + gap);
        const tone = r.shared ? "sage" : r.hw ? "clay" : "line";
        return (
          <g key={i}>
            {r.cat && <Label x={lx - 10} y={r.cat === "Kernel language" ? y + rh + gap / 2 + 4 : y + rh / 2 + 4} anchor="end" size={11}>{r.cat}</Label>}
            {r.shared
              ? <Box x={lx} y={y} w={cw * 2 + gx} h={rh} label={r.nv} tone="sage" fill size={12} />
              : <>
                  <Box x={lx} y={y} w={cw} h={rh} label={r.nv} tone={tone} fill={r.hw} size={12} />
                  <Box x={lx + cw + gx} y={y} w={cw} h={rh} label={r.amd} tone={tone} fill={r.hw} size={12} />
                </>}
          </g>
        );
      })}
    </Svg>
  );
}

function PaperVsDelivered() {
  const x0 = 200, s = 170; // px per 1×
  const X = (v: number) => +(x0 + v * s).toFixed(1);
  const paper: [string, number][] = [["Memory capacity", 2.4], ["Bandwidth", 1.6], ["BF16 compute", 1.3]];
  return (
    <Svg w={660} h={290} label="Bars of the MI300X's paper advantage over the H100, and a fuzzy range for the delivered advantage">
      <defs>
        <linearGradient id="amd-delivered-fade" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="var(--ochre)" stopOpacity={0.15} />
          <stop offset="0.35" stopColor="var(--ochre)" stopOpacity={0.6} />
          <stop offset="0.75" stopColor="var(--ochre)" stopOpacity={0.6} />
          <stop offset="1" stopColor="var(--ochre)" stopOpacity={0.05} />
        </linearGradient>
      </defs>
      <Label x={20} y={24} anchor="start" size={13} tone="ink" bold>MI300X relative to H100</Label>
      {[0, 0.5, 1, 1.5, 2, 2.5].map((v) => (
        <g key={v}>
          <line x1={X(v)} x2={X(v)} y1={40} y2={236} stroke={palette.line} strokeOpacity={0.4} />
          <Label x={X(v)} y={252} size={11}>{v}×</Label>
        </g>
      ))}
      <Label x={20} y={54} anchor="start" size={12} tone="ink" bold>On paper</Label>
      {paper.map(([n, v], i) => (
        <g key={n}>
          <Label x={x0 - 10} y={82 + i * 32} anchor="end" size={12}>{n}</Label>
          <rect x={x0} y={66 + i * 32} width={+(v * s).toFixed(1)} height={22} rx={4} fill={palette.clay} fillOpacity={0.55} />
          <Label x={X(v) + 8} y={82 + i * 32} anchor="start" size={12} tone="ink" bold>{v}×</Label>
        </g>
      ))}
      <Label x={20} y={180} anchor="start" size={12} tone="ink" bold>Delivered (depends on software)</Label>
      <Label x={x0 - 10} y={208} anchor="end" size={12}>Real workloads</Label>
      <rect x={x0} y={192} width={+(0.8 * s).toFixed(1)} height={22} rx={4} fill={palette.ochre} fillOpacity={0.15} />
      <rect x={X(0.7)} y={192} width={+(0.8 * s).toFixed(1)} height={22} rx={4} fill="url(#amd-delivered-fade)" />
      <line x1={X(0.8)} x2={X(0.8)} y1={188} y2={218} stroke={palette.ochre} strokeDasharray="2 3" />
      <line x1={X(1.4)} x2={X(1.4)} y1={188} y2={218} stroke={palette.ochre} strokeDasharray="2 3" />
      <Label x={X(1.4) + 8} y={208} anchor="start" size={11}>≈ 0.8–1.4×: varies by model, engine</Label>
      <Label x={X(1.4) + 8} y={224} anchor="start" size={11}>and kernel maturity</Label>
      <line x1={X(1)} x2={X(1)} y1={40} y2={236} stroke={palette.ink} strokeDasharray="5 4" strokeWidth={1.3} />
      <Label x={X(1)} y={36} size={11} tone="ink" bold>H100 = 1.0×</Label>
      <Label x={640} y={278} anchor="end" size={11}>Illustrative range, not a benchmark.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The chips in the last lesson were built on new ideas. Most people, though, choose from chips they can rent or buy today, and the first one to look at
        is a GPU, only not from NVIDIA. What stays the same, and what changes, when you leave NVIDIA for AMD?
      </p>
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
        <li><strong>8 XCDs</strong> (accelerator complex dies), each with 40 compute units (CUs, AMD&apos;s name for what NVIDIA calls an SM) of which 38 are enabled, so <strong>304 CUs</strong> in total. Each XCD has its own 4 MB L2 cache.</li>
        <li>The XCDs sit on top of <strong>4 IODs</strong> (I/O dies) that hold the memory controllers, the links between dies and a 256 MB <strong>Infinity Cache</strong>, a last-level cache shared by everything.</li>
        <li><strong>8 stacks of HBM3</strong> around the edge, 24 GB each, for 192 GB and 5.3 TB/s.</li>
      </ul>
      <Figure title="One AMD GPU is many small dies sharing one memory" caption={<>Notice that one MI300X is really eight GPUs&apos; worth of compute dies (clay) sitting on a shared memory system: four I/O dies with one Infinity Cache, ringed by eight HBM stacks. The H100 is one big die.</>}>
        <Chiplets />
      </Figure>
      <p>
        The flat plan hides the best part: the chip is built upwards as well. Lift the top layer and you can see how it goes together:
      </p>
      <Picture3D scene="mi300x" title="A GPU built in layers" caption="Drag the slider to close the package and open it again. The package pulled apart, simplified. The orange dies normally sit flat on the blue ones. Notice that the compute is on top and the links to memory are underneath." />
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
        head={["Idea (and the chapter)", "NVIDIA / CUDA", "AMD / ROCm"]}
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

      <h2>HIP: almost CUDA, with new names</h2>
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
        <code> warpSize / 2</code> (HIP exposes <code>warpSize</code>, which is 64 on Instinct) and to use 64-bit masks (one bit per thread) wherever the code asks which threads agree:
      </p>
      <Code title="Portable version">{`float wave_sum(float v) {
    for (int offset = warpSize / 2; offset > 0; offset /= 2)
        v += __shfl_xor(v, offset);   // 6 steps on a 64-wide wavefront
    return v;
}`}</Code>
      <p>
        The same kind of assumption hides in tile sizes chosen for 32-wide warps, in shared-memory budgets sized for 228 KB instead of 64 KB, and above all
        in inline PTX (NVIDIA&apos;s own assembly language) and Tensor Core <code>mma</code> instructions, which have no direct translation: they must be rewritten with AMD&apos;s MFMA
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
      <Figure title="AMD and NVIDIA software split below PyTorch" caption={<>Notice that the two stacks share their upper layers (sage: PyTorch, JAX, Triton) and split further down, where every library, compiler and driver exists twice.</>}>
        <StackCompare />
      </Figure>
      <ul>
        <li>
          <strong>Frameworks.</strong> PyTorch has official ROCm builds. Remarkably, they keep the <code>torch.cuda</code> API and the device name
          <code> &quot;cuda&quot;</code>, so most Python model code runs unchanged.
        </li>
        <li>
          <strong>Kernel languages.</strong> Remember Triton, the language for writing GPU kernels in Python, one tile at a time. It compiles to AMD GPUs as well as NVIDIA ones, so a kernel written in it (as in <em>Making a matrix multiply fast</em>{" "}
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
      <Figure title="More memory per GPU means fewer GPUs" caption="Pick a GPU and drag the model size. Notice how the bigger memory lowers the GPU count and leaves room for KV cache (more users per GPU). The decode step assumes ideal tensor parallelism and peak bandwidth; real numbers are lower. KV per token is scaled from Llama 3 70B by parameter count, an approximation.">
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
      <Figure title="Software eats most of the lead on paper" caption={<>Notice that the software gap can eat most of the hardware lead: a 1.3–2.4× paper advantage becomes roughly 0.8–1.4× in practice, depending on the model, engine and kernels (illustrative range).</>}>
        <PaperVsDelivered />
      </Figure>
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
        72-GPU Helios rack built around the MI400 series and open network standards such as UALink and Ultra Ethernet. Part G, on datacenters, covers racks and networks.
        We also skipped the MI300A (the CPU-GPU chip) and AMD&apos;s client NPUs. Finally, &ldquo;CUDA compatibility&rdquo; is a moving target: every new CUDA
        feature (like the TMA and warp specialization from <em>HBM controllers and async copy</em> and <em>Warp specialization</em>) needs its own AMD equivalent, and the fastest kernels use them.
      </p>

      <Recap items={[
        <>AMD Instinct GPUs (MI300X, MI325X, MI355X, MI400 series) match NVIDIA&apos;s compute generation for generation and offer more HBM per GPU: 192, 256, 288 and 432 GB.</>,
        <>The MI300X is built from chiplets: 8 compute dies (304 CUs) on 4 I/O dies with a 256 MB Infinity Cache and 8 HBM3 stacks.</>,
        <>CUDA ideas map one to one (CU, LDS, Matrix Cores, RCCL), and HIP is nearly a rename of CUDA, but wavefronts are 64 wide and the LDS is smaller.</>,
        <>Porting effort hides in code that assumes 32-wide warps, NVIDIA-sized shared memory, or Tensor Core instructions.</>,
        <>Higher in the stack (PyTorch, Triton, vLLM, SGLang) the same code runs on both; the extra memory pays off as fewer GPUs and more KV cache per model.</>,
      ]} />
      <p>
        Next: <em>TPUs, Inferentia, Trainium and Gaudi</em>, the chips that cloud companies build for themselves instead of buying GPUs.
      </p>
    </>
  );
}
