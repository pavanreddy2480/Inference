"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Llama 3 8B shapes: (d_in + d_out) for each linear layer LoRA can attach to.
 * q 4096→4096, k 4096→1024, v 4096→1024, o 4096→4096; gate/up 4096→14336, down 14336→4096.
 * ------------------------------------------------------------------------- */
const LAYERS = 32;
const ATTN_SUM = (4096 + 4096) + (4096 + 1024) + (4096 + 1024) + (4096 + 4096); // 26,624
const MLP_SUM = 3 * (4096 + 14336); // 55,296
const BASE_BYTES = 16.06e9; // 8.03B params in BF16
const BW = 3.35e12; // H100 SXM HBM3

function adapterBytes(rank: number, all: boolean) {
  return rank * (ATTN_SUM + (all ? MLP_SUM : 0)) * LAYERS * 2;
}
const mb = (b: number) => `${(b / 1e6).toFixed(1)} MB`;

/* Widget 1: the size of one adapter. */
function AdapterSize() {
  const [rank, setRank] = useState(16);
  const [all, setAll] = useState<"attn" | "all">("attn");
  const b = adapterBytes(rank, all === "all");
  return (
    <div>
      <Choice value={all} onChange={setAll} options={[{ value: "attn", label: "Attention projections only (q, k, v, o)" }, { value: "all", label: "All linear layers (+ MLP)" }]} />
      <div className="mt-3"><Slider label="LoRA rank r" value={rank} min={4} max={128} step={4} onChange={setRank} /></div>
      <Stats items={[
        ["Adapter parameters", `${(b / 2 / 1e6).toFixed(1)} M`],
        ["Adapter size (BF16)", mb(b)],
        ["Base model (BF16)", "16.06 GB"],
        ["Adapter / base", `${((b / BASE_BYTES) * 100).toFixed(2)}%`],
      ]} />
    </div>
  );
}

