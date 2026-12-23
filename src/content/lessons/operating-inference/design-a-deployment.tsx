"use client";
import { useState } from "react";
import {
  Analogy, Bars, Callout, Choice, DataTable, Figure, Quiz, Recap, Slider, Stats, Stepper, Tex, palette, type Tone,
} from "@/components/kit";
import { FeelTheSpeed, FindTheEdge, SlowSwitch } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * The worked example. Llama 3 70B on H100 SXM (80 GB, 3.35 TB/s, 989 TFLOP/s BF16, 1979 FP8).
 * Efficiencies (60% of bandwidth, 40% of compute, 90% of memory) are assumptions, stated in the text.
 * ------------------------------------------------------------------------- */
const P = 70.6e9, KV = 327680, SHARED = 2000, FRESH = 500, OUT = 300, CTX = SHARED + FRESH + OUT;
type Plan = { n: string; gpus: number; bytes: number; tflops: number; batch: number };
const PLANS: Record<"bf16" | "fp8" | "int4", Plan> = {
  bf16: { n: "BF16 on 4 GPUs", gpus: 4, bytes: 2, tflops: 989, batch: 128 },
  fp8: { n: "FP8 on 2 GPUs", gpus: 2, bytes: 1, tflops: 1979, batch: 64 },
  int4: { n: "4-bit on 1 GPU", gpus: 1, bytes: 0.5, tflops: 989, batch: 32 },
};
const replica = (p: Plan) => {
  const step = (P * p.bytes + p.batch * CTX * KV) / (p.gpus * 3.35e12 * 0.6);
  return { step, decode: p.batch / step, prefill: (p.gpus * p.tflops * 1e12 * 0.4) / (2 * P), room: Math.floor((p.gpus * 72e9 - P * p.bytes) / (CTX * KV)) };
};
const fleet = (p: Plan, rps: number, peak: number, cache: boolean) => {
  const r = replica(p);
  const decode = (rps * OUT) / r.decode, prefill = (rps * (FRESH + (cache ? 0 : SHARED))) / r.prefill;
  const busy = Math.ceil(((decode + prefill) * peak) / 0.7);
  return { decode, prefill, busy, replicas: busy + 1, gpus: (busy + 1) * p.gpus };
};

