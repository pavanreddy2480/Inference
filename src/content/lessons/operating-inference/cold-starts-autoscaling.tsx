"use client";
import { useMemo, useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Tex, Code, DataTable, Svg, Box, Arrow, Label, palette, type Tone,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";
import { WarmOrNot } from "@/components/figures/serving";

/* ----------------------------------------------------------------------------
 * 1. Weight-loading calculator: bytes ÷ the slowest link.
 * Bandwidths are rough, illustrative figures for one node.
 * ------------------------------------------------------------------------- */
type ModelKey = "8b" | "70b16" | "70b8" | "405b8";
const MODELS: Record<ModelKey, { label: string; gb: number; gpus: number }> = {
  "8b": { label: "Llama 3 8B, BF16", gb: 16, gpus: 1 },
  "70b16": { label: "Llama 3 70B, BF16", gb: 141, gpus: 4 },
  "70b8": { label: "Llama 3 70B, FP8", gb: 71, gpus: 2 },
  "405b8": { label: "Llama 3.1 405B, FP8", gb: 405, gpus: 8 },
};
type SrcKey = "s3one" | "s3many" | "nvme" | "ram";
const SOURCES: Record<SrcKey, { label: string; gbps: number; note: string }> = {
  s3one: { label: "Object store, 1 stream", gbps: 0.2, note: "One HTTP download at a time" },
  s3many: { label: "Object store, parallel", gbps: 10, note: "Many ranged reads, close to a 100 Gb/s NIC" },
  nvme: { label: "Local NVMe", gbps: 7, note: "One PCIe Gen4 SSD" },
  ram: { label: "Host RAM", gbps: 0, note: "Already in CPU memory; limited by PCIe to each GPU" },
};
const PCIE_PER_GPU = 50; // GB/s, PCIe Gen5 x16 achievable host→device (about 64 GB/s theoretical)

function LoadCalc() {
  const [m, setM] = useState<ModelKey>("70b16");
  const [src, setSrc] = useState<SrcKey>("nvme");
  const model = MODELS[m];
  const pcie = PCIE_PER_GPU * model.gpus;
  const srcBw = src === "ram" ? Infinity : SOURCES[src].gbps;
  const bw = Math.min(srcBw, pcie);
  const secs = model.gb / bw;
  const show = (s: number) => (s >= 120 ? `${(s / 60).toFixed(1)} min` : `${s.toFixed(s < 10 ? 1 : 0)} s`);
  return (
    <div>
      <Choice value={m} onChange={setM} options={(Object.keys(MODELS) as ModelKey[]).map((k) => ({ value: k, label: MODELS[k].label }))} />
      <div className="mt-2" />
      <Choice value={src} onChange={setSrc} options={(Object.keys(SOURCES) as SrcKey[]).map((k) => ({ value: k, label: SOURCES[k].label }))} />
      <Stats items={[
        ["Bytes to move", `${model.gb} GB`],
        ["GPUs per replica", `${model.gpus} (each loads its own slice)`],
        ["Source speed", src === "ram" ? "not the bottleneck" : `about ${SOURCES[src].gbps} GB/s`],
        ["PCIe into the GPUs", `about ${pcie} GB/s total`],
        ["Slowest link", bw === pcie ? "PCIe" : "the source"],
        ["Weight loading time", show(secs)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">{SOURCES[src].note}. Rough, illustrative bandwidths; real numbers depend on the cloud, the disks and the software.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Autoscaling with a lag: traffic ramps, new replicas arrive late, a queue builds.
 * Deterministic second-by-second simulation. Each replica serves 10 req/s.
 * ------------------------------------------------------------------------- */
const PER_REPLICA = 10;
function scaleSim(peak: number, rampMin: number, coldMin: number, headroom: number) {
  const T = 2400, base = 40, start = 300;
  const lam = (t: number) => (t < start ? base : t < start + rampMin * 60 ? base + ((peak - base) * (t - start)) / (rampMin * 60) : peak);
  let ready = Math.ceil((base * (1 + headroom)) / PER_REPLICA);
  const pending: number[] = [];
  let q = 0, maxQ = 0, maxWait = 0, queuedSecs = 0;
  for (let t = 0; t < T; t++) {
    while (pending.length && pending[0] <= t) { pending.shift(); ready++; }
    if (t % 15 === 0) {
      const want = Math.ceil((lam(t) * (1 + headroom)) / PER_REPLICA);
      const have = ready + pending.length;
      for (let k = have; k < want; k++) pending.push(t + coldMin * 60);
    }
    const cap = ready * PER_REPLICA;
    q = Math.max(0, q + lam(t) - cap);
    if (q > 0) queuedSecs++;
    maxQ = Math.max(maxQ, q);
    maxWait = Math.max(maxWait, q / cap);
  }
  return { maxQ, maxWait, queuedSecs, finalReplicas: ready, startReplicas: Math.ceil((base * (1 + headroom)) / PER_REPLICA) };
}
function ScaleLag() {
  const [peak, setPeak] = useState(100);
  const [ramp, setRamp] = useState(5);
  const [cold, setCold] = useState(4);
  const [head, setHead] = useState(20);
  const r = useMemo(() => scaleSim(peak, ramp, cold, head / 100), [peak, ramp, cold, head]);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Traffic rises from 40 req/s to" value={peak} min={50} max={200} step={10} onChange={setPeak} format={(v) => `${v} req/s`} />
        <Slider label="…over" value={ramp} min={1} max={30} onChange={setRamp} format={(v) => `${v} min`} />
        <Slider label="Time for a new replica to serve (cold start)" value={cold} min={0.5} max={10} step={0.5} onChange={setCold} format={(v) => `${v} min`} />
        <Slider label="Spare capacity kept above current traffic" value={head} min={0} max={100} step={10} onChange={setHead} format={(v) => `${v}%`} />
      </div>
      <Stats items={[
        ["Replicas before → after", `${r.startReplicas} → ${r.finalReplicas}`],
        ["Largest queue", `${Math.round(r.maxQ).toLocaleString("en-US")} requests`],
        ["Worst extra wait", r.maxWait < 0.05 ? "none" : `${r.maxWait.toFixed(1)} s`],
        ["Time with a queue", r.queuedSecs === 0 ? "none" : `${(r.queuedSecs / 60).toFixed(1)} min`],
      ]} />
    </div>
  );
}

/* ---- figs inserted ---- */
/* ----------------------------------------------------------------------------
 * Figures (static diagrams). Helper: a vertical "fat" arrow whose width shows bandwidth.
 * ------------------------------------------------------------------------- */
const r1 = (v: number) => +v.toFixed(1);

function FatArrow({ x, y1, y2, w, tone = "muted" }: { x: number; y1: number; y2: number; w: number; tone?: Tone }) {
  const hw = w / 2, hh = 8, hx = hw + 5;
  const d = `M${r1(x - hw)} ${y1} H${r1(x + hw)} V${y2 - hh} H${r1(x + hx)} L${x} ${y2} L${r1(x - hx)} ${y2 - hh} H${r1(x - hw)} Z`;
  return <path d={d} fill={palette[tone]} fillOpacity={0.75} />;
}

/* 1. Cold start as a Gantt chart. */
const GX = 196, PER_MIN = 70;
const gx = (m: number) => r1(GX + m * PER_MIN);
const GANTT: { name: string; a: number; b: number; tone: Tone; dashed?: boolean; inside?: string; note?: string }[] = [
  { name: "get a GPU node", a: 0, b: 2, tone: "muted", dashed: true, note: "zero if a node is already free" },
  { name: "pull image", a: 2, b: 3, tone: "blue" },
  { name: "start process + CUDA init", a: 3, b: 3.3, tone: "plum" },
  { name: "load weights", a: 3.3, b: 5.5, tone: "ochre", inside: "141 GB (Llama 3 70B)" },
  { name: "warm-up: KV, compile, graphs", a: 5.5, b: 6, tone: "clay" },
];
function ColdStartGantt() {
  const rowY = (i: number) => 30 + i * 36;
  return (
    <Svg w={660} h={292} label="Gantt chart of a cold start: get a node, pull the image, start the process, load weights (the longest bar), warm up, then ready">
      {[0, 1, 2, 3, 4, 5, 6].map((m) => (
        <g key={m}>
          <line x1={gx(m)} y1={22} x2={gx(m)} y2={246} stroke={palette.line} strokeOpacity={0.35} strokeDasharray="2 4" />
          <Label x={gx(m)} y={264} size={11}>{m}</Label>
        </g>
      ))}
      <line x1={GX} y1={248} x2={gx(6.3)} y2={248} stroke={palette.line} />
      <Label x={gx(3)} y={284} size={11}>minutes since the autoscaler asked (illustrative)</Label>
      {GANTT.map((g, i) => (
        <g key={g.name}>
          <Label x={GX - 10} y={rowY(i) + 16} anchor="end" size={12} tone="ink">{g.name}</Label>
          <rect x={gx(g.a)} y={rowY(i)} width={r1((g.b - g.a) * PER_MIN)} height={24} rx={5}
            fill={g.dashed ? palette.sunken : palette[g.tone]} fillOpacity={g.dashed ? 1 : 0.6}
            stroke={palette[g.tone]} strokeWidth={1.3} strokeDasharray={g.dashed ? "5 4" : undefined} />
          {g.inside && <Label x={r1((gx(g.a) + gx(g.b)) / 2)} y={rowY(i) + 16} size={12} tone="ink" bold>{g.inside}</Label>}
          {g.note && <Label x={gx(g.b) + 8} y={rowY(i) + 16} anchor="start" size={11}>{g.note}</Label>}
        </g>
      ))}
      <Label x={GX - 10} y={rowY(5) + 16} anchor="end" size={12} tone="ink">health check passes</Label>
      <path d={`M${gx(6)} ${rowY(5) + 2} l10 10 l-10 10 l-10 -10 Z`} fill={palette.sage} stroke={palette.sage} />
      <Label x={gx(6) - 16} y={rowY(5) + 16} anchor="end" size={12} tone="sage" bold>ready: router sends traffic</Label>
    </Svg>
  );
}

/* 2. The storage ladder. Arrow width grows with the square root of bandwidth. */
const aw = (gbps: number) => r1(1.5 + 1.5 * Math.sqrt(gbps));
function StorageLadder() {
  const BX = 150, BW = 220, BH = 44;
  const ys = [30, 116, 202, 288, 374];
  const names = ["Object store (S3 / GCS)", "Node NIC (100 Gb/s)", "Local NVMe SSD", "CPU RAM"];
  const times: [string, Tone][] = [["≈ 12 min (one stream)", "ochre"], ["≈ 11 s (parallel streams)", "ochre"], ["≈ 20 s", "ochre"], ["< 1 s (4 GPUs at once)", "ochre"], ["already here: serving", "sage"]];
  return (
    <Svg w={640} h={432} label="A ladder from object store to NIC to NVMe to CPU RAM to four GPUs, with arrow widths showing bandwidth and the time to move 141 GB from each level">
      <Label x={460} y={18} anchor="start" size={12} tone="ink" bold>141 GB from here to HBM</Label>
      {names.map((n, i) => <Box key={n} x={BX} y={ys[i]} w={BW} h={BH} label={n} tone={i === 0 ? "teal" : "blue"} />)}
      {[0, 1, 2, 3].map((g) => <Box key={g} x={BX + g * 57} y={ys[4]} w={49} h={BH} label={`GPU ${g}`} sub="HBM" tone="clay" size={12} />)}
      {times.map(([t, tone], i) => <Label key={t} x={460} y={ys[i] + 27} anchor="start" size={12} tone={tone} bold={i === 0}>{t}</Label>)}
      {/* object store -> NIC: one stream vs parallel */}
      <FatArrow x={200} y1={ys[0] + BH} y2={ys[1]} w={aw(0.2)} tone="ochre" />
      <Label x={190} y={ys[0] + BH + 18} anchor="end" size={12} tone="ink">0.2 GB/s</Label>
      <Label x={190} y={ys[0] + BH + 33} anchor="end" size={11}>one stream</Label>
      <FatArrow x={320} y1={ys[0] + BH} y2={ys[1]} w={aw(12.5)} tone="ochre" />
      <Label x={334} y={ys[0] + BH + 18} anchor="start" size={12} tone="ink">12.5 GB/s</Label>
      <Label x={334} y={ys[0] + BH + 33} anchor="start" size={11}>parallel</Label>
      {/* NIC -> NVMe, NVMe -> RAM */}
      <FatArrow x={260} y1={ys[1] + BH} y2={ys[2]} w={aw(12.5)} tone="ochre" />
      <Label x={246} y={ys[1] + BH + 26} anchor="end" size={12} tone="ink">up to 12.5 GB/s</Label>
      <FatArrow x={260} y1={ys[2] + BH} y2={ys[3]} w={aw(7)} tone="ochre" />
      <Label x={246} y={ys[2] + BH + 26} anchor="end" size={12} tone="ink">7 GB/s (Gen4)</Label>
      {/* RAM -> 4 GPUs over PCIe */}
      {[0, 1, 2, 3].map((g) => <FatArrow key={g} x={BX + g * 57 + 24.5} y1={ys[3] + BH} y2={ys[4]} w={aw(50)} tone="ochre" />)}
      <Label x={140} y={ys[3] + BH + 18} anchor="end" size={12} tone="ink">PCIe Gen5</Label>
      <Label x={140} y={ys[3] + BH + 33} anchor="end" size={11}>≈ 50 GB/s each</Label>
    </Svg>
  );
}

/* 3. Three temperatures of a replica. */
function Chip({ x, y, w, label, tone, dim = false }: { x: number; y: number; w: number; label: string; tone: Tone; dim?: boolean }) {
  return (
    <g opacity={dim ? 0.35 : 1}>
      <rect x={x} y={y} width={w} height={22} rx={5} fill={palette[tone]} fillOpacity={0.6} stroke={palette[tone]} />
      <Label x={r1(x + w / 2)} y={y + 15} size={11} tone="ink" bold>{label}</Label>
    </g>
  );
}
function ReplicaCol({ x, title, tone, state, time, cost }: { x: number; title: string; tone: Tone; state: 0 | 1 | 2; time: string; cost: string }) {
  const W = 160;
  return (
    <g>
      <Label x={x + W / 2} y={20} size={14} tone={tone} bold>{title}</Label>
      <rect x={x} y={32} width={W} height={40} rx={8} fill={palette.card} stroke={palette.teal} strokeDasharray="4 3" opacity={state === 0 ? 1 : 0.5} />
      <Label x={x + 10} y={56} anchor="start" size={11}>object store</Label>
      <Chip x={x + 88} y={41} w={62} label="weights" tone="clay" dim={state !== 0} />
      <rect x={x} y={84} width={W} height={164} rx={10} fill="none" stroke={palette[tone]} strokeWidth={1.8} />
      <Label x={x + 10} y={102} anchor="start" size={11} tone="ink" bold>server</Label>
      <rect x={x + 10} y={110} width={W - 20} height={40} rx={6} fill={palette.sunken} stroke={palette.line} />
      <Label x={x + 18} y={134} anchor="start" size={11}>CPU RAM</Label>
      {state === 1 && <Chip x={x + 80} y={119} w={62} label="weights" tone="clay" />}
      <rect x={x + 10} y={160} width={W - 20} height={76} rx={6} fill={palette.sunken} stroke={palette.line} />
      <Label x={x + 18} y={178} anchor="start" size={11}>GPU HBM</Label>
      {state === 0 && <Label x={x + W / 2} y={212} size={11}>empty</Label>}
      {state === 1 && <>
        <rect x={x + 18} y={188} width={W - 36} height={38} rx={5} fill="none" stroke={palette.line} strokeDasharray="3 3" />
        <Label x={x + W / 2} y={211} size={11}>free, or another model</Label>
      </>}
      {state === 2 && <>
        <Chip x={x + 18} y={188} w={60} label="weights" tone="clay" />
        <Chip x={x + 82} y={188} w={60} label="KV cache" tone="plum" />
        <Label x={x + W / 2} y={228} size={11}>engine running</Label>
      </>}
      <Label x={x + W / 2} y={272} size={13} tone={tone} bold>{time}</Label>
      <Label x={x + W / 2} y={292} size={12}>idle cost: {cost}</Label>
    </g>
  );
}
function ReplicaStates() {
  return (
    <Svg w={660} h={304} label="Three replica states side by side: cold with weights only in the object store, sleeping with weights in CPU RAM, warm with weights and KV cache in GPU memory">
      <ReplicaCol x={10} title="Cold" tone="blue" state={0} time="minutes to serve" cost="storage only" />
      <ReplicaCol x={250} title="Sleeping" tone="ochre" state={1} time="about a second" cost="RAM, shared GPU" />
      <ReplicaCol x={490} title="Warm" tone="sage" state={2} time="serving now" cost="a whole GPU" />
      <Arrow x1={176} y1={170} x2={244} y2={170} />
      <Label x={210} y={146} size={11} tone="ink">download</Label>
      <Label x={210} y={160} size={11} tone="ink">+ load</Label>
      <Arrow x1={416} y1={170} x2={484} y2={170} />
      <Label x={450} y={146} size={11} tone="ink">PCIe</Label>
      <Label x={450} y={160} size={11} tone="ink">copy</Label>
    </Svg>
  );
}

/* 4. The autoscaling control loop. */
function ControlLoop() {
  const curve = (d: string, tone: Tone = "muted", w = 1.8) => <path d={d} fill="none" stroke={palette[tone]} strokeWidth={w} markerEnd="url(#arrow)" />;
  return (
    <Svg w={640} h={340} label="A loop of four boxes: replicas serve traffic, metrics, autoscaler compares to target, add or remove replicas; the last arrow is the slow cold start">
      <Box x={220} y={40} w={200} h={46} label="Replicas serve traffic" tone="clay" fill />
      <Box x={420} y={150} w={200} h={46} label="Metrics" sub="queue, KV usage, TTFT" tone="blue" fill />
      <Box x={220} y={260} w={200} h={46} label="Autoscaler" sub="compare to target, every 15 s" tone="plum" fill />
      <Box x={20} y={150} w={200} h={46} label="Add or remove replicas" tone="sage" fill />
      {curve("M424 63 Q520 63 520 144")}
      {curve("M520 198 Q520 283 426 283")}
      {curve("M216 283 Q120 283 120 202")}
      {curve("M120 146 Q120 63 214 63", "ochre", 3)}
      <circle cx={144} cy={84} r={15} fill={palette.card} stroke={palette.ochre} strokeWidth={2} />
      <line x1={144} y1={84} x2={144} y2={74} stroke={palette.ochre} strokeWidth={2} />
      <line x1={144} y1={84} x2={151} y2={88} stroke={palette.ochre} strokeWidth={2} />
      <Label x={62} y={36} size={12} tone="ochre" bold>cold start:</Label>
      <Label x={62} y={52} size={12} tone="ochre" bold>the slow part</Label>
      <Arrow x1={610} y1={63} x2={428} y2={63} tone="blue" />
      <Label x={540} y={52} size={12} tone="blue">incoming traffic</Label>
      <Label x={320} y={168} size={12}>the loop is only as fast</Label>
      <Label x={320} y={184} size={12}>as its slowest arrow</Label>
    </Svg>
  );
}

/* 5. Traffic vs capacity with a 4-minute and a 30-second cold start (same rules as the simulation above, 20% spare capacity). */
function lagSeries(coldMin: number) {
  const base = 40, start = 300, peak = 100, rampS = 300, head = 0.2, T = 1800;
  const lam = (t: number) => (t < start ? base : t < start + rampS ? base + ((peak - base) * (t - start)) / rampS : peak);
  let ready = Math.ceil((base * (1 + head)) / PER_REPLICA);
  const pending: number[] = [], cap: number[] = [], orders: number[] = [];
  for (let t = 0; t <= T; t++) {
    while (pending.length && pending[0] <= t) { pending.shift(); ready++; }
    if (t % 15 === 0) {
      const want = Math.ceil((lam(t) * (1 + head)) / PER_REPLICA);
      for (let k = ready + pending.length; k < want; k++) { pending.push(t + coldMin * 60); orders.push(t); }
    }
    cap.push(ready * PER_REPLICA);
  }
  return { lam, cap, firstOrder: orders[0] };
}
const LX = (t: number) => r1(56 + (t / 1800) * 570);
const LY = (v: number) => r1(250 - (v / 140) * 210);
function stairs(cap: number[]) {
  let d = `M${LX(0)} ${LY(cap[0])}`;
  for (let t = 1; t < cap.length; t++) if (cap[t] !== cap[t - 1]) d += ` H${LX(t)} V${LY(cap[t])}`;
  return d + ` H${LX(cap.length - 1)}`;
}
const SLOW = lagSeries(4), FAST = lagSeries(0.5);
function ScalingLagChart() {
  const { lam, cap, firstOrder } = SLOW;
  let up = "", down = "";
  for (let t = 0; t <= 1800; t += 5) {
    up += `${t ? " L" : "M"}${LX(t)} ${LY(lam(t))}`;
    down = ` L${LX(t)} ${LY(Math.min(lam(t), cap[t]))}` + down;
  }
  const arrive = firstOrder + 240;
  return (
    <Svg w={660} h={300} label="Line chart: traffic ramps from 40 to 100 requests per second; capacity with a 4-minute cold start lags behind, leaving a shaded backlog; capacity with a 30-second cold start follows closely">
      {[0, 50, 100].map((v) => (
        <g key={v}>
          <line x1={56} y1={LY(v)} x2={626} y2={LY(v)} stroke={palette.line} strokeOpacity={v ? 0.35 : 1} />
          <Label x={48} y={LY(v) + 4} anchor="end" size={11}>{v}</Label>
        </g>
      ))}
      <Label x={14} y={LY(140) + 4} anchor="start" size={11}>req/s</Label>
      {[0, 5, 10, 15, 20, 25, 30].map((m) => <Label key={m} x={LX(m * 60)} y={268} size={11}>{m}</Label>)}
      <Label x={LX(900)} y={290} size={11}>minutes</Label>
      <path d={up + down + " Z"} fill={palette.clay} fillOpacity={0.3} />
      <path d={up} fill="none" stroke={palette.blue} strokeWidth={2.2} />
      <path d={stairs(FAST.cap)} fill="none" stroke={palette.sage} strokeWidth={1.8} strokeDasharray="5 4" />
      <path d={stairs(cap)} fill="none" stroke={palette.sage} strokeWidth={2.4} />
      <Label x={LX(960)} y={LY(76)} anchor="start" size={12} tone="clay" bold>backlog builds here</Label>
      <line x1={LX(950)} y1={LY(79)} x2={LX(670)} y2={LY(88)} stroke={palette.clay} strokeWidth={1.2} />
      <path d={`M${LX(firstOrder)} ${LY(26)} V${LY(20)} H${LX(arrive)} V${LY(26)}`} fill="none" stroke={palette.ink} strokeWidth={1.2} />
      <Label x={r1((LX(firstOrder) + LX(arrive)) / 2)} y={LY(20) + 16} size={11} tone="ink">cold start = 4 min</Label>
      <g transform="translate(64 20)">
        <line x1={0} y1={0} x2={22} y2={0} stroke={palette.blue} strokeWidth={2.2} /><Label x={28} y={4} anchor="start" size={11}>traffic</Label>
        <line x1={90} y1={0} x2={112} y2={0} stroke={palette.sage} strokeWidth={2.4} /><Label x={118} y={4} anchor="start" size={11}>capacity, 4 min cold start</Label>
        <line x1={290} y1={0} x2={312} y2={0} stroke={palette.sage} strokeWidth={1.8} strokeDasharray="5 4" /><Label x={318} y={4} anchor="start" size={11}>capacity, 30 s cold start</Label>
      </g>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        It is 9:00 on a Monday. Traffic is climbing as people start work, and the autoscaler, the program that adds and removes replicas automatically,
        decides it needs four more. It asks for them at 9:01. They start answering requests at 9:07. For six minutes the existing replicas take all the
        extra load, queues grow, and time to first token climbs from half a second to ten.
      </p>
      <p>
        In <em>Capacity planning and cost</em> you saw that a fleet sized for the daily peak sits mostly idle at night, and that idle GPUs are expensive.
        The obvious fix is to grow and shrink the fleet with traffic. This chapter shows why that is harder for LLMs than for ordinary web servers: a new
        replica must move tens or hundreds of gigabytes onto its GPUs before it can say a word. You will follow one replica from &ldquo;please start&rdquo; to
        &ldquo;ready&rdquo;, compute how long each stage takes, learn the tricks that shrink the wait, and then see how an autoscaler should decide <em>when</em> to
        scale.
      </p>

      <h2>What happens when a replica starts</h2>
      <p>
        A <strong>cold start</strong> is everything that happens between deciding to add a replica and that replica serving its first request. A web server
        might cold-start in a second. An LLM replica goes through a longer list, and each step waits for the one before:
      </p>
      <ol>
        <li><strong>Get a machine.</strong> If no free GPU node exists, the cloud must provision one. That can take minutes, and at busy times the GPUs may
          not be available at all.</li>
        <li><strong>Pull the container image.</strong> Serving images bundle Python, PyTorch, CUDA libraries and the engine; they are often several gigabytes
          to over ten. If the node has not seen the image before, it downloads it.</li>
        <li><strong>Start the process.</strong> Import PyTorch, create a CUDA context on each GPU, set up communication between GPUs for tensor parallelism. Usually
          seconds to tens of seconds.</li>
        <li><strong>Load the weights.</strong> Find the model files, read them, and copy them into HBM. For big models this is the giant step.</li>
        <li><strong>Warm up.</strong> The engine runs a dummy batch to measure how much memory is left, allocates the KV cache in that space, and on many
          engines compiles kernels and captures CUDA graphs.</li>
        <li><strong>Pass the health check.</strong> The router (see <em>Request routing and load balancing</em>) only starts sending traffic once the replica
          answers its readiness probe.</li>
      </ol>
      <Figure title="Loading the weights takes the longest" caption="Notice that the ochre weight-loading bar dominates, and that every stage has to wait for the one before it. Times are illustrative.">
        <ColdStartGantt />
      </Figure>
      <p>
        Here is a rough budget for a 70B model on a fresh node. These are illustrative ranges; your numbers depend on your cloud, your storage and your engine.
      </p>
      <DataTable
        head={["Stage", "Typical time", "What sets it"]}
        rows={[
          ["Get a GPU node", "0 (already free) to several minutes", "cloud provisioning, GPU availability"],
          ["Pull container image", "seconds (cached) to a few minutes", "image size, registry speed, node cache"],
          ["Process start, CUDA init", "seconds to tens of seconds", "Python imports, number of GPUs"],
          ["Load weights", "seconds to many minutes", "model bytes ÷ slowest link (next section)"],
          ["Warm-up", "seconds to a minute or more", "memory profiling, compilation, CUDA graph capture"],
        ]}
      />

      <h2>Weight loading is a bandwidth problem</h2>
      <p>
        You already know the shape of this problem from Part A: moving bytes takes time, and the time is set by the slowest link. Loading weights is the same
        idea at a bigger scale:
      </p>
      <Tex block>{"t_{\\text{load}} \\approx \\frac{\\text{model bytes}}{\\text{bandwidth of the slowest link on the path}}"}</Tex>
      <p>
        The path usually runs from a remote <strong>object store</strong> (a cloud storage service such as S3 or GCS, reached over the network) to the node&apos;s
        local disk, into CPU memory, and finally over <strong>PCIe</strong> into each GPU&apos;s HBM. Each hop has very different speeds:
      </p>
      <DataTable
        head={["Hop", "Rough bandwidth", "Note"]}
        rows={[
          ["Object store, one download stream", "about 0.1–0.5 GB/s", "a single HTTP stream is slow"],
          ["Object store, many parallel streams", "up to the NIC: 100 Gb/s ≈ 12.5 GB/s", "split the file into ranges and read them all at once"],
          ["Local NVMe SSD", "about 7 GB/s (Gen4), about 14 GB/s (Gen5)", "per drive; several drives add up"],
          ["CPU memory → GPU over PCIe Gen5 x16", "about 64 GB/s theoretical, around 50 achievable", "each GPU has its own link"],
        ]}
      />
      <p>
        A worked example. Llama 3 70B in BF16 is about 141 GB. Download it with one stream at 0.2 GB/s and you wait 705 seconds, almost 12 minutes. Read it
        from a local NVMe drive at 7 GB/s: 20 seconds. If it is already in CPU memory and the replica uses 4 GPUs with tensor parallelism, each GPU needs only
        its quarter (35 GB) over its own PCIe link at about 50 GB/s: under a second. The same bytes, a thousand-fold range in time, depending only on where
        they start.
      </p>
      <Figure title="The slowest road sets the loading time" caption="Pick a model and where its weights start. Notice that the network or disk is almost always the bottleneck, not PCIe; and that FP8 halves the loading time, a bonus of quantization people often forget.">
        <LoadCalc />
      </Figure>
      <Figure title="Keep the weights close" caption="Notice that the higher up the ladder the weights start, the longer the wait: caching them lower down is the main trick. Arrow width grows with bandwidth (square-root scale).">
        <StorageLadder />
      </Figure>
      <Callout>
        Fast cold starts come from one idea: <strong>keep the weights as close to the GPU as you can afford</strong>, and move them with all the parallel
        bandwidth the hardware has.
      </Callout>

      <h2>Making weight loading fast</h2>
      <h3>Use a file format built for loading</h3>
      <p>
        Older PyTorch checkpoints were Python pickles: to load one, Python had to unpickle objects one at a time, which was slow (and unsafe, since a pickle
        can run code). The <strong>safetensors</strong> format, now the norm on Hugging Face, is a small JSON header followed by raw tensor bytes. A loader
        can memory-map the file and copy tensors straight out, with no parsing and no code execution.
      </p>
      <h3>Stream in parallel, straight to the GPU</h3>
      <p>
        A naive loader reads one tensor, copies it to the GPU, then reads the next. A streaming loader keeps many reads in flight from storage at once and
        overlaps them with the copies into HBM, so the network, the disk and PCIe all stay busy. vLLM supports several such loaders. One is the Run:ai Model
        Streamer, which can read directly from object storage:
      </p>
      <Code title="vLLM: stream weights with many concurrent reads (Run:ai Model Streamer)">{`# from local disk, 16 reads in flight
vllm serve /models/Llama-3.1-70B-Instruct \\
    --tensor-parallel-size 4 \\
    --load-format runai_streamer \\
    --model-loader-extra-config '{"concurrency":16}'

# or straight from an object store bucket
vllm serve s3://my-bucket/Llama-3.1-70B-Instruct \\
    --tensor-parallel-size 4 \\
    --load-format runai_streamer`}</Code>
      <p>
        Other options in the same spirit include CoreWeave&apos;s Tensorizer and NVIDIA&apos;s fastsafetensors. Research systems go further: ServerlessLLM
        (OSDI 2024) uses a loading-optimized checkpoint format and a multi-tier loader across GPU memory, CPU memory and SSD, and reports 10–200× lower
        latency than earlier serverless systems on its workloads.
      </p>
      <h3>Cache the weights close by</h3>
      <p>
        The biggest win is not downloading at all. Keep a copy on each node&apos;s local NVMe, pre-pull popular models and the container image onto nodes
        before they are needed, or let nodes fetch from each other over the fast datacenter network instead of all hitting the object store at once. When ten
        new replicas start together, ten parallel downloads of 141 GB from one bucket can be slower than you would guess; peer-to-peer distribution avoids that
        stampede.
      </p>
      <h3>Keep a sleeping replica</h3>
      <p>
        If the weights are already in CPU memory, waking a replica costs only the PCIe copy. vLLM&apos;s <strong>sleep mode</strong> does exactly this. At
        level 1 it moves the weights from HBM to CPU memory and throws away the KV cache, freeing most of the GPU (the docs say up to 90% or more) for
        something else, such as another model. Waking up copies the weights back. For Llama 3 8B that is 16 GB over a PCIe link at about 50 GB/s, roughly a
        third of a second in the ideal case. Level 2 discards the weights too, for cases like reinforcement learning where new weights arrive anyway.
      </p>
      <Code title="vLLM sleep mode (development endpoints)">{`VLLM_SERVER_DEV_MODE=1 vllm serve meta-llama/Llama-3.1-8B-Instruct --enable-sleep-mode

curl -X POST 'localhost:8000/sleep?level=1'   # weights → CPU RAM, KV cache dropped
curl -X POST 'localhost:8000/wake_up'         # weights back to HBM
curl 'localhost:8000/is_sleeping'`}</Code>
      <Figure title="Ready costs money, cold costs time" caption="Notice the trade-off: each step warmer serves sooner but costs more while it sits idle.">
        <ReplicaStates />
      </Figure>

      <h2>Warm-up: the part after loading</h2>
      <p>
        Weights in HBM are not the end. Recall from <em>Launch overhead and CUDA graphs</em> that a decode step launches hundreds of small kernels, and that
        engines record those launches once as a CUDA graph so they can replay them cheaply. Recording happens at startup, once for each of a set of batch
        sizes, and it typically takes several seconds to tens of seconds. Engines that use <code>torch.compile</code> also compile the model the first time,
        which can take longer still; vLLM caches the compiled result on disk so later starts on the same machine skip most of it. Finally the engine runs a
        test batch to measure peak memory and carves the rest of HBM into KV-cache blocks (see <em>Fragmentation and PagedAttention</em>).
      </p>
      <p>
        You can trade speed for startup time. vLLM&apos;s <code>--enforce-eager</code> flag skips CUDA graphs: the replica starts sooner, but each decode
        step pays the launch overhead you measured in Part C, so it serves more slowly for its whole life. That can make sense for a replica that will live a
        few minutes, and rarely for one that will live for days. Some platforms go further and snapshot a fully warmed-up process, GPU memory included, then
        restore that snapshot on a new machine instead of repeating the warm-up.
      </p>

      <Figure title="A warm-up pays off within minutes" caption="Drag to choose how long the replica lives."><WarmOrNot /></Figure>
      <Analogy title="Opening an extra checkout lane">
        <p>
          A supermarket can open another till when the lines get long, but someone has to walk over, log in, and load the cash drawer first. An LLM replica is a
          till whose cash drawer weighs 141 GB. The manager who waits until the lines are already long will always be late; the good one watches the door and
          opens lanes before the crowd reaches the tills. The analogy breaks in one place: a sleeping replica is like a till whose cashier is already standing
          there with the drawer in hand, a state a supermarket rarely bothers with.
        </p>
      </Analogy>

      <h2>Autoscaling: deciding when</h2>
      <p>
        An autoscaler is a control loop. Every few seconds it <strong>measures</strong> a signal, <strong>decides</strong> how many replicas the signal calls
        for, and <strong>acts</strong> by asking for more or fewer. In Kubernetes this is the Horizontal Pod Autoscaler (HPA), or KEDA, which can scale on
        almost any metric, including scaling to zero. Which signal to use matters more than anything else.
      </p>
      <Figure title="The loop is only as fast as a cold start" caption="Notice that the loop can only react as fast as its slowest arrow, the cold start that brings new replicas online.">
        <ControlLoop />
      </Figure>
      <h3>GPU utilization is the wrong signal</h3>
      <p>
        The tempting choice is &ldquo;GPU utilization&rdquo;, the number <code>nvidia-smi</code> shows. It is misleading. That number is the fraction of time any
        kernel was running on the GPU, not how much of the GPU&apos;s compute or bandwidth was used. A replica decoding a single request launches kernels back
        to back and shows close to 100%, even though it could serve 32 requests with each step only about half as long again (4.9 ms against 7.3 ms in the table of the last
        chapter). And memory usage is useless too: engines like vLLM grab most of HBM for the KV cache at startup, so memory looks 90% full whether the replica
        is busy or idle.
      </p>
      <h3>Better signals</h3>
      <p>Scale on signals that describe the work waiting or the latency users feel:</p>
      <DataTable
        head={["Signal", "Why it works", "Watch out for"]}
        rows={[
          [<code key="w">vllm:num_requests_waiting</code>, "requests queued and not yet in a batch: direct evidence of too little capacity", "near zero until you are already overloaded, so use a low threshold"],
          [<code key="r">vllm:num_requests_running</code>, "concurrency per replica; with Little's law it maps straight to traffic", "the right target depends on prompt lengths"],
          [<code key="k">vllm:kv_cache_usage_perc</code>, "memory pressure; near 1 means preemptions are coming", "long contexts fill it at low request counts"],
          ["TTFT p95", "exactly what users feel", "lags the cause, and is noisy at low traffic"],
        ]}
      />
      <p>A KEDA rule that scales a vLLM deployment on its queue, read from Prometheus, looks like this:</p>
      <Code title="KEDA ScaledObject: scale on queued requests (sketch)">{`apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata:
  name: llama-8b
spec:
  scaleTargetRef:
    name: llama-8b-vllm          # the Deployment running vLLM
  minReplicaCount: 2             # never fewer than 2: no cold start for the first users
  maxReplicaCount: 20
  cooldownPeriod: 600            # wait 10 minutes of calm before scaling in
  triggers:
  - type: prometheus
    metadata:
      serverAddress: http://prometheus.monitoring:9090
      query: sum(vllm:num_requests_waiting{model_name="llama-8b"})
      threshold: "4"             # aim for about 4 waiting requests per replica`}</Code>

      <h3>The lag is the enemy</h3>
      <p>
        Even with the right signal, new capacity arrives late: the time to notice (one or two measurement periods), plus the whole cold start. During that gap,
        all the extra traffic piles into the queue. A quick estimate: traffic rises from 40 to 100 requests per second over 5 minutes, the fleet starts with 5 replicas of 10 requests per second each, and a replica takes 4 minutes to start. The autoscaler notices the rise within seconds and orders more, but the first new replica arrives 4 minutes into the ramp, when traffic is already about 88 requests per second against a capacity of 50. Every second, 38 more requests join the queue, and the replicas ordered later arrive later still. The simulation below runs this story second by second.
      </p>
      <Figure title="A slow start builds a long queue" caption="Start with the defaults: a 4-minute cold start builds a queue of about 8,000 requests and makes the unluckiest users wait well over a minute. Now shorten the cold start to 30 seconds (a sleeping replica) and watch the queue vanish; or keep the slow start and raise the spare capacity instead. Each replica serves 10 req/s; the autoscaler checks every 15 s. Simulated, illustrative numbers.">
        <ScaleLag />
      </Figure>
      <Figure title="A quick start keeps up with the traffic" caption="Notice that the clay backlog is set by the cold start: with a 30-second start the dashed capacity hugs the traffic and almost nothing piles up. Same rules as the simulation above (20% spare capacity); illustrative.">
        <ScalingLagChart />
      </Figure>
      <p>You can fight the lag in four ways, and real fleets use all of them:</p>
      <ul>
        <li><strong>Make cold starts shorter</strong>: cached weights, streaming loaders, sleeping replicas, warm node pools that already have the image.</li>
        <li><strong>Keep headroom</strong>: scale on a target well below the limit (say, 60–70% of the concurrency a replica can take), so there is room to absorb
          the ramp while new replicas start. Headroom is paid for every hour, so it trades money for latency.</li>
        <li><strong>Predict</strong>: daily traffic is repetitive. Scale up at 8:45 because Mondays always rise at 9:00, rather than waiting to see it.</li>
        <li><strong>Shed and queue gracefully</strong>: when a burst outruns everything, the router&apos;s admission control (see <em>Request routing and load balancing</em>) can
          reject low-priority work early instead of letting every queue overflow.</li>
      </ul>

      <h3>Scaling in, and scaling to zero</h3>
      <p>
        Removing replicas needs care too. A replica in the middle of streaming a 2,000-token answer should finish it, so scale-in must <em>drain</em> a replica
        (stop sending new requests, wait for the running ones) before shutting it down. Removing a replica also throws away its prefix cache, which the router
        worked hard to exploit. And scaling in too eagerly causes flapping: shrink, then immediately grow again and pay another cold start. This is why
        autoscalers wait for a period of calm before scaling in (Kubernetes&apos; HPA waits 5 minutes by default; the KEDA rule above waits 10).
      </p>
      <p>
        <strong>Scaling to zero</strong>, running no replicas at all when there is no traffic, saves the most money and costs the most latency: the first user
        after a quiet spell waits for a full cold start. It suits rarely used models, fine-tuned variants and internal tools; for a customer-facing chat product,
        a minimum of one or two warm replicas is usually worth it. Many fine-tuned variants can also share one warm base model as LoRA adapters (see{" "}
        <em>Multi-LoRA serving</em>), which avoids most of these cold starts entirely.
      </p>
      <p>
        Disaggregated serving adds one more twist: prefill and decode workers can be scaled separately, because prompt-heavy and output-heavy traffic stress
        different pools (see <em>Disaggregated prefill and decode</em>). NVIDIA Dynamo&apos;s planner, for example, adjusts the numbers of prefill and decode
        workers against latency targets.
      </p>
      <Picture>
        <p>
          Picture a replica with a temperature. Cold: weights in a bucket somewhere, minutes away. Sleeping: weights in CPU memory, a second away. Warm: weights in
          HBM, serving now. Every degree warmer costs more money while idle and less time when traffic arrives. Autoscaling is choosing how many replicas to keep
          at each temperature, and moving them between temperatures before users notice.
        </p>
      </Picture>
      <Callout kind="warn" title="What this picture leaves out">
        In a busy region, GPUs may be unavailable: the autoscaler asks, and the cloud says no. Many teams therefore reserve capacity for their baseline and
        autoscale only the burst, or spill burst traffic to another region or provider. The simulation also assumes every replica is identical; in reality new
        replicas start with empty prefix caches and serve slightly slower until they warm up.
      </Callout>

      <Quiz
        q="A team autoscales on nvidia-smi GPU utilization with a target of 80%. Their replicas sit at 95–100% around the clock, so the autoscaler keeps adding replicas, yet queues are empty and latency is fine. What is going on?"
        choices={[
          "The GPUs are genuinely overloaded and need more replicas",
          "GPU utilization only says a kernel was running; a decode loop shows near 100% even at small batch, so it is a poor scaling signal",
          "The KV cache is too small",
          "The autoscaler checks too often",
        ]}
        answer={1}
        explain="nvidia-smi utilization is the fraction of time some kernel was active, not how much compute or bandwidth was used. A decoding engine keeps launching kernels even with a handful of requests, so it reads near 100%. Scale on queue length, concurrency, KV usage or TTFT instead."
      />
      <Quiz
        q="A replica of Llama 3 70B (BF16, 4 GPUs) downloads its 141 GB of weights from an object store with one stream at about 0.2 GB/s. Which change shortens the cold start the most?"
        choices={[
          "Upgrade from PCIe Gen4 to Gen5",
          "Use 8 GPUs instead of 4",
          "Read the weights from a local NVMe cache, or stream them with many parallel reads",
          "Turn off CUDA graphs",
        ]}
        answer={2}
        explain="The single download stream is the slowest link by far: 141 GB ÷ 0.2 GB/s ≈ 12 minutes. NVMe at about 7 GB/s takes about 20 s, and parallel streams can approach the NIC's speed. PCIe is already about 50 GB/s per GPU, and skipping CUDA graphs saves seconds while slowing every later token."
      />

      <Recap items={[
        <>A cold start is: get a node, pull the image, start the process, load the weights, warm up, pass the health check. For big models, weight loading dominates.</>,
        <>Loading time ≈ model bytes ÷ the slowest link. One object-store stream can take minutes; local NVMe takes seconds; CPU RAM to HBM over PCIe takes about a second.</>,
        <>Speed it up with safetensors, parallel streaming loaders, local caches, sleeping replicas (weights parked in CPU RAM), and fewer bytes (quantization).</>,
        <>Autoscale on queue length, concurrency, KV usage or TTFT, never on nvidia-smi utilization or memory used.</>,
        <>The cold start sets the autoscaler&apos;s lag; fight it with headroom, prediction, a warm minimum and graceful load shedding, and scale in slowly.</>,
      ]} />
      <p>Next: <em>Observability and debugging</em>, because a fleet that grows and shrinks by itself needs someone to notice when it is unwell, and to find out why.</p>
    </>
  );
}
