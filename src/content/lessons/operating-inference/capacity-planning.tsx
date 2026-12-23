"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, ImageSlot,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Roofline model of one decode step for Llama 3 8B (BF16) on one H100 SXM.
 * step time ≈ (weight bytes + KV bytes read) / bandwidth. Ideal: real engines land below.
 * ------------------------------------------------------------------------- */
const W_BYTES = 16.06e9;          // 8.03B params × 2 bytes
const KV_PER_TOKEN = 131072;      // 128 KiB per token (32 layers × 8 KV heads × 128 dims × 2 (K,V) × 2 bytes)
const BW = 3.35e12;               // H100 SXM HBM3, bytes/s
const HBM = 80e9;
const RESERVED = 4e9;             // activations, CUDA graphs, fragmentation (rough)

function OneGpu() {
  const [batch, setBatch] = useState(32);
  const [ctx, setCtx] = useState(2000);
  const kv = batch * ctx * KV_PER_TOKEN;
  const step = (W_BYTES + kv) / BW;
  const total = batch / step;
  const perUser = 1 / step;
  const used = W_BYTES + kv + RESERVED;
  const fits = used <= HBM;
  const maxBatch = Math.floor((HBM - W_BYTES - RESERVED) / (ctx * KV_PER_TOKEN));
  const gb = (b: number) => `${(b / 1e9).toFixed(1)} GB`;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Batch (requests decoding together)" value={batch} min={1} max={256} onChange={setBatch} />
        <Slider label="Average context per request" value={ctx} min={500} max={16000} step={500} onChange={setCtx} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["Bytes read per step", `${gb(W_BYTES)} weights + ${gb(kv)} KV`],
        ["Step time (ideal)", `${(step * 1000).toFixed(1)} ms`],
        ["GPU output", `${Math.round(total).toLocaleString("en-US")} tok/s`],
        ["Each user sees", `${perUser.toFixed(0)} tok/s`],
        ["HBM needed", fits ? `${gb(used)} of 80 GB` : `${gb(used)}: does not fit!`],
        ["Largest batch that fits", `${Math.max(0, maxBatch)}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The planner: traffic → GPU-seconds of work → GPUs → money.
 * ------------------------------------------------------------------------- */
function Planner() {
  const [rps, setRps] = useState(50);
  const [inTok, setIn] = useState(1000);
  const [outTok, setOut] = useState(300);
  const [decTps, setDec] = useState(5000);
  const [preTps, setPre] = useState(25000);
  const [util, setUtil] = useState(70);
  const [peak, setPeak] = useState(2);
  const [price, setPrice] = useState(3);

  const decodeWork = (rps * outTok) / decTps;   // GPU-equivalents busy with decode
  const prefillWork = (rps * inTok) / preTps;   // GPU-equivalents busy with prefill
  const work = decodeWork + prefillWork;
  const avgGpus = Math.ceil(work / (util / 100));
  const peakGpus = Math.ceil((work * peak) / (util / 100)) + 1;
  const hourly = peakGpus * price;
  const tokensPerHour = rps * (inTok + outTok) * 3600;
  const perMOut = hourly / ((rps * outTok * 3600) / 1e6);
  const perReq = hourly / (rps * 3600);
  const perUser = decTps / 64; // rough per-user speed if the measured point was at batch 64
  const inFlight = rps * (outTok / perUser + 0.3);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Average traffic" value={rps} min={1} max={300} onChange={setRps} format={(v) => `${v} req/s`} />
        <Slider label="Prompt length" value={inTok} min={100} max={16000} step={100} onChange={setIn} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Output length" value={outTok} min={20} max={2000} step={10} onChange={setOut} format={(v) => `${v} tokens`} />
        <Slider label="Decode throughput per GPU, at your SLO" value={decTps} min={500} max={10000} step={100} onChange={setDec} format={(v) => `${v.toLocaleString("en-US")} tok/s`} />
        <Slider label="Prefill throughput per GPU" value={preTps} min={5000} max={60000} step={1000} onChange={setPre} format={(v) => `${v.toLocaleString("en-US")} tok/s`} />
        <Slider label="Target utilization" value={util} min={30} max={90} step={5} onChange={setUtil} format={(v) => `${v}%`} />
        <Slider label="Peak ÷ average traffic" value={peak} min={1} max={4} step={0.25} onChange={setPeak} format={(v) => `${v.toFixed(2)}×`} />
        <Slider label="GPU price" value={price} min={0.5} max={8} step={0.1} onChange={setPrice} format={(v) => `$${v.toFixed(1)} per GPU-hour`} />
      </div>
      <Stats items={[
        ["Decode work", `${decodeWork.toFixed(2)} GPUs`],
        ["Prefill work", `${prefillWork.toFixed(2)} GPUs`],
        ["Requests in flight (Little)", `about ${Math.round(inFlight)}`],
        ["GPUs for average traffic", `${avgGpus}`],
        ["GPUs for peak + 1 spare", `${peakGpus}`],
        ["Bill", `$${hourly.toFixed(0)}/h · $${(hourly * 730).toLocaleString("en-US", { maximumFractionDigits: 0 })}/month`],
        ["Per million output tokens", `$${perMOut.toFixed(2)}`],
        ["Per request", `$${perReq.toFixed(4)}`],
        ["Tokens per hour", `${(tokensPerHour / 1e6).toFixed(0)} M`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Queueing: how waiting time explodes as utilization approaches 100%.
 * Single-server queue with random arrivals (M/M/1): mean wait = ρ/(1−ρ) × service time.
 * ------------------------------------------------------------------------- */
function Hockey() {
  const [rho, setRho] = useState(70);
  const [svc, setSvc] = useState<"1" | "5">("5");
  const s = Number(svc);
  const r = rho / 100;
  const wait = (r / (1 - r)) * s;
  return (
    <div>
      <Choice value={svc} onChange={setSvc} options={[{ value: "1", label: "Short requests (1 s each)" }, { value: "5", label: "Long requests (5 s each)" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Utilization" value={rho} min={10} max={98} onChange={setRho} format={(v) => `${v}%`} />
      </div>
      <Stats items={[
        ["Average wait in the queue", `${wait.toFixed(1)} s`],
        ["Wait ÷ service time", `${(r / (1 - r)).toFixed(1)}×`],
        ["Idle capacity you pay for", `${100 - rho}%`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A product manager walks over with a spreadsheet: &ldquo;We expect about 50 requests per second at launch, with prompts of about 1,000 tokens and
        answers of about 300. How many GPUs do we need, and what will it cost?&rdquo; This chapter turns that question into arithmetic you can do on a
        napkin, and then shows where the napkin is wrong.
      </p>
      <p>
        You already have every piece. From <em>Why decode is memory-bound</em> you know a decode step costs about one full read of the weights plus the KV
        cache. From <em>The KV cache</em> you know how many bytes each token of context occupies. From <em>Scheduling, queues and SLOs</em> you know that
        users judge you on time to first token and on streaming speed. Capacity planning glues these together into a GPU count and a bill.
      </p>
      <ImageSlot
        id="capacity-pipeline"
        title="The four-step pipeline of capacity planning"
        brief={<>Four boxes left to right joined by arrows: <b>Traffic</b> (&ldquo;50 req/s, 1,000 in / 300 out&rdquo;, blue) → <b>Token work</b>
          (&ldquo;50,000 prefill tok/s + 15,000 decode tok/s&rdquo;, clay) → <b>GPUs</b> (&ldquo;÷ what one GPU sustains at the SLO, + headroom, + spare&rdquo;, sage)
          → <b>Money</b> (&ldquo;GPUs × $/hour → $ per million tokens&rdquo;, ochre). Under the third arrow a small note: &ldquo;the only number you must measure&rdquo;.
          The reader should notice that only one step needs a benchmark; the rest is multiplication.</>}
      />

      <h2>Start with one GPU</h2>
      <p>
        Before you can count GPUs you need to know what one GPU can do. Take Llama 3 8B in BF16 on one H100 SXM. A quick reminder of the two numbers that
        matter: the weights are about 16 GB (8.03 billion parameters × 2 bytes), and the H100 reads its HBM at about 3.35 TB/s. Every decode step reads
        all the weights once, no matter how many requests are in the batch, plus each request&apos;s KV cache. Llama 3 8B stores 128 KiB of KV cache per
        token, so a request with 2,000 tokens of context adds about 262 MB to each step&apos;s reading.
      </p>
      <Tex block>{"t_{\\text{step}} \\approx \\frac{\\text{weight bytes} + B \\times \\text{context} \\times \\text{KV bytes per token}}{\\text{bandwidth}}"}</Tex>
      <p>
        Each step produces one token for each of the <Tex>{"B"}</Tex> requests in the batch. So the GPU&apos;s total output is <Tex>{"B / t_{\\text{step}}"}</Tex>{" "}
        tokens per second, and each individual user sees <Tex>{"1 / t_{\\text{step}}"}</Tex>. Plug in 2,000 tokens of context:
      </p>
      <DataTable
        head={["Batch", "Bytes read per step", "Step time", "GPU output", "Each user sees"]}
        rows={[
          ["1", "16.3 GB", "4.9 ms", "205 tok/s", "205 tok/s"],
          ["8", "18.2 GB", "5.4 ms", "1,480 tok/s", "185 tok/s"],
          ["32", "24.5 GB", "7.3 ms", "4,380 tok/s", "137 tok/s"],
          ["64", "32.8 GB", "9.8 ms", "6,530 tok/s", "102 tok/s"],
          ["128", "49.6 GB", "14.8 ms", "8,640 tok/s", "68 tok/s"],
          ["200", "68.5 GB", "20.4 ms", "9,780 tok/s", "49 tok/s"],
        ]}
      />
      <p>
        Read the table from top to bottom and two stories appear at once. The GPU&apos;s total output climbs about 48× from batch 1 to batch 200, because the
        16 GB of weights are read once and shared by everyone in the batch (the reuse you met in <em>Why batching works</em>). But each user&apos;s own speed
        falls by 4×, because the KV cache reads grow with the batch and every step takes longer. Is compute ever the limit? At batch 128 one step needs about
        2 × 8 billion × 128 ≈ 2 TFLOP, which takes about 2 ms at the H100&apos;s 989 TFLOP/s. The step takes 14.8 ms, so the GPU is still waiting on memory.
      </p>
      <p>
        There is also a hard wall. The 80 GB of HBM must hold the weights, the KV cache of every request in the batch, and a few GB of working space. At 2,000
        tokens per request that allows a batch of a little over 200; at 8,000 tokens, only about 57. Long contexts cap the batch long before compute does.
      </p>
      <Figure caption="Drag the batch size up and watch total output rise while each user's speed falls. Then drag the context length to 8,000 tokens and watch the largest batch that fits collapse. These are ideal roofline numbers for Llama 3 8B on one H100; a real engine reaches perhaps 60–80% of them.">
        <OneGpu />
      </Figure>
      <ImageSlot
        id="step-anatomy"
        title="What one decode step reads, as the batch grows"
        brief={<>Five horizontal stacked bars, one per batch size (1, 8, 32, 64, 128), all on the same byte axis from 0 to 50 GB. Each bar has a fixed
          16 GB block labelled &ldquo;weights (read once, shared)&rdquo; in blue, followed by a growing ochre block labelled &ldquo;KV cache (one slice per request)&rdquo;.
          At the right end of each bar write the step time (4.9, 5.4, 7.3, 9.8, 14.8 ms). A thin dashed vertical line at 80 GB marked &ldquo;HBM capacity&rdquo;.
          The reader should notice that the weights stop dominating as the batch grows, which is why per-user speed falls.</>}
      />

      <h2>Pick the operating point from your SLO</h2>
      <p>
        So what is &ldquo;the&rdquo; throughput of one GPU? There isn&apos;t one. There is a curve, and you choose a point on it. The choice comes from your
        service-level objective. Suppose the product promises text that streams at least as fast as a person reads comfortably, and you set the goal at
        <strong> 15 ms per output token</strong> (about 67 tokens per second per user) at the 95th percentile. The table says that holds up to a batch of about
        128, where the GPU produces about 8,600 tokens per second. Ask for 10 ms per token instead and the batch must drop to about 64, giving about 6,500
        tokens per second: 25% less output from the same hardware, so about 33% more GPUs for the same traffic.
      </p>
      <p>
        This is why the most important number in a capacity plan is not the GPU&apos;s peak throughput but its throughput <em>at your latency target</em>.
        Some papers call this <strong>goodput</strong>: the rate of requests that finish within their SLO. A server that pushes 10,000 tokens per second but
        misses the target for a third of users has lower goodput than one that pushes 8,000 and meets it for everyone.
      </p>
      <ImageSlot
        id="throughput-latency-curve"
        title="The throughput–latency curve, and where your SLO cuts it"
        brief={<>A line chart. X axis: time per output token (ms), 0 to 25. Y axis: GPU output (tokens/s), 0 to 10,000. Plot the six points from the table
          (4.9 ms → 205, 5.4 → 1,480, 7.3 → 4,380, 9.8 → 6,530, 14.8 → 8,640, 20.4 → 9,780) joined by a smooth curve, each dot labelled with its batch size.
          A vertical dashed clay line at 15 ms labelled &ldquo;SLO: 15 ms/token&rdquo;; the region to its right shaded grey &ldquo;too slow for users&rdquo;. A star
          on the curve just left of the line labelled &ldquo;operating point: batch ≈ 128, ≈ 8,600 tok/s&rdquo;. The reader should notice that the curve keeps
          rising past the SLO, but those extra tokens are not usable.</>}
      />
      <Callout>
        One GPU has no single throughput. Measure the tokens per second it delivers <strong>while meeting your latency target</strong>, with your real prompt
        and output lengths. Everything else in capacity planning is multiplication.
      </Callout>

      <h2>From traffic to work</h2>
      <p>
        Now the spreadsheet. Fifty requests per second with 1,000-token prompts and 300-token answers means two streams of work:
      </p>
      <ul>
        <li><strong>Prefill:</strong> 50 × 1,000 = 50,000 prompt tokens per second.</li>
        <li><strong>Decode:</strong> 50 × 300 = 15,000 output tokens per second.</li>
      </ul>
      <p>
        These two run at very different speeds, so treat them separately. Decode is memory-bound: our operating point gives about 8,600 tokens per second per
        GPU in theory. Let&apos;s be honest and use a measured-looking 5,000, since real engines lose time to scheduling, sampling and imperfect bandwidth. Prefill
        is compute-bound (see <em>Prefill vs decode</em>): each prompt token costs about 2 × 8 billion = 16 GFLOP, so a perfect H100 could prefill about
        62,000 tokens per second; at a realistic 40% of peak that is about 25,000. Each stream keeps some fraction of a GPU busy:
      </p>
      <Tex block>{"\\underbrace{\\frac{15{,}000}{5{,}000}}_{\\text{decode}} + \\underbrace{\\frac{50{,}000}{25{,}000}}_{\\text{prefill}} = 3 + 2 = 5 \\text{ GPUs of pure work}"}</Tex>
      <p>
        Adding the two is a little pessimistic. With chunked prefill (see <em>Chunked prefill and mixed batches</em>), prompt tokens ride along in decode
        steps and use compute that memory-bound decode leaves idle, so part of the prefill is almost free. A plan that adds them gives you a safety margin
        for free; your benchmark will tell you how big.
      </p>

      <h3>How many requests are in flight? Little&apos;s law</h3>
      <p>
        There is a second check: does everyone fit in memory at the same time? A beautifully simple rule from queueing theory, <strong>Little&apos;s law</strong>,
        answers it. For any stable system, the average number of things inside equals the rate they arrive times the average time each one stays:
      </p>
      <Tex block>{"L = \\lambda \\times W"}</Tex>
      <p>
        A request here stays for its time to first token (say 0.3 s) plus 300 tokens at roughly 15 ms each, about 4.5 s in total, so it lives about 4.8 s. At
        <Tex>{"\\lambda"}</Tex> = 50 requests per second, <Tex>{"L"}</Tex> = 50 × 4.8 = 240 requests are inside the system at any moment. Spread over 5 or more
        GPUs that is under 50 each, far below the 200-plus that fit even at 2,000 tokens of context. Memory is fine. Had the prompts been 30,000 tokens long, this
        check would have failed first, and you would have needed more GPUs for memory, not for speed.
      </p>
      <Analogy title="A restaurant's tables">
        <p>
          Little&apos;s law is how a restaurant counts tables. If 50 guests arrive per hour and each stays 48 minutes, about 40 are seated at any moment, so you
          need at least 40 seats however fast the kitchen is. Here the seats are KV-cache memory and the kitchen is the GPU&apos;s bandwidth. You need enough of
          both.
        </p>
      </Analogy>
      <ImageSlot
        id="littles-law"
        title="Little's law: arrival rate × time inside = how many are inside"
        brief={<>A horizontal conveyor belt drawn as a long rounded box labelled &ldquo;inside the server&rdquo;. On the left, requests (small blue squares)
          arrive at a label &ldquo;λ = 50 per second&rdquo;. Along the belt, about a dozen squares in a row, each with a tiny progress bar of tokens; a bracket above
          the belt reads &ldquo;each stays W ≈ 4.8 s&rdquo;. On the right, finished squares leave. Below the belt in large text: &ldquo;L = 50 × 4.8 ≈ 240 requests
          inside, each holding its KV cache in HBM&rdquo;. The reader should notice that a longer stay (longer outputs, slower tokens) means more memory in use.</>}
      />

      <h2>Headroom, peaks and spares</h2>
      <p>
        Five GPUs running at 100% would be a disaster. Requests do not arrive on a neat schedule; they arrive at random, and random arrivals make queues. Queueing
        theory gives a famous and sobering result: for a single server with random arrivals, the average wait is
      </p>
      <Tex block>{"W_{\\text{queue}} = \\frac{\\rho}{1 - \\rho} \\times \\text{service time}"}</Tex>
      <p>
        where <Tex>{"\\rho"}</Tex> (rho) is the utilization, the fraction of time the server is busy. At 50% utilization you wait one service time on average; at
        80%, four; at 90%, nine; at 95%, nineteen. A batching LLM server is not a single-server queue, so the exact numbers differ, but the shape, a hockey
        stick that shoots up near 100%, is the same everywhere.
      </p>
      <Figure caption="Drag utilization from 50% to 95%. Notice how slowly the wait grows at first and how violently it grows at the end. Then switch to long requests: the same utilization costs five times more waiting. (Single-server queue with random arrivals, a textbook model.)">
        <Hockey />
      </Figure>
      <ImageSlot
        id="hockey-stick"
        title="Waiting time vs utilization: the hockey stick"
        brief={<>A line chart. X axis: utilization from 0% to 100%. Y axis: average wait as a multiple of service time, 0 to 20. Plot ρ/(1−ρ): flat and low
          until about 60%, then shooting upward, nearly vertical at 95%. Mark three dots: 50% → 1×, 80% → 4×, 95% → 19×. Shade the band 60–75% in sage and
          label it &ldquo;typical target&rdquo;; shade above 90% in clay and label it &ldquo;danger&rdquo;. The reader should notice that the last 10% of utilization costs
          more waiting than the first 80%.</>}
      />
      <p>So the plan adds three kinds of headroom on top of the 5 GPUs of work:</p>
      <ol>
        <li><strong>Target utilization.</strong> Aim for perhaps 60–75% busy at average load. At 70%, 5 GPUs of work needs 5 ÷ 0.7 ≈ 7.1, so 8 GPUs.</li>
        <li><strong>Peak traffic.</strong> &ldquo;50 requests per second&rdquo; is usually a daily average. Traffic follows the sun: quiet at night, busiest in the
          working day. If the peak is twice the average, you need about 15 GPUs at the busiest hour (or an autoscaler that adds them in time; see the next chapter).</li>
        <li><strong>Failures.</strong> GPUs fail and replicas restart. Keep at least one spare replica (&ldquo;N+1&rdquo;) so a single failure does not break the SLO.
          That makes 16.</li>
      </ol>
      <ImageSlot
        id="daily-traffic"
        title="One day of traffic against provisioned capacity"
        brief={<>A line chart over 24 hours (x axis: 00:00 to 24:00). A blue curve for traffic: low at night (about 20 req/s at 04:00), rising through the morning,
          peaking near 100 req/s around 14:00, falling in the evening. A dotted horizontal line at 50 req/s labelled &ldquo;daily average&rdquo;. A thick sage step line
          labelled &ldquo;fixed fleet: 16 GPUs&rdquo; sitting flat above the peak. A thinner clay staircase that follows the curve with a small lag, labelled
          &ldquo;autoscaled fleet&rdquo;. Shade the gap between the fixed fleet and the traffic at night in grey: &ldquo;paid for, unused&rdquo;. The reader should notice how
          much of a fixed fleet sits idle at night.</>}
      />

      <h2>From GPUs to money</h2>
      <p>
        The bill is the easy part: GPUs × hours × price. The more useful number is the <strong>cost per million tokens</strong>, because it lets you compare
        deployments and price your product:
      </p>
      <Tex block>{"\\frac{\\$}{10^6 \\text{ tokens}} = \\frac{\\text{price per GPU-hour}}{\\text{tokens per GPU per second} \\times 3600} \\times 10^6"}</Tex>
      <p>
        Rental prices for an H100 vary widely by provider, contract and year; take $3 per GPU-hour as an illustrative number. At the ideal 8,600 output tokens
        per second, one GPU-hour makes 31 million tokens, so each million costs about $0.10. That is the floor. Now be realistic: the engine reaches the
        measured 5,000 tokens per second, and across the day your fleet averages perhaps 45% busy because of headroom, peaks and the spare. Each million output
        tokens now costs about $3 ÷ (5,000 × 0.45 × 3,600) × 10<sup>6</sup> ≈ $0.37, almost 4× the floor. Most of the gap is not the GPU being slow; it is the GPU
        waiting for traffic.
      </p>
      <p>Put it all together in the planner below. Its defaults are the worked example.</p>
      <Figure caption="Start with the defaults (the worked example), then try: double the output length and watch decode work dominate; set prompts to 16,000 tokens and watch prefill take over; lower the target utilization and watch the cost per token climb. The throughput numbers are illustrative placeholders; replace them with your own measurements.">
        <Planner />
      </Figure>
      <p>Each lever in the planner connects to something earlier in the course:</p>
      <DataTable
        head={["Lever", "What it changes", "Where you met it"]}
        rows={[
          ["Quantize weights to FP8 or 4-bit", "Fewer bytes per decode step → faster steps and more room for KV", <em key="q">Quantization basics</em>],
          ["Quantize the KV cache", "Bigger batches fit; long contexts get cheaper", <em key="k">KV cache quantization</em>],
          ["Prefix caching", "Shared prompt tokens are not prefilled again, so prefill work shrinks", <em key="p">Prefix and radix caching</em>],
          ["Speculative decoding", "More tokens per weight read at small batch; helps strict latency SLOs most", <em key="s">Draft and verify</em>],
          ["Smaller or MoE model", "Fewer bytes read per token", <em key="m">Mixture of experts</em>],
          ["Looser latency SLO", "Bigger batch, more tokens per GPU", "this chapter"],
          ["Reserved or spot GPUs", "Lower price per hour, with commitments or interruptions", "—"],
        ]}
      />

      <h2>Check against real numbers</h2>
      <p>
        Napkin numbers deserve a sanity check against published benchmarks. MLPerf Inference is the industry&apos;s audited benchmark. In round v4.1 (2024),
        NVIDIA reported for Llama 2 70B:
      </p>
      <DataTable
        head={["System", "Server scenario", "Offline scenario", "Per GPU (server)"]}
        rows={[
          ["8 × H200", "32,790 tok/s", "34,864 tok/s", "about 4,100 tok/s"],
          ["1 × B200", "10,756 tok/s", "11,264 tok/s", "10,756 tok/s"],
        ]}
      />
      <p>
        Notice the size of these numbers for a 70B model: about 4,100 tokens per second per H200 in the server scenario. They come from heavily tuned software,
        low-precision weights (FP8 on H200, FP4 on B200) and latency limits that are fairly loose (the server scenario allows a first token within about 2
        seconds). Treat them as a ceiling for your planning, not a promise. Your own model, prompt lengths, SLO and engine will land somewhere below.
      </p>
      <p>The measuring itself is a short script. Most engines ship a benchmark client; with vLLM, for example:</p>
      <Code title="Measure throughput at your lengths and your request rate (vLLM's benchmark client)">{`# start the server
vllm serve meta-llama/Llama-3.1-8B-Instruct

# in another shell: replay random prompts at a fixed rate and report TTFT / TPOT percentiles
vllm bench serve \\
  --model meta-llama/Llama-3.1-8B-Instruct \\
  --dataset-name random --random-input-len 1000 --random-output-len 300 \\
  --request-rate 10 --num-prompts 1000
# raise --request-rate until p95 TPOT crosses your SLO: the rate just below that is your per-replica capacity`}</Code>
      <Picture>
        <p>
          Picture the plan as a stack of blocks. At the bottom, the pure work (traffic ÷ throughput at the SLO). On top, headroom so queues stay short. On top
          of that, extra GPUs for the daily peak. On top of that, one spare for failures. The bottom block is what the hardware costs; everything above it is
          what reliability costs, and it is often as big as the bottom block.
        </p>
      </Picture>

      <h2>Where the plan breaks</h2>
      <ul>
        <li><strong>Averages hide distributions.</strong> Prompt and output lengths are skewed: a few 50,000-token requests can use more memory and prefill
          time than thousands of short ones. Plan with the real distribution, not the mean, or at least check the 99th-percentile length against memory.</li>
        <li><strong>Big models come in big chunks.</strong> A 70B model in BF16 needs at least two 80 GB GPUs, and in practice four or eight with tensor
          parallelism. You add capacity one replica (4–8 GPUs) at a time, so small services pay for a lot of idle silicon.</li>
        <li><strong>Mixed workloads interfere.</strong> A batch job with long prompts can wreck the time to first token of interactive chat on the same
          replicas. Separate pools, priorities or disaggregated prefill (see <em>Disaggregated prefill and decode</em>) change the arithmetic.</li>
        <li><strong>Regions and redundancy multiply.</strong> Serving from two regions for latency or resilience can double the fleet.</li>
        <li><strong>Price is not one number.</strong> On-demand, reserved and owned hardware differ by several times, and owned hardware adds power, cooling,
          networking and people (see <em>Energy, power and total cost</em>).</li>
      </ul>
      <Callout kind="warn" title="Re-measure after every change">
        A new engine version, a different quantization, a longer system prompt or a new feature that doubles output length can each move per-GPU throughput by
        20–50%. A capacity plan is a living number: keep the benchmark script next to the plan and run it after each change.
      </Callout>

      <Quiz
        q="Your SLO tightens from 15 ms to 10 ms per output token. Using the Llama 3 8B table, roughly what happens to the number of GPUs needed for decode?"
        choices={[
          "Nothing: the GPU is just as fast",
          "It rises by about a third, because the batch must shrink from about 128 to about 64",
          "It halves, because faster tokens mean shorter requests",
          "It doubles, because latency and GPU count are inversely proportional",
        ]}
        answer={1}
        explain="A tighter per-token target forces a smaller batch, so the weights are shared by fewer requests: output per GPU drops from about 8,600 to about 6,500 tokens/s. 8,600 ÷ 6,500 ≈ 1.33, so you need about a third more decode GPUs for the same traffic."
      />
      <Quiz
        q="Traffic is 20 requests per second; each request takes 10 seconds from arrival to last token. With 8,000-token contexts, one GPU can hold about 57 requests' KV cache. What is the minimum number of GPUs memory alone requires?"
        choices={["1", "2", "4", "20"]}
        answer={2}
        explain="Little's law: L = λ × W = 20 × 10 = 200 requests in flight. At about 57 per GPU that needs 200 ÷ 57 ≈ 3.5, so 4 GPUs before you even consider speed, headroom or spares."
      />

      <Recap items={[
        <>Decode step time ≈ (weight bytes + batch × context × KV bytes per token) ÷ bandwidth. Bigger batches raise GPU output and lower each user&apos;s speed.</>,
        <>A GPU&apos;s useful throughput is its throughput at your latency SLO (goodput), measured with your real lengths, not its peak.</>,
        <>Work = prompt tokens/s ÷ prefill rate + output tokens/s ÷ decode rate. Little&apos;s law (L = λW) checks that everyone fits in memory.</>,
        <>Waiting explodes near 100% utilization, so add headroom, then capacity for the daily peak, then a spare.</>,
        <>Cost per million tokens = price per hour ÷ (tokens per second × 3,600) × 10⁶; idle headroom often costs more than slow kernels.</>,
      ]} />
      <p>Next: GPUs for the daily peak are expensive to keep idle at night. <em>Cold starts, weight loading and autoscaling</em> asks how fast you can add them when you need them.</p>
    </>
  );
}
