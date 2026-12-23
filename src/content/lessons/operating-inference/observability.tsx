"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Code, DataTable, Tex, Svg, Arrow, Label, palette, type Tone,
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

/* ---- figs inserted ---- */
/* ----------------------------------------------------------------------------
 * Figures (static diagrams). Helper: a labelled rounded node with one or two lines of text.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

function Node({ cx, y, w, lines, tone, h = 40, fill = true }: { cx: number; y: number; w: number; lines: string[]; tone: Tone; h?: number; fill?: boolean }) {
  return (
    <g>
      <rect x={r1(cx - w / 2)} y={y} width={w} height={h} rx={8} fill={fill ? palette[tone] : palette.card} fillOpacity={fill ? 0.16 : 1} stroke={palette[tone]} strokeWidth={1.4} />
      {lines.map((l, i) => (
        <Label key={i} x={cx} y={r1(y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 14)} size={12} tone="ink" bold={i === 0 && lines.length === 1}>{l}</Label>
      ))}
    </g>
  );
}

/* 1. Four layers of signals. */
const LAYERS: { name: string; tone: Tone; lines: string[] }[] = [
  { name: "User", tone: "clay", lines: ["TTFT, streaming speed (TPOT),", "end-to-end time, errors"] },
  { name: "Engine", tone: "plum", lines: ["queue length, batch size, KV-cache usage,", "preemptions, prefix-cache hit rate"] },
  { name: "GPU", tone: "ochre", lines: ["SM, memory-bandwidth and tensor-core activity,", "power, temperature, hardware errors"] },
  { name: "Fleet", tone: "blue", lines: ["replicas up, router decisions,", "autoscaler actions"] },
];
function FourLayers() {
  const y0 = 16, bh = 60, gap = 8;
  const bottom = y0 + 4 * bh + 3 * gap;
  return (
    <Svg w={660} h={bottom + 14} label="Four stacked bands of signals: user, engine, GPU and fleet; debug downwards from the symptom, alert on the top layer">
      {LAYERS.map((L, i) => {
        const y = y0 + i * (bh + gap);
        return (
          <g key={L.name}>
            <rect x={90} y={y} width={480} height={bh} rx={10} fill={palette[L.tone]} fillOpacity={0.12} stroke={palette[L.tone]} strokeWidth={1.4} />
            <Label x={108} y={y + 35} anchor="start" size={14} tone={L.tone} bold>{L.name}</Label>
            {L.lines.map((t, k) => <Label key={k} x={186} y={y + 26 + k * 17} anchor="start" size={12} tone="ink">{t}</Label>)}
          </g>
        );
      })}
      <Arrow x1={62} y1={y0 + 4} x2={62} y2={bottom - 4} />
      <text transform={`translate(30 ${r1((y0 + bottom) / 2)}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={palette.ink}>debug: start at the symptom,</text>
      <text transform={`translate(46 ${r1((y0 + bottom) / 2)}) rotate(-90)`} textAnchor="middle" fontSize={12} fill={palette.ink}>go down to the cause</text>
      <Arrow x1={600} y1={bottom - 4} x2={600} y2={y0 + 4} tone="clay" />
      <text transform={`translate(628 ${r1((y0 + bottom) / 2)}) rotate(90)`} textAnchor="middle" fontSize={12} fill={palette.clay}>alert on the top layer</text>
    </Svg>
  );
}

/* 2. One request on a time axis: queue 80 ms, prefill 150 ms, 300 tokens at 20 ms. */
function RequestTimeline() {
  const E2E = 80 + 150 + 299 * 20; // 6,210 ms
  const MX0 = 40, MW = 580, mx = (ms: number) => r1(MX0 + (ms / E2E) * MW);
  const ZX0 = 40, zx = (ms: number) => r1(ZX0 + ms * 1.2); // 0..300 ms -> 40..400
  const ticks = Array.from({ length: 40 }, (_, i) => mx(230 + ((E2E - 230) * (i + 0.5)) / 40));
  const MY = 190, ZY = 64;
  return (
    <Svg w={660} h={290} label="A request's timeline: tiny queue and prefill segments, then a long decode segment with one tick per token; a zoomed inset shows the first 300 ms">
      <Label x={ZX0} y={20} anchor="start" size={12} tone="ink" bold>first 300 ms, zoomed</Label>
      {/* inset */}
      <rect x={zx(0)} y={ZY} width={r1(80 * 1.2)} height={30} rx={4} fill={palette.muted} fillOpacity={0.25} stroke={palette.muted} />
      <Label x={zx(40)} y={ZY + 20} size={11} tone="ink">queue 80 ms</Label>
      <rect x={zx(80)} y={ZY} width={r1(150 * 1.2)} height={30} rx={4} fill={palette.clay} fillOpacity={0.55} stroke={palette.clay} />
      <Label x={zx(155)} y={ZY + 20} size={11} tone="ink">prefill 150 ms</Label>
      <rect x={zx(230)} y={ZY} width={r1(70 * 1.2)} height={30} fill={palette.blue} fillOpacity={0.45} stroke={palette.blue} />
      {[230, 250, 270, 290].map((t) => <line key={t} x1={zx(t)} y1={ZY} x2={zx(t)} y2={ZY + 30} stroke={palette.ink} strokeWidth={1.4} />)}
      <path d={`M${zx(250)} ${ZY - 6} V${ZY - 12} H${zx(270)} V${ZY - 6}`} fill="none" stroke={palette.ink} />
      <Label x={zx(260)} y={ZY - 18} size={11} tone="ink">TPOT = 20 ms</Label>
      <line x1={zx(230)} y1={ZY + 30} x2={zx(230)} y2={ZY + 44} stroke={palette.clay} strokeWidth={2} />
      <Label x={zx(230)} y={ZY + 58} size={12} tone="clay" bold>TTFT = 230 ms</Label>
      <Label x={zx(300) + 10} y={ZY + 20} anchor="start" size={11}>… one token every 20 ms</Label>
      {/* zoom guides */}
      <line x1={zx(0)} y1={ZY + 30} x2={mx(0)} y2={MY} stroke={palette.line} strokeDasharray="3 3" />
      <line x1={zx(300)} y1={ZY + 30} x2={mx(300)} y2={MY} stroke={palette.line} strokeDasharray="3 3" />
      {/* main bar */}
      <rect x={mx(0)} y={MY} width={r1(mx(80) - mx(0))} height={30} fill={palette.muted} fillOpacity={0.4} />
      <rect x={mx(80)} y={MY} width={r1(mx(230) - mx(80))} height={30} fill={palette.clay} fillOpacity={0.6} />
      <rect x={mx(230)} y={MY} width={r1(mx(E2E) - mx(230))} height={30} fill={palette.blue} fillOpacity={0.4} stroke={palette.blue} />
      {ticks.map((x, i) => <line key={i} x1={x} y1={MY + 4} x2={x} y2={MY + 26} stroke={palette.blue} strokeWidth={1.2} />)}
      <rect x={340} y={MY + 7} width={210} height={16} rx={3} fill={palette.card} fillOpacity={0.85} />
      <Label x={445} y={MY + 19} size={11} tone="ink">decode: 300 tokens × 20 ms</Label>
      {[0, 1, 2, 3, 4, 5, 6].map((s) => <Label key={s} x={mx(s * 1000)} y={MY + 46} size={11}>{s} s</Label>)}
      <line x1={mx(230)} y1={MY + 52} x2={mx(230)} y2={MY + 64} stroke={palette.clay} strokeWidth={2} />
      <Label x={mx(230)} y={MY + 78} anchor="start" size={12} tone="clay" bold>TTFT</Label>
      <line x1={mx(E2E)} y1={MY - 6} x2={mx(E2E)} y2={MY + 64} stroke={palette.ink} strokeWidth={2} />
      <Label x={mx(E2E)} y={MY + 78} anchor="end" size={12} tone="ink" bold>end-to-end = 6.21 s</Label>
    </Svg>
  );
}

/* 3. A long-tailed TTFT histogram (illustrative, 1,060 requests in 0.1 s bins). */
const HIST = Array.from({ length: 100 }, (_, i) =>
  i === 1 ? 280 : i === 2 ? 430 : i === 3 ? 130 : i === 4 ? 45 : i < 5 || i >= 90 ? 0 : i < 20 ? 3 : i < 60 ? 2 : i % 3 !== 0 ? 2 : 1);
function LatencyHistogram() {
  const HX = (s: number) => r1(50 + s * 58);
  const HY = (n: number) => r1(220 - (n / 430) * 180);
  const marker = (s: number, tone: Tone, text: string, y: number, anchor: "start" | "end" = "start", top = 30) => (
    <g>
      <line x1={HX(s)} y1={top} x2={HX(s)} y2={220} stroke={palette[tone]} strokeWidth={2} strokeDasharray="5 3" />
      <Label x={HX(s) + (anchor === "start" ? 6 : -6)} y={y} anchor={anchor} size={12} tone={tone} bold>{text}</Label>
    </g>
  );
  return (
    <Svg w={660} h={268} label="Histogram of time to first token: a tall peak near 0.2 seconds and a long thin tail to 9 seconds, with p50, mean and p99 markers">
      <line x1={50} y1={220} x2={HX(10)} y2={220} stroke={palette.line} />
      {HIST.map((n, i) => n > 0 && (
        <rect key={i} x={HX(i / 10) + 0.5} y={Math.min(HY(n), 218)} width={4.8} height={r1(Math.max(220 - HY(n), 2))} fill={palette.blue} fillOpacity={0.7} />
      ))}
      {[0, 2, 4, 6, 8, 10].map((s) => <Label key={s} x={HX(s)} y={238} size={11}>{s} s</Label>)}
      <Label x={HX(5)} y={258} size={11}>time to first token</Label>
      <Label x={44} y={HY(430) + 4} anchor="end" size={11}>430</Label>
      <Label x={44} y={224} anchor="end" size={11}>0</Label>
      <Label x={HX(2.5)} y={40} anchor="start" size={11}>requests per 0.1 s bin (illustrative)</Label>
      {marker(0.23, "sage", "p50 ≈ 0.23 s", 72)}
      {marker(0.9, "ochre", "mean ≈ 0.9 s", 112, "start", 96)}
      <Label x={HX(0.9) + 6} y={128} anchor="start" size={11}>almost no request is here</Label>
      {marker(8, "clay", "p99 ≈ 8 s", 72, "end")}
      <Label x={HX(6.2)} y={190} size={11}>long, thin tail</Label>
    </Svg>
  );
}

/* 4. Same GPU_UTIL, very different work. */
function UtilLane({ y, title, sm, dram }: { y: number; title: string; sm: number; dram: number }) {
  const X0 = 120, W = 400, K = 25, kw = W / K;
  const rows: [string, number, Tone][] = [["kernels", 1, "muted"], ["SM activity", sm, "clay"], ["HBM activity", dram, "ochre"]];
  return (
    <g>
      <Label x={X0} y={y} anchor="start" size={13} tone="ink" bold>{title}</Label>
      <Label x={X0 + W} y={y} anchor="end" size={12} tone="clay" bold>GPU_UTIL = 100%</Label>
      {rows.map(([name, f, tone], r) => {
        const ry = y + 10 + r * 26;
        return (
          <g key={name}>
            <Label x={X0 - 8} y={ry + 15} anchor="end" size={11}>{name}</Label>
            <rect x={X0} y={ry} width={W} height={20} rx={3} fill={palette.sunken} stroke={palette.line} strokeWidth={0.6} />
            {Array.from({ length: K }).map((_, k) => (
              <rect key={k} x={r1(X0 + k * kw + 0.8)} y={ry + 2} width={r1(r === 0 ? kw - 1.6 : kw * f)} height={16} rx={2}
                fill={palette[tone]} fillOpacity={r === 0 ? 0.35 : 0.25 + 0.6 * f} />
            ))}
          </g>
        );
      })}
      <Label x={X0 + W + 14} y={y + 51} anchor="start" size={12} tone="ink">SM_ACTIVE {Math.round(sm * 100)}%</Label>
      <Label x={X0 + W + 14} y={y + 77} anchor="start" size={12} tone="ink">DRAM_ACTIVE {Math.round(dram * 100)}%</Label>
    </g>
  );
}
function GpuUtilLie() {
  return (
    <Svg w={660} h={262} label="Two 10 millisecond timelines, decode at batch 1 and at batch 64, both reading 100% GPU utilization while SM and memory activity differ several-fold">
      <UtilLane y={20} title="decode at batch 1" sm={0.2} dram={0.45} />
      <UtilLane y={132} title="decode at batch 64" sm={0.6} dram={0.85} />
      <Label x={120} y={252} anchor="start" size={11}>0 ms</Label>
      <Label x={520} y={252} anchor="end" size={11}>10 ms (illustrative values)</Label>
    </Svg>
  );
}

/* 5. Trace waterfall. */
const SPANS: { name: string; a: number; b: number; d: number; tone: Tone; hot?: boolean; note?: string }[] = [
  { name: "API gateway", a: 0, b: 7, d: 0, tone: "teal" },
  { name: "auth + rate limit", a: 0, b: 0.05, d: 1, tone: "muted", note: "50 ms" },
  { name: "router: pick replica 3", a: 0.05, b: 0.06, d: 1, tone: "plum", note: "10 ms" },
  { name: "engine (replica 3)", a: 0.06, b: 7, d: 1, tone: "clay" },
  { name: "queue", a: 0.06, b: 0.9, d: 2, tone: "muted", hot: true, note: "the slow part: 0.84 s queue on replica 3" },
  { name: "prefill 1,000 tokens", a: 0.9, b: 1.05, d: 2, tone: "clay", note: "0.15 s" },
  { name: "decode 300 tokens", a: 1.05, b: 7, d: 2, tone: "blue" },
];
function TraceWaterfall() {
  const TX = (s: number) => r1(220 + s * 58);
  return (
    <Svg w={660} h={292} label="Trace waterfall of one request: gateway, auth, router, engine with queue, prefill and decode spans; the queue span is highlighted">
      {[0, 1, 2, 3, 4, 5, 6, 7].map((s) => (
        <g key={s}>
          <line x1={TX(s)} y1={14} x2={TX(s)} y2={252} stroke={palette.line} strokeOpacity={0.35} strokeDasharray="2 4" />
          <Label x={TX(s)} y={270} size={11}>{s} s</Label>
        </g>
      ))}
      {SPANS.map((sp, i) => {
        const y = 18 + i * 33;
        const w = Math.max(3, r1(TX(sp.b) - TX(sp.a)));
        return (
          <g key={sp.name}>
            <Label x={14 + sp.d * 16} y={y + 16} anchor="start" size={12} tone="ink" bold={sp.d < 2 && w > 100}>{sp.name}</Label>
            <rect x={TX(sp.a)} y={y} width={w} height={22} rx={4} fill={palette[sp.tone]} fillOpacity={sp.d === 2 ? 0.55 : 0.22}
              stroke={sp.hot ? palette.clay : palette[sp.tone]} strokeWidth={sp.hot ? 2.5 : 1} />
            {sp.note && <Label x={TX(sp.b) + 8} y={y + 16} anchor="start" size={12} tone={sp.hot ? "clay" : "muted"} bold={sp.hot}>{sp.note}</Label>}
          </g>
        );
      })}
      <Label x={TX(3.5)} y={288} size={11}>time since the request reached the gateway</Label>
    </Svg>
  );
}

/* 6. From symptom to cause. */
function Edge({ x1, y1, x2, y2, label }: { x1: number; y1: number; x2: number; y2: number; label?: string }) {
  return (
    <g>
      <Arrow x1={x1} y1={y1} x2={x2} y2={y2} />
      {label && <Label x={r1((x1 + x2) / 2 + (x2 < x1 ? -8 : x2 > x1 ? 8 : 8))} y={r1((y1 + y2) / 2 + 2)} anchor={x2 < x1 ? "end" : "start"} size={11} tone="ink">{label}</Label>}
    </g>
  );
}
function DebugTree() {
  return (
    <Svg w={680} h={404} label="Decision tree from 'users say it is slow' through TTFT and TPOT questions to likely causes, plus a side box for fast but wrong answers">
      <Node cx={340} y={10} w={180} lines={["Users say it's slow"]} tone="ink" fill={false} />
      <Node cx={170} y={84} w={190} lines={["slow to start (TTFT)"]} tone="line" fill={false} />
      <Node cx={512} y={84} w={220} lines={["slow while streaming (TPOT)"]} tone="line" fill={false} />
      <Edge x1={300} y1={50} x2={200} y2={82} />
      <Edge x1={380} y1={50} x2={480} y2={82} />
      {/* TTFT side */}
      <Node cx={170} y={160} w={150} lines={["queue time high?"]} tone="plum" />
      <Edge x1={170} y1={124} x2={170} y2={158} />
      <Node cx={90} y={236} w={150} lines={["one replica or all?"]} tone="plum" />
      <Node cx={262} y={236} w={150} lines={["prefill time high?"]} tone="plum" />
      <Edge x1={140} y1={200} x2={108} y2={234} label="yes" />
      <Edge x1={200} y1={200} x2={240} y2={234} label="no" />
      <Node cx={56} y={316} w={104} lines={["routing", "hot spot"]} tone="clay" h={44} />
      <Node cx={170} y={316} w={112} lines={["scale out /", "admission control"]} tone="clay" h={44} />
      <Node cx={286} y={316} w={116} lines={["longer prompts?", "cache hits down?"]} tone="clay" h={44} />
      <Edge x1={68} y1={276} x2={58} y2={314} label="one" />
      <Edge x1={112} y1={276} x2={152} y2={314} label="all" />
      <Edge x1={268} y1={276} x2={280} y2={314} label="yes" />
      {/* TPOT side */}
      {[
        { cx: 396, q: ["KV near 100%", "+ preemptions?"], c: ["memory", "pressure"] },
        { cx: 508, q: ["GPU counters", "low?"], c: ["CPU or", "scheduler bound"] },
        { cx: 620, q: ["one replica", "only?"], c: ["bad GPU, throttling,", "wrong flags"] },
      ].map((b) => (
        <g key={b.cx}>
          <Edge x1={512 + (b.cx - 512) * 0.5} y1={124} x2={b.cx} y2={158} />
          <Node cx={b.cx} y={160} w={104} lines={b.q} tone="plum" h={44} />
          <Edge x1={b.cx} y1={204} x2={b.cx} y2={238} label="yes" />
          <Node cx={b.cx} y={240} w={b.cx === 620 ? 118 : 104} lines={b.c} tone="clay" h={44} />
        </g>
      ))}
      {/* side box */}
      <Node cx={512} y={314} w={180} lines={["Fast but wrong?"]} tone="teal" h={34} />
      <Edge x1={512} y1={348} x2={512} y2={366} />
      <Node cx={512} y={368} w={180} lines={["quality monitoring"]} tone="clay" h={30} />
      <g transform="translate(14 388)">
        <rect width={12} height={12} rx={3} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} y={-10} />
        <Label x={18} y={0} anchor="start" size={11}>question (one metric)</Label>
        <rect x={150} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} y={-10} />
        <Label x={168} y={0} anchor="start" size={11}>likely cause</Label>
      </g>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Your fleet is chosen, measured, routed, sized and scaling by itself. This chapter asks how you know it is healthy. Picture the control room. The dashboard is green. Every replica is up, GPU utilization reads 98%, the error rate is zero. Meanwhile a support ticket arrives: &ldquo;Your chatbot
        sits there for ten seconds before it says anything.&rdquo; Both are true. An LLM service can be &ldquo;up&rdquo; and still feel broken, because the
        numbers on the dashboard are not the numbers the user feels.
      </p>
      <p>
        <strong>Observability</strong> is the ability to tell, from the outside, what is happening inside a running system: which numbers to collect, how to
        summarise them, and how to go from a symptom (&ldquo;slow&rdquo;) to a cause (&ldquo;one replica&apos;s KV cache is full and it keeps preempting&rdquo;). This
        chapter builds that up in layers: what the user feels, what the engine knows, what the GPU knows, and how to follow one request through all of them. It
        ends with a playbook of real failure patterns.
      </p>
      <Figure title="Alert at the top, look for causes below" caption="Notice that you alert on the top layer, where users feel the problem, and look down through the lower layers for the reason.">
        <FourLayers />
      </Figure>

      <h2>What the user feels: three times</h2>
      <p>
        A user first stares at an empty box; then text flows. Three numbers you already know capture this:
      </p>
      <ul>
        <li><strong>TTFT</strong> (time to first token): waiting in the queue plus the prefill of the prompt.</li>
        <li><strong>TPOT</strong> (time per output token), also called <strong>ITL</strong> (inter-token latency): the gap between two tokens while
          streaming.</li>
        <li><strong>End-to-end latency</strong>: from arrival to the last token.</li>
      </ul>
      <Tex block>{"\\text{end-to-end} \\approx \\underbrace{t_{\\text{queue}} + t_{\\text{prefill}}}_{\\text{TTFT}} + (n_{\\text{out}} - 1) \\times \\text{TPOT}"}</Tex>
      <p>
        A worked example: a request waits 80 ms in the queue, its 1,000-token prompt takes 150 ms to prefill, then 300 tokens stream at 20 ms each. TTFT is
        230 ms, streaming runs at 50 tokens per second, and the whole answer takes 0.23 + 299 × 0.02 ≈ 6.2 seconds. Notice where the time goes: 96% of it is
        decoding, yet the user&apos;s first impression is set entirely by the 230 ms before it.
      </p>
      <Figure title="A long queue shows up in the first token" caption="Start with the worked example. Drag the queue wait up to 3 s: the end-to-end time barely changes in percentage terms, but TTFT, the thing users notice first, is ruined. Then set output tokens to 10 (a classification or a short answer) and watch TTFT become most of the request.">
        <RequestTime />
      </Figure>
      <Figure title="What each number measures" caption="Notice which part of the bar each metric measures: TTFT covers only the thin queue and prefill slivers, TPOT is the gap between two ticks, and end-to-end is the whole bar.">
        <RequestTimeline />
      </Figure>
      <p>
        Track <strong>goodput</strong> too, the requests that met <em>every</em> target, for example
        TTFT under 500 ms <em>and</em> TPOT under 30 ms. It folds the separate goals into the one number a product owner cares about: how many users had
        a good experience.
      </p>

      <h2>Adding up percentiles across a fleet</h2>
      <p>
        Suppose you measure the TTFT of 20 requests. Eighteen take about 200–280 ms. Two land behind a long prompt on a busy replica and take 4.2 and 9.1
        seconds. What is &ldquo;the&rdquo; TTFT?
      </p>
      <Figure title="The average describes nobody" caption="Compare the mean with the percentiles, then remove the two slow requests. The mean jumps around and describes nobody; the median describes the typical user; p95 is where the unhappy users show up. (A made-up sample of 20.)">
        <Percentiles />
      </Figure>
      <p>
        The mean, about 870 ms, describes no actual user. The p50
        says the typical user waited about 230 ms. The p95 is 4.2 seconds: one in twenty
        users had a bad time. At a million requests a day, &ldquo;one in twenty&rdquo; is fifty thousand unhappy people. So report p50 for the typical
        experience and p95 or p99 for the tail, and set SLOs on the tail.
      </p>
      <p>
        So far this is what you did for one server in <em>Benchmarking and MLPerf</em>. With many replicas there is a new trap: <strong>you cannot average them</strong>. If replica A&apos;s p99 is 1 s and replica B&apos;s is 9 s, the fleet&apos;s p99 is not 5 s;
        it depends on how many requests each served. That is why serving engines export latency as <strong>histograms</strong>: counters of how many requests
        fell into each time bucket (under 0.1 s, under 0.25 s, and so on). Bucket counts <em>can</em> be added across replicas, and the percentile is computed
        afterwards. In Prometheus, the standard monitoring system for this, the fleet-wide p99 TTFT over the last five minutes is:
      </p>
      <Code title="PromQL: fleet-wide p99 time to first token">{`histogram_quantile(0.99,
  sum by (le) (rate(vllm:time_to_first_token_seconds_bucket[5m])))`}</Code>
      <Figure title="The average falls where no request is" caption="Notice that the mean falls where there are almost no requests, while p50 sits in the peak and p99 far out in the tail. Illustrative data.">
        <LatencyHistogram />
      </Figure>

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
      <Figure title="100% busy can still mean mostly idle" caption="Notice that GPU_UTIL reads 100% in both rows while the SM and HBM lanes show several times more real work at batch 64.">
        <GpuUtilLie />
      </Figure>
      <Analogy title="The busy sign on the kitchen door">
        <p>
          GPU utilization is a &ldquo;kitchen in use&rdquo; sign on the door: it lights up if even one cook is at one stove. It cannot tell you whether one cook is
          frying an egg or twenty cooks are running a banquet. To know that, you have to look at the stoves (SM activity) and the pantry door (memory traffic),
          which is what the profiling counters do.
        </p>
      </Analogy>

      <h2>When to wake someone up: alerts</h2>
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
      <h2>Finding out why: follow one request</h2>
      <p>
        Metrics are aggregates: they tell you the p99 went up, not which requests were slow or why. For that you need per-request records.
      </p>
      <p>
        The simplest is a <strong>structured log line</strong> per request: request ID, model, tenant, replica, prompt tokens, cached prompt tokens, output
        tokens, queue time, TTFT, end-to-end time, finish reason (stop, length, cancelled, error). With those fields you can slice: are slow requests the long
        prompts? one tenant? one replica? only cache misses? Never log prompt and output text by default; it is user data with privacy obligations.
      </p>
      <p>
        The next step is <strong>distributed tracing</strong>. A trace follows one request across every component it touches, as a tree of timed{" "}
        <em>spans</em>: the gateway span contains the router span, which contains the engine&apos;s queue, prefill and decode spans. OpenTelemetry is the common
        standard, and vLLM can export spans to an OpenTelemetry collector (its <code>--otlp-traces-endpoint</code> option). A trace answers questions no
        dashboard can, like &ldquo;this request spent 2.1 s waiting in the gateway&apos;s rate limiter before the engine ever saw it&rdquo;.
      </p>
      <Figure title="The trace shows where the time went" caption="Notice that the trace points to the exact component and step that cost the time: 0.84 s waiting in replica 3's queue.">
        <TraceWaterfall />
      </Figure>

      <h2>A playbook: five common failures</h2>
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
        run a fixed set of evaluation prompts against every new version before and after rollout, roll out new versions to a small slice of traffic first (a{" "}
        <em>canary</em>), and track signals such as output length, refusal rate and user feedback over time.
      </p>
      <Figure title="One symptom, one number to check" caption="Notice that every plum question is answered by one specific metric from this chapter, and that a fast but wrong answer needs a different tool entirely.">
        <DebugTree />
      </Figure>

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
      <p>Next: <em>Putting it together: design a deployment</em>, because you now have every piece, from picking an engine to spotting trouble, and it is time to use them all on one example.</p>
    </>
  );
}
