"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Code, DataTable, ImageSlot, Tex,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. One request's timeline as numbers: queue + prefill = TTFT; then tokens.
 * ------------------------------------------------------------------------- */
function RequestTime() {
  const [queue, setQueue] = useState(80);
  const [prefill, setPrefill] = useState(150);
  const [tpot, setTpot] = useState(20);
  const [n, setN] = useState(300);
  const ttft = queue + prefill;
  const e2e = ttft + (n - 1) * tpot;
  const share = (x: number) => `${Math.round((x / e2e) * 100)}%`;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Time waiting in the queue" value={queue} min={0} max={3000} step={10} onChange={setQueue} format={(v) => `${v} ms`} />
        <Slider label="Prefill time" value={prefill} min={10} max={3000} step={10} onChange={setPrefill} format={(v) => `${v} ms`} />
        <Slider label="Time per output token (TPOT)" value={tpot} min={5} max={150} onChange={setTpot} format={(v) => `${v} ms`} />
        <Slider label="Output tokens" value={n} min={1} max={2000} step={1} onChange={setN} />
      </div>
      <Stats items={[
        ["TTFT", `${ttft.toLocaleString("en-US")} ms`],
        ["Streaming speed", `${(1000 / tpot).toFixed(0)} tok/s`],
        ["End-to-end", `${(e2e / 1000).toFixed(2)} s`],
        ["Share spent queueing", share(queue)],
        ["Share spent in prefill", share(prefill)],
        ["Share spent decoding", share((n - 1) * tpot)],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Mean vs percentiles on a fixed, skewed sample of 20 TTFTs.
 * ------------------------------------------------------------------------- */
const SAMPLE = [210, 190, 230, 250, 205, 220, 260, 240, 215, 200, 280, 235, 225, 245, 195, 270, 255, 4200, 230, 9100];
function Percentiles() {
  const [which, setWhich] = useState<"all" | "nobad">("all");
  const xs = which === "all" ? SAMPLE : SAMPLE.filter((x) => x < 1000);
  const s = [...xs].sort((a, b) => a - b);
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const p = (q: number) => s[Math.min(s.length - 1, Math.ceil(q * s.length) - 1)];
  return (
    <div>
      <Choice value={which} onChange={setWhich} options={[{ value: "all", label: "All 20 requests" }, { value: "nobad", label: "Without the 2 slow ones" }]} />
      <p className="mt-3 font-mono text-sm text-muted break-words">TTFT (ms), sorted: {s.join(", ")}</p>
      <Stats items={[
        ["Mean", `${Math.round(mean).toLocaleString("en-US")} ms`],
        ["p50 (median)", `${p(0.5)} ms`],
        ["p90", `${p(0.9).toLocaleString("en-US")} ms`],
        ["p95", `${p(0.95).toLocaleString("en-US")} ms`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The dashboard is green. Every replica is up, GPU utilization reads 98%, the error rate is zero. Meanwhile a support ticket arrives: &ldquo;Your chatbot
        sits there for ten seconds before it says anything.&rdquo; Both are true. An LLM service can be &ldquo;up&rdquo; and still feel broken, because the
        numbers on the dashboard are not the numbers the user feels.
      </p>
      <p>
        <strong>Observability</strong> is the ability to tell, from the outside, what is happening inside a running system: which numbers to collect, how to
        summarise them, and how to go from a symptom (&ldquo;slow&rdquo;) to a cause (&ldquo;one replica&apos;s KV cache is full and it keeps preempting&rdquo;). This
        chapter builds that up in layers: what the user feels, what the engine knows, what the GPU knows, and how to follow one request through all of them. It
        ends with a playbook of real failure patterns.
      </p>
      <ImageSlot
        id="four-layers"
        title="Four layers of signals, from user to silicon"
        brief={<>Four stacked horizontal bands, top to bottom. <b>User</b> (clay): TTFT, streaming speed, end-to-end time, errors. <b>Engine</b> (plum): queue
          length, batch size, KV-cache usage, preemptions, prefix-cache hit rate. <b>GPU</b> (ochre): SM activity, memory-bandwidth activity, tensor-core
          activity, power, temperature, hardware errors. <b>Fleet</b> (blue): replicas up, router decisions, autoscaler actions. A vertical arrow on the left
          pointing down, labelled &ldquo;debug: start at the symptom, go down to the cause&rdquo;; an arrow on the right pointing up, labelled &ldquo;alert on the top
          layer&rdquo;. The reader should notice that the user layer is where you alert, and the lower layers are where you look for reasons.</>}
      />

      <h2>What the user feels: three times</h2>
      <p>
        Recall from <em>Scheduling, queues and SLOs</em> that a streamed answer has two phases the user experiences very differently. First they stare at an
        empty box; then text flows. Three numbers capture this:
      </p>
      <ul>
        <li><strong>TTFT</strong> (time to first token): from the moment the request arrives to the first token streamed back. It is the time spent waiting in
          a queue plus the prefill of the prompt.</li>
        <li><strong>TPOT</strong> (time per output token), also called <strong>ITL</strong> (inter-token latency): the gap between consecutive tokens while
          streaming. Its inverse is the streaming speed in tokens per second.</li>
        <li><strong>End-to-end latency</strong>: from arrival to the last token.</li>
      </ul>
      <Tex block>{"\\text{end-to-end} \\approx \\underbrace{t_{\\text{queue}} + t_{\\text{prefill}}}_{\\text{TTFT}} + (n_{\\text{out}} - 1) \\times \\text{TPOT}"}</Tex>
      <p>
        A worked example: a request waits 80 ms in the queue, its 1,000-token prompt takes 150 ms to prefill, then 300 tokens stream at 20 ms each. TTFT is
        230 ms, streaming runs at 50 tokens per second, and the whole answer takes 0.23 + 299 × 0.02 ≈ 6.2 seconds. Notice where the time goes: 96% of it is
        decoding, yet the user&apos;s first impression is set entirely by the 230 ms before it.
      </p>
      <Figure caption="Start with the worked example. Drag the queue wait up to 3 s: the end-to-end time barely changes in percentage terms, but TTFT, the thing users notice first, is ruined. Then set output tokens to 10 (a classification or a short answer) and watch TTFT become most of the request.">
        <RequestTime />
      </Figure>
      <ImageSlot
        id="request-timeline"
        title="One request on a time axis"
        brief={<>A single horizontal bar on a time axis from 0 to 6.2 s. Segments: grey &ldquo;queue&rdquo; (0–80 ms), clay &ldquo;prefill&rdquo; (80–230 ms), then a long
          blue &ldquo;decode&rdquo; segment to 6.2 s filled with thin vertical tick marks, one per token (draw maybe 40 ticks to suggest 300). A clay marker below at 230 ms
          labelled &ldquo;TTFT&rdquo;, a bracket over two adjacent ticks labelled &ldquo;TPOT = 20 ms&rdquo;, and a dark marker at 6.2 s labelled &ldquo;end-to-end&rdquo;. Because
          the first two segments are tiny at this scale, add a zoomed inset of the first 300 ms above them. The reader should notice which part of the bar each
          metric measures.</>}
      />
      <p>
        One more user-level number is worth tracking: <strong>goodput</strong>, the fraction (or rate) of requests that met <em>every</em> SLO target, for example
        TTFT under 500 ms <em>and</em> TPOT under 30 ms. It folds the separate latency goals into the one number a product owner cares about: how many users had
        a good experience.
      </p>

      <h2>Averages lie; use percentiles</h2>
      <p>
        Suppose you measure the TTFT of 20 requests. Eighteen take about 200–280 ms. Two land behind a long prompt on a busy replica and take 4.2 and 9.1
        seconds. What is &ldquo;the&rdquo; TTFT?
      </p>
      <Figure caption="Compare the mean with the percentiles, then remove the two slow requests. The mean jumps around and describes nobody; the median describes the typical user; p95 is where the unhappy users show up. (A made-up sample of 20.)">
        <Percentiles />
      </Figure>
      <p>
        The mean, about 870 ms, describes no actual user: nobody waited anywhere near that. The <strong>median</strong> (p50, the value half the requests beat)
        says the typical user waited about 230 ms. The <strong>95th percentile</strong> (p95, the value 95% of requests beat) is 4.2 seconds: one in twenty
        users had a bad time. At a million requests a day, &ldquo;one in twenty&rdquo; is fifty thousand unhappy people. So report p50 for the typical
        experience and p95 or p99 for the tail, and set SLOs on the tail.
      </p>
      <ImageSlot
        id="latency-histogram"
        title="A long-tailed latency distribution"
        brief={<>A histogram of TTFT for many requests. X axis: TTFT from 0 to 10 s, Y axis: number of requests. A tall peak around 200–300 ms, then a long, thin
          tail stretching right to 9 s. Three vertical markers: sage &ldquo;p50 ≈ 0.23 s&rdquo; in the peak, ochre &ldquo;mean ≈ 0.9 s&rdquo; in an empty area just right of the
          peak, clay &ldquo;p99 ≈ 8 s&rdquo; far out in the tail. A note pointing at the mean marker: &ldquo;almost no request is here&rdquo;. The reader should notice that the
          mean falls where there are almost no requests.</>}
      />
      <p>
        Percentiles have one trap: <strong>you cannot average them</strong>. If replica A&apos;s p99 is 1 s and replica B&apos;s is 9 s, the fleet&apos;s p99 is not 5 s;
        it depends on how many requests each served. That is why serving engines export latency as <strong>histograms</strong>: counters of how many requests
        fell into each time bucket (under 0.1 s, under 0.25 s, and so on). Bucket counts <em>can</em> be added across replicas, and the percentile is computed
        afterwards. In Prometheus, the standard monitoring system for this, the fleet-wide p99 TTFT over the last five minutes is:
      </p>
      <Code title="PromQL: fleet-wide p99 time to first token">{`histogram_quantile(0.99,
  sum by (le) (rate(vllm:time_to_first_token_seconds_bucket[5m])))`}</Code>

      <h2>What the engine knows</h2>
      <p>
        User-level latencies tell you <em>that</em> something is wrong. The serving engine can tell you <em>why</em>, because it sees its own queue, batch and
        memory. vLLM, for example, publishes these on its <code>/metrics</code> endpoint (other engines publish similar ones under different names):
      </p>
      <DataTable
        head={["Metric (vLLM)", "What it measures", "What a bad value suggests"]}
        rows={[
          [<code key="1">vllm:num_requests_waiting</code>, "requests queued, not yet in the batch", "too little capacity, or a hot spot on this replica"],
          [<code key="2">vllm:num_requests_running</code>, "requests in the current batch", "very high: per-user speed is falling; very low with a queue: something else limits admission"],
          [<code key="3">vllm:kv_cache_usage_perc</code>, "fraction of KV-cache blocks in use (1 = full)", "near 1: new requests wait and running ones get preempted"],
          [<code key="4">vllm:num_preemptions</code>, "requests evicted mid-generation to free KV memory", "rising: memory pressure; those requests redo their prefill later"],
          [<code key="5">vllm:prefix_cache_hits / _queries</code>, "prompt tokens found in the prefix cache, out of those looked up", "low: routing or prompt templates break reuse"],
          [<code key="6">vllm:request_queue_time_seconds</code>, "histogram of queue waits", "the queue part of TTFT, separated from prefill"],
          [<code key="7">vllm:time_to_first_token_seconds</code>, "histogram of TTFT", "the user-facing start delay"],
          [<code key="8">vllm:inter_token_latency_seconds</code>, "histogram of gaps between tokens", "the user-facing streaming speed"],
          [<code key="9">vllm:prompt_tokens / generation_tokens</code>, "counters of tokens processed", "throughput; the ratio tells you if traffic is prompt-heavy or output-heavy"],
        ]}
      />
      <p>
        Notice that the latency metrics split TTFT into its parts. If TTFT got worse, <code>request_queue_time</code> says whether requests waited longer for
        a slot, or <code>request_prefill_time</code> says whether prompts got longer or prefill slower. This split is the first move in almost every
        investigation.
      </p>
      <Code title="A peek at the raw endpoint (abbreviated)">{`$ curl -s localhost:8000/metrics | grep -E 'waiting|running|kv_cache_usage|preemptions'
vllm:num_requests_running{model_name="llama-8b"} 61.0
vllm:num_requests_waiting{model_name="llama-8b"} 14.0
vllm:kv_cache_usage_perc{model_name="llama-8b"} 0.97
vllm:num_preemptions_total{model_name="llama-8b"} 1283.0`}</Code>
      <p>
        Read those four lines like a doctor reads a chart: the batch is large, a queue has formed, the KV cache is 97% full, and over a thousand preemptions
        have happened. This replica is out of memory for its traffic, not out of compute. More traffic will make it worse, not faster.
      </p>

      <h2>What the GPU knows</h2>
      <p>
        Below the engine sits the hardware. NVIDIA&apos;s DCGM (Data Center GPU Manager), usually run as the <code>dcgm-exporter</code> next to Prometheus, reports
        per-GPU counters. The trick is knowing which ones mean what:
      </p>
      <DataTable
        head={["DCGM field", "What it really means", "Use it for"]}
        rows={[
          [<code key="a">DCGM_FI_DEV_GPU_UTIL</code>, "fraction of time any kernel was running (what nvidia-smi shows)", "almost nothing: a decode loop at batch 1 reads near 100%"],
          [<code key="b">DCGM_FI_PROF_SM_ACTIVE</code>, "fraction of time the SMs had work assigned, averaged over all SMs", "whether the GPU is truly busy or mostly idle between kernels"],
          [<code key="c">DCGM_FI_PROF_DRAM_ACTIVE</code>, "fraction of time the HBM interface was busy", "decode health: memory-bound decode should push this high"],
          [<code key="d">DCGM_FI_PROF_PIPE_TENSOR_ACTIVE</code>, "fraction of time tensor cores were busy", "prefill health: compute-bound work should push this high"],
          [<code key="e">DCGM_FI_DEV_FB_USED</code>, "HBM in use", "nearly useless for load: engines pre-allocate the KV cache"],
          [<code key="f">DCGM_FI_DEV_POWER_USAGE, temperature, clocks</code>, "power draw and thermal state", "throttling: a hot or power-capped GPU runs slower clocks"],
          [<code key="g">DCGM_FI_DEV_XID_ERRORS</code>, "the last driver-reported hardware or driver error", "failing GPUs (memory errors, a GPU dropping off the bus)"],
        ]}
      />
      <p>
        These connect straight back to the roofline (<em>The roofline model</em>). A healthy replica serving mostly decode traffic is memory-bound, so its
        HBM interface should be busy most of the time while tensor cores sit partly idle. If instead both are low while requests are queued, the GPU is
        starving: the bottleneck has moved to the CPU (tokenization, scheduling, Python overhead) or to the network. If tensor cores are pegged and TTFT is
        bad, prefill is the bottleneck.
      </p>
      <ImageSlot
        id="gpu-util-lie"
        title="Why “100% GPU utilization” can mean mostly idle"
        brief={<>Two horizontal timelines of 10 ms each, one above the other, both labelled &ldquo;GPU_UTIL = 100%&rdquo;. Top: &ldquo;decode at batch 1&rdquo;: a row of
          many thin kernels back to back; under it, a lane showing SM activity as pale, short bursts (most SMs idle) and a lane showing HBM activity about half
          full. Bottom: &ldquo;decode at batch 64&rdquo;: the same kernel row, but the HBM lane is nearly solid and the SM lane is darker. Labels on the right:
          &ldquo;SM_ACTIVE 20% / DRAM_ACTIVE 45%&rdquo; for the top, &ldquo;SM_ACTIVE 60% / DRAM_ACTIVE 85%&rdquo; for the bottom (illustrative values). The reader should
          notice that the utilization number is identical while the real work differs several-fold.</>}
      />
      <Analogy title="The busy sign on the kitchen door">
        <p>
          GPU utilization is a &ldquo;kitchen in use&rdquo; sign on the door: it lights up if even one cook is at one stove. It cannot tell you whether one cook is
          frying an egg or twenty cooks are running a banquet. To know that, you have to look at the stoves (SM activity) and the pantry door (memory traffic),
          which is what the profiling counters do.
        </p>
      </Analogy>

      <h2>Following one request</h2>
      <p>
        Metrics are aggregates: they tell you the p99 went up, not which requests were slow or why. For that you need per-request records.
      </p>
      <p>
        The simplest is a <strong>structured log line</strong> per request: request ID, model, tenant, replica, prompt tokens, cached prompt tokens, output
        tokens, queue time, TTFT, end-to-end time, finish reason (stop, length, cancelled, error). With those fields you can slice: are slow requests the long
        prompts? one tenant? one replica? only cache misses? Never log prompt and output text by default; it is user data with privacy obligations.
      </p>
      <p>
        The next step is <strong>distributed tracing</strong>. A trace follows one request across every component it touches, as a tree of timed
        <em> spans</em>: the gateway span contains the router span, which contains the engine&apos;s queue, prefill and decode spans. OpenTelemetry is the common
        standard, and vLLM can export spans to an OpenTelemetry collector (its <code>--otlp-traces-endpoint</code> option). A trace answers questions no
        dashboard can, like &ldquo;this request spent 2.1 s waiting in the gateway&apos;s rate limiter before the engine ever saw it&rdquo;.
      </p>
      <ImageSlot
        id="trace-waterfall"
        title="One request as a trace waterfall"
        brief={<>A waterfall chart, time axis 0 to 7 s. Nested horizontal bars, each indented under its parent: &ldquo;API gateway&rdquo; (0–7.0 s, teal) containing
          &ldquo;auth + rate limit&rdquo; (0–0.05 s) and &ldquo;router: pick replica 3&rdquo; (0.05–0.06 s, plum); then &ldquo;engine (replica 3)&rdquo; (0.06–7.0 s, clay)
          containing &ldquo;queue&rdquo; (0.06–0.9 s, grey, highlighted with a red outline), &ldquo;prefill 1,000 tokens&rdquo; (0.9–1.05 s), &ldquo;decode 300 tokens&rdquo;
          (1.05–7.0 s, blue). Annotation next to the queue bar: &ldquo;the slow part: 0.84 s queue on replica 3&rdquo;. The reader should notice that the trace points
          to the exact component and step that cost the time.</>}
      />

      <h2>A debugging playbook</h2>
      <p>
        Every investigation starts the same way: take the symptom, <strong>split it by phase</strong> (queue, prefill, decode), then <strong>split it by
        dimension</strong> (replica, tenant, prompt length, model version) until the problem stops spreading evenly. Here are five patterns that cover most real
        incidents.
      </p>
      <h3>1. TTFT p99 jumps, TPOT is fine</h3>
      <p>
        Split TTFT: queue time went up, prefill did not. Split by replica: one replica has a queue of 40 while the others have 2. That replica owns the prefix
        cache of a very busy customer, and the router&apos;s cache affinity keeps sending it their traffic. The fix is in the router&apos;s threshold, exactly the
        trade-off from <em>Request routing and load balancing</em>.
      </p>
      <h3>2. Streaming slows down as traffic grows</h3>
      <p>
        TPOT p95 creeps from 20 ms to 45 ms during the afternoon peak. Batch size is high, <code>kv_cache_usage_perc</code> sits near 1, and the preemption
        counter climbs. The replicas admit requests until memory runs out, then evict some and redo their prefill later, which wastes work and slows
        everyone. Cap concurrency per replica, add replicas earlier, or make room with KV-cache quantization (see <em>KV cache quantization</em>).
      </p>
      <h3>3. Queues form, but the GPU looks bored</h3>
      <p>
        Requests are waiting, yet <code>DRAM_ACTIVE</code> and <code>SM_ACTIVE</code> are low. The GPU is not the bottleneck. Typical culprits: tokenization or
        detokenization on too few CPU cores, a single-threaded scheduler at very high request rates, huge JSON payloads, or structured-output grammar compilation
        (see <em>Structured output and constrained decoding</em>). Profile the CPU side of the server.
      </p>
      <h3>4. After a deploy, one replica is slow</h3>
      <p>
        Its step time is 30% higher than its neighbours&apos;. Check its GPU: is it throttling (high temperature, power cap, low clocks)? Is it logging Xid errors?
        Was it started with different flags, for example <code>--enforce-eager</code>, which disables CUDA graphs (see <em>Cold starts, weight loading and
        autoscaling</em>)? Compare its configuration and DCGM counters with a healthy replica side by side.
      </p>
      <h3>5. Latency is perfect, and the answers got worse</h3>
      <p>
        No dashboard turned red, but users complain that answers are wrong more often. Last week someone switched to a new quantized checkpoint, or changed the
        chat template, or upgraded the engine and its default sampling changed. Latency metrics cannot see this. You need <strong>quality monitoring</strong>:
        run a fixed set of evaluation prompts against every new version before and after rollout, roll out new versions to a small slice of traffic first (a
        <em> canary</em>), and track signals such as output length, refusal rate and user feedback over time.
      </p>
      <ImageSlot
        id="debug-tree"
        title="From symptom to cause: a decision tree"
        brief={<>A top-down decision tree. Root: &ldquo;Users say it&apos;s slow&rdquo;. First split: &ldquo;slow to start (TTFT)&rdquo; vs &ldquo;slow while streaming (TPOT)&rdquo;.
          Under TTFT: &ldquo;queue time high?&rdquo; → yes: &ldquo;one replica or all?&rdquo; → one: &ldquo;routing hot spot&rdquo;; all: &ldquo;scale out / admission control&rdquo;. → no:
          &ldquo;prefill time high&rdquo; → &ldquo;longer prompts? cache hit rate dropped?&rdquo;. Under TPOT: &ldquo;KV usage near 100% + preemptions?&rdquo; → &ldquo;memory pressure&rdquo;;
          &ldquo;GPU counters low?&rdquo; → &ldquo;CPU or scheduler bound&rdquo;; &ldquo;one replica only?&rdquo; → &ldquo;bad GPU, throttling, wrong flags&rdquo;. A separate small box at the
          side: &ldquo;Fast but wrong → quality monitoring&rdquo;. Leaves in clay, questions in plum. The reader should notice that each question is answered by one
          specific metric from this chapter.</>}
      />

      <h2>Alerts and SLOs</h2>
      <p>
        You cannot stare at dashboards all day, so some numbers must wake someone up. The rule that works best: <strong>alert on symptoms, investigate
        causes</strong>. Page a human when users are hurting (TTFT p95 above target, goodput falling, error rate rising); do not page on causes like &ldquo;KV
        usage is 95%&rdquo;, which is often fine and would cause alert fatigue. The cause metrics belong on the dashboard you open <em>after</em> the page.
      </p>
      <p>
        Tie the alert to the SLO. If the objective is &ldquo;95% of requests get their first token within 500 ms, measured over 30 days&rdquo;, then 5% of requests
        are your <strong>error budget</strong>. An alert on the <em>burn rate</em> (how fast you are spending that budget) fires quickly for a severe outage and
        slowly for a mild one, instead of flapping on every short blip.
      </p>
      <Code title="Prometheus alert rule: fleet TTFT p95 above 500 ms for 10 minutes (sketch)">{`groups:
- name: llm-slo
  rules:
  - alert: TTFTp95High
    expr: |
      histogram_quantile(0.95,
        sum by (le, model_name) (rate(vllm:time_to_first_token_seconds_bucket[5m]))) > 0.5
    for: 10m
    labels: { severity: page }
    annotations:
      summary: "p95 TTFT for {{ $labels.model_name }} is above 500 ms"`}</Code>
      <p>
        Two more habits pay for themselves. Run <strong>synthetic probes</strong>: a tiny fixed request every minute from outside your network, so you notice
        an outage even when no real users are around to complain. And <strong>compare like with like</strong>: tokens per second depends strongly on batch size
        and length mix, so compare a new version against the old one at the same load and the same lengths, or you will chase phantom regressions.
      </p>
      <Picture>
        <p>
          Picture the service as a patient. TTFT, TPOT and goodput are how the patient feels; they decide whether you call the doctor. Queue length, KV usage
          and preemptions are the blood tests; DCGM counters are the scan. Traces are the replay of one bad day. You alert on how the patient feels, and you
          read the tests to find out why.
        </p>
      </Picture>
      <Callout>
        Measure what the user feels (TTFT, TPOT, goodput) as <strong>percentiles from histograms</strong>, alert on those, and keep the engine and GPU metrics
        ready to explain them. Split every symptom by phase, then by replica, tenant and length, until it stops spreading evenly.
      </Callout>
      <Callout kind="warn" title="What this chapter leaves out">
        Real fleets also track cost per request and per tenant, network health between GPUs (for tensor-parallel and disaggregated setups), and security
        signals such as abuse or prompt-injection attempts. The metric names here are vLLM&apos;s; SGLang, TensorRT-LLM and others expose the same ideas under
        their own names.
      </Callout>

      <Quiz
        q="TTFT p95 doubled this afternoon. vllm:request_queue_time_seconds is unchanged, but vllm:request_prefill_time_seconds roughly doubled. What should you check first?"
        choices={[
          "Add replicas: the fleet is under-provisioned",
          "Whether prompts got longer or the prefix-cache hit rate dropped",
          "Whether the GPUs are throttling their memory clocks during decode",
          "The router's round-robin order",
        ]}
        answer={1}
        explain="Queue time is flat, so requests are not waiting longer for a slot; under-provisioning would show up there first. Prefill itself got slower, which usually means more tokens to prefill: longer prompts (a new feature, a bigger system prompt) or fewer cache hits (a template change, a routing change)."
      />
      <Quiz
        q="Replica A reports p99 TTFT of 1 s over 9,000 requests; replica B reports 9 s over 1,000 requests. What is the fleet's p99?"
        choices={[
          "5 s, the average of the two",
          "1.8 s, the request-weighted average",
          "It cannot be computed from these two numbers; you need the histograms",
          "9 s, the worse of the two",
        ]}
        answer={2}
        explain="Percentiles do not average, weighted or not. The fleet's p99 depends on the full shape of both distributions. Summing histogram buckets across replicas and computing the percentile afterwards (histogram_quantile in Prometheus) gives the right answer."
      />

      <Recap items={[
        <>Users feel TTFT (queue + prefill), TPOT (streaming speed) and end-to-end time; goodput counts the requests that met every target.</>,
        <>Report p50 and p95/p99, never the mean alone, and collect latencies as histograms so they can be combined across replicas.</>,
        <>Engine metrics explain user metrics: queue length, batch size, KV-cache usage, preemptions and prefix-cache hit rate.</>,
        <>GPU utilization only says a kernel was running; SM, HBM and tensor-core activity show whether a replica is memory-bound, compute-bound or starving.</>,
        <>Debug by splitting the symptom by phase, then by replica, tenant and length; alert on user symptoms tied to the SLO, and monitor quality as well as speed.</>,
      ]} />
      <p>Next: the requests so far were chats. <em>Agentic and multi-step workloads</em> opens the last lesson of this part, where one user request can turn into dozens of model calls.</p>
    </>
  );
}
