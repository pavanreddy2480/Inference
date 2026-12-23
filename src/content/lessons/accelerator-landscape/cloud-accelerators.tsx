"use client";
import { useState } from "react";
import {
  Analogy, Callout, Choice, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* Per-chip vendor figures, dense peaks:
 * TPU v5e: 197 TFLOP/s BF16, 16 GB HBM2, 819 GB/s (Google Cloud docs).
 * TPU v6e (Trillium): 918 BF16 and FP8, 32 GiB, 1,638 GB/s (docs.cloud.google.com/tpu/docs/tpu7x table).
 * TPU7x (Ironwood): 2,307 BF16, 4,614 FP8, 192 GiB, 7,380 GB/s.
 * Inferentia2: ≈190 TFLOP/s FP16/BF16, 32 GB, ≈0.82 TB/s (inf2.48xlarge: 12 chips, 2.3 PFLOP/s, 9.8 TB/s).
 * Trainium2: 667 BF16, 1,299 FP8, 96 GiB, 2.9 TB/s (AWS Neuron docs).
 * Trainium3: 144 GB HBM3E, 4.9 TB/s, ≈2.5 PFLOP/s MXFP8 (362 PFLOP/s per 144-chip UltraServer, AWS).
 * Gaudi 3: 1,835 TFLOP/s BF16 and FP8 matrix, 128 GB HBM2e, 3.67 TB/s (Intel, Hot Chips 2024).
 * H100 SXM for reference: 989 BF16, 1,979 FP8, 80 GB, 3.35 TB/s. */
const CHIPS = {
  v5e: { name: "TPU v5e", bf16: 197, fp8: 0, mem: 16, bw: 0.819 },
  v6e: { name: "TPU v6e", bf16: 918, fp8: 918, mem: 32, bw: 1.638 },
  tpu7x: { name: "TPU7x Ironwood", bf16: 2307, fp8: 4614, mem: 192, bw: 7.38 },
  inf2: { name: "Inferentia2", bf16: 190, fp8: 0, mem: 32, bw: 0.82 },
  trn2: { name: "Trainium2", bf16: 667, fp8: 1299, mem: 96, bw: 2.9 },
  trn3: { name: "Trainium3", bf16: 0, fp8: 2500, mem: 144, bw: 4.9 },
  gaudi3: { name: "Gaudi 3", bf16: 1835, fp8: 1835, mem: 128, bw: 3.67 },
  h100: { name: "H100 (ref.)", bf16: 989, fp8: 1979, mem: 80, bw: 3.35 },
} as const;
type ChipKey = keyof typeof CHIPS;

function ChipCompare() {
  const [k, setK] = useState<ChipKey>("trn2");
  const [params, setParams] = useState(70);
  const [bytes, setBytes] = useState(1);
  const c = CHIPS[k];
  const peak = bytes <= 1 && c.fp8 ? c.fp8 : c.bf16 || c.fp8;
  const weightsGB = params * bytes;
  const n = Math.max(1, Math.ceil(weightsGB / (c.mem * 0.9)));
  const ridge = (peak * 1e12) / (c.bw * 1e12);
  const ms = weightsGB / n / c.bw; // GB / (TB/s) = ms
  return (
    <div>
      <Choice label="Chip" value={k} onChange={setK} options={(Object.keys(CHIPS) as ChipKey[]).map((x) => ({ value: x, label: CHIPS[x].name }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Model parameters" value={params} min={8} max={671} onChange={setParams} format={(v) => `${v} B`} />
        <Slider label="Bytes per weight" value={bytes} min={1} max={2} step={1} onChange={setBytes} format={(v) => (v === 2 ? "2 (BF16)" : "1 (FP8)")} />
      </div>
      <Stats items={[
        ["Peak used (TFLOP/s)", peak.toLocaleString("en-US")],
        ["Ridge (FLOP/byte)", `≈ ${Math.round(ridge)}`],
        ["Chips to hold weights", `${n}`],
        ["Ideal batch-1 step", `${ms.toFixed(1)} ms`],
      ]} />
      {bytes === 1 && !c.fp8 && <p className="mt-2 text-center text-sm text-muted">No FP8 peak is listed for this chip; the BF16 peak is used.</p>}
      {bytes === 2 && !c.bf16 && <p className="mt-2 text-center text-sm text-muted">No BF16 peak is published for this chip; the MXFP8 peak is shown instead.</p>}
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Google, Amazon, Microsoft and Meta are among NVIDIA&apos;s biggest customers. They are also all designing their own AI chips. Google has been doing it
        since 2015, and today some of the world&apos;s largest models are trained and served on Google&apos;s TPUs rather than on GPUs. Why would a company that can buy
        any GPU it wants spend billions of dollars building a different chip, and why can only a handful of companies pull it off?
      </p>
      <p>
        This chapter tours the custom accelerators you can rent in the cloud: Google&apos;s <strong>TPUs</strong>, Amazon&apos;s <strong>Inferentia</strong> and
        <strong> Trainium</strong>, Intel&apos;s <strong>Gaudi</strong>, and Microsoft&apos;s <strong>Maia</strong>. You will see that they share one blueprint,
        compare them with real numbers, look at the code you write for each, and weigh the trade-offs that decide whether moving off GPUs is worth it.
      </p>

      <h2>Why build your own chip?</h2>
      <p>
        A GPU is a general-purpose parallel machine. It carries hardware for graphics-style workloads, for running thousands of independent threads,
        for scientific double precision, and for workloads its designers could not predict. A cloud company that knows exactly what it will run, mostly
        large matrix multiplies for transformers, can leave much of that out and spend the silicon and power on what it needs. Three motives usually combine:
      </p>
      <ul>
        <li><strong>Cost.</strong> Buying GPUs means paying the GPU vendor&apos;s margin on every chip. Designing your own costs a lot up front but can lower the cost per chip, and per token, when you deploy hundreds of thousands of them.</li>
        <li><strong>Supply and control.</strong> Owning the design means not waiting in line for someone else&apos;s chips, and shaping the roadmap around your own models.</li>
        <li><strong>Fit.</strong> The chip, the network, the data centre and the compiler can be designed together, the co-design idea of the last lesson of this part.</li>
      </ul>
      <p>
        Here is a rough, illustrative way to see why only the largest companies do this. Suppose designing a chip and its software costs $500 million
        up front (a made-up but plausible order of magnitude for a leading-edge design), and each custom chip saves $5,000 compared with buying an
        equivalent GPU. The break-even point is
      </p>
      <Tex block>{"\\frac{\\$500\\text{M}}{\\$5{,}000\\ \\text{per chip}} = 100{,}000\\ \\text{chips}"}</Tex>
      <p>
        A startup buying a thousand GPUs is nowhere near that. A hyperscaler deploying hundreds of thousands of accelerators a year is well past it, and the savings repeat with every generation.
      </p>

      <h2>The shared blueprint</h2>
      <p>
        Open up any of these chips and you find the same five ingredients, arranged differently:
      </p>
      <ol>
        <li><strong>A few large matrix engines</strong>, usually systolic arrays like the one in <em>How a systolic array computes</em>. A GPU has hundreds of small Tensor Cores spread across SMs; these chips tend to have a handful of big ones.</li>
        <li><strong>Vector and scalar units</strong> beside them, for softmax, normalization, activations and everything that is not a matrix multiply.</li>
        <li><strong>A large software-managed SRAM</strong> instead of (or in addition to) caches. The compiler decides what lives there and when it moves, like the shared memory you managed by hand in <em>Tiled GEMM</em>, but chip-wide.</li>
        <li><strong>HBM</strong>, just like a GPU, for weights and the KV cache.</li>
        <li><strong>A custom chip-to-chip network</strong>, so that thousands of chips can act as one machine for training and for serving big models.</li>
      </ol>
      <p>
        And one more ingredient that is not silicon: <strong>a compiler</strong> that takes a whole model graph and maps it onto all of the above. With
        fewer, bigger units and no hardware scheduler juggling thousands of threads, much more of the performance depends on the compiler getting the
        tiling and data movement right ahead of time. This is the topic of the <em>ML compilers</em> lesson later in this part.
      </p>
      <ImageSlot
        id="accelerator-blueprint"
        title="The common blueprint of a cloud AI accelerator"
        brief={<>One chip outline. Inside: 2–4 big square blocks labelled &ldquo;matrix engine (systolic array)&rdquo; (clay); a narrower block beside them &ldquo;vector + scalar units&rdquo;
          (sage); a wide block &ldquo;software-managed SRAM&rdquo; (blue) touching all compute blocks with thick arrows; a small &ldquo;DMA engines&rdquo; block between the SRAM and the edge.
          Outside the chip: 4–8 HBM stacks (blue) on two sides, and 4–6 thick links leaving the chip labelled &ldquo;chip-to-chip network (ICI / NeuronLink / Ethernet)&rdquo;. A
          dashed box above labelled &ldquo;compiler: XLA / Neuron / Intel Gaudi software&rdquo; with arrows pointing down into every block (&ldquo;decides every tile and every copy&rdquo;).
          The reader should notice that the compiler, not hardware schedulers, orchestrates the chip.</>}
      />
      <Analogy title="A factory with a production planner">
        A GPU is like a big workshop full of independent craftspeople with a foreman who assigns jobs as they come up: very flexible, good at surprises.
        These accelerators are like a factory with a few huge machines and a production planner who writes the whole day&apos;s schedule the night before.
        When the product is known (a transformer), the planned factory wastes less. When something unexpected arrives (a new kind of layer), it has to wait
        for the planner to write a new schedule.
      </Analogy>

      <h2>Google TPU: the original</h2>
      <p>
        You met the TPU&apos;s internals in <em>TPU architecture</em>: one or two TensorCores per chip, each with large systolic matrix units (MXUs), a vector
        unit, and on-chip memory, all programmed through the XLA compiler. Here we look at the product line and how it is used for inference.
      </p>
      <DataTable
        head={["Generation", "Peak BF16", "Peak FP8", "HBM", "Bandwidth", "Largest pod"]}
        rows={[
          ["TPU v5e (2023)", "197 TFLOP/s", "–", "16 GB", "0.82 TB/s", "256 chips"],
          ["TPU v5p (2023)", "459 TFLOP/s", "–", "95 GiB", "2.77 TB/s", "8,960 chips"],
          ["TPU v6e Trillium (2024)", "918 TFLOP/s", "918 TFLOP/s", "32 GiB", "1.64 TB/s", "256 chips"],
          ["TPU7x Ironwood (2025)", "2,307 TFLOP/s", "4,614 TFLOP/s", "192 GiB", "7.38 TB/s", "9,216 chips"],
        ]}
      />
      <p>
        The &ldquo;e&rdquo; chips (v5e, v6e) are the cost-efficient line, with less memory per chip, used in slices of up to 256 chips; the &ldquo;p&rdquo; chips and Ironwood
        are the big-pod line. Google introduced Ironwood as &ldquo;the first TPU for the age of inference&rdquo;: it was the first TPU to add a native FP8 rate twice its
        BF16 rate (the earlier chips list the same number for both), and it jumped to 192 GiB of HBM per chip, the same direction AMD took. Each chip also has four
        <Term tip="SparseCore: a TPU unit specialised for irregular memory access, such as large embedding-table lookups in recommendation models.">SparseCores</Term>, and chips connect through
        Google&apos;s <strong>ICI</strong> (inter-chip interconnect) in a 3D torus: each chip links directly to its neighbours, 1.2 TB/s per chip, with cubes of 4×4×4 chips joined by
        optical switches into pods of up to 9,216.
      </p>
      <ImageSlot
        id="tpu-pod-torus"
        title="TPU chips wired into a 3D torus"
        brief={<>Left: a 4×4×4 cube of small chip squares, with short links between neighbours along x, y and z, and wrap-around links on the faces drawn as curved arrows
          (&ldquo;torus: the edges connect back&rdquo;). Label &ldquo;one cube = 64 chips&rdquo;. Right: many such cubes (draw ~12 small cubes) connected through a box labelled
          &ldquo;optical circuit switches&rdquo;, with a caption &ldquo;up to 144 cubes = 9,216 chips (Ironwood)&rdquo;. One chip enlarged in a bubble: &ldquo;2 TensorCores, 4 SparseCores,
          192 GiB HBM, 6 ICI links&rdquo;. The reader should notice that every chip talks directly to its neighbours, without a central switch.</>}
      />
      <p>
        You rarely write TPU code directly. You write JAX (or PyTorch through PyTorch/XLA), and XLA compiles the whole function into one program for the chips.
        To spread a model over several chips you describe a <em>mesh</em> and how each array is split, and XLA inserts the collectives from <em>Collectives</em> for you:
      </p>
      <Code title="JAX: shard a weight matrix over 8 TPU chips and let XLA do the rest">{`import jax, jax.numpy as jnp
from jax.sharding import Mesh, NamedSharding, PartitionSpec as P

mesh = Mesh(jax.devices()[:8], axis_names=("model",))      # 8 chips in a line

W = jnp.zeros((8192, 28672), dtype=jnp.bfloat16)           # an MLP up-projection
W = jax.device_put(W, NamedSharding(mesh, P(None, "model")))  # split columns: tensor parallel

@jax.jit                     # XLA compiles the whole function for the TPU
def mlp_up(x, W):
    return jax.nn.silu(x @ W)  # matmul on the MXUs, SiLU on the vector unit, fused

x = jnp.ones((16, 8192), dtype=jnp.bfloat16)
y = mlp_up(x, W)             # y stays sharded by columns across the 8 chips`}</Code>
      <p>
        For serving, Google offers TPU support in vLLM and in its own JAX-based serving stack, and of course Gemini runs on TPUs. The catch for everyone else:
        TPUs exist only in Google Cloud.
      </p>

      <h2>AWS Inferentia and Trainium</h2>
      <p>
        Amazon builds two lines through its Annapurna Labs subsidiary. <strong>Inferentia</strong> was designed for inference; <strong>Trainium</strong>, despite the
        name, is now used for both training and inference, and AWS positions Trainium2 and Trainium3 as its main AI chips. Both are built from
        <strong> NeuronCores</strong>, and the AWS documentation for its kernel language describes what is inside one quite precisely:
      </p>
      <ul>
        <li>A <strong>Tensor Engine</strong>: a systolic array of <strong>128 × 128</strong> processing elements for matrix multiplies.</li>
        <li>A <strong>Vector Engine</strong> and a <strong>Scalar Engine</strong>, each with 128 lanes, for element-wise work and functions like GELU or exp.</li>
        <li>A <strong>GpSimd Engine</strong>: eight small general-purpose processors for custom operations.</li>
        <li><strong>SBUF</strong>, a software-managed SRAM organized as 128 <em>partitions</em> (24 MiB per core on Trainium1 and Inferentia2), and <strong>PSUM</strong>, a 2 MiB buffer where the Tensor Engine accumulates results.</li>
      </ul>
      <p>
        Notice the number 128 everywhere. Data in SBUF is laid out as 128 rows (partitions), one per lane of the vector engines and one per row of the systolic array.
        Every tile you compute on must have at most 128 rows. This is the hardware shape showing through to the programmer, much like the 16×16 fragments
        of <em>Tensor cores</em>, and it is the first thing a kernel author for these chips learns.
      </p>
      <ImageSlot
        id="neuroncore"
        title="Inside a NeuronCore"
        brief={<>A large rectangle &ldquo;SBUF: 128 partitions&rdquo; drawn as 128 thin horizontal stripes (draw ~16 with an ellipsis), blue. To its right, a square grid labelled
          &ldquo;Tensor Engine: 128 × 128 systolic array&rdquo; (clay) with arrows from SBUF (&ldquo;stationary&rdquo; and &ldquo;moving&rdquo; tiles) and an output arrow into a smaller
          box &ldquo;PSUM: accumulates results (2 MiB)&rdquo;. Below the SBUF, three narrow boxes side by side: &ldquo;Vector Engine (128 lanes)&rdquo;, &ldquo;Scalar Engine (128 lanes,
          exp/GELU)&rdquo;, &ldquo;GpSimd (8 small CPUs)&rdquo; (sage), each with arrows to and from SBUF. Left edge: &ldquo;DMA ↔ HBM&rdquo;. The reader should notice the number 128 lining up:
          one partition per row of the array and per vector lane.</>}
      />
      <DataTable
        head={["Chip", "Peak BF16", "Peak FP8", "HBM", "Bandwidth", "Scale-up group"]}
        rows={[
          ["Inferentia2 (2022)", "≈ 190 TFLOP/s", "–", "32 GB", "≈ 0.82 TB/s", "12 chips per inf2.48xlarge"],
          ["Trainium2 (2024)", "667 TFLOP/s", "1,299 TFLOP/s", "96 GiB", "2.9 TB/s", "64 chips (Trn2 UltraServer)"],
          ["Trainium3 (2025)", "–", "≈ 2.5 PFLOP/s (MXFP8)", "144 GB", "4.9 TB/s", "144 chips (Trn3 UltraServer)"],
        ]}
      />
      <p>
        The Inferentia2 figures per chip are derived from AWS&apos;s instance totals (12 chips, 2.3 PFLOP/s, 9.8 TB/s); the Trainium3 compute figure is AWS&apos;s 362 MXFP8 PFLOP/s per
        144-chip UltraServer divided by 144. A Trainium2 has 8 NeuronCores; NeuronLink connects chips into the larger &ldquo;UltraServer&rdquo; groups.
      </p>
      <p>
        The software is the <strong>AWS Neuron SDK</strong>. Most users never see a NeuronCore: PyTorch models are compiled by the Neuron compiler, and
        libraries such as NxD Inference and vLLM&apos;s Neuron support handle LLM serving. For hand-written kernels there is <strong>NKI</strong> (Neuron Kernel Interface),
        a Python-embedded language in the spirit of Triton where the 128-partition tile is explicit:
      </p>
      <Code title="NKI: add two tensors, tile by tile (schematic; see the NKI docs for the current API)">{`import neuronxcc.nki as nki
import neuronxcc.nki.language as nl

@nki.jit
def add_kernel(a, b):                       # a, b: [128, 512] tensors in HBM
    out = nl.ndarray(a.shape, dtype=a.dtype, buffer=nl.shared_hbm)
    ta = nl.load(a)                         # DMA: HBM -> SBUF, 128 partitions x 512
    tb = nl.load(b)
    tc = nl.add(ta, tb)                     # Vector Engine, all 128 lanes at once
    nl.store(out, value=tc)                 # DMA: SBUF -> HBM
    return out`}</Code>

      <h2>Intel Gaudi</h2>
      <p>
        Intel&apos;s Gaudi line comes from Habana Labs, which Intel bought in 2019. Gaudi 3 (2024) follows the blueprint with its own names: 8 <strong>MMEs</strong> (matrix
        multiplication engines) and 64 <strong>TPCs</strong> (tensor processor cores, programmable vector units), 96 MB of on-die SRAM, and 128 GB of HBM2e at
        3.67 TB/s. Intel lists 1,835 TFLOP/s for both BF16 and FP8 matrix math, and about 29 TFLOP/s of BF16 vector math, a reminder that everything outside
        the matrix engines is far slower.
      </p>
      <p>
        Its most distinctive feature is networking: each Gaudi 3 has <strong>24 ports of 200 Gb/s Ethernet</strong> built into the chip, using RDMA. Instead of a proprietary
        link like NVLink plus separate network cards, Gaudi servers connect chips to each other, and to other servers, over standard Ethernet. That makes
        large clusters cheaper to build out of commodity switches, at some cost in latency and bandwidth compared with a dedicated scale-up fabric.
      </p>
      <p>
        Software comes as the Intel Gaudi software suite (formerly SynapseAI), with a PyTorch backend (device <code>&quot;hpu&quot;</code>), Hugging Face&apos;s
        Optimum Habana, and a vLLM build for Gaudi. Intel has said that Gaudi 3 will be the last Gaudi; its future data-centre AI products are GPUs, which
        matters if you are choosing a platform for years.
      </p>

      <h2>Microsoft Maia and the rest</h2>
      <p>
        Microsoft announced <strong>Maia 200</strong> in January 2026 as an inference-first accelerator for Azure: TSMC 3 nm, over 140 billion transistors, over 10 PFLOP/s
        of FP4 and over 5 PFLOP/s of FP8, 216 GB of HBM3E at 7 TB/s, 272 MB of on-chip SRAM, and a 750 W power budget. Its SDK leads with a Triton compiler and
        PyTorch support, a sign of how much the industry now relies on Triton as a portable kernel language. Meta builds its own <strong>MTIA</strong> chips,
        first for its recommendation models and increasingly for generative AI, but uses them only internally.
      </p>
      <Picture title="The core picture">
        Every cloud chip is the same bet: a few big systolic engines, a large SRAM the compiler controls, HBM, and a home-grown network, all tuned for
        transformers and for one company&apos;s data centres. The silicon is the easy part to copy; the compiler, the kernels and the model support are what
        take years.
      </Picture>

      <h2>Side by side</h2>
      <p>
        Put the chips on the roofline you know. Peak compute divided by bandwidth gives each chip&apos;s ridge point, and bytes of weights divided by
        bandwidth gives the ideal decode step at batch 1, as in <em>Why decode is memory-bound</em>.
      </p>
      <Figure caption="Pick a chip and a model size. Notice how chips with small HBM (v5e, Inferentia2) need many chips for a 70B model, while Ironwood and Trainium3 hold it on one. The step time assumes the weights are split evenly over the chips and read at peak bandwidth; real numbers are lower. Peaks are vendor figures; '–' in the tables means no figure was published.">
        <ChipCompare />
      </Figure>
      <p>
        A worked example: Llama 3 70B in FP8 is about 70 GB. On Inferentia2 (32 GB per chip, about 29 GB usable) it needs 3 chips, and each reads about
        23 GB per token at 0.82 TB/s: about 28 ms per step. On one Ironwood chip it fits with over 100 GB to spare, and one step reads 70 GB at 7.38 TB/s:
        about 9.5 ms. The newest generations all moved the same way: much more HBM and bandwidth per chip, because inference is a memory problem.
      </p>
      <Quiz
        q={<>Ironwood&apos;s FP8 ridge point is about 4,614 TFLOP/s ÷ 7.38 TB/s ≈ 625 FLOP/byte. What does that say about serving a dense model on it?</>}
        choices={[
          <>It is compute-bound even at batch 1</>,
          <>Decode stays memory-bound until the batch is several hundred tokens, so large batches are needed to use its compute</>,
          <>The ridge point does not apply to TPUs</>,
        ]}
        answer={1}
        explain={<>From <em>Why decode is memory-bound</em>, batch-B decode does roughly B FLOP per byte of weights in 16-bit, and about 2B in FP8 (one byte per weight).
          Reaching 625 FLOP/byte therefore needs a batch of roughly 300 tokens or more. Below that, the step time is set by bandwidth, so the high peak is only reached with heavy batching (or prefill).</>}
      />

      <h2>The trade-offs</h2>
      <DataTable
        head={["Question", "GPUs (NVIDIA, AMD)", "Cloud custom chips"]}
        rows={[
          ["Where can I get it?", "Every cloud, on-premises, resellers", "Only the owner's cloud (TPU: Google; Trainium/Inferentia: AWS; Maia: Azure). Gaudi is the exception: sold by server vendors"],
          ["Price per token", "Set by market prices and the vendor's margin", "Often lower, because the cloud controls the whole stack; varies by deal"],
          ["New model on day one?", "Usually yes (CUDA first)", "Often later; needs compiler and kernel support"],
          ["Custom kernels", "CUDA, HIP, Triton: huge community", "Pallas (TPU), NKI (Neuron), TPC kernels (Gaudi): smaller communities"],
          ["Leaving later", "Easy to move between clouds", "Code and tuning tied to one stack and one cloud"],
        ]}
      />
      <p>
        High in the stack, the differences shrink: a model written in PyTorch or JAX and served with vLLM can, with work, target GPUs, TPUs and Trainium. The
        fast paths underneath (attention kernels, quantized GEMMs, MoE routing, collective tuning) are where each platform needs its own engineering.
      </p>
      <Callout kind="idea" title="The one-sentence summary">
        Cloud accelerators trade the GPU&apos;s generality for a design tuned to transformers and to one company&apos;s data centres, which can lower the cost per token at
        huge scale; the price is that the compiler and software must do more work, and you can only rent them in one place.
      </Callout>
      <Callout kind="warn" title="Spec sheets are not a benchmark">
        Peaks are measured differently by each vendor (FP8 versus MXFP8, dense versus sparse), memory units mix GB and GiB, and the cheapest chip per hour
        may not be the cheapest per token. Compare measured tokens per second per dollar on your own model.
      </Callout>
      <Quiz
        q={<>A startup wants to serve a newly released open-weight model with an unusual attention layer next week, and might switch clouds later. Which choice fits best?</>}
        choices={[<>TPUs, because they have the highest peak FLOP/s</>, <>Trainium, because it is cheaper per chip</>, <>GPUs, because new architectures usually run there first and they are available in every cloud</>]}
        answer={2}
        explain={<>The deciding factors are day-one model support and portability, not peak numbers. Custom chips can be excellent once the compiler and kernels support a
          model, but an unusual new layer may not run well on them for weeks, and moving away later means re-porting. That is the lock-in question of the next chapter.</>}
      />

      <Recap items={[
        <>Hyperscalers build chips to cut cost per token, secure supply and co-design chip, network and software; it only pays at the scale of hundreds of thousands of chips.</>,
        <>They share one blueprint: a few large systolic matrix engines, vector/scalar units, a big compiler-managed SRAM, HBM and a custom chip-to-chip network.</>,
        <>Google&apos;s TPUs (programmed through XLA/JAX) now reach 192 GiB and 7.38 TB/s per chip (Ironwood) in pods of 9,216 chips linked by a 3D torus.</>,
        <>AWS NeuronCores expose a 128 × 128 systolic Tensor Engine and 128-partition SBUF; Trainium2/3 carry 96–144 GB of HBM; Gaudi 3 puts 24 × 200 Gb Ethernet on the chip.</>,
        <>The trade-off is availability and software: custom chips can be cheaper at scale, but model support arrives later and code ties you to one cloud.</>,
      ]} />
      <p>
        Next, <em>Software stacks and lock-in</em> looks at why the software around a chip often matters more than the chip itself.
      </p>
    </>
  );
}
