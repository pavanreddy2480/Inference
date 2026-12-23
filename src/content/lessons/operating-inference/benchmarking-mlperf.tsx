"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Code, palette, type Tone, Analogy, Picture, Recap, Quiz, Stats, Choice } from "@/components/kit";
import { QuestionBuilder } from "@/components/figures/serving";

/** Why GPU timing needs synchronisation and warm-up. */
function TimingDemo() {
  const steps = [
    { title: "Launch is asynchronous", text: "The CPU enqueues the kernel and moves on within microseconds. The GPU starts it and keeps running long after the launch call returns." },
    { title: "Wrong: stop the clock after the call", text: "A host timer read right after the launch measures only the launch overhead. The result looks spectacularly fast and means nothing." },
    { title: "Right: synchronise before reading the clock", text: "Wait for the GPU to finish (device synchronize or timing events), then stop the clock. Now the interval covers the actual work." },
    { title: "Warm up, repeat, report a distribution", text: "The first runs pay one-off costs: compilation, cache and clock ramp-up, allocation. Discard them, run many iterations and report median and tail, not a single number." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={210} label="CPU and GPU timelines showing asynchronous kernel launch and where to stop the timer">
        {s < 3 ? (
          <>
            <Label x={14} y={56} anchor="start" size={12} bold tone="ink">CPU</Label>
            <Label x={14} y={126} anchor="start" size={12} bold tone="ink">GPU</Label>
            <line x1={70} x2={580} y1={72} y2={72} stroke={palette.line} strokeOpacity={0.4} />
            <line x1={70} x2={580} y1={142} y2={142} stroke={palette.line} strokeOpacity={0.4} />
            <rect x={90} y={40} width={30} height={30} rx={6} fill={palette.blue} fillOpacity={0.4} stroke={palette.blue} />
            <Label x={105} y={32} size={11}>launch</Label>
            <motion.rect x={125} y={108} height={32} rx={6} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} initial={false} animate={{ width: 400 }} />
            <Label x={325} y={129} size={12} tone="ink" bold>kernel runs</Label>
            <Arrow3 />
            <motion.line y1={20} y2={165} stroke={palette.sage} strokeWidth={2.5} initial={false}
              animate={{ x1: s === 1 ? 135 : 525, x2: s === 1 ? 135 : 525, opacity: s === 0 ? 0 : 1 }} />
            {s >= 1 && (
              <motion.g initial={false} animate={{ opacity: 1 }}>
                <Label x={s === 1 ? 150 : 512} y={186} anchor={s === 1 ? "start" : "end"} size={12} tone={s === 1 ? "clay" : "sage"} bold>
                  {s === 1 ? "timer stops: ~10 µs measured" : "timer stops after sync: full duration"}
                </Label>
              </motion.g>
            )}
            <line x1={90} x2={90} y1={20} y2={165} stroke={palette.sage} strokeWidth={2.5} strokeDasharray="4 3" opacity={s === 0 ? 0 : 1} />
            {s === 0 && <Label x={325} y={186} size={12}>time →</Label>}
          </>
        ) : (
          <>
            <Label x={300} y={18} size={12} bold tone="ink">latency of each iteration</Label>
            {[2.2, 1.35, 1.1, 1, 1.02, 0.99, 1.01, 1.0, 1.05, 0.98].map((v, i) => (
              <motion.rect key={i} x={40 + i * 54} width={40} rx={4} initial={false}
                animate={{ y: 175 - v * 70, height: v * 70 }} fill={palette[i < 2 ? "ochre" : "sage"]} fillOpacity={i < 2 ? 0.35 : 0.5} stroke={palette[i < 2 ? "ochre" : "sage"]} />
            ))}
            <Label x={94} y={195} size={11} tone="ochre">warm-up: discard</Label>
            <Label x={400} y={195} size={11} tone="sage">steady state: report median, p99</Label>
          </>
        )}
      </Svg>
    )} />
  );
}
function Arrow3() {
  return <line x1={120} y1={72} x2={125} y2={108} stroke={palette.muted} strokeWidth={1.5} strokeDasharray="3 3" />;
}

