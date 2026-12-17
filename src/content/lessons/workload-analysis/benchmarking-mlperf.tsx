"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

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
  const path = (q: number) => Array.from({ length: 100 }, (_, i) => `${i ? "L" : "M"} ${X(i)} ${Y(lat(i, q))}`).join(" ");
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
        <Label x={X(60)} y={Y(lat(60, 0.5)) + 18} size={11} tone="sage" bold>p50</Label>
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

export default function Chapter() {
  return (
    <>
      <p>
        A prediction from the roofline is only useful if you can check it against a measurement you trust. Measuring inference honestly is harder than it looks:
        clocks lie, averages hide tails, and a single headline number can describe a workload nobody runs.
      </p>

      <h2>Measure the right thing</h2>
      <p>
        GPU work is queued asynchronously, so the obvious timing code often measures nothing. The animation below shows the two classic mistakes: stopping the clock too early and
        timing a cold start.
      </p>
      <Figure caption="Step through. The green line is where the timer stops.">
        <TimingDemo />
      </Figure>
      <ul>
        <li><strong>Synchronise</strong> before reading the clock, or use device-side timing events.</li>
        <li><strong>Warm up</strong>, then time many iterations; report the median and a tail percentile (p95/p99), with the spread.</li>
        <li><strong>Fix the conditions</strong>: clocks and thermals (sustained load can throttle), input shapes, batch size, precision, and which numbers include data transfer or tokenization.</li>
        <li><strong>Compare to the roofline</strong>: if you measure above the roof, the measurement is wrong; if far below, you have found an optimisation target.</li>
      </ul>

      <h2>Latency, throughput and the knee</h2>
      <p>
        Throughput (requests or tokens per second) and latency pull against each other. A system pushed to full utilisation has queues, and queues have long tails.
        The honest question is therefore: <em>what is the highest throughput at which latency still meets the target?</em>
      </p>
      <Figure caption="Toy single-server queue (Poisson arrivals, exponential service). Raise the load, then tighten the target and watch usable throughput shrink.">
        <LoadLatency />
      </Figure>
      <Callout>
        Peak throughput and useful throughput differ. Quote throughput <em>at a stated latency bound</em> (sometimes called goodput); otherwise the number is just the system with its queue allowed to grow.
      </Callout>
      <p>
        For LLM serving the latency target splits in two: <strong>time to first token</strong> (TTFT, dominated by prefill and queueing) and <strong>time per output token</strong> (TPOT, the decode pace the user feels while streaming).
        A fair report states both bounds alongside tokens per second, and the input and output length distribution used.
      </p>

      <h2>MLPerf: a shared yardstick</h2>
      <p>
        <strong>MLPerf</strong> (run by MLCommons) fixes the model, dataset, accuracy target and measurement rules so that vendors' results are comparable.
        The inference suite defines four scenarios that mirror how systems are used:
      </p>
      <DataTable
        head={["Scenario", "Traffic pattern", "What is reported"]}
        rows={[
          ["Single-stream", "One query at a time, next after the previous finishes", "Latency (a high percentile)"]
          ,["Multi-stream", "A fixed number of streams issuing queries at regular intervals", "Streams supported within latency bound"]
          ,["Server", "Random (Poisson) arrivals, like real traffic", "Max query rate meeting a latency bound"]
          ,["Offline", "All inputs available up front", "Raw throughput"],
        ]}
      />
      <p>
        Results land in a <strong>closed</strong> division (same model and accuracy target for everyone, strict rules) or an <strong>open</strong> division (changes to the model allowed, less directly comparable).
        Accuracy is part of the benchmark: a result only counts if outputs stay within a set fraction of the reference quality, which is what stops "faster" from meaning "worse".
        Newer rounds include LLM tasks with TTFT and TPOT limits.
      </p>

      <h2>What a benchmark does not tell you</h2>
      <ul>
        <li><strong>Your workload is not theirs.</strong> Sequence lengths, batch mix, and model size drive the bound (see the roofline). A chip that wins offline throughput may lose at batch 1.</li>
        <li><strong>System vs chip.</strong> Results are for whole systems (accelerators, host, interconnect, tuned software). Dividing by accelerator count is not a per-chip rating.</li>
        <li><strong>Tuning effort is invisible.</strong> Submitters hand-optimise for the benchmark models, including quantization within the accuracy target.</li>
        <li><strong>Missing axes.</strong> Cost, power and operational complexity are not in the headline number; power is an optional separate measurement.</li>
        <li><strong>Averages hide tails.</strong> Insist on percentiles, and on the load at which they were taken.</li>
      </ul>
      <Callout kind="warn">
        Treat a published benchmark as a prior, then measure your own model, shapes and traffic with the discipline above. The closer your test resembles production, the less the vendor chart matters.
      </Callout>
      <p>
        With counting, intensity and measurement in hand, the next lesson turns to the numbers themselves: how formats from FP32 down to INT4 change both bytes and arithmetic.
      </p>
    </>
  );
}
