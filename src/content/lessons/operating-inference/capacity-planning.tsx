"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, Svg, Arrow, Label, palette, type Tone,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Roofline model of one decode step for Llama 3 8B (BF16) on one H100 SXM.
 * step time ≈ (weight bytes + KV bytes read) / bandwidth. Ideal: real engines land below.
 * ------------------------------------------------------------------------- */
const W_BYTES = 16.06e9;          // 8.03B params × 2 bytes
const KV_PER_TOKEN = 131072;      // 128 KiB per token (32 layers × 8 KV heads × 128 dims × 2 (K,V) × 2 bytes)
const BW = 3.35e12;               // H100 SXM HBM3, bytes/s
const HBM = 80e9;
const RESERVED = 4e9;             // activations, CUDA graphs, fragmentation (rough)

function OneGpu() {
  const [batch, setBatch] = useState(32);
  const [ctx, setCtx] = useState(2000);
  const kv = batch * ctx * KV_PER_TOKEN;
  const step = (W_BYTES + kv) / BW;
  const total = batch / step;
  const perUser = 1 / step;
  const used = W_BYTES + kv + RESERVED;
  const fits = used <= HBM;
  const maxBatch = Math.floor((HBM - W_BYTES - RESERVED) / (ctx * KV_PER_TOKEN));
  const gb = (b: number) => `${(b / 1e9).toFixed(1)} GB`;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Batch (requests decoding together)" value={batch} min={1} max={256} onChange={setBatch} />
        <Slider label="Average context per request" value={ctx} min={500} max={16000} step={500} onChange={setCtx} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
      </div>
      <Stats items={[
        ["Bytes read per step", `${gb(W_BYTES)} weights + ${gb(kv)} KV`],
        ["Step time (ideal)", `${(step * 1000).toFixed(1)} ms`],
        ["GPU output", `${Math.round(total).toLocaleString("en-US")} tok/s`],
        ["Each user sees", `${perUser.toFixed(0)} tok/s`],
        ["HBM needed", fits ? `${gb(used)} of 80 GB` : `${gb(used)}: does not fit!`],
        ["Largest batch that fits", `${Math.max(0, maxBatch)}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The planner: traffic → GPU-seconds of work → GPUs → money.
 * ------------------------------------------------------------------------- */
function Planner() {
  const [rps, setRps] = useState(50);
  const [inTok, setIn] = useState(1000);
  const [outTok, setOut] = useState(300);
  const [decTps, setDec] = useState(5000);
  const [preTps, setPre] = useState(25000);
  const [util, setUtil] = useState(70);
  const [peak, setPeak] = useState(2);
  const [price, setPrice] = useState(3);

  const decodeWork = (rps * outTok) / decTps;   // GPU-equivalents busy with decode
  const prefillWork = (rps * inTok) / preTps;   // GPU-equivalents busy with prefill
  const work = decodeWork + prefillWork;
  const avgGpus = Math.ceil(work / (util / 100));
  const peakGpus = Math.ceil((work * peak) / (util / 100)) + 1;
  const hourly = peakGpus * price;
  const tokensPerHour = rps * (inTok + outTok) * 3600;
  const perMOut = hourly / ((rps * outTok * 3600) / 1e6);
  const perReq = hourly / (rps * 3600);
  const perUser = decTps / 64; // rough per-user speed if the measured point was at batch 64
  const inFlight = rps * (outTok / perUser + 0.3);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Average traffic" value={rps} min={1} max={300} onChange={setRps} format={(v) => `${v} req/s`} />
        <Slider label="Prompt length" value={inTok} min={100} max={16000} step={100} onChange={setIn} format={(v) => `${v.toLocaleString("en-US")} tokens`} />
        <Slider label="Output length" value={outTok} min={20} max={2000} step={10} onChange={setOut} format={(v) => `${v} tokens`} />
        <Slider label="Decode throughput per GPU, at your SLO" value={decTps} min={500} max={10000} step={100} onChange={setDec} format={(v) => `${v.toLocaleString("en-US")} tok/s`} />
        <Slider label="Prefill throughput per GPU" value={preTps} min={5000} max={60000} step={1000} onChange={setPre} format={(v) => `${v.toLocaleString("en-US")} tok/s`} />
        <Slider label="Target utilization" value={util} min={30} max={90} step={5} onChange={setUtil} format={(v) => `${v}%`} />
        <Slider label="Peak ÷ average traffic" value={peak} min={1} max={4} step={0.25} onChange={setPeak} format={(v) => `${v.toFixed(2)}×`} />
        <Slider label="GPU price" value={price} min={0.5} max={8} step={0.1} onChange={setPrice} format={(v) => `$${v.toFixed(1)} per GPU-hour`} />
      </div>
      <Stats items={[
        ["Decode work", `${decodeWork.toFixed(2)} GPUs`],
        ["Prefill work", `${prefillWork.toFixed(2)} GPUs`],
        ["Requests in flight (Little)", `about ${Math.round(inFlight)}`],
        ["GPUs for average traffic", `${avgGpus}`],
        ["GPUs for peak + 1 spare", `${peakGpus}`],
        ["Bill", `$${hourly.toFixed(0)}/h · $${(hourly * 730).toLocaleString("en-US", { maximumFractionDigits: 0 })}/month`],
        ["Per million output tokens", `$${perMOut.toFixed(2)}`],
        ["Per request", `$${perReq.toFixed(4)}`],
        ["Tokens per hour", `${(tokensPerHour / 1e6).toFixed(0)} M`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Queueing: how waiting time explodes as utilization approaches 100%.
 * Single-server queue with random arrivals (M/M/1): mean wait = ρ/(1−ρ) × service time.
 * ------------------------------------------------------------------------- */
function Hockey() {
  const [rho, setRho] = useState(70);
  const [svc, setSvc] = useState<"1" | "5">("5");
  const s = Number(svc);
  const r = rho / 100;
  const wait = (r / (1 - r)) * s;
  return (
    <div>
      <Choice value={svc} onChange={setSvc} options={[{ value: "1", label: "Short requests (1 s each)" }, { value: "5", label: "Long requests (5 s each)" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Utilization" value={rho} min={10} max={98} onChange={setRho} format={(v) => `${v}%`} />
      </div>
      <Stats items={[
        ["Average wait in the queue", `${wait.toFixed(1)} s`],
        ["Wait ÷ service time", `${(r / (1 - r)).toFixed(1)}×`],
        ["Idle capacity you pay for", `${100 - rho}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static figures. Shared helper: chart axes with ticks.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

function Axes({ X0, X1, Y0, Y1, xt, yt, sx, sy, xl, yl, xf = String, yf = String }: {
  X0: number; X1: number; Y0: number; Y1: number; xt: number[]; yt: number[]; sx: (v: number) => number; sy: (v: number) => number;
  xl: string; yl: string; xf?: (v: number) => string; yf?: (v: number) => string;
}) {
  return (
    <g>
      {yt.map((v) => (
        <g key={"y" + v}>
          <line x1={X0} x2={X1} y1={sy(v)} y2={sy(v)} stroke={palette.line} strokeOpacity={0.3} />
          <Label x={X0 - 8} y={sy(v) + 4} anchor="end" size={11}>{yf(v)}</Label>
        </g>
      ))}
      {xt.map((v) => (
        <g key={"x" + v}>
          <line x1={sx(v)} x2={sx(v)} y1={Y0} y2={Y0 + 5} stroke={palette.line} />
          <Label x={sx(v)} y={Y0 + 18} size={11}>{xf(v)}</Label>
        </g>
      ))}
      <line x1={X0} x2={X1} y1={Y0} y2={Y0} stroke={palette.line} />
      <line x1={X0} x2={X0} y1={Y1} y2={Y0} stroke={palette.line} />
      <Label x={(X0 + X1) / 2} y={Y0 + 36} size={12}>{xl}</Label>
      <text x={16} y={(Y0 + Y1) / 2} transform={`rotate(-90 16 ${(Y0 + Y1) / 2})`} textAnchor="middle" fontSize={12} fill={palette.muted}>{yl}</text>
    </g>
  );
}

/* Figure: the four-step pipeline. */
function CapacityPipeline() {
  const boxes: { title: string; lines: string[]; tone: Tone }[] = [
    { title: "Traffic", lines: ["50 req/s", "1,000 in / 300 out"], tone: "blue" },
    { title: "Token work", lines: ["50,000 prefill tok/s", "+ 15,000 decode tok/s"], tone: "clay" },
    { title: "GPUs", lines: ["÷ what one GPU", "sustains at the SLO,", "+ headroom, + spare"], tone: "sage" },
    { title: "Money", lines: ["GPUs × $/hour", "→ $ per million tokens"], tone: "ochre" },
  ];
  const W = 146, G = 24;
  return (
    <Svg w={680} h={182} label="Four boxes: traffic, token work, GPUs and money, joined by arrows; only the per-GPU rate needs measuring">
      {boxes.map((b, i) => {
        const x = 12 + i * (W + G);
        return (
          <g key={b.title}>
            <rect x={x} y={24} width={W} height={100} rx={12} fill={palette[b.tone]} fillOpacity={0.12} stroke={palette[b.tone]} strokeWidth={1.5} />
            <Label x={x + W / 2} y={48} size={14} tone={b.tone} bold>{b.title}</Label>
            {b.lines.map((l, k) => <Label key={k} x={x + W / 2} y={70 + k * 16} size={11} tone="ink">{l}</Label>)}
            {i < 3 && <Arrow x1={x + W + 2} y1={74} x2={x + W + G - 2} y2={74} />}
          </g>
        );
      })}
      <Arrow x1={12 + 2 * (W + G) + W / 2} y1={144} x2={12 + 2 * (W + G) + W / 2} y2={128} tone="clay" />
      <Label x={12 + 2 * (W + G) + W / 2} y={160} size={12} tone="clay" bold>the only number you must measure</Label>
      <Label x={12 + 2 * (W + G) + W / 2} y={174} size={11}>(everything else is multiplication)</Label>
    </Svg>
  );
}

/* Figure: bytes read per decode step as the batch grows (2,000 tokens of context each). */
function StepAnatomy() {
  const batches = [1, 8, 32, 64, 128];
  const X0 = 110, K = 6.25; // px per GB, 0..80 GB
  const gx = (gb: number) => r1(X0 + gb * K);
  return (
    <Svg w={660} h={276} label="Five stacked bars of bytes read per decode step: a fixed 16 GB of weights plus a KV cache block that grows with the batch">
      <line x1={gx(80)} x2={gx(80)} y1={26} y2={214} stroke={palette.clay} strokeDasharray="5 4" />
      <Label x={gx(80)} y={18} anchor="end" size={11} tone="clay" bold>HBM capacity 80 GB</Label>
      {batches.map((b, i) => {
        const y = 30 + i * 36;
        const kv = (b * 2000 * KV_PER_TOKEN) / 1e9;
        const w = W_BYTES / 1e9;
        const t = ((W_BYTES + b * 2000 * KV_PER_TOKEN) / BW) * 1000;
        return (
          <g key={b}>
            <Label x={X0 - 10} y={y + 15} anchor="end" size={11} tone="ink">{`batch ${b}`}</Label>
            <rect x={X0} y={y} width={r1(w * K)} height={22} rx={3} fill={palette.blue} fillOpacity={0.55} />
            <Label x={X0 + (w * K) / 2} y={y + 15} size={11} tone="ink">weights 16 GB</Label>
            <rect x={gx(w)} y={y} width={r1(Math.max(1.5, kv * K))} height={22} rx={3} fill={palette.ochre} fillOpacity={0.6} />
            {b === 128 && <Label x={gx(w + kv / 2)} y={y + 15} size={11} tone="ink">KV cache 33.6 GB</Label>}
            <Label x={gx(w + kv) + 8} y={y + 15} anchor="start" size={11} tone="ink" bold>{`${t.toFixed(1)} ms`}</Label>
          </g>
        );
      })}
      <line x1={X0} x2={gx(80)} y1={214} y2={214} stroke={palette.line} />
      {[0, 20, 40, 60, 80].map((v) => (
        <g key={v}>
          <line x1={gx(v)} x2={gx(v)} y1={214} y2={219} stroke={palette.line} />
          <Label x={gx(v)} y={232} size={11}>{`${v} GB`}</Label>
        </g>
      ))}
      <g transform={`translate(${X0} 262)`}>
        <rect y={-10} width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.55} /><Label x={18} y={0} anchor="start" size={11}>weights (read once, shared by the batch)</Label>
        <rect x={270} y={-10} width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.6} /><Label x={288} y={0} anchor="start" size={11}>KV cache (one slice per request)</Label>
      </g>
    </Svg>
  );
}

/* Figure: throughput vs latency, cut by the SLO. */
const CURVE: [number, number, number][] = [[4.9, 205, 1], [5.4, 1480, 8], [7.3, 4380, 32], [9.8, 6530, 64], [14.8, 8640, 128], [20.4, 9780, 200]];
function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${r1(c1[0])} ${r1(c1[1])} ${r1(c2[0])} ${r1(c2[1])} ${r1(p2[0])} ${r1(p2[1])}`;
  }
  return d;
}
function ThroughputLatency() {
  const X0 = 80, X1 = 610, Y0 = 250, Y1 = 30;
  const sx = (v: number) => r1(X0 + (v / 25) * (X1 - X0));
  const sy = (v: number) => r1(Y0 - (v / 10000) * (Y0 - Y1));
  const pts = CURVE.map(([t, tok]) => [sx(t), sy(tok)] as [number, number]);
  const star = (cx: number, cy: number, R = 10) => Array.from({ length: 10 }, (_, k) => {
    const a = (Math.PI / 5) * k - Math.PI / 2, rr = k % 2 ? R * 0.45 : R;
    return `${r1(cx + rr * Math.cos(a))},${r1(cy + rr * Math.sin(a))}`;
  }).join(" ");
  return (
    <Svg w={640} h={300} label="Throughput against time per output token for six batch sizes, with an SLO line at 15 ms and the operating point at batch 128">
      <rect x={sx(15)} y={Y1} width={r1(X1 - sx(15))} height={Y0 - Y1} fill={palette.muted} fillOpacity={0.12} />
      <Axes X0={X0} X1={X1} Y0={Y0} Y1={Y1} xt={[0, 5, 10, 15, 20, 25]} yt={[0, 2500, 5000, 7500, 10000]} sx={sx} sy={sy}
        xl="time per output token (ms)" yl="GPU output (tokens/s)" yf={(v) => v.toLocaleString("en-US")} />
      <Label x={(sx(15) + X1) / 2} y={Y0 - 50} size={11}>too slow for users</Label>
      <line x1={sx(15)} x2={sx(15)} y1={Y1} y2={Y0} stroke={palette.clay} strokeWidth={1.6} strokeDasharray="5 4" />
      <Label x={sx(15) + 6} y={Y0 - 10} anchor="start" size={11} tone="clay" bold>SLO: 15 ms/token</Label>
      <path d={smooth(pts)} fill="none" stroke={palette.clay} strokeWidth={2} />
      {CURVE.map(([t, tok, b], i) => b === 128 ? null : (
        <g key={b}>
          <circle cx={pts[i][0]} cy={pts[i][1]} r={4.5} fill={palette.clay} stroke={palette.card} strokeWidth={1.2} />
          <Label x={pts[i][0] + (i === 1 ? -9 : i === 5 ? 0 : 9)} y={pts[i][1] + (i === 5 ? 20 : i === 1 ? 0 : i === 0 ? 4 : 12)} anchor={i === 1 ? "end" : i === 5 ? "middle" : "start"} size={11} tone="ink">{`batch ${b}`}</Label>
        </g>
      ))}
      <polygon points={star(pts[4][0], pts[4][1])} fill={palette.clay} stroke={palette.card} strokeWidth={1} />
      <Label x={pts[4][0] - 14} y={pts[4][1] - 14} anchor="end" size={12} tone="clay" bold>operating point: batch ≈ 128, ≈ 8,600 tok/s</Label>
    </Svg>
  );
}

/* Figure: Little's law as a conveyor belt. */
function LittlesLaw() {
  const sq = (x: number, y: number, tone: Tone, k: string) => <rect key={k} x={x} y={y} width={20} height={20} rx={4} fill={palette[tone]} fillOpacity={0.5} stroke={palette[tone]} />;
  return (
    <Svg w={660} h={230} label="Requests arrive at 50 per second, each stays about 4.8 seconds inside the server, so about 240 are inside at once">
      <Label x={58} y={44} size={12} tone="blue" bold>λ = 50 per second</Label>
      {sq(26, 84, "blue", "a")}{sq(56, 84, "blue", "b")}
      <Arrow x1={82} y1={94} x2={116} y2={94} />
      <rect x={120} y={66} width={420} height={56} rx={16} fill={palette.sunken} stroke={palette.line} strokeWidth={1.5} />
      <path d="M124 54 V48 H536 V54" fill="none" stroke={palette.ink} strokeWidth={1.2} />
      <Label x={330} y={40} size={12} tone="ink" bold>each stays W ≈ 4.8 s</Label>
      {Array.from({ length: 12 }).map((_, i) => {
        const x = 134 + i * 33.5;
        return (
          <g key={i}>
            {sq(x, 76, "blue", "s" + i)}
            <rect x={x} y={102} width={20} height={5} rx={1} fill={palette.line} fillOpacity={0.5} />
            <rect x={x} y={102} width={r1((20 * (i + 1)) / 12)} height={5} rx={1} fill={palette.clay} />
          </g>
        );
      })}
      <Label x={130} y={138} anchor="start" size={11}>inside the server (bar = tokens written so far)</Label>
      <Arrow x1={544} y1={94} x2={578} y2={94} />
      {sq(584, 84, "sage", "d1")}{sq(614, 84, "sage", "d2")}
      <Label x={614} y={44} size={12} tone="sage" bold>finished</Label>
      <Label x={330} y={182} size={16} tone="ink" bold>L = 50 × 4.8 ≈ 240 requests inside</Label>
      <Label x={330} y={204} size={13}>each one holding its KV cache in HBM</Label>
    </Svg>
  );
}

/* Figure: queueing hockey stick. */
function HockeyStick() {
  const X0 = 70, X1 = 600, Y0 = 240, Y1 = 30;
  const sx = (u: number) => r1(X0 + (u / 100) * (X1 - X0));
  const sy = (w: number) => r1(Y0 - (w / 20) * (Y0 - Y1));
  const pts: string[] = [];
  for (let u = 0; u <= 95.2; u += 0.4) pts.push(`${sx(u)},${sy(u / (100 - u))}`);
  pts.push(`${sx(95.24)},${sy(20)}`);
  const dots: [number, number, string, "start" | "end", number, number][] = [[50, 1, "50% → 1×", "end", -8, -10], [80, 4, "80% → 4×", "end", -8, -8], [95, 19, "95% → 19×", "end", -10, 4]];
  return (
    <Svg w={640} h={290} label="Average queue wait as a multiple of service time against utilization; flat until about 60%, then shooting up near 100%">
      <rect x={sx(60)} y={Y1} width={r1(sx(75) - sx(60))} height={Y0 - Y1} fill={palette.sage} fillOpacity={0.15} />
      <rect x={sx(90)} y={Y1} width={r1(sx(100) - sx(90))} height={Y0 - Y1} fill={palette.clay} fillOpacity={0.15} />
      <Axes X0={X0} X1={X1} Y0={Y0} Y1={Y1} xt={[0, 20, 40, 60, 80, 100]} yt={[0, 5, 10, 15, 20]} sx={sx} sy={sy}
        xl="utilization" yl="average wait ÷ service time" xf={(v) => `${v}%`} yf={(v) => `${v}×`} />
      <Label x={(sx(60) + sx(75)) / 2} y={Y1 + 16} size={11} tone="sage" bold>typical target</Label>
      <Label x={(sx(90) + sx(100)) / 2} y={Y0 - 10} size={11} tone="clay" bold>danger</Label>
      <polyline points={pts.join(" ")} fill="none" stroke={palette.ochre} strokeWidth={2.2} />
      {dots.map(([u, w, s, a, dx, dy]) => (
        <g key={u}>
          <circle cx={sx(u)} cy={sy(w)} r={5} fill={palette.ochre} stroke={palette.card} strokeWidth={1.2} />
          <Label x={sx(u) + dx} y={sy(w) + dy} anchor={a} size={12} tone="ink" bold>{s}</Label>
        </g>
      ))}
    </Svg>
  );
}

/* Figure: one day of traffic vs a fixed and an autoscaled fleet (illustrative curve). */
const PER_GPU = 7; // req/s one GPU serves at the 70% target (≈ 50 req/s ÷ 7.1 GPUs)
function traffic(h: number) {
  const x = ((h % 24) + 24) % 24;
  const phi = x >= 4 && x <= 14 ? ((x - 4) / 10) * Math.PI : Math.PI + (((x - 14 + 24) % 24) / 14) * Math.PI;
  const s = (1 - Math.cos(phi)) / 2;
  return 20 + 80 * s * s;
}
function DailyTraffic() {
  const X0 = 70, X1 = 590, Y0 = 250, Y1 = 30;
  const sx = (h: number) => r1(X0 + (h / 24) * (X1 - X0));
  const sy = (r: number) => r1(Y0 - (r / 120) * (Y0 - Y1));
  const curve: [number, number][] = [];
  for (let h = 0; h <= 24.001; h += 0.25) curve.push([h, traffic(h)]);
  const line = curve.map(([h, r]) => `${sx(h)},${sy(r)}`).join(" ");
  const fixed = 16 * PER_GPU;
  // autoscaler: decides every hour from the traffic half an hour earlier, keeps one spare
  let stair = "";
  for (let h = 0; h < 24; h++) {
    const n = Math.ceil(Math.max(traffic(h - 0.5), traffic(h + 0.5)) / PER_GPU) + 1;
    const y = sy(n * PER_GPU);
    stair += `${h === 0 ? "M" : "L"}${sx(h)} ${y} L${sx(h + 1)} ${y} `;
  }
  const idle = (a: number, b: number) => {
    const seg = curve.filter(([h]) => h >= a - 1e-9 && h <= b + 1e-9);
    return `M${sx(a)} ${sy(fixed)} ` + seg.map(([h, r]) => `L${sx(h)} ${sy(r)}`).join(" ") + ` L${sx(b)} ${sy(fixed)} Z`;
  };
  return (
    <Svg w={660} h={300} label="Traffic over 24 hours, from about 20 requests per second at 4 am to 100 at 2 pm, against a fixed fleet of 16 GPUs and an autoscaled fleet">
      <path d={idle(0, 8)} fill={palette.muted} fillOpacity={0.15} />
      <path d={idle(20, 24)} fill={palette.muted} fillOpacity={0.15} />
      <Axes X0={X0} X1={X1} Y0={Y0} Y1={Y1} xt={[0, 4, 8, 12, 16, 20, 24]} yt={[0, 20, 40, 60, 80, 100, 120]} sx={sx} sy={sy}
        xl="time of day" yl="requests per second" xf={(h) => `${String(h).padStart(2, "0")}:00`} />
      {[0, 4, 8, 12, 16].map((g) => <Label key={g} x={X1 + 8} y={sy(g * PER_GPU) + 4} anchor="start" size={11}>{`${g} GPUs`}</Label>)}
      <line x1={X0} x2={X1} y1={sy(50)} y2={sy(50)} stroke={palette.muted} strokeDasharray="2 3" strokeWidth={1.4} />
      <Label x={sx(0.4)} y={sy(50) - 6} anchor="start" size={11}>daily average 50 req/s</Label>
      <line x1={X0} x2={X1} y1={sy(fixed)} y2={sy(fixed)} stroke={palette.sage} strokeWidth={4} />
      <Label x={X0 + 8} y={sy(fixed) - 8} anchor="start" size={12} tone="sage" bold>fixed fleet: 16 GPUs</Label>
      <path d={stair} fill="none" stroke={palette.clay} strokeWidth={1.8} />
      <polyline points={line} fill="none" stroke={palette.blue} strokeWidth={2.4} />
      <Label x={sx(4)} y={sy(70)} size={12} tone="muted" bold>paid for, unused</Label>
      <Label x={sx(22)} y={sy(80)} size={12} tone="muted" bold>unused</Label>
      <Label x={sx(14)} y={sy(traffic(14)) + 22} size={12} tone="blue" bold>traffic</Label>
      <Label x={sx(9.4)} y={sy(100)} anchor="end" size={12} tone="clay" bold>autoscaled fleet</Label>
      <line x1={sx(9.5)} y1={sy(98)} x2={sx(10.5)} y2={sy((Math.ceil(Math.max(traffic(9.5), traffic(10.5)) / PER_GPU) + 1) * PER_GPU) - 2} stroke={palette.clay} strokeWidth={1} />
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A product manager walks over with a spreadsheet: &ldquo;We expect about 50 requests per second at launch, with prompts of about 1,000 tokens and
        answers of about 300. How many GPUs do we need, and what will it cost?&rdquo; This chapter turns that question into arithmetic you can do on a
        napkin, and then shows where the napkin is wrong.
      </p>
      <p>
        You already have every piece. From <em>Why decode is memory-bound</em> you know a decode step costs about one full read of the weights plus the KV
        cache. From <em>The KV cache</em> you know how many bytes each token of context occupies. From <em>Scheduling, queues and SLOs</em> you know that
        users judge you on time to first token and on streaming speed. Capacity planning glues these together into a GPU count and a bill.
      </p>
      <Figure caption="Notice that only one number in the chain, what one GPU sustains at your SLO, needs a benchmark; every other step is multiplication.">
        <CapacityPipeline />
      </Figure>

      <h2>Start with one GPU</h2>
      <p>
        Before you can count GPUs you need to know what one GPU can do. Take Llama 3 8B in BF16 on one H100 SXM. A quick reminder of the two numbers that
        matter: the weights are about 16 GB (8.03 billion parameters × 2 bytes), and the H100 reads its HBM at about 3.35 TB/s. Every decode step reads
        all the weights once, no matter how many requests are in the batch, plus each request&apos;s KV cache. Llama 3 8B stores 128 KiB of KV cache per
        token, so a request with 2,000 tokens of context adds about 262 MB to each step&apos;s reading.
      </p>
      <Tex block>{"t_{\\text{step}} \\approx \\frac{\\text{weight bytes} + B \\times \\text{context} \\times \\text{KV bytes per token}}{\\text{bandwidth}}"}</Tex>
      <p>
        Each step produces one token for each of the <Tex>{"B"}</Tex> requests in the batch. So the GPU&apos;s total output is <Tex>{"B / t_{\\text{step}}"}</Tex>{" "}
        tokens per second, and each individual user sees <Tex>{"1 / t_{\\text{step}}"}</Tex>. Plug in 2,000 tokens of context:
      </p>
      <DataTable
        head={["Batch", "Bytes read per step", "Step time", "GPU output", "Each user sees"]}
        rows={[
          ["1", "16.3 GB", "4.9 ms", "205 tok/s", "205 tok/s"],
          ["8", "18.2 GB", "5.4 ms", "1,480 tok/s", "185 tok/s"],
          ["32", "24.5 GB", "7.3 ms", "4,380 tok/s", "137 tok/s"],
          ["64", "32.8 GB", "9.8 ms", "6,530 tok/s", "102 tok/s"],
          ["128", "49.6 GB", "14.8 ms", "8,640 tok/s", "68 tok/s"],
          ["200", "68.5 GB", "20.4 ms", "9,780 tok/s", "49 tok/s"],
        ]}
      />
      <p>
        Read the table from top to bottom and two stories appear at once. The GPU&apos;s total output climbs about 48× from batch 1 to batch 200, because the
        16 GB of weights are read once and shared by everyone in the batch (the reuse you met in <em>Why batching works</em>). But each user&apos;s own speed
        falls by 4×, because the KV cache reads grow with the batch and every step takes longer. Is compute ever the limit? At batch 128 one step needs about
        2 × 8 billion × 128 ≈ 2 TFLOP, which takes about 2 ms at the H100&apos;s 989 TFLOP/s. The step takes 14.8 ms, so the GPU is still waiting on memory.
      </p>
      <p>
        There is also a hard wall. The 80 GB of HBM must hold the weights, the KV cache of every request in the batch, and a few GB of working space. At 2,000
        tokens per request that allows a batch of a little over 200; at 8,000 tokens, only about 57. Long contexts cap the batch long before compute does.
      </p>
      <Figure caption="Drag the batch size up and watch total output rise while each user's speed falls. Then drag the context length to 8,000 tokens and watch the largest batch that fits collapse. These are ideal roofline numbers for Llama 3 8B on one H100; a real engine reaches perhaps 60–80% of them.">
        <OneGpu />
      </Figure>
      <Figure caption="Notice that the 16 GB of weights stay the same while the KV cache grows with every request added, so the step time climbs from 4.9 to 14.8 ms. That is why each user's speed falls as the batch grows (2,000 tokens of context each).">
        <StepAnatomy />
      </Figure>

      <h2>Pick the operating point from your SLO</h2>
      <p>
        So what is &ldquo;the&rdquo; throughput of one GPU? There isn&apos;t one. There is a curve, and you choose a point on it. The choice comes from your
        service-level objective. Suppose the product promises text that streams at least as fast as a person reads comfortably, and you set the goal at
        <strong> 15 ms per output token</strong> (about 67 tokens per second per user) at the 95th percentile. The table says that holds up to a batch of about
        128, where the GPU produces about 8,600 tokens per second. Ask for 10 ms per token instead and the batch must drop to about 64, giving about 6,500
        tokens per second: 25% less output from the same hardware, so about 33% more GPUs for the same traffic.
      </p>
      <p>
        This is why the most important number in a capacity plan is not the GPU&apos;s peak throughput but its throughput <em>at your latency target</em>.
        Some papers call this <strong>goodput</strong>: the rate of requests that finish within their SLO. A server that pushes 10,000 tokens per second but
        misses the target for a third of users has lower goodput than one that pushes 8,000 and meets it for everyone.
      </p>
      <Figure caption="Notice that the curve keeps rising past the 15 ms line, but the tokens to its right are too slow to use; the best usable point is about batch 128 and 8,600 tokens/s.">
        <ThroughputLatency />
      </Figure>
      <Callout>
        One GPU has no single throughput. Measure the tokens per second it delivers <strong>while meeting your latency target</strong>, with your real prompt
        and output lengths. Everything else in capacity planning is multiplication.
      </Callout>

      <h2>From traffic to work</h2>
      <p>
        Now the spreadsheet. Fifty requests per second with 1,000-token prompts and 300-token answers means two streams of work:
      </p>
      <ul>
        <li><strong>Prefill:</strong> 50 × 1,000 = 50,000 prompt tokens per second.</li>
        <li><strong>Decode:</strong> 50 × 300 = 15,000 output tokens per second.</li>
      </ul>
      <p>
        These two run at very different speeds, so treat them separately. Decode is memory-bound: our operating point gives about 8,600 tokens per second per
        GPU in theory. Let&apos;s be honest and use a measured-looking 5,000, since real engines lose time to scheduling, sampling and imperfect bandwidth. Prefill
        is compute-bound (see <em>Prefill vs decode</em>): each prompt token costs about 2 × 8 billion = 16 GFLOP, so a perfect H100 could prefill about
        62,000 tokens per second; at a realistic 40% of peak that is about 25,000. Each stream keeps some fraction of a GPU busy:
      </p>
      <Tex block>{"\\underbrace{\\frac{15{,}000}{5{,}000}}_{\\text{decode}} + \\underbrace{\\frac{50{,}000}{25{,}000}}_{\\text{prefill}} = 3 + 2 = 5 \\text{ GPUs of pure work}"}</Tex>
      <p>
        Adding the two is a little pessimistic. With chunked prefill (see <em>Chunked prefill and mixed batches</em>), prompt tokens ride along in decode
        steps and use compute that memory-bound decode leaves idle, so part of the prefill is almost free. A plan that adds them gives you a safety margin
        for free; your benchmark will tell you how big.
      </p>

      <h3>How many requests are in flight? Little&apos;s law</h3>
      <p>
        There is a second check: does everyone fit in memory at the same time? A beautifully simple rule from queueing theory, <strong>Little&apos;s law</strong>,
        answers it. For any stable system, the average number of things inside equals the rate they arrive times the average time each one stays:
      </p>
      <Tex block>{"L = \\lambda \\times W"}</Tex>
      <p>
        A request here stays for its time to first token (say 0.3 s) plus 300 tokens at roughly 15 ms each, about 4.5 s in total, so it lives about 4.8 s. At
        <Tex>{"\\lambda"}</Tex> = 50 requests per second, <Tex>{"L"}</Tex> = 50 × 4.8 = 240 requests are inside the system at any moment. Spread over 5 or more
        GPUs that is under 50 each, far below the 200-plus that fit even at 2,000 tokens of context. Memory is fine. Had the prompts been 30,000 tokens long, this
        check would have failed first, and you would have needed more GPUs for memory, not for speed.
      </p>
      <Analogy title="A restaurant's tables">
        <p>
          Little&apos;s law is how a restaurant counts tables. If 50 guests arrive per hour and each stays 48 minutes, about 40 are seated at any moment, so you
          need at least 40 seats however fast the kitchen is. Here the seats are KV-cache memory and the kitchen is the GPU&apos;s bandwidth. You need enough of
          both.
        </p>
      </Analogy>
      <Figure caption="Notice that the number inside is arrival rate × time inside: anything that makes requests stay longer (longer outputs, slower tokens) puts more KV caches in memory at once.">
        <LittlesLaw />
      </Figure>

      <h2>Headroom, peaks and spares</h2>
      <p>
        Five GPUs running at 100% would be a disaster. Requests do not arrive on a neat schedule; they arrive at random, and random arrivals make queues. Queueing
        theory gives a famous and sobering result: for a single server with random arrivals, the average wait is
      </p>
      <Tex block>{"W_{\\text{queue}} = \\frac{\\rho}{1 - \\rho} \\times \\text{service time}"}</Tex>
      <p>
        where <Tex>{"\\rho"}</Tex> (rho) is the utilization, the fraction of time the server is busy. At 50% utilization you wait one service time on average; at
        80%, four; at 90%, nine; at 95%, nineteen. A batching LLM server is not a single-server queue, so the exact numbers differ, but the shape, a hockey
        stick that shoots up near 100%, is the same everywhere.
      </p>
      <Figure caption="Drag utilization from 50% to 95%. Notice how slowly the wait grows at first and how violently it grows at the end. Then switch to long requests: the same utilization costs five times more waiting. (Single-server queue with random arrivals, a textbook model.)">
        <Hockey />
      </Figure>
      <Figure caption="Notice that going from 50% to 80% busy multiplies the wait by four, and the last stretch from 80% to 95% multiplies it by almost five again.">
        <HockeyStick />
      </Figure>
      <p>So the plan adds three kinds of headroom on top of the 5 GPUs of work:</p>
      <ol>
        <li><strong>Target utilization.</strong> Aim for perhaps 60–75% busy at average load. At 70%, 5 GPUs of work needs 5 ÷ 0.7 ≈ 7.1, so 8 GPUs.</li>
        <li><strong>Peak traffic.</strong> &ldquo;50 requests per second&rdquo; is usually a daily average. Traffic follows the sun: quiet at night, busiest in the
          working day. If the peak is twice the average, you need about 15 GPUs at the busiest hour (or an autoscaler that adds them in time; see the next chapter).</li>
        <li><strong>Failures.</strong> GPUs fail and replicas restart. Keep at least one spare replica (&ldquo;N+1&rdquo;) so a single failure does not break the SLO.
          That makes 16.</li>
      </ol>
      <Figure caption="Notice the grey area: a fleet sized for the afternoon peak sits mostly idle at night, while an autoscaled fleet follows the traffic with a small lag. The traffic curve is illustrative.">
        <DailyTraffic />
      </Figure>

      <h2>From GPUs to money</h2>
      <p>
        The bill is the easy part: GPUs × hours × price. The more useful number is the <strong>cost per million tokens</strong>, because it lets you compare
        deployments and price your product:
      </p>
      <Tex block>{"\\frac{\\$}{10^6 \\text{ tokens}} = \\frac{\\text{price per GPU-hour}}{\\text{tokens per GPU per second} \\times 3600} \\times 10^6"}</Tex>
      <p>
        Rental prices for an H100 vary widely by provider, contract and year; take $3 per GPU-hour as an illustrative number. At the ideal 8,600 output tokens
        per second, one GPU-hour makes 31 million tokens, so each million costs about $0.10. That is the floor. Now be realistic: the engine reaches the
        measured 5,000 tokens per second, and across the day your fleet averages perhaps 45% busy because of headroom, peaks and the spare. Each million output
        tokens now costs about $3 ÷ (5,000 × 0.45 × 3,600) × 10<sup>6</sup> ≈ $0.37, almost 4× the floor. Most of the gap is not the GPU being slow; it is the GPU
        waiting for traffic.
      </p>
      <p>Put it all together in the planner below. Its defaults are the worked example.</p>
      <Figure caption="Start with the defaults (the worked example), then try: double the output length and watch decode work dominate; set prompts to 16,000 tokens and watch prefill take over; lower the target utilization and watch the cost per token climb. The throughput numbers are illustrative placeholders; replace them with your own measurements.">
        <Planner />
      </Figure>
      <p>Each lever in the planner connects to something earlier in the course:</p>
      <DataTable
        head={["Lever", "What it changes", "Where you met it"]}
        rows={[
          ["Quantize weights to FP8 or 4-bit", "Fewer bytes per decode step → faster steps and more room for KV", <em key="q">Quantization basics</em>],
          ["Quantize the KV cache", "Bigger batches fit; long contexts get cheaper", <em key="k">KV cache quantization</em>],
          ["Prefix caching", "Shared prompt tokens are not prefilled again, so prefill work shrinks", <em key="p">Prefix and radix caching</em>],
          ["Speculative decoding", "More tokens per weight read at small batch; helps strict latency SLOs most", <em key="s">Draft and verify</em>],
          ["Smaller or MoE model", "Fewer bytes read per token", <em key="m">Mixture of experts</em>],
          ["Looser latency SLO", "Bigger batch, more tokens per GPU", "this chapter"],
          ["Reserved or spot GPUs", "Lower price per hour, with commitments or interruptions", "—"],
        ]}
      />

      <h2>Check against real numbers</h2>
      <p>
        Napkin numbers deserve a sanity check against published benchmarks. MLPerf Inference is the industry&apos;s audited benchmark. In round v4.1 (2024),
        NVIDIA reported for Llama 2 70B:
      </p>
      <DataTable
        head={["System", "Server scenario", "Offline scenario", "Per GPU (server)"]}
        rows={[
          ["8 × H200", "32,790 tok/s", "34,864 tok/s", "about 4,100 tok/s"],
          ["1 × B200", "10,756 tok/s", "11,264 tok/s", "10,756 tok/s"],
        ]}
      />
      <p>
        Notice the size of these numbers for a 70B model: about 4,100 tokens per second per H200 in the server scenario. They come from heavily tuned software,
        low-precision weights (FP8 on H200, FP4 on B200) and latency limits that are fairly loose (the server scenario allows a first token within about 2
        seconds). Treat them as a ceiling for your planning, not a promise. Your own model, prompt lengths, SLO and engine will land somewhere below.
      </p>
      <p>The measuring itself is a short script. Most engines ship a benchmark client; with vLLM, for example:</p>
      <Code title="Measure throughput at your lengths and your request rate (vLLM's benchmark client)">{`# start the server
vllm serve meta-llama/Llama-3.1-8B-Instruct

# in another shell: replay random prompts at a fixed rate and report TTFT / TPOT percentiles
vllm bench serve \\
  --model meta-llama/Llama-3.1-8B-Instruct \\
  --dataset-name random --random-input-len 1000 --random-output-len 300 \\
  --request-rate 10 --num-prompts 1000
# raise --request-rate until p95 TPOT crosses your SLO: the rate just below that is your per-replica capacity`}</Code>
      <Picture>
        <p>
          Picture the plan as a stack of blocks. At the bottom, the pure work (traffic ÷ throughput at the SLO). On top, headroom so queues stay short. On top
          of that, extra GPUs for the daily peak. On top of that, one spare for failures. The bottom block is what the hardware costs; everything above it is
          what reliability costs, and it is often as big as the bottom block.
        </p>
      </Picture>

      <h2>Where the plan breaks</h2>
      <ul>
        <li><strong>Averages hide distributions.</strong> Prompt and output lengths are skewed: a few 50,000-token requests can use more memory and prefill
          time than thousands of short ones. Plan with the real distribution, not the mean, or at least check the 99th-percentile length against memory.</li>
        <li><strong>Big models come in big chunks.</strong> A 70B model in BF16 needs at least two 80 GB GPUs, and in practice four or eight with tensor
          parallelism. You add capacity one replica (4–8 GPUs) at a time, so small services pay for a lot of idle silicon.</li>
        <li><strong>Mixed workloads interfere.</strong> A batch job with long prompts can wreck the time to first token of interactive chat on the same
          replicas. Separate pools, priorities or disaggregated prefill (see <em>Disaggregated prefill and decode</em>) change the arithmetic.</li>
        <li><strong>Regions and redundancy multiply.</strong> Serving from two regions for latency or resilience can double the fleet.</li>
        <li><strong>Price is not one number.</strong> On-demand, reserved and owned hardware differ by several times, and owned hardware adds power, cooling,
          networking and people (see <em>Energy, power and total cost</em>).</li>
      </ul>
      <Callout kind="warn" title="Re-measure after every change">
        A new engine version, a different quantization, a longer system prompt or a new feature that doubles output length can each move per-GPU throughput by
        20–50%. A capacity plan is a living number: keep the benchmark script next to the plan and run it after each change.
      </Callout>

      <Quiz
        q="Your SLO tightens from 15 ms to 10 ms per output token. Using the Llama 3 8B table, roughly what happens to the number of GPUs needed for decode?"
        choices={[
          "Nothing: the GPU is just as fast",
          "It rises by about a third, because the batch must shrink from about 128 to about 64",
          "It halves, because faster tokens mean shorter requests",
          "It doubles, because latency and GPU count are inversely proportional",
        ]}
        answer={1}
        explain="A tighter per-token target forces a smaller batch, so the weights are shared by fewer requests: output per GPU drops from about 8,600 to about 6,500 tokens/s. 8,600 ÷ 6,500 ≈ 1.33, so you need about a third more decode GPUs for the same traffic."
      />
      <Quiz
        q="Traffic is 20 requests per second; each request takes 10 seconds from arrival to last token. With 8,000-token contexts, one GPU can hold about 57 requests' KV cache. What is the minimum number of GPUs memory alone requires?"
        choices={["1", "2", "4", "20"]}
        answer={2}
        explain="Little's law: L = λ × W = 20 × 10 = 200 requests in flight. At about 57 per GPU that needs 200 ÷ 57 ≈ 3.5, so 4 GPUs before you even consider speed, headroom or spares."
      />

      <Recap items={[
        <>Decode step time ≈ (weight bytes + batch × context × KV bytes per token) ÷ bandwidth. Bigger batches raise GPU output and lower each user&apos;s speed.</>,
        <>A GPU&apos;s useful throughput is its throughput at your latency SLO (goodput), measured with your real lengths, not its peak.</>,
        <>Work = prompt tokens/s ÷ prefill rate + output tokens/s ÷ decode rate. Little&apos;s law (L = λW) checks that everyone fits in memory.</>,
        <>Waiting explodes near 100% utilization, so add headroom, then capacity for the daily peak, then a spare.</>,
        <>Cost per million tokens = price per hour ÷ (tokens per second × 3,600) × 10⁶; idle headroom often costs more than slow kernels.</>,
      ]} />
      <p>Next: GPUs for the daily peak are expensive to keep idle at night. <em>Cold starts, weight loading and autoscaling</em> asks how fast you can add them when you need them.</p>
    </>
  );
}
