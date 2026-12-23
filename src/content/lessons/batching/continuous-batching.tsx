"use client";
import { useState } from "react";
import {
  Analogy, Callout, Choice, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Small widget: how much of a static batch is wasted, for a given length mix.
 * Lengths come from a seeded generator so server and browser agree.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

type Mix = "same" | "mixed" | "chat";
function lengths(mix: Mix, n: number) {
  const r = lcg(11);
  return Array.from({ length: n }, () => {
    const u = r();
    if (mix === "same") return Math.round(180 + 40 * u); // 180-220 tokens
    if (mix === "mixed") return Math.round(20 + 480 * u); // 20-500 tokens, uniform
    return Math.max(5, Math.round(-Math.log(1 - u) * 150)); // long tail, mean about 150
  });
}

function StaticWaste() {
  const [mix, setMix] = useState<Mix>("chat");
  const [b, setB] = useState(16);
  const all = lengths(mix, 256);
  // Cut the stream into consecutive static batches of size b.
  let steps = 0, useful = 0;
  for (let i = 0; i < all.length; i += b) {
    const grp = all.slice(i, i + b);
    steps += Math.max(...grp) * grp.length;
    useful += grp.reduce((a, v) => a + v, 0);
  }
  const util = useful / steps;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Reply lengths" value={mix} onChange={setMix} options={[
          { value: "same", label: "All similar" },
          { value: "mixed", label: "Spread evenly" },
          { value: "chat", label: "Chat-like long tail" },
        ]} />
        <Slider label="Slots in the batch" value={b} min={2} max={64} onChange={setB} />
      </div>
      <Stats items={[
        ["Useful slot-steps (static)", `${(util * 100).toFixed(0)}%`],
        ["Wasted slot-steps (static)", `${((1 - util) * 100).toFixed(0)}%`],
        ["Useful slot-steps (continuous)", "≈ 100% while the queue is non-empty"],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Why batching works</em> ended with a problem. Reading the weights once for many users makes the GPU dozens of times more productive, but the simple way
        of forming batches, grouping whole requests and running them to the end, fits language models badly. A request that wants &ldquo;yes&rdquo; sits in the same
        batch as one writing an essay, and a request that arrives a moment too late waits for the whole essay to finish.
      </p>
      <p>
        This chapter is about the fix that every modern LLM server uses: <strong>continuous batching</strong>. The idea fits in one sentence (re-decide who is in the
        batch after every single step) but it changes how the whole server is built. By the end you will be able to schedule a small batch by hand, explain why the
        model&apos;s matrix multiplications don&apos;t mind that the batch changes every few milliseconds, and read the two settings that control it in vLLM.
      </p>

      <h2>Static batching: the bus that waits for its slowest passenger</h2>
      <p>
        Start with the simplest scheme, called <Term tip="Form a batch of requests, run it until every request in it has finished, then form the next batch.">static batching</Term>
        (or request-level batching). The server takes a group of requests, runs decode steps until <em>every</em> one of them is done, returns the results, and only
        then looks at the queue again.
      </p>
      <p>
        Recall from <em>Prefill vs decode</em> that a reply is generated one token per step, and nobody knows in advance how many steps a reply will take: the model
        decides when to stop by emitting an end-of-sequence token. So the requests in a batch finish at different times, but the batch lasts as long as its longest
        member.
      </p>

      <h3>A worked example: eight requests, four slots</h3>
      <p>
        Our GPU can hold four sequences at once; call each place a <strong>slot</strong>. Eight requests, A to H, are already waiting in the queue. Their reply
        lengths, which the server cannot know beforehand, are:
      </p>
      <DataTable
        head={["Request", "A", "B", "C", "D", "E", "F", "G", "H"]}
        rows={[["Tokens to generate", "8", "2", "5", "3", "4", "6", "2", "3"]]}
      />
      <p>
        To keep the arithmetic easy, pretend each request&apos;s prompt is processed instantly and one step produces one token for every running sequence. Each step
        costs the same, about one weight read (we saw in <em>Why batching works</em> that the step time barely changes with batch size while decode is memory-bound).
      </p>
      <p>
        <strong>Static:</strong> batch 1 is A, B, C, D. It runs until A finishes, which takes 8 steps. B was done after step 2, D after step 3, C after step 5;
        their slots sit empty for the rest of the batch. Then batch 2 (E, F, G, H) runs for 6 steps, as long as F needs. Total: <strong>14 steps</strong>.
      </p>
      <p>
        Count the work. The batches offered 4 slots × 14 steps = 56 slot-steps, and the requests needed 8 + 2 + 5 + 3 + 4 + 6 + 2 + 3 = 33 tokens. So 23 slot-steps,
        about 41% of the GPU&apos;s capacity, produced nothing. Worse, E, F, G and H could not even start until step 8.
      </p>
      <ImageSlot
        id="static-batch-grid"
        title="Static batching: 4 slots × 14 steps, with idle holes"
        brief={<>A grid with 4 rows (slot 1–4) and 14 columns (step 1–14). Batch 1 occupies steps 1–8: row 1 is A for 8 cells, row 2 is B for 2 cells, row 3 is C for 5 cells,
          row 4 is D for 3 cells; the remaining cells in steps 1–8 are drawn as dashed empty boxes labelled &ldquo;idle&rdquo;. A thick vertical line after step 8 marked
          &ldquo;batch ends&rdquo;. Batch 2 occupies steps 9–14: E 4 cells, F 6 cells, G 2 cells, H 3 cells, again with dashed idle cells. Under the grid: &ldquo;56 slot-steps offered,
          33 used, 23 idle (41%)&rdquo;. One colour per request; idle cells grey. The reader should notice the staircase of holes after each short request.</>}
      />

      <h2>The fix: decide the batch at every step</h2>
      <p>
        Look at that grid again and ask a simple question: when B finishes after step 2, why can&apos;t E move into B&apos;s slot for step 3? Nothing in the
        mathematics prevents it. One decode step produces exactly one token per running sequence, and each sequence&apos;s next token depends only on its own
        history. So the server can make a fresh decision after every step: drop the sequences that just finished and fill their slots from the queue.
      </p>
      <p>
        That is <strong>continuous batching</strong>, also called <strong>iteration-level scheduling</strong> (one forward pass is one iteration). The idea was
        introduced by the Orca system (Yu et al., OSDI 2022). NVIDIA&apos;s TensorRT-LLM calls the same thing <strong>in-flight batching</strong>. Today vLLM,
        SGLang, TensorRT-LLM, Hugging Face TGI and llama.cpp&apos;s server all do it.
      </p>
      <p>Replay the example with the new rule:</p>
      <DataTable
        head={["After step", "Who finished", "Who moves in", "Running next step"]}
        rows={[
          ["0 (start)", "", "A, B, C, D", "A B C D"],
          ["2", "B", "E", "A E C D"],
          ["3", "D", "F", "A E C F"],
          ["5", "C", "G", "A E G F"],
          ["6", "E", "H", "A H G F"],
          ["7", "G", "(queue empty)", "A H · F"],
          ["8", "A", "", "· H · F"],
          ["9", "H and F", "", "done"],
        ]}
      />
      <p>
        The same 33 tokens now take <strong>9 steps</strong> instead of 14: 36 slot-steps offered, 33 used, about 92%. The only idle slots are at the very end,
        when the queue is empty. And the late requests start much sooner: E waits 2 steps instead of 8, F waits 3, G 5 and H 6.
      </p>
      <ImageSlot
        id="continuous-batch-grid"
        title="Continuous batching: the same 8 requests in 9 steps"
        brief={<>Same grid style and request colours as the static picture, but only 9 columns. Row 1: A for steps 1–8. Row 2: B steps 1–2, then E steps 3–6, then H steps 7–9.
          Row 3: C steps 1–5, then G steps 6–7, then idle. Row 4: D steps 1–3, then F steps 4–9. Small arrows from the queue (a column of waiting request labels on the left)
          into each freed slot, labelled with the step at which they join. Under it: &ldquo;36 slot-steps offered, 33 used (92%)&rdquo;. Place the static grid faintly above
          for comparison, with a bracket showing 14 vs 9 steps. The reader should notice that every hole is filled the step after it appears.</>}
      />
      <Analogy title="A restaurant, not a bus">
        <p>
          Static batching is a tour bus: it leaves with a full load, and nobody new boards until everyone has come back from the last stop. Continuous batching is a
          busy restaurant: the moment a table frees up, the host seats the next party from the line. The kitchen (the GPU) cooks every round of orders for whoever is
          seated right now.
        </p>
        <p>
          The analogy breaks in one useful place. In a restaurant, a bigger room means a longer kitchen round. Here, while decode is memory-bound, adding tables costs
          almost nothing, so the host should keep every table full.
        </p>
      </Analogy>
      <p>
        How much this matters depends on how different the reply lengths are. Real chat traffic has a long tail: most answers are short, a few are very long. Try it:
      </p>
      <Figure caption="Pick a mix of reply lengths and a batch size. With all-similar lengths, static batching wastes little. With the chat-like long tail, most slot-steps are wasted, and the waste grows with the batch, because a bigger batch is more likely to contain one very long reply. (256 simulated requests, seeded, illustrative.)">
        <StaticWaste />
      </Figure>
      <p>
        Published numbers show the size of the effect. Orca reported <strong>36.9× higher throughput</strong> than NVIDIA FasterTransformer at the same latency on
        GPT-3 175B. A widely cited 2023 benchmark by Anyscale measured up to about <strong>23×</strong> higher throughput for vLLM than for naive static batching
        with Hugging Face Transformers, though that figure also includes vLLM&apos;s memory management, which you will meet in the next lesson.
      </p>
      <Callout title="The one idea">
        Static batching asks <em>which requests should travel together?</em> once per batch. Continuous batching asks <em>which sequences run in the next step?</em>
        and answers it again every step, every few milliseconds.
      </Callout>

      <h2>New arrivals need a prefill</h2>
      <p>
        Our toy example pretended prompts cost nothing. They don&apos;t. When E moves into B&apos;s slot, its prompt must first go through a
        <strong> prefill</strong> (<em>Prefill vs decode</em>): all of E&apos;s prompt tokens are processed in one forward pass to build E&apos;s KV cache and
        produce its first output token. Only then does E join the decoders.
      </p>
      <p>
        Early systems ran a prefill as its own iteration, pausing everyone else. Orca, and every engine since, instead runs it <em>in the same iteration</em> as the
        decode steps of the sequences already running. So one forward pass might contain:
      </p>
      <ul>
        <li>A, C and D: <strong>1 token each</strong> (their next decode token),</li>
        <li>E: <strong>all 600 of its prompt tokens</strong> (its prefill).</li>
      </ul>
      <p>
        That is 603 tokens in one pass, from four different requests, at four different positions in four different conversations. How can one matrix multiplication
        handle that?
      </p>

      <h2>How one forward pass serves ragged requests</h2>
      <p>
        Here is the insight that makes it work, which Orca called <strong>selective batching</strong>. Split the layer into two kinds of work:
      </p>
      <ul>
        <li>
          <strong>Token-wise work</strong>: the QKV projection, the output projection, the MLP, the norms. Each token is multiplied by the same weights, and the result
          for one token does not depend on any other token. A matrix multiply does not care which request a row came from.
        </li>
        <li>
          <strong>Attention</strong>: each token must look only at the keys and values of <em>its own</em> conversation, in its own KV cache. This is the only place
          the request boundaries matter.
        </li>
      </ul>
      <p>
        So the engine <strong>flattens</strong> every token in the iteration into one long list, with no padding: the 603 tokens become a single 603 × 4096 activation
        matrix for Llama 3 8B, and every weight matrix is read once and multiplied by all 603 rows. For attention, it passes a small table of where each request&apos;s
        tokens start and end, and the attention kernel treats each request separately.
      </p>
      <ImageSlot
        id="flattened-batch"
        title="Flattening a mixed iteration into one token list"
        brief={<>Left: four requests as separate horizontal strips of token boxes: A (1 decode token, at position 412), C (1 token, position 88), D (1 token, position 1,530),
          E (600 prompt tokens, positions 0–599, drawn as a long strip with &ldquo;…&rdquo;). Middle: they are concatenated into one long strip of 603 rows labelled
          &ldquo;one 603 × 4096 matrix, no padding&rdquo;, with small tick marks at the boundaries and a table underneath: cu_seqlens = [0, 1, 2, 3, 603]. Right: two paths.
          Top path &ldquo;Linear layers and MLP: one big GEMM, weights read once&rdquo; (all rows together, blue weight block). Bottom path &ldquo;Attention: split by the
          boundaries, each request reads only its own KV cache&rdquo;, with four separate small KV-cache stacks of different heights. The reader should notice that only
          attention needs the boundaries.</>}
      />
      <p>
        This &ldquo;ragged&rdquo; or &ldquo;variable-length&rdquo; layout is built into the kernels you met in <em>FlashAttention</em>. Its variable-length entry point
        takes the flattened queries and a cumulative-lengths array instead of a padded batch:
      </p>
      <Code title="FlashAttention's variable-length API (flash-attn, Python)">{`# q: [total_q_tokens, n_heads, head_dim]   all requests' new tokens, concatenated
# k, v: [total_k_tokens, n_kv_heads, head_dim]
# cu_seqlens_q = [0, 1, 2, 3, 603]   where each request's queries start and end
out = flash_attn_varlen_func(
    q, k, v,
    cu_seqlens_q=cu_seqlens_q, cu_seqlens_k=cu_seqlens_k,
    max_seqlen_q=600, max_seqlen_k=1530,
    causal=True,
)`}</Code>
      <p>
        Production engines go one step further and read K and V straight out of the paged KV cache through a block table, so nothing is copied. That is the subject of
        <em> Fragmentation and PagedAttention</em>.
      </p>
      <p>
        Notice what flattening does for the hardware. Padding a static batch of 4 to the longest prompt would multiply hundreds of rows of zeros, burning real
        tensor-core time and memory. The flattened batch does only useful work, and it turns many small requests into one GEMM with enough rows to use the tensor
        cores well (<em>Optimizing GEMM</em>).
      </p>
      <Quiz
        q="In one iteration, the engine runs 50 decoding sequences and one 2,000-token prefill. How many times is each weight matrix read from HBM in that iteration?"
        choices={[
          "51 times, once per request",
          "2,050 times, once per token",
          "Once: all 2,050 tokens are flattened into one matrix and multiplied together",
          "Twice: once for the decoders and once for the prefill",
        ]}
        answer={2}
        explain="The token-wise layers don't care which request a row came from, so all 2,050 rows form a single GEMM and each weight matrix streams from HBM once (tiling may re-read pieces from L2, but not from HBM per request). Only attention splits the rows by request."
      />

      <h2>The scheduling loop</h2>
      <p>
        Put it together and a continuous-batching engine is a loop that runs once per forward pass, typically every 5 to 50 ms. Here is its shape, simplified from
        what vLLM and similar engines do:
      </p>
      <Code title="one engine iteration (simplified)">{`while True:
    # 1. Retire: sequences that emitted end-of-sequence or hit max_tokens leave,
    #    and their KV-cache memory is freed.
    running = [s for s in running if not s.finished]

    # 2. Admit: take waiting requests while there is room.
    #    Room means: a free slot (max_num_seqs), a token budget for this pass
    #    (max_num_batched_tokens), and enough free KV-cache memory.
    while waiting and fits(waiting[0], running):
        running.append(waiting.pop(0))      # its prompt is prefilled this pass

    # 3. Build the flattened batch: 1 token per decoder, the prompt per newcomer.
    batch = flatten(running)

    # 4. One forward pass on the GPU, then sample one token per sequence.
    next_tokens = model.forward(batch)

    # 5. Stream the new tokens to users; append them to each sequence.
    stream(next_tokens)`}</Code>
      <ImageSlot
        id="scheduler-loop"
        title="The engine loop, once per forward pass"
        brief={<>A circular loop of five boxes with arrows: &ldquo;1 Retire finished sequences (free KV)&rdquo; → &ldquo;2 Admit from waiting queue (slots, token budget, KV memory)&rdquo;
          → &ldquo;3 Flatten into one batch&rdquo; → &ldquo;4 GPU forward pass + sample&rdquo; → &ldquo;5 Stream tokens to users&rdquo; → back to 1. To the left, a waiting queue of
          request cards feeding box 2; to the right, user chat bubbles receiving tokens from box 5. Mark boxes 1, 2, 3, 5 as CPU and box 4 as GPU, with a note
          &ldquo;whole loop ≈ 5–50 ms; the CPU part must be a small fraction of it&rdquo;.</>}
      />
      <p>Three limits decide whether a request <code>fits</code>, and you will see all three as settings in every engine:</p>
      <DataTable
        head={["Limit", "vLLM setting", "What it protects"]}
        rows={[
          ["Number of running sequences", <code key="a">--max-num-seqs</code>, "Bounds the batch; also sets the batch sizes CUDA graphs are captured for"],
          ["Tokens per forward pass", <code key="b">--max-num-batched-tokens</code>, "Bounds the iteration's length, so a huge prefill can't freeze everyone (next chapter)"],
          ["Free KV-cache memory", <code key="c">--gpu-memory-utilization</code>, "Every running sequence keeps its KV cache in HBM (Why batching works)"],
        ]}
      />
      <Code title="starting vLLM with explicit batching limits">{`vllm serve meta-llama/Llama-3.1-8B-Instruct \\
    --max-num-seqs 256 \\
    --max-num-batched-tokens 8192 \\
    --gpu-memory-utilization 0.90`}</Code>

      <h2>What makes it hard in practice</h2>
      <p>The loop looks simple. Three hardware facts you already know make it hard to run fast.</p>

      <h3>1. The CPU must keep up</h3>
      <p>
        Every iteration, the CPU retires, admits, builds the flattened input and block tables, launches the forward pass and detokenizes outputs. For Llama 3 8B on
        an H100 a decode step can be well under 10 ms, so even 2 ms of Python bookkeeping would idle the GPU for a fifth of the time. Recall from <em>Launch
        overhead and CUDA graphs</em> that launching hundreds of small kernels one by one is itself slow. Engines therefore capture CUDA graphs for a fixed set of
        batch sizes (for example 1, 2, 4, 8, 16, … up to a limit) and pad each iteration up to the nearest captured size. Newer engines also prepare iteration
        <Tex>{"n+1"}</Tex> on the CPU while the GPU runs iteration <Tex>{"n"}</Tex>, so the two overlap.
      </p>
      <ImageSlot
        id="cpu-gpu-overlap"
        title="CPU scheduling overlapped with GPU execution"
        brief={<>Two horizontal lanes on a time axis (0–30 ms). Top version &ldquo;serial&rdquo;: CPU lane has a 2 ms block &ldquo;schedule n&rdquo;, then the GPU lane has a 7 ms block
          &ldquo;forward n&rdquo;, then CPU 2 ms &ldquo;schedule n+1&rdquo;, GPU 7 ms, and so on; gaps in the GPU lane are shaded as &ldquo;GPU idle&rdquo;. Bottom version
          &ldquo;overlapped&rdquo;: CPU &ldquo;schedule n+1&rdquo; runs underneath GPU &ldquo;forward n&rdquo;, so the GPU lane is solid. Label: &ldquo;~22% idle → ~0% idle&rdquo;.</>}
      />

      <h3>2. Memory runs out mid-flight</h3>
      <p>
        When a request is admitted, nobody knows how long its reply will be, so nobody knows how much KV cache it will eventually need. If the engine reserved the
        maximum (say 8,192 tokens × 128 KiB = 1 GB per sequence for Llama 3 8B), only about 56 sequences would fit, most of them reserving space they never use. So
        engines allocate KV memory in small pieces as sequences grow. The risk is that the running sequences together grow past the memory available. Then the
        scheduler must <strong>preempt</strong>: pause a sequence, free its KV cache, and later recompute it (vLLM&apos;s default) or bring it back from CPU memory.
        How memory is carved into pieces is the next lesson, <em>KV memory management</em>; how the scheduler picks the victim is part of <em>Scheduling, queues and SLOs</em>.
      </p>

      <h3>3. A big prefill freezes the decoders</h3>
      <p>
        Our 603-token iteration hides a problem. While decode-only iterations are memory-bound and take about the time of one weight read, a long prompt makes the
        iteration compute-bound and much longer. If E&apos;s prompt were 8,000 tokens, A, C and D would wait for that entire prefill before getting their next
        token: a visible stutter in their stream. The fix is to cut the prompt into pieces, which is the whole subject of the next chapter.
      </p>
      <Picture>
        <p>
          Picture the GPU as a conveyor belt that leaves every few milliseconds. Each departure carries one token for every conversation on board plus, sometimes, a
          newcomer&apos;s whole prompt. Between departures, a dispatcher takes off the conversations that just finished and loads new ones from the line. The belt
          never waits for anyone in particular, and nobody waits for a stranger&apos;s essay.
        </p>
      </Picture>
      <Callout kind="warn" title="Simplifications">
        The worked example gave every step the same cost and every prompt zero cost. Real iterations vary in length with the number of prefill tokens and with the
        total KV bytes read. The throughput numbers from Orca and Anyscale come from specific models, hardware and traffic, and the gain on your traffic depends on
        how varied your reply lengths are.
      </Callout>
      <Quiz
        q="A team serves a classifier that always outputs exactly one token. Would continuous batching help much compared with static (dynamic) batching?"
        choices={[
          "Yes, about 20×, like for chat",
          "Not much: every request finishes after the same single step, so static batches have no idle slots to fill",
          "No, because continuous batching only works with long prompts",
          "Yes, because it removes the prefill",
        ]}
        answer={1}
        explain="Continuous batching wins by refilling slots freed by requests that finish early. If every request takes exactly the same number of steps, a static batch has no holes, and the classic dynamic batching from the previous chapter is already efficient."
      />

      <Recap items={[
        <>Static batching runs a group of requests until the longest finishes; short replies leave idle slots and late arrivals wait for the whole batch.</>,
        <>Continuous (iteration-level, in-flight) batching re-decides the batch after every forward pass: finished sequences leave, waiting ones join immediately.</>,
        <>In the worked example, the same 33 tokens took 9 steps instead of 14 (92% vs 59% of slots used); Orca reported 36.9× throughput over FasterTransformer.</>,
        <>Selective batching makes ragged batches cheap: token-wise layers run as one flattened GEMM with no padding, and only attention splits tokens by request.</>,
        <>The loop is bounded by a sequence limit, a per-pass token budget and free KV memory, and must run fast enough on the CPU to keep the GPU busy.</>,
      ]} />
      <p>Next: <em>Chunked prefill and mixed batches</em>, where long prompts are cut into pieces so the decoders never stall.</p>
    </>
  );
}