/** Toy M/M/1 queue: latency percentiles blow up as load nears capacity. */
function LoadLatency() {
  const [load, setLoad] = useState(70);
  const [slo, setSlo] = useState(200);
  const mu = 100; // capacity, requests/s
  const lat = (lam: number, q: number) => (lam >= mu ? 1e9 : (-Math.log(1 - q) * 1000) / (mu - lam)); // ms
  const best = mu - (Math.log(100) * 1000) / slo; // max load with p99 <= SLO
  const W = 600, H = 300, L = 56, R = 16, T = 16, B = 46, YM = 500;
  const X = (v: number) => L + (v / mu) * (W - L - R);
  const Y = (v: number) => T + (1 - Math.min(v, YM) / YM) * (H - T - B);
  const path = (q: number) => Array.from({ length: 100 }, (_, i) => `${i ? "L" : "M"} ${X(i).toFixed(1)} ${Y(lat(i, q)).toFixed(1)}`).join(" ");
  const p99 = lat(load, 0.99);
  return (
    <div>
      <Svg w={W} h={H} label="Median and p99 latency as offered load approaches capacity, with a latency target line">
        {[0, 20, 40, 60, 80, 100].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.25} /><Label x={X(v)} y={H - B + 16} size={11}>{v}</Label></g>)}
        {[0, 100, 200, 300, 400, 500].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.25} /><Label x={L - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Offered load (requests/s), capacity = 100</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>latency (ms)</text>
        <path d={path(0.5)} fill="none" stroke={palette.sage} strokeWidth={2.2} />
        <path d={path(0.99)} fill="none" stroke={palette.clay} strokeWidth={2.2} />
        <Label x={X(50)} y={Y(lat(50, 0.5)) - 6} size={11} tone="sage" bold>p50</Label>
        <Label x={X(40)} y={Y(lat(40, 0.99)) - 8} size={11} tone="clay" bold>p99</Label>
        <motion.line x1={L} x2={W - R} initial={false} animate={{ y1: Y(slo), y2: Y(slo) }} stroke={palette.ochre} strokeDasharray="5 4" strokeWidth={1.5} />
        <Label x={W - R - 4} y={Y(slo) - 6} anchor="end" size={11} tone="ochre" bold>p99 target</Label>
        <motion.line y1={T} y2={H - B} initial={false} animate={{ x1: X(best), x2: X(best) }} stroke={palette.ochre} strokeWidth={1.5} />
        <motion.circle initial={false} animate={{ cx: X(load), cy: Y(p99) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Offered load" value={load} min={1} max={99} onChange={setLoad} format={(v) => `${v} req/s`} />
        <Slider label="p99 latency target" value={slo} min={100} max={500} step={10} onChange={setSlo} format={(v) => `${v} ms`} />
      </div>
      <p className="mt-3 text-center text-sm text-soft">
        At {load} req/s: p99 ≈ <span className="font-mono text-ink">{Math.round(p99)} ms</span> ({p99 <= slo ? "meets" : "misses"} target).
        Highest load meeting the target: <span className="font-mono text-ink">{best.toFixed(0)} req/s</span> ({best.toFixed(0)}% of capacity).
      </p>
    </div>
  );
}


/* ----------------------------------------------------------------------------
 * Latency distribution: mean vs p50 vs p99.
 * ------------------------------------------------------------------------- */
/** Deterministic pseudo-random numbers so server and client render the same thing. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
function samples(tail: number) {
  const r = rng(7);
  const out: number[] = [];
  for (let i = 0; i < 2000; i++) {
    // Box–Muller normal → lognormal body; occasional slow outliers scaled by `tail`.
    const u = Math.max(r(), 1e-9), v = r();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    let x = 100 * Math.exp(0.18 * z);
    if (r() < 0.03 * tail) x += 150 + r() * 350 * tail;
    out.push(x);
  }
  return out.sort((a, b) => a - b);
}
function Distribution() {
  const [tail, setTail] = useState(1);
  const xs = samples(tail);
  const pct = (q: number) => xs[Math.min(xs.length - 1, Math.floor(q * xs.length))];
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const bins = 40, maxX = 700, bw = maxX / bins;
  const counts = Array(bins).fill(0);
  xs.forEach((x) => { counts[Math.min(bins - 1, Math.floor(x / bw))]++; });
  const maxC = Math.max(...counts);
  const W = 620, L = 30, H = 230, B = 40, X = (v: number) => L + (v / maxX) * (W - L - 10);
  const marks: [string, number, Tone][] = [["p50", pct(0.5), "sage"], ["mean", mean, "blue"], ["p99", pct(0.99), "clay"]];
  return (
    <div>
      <Svg w={W} h={H} label="Histogram of request latencies with median, mean and 99th percentile marked">
        {counts.map((c, i) => {
          const h = c === 0 ? 0 : Math.max(3, Math.sqrt(c / maxC) * (H - B - 40));
          return <motion.rect key={i} x={X(i * bw) + 1} width={Math.max(1, X(bw) - X(0) - 2)} rx={2} initial={false} animate={{ y: H - B - h, height: h }}
            fill={i * bw >= pct(0.99) ? palette.clay : palette.muted} fillOpacity={0.45} />;
        })}
        <line x1={L} x2={W - 10} y1={H - B} y2={H - B} stroke={palette.line} />
        {[0, 100, 200, 300, 400, 500, 600, 700].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v}</Label>)}
        <Label x={W / 2} y={H - 6} size={11}>latency of one request (ms) · bar height ∝ √count so rare slow requests stay visible</Label>
        {marks.map(([k, v, t], i) => (
          <motion.g key={k} initial={false} animate={{ x: X(v) }}>
            <line x1={0} x2={0} y1={20 + i * 14} y2={H - B} stroke={palette[t]} strokeWidth={2} strokeDasharray={k === "mean" ? "4 3" : undefined} />
            <text x={4} y={30 + i * 14} fontSize={11} fontWeight={700} fill={palette[t]}>{`${k} ${v.toFixed(0)} ms`}</text>
          </motion.g>
        ))}
      </Svg>
      <Slider label="Slow outliers" value={tail} min={0} max={3} step={0.25} onChange={setTail} format={(v) => (v === 0 ? "none" : `${v}×`)} />
      <Stats items={[["Median (p50)", `${pct(0.5).toFixed(0)} ms`], ["Mean", `${mean.toFixed(0)} ms`], ["p99", `${pct(0.99).toFixed(0)} ms`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * MLPerf scenarios: four traffic patterns on a timeline.
 * ------------------------------------------------------------------------- */
type Scn = "single" | "multi" | "server" | "offline";
function Scenarios() {
  const [sc, setSc] = useState<Scn>("server");
  const W = 620, L = 20, T = 600;
  const X = (t: number) => L + (t / T) * (W - L - 20);
  const r = rng(3);
  let queries: { t: number; n: number }[] = [];
  if (sc === "single") { let t = 0; while (t < T) { queries.push({ t, n: 1 }); t += 70 + r() * 30; } }
  if (sc === "multi") { for (let t = 0; t < T; t += 100) queries.push({ t, n: 4 }); }
  if (sc === "server") { let t = 0; while (t < T) { queries.push({ t, n: 1 }); t += -Math.log(Math.max(r(), 1e-6)) * 30; } }
  if (sc === "offline") queries = [{ t: 0, n: 24 }];
  const desc: Record<Scn, [string, string]> = {
    single: ["One query at a time: the next is sent only when the previous answer returns.", "Reported: latency (90th percentile). Like a phone assistant used by one person."],
    multi: ["A fixed group of queries (here 4) arrives at regular ticks, and all must finish before the next tick.", "Reported: how many streams fit. Like a car processing several cameras every frame."],
    server: ["Queries arrive at random times, sometimes in clumps (a Poisson process), like real users.", "Reported: highest arrival rate that still meets the latency limit."],
    offline: ["Everything is handed over at once; order and timing don't matter.", "Reported: raw throughput. Like processing a night's worth of photos."],
  };
  return (
    <div>
      <Choice value={sc} onChange={setSc} options={[{ value: "single", label: "Single-stream" }, { value: "multi", label: "Multi-stream" }, { value: "server", label: "Server" }, { value: "offline", label: "Offline" }]} />
      <Svg w={W} h={150} label="Arrival pattern of queries for the selected MLPerf scenario">
        <line x1={L} x2={W - 20} y1={110} y2={110} stroke={palette.line} />
        <Label x={L} y={134} anchor="start" size={11}>time →</Label>
        {queries.map((q, i) => (
          <motion.g key={sc + i} initial={{ opacity: 0, y: -30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}>
            {Array.from({ length: q.n }).map((_, k) => (
              <rect key={k} x={X(q.t) + (sc === "offline" ? (k % 12) * 18 : 0)} y={96 - (sc === "offline" ? Math.floor(k / 12) * 16 : k * 14)} width={sc === "offline" ? 14 : 10} height={11} rx={3}
                fill={palette.clay} fillOpacity={0.6} stroke={palette.clay} />
            ))}
          </motion.g>
        ))}
      </Svg>
      <div className="mt-2 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <div>{desc[sc][0]}</div><div className="mt-1 font-medium text-ink">{desc[sc][1]}</div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter left you with two or three candidate engines and one piece of advice: measure them yourself. This chapter shows how. Measuring inference honestly is harder than it looks:
        a careless test client hides the queue, averages hide the slow requests, clocks lie, and one headline number can describe a workload nobody runs.
      </p>
      <p>
        By the end you will be able to run a load test that you can trust, read off the one number that matters for your service, and read other people&apos;s benchmarks, including the industry one, MLPerf, with the right amount of suspicion.
      </p>

      <h2>Write down the question first</h2>
      <p>
        &ldquo;Which engine is faster?&rdquo; has no answer. &ldquo;How many requests per second can this engine serve on one H100, with our prompts, while 99% of users wait less than 500 ms for the first token?&rdquo; does.
        Before you run anything, fix four things and keep them the same for every candidate:
      </p>

      <Figure title="Build a question that has an answer" caption="Pick one option in each row and read the question."><QuestionBuilder /></Figure>
      <ul>
        <li><strong>The traffic.</strong> Prompt and answer lengths, and how much of each prompt is shared. The best source is a sample of your own logs.</li>
        <li><strong>The settings.</strong> Same model, same number format, same GPUs.</li>
        <li><strong>The latency limits.</strong> Your SLO from <em>Scheduling, queues and SLOs</em>: one limit for time to first token (TTFT) and one for time per output token (TPOT).</li>
        <li><strong>What the clock includes.</strong> Measure from the client, so that queueing, tokenizing and the network all count. That is what the user feels.</li>
      </ul>

      <h2>Send traffic the way real users do</h2>
      <p>
        vLLM and SGLang both ship a load generator, and NVIDIA&apos;s AIPerf (formerly GenAI-Perf) works with any server that speaks the OpenAI API. Here is one run:
      </p>
      <Code title="a load test with random 1,024-token prompts at 8 requests per second">{`vllm bench serve \\
  --model meta-llama/Llama-3.1-8B-Instruct \\
  --dataset-name random --random-input-len 1024 --random-output-len 256 \\
  --request-rate 8 --num-prompts 500
# reports TTFT, time per output token (TPOT), inter-token latency and throughput,
# with mean, median and p99 for each`}</Code>
      <p>
        The important flag is <code>--request-rate</code>. Real users do not wait for each other: they arrive when they like, whether or not the server is keeping up. A test that sends requests at a fixed rate, no matter what, is called{" "}
        <strong>open-loop</strong>. The other kind, <strong>closed-loop</strong>, keeps a fixed number of clients, say 10, and each one sends its next request only after its last answer is complete.
      </p>
      <p>
        See what that does when the server slows down. If each answer takes 2 s, 10 closed-loop clients send 5 requests per second. If the server gets into trouble and answers take 10 s, the same clients send only 1 per second.
        The test eases off exactly when it should push, so the queue never grows and the result looks fine. Use open-loop tests to learn what your users will feel.
      </p>
      <p>
        Random prompts share no prefixes at all, so they are a worst case for prefix caching. Use them to check your set-up, then repeat the test with your real prompt mix.
      </p>

      <h2>Look at the tail, not the average</h2>
      <p>
        A run gives you hundreds of slightly different times. Remember the two numbers to read: the <strong>p50</strong> is the typical request, the <strong>p99</strong> is the time that 99 of every 100 requests beat.
        The mean sits somewhere in between, pulled around by a few slow requests, and describes nobody.
      </p>
      <Figure title="A few slow requests move only the tail" caption="2,000 simulated request latencies. Add slow outliers and watch p99 run away while the median barely moves.">
        <Distribution />
      </Figure>
      <Picture>
        <p>
          Picture a crowd crossing a finish line. p50 is when half have crossed; p99 is when all but the last one in a hundred have. A service
          that one person uses a hundred times a day will hit its p99 every single day.
        </p>
      </Picture>

      <p>
        The tail also tells you how long to run. With 500 requests, only five are slower than the p99, so one unlucky moment changes the result. Run a few thousand, or repeat the test several times and see how much the p99 moves.
        If two engines differ by less than that, you have not found a difference.
      </p>

      <h2>Sweep the load and find the knee</h2>
      <p>
        One request rate gives one point. Run the same test at several rates and you get the curve you know from the scheduling chapter: flat at first, then a steep climb as the queue grows. Here are five runs on a toy server that can handle at most 100 requests per second:
      </p>
      <DataTable
        head={["Rate sent (requests/s)", "p99 latency", "Meets a 200 ms limit?"]}
        rows={[
          ["50", "92 ms", "yes"],
          ["70", "154 ms", "yes"],
          ["75", "184 ms", "yes"],
          ["80", "230 ms", "no"],
          ["90", "461 ms", "no"],
        ]}
      />
      <p>
        The server&apos;s real capacity, for you, is not 100. It is about 75, the highest rate that still meets the limit. Do this for each candidate engine and compare those numbers. For a language model, a rate only passes if TTFT and TPOT <em>both</em> meet their limits.
      </p>
      <Figure title="Full load breaks the promise" caption="Toy single-server queue (random arrivals and service times). Raise the load toward capacity, then tighten the target and watch usable throughput shrink.">
        <LoadLatency />
      </Figure>
      <Callout>
        Always quote throughput <em>at a stated latency limit</em>. Without the limit, &ldquo;throughput&rdquo; only means &ldquo;the system with its queue allowed to grow forever&rdquo;.
      </Callout>

      <h2>Start the stopwatch at the right moment</h2>
      <p>
        A load test times the whole server. Sometimes you want to time one small piece instead, such as a single forward pass or a kernel, to see why one engine is slower. Then a new trap appears.
      </p>
      <Analogy>
        <p>
          Timing a sprinter, you start the watch at the gun and stop it when they cross the line. If you stopped it the moment you finished
          shouting "go", you would record a world record every time, and it would mean nothing.
        </p>
      </Analogy>
      <p>
        GPU timing invites exactly that mistake. When a program launches a kernel, the CPU drops the
        request in a queue and carries on immediately. The work happens later. A timer read right after the request measures only the shout, not the race.
      </p>
      <Figure title="A GPU timer must wait for the GPU" caption="Step through. The green line is where the timer stops.">
        <TimingDemo />
      </Figure>
      <ul>
        <li><strong>Synchronise</strong> (wait for the GPU to finish) before reading the clock, or use timing events recorded on the GPU itself.</li>
        <li><strong>Warm up</strong> first. Early runs pay one-off costs: compiling kernels, allocating memory, filling caches, clocks ramping up.</li>
        <li><strong>Repeat</strong> many times and report a distribution, not one number.</li>
        <li><strong>Fix the conditions</strong>: input lengths, batch size, precision, clocks and temperature (chips slow down when hot), and say whether times include tokenization and network.</li>
        <li><strong>Sanity-check against the roofline</strong>: a result above the roof means the measurement is wrong; far below it means there is something to fix.</li>
      </ul>

      <h2>MLPerf: a shared rulebook</h2>
      <p>
        If every company measured its own way, no two numbers could be compared. <strong>MLPerf Inference</strong>, run by the MLCommons consortium,
        fixes the rules: the same models, the same datasets, a minimum accuracy, and precise traffic patterns. Results are reviewed by other submitters before publication.
      </p>
      <p>The traffic patterns, called <strong>scenarios</strong>, mirror how systems are used in real life:</p>
      <Figure title="Four ways for questions to arrive" caption="Pick a scenario to see how queries arrive. Each square is one query.">
        <Scenarios />
      </Figure>
      <DataTable
        head={["Scenario", "Traffic pattern", "What is reported"]}
        rows={[
          ["Single-stream", "One query at a time, next after the previous finishes", "Latency (a high percentile)"],
          ["Multi-stream", "A fixed group of queries at regular intervals", "Latency of each group (a high percentile)"],
          ["Server", "Random (Poisson) arrivals, like real traffic", "Highest query rate meeting the latency limit"],
          ["Offline", "All inputs available up front", "Raw throughput"],
        ]}
      />
      <p>Three more rules keep results honest:</p>
      <ul>
        <li><strong>Accuracy is part of the test.</strong> A result only counts if its outputs stay within a set fraction (for example 99%) of the reference model&apos;s quality, so "faster" cannot quietly mean "worse".</li>
        <li><strong>Divisions.</strong> The <em>closed</em> division requires the same model and rules for everyone (directly comparable). The <em>open</em> division allows changing the model (interesting, but less comparable).</li>
        <li><strong>LLM tasks</strong> in recent rounds set limits on both TTFT and TPOT in the server scenario, with stricter "interactive" variants for chat-like use.</li>
      </ul>

      <h2>What a benchmark does not tell you</h2>
      <ul>
        <li><strong>Your workload is not theirs.</strong> Sequence lengths, batch sizes and model size decide where you sit on the roofline. A chip that wins offline throughput may lose at batch 1.</li>
        <li><strong>Systems, not chips.</strong> Results are for whole machines: accelerators, host CPUs, network and heavily tuned software. Dividing by the number of accelerators is not a per-chip rating.</li>
        <li><strong>Invisible tuning effort.</strong> Submitters spend months optimising for exactly these models, including quantizing as far as the accuracy rule allows.</li>
        <li><strong>Missing axes.</strong> Price, power and operational complexity are not in the headline number (power is a separate, optional measurement).</li>
        <li><strong>Averages hide tails.</strong> Insist on percentiles and on the load at which they were measured.</li>
      </ul>
      <Callout kind="warn">
        Treat a published benchmark as a starting guess, then measure your own model, input lengths and traffic with the discipline above. The closer your test is to production, the less the vendor chart matters.
      </Callout>

      <Quiz
        q="Your measured p50 is 100 ms, p99 is 900 ms. A user sends 50 requests during a session. Roughly how likely is it that at least one takes 900 ms or more?"
        choices={["About 1%", "About 10%", "About 40%", "About 99%"]}
        answer={2}
        explain="Each request has about a 1% chance; the chance none of 50 is slow is 0.99⁵⁰ ≈ 0.61, so about 39% of sessions see at least one."
      />
      <Quiz
        q="A timing loop launches a GPU kernel and reads the clock right after the launch call returns. The result is 8 microseconds. What was measured?"
        choices={["The kernel's run time", "Mostly the launch overhead; the kernel had barely started", "The time to copy results back", "The warm-up cost"]}
        answer={1}
        explain="Launches are asynchronous. Without synchronising, the timer stops before the GPU has done the work."
      />

      <Recap items={[
        <>Fix the traffic, the settings, the latency limits and what the clock includes before you compare anything.</>,
        <>Send requests at a fixed rate (open-loop). Clients that wait for each answer slow down with the server and hide the queue.</>,
        <>Read p99 as well as p50, and run enough requests for the p99 to settle.</>,
        <>Sweep the rate: the number that counts is the highest rate that still meets both the TTFT and the TPOT limit.</>,
        <>GPU work is asynchronous: when timing a kernel, synchronise before stopping the clock, warm up and repeat.</>,
        <>MLPerf fixes models, accuracy targets and four traffic scenarios so results can be compared, but always re-measure on your own workload.</>,
      ]} />
      <p>
        You now know how much traffic one server can take. A real service has several servers.
      </p>
      <p>Next: <em>Request routing and load balancing</em>, because once there are several copies of the engine, something must decide which one gets each request.</p>
    </>
  );
}
