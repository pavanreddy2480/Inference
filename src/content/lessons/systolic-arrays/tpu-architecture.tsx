"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, ImageSlot,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. TPU v1: loading one 256×256 INT8 weight tile from DDR3 vs computing with it.
 * Numbers from Jouppi et al., ISCA 2017: 700 MHz, 34 GB/s weight memory.
 * ------------------------------------------------------------------------- */
function TileBalance() {
  const [batch, setBatch] = useState(16);
  const tileBytes = 256 * 256; // INT8
  const loadNs = (tileBytes / 34e9) * 1e9;
  const computeNs = batch / 0.7; // one row per 1.43 ns tick at 700 MHz
  const busy = Math.min(1, computeNs / loadNs);
  const fmtNs = (ns: number) => (ns >= 1000 ? `${(ns / 1000).toFixed(2)} µs` : `${ns.toFixed(0)} ns`);
  return (
    <div>
      <Slider label="Rows (batch × tokens) streamed through each weight tile" value={Math.round(Math.log2(batch) * 4)} min={0} max={48}
        onChange={(v) => setBatch(Math.round(2 ** (v / 4)))} format={() => batch.toLocaleString("en-US")} />
      <Stats items={[
        ["Time to load one tile (64 KiB at 34 GB/s)", fmtNs(loadNs)],
        ["Time to stream the rows (700 MHz)", fmtNs(computeNs)],
        ["Which one sets the pace", busy < 1 ? "weight loading (memory-bound)" : "the matrix unit (compute-bound)"],
        ["Matrix unit busy, at best", `${(busy * 100).toFixed(busy < 0.1 ? 1 : 0)}%`],
        ["Effective speed", `${(92 * busy).toFixed(busy < 0.1 ? 2 : 1)} of 92 TOPS`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Decode on modern TPUs: batch needed to reach the ridge (BF16 weights).
 * Peak and bandwidth from the Cloud TPU documentation pages.
 * ------------------------------------------------------------------------- */
type Chip = "v4" | "v5e" | "v5p" | "v6e" | "7x";
const CHIPS: Record<Chip, { label: string; tflops: number; tbs: number }> = {
  v4: { label: "TPU v4", tflops: 275, tbs: 1.2 },
  v5e: { label: "TPU v5e", tflops: 197, tbs: 0.819 },
  v5p: { label: "TPU v5p", tflops: 459, tbs: 2.765 },
  v6e: { label: "TPU v6e", tflops: 918, tbs: 1.638 },
  "7x": { label: "TPU7x (Ironwood)", tflops: 2307, tbs: 7.37 },
};
function DecodeRidge() {
  const [chip, setChip] = useState<Chip>("v5e");
  const [b, setB] = useState(8);
  const c = CHIPS[chip];
  const ridge = c.tflops / c.tbs;
  const util = Math.min(1, b / ridge);
  return (
    <div>
      <Choice value={chip} onChange={setChip} options={(Object.keys(CHIPS) as Chip[]).map((k) => ({ value: k, label: CHIPS[k].label }))} />
      <div className="mt-3" />
      <Slider label="Decode batch (sequences per step)" value={b} min={1} max={1024} onChange={setB} />
      <Stats items={[
        ["Peak BF16", `${c.tflops} TFLOP/s`],
        ["HBM bandwidth", `${c.tbs} TB/s`],
        ["Ridge point", `about ${ridge.toFixed(0)} FLOP/byte`],
        ["Decode intensity at this batch", `about ${b} FLOP/byte`],
        ["Matrix units busy, at best", `${(util * 100).toFixed(util < 0.1 ? 1 : 0)}%`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified: BF16 weights, weight traffic only (KV cache reads ignored), peak bandwidth.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Padding to the array side.
 * ------------------------------------------------------------------------- */
function Padding() {
  const [side, setSide] = useState<128 | 256>(128);
  const [d, setD] = useState(100);
  const padded = Math.ceil(d / side) * side;
  return (
    <div>
      <Choice value={side} onChange={setSide} options={[{ value: 128, label: "128-wide MXU" }, { value: 256, label: "256-wide MXU" }]} />
      <div className="mt-3" />
      <Slider label="Matrix dimension" value={d} min={1} max={1024} onChange={setD} />
      <Stats items={[
        ["Padded to", padded.toLocaleString("en-US")],
        ["Tiles along this dimension", String(padded / side)],
        ["Cells doing useful work", `${((d / padded) * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In 2013, engineers at Google did a worrying calculation. If every Android user spoke to voice search for three minutes a day, running the
        speech-recognition neural networks on the CPUs of the time would require roughly doubling the number of Google&rsquo;s datacentres. Rather than build
        those datacentres, a small team designed a chip in about fifteen months. It was deployed in 2015 and described in a 2017 paper by Norman Jouppi and
        colleagues. They called it the <strong>Tensor Processing Unit</strong>, or TPU.
      </p>
      <p>
        The first TPU was an <em>inference</em> chip, and its heart was the weight-stationary systolic array from <em>How a systolic array computes</em>,
        made enormous: 256 × 256 = 65,536 multiply-accumulate cells. Every later generation, through the Ironwood chips Google calls its first TPU
        &ldquo;for the age of inference&rdquo;, keeps the same core idea. In this chapter you will take the first TPU apart block by block, follow one layer through
        it, discover the bottleneck its designers hit, and then see how the modern TPU and its software stack (JAX and XLA) grew out of that lesson.
      </p>

      <h2>A chip with one job</h2>
      <p>
        A CPU core spends most of its area on things that make <em>arbitrary</em> programs fast: caches, branch predictors, out-of-order scheduling,
        speculation. A GPU spends a lot on thousands of thread contexts, register files and schedulers. The TPU&rsquo;s designers asked a different question:
        if the program is almost always &ldquo;multiply a big matrix of activations by a big matrix of weights, then apply a simple function&rdquo;, what is the least
        machinery that does it?
      </p>
      <p>
        Their answer has no caches, no branch predictor, no out-of-order execution and no threads. The die area went to arithmetic and to on-chip
        memory instead. In the published floor plan, the matrix unit takes about 24% of the die, the big on-chip buffer about 29%, and control logic only
        about 2%. In a CPU core, control is a much bigger share.
      </p>
      <Analogy title="A factory with one assembly line">
        <p>
          A CPU is a workshop of skilled craftspeople who can build anything, but each one spends much of the day reading instructions and fetching tools.
          The TPU is a factory with one enormous assembly line (the matrix unit), a warehouse beside it (the on-chip buffer), a loading dock (the
          host interface) and a foreman with a short list of orders. It builds one product, matrix multiplications, very cheaply. Ask it to do something
          else and it is slow, or cannot do it at all.
        </p>
      </Analogy>

      <h2>The first TPU, block by block</h2>
      <p>The TPU v1 is a card that plugs into a server&rsquo;s PCIe slot, like a GPU. Follow the data through it:</p>
      <ul>
        <li><strong>Host interface (PCIe Gen3 x16).</strong> The server&rsquo;s CPU sends instructions and input activations to the card and reads results
          back. The TPU never fetches its own instructions; the host pushes them into an instruction buffer.</li>
        <li><strong>Weight memory: 8 GiB of DDR3, about 34 GB/s.</strong> Off-chip DRAM that holds the model&rsquo;s weights. It is read-only during
          inference: weights flow one way, into the chip.</li>
        <li><strong>Weight FIFO.</strong> A small queue, four tiles deep, that stages 256×256 weight tiles on their way from DDR3 into the matrix unit,
          so the next tile is ready the moment the current one is done.</li>
        <li><strong>Matrix Multiply Unit (MXU).</strong> The 256×256 weight-stationary systolic array of 8-bit MACs. Activations enter from the left,
          one row of 256 values per clock tick; partial sums flow down; 256 results come out of the bottom each tick.</li>
        <li><strong>Accumulators: 4 MiB.</strong> 4,096 entries of 256 32-bit sums. Results from the MXU are added here, so a long dot product can be
          built up from many 256-deep tiles (the tiling from the previous chapter).</li>
        <li><strong>Activation unit.</strong> Fixed-function hardware that applies the nonlinearity (ReLU, sigmoid, tanh) and pooling to the accumulated
          sums and converts them back to 8 bits.</li>
        <li><strong>Unified Buffer: 24 MiB of SRAM.</strong> On-chip memory for activations. The output of one layer is written here and becomes the input
          of the next, without leaving the chip.</li>
      </ul>
      <ImageSlot
        id="tpu-v1-block-diagram"
        title="TPU v1 block diagram"
        brief={<>Left to right. A grey box &ldquo;Host CPU&rdquo; off-card, arrow &ldquo;PCIe Gen3 x16&rdquo; into the card outline. On the card: a blue box
          &ldquo;DDR3 weight memory 8 GiB, 34 GB/s&rdquo; at the top-left, arrow down into a narrow blue box &ldquo;Weight FIFO (4 tiles)&rdquo;, arrow down into
          the large clay square &ldquo;Matrix Multiply Unit 256×256 INT8 (65,536 MACs)&rdquo; in the centre. To the left of the MXU, a tall ochre box
          &ldquo;Unified Buffer 24 MiB SRAM&rdquo; with an arrow into the MXU&rsquo;s left side labelled &ldquo;activations, 256 per tick&rdquo;. Below the MXU, a plum box
          &ldquo;Accumulators 4 MiB (32-bit)&rdquo;, then a sage box &ldquo;Activation unit (ReLU, sigmoid, pooling)&rdquo;, then an arrow looping back up into the
          Unified Buffer labelled &ldquo;next layer&rsquo;s input&rdquo;. A small grey box &ldquo;Instruction buffer&rdquo; near the PCIe input with thin dashed control
          lines. Make the MXU and the Unified Buffer visibly the largest blocks. The reader should notice the loop: buffer → MXU → accumulators →
          activation → buffer, with weights entering from above, from slow DRAM.</>}
      />
      <p>
        The instruction set is tiny, about a dozen instructions, and each one does a lot of work. The five that matter are <code>Read_Host_Memory</code>
        (copy inputs into the Unified Buffer), <code>Read_Weights</code> (start weight tiles flowing into the FIFO), <code>MatrixMultiply</code> (stream
        activations from the buffer through the MXU into the accumulators), <code>Activate</code> (apply the nonlinearity, write back into the buffer) and
        <code> Write_Host_Memory</code> (send results home). A whole fully connected layer is a handful of instructions, and the hardware overlaps them so that
        the MXU stays busy while the next weights arrive.
      </p>

      <h2>Peak speed, by arithmetic</h2>
      <p>
        The MXU has 65,536 cells, each does one multiply and one add per tick, and the clock runs at 700 MHz. Counting the multiply and the add as two
        operations, the peak is
      </p>
      <Tex block>{"65{,}536 \\times 2 \\times 700 \\times 10^6 \\approx 92 \\times 10^{12} \\text{ operations/s} = 92 \\text{ TOPS (INT8)}"}</Tex>
      <p>
        In 2015 that was far beyond any CPU or GPU on 8-bit inference, inside a card with a thermal design power of about 75 W. Google&rsquo;s paper reported the
        TPU running its production workloads 15 to 30 times faster than a contemporary server CPU or GPU, and 30 to 80 times better in performance per
        watt. But the same paper contained a less flattering chart.
      </p>

      <h2>The bottleneck: feeding the weights</h2>
      <p>
        Follow one weight tile. It is 256 × 256 INT8 values, 64 KiB. Reading it from DDR3 at 34 GB/s takes
        <Tex>{"65{,}536 / (34 \\times 10^9) \\approx 1.9"}</Tex> µs. Once loaded, each row of activations streamed through it takes one tick, 1.43 ns. So the
        MXU only keeps up with the weight memory if about
      </p>
      <Tex block>{"\\frac{1.9 \\,\\mu s}{1.43 \\text{ ns}} \\approx 1{,}350 \\text{ rows}"}</Tex>
      <p>
        stream through each tile before the next one is needed. That number, about 1,350 operations per weight byte, is the TPU v1&rsquo;s ridge point on the
        roofline from <em>The roofline model</em>. Fewer rows than that and the MXU waits for DRAM.
      </p>
      <Figure caption="Drag the number of rows per weight tile. Below about 1,350 the 92 TOPS matrix unit sits idle waiting for DDR3; notice how little of it a batch of 8 uses.">
        <TileBalance />
      </Figure>
      <p>
        Google&rsquo;s production workloads then were mostly fully connected networks (MLPs, about 61%) and LSTMs (about 29%), with convolutional networks
        only about 5%. MLPs and LSTMs reuse each weight only once per input row, and latency limits (the paper cites a 7 ms 99th-percentile deadline for one
        service) kept batches in the low hundreds. So most applications landed on the sloped, memory-bound part of the roofline. The paper itself observed
        that with GPU-style GDDR5 memory, the same chip would have been far faster.
      </p>
      <Callout title="The lesson of TPU v1">
        <p>
          A huge systolic array is easy to build. Feeding it is the hard part. For inference, the deciding number is how many rows share each weight
          that crosses the memory interface, exactly the quantity that is large in prefill and tiny in decode.
        </p>
      </Callout>
      <Quiz
        q="A TPU v1 runs an MLP layer with a batch of 200 requests. Roughly what fraction of its 92 TOPS can it use, if weight loading is the limit?"
        choices={["About 100%", "About 50%", "About 15%", "About 1%"]}
        answer={2}
        explain={<>Each 64 KiB tile takes about 1.9 µs to load, and 200 rows take 200 × 1.43 ns ≈ 0.29 µs to compute. The MXU is busy about 0.29 / 1.9 ≈ 15% of the time,
          roughly 14 TOPS. Raising the batch helps, until the latency deadline says stop.</>}
      />

      <h2>Determinism: why no caches?</h2>
      <p>
        A cache guesses what data you will need next. When it guesses wrong, a memory access suddenly takes ten times longer. On average, caches are a big
        win. But an inference service is judged by its <em>tail latency</em> (recall <em>Latency, throughput and cost</em>), and occasional slow
        operations are exactly what ruins a 99th percentile.
      </p>
      <p>
        The TPU replaces caches with <strong>software-managed scratchpads</strong>: memories with no hardware guessing, where the compiler decides
        exactly what is stored where and when each copy happens. Every instruction then takes a predictable number of cycles. The compiler can plan the whole
        layer in advance, overlap weight loading with computing, and know how long it will take. This idea, &ldquo;make the hardware simple and predictable,
        and move the intelligence into the compiler&rdquo;, runs through every TPU since, and through Groq&rsquo;s chips in <em>SambaNova, Cerebras and Groq</em>.
      </p>
      <ImageSlot
        id="cache-vs-scratchpad"
        title="Cache versus scratchpad: who decides what is on chip"
        brief={<>Two panels. Left, &ldquo;Cache (CPU/GPU)&rdquo;: a core asks for address X, a box &ldquo;cache: hit? miss?&rdquo; with a coin-flip-style question mark,
          and two timing bars below: a short sage bar &ldquo;hit: few ns&rdquo; and a long ochre bar &ldquo;miss: ~100 ns&rdquo;. Right, &ldquo;Scratchpad (TPU)&rdquo;: a
          box &ldquo;compiler&rsquo;s plan&rdquo; with three numbered DMA copies arranged on a timeline, overlapping with three compute bars, all bars the same
          known length. The reader should notice that the right side has no surprises: every copy is scheduled before it is needed.</>}
      />

      <h2>From inference chip to training pods</h2>
      <p>
        The second generation, TPU v2 (2017), was redesigned for training as well. That changed three things. Training needs floating point, so the MXU became
        a 128×128 array working in <strong>bfloat16</strong>, a 16-bit format with float32&rsquo;s exponent range, which Google introduced (see <em>Floating point: FP32, FP16, BF16, FP8</em>).
        The slow DDR3 was replaced by <strong>HBM</strong> stacked beside the chip, 16 GiB at about 600 GB/s, directly answering v1&rsquo;s bottleneck. And chips were
        wired directly to each other into <strong>pods</strong>.
      </p>
      <p>
        Since then the recipe has been refined rather than replaced. Here are the generations, with per-chip numbers from Google&rsquo;s papers and Cloud TPU
        documentation (dense peak, no sparsity):
      </p>
      <DataTable
        head={["Generation", "Year", "Peak per chip", "HBM per chip", "HBM bandwidth", "Largest pod"]}
        rows={[
          ["TPU v1", "2015", "92 TOPS INT8", "8 GiB DDR3", "34 GB/s", "single card, inference only"],
          ["TPU v2", "2017", "about 45 TFLOP/s BF16", "16 GiB", "about 600 GB/s", "256 chips, 2D torus"],
          ["TPU v3", "2018", "about 123 TFLOP/s BF16", "32 GiB", "about 900 GB/s", "1,024 chips, liquid cooled"],
          ["TPU v4", "2021", "275 TFLOP/s BF16", "32 GiB", "1.2 TB/s", "4,096 chips, 3D torus, optical switches"],
          ["TPU v5e", "2023", "197 TFLOP/s BF16, 393 TOPS INT8", "16 GiB", "819 GB/s", "256 chips, 2D torus"],
          ["TPU v5p", "2023", "459 TFLOP/s BF16", "95 GiB", "2.77 TB/s", "8,960 chips, 3D torus"],
          ["TPU v6e (Trillium)", "2024", "918 TFLOP/s BF16, 1,836 TOPS INT8", "32 GB", "1.64 TB/s", "256 chips, 2D torus"],
          ["TPU7x (Ironwood)", "2025", "2,307 TFLOP/s BF16, 4,614 FP8", "192 GiB", "about 7.4 TB/s", "9,216 chips, 3D torus"],
        ]}
      />
      <p>
        Notice the family split. The &ldquo;e&rdquo; chips (v5e, v6e) are the efficient ones, built for serving and smaller training jobs in pods of 256. The
        &ldquo;p&rdquo; chips and Ironwood are the performance ones, with more HBM and pods of thousands. Ironwood&rsquo;s 192 GiB per chip, comparable to the biggest
        GPUs, is aimed squarely at holding large models and their KV caches for inference.
      </p>

      <h2>Inside a modern TensorCore</h2>
      <p>
        Since v2, each chip contains one or two <strong>TensorCores</strong>. A TensorCore is still a small number of big units, but more programmable than v1&rsquo;s
        fixed pipeline. The v6e documentation, for example, describes one TensorCore per chip containing two 256×256 MXUs, a vector unit and a scalar unit:
      </p>
      <ul>
        <li><strong>MXUs</strong> (several per core: 128×128 up to v5, 256×256 from Trillium on). Weight-stationary systolic arrays taking BF16 (and on newer chips
          INT8 or FP8) inputs and accumulating in FP32. Almost all the FLOPs happen here.</li>
        <li><strong>Vector unit (VPU).</strong> A wide SIMD engine, on v6e 128 lanes × 8 sublanes, for everything that is not a matrix multiply: softmax,
          layer norm, GELU, rotary embeddings, residual adds, type conversions. It is much slower than the MXUs in raw FLOP/s.</li>
        <li><strong>Scalar unit.</strong> A simple processor that runs the control flow, computes addresses and issues the very wide instructions (VLIW
          bundles) that drive the MXUs, VPU and memory copies in parallel.</li>
        <li><strong>Vector memory (VMEM)</strong> and other on-chip scratchpads. Software-managed SRAM, the descendant of v1&rsquo;s Unified Buffer. The
          compiler moves tiles between HBM and VMEM with explicit DMA.</li>
        <li><strong>HBM</strong> outside the core, and since v4 <strong>SparseCores</strong>: small dataflow processors that speed up the huge embedding
          lookups of recommendation models.</li>
      </ul>
      <ImageSlot
        id="modern-tensorcore"
        title="A modern TPU chip and its TensorCore"
        brief={<>A chip outline. Inside, one large rounded box &ldquo;TensorCore&rdquo; containing: two clay squares &ldquo;MXU 256×256&rdquo; side by side at the top;
          below them a wide sage rectangle &ldquo;Vector unit (VPU) 128 lanes × 8 sublanes&rdquo;; to the left a small plum box &ldquo;Scalar unit: control +
          VLIW issue&rdquo; with thin arrows to the MXUs, VPU and a DMA box; an ochre band &ldquo;VMEM (software-managed SRAM)&rdquo; feeding both MXUs and the
          VPU. Outside the TensorCore but on the chip: four small teal boxes &ldquo;ICI links&rdquo; on the edges, and a box &ldquo;SparseCore (embeddings)&rdquo;.
          Off-chip: two blue stacks &ldquo;HBM&rdquo; connected by a thick arrow &ldquo;DMA&rdquo; into VMEM. The reader should notice the hierarchy HBM → VMEM →
          MXU/VPU, all moves planned by the compiler, and that the MXUs dwarf everything else.</>}
      />
      <p>
        The split between the MXU and the VPU matters for performance. In a transformer layer, the matrix multiplies are big and run on the MXUs at nearly full
        speed; the element-wise work is small in FLOPs but runs on the much slower VPU. If the compiler leaves softmax or normalisation as separate passes over HBM,
        they can take a surprising share of the time. Fusing them into the matrix multiply&rsquo;s output, while the tile is still in VMEM, is one of the main things the
        TPU compiler does.
      </p>

      <h2>Same roofline, same decode problem</h2>
      <p>
        HBM fixed v1&rsquo;s worst bottleneck, but the compute grew even faster. A v5e has a ridge point of 197 TFLOP/s ÷ 819 GB/s ≈ 240 FLOP/byte, close to an H100&rsquo;s
        295. From <em>Why decode is memory-bound</em> you know that a decode step with batch <Tex>{"B"}</Tex> does about <Tex>{"B"}</Tex> FLOPs per byte of BF16 weights read. So a TPU,
        like a GPU, only uses its matrix units fully during decode when hundreds of sequences share each weight read.
      </p>
      <Figure caption="Pick a chip and drag the decode batch. Notice that every generation needs a batch in the hundreds before the MXUs, rather than HBM, set the pace.">
        <DecodeRidge />
      </Figure>
      <p>
        This is why everything in Part E, from continuous batching to disaggregated prefill and decode, applies to TPUs too. Serving systems such as vLLM&rsquo;s TPU
        backend and Google&rsquo;s JetStream run the same playbook: big batches, a paged KV cache, and separate treatment of prefill and decode.
      </p>

      <h2>Shapes matter: padding to the array</h2>
      <p>
        An MXU is 128 or 256 cells wide. If a matrix dimension is not a multiple of that, the compiler pads it with zeros, and the padded cells do useless work.
        A head dimension of 64 fills only half of a 128-wide array in that direction; a hidden size of 4,096 fills it exactly. The TPU performance guide
        accordingly recommends batch sizes and feature dimensions that are multiples of 128 (and of 8 for some other dimensions).
      </p>
      <Figure caption="Set a 128-wide MXU and a dimension of 100, then 129. Notice the cliff: one element past a multiple of the array side costs a whole extra tile.">
        <Padding />
      </Figure>
      <Callout kind="warn" title="Padding hides in surprising places">
        <p>
          A batch of 1 in decode is the extreme case: the token dimension is padded from 1 to a full tile, so most of the MXU multiplies zeros. Small vocabularies,
          odd numbers of attention heads per chip after sharding, and LoRA adapters with rank 8 or 16 all leave cells idle the same way.
        </p>
      </Callout>

      <h2>The compiler is half the chip: JAX and XLA</h2>
      <p>
        Nobody programs a TPU instruction by instruction. You write a model in <strong>JAX</strong> (or PyTorch through PyTorch/XLA), and the
        <strong> XLA</strong> compiler turns the whole computation graph into one TPU program. Because the hardware is predictable, XLA can decide tiling,
        data placement, fusion and overlap of DMA with computation ahead of time.
      </p>
      <Code title="JAX: a transformer MLP block, compiled by XLA for the TPU">{`import jax, jax.numpy as jnp

@jax.jit                                   # trace once, compile the whole function with XLA
def mlp(x, w_gate, w_up, w_down):
    h = jax.nn.silu(x @ w_gate) * (x @ w_up)   # matmuls -> MXU, silu and * -> VPU, fused
    return h @ w_down

x = jnp.ones((2048, 4096), jnp.bfloat16)        # 2,048 tokens: a multiple of 128
w_gate = w_up = jnp.ones((4096, 14336), jnp.bfloat16)
w_down = jnp.ones((14336, 4096), jnp.bfloat16)

print(mlp.lower(x, w_gate, w_up, w_down).as_text()[:800])  # the StableHLO handed to XLA
y = mlp(x, w_gate, w_up, w_down)                            # runs on the TPU`}</Code>
      <p>
        Every shape in that example is a multiple of 128, so the MXUs are fully used. XLA fuses the SiLU and the multiply into the output of the matmuls, so the
        14,336-wide intermediate is never written to HBM and read back.
      </p>
      <p>
        When XLA&rsquo;s choices are not good enough, for example for a new attention variant, you can write a kernel yourself with <strong>Pallas</strong>, JAX&rsquo;s
        kernel language. You describe how the arrays are cut into blocks and what happens to one block; Pallas generates the DMA between HBM and VMEM:
      </p>
      <Code title="Pallas: a tiled matmul kernel (sketch)">{`from jax.experimental import pallas as pl

def kernel(x_ref, w_ref, o_ref):          # refs point at blocks already in VMEM
    o_ref[...] = jnp.dot(x_ref[...], w_ref[...],
                         preferred_element_type=jnp.float32).astype(o_ref.dtype)

def matmul(x, w, bm=512, bn=512):
    M, K = x.shape; _, N = w.shape
    return pl.pallas_call(
        kernel,
        out_shape=jax.ShapeDtypeStruct((M, N), x.dtype),
        grid=(M // bm, N // bn),                       # one program per output block
        in_specs=[pl.BlockSpec((bm, K), lambda i, j: (i, 0)),
                  pl.BlockSpec((K, bn), lambda i, j: (0, j))],
        out_specs=pl.BlockSpec((bm, bn), lambda i, j: (i, j)),
    )(x, w)`}</Code>
      <p>
        If that looks like the tiled GEMM from <em>Optimizing GEMM</em>, it should: the same idea of staging blocks in fast on-chip memory, with the
        array doing the inner products. The chapters in <em>ML compilers</em> look at XLA, Pallas and their GPU cousins in detail.
      </p>

      <h2>Scaling out: the inter-chip interconnect</h2>
      <p>
        Large models do not fit on one chip, so TPUs are joined by a dedicated <strong>inter-chip interconnect (ICI)</strong>. Each chip has a few ICI links
        (four on v5e and v6e, six on Ironwood at 200 GB/s each) that connect it directly to its neighbours, with no network switch in between. The chips form a 2D
        torus (a grid whose edges wrap around) or, on v4, v5p and Ironwood, a 3D torus built from 4×4×4 cubes. From v4 onwards, <strong>optical circuit switches</strong>
        rewire which cubes connect to which, so a pod can be carved into slices of different shapes and a failed cube can be routed around.
      </p>
      <ImageSlot
        id="tpu-torus"
        title="TPU chips in a 2D torus and a 3D cube"
        brief={<>Left: a 4×4 grid of small chip squares connected to their four neighbours by teal lines; on the right and bottom edges, curved
          wrap-around lines connect back to the opposite edge, labelled &ldquo;wrap-around link&rdquo;. Caption &ldquo;2D torus (v5e, v6e): 4 links per chip&rdquo;.
          Right: an isometric 4×4×4 cube of chips with neighbours linked in three directions, labelled &ldquo;one 4×4×4 cube = 64 chips&rdquo;, and a few
          thick plum lines leaving its faces into a box &ldquo;optical circuit switch&rdquo; that also connects to two other faint cubes. Caption &ldquo;3D torus
          (v4, v5p, Ironwood): 6 links per chip&rdquo;. The reader should notice that every chip talks directly to its neighbours, which is what collectives
          like all-reduce run over.</>}
      />
      <p>
        In JAX you describe the chips as a named mesh and say how each array is split across it; XLA inserts the collectives (from <em>Collectives and NCCL</em>)
        over ICI:
      </p>
      <Code title="JAX: tensor parallelism over 8 chips">{`from jax.sharding import NamedSharding, PartitionSpec as P

mesh = jax.make_mesh((2, 4), ("data", "model"))          # 8 chips as a 2×4 mesh
w_up = jax.device_put(w_up, NamedSharding(mesh, P(None, "model")))   # split columns
x    = jax.device_put(x,    NamedSharding(mesh, P("data", None)))    # split tokens
y = mlp(x, w_gate, w_up, w_down)   # XLA adds the all-gathers / reduce-scatters`}</Code>
      <Picture>
        <p>
          A TPU is a weight-stationary systolic array, made huge, surrounded by just enough to keep it fed: software-managed SRAM instead of caches, a vector unit
          for the non-matmul work, HBM for bandwidth, and direct links to its neighbours. The hardware is simple and predictable; the compiler does the
          planning. Its speed on any model depends on two questions: are the shapes multiples of the array, and do enough rows share each weight read?
        </p>
      </Picture>

      <h2>TPU versus GPU, briefly</h2>
      <DataTable
        head={["", "TPU (v5e to Ironwood)", "NVIDIA GPU (H100 class)"]}
        rows={[
          ["Matrix engine", "A few large systolic MXUs per core (128×128 or 256×256)", "Hundreds of small tensor cores, one per SM sub-partition"],
          ["On-chip memory", "Software-managed scratchpads (VMEM), planned by the compiler", "Registers, shared memory and L1/L2 caches"],
          ["Programming model", "JAX/PyTorch → XLA; Pallas for custom kernels", "CUDA, cuBLAS, Triton; very flexible threads"],
          ["Scale-out", "ICI torus inside a pod, optical switching", "NVLink domain, then InfiniBand or Ethernet"],
          ["Strength", "Large regular matmuls, predictable latency, pod-scale collectives", "Flexibility: odd shapes, new ops, huge software ecosystem"],
        ]}
      />
      <p>
        Neither design wins everywhere. The deeper comparison, including AWS Trainium (also systolic) and the software lock-in question, is in <em>TPUs, Inferentia,
        Trainium and Gaudi</em> and <em>Software stacks and lock-in</em>.
      </p>
      <Quiz
        q="You serve a model on TPU v6e and profile shows the MXUs are busy only 5% of the time during decode, with batch 16. Which change is most likely to raise MXU utilisation?"
        choices={[
          "Switch from BF16 to FP32 so each multiply does more work",
          "Raise the decode batch so more sequences share each weight read",
          "Use a smaller hidden size, such as 4,000 instead of 4,096",
          "Move softmax from the VPU to the scalar unit",
        ]}
        answer={1}
        explain={<>At batch 16 the step does about 16 FLOPs per weight byte, far below v6e&rsquo;s ridge of about 560, so the chip waits on HBM. More sequences per step raise the
          intensity. FP32 doubles the bytes, 4,000 is not a multiple of 256 and wastes cells, and the scalar unit is not built for math.</>}
      />

      <Recap items={[
        <>The first TPU (2015) was an inference card built around one 256×256 INT8 weight-stationary systolic array: 65,536 MACs at 700 MHz, about 92 TOPS.</>,
        <>Its weakness was feeding weights from 34 GB/s DDR3: about 1,350 rows had to share each weight tile to keep the array busy, so most MLP and LSTM workloads were memory-bound.</>,
        <>TPUs replace caches with software-managed scratchpads so every operation has predictable timing, and rely on the XLA compiler to plan tiling, fusion and data movement.</>,
        <>Later generations added bfloat16, HBM, several MXUs plus a vector unit per TensorCore, and pods of up to thousands of chips joined by a direct ICI torus.</>,
        <>On a TPU, as on a GPU, decode needs batches in the hundreds to use the matrix units, and dimensions should be multiples of the array side (128 or 256).</>,
      ]} />
      <p>Next, in <em>Weight, output, input and row stationary</em>, you will compare the different choices of which operand stays put in an array, and count what each one costs.</p>
    </>
  );
}
