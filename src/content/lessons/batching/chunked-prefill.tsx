"use client";
import { useState } from "react";
import {
  Analogy, Callout, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* Llama 3 8B in BF16 on one H100 SXM, the same ideal model as "Why batching works":
 * step time = max(bytes / bandwidth, FLOPs / peak). Attention FLOPs ignored. */
const P = 8e9;
const WBYTES = 16e9;
const KV_TOK = 131072; // 128 KiB per token
const BW = 3.35e12;
const PEAK = 989e12;
const CTX = 1024; // context of each decoding user

function iter(tokens: number, decoders: number) {
  const tMem = (WBYTES + decoders * CTX * KV_TOK) / BW;
  const tMath = (2 * P * tokens) / PEAK;
  return Math.max(tMem, tMath);
}
const ms = (s: number) => `${(s * 1e3).toFixed(s * 1e3 < 10 ? 1 : 0)} ms`;

function ChunkCalc() {
  const [users, setUsers] = useState(30);
  const [pExp, setPExp] = useState(13); // prompt 2^13 = 8192
  const [bExp, setBExp] = useState(9); // budget 512
  const prompt = 2 ** pExp, budget = 2 ** bExp;
  const decodeStep = iter(users, users);
  // Without chunking: the whole prompt rides in one iteration with the decoders.
  const whole = iter(prompt + users, users);
  // With chunking: each iteration carries all decode tokens first, the rest of the budget is prefill.
  const room = budget - users;
  let ttft = 0, chunks = 0, worst = decodeStep;
  if (room > 0) {
    let left = prompt;
    while (left > 0) {
      const c = Math.min(room, left);
      const t = iter(c + users, users);
      ttft += t; worst = Math.max(worst, t); left -= c; chunks++;
    }
  }
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Users already decoding" value={users} min={1} max={128} onChange={setUsers} />
        <Slider label="Newcomer's prompt" value={pExp} min={10} max={15} onChange={setPExp} format={() => `${prompt.toLocaleString("en-US")} tok`} />
        <Slider label="Token budget per iteration" value={bExp} min={7} max={13} onChange={setBExp} format={() => `${budget.toLocaleString("en-US")} tok`} />
      </div>
      <Stats items={[
        ["Normal decode step", ms(decodeStep)],
        ["Decoders' gap, no chunking", ms(whole)],
        ["Decoders' gap, chunked", room > 0 ? ms(worst) : "budget too small"],
        ["Newcomer's prefill, no chunking", ms(whole)],
        ["Newcomer's prefill, chunked", room > 0 ? `${ms(ttft)} in ${chunks} chunks` : "never finishes"],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Continuous batching</em> ended with a warning. Thirty people are happily streaming replies, one token every few milliseconds, when a new user pastes an
        8,000-token document and asks for a summary. The engine admits the newcomer and runs its whole prompt through the model in the next iteration. For about a
        tenth of a second, all thirty streams freeze.
      </p>
      <p>
        This chapter is about the fix that every major engine now uses by default: <strong>chunked prefill</strong>, cutting long prompts into pieces and mixing
        each piece with everyone else&apos;s decode tokens. You will see why the freeze happens using the roofline, work out with real numbers how big the pieces
        should be, and discover a pleasant surprise: mixing prefill and decode in one pass doesn&apos;t just avoid the freeze, it fills compute the GPU was wasting
        anyway.
      </p>

      <h2>Two kinds of iteration</h2>
      <p>
        Recall from <em>Prefill vs decode</em> and <em>Why decode is memory-bound</em> the two personalities of a forward pass. Use the running example from
        <em> Why batching works</em>: Llama 3 8B in BF16 on one H100 SXM (about 989 TFLOP/s dense BF16 and 3.35 TB/s of HBM bandwidth).
      </p>
      <ul>
        <li>
          <strong>A decode iteration</strong> with 30 users processes 30 tokens. It must stream all 16 GB of weights plus each user&apos;s KV cache (30 × 1,024
          tokens × 128 KiB ≈ 4 GB), about 20 GB in total, which takes about <strong>6 ms</strong>. The math, 30 tokens × 16 GFLOP, would take only 0.5 ms. Memory-bound.
        </li>
        <li>
          <strong>A prefill iteration</strong> for an 8,192-token prompt processes 8,192 tokens. The weights are read once, but the math is 8,192 × 16 GFLOP ≈ 131
          TFLOP, about <strong>133 ms</strong> at peak. Compute-bound, by a lot.
        </li>
      </ul>
      <p>
        The step time follows the roofline rule you have used since <em>The roofline model</em>:
      </p>
      <Tex block>{"t_{\\text{iter}} \\approx \\max\\!\\left(\\frac{\\text{weight bytes} + \\text{KV bytes}}{\\text{BW}},\\ \\frac{2P \\cdot T}{\\text{peak}}\\right)"}</Tex>
      <p>
        where <Tex>{"T"}</Tex> is the number of tokens in the iteration, all requests together. The two terms cross when <Tex>{"T"}</Tex> reaches about 300 tokens
        for this model and GPU: the ridge point (about 295 FLOP per byte on an H100) shows up again, this time counted in tokens per iteration.
      </p>
      <ImageSlot
        id="iteration-time-vs-tokens"
        title="Iteration time against tokens in the iteration"
        brief={<>A line chart. X axis: tokens in one forward pass, 0 to 8,192 (linear). Y axis: iteration time in ms, 0 to 140. The line is flat at about 6 ms from 0 to about
          300 tokens (label: &ldquo;memory-bound: the weight read sets the time&rdquo;), then rises in a straight line to about 133 ms at 8,192 tokens (label:
          &ldquo;compute-bound: every token adds about 16 µs&rdquo;). Mark the knee at ≈ 300 tokens as &ldquo;ridge&rdquo;. Put three dots on the line: &ldquo;decode, 30 users: 6 ms&rdquo;,
          &ldquo;chunk of 512: 8 ms&rdquo;, &ldquo;whole 8K prompt: 133 ms&rdquo;. The reader should notice the long flat part (cheap tokens) and how far up the whole prompt sits.</>}
      />

      <h2>The stall: one prefill freezes thirty streams</h2>
      <p>
        Without any special care, a continuous-batching engine admits the newcomer, call her Dee, and puts her whole 8,192-token prompt into the next iteration,
        together with the 30 decode tokens. That iteration has 8,222 tokens and takes about 133 ms.
      </p>
      <p>
        From the point of view of the 30 decoding users, the gap between two of their tokens, the <Term tip="Inter-token latency: the time between two consecutive output tokens of one request, as the user sees it in the stream.">inter-token latency</Term>
        (ITL), jumps from about 6 ms to about 133 ms: more than 20 times longer. If prompts like Dee&apos;s arrive every second, every stream on the server
        stutters every second. This is called a <strong>generation stall</strong>, and it is the main way prefill and decode <em>interfere</em> with each other.
      </p>
      <ImageSlot
        id="prefill-stall-timeline"
        title="A long prefill stalls every decoding user"
        brief={<>A timeline, 0 to 200 ms. Three rows for decoding users (&ldquo;User 1&rdquo;, &ldquo;User 2&rdquo;, &ldquo;… User 30&rdquo;): each shows small token ticks every 6 ms.
          At t = 30 ms a big block &ldquo;Dee&apos;s prefill: 8,192 tokens, 133 ms&rdquo; spans all rows (shaded as one wide iteration). During it, no ticks on any user row; a red
          bracket labelled &ldquo;stall: 133 ms gap&rdquo;. After it the 6 ms ticks resume. A fourth row &ldquo;Dee&rdquo; shows her first token right at the end of the block.
          The reader should notice the hole that appears in every stream at once.</>}
      />
      <p>
        Older engines tried a policy choice instead: <strong>prefill-first</strong> (admit new prompts as soon as possible, which gives good time-to-first-token but
        causes stalls) or <strong>decode-first</strong> (finish decoding before taking new prompts, which keeps streams smooth but leaves newcomers waiting in the
        queue). The Sarathi-Serve paper (Agrawal et al., OSDI 2024) called this the <em>throughput-latency trade-off</em> and showed that you don&apos;t have to pick
        one side.
      </p>

      <h2>Chunked prefill: cut the prompt into pieces</h2>
      <p>
        The idea: give every iteration a fixed <strong>token budget</strong>, say 512 tokens. Each iteration first takes one decode token from every running user,
        then fills the rest of the budget with a slice of the waiting prompt. Dee&apos;s prompt is processed over several iterations, one <strong>chunk</strong> at a time:
      </p>
      <DataTable
        head={["Iteration", "Decode tokens", "Dee's prefill tokens", "Total", "Time (ideal)"]}
        rows={[
          ["1", "30", "482 (positions 0–481)", "512", "≈ 8.3 ms"],
          ["2", "30", "482 (positions 482–963)", "512", "≈ 8.3 ms"],
          ["…", "…", "…", "…", "…"],
          ["17", "30", "480 (the last piece)", "510", "≈ 8.3 ms"],
          ["18", "31 (Dee is decoding now)", "0", "31", "≈ 6 ms"],
        ]}
      />
      <p>
        Do the sums. The 30 users now get a token every 8.3 ms instead of every 6 ms: a little slower, but no 133 ms freeze. Dee&apos;s prompt takes 17 iterations ×
        8.3 ms ≈ 141 ms instead of 133 ms: about 6% longer. Nobody stalls, and the cost of smoothness is small.
      </p>
      <p>
        Why is the price so small? Because both of the iterations are near or above the ridge. Chunking does not create extra arithmetic: Dee&apos;s 8,192 tokens
        still need 131 TFLOP of math. It only spreads that math over 17 iterations, and the 30 decode tokens ride along in each one.
      </p>
      <p>
        How does chunk 2 know about chunk 1? Each chunk writes its keys and values into Dee&apos;s KV cache (<em>The KV cache</em>). When chunk 2 runs, its 482
        query tokens attend to the 482 cached keys from chunk 1 plus their own, with the causal mask. The result is mathematically the same as processing the whole
        prompt at once. Only the last chunk&apos;s final position produces Dee&apos;s first output token.
      </p>
      <ImageSlot
        id="chunked-timeline"
        title="The same scenario with 512-token chunks"
        brief={<>Same layout and time axis as the stall picture. Now the iterations are a regular row of medium blocks, each 8.3 ms wide, each split into a small slice
          &ldquo;30 decode&rdquo; (one colour) and a larger slice &ldquo;482 prefill (Dee)&rdquo; (another colour), numbered chunk 1 … chunk 17. The user rows show a token tick at the
          end of every block (every 8.3 ms, no gaps). Dee&apos;s row shows her first token after chunk 17 at about 171 ms (30 + 141). Under it, a small comparison:
          &ldquo;max ITL: 133 ms → 8.3 ms; Dee&apos;s prefill: 133 ms → 141 ms&rdquo;.</>}
      />
      <Analogy title="One oven, many dishes">
        <p>
          A kitchen has one big oven that goes in for a fixed round every few minutes. Thirty tables each need a small reheated plate every round. A banquet order
          arrives that would fill the oven for an hour. Put it in all at once and thirty tables go hungry for an hour. Instead, the chef cooks the banquet in
          trays: each round carries the thirty small plates plus one banquet tray. The banquet finishes a little later than it would alone, and nobody else misses a round.
        </p>
      </Analogy>

      <h2>Choosing the token budget</h2>
      <p>
        The budget is the one knob that controls this trade-off. Try it with the calculator below; the numbers use the same ideal roofline model as
        <em> Why batching works</em>.
      </p>
      <Figure caption="Change the budget and watch the two prefill times and the decoders' gap. Around 256 tokens (below the ridge) the gap is the bare decode step, but the prompt needs many iterations and the newcomer waits longest. From about 512 upward each extra token costs the same, so the newcomer's prefill time barely changes while the decoders' gap grows with the budget. Ideal peak numbers; attention FLOPs ignored.">
        <ChunkCalc />
      </Figure>
      <p>Three regions appear, and each connects to something you already know:</p>
      <DataTable
        head={["Budget", "Iteration is…", "Decoders' gap", "Newcomer's prefill"]}
        rows={[
          ["Below ≈ 300 tokens", "memory-bound: the weight read sets the time", "≈ bare decode step (6 ms)", "Slow: many iterations, each paying a full weight read for few tokens"],
          ["Around 300–1,000", "just past the ridge", "Slightly above the decode step", "Close to the unchunked time"],
          ["Several thousand", "strongly compute-bound", "Grows with the budget (33 ms at 2,048)", "About the unchunked time"],
        ]}
      />
      <p>
        So the sweet spot sits a little above the ridge point, measured in tokens. Below it, chunks waste the weight read: each iteration streams 16 GB to do a
        few hundred tokens of work, and the prompt drags across many iterations. Far above it, each iteration is long again and the decoders feel it. Real
        engines pick the budget by profiling the actual model and GPU, because real kernels reach the compute roof later than the ideal model says.
      </p>
      <Callout title="The one idea">
        A token budget turns every iteration into a near-constant-length step. Decode tokens always go in first, prefill fills the remaining room, and no single
        prompt can make one iteration long enough to stall the streams.
      </Callout>

      <h2>The surprise: decode rides free in prefill, and prefill rides free in decode</h2>
      <p>
        Look at the plain decode iteration again. With 30 users it takes about 6 ms because it streams 20 GB, but the tensor cores could finish its arithmetic in
        0.5 ms. More than 90% of the compute in that iteration is wasted. How many extra tokens could we add before the iteration gets any longer?
      </p>
      <p>
        The memory time is fixed at about 6 ms. In 6 ms, at 16 GFLOP per token, the tensor cores can process about 6 ms × 989 TFLOP/s ÷ 16 GFLOP ≈ 370 tokens.
        The 30 decode tokens use 30 of them, so about <strong>340 prefill tokens fit for free</strong>: the iteration takes the same time with or without them.
      </p>
      <DataTable
        head={["Users decoding (1,024-token contexts)", "Decode step (ideal)", "Prefill tokens that ride for free"]}
        rows={[
          ["8", "≈ 5.1 ms", "≈ 300"],
          ["30", "≈ 6.0 ms", "≈ 340"],
          ["64", "≈ 7.3 ms", "≈ 390"],
          ["128", "≈ 9.9 ms", "≈ 480"],
        ]}
      />
      <p>
        It works the other way too. In a compute-bound prefill iteration, the 30 decode tokens add only 30 × 16 µs ≈ 0.5 ms of math to a long step: the decoders
        <em> piggyback</em> on the prefill. This was the observation of the first Sarathi paper (2023), which called it &ldquo;piggybacking decodes with chunked
        prefills&rdquo;. A mixed batch fills both halves of the roofline: the memory traffic of decode and the arithmetic of prefill overlap in the same pass.
      </p>
      <ImageSlot
        id="mixed-batch-roofline"
        title="Why mixing fills the GPU: three iterations on the roofline"
        brief={<>Three side-by-side bars, each showing one iteration as two stacked usage meters: &ldquo;memory bandwidth used&rdquo; and &ldquo;tensor cores used&rdquo;.
          (1) &ldquo;Decode only, 30 users, 6 ms&rdquo;: memory meter full, compute meter about 8% full. (2) &ldquo;Prefill only, 8K prompt, 133 ms&rdquo;: compute meter full, memory
          meter about 4% full. (3) &ldquo;Mixed, 30 decode + 340 prefill, 6 ms&rdquo;: both meters nearly full. A caption arrow under (3): &ldquo;the prefill tokens used the idle compute;
          the decode tokens used the weight read the prefill needed anyway&rdquo;.</>}
      />
      <p>
        This is why chunked prefill is not only a latency fix. Sarathi-Serve, which combined chunked prefills with what it called <strong>stall-free
        scheduling</strong> (decode tokens are always admitted first, and prefill chunks only use the leftover budget), reported <strong>2.6× higher serving
        capacity</strong> than vLLM for Mistral-7B on one A100, up to <strong>3.7×</strong> for Yi-34B on two A100s, and up to <strong>5.6×</strong> for Falcon-180B
        with pipeline parallelism, all under tail-latency limits. DeepSpeed-FastGen published a closely related scheme called <em>Dynamic SplitFuse</em> in late 2023.
      </p>

      <h2>Chunked prefill in real engines</h2>
      <p>
        The idea is now the default almost everywhere. vLLM&apos;s current engine (V1) enables chunked prefill whenever it can. Its documentation describes the policy
        in one line: the scheduler batches all pending decode requests first, then spends the remaining <code>max_num_batched_tokens</code> on pending prefills.
        Prompts that don&apos;t fit are split.
      </p>
      <Code title="vLLM: the token budget is max_num_batched_tokens">{`from vllm import LLM

# Smaller budget (e.g. 2048): smoother streams, better inter-token latency.
# Larger budget (8192 or more): better time to first token and throughput,
#   recommended by the vLLM docs especially for small models on large GPUs.
llm = LLM(
    model="meta-llama/Llama-3.1-8B-Instruct",
    max_num_batched_tokens=2048,
)`}</Code>
      <p>
        The other engines have the same knob under their own names: SGLang exposes a chunked-prefill size, and TensorRT-LLM supports chunked context together with
        its in-flight batching. In all of them the shape is identical: a per-iteration token budget, decode first, prefill in slices.
      </p>
      <ImageSlot
        id="budget-packing"
        title="How the scheduler packs one iteration"
        brief={<>A horizontal bar representing one iteration&apos;s token budget of 2,048 slots. From the left: a block of 64 slots labelled &ldquo;64 decode tokens (one per running
          user), always first&rdquo;; then &ldquo;1,200 tokens: the end of request P&apos;s prompt (its last chunk)&rdquo;; then &ldquo;784 tokens: the start of request Q&apos;s prompt
          (chunk 1 of 3)&rdquo;, which exactly fills the bar. Below, a waiting queue with Q&apos;s remaining tokens greyed out &ldquo;continues next iteration&rdquo; and request R
          waiting. The reader should notice the fixed-size bar and the order: decode, unfinished prefills, new prefills.</>}
      />

      <h2>What chunking costs</h2>
      <p>Chunking is not entirely free. Three costs are worth knowing:</p>
      <ul>
        <li>
          <strong>Re-reading the prompt&apos;s KV.</strong> Chunk <Tex>{"k"}</Tex> attends to the keys and values of all <Tex>{"k-1"}</Tex> earlier chunks, so those
          are read from HBM again for every chunk. With 17 chunks, the early part of Dee&apos;s KV cache is read up to 16 times. For moderate prompts this is small next
          to the weight traffic; for very long prompts with small chunks it adds up.
        </li>
        <li>
          <strong>Longer time to first token for the big prompt.</strong> Each of its chunks shares the iteration with decoders, and a too-small budget stretches it
          across many weight reads, as the calculator showed.
        </li>
        <li>
          <strong>It does not remove interference, only bounds it.</strong> Decoders still run a bit slower while a prefill is in progress (8.3 ms instead of 6 ms in
          our example). Workloads with very strict inter-token targets and very long prompts go further and put prefill and decode on <em>different GPUs</em>, the
          subject of <em>Disaggregated prefill and decode</em>.
        </li>
      </ul>
      <Callout kind="warn" title="Simplifications">
        All timings here are ideal roofline numbers at vendor peak, ignoring attention FLOPs (which grow with prompt length), kernel launch overhead and imperfect
        overlap. Real iterations are longer and the ridge sits higher in tokens. The decoders&apos; context is fixed at 1,024 tokens. Use the numbers for the
        shape of the trade-off, not for capacity planning.
      </Callout>
      <Picture>
        <p>
          Every iteration is a box of fixed size leaving the station every few milliseconds. The scheduler first puts in one token for every user who is mid-reply,
          then fills the empty space with slices of waiting prompts. A huge prompt never gets its own box; it travels in slices, a box at a time, and no box ever
          leaves late because of it.
        </p>
      </Picture>
      <Quiz
        q="An engine serves Llama 3 8B on an H100 with a token budget of 128. Streams are smooth, but users who paste long documents complain that the first token takes much longer than it used to. Why?"
        choices={[
          "Chunks of 128 make the attention result slightly wrong, so it must be recomputed",
          "128 is below the ridge (about 300 tokens here), so each iteration pays a full weight read for very few prefill tokens and the prompt needs many iterations",
          "The decoders get fewer tokens per iteration",
          "Chunked prefill disables the KV cache",
        ]}
        answer={1}
        explain="Below the ridge, an iteration's time is set by the weight read (about 5–6 ms) no matter how few tokens it carries. With room for only about 100 prefill tokens per iteration, an 8,192-token prompt needs about 80 iterations, roughly 0.5 s, versus about 0.14 s with a 512-token budget."
      />
      <Quiz
        q="With 30 users decoding, why can the engine add about 340 prefill tokens to a decode iteration without making it longer?"
        choices={[
          "Because prefill tokens don't need the weights",
          "Because the decode iteration is memory-bound: the tensor cores sit mostly idle while the weights stream, and those idle cycles can process prefill tokens",
          "Because prefill tokens are processed on the CPU",
          "Because the KV cache of the new prompt is already in memory",
        ]}
        answer={1}
        explain="The iteration's length is set by streaming about 20 GB from HBM (about 6 ms). In 6 ms the tensor cores could do about 370 tokens' worth of math, and the decoders use only 30. Extra prefill tokens fill that idle compute until the math time catches up with the memory time."
      />

      <Recap items={[
        <>Decode iterations are memory-bound (about 6 ms for 30 users here); a long prefill makes an iteration compute-bound and long (about 133 ms for 8,192 tokens).</>,
        <>Putting a whole long prompt into one iteration stalls every decoding stream for that long: the decoders&apos; inter-token latency jumps more than 20×.</>,
        <>Chunked prefill gives each iteration a token budget: decode tokens first, then slices of waiting prompts, so every iteration stays short.</>,
        <>The best budget sits a little above the ridge point in tokens; below it each chunk wastes a weight read, far above it the decoders slow down.</>,
        <>Mixed batches fill both halves of the roofline; Sarathi-Serve&apos;s stall-free scheduling reported 2.6–5.6× more serving capacity than vLLM under latency limits.</>,
      ]} />
      <p>Next: <em>Scheduling, queues and SLOs</em>, where we decide whose tokens go into each iteration when there isn&apos;t room for everyone.</p>
    </>
  );
}