/* Widget 2: extra bytes per decode step when a batch mixes adapters. */
function MixedBatchCost() {
  const [distinct, setDistinct] = useState(8);
  const [rank, setRank] = useState(16);
  const per = adapterBytes(rank, false);
  const extra = distinct * per;
  const baseMs = (BASE_BYTES / BW) * 1e3;
  const totMs = ((BASE_BYTES + extra) / BW) * 1e3;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Different adapters in this batch" value={distinct} min={1} max={64} onChange={setDistinct} />
        <Slider label="LoRA rank r" value={rank} min={8} max={64} step={8} onChange={setRank} />
      </div>
      <Stats items={[
        ["Base weights read", "16.06 GB"],
        ["Adapter weights read", extra >= 1e9 ? `${(extra / 1e9).toFixed(2)} GB` : mb(extra)],
        ["Decode step: base only → mixed", `${baseMs.toFixed(2)} → ${totMs.toFixed(2)} ms`],
        ["Extra time (ideal)", `+${(((totMs - baseMs) / baseMs) * 100).toFixed(1)}%`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Llama 3.1 8B in BF16 on an H100 (3.35 TB/s), adapters on q, k, v and o. &ldquo;Ideal&rdquo; assumes every byte streams at full bandwidth;
        real LoRA kernels are small and reach a lower share of peak, so measured overheads are larger.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Imagine you run a company that sells a writing assistant to law firms, hospitals and online shops. Each customer wants the model to use their own vocabulary,
        follow their own style guide and know their own products. So you fine-tune Llama 3.1 8B two hundred times, once per customer. Now you have two hundred models. How many GPUs do you need to serve them?
      </p>
      <p>
        If each fine-tune is a full copy of the model, the answer is painful. If each is a <strong>LoRA adapter</strong>, the answer can be &ldquo;the same GPUs you would need for one model&rdquo;.
        This chapter explains why, and what a serving engine must do to make that true: share one base model, batch requests that use different adapters into the same forward pass,
        move adapters between disk, CPU and GPU, and schedule around them.
      </p>

      <h2>The problem: many models, few GPUs</h2>
      <p>
        Start with the naive plan: one full fine-tuned model per customer. Llama 3.1 8B in BF16 is about 16 GB of weights. Two hundred copies are 3.2 TB. An H100 has 80 GB,
        so even packing four copies per GPU with almost no room left for KV cache, you would need fifty GPUs.
      </p>
      <p>
        Worse, most of those GPUs would sit idle. Customer traffic is uneven: a few big customers send most requests, and the long tail sends a request every few minutes.
        Recall from <em>Why batching works</em> that decode speed comes from batching: one read of the weights serves every request in the batch. A model that sees one request a minute
        is always running at batch size one, paying the full 16 GB weight read for a single token. You would be buying fifty GPUs to run them at a few percent of their capacity.
      </p>
      <p>
        You could also keep one GPU and swap models in and out on demand. But loading 16 GB from a fast NVMe drive at about 7 GB/s takes over two seconds, far too slow to do for each request.
      </p>
      <ImageSlot
        id="lora-naive-vs-shared"
        title="200 full copies versus one base and 200 small adapters"
        brief={<>Two panels side by side. Left, &ldquo;Full fine-tunes&rdquo;: a row of GPU outlines, each holding four large blocks labelled &ldquo;16 GB&rdquo; (customer 1, 2, 3, 4 …), with
          &ldquo;× 50 GPUs&rdquo; underneath and most blocks greyed to show they are idle. Right, &ldquo;LoRA&rdquo;: one GPU holding one large block &ldquo;base model 16 GB&rdquo; and a neat
          stack of thin slices beside it labelled &ldquo;adapters, ~27 MB each&rdquo;, plus a large free area &ldquo;KV cache&rdquo;. Total memory labels: left &ldquo;3.2 TB&rdquo;, right
          &ldquo;16 GB + 5.4 GB&rdquo;. The reader should notice how small the adapters are next to the base.</>}
      />

      <h2>LoRA in one page</h2>
      <p>
        LoRA, short for <em>low-rank adaptation</em> (Hu et al., 2021), is a cheap way to fine-tune. Instead of changing a big weight matrix <Tex>{"W"}</Tex> directly, you freeze it and learn a small
        correction made of two thin matrices, <Tex>{"A"}</Tex> and <Tex>{"B"}</Tex>:
      </p>
      <Tex block>{"W' = W + \\tfrac{\\alpha}{r}\\, A B, \\qquad W \\in \\mathbb{R}^{d_{in}\\times d_{out}},\\; A \\in \\mathbb{R}^{d_{in}\\times r},\\; B \\in \\mathbb{R}^{r\\times d_{out}}"}</Tex>
      <p>
        The number <Tex>{"r"}</Tex>, the <strong>rank</strong>, is small: typically 8 to 64. The factor <Tex>{"\\alpha/r"}</Tex> is a fixed scaling number chosen at training time.
        The idea is that the change fine-tuning needs is simple enough to describe with a few directions, even though <Tex>{"W"}</Tex> itself is huge.
      </p>
      <p>
        Let us count, with real Llama 3 8B shapes. Its query projection is a 4096 × 4096 matrix: 16.8 million numbers. A rank-16 LoRA for it has <Tex>{"A"}</Tex> of 4096 × 16 and
        <Tex>{"B"}</Tex> of 16 × 4096, which is <Tex>{"16 \\times (4096 + 4096) = 131{,}072"}</Tex> numbers, under 1% of the original. Do the same for the key and value projections
        (4096 × 1024 each, because of grouped-query attention, recall <em>MHA, MQA and GQA</em>) and the output projection, in all 32 layers:
      </p>
      <DataTable
        head={["Layer (one of 32)", "Shape", "Full matrix", "Rank-16 LoRA"]}
        rows={[
          ["q_proj", "4096 × 4096", "16.8 M", "131 K"],
          ["k_proj", "4096 × 1024", "4.2 M", "82 K"],
          ["v_proj", "4096 × 1024", "4.2 M", "82 K"],
          ["o_proj", "4096 × 4096", "16.8 M", "131 K"],
          ["Per layer", "", "41.9 M", "426 K"],
          ["All 32 layers", "", "1.34 B", "13.6 M ≈ 27 MB in BF16"],
        ]}
      />
      <Figure caption="Change the rank and which layers get an adapter. Notice that even a rank-128 adapter on every linear layer stays a few percent of the base model. That is the whole economic case for multi-LoRA serving.">
        <AdapterSize />
      </Figure>
      <ImageSlot
        id="lora-low-rank-shape"
        title="The shape of a LoRA update"
        brief={<>A big square labelled &ldquo;W (4096 × 4096), frozen&rdquo; in grey. Next to it a plus sign, then a tall thin rectangle &ldquo;A (4096 × 16)&rdquo; times a short wide rectangle
          &ldquo;B (16 × 4096)&rdquo;, both in the highlight colour. Draw A and B to scale against W so the reader sees how thin they are. Under W: &ldquo;16.8 M numbers&rdquo;; under A·B: &ldquo;131 K numbers&rdquo;.
          The reader should notice that A·B has the same shape as W but is described by far fewer numbers.</>}
      />

      <h2>The trick: share the base, add the small part</h2>
      <p>
        After training you could merge the adapter into the weights, computing <Tex>{"W' = W + \\tfrac{\\alpha}{r}AB"}</Tex> once, and serve <Tex>{"W'"}</Tex> like any model.
        That is the best choice if you serve only one fine-tune. But merging throws away the one property we need: that every customer&rsquo;s model is the <em>same</em> <Tex>{"W"}</Tex> plus a small difference.
      </p>
      <p>
        So multi-LoRA engines never merge. They use the distributive law to keep the two parts separate. For one token&rsquo;s input row <Tex>{"x"}</Tex>:
      </p>
      <Tex block>{"y = x W' = \\underbrace{x W}_{\\text{shared by everyone}} + \\underbrace{\\tfrac{\\alpha}{r}\\,(x A)\\,B}_{\\text{this request's adapter}}"}</Tex>
      <p>
        The first term is the same for every request, whatever adapter it uses. That means it can be one big batched GEMM over all requests, exactly as if no adapters existed.
        The second term is small and different per request. Notice the brackets: we first compute <Tex>{"xA"}</Tex>, a tiny vector of just <Tex>{"r"}</Tex> numbers, then multiply by <Tex>{"B"}</Tex>.
        We never build the big <Tex>{"AB"}</Tex> matrix.
      </p>
      <h3>A worked batch of three requests</h3>
      <p>
        Suppose one decode step has three requests: request 1 is from the law firm (adapter <em>legal</em>), request 2 from the shop (adapter <em>shop</em>), request 3 from another law-firm user (adapter <em>legal</em> again).
        For the query projection in one layer, the engine does:
      </p>
      <ol>
        <li><strong>One shared GEMM:</strong> stack the three input rows into a 3 × 4096 matrix and multiply by <Tex>{"W_q"}</Tex>. Cost: reading <Tex>{"W_q"}</Tex> once, 33.6 MB in BF16, for all three.</li>
        <li><strong>Shrink, per adapter:</strong> rows 1 and 3 multiply by <Tex>{"A_{legal}"}</Tex>, row 2 by <Tex>{"A_{shop}"}</Tex>. Each gives 16 numbers per row.</li>
        <li><strong>Expand, per adapter:</strong> rows 1 and 3 multiply their 16 numbers by <Tex>{"B_{legal}"}</Tex>, row 2 by <Tex>{"B_{shop}"}</Tex>, giving 4096 numbers each, scaled by <Tex>{"\\alpha/r"}</Tex>.</li>
        <li><strong>Add</strong> each row&rsquo;s correction to its row of the shared result.</li>
      </ol>
      <p>
        The arithmetic of the extra part is tiny. Per token, the base multiply costs <Tex>{"2 \\times 4096 \\times 4096 \\approx 33.6"}</Tex> MFLOP and the rank-16 adapter costs
        <Tex>{"2 \\times 16 \\times (4096 + 4096) \\approx 0.26"}</Tex> MFLOP, under 1% more.
      </p>
      <ImageSlot
        id="mixed-adapter-batch"
        title="One forward pass, three requests, two adapters"
        brief={<>Three input rows on the left, coloured by adapter: row 1 and row 3 in colour &ldquo;legal&rdquo;, row 2 in colour &ldquo;shop&rdquo;. All three arrows go into one big grey box
          &ldquo;x · W (shared GEMM, read once)&rdquo;. In parallel, a lower path: rows 1 and 3 go through small boxes &ldquo;A_legal&rdquo; → &ldquo;B_legal&rdquo;, row 2 through &ldquo;A_shop&rdquo; →
          &ldquo;B_shop&rdquo;. Thin middle arrows labelled &ldquo;16 numbers&rdquo; between A and B. The upper and lower paths meet at three &ldquo;+&rdquo; circles giving three output rows.
          The reader should notice that the expensive box is shared and only the small boxes differ per request.</>}
      />
      <Analogy title="One printing press, many stamps">
        <p>
          Think of a print shop that prints the same newsletter for two hundred companies. The big press prints the shared pages for everyone in one run. Afterwards, each copy gets a small
          rubber stamp with that company&rsquo;s logo and a note. The press is the expensive part and is shared; the stamps are cheap and kept in a drawer. Swapping stamps takes seconds; building a second press for each customer would be absurd.
          The analogy fits closely: the press is <Tex>{"xW"}</Tex>, the stamps are the adapters. It breaks only in that the &ldquo;stamp&rdquo; is applied in every layer, not once at the end.
        </p>
      </Analogy>

      <h2>The kernel problem: many small, different multiplies</h2>
      <p>
        Under 1% extra arithmetic sounds free, but on a GPU it is not automatically so. The naive code loops over adapters, launching one small matrix multiply per adapter per layer.
        With 20 adapters in a batch, 32 layers and several projections each, that is thousands of tiny kernel launches per step, and you know from <em>Launch overhead and CUDA graphs</em> how badly that goes.
      </p>
      <p>
        The fix is a special kernel that does all of a layer&rsquo;s adapter multiplies in one launch. The research systems gave these kernels names:
      </p>
      <ul>
        <li><strong>Punica</strong> (Chen et al., 2023) introduced <strong>SGMV</strong>, &ldquo;segmented gather matrix-vector multiplication&rdquo;. The engine sorts the batch so that requests with the same adapter are next to each other (a <em>segment</em>),
          and the kernel gathers each segment&rsquo;s <Tex>{"A"}</Tex> and <Tex>{"B"}</Tex> by pointer and multiplies, all in one launch. Punica reported up to 12 times the throughput of the serving systems of the time on mixed-adapter traffic.</li>
        <li><strong>S-LoRA</strong> (Sheng et al., 2023) used similar batched kernels, plus a memory manager covered below, and served thousands of adapters on one GPU with up to 4 times the throughput of vLLM and Hugging Face PEFT at the time.</li>
      </ul>
      <p>
        vLLM&rsquo;s LoRA support grew from Punica&rsquo;s kernels, and SGLang and TensorRT-LLM have their own versions. The kernels have two inputs besides the activations: a table of adapter weight pointers,
        and a small per-token index saying which adapter each row uses. That index works just like the block table and slot mapping you met in <em>Inside a serving engine</em>: data that tells one big kernel how to treat each row differently.
      </p>
      <h3>What it costs in a memory-bound decode step</h3>
      <p>
        Recall that a decode step is set by bytes, not FLOPs (<em>Why decode is memory-bound</em>). The base model is read once per step no matter what. Each <em>distinct</em> adapter in the batch adds its own weights to that read,
        but two requests sharing an adapter read it only once. So the cost grows with the number of different adapters in the batch, not the number of requests.
      </p>
      <Figure caption="Drag the number of different adapters in one batch. Notice that eight rank-16 adapters add only about 1.4% to the bytes of a decode step, while 64 rank-64 adapters add over 40%. Distinct adapters, not requests, are what cost you.">
        <MixedBatchCost />
      </Figure>
      <p>
        Real overheads are larger than this ideal, because a rank-16 multiply is too small to stream memory at full speed, and the kernel must pad every adapter up to the largest rank allowed.
        That is why engines ask you to set a maximum rank: it decides the shape of the buffers and the work for every adapter, so serving one rank-64 adapter can slow down every rank-8 adapter in the same batch.
      </p>

      <h2>Where adapters live: GPU slots, CPU cache, disk</h2>
      <p>
        Two hundred adapters of 27 MB are 5.4 GB. That would fit on an 80 GB GPU, but every gigabyte spent on adapters is a gigabyte not spent on KV cache, which is what lets you batch more requests.
        And with two thousand adapters, or rank-64 adapters on every layer, they no longer fit. So engines use a small hierarchy, like the memory hierarchy of <em>Memory hierarchy and the von Neumann bottleneck</em>:
      </p>
      <DataTable
        head={["Where", "Holds", "Time to bring a 27 MB adapter to the GPU"]}
        rows={[
          ["GPU memory: a fixed number of slots", "The adapters the current batches can use", "Already there"],
          ["CPU memory: an LRU cache", "Recently used adapters", "About 0.5–1 ms over PCIe Gen5 x16 (about 64 GB/s peak per direction, often 40–55 GB/s in practice)"],
          ["Local NVMe disk", "Every adapter this server knows", "About 4 ms at 7 GB/s, plus file opening"],
          ["Object storage or a model hub", "Every adapter that exists", "Tens to hundreds of milliseconds, depending on the network"],
        ]}
      />
      <p>
        Compare these times with swapping a whole 16 GB model, which took over two seconds from disk. Adapters are small enough that loading one on demand costs about as much as a few decode steps.
        Popular adapters stay in GPU slots, the long tail waits in CPU memory, and a cold adapter costs one load and then stays cached.
      </p>
      <ImageSlot
        id="adapter-memory-tiers"
        title="The adapter hierarchy: GPU slots, CPU cache, disk"
        brief={<>A three-level pyramid or three stacked shelves. Top, small: &ldquo;GPU: 4 slots (max_loras)&rdquo; holding four coloured adapter cards, next to a big block &ldquo;base model&rdquo;
          and a big block &ldquo;KV cache&rdquo;. Middle: &ldquo;CPU RAM: LRU cache (max_cpu_loras = 32)&rdquo; holding more cards. Bottom, wide: &ldquo;disk / object store: all 200 adapters&rdquo;.
          Arrows upward labelled with times: disk → CPU &ldquo;~4 ms (NVMe)&rdquo;, CPU → GPU &ldquo;~0.5–1 ms (PCIe)&rdquo;. One card moving up, one card being evicted down from the GPU row with the label
          &ldquo;least recently used&rdquo;. The reader should notice it is the same idea as a CPU cache hierarchy, with adapters as cache lines.</>}
      />
      <p>
        S-LoRA added one more idea: <strong>unified paging</strong>. Instead of a separate fixed region for adapters, it cuts adapter weights into the same kind of pages as the KV cache and keeps both in one pool.
        When traffic uses few adapters, the KV cache gets nearly all the memory; when it uses many, adapters take more. It is PagedAttention&rsquo;s idea (<em>Fragmentation and PagedAttention</em>) applied to a second kind of data.
      </p>

      <h2>Scheduling around adapters</h2>
      <p>
        Adapters add a new rule to the scheduler from <em>Inside a serving engine</em>. Besides the token budget and free KV blocks, a request can join a batch only if its adapter is in a GPU slot,
        and the number of distinct adapters in one batch is capped (in vLLM, <code>max_loras</code>). Here is a small scenario with two slots.
      </p>
      <DataTable
        head={["Step", "Waiting requests (adapter)", "GPU slots", "What the scheduler does"]}
        rows={[
          ["1", "R1 (legal), R2 (shop), R3 (legal)", "legal, shop", "All three run: two distinct adapters fit in two slots."],
          ["2", "R4 (medical) arrives", "legal, shop", "R4 must wait: both slots are in use by running requests. The engine starts copying medical from CPU memory."],
          ["3", "R2 finishes", "legal, (free)", "The shop slot is now unused. medical is loaded into it."],
          ["4", "R4 (medical)", "legal, medical", "R4 joins the batch. Its wait was one or two steps, not seconds."],
        ]}
      />
      <ImageSlot
        id="lora-scheduler-timeline"
        title="Requests waiting for a free adapter slot"
        brief={<>A timeline with steps 1–5 across the top. Rows: R1 legal, R2 shop, R3 legal, R4 medical, each a coloured bar showing when it runs. R4&rsquo;s bar starts with a hatched &ldquo;waiting for slot&rdquo;
          section during steps 2–3, then a solid section from step 4. Under the timeline, two lanes &ldquo;GPU slot 1&rdquo; and &ldquo;GPU slot 2&rdquo;: slot 1 is legal all the way; slot 2 is shop for steps 1–2,
          then a small &ldquo;load medical (~1 ms)&rdquo; marker at step 3, then medical. The reader should notice that the wait is caused by slot count, not by GPU compute.</>}
      />
      <p>
        This creates real trade-offs. A larger <code>max_loras</code> means fewer waits but bigger buffers, more padding work and less KV memory. A scheduler that always picks the oldest request can thrash,
        loading and evicting adapters every step; one that groups requests by adapter batches better but can starve a rare adapter. Production systems add fairness rules, like the per-customer
        quotas of <em>Scheduling, queues and SLOs</em>.
      </p>
      <Quiz
        q="A batch has 64 requests. In case 1 they all use the same adapter; in case 2 they use 64 different adapters. All adapters are rank 16 and already on the GPU. Which statement is right?"
        choices={[
          "Both cases cost the same, because the FLOPs are the same",
          "Case 2 reads 64 adapters' weights instead of one, so its decode step moves more bytes and is slower",
          "Case 1 is slower because one adapter must be read 64 times",
          "Case 2 is impossible: an engine can only use one adapter per batch",
        ]}
        answer={1}
        explain="The FLOPs are indeed the same, but decode is memory-bound. A shared adapter is read once and reused by all 64 rows, just like the base weights. With 64 different adapters, 64 sets of weights must be read, about 1.7 GB extra for rank-16 attention adapters on Llama 3 8B, which adds roughly 10% to a 4.8 ms step even in the ideal case."
      />

      <h2>Prefix caching and routing: the adapter is part of the key</h2>
      <p>
        Here is a subtle consequence. Suppose all two hundred customers use the same 1,500-token system prompt. Can the prefix cache from <em>Prefix and radix caching</em> share its KV blocks between them?
      </p>
      <p>
        Usually not. If the adapter touches the key and value projections, then the same token produces <em>different</em> K and V vectors under different adapters, because <Tex>{"k = x(W_k + \\tfrac{\\alpha}{r}A_kB_k)"}</Tex>.
        Even when only q and o are adapted, the outputs of the first layer differ, so every later layer&rsquo;s K and V differ too. A cached block is only valid for the adapter that produced it.
        Engines therefore include the adapter&rsquo;s ID in the hash of each cached block, and identical prompts under different adapters get separate cache entries.
      </p>
      <p>
        The same idea reaches the cluster layer from <em>The engine landscape</em>. With many replicas, it pays to send requests for the same adapter to the same replicas, where the adapter is already in a GPU slot
        and its prefixes are already cached. Kubernetes-based stacks such as llm-d and the Gateway API Inference Extension include this kind of <strong>adapter-affinity routing</strong>. You will see routing in detail in <em>Request routing and load balancing</em>.
      </p>
      <ImageSlot
        id="adapter-aware-routing"
        title="Adapter-aware routing across replicas"
        brief={<>Left: incoming requests drawn as small envelopes, each coloured by adapter (legal, shop, medical, travel). Middle: a router box &ldquo;knows which replica holds which adapter&rdquo;.
          Right: three replica boxes, each showing its loaded adapter slots (replica 1: legal, shop; replica 2: medical, travel; replica 3: legal, medical). Arrows send each envelope to a replica
          that already has its colour loaded. One envelope of a new colour (&ldquo;retail&rdquo;) goes to the least-loaded replica with a small label &ldquo;cold load&rdquo;. The reader should notice that
          matching colours avoids loads and reuses cached prefixes.</>}
      />

      <h2>In practice</h2>
      <p>
        In vLLM, each adapter appears to the client as a separate model name. The client picks a fine-tune by setting <code>model</code>, nothing else changes:
      </p>
      <Code title="serve one base model with several adapters (vLLM)">{`vllm serve meta-llama/Llama-3.1-8B-Instruct \\
    --enable-lora \\
    --lora-modules legal=./adapters/legal shop=./adapters/shop \\
    --max-loras 4 \\
    --max-lora-rank 32 \\
    --max-cpu-loras 64

curl http://localhost:8000/v1/completions -H "Content-Type: application/json" \\
  -d '{"model": "legal", "prompt": "Summarise clause 4.2:", "max_tokens": 120}'`}</Code>
      <p>
        <code>--max-loras</code> is the number of distinct adapters one batch may use (the GPU slots), <code>--max-lora-rank</code> sets the padded rank of the buffers, and <code>--max-cpu-loras</code> sizes the CPU cache.
        New adapters can be added while the server runs by POSTing to <code>/v1/load_lora_adapter</code>, after setting <code>VLLM_ALLOW_RUNTIME_LORA_UPDATING=True</code>; the vLLM docs warn this has security risks,
        since it lets clients make the server load files. SGLang offers the same with <code>--lora-paths</code> and <code>--max-loras-per-batch</code>, TensorRT-LLM supports multi-LoRA too, and
        LoRAX (from Predibase) is a server built entirely around serving many adapters.
      </p>
      <Picture>
        <p>
          Picture one large base model in the middle of the GPU, read once per step by everyone. Around it sits a small rack of adapter slots, and beside each request in the batch is a tag
          naming its slot. Every layer does one big shared multiply, then a quick small one per tag. Adapters flow up from disk to CPU to GPU slots as traffic changes, like data through a cache.
        </p>
      </Picture>
      <Callout>
        Multi-LoRA serving works because <Tex>{"x(W + AB) = xW + (xA)B"}</Tex>: the big shared term is batched across every customer, and the small per-customer term costs well under 1% of the FLOPs.
        What really costs you is bytes: each <em>distinct</em> adapter in a batch adds its weights to a memory-bound decode step.
      </Callout>
      <Callout kind="warn" title="Pitfalls">
        <ul>
          <li><strong>One very busy adapter</strong> may deserve its own deployment with the adapter merged, which removes the LoRA overhead entirely.</li>
          <li><strong>The base must match exactly.</strong> An adapter trained on Llama 3.1 8B Instruct is wrong on Llama 3.1 8B base or on a different quantization; it will load and produce worse text without an error.</li>
          <li><strong>Mixed ranks</strong> are padded to the maximum rank, so one large-rank adapter can slow all the small ones.</li>
          <li><strong>Quantized bases</strong> (for example FP8 or AWQ weights) work, with the adapter kept in BF16; quality should be checked, since the adapter was usually trained against the unquantized base.</li>
        </ul>
      </Callout>
      <Quiz
        q="Two customers send the same 2,000-token system prompt, each through their own LoRA adapter that targets q, k, v and o. Why can't the engine reuse one customer's cached KV blocks for the other?"
        choices={[
          "Prefix caching is turned off when LoRA is enabled",
          "The adapters change the key and value projections (and every layer's input after the first), so the same tokens produce different K and V vectors",
          "KV blocks are private to each user for security",
          "The prompts are tokenized differently",
        ]}
        answer={1}
        explain="KV cache entries are the outputs of the K and V projections. Different adapters mean different projections, so the cached numbers belong to one adapter only. Engines put the adapter ID into the cache key so they never mix them up."
      />
      <Recap items={[
        <>Full fine-tunes cost a whole model each (16 GB for an 8B model); a LoRA adapter is two thin matrices per layer, about 27 MB at rank 16 on the attention projections of Llama 3 8B.</>,
        <>Engines keep adapters unmerged and compute <Tex>{"xW + (xA)B"}</Tex>: one shared GEMM for the whole batch, plus a tiny per-request correction.</>,
        <>Special batched kernels (Punica&rsquo;s SGMV, S-LoRA&rsquo;s) do all adapters of a layer in one launch, using a per-token adapter index.</>,
        <>In memory-bound decode the cost grows with the number of distinct adapters in a batch; engines cap it (<code>max_loras</code>) and cache adapters in GPU slots, CPU memory and disk.</>,
        <>Cached KV is only valid for the adapter that produced it, so the adapter ID is part of the prefix-cache key, and routers send each adapter&rsquo;s traffic to replicas that already hold it.</>,
      ]} />
      <p>Next: <em>Structured output and constrained decoding</em>, where the engine guarantees that every answer is valid JSON by changing which tokens the sampler may pick.</p>
    </>
  );
}
