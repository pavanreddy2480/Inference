"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget 1: a chain of k elementwise ops over a [tokens x 4096] BF16 tensor,
 * run as k kernels or as one fused kernel. H100 SXM: 3.35 TB/s peak HBM.
 * Launch cost per kernel is illustrative (a few microseconds).
 * ------------------------------------------------------------------------- */
const HIDDEN = 4096;
const BW = 3.35e12;
const LAUNCH_US = 4;

function fmtBytes(b: number): string {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GiB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MiB`;
  return `${(b / 1024).toFixed(0)} KiB`;
}
function fmtUs(us: number): string {
  return us >= 1000 ? `${(us / 1000).toFixed(2)} ms` : us >= 10 ? `${us.toFixed(0)} µs` : `${us.toFixed(1)} µs`;
}

function FusionCalc() {
  const [k, setK] = useState(4);
  const [logT, setLogT] = useState(12); // tokens = 2^logT
  const [mode, setMode] = useState<"unfused" | "fused">("unfused");
  const tokens = Math.pow(2, logT);
  const tensor = tokens * HIDDEN * 2;
  const kernels = mode === "fused" ? 1 : k;
  const bytes = mode === "fused" ? 2 * tensor : 2 * k * tensor;
  const memUs = (bytes / BW) * 1e6;
  const launchUs = kernels * LAUNCH_US;
  const total = memUs + launchUs;
  const otherBytes = mode === "fused" ? 2 * k * tensor : 2 * tensor;
  const otherTotal = (otherBytes / BW) * 1e6 + (mode === "fused" ? k : 1) * LAUNCH_US;
  const speedup = mode === "fused" ? otherTotal / total : total / otherTotal;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "unfused", label: `${k} separate kernels` }, { value: "fused", label: "One fused kernel" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Elementwise ops in the chain" value={k} min={2} max={8} onChange={setK} />
        <Slider label="Tokens in the batch" value={logT} min={0} max={14} onChange={setLogT} format={(v) => Math.pow(2, v).toLocaleString("en-US")} />
      </div>
      <Stats items={[
        ["One tensor", fmtBytes(tensor)],
        ["HBM traffic", fmtBytes(bytes)],
        ["Time moving bytes", fmtUs(memUs)],
        [`Launch cost, ${kernels} kernel${kernels > 1 ? "s" : ""}`, fmtUs(launchUs)],
        ["Total", fmtUs(total)],
        ["Fused is faster by", `${speedup.toFixed(1)}×`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Each unfused op reads one tensor and writes one; the fused kernel reads once and writes once. Hidden size 4096, BF16, peak H100 bandwidth of 3.35 TB/s (real kernels reach somewhat less).
        The {LAUNCH_US} µs per kernel for launch and the gap between kernels is illustrative.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Widget 2: wave quantization and tile reuse for a GEMM on 132 SMs (H100 SXM).
 * Simplification: one output tile per SM at a time.
 * ------------------------------------------------------------------------- */
const SMS = 132;
const TILES: { value: string; label: string; bm: number; bn: number }[] = [
  { value: "64x64", label: "64 × 64", bm: 64, bn: 64 },
  { value: "128x128", label: "128 × 128", bm: 128, bn: 128 },
  { value: "128x256", label: "128 × 256", bm: 128, bn: 256 },
  { value: "16x128", label: "16 × 128", bm: 16, bn: 128 },
];

function WaveCalc() {
  const [t, setT] = useState("128x128");
  const [m, setM] = useState(4096);
  const [n, setN] = useState(4096);
  const tile = TILES.find((x) => x.value === t)!;
  const tm = Math.ceil(m / tile.bm), tn = Math.ceil(n / tile.bn);
  const tiles = tm * tn;
  const waves = tiles / SMS;
  const smUtil = tiles / (Math.ceil(waves) * SMS);
  const rowUse = m / (tm * tile.bm);
  const colUse = n / (tn * tile.bn);
  const intensity = (tile.bm * tile.bn) / (tile.bm + tile.bn); // FLOP per byte of A/B loaded, BF16
  const eff = smUtil * rowUse * colUse;
  return (
    <div>
      <Choice value={t} onChange={setT} label="Tile (BLOCK_M × BLOCK_N)" options={TILES.map((x) => ({ value: x.value, label: x.label }))} />
      <div className="mt-3 space-y-2">
        <Slider label="M (rows of the output: tokens in the batch)" value={m} min={16} max={8192} step={16} onChange={setM} />
        <Slider label="N (columns of the output)" value={n} min={256} max={16384} step={256} onChange={setN} />
      </div>
      <Stats items={[
        ["Output tiles", tiles.toLocaleString("en-US")],
        ["Waves over 132 SMs", waves.toFixed(2)],
        ["SM slots used", `${Math.round(smUtil * 100)}%`],
        ["Tile area holding real data", `${Math.round(rowUse * colUse * 100)}%`],
        ["Reuse: FLOP per byte loaded", intensity.toFixed(0)],
        ["Useful fraction of the work", `${Math.round(eff * 100)}%`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Simplified model: each of the 132 SMs works on one output tile at a time, so the GEMM runs in ceil(tiles / 132) waves. &ldquo;FLOP per byte loaded&rdquo; is BM·BN / (BM + BN) for BF16 inputs, a measure of how much
        each loaded byte is reused (bigger tiles reuse more). It ignores K, pipelining and the fact that small tiles can share an SM.
      </p>
    </div>
  );
}

const TRITON_TUNE = `@triton.autotune(
    configs=[
        triton.Config({"BLOCK_M": 128, "BLOCK_N": 256, "BLOCK_K": 64}, num_warps=8, num_stages=3),
        triton.Config({"BLOCK_M": 128, "BLOCK_N": 128, "BLOCK_K": 64}, num_warps=4, num_stages=4),
        triton.Config({"BLOCK_M": 64,  "BLOCK_N": 128, "BLOCK_K": 32}, num_warps=4, num_stages=4),
        triton.Config({"BLOCK_M": 16,  "BLOCK_N": 128, "BLOCK_K": 128}, num_warps=4, num_stages=5),
    ],
    key=["M", "N", "K"],        # re-tune whenever the shape changes; cache per shape
)
@triton.jit
def matmul_kernel(a_ptr, b_ptr, c_ptr, M, N, K, ...,
                  BLOCK_M: tl.constexpr, BLOCK_N: tl.constexpr, BLOCK_K: tl.constexpr):
    ...`;

export default function Chapter() {
  return (
    <>
      <p>
        Open a profile of an unoptimized PyTorch model on a GPU and you will see two kinds of kernel. A few big ones, the matrix multiplies and attention, do almost all the arithmetic. Then many small ones:
        add a bias, apply an activation, add the residual, normalise, cast to a lower precision. Each small kernel does almost no math, yet together they can take a large share of the time.
        Look at memory too and you will find intermediates that live for a microsecond holding hundreds of megabytes. And look at the big GEMM kernels: their tile sizes were chosen for some
        other shape than yours.
      </p>
      <p>
        These are the three places where ML compilers earn their keep. <strong>Fusion</strong> removes the trips to memory between small operations. <strong>Memory planning</strong> lets short-lived tensors
        share space. <strong>Autotuning</strong> picks the tile sizes by measuring rather than guessing. This chapter works through each one with real numbers, so that you can predict when a compiler will help
        and by how much.
      </p>

      <h2>Fusion: stop paying for the round trip</h2>
      <p>
        You met the idea in <em>Models as computational graphs</em>: an unfused elementwise kernel reads its whole input from HBM, does one cheap operation per element, and writes the whole result back, only for the
        next kernel to read it again. Recall from <em>The roofline model</em> that an operation doing about one FLOP per two bytes sits far below the H100&rsquo;s ridge of about 295 FLOP/byte, so its time is set
        entirely by bytes moved. Fewer bytes, less time.
      </p>
      <p>
        Here is the arithmetic for a real case. During prefill of 4,096 tokens in a model with hidden size 4,096, one activation tensor in BF16 is
        <Tex>{"4096 \\times 4096 \\times 2 = 32"}</Tex> MiB. Take a chain of four elementwise operations (say: add bias, apply an activation, multiply by a scale, add the residual). Unfused, that is four kernels,
        each reading one tensor and writing one: <Tex>{"8 \\times 32 = 256"}</Tex> MiB of traffic, about 80 µs at 3.35 TB/s. Fused, one kernel reads once, keeps each value in a register through all four
        operations, and writes once: 64 MiB, about 20 µs. Four times less traffic, four times faster.
      </p>

      <Figure caption="Drag the number of ops and the number of tokens, and switch between separate and fused kernels. At 4,096 tokens the time is all bytes, and fusing k ops saves about k×. Now drag tokens down to 1 (a decode step): the tensor is only 8 KiB, the bytes cost almost nothing, and the saving comes from launching one kernel instead of k.">
        <FusionCalc />
      </Figure>

      <p>
        That second regime matters for LLM serving. In decode, the activations are tiny, so each small kernel costs mostly its launch and the gap before the next one (recall <em>Launch overhead and CUDA graphs</em>).
        CUDA graphs shrink the launch cost but still run every kernel; fusion removes the kernels altogether. The two are complementary, which is why serving engines use both.
      </p>

      <h3>Four kinds of fusion</h3>
      <p>
        Not every fusion is a simple chain. Compilers distinguish a few patterns, in rough order of difficulty:
      </p>
      <DataTable
        head={["Kind", "Example", "What stays on chip", "Who does it"]}
        rows={[
          ["Elementwise chain (loop fusion)", "bias → GELU → scale → residual add", "each value, in a register", "every compiler, easily"],
          ["Reduction fusion", "RMSNorm, softmax: a row-wise sum feeding elementwise ops", "one row, in registers or shared memory", "every compiler, with care"],
          ["Epilogue / prologue fusion", "matmul then bias + activation + FP8 cast; or dequantize INT4 weights before the matmul", "the output tile (epilogue) or input tile (prologue)", "compilers with matmul templates; libraries like CUTLASS"],
          ["Algorithmic fusion", "attention as one kernel (FlashAttention)", "score tiles, with online softmax", "humans first; compilers only by pattern-matching to a hand kernel"],
        ]}
      />
      <p>
        Take <strong>RMSNorm</strong> as a worked reduction fusion. It computes <Tex>{"y = x \\,/\\, \\sqrt{\\operatorname{mean}(x^2) + \\epsilon} \\cdot g"}</Tex> for each row of 4,096 numbers. Written naively, that is five
        kernels: square, mean (a reduction), add ε and take the reciprocal square root, multiply, multiply by <Tex>{"g"}</Tex>. Counting full-tensor transfers: the square reads and writes (2), the mean reads (1, its output is tiny),
        the multiply reads <Tex>{"x"}</Tex> and writes (2), the multiply by <Tex>{"g"}</Tex> reads and writes (2): seven. A fused kernel gives each row to one thread block; the row is
        <Tex>{"4096 \\times 2 = 8"}</Tex> KiB, which fits easily on chip, so the block reads it once, reduces, scales, and writes once: two transfers, 3.5× less traffic.
      </p>
      <p>
        The <strong>epilogue</strong> case is the one that ties compilers to matmuls. A GEMM kernel finishes each output tile in registers; applying bias, activation and a cast right there, before the store, costs almost nothing.
        The <strong>prologue</strong> mirror image is how weight-only quantization gets its speed-up (recall <em>Running quantized models fast</em>): the INT4 weights are dequantized inside the matmul, never written out in BF16.
        And <strong>algorithmic</strong> fusion is where compilers stop: fusing attention required inventing online softmax (recall <em>FlashAttention</em>), a change to the math that no fusion pass would discover by itself.
      </p>

      <ImageSlot
        id="fusion-kinds"
        title="Four kinds of fusion, from easy to hard"
        brief={<>Four small panels in a row, each showing an HBM bar at the bottom (ochre) and a kernel box above it. (1) Elementwise chain: four tiny op circles inside one box, one arrow down from HBM and one up.
          (2) Reduction: a row of cells (blue) entering a box, a Σ symbol inside, then the same row leaving scaled; label &ldquo;one row = 8 KiB stays on chip&rdquo;. (3) Epilogue: a big matmul box with a small strip at its right edge
          labelled &ldquo;+bias, GELU, cast&rdquo; applied to the output tile before the store; mirrored small strip on its left labelled &ldquo;dequant INT4 (prologue)&rdquo;. (4) Algorithmic: an attention box containing QKᵀ → softmax → ·V with a
          star labelled &ldquo;needs online softmax&rdquo;. Below the row, an arrow from left to right labelled &ldquo;harder for a compiler to find on its own&rdquo;. The reader should notice the trend: easy patterns are automatic, the last one needed a new algorithm.</>}
      />

      <h3>When fusing is a bad idea</h3>
      <p>
        If fusion only ever helped, a compiler would fuse the whole model into one kernel. It cannot, and the reasons are useful to know:
      </p>
      <ul>
        <li><strong>A value with several consumers.</strong> If a GELU output feeds three later operations, the compiler can either write it once and read it three times, or <em>recompute</em> the GELU inside each consumer.
          Recomputing a cheap elementwise op is usually a win (compute is nearly free in a memory-bound kernel). Recomputing a matmul never is.</li>
        <li><strong>Incompatible iteration shapes.</strong> A matmul is computed tile by tile over a 2-D output; a softmax wants whole rows; a transpose wants columns. Fusing them means one kernel must
          walk the data in a way that suits both, and often there is none.</li>
        <li><strong>Register and shared-memory pressure.</strong> Every operation added to a kernel can add live values. Past a point, the kernel needs more registers per thread, fewer warps fit on each SM
          (recall <em>Occupancy and divergence</em>), latency hiding suffers, or values spill to slow memory. A fused kernel can be slower than two unfused ones.</li>
        <li><strong>Global dependencies.</strong> Top-k over a vocabulary, sorting, or anything that needs the complete result of one operation before the next can start, cannot be streamed tile by tile.</li>
      </ul>
      <p>
        So a compiler&rsquo;s fusion pass is a <em>partitioning</em> problem: cut the graph into groups, each group becoming one kernel, to minimise total bytes moved subject to these constraints. XLA and
        TorchInductor both use rule-based heuristics with a simple cost model (bytes saved versus risk) rather than an exact search.
      </p>

      <ImageSlot
        id="fusion-partition"
        title="A transformer block cut into fusion groups"
        brief={<>A vertical operator graph for one decoder block, about twelve nodes: RMSNorm → QKV matmul → RoPE → attention → O matmul → residual add → RMSNorm → gate/up matmul → SiLU·mul → down matmul → residual add.
          Draw rounded dashed outlines around fusion groups in different soft colours: {"{"}RMSNorm{"}"} alone or merged into the next matmul&rsquo;s prologue, {"{"}QKV matmul + RoPE epilogue{"}"}, {"{"}attention: hand kernel, grey lock icon{"}"},
          {"{"}O matmul + residual add + RMSNorm{"}"}, {"{"}gate/up matmul + SiLU·mul{"}"}, {"{"}down matmul + residual add{"}"}. Matmul nodes in clay, elementwise nodes in sage, attention in plum. Small ochre arrows to an HBM bar only at group boundaries.
          The reader should notice that each group becomes one kernel, and HBM is touched only where groups meet.</>}
      />

      <Quiz
        q="A fused kernel combines a GEMM with a long chain of elementwise ops in its epilogue. After fusing, the kernel is slower than the unfused version. Which explanation is most plausible?"
        choices={[
          "Fusion always increases HBM traffic",
          "The extra live values raised register use per thread, fewer warps fit per SM, and the GEMM's main loop lost the latency hiding it depended on",
          "Elementwise ops cannot run on the same SM as a matmul",
          "The GPU ran out of HBM capacity",
        ]}
        answer={1}
        explain={<>Fusion saves traffic but costs registers. A GEMM main loop is tuned for a particular register budget and occupancy; a heavy epilogue can push register use past a threshold, so fewer warps fit,
          or values spill to local memory. Compilers guard against this with limits on what they fuse into a GEMM, and autotuning (below) catches the cases the heuristics miss.</>}
      />

      <h2>Memory planning: let short-lived tensors share space</h2>
      <p>
        Fusion reduces the bytes that <em>move</em>. Memory planning reduces the bytes that must <em>exist</em> at once. Every intermediate tensor is needed only from the moment its producer writes it to the moment
        its last consumer reads it: its <strong>lifetime</strong>. Two tensors whose lifetimes do not overlap can use the same memory. Because the compiler sees the whole graph and (with static shapes) every size,
        it can work out all lifetimes and give every tensor a fixed offset in one big arena before the model ever runs. This is register allocation, but for tensors of hundreds of megabytes.
      </p>

      <h3>Worked example: one MLP block during prefill</h3>
      <p>
        Take the MLP of Llama 3 8B (hidden size 4,096, FFN size 14,336) processing a prompt of 8,192 tokens in BF16. Its tensors are:
      </p>
      <DataTable
        head={["Tensor", "Produced by", "Shape", "Size"]}
        rows={[
          ["x", "(input: the residual stream)", "8192 × 4096", "64 MiB"],
          ["xn", "RMSNorm(x)", "8192 × 4096", "64 MiB"],
          ["gate", "xn · W_gate", "8192 × 14336", "224 MiB"],
          ["up", "xn · W_up", "8192 × 14336", "224 MiB"],
          ["act", "SiLU(gate) × up", "8192 × 14336", "224 MiB"],
          ["down", "act · W_down", "8192 × 4096", "64 MiB"],
          ["out", "x + down", "8192 × 4096", "64 MiB"],
        ]}
      />
      <p>
        Now step through the six operations and list what must be alive during each one (its inputs, its output, and anything a later step still needs, like <code>x</code> for the residual):
      </p>
      <DataTable
        head={["Step", "Alive during the step", "Total"]}
        rows={[
          ["1. RMSNorm", "x, xn", "128 MiB"],
          ["2. gate matmul", "x, xn, gate", "352 MiB"],
          ["3. up matmul", "x, xn, gate, up", "576 MiB"],
          ["4. SiLU × up", "x, gate, up, act  (xn is dead)", "736 MiB"],
          ["5. down matmul", "x, act, down  (gate, up dead)", "352 MiB"],
          ["6. residual add", "x, down, out  (act dead)", "192 MiB"],
        ]}
      />
      <p>
        Without planning, each tensor gets its own buffer and keeps it: <Tex>{"64 \\times 4 + 224 \\times 3 = 928"}</Tex> MiB. Freeing each tensor after its last use lowers the peak to the largest row above,
        736 MiB, during step 4. Two more compiler tricks push it further:
      </p>
      <DataTable
        head={["Strategy", "Peak memory", "Peak happens at"]}
        rows={[
          ["One buffer per tensor, never reused", "928 MiB", "the end"],
          ["Reuse a buffer once its tensor is dead", "736 MiB", "step 4"],
          ["… and write act in place over gate (elementwise, same shape)", "576 MiB", "step 3"],
          ["… and fuse SiLU × up into the matmul epilogue (gate and up never stored)", "352 MiB", "steps 2–5"],
        ]}
      />
      <p>
        Notice how fusion and planning work together: the fused epilogue does not just save traffic, it deletes two 224 MiB tensors from existence. Now multiply by depth. Llama 3 8B has 32 layers. A naive
        allocator that kept every layer&rsquo;s intermediates around would need <Tex>{"32 \\times 928 \\approx 29"}</Tex> GiB, nearly twice the 16 GB of weights. A planner sees that layer 2 can reuse layer 1&rsquo;s space,
        so one layer&rsquo;s peak, a few hundred MiB, covers the whole model.
      </p>

      <ImageSlot
        id="lifetimes"
        title="Tensor lifetimes and the memory peak"
        brief={<>A chart with time on the x axis (six columns, labelled by the six steps) and memory on the y axis (0 to 928 MiB). Each tensor is a horizontal bar spanning the steps when it is alive, with height proportional
          to its size: x (64, blue, spans all steps), xn (64), gate, up, act (224 each, tall), down, out (64). Stack the bars so the total height in each column is the live memory; mark the tallest column (step 4, 736 MiB) with a red dashed line labelled &ldquo;peak&rdquo;.
          To the right, a second, smaller version of the chart for the fused-epilogue plan, with gate and up gone and the peak line at 352 MiB. The reader should notice that peak memory is set by overlapping lifetimes, not by the sum of all tensors.</>}
      />

      <p>
        How much does this matter for LLM inference? Weights and the KV cache are usually the big consumers, so activations look small, until the prompt gets long. Peak activation memory grows with the number of tokens
        in one forward pass, which is one reason serving engines cap it with <em>Chunked prefill and mixed batches</em>. On phones, every hundred MiB counts. And static plans have a second benefit: if every tensor has a fixed
        address, the whole forward pass can be captured as a CUDA graph and replayed with no allocator calls at all.
      </p>

      <h2>Autotuning: measure, don&rsquo;t guess</h2>
      <p>
        A compiler has now decided <em>which</em> kernels to generate. For each matmul-like kernel there remains a set of numbers that decide its speed: the tile sizes <code>BLOCK_M</code>, <code>BLOCK_N</code>,
        <code> BLOCK_K</code>, how many warps work on a tile, how many pipeline stages of asynchronous copies to keep in flight (recall <em>HBM controllers and async copy</em>), whether to split the K dimension across blocks.
        The best values depend on the exact shape and the exact chip, and they pull in opposite directions. The clearest example of the tension is tile size.
      </p>

      <h3>Why bigger tiles are not always better</h3>
      <p>
        From <em>Loop nests and tiling</em>: a bigger output tile reuses each loaded byte more. For a <Tex>{"B_M \\times B_N"}</Tex> tile in BF16, the work per byte loaded is about
        <Tex>{"B_M B_N / (B_M + B_N)"}</Tex> FLOP/byte: 32 for 64 × 64, 64 for 128 × 128, 85 for 128 × 256. So bigger tiles push a GEMM toward the compute roof.
      </p>
      <p>
        But an H100 SXM has 132 SMs, and the output is split into tiles that are dealt out to them in <strong>waves</strong>. Take a 2,048 × 1,024 output. With 128 × 256 tiles there are
        <Tex>{"16 \\times 4 = 64"}</Tex> tiles: one wave in which 68 of the 132 SMs sit idle, only 48% of the chip used. With 128 × 128 tiles there are 128 tiles, which keeps 97% busy. With 64 × 64 tiles, 512 tiles: 3.9 waves, 97% busy,
        but half the reuse of 128 × 128. Then shrink <Tex>{"M"}</Tex> to 16, a decode batch: a 128-row tile is now seven-eighths padding, which is why decode GEMMs use tiles with a small <code>BLOCK_M</code>, or split K to make more tiles.
        This last effect is called <Term tip="When the number of tiles is not a multiple of the number of SMs, the last wave runs partly empty, wasting a share of the chip.">wave quantization</Term>, and it is invisible until you count.
      </p>

      <Figure caption="Choose a tile and drag M and N. Start at 4,096 × 4,096 with 128 × 128 (about 7.8 waves, almost no waste). Set M = 2,048 and N = 1,024 and compare 128 × 256 with 128 × 128. Then drag M down to 16 and watch the tile area holding real data collapse unless you pick the 16 × 128 tile.">
        <WaveCalc />
      </Figure>

      <ImageSlot
        id="wave-quantization"
        title="Waves of tiles over 132 SMs"
        brief={<>Two rows of 132 small squares each (the SMs), drawn as a long strip wrapped into a 12 × 11 grid. Top row, &ldquo;128 × 256 tiles, 2048 × 1024 output: 64 tiles&rdquo;: 64 squares filled clay, 68 empty and grey, caption &ldquo;48% busy&rdquo;.
          Bottom, &ldquo;128 × 128 tiles: 128 tiles&rdquo;: 128 filled, 4 empty, caption &ldquo;97% busy&rdquo;. To the side, a small inset showing one output tile of 128 rows with only the top 16 rows shaded and the rest hatched,
          labelled &ldquo;M = 16: 87.5% of the tile is padding&rdquo;. The reader should notice that the best tile depends on the matrix shape, not only on the chip.</>}
      />

      <h3>The search loop</h3>
      <p>
        With several interacting choices, each tied to the shape, the reliable method is the one from TVM in the previous chapter: propose candidates, run them on the real device, keep the fastest, and remember it for that shape.
        Triton exposes this directly. You list candidate configurations and the arguments that define a shape; the first call with a new shape benchmarks every candidate and caches the winner:
      </p>
      <Code title="Triton's autotuner: candidates plus a cache key">{TRITON_TUNE}</Code>
      <p>
        The same loop appears everywhere, with different ways of keeping it cheap. cuBLAS mostly uses built-in heuristics to pick an algorithm and offers measured selection through cuBLASLt. XLA benchmarks
        candidate GEMM configurations when it compiles for a GPU. TVM&rsquo;s tuners use a learned cost model to discard most candidates before measuring. TorchInductor&rsquo;s <code>max-autotune</code> mode does it for the kernels
        it generates, which is covered in <em>torch.compile and Triton</em>.
      </p>
      <p>
        A back-of-envelope cost: a modest Triton search over 3 choices of <code>BLOCK_M</code>, 3 of <code>BLOCK_N</code>, 2 of <code>BLOCK_K</code>, 2 warp counts and 3 stage counts is 108 configurations.
        If each takes about a second to compile and a few milliseconds to benchmark, tuning one shape costs about two minutes. A model with 20 distinct GEMM shapes and 8 batch-size buckets has 160 shapes, more than five hours,
        which is why results are cached on disk, why searches are pruned, and why serving systems tune only for the shapes they will really see.
      </p>

      <Callout kind="warn" title="Autotuning pitfalls">
        A timing is only as good as the benchmark (recall <em>Benchmarking and MLPerf</em>): tune with warm-up, a flushed L2 cache, and clocks that match production, or the winner may lose in real use. Results are specific to the shape,
        the GPU model, and even the driver version, so a cache built on one machine can mislead on another. Split-K and different tile orders change the order of floating-point additions, so two configurations can differ in the last bits.
        And dynamic shapes multiply the work: every new shape is either another tuning run or a fall-back to a generic configuration.
      </Callout>

      <Analogy title="Fitting a suit">
        <p>
          A library kernel is a suit off the rack: cut for an average shape, wearable by everyone, perfect for no one. Autotuning is a tailor who has a dozen patterns, tries each one on <em>you</em>, and writes down
          which fitted best so the next suit is quick. It is worth it for clothes you wear every day (the GEMMs in every layer), not for a costume you wear once (a shape that appears once a day). Where it breaks: a tailor
          measures you once, but a GPU kernel can behave differently under a different load or temperature, so a good tuner measures under realistic conditions.
        </p>
      </Analogy>

      <h2>Where compilers win, and where they don&rsquo;t</h2>
      <p>
        Put the three together and you can predict a compiler&rsquo;s payoff. It wins big on the <strong>glue</strong>: chains of elementwise ops, normalizations, activations, casts, and epilogues on matmuls, which hand-writing would
        require a separate kernel for each combination. It wins on <strong>memory</strong> wherever shapes are known. It wins on <strong>matching kernels to shapes</strong> by tuning.
      </p>
      <p>
        It does not, today, beat the best hand-written kernels on the heavy hitters: attention, low-precision GEMMs on the newest tensor cores, grouped GEMMs for mixture-of-experts. Those depend on algorithmic changes
        (online softmax), on hardware features that compilers support late (warp specialization, TMA), or on months of expert tuning. So production LLM engines use a mix. vLLM, for example, runs the model through
        <code> torch.compile</code> to fuse the glue and captures CUDA graphs, while calling hand-written kernels for attention and for quantized GEMMs.
      </p>

      <ImageSlot
        id="compiler-vs-hand"
        title="Who writes which kernel in a modern LLM engine"
        brief={<>One decode step drawn as a horizontal timeline of kernels (like an Nsight trace), about fifteen blocks. Colour each block by who produced it: sage for &ldquo;compiler-generated (fused glue: norms, RoPE, residuals, activations, casts)&rdquo;,
          clay for &ldquo;hand-written / library (attention, GEMMs, MoE)&rdquo;. The clay blocks are wide, the sage blocks narrow but numerous. Above the timeline, a faint &ldquo;before fusion&rdquo; version with three times as many narrow sage blocks and gaps between them.
          The reader should notice that the compiler&rsquo;s job is to shrink the many small blocks and the gaps, while the few big blocks come from experts.</>}
      />

      <Picture>
        <p>
          Picture the forward pass as a delivery route. Fusion means making fewer trips to the warehouse (HBM): load once, do every job, return once. Memory planning means parking each van in a space that another van just left,
          so the car park (memory) can be small. Autotuning means test-driving a dozen routes for each delivery address and remembering the fastest. The compiler does all three automatically for the small, routine deliveries;
          the few huge deliveries still get a hand-planned route.
        </p>
      </Picture>

      <Quiz
        q="A decode step at batch size 1 runs 300 tiny kernels, each moving a few KiB. A teammate proposes fusing them down to 60 kernels. Roughly what speed-up should you expect on that part of the step, and why?"
        choices={[
          "None: the bytes moved are the same",
          "About 5×, because at these sizes each kernel's time is dominated by launch and gap overhead, not by bytes",
          "About 300×, because fusion removes all memory traffic",
          "It will be slower, because fused kernels use more registers",
        ]}
        answer={1}
        explain={<>With a few KiB per kernel, moving the bytes takes nanoseconds; each kernel costs a few microseconds of launch and gap. Going from 300 to 60 kernels removes about four-fifths of that overhead, so roughly 5×.
          CUDA graphs would cut the per-kernel overhead further; fusion and graphs stack.</>}
      />

      <Recap
        items={[
          <>Fusion keeps intermediates on chip: for memory-bound chains the speed-up tracks the cut in bytes (k ops: about k×), and at decode sizes it also removes launch overhead.</>,
          <>Fusion comes in four kinds (elementwise, reduction, epilogue/prologue, algorithmic); the last one, like FlashAttention, needed a new algorithm that compilers do not invent.</>,
          <>Fusion is limited by multiple consumers, mismatched iteration shapes, register pressure and global dependencies, so compilers partition the graph with heuristics.</>,
          <>Memory planning reuses buffers across non-overlapping lifetimes: one Llama 3 8B MLP block at 8,192 tokens drops from 928 MiB to 736, and to 352 MiB with in-place writes and epilogue fusion.</>,
          <>Autotuning measures candidate configurations per shape and caches the winner, because tile reuse and wave quantization pull in opposite directions and the balance depends on shape and chip.</>,
        ]}
      />
      <p>Next: <em>torch.compile and Triton</em>, how PyTorch packages graph capture, fusion and autotuning into one call, and how Triton lets you write the tile-level kernels yourself.</p>
    </>
  );
}
