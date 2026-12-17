"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, DataTable, Figure, Slider, Svg, Label, Tex, palette } from "@/components/kit";

function LoadCurve() {
  const [rho, setRho] = useState(0.7);
  const service = 2; // seconds per request (mean), illustrative
  const W = 600, H = 230, L = 56, R = 16, T = 14, Bm = 38;
  const mean = (r: number) => service / (1 - r);
  const ymax = 40;
  const X = (r: number) => L + ((r - 0.05) / 0.9) * (W - L - R);
  const Y = (v: number) => T + (1 - Math.min(v, ymax) / ymax) * (H - T - Bm);
  const grid = Array.from({ length: 91 }, (_, i) => 0.05 + i * 0.01);
  const line = (k: number) => grid.map((r, i) => `${i ? "L" : "M"} ${X(r)} ${Y(k * mean(r))}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H} label="Mean and 99th percentile latency versus utilization, rising sharply near full load">
        {[0.2, 0.4, 0.6, 0.8].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - Bm + 16} size={11}>{(v * 100).toFixed(0)}%</Label></g>)}
        {[10, 20, 30, 40].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 6} y={Y(v) + 4} anchor="end" size={11}>{v}s</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Utilization (arrival rate / capacity)</Label>
        <path d={line(1)} fill="none" stroke={palette.blue} strokeWidth={2.5} />
        <path d={line(Math.log(100))} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={X(0.12)} y={Y(7)} anchor="start" size={11} tone="blue" bold>mean</Label>
        <Label x={X(0.12)} y={Y(15)} anchor="start" size={11} tone="clay" bold>p99</Label>
        <motion.line animate={{ x1: X(rho), x2: X(rho) }} y1={T} y2={H - Bm} stroke={palette.ink} strokeDasharray="4 4" />
        <motion.circle animate={{ cx: X(rho), cy: Y(mean(rho)) }} r={6} fill={palette.blue} />
        <motion.circle animate={{ cx: X(rho), cy: Y(Math.log(100) * mean(rho)) }} r={6} fill={palette.clay} />
      </Svg>
      <Slider label="Utilization" value={rho} min={0.05} max={0.95} step={0.01} onChange={setRho} format={(v) => `${(v * 100).toFixed(0)}%`} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Mean latency</div><div className="font-mono text-sm">{mean(rho).toFixed(1)} s</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">p99 latency</div><div className="font-mono text-sm">{(Math.log(100) * mean(rho)).toFixed(1)} s</div></div>
      </div>
    </div>
  );
}

const chunks = [256, 512, 1024, 2048, 4096];
function Chunked() {
  const [ci, setCi] = useState(1);
  const prompt = 4096, chunk = chunks[ci];
  const base = 10, perTok = 0.1; // ms: illustrative iteration cost model
  const n = Math.ceil(prompt / chunk);
  const iter = base + perTok * chunk;
  const total = n * iter;
  const W = 600, scale = 560 / 580;
  return (
    <div>
      <Slider label="Prefill chunk size" value={ci} min={0} max={4} onChange={setCi} format={() => `${chunk} tok`} />
      <Svg w={W} h={130} label="Timeline of iterations: a long prompt split into chunks, with decode tokens of other users between them">
        <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>New 4096-token prompt, prefilled in {n} iteration{n > 1 ? "s" : ""}</Label>
        {Array.from({ length: n }).map((_, i) => (
          <motion.rect key={`${i}-${chunk}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} x={20 + i * iter * scale} y={34} width={Math.max(2, iter * scale - 2)} height={26} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
        ))}
        <Label x={20} y={84} anchor="start" size={12} tone="ink" bold>Other users' decode tokens (one per iteration)</Label>
        {Array.from({ length: n }).map((_, i) => (
          <g key={i}><circle cx={20 + (i + 1) * iter * scale - 4} cy={104} r={5} fill={palette.sage} /></g>
        ))}
        <Label x={580} y={124} anchor="end" size={11}>{total.toFixed(0)} ms until the prompt's first token</Label>
      </Svg>
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Worst gap between others' tokens</div><div className="font-mono text-sm">{iter.toFixed(0)} ms</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">New request's prefill time</div><div className="font-mono text-sm">{total.toFixed(0)} ms</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A serving system is judged against latency targets, not just throughput. The scheduler is the component that decides who runs, who waits, and whose tokens are delayed.
      </p>

      <h2>The metrics</h2>
      <DataTable
        head={["Metric", "Meaning", "Who feels it"]}
        rows={[
          ["TTFT (time to first token)", "Request arrival → first output token. Includes queueing and prefill.", "Interactive chat: responsiveness"],
          ["TPOT / ITL (time per output token, inter-token latency)", "Average or per-gap delay between later tokens.", "Streaming readers: smoothness"],
          ["End-to-end latency", "TTFT + (tokens − 1) × TPOT.", "Batch and API callers"],
          ["Goodput", "Requests per second that meet the SLO.", "Operators: useful capacity"],
        ]}
      />
      <p>
        An <strong>SLO</strong> (service-level objective) is a target on a percentile, such as “p99 TTFT under 1 s and p99 TPOT under 50 ms”. Tail percentiles matter because a user's session hits many requests, and the slow ones are what they remember.
      </p>

      <h2>Why tails explode near full load</h2>
      <p>
        Queues behave nonlinearly. In the simplest single-queue model, mean wait grows like <Tex>{"\\frac{1}{1-\\rho}"}</Tex> for utilization <Tex>{"\\rho"}</Tex>, and the 99th percentile is about 4.6× the mean.
        Running at 95% utilization to save money can multiply latency tenfold.
      </p>
      <Figure caption="M/M/1 queue with a 2 s mean service time, a deliberately simplified model. Real LLM traffic is burstier, which is worse.">
        <LoadCurve />
      </Figure>

      <h2>Scheduling choices</h2>
      <ul>
        <li><strong>FCFS</strong> (first come, first served) is simple and fair but suffers <em>head-of-line blocking</em>: a huge request delays everything behind it.</li>
        <li><strong>Priorities</strong> let interactive traffic jump ahead of batch jobs; low-priority requests may be preempted (their KV swapped out or dropped and recomputed).</li>
        <li><strong>Shortest-job-first variants</strong> reduce average latency but need output-length predictions and risk starving long requests.</li>
        <li><strong>Admission control</strong> rejects or queues requests when the KV cache is nearly full, rather than thrashing.</li>
      </ul>

      <h2>Prefill versus decode: chunking</h2>
      <p>
        A single iteration that includes a long prompt is long, so every other user's next token waits for it: ITL spikes. <strong>Chunked prefill</strong> splits the prompt across several iterations, each mixing a chunk with everyone's decode tokens.
      </p>
      <Figure caption="Illustrative cost: 10 ms fixed + 0.1 ms per prefill token per iteration. Smaller chunks protect other users' ITL but stretch the new request's TTFT.">
        <Chunked />
      </Figure>
      <Callout>
        Every scheduling knob trades one SLO against another: chunk size trades ITL against TTFT, batch limits trade latency against throughput, and priorities trade fairness against responsiveness. Choose which percentile you protect and tune toward it.
      </Callout>
      <p>The next lesson looks at the resource that actually limits how many requests can run together: KV cache memory.</p>
    </>
  );
}