function Designer() {
  const [k, setK] = useState<keyof typeof PLANS>("fp8");
  const [cache, setCache] = useState<"on" | "off">("on");
  const [rps, setRps] = useState(10);
  const [peak, setPeak] = useState(2);
  const f = fleet(PLANS[k], rps, peak, cache === "on"), day = f.gpus * 3 * 24;
  return (
    <div className="space-y-3">
      <Choice label="One replica" value={k} onChange={setK} options={(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((v) => ({ value: v, label: PLANS[v].n }))} />
      <Choice label="Prefix caching" value={cache} onChange={setCache} options={[{ value: "on", label: "On" }, { value: "off", label: "Off" }]} />
      <Slider label="Requests per second" value={rps} min={1} max={60} onChange={setRps} />
      <Slider label="Peak ÷ average" value={peak} min={1} max={4} step={0.5} onChange={setPeak} format={(v) => `${v}×`} />
      <Bars max={Math.max(1, f.decode, f.prefill)} format={(v) => `${v.toFixed(2)} replicas`} items={[
        { label: "Writing answers (decode), average", value: f.decode, tone: "clay" },
        { label: "Reading prompts (prefill), average", value: f.prefill, tone: "blue" },
      ]} />
      <Stats items={[["Replicas at peak", `${f.busy} + 1 spare`], ["GPUs", f.gpus], ["Cost per day", `$${day.toLocaleString("en-US")}`], ["Per million answer tokens", `$${(day / ((rps * OUT * 86400) / 1e6)).toFixed(2)}`]]} />
    </div>
  );
}

const PATH: { t: string; d: string; from: string; tone: Tone }[] = [
  { t: "Write the promise", d: "How many people, how long are the texts, how fast must it feel?", from: "Latency, throughput and cost", tone: "sage" },
  { t: "Fit the model", d: "Weights and KV cache must both fit in memory.", from: "The KV cache; Quantization basics", tone: "ochre" },
  { t: "Find the speed of one replica", d: "Bytes read per step ÷ bandwidth, at a batch that keeps the promise.", from: "Why decode is memory-bound; Why batching works", tone: "clay" },
  { t: "Count replicas", d: "Work ÷ speed, then headroom, peak and a spare.", from: "Capacity planning and cost", tone: "blue" },
  { t: "Test it", d: "Check the quality first, then the load.", from: "Is the faster model still good?; Benchmarking and MLPerf", tone: "plum" },
  { t: "Switch over slowly", d: "A little traffic first, with a way back.", from: "Observability and debugging", tone: "sage" },
];
function Path() {
  return (
    <Stepper steps={PATH.map((p) => ({ title: p.t, text: <>{p.d} <span className="text-muted">Uses: {p.from}.</span></> }))} render={(s) => (
      <div className="grid grid-cols-2 gap-2 font-sans sm:grid-cols-3">
        {PATH.map((p, i) => (
          <div key={p.t} className="rounded-xl border p-3 text-sm transition" style={{ borderColor: i === s ? palette[p.tone] : palette.line, background: i === s ? `color-mix(in srgb, ${palette[p.tone]} 16%, transparent)` : "transparent", opacity: i <= s ? 1 : 0.45 }}>
            <span className="block text-xs text-muted">Step {i + 1}</span><span className="text-ink">{p.t}</span>
          </div>
        ))}
      </div>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now have all the pieces: the model, the chip, the tricks that make a model cheaper, the serving engine, and the way to run a fleet. In this chapter nothing is new except one thing: we use them all together, in order, on one job.
      </p>
      <p>
        Here is the job. An online shop wants a helper that answers customer questions. Every request starts with the same 2,000 tokens of shop rules. Then comes the customer&apos;s own text, about 500 tokens. The answer is about 300 tokens.
        The shop expects 10 requests per second on average, and twice that in the evening. It has chosen Llama 3 70B because smaller models gave weaker answers. How do we build it?
      </p>
      <Figure title="Five decisions, in order" caption="Step through the six decisions. Each one uses the answer from the step before, so the order matters.">
        <Path />
      </Figure>

      <h2>Step 1: write the promise</h2>
      <p>
        We cannot pick hardware until we know what &quot;good enough&quot; means. People read at a comfortable pace when text appears at around 25 tokens per second or more, so we promise at most <strong>40 ms per token</strong>. For the first word, we promise at most <strong>1 second</strong>.
        Both should hold for 99 of every 100 requests.
      </p>

      <Figure title="Feel what 40 ms per token is like" caption="Press Play, then try 200 ms."><FeelTheSpeed /></Figure>

      <h2>Step 2: make the model fit</h2>
      <p>
        Llama 3 70B has 70.6 billion weights. In BF16 that is 2 bytes each, so 141 GB. One H100 has 80 GB, and we keep about a tenth of it free for the engine&apos;s own needs, which leaves 72 GB. So the BF16 model does not fit on one GPU, and on two it leaves almost nothing for the KV cache.
      </p>
      <p>
        How much KV cache does a request need? The 70B model stores 320 KiB per token. A finished request is 2,000 + 500 + 300 = 2,800 tokens, so it needs about 0.92 GB. Now we can compare three ways to build one replica:
      </p>
      <DataTable head={["One replica", "Weights", "Room for KV cache", "Requests that fit"]} rows={(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => {
        const p = PLANS[k];
        return [p.n, `${((P * p.bytes) / 1e9).toFixed(0)} GB`, `${(p.gpus * 72 - (P * p.bytes) / 1e9).toFixed(0)} GB`, String(replica(p).room)];
      })} />
      <p>
        With prefix caching the picture is even better than the last column says. The 2,000 tokens of shop rules are stored once and shared, so each extra request only adds its own 800 tokens.
      </p>

      <h2>Step 3: find the speed of one replica</h2>
      <p>
        Every decode step reads all the weights once, plus the KV cache of every request in the batch. Take FP8 on two GPUs with a batch of 64. That is 71 GB of weights and 64 × 0.92 = 59 GB of cache, together about 130 GB. Two H100s read 6.7 TB/s at best. A real engine gets perhaps 60% of that, so about 4 TB/s:
      </p>
      <Tex block>{"t_{\\text{step}} \\approx \\frac{130 \\text{ GB}}{4.0 \\text{ TB/s}} \\approx 32 \\text{ ms}, \\qquad \\frac{64 \\text{ tokens}}{32 \\text{ ms}} \\approx 2{,}000 \\text{ tokens per second}"}</Tex>
      <p>
        32 ms is under our 40 ms promise, so batch 64 is allowed. Sharing the shop rules does not help here: they are stored once, but every request still has to read them at every step.
      </p>
      <p>
        Reading prompts is a different job, limited by math. Each prompt token costs about 2 × 70.6 = 141 GFLOP. Two H100s can do 2 × 1,979 TFLOP/s in FP8, and at a realistic 40% that gives about 11,200 prompt tokens per second. Now all three plans side by side:
      </p>
      <DataTable head={["One replica", "Batch", "Time per token", "Answer tokens/s per GPU", "Prompt tokens/s per GPU"]} rows={(Object.keys(PLANS) as (keyof typeof PLANS)[]).map((k) => {
        const p = PLANS[k], r = replica(p), n = (v: number) => (Math.round(v / 10) * 10).toLocaleString("en-US");
        return [p.n, String(p.batch), `${(r.step * 1000).toFixed(0)} ms`, n(r.decode / p.gpus), n(r.prefill / p.gpus)];
      })} />
      <p>
        Look at the fourth column. All three are the same! Half the bytes per weight needs half the GPUs, which gives half the bandwidth and carries half the batch, so everything cancels. The last column is what separates them. FP8 does its math twice as fast on an H100. The 4-bit plan saves memory, but its weights are turned back into BF16 before the math, so it reads prompts at the BF16 speed.
      </p>
      <Callout title="The choice">
        We take <strong>FP8 on two GPUs</strong>. It is as good as 4-bit for writing, twice as good for reading prompts, and it is a gentler change to the model.
      </Callout>

      <h2>Step 4: count the replicas</h2>
      <p>First the work, on an average hour:</p>
      <ul>
        <li><strong>Writing:</strong> 10 requests × 300 tokens = 3,000 tokens per second. At 2,000 per replica, that keeps 1.5 replicas busy.</li>
        <li><strong>Reading, without prefix caching:</strong> 10 × 2,500 = 25,000 tokens per second. At 11,200 per replica, that is another 2.2 replicas.</li>
        <li><strong>Reading, with prefix caching:</strong> only the 500 new tokens count. 10 × 500 = 5,000 per second, so 0.45 replicas.</li>
      </ul>
      <p>
        Prefix caching is one setting, and it cuts the total from about 3.7 busy replicas to about 2. Now add the safety. The evening doubles the work to about 4. We never want to run above 70% busy, because queues grow quickly after that, so 4 ÷ 0.7 = 5.6, which means 6 replicas. One spare makes 7. Each has two GPUs, so the answer is <strong>14 GPUs</strong>.
      </p>
      <p>
        Check the memory with Little&apos;s law. In the evening 20 requests arrive per second and each stays about 10 seconds (300 tokens × 32 ms, plus the wait for the first word). So about 200 are inside at once. Over 6 replicas that is about 34 each, well under the 79 that fit. Good.
      </p>
      <Figure title="Change a choice, watch the bill" caption="The settings start at our design. Turn prefix caching off and watch the blue bar and the bill grow. Then compare the three kinds of replica. Prices assume $3 per GPU-hour and a fleet that never scales down.">
        <Designer />
      </Figure>
      <p>
        At night most of those GPUs would sit idle. With autoscaling the fleet can shrink to about 4 replicas for an average hour, which takes the bill from about $1,000 a day towards $580. The catch is the one from <em>Cold starts, weight loading and autoscaling</em>: a new replica needs time to load 71 GB, so start it before the rush, not during it.
      </p>

      <h2>Step 5: test it before anyone sees it</h2>
      <p>Everything so far was arithmetic. Two tests turn it into facts.</p>

      <Figure title="Raise the traffic until a promise breaks" caption="Drag to the right. The wait grows slowly, and then very suddenly."><FindTheEdge /></Figure>
      <ol>
        <li><strong>Is the FP8 model still good?</strong> Run both versions on a few hundred real shop questions and compare them question by question, as in <em>Is the faster model still good?</em> Do this first. There is no point in measuring the speed of a model you cannot use.</li>
        <li><strong>Is one replica as fast as we think?</strong> Replay shop-like traffic at rising rates and find the highest rate that keeps both promises. Put that number back into Step 4. If the replica manages 1,500 tokens per second and not 2,000, you want to learn it today.</li>
      </ol>

      <h2>Step 6: switch over slowly</h2>
      <p>
        Suppose the shop already has an older helper. Moving everyone to the new one in a single moment is risky, because tests never contain everything that real people type. So the change is made in small steps:
      </p>

      <Figure title="Move people over in small steps" caption="Each dot is one customer in a hundred."><SlowSwitch /></Figure>
      <ol>
        <li><strong>Shadow.</strong> Copy real requests to the new system, but keep showing the old answers. Nobody is affected, and you see how the new one copes.</li>
        <li><strong>A small slice.</strong> Send 5% of customers to the new system. This is called a <strong>canary release</strong>, after the birds miners once carried to warn them of bad air.</li>
        <li><strong>Watch, then widen.</strong> Compare the two groups: time to first token, time per token, errors, and how many customers ask for a human. If all is well, go to 25%, then to everyone.</li>
        <li><strong>Keep the way back.</strong> Leave the old version ready until the new one has survived a full week, with its busiest evening.</li>
      </ol>
      <Analogy title="Changing a recipe in a busy restaurant">
        <p>A careful chef does not change the most popular dish for every table on a Saturday night. They cook it for the staff first, then offer it to two tables, and they keep the old recipe on the wall.</p>
      </Analogy>

      <h2>What we left out, and why</h2>
      <p>A good design also says no. These ideas are useful, but this job does not need them yet:</p>
      <DataTable head={["Idea", "Why not now", "When we would add it"]} rows={[
        ["Speculative decoding", "Our batches are large, so the GPU has less spare math to spend on guesses", "If the promise became much stricter than 40 ms"],
        ["Separate GPUs for prefill and decode", "Seven small replicas are too few to split into two pools", "With long prompts and a much larger fleet"],
        ["Moving the KV cache to CPU memory", "The cache fits with room to spare", "If customers came back to very long chats"],
        ["A mixture-of-experts model", "It needs a wide group of GPUs to pay off", "With far more traffic"],
      ]} />

      <Quiz q="The shop adds more rules, and the shared start of every prompt grows from 2,000 to 4,000 tokens. Prefix caching is on. What gets slower?"
        choices={["Nothing, the shared part is cached", "Each decode step, because every request reads those extra tokens at every step", "Only the very first request of the day", "Loading the weights"]}
        answer={1}
        explain="Prefix caching saves the work of computing the shared part, and stores it once. But attention still looks back at all of it for every new token of every request. With 64 requests, 2,000 extra tokens add 64 × 0.66 GB ≈ 42 GB of reading per step. The step would grow from about 32 ms to about 43 ms and break the 40 ms promise, so the batch would have to shrink." />
      <Quiz q="Why do we check the quality of the FP8 model before the load test?"
        choices={["The load test is quicker", "Quality tests need more GPUs", "If the quality is not good enough we will change the model or format, and then the speed numbers are worthless", "Load tests only work in BF16"]}
        answer={2}
        explain="A speed result belongs to one exact model and format. If that model is rejected, the measurement has to be done again." />

      <Recap items={[
        <>Work in order: promise, memory, speed of one replica, number of replicas, tests, slow release. Each step feeds the next.</>,
        <>For writing, bytes per GPU decide, and our three plans tied. Reading prompts broke the tie in favour of FP8.</>,
        <>A shared prompt start makes prefix caching the cheapest big win: about 3.7 busy replicas became about 2.</>,
        <>Headroom, the evening peak and a spare turned 2 busy replicas into 7.</>,
        <>Release in small steps, compare old and new, and keep a way back.</>,
      ]} />
      <p>You can now take a chat service from an idea to a running fleet.</p>
      <p>Next: <em>Agentic and multi-step workloads</em>, because not every job is one question and one answer, and other shapes of work change the sums you have done here.</p>
    </>
  );
}
