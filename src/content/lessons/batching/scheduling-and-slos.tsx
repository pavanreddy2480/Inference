"use client";
import { useState } from "react";
import {
  Analogy, Arrow, Box, Callout, Code, DataTable, Figure, Label, Picture, Quiz, Recap, Slider, Stats, Svg, Tex, Term, palette, type Tone,
} from "@/components/kit";
import { DoorPolicy } from "@/components/figures/serving";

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

/* ----------------------------------------------------------------------------
 * Figures: one request's latency anatomy, the hockey stick, the scheduler's levers.
 * ------------------------------------------------------------------------- */
function Bracket({ x1, x2, y, text, tone = "ink", up = true }: { x1: number; x2: number; y: number; text: string; tone?: Tone; up?: boolean }) {
  const d = up ? 6 : -6;
  return (
    <g>
      <path d={`M${x1} ${y + d} V${y} H${x2} V${y + d}`} fill="none" stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={+((x1 + x2) / 2).toFixed(1)} y={up ? y - 6 : y + 16} size={12} tone={tone} bold>{text}</Label>
    </g>
  );
}

function LatencyAnatomy() {
  // 0–1 s drawn wide, then a break, then 1–9.4 s compressed.
  const A = 40, PA = 260, B = 330, PB = (620 - B) / 8.4;
  const t2x = (t: number) => +(t <= 1 ? A + t * PA : B + (t - 1) * PB).toFixed(1);
  const ticks: number[] = [];
  for (let t = 0.43; t < 1.0; t += 0.03) if (t < 0.7 || t > 0.82) ticks.push(t);
  const RY = 112, RH = 28;
  return (
    <Svg w={640} h={214} label="One request from 0 to 9.4 s: 250 ms queued, 150 ms prefill, then a token every 30 ms; TTFT 400 ms, TPOT 30 ms, end-to-end about 9.4 s, and one wider gap marked as an ITL spike">
      <Bracket x1={A} x2={620} y={22} text="end-to-end ≈ 9.4 s" />
      <Bracket x1={A} x2={t2x(0.4)} y={70} text="TTFT = 400 ms" tone="clay" />
      <rect x={t2x(0)} y={RY} width={+(t2x(0.25) - t2x(0) - 1).toFixed(1)} height={RH} rx={3} fill={palette.sunken} stroke={palette.muted} strokeDasharray="4 3" />
      {Array.from({ length: 8 }).map((_, k) => <line key={k} x1={A + 6 + k * 8} y1={RY + RH - 2} x2={A + 14 + k * 8} y2={RY + 2} stroke={palette.muted} strokeOpacity={0.6} />)}
      <rect x={t2x(0.25)} y={RY} width={+(t2x(0.4) - t2x(0.25) - 1).toFixed(1)} height={RH} rx={3} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
      <line x1={t2x(0.4)} y1={RY - 4} x2={t2x(0.4)} y2={RY + RH + 4} stroke={palette.clay} strokeWidth={3} />
      {ticks.map((t) => <line key={t.toFixed(2)} x1={t2x(t)} y1={RY + 4} x2={t2x(t)} y2={RY + RH - 4} stroke={palette.clay} strokeWidth={1.6} />)}
      <rect x={t2x(0.7)} y={RY} width={+(t2x(0.82) - t2x(0.7)).toFixed(1)} height={RH} rx={3} fill="none" stroke={palette.clay} strokeDasharray="3 2" />
      {/* break */}
      <path d={`M${t2x(1) + 4} ${RY - 4} l8 ${RH + 8} M${t2x(1) + 12} ${RY - 4} l8 ${RH + 8}`} stroke={palette.muted} strokeWidth={1.5} />
      {Array.from({ length: 48 }).map((_, k) => <line key={k} x1={B + 2 + k * 6} y1={RY + 4} x2={B + 2 + k * 6} y2={RY + RH - 4} stroke={palette.clay} strokeWidth={1.2} strokeOpacity={0.8} />)}
      <line x1={620} y1={RY - 4} x2={620} y2={RY + RH + 4} stroke={palette.ink} strokeWidth={2.5} />
      {/* TPOT inset */}
      <rect x={250} y={46} width={120} height={46} rx={6} fill={palette.card} stroke={palette.line} />
      <line x1={278} y1={56} x2={278} y2={84} stroke={palette.clay} strokeWidth={2} />
      <line x1={342} y1={56} x2={342} y2={84} stroke={palette.clay} strokeWidth={2} />
      <line x1={282} y1={70} x2={338} y2={70} stroke={palette.ink} markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      <Label x={310} y={64} size={11} tone="ink" bold>TPOT = 30 ms</Label>
      <line x1={278} y1={92} x2={t2x(0.46)} y2={RY + 2} stroke={palette.line} strokeDasharray="2 2" />
      <line x1={342} y1={92} x2={t2x(0.49)} y2={RY + 2} stroke={palette.line} strokeDasharray="2 2" />
      {/* labels under the row */}
      <Label x={t2x(0.125)} y={RY + RH + 18} size={11}>queued 250 ms</Label>
      <line x1={t2x(0.325)} y1={RY + RH + 2} x2={t2x(0.325)} y2={RY + RH + 26} stroke={palette.ochre} />
      <Label x={t2x(0.325)} y={RY + RH + 38} size={11} tone="ochre">prefill 150 ms</Label>
      <Label x={t2x(0.76)} y={RY + RH + 18} size={11} tone="clay">ITL spike (a prefill stall)</Label>
      <Label x={(B + 620) / 2} y={RY + RH + 18} size={11}>… 299 more tokens, one every 30 ms</Label>
      {[[0, "0"], [0.25, "0.25"], [0.4, "0.4"], [1, "1 s"], [9.4, "9.4 s"]].map(([t, s]) => (
        <Label key={s as string} x={t2x(t as number)} y={RY + RH + 62} size={11}>{s as string}</Label>
      ))}
      <line x1={A} y1={RY + RH + 48} x2={620} y2={RY + RH + 48} stroke={palette.line} />
    </Svg>
  );
}

