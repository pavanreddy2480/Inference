"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Box, Label, Tex, DataTable, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";

const r1 = (v: number) => Math.round(v * 10) / 10;

/* ----------------------------------------------------------------------------
 * Serving model used by several figures: Llama-3-8B-style model, BF16, one H100.
 *  - weights: 16 GB, read once per decode step
 *  - KV cache: 32 layers × 8 KV heads × 128 dims × 2 (K and V) × 2 bytes = 128 KiB per token
 *  - memory bandwidth 3.35 TB/s, BF16 dense peak ~989 TFLOP/s (we assume 60% achievable)
 * Decode step time = max(memory time, compute time). Rough, but physically grounded.
 * ------------------------------------------------------------------------- */
const WEIGHT_B = 16e9, KV_PER_TOK = 131072, BW = 3.35e12, FLOPS = 989e12 * 0.6, HBM = 80e9;
const stepMs = (b: number, ctx: number) => {
  const mem = (WEIGHT_B + b * ctx * KV_PER_TOK) / BW;
  const comp = (b * 2 * 8e9) / FLOPS;
  return Math.max(mem, comp) * 1000 + 0.5; // +0.5 ms fixed overhead per step
};
const maxBatch = (ctx: number) => Math.floor((HBM * 0.9 - WEIGHT_B) / (ctx * KV_PER_TOK));

/* ----------------------------------------------------------------------------
 * 1. The kitchen: one trip to the pantry per step, shared by every dish.
 * ------------------------------------------------------------------------- */
