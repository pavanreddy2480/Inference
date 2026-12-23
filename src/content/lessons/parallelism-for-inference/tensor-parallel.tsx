"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term,
  Analogy, Picture, Recap, Quiz, Stats, Choice, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * The one widget: decode step time of Llama 3 70B (BF16) on H100s under TP.
 * Bandwidth-bound estimate: (weights + KV read per GPU) / HBM bandwidth,
 * plus 160 all-reduces of (assumed latency + ring bandwidth term).
 * ------------------------------------------------------------------------- */
const W_GB = 141.2;          // 70.6B params × 2 bytes
const HBM = 3.35e12;         // B/s
const NVL = 450e9;           // B/s per direction
const KV_TOK = 327680;       // bytes per token, all 8 KV heads, BF16
const RESERVE = 8;           // GB per GPU kept for activations, CUDA graphs, buffers (assumed)

function TpCalc() {
  const [tp, setTp] = useState<1 | 2 | 4 | 8>(4);
  const [batch, setBatch] = useState(16);
  const [ctx, setCtx] = useState(4096);
  const [arUs, setArUs] = useState(10);
  const wPer = W_GB / tp;
  const kvPerTokGpu = KV_TOK / tp; // 8 KV heads divide evenly up to TP 8
  const kvGb = (batch * ctx * kvPerTokGpu) / 1e9;
  const used = wPer + kvGb + RESERVE;
  const fits = used <= 80;
  const readMs = ((wPer + kvGb) * 1e9) / HBM * 1e3;
  const msg = batch * 8192 * 2;
  const oneAr = tp === 1 ? 0 : arUs * 1e-6 + ((2 * (tp - 1)) / tp) * msg / NVL;
  const commMs = oneAr * 160 * 1e3;
  const step = readMs + commMs;
  return (
    <div>
      <Choice label="Tensor-parallel degree" value={tp} onChange={setTp} options={[1, 2, 4, 8].map((v) => ({ value: v as 1 | 2 | 4 | 8, label: `TP ${v}` }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Requests decoding together (batch)" value={batch} min={1} max={256} onChange={setBatch} />
        <Slider label="Average context per request" value={ctx} min={256} max={32768} step={256} onChange={setCtx} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Fixed cost per all-reduce (assumed)" value={arUs} min={2} max={40} onChange={setArUs} format={(v) => `${v} µs`} />
      </div>
      <Stats items={[
        ["Weights per GPU", `${wPer.toFixed(1)} GB`],
        ["Memory per GPU", fits ? `${used.toFixed(0)} of 80 GB` : `${used.toFixed(0)} GB: does not fit`],
        ["HBM reads per step", fits ? `${readMs.toFixed(2)} ms` : "n/a"],
        ["160 all-reduces", fits ? `${commMs.toFixed(2)} ms` : "n/a"],
        ["Step time", fits ? `${step.toFixed(2)} ms` : "n/a"],
        ["Each user sees", fits ? `${(1000 / step).toFixed(0)} tok/s` : "n/a"],
        ["Server output", fits ? `${((1000 / step) * batch).toFixed(0)} tok/s` : "n/a"],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Rough model: H100 SXM, 3.35 TB/s HBM, 450 GB/s NVLink each way, BF16 weights and KV cache, {RESERVE} GB per GPU reserved for everything else.
        Ignores compute time, which is small in decode at these batch sizes, and assumes reads reach peak bandwidth.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Llama 3 70B in BF16 is about 141 GB of weights. The largest H100 holds 80 GB, so the model does not fit on one GPU at all. And even on a GPU big
        enough to hold it, it would be slow: recall from <em>Why decode is memory-bound</em> that each decode step reads every weight once, and 141 GB at
        3.35 TB/s takes about 42 ms. That caps one user at roughly 24 tokens per second, no matter how fast the arithmetic is.
      </p>
      <p>
        <strong>Tensor parallelism</strong> (TP) attacks both problems at once. It cuts every weight matrix of every layer into slices and gives each GPU
        one slice. With eight GPUs, each stores and reads only 17.6 GB, and all eight read <em>at the same time</em>, so a step takes closer to 5 ms than 42.
        The price is that the GPUs must combine their partial results on every layer, using the all-reduce from <em>Collectives and NCCL</em>.
      </p>
      <p>
        By the end of this chapter you will be able to split a matrix multiply by hand, explain why a transformer layer needs exactly two all-reduces,
        work out what each GPU holds for a real model, estimate how fast a TP deployment decodes, and say when adding more GPUs stops helping.
      </p>

      <h2>Splitting one matrix multiply</h2>
      <p>
        Everything in a transformer layer is a matrix multiply, so start with one. Take a row vector <Tex>{"x"}</Tex> with four numbers (one token’s
        activations) and a 4 × 4 weight matrix <Tex>{"W"}</Tex>:
      </p>
      <Tex block>{"x = [1,\\;2,\\;3,\\;4], \\qquad W = \\begin{bmatrix} 1 & 0 & 2 & 1 \\\\ 0 & 1 & 1 & 2 \\\\ 1 & 1 & 0 & 1 \\\\ 2 & 0 & 1 & 0 \\end{bmatrix}"}</Tex>
      <p>
        Each output number is <Tex>{"x"}</Tex> dotted with one column of <Tex>{"W"}</Tex>. The first column gives 1·1 + 2·0 + 3·1 + 4·2 = 12, and
        altogether <Tex>{"y = xW = [12,\\;5,\\;8,\\;8]"}</Tex>. Now share the work between two GPUs. There are exactly two natural ways to cut
        <Tex>{" W "}</Tex>, and they behave very differently.
      </p>
      <h3>Cut by columns</h3>
      <p>
        Give GPU 0 the first two columns and GPU 1 the last two. Both GPUs need the whole of <Tex>{"x"}</Tex>. GPU 0 computes the first two outputs,
        <Tex>{" [12, 5]"}</Tex>; GPU 1 computes the last two, <Tex>{"[8, 8]"}</Tex>. Each GPU ends up with a different, <em>finished</em> part of the answer.
        If someone needs the whole <Tex>{"y"}</Tex>, the GPUs glue their parts together with an all-gather, but often nobody needs it yet. This is a{" "}
        <strong>column-parallel</strong> layer.
      </p>
      <h3>Cut by rows</h3>
      <p>
        Now give GPU 0 the first two <em>rows</em> of <Tex>{"W"}</Tex> and GPU 1 the last two. Row <Tex>{"i"}</Tex> of <Tex>{"W"}</Tex> is only ever multiplied by
        <Tex>{" x_i"}</Tex>, so GPU 0 needs only <Tex>{"[1, 2]"}</Tex> and GPU 1 only <Tex>{"[3, 4]"}</Tex>. Each computes a full-length vector:
      </p>
      <Tex block>{"\\text{GPU 0: } 1\\cdot[1,0,2,1] + 2\\cdot[0,1,1,2] = [1,2,4,5] \\qquad \\text{GPU 1: } 3\\cdot[1,1,0,1] + 4\\cdot[2,0,1,0] = [11,3,4,3]"}</Tex>
      <p>
        Neither is the answer, but their sum is: <Tex>{"[1,2,4,5] + [11,3,4,3] = [12,5,8,8]"}</Tex>. Each GPU holds a full-size <em>partial sum</em>, and
        the GPUs must add them with an all-reduce. This is a <strong>row-parallel</strong> layer.
      </p>
      <ImageSlot
        id="tp-column-vs-row"
        title="Two ways to split y = xW across two GPUs"
        brief={<>Two panels using the exact numbers above. Left, “column split”: x = [1,2,3,4] copied to both GPUs; W drawn as a 4×4 grid with columns 1–2 tinted clay (GPU 0) and columns 3–4 tinted blue (GPU 1); outputs GPU 0 → [12, 5], GPU 1 → [8, 8], shown as two finished halves side by side (“concatenate”). Right, “row split”: x split into [1,2] (GPU 0) and [3,4] (GPU 1); W with rows 1–2 clay and rows 3–4 blue; outputs [1,2,4,5] and [11,3,4,3] stacked, with a “+” and a sage result [12,5,8,8] labelled “all-reduce”. The reader should notice: column split gives finished pieces, row split gives full-size partial sums that must be added.</>}
      />
      <p>
        Notice the neat fit between the two. A column-parallel layer leaves each GPU with a slice of the output; a row-parallel layer wants each GPU to
        start with a slice of the input. Put a column-parallel layer first and a row-parallel layer right after it, and the slices line up with no
        communication in between.
      </p>

      <h2>The Megatron trick: one MLP, one all-reduce</h2>
      <p>
        That observation is the whole idea behind <strong>Megatron-LM</strong> (Shoeybi et al., 2019), the paper that made tensor parallelism standard.
        Recall from <em>MLP blocks, norms and residuals</em> that a transformer MLP is two matrix multiplies with a non-linear function between them:
        <Tex>{" Y = \\sigma(XW_1)\\,W_2"}</Tex>. Megatron splits <Tex>{"W_1"}</Tex> by columns and <Tex>{"W_2"}</Tex> by rows:
      </p>
      <ol>
        <li>Every GPU has the full input <Tex>{"X"}</Tex> (one row per token in the batch).</li>
        <li>Each GPU multiplies by its column slice of <Tex>{"W_1"}</Tex> and gets its own slice of the hidden features. No communication.</li>
        <li>
          Each GPU applies the activation <Tex>{"\\sigma"}</Tex> to its own slice. This works because the activation acts on each number separately.
          No communication.
        </li>
        <li>Each GPU multiplies its hidden slice by its row slice of <Tex>{"W_2"}</Tex> and gets a full-size partial output. No communication.</li>
        <li>One all-reduce adds the partial outputs. Every GPU now holds the full <Tex>{"Y"}</Tex>, ready for the next block.</li>
      </ol>
      <p>
        Why not the other order, rows first? Then step 2 would produce partial sums, and the activation would have to be applied to partial sums. That is
        wrong: <Tex>{"\\sigma(a+b) \\neq \\sigma(a) + \\sigma(b)"}</Tex> for any non-linear <Tex>{"\\sigma"}</Tex>. You would need an extra all-reduce
        before the activation. Columns first is what makes the middle of the block free.
      </p>
      <p>
        Llama-style models use a gated MLP (SwiGLU) with three matrices: <code>gate</code> and <code>up</code> both read the input, and <code>down</code>{" "}
        produces the output. The rule is the same: <code>gate</code> and <code>up</code> are split by columns (the same columns, so each GPU can multiply its
        slices together), <code>down</code> by rows.
      </p>
      <ImageSlot
        id="tp-megatron-mlp"
        title="A tensor-parallel MLP on two GPUs"
        brief={<>Two horizontal lanes, “GPU 0” and “GPU 1”. Each lane: X (full copy, blue) → “× W_gate, W_up (left/right half of columns)” (clay) → “SiLU · multiply (local)” (ochre) → “× W_down (top/bottom half of rows)” (plum) → “partial Y”. Between the two lanes at the end, a double arrow labelled “all-reduce (add)” leading to a sage box “Y, full, on both GPUs”. Mark the three middle arrows “no communication”. For Llama 3 70B at TP 2 label the shapes: gate/up 8192 × 14336 per GPU, down 14336 × 8192 per GPU. The reader should notice that the only exchange is at the very end.</>}
      />

      <h2>Attention splits by heads</h2>
      <p>
        Attention is even more natural to split. Recall from <em>Multi-head attention</em> that the heads work independently: each head has its own slice
        of the query, key and value projections, and the heads only meet in the output projection <Tex>{"W_O"}</Tex>, which mixes their results. So:
      </p>
      <ul>
        <li>The Q, K and V projections are <strong>column-parallel</strong>: each GPU’s columns are exactly the columns of its own heads.</li>
        <li>Each GPU runs attention for its heads only, on its own part of the KV cache. No communication.</li>
        <li>The output projection <Tex>{"W_O"}</Tex> is <strong>row-parallel</strong>, producing partial sums, followed by one all-reduce.</li>
      </ul>
      <p>
        Take Llama 3 70B with TP 8. It has 64 query heads and, because it uses grouped-query attention (recall <em>MHA, MQA and GQA</em>), only 8 key-value
        heads, each shared by a group of 8 query heads. TP 8 gives each GPU 8 query heads and the 1 KV head they share. The groups line up perfectly.
      </p>
      <p>
        This has a bonus that is easy to miss: <strong>the KV cache is split too</strong>. Each GPU stores keys and values only for its own KV head. Llama 3
        70B needs about 320 KiB of KV cache per token in BF16 (recall <em>The KV cache</em>); with TP 8, each GPU stores 40 KiB of it. The catch comes when TP
        is larger than the number of KV heads. At TP 16 there are only 8 KV heads for 16 GPUs, so each KV head must be copied onto two GPUs, and the KV
        cache per GPU stops shrinking. The TP degree should divide the number of KV heads (or be a multiple that you are willing to pay for with copies).
      </p>
      <ImageSlot
        id="tp-attention-heads"
        title="Llama 3 70B attention on 8 GPUs: heads dealt out like cards"
        brief={<>Eight GPU columns side by side. In each column: a stack of 8 small query-head tiles (clay) above 1 KV-head tile (blue), with the KV-head tile connected to all 8 query tiles of its column (“one GQA group”). Under each column, a slim cylinder labelled “KV cache: 40 KiB / token”. At the bottom, all eight columns feed a row-split W_O, then one bar labelled “all-reduce”. A small inset to the side: “TP 16: 16 GPUs but only 8 KV heads, so each KV head is duplicated”, drawn as two columns sharing one copied blue tile. The reader should notice that heads, and the KV cache, divide evenly up to TP 8.</>}
      />

      <h2>What each GPU holds, and what it says</h2>
      <p>
        Now put a whole layer together. Each transformer layer has an attention block and an MLP block, and each block ends in a row-parallel matrix and
        one all-reduce. So a layer costs <strong>two all-reduces</strong>, and Llama 3 70B with 80 layers needs <strong>160 per decode step</strong>, plus one or
        two around the embedding table and the output layer (which are split by vocabulary). Here is what one of the eight GPUs holds in each layer at TP 8:
      </p>
      <DataTable
        head={["Matrix", "Full shape", "Split", "Shape on each GPU (TP 8)"]}
        rows={[
          ["W_Q", "8192 × 8192", "columns (heads)", "8192 × 1024 (8 query heads × 128)"],
          ["W_K, W_V", "8192 × 1024 each", "columns (heads)", "8192 × 128 each (1 KV head)"],
          ["W_O", "8192 × 8192", "rows", "1024 × 8192 → all-reduce"],
          ["W_gate, W_up", "8192 × 28672 each", "columns", "8192 × 3584 each"],
          ["W_down", "28672 × 8192", "rows", "3584 × 8192 → all-reduce"],
          [<strong key="t">Per layer</strong>, "≈ 856 M parameters", "", <strong key="t2">≈ 107 M parameters (≈ 214 MB in BF16)</strong>],
        ]}
      />
      <p>
        Each all-reduce carries one 8,192-value activation vector per token in the batch: 16 KiB per token in BF16. At batch 8 that is 128 KiB, exactly the
        decode-sized message from <em>Collectives and NCCL</em>, which sits on the latency-bound part of the curve.
      </p>
      <p>
        This is not pseudocode invented for teaching; it is how real engines are written. vLLM’s Llama model is built from parallel layer classes that
        hide the split and the all-reduce:
      </p>
      <Code title="the MLP of a Llama model in vLLM (simplified)">{`class LlamaMLP(nn.Module):
    def __init__(self, hidden_size, intermediate_size):
        super().__init__()
        # gate and up, split by columns: each GPU gets 1/TP of the 28,672 features
        self.gate_up_proj = MergedColumnParallelLinear(
            hidden_size, [intermediate_size] * 2, bias=False)
        # down, split by rows; it all-reduces its output before returning
        self.down_proj = RowParallelLinear(
            intermediate_size, hidden_size, bias=False)
        self.act_fn = SiluAndMul()          # silu(gate) * up, on the local slice

    def forward(self, x):
        gate_up, _ = self.gate_up_proj(x)   # no communication
        x = self.act_fn(gate_up)            # no communication
        x, _ = self.down_proj(x)            # one all-reduce
        return x`}</Code>
      <p>
        The attention block uses <code>QKVParallelLinear</code> (column-parallel, cut along head boundaries) and a <code>RowParallelLinear</code> for the output
        projection; the embedding and output layers use <code>VocabParallelEmbedding</code> and <code>ParallelLMHead</code>. Starting such a server takes one flag:
      </p>
      <Code title="serving Llama 3.1 70B with tensor parallelism on 4 GPUs">{`vllm serve meta-llama/Llama-3.1-70B-Instruct --tensor-parallel-size 4

# SGLang equivalent
python -m sglang.launch_server --model-path meta-llama/Llama-3.1-70B-Instruct --tp 4`}</Code>
      <ImageSlot
        id="tp-decode-step-timeline"
        title="One decode step at TP 8: compute, then talk, 160 times"
        brief={<>A horizontal timeline for one GPU across one decode step of Llama 3 70B (about 7 ms). Draw it as 80 repeating layer units; zoom into two of them: [attention compute, blue] [all-reduce sliver, clay] [MLP compute, blue] [all-reduce sliver, clay]. Label compute blocks “read 214 MB of weights / layer ≈ 64 µs” and slivers “all-reduce ≈ 10 µs”. Below, the whole step as a single bar split into “weight reads ≈ 5.3 ms” (blue) and “160 all-reduces ≈ 1.6 ms” (clay). The reader should notice that communication is a fixed slice of every layer that does not shrink when you add GPUs.</>}
      />

      <h2>How fast does it go?</h2>
      <p>
        Now estimate a decode step. Each GPU reads its share of the weights (and of the KV cache) from its own HBM, all GPUs in parallel. Then there are the 160
        all-reduces, which happen one after another because each layer needs the previous one’s result. Assuming each all-reduce costs about 10 µs on
        NVLink with NCCL (a round, assumed number for small messages):
      </p>
      <Tex block>{"T_{\\text{step}} \\approx \\frac{\\text{weights} / N + \\text{KV read per GPU}}{\\text{HBM bandwidth}} + 160 \\times t_{\\text{all-reduce}}"}</Tex>
      <p>For one user with a short context, the KV term is small. Work it out on H100s:</p>
      <DataTable
        head={["", "Weights per GPU", "Weight read", "All-reduces", "Step", "Tokens/s for one user"]}
        rows={[
          ["TP 1", "141 GB", "does not fit", "", "", ""],
          ["TP 2", "70.6 GB", "21.1 ms", "1.6 ms", "22.7 ms", "≈ 44"],
          ["TP 4", "35.3 GB", "10.5 ms", "1.6 ms", "12.1 ms", "≈ 83"],
          ["TP 8", "17.6 GB", "5.3 ms", "1.6 ms", "6.9 ms", "≈ 145"],
        ]}
      />
      <p>
        Going from TP 4 to TP 8 doubles the GPUs but speeds a token up by only 1.75×, because the weight read halves and the all-reduces do not. The
        communication slice is a fixed tax per token: 160 small messages, each paying the latency you met in the last chapter.
      </p>
      <Figure caption="Start at TP 4, batch 16. Switch to TP 8 and notice the step time drops less than half. Raise the all-reduce cost to 30 µs and watch TP 8’s advantage shrink. Then try TP 2 with a long context: it runs out of memory almost immediately.">
        <TpCalc />
      </Figure>
      <h3>The hidden win: room for the KV cache</h3>
      <p>
        The calculator shows something the speed table does not. TP 2 barely fits the weights: 70.6 GB on an 80 GB GPU leaves almost nothing for the KV cache.
        Take each GPU, subtract the weights and about 8 GB for activations and buffers (an assumed figure), and see how many tokens of KV cache the whole group can hold:
      </p>
      <DataTable
        head={["", "GPUs", "Free per GPU", "Free in total", "KV cache capacity (320 KiB / token)"]}
        rows={[
          ["TP 2", "2", "≈ 1.4 GB", "≈ 2.8 GB", "≈ 8,500 tokens: one or two conversations"],
          ["TP 4", "4", "≈ 36.7 GB", "≈ 147 GB", "≈ 450,000 tokens"],
          ["TP 8", "8", "≈ 54.4 GB", "≈ 435 GB", "≈ 1.3 million tokens"],
        ]}
      />
      <p>
        Doubling from two to four GPUs multiplies the KV capacity by about fifty. That decides how many requests can decode together, and recall from <em>Why
        batching works</em> that the batch size is what turns an expensive weight read into many tokens. In practice, the TP degree is often chosen as much for
        memory as for speed.
      </p>
      <Callout>
        Tensor parallelism divides the weights, the weight-read time and the KV cache by the number of GPUs, so each token gets faster and more requests fit.
        It pays with two all-reduces per layer on the critical path of every token, a cost that does not shrink as you add GPUs.
      </Callout>

      <h2>Where tensor parallelism stops paying</h2>
      <p>Four limits decide how far you can push TP.</p>
      <ul>
        <li>
          <strong>Communication does not shrink.</strong> Weight time falls as <Tex>{"1/N"}</Tex>; the all-reduce count stays at 160 and each one gets a bit slower
          as <Tex>{"N"}</Tex> grows. Eventually the fixed tax dominates.
        </li>
        <li>
          <strong>Matrices get skinny.</strong> At TP 8, Llama 3 8B’s <code>down</code> slice is only 1,792 × 4,096. Small matrices make small kernels, and in prefill
          (where you are compute-bound) a GPU runs thin GEMMs less efficiently than fat ones (recall <em>Optimizing GEMM</em>).
        </li>
        <li>
          <strong>Heads must divide.</strong> The TP degree has to split the attention heads evenly, and beyond the number of KV heads the KV cache is copied rather than split.
        </li>
        <li>
          <strong>It needs NVLink.</strong> 160 latency-bound messages per token are tolerable at a few microseconds each inside one server. Across servers,
          over InfiniBand at about 50 GB/s and several times the latency, they are not. TP stays inside the NVLink domain from <em>NVLink, NVSwitch and MIG</em>: eight
          GPUs in an HGX server, or up to 72 in an NVL72 rack.
        </li>
      </ul>
      <p>
        Prefill shows the bandwidth side of the same story. A 2,000-token prompt makes each all-reduce carry 2,000 × 16 KiB ≈ 33 MB. On a TP 8 ring that is
        about 1.75 × 33 MB ÷ 450 GB/s ≈ 127 µs, times 160 ≈ 20 ms, against roughly 70 ms of arithmetic for the prompt (2 × 70.6 B × 2,000 FLOPs on eight H100s
        at about half their dense BF16 peak). Left unhidden, communication adds almost a third to prefill.
      </p>
      <Analogy title="A team proofreading one long document">
        <p>
          Eight editors each take one-eighth of every page, so the document is read eight times faster. But after every page they have to stop and merge their
          corrections before anyone can turn to the next page. Small pages (decode) are mostly merging; huge pages (prefill) are mostly reading, but the merge
          is a bigger pile of paper. And the editors must sit in the same room: if half of them were across town, every merge would be a phone call.
        </p>
      </Analogy>
      <h3>Tensor parallelism or more copies?</h3>
      <p>
        For a model that fits on one GPU, TP is a latency tool, not a throughput tool. Llama 3 8B in BF16 is about 16 GB. On one H100 a batch-1 step reads it in
        about 4.8 ms. At TP 8 each GPU reads 2 GB in 0.6 ms, plus 64 all-reduces (32 layers × 2) at about 10 µs each, about 1.2 ms in total: each user sees tokens
        about four times faster, using eight times the GPUs. Eight independent copies (<strong>data parallelism</strong>, eight replicas each serving its own
        requests) would serve far more users in total, because no time goes to communication. Choose TP when each user must get tokens faster, or when the
        model or its KV cache does not fit; choose replicas when you need more total throughput.
      </p>
      <Quiz
        q="A 70B model runs at TP 4 on H100s. You move to TP 8. Which of these does NOT get divided by two?"
        choices={["Weight bytes each GPU reads per step", "KV cache each GPU stores per token", "The number of all-reduces per decode step", "Weight memory per GPU"]}
        answer={2}
        explain="Weights, weight reads and the (head-split) KV cache all halve per GPU. The number of all-reduces is fixed by the model: two per layer, 160 for 80 layers, at any TP degree. That is why the speed-up from TP 4 to TP 8 is less than 2×."
      />

      <h2>Making the communication cheaper</h2>
      <p>Because TP communication sits on the critical path, engines attack it from several sides:</p>
      <ul>
        <li>
          <strong>Faster small all-reduces.</strong> Custom one-shot and two-shot kernels inside an NVLink server, and NVLink SHARP on NVSwitch systems, cut the
          per-call latency (see <em>Collectives and NCCL</em>).
        </li>
        <li>
          <strong>Fusion.</strong> The all-reduce, the residual add and the next RMSNorm become one kernel, saving launches and HBM round-trips.
        </li>
        <li>
          <strong>Sequence parallelism.</strong> Megatron’s follow-up work replaces each all-reduce with its two halves, a reduce-scatter and an all-gather.
          Between them, each GPU holds only its share of the <em>tokens</em>, so the norms and residual adds run on <Tex>{"1/N"}</Tex> of the data. The bytes moved
          are the same; the work in between shrinks. It helps most in prefill, where there are many tokens.
        </li>
        <li>
          <strong>Overlap.</strong> Split the matrix multiply into pieces and send the first piece’s result while computing the next. PyTorch calls a version of this
          <Term tip="Splits a matrix multiply into chunks so that the collective for one chunk runs while the next chunk computes."> async TP</Term>; it helps prefill much more
          than decode, where there is little compute to hide behind.
        </li>
      </ul>
      <ImageSlot
        id="tp-scaling-bars"
        title="Why TP returns diminish: weight time shrinks, communication does not"
        brief={<>Four stacked horizontal bars for Llama 3 70B decode on H100, batch 1: TP 1 (crossed out, “does not fit: 141 GB”), TP 2 (21.1 ms blue + 1.6 ms clay), TP 4 (10.5 + 1.6), TP 8 (5.3 + 1.6). Blue = weight reads, clay = 160 all-reduces at 10 µs. Next to each bar the tokens/s for one user: 44, 83, 145. A dashed line shows the “perfect scaling” length for TP 8 (2.6 ms if communication were free). The reader should notice that the clay segment stays the same width while the blue shrinks, so the clay share grows from 7% to 23%.</>}
      />
      <Picture>
        <p>
          Picture eight GPUs standing in a row, each holding one vertical strip of every weight matrix. A token’s activation vector is handed to all of them;
          each multiplies by its strip, and twice per layer they huddle for an instant to add up what they found. The strips make each GPU’s reading eight times
          shorter; the huddles are the fixed price of working as one.
        </p>
      </Picture>
      <Quiz
        q="Why does Megatron split the first MLP matrix by columns and the second by rows, rather than the other way round?"
        choices={[
          "Column splits use less memory",
          "Columns first leaves each GPU with finished hidden features, so the non-linear activation can run locally; rows first would leave partial sums, which need an all-reduce before the activation",
          "Rows first would need no communication at all",
          "GPUs can only multiply column slices",
        ]}
        answer={1}
        explain="An activation applied to a partial sum is not the activation of the full sum: σ(a+b) ≠ σ(a)+σ(b). Columns first gives each GPU complete hidden features to activate on its own, and the row-split second matrix then consumes exactly those features, leaving one all-reduce at the end."
      />

      <Recap items={[
        <>A column-split matrix gives each GPU finished slices of the output; a row-split matrix gives full-size partial sums that need an all-reduce.</>,
        <>Megatron pairs column-then-row in the MLP and splits attention by heads, so each transformer layer needs exactly two all-reduces: 160 per token for Llama 3 70B.</>,
        <>TP divides weights, weight-read time and the head-split KV cache by the number of GPUs; the extra room for KV cache often matters as much as the speed.</>,
        <>The all-reduces are small, latency-bound and do not shrink with more GPUs, so returns diminish and TP stays inside one NVLink domain.</>,
        <>For a model that fits on one GPU, TP buys lower latency per user; independent replicas buy more total throughput.</>,
      ]} />
      <p>Next: <em>Pipeline and expert parallelism</em>, the splits you use when a model outgrows one NVLink domain or is built from many experts.</p>
    </>
  );
}
