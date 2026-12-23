"use client";
import { useState } from "react";
import {
  Callout, Code, DataTable, Figure, Slider, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, ImageSlot,
} from "@/components/kit";

/* Shared numbers: Llama 3 8B on one H100 SXM (same as the previous chapter). */
const PARAMS = 8.03e9;
const KV_PER_TOK = 131072; // 128 KiB per token, FP16
const PEAK = 989e12; // H100 dense BF16
const MFU = 0.55; // a typical share of peak that a large prefill reaches (assumption)
const WEIGHT_READ_MS = (16e9 / 3.35e12) * 1000; // about 4.8 ms: a prefill can never beat one read of the weights

/** Roofline estimate of prefill time for n new tokens (attention term ignored; fine below a few thousand tokens). */
function prefillMs(n: number) {
  if (n <= 0) return 0;
  const compute = ((2 * PARAMS * n) / (PEAK * MFU)) * 1000;
  return Math.max(compute, WEIGHT_READ_MS);
}

/* ----------------------------------------------------------------------------
 * The one interactive figure: what a cache hit buys.
 * ------------------------------------------------------------------------- */
function Savings() {
  const [prefix, setPrefix] = useState(2000);
  const [suffix, setSuffix] = useState(200);
  const [hit, setHit] = useState(90);
  const [rps, setRps] = useState(20);
  const BLOCK = 16;
  const reusable = Math.floor(prefix / BLOCK) * BLOCK; // only full blocks are shared
  const total = prefix + suffix;
  const coldMs = prefillMs(total);
  const warmMs = prefillMs(total - reusable);
  const avgMs = (hit / 100) * warmMs + (1 - hit / 100) * coldMs;
  const gpuShareCold = (coldMs / 1000) * rps; // GPU-seconds of prefill per second of traffic
  const gpuShareAvg = (avgMs / 1000) * rps;
  const prefixMB = (reusable * KV_PER_TOK) / 1e6;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Shared prefix" value={prefix} min={0} max={16000} step={100} onChange={setPrefix} format={(v) => `${v.toLocaleString("en-US")} tok`} />
        <Slider label="Unique part" value={suffix} min={16} max={4000} step={16} onChange={setSuffix} format={(v) => `${v.toLocaleString("en-US")} tok`} />
        <Slider label="Cache hit rate" value={hit} min={0} max={100} onChange={setHit} format={(v) => `${v}%`} />
        <Slider label="Requests per second" value={rps} min={1} max={60} onChange={setRps} format={(v) => `${v}/s`} />
      </div>
      <Stats items={[
        ["Prefill, no cache", `${coldMs.toFixed(0)} ms`],
        ["Prefill, cache hit", `${warmMs.toFixed(1)} ms`],
        ["Average with hit rate", `${avgMs.toFixed(0)} ms`],
      ]} />
      <Stats items={[
        ["GPU busy on prefill, no cache", `${(gpuShareCold * 100).toFixed(0)}%`],
        ["GPU busy on prefill, cached", `${(gpuShareAvg * 100).toFixed(0)}%`],
        ["Memory to keep the prefix", `${prefixMB >= 1000 ? (prefixMB / 1000).toFixed(2) + " GB" : prefixMB.toFixed(0) + " MB"}`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        Llama 3 8B on one H100: prefill time ≈ 2 × 8.03B × tokens ÷ (55% of 989 TFLOP/s), never less than one 4.8 ms read of the 16 GB of weights.
        Attention FLOPs are ignored, so long prompts are slightly optimistic. Over 100% busy means one GPU cannot keep up.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        Picture a customer-support chatbot. Every request starts with the same 2,000-token system prompt: who the bot is, the company&rsquo;s policies, a few example answers.
        Then comes the customer&rsquo;s actual question, maybe 50 tokens. The server prefills all 2,050 tokens, computes their keys and values, writes the answer, and throws the KV cache away.
        A second later the next customer arrives, and the server computes the keys and values of the <em>same</em> 2,000 tokens all over again.
      </p>
      <p>
        This chapter is about not doing that. <strong>Prefix caching</strong> keeps the KV cache of text that many requests share and reuses it. You will see why only a <em>prefix</em> can be reused,
        how vLLM finds a match by hashing blocks, how SGLang organises the cache as a tree of prompts, what it saves (and what it does not), and how to write prompts that hit the cache.
      </p>

      <h2>The same work, again and again</h2>
      <p>
        First, how much work is wasted? Recall the rule of thumb from <em>Parameter and FLOP budget</em>: a forward pass costs about 2 FLOPs per parameter per token.
        For Llama 3 8B the 2,000-token system prompt costs 2 × 8.03 billion × 2,000 ≈ <strong>32 TFLOP</strong> of prefill. Recall from <em>Prefill vs decode</em> that prefill is compute-bound, so at a realistic 55% of an H100&rsquo;s 989 TFLOP/s that takes about <strong>60 ms</strong>.
      </p>
      <p>
        Sixty milliseconds sounds small. Now multiply. At 20 requests per second, the GPU spends 20 × 60 ms = 1.2 seconds of compute <em>every second</em> recomputing the identical system prompt.
        One H100 cannot keep up with the system prompt alone, before it has written a single word for anyone. And every one of those customers waits an extra 60 ms for their first token.
      </p>
      <ImageSlot
        id="three-requests-one-prompt"
        title="Three requests, one shared system prompt"
        brief={<>Three horizontal prompt bars stacked vertically, labelled Request 1, 2, 3, arriving at 0 s, 0.4 s, 0.9 s. Each bar has a long left part (&ldquo;system prompt, 2,000 tokens&rdquo;) drawn in the same colour and pattern in all three, and a short right part with a different colour per request (&ldquo;question A, 50 tok&rdquo;, &ldquo;question B, 80 tok&rdquo;, &ldquo;question C, 40 tok&rdquo;). On the right, a small GPU icon with &ldquo;prefill: 32 TFLOP, about 60 ms&rdquo; next to each bar. The reader should notice that two thirds of the GPU work in this picture is the same computation repeated three times.</>}
      />

      <h2>Why a prefix, and only a prefix, can be reused</h2>
      <p>
        Can we really reuse keys and values computed for a different request? Recall from <em>Self-attention step by step</em> that in a decoder-only model each token may look only at itself and the tokens <em>before</em> it (the causal mask).
        So the key and value of token number 7, in every layer, depend on tokens 1 to 7 and on nothing after them.
      </p>
      <p>
        That gives the rule. If two prompts agree on their first <Tex>{"n"}</Tex> tokens, then the keys and values for those <Tex>{"n"}</Tex> positions are <strong>exactly equal</strong> in both, bit for bit (given the same model, weights and numeric format).
        Whatever comes afterwards cannot reach back and change them. One stored copy can serve both requests.
      </p>
      <p>
        The rule also shows the limit. Suppose two prompts differ only in token 3: <em>&ldquo;Today is Monday. You are a helpful assistant&hellip;&rdquo;</em> versus <em>&ldquo;Today is Tuesday. You are a helpful assistant&hellip;&rdquo;</em>.
        The words &ldquo;You are a helpful assistant&rdquo; are the same, but in the first layer already their keys and values mixed in &ldquo;Monday&rdquo; or &ldquo;Tuesday&rdquo;, and from layer 2 on everything depends on everything before it.
        So from token 3 onwards nothing matches, even though most of the text is identical. Identical text in the middle of a prompt is not reusable; only a shared <em>beginning</em> is.
      </p>
      <ImageSlot
        id="causal-reuse-boundary"
        title="Where reuse stops: the first differing token"
        brief={<>Two rows of token boxes, one above the other: row 1 &ldquo;Today | is | Monday | . | You | are | a | helpful | assistant&rdquo;, row 2 the same but with &ldquo;Tuesday&rdquo;. Under each token, a small stacked column of 3 squares standing for its K/V in layers 1–3. Columns for &ldquo;Today&rdquo; and &ldquo;is&rdquo; are green in both rows with an &ldquo;=&rdquo; sign between rows. From &ldquo;Monday/Tuesday&rdquo; onwards all columns are red, with a thin arrow from the differing token fanning out to every later column (&ldquo;attention carries the difference forward&rdquo;). A vertical dashed line before token 3 is labelled &ldquo;reuse stops here&rdquo;. The reader should notice that the identical words at the end still get red columns.</>}
      />
      <Quiz
        q="Two prompts are identical except that one has an extra space in its very first line. How much of the KV cache can they share?"
        choices={[
          "Almost all of it, since 99.9% of the text is the same.",
          "Only the tokens before the first token that differs.",
          "All of it, because whitespace is ignored by the model.",
          "Everything except the line with the space.",
        ]}
        answer={1}
        explain="Each token's keys and values depend on every token before it. The extra space changes the token sequence (it usually produces a different token), so every position from that point on sees a different history and gets different K and V. Only the identical beginning is shareable."
      />

      <h2>Finding a match: hashing blocks</h2>
      <p>
        The previous chapter, <em>Fragmentation and PagedAttention</em>, already did the hard part. The KV cache lives in fixed-size blocks (16 tokens in vLLM), each request has a block table, and two block tables may point at the same physical block, protected by a reference count.
        For parallel sampling the sharing was easy because the engine <em>knew</em> the samples shared a prompt. Across unrelated requests the engine must <em>discover</em> it: when a new prompt arrives, which of its blocks already exist in memory?
      </p>
      <p>
        vLLM&rsquo;s answer, called <strong>automatic prefix caching</strong>, is to give every full block a name that describes the entire history leading up to it. The name is a hash:
      </p>
      <Tex block>{"h_i = \\text{hash}\\big(h_{i-1},\\ \\text{tokens of block } i,\\ \\text{extras}\\big)"}</Tex>
      <p>
        Because <Tex>{"h_{i-1}"}</Tex> already summarises every block before it, two blocks get the same hash only if they hold the same tokens <em>and</em> sit behind the same prefix. That is exactly the condition under which their KV is identical.
        The <em>extras</em> cover anything else that changes the KV: which LoRA adapter is active, the hashes of any images in the block, and an optional per-tenant <strong>cache salt</strong>.
        A global table maps each hash to the physical block holding its KV.
      </p>
      <p>Here is a worked example with a toy block size of 4 tokens. Request 1 has been served; request 2 arrives.</p>
      <DataTable
        head={["Block", "Request 1 tokens", "Request 2 tokens", "Hash for request 2", "Result"]}
        rows={[
          ["0", "You are a helpful", "You are a helpful", "h₀ = hash(∅, tokens)", "hit: reuse physical block #12"],
          ["1", "support bot for Acme", "support bot for Acme", "h₁ = hash(h₀, tokens)", "hit: reuse #3"],
          ["2", ". Be polite and", ". Be polite and", "h₂ = hash(h₁, tokens)", "hit: reuse #40"],
          ["3", "brief. Q: where", "brief. Q: how", "h₃ = hash(h₂, tokens)", "miss: tokens differ, compute"],
          ["4", "is my parcel?", "do I return", "h₄ = hash(h₃, tokens)", "miss: computed"],
          ["5", "(partial, 0 tok)", "an item? (2 tok)", "not hashed yet", "partial block, never shared"],
        ]}
      />
      <p>
        The engine walks request 2&rsquo;s blocks in order, looking up each hash, and stops at the first miss. The 12 tokens of blocks 0–2 are not prefilled at all: their block table entries simply point at the existing physical blocks, whose reference counts go up by one.
        Prefill starts at token 13. Note the rounding: the matched prefix is always a whole number of blocks, and a partly filled last block is never shared, because more tokens will still be written into it.
      </p>
      <Code title="the lookup, in Python-like pseudocode">{`def allocate_with_prefix_cache(tokens, block_size=16):
    table, parent = [], None
    for i in range(len(tokens) // block_size):         # full blocks only
        chunk = tuple(tokens[i*block_size:(i+1)*block_size])
        h = hash((parent, chunk, extra_keys))           # extra_keys: LoRA id, image hashes, cache_salt
        block = cached_blocks.get(h)
        if block is None:                               # first miss: stop matching
            break
        block.ref_count += 1
        table.append(block)
        parent = h
    num_cached = len(table) * block_size
    return table, num_cached                            # prefill runs only on tokens[num_cached:]`}</Code>
      <ImageSlot
        id="block-hash-chain"
        title="A chain of block hashes"
        brief={<>A row of 6 block boxes for request 2 (4 tokens each, token text written inside). Above each block, a small hash tag h₀ … h₄, with an arrow from each tag into the next one to show that each hash includes the previous one. Below, a &ldquo;hash table&rdquo; column on the right mapping h₀ → #12, h₁ → #3, h₂ → #40. Blocks 0–2 are green with dotted arrows down to the physical blocks #12, #3, #40 in a pool (pool drawn as a grid of 12 squares, some owned by other requests). Block 3 is marked with a red &ldquo;miss&rdquo; stamp; blocks 3–4 are orange &ldquo;compute now&rdquo;; block 5 is half-filled and grey &ldquo;partial, not shared&rdquo;. The reader should notice that matching stops at the first miss.</>}
      />
      <p>
        What happens to a cached block when the request that used it finishes? Its reference count drops to zero, but vLLM does not erase it. The block goes onto the free list <em>with its contents and hash intact</em>.
        If a new request asks for that hash before the block is handed out again, it is a hit. When the engine needs a fresh block, it takes the one that has gone unused the longest: <strong>least recently used</strong> (LRU) eviction.
        So the prefix cache costs no extra memory at all. It lives in memory that would otherwise be idle, and running requests always win.
      </p>

      <h2>A tree of prefixes: RadixAttention</h2>
      <p>
        SGLang, from the LMSYS group (Zheng et al., NeurIPS 2024), organises the same idea differently. Think of all the prompts the server has seen recently. Many share a beginning, branch apart, and some branch again.
        That shape is a tree, and SGLang stores it as a <Term tip="A tree in which each edge is labelled with a run of tokens, not a single token, and a node with only one child is merged into its parent. It stores many sequences that share beginnings compactly.">radix tree</Term>:
        each edge holds a run of tokens together with their KV blocks, and the path from the root to any node spells out a cached prefix. SGLang calls the technique <strong>RadixAttention</strong>.
      </p>
      <p>Follow three requests through it.</p>
      <ol>
        <li><strong>R1 = system prompt + question 1.</strong> The tree is empty, so all tokens are computed. Afterwards the tree has one edge from the root: &ldquo;system prompt + question 1&rdquo;.</li>
        <li><strong>R2 = system prompt + question 2.</strong> The lookup walks down from the root and matches the system prompt, then diverges. The edge is <em>split</em> at that point into a shared &ldquo;system prompt&rdquo; edge with two children, &ldquo;question 1&rdquo; and &ldquo;question 2&rdquo;. Only question 2 is prefilled.</li>
        <li><strong>R3 = R1&rsquo;s conversation, next turn:</strong> system prompt + question 1 + the bot&rsquo;s answer + a follow-up. It matches all the way down the &ldquo;question 1&rdquo; branch, and only the answer (already generated, so its KV was already stored when it was decoded) and follow-up hang off as a new child. In practice only the follow-up needs prefill.</li>
      </ol>
      <ImageSlot
        id="radix-tree-growth"
        title="A radix tree growing over three requests"
        brief={<>Three panels side by side, labelled &ldquo;after R1&rdquo;, &ldquo;after R2&rdquo;, &ldquo;after R3&rdquo;. Panel 1: root dot, one long edge labelled &ldquo;system prompt (2,000) + Q1 (40)&rdquo;. Panel 2: the same edge split into &ldquo;system prompt (2,000)&rdquo; with two child edges &ldquo;Q1 (40)&rdquo; and &ldquo;Q2 (60)&rdquo;; the Q2 edge is orange (just computed), the rest green (reused). Panel 3: adds a child under Q1: &ldquo;answer 1 (120) + follow-up (30)&rdquo;, orange only on the follow-up. Under each panel, a tiny tally: &ldquo;reused 0 / computed 2,040&rdquo;, &ldquo;reused 2,000 / computed 60&rdquo;, &ldquo;reused 2,160 / computed 30&rdquo;. The reader should notice the edge split in panel 2 and how the shared trunk serves every branch.</>}
      />
      <p>
        Each node carries a reference count of running requests that use it. When memory runs short, SGLang evicts the <strong>least recently used leaf</strong> whose count is zero. Evicting leaves first is the clever part: a shared trunk like the system prompt is an inner node,
        so it stays cached as long as any branch below it survives, and only becomes a leaf (and evictable) once all its branches have gone.
      </p>
      <p>
        The tree also lets the scheduler help. When many requests are waiting, SGLang serves the ones with the <strong>longest cached prefix</strong> first, instead of strictly first come, first served, so that requests sharing a branch run while that branch is still in memory.
        The paper proves that visiting requests in depth-first order of the tree maximises the hit rate (when the cache can hold the longest request), and warns that pure greedy ordering can starve unlucky requests, so real schedulers mix in fairness.
        Across agent, few-shot, reasoning, JSON, RAG and multi-turn chat benchmarks, SGLang reported hit rates of 50–99% and <strong>up to 6.4× higher throughput</strong> than the engines it was compared against.
      </p>
      <ImageSlot
        id="radix-eviction"
        title="Evict leaves first, keep the trunk"
        brief={<>One radix tree: root → &ldquo;system prompt&rdquo; (thick trunk) → four leaves &ldquo;Q1&rdquo;, &ldquo;Q2&rdquo;, &ldquo;Q3&rdquo;, &ldquo;Q4&rdquo;, plus a separate branch root → &ldquo;few-shot examples&rdquo; → &ldquo;Q5&rdquo;. Each node shows a reference-count badge (trunk 2, Q1 1, Q2 0, Q3 1, Q4 0, few-shot 0, Q5 0) and a &ldquo;last used&rdquo; time. Q2 and Q5 get a red cross with the label &ldquo;evicted (LRU leaf, count 0)&rdquo;; a note at the trunk: &ldquo;inner node: cannot be evicted while it has children&rdquo;. The reader should notice that the most widely shared text is the last thing to go.</>}
      />
      <DataTable
        head={["", "Block hashing (vLLM)", "Radix tree (SGLang)"]}
        rows={[
          ["Lookup", "Hash each full block, probe a hash table, stop at the first miss", "Walk down the tree comparing tokens"],
          ["Match granularity", "Whole blocks (16 tokens by default)", "Token-level in the tree; KV still stored in pages"],
          ["Eviction", "LRU over free blocks (reference count 0)", "LRU over leaves (reference count 0)"],
          ["Scheduling", "First come, first served by default", "Can prefer requests with longer cached prefixes"],
          ["Default", "On in vLLM V1", "On; turn off with --disable-radix-cache"],
        ]}
      />
      <Analogy title="A shared stack of photocopies">
        <p>
          Imagine an office where every new case starts with the same 40-page policy pack. Instead of printing it for each case, the clerk keeps a copy on the shelf and clips it to the front of each new folder.
          Some cases also share a second section, say the returns appendix, so that sits on the shelf too, filed under the policy pack. When the shelf is full, the clerk throws out the copy nobody has touched for longest,
          starting with the most specific appendices; the policy pack, which everything else builds on, goes last.
        </p>
        <p>Where it breaks: a photocopy can be clipped to any folder, in any position. Cached KV only works at the very front; an appendix is useless unless everything before it matches too.</p>
      </Analogy>

      <h2>What it saves, and what it does not</h2>
      <p>
        A cache hit removes prefill work for the matched tokens. That cuts two things: <strong>time to first token</strong> (TTFT) for the user, and <strong>GPU compute</strong> that the server can spend on other requests.
        It does nothing for decode. The output tokens still have to be generated one by one, and each decode step still reads the full KV cache, shared part included (recall from <em>Why decode is memory-bound</em> that decode cost grows with context length, not with how the context was computed).
      </p>
      <Figure caption="Drag the shared prefix, the unique part and the hit rate. Notice that a long shared prefix with a short question gives the biggest win, that the cached prefill can never drop below the 4.8 ms weight read, and how quickly an uncached system prompt saturates the GPU as requests per second rise.">
        <Savings />
      </Figure>
      <p>
        Two details from the figure are worth spelling out. First, the time with a hit does not fall to zero. Even a tiny prefill must stream all 16 GB of weights through the chip once, about 4.8 ms on an H100. That is the roofline from <em>The roofline model</em> again: with few tokens, prefill turns memory-bound.
        Second, the memory cost is real but modest. A 2,000-token prefix of Llama 3 8B is 2,000 × 128 KiB ≈ 262 MB, stored <em>once</em> no matter how many requests use it at the same time. Without caching, 50 concurrent requests would each hold their own copy, about 13 GB. So sharing also <em>saves</em> memory, which allows a bigger batch.
      </p>
      <p>The win is largest wherever many requests share a long beginning:</p>
      <ul>
        <li><strong>System prompts and few-shot examples</strong>: the chatbot above.</li>
        <li><strong>Multi-turn chat</strong>: turn 5 of a conversation is turns 1–4 plus a new message, so the whole history is a prefix of the next request.</li>
        <li><strong>Agents</strong>: each step re-sends the growing history plus a tool result. You will see in <em>Agentic and multi-step workloads</em> that this can make prefix caching the difference between affordable and not.</li>
        <li><strong>Many questions about one document</strong>: put the document first, the question last.</li>
        <li><strong>Parallel sampling, beam search and tree search</strong>: many continuations of one prompt.</li>
      </ul>
      <Picture>
        <p>
          The KV pool is not only a workspace for running requests; it is also a cache of past prompts, organised as a tree of shared beginnings. A new request walks down that tree as far as its tokens match,
          borrows every block on the way, and computes only the branch that is new. Idle blocks stay filled until someone needs the space.
        </p>
      </Picture>

      <h2>Writing prompts that hit the cache</h2>
      <p>
        Because matching stops at the first differing token, the <em>order</em> of a prompt decides the hit rate. The rule is simple: <strong>stable content first, variable content last</strong>.
      </p>
      <ImageSlot
        id="cache-friendly-layout"
        title="Cache-hostile versus cache-friendly prompt layout"
        brief={<>Two stacked prompt layouts, each a horizontal bar made of labelled segments. Bad layout: &ldquo;timestamp 10:42:07&rdquo; | &ldquo;user name&rdquo; | &ldquo;system prompt (2,000)&rdquo; | &ldquo;tool definitions (1,500)&rdquo; | &ldquo;question&rdquo;; a red &ldquo;first difference&rdquo; marker sits on the very first segment, and the whole bar is red (&ldquo;0 tokens reused&rdquo;). Good layout: &ldquo;tool definitions&rdquo; | &ldquo;system prompt&rdquo; | &ldquo;conversation so far&rdquo; | &ldquo;timestamp, user name&rdquo; | &ldquo;question&rdquo;; green up to the timestamp, red after (&ldquo;3,500+ tokens reused&rdquo;). The reader should notice that the same content, reordered, changes the hit rate from 0% to almost 100%.</>}
      />
      <p>Common ways teams accidentally get a hit rate of zero:</p>
      <ul>
        <li>A <strong>timestamp, request ID or user name</strong> at the top of the system prompt. Put it after the stable part, or leave it out.</li>
        <li><strong>Tool definitions or JSON</strong> serialised in a random order (for example, keys taken from an unordered map). Sort them.</li>
        <li><strong>Editing history</strong>: summarising or trimming the start of a long conversation changes the prefix, so the next turn misses completely.</li>
        <li><strong>Retrieved documents</strong> (RAG) inserted before the instructions, in a different order each time.</li>
      </ul>
      <p>
        Commercial APIs expose the same mechanism and price it. Anthropic&rsquo;s API lets you mark the end of the cacheable part with <code>cache_control</code>; the prefix is built in the order tools, then system prompt, then messages, so changing a tool definition invalidates everything after it.
        A cache write costs 1.25× the normal input price (for the default 5-minute lifetime) and a read costs a tenth of it or less, depending on the model. OpenAI caches long prompts automatically and also bills cached tokens at a discount.
        Those prices are a fair hint at the underlying economics: a cache hit really does skip most of the work.
      </p>
      <Code title="marking a cacheable prefix with Anthropic's Messages API">{`{
  "model": "claude-sonnet-5-6",
  "max_tokens": 1024,
  "system": [
    { "type": "text", "text": "<2,000 tokens of policies and examples>",
      "cache_control": { "type": "ephemeral" } }
  ],
  "messages": [ { "role": "user", "content": "Where is my parcel?" } ]
}`}</Code>
      <p>On your own GPUs, the engines do this without any change to the request:</p>
      <Code title="turning prefix caching on (or off) in open-source engines">{`# vLLM V1: automatic prefix caching is on by default
vllm serve meta-llama/Llama-3.1-8B-Instruct            # --no-enable-prefix-caching turns it off

# SGLang: RadixAttention is on by default
python -m sglang.launch_server --model-path meta-llama/Llama-3.1-8B-Instruct   # --disable-radix-cache turns it off`}</Code>
      <Quiz
        q="A chat app puts the current date and time, to the second, as the first line of its 3,000-token system prompt. Prefix caching is on. What hit rate should it expect on the system prompt?"
        choices={[
          "About 100%, because the rest of the prompt never changes.",
          "About 50%.",
          "Close to 0%, because the first block differs for almost every request.",
          "It depends on the block size only.",
        ]}
        answer={2}
        explain="The first block contains the timestamp, so its hash differs every second, and every later block's hash includes the first one. Matching stops at block 0. Moving the timestamp to the end of the prompt (or rounding it to the day) restores nearly full reuse."
      />

      <h2>Across many GPUs, and across tenants</h2>
      <p>
        A prefix cache lives in one engine&rsquo;s GPU memory. If a deployment runs ten copies of the model behind a load balancer that sends requests at random, a follow-up message lands on the replica holding its conversation only one time in ten.
        So large deployments route by cache: they send each request to the replica most likely to hold its prefix. That is <strong>cache-aware routing</strong>, covered in <em>Request routing and load balancing</em>; NVIDIA Dynamo, llm-d and the SGLang router all do a version of it.
      </p>
      <p>
        A second limit is size. GPU memory holds a few hundred thousand tokens of KV; popular system prompts, long documents and paused conversations would happily fill far more.
        The natural next step is to move cold blocks to CPU memory or SSD instead of evicting them, the subject of the next chapter.
      </p>
      <Callout kind="warn" title="A shared cache can leak information">
        If users of one service share a cache, a cache hit is <em>observable</em>: the first token arrives noticeably faster. An attacker can time requests to learn whether someone else recently sent a particular prefix, a known timing side channel in hosted LLM APIs.
        Multi-tenant services therefore scope caches per customer or organisation. vLLM supports this with a per-request <code>cache_salt</code>, which is folded into the first block&rsquo;s hash so that different tenants can never match each other&rsquo;s blocks.
      </Callout>
      <Callout kind="note" title="Simplifications">
        The figure ignores attention FLOPs, which make long prefills cost more than the linear estimate, and so makes long-prompt savings look slightly smaller than they are.
        &ldquo;Bit-for-bit equal&rdquo; is true mathematically. In practice, GPU kernels may add numbers in a different order depending on batch shape, so a prefix computed fresh can differ from the cached copy in the last bits. Both are valid results of the model; it only means cached and uncached runs are not always bit-identical.
      </Callout>

      <Quiz
        q="Prefix caching is on and the hit rate is 95% on a 6,000-token shared prefix. Which metric improves the least?"
        choices={[
          "Time to first token.",
          "Prefill GPU compute per request.",
          "Time per output token during decode.",
          "KV memory used by many concurrent requests that share the prefix.",
        ]}
        answer={2}
        explain="The cache skips prefill work, which helps TTFT and compute, and shared blocks are stored once, which saves memory. But each decode step still reads the whole 6,000-token KV cache, shared or not, so time per output token barely changes."
      />
      <Recap items={[
        <>In a causal model each token&rsquo;s keys and values depend only on the tokens before it, so prompts that share a beginning share that part of the KV cache exactly; identical text later in a prompt does not.</>,
        <>vLLM names each full block by a hash of its tokens and the previous block&rsquo;s hash, looks the chain up in a table and stops at the first miss; matches are whole blocks.</>,
        <>SGLang stores cached prefixes as a radix tree, evicts least recently used leaves first so shared trunks survive, and can schedule requests to maximise hits; it reported up to 6.4× higher throughput.</>,
        <>A hit cuts TTFT and prefill compute (never below one weight read) and stores shared KV once; it does not speed up decode.</>,
        <>Put stable content first and variable content last; scope caches per tenant, and route requests to the replica that holds their prefix.</>,
      ]} />
      <p>Next: <em>Offloading and compression</em>, where the KV cache spills out of GPU memory into CPU memory, SSDs and remote stores, or shrinks so that it fits.</p>
    </>
  );
}
