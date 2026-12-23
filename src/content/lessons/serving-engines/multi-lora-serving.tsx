"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, Arrow, Label, Svg, palette, type Tone,
} from "@/components/kit";
import { ThinStrips } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * Llama 3 8B shapes: (d_in + d_out) for each linear layer LoRA can attach to.
 * q 4096→4096, k 4096→1024, v 4096→1024, o 4096→4096; gate/up 4096→14336, down 14336→4096.
 * ------------------------------------------------------------------------- */
const LAYERS = 32;
const ATTN_SUM = (4096 + 4096) + (4096 + 1024) + (4096 + 1024) + (4096 + 4096); // 26,624
const MLP_SUM = 3 * (4096 + 14336); // 55,296
const BASE_BYTES = 16.06e9; // 8.03B params in BF16
const BW = 3.35e12; // H100 SXM HBM3

function adapterBytes(rank: number, all: boolean) {
  return rank * (ATTN_SUM + (all ? MLP_SUM : 0)) * LAYERS * 2;
}
const mb = (b: number) => `${(b / 1e6).toFixed(1)} MB`;

/* Widget 1: the size of one adapter. */
function AdapterSize() {
  const [rank, setRank] = useState(16);
  const [all, setAll] = useState<"attn" | "all">("attn");
  const b = adapterBytes(rank, all === "all");
  return (
    <div>
      <Choice value={all} onChange={setAll} options={[{ value: "attn", label: "Attention projections only (q, k, v, o)" }, { value: "all", label: "All linear layers (+ MLP)" }]} />
      <div className="mt-3"><Slider label="LoRA rank r" value={rank} min={4} max={128} step={4} onChange={setRank} /></div>
      <Stats items={[
        ["Adapter parameters", `${(b / 2 / 1e6).toFixed(1)} M`],
        ["Adapter size (BF16)", mb(b)],
        ["Base model (BF16)", "16.06 GB"],
        ["Adapter / base", `${((b / BASE_BYTES) * 100).toFixed(2)}%`],
      ]} />
    </div>
  );
}

