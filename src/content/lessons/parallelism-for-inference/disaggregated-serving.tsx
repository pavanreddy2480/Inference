"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Tex, Code, DataTable, Term,
  Analogy, Picture, Recap, Quiz, Stats, Choice, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Shared assumptions. Prefill runs at about half of an H100's dense BF16 peak.
 * Prefill FLOPs ≈ 2 × active parameters × prompt tokens (attention term ignored).
 * ------------------------------------------------------------------------- */
const PREFILL_FLOPS_PER_GPU = 0.5 * 989e12;

const MODELS = {
  l70: { label: "Llama 3 70B", kv: 327680, active: 70.6e9, note: "80 layers × 8 KV heads × 128 × 2 (K and V) × 2 bytes" },
  l8: { label: "Llama 3 8B", kv: 131072, active: 8.03e9, note: "32 layers × 8 KV heads × 128 × 2 × 2 bytes" },
  ds: { label: "DeepSeek-V3 (MLA)", kv: 70272, active: 37e9, note: "61 layers × (512 + 64) values × 2 bytes" },
} as const;
type ModelId = keyof typeof MODELS;

const LINKS = {
  nvl: { label: "NVLink, same domain (450 GB/s)", gbs: 450 },
  ib: { label: "InfiniBand 400 Gb/s (≈ 50 GB/s)", gbs: 50 },
  e100: { label: "100 Gb Ethernet (≈ 12.5 GB/s)", gbs: 12.5 },
  e25: { label: "25 Gb Ethernet (≈ 3.1 GB/s)", gbs: 3.125 },
} as const;
type LinkId = keyof typeof LINKS;

function ms(s: number) {
  return s >= 1 ? `${s.toFixed(2)} s` : `${(s * 1000).toFixed(s < 0.01 ? 1 : 0)} ms`;
}