function HockeyStick() {
  const X0 = 60, X1 = 610, Y0 = 240, Y1 = 24;
  const sx = (r: number) => +(X0 + r * (X1 - X0)).toFixed(1);
  const sy = (v: number) => +(Y0 - (Math.min(v, 60) / 60) * (Y0 - Y1)).toFixed(1);
  const curve = (k: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 196; i++) {
      const r = i / 200, v = k * 2 / (1 - r);
      pts.push(`${i ? "L" : "M"}${sx(r)} ${sy(v)}`);
      if (v >= 60) break;
    }
    return pts.join(" ");
  };
  const marks = [[0.5, 4], [0.9, 20], [0.95, 40]];
  return (
    <Svg w={640} h={290} label="Latency against utilization for an M/M/1 queue with a 2 s service time: the mean and p99 curves stay flat until about 70% and then shoot up; 80 to 100% is shaded as the danger zone">
      <rect x={sx(0.8)} y={Y1} width={+(sx(1) - sx(0.8)).toFixed(1)} height={Y0 - Y1} fill={palette.clay} fillOpacity={0.08} />
      <Label x={sx(0.9)} y={Y1 + 16} size={11} tone="clay" bold>danger zone</Label>
      {[0, 15, 30, 45, 60].map((v) => <g key={v}><line x1={X0} y1={sy(v)} x2={X1} y2={sy(v)} stroke={palette.line} strokeOpacity={0.4} /><Label x={X0 - 6} y={sy(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((r) => <Label key={r} x={sx(r)} y={Y0 + 16} size={11}>{`${r * 100}%`}</Label>)}
      <line x1={X0} y1={Y0} x2={X1} y2={Y0} stroke={palette.muted} />
      <line x1={X0} y1={Y0} x2={X0} y2={Y1} stroke={palette.muted} />
      <Label x={(X0 + X1) / 2} y={Y0 + 36} size={12} tone="ink">utilization (arrival rate ÷ capacity)</Label>
      <Label x={X0 - 6} y={Y1 - 10} anchor="start" size={12} tone="ink">latency (s)</Label>
      <path d={curve(4.6)} fill="none" stroke={palette.plum} strokeWidth={2} strokeDasharray="6 4" />
      <path d={curve(1)} fill="none" stroke={palette.clay} strokeWidth={2.4} />
      <Label x={sx(0.66)} y={sy(4.6 * 2 / 0.34) - 8} anchor="end" size={12} tone="plum" bold>p99 = 4.6 × mean</Label>
      <Label x={sx(0.62)} y={sy(2 / 0.38) + 20} size={12} tone="clay" bold>mean = 2 / (1 − ρ)</Label>
      <Label x={sx(0.75) + 2} y={Y1 + 16} anchor="end" size={11} tone="plum">p99 leaves the chart at ≈ 85%</Label>
      {marks.map(([r, v]) => (
        <g key={r}>
          <circle cx={sx(r)} cy={sy(v)} r={5} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} />
          <Label x={sx(r) - 8} y={sy(v) + 4} anchor="end" size={11} tone="ink" bold>{`${r * 100}% → ${v} s`}</Label>
        </g>
      ))}
    </Svg>
  );
}

function SchedulerLevers() {
  const cards = [["req 12", "prio 0 · t=0.4 s · 2,000 tok"], ["req 13", "prio 1 · t=0.5 s · 300 tok"], ["req 14", "prio 0 · t=0.7 s · 9,000 tok"]];
  const RX = 440, RW = 200;
  return (
    <Svg w={660} h={330} label="The scheduler's three levers: admission from the waiting queue into the running set, the split of each iteration's token budget between decode and prefill, and preemption when KV memory is full">
      <Box x={250} y={10} w={150} h={46} label="Scheduler" sub="decides every iteration" tone="plum" fill />
      <Label x={12} y={98} anchor="start" size={12} tone="ink" bold>waiting queue</Label>
      {cards.map(([n, t], k) => (
        <g key={n}>
          <rect x={12} y={108 + k * 46} width={176} height={38} rx={6} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} />
          <Label x={22} y={124 + k * 46} anchor="start" size={12} tone="ink" bold>{n}</Label>
          <Label x={22} y={139 + k * 46} anchor="start" size={11}>{t}</Label>
        </g>
      ))}
      <Arrow x1={192} y1={150} x2={RX - 6} y2={150} tone="ink" />
      <Label x={315} y={140} size={12} tone="ink" bold>① admission: who next?</Label>
      <Label x={315} y={170} size={11} tone="clay">moves TTFT (queue wait)</Label>

      <Label x={RX} y={36} anchor="start" size={12} tone="ink" bold>② budget split</Label>
      <Label x={RX + RW} y={36} anchor="end" size={11}>this iteration&apos;s tokens</Label>
      <rect x={RX} y={44} width={70} height={22} rx={3} fill={palette.blue} fillOpacity={0.45} stroke={palette.blue} />
      <rect x={RX + 72} y={44} width={RW - 72} height={22} rx={3} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} />
      <Label x={RX + 35} y={59} size={11} tone="ink">decode</Label>
      <Label x={RX + 136} y={59} size={11} tone="ink">prefill chunks</Label>
      <rect x={RX + 66} y={40} width={10} height={30} rx={3} fill={palette.card} stroke={palette.ink} strokeWidth={1.5} />
      <Label x={RX + RW / 2} y={86} size={11} tone="clay">moves ITL ↔ newcomers&apos; TTFT</Label>

      <rect x={RX} y={100} width={RW} height={100} rx={10} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={RX + 12} y={120} anchor="start" size={12} tone="ink" bold>running set</Label>
      {Array.from({ length: 8 }).map((_, k) => (
        <rect key={k} x={RX + 12 + (k % 4) * 46} y={132 + Math.floor(k / 4) * 30} width={40} height={22} rx={4} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />
      ))}

      <Label x={RX} y={226} anchor="start" size={12} tone="ink" bold>KV memory</Label>
      <Label x={RX + RW} y={226} anchor="end" size={11} tone="ink">97% full</Label>
      <rect x={RX} y={234} width={RW} height={20} rx={4} fill={palette.sunken} stroke={palette.line} />
      <rect x={RX} y={234} width={RW * 0.97} height={20} rx={4} fill={palette.blue} fillOpacity={0.45} stroke={palette.blue} />
      <path d={`M${RX + 12} 196 C ${RX - 60} 260, 200 270, 110 254`} fill="none" stroke={palette.clay} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <rect x={RX + 12} y={162} width={40} height={22} rx={4} fill="none" stroke={palette.ink} strokeWidth={2} strokeDasharray="3 2" />
      <Label x={12} y={250} anchor="start" size={12} tone="ink" bold>back to the queue</Label>
      <Label x={250} y={296} size={12} tone="ink" bold>③ preemption: who leaves?</Label>
      <Label x={250} y={314} size={11} tone="clay">moves tail latency (the victims&apos;)</Label>
    </Svg>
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
        stutters, and whose request is thrown out of memory. This chapter gives you the vocabulary operators use to judge those decisions (percentiles,
        SLOs, goodput), explains why latency explodes as a server fills up, and walks through the policies real engines use.
      </p>

      <h2>Two complaints, two metrics</h2>
      <p>
        Imagine two support tickets about the same chatbot. One says: &ldquo;I press Enter and nothing happens for ages.&rdquo; The other says: &ldquo;It starts
        fast, but then the text comes out in jerks.&rdquo; Both users are unhappy, about different things, and they map onto the two phases you know from
        <em> Prefill vs decode</em>. You met TTFT, TPOT and throughput in <em>Latency, throughput and cost</em>. Here they are again, with two more:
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
      <Figure title="Three numbers for one request" caption="Notice that TTFT is all queue and prefill, while the long tail of ticks sets end-to-end time. TPOT averages the gaps, so only ITL catches the one wide spike."><LatencyAnatomy /></Figure>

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
        A <Term tip="Service-level objective: an internal target on a latency percentile or availability, such as p99 TTFT below 1 s.">service-level objective</Term>{" "}
        (SLO) is a target on a percentile, for example &ldquo;p99 TTFT under 2 s and p99 TPOT under 200 ms&rdquo;. Those happen to be the limits of MLPerf
        Inference, the industry&apos;s shared speed test, in its server scenario for Llama 2 70B. Its stricter &ldquo;interactive&rdquo; version asks for 450 ms TTFT and 40 ms TPOT (25 tokens per second per user),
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
        In this model the total latency is exponentially distributed, so its p99 is <Tex>{"\\ln 100 \\approx 4.6"}</Tex> times the mean. Plug in{" "}
        <Tex>{"S = 2"}</Tex> s: at 50% load the mean total is 4 s; at 90% it is 20 s; at 95% it is 40 s, with a p99 near three minutes.
      </p>
      <Figure title="Waiting explodes near full load" caption="Drag the utilization. From 10% to 70% the wait barely moves; from 80% to 98% it explodes, and the p99 explodes 4.6 times faster than the mean. This is the simplest textbook model, used for its shape; real LLM traffic is burstier, which makes the tail worse.">
        <QueueLoad />
      </Figure>
      <Figure title="The slowest users feel it first" caption="Notice the knee near 70% and that the p99 curve leaves the chart long before the mean does."><HockeyStick /></Figure>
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
      <Figure title="Longer stays mean more people inside" caption="Change the arrival rate, how long requests run and their context length. The number of running requests, and with it the KV memory, scales with all three. Llama 3 8B in BF16 with about 56 GB of KV room per H100 (illustrative, as in Why batching works).">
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
      <Figure title="Each lever moves a different number" caption="Notice that each lever moves a different metric: admission sets the queue wait, the budget split trades ITL against TTFT, and preemption lands on the tail."><SchedulerLevers /></Figure>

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
        replica (one of several copies of the model, each on its own GPUs) in the first place is the job of <em>Request routing and load balancing</em>.
      </p>

      <Figure title="A short line serves more people in time" caption="Compare the two policies. Forty requests arrive, and ten can be answered in time."><DoorPolicy /></Figure>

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
        Run it at a few request rates and plot p99 TTFT and p99 TPOT against the rate. You will see the same sudden bend as in the queueing section in your own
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
      <p>Next: <em>Why the same prompt gives different answers</em>, because sharing a batch that changes at every step has one strange side effect.</p>
    </>
  );
}
