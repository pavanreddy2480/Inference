"use client";
import { useState } from "react";
import {
  Callout, Code, Figure, Slider, Stats, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* Widget: peak speed versus the long tail of operators (Amdahl's law). */
function LongTail() {
  const [peak, setPeak] = useState(1.3);
  const [tail, setTail] = useState(15);
  const [slow, setSlow] = useState(3);
  const f = tail / 100;
  const tNew = (1 - f) / peak + f * slow;
  const speedup = 1 / tNew;
  const breakEven = (1 - (1 - f) / peak) / f; // slowdown on the tail that cancels the peak gain
  return (
    <div>
      <div className="space-y-2">
        <Slider label="New chip's speed on well-supported ops (GEMM, attention)" value={peak} min={1} max={3} step={0.1} onChange={setPeak} format={(v) => `${v.toFixed(1)}×`} />
        <Slider label="Share of today's step time in long-tail ops" value={tail} min={0} max={40} onChange={setTail} format={(v) => `${v}%`} />
        <Slider label="Slowdown of the long tail on the new chip" value={slow} min={1} max={10} step={0.5} onChange={setSlow} format={(v) => `${v.toFixed(1)}×`} />
      </div>
      <Stats items={[
        ["Time on well-supported ops", `${(((1 - f) / peak) * 100).toFixed(0)}% of old step`],
        ["Time on long-tail ops", `${(f * slow * 100).toFixed(0)}% of old step`],
        ["Net speed vs old chip", `${speedup.toFixed(2)}×`],
        ["Tail slowdown that cancels the gain", f > 0 ? `${breakEven.toFixed(1)}×` : "none"],
      ]} />
      <p className={`mt-2 font-sans text-sm ${speedup < 1 ? "text-clay" : "text-muted"}`}>
        {speedup < 1 ? "The faster chip is slower in practice: the long tail ate the hardware advantage." : "The new chip wins, but by less than its peak suggests."}
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Put two datasheets side by side. An AMD Instinct MI300X offers about 1307 TFLOP/s of dense BF16, 192 GB of HBM and 5.3 TB/s of bandwidth. An NVIDIA H100 SXM offers about 989 TFLOP/s, 80 GB and 3.35 TB/s.
        On paper the MI300X wins every row, by 30% to 140%. Yet through 2023 and 2024 the H100 was the chip nearly everyone queued for, and independent tests of out-of-the-box training on the two chips found the
        MI300X well short of what its datasheet promised. The reason was not the silicon. It was the <strong>software</strong>.
      </p>
      <p>
        This chapter explains what that software is, layer by layer, and why it often matters more than the chip. You will follow one call of <code>torch.matmul</code> down through the stack on three
        different chips, compute how a few unoptimised operators can erase a hardware advantage, see where <strong>lock-in</strong> (the cost of leaving a platform) really comes from, and meet the tools built to reduce it:
        HIP, Triton, XLA and its friends, and serving engines with many backends.
      </p>

      <h2>The stack between your model and the chip</h2>
      <p>
        When you write <code>y = model(x)</code> in PyTorch, your code never touches the hardware. It passes through several layers of software, each written and maintained by someone, each needing a version for every chip.
        From the top:
      </p>
      <DataTable
        head={["Layer", "Job", "NVIDIA", "AMD", "Google TPU"]}
        rows={[
          ["Framework", "Where you write the model", "PyTorch, JAX", "PyTorch, JAX", "JAX, PyTorch/XLA"],
          ["Graph compiler", "Capture the model as a graph, fuse operators, generate kernels", "torch.compile (Inductor), XLA, TensorRT", "torch.compile (Inductor), XLA", "XLA (mandatory)"],
          ["Kernel languages", "Write custom fast kernels", "CUDA C++, Triton, CUTLASS", "HIP C++, Triton, Composable Kernel", "Pallas"],
          ["Libraries", "Hand-tuned GEMM, attention, convolutions, collectives", "cuBLAS, cuDNN, NCCL", "hipBLASLt, rocBLAS, MIOpen, RCCL", "inside XLA and libtpu"],
          ["Runtime and driver", "Allocate memory, launch kernels, move data", "CUDA runtime and driver", "ROCm (HIP runtime), amdgpu driver", "libtpu via the PJRT interface"],
          ["Tools", "Profile and debug", "Nsight Systems, Nsight Compute", "rocprof, Omniperf", "TensorBoard / XProf profiler"],
        ]}
      />
      <p>
        Notice how many boxes there are. A new chip is not usable for inference when its first wafer comes back. It is usable when <em>every</em> row of this table has a fast, correct, well-documented entry for it.
        NVIDIA has been filling its column since CUDA&rsquo;s first release in 2007 and cuDNN in 2014. AMD&rsquo;s ROCm started in 2016. That gap of nearly a decade is the subject of this chapter.
      </p>
      <ImageSlot
        id="software-stack-layers"
        title="The inference software stack, three chips side by side"
        brief={<>Three vertical stacks of horizontal bars, one per platform (NVIDIA, AMD, Google TPU). From the top: Framework, Graph compiler, Kernel languages, Libraries, Runtime/driver, Silicon.
          Fill each bar with the names from the table (for example CUDA / cuBLAS / NCCL on the NVIDIA stack). Make the top bar (PyTorch / JAX) one wide bar spanning all three stacks to show it is shared.
          Shade the NVIDIA column's bars as thicker or denser to suggest maturity. The reader should notice that only the top is shared; everything below must be rebuilt for each chip.</>}
      />

      <h2>Follow one matmul down the stack</h2>
      <p>Take one line from an attention layer and follow it on three chips:</p>
      <Code title="the line we will follow">{`
scores = torch.matmul(q, k.transpose(-1, -2))   # bf16, shape [batch, heads, seq, seq]
`}</Code>
      <h3>On an NVIDIA H100</h3>
      <ol>
        <li>PyTorch&rsquo;s <Term tip="The part of PyTorch that looks at a call's device and data type and picks which implementation to run.">dispatcher</Term> sees two BF16 tensors on a CUDA device and routes the call to the <code>aten::matmul</code> implementation for CUDA.</li>
        <li>That calls a batched GEMM in <strong>cuBLAS</strong> (or cuBLASLt), which picks one of many pre-tuned kernels for this shape, written by NVIDIA engineers to use the tensor cores and TMA you met in <em>Tensor cores and mixed precision</em> and <em>HBM controllers and async copy</em>.</li>
        <li>The CUDA runtime queues the kernel launch on a stream; the driver sends it to the GPU.</li>
      </ol>
      <p>In practice, an inference engine would not even run this line alone: it would call a fused FlashAttention kernel that does the matmul, softmax and second matmul in one pass (recall <em>FlashAttention</em>).</p>
      <h3>On an AMD MI300X</h3>
      <p>
        The same Python line, unchanged. PyTorch&rsquo;s ROCm build reuses the <code>cuda</code> device name, so your code does not change. Underneath, the call goes to <strong>hipBLASLt</strong> or <strong>rocBLAS</strong>,
        AMD&rsquo;s GEMM libraries, whose kernels target the MI300X&rsquo;s matrix cores. The HIP runtime launches them. If the library has a well-tuned kernel for this shape, you get close to peak; if not, you get a
        generic one that may be much slower. (The details of the hardware are in <em>AMD Instinct and ROCm</em>.)
      </p>
      <h3>On a Google TPU</h3>
      <p>
        TPUs do not run operators one at a time. In JAX, the whole function is traced into a graph, converted to <strong>StableHLO</strong> (a portable description of tensor operations), and compiled by
        <strong> XLA</strong> into a single TPU program in which this matmul is fused with its neighbours and tiled for the MXU systolic arrays (recall <em>TPU architecture</em>). The program is loaded and run through
        <Term tip="A standard plug-in interface between frameworks (JAX, PyTorch/XLA, TensorFlow) and hardware runtimes. A vendor writes one PJRT plug-in and every framework that speaks PJRT can use its chip."> PJRT</Term>.
      </p>
      <Code title="JAX: the same code runs on TPU, GPU or CPU">{`
import jax, jax.numpy as jnp

@jax.jit                                # trace once, compile with XLA for this device
def scores(q, k):
    return jnp.einsum("bhqd,bhkd->bhqk", q, k)

print(jax.devices())                    # [TpuDevice(id=0, ...), ...] on a TPU host
print(scores.lower(q, k).as_text()[:300])   # the StableHLO handed to XLA
`}</Code>
      <p>
        The lesson of the three paths: the line of Python is portable; what it turns into is not. Each platform needs its own library kernels or its own compiler backend, and the speed you get depends on how good those are <em>for your exact shapes</em>.
      </p>
      <ImageSlot
        id="one-matmul-three-paths"
        title="One line of Python, three paths to silicon"
        brief={<>At the top, a code box with <code>torch.matmul(q, k.T)</code>. Three arrows fan out downward. Left path: &ldquo;dispatcher → aten::matmul (CUDA) → cuBLASLt kernel → CUDA driver → H100 tensor cores&rdquo;.
          Middle: &ldquo;dispatcher → aten::matmul (ROCm) → hipBLASLt kernel → HIP runtime → MI300X matrix cores&rdquo;. Right: &ldquo;jit trace → StableHLO → XLA (fuse + tile) → PJRT → TPU MXU&rdquo;.
          Mark the one box on each path where speed is decided (the kernel library or the compiler) with a highlight. The reader should notice that the paths split immediately below the Python line.</>}
      />

      <h2>Why software can matter more than silicon: the long tail</h2>
      <p>
        A model is not only big matrix multiplies. A decode step of a modern LLM also runs normalisation, rotary position embeddings, activation functions, KV cache writes, sampling, MoE routing, quantisation and de-quantisation,
        and whatever new operator last month&rsquo;s paper introduced. PyTorch itself has over 2000 operators. Each one needs a fast implementation on each chip, ideally fused with its neighbours.
      </p>
      <p>
        The big operators (GEMM, attention) get attention from every vendor because they dominate benchmarks. The <strong>long tail</strong> of smaller operators is where young stacks fall behind: an operator may be missing
        (so it falls back to the CPU or to a slow generic path), unfused (so it makes extra trips to HBM), or simply untuned for your shapes.
      </p>
      <h3>A worked example</h3>
      <p>
        Suppose on your current GPU, 85% of a decode step&rsquo;s time is in well-supported operators and 15% is in the long tail. A new chip runs the well-supported part 1.3 times faster, but its long-tail operators are
        three times slower, because they are unfused or generic. The new step time, as a fraction of the old one, follows Amdahl&rsquo;s law (recall <em>Doing many things at once</em>):
      </p>
      <Tex block>{"t_{\\text{new}} = \\frac{0.85}{1.3} + 0.15 \\times 3 = 0.654 + 0.45 = 1.10"}</Tex>
      <p>
        The step is <strong>10% slower</strong> on the chip with 30% more FLOPs. The 15% of time you were not thinking about became 41% of the new step. Now drag the numbers yourself.
      </p>
      <Figure caption="Set the new chip's advantage on big operators, then raise the long-tail slowdown. Notice how small a slowdown on a 15% slice cancels a 1.3× hardware advantage (about 2.3×), and that fixing the tail is a software job, not a hardware one.">
        <LongTail />
      </Figure>
      <p>
        This is why, in the AMD versus NVIDIA story, so much effort has gone into software since 2023: tuning GEMM libraries for the shapes LLMs use, porting FlashAttention and fused MoE kernels, and making engines such as vLLM and SGLang
        run well on ROCm. Each of those fixes shrinks the long-tail slowdown in the calculator above, and the hardware advantage reappears.
      </p>
      <Callout kind="idea" title="The big idea">
        Peak FLOP/s and bandwidth set a ceiling. The software stack decides how close you get to it, and for any operator without a tuned, fused kernel, you may be nowhere near. A chip&rsquo;s real speed is a property of its stack for <em>your</em> model.
      </Callout>

      <h2>Where lock-in really comes from</h2>
      <p>
        &ldquo;CUDA lock-in&rdquo; is often described as if it were one thing. It is several, and they have different cures. Moving away from a platform means paying for all of these at once:
      </p>
      <DataTable
        head={["Source of lock-in", "What it looks like", "How hard to escape"]}
        rows={[
          ["Code", "Custom kernels written in CUDA C++ (FlashAttention, fused MoE, quantised GEMMs), often with inline PTX", "Medium: translate or rewrite, then re-tune"],
          ["Libraries", "cuBLAS, cuDNN, NCCL, CUTLASS: years of per-shape tuning that you call without seeing", "Hard: the other vendor must match them"],
          ["First-to-run", "New models and techniques usually ship with CUDA kernels first; other platforms follow weeks or months later", "Hard: depends on where researchers work"],
          ["Tools and know-how", "Profilers, debuggers, forum answers, engineers who know the performance tricks", "Medium: retraining people takes time"],
          ["Systems", "NVLink topologies, interconnect, the serving and cluster software tuned around them", "Hard: it is the whole data centre, not one chip"],
        ]}
      />
      <p>
        These reinforce each other in a loop. Researchers use the platform with the best tools, so new techniques arrive there first, so serious users buy that platform, so the vendor earns more to invest in the tools.
        Economists call this a <strong>network effect</strong>: a platform becomes more valuable the more people use it.
      </p>
      <Analogy title="A keyboard layout">
        <p>
          The QWERTY layout is not the fastest layout anyone has designed, yet nearly every keyboard uses it, because every typist learned it and every typist learned it because every keyboard uses it.
          Switching is not hard for one person in principle; it is the accumulated habit and tooling that makes it costly. Where the analogy breaks: software stacks really do differ in quality, not only in familiarity,
          and a missing fused kernel is a real performance hole, not an unfamiliar key.
        </p>
      </Analogy>
      <ImageSlot
        id="ecosystem-flywheel"
        title="The ecosystem flywheel"
        brief={<>A circle of four boxes connected by clockwise arrows: &ldquo;more developers and researchers&rdquo; → &ldquo;new models and kernels ship here first&rdquo; → &ldquo;more customers buy this platform&rdquo; →
          &ldquo;vendor invests more in libraries and tools&rdquo; → back to the first. In the centre: &ldquo;network effect&rdquo;. Outside the circle, three small &ldquo;brake&rdquo; arrows pushing against it,
          labelled &ldquo;portable compilers (Triton, XLA)&rdquo;, &ldquo;multi-backend engines (vLLM, SGLang)&rdquo;, &ldquo;framework-level code (PyTorch, JAX)&rdquo;.
          The reader should notice that lock-in is a loop, and that the escape hatches work by making the top of the stack portable.</>}
      />

      <h2>Escape hatches</h2>
      <p>
        Each source of lock-in has a counter, and the industry has built them at every layer of the stack. The general idea is always the same: write your code at a higher layer that has more than one backend, so the chip becomes a choice below that layer.
      </p>
      <h3>Translate: HIP and hipify</h3>
      <p>
        AMD&rsquo;s HIP is a C++ kernel language deliberately close to CUDA. Most CUDA API calls have a HIP twin with a different prefix, and the <code>hipify</code> tools rewrite CUDA source automatically.
        That handles the <em>code</em> row of the lock-in table, though not the tuning: a kernel tuned for NVIDIA&rsquo;s 32-thread warps and shared-memory sizes will run on AMD&rsquo;s 64-wide wavefronts, but rarely at its best.
      </p>
      <Code title="CUDA and HIP, side by side">{`
// CUDA                                         // HIP (after hipify)
cudaMalloc(&d_x, n * sizeof(float));            hipMalloc(&d_x, n * sizeof(float));
cudaMemcpy(d_x, x, bytes, cudaMemcpyHostToDevice); hipMemcpy(d_x, x, bytes, hipMemcpyHostToDevice);
scale<<<blocks, 256>>>(d_x, 2.0f, n);           scale<<<blocks, 256>>>(d_x, 2.0f, n);  // same kernel syntax
cudaDeviceSynchronize();                        hipDeviceSynchronize();
`}</Code>
      <p>
        A more radical approach is to run CUDA <em>binaries</em> unchanged on another vendor&rsquo;s GPU through a translation layer. The open-source ZLUDA project did this for AMD GPUs, with AMD funding for a while, before that funding ended in 2024.
        Such layers are impressive but fragile: every new CUDA feature must be chased.
      </p>
      <h3>Write kernels once: Triton</h3>
      <p>
        Triton, a Python-based kernel language that started at OpenAI (you will read a full Triton GEMM in <em>Loop nests and tiling</em>), lets you write a kernel at the level of tiles (load a block, <code>tl.dot</code>, store a block) and leaves the per-chip details, such as tensor-core instructions,
        shared-memory layout and warp scheduling, to the compiler. It has backends for NVIDIA and AMD GPUs, with others in progress. Crucially, <code>torch.compile</code>&rsquo;s default backend, Inductor, <em>generates</em> Triton for the
        fused operators it creates. That attacks the long-tail problem directly: the small unfused operators that had no tuned kernel get one, automatically, on every chip with a Triton backend.
      </p>
      <Code title="torch.compile: fusion and Triton generation, on NVIDIA or AMD">{`
import torch

def mlp(x, w1, w3, w2):                    # a Llama-style SwiGLU MLP
    return (torch.nn.functional.silu(x @ w1) * (x @ w3)) @ w2

fast_mlp = torch.compile(mlp)              # Inductor: GEMMs -> vendor library,
y = fast_mlp(x, w1, w3, w2)                # silu * mul -> one generated Triton kernel
# TORCH_LOGS=output_code python run.py     # prints the generated Triton source
`}</Code>
      <p>
        PyTorch 2 also reduced the operator problem itself: its PrimTorch work decomposes the 2000+ operators into a closed set of about 250 primitive operators. A new backend that implements those primitives (or compiles them)
        can run the rest, which shortens the long tail a vendor must cover by hand.
      </p>
      <h3>Compile from a portable graph: XLA, StableHLO, PJRT and MLIR</h3>
      <p>
        The compiler route goes further: describe the model as a graph in a vendor-neutral format and let each vendor provide a compiler backend. Google&rsquo;s XLA compiles JAX and PyTorch/XLA programs; since 2023 it has been developed
        in the open as <strong>OpenXLA</strong>, with partners across the industry. Its input format, <strong>StableHLO</strong>, is meant to stay stable between versions, and <strong>PJRT</strong> is the plug-in interface a vendor implements to make
        its chip available to every framework at once. Many of these compilers are built with <strong>MLIR</strong>, a toolkit for building compilers from reusable layers of intermediate representations, which the <em>ML compilers</em> lesson covers.
      </p>
      <p>
        This is also how cloud chips reach users. AWS&rsquo;s Inferentia and Trainium are programmed through the <strong>Neuron SDK</strong>: a compiler that takes PyTorch or JAX graphs, plus a kernel interface (NKI) for hand-written kernels.
        Intel Gaudi has its own PyTorch integration and graph compiler. Google TPUs are reached through XLA, with Pallas for custom kernels. Each of these is an entire column of the stack table, written by the chip vendor (see <em>TPUs, Inferentia, Trainium and Gaudi</em>).
      </p>
      <h3>Serve through an engine with many backends</h3>
      <p>
        For inference specifically, the most practical escape hatch is often the serving engine. vLLM, for example, runs on NVIDIA and AMD GPUs, Google TPUs, Intel Gaudi, AWS Neuron and CPUs, with hardware vendors contributing and maintaining their backends.
        If your service is written against the engine&rsquo;s OpenAI-compatible API, moving chips can be closer to a configuration change than a rewrite, provided the backend supports the features you depend on (quantisation formats, speculative decoding, LoRA, long context).
      </p>
      <ImageSlot
        id="escape-hatches-by-layer"
        title="Escape hatches, layer by layer"
        brief={<>Reuse the stack from the first picture as a narrow column on the left (framework, graph compiler, kernel language, libraries, runtime). To the right of each layer, a labelled &ldquo;hatch&rdquo;:
          serving engine → &ldquo;vLLM / SGLang backends&rdquo;; framework/compiler → &ldquo;torch.compile, XLA + StableHLO + PJRT&rdquo;; kernel language → &ldquo;Triton (NVIDIA, AMD)&rdquo;; CUDA source → &ldquo;HIP + hipify&rdquo;;
          CUDA binaries → &ldquo;translation layers (ZLUDA)&rdquo;. Add a vertical arrow on the far right: &ldquo;higher = more portable, less control; lower = more control, more per-chip work&rdquo;.
          The reader should notice the trade-off between portability and control.</>}
      />
      <Picture>
        <p>
          Picture the stack as a tree upside down. Your model sits at a single point at the top; below it, branches split off for each chip. <strong>Lock-in is the height at which your code commits to one branch.</strong>
          Code written in CUDA C++ commits near the bottom; code written in PyTorch, compiled through Triton or XLA, or served through a multi-backend engine commits near the top, leaving the branches below to the vendors.
        </p>
      </Picture>

      <h2>How to judge a platform&rsquo;s software</h2>
      <p>
        When someone shows you a new accelerator with a dazzling datasheet, the questions that predict whether it will be fast for <em>your</em> inference workload are mostly about software:
      </p>
      <DataTable
        head={["Question", "Why it matters"]}
        rows={[
          ["Does my serving engine support it, with the features I use?", "Quantisation formats, paged KV cache, speculative decoding and LoRA must all work, not only a plain forward pass"],
          ["How fast do new models run on it?", "If a new architecture takes months to be supported, you cannot ship it on day one"],
          ["Are attention and MoE kernels fused and tuned?", "These dominate LLM time; generic versions can be several times slower"],
          ["What happens with an operator it does not support?", "A CPU fallback or a graph break can wreck latency"],
          ["Can I profile it?", "Without good tools you cannot find the long-tail problems at all"],
          ["What is the measured throughput on my model at my SLO?", "The only number that settles the question; datasheet peaks do not"],
        ]}
      />
      <Callout kind="warn" title="Benchmarks age quickly">
        Software stacks move fast. A comparison from a year ago may be wrong today in either direction, because a library release or a new fused kernel can change results by tens of percent.
        Prefer recent measurements on your own model, engine version and batch sizes, and recall from <em>Benchmarking and MLPerf</em> how much the setup matters.
      </Callout>

      <Quiz
        q="A new chip has 50% more peak FLOP/s than your current GPU, but 20% of your step time is in operators that run 4× slower on it. Roughly what is the net effect?"
        choices={["About 1.5× faster", "About 1.2× faster", "About 1.3× slower", "About the same"]}
        answer={2}
        explain={<>New time = 0.8 / 1.5 + 0.2 × 4 = 0.53 + 0.80 = 1.33 of the old step, so about 1.3× slower. The long tail, a fifth of the old time, became 60% of the new time.</>}
      />
      <Quiz
        q="Your team wants to keep the option of moving to another vendor's accelerator later. Which choice keeps that option most open?"
        choices={["Write all custom kernels in CUDA C++ with inline PTX for speed", "Write the model in PyTorch, use torch.compile and Triton for custom kernels, and serve through a multi-backend engine", "Use only the vendor's proprietary inference runtime", "Buy the chip with the highest peak FLOP/s"]}
        answer={1}
        explain="Lock-in is the height at which your code commits to one chip. PyTorch, Triton-based compilation and a multi-backend engine all commit high in the stack, leaving the per-chip work to backends that vendors maintain. CUDA C++ with PTX commits at the very bottom."
      />

      <Recap items={[
        <>Between your model and the chip sit many layers (framework, graph compiler, kernel languages, libraries, runtime, tools), and each needs a fast version for every chip.</>,
        <>The same Python line turns into very different code per platform; speed is decided by the library kernels or compiler backend for your exact shapes.</>,
        <>The long tail of small operators can erase a hardware advantage: by Amdahl&rsquo;s law, 15% of time running 3× slower cancels a 1.3× faster chip.</>,
        <>Lock-in comes from code, libraries, being first to run new models, know-how and systems, reinforced by a network effect.</>,
        <>Escape hatches commit your code higher in the stack: HIP for source, Triton and torch.compile for kernels, XLA/StableHLO/PJRT and MLIR for compilers, and multi-backend serving engines.</>,
      ]} />
      <p>Next: the <em>Mapping, tiling and design-space exploration</em> lesson opens with <em>Loop nests and tiling</em>, which looks inside the kernels these stacks generate and asks how a layer should be scheduled on a chip.</p>
    </>
  );
}