/* Widget 2: extra bytes per decode step when a batch mixes adapters. */
function MixedBatchCost() {
  const [distinct, setDistinct] = useState(8);
  const [rank, setRank] = useState(16);
  const per = adapterBytes(rank, false);
  const extra = distinct * per;
  const baseMs = (BASE_BYTES / BW) * 1e3;
  const totMs = ((BASE_BYTES + extra) / BW) * 1e3;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Different adapters in this batch" value={distinct} min={1} max={64} onChange={setDistinct} />
        <Slider label="LoRA rank r" value={rank} min={8} max={64} step={8} onChange={setRank} />
      </div>
      <Stats items={[
        ["Base weights read", "16.06 GB"],
        ["Adapter weights read", extra >= 1e9 ? `${(extra / 1e9).toFixed(2)} GB` : mb(extra)],
        ["Decode step: base only → mixed", `${baseMs.toFixed(2)} → ${totMs.toFixed(2)} ms`],
        ["Extra time (ideal)", `+${(((totMs - baseMs) / baseMs) * 100).toFixed(1)}%`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Llama 3.1 8B in BF16 on an H100 (3.35 TB/s), adapters on q, k, v and o. &ldquo;Ideal&rdquo; assumes every byte streams at full bandwidth;
        real LoRA kernels are small and reach a lower share of peak, so measured overheads are larger.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure helpers. One colour per adapter, used in every figure below.
 * ------------------------------------------------------------------------- */
type Ad = "legal" | "shop" | "medical" | "travel" | "retail";
const AD: Record<Ad, Tone> = { legal: "clay", shop: "blue", medical: "sage", travel: "plum", retail: "teal" };
const CYCLE: Ad[] = ["legal", "shop", "medical", "travel", "retail"];

/** A small adapter card. */
function Card({ x, y, ad, w = 14, h = 22 }: { x: number; y: number; ad: Ad; w?: number; h?: number }) {
  return <rect x={x} y={y} width={w} height={h} rx={3} fill={palette[AD[ad]]} fillOpacity={0.55} stroke={palette[AD[ad]]} strokeWidth={1} />;
}

function NaiveVsShared() {
  const gpuH = 200, top = 52, scale = gpuH / 80; // px per GB
  return (
    <Svg w={660} h={318} label="Left: four GPUs each holding four 16 GB full fine-tunes, times 50 GPUs. Right: one GPU with a 16 GB base, thin adapters and a large free KV cache area">
      <Label x={150} y={22} size={13} tone="ink" bold>Full fine-tunes</Label>
      {[0, 1, 2, 3].map((g) => {
        const x = 14 + g * 64;
        return (
          <g key={g}>
            <rect x={x} y={top} width={56} height={gpuH} rx={6} fill="none" stroke={palette.line} strokeWidth={1.4} />
            {[0, 1, 2, 3].map((k) => {
              const c = g * 4 + k + 1, busy = k === 0;
              return (
                <g key={k} opacity={busy ? 1 : 0.35}>
                  <rect x={x + 4} y={top + gpuH - (k + 1) * 16 * scale + 2} width={48} height={16 * scale - 4} rx={4} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} />
                  <Label x={x + 28} y={top + gpuH - (k + 0.5) * 16 * scale} size={11} tone="ink" bold>16 GB</Label>
                  <Label x={x + 28} y={top + gpuH - (k + 0.5) * 16 * scale + 13} size={11}>cust {c}</Label>
                </g>
              );
            })}
            <Label x={x + 28} y={top + 22} size={11}>{g === 0 ? "GPU 1" : `GPU ${g + 1}`}</Label>
          </g>
        );
      })}
      <Label x={286} y={top + gpuH / 2} size={16} tone="muted" bold>…</Label>
      <Label x={150} y={top + gpuH + 22} size={12} tone="ink" bold>× 50 GPUs = 3.2 TB of weights</Label>
      <Label x={150} y={top + gpuH + 40} size={11}>faded = idle most of the time</Label>
      <line x1={318} y1={30} x2={318} y2={300} stroke={palette.line} strokeWidth={1} strokeDasharray="4 4" />
      <Label x={490} y={22} size={13} tone="ink" bold>LoRA</Label>
      <rect x={350} y={top} width={160} height={gpuH} rx={6} fill="none" stroke={palette.line} strokeWidth={1.4} />
      <Label x={430} y={top + 22} size={11}>one GPU, 80 GB</Label>
      <rect x={354} y={top + gpuH - 16 * scale + 2} width={152} height={16 * scale - 4} rx={4} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} />
      <Label x={430} y={top + gpuH - 8 * scale + 4} size={12} tone="ink" bold>base model 16 GB</Label>
      {Array.from({ length: 10 }).map((_, i) => (
        <rect key={i} x={354 + i * 15.2} y={top + gpuH - (16 + 5.4) * scale} width={14} height={5.4 * scale - 2} rx={2}
          fill={palette[AD[CYCLE[i % 5]]]} fillOpacity={0.6} />
      ))}
      <rect x={354} y={top + 30} width={152} height={gpuH - (16 + 5.4) * scale - 34} rx={4} fill={palette.blue} fillOpacity={0.08} stroke={palette.blue} strokeDasharray="4 3" />
      <Label x={430} y={top + 90} size={12} tone="blue" bold>free for KV cache</Label>
      <Label x={430} y={top + 106} size={11}>about 55 GB</Label>
      <line x1={510} y1={top + gpuH - 18.7 * scale} x2={528} y2={top + gpuH - 18.7 * scale} stroke={palette.muted} />
      <Label x={532} y={top + gpuH - 18.7 * scale - 4} anchor="start" size={11} tone="ink" bold>200 adapters,</Label>
      <Label x={532} y={top + gpuH - 18.7 * scale + 10} anchor="start" size={11}>~27 MB each</Label>
      <Label x={490} y={top + gpuH + 22} size={12} tone="ink" bold>16 GB + 5.4 GB</Label>
      <Label x={490} y={top + gpuH + 40} size={11}>heights drawn to scale</Label>
    </Svg>
  );
}

function LowRankShape() {
  const S = 200, y = 40;
  return (
    <Svg w={620} h={320} label="A 4096 by 4096 frozen matrix W next to the LoRA factors A (4096 by 16) and B (16 by 4096), drawn to scale">
      <rect x={30} y={y} width={S} height={S} rx={4} fill={palette.sunken} stroke={palette.muted} strokeWidth={1.5} />
      <Label x={130} y={y + S / 2 - 4} size={13} tone="ink" bold>W</Label>
      <Label x={130} y={y + S / 2 + 14} size={11}>4096 × 4096, frozen</Label>
      <Label x={130} y={y + S + 26} size={12} tone="ink" bold>16.8 M numbers</Label>
      <Label x={268} y={y + S / 2 + 8} size={26} tone="muted">+</Label>
      <rect x={306} y={y} width={2.5} height={S} fill={palette.clay} />
      <rect x={316} y={y - 10} width={S} height={2.5} fill={palette.clay} />
      <rect x={316} y={y} width={S} height={S} rx={4} fill="none" stroke={palette.clay} strokeWidth={1} strokeDasharray="5 4" />
      <Label x={322} y={y + 24} anchor="start" size={12} tone="clay" bold>B (16 × 4096)</Label>
      <Label x={322} y={y + 40} anchor="start" size={11}>the thin line on top</Label>
      <Label x={322} y={y + 70} anchor="start" size={12} tone="clay" bold>A (4096 × 16)</Label>
      <Label x={322} y={y + 86} anchor="start" size={11}>the thin line on the left</Label>
      <Label x={416} y={y + 140} size={11}>A·B fills this dashed square:</Label>
      <Label x={416} y={y + 156} size={11}>the same 4096 × 4096 shape as W</Label>
      <Label x={416} y={y + S + 26} size={12} tone="clay" bold>A·B: 131 K numbers</Label>
      <Label x={540} y={y + 90} anchor="start" size={11}>16 / 4096 of</Label>
      <Label x={540} y={y + 104} anchor="start" size={11}>the width:</Label>
      <Label x={540} y={y + 118} anchor="start" size={11}>to scale</Label>
      <Label x={310} y={y + S + 52} size={11}>128 times fewer numbers for the same shape (rank r = 16)</Label>
    </Svg>
  );
}

function MixedBatch() {
  const rows: { ad: Ad; name: string; y: number }[] = [
    { ad: "legal", name: "x₁ legal", y: 168 }, { ad: "shop", name: "x₂ shop", y: 222 }, { ad: "legal", name: "x₃ legal", y: 276 },
  ];
  const plusX = 486;
  return (
    <Svg w={640} h={316} label="Three requests share one base matrix multiply; each also passes through its own small A and B adapter matrices, and the two paths are added">
      <rect x={170} y={24} width={250} height={84} rx={10} fill={palette.sunken} stroke={palette.muted} strokeWidth={1.5} />
      <Label x={295} y={60} size={14} tone="ink" bold>x · W</Label>
      <Label x={295} y={80} size={11}>shared GEMM, W read once</Label>
      {rows.map((r) => {
        const c = palette[AD[r.ad]];
        return (
          <g key={r.name}>
            <rect x={14} y={r.y - 16} width={84} height={32} rx={6} fill={c} fillOpacity={0.2} stroke={c} />
            <Label x={56} y={r.y + 4} size={12} tone="ink" bold>{r.name}</Label>
            <Arrow x1={98} y1={r.y - 8} x2={176} y2={104} />
            <Arrow x1={98} y1={r.y} x2={190} y2={r.y} />
            <rect x={192} y={r.y - 15} width={62} height={30} rx={6} fill={c} fillOpacity={0.15} stroke={c} />
            <Label x={223} y={r.y + 4} size={11} tone="ink" bold>A_{r.ad}</Label>
            <Arrow x1={254} y1={r.y} x2={330} y2={r.y} />
            <Label x={292} y={r.y - 6} size={11}>16 numbers</Label>
            <rect x={332} y={r.y - 15} width={62} height={30} rx={6} fill={c} fillOpacity={0.15} stroke={c} />
            <Label x={363} y={r.y + 4} size={11} tone="ink" bold>B_{r.ad}</Label>
            <Arrow x1={394} y1={r.y} x2={plusX - 14} y2={r.y} />
            <Arrow x1={420} y1={66 + (r.y - 222) / 6} x2={plusX - 6} y2={r.y - 12} />
            <circle cx={plusX} cy={r.y} r={12} fill={palette.card} stroke={palette.ink} strokeWidth={1.4} />
            <Label x={plusX} y={r.y + 5} size={14} tone="ink" bold>+</Label>
            <Arrow x1={plusX + 12} y1={r.y} x2={548} y2={r.y} />
            <rect x={550} y={r.y - 16} width={78} height={32} rx={6} fill={c} fillOpacity={0.2} stroke={c} />
            <Label x={589} y={r.y + 4} size={12} tone="ink" bold>{r.name.replace("x", "y")}</Label>
          </g>
        );
      })}
      <Label x={20} y={128} anchor="start" size={11}>one batch, three rows</Label>
      <Label x={292} y={140} size={11} tone="clay">small, per request</Label>
    </Svg>
  );
}

function AdapterTiers() {
  const shelf = (x: number, y: number, w: number, h: number, title: string, n: number, sub: string) => (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={palette.card} stroke={palette.line} strokeWidth={1.4} />
      <Label x={x + 12} y={y + 18} anchor="start" size={12} tone="ink" bold>{title}</Label>
      <Label x={x + w - 12} y={y + 18} anchor="end" size={11}>{sub}</Label>
      {Array.from({ length: n }).map((_, i) => <Card key={i} x={x + 14 + i * 18} y={y + 28} ad={CYCLE[(i * 3 + 1) % 5]} />)}
      <Label x={x + 26 + n * 18} y={y + 44} anchor="start" size={14} bold>…</Label>
    </g>
  );
  return (
    <Svg w={660} h={306} label="Three tiers of adapter storage: four GPU slots, a CPU LRU cache of 32, and all 200 adapters on disk or object storage, with load times between them">
      <rect x={150} y={10} width={360} height={96} rx={10} fill={palette.card} stroke={palette.clay} strokeWidth={1.6} />
      <Label x={162} y={28} anchor="start" size={12} tone="ink" bold>GPU: 4 slots (max_loras)</Label>
      {(["legal", "shop", "medical", "travel"] as Ad[]).map((a, i) => <Card key={a} x={164 + i * 20} y={40} ad={a} w={16} h={26} />)}
      <Label x={202} y={86} size={11}>4 slots</Label>
      <rect x={260} y={38} width={110} height={56} rx={6} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} />
      <Label x={315} y={70} size={12} tone="ink" bold>base model</Label>
      <rect x={378} y={38} width={122} height={56} rx={6} fill={palette.blue} fillOpacity={0.1} stroke={palette.blue} />
      <Label x={439} y={70} size={12} tone="ink" bold>KV cache</Label>
      {shelf(80, 130, 500, 66, "CPU RAM: LRU cache (max_cpu_loras = 32)", 14, "")}
      {shelf(14, 228, 632, 66, "disk / object store: all 200 adapters", 22, "")}
      {/* upward loads on the right */}
      <Arrow x1={590} y1={226} x2={560} y2={200} tone="ochre" />
      <Label x={646} y={214} anchor="end" size={11} tone="ochre" bold>~4 ms (NVMe)</Label>
      <Arrow x1={540} y1={128} x2={505} y2={108} tone="ochre" />
      <Label x={548} y={118} anchor="start" size={11} tone="ochre" bold>~0.5–1 ms (PCIe)</Label>
      {/* a card moving up from CPU to GPU */}
      <rect x={470} y={112} width={14} height={14} rx={3} fill={palette[AD.retail]} fillOpacity={0.55} stroke={palette[AD.retail]} strokeDasharray="2 2" />
      {/* eviction down on the left */}
      <Arrow x1={170} y1={70} x2={120} y2={128} tone="muted" dashed />
      <rect x={118} y={78} width={14} height={20} rx={3} fill={palette[AD.travel]} fillOpacity={0.3} stroke={palette[AD.travel]} strokeDasharray="2 2" />
      <Label x={14} y={84} anchor="start" size={11} tone="ink" bold>evict the least</Label>
      <Label x={14} y={98} anchor="start" size={11} tone="ink" bold>recently used</Label>
    </Svg>
  );
}

function SchedulerTimeline() {
  const x0 = 150, cw = 96, h = 24;
  const sx = (s: number) => x0 + (s - 1) * cw;
  const rows: { name: string; ad: Ad; wait?: [number, number]; run: [number, number] }[] = [
    { name: "R1 legal", ad: "legal", run: [1, 5] },
    { name: "R2 shop", ad: "shop", run: [1, 2] },
    { name: "R3 legal", ad: "legal", run: [1, 5] },
    { name: "R4 medical", ad: "medical", wait: [2, 3], run: [4, 5] },
  ];
  const bar = (s0: number, s1: number, y: number, ad: Ad, op = 0.55) => (
    <rect x={sx(s0) + 2} y={y} width={(s1 - s0 + 1) * cw - 4} height={h} rx={5} fill={palette[AD[ad]]} fillOpacity={op} stroke={palette[AD[ad]]} />
  );
  return (
    <Svg w={640} h={300} label="Timeline of five scheduler steps: R4 waits two steps for a free adapter slot while slot 2 switches from shop to medical">
      <defs>
        <pattern id="lora-hatch" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={7} stroke={palette.sage} strokeWidth={2} />
        </pattern>
      </defs>
      {[1, 2, 3, 4, 5].map((s) => (
        <g key={s}>
          <line x1={sx(s)} y1={28} x2={sx(s)} y2={286} stroke={palette.line} strokeWidth={0.6} opacity={0.7} />
          <Label x={sx(s) + cw / 2} y={20} size={12} tone="ink" bold>step {s}</Label>
        </g>
      ))}
      <line x1={sx(6)} y1={28} x2={sx(6)} y2={286} stroke={palette.line} strokeWidth={0.6} opacity={0.7} />
      {rows.map((r, i) => {
        const y = 36 + i * 34;
        return (
          <g key={r.name}>
            <Label x={14} y={y + 16} anchor="start" size={12} tone="ink" bold>{r.name}</Label>
            {r.wait && (
              <g>
                <rect x={sx(r.wait[0]) + 2} y={y} width={(r.wait[1] - r.wait[0] + 1) * cw - 4} height={h} rx={5} fill="url(#lora-hatch)" stroke={palette.sage} strokeDasharray="4 3" />
                <rect x={sx(r.wait[0]) + 40} y={y + 4} width={112} height={16} rx={4} fill={palette.card} />
                <Label x={sx(r.wait[0]) + cw} y={y + 16} size={11} tone="ink" bold>waiting for slot</Label>
              </g>
            )}
            {bar(r.run[0], r.run[1], y, r.ad)}
          </g>
        );
      })}
      <line x1={14} y1={180} x2={626} y2={180} stroke={palette.line} strokeWidth={1} />
      <Label x={14} y={202} anchor="start" size={11}>adapter slots on the GPU</Label>
      <Label x={14} y={234} anchor="start" size={12} tone="ink" bold>GPU slot 1</Label>
      {bar(1, 5, 218, "legal", 0.3)}
      <Label x={sx(3)} y={234} size={11} tone="ink">legal</Label>
      <Label x={14} y={270} anchor="start" size={12} tone="ink" bold>GPU slot 2</Label>
      {bar(1, 2, 254, "shop", 0.3)}
      <Label x={sx(2)} y={270} size={11} tone="ink">shop</Label>
      <rect x={sx(3) + 2} y={254} width={cw - 4} height={h} rx={5} fill={palette.ochre} fillOpacity={0.15} stroke={palette.ochre} strokeDasharray="4 3" />
      <Label x={sx(3) + cw / 2} y={270} size={11} tone="ochre" bold>load medical</Label>
      <Label x={sx(3) + cw / 2} y={294} size={11} tone="ochre">(~1 ms)</Label>
      {bar(4, 5, 254, "medical", 0.3)}
      <Label x={sx(5)} y={270} size={11} tone="ink">medical</Label>
    </Svg>
  );
}

function AdapterRouting() {
  const env: Ad[] = ["legal", "shop", "medical", "travel", "legal", "retail"];
  const reps: { name: string; slots: Ad[]; load: number; y: number }[] = [
    { name: "replica 1", slots: ["legal", "shop"], load: 0.8, y: 20 },
    { name: "replica 2", slots: ["medical", "travel"], load: 0.7, y: 122 },
    { name: "replica 3", slots: ["legal", "medical"], load: 0.3, y: 224 },
  ];
  const target = (a: Ad, i: number): [number, number, boolean] => {
    if (a === "retail") return [2, 1, true];
    if (a === "legal") return i === 0 ? [0, 0, false] : [2, 0, false];
    const r = reps.findIndex((q) => q.slots.includes(a));
    return [r, reps[r].slots.indexOf(a), false];
  };
  return (
    <Svg w={660} h={326} label="Requests coloured by adapter go through a router that sends each one to a replica already holding that adapter; a new retail adapter goes to the least-loaded replica as a cold load">
      {env.map((a, i) => {
        const y = 30 + i * 46;
        return (
          <g key={i}>
            <rect x={14} y={y} width={44} height={28} rx={3} fill={palette[AD[a]]} fillOpacity={0.22} stroke={palette[AD[a]]} strokeWidth={1.3} />
            <path d={`M14 ${y} L36 ${y + 15} L58 ${y}`} fill="none" stroke={palette[AD[a]]} strokeWidth={1.2} />
            <Label x={64} y={y + 18} anchor="start" size={11} tone="ink">{a}</Label>
            <Arrow x1={110} y1={y + 14} x2={156} y2={160} />
          </g>
        );
      })}
      <rect x={160} y={116} width={150} height={88} rx={10} fill={palette.plum} fillOpacity={0.1} stroke={palette.plum} strokeWidth={1.5} />
      <Label x={235} y={146} size={13} tone="ink" bold>router</Label>
      <Label x={235} y={164} size={11}>knows which replica</Label>
      <Label x={235} y={178} size={11}>holds which adapter</Label>
      {reps.map((r) => (
        <g key={r.name}>
          <rect x={440} y={r.y} width={206} height={80} rx={10} fill={palette.card} stroke={palette.line} strokeWidth={1.4} />
          <Label x={452} y={r.y + 20} anchor="start" size={12} tone="ink" bold>{r.name}</Label>
          <Label x={634} y={r.y + 20} anchor="end" size={11}>busy {Math.round(r.load * 100)}%</Label>
          {r.slots.map((a, k) => (
            <g key={a}>
              <rect x={452 + k * 92} y={r.y + 32} width={84} height={34} rx={6} fill={palette[AD[a]]} fillOpacity={0.22} stroke={palette[AD[a]]} />
              <Label x={494 + k * 92} y={r.y + 54} size={11} tone="ink" bold>{a}</Label>
            </g>
          ))}
        </g>
      ))}
      {env.map((a, i) => {
        const [r, k, cold] = target(a, i);
        const ty = reps[r].y + 49;
        return <Arrow key={i} x1={310} y1={140 + i * 8} x2={cold ? 436 : 448 + k * 0} y2={cold ? ty + 22 : ty} tone={AD[a]} dashed={cold} />;
      })}
      <Label x={646} y={318} anchor="end" size={11} tone="teal" bold>retail: new adapter → cold load on the least-busy replica</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far every request in the batch has used the same weights. This chapter asks what happens when they should not: can one engine serve many slightly different models at once?
      </p>
      <p>
        Imagine you run a company that sells a writing assistant to law firms, hospitals and online shops. Each customer wants the model to use their own vocabulary,
        follow their own style guide and know their own products. So you fine-tune Llama 3.1 8B (train it a little more, on that customer&rsquo;s texts) two hundred times, once per customer. Now you have two hundred models. How many GPUs do you need to serve them?
      </p>
      <p>
        If each fine-tune is a full copy of the model, the answer is painful. If each is a <strong>LoRA adapter</strong>, the answer can be &ldquo;the same GPUs you would need for one model&rdquo;.
        This chapter explains why, and what a serving engine must do to make that true: share one base model, batch requests that use different adapters into the same forward pass,
        move adapters between disk, CPU and GPU, and schedule around them.
      </p>

      <h2>The problem: many models, few GPUs</h2>
      <p>
        Start with the naive plan: one full fine-tuned model per customer. Llama 3.1 8B in BF16 is about 16 GB of weights. Two hundred copies are 3.2 TB. An H100 has 80 GB,
        so even packing four copies per GPU with almost no room left for KV cache, you would need fifty GPUs.
      </p>
      <p>
        Worse, most of those GPUs would sit idle. Customer traffic is uneven: a few big customers send most requests, and the long tail sends a request every few minutes.
        Recall from <em>Why batching works</em> that decode speed comes from batching: one read of the weights serves every request in the batch. A model that sees one request a minute
        is always running at batch size one, paying the full 16 GB weight read for a single token. You would be buying fifty GPUs to run them at a few percent of their capacity.
      </p>
      <p>
        You could also keep one GPU and swap models in and out on demand. But loading 16 GB from a fast NVMe drive at about 7 GB/s takes over two seconds, far too slow to do for each request.
      </p>
      <Figure title="One base, hundreds of small add-ons" caption={<>Notice how small the adapters are next to the base: two hundred of them take a third of the space of one full copy, and most of the GPU stays free for KV cache.</>}>
        <NaiveVsShared />
      </Figure>

      <h2>LoRA in one page</h2>
      <p>
        LoRA, short for <em>low-rank adaptation</em> (Hu et al., 2021), is a cheap way to fine-tune. Instead of changing a big weight matrix <Tex>{"W"}</Tex> directly, you freeze it and learn a small
        correction made of two thin matrices, <Tex>{"A"}</Tex> and <Tex>{"B"}</Tex>:
      </p>

      <Figure title="The add-on is two thin strips" caption="Drag to turn. Lengths are to scale, but the thinnest strips are drawn slightly thicker so that you can see them."><ThinStrips /></Figure>
      <Tex block>{"W' = W + \\tfrac{\\alpha}{r}\\, A B, \\qquad W \\in \\mathbb{R}^{d_{in}\\times d_{out}},\\; A \\in \\mathbb{R}^{d_{in}\\times r},\\; B \\in \\mathbb{R}^{r\\times d_{out}}"}</Tex>
      <p>
        The number <Tex>{"r"}</Tex>, the <strong>rank</strong>, is small: typically 8 to 64. The factor <Tex>{"\\alpha/r"}</Tex> is a fixed scaling number chosen at training time.
        The idea is that the change fine-tuning needs is simple enough to describe with a few directions, even though <Tex>{"W"}</Tex> itself is huge.
      </p>
      <p>
        By hand, with rank 1: let <Tex>{"A"}</Tex> be the column (1, 2) and <Tex>{"B"}</Tex> the row (3, 4). Their product is a full 2 × 2 table, with rows (3, 4) and (6, 8). Two thin strips
        fill a whole square. At this size nothing is saved, 4 numbers against 4, but for a 1,000 × 1,000 square the strips hold 2,000 numbers and the square a million.
      </p>
      <p>
        Let us count, with real Llama 3 8B shapes. Its query projection is a 4096 × 4096 matrix: 16.8 million numbers. A rank-16 LoRA for it has <Tex>{"A"}</Tex> of 4096 × 16 and{" "}
        <Tex>{"B"}</Tex> of 16 × 4096, which is <Tex>{"16 \\times (4096 + 4096) = 131{,}072"}</Tex> numbers, under 1% of the original. Do the same for the key and value projections
        (4096 × 1024 each, because of grouped-query attention, recall <em>MHA, MQA and GQA</em>) and the output projection, in all 32 layers:
      </p>
      <DataTable
        head={["Layer (one of 32)", "Shape", "Full matrix", "Rank-16 LoRA"]}
        rows={[
          ["q_proj", "4096 × 4096", "16.8 M", "131 K"],
          ["k_proj", "4096 × 1024", "4.2 M", "82 K"],
          ["v_proj", "4096 × 1024", "4.2 M", "82 K"],
          ["o_proj", "4096 × 4096", "16.8 M", "131 K"],
          ["Per layer", "", "41.9 M", "426 K"],
          ["All 32 layers", "", "1.34 B", "13.6 M ≈ 27 MB in BF16"],
        ]}
      />
      <Figure title="Even a large adapter is small" caption="Change the rank and which layers get an adapter. Notice that even a rank-128 adapter on every linear layer stays a few percent of the base model. That is the whole economic case for multi-LoRA serving.">
        <AdapterSize />
      </Figure>
      <Figure title="Two thin strips make a full matrix" caption={<>Notice that A and B are drawn to scale and are barely visible lines, yet their product A·B fills the same 4096 × 4096 square as W.</>}>
        <LowRankShape />
      </Figure>

      <h2>The trick: share the base, add the small part</h2>
      <p>
        After training you could merge the adapter into the weights, computing <Tex>{"W' = W + \\tfrac{\\alpha}{r}AB"}</Tex> once, and serve <Tex>{"W'"}</Tex> like any model.
        That is the best choice if you serve only one fine-tune. But merging throws away the one property we need: that every customer&rsquo;s model is the <em>same</em> <Tex>{"W"}</Tex> plus a small difference.
      </p>
      <p>
        So multi-LoRA engines never merge. They use the distributive law to keep the two parts separate. For one token&rsquo;s input row <Tex>{"x"}</Tex>:
      </p>
      <Tex block>{"y = x W' = \\underbrace{x W}_{\\text{shared by everyone}} + \\underbrace{\\tfrac{\\alpha}{r}\\,(x A)\\,B}_{\\text{this request's adapter}}"}</Tex>
      <p>
        The first term is the same for every request, whatever adapter it uses. That means it can be one big batched GEMM over all requests, exactly as if no adapters existed.
        The second term is small and different per request. Notice the brackets: we first compute <Tex>{"xA"}</Tex>, a tiny vector of just <Tex>{"r"}</Tex> numbers, then multiply by <Tex>{"B"}</Tex>.
        We never build the big <Tex>{"AB"}</Tex> matrix.
      </p>
      <h3>A worked batch of three requests</h3>
      <p>
        Suppose one decode step has three requests: request 1 is from the law firm (adapter <em>legal</em>), request 2 from the shop (adapter <em>shop</em>), request 3 from another law-firm user (adapter <em>legal</em> again).
        For the query projection in one layer, the engine does:
      </p>
      <ol>
        <li><strong>One shared GEMM:</strong> stack the three input rows into a 3 × 4096 matrix and multiply by <Tex>{"W_q"}</Tex>. Cost: reading <Tex>{"W_q"}</Tex> once, 33.6 MB in BF16, for all three.</li>
        <li><strong>Shrink, per adapter:</strong> rows 1 and 3 multiply by <Tex>{"A_{legal}"}</Tex>, row 2 by <Tex>{"A_{shop}"}</Tex>. Each gives 16 numbers per row.</li>
        <li><strong>Expand, per adapter:</strong> rows 1 and 3 multiply their 16 numbers by <Tex>{"B_{legal}"}</Tex>, row 2 by <Tex>{"B_{shop}"}</Tex>, giving 4096 numbers each, scaled by <Tex>{"\\alpha/r"}</Tex>.</li>
        <li><strong>Add</strong> each row&rsquo;s correction to its row of the shared result.</li>
      </ol>
      <p>
        The arithmetic of the extra part is tiny. Per token, the base multiply costs <Tex>{"2 \\times 4096 \\times 4096 \\approx 33.6"}</Tex> MFLOP and the rank-16 adapter costs{" "}
        <Tex>{"2 \\times 16 \\times (4096 + 4096) \\approx 0.26"}</Tex> MFLOP, under 1% more.
      </p>
      <Figure title="One base pass, separate small paths" caption={<>Notice that the expensive grey box is shared by all three rows; only the small A and B boxes differ per request, and the two paths meet at the + circles.</>}>
        <MixedBatch />
      </Figure>
      <Analogy title="One printing press, many stamps">
        <p>
          Think of a print shop that prints the same newsletter for two hundred companies. The big press prints the shared pages for everyone in one run. Afterwards, each copy gets a small
          rubber stamp with that company&rsquo;s logo and a note. The press is the expensive part and is shared; the stamps are cheap and kept in a drawer. Swapping stamps takes seconds; building a second press for each customer would be absurd.
          The analogy fits closely: the press is <Tex>{"xW"}</Tex>, the stamps are the adapters. It breaks only in that the &ldquo;stamp&rdquo; is applied in every layer, not once at the end.
        </p>
      </Analogy>

      <h2>The kernel problem: many small, different multiplies</h2>
      <p>
        Under 1% extra arithmetic sounds free, but on a GPU it is not automatically so. The naive code loops over adapters, launching one small matrix multiply per adapter per layer.
        With 20 adapters in a batch, 32 layers and several projections each, that is thousands of tiny kernel launches per step, and you know from <em>Launch overhead and CUDA graphs</em> how badly that goes.
      </p>
      <p>
        The fix is a special kernel that does all of a layer&rsquo;s adapter multiplies in one launch. The research systems gave these kernels names:
      </p>
      <ul>
        <li><strong>Punica</strong> (Chen et al., 2023) introduced <strong>SGMV</strong>, &ldquo;segmented gather matrix-vector multiplication&rdquo;. The engine sorts the batch so that requests with the same adapter are next to each other (a <em>segment</em>),
          and the kernel gathers each segment&rsquo;s <Tex>{"A"}</Tex> and <Tex>{"B"}</Tex> by pointer and multiplies, all in one launch. Punica reported up to 12 times the throughput of the serving systems of the time on mixed-adapter traffic.</li>
        <li><strong>S-LoRA</strong> (Sheng et al., 2023) used similar batched kernels, plus a memory manager covered below, and served thousands of adapters on one GPU with up to 4 times the throughput of vLLM and Hugging Face PEFT at the time.</li>
      </ul>
      <p>
        vLLM&rsquo;s LoRA support grew from Punica&rsquo;s kernels, and SGLang and TensorRT-LLM have their own versions. The kernels have two inputs besides the activations: a table of adapter weight pointers,
        and a small per-token index saying which adapter each row uses. That index works just like the block table and slot mapping you met in <em>Inside a serving engine</em>: data that tells one big kernel how to treat each row differently.
      </p>
      <h3>What it costs in a memory-bound decode step</h3>
      <p>
        Recall that a decode step is set by bytes, not FLOPs (<em>Why decode is memory-bound</em>). The base model is read once per step no matter what. Each <em>distinct</em> adapter in the batch adds its own weights to that read,
        but two requests sharing an adapter read it only once. So the cost grows with the number of different adapters in the batch, not the number of requests.
      </p>
      <Figure title="Many small adapters cost little" caption="Drag the number of different adapters in one batch. Notice that eight rank-16 adapters add only about 1.4% to the bytes of a decode step, while 64 rank-64 adapters add over 40%. Distinct adapters, not requests, are what cost you.">
        <MixedBatchCost />
      </Figure>
      <p>
        Real overheads are larger than this ideal, because a rank-16 multiply is too small to stream memory at full speed, and the kernel must pad every adapter up to the largest rank allowed.
        That is why engines ask you to set a maximum rank: it decides the shape of the buffers and the work for every adapter, so serving one rank-64 adapter can slow down every rank-8 adapter in the same batch.
      </p>

      <h2>Where adapters live: GPU slots, CPU cache, disk</h2>
      <p>
        Two hundred adapters of 27 MB are 5.4 GB. That would fit on an 80 GB GPU, but every gigabyte spent on adapters is a gigabyte not spent on KV cache, which is what lets you batch more requests.
        And with two thousand adapters, or rank-64 adapters on every layer, they no longer fit. So engines use a small hierarchy, like the memory hierarchy of <em>Memory hierarchy and the von Neumann bottleneck</em>:
      </p>
      <DataTable
        head={["Where", "Holds", "Time to bring a 27 MB adapter to the GPU"]}
        rows={[
          ["GPU memory: a fixed number of slots", "The adapters the current batches can use", "Already there"],
          ["CPU memory: an LRU cache", "Recently used adapters", "About 0.5–1 ms over PCIe Gen5 x16 (about 64 GB/s peak per direction, often 40–55 GB/s in practice)"],
          ["Local NVMe disk", "Every adapter this server knows", "About 4 ms at 7 GB/s, plus file opening"],
          ["Object storage or a model hub", "Every adapter that exists", "Tens to hundreds of milliseconds, depending on the network"],
        ]}
      />
      <p>
        Compare these times with swapping a whole 16 GB model, which took over two seconds from disk. Adapters are small enough that loading one on demand costs about as much as a few decode steps.
        Popular adapters stay in GPU slots, the long tail waits in CPU memory, and a cold adapter costs one load and then stays cached.
      </p>
      <Figure title="Keep the busy adapters close" caption={<>Notice that this is a cache hierarchy, with adapters in place of cache lines: a few on the GPU, more in CPU RAM, all of them on disk, and the least recently used one evicted.</>}>
        <AdapterTiers />
      </Figure>
      <p>
        S-LoRA added one more idea: <strong>unified paging</strong>. Instead of a separate fixed region for adapters, it cuts adapter weights into the same kind of pages as the KV cache and keeps both in one pool.
        When traffic uses few adapters, the KV cache gets nearly all the memory; when it uses many, adapters take more. It is PagedAttention&rsquo;s idea (<em>Fragmentation and PagedAttention</em>) applied to a second kind of data.
      </p>

      <h2>Scheduling around adapters</h2>
      <p>
        Adapters add a new rule to the scheduler from <em>Inside a serving engine</em>. Besides the token budget and free KV blocks, a request can join a batch only if its adapter is in a GPU slot,
        and the number of distinct adapters in one batch is capped (in vLLM, <code>max_loras</code>). Here is a small scenario with two slots.
      </p>
      <DataTable
        head={["Step", "Waiting requests (adapter)", "GPU slots", "What the scheduler does"]}
        rows={[
          ["1", "R1 (legal), R2 (shop), R3 (legal)", "legal, shop", "All three run: two distinct adapters fit in two slots."],
          ["2", "R4 (medical) arrives", "legal, shop", "R4 must wait: both slots are in use by running requests. The engine starts copying medical from CPU memory."],
          ["3", "R2 finishes", "legal, (free)", "The shop slot is now unused. medical is loaded into it."],
          ["4", "R4 (medical)", "legal, medical", "R4 joins the batch. Its wait was one or two steps, not seconds."],
        ]}
      />
      <Figure title="A request waits for an adapter slot" caption={<>Notice that R4 waits because both adapter slots are taken, not because the GPU is out of compute. The load itself takes about a millisecond.</>}>
        <SchedulerTimeline />
      </Figure>
      <p>
        This creates real trade-offs. A larger <code>max_loras</code> means fewer waits but bigger buffers, more padding work and less KV memory. A scheduler that always picks the oldest request can thrash,
        loading and evicting adapters every step; one that groups requests by adapter batches better but can starve a rare adapter. Production systems add fairness rules, like the per-customer
        quotas of <em>Scheduling, queues and SLOs</em>.
      </p>
      <Quiz
        q="A batch has 64 requests. In case 1 they all use the same adapter; in case 2 they use 64 different adapters. All adapters are rank 16 and already on the GPU. Which statement is right?"
        choices={[
          "Both cases cost the same, because the FLOPs are the same",
          "Case 2 reads 64 adapters' weights instead of one, so its decode step moves more bytes and is slower",
          "Case 1 is slower because one adapter must be read 64 times",
          "Case 2 is impossible: an engine can only use one adapter per batch",
        ]}
        answer={1}
        explain="The FLOPs are indeed the same, but decode is memory-bound. A shared adapter is read once and reused by all 64 rows, just like the base weights. With 64 different adapters, 64 sets of weights must be read, about 1.7 GB extra for rank-16 attention adapters on Llama 3 8B, which adds roughly 10% to a 4.8 ms step even in the ideal case."
      />

      <h2>Prefix caching and routing: the adapter is part of the key</h2>
      <p>
        Here is a subtle consequence. Suppose all two hundred customers use the same 1,500-token system prompt. Can the prefix cache from <em>Prefix and radix caching</em> share its KV blocks between them?
      </p>
      <p>
        Usually not. If the adapter touches the key and value projections, then the same token produces <em>different</em> K and V vectors under different adapters, because <Tex>{"k = x(W_k + \\tfrac{\\alpha}{r}A_kB_k)"}</Tex>.
        Even when only q and o are adapted, the outputs of the first layer differ, so every later layer&rsquo;s K and V differ too. A cached block is only valid for the adapter that produced it.
        Engines therefore include the adapter&rsquo;s ID in the hash of each cached block, and identical prompts under different adapters get separate cache entries.
      </p>
      <p>
        The same idea applies when one server is not enough and you run several copies of it, called <strong>replicas</strong>. It pays to send requests for the same adapter to the same replicas, where the adapter is already in a GPU slot
        and its prefixes are already cached. This is called <strong>adapter-affinity routing</strong>. You will see how requests are shared out between replicas in <em>Request routing and load balancing</em>.
      </p>
      <Figure title="Send each request where its adapter lives" caption={<>Notice that each request goes to a replica that already holds its colour, so no load is needed; only the new retail adapter pays a cold load, on the least-busy replica.</>}>
        <AdapterRouting />
      </Figure>

      <h2>In practice</h2>
      <p>
        In vLLM, each adapter appears to the client as a separate model name. The client picks a fine-tune by setting <code>model</code>, nothing else changes:
      </p>
      <Code title="serve one base model with several adapters (vLLM)">{`vllm serve meta-llama/Llama-3.1-8B-Instruct \\
    --enable-lora \\
    --lora-modules legal=./adapters/legal shop=./adapters/shop \\
    --max-loras 4 \\
    --max-lora-rank 32 \\
    --max-cpu-loras 64

curl http://localhost:8000/v1/completions -H "Content-Type: application/json" \\
  -d '{"model": "legal", "prompt": "Summarise clause 4.2:", "max_tokens": 120}'`}</Code>
      <p>
        <code>--max-loras</code> is the number of distinct adapters one batch may use (the GPU slots), <code>--max-lora-rank</code> sets the padded rank of the buffers, and <code>--max-cpu-loras</code> sizes the CPU cache.
        New adapters can be added while the server runs by POSTing to <code>/v1/load_lora_adapter</code>, after setting <code>VLLM_ALLOW_RUNTIME_LORA_UPDATING=True</code>; the vLLM docs warn this has security risks,
        since it lets clients make the server load files. SGLang offers the same with <code>--lora-paths</code> and <code>--max-loras-per-batch</code>, TensorRT-LLM supports multi-LoRA too, and
        LoRAX (from Predibase) is a server built entirely around serving many adapters.
      </p>
      <Picture>
        <p>
          Picture one large base model in the middle of the GPU, read once per step by everyone. Around it sits a small rack of adapter slots, and beside each request in the batch is a tag
          naming its slot. Every layer does one big shared multiply, then a quick small one per tag. Adapters flow up from disk to CPU to GPU slots as traffic changes, like data through a cache.
        </p>
      </Picture>
      <Callout>
        Multi-LoRA serving works because <Tex>{"x(W + AB) = xW + (xA)B"}</Tex>: the big shared term is batched across every customer, and the small per-customer term costs well under 1% of the FLOPs.
        What really costs you is bytes: each <em>distinct</em> adapter in a batch adds its weights to a memory-bound decode step.
      </Callout>
      <Callout kind="warn" title="Pitfalls">
        <ul>
          <li><strong>One very busy adapter</strong> may deserve its own deployment with the adapter merged, which removes the LoRA overhead entirely.</li>
          <li><strong>The base must match exactly.</strong> An adapter trained on Llama 3.1 8B Instruct is wrong on Llama 3.1 8B base or on a different quantization; it will load and produce worse text without an error.</li>
          <li><strong>Mixed ranks</strong> are padded to the maximum rank, so one large-rank adapter can slow all the small ones.</li>
          <li><strong>Quantized bases</strong> (for example FP8 or AWQ weights) work, with the adapter kept in BF16; quality should be checked, since the adapter was usually trained against the unquantized base.</li>
        </ul>
      </Callout>
      <Quiz
        q="Two customers send the same 2,000-token system prompt, each through their own LoRA adapter that targets q, k, v and o. Why can't the engine reuse one customer's cached KV blocks for the other?"
        choices={[
          "Prefix caching is turned off when LoRA is enabled",
          "The adapters change the key and value projections (and every layer's input after the first), so the same tokens produce different K and V vectors",
          "KV blocks are private to each user for security",
          "The prompts are tokenized differently",
        ]}
        answer={1}
        explain="KV cache entries are the outputs of the K and V projections. Different adapters mean different projections, so the cached numbers belong to one adapter only. Engines put the adapter ID into the cache key so they never mix them up."
      />
      <Recap items={[
        <>Full fine-tunes cost a whole model each (16 GB for an 8B model); a LoRA adapter is two thin matrices per layer, about 27 MB at rank 16 on the attention projections of Llama 3 8B.</>,
        <>Engines keep adapters unmerged and compute <Tex>{"xW + (xA)B"}</Tex>: one shared GEMM for the whole batch, plus a tiny per-request correction.</>,
        <>Special batched kernels (Punica&rsquo;s SGMV, S-LoRA&rsquo;s) do all adapters of a layer in one launch, using a per-token adapter index.</>,
        <>In memory-bound decode the cost grows with the number of distinct adapters in a batch; engines cap it (<code>max_loras</code>) and cache adapters in GPU slots, CPU memory and disk.</>,
        <>Cached KV is only valid for the adapter that produced it, so the adapter ID is part of the prefix-cache key, and routers send each adapter&rsquo;s traffic to replicas that already hold it.</>,
      ]} />
      <p>
        That completes serving on one GPU: you can now follow a request through a whole engine, force its answer into a shape, and give each customer their own version of the model.
      </p>
      <p>Next: <em>NVLink, NVSwitch and MIG</em>, because many models do not fit on one GPU, so we first need wires that let several GPUs work together.</p>
    </>
  );
}
