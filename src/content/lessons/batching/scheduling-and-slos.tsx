"use client";
import { useState } from "react";
import {
  Analogy, Callout, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. The simplest queue (M/M/1): waiting time explodes near full load.
 * ------------------------------------------------------------------------- */
function QueueLoad() {
  const [rho, setRho] = useState(0.7);
  const S = 2; // mean service time in seconds (illustrative)
  const wait = (rho / (1 - rho)) * S; // mean time in queue
  const total = S / (1 - rho); // mean time in system
  const p99 = Math.log(100) * total; // time in system is exponential in M/M/1
  const f = (v: number) => (v < 10 ? v.toFixed(1) : v.toFixed(0));
  return (
    <div>
      <Slider label="Utilization (arrival rate ÷ capacity)" value={rho} min={0.1} max={0.98} step={0.01} onChange={setRho} format={(v) => `${(v * 100).toFixed(0)}%`} />
      <Stats items={[
        ["Mean service time", "2.0 s"],
        ["Mean wait in queue", `${f(wait)} s`],
        ["Mean total latency", `${f(total)} s`],
        ["p99 total latency", `${f(p99)} s`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Little's law meets the KV cache.
 * ------------------------------------------------------------------------- */
const KV_TOK = 131072; // Llama 3 8B, BF16: 128 KiB per token
const KV_BUDGET = 56e9; // per H100 after weights and runtime (same illustrative figure as Why batching works)

function Littles() {
  const [rate, setRate] = useState(10);
  const [dur, setDur] = useState(12);
  const [ctx, setCtx] = useState(3000);
  const conc = rate * dur;
  const kv = conc * ctx * KV_TOK;
  const gpus = kv / KV_BUDGET;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Arrivals" value={rate} min={1} max={50} onChange={setRate} format={(v) => `${v} req/s`} />
        <Slider label="Average time a request stays running" value={dur} min={2} max={60} onChange={setDur} format={(v) => `${v} s`} />
        <Slider label="Average context per running request" value={ctx} min={500} max={16000} step={500} onChange={setCtx} format={(v) => `${v.toLocaleString("en-US")} tok`} />
      </div>
      <Stats items={[
        ["Requests running at once (L = λW)", conc.toLocaleString("en-US")],
        ["KV cache they hold", `${(kv / 1e9).toFixed(0)} GB`],
        ["H100s needed for KV alone", gpus < 1 ? "less than 1" : `about ${Math.ceil(gpus)}`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The previous two chapters built the machine: a loop that re-forms the batch every few milliseconds (<em>Continuous batching</em>) and packs each
        iteration up to a token budget (<em>Chunked prefill and mixed batches</em>). Now comes the harder question. When more people want tokens than the GPU can
        serve right now, <strong>who goes first?</strong>
      </p>
      <p>
        That is the job of the <strong>scheduler</strong>. Its decisions don&apos;t change how fast the GPU computes, but they decide who waits, whose reply
        stutters, and whose request is thrown out of memory. This chapter gives you the vocabulary operators use to judge those decisions (TTFT, TPOT, percentiles,
        SLOs, goodput), explains why latency explodes as a server fills up, and walks through the policies real engines use.
      </p>

      <h2>Two complaints, two metrics</h2>
      <p>
        Imagine two support tickets about the same chatbot. One says: &ldquo;I press Enter and nothing happens for ages.&rdquo; The other says: &ldquo;It starts
        fast, but then the text comes out in jerks.&rdquo; Both users are unhappy, about different things, and they map onto the two phases you know from
        <em> Prefill vs decode</em>:
      </p>
      <DataTable
        head={["Metric", "What it measures", "Made of", "Who notices"]}
        rows={[
          ["TTFT, time to first token", "From the request arriving to its first output token", "Queue wait + prefill (+ network)", "Chat users: does it feel responsive?"],
          ["TPOT, time per output token", "Average gap between later tokens of one request", "Decode iteration time, interference from prefills", "Readers of the stream: is it smooth?"],
          ["ITL, inter-token latency", "Each individual gap between two tokens", "Same as TPOT, but its spikes are visible", "Notices stalls that an average hides"],
          ["End-to-end latency", "From arrival to the last token", "TTFT + (n − 1) × TPOT", "Programs and agents waiting for the whole answer"],
          ["Throughput", "Tokens or requests per second for the whole server", "Batch size ÷ iteration time", "Whoever pays for the GPU"],
        ]}
      />
      <p>
        A worked example. A request has a 1,000-token prompt and gets a 300-token reply. It waits 250 ms in the queue, its prefill takes 150 ms, and then each
        token arrives every 30 ms. TTFT is 250 + 150 = <strong>400 ms</strong>. TPOT is <strong>30 ms</strong>, about 33 tokens per second, comfortably faster than
        people read. End-to-end latency is 0.4 s + 299 × 0.03 s ≈ <strong>9.4 s</strong>. For a chat user the first two numbers matter; for a program waiting for
        the full JSON answer, only the last.
      </p>
      <ImageSlot
        id="request-latency-anatomy"
        title="One request on a timeline: where TTFT, TPOT and end-to-end come from"
        brief={<>A single horizontal timeline from 0 to 9.4 s (with a break after the first second so the start is readable). Segments: &ldquo;queued 250 ms&rdquo; (grey, hatched),
          &ldquo;prefill 150 ms&rdquo; (one solid block), then a long row of small evenly spaced token ticks, every 30 ms, labelled &ldquo;299 more tokens&rdquo;. Brackets above:
          &ldquo;TTFT = 400 ms&rdquo; over queue + prefill; &ldquo;TPOT = 30 ms&rdquo; between two ticks (zoomed inset); &ldquo;end-to-end ≈ 9.4 s&rdquo; over everything. One tick gap
          drawn wider and marked &ldquo;an ITL spike (a prefill stall)&rdquo; to show what ITL catches that TPOT averages away.</>}
      />

      <h2>Percentiles, SLOs and goodput</h2>
      <p>
        One request&apos;s latency tells you little; a server handles millions. So latency is reported as <strong>percentiles</strong>. The p50 (median) is the
        value half the requests beat. The p99 is the value 99% beat: the slowest 1 in 100.
      </p>
      <p>Ten requests had these TTFTs, sorted:</p>
      <DataTable
        head={["#", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]}
        rows={[["TTFT (ms)", "180", "190", "200", "210", "220", "240", "260", "300", "450", "2,100"]]}
      />
      <p>
        The mean is 435 ms, the median about 230 ms, and the worst is 2.1 s. The mean describes nobody: nine users saw much less, one saw much more. The tail is what
        people remember, and it matters even more than it looks because one session or one agent task makes many requests. If an agent makes 10 calls, the chance
        that at least one of them is slower than the p99 is <Tex>{"1 - 0.99^{10} \\approx 10\\%"}</Tex>.
      </p>
      <p>
        A <Term tip="Service-level objective: an internal target on a latency percentile or availability, such as p99 TTFT below 1 s.">service-level objective</Term>
        (SLO) is a target on a percentile, for example &ldquo;p99 TTFT under 2 s and p99 TPOT under 200 ms&rdquo;. Those happen to be the limits of the MLPerf
        Inference server scenario for Llama 2 70B. Its stricter &ldquo;interactive&rdquo; version asks for 450 ms TTFT and 40 ms TPOT (25 tokens per second per user),
        and the Llama 3.1 405B server scenario allows 6 s and 175 ms.
      </p>
      <p>
        With an SLO in hand, operators count <strong>goodput</strong>: the requests per second that <em>meet</em> the SLO, rather than all requests served. The term
        was popularised for LLM serving by DistServe (OSDI 2024). It changes which system looks better. Server X completes 10 requests per second, but only 60% meet
        the SLO: goodput 6. Server Y completes 8 per second with 95% meeting it: goodput 7.6. Y is the better server, even though its raw throughput is lower.
      </p>
      <Callout title="The one idea">
        Throughput says how much work the GPU does. Goodput says how much of it arrived in time to be useful. Every scheduling decision is a trade between the
        two, and the SLO is what tells you which side to favour.
      </Callout>

      <h2>Why the tail explodes near full load</h2>
      <p>
        You might think a server at 90% utilization is just 10% away from trouble. Queues don&apos;t work that way. Requests arrive at random, so sometimes several
        land together; if the server is nearly always busy, it has no slack to drain those bursts, and the queue grows.
      </p>
      <p>
        The simplest queueing model, a single server with random (Poisson) arrivals and random service times, called <em>M/M/1</em>, makes this precise. With
        utilization <Tex>{"\\rho"}</Tex> (the arrival rate divided by the capacity) and mean service time <Tex>{"S"}</Tex>:
      </p>
      <Tex block>{"\\text{mean wait in queue} = \\frac{\\rho}{1-\\rho}\\,S, \\qquad \\text{mean total latency} = \\frac{S}{1-\\rho}"}</Tex>
      <p>
        In this model the total latency is exponentially distributed, so its p99 is <Tex>{"\\ln 100 \\approx 4.6"}</Tex> times the mean. Plug in
        <Tex>{"S = 2"}</Tex> s: at 50% load the mean total is 4 s; at 90% it is 20 s; at 95% it is 40 s, with a p99 near three minutes.
      </p>
      <Figure caption="Drag the utilization. From 10% to 70% the wait barely moves; from 80% to 98% it explodes, and the p99 explodes 4.6 times faster than the mean. This is the simplest textbook model, used for its shape; real LLM traffic is burstier, which makes the tail worse.">
        <QueueLoad />
      </Figure>
      <ImageSlot
        id="hockey-stick"
        title="The hockey stick: latency against utilization"
        brief={<>A line chart. X axis: utilization 0% to 100%. Y axis: latency in seconds, 0 to 60. Two curves from the M/M/1 formulas with S = 2 s: &ldquo;mean&rdquo; (2 / (1 − ρ)) and
          &ldquo;p99&rdquo; (4.6 × mean, clipped at the top). Both are nearly flat until about 70%, then shoot up. Shade the region 80–100% as &ldquo;danger zone&rdquo;. Mark three
          points on the mean curve: 50% → 4 s, 90% → 20 s, 95% → 40 s. The reader should notice the knee and that p99 leaves the chart long before the mean.</>}
      />
      <p>
        An LLM server is not one simple queue: it runs many sequences at once and its &ldquo;capacity&rdquo; shrinks as contexts grow. But the lesson carries over
        exactly. This is why operators plan for 60–80% of peak capacity, not 100%, and why <em>Capacity planning and cost</em> later starts from a latency SLO, not
        from peak throughput.
      </p>

      <h3>Little&apos;s law: how many requests are inside the server</h3>
      <p>
        One more piece of queueing theory pays for itself every day. <strong>Little&apos;s law</strong> says that, averaged over time, the number of requests
        inside a system equals the arrival rate times the time each one spends inside: <Tex>{"L = \\lambda W"}</Tex>. It holds for any arrival pattern and any
        scheduling policy.
      </p>
      <p>
        For an LLM server, &ldquo;inside&rdquo; means running, and running means holding a KV cache. If 10 requests arrive per second and each runs for 12 s, then on
        average 120 are running at once. At 3,000 tokens of context each, for Llama 3 8B at 128 KiB per token, that is about 47 GB of KV cache: most of one
        H100&apos;s room. Make replies twice as long and you need twice the memory, at the same arrival rate.
      </p>
      <Figure caption="Change the arrival rate, how long requests run and their context length. The number of running requests, and with it the KV memory, scales with all three. Llama 3 8B in BF16 with about 56 GB of KV room per H100 (illustrative, as in Why batching works).">
        <Littles />
      </Figure>

      <h2>What the scheduler decides, every iteration</h2>
      <p>
        Inside a continuous-batching engine, the scheduler makes three decisions before every forward pass. Each one maps onto a metric:
      </p>
      <DataTable
        head={["Decision", "Question", "Mostly affects"]}
        rows={[
          ["Admission", "Which waiting request gets a slot and KV memory next?", "TTFT (queue wait), fairness"],
          ["Budget split", "How many tokens of this iteration go to prefill chunks vs decode?", "TTFT of newcomers vs ITL of running users"],
          ["Preemption", "Memory is full: whose KV cache do we evict to make room?", "Tail latency of the victims, wasted work"],
        ]}
      />
      <ImageSlot
        id="scheduler-decisions"
        title="The scheduler's three levers"
        brief={<>Centre: a box &ldquo;Scheduler&rdquo;. Left: a &ldquo;waiting queue&rdquo; of request cards, each with a small tag (priority, arrival time, prompt length); an arrow
          labelled &ldquo;1 admission: who next?&rdquo; into a &ldquo;running set&rdquo; box on the right. Above the running set: a horizontal bar &ldquo;this iteration&apos;s token budget&rdquo;
          split into &ldquo;decode&rdquo; and &ldquo;prefill chunks&rdquo; with a slider handle, labelled &ldquo;2 budget split&rdquo;. Below the running set: a &ldquo;KV memory&rdquo; gauge near
          full, with one sequence being pushed out back toward the queue, labelled &ldquo;3 preemption: who leaves?&rdquo;. Under each lever, the metric it moves: TTFT, ITL, tail latency.</>}
      />

      <h2>Admission policies: who goes first</h2>

      <h3>First come, first served</h3>
      <p>
        The default in vLLM and most engines is <strong>FCFS</strong>: requests are admitted in arrival order. It is simple, predictable and fair in the everyday
        sense. Its weakness is <strong>head-of-line blocking</strong>: if the request at the front of the queue needs a lot of memory (a 100,000-token document),
        it can wait for room while small requests behind it, which would fit right now, also wait.
      </p>

      <h3>Priorities</h3>
      <p>
        Real services carry different kinds of traffic: a person chatting, an offline job summarising a million documents, a paying customer and a free tier.
        <strong> Priority scheduling</strong> lets the important traffic go first. In vLLM you switch it on at startup and set a number per request; lower numbers
        are served earlier, and equal priorities fall back to arrival order:
      </p>
      <Code title="vLLM priority scheduling">{`# server
vllm serve meta-llama/Llama-3.1-8B-Instruct --scheduling-policy priority

# client (OpenAI-compatible API): interactive traffic gets priority 0,
# the overnight batch job priority 10
client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Hi!"}],
    extra_body={"priority": 0},
)`}</Code>
      <p>
        The danger is <strong>starvation</strong>: with enough high-priority traffic, low-priority requests never run. Schedulers fight this with
        <em> aging</em> (a request&apos;s priority improves the longer it waits) or by reserving a share of capacity for each class.
      </p>

      <h3>Shortest job first, if you could know the length</h3>
      <p>
        Queueing theory has a famous result: serving the shortest jobs first minimises the average waiting time. Five people with quick questions should not wait
        behind one essay. The catch for LLMs is that nobody knows a reply&apos;s length until it ends. Research systems predict it (with a small model trained on
        past prompts) or approximate it by demoting requests that have already run long, as FastServe did with a multi-level feedback queue. These schemes improve
        average latency but need care to avoid starving long requests, which may be the most valuable ones.
      </p>

      <h3>Fairness between users</h3>
      <p>
        FCFS is fair per <em>request</em>, not per <em>user</em>: a client who sends a thousand requests a second crowds out everyone else. The Virtual Token
        Counter (Sheng et al., OSDI 2024) tracks how many tokens each client has been served and admits the client with the smallest count next, much like fair
        queueing in network routers. In practice, many services also enforce per-user rate limits before requests ever reach the engine.
      </p>
      <Analogy title="The hospital triage desk">
        <p>
          An emergency room does not treat patients strictly in arrival order. A triage nurse sorts by urgency (priority), quick cases go to a fast-track room
          (shortest job first), and someone who has waited many hours gets bumped up (aging). When the waiting room is full, new arrivals are sent to another
          hospital (admission control). An LLM scheduler faces the same choices, with one difference: it re-decides them every few milliseconds.
        </p>
      </Analogy>

      <h2>When memory runs out: preemption</h2>
      <p>
        <em>Continuous batching</em> explained that engines admit requests without knowing how long they will run, and allocate KV memory as sequences grow. So
        sometimes the running sequences together outgrow the memory. Then the scheduler must <strong>preempt</strong> someone: stop a running sequence and free its
        KV cache. Under FCFS, the usual victim is the most recently admitted request, so the oldest work is protected. The victim can come back in two ways:
      </p>
      <DataTable
        head={["Option", "What happens", "Cost for a 4,096-token sequence (Llama 3 8B, H100, ideal)"]}
        rows={[
          ["Recompute", "Drop the KV cache; later re-run the prompt plus already-generated tokens as a prefill", "≈ 4,096 × 16 GFLOP ≈ 66 TFLOP ≈ 66 ms of GPU time"],
          ["Swap", "Copy the KV cache to CPU memory over PCIe; copy it back later", "512 MiB each way; ≈ 10 ms per direction at a PCIe Gen5 x16 practical ≈ 50 GB/s"],
        ]}
      />
      <p>
        On paper swapping looks cheaper for long sequences, but it needs pinned CPU memory, careful bookkeeping and PCIe traffic that competes with everything else.
        vLLM&apos;s current engine defaults to recompute, which its documentation says has lower overhead in that architecture. Either way, preemption is wasted
        work and a latency spike for the victim, so engines watch the preemption rate as a sign that the batch is too ambitious. The vLLM docs suggest the usual
        remedies: give the KV cache more memory, spread the model over more GPUs, or lower <code>max_num_seqs</code> or <code>max_num_batched_tokens</code>.
      </p>

      <h2>Admission control: saying no on purpose</h2>
      <p>
        The queueing curve tells you what happens if a server accepts every request at 98% load: everyone waits, and goodput can fall towards zero because almost
        nobody meets the SLO. A better policy is to <strong>refuse</strong> some work early. Servers cap the waiting queue, reject requests whose prompt plus
        <code> max_tokens</code> could never fit, and return an HTTP 429 (&ldquo;too many requests&rdquo;) or 503 so the client or the load balancer can retry
        elsewhere. Rejecting 5% of requests quickly often serves the other 95% far better than accepting them all slowly. Sending each request to the right
        replica in the first place is the job of <em>Request routing and load balancing</em>.
      </p>

      <h2>Measuring it yourself</h2>
      <p>
        Engines ship load generators that replay traffic at a chosen rate and report exactly the metrics in this chapter. With vLLM:
      </p>
      <Code title="measuring TTFT, TPOT and ITL percentiles at a fixed request rate">{`vllm bench serve \\
    --model meta-llama/Llama-3.1-8B-Instruct \\
    --dataset-name random --random-input-len 1024 --random-output-len 256 \\
    --request-rate 8 --num-prompts 1000 \\
    --percentile-metrics ttft,tpot,itl --metric-percentiles 50,90,99`}</Code>
      <p>
        Run it at a few request rates and plot p99 TTFT and p99 TPOT against the rate. You will see the hockey stick from the queueing section in your own
        numbers, and the highest rate that still meets your SLO is the server&apos;s real capacity.
      </p>

      <h2>Every knob is a trade</h2>
      <DataTable
        head={["Knob", "Turn it up and…", "…you pay with"]}
        rows={[
          ["Max running sequences", "higher throughput, cheaper tokens", "slower TPOT, more KV pressure and preemption"],
          ["Token budget per iteration", "better TTFT for long prompts", "bigger ITL spikes for running users"],
          ["Priority for interactive traffic", "better TTFT for chat", "longer waits (or starvation) for batch jobs"],
          ["Target utilization", "fewer GPUs, lower cost", "a much fatter latency tail"],
          ["Queue limit / load shedding", "SLOs protected under bursts", "some requests rejected"],
        ]}
      />
      <Picture>
        <p>
          Picture a dial for each knob on one control panel, and two gauges above it: p99 TTFT and p99 TPOT, each with a red line at the SLO. Turning any dial
          towards &ldquo;more throughput&rdquo; pushes at least one needle towards its red line. The operator&apos;s job is to find the setting where both needles sit
          just under the line while the GPU is as busy as it can be.
        </p>
      </Picture>
      <Callout kind="warn" title="Simplifications">
        The M/M/1 model treats the server as one queue serving one request at a time; an LLM server serves hundreds at once, with service times that depend on the
        batch. Use it for the shape of the curve, not for numbers. The preemption costs are ideal roofline and link-rate estimates; real recompute is slower and
        real swap depends on the platform.
      </Callout>
      <Quiz
        q="A server runs at 95% utilization to save money. The team drops it to 85% by adding replicas. In the simple queueing model, roughly what happens to the mean latency?"
        choices={[
          "It drops by about 10%, in proportion to the utilization",
          "It drops by about two-thirds: S/(1−ρ) goes from 20 S to about 6.7 S",
          "Nothing, because the GPUs are the same",
          "It rises, because there are more replicas to coordinate",
        ]}
        answer={1}
        explain="Latency scales like 1/(1−ρ), not like ρ. At 95% the factor is 1/0.05 = 20; at 85% it is 1/0.15 ≈ 6.7. A 10-point drop in utilization removes two-thirds of the latency, and the p99 shrinks by the same factor."
      />
      <Quiz
        q="Service A completes 12 requests/s with 50% meeting the SLO; service B completes 9 requests/s with 90% meeting it. Which has the higher goodput?"
        choices={[
          "A: 12 requests/s",
          "B: 8.1 requests/s versus A's 6",
          "They are equal",
          "It cannot be computed without the GPU type",
        ]}
        answer={1}
        explain="Goodput counts only requests that meet the SLO: A gives 12 × 0.5 = 6 per second, B gives 9 × 0.9 = 8.1 per second. B delivers more useful work despite lower raw throughput."
      />

      <Recap items={[
        <>TTFT (queue + prefill) measures responsiveness; TPOT and ITL (decode iteration time and stalls) measure smoothness; end-to-end latency is TTFT + (n − 1) × TPOT.</>,
        <>SLOs are set on percentiles such as p99, because the tail is what users and multi-call agents feel; goodput counts only requests that meet the SLO.</>,
        <>Queueing latency grows like 1/(1 − utilization), so the tail explodes past about 80% load; Little&apos;s law (L = λW) turns traffic into running requests and KV memory.</>,
        <>Every iteration the scheduler decides admission (FCFS, priority, shortest-first, per-user fairness), the prefill/decode budget split, and preemption when memory runs out.</>,
        <>Preempted sequences are recomputed or swapped, and admission control deliberately rejects work so the rest can meet its SLO.</>,
      ]} />
      <p>Next: the <em>KV memory management</em> lesson, starting with <em>Fragmentation and PagedAttention</em>, on how engines carve HBM into pieces so many more sequences fit.</p>
    </>
  );
}