function Kitchen() {
  const [dishes, setDishes] = useState(1);
  const [n, btn] = usePlay();
  const trip = 4, perDish = 0.25; // seconds, illustrative
  const round = trip + perDish * dishes;
  return (
    <div>
      <Svg w={660} h={220} label="A cook walks to the pantry and back once per round, then adds one ingredient to every dish on the counter">
        <Box x={20} y={60} w={140} h={90} label="Pantry" sub="all ingredients (= weights)" tone="ochre" fill />
        <Box x={440} y={40} w={200} h={130} tone="clay" />
        <Label x={540} y={30} size={12} bold tone="ink">Counter: dishes in progress</Label>
        {Array.from({ length: dishes }).map((_, i) => (
          <motion.circle key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} cx={470 + (i % 6) * 30} cy={70 + Math.floor(i / 6) * 32} r={11}
            fill={palette.sage} fillOpacity={0.5} stroke={palette.sage} />
        ))}
        <line x1={160} y1={180} x2={440} y2={180} stroke={palette.line} strokeDasharray="4 4" />
        <Label x={300} y={205} size={11}>the long walk (reading all the weights from memory)</Label>
        <motion.g key={n} initial={{ x: 0 }} animate={n ? { x: [0, -250, -250, 0, 0] } : { x: 0 }}
          transition={{ duration: 3, times: [0, 0.35, 0.5, 0.85, 1], ease: "easeInOut" }}>
          <circle cx={420} cy={164} r={16} fill={palette.plum} />
          <text x={420} y={168} textAnchor="middle" fontSize={10} fontWeight={700} fill="var(--card-strong)">cook</text>
        </motion.g>
      </Svg>
      <div className="mt-2 flex items-center gap-3">{btn}<span className="font-sans text-xs text-muted">One round: walk to the pantry, come back, add one step to every dish.</span></div>
      <div className="mt-3"><Slider label="Dishes on the counter" value={dishes} min={1} max={24} onChange={setDishes} /></div>
      <Stats items={[["One round takes", `${round.toFixed(2)} s`], ["Each diner waits per step", `${round.toFixed(2)} s`], ["Dish-steps per minute", (60 * dishes / round).toFixed(0)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The metrics, drawn on one request's timeline.
 * ------------------------------------------------------------------------- */
function MetricsTimeline() {
  const x0 = 30, tf = 200, step = 42, n = 10;
  const ticks = Array.from({ length: n }, (_, i) => tf + i * step);
  const end = ticks[n - 1];
  return (
    <Svg w={660} h={210} label="One request's timeline with TTFT, TPOT and end-to-end latency marked">
      <line x1={x0} y1={100} x2={end + 30} y2={100} stroke={palette.line} strokeWidth={2} />
      <circle cx={x0} cy={100} r={6} fill={palette.blue} />
      <Label x={x0} y={126} size={11}>send</Label>
      <rect x={x0 + 8} y={86} width={tf - x0 - 16} height={28} rx={5} fill={palette.ochre} fillOpacity={0.35} />
      <Label x={(x0 + tf) / 2} y={104} size={11}>queue + prefill</Label>
      {ticks.map((t, i) => (
        <g key={i}>
          <rect x={t - 7} y={88} width={14} height={24} rx={3} fill={palette.sage} fillOpacity={0.65} />
          {i < 4 && <text x={t} y={80} textAnchor="middle" fontSize={11} fill={palette.muted}>t{i + 1}</text>}
        </g>
      ))}
      {/* TTFT */}
      <path d={`M ${x0} 62 V 54 H ${tf} V 62`} fill="none" stroke={palette.clay} strokeWidth={1.5} />
      <Label x={(x0 + tf) / 2} y={46} size={12} tone="clay" bold>TTFT: time to first token</Label>
      {/* TPOT */}
      <path d={`M ${ticks[4]} 136 V 144 H ${ticks[5]} V 136`} fill="none" stroke={palette.sage} strokeWidth={1.5} />
      <Label x={(ticks[4] + ticks[5]) / 2} y={160} size={12} tone="sage" bold>TPOT</Label>
      <Label x={(ticks[4] + ticks[5]) / 2} y={175} size={11}>gap between tokens</Label>
      {/* E2E */}
      <path d={`M ${x0} 190 V 198 H ${end} V 190`} fill="none" stroke={palette.ink} strokeWidth={1.5} />
      <Label x={(x0 + end) / 2} y={194} size={12} tone="ink" bold>end-to-end latency</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The batching trade-off on real-ish numbers.
 * ------------------------------------------------------------------------- */
function Tradeoff() {
  const [batch, setBatch] = useState(16);
  const [ctx, setCtx] = useState(2048);
  const cap = maxBatch(ctx);
  const b = Math.min(batch, cap);
  const perUser = (x: number) => 1000 / stepMs(x, ctx);
  const system = (x: number) => (x * 1000) / stepMs(x, ctx);
  const W = 640, H = 290, L = 58, R = 56, T = 24, Bm = 46;
  const X = (x: number) => L + (Math.log2(x) / 9) * (W - L - R);
  const maxSys = system(512) * 1.05;
  const Ys = (v: number) => T + (1 - v / maxSys) * (H - T - Bm);
  const Yu = (v: number) => T + (1 - v / 220) * (H - T - Bm);
  const pts = Array.from({ length: 37 }, (_, i) => 2 ** (i / 4)).filter((x) => x <= 512);
  const path = (f: (x: number) => number) => pts.map((x, i) => `${i ? "L" : "M"} ${r1(X(x))} ${r1(f(x))}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H} label="As batch size grows, total throughput rises while each user's speed falls; past the memory limit the batch cannot grow">
        {[1, 4, 16, 64, 256].map((x) => <g key={x}><line x1={X(x)} x2={X(x)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(x)} y={H - Bm + 16} size={11}>{x}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Requests sharing each step (batch size)</Label>
        <text transform={`translate(16 ${(T + H - Bm) / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={palette.clay} fontWeight={600}>total tokens/s</text>
        <text transform={`translate(${W - 14} ${(T + H - Bm) / 2}) rotate(90)`} textAnchor="middle" fontSize={11} fill={palette.blue} fontWeight={600}>tokens/s per user</text>
        {cap < 512 && <rect x={r1(X(Math.max(1, cap)))} y={T} width={r1(W - R - X(Math.max(1, cap)))} height={H - T - Bm} fill={palette.muted} fillOpacity={0.12} />}
        {cap < 512 && <Label x={Math.min(W - R - 50, X(Math.max(1, cap)) + 50)} y={T + 16} size={11} tone="muted" bold>out of memory</Label>}
        <motion.path animate={{ d: path((x) => Ys(system(x))) }} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <motion.path animate={{ d: path((x) => Yu(perUser(x))) }} fill="none" stroke={palette.blue} strokeWidth={2.5} />
        <motion.line y1={T} y2={H - Bm} stroke={palette.ink} strokeDasharray="4 4" animate={{ x1: r1(X(b)), x2: r1(X(b)) }} />
        <motion.circle r={6} fill={palette.clay} animate={{ cx: r1(X(b)), cy: r1(Ys(system(b))) }} />
        <motion.circle r={6} fill={palette.blue} animate={{ cx: r1(X(b)), cy: r1(Yu(perUser(b))) }} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={Math.log2(batch)} min={0} max={9} step={0.25} onChange={(v) => setBatch(Math.round(2 ** v))} format={() => (batch > cap ? `${batch} → ${cap}` : String(batch))} />
        <Slider label="Context per request" value={Math.log2(ctx)} min={8} max={15} step={0.5} onChange={(v) => setCtx(Math.round(2 ** v))} format={() => `${ctx} tok`} />
      </div>
      <Stats items={[["Step time (TPOT)", `${stepMs(b, ctx).toFixed(1)} ms`], ["Per user", `${perUser(b).toFixed(0)} tok/s`], ["Total", `${fmt(system(b))} tok/s`], ["Max batch that fits", String(cap)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Averages hide the tail: a latency histogram.
 * ------------------------------------------------------------------------- */
function seeded(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function Percentiles() {
  const [tail, setTail] = useState<"calm" | "spiky">("calm");
  const data = useMemo(() => {
    const rnd = seeded(42), out: number[] = [];
    for (let i = 0; i < 1000; i++) {
      const g = (rnd() + rnd() + rnd() + rnd() - 2) * 0.35; // ~normal
      let v = 0.9 * Math.exp(g);
      if (tail === "spiky" && rnd() < 0.04) v += 2 + rnd() * 3; // a few requests stuck behind huge prompts
      out.push(Math.round(v * 100) / 100);
    }
    return out.sort((a, b) => a - b);
  }, [tail]);
  const p = (q: number) => data[Math.min(data.length - 1, Math.floor(q * data.length))];
  const mean = data.reduce((a, c) => a + c, 0) / data.length;
  const W = 640, H = 220, L = 30, B = 170, maxX = 6;
  const bins = 60, counts = Array(bins).fill(0);
  data.forEach((v) => counts[Math.min(bins - 1, Math.floor((v / maxX) * bins))]++);
  const maxC = Math.max(...counts);
  const X = (v: number) => L + (v / maxX) * (W - L - 20);
  const marks: [string, number, keyof typeof palette][] = [["p50", p(0.5), "sage"], ["mean", mean, "ochre"], ["p99", p(0.99), "clay"]];
  return (
    <div>
      <Choice value={tail} onChange={setTail} options={[{ value: "calm", label: "Calm traffic" }, { value: "spiky", label: "A few huge prompts mixed in" }]} />
      <Svg w={W} h={H} label="Histogram of 1000 request latencies with p50, mean and p99 marked">
        {counts.map((c, i) => (
          <motion.rect key={i} x={r1(L + (i * (W - L - 20)) / bins)} width={r1((W - L - 20) / bins - 1)} animate={{ y: r1(B - (c / maxC) * 130), height: r1((c / maxC) * 130) }}
            fill={palette.blue} fillOpacity={0.5} rx={1} />
        ))}
        <line x1={L} y1={B} x2={W - 20} y2={B} stroke={palette.line} />
        {[0, 1, 2, 3, 4, 5, 6].map((v) => <Label key={v} x={X(v)} y={B + 16} size={11}>{v}s</Label>)}
        {marks.map(([k, v, tone], i) => (
          <g key={k}>
            <motion.line y1={24} y2={B} stroke={palette[tone]} strokeWidth={2} strokeDasharray="4 3" animate={{ x1: r1(X(v)), x2: r1(X(v)) }} />
            <motion.text animate={{ x: r1(X(v)) }} y={18} textAnchor="middle" fontSize={11} fontWeight={700} fill={palette[tone]} opacity={i === 1 ? 0 : 1}>{k}</motion.text>
          </g>
        ))}
        <Label x={W / 2} y={B + 40} size={11}>time to first token for 1,000 requests</Label>
      </Svg>
      <div className="mt-1 grid grid-cols-3 gap-3 text-center font-sans">
        {marks.map(([k, v, tone]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs font-semibold" style={{ color: palette[tone] }}>{k === "mean" ? "average" : k}</div><div className="font-mono text-sm text-ink">{v.toFixed(2)} s</div></div>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Cost per million tokens.
 * ------------------------------------------------------------------------- */
function CostCalc() {
  const [price, setPrice] = useState(3);
  const [batch, setBatch] = useState(32);
  const [util, setUtil] = useState(60);
  const ctx = 2048, b = Math.min(batch, maxBatch(ctx));
  const tps = ((b * 1000) / stepMs(b, ctx)) * (util / 100);
  const perM = (price / (tps * 3600)) * 1e6;
  const atB = (x: number) => (price / (((x * 1000) / stepMs(x, ctx)) * (util / 100) * 3600)) * 1e6;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="GPU rental price" value={price} min={1} max={10} step={0.25} onChange={setPrice} format={(v) => `$${v.toFixed(2)}/hr`} />
        <Slider label="Batch size" value={batch} min={1} max={128} onChange={setBatch} />
        <Slider label="Time the GPU is busy" value={util} min={10} max={100} step={5} onChange={setUtil} format={(v) => `${v}%`} />
      </div>
      <Stats items={[["Tokens per hour", fmt(tps * 3600)], ["Cost per million tokens", `$${perM.toFixed(perM < 1 ? 3 : 2)}`], ["Per user speed", `${(1000 / stepMs(b, ctx)).toFixed(0)} tok/s`]]} />
      <div className="mt-5">
        <Bars log format={(v) => `$${v.toFixed(v < 1 ? 3 : 2)}`} items={[1, 8, 32, 128].map((x) => ({ label: `batch ${x}`, value: atB(x), tone: x === 1 ? "clay" as const : "sage" as const }))} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Choosing an operating point under an SLO.
 * ------------------------------------------------------------------------- */
function SloPicker() {
  const [slo, setSlo] = useState(40); // minimum tokens/s per user
  const ctx = 2048, cap = maxBatch(ctx);
  const opts = Array.from({ length: 33 }, (_, i) => Math.round(2 ** (i / 4))).filter((x, i, a) => x <= cap && a.indexOf(x) === i);
  const pts = opts.map((x) => ({ b: x, u: 1000 / stepMs(x, ctx), s: (x * 1000) / stepMs(x, ctx) }));
  const ok = pts.filter((q) => q.u >= slo);
  const best = ok.length ? ok.reduce((a, c) => (c.s > a.s ? c : a)) : null;
  const W = 640, H = 260, L = 60, B = 210, T = 20;
  const maxU = 210, maxS = Math.max(...pts.map((q) => q.s)) * 1.1;
  const X = (u: number) => L + (u / maxU) * (W - L - 20);
  const Y = (s: number) => B - (s / maxS) * (B - T);
  return (
    <div>
      <Svg w={W} h={H} label="Each dot is a batch size: per-user speed on the x axis, total throughput on the y axis. Dots left of the SLO line are not allowed.">
        <rect x={L} y={T} width={r1(X(slo) - L)} height={B - T} fill={palette.clay} fillOpacity={0.08} />
        <line x1={L} y1={B} x2={W - 20} y2={B} stroke={palette.line} />
        <line x1={L} y1={T} x2={L} y2={B} stroke={palette.line} />
        {[0, 50, 100, 150, 200].map((u) => <Label key={u} x={X(u)} y={B + 16} size={11}>{u}</Label>)}
        <Label x={(L + W) / 2} y={B + 38} size={12} bold>tokens/s each user sees (faster →)</Label>
        <text transform={`translate(18 ${(T + B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={palette.muted} fontWeight={600}>total tokens/s (cheaper ↑)</text>
        <path d={pts.map((q, i) => `${i ? "L" : "M"} ${r1(X(q.u))} ${r1(Y(q.s))}`).join(" ")} fill="none" stroke={palette.line} strokeWidth={1.5} />
        {pts.map((q) => (
          <circle key={q.b} cx={r1(X(q.u))} cy={r1(Y(q.s))} r={q === best ? 8 : 4}
            fill={q === best ? palette.sage : q.u >= slo ? palette.blue : palette.muted} fillOpacity={q.u >= slo ? 0.9 : 0.4} />
        ))}
        {best && <Label x={X(best.u) + 12} y={Y(best.s) - 8} anchor="start" size={12} tone="sage" bold>{`best: batch ${best.b}`}</Label>}
        <motion.line animate={{ x1: r1(X(slo)), x2: r1(X(slo)) }} y1={T} y2={B} stroke={palette.clay} strokeWidth={2} />
        <motion.text animate={{ x: r1(X(slo) - 6) }} y={T + 14} textAnchor="end" fontSize={11} fontWeight={700} fill={palette.clay}>too slow for users</motion.text>
      </Svg>
      <Slider label="Promise each user at least" value={slo} min={10} max={190} step={5} onChange={setSlo} format={(v) => `${v} tok/s`} />
      {best && <Stats items={[["Best batch", String(best.b)], ["Per user", `${best.u.toFixed(0)} tok/s`], ["Total", `${fmt(best.s)} tok/s`]]} />}
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        We followed one request from start to finish. Now a whole crowd arrives, and somebody asks: "Is it fast?" That sounds like one question, but the person typing, the engineer running the servers, and the company paying for the GPUs
        each mean something different. The user wants <em>their</em> answer soon. The engineer wants the machine to produce as much as possible.
        The business wants each answer to cost little. This chapter gives each of those wishes a precise number, shows why they pull
        against each other, and shows how serving teams pick a sensible balance.
      </p>

      <h2>A kitchen with one long walk</h2>
      <p>
        Recall from the last chapter that every decode step (one new token) reads <em>all</em> of the model&apos;s weights from memory, whether it is producing a token for one user or for fifty. That single fact drives this entire chapter, so let&apos;s give it a picture.
      </p>
      <Analogy>
        <p>
          A cook must walk to a far-away pantry and back before adding the next ingredient to <em>any</em> dish. The walk takes the same time whether
          there is one dish on the counter or twenty. Once back, adding an ingredient to each dish is quick. With one dish, the cook spends nearly all
          their time walking. With twenty, the same walk serves twenty diners, and each diner waits only a little longer.
        </p>
      </Analogy>
      <Figure title="One trip can serve many dishes" caption="The pantry walk is reading the weights; each dish is a user's request. Add dishes and watch the output per minute climb while the wait per step barely moves.">
        <Kitchen />
      </Figure>
      <p>
        Sharing one step among several requests is called <strong>batching</strong>, and it is the most important lever in inference. But the kitchen
        also hints at the catch: every extra dish adds a little time to every round, so each diner&apos;s food arrives a bit slower. That is the trade-off
        we are about to measure.
      </p>

      <h2>Four numbers that answer &ldquo;is it fast?&rdquo;</h2>
      <h3>What a single user feels: latency</h3>
      <p><strong>Latency</strong> is waiting time. For a streamed chatbot answer it has two parts that feel very different:</p>
      <ul>
        <li><strong>TTFT, time to first token</strong>: from pressing Enter to seeing the first word. It covers network, queueing and prefill. This is the "is it responding?" feeling.</li>
        <li><strong>TPOT, time per output token</strong> (also called inter-token latency): the gap between words as the answer streams. Its inverse, tokens per second per user, is the "how fast is it typing?" feeling.</li>
      </ul>
      <Figure title="Two waits: the first word and the next" caption="Both latency metrics on one request's timeline. Each green block is one decode step that produced one token.">
        <MetricsTimeline />
      </Figure>
      <p>For an answer of <Tex>{"n"}</Tex> tokens, the total time the user waits is about:</p>
      <Tex block>{"\\text{end-to-end latency} \\approx \\text{TTFT} + (n-1)\\times \\text{TPOT}"}</Tex>

      <h3>What the operator wants: throughput</h3>
      <p>
        <strong>Throughput</strong> is how much work the whole system finishes per second, across all users: usually <strong>tokens per second</strong>{" "}
        (output tokens, sometimes input too) or <strong>requests per second</strong> (often called QPS, queries per second). Latency is about one diner; throughput is about the whole restaurant.
      </p>
      <h3>What the business pays: cost per token</h3>
      <p>
        A GPU costs the same per hour whether it is busy or idle. So the <strong>cost per token</strong> is what the hardware costs per hour
        divided by how many tokens it produces per hour. Higher throughput on the same machine means cheaper tokens.
      </p>
      <Tex block>{"\\text{cost per token} = \\frac{\\text{hardware cost per hour}}{\\text{tokens produced per hour}}"}</Tex>
      <DataTable
        head={["Metric", "Question it answers", "Typical unit", "Who watches it"]}
        rows={[
          [<strong key="a">TTFT</strong>, "How long until it starts answering?", "milliseconds", "Users of chat and agents"],
          [<strong key="b">TPOT</strong>, "How fast does the answer stream?", "ms per token, or tokens/s per user", "Anyone reading the stream"],
          [<strong key="c">Throughput</strong>, "How much does one machine produce?", "tokens/s, requests/s", "Infrastructure teams"],
          [<strong key="d">Cost per token</strong>, "What does each answer cost us?", "$ per million tokens", "The business"],
        ]}
      />

      <h2>Why they pull against each other</h2>
      <p>
        Now put real numbers on the kitchen. Take an 8-billion-parameter model on one H100. Each decode step must read 16 GB of weights at 3.35 TB/s:
        about 5 ms, no matter the batch. Each request in the batch also reads its own KV cache (the model&apos;s notes on that conversation), about 128 KB per token of context for this model.
          The <strong>context</strong> is all the text so far. With 2,000 tokens of context that is 256 MB, or about 0.08 ms more per request. The chart below is built from those facts alone.
      </p>
      <Figure title="Faster for one or cheaper for all" caption="A simple estimate for an 8B model (2 bytes per weight) on one H100 (weights read + KV-cache reads, or compute time if that is larger). Drag the batch size and the context length.">
        <Tradeoff />
      </Figure>
      <p>Three regions are worth noticing:</p>
      <ul>
        <li><strong>Small batches</strong> (left): the step time is almost all weight-reading, so adding requests is nearly free. Total throughput shoots up and per-user speed barely drops. Running at batch 1 wastes most of the GPU.</li>
        <li><strong>Large batches</strong> (right): KV-cache reads (and eventually arithmetic) grow with every request, so each step slows down and every user&apos;s stream gets slower. Throughput gains flatten.</li>
        <li><strong>The wall</strong> (grey): each request&apos;s KV cache takes GPU memory. Longer contexts mean fewer requests fit at all. Memory capacity, not speed, often caps the batch.</li>
      </ul>
      <Picture>
        <p>
          Picture a see-saw. On one side sits each user&apos;s speed, on the other the machine&apos;s total output (and so the cost). Batching pushes
          the see-saw toward cheap and high-throughput; small batches push it toward snappy and expensive. You choose where it rests.
        </p>
      </Picture>

      <h2>What a token costs</h2>
      <p>
        Cost follows directly from throughput. The same GPU at the same hourly price produces tokens many times cheaper at batch 32 than at batch 1,
        and an idle GPU (no requests to serve at 3 a.m.) still costs money, which is why the busy fraction matters too.
      </p>
      <Figure title="What does a million tokens cost?" caption="Same model and assumptions as above, 2K tokens of context per request. Change the price, batch and how busy the GPU is.">
        <CostCalc />
      </Figure>

      <h2>Averages hide the slowest requests</h2>
      <p>
        So far we have treated every request as the same. Real ones differ, and before a team can promise a speed it must decide whose speed to measure. If you average the latency of a thousand requests, a few awful ones disappear into the mean. But users remember the awful ones. Serving teams
        therefore report <strong>percentiles</strong>: <Term tip="The 50th percentile, or median: half the requests were faster than this.">p50</Term> is the typical request,
        and <Term tip="99% of requests were faster than this; 1 in 100 was slower.">p99</Term> is the slow tail that 1 in 100 users hit.
      </p>
      <Figure title="A few slow requests hide in the average" caption="1,000 simulated requests. Switch on a few huge prompts: the typical (p50) barely moves, the average shifts a bit, and p99 explodes.">
        <Percentiles />
      </Figure>
      <Callout kind="warn">
        Always ask "which percentile?" when someone quotes latency. A system can look great at p50 and be miserable at p99, for example when one very
        long prompt&apos;s prefill blocks everyone else&apos;s next decode step.
      </Callout>

      <h2>Making a promise, then picking the batch size</h2>
      <p>
        Now we have everything we need to choose. A team writes down a promise, called a <strong>service-level objective (SLO)</strong>: for example "TTFT under 500 ms and at least
        40 tokens per second for 99% of requests". Then it runs the largest batch that still keeps that promise, because that gives the cheapest tokens.
        Throughput that meets the SLO is sometimes called <strong>goodput</strong>: tokens that arrived fast enough to count.
      </p>
      <Figure title="Pick the cheapest that keeps the promise" caption="Each dot is one batch size. Dots in the red zone break the promise. The green dot is the cheapest choice that keeps it. Raise the promise and watch the best batch shrink.">
        <SloPicker />
      </Figure>
      <Callout>
        Latency, throughput and cost are not separate goals: they are one trade-off, controlled mainly by how many requests share each step. Serving
        means picking the cheapest point that still meets your latency promise. Most of the techniques in this course (smaller weights, smarter
        attention, better schedulers, faster chips) work by moving the whole curve up and to the right, so you get more of both.
      </Callout>

      <Quiz
        q="A GPU rents for $4 per hour and produces 2,000 tokens per second. What is the cost per million tokens?"
        choices={["About $0.56", "About $2.00", "About $5.60", "About $0.05"]}
        answer={0}
        explain="2,000 tokens/s × 3,600 s = 7.2 million tokens per hour. $4 ÷ 7.2 million × 1 million ≈ $0.56."
      />
      <Quiz
        q="Doubling the batch size from 4 to 8 at short context mostly…"
        choices={["Halves every user's speed", "Nearly doubles total throughput while each user slows only slightly", "Has no effect", "Halves the cost of the GPU per hour"]}
        answer={1}
        explain="At small batches the step time is dominated by reading the weights, which happens once per step regardless. Twice the requests share almost the same step, so throughput nearly doubles."
      />

      <Recap items={[
        <><strong>TTFT</strong> (first word) and <strong>TPOT</strong> (gap between words) describe what a user feels; end-to-end ≈ TTFT + (n − 1) × TPOT.</>,
        <><strong>Throughput</strong> is total tokens or requests per second; <strong>cost per token</strong> = hourly hardware cost ÷ tokens per hour.</>,
        <>Every decode step reads all the weights, so batching shares that cost: throughput rises and cost falls, while each user slows a little.</>,
        <>KV-cache memory limits how big a batch can get, especially with long contexts.</>,
        <>Report latency as percentiles (p50, p99), and run the cheapest configuration that meets your SLO.</>,
      ]} />
      <p>
          That ends the first lesson. You now know what a model is, how one request travels through it, and how to say whether the trip was fast and cheap. In all of it
          we kept talking about reading gigabytes of weights without asking what one stored number looks like.
        </p>
        <p>Next: <em>Bits, bytes and binary</em>, because every weight is a small row of on/off switches, and how many switches it needs decides how much there is to read.</p>
    </>
  );
}