/* Widget 1: how big is the KV cache to move, and how long does it take? */
function TransferCalc() {
  const [model, setModel] = useState<ModelId>("l70");
  const [link, setLink] = useState<LinkId>("ib");
  const [prompt, setPrompt] = useState(8192);
  const M = MODELS[model];
  const gpus = 8; // prefill instance; each GPU has its own link
  const kvBytes = M.kv * prompt;
  const prefill = (2 * M.active * prompt) / (gpus * PREFILL_FLOPS_PER_GPU);
  const transfer = kvBytes / (gpus * LINKS[link].gbs * 1e9);
  const producedPerGpu = (PREFILL_FLOPS_PER_GPU / (2 * M.active)) * M.kv / 1e9; // GB/s of KV each prefill GPU creates
  return (
    <div>
      <div className="space-y-2">
        <Choice label="Model" value={model} onChange={setModel} options={(Object.keys(MODELS) as ModelId[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
        <Choice label="Link per prefill GPU" value={link} onChange={setLink} options={(Object.keys(LINKS) as LinkId[]).map((k) => ({ value: k, label: LINKS[k].label }))} />
        <Slider label="Prompt length" value={prompt} min={256} max={131072} step={256} onChange={setPrompt} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["KV cache per token", `${(M.kv / 1024).toFixed(0)} KiB`],
        ["KV cache for this prompt", kvBytes >= 1e9 ? `${(kvBytes / 1e9).toFixed(2)} GB` : `${(kvBytes / 1e6).toFixed(0)} MB`],
        ["Prefill on 8 H100s", ms(prefill)],
        ["Transfer, 8 links in parallel", ms(transfer)],
        ["Transfer ÷ prefill", `${((transfer / prefill) * 100).toFixed(1)}%`],
        ["KV each prefill GPU produces", `${producedPerGpu.toFixed(2)} GB/s`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        KV size: {M.note}, BF16. Prefill estimate: 2 × active parameters × tokens at about half of an H100&apos;s dense BF16 peak, ignoring the attention term
        (which makes long prompts slower, so the transfer share is even smaller). If the transfer is sent layer by layer during prefill, most of it is hidden.
      </p>
    </div>
  );
}

/* Widget 2: how many prefill instances does one decode instance need? */
function RatioCalc() {
  const [prompt, setPrompt] = useState(2000);
  const [out, setOut] = useState(200);
  // One instance = 8 H100s at TP 8, Llama 3 70B BF16.
  const prefillTokS = (8 * PREFILL_FLOPS_PER_GPU) / (2 * 70.6e9);
  const prefillReqS = prefillTokS / prompt;
  const freeBytes = 435e9; // 8 × (80 − 17.6 − 8) GB
  const batch = Math.max(1, Math.min(128, Math.floor(freeBytes / ((prompt + out) * 327680))));
  const kvRead = (batch * (prompt + out / 2) * 327680) / 8; // per GPU per step
  const step = 5.3e-3 + kvRead / 3.35e12 + 1.6e-3;
  const decodeTokS = batch / step;
  const decodeReqS = decodeTokS / out;
  const ratio = decodeReqS / prefillReqS;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Prompt length" value={prompt} min={100} max={32000} step={100} onChange={setPrompt} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Output length" value={out} min={20} max={4000} step={20} onChange={setOut} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["One prefill instance", `${prefillReqS.toFixed(1)} requests/s`],
        ["Decode batch that fits", `${batch} requests`],
        ["Decode step (TPOT)", `${(step * 1000).toFixed(1)} ms`],
        ["One decode instance", `${decodeReqS.toFixed(1)} requests/s`],
        ["Prefill instances per decode instance", ratio >= 1 ? `≈ ${ratio.toFixed(1)} : 1` : `≈ 1 : ${(1 / ratio).toFixed(1)}`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Rough model, Llama 3 70B in BF16, every instance 8 H100s at TP 8. Prefill at about half of peak; decode step = 5.3 ms of weight reads + KV reads at
        3.35 TB/s + 1.6 ms of all-reduces (from <em>Tensor parallelism</em>), batch capped at 128 or by free memory. Real systems also leave headroom for bursts.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Two people use the same chatbot. Ana is in the middle of a conversation and her answer is streaming in smoothly, word after word. Ben pastes a
        30,000-token contract and asks for a summary. Both requests land on the same GPUs. For the next second or so, Ana’s answer freezes mid-sentence
        while the GPUs read Ben’s contract. Nothing is broken; the server is doing exactly what it was built to do. The two requests simply want
        opposite things from the hardware.
      </p>
      <p>
        You have met both halves already. <strong>Prefill</strong> reads the whole prompt in one go and is limited by arithmetic. <strong>Decode</strong> writes
        one token at a time and is limited by memory bandwidth (recall <em>Prefill vs decode</em> and <em>Why decode is memory-bound</em>).{" "}
        <strong>Disaggregated serving</strong> stops making them share: one set of GPUs does only prefill, another does only decode, and the KV cache is passed
        from the first to the second. Every large deployment you saw in <em>Serving MoE</em> works this way.
      </p>
      <p>
        By the end of this chapter you will be able to explain why mixing the two phases hurts, follow one request through a disaggregated system, work out
        how big the KV hand-over is and whether your network can carry it, size the two pools against each other, and say when splitting is not worth it.
      </p>

      <h2>Two phases, two appetites, two clocks</h2>
      <p>
        Start with the roofline from <em>The roofline model</em>. An H100’s ridge point is about 295 FLOPs per byte in BF16. Prefill of a 2,000-token prompt
        does about 2,000 FLOPs for every weight byte it reads (each weight is used once per token), far right of the ridge: <strong>compute-bound</strong>.
        A decode step with 32 requests does about 32 FLOPs per weight byte, far left: <strong>memory-bound</strong>. The same GPU is the wrong shape for one of them
        at any given moment.
      </p>
      <p>Users also feel the two phases through two different clocks, and good services set a target for each:</p>
      <ul>
        <li>
          <strong>TTFT</strong>, time to first token: how long until the answer starts. Set by queueing plus prefill. A typical target might be a few hundred
          milliseconds for chat.
        </li>
        <li>
          <strong>TPOT</strong>, time per output token (also called inter-token latency): the gap between streamed tokens. Set by the decode step. Reading speed
          for a human is around 5–10 tokens per second, and many services aim for 20–50 ms per token.
        </li>
      </ul>
      <p>
        The DistServe paper (OSDI 2024) gave the useful measure a name: <Term tip="The number of requests per second that finish within both their TTFT and TPOT targets. Requests that miss a target do not count.">goodput</Term>,
        the rate of requests that meet <em>both</em> targets. Raw throughput can look great while half the users suffer; goodput only counts the ones who did not.
      </p>
      <ImageSlot
        id="pd-roofline-two-dots"
        title="Prefill and decode on the same roofline"
        brief={<>A log-log roofline for an H100 (BF16): sloped memory roof at 3.35 TB/s meeting the flat compute roof at 989 TFLOP/s, ridge marked at ≈ 295 FLOP/byte. Two dots: “decode, batch 32 ≈ 32 FLOP/B” on the slope (ochre, labelled “memory-bound: wants bandwidth”) and “prefill, 2,000-token prompt ≈ 2,000 FLOP/B” on the flat roof (clay, labelled “compute-bound: wants FLOPs”). Under the chart two small clock icons: “TTFT ← prefill” and “TPOT ← decode”. The reader should notice the two phases sit on opposite sides of the ridge.</>}
      />

      <h2>How the phases get in each other’s way</h2>
      <p>
        Here is a tiny scenario with real-ish numbers: Llama 3 70B on one server of eight H100s at TP 8. From <em>Tensor parallelism</em>, a decode step for a
        small batch takes about 7 ms. Two requests, R1 and R2, are decoding. Then R3 arrives with an 8,000-token prompt, whose prefill takes roughly 290 ms
        (2 × 70.6 billion × 8,000 FLOPs at about half the GPUs’ peak). Three ways to handle it:
      </p>
      <DataTable
        head={["", "R1 and R2 (decoding)", "R3 (new prompt)"]}
        rows={[
          [<strong key="a">Colocated, whole prompt at once</strong>, "Stream freezes for about 290 ms: 40 tokens’ worth of silence", "TTFT ≈ 290 ms"],
          [<strong key="b">Colocated, chunked prefill</strong>, "No freeze, but each step carries a slice of R3’s prompt: steps grow from 7 ms to roughly 20 ms for about a third of a second", "TTFT ≈ 300+ ms, spread over many mixed steps"],
          [<strong key="c">Disaggregated</strong>, "Steady 7 ms steps; R3 never touches their GPUs", "TTFT ≈ 290 ms + KV transfer (a few ms) + one decode step"],
        ]}
      />
      <p>
        Chunked prefill (from <em>Chunked prefill and mixed batches</em>) is the colocated answer, and a good one: it turns a long freeze into a stretch of slower
        steps. But it cannot make the interference vanish, because every chunk still runs on the GPUs that are decoding. And the scheduler must keep trading
        one clock against the other: bigger chunks help TTFT and hurt TPOT; smaller chunks the reverse.
      </p>
      <ImageSlot
        id="pd-three-timelines"
        title="Three requests, three ways to schedule them"
        brief={<>Three horizontal timelines (0 to 500 ms), one per approach. Rows R1, R2 show decode steps as small ticks (blue, every 7 ms); row R3 shows its prefill (clay). (1) Colocated: R1 and R2 ticks stop for a 290 ms gap while R3’s clay block runs, then resume. (2) Chunked: R3’s prefill is cut into ~16 slices interleaved with R1/R2 ticks; ticks keep coming but spaced ~20 ms apart during that period. (3) Disaggregated: two GPU pools drawn as separate bands; R1/R2 ticks stay 7 ms apart on the “decode GPUs” band, R3’s clay block runs on the “prefill GPUs” band, then a short ochre arrow “KV transfer” hands R3 over and its ticks start. The reader should notice that only option 3 keeps R1 and R2’s rhythm untouched.</>}
      />
      <p>
        There is a second, quieter problem with sharing. One pool means one configuration: the same parallelism, the same batch size limits, the same GPU type
        for both phases. Prefill would like enough compute to keep TTFT low; decode would like enough memory to hold a big batch of KV caches. A colocated
        deployment has to pick one compromise.
      </p>

      <h2>Splitting the work: one request’s journey</h2>
      <p>A disaggregated system has four parts: a router, a prefill pool, a decode pool, and a way to move KV caches between them. Follow one request:</p>
      <ol>
        <li>
          <strong>Route.</strong> The request arrives at a router, which picks a prefill worker (ideally one that already holds part of this prompt in its
          prefix cache, as in <em>Prefix and radix caching</em>) and a decode worker with room for one more sequence.
        </li>
        <li>
          <strong>Prefill.</strong> The prefill worker runs the prompt through the model in big, efficient matrix multiplies. This fills the KV cache for every
          layer and produces the first output token.
        </li>
        <li>
          <strong>Hand over.</strong> The KV cache moves to the decode worker, usually GPU to GPU over RDMA, without passing through either CPU. The decode worker
          has already set aside free KV blocks (recall <em>Fragmentation and PagedAttention</em>), and the bytes land straight in them.
        </li>
        <li>
          <strong>Decode.</strong> The decode worker adds the sequence to its running batch at the next step and streams tokens until the answer is done. It
          never stops to read anybody’s prompt.
        </li>
      </ol>
      <p>
        Some systems turn step 1 around: the request goes to a decode worker first, which decides whether the prompt is long enough to be worth sending to
        the prefill pool, or short enough to prefill locally. NVIDIA Dynamo calls this <em>conditional disaggregation</em>; a three-token “thanks!” does not need
        a trip across the network.
      </p>
      <ImageSlot
        id="pd-architecture"
        title="Router, prefill pool, decode pool and the KV hand-over"
        brief={<>Left: a “router” box receiving requests. Middle-left: a “prefill pool” (clay) of two 8-GPU instances, labelled “compute-bound, big GEMMs, sized for TTFT”. Middle-right: a “decode pool” (blue) of three 8-GPU instances, labelled “memory-bound, big batches, sized for TPOT”. Between the pools, a thick ochre arrow “KV cache over RDMA (NIXL / Mooncake)” carrying small stacked blocks (one per layer). Router arrows: to prefill (“prompt”), and a dashed one straight to decode (“short prompt: prefill locally”). On the right, streamed tokens leaving the decode pool. Number the steps 1–4 as in the text. The reader should notice the two pools are sized and tuned separately.</>}
      />
      <Analogy title="A restaurant with a prep kitchen and a line">
        <p>
          In a busy restaurant the prep kitchen does the heavy, batchable work (chopping forty onions, making stock) and the line cooks do the fast,
          per-plate work during service. If the line cooks also had to chop onions whenever a big order arrived, every table would wait. Prep hands its work
          to the line in containers. Here the prep kitchen is the prefill pool, the line is the decode pool, and the containers are KV caches. The analogy
          breaks in one place: in a kitchen the containers are cheap to carry, while a KV cache can weigh gigabytes, which is the next section.
        </p>
      </Analogy>

      <h2>The price: moving the KV cache</h2>
      <p>
        The new cost of disaggregation is the hand-over. Recall from <em>The KV cache</em> that every token stores a key and a value vector for every layer
        and every KV head:
      </p>
      <Tex block>{"\\text{KV bytes per token} = 2 \\times \\text{layers} \\times \\text{KV heads} \\times \\text{head dim} \\times \\text{bytes per value}"}</Tex>
      <p>
        For Llama 3 70B that is 2 × 80 × 8 × 128 × 2 = 327,680 bytes, 320 KiB per token. An 8,000-token prompt has a 2.6 GB KV cache. That sounds alarming
        until you compare it with the links:
      </p>
      <ul>
        <li>Over one 400 Gb/s InfiniBand card (about 50 GB/s): about 52 ms.</li>
        <li>
          Over eight such cards, one per GPU, each sending its own GPU’s share (with TP 8, each GPU holds one KV head, so the cache is already in eight pieces):
          about 6.5 ms.
        </li>
        <li>Inside one NVLink domain at 450 GB/s per GPU: well under a millisecond per GPU’s share.</li>
      </ul>
      <p>
        Against a prefill of about 290 ms, even the single-card case adds under a fifth, and the eight-card case adds a couple of percent. Now notice something neat.
        Both the prefill time and the KV size grow in proportion to the prompt length (ignoring attention’s extra cost for long prompts). So their ratio is a
        property of the model, not the prompt. Each H100 prefilling Llama 3 70B at half its peak processes about 3,500 tokens per second, and so produces only about
        <strong> 1.1 GB/s of KV cache</strong>. A 50 GB/s network card per GPU has room to spare, more than forty times over.
      </p>
      <Figure caption="Start with Llama 3 70B on InfiniBand: the transfer is about 2% of the prefill time, at any prompt length. Switch to 25 Gb Ethernet and watch it grow. Then pick DeepSeek-V3: its compressed MLA cache makes the hand-over about five times lighter per token.">
        <TransferCalc />
      </Figure>
      <p>
        Two engineering tricks make the hand-over even cheaper in practice. First, <strong>send layer by layer</strong>: as soon as layer 1’s KV cache is
        written, it can leave while layer 2 is still computing, so most of the transfer hides under the prefill. Second, models with grouped-query attention or
        MLA have small caches to begin with (recall <em>MHA, MQA and GQA</em> and <em>Multi-head latent attention (MLA)</em>), and KV cache quantization (from <em>KV
        cache quantization</em>) halves it again.
      </p>
      <ImageSlot
        id="pd-layerwise-overlap"
        title="Sending the KV cache layer by layer, while prefill is still running"
        brief={<>Two parallel lanes over time. Top lane “prefill GPU compute”: 80 consecutive clay blocks labelled L1, L2, … L80 (draw ~8 and an ellipsis). Bottom lane “network”: ochre blocks “send KV of L1”, “send KV of L2”…, each starting right after its layer finishes and overlapping the next layer’s compute. Only the last send (“L80”) sticks out past the end of prefill; bracket it as “the only exposed transfer time”. A second, smaller diagram underneath for comparison: “send everything after prefill” with one long ochre block after all compute. The reader should notice that layer-by-layer sending hides almost all of the transfer.</>}
      />
      <p>
        One complication is shape. The prefill and decode pools may use different parallelism (say TP 8 for prefill, TP 4 for decode), so the KV heads must be
        regrouped on the way, and the block layout on each side must match. This plumbing is what transfer libraries handle: NVIDIA’s <strong>NIXL</strong>{" "}
        (a point-to-point library that moves data across NVLink, InfiniBand, RoCE or Ethernet behind one interface), Moonshot AI’s <strong>Mooncake</strong>{" "}
        transfer engine, and connectors such as LMCache.
      </p>
      <Quiz
        q="A team runs Llama 3 70B with prefill on one 8-GPU server and decode on another, connected by one 100 Gb Ethernet card per GPU. For 4,000-token prompts, roughly how does the KV transfer compare with prefill?"
        choices={[
          "Transfer takes several times longer than prefill",
          "Transfer is roughly a tenth of the prefill time, and mostly hidden if sent layer by layer",
          "Transfer is free because the KV cache is tiny",
          "It depends only on the prompt length, not the link",
        ]}
        answer={1}
        explain="KV cache: 4,000 × 320 KiB ≈ 1.3 GB, about 13 ms over eight 12.5 GB/s links. Prefill: about 145 ms. So roughly 9%, and layer-by-layer sending hides most of it. The ratio does not depend on prompt length; it depends on the model (KV bytes per FLOP) and the link."
      />

      <h2>Sizing the two pools</h2>
      <p>
        Once the phases are separate, you decide how many GPUs each gets, and the right answer depends on the traffic. Long prompts with short answers (summarising
        documents, retrieval-augmented chat) load the prefill pool. Short prompts with long answers (writing, reasoning) load the decode pool. Work one case by hand.
      </p>
      <p>
        One 8-GPU prefill instance for Llama 3 70B handles about 28,000 prompt tokens per second, so with 2,000-token prompts about 14 requests per second. One 8-GPU
        decode instance with 128 requests in its batch takes about 10 ms per step (5.3 ms for weights, about 3 ms for the KV cache, 1.6 ms for all-reduces), so about
        12,500 tokens per second; at 200 output tokens per request, about 63 requests per second. To keep the decode instance fed you need about <strong>4.5 prefill
        instances per decode instance</strong>. Change the answers to 1,000 tokens and the balance flips to slightly more decode than prefill.
      </p>
      <Figure caption="Start at 2,000-token prompts and 200-token answers: prefill is the bottleneck, about 4–5 prefill instances per decode instance. Drag the output length up to 1,000 and watch the ratio fall below 1:1. Then make prompts very long and notice the decode batch shrinking as each request’s KV cache grows.">
        <RatioCalc />
      </Figure>
      <p>
        Engines describe a layout by its counts, for example “2P1D” for two prefill instances feeding one decode instance. Because the right ratio drifts with
        the traffic mix during the day, production systems rebalance automatically: Dynamo has a planner that watches TTFT and TPOT and moves GPUs between the
        pools, and the llm-d project builds similar scheduling on Kubernetes. The same logic produced the DeepSeek layout from <em>Serving MoE</em>: a prefill unit
        of 4 servers and a decode unit of 18, each with its own expert-parallel width.
      </p>
      <p>
        Separate pools also allow <strong>different hardware</strong>. Splitwise (Microsoft, ISCA 2024) explored running prefill on newer, compute-rich GPUs and decode
        on older ones whose memory bandwidth is still good. NVIDIA’s Rubin CPX, announced in 2025 for long-context work, takes the idea into silicon: up to 30 PFLOP/s
        of NVFP4 with 128 GB of cheaper GDDR7 memory instead of HBM, a chip shaped for the compute-heavy side.
      </p>
      <Callout>
        Disaggregation trades interference for a data transfer. The transfer is usually cheap, because a prefill GPU produces KV cache at only a few GB/s; the
        prize is that each phase gets its own GPUs, its own parallelism, its own batch policy and its own latency target.
      </Callout>

      <h2>Real systems and their numbers</h2>
      <p>The idea arrived in several research systems at once in 2024, and is now built into the main engines:</p>
      <DataTable
        head={["System", "What it showed", "Headline result (as reported)"]}
        rows={[
          ["DistServe (OSDI 2024)", "Separate prefill and decode GPUs, each with its own parallelism, chosen to maximise goodput", "7.4× more requests, or 12.6× tighter latency targets, than the systems it compared against"],
          ["Splitwise (Microsoft, ISCA 2024)", "Phase splitting, including different GPU types per phase", "1.4× throughput at 20% lower cost, or 2.35× throughput at the same cost and power"],
          ["Mooncake (Moonshot AI / Kimi, FAST 2025)", "A cluster-wide KV cache pool in CPU memory and SSD, with disaggregated prefill and decode around it", "Up to 5.25× throughput in simulated scenarios; 75% more requests on Kimi’s real workload"],
          ["NVIDIA Dynamo (2025)", "Open-source framework: disaggregated serving, KV-aware routing, NIXL transfers, a planner", "Up to 30× more requests for DeepSeek-R1 on GB200 NVL72; more than 2× throughput for Llama 70B on Hopper (NVIDIA’s figures)"],
        ]}
      />
      <p>
        Read these as “under the right conditions” numbers: each compares against a particular baseline under particular latency targets, and the big
        multipliers come from workloads where interference was hurting badly. In vLLM, a minimal prefill-decode pair on one machine looks like this (from its
        NixlConnector guide; the model is tiny so it runs anywhere):
      </p>
      <Code title="vLLM: one prefill instance, one decode instance, and a proxy in front">{`# prefill worker on GPU 0
CUDA_VISIBLE_DEVICES=0 VLLM_NIXL_SIDE_CHANNEL_PORT=5600 \\
vllm serve Qwen/Qwen3-0.6B --port 8100 \\
  --kv-transfer-config '{"kv_connector":"NixlConnector","kv_role":"kv_producer"}'

# decode worker on GPU 1
CUDA_VISIBLE_DEVICES=1 VLLM_NIXL_SIDE_CHANNEL_PORT=5601 \\
vllm serve Qwen/Qwen3-0.6B --port 8200 \\
  --kv-transfer-config '{"kv_connector":"NixlConnector","kv_role":"kv_consumer"}'

# a small proxy sends each request to prefill first, then to decode
python tests/v1/kv_connector/nixl_integration/toy_proxy_server.py --port 8192 \\
  --prefiller-hosts localhost --prefiller-ports 8100 \\
  --decoder-hosts localhost --decoder-ports 8200`}</Code>
      <p>
        SGLang offers the same split with a prefill/decode mode flag on each server and Mooncake or NIXL as the transfer backend, and TensorRT-LLM supports it
        under Dynamo. The step after this, already in research and early production, splits even further: running attention and the MoE experts on different
        GPUs, for the reasons you saw in <em>Serving MoE</em>.
      </p>

      <h2>When not to split</h2>
      <p>Disaggregation is a tool for scale, not a default. It tends not to pay off when:</p>
      <ul>
        <li>
          <strong>Traffic is low or the cluster is small.</strong> Two pools need enough load to keep both busy. With one or two servers, one of them will often sit idle
          while the other is overloaded, and colocated chunked prefill uses the hardware better.
        </li>
        <li>
          <strong>Prompts are short.</strong> If prefill is a few milliseconds, there is little interference to remove, and the hand-over and extra hop eat the gain.
        </li>
        <li>
          <strong>The network is slow and the model’s KV cache is large</strong> per unit of compute, so the transfer stops hiding.
        </li>
        <li>
          <strong>Simplicity matters.</strong> Two pools, a router, a transfer library, separate scaling and new failure modes (what happens when a decode worker dies
          holding a KV cache that took a second to build?) are real operating costs.
        </li>
      </ul>
      <ImageSlot
        id="pd-when-it-pays"
        title="When disaggregation pays: a decision map"
        brief={<>A 2×2 grid. X axis: “prompt length” (short → long). Y axis: “traffic / cluster size” (small → large). Bottom-left: “colocate, chunked prefill” (sage). Top-right: “disaggregate” (clay). Top-left (short prompts, big traffic): “colocate, or conditional disaggregation”. Bottom-right (long prompts, small cluster): “chunked prefill; disaggregate only if TPOT targets are missed”. A small note in a corner: “slow network + large KV per FLOP pushes everything toward colocation”. The reader should notice that both long prompts and large scale are needed for a clear win.</>}
      />
      <Picture>
        <p>
          Picture two rooms of GPUs. In the first, every GPU is crunching through long prompts with its compute units glowing; in the second, every GPU is
          streaming answers for hundreds of users, its memory bus humming. Between the rooms runs a conveyor belt of KV caches, one per request, each sent layer
          by layer while it is still being written. Each room is sized, configured and scaled for its own job, and neither ever waits for the other’s kind of work.
        </p>
      </Picture>
      <Quiz
        q="Your service mostly handles 300-token prompts with 1,500-token answers, on two 8-GPU servers, and users complain about TTFT spikes during busy periods. Is disaggregation the first thing to try?"
        choices={[
          "Yes: disaggregation always improves TTFT",
          "Probably not: prompts are short and the cluster is small, so prefill interference is modest; look at queueing, batch limits and chunked prefill settings first",
          "Yes, because long answers mean heavy prefill",
          "No, because disaggregation only works for MoE models",
        ]}
        answer={1}
        explain="With 300-token prompts each prefill is short, so it barely disturbs decode, and splitting two servers into pools leaves little room to balance. TTFT spikes under load usually come from queueing; scheduling and chunked-prefill settings are cheaper fixes. Disaggregation shines with long prompts and many GPUs."
      />

      <Recap items={[
        <>Prefill is compute-bound and sets TTFT; decode is memory-bound and sets TPOT. Sharing GPUs makes long prompts stall or slow everyone’s streams.</>,
        <>Disaggregated serving runs prefill and decode on separate pools, with a router in front and a KV cache hand-over between them.</>,
        <>The hand-over is usually cheap: KV bytes and prefill time both grow with prompt length, and a prefill GPU produces only about 1 GB/s of KV for Llama 3 70B, so it can be sent layer by layer and hidden.</>,
        <>Separate pools are sized from the traffic mix (long prompts need more prefill, long answers more decode), can use different parallelism and even different hardware, and are rebalanced as traffic shifts.</>,
        <>It pays at scale with long prompts and strict latency targets; for small clusters, short prompts or modest traffic, colocated chunked prefill is simpler and often better.</>,
      ]} />
      <p>Next: <em>Inside a serving engine</em>, where you follow one request through the API server, scheduler, model runner and detokenizer of a real engine.</p>
    </>
  );
}
