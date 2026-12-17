"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, DataTable, palette } from "@/components/kit";

function Timeline() {
  const [queue, setQueue] = useState(80);
  const [prefill, setPrefill] = useState(200);
  const [tpot, setTpot] = useState(30);
  const [n, setN] = useState(120);

  const ttft = queue + prefill;
  const e2e = ttft + (n - 1) * tpot;
  const W = 640, L = 20;
  const scale = (W - L - 10) / Math.max(e2e, 1000);
  const x = (t: number) => L + t * scale;
  const ticks = Math.min(40, n - 1);
  return (
    <div>
      <Svg w={680} h={170} label="Timeline of one request: queueing, prefill, then decoded tokens">
        <motion.rect animate={{ x: x(0), width: queue * scale }} y={50} height={34} rx={6} fill={palette.line} fillOpacity={0.6} />
        <motion.rect animate={{ x: x(queue), width: prefill * scale }} y={50} height={34} rx={6} fill={palette.clay} fillOpacity={0.6} />
        <motion.rect animate={{ x: x(ttft), width: (e2e - ttft) * scale }} y={50} height={34} rx={6} fill={palette.blue} fillOpacity={0.3} />
        {Array.from({ length: ticks }).map((_, i) => {
          const t = ttft + ((i + 1) * (n - 1)) / ticks * tpot;
          return <motion.line key={i} animate={{ x1: x(t), x2: x(t) }} y1={50} y2={84} stroke={palette.blue} strokeWidth={1} />;
        })}
        <Label x={L} y={40} anchor="start" size={12}>queue</Label>
        <motion.g animate={{ x: x(queue) }}><Label x={0} y={40} anchor="start" size={12}>prefill</Label></motion.g>
        <motion.g animate={{ x: x(ttft) + 6 }}><Label x={0} y={40} anchor="start" size={12}>decode (ticks = tokens)</Label></motion.g>
        <motion.line animate={{ x1: x(ttft), x2: x(ttft) }} y1={90} y2={125} stroke={palette.clay} strokeWidth={2} />
        <motion.g animate={{ x: x(ttft) }}><Label x={4} y={140} anchor="start" size={12} tone="clay" bold>TTFT</Label></motion.g>
        <motion.line animate={{ x1: x(e2e), x2: x(e2e) }} y1={90} y2={125} stroke={palette.ink} strokeWidth={2} />
        <motion.g animate={{ x: x(e2e) }}><Label x={-4} y={140} anchor="end" size={12} tone="ink" bold>end-to-end</Label></motion.g>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Queue wait" value={queue} min={0} max={2000} step={10} onChange={setQueue} format={(v) => `${v} ms`} />
        <Slider label="Prefill time" value={prefill} min={20} max={2000} step={10} onChange={setPrefill} format={(v) => `${v} ms`} />
        <Slider label="Time per token" value={tpot} min={5} max={150} onChange={setTpot} format={(v) => `${v} ms`} />
        <Slider label="Output tokens" value={n} min={5} max={1000} step={5} onChange={setN} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["TTFT", `${ttft} ms`], ["TPOT", `${tpot} ms (${(1000 / tpot).toFixed(0)} tok/s)`], ["End-to-end", `${(e2e / 1000).toFixed(2)} s`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        An LLM service can be “up” and still feel broken. Observability means measuring the things users actually feel, and
        the internal queues that explain them.
      </p>

      <h2>What a request costs, in time</h2>
      <ul>
        <li><strong>TTFT</strong> (time to first token): queueing plus prefill. How long the user stares at nothing.</li>
        <li><strong>TPOT</strong> (time per output token), also called inter-token latency: how smoothly text streams.</li>
        <li><strong>End-to-end latency</strong> ≈ TTFT + (output tokens − 1) × TPOT.</li>
      </ul>
      <Figure caption="Drag the sliders to see which component dominates. Long outputs are dominated by TPOT; short ones by TTFT.">
        <Timeline />
      </Figure>

      <Callout>
        Report percentiles (p50, p95, p99), never just averages. Queueing makes tails far worse than the mean, and users remember the slow ones.
      </Callout>

      <h2>What to watch, and what it tells you</h2>
      <DataTable
        head={["Signal", "Healthy look", "If it goes wrong"]}
        rows={[
          ["Queue depth / wait time", "Near zero", "Under-provisioned, or a stuck replica: scale out"],
          ["TTFT p95", "Flat with load", "Long prompts or prefill contention: chunked prefill, disaggregation, prefix caching"],
          ["TPOT p95", "Steady", "Batch too large, KV pressure, or noisy neighbour on the GPU"],
          ["KV-cache utilization", "Below ~90%", "Near 100% forces preemption or recompute; cap concurrency or add memory"],
          ["Prefix-cache hit rate", "High for shared prompts", "Low means routing or prompt templates break reuse"],
          ["GPU util, memory-bandwidth, power", "Bandwidth busy during decode", "Low util with a queue means CPU or scheduling overhead"],
          ["Error and timeout rates", "~0", "OOMs, cancelled streams, bad client retries"],
        ]}
      />

      <h2>Debugging pattern</h2>
      <p>
        Start from the symptom and split by phase. <em>Slow to start</em>: look at queue wait, then prefill and prompt length. <em>Slow
        while streaming</em>: look at batch size, KV-cache pressure and per-step GPU time. <em>Fine at low load, bad at high</em>: you are
        saturating something, so find which resource (memory, compute, or CPU scheduler) is at its limit. Log per-request prompt length,
        output length and timings so you can slice by them; engine metrics endpoints (such as Prometheus exports) give the rest.
      </p>
      <Callout kind="warn" title="Averages of rates lie">
        Tokens/s per GPU depends heavily on batch size and mix. Compare metrics at equal load and equal length distributions, or you will chase phantom regressions.
      </Callout>
    </>
  );
}
