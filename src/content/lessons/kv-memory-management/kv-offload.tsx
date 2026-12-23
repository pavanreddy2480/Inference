"use client";
import { useState } from "react";
import {
  Bars, Callout, Choice, Code, DataTable, Figure, Slider, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, Svg, Label, Arrow, palette, type Tone,
} from "@/components/kit";
import { CacheBox } from "@/components/figures/solids";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Models. kv = bytes of KV per token (BF16/FP16), active = parameters used per token,
 * attn = L × H × (d_qk + d_v), so causal attention FLOPs for an n-token prefill ≈ n² × attn.
 * ------------------------------------------------------------------------- */
type M = "8b" | "70b" | "dsv3";
const MODELS: Record<M, { name: string; active: number; kv: number; attn: number; gpus: number; note: string }> = {
  "8b": { name: "Llama 3 8B", active: 8.03e9, kv: 131072, attn: 32 * 32 * 256, gpus: 1, note: "1 GPU, GQA with 8 KV heads: 128 KiB per token" },
  "70b": { name: "Llama 3 70B", active: 70.6e9, kv: 327680, attn: 80 * 64 * 256, gpus: 8, note: "8 GPUs, GQA with 8 KV heads: 320 KiB per token" },
  dsv3: { name: "DeepSeek-V3", active: 37e9, kv: 61 * 576 * 2, attn: 61 * 128 * 320, gpus: 8, note: "8 GPUs, MLA latent of 512 + 64: about 69 KiB per token" },
};
const EFF = 0.55 * 989e12; // achieved prefill FLOP/s per H100-class GPU (assumption: 55% of dense BF16 peak)

/* Per-GPU link bandwidths actually achievable (approximate). */
const TIERS: { key: string; label: string; bw: number; tone: Tone }[] = [
  { key: "c2c", label: "CPU memory over NVLink-C2C (GH200)", bw: 450e9, tone: "sage" },
  { key: "pcie", label: "CPU memory over PCIe 5.0 x16", bw: 50e9, tone: "ochre" },
  { key: "net", label: "Remote cache over a 400 Gb/s NIC", bw: 45e9, tone: "plum" },
  { key: "ssd", label: "Local NVMe SSD (one per GPU)", bw: 7e9, tone: "blue" },
];

function fmtMs(ms: number) {
  if (ms >= 10000) return `${(ms / 1000).toFixed(0)} s`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`;
  if (ms >= 10) return `${ms.toFixed(0)} ms`;
  return `${ms.toFixed(1)} ms`;
}

/* ----------------------------------------------------------------------------
 * The one interactive figure: load or recompute?
 * ------------------------------------------------------------------------- */
function LoadOrRecompute() {
  const [m, setM] = useState<M>("8b");
  const [ctx, setCtx] = useState(8192);
  const md = MODELS[m];
  const bytes = ctx * md.kv;
  const flops = 2 * md.active * ctx + ctx * ctx * md.attn;
  const recomputeMs = (flops / (EFF * md.gpus)) * 1000;
  const items = [
    { label: "Recompute (prefill again)", value: recomputeMs, tone: "clay" as Tone, note: `${(flops / 1e12).toFixed(0)} TFLOP` },
    ...TIERS.map((t) => ({ label: `Load: ${t.label}`, value: (bytes / (t.bw * md.gpus)) * 1000, tone: t.tone })),
  ];
  const ratio = (2 * md.active) / md.kv; // FLOPs per KV byte, linear part only
  const breakEven = EFF / ratio; // per-GPU bandwidth at which loading equals recomputing (short context)
  return (
    <div>
      <Choice label="Model" value={m} onChange={setM} options={[{ value: "8b", label: "Llama 3 8B" }, { value: "70b", label: "Llama 3 70B" }, { value: "dsv3", label: "DeepSeek-V3" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Cached context" value={ctx} min={1024} max={131072} step={1024} onChange={setCtx} format={(v) => `${(v / 1024).toFixed(0)}K tok`} />
      </div>
      <Bars log items={items} format={fmtMs} />
      <Stats items={[
        ["KV to move", bytes >= 1e9 ? `${(bytes / 1e9).toFixed(2)} GB` : `${(bytes / 1e6).toFixed(0)} MB`],
        ["FLOPs per KV byte", `${(ratio / 1000).toFixed(0)}k`],
        ["Break-even link, per GPU", `${(breakEven / 1e9).toFixed(1)} GB/s`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        {md.note}. Recompute assumes 55% of 989 TFLOP/s per GPU and includes causal attention; loads assume the bandwidth per GPU shown, fully used.
        Log scale: every bar shorter than the clay one is a faster way back. Break-even ignores attention, so at long context loading wins by even more.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static diagrams. `Tier` draws every labelled memory bar / state box.
 * ------------------------------------------------------------------------- */
function Tier({ x, y, w, h, tone, title, sub, dashed = false, strong = false }: {
  x: number; y: number; w: number; h: number; tone: Tone; title: string; sub?: string; dashed?: boolean; strong?: boolean;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={7} fill={palette[tone]} fillOpacity={strong ? 0.3 : 0.15} stroke={palette[tone]} strokeWidth={1.5} strokeDasharray={dashed ? "5 4" : undefined} />
      <text x={+(x + w / 2).toFixed(1)} y={+(y + h / 2 + (sub ? -3 : 4)).toFixed(1)} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{title}</text>
      {sub && <text x={+(x + w / 2).toFixed(1)} y={+(y + h / 2 + 12).toFixed(1)} textAnchor="middle" fontSize={11} fill={palette.muted}>{sub}</text>}
    </g>
  );
}

const LADDER: { name: string; cap: string; bytes: number; bw: [string, string?]; tok: string; tone: Tone }[] = [
  { name: "GPU HBM", cap: "640 GB", bytes: 640e9, bw: ["3.35 TB/s per GPU"], tok: "1.4 M", tone: "clay" },
  { name: "CPU DRAM", cap: "2 TB", bytes: 2e12, bw: ["≈ 50 GB/s per GPU (PCIe)", "≈ 450 GB/s on GH200"], tok: "6 M", tone: "ochre" },
  { name: "Local NVMe", cap: "30 TB", bytes: 30e12, bw: ["≈ 7 GB/s per drive"], tok: "90 M", tone: "blue" },
  { name: "Remote pool", cap: "hundreds of TB", bytes: 300e12, bw: ["≈ 50 GB/s per", "400 Gb/s NIC"], tok: "billions", tone: "plum" },
];
function MemoryLadder() {
  const X = 60, RH = 40, GAP = 22, Y0 = 40;
  const wOf = (b: number) => +(110 + (Math.log10(b) - Math.log10(640e9)) * 90).toFixed(1);
  return (
    <Svg w={700} h={278} label="Four memory tiers of one inference server, from GPU HBM to a remote pool, with capacity, bandwidth and Llama 3 70B token counts">
      <Label x={X} y={20} anchor="start" size={12} tone="ink" bold>capacity (bar width, log scale)</Label>
      <Label x={430} y={20} anchor="start" size={12} tone="ink" bold>bandwidth</Label>
      <Label x={690} y={20} anchor="end" size={12} tone="ink" bold>70B tokens</Label>
      {LADDER.map((t, i) => {
        const y = Y0 + i * (RH + GAP);
        return (
          <g key={t.name}>
            <Tier x={X} y={y} w={wOf(t.bytes)} h={RH} tone={t.tone} title={t.name} sub={t.cap} />
            <Label x={430} y={y + (t.bw[1] ? 17 : 25)} anchor="start" size={11} tone="ink">{t.bw[0]}</Label>
            {t.bw[1] && <Label x={430} y={y + 32} anchor="start" size={11}>{t.bw[1]}</Label>}
            <Label x={690} y={y + 25} anchor="end" size={12} tone="ink" bold>{t.tok}</Label>
          </g>
        );
      })}
      {[["÷ 65", "× 4"], ["÷ 7", "× 15"]].map(([bw, cap], i) => {
        const y = Y0 + (i + 1) * (RH + GAP) - 7;
        return (
          <g key={i}>
            <Label x={430} y={y} anchor="start" size={11} tone="clay" bold>{bw}</Label>
            <Label x={690} y={y} anchor="end" size={11} tone="sage" bold>{cap}</Label>
          </g>
        );
      })}
      <Arrow x1={26} y1={150} x2={26} y2={44} />
      <Arrow x1={26} y1={152} x2={26} y2={264} />
      <text x={18} y={100} transform="rotate(-90 18 100)" textAnchor="middle" fontSize={11} fill={palette.muted}>faster</text>
      <text x={18} y={210} transform="rotate(-90 18 210)" textAnchor="middle" fontSize={11} fill={palette.muted}>bigger</text>
    </Svg>
  );
}

function OverlapTimeline() {
  const X0 = 130, PX = 11.4, L = 21 / 8; // 8 boxes, each 4 of the 32 layers, about 2.6 ms
  const xs = (ms: number) => +(X0 + ms * PX).toFixed(1);
  const box = (t0: number, t1: number, y: number, tone: Tone, text: string, h = 26) => (
    <g>
      <rect x={xs(t0) + 0.5} y={y} width={+(xs(t1) - xs(t0) - 1).toFixed(1)} height={h} rx={3} fill={palette[tone]} fillOpacity={0.3} stroke={palette[tone]} strokeWidth={1.2} />
      <text x={+((xs(t0) + xs(t1)) / 2).toFixed(1)} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={palette.ink}>{text}</text>
    </g>
  );
  return (
    <Svg w={660} h={270} label="Timelines of a 21 ms KV load and compute: without overlap the request ends near 42 ms, with layer-by-layer overlap near 24 ms">
      <Label x={10} y={20} anchor="start" size={12} tone="ink" bold>no overlap</Label>
      <Label x={10} y={50} anchor="start" size={11}>copy, then run</Label>
      {box(0, 21, 33, "ochre", "load all layers")}
      {box(21, 42, 33, "clay", "run all layers")}
      <Label x={xs(42) + 4} y={50} anchor="start" size={11} tone="ink" bold>≈ 42 ms</Label>
      <line x1={10} y1={80} x2={650} y2={80} stroke={palette.line} strokeWidth={0.8} />
      <Label x={10} y={102} anchor="start" size={12} tone="ink" bold>layer by layer</Label>
      <Label x={10} y={132} anchor="start" size={11}>copy engine (PCIe)</Label>
      <Label x={10} y={172} anchor="start" size={11}>GPU compute</Label>
      {Array.from({ length: 8 }).map((_, k) => <g key={k}>{box(k * L, (k + 1) * L, 115, "ochre", `L${k + 1}`)}{box((k + 1) * L, (k + 2) * L, 155, "clay", `L${k + 1}`)}</g>)}
      <Label x={xs(9 * L) + 4} y={172} anchor="start" size={11} tone="ink" bold>≈ 24 ms</Label>
      <path d={`M${xs(0) + 1} 188 V196 H${xs(L) - 1} V188`} fill="none" stroke={palette.ochre} strokeWidth={1.5} />
      <Label x={xs(0)} y={210} anchor="start" size={11} tone="ochre" bold>only visible wait</Label>
      <line x1={xs(0)} y1={226} x2={xs(45)} y2={226} stroke={palette.muted} strokeWidth={1} />
      {[0, 10, 20, 30, 40].map((t) => (
        <g key={t}>
          <line x1={xs(t)} y1={226} x2={xs(t)} y2={231} stroke={palette.muted} strokeWidth={1} />
          <Label x={xs(t)} y={245} size={11}>{t}</Label>
        </g>
      ))}
      <Label x={xs(45)} y={262} anchor="end" size={11}>time (ms) · each box = 4 of the 32 layers</Label>
    </Svg>
  );
}

function ClusterPool() {
  const SX = (i: number) => 12 + i * 162, SW = 150;
  const dram = (i: number) => ({ x: SX(i) + 10, y: 142, w: SW - 20, h: 22 });
  return (
    <Svg w={660} h={330} label="Four servers whose CPU memory and SSDs form one shared KV pool over RDMA; a request on server 3 fetches its KV from server 1's DRAM">
      <g>
        <rect x={SX(2) + 52} y={8} width={46} height={28} rx={3} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
        <path d={`M${SX(2) + 52} 9 L${SX(2) + 75} 25 L${SX(2) + 98} 9`} fill="none" stroke={palette.clay} strokeWidth={1.5} />
        <Label x={SX(2) + 106} y={27} anchor="start" size={11} tone="clay" bold>request arrives</Label>
        <Arrow x1={SX(2) + 75} y1={37} x2={SX(2) + 75} y2={52} tone="clay" />
      </g>
      <rect x={6} y={134} width={648} height={74} rx={14} fill={palette.teal} fillOpacity={0.05} stroke={palette.teal} strokeWidth={1.6} strokeDasharray="6 4" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}>
          <rect x={SX(i)} y={56} width={SW} height={162} rx={10} fill="none" stroke={palette.line} strokeWidth={1.4} />
          <Label x={SX(i) + 10} y={74} anchor="start" size={12} tone="ink" bold>server {i + 1}</Label>
          {Array.from({ length: 8 }).map((_, g) => (
            <rect key={g} x={SX(i) + 12 + (g % 4) * 32} y={84 + Math.floor(g / 4) * 22} width={28} height={18} rx={3}
              fill={palette.clay} fillOpacity={i === 2 && g === 0 ? 0.55 : 0.15} stroke={palette.clay} strokeWidth={1} />
          ))}
          <Tier {...dram(i)} tone="ochre" title="CPU DRAM" strong={i === 0} />
          <Tier x={SX(i) + 10} y={174} w={SW - 20} h={22} tone="blue" title="SSD" />
          <line x1={SX(i) + 30} y1={218} x2={SX(i) + 30} y2={262} stroke={palette.muted} strokeWidth={5} opacity={0.5} />
        </g>
      ))}
      <Tier x={12} y={262} w={636} h={26} tone="teal" title="RDMA network: about 50 GB/s per NIC" />
      <polyline points={`${SX(0) + 128},164 ${SX(0) + 128},236 ${SX(2) + 18},236 ${SX(2) + 18},104 ${SX(2) + 24},104`} fill="none" stroke={palette.clay} strokeWidth={2.5} markerEnd="url(#arrow)" />
      <Label x={285} y={231} size={11} tone="clay" bold>KV fetched from server 1</Label>
      <Label x={330} y={314} size={12} tone="teal" bold>dashed outline: one shared KV pool made of the DRAM + SSD of every server</Label>
    </Svg>
  );
}

const LIFE: { t: string; s: string; tone: Tone; back?: string }[] = [
  { t: "in use", s: "HBM, ref count ≥ 1", tone: "clay" },
  { t: "cached in HBM", s: "ref count 0", tone: "sage", back: "prefix hit: 0 ms" },
  { t: "offloaded to CPU DRAM", s: "", tone: "ochre", back: "load back: ≈ 21 ms" },
  { t: "on SSD / remote", s: "", tone: "blue", back: "load back: ≈ 150 ms" },
  { t: "deleted", s: "", tone: "line", back: "recompute: ≈ 275 ms of GPU time" },
];
const DOWN = ["request finishes", "HBM needed (LRU)", "DRAM needed (LRU)", "storage full"];
function BlockLifecycle() {
  const BX = 210, BW = 220, BH = 42, Y = (i: number) => 18 + i * 70;
  const lineX = (i: number) => 450 + (5 - i) * 26; // lower boxes use nearer lines
  return (
    <Svg w={660} h={380} label="Life of one KV block: in use, cached in HBM, offloaded to DRAM, on SSD, deleted; each state has a way back to in use">
      {LIFE.map((b, i) => (
        <g key={b.t}>
          <Tier x={BX} y={Y(i)} w={BW} h={BH} tone={b.tone} title={b.t} sub={b.s || undefined} dashed={i === 4} />
          {i < 4 && <>
            <Arrow x1={BX + 60} y1={Y(i) + BH + 2} x2={BX + 60} y2={Y(i + 1) - 3} />
            <Label x={BX + 52} y={Y(i) + BH + 19} anchor="end" size={11}>{DOWN[i]}</Label>
          </>}
          {b.back && (() => {
            const x = lineX(i), yTop = Y(0) + 6 + (4 - i) * 0 + (i - 1) * 9, yb = Y(i) + BH / 2;
            return (
              <g>
                <path d={`M${BX + BW} ${yb} H${x} V${yTop} H${BX + BW + 2}`} fill="none" stroke={palette[i === 4 ? "muted" : b.tone]} strokeWidth={1.6} strokeDasharray={i === 4 ? "5 4" : undefined} markerEnd="url(#arrow)" />
                <Label x={x + 8} y={yb + 4} anchor="start" size={11} tone="ink">{b.back}</Label>
              </g>
            );
          })()}
        </g>
      ))}
      <Label x={BX + BW / 2} y={372} size={11}>Times for an 8K-token Llama 3 8B conversation on an H100 with PCIe 5.0.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        A user is chatting with your assistant. They read the answer, think, and type the next message thirty seconds later. Meanwhile their conversation&rsquo;s KV cache, maybe 8,000 tokens of it, sits in GPU memory doing nothing.
        An agent is worse: it calls a tool, waits several seconds for a web page or a test run, and holds its whole history the entire time.
      </p>
      <p>
        The previous chapter, <em>Prefix and radix caching</em>, made that idle KV valuable: if it is still there when the next message arrives, the next prefill is almost free. But GPU memory is small, and the running requests need it too.
        So the server faces a choice for every cold block: keep it in GPU memory, throw it away and recompute it later, move it somewhere bigger and slower, or make it smaller. This chapter works out when each answer is right, with numbers.
      </p>

      <h2>The KV cache wants more memory than the GPU has</h2>
      <p>
        Take a realistic server: eight H100s serving Llama 3 70B. Recall from <em>The KV cache</em> that this model stores 320 KiB of keys and values per token.
        The weights take about 141 GB in BF16, so of the 640 GB of HBM roughly 450 GB is left for KV after activations and overheads. That is about 1.4 million tokens: 175 conversations of 8,000 tokens each, across the whole server.
      </p>

      <Figure title="The cache is a box that grows sideways" caption="Drag to turn. The pale frame is a chat of 128K tokens with 32 heads. The volume is the memory that the cache needs."><CacheBox /></Figure>
      <p>
        Now look at what else is in the same box. An NVIDIA DGX H100 also has 2 TB of ordinary CPU memory (DRAM) and about 30 TB of NVMe flash storage. Measured in tokens of Llama 3 70B KV:
      </p>
      <DataTable
        head={["Where", "Capacity", "Tokens of 70B KV", "8K-token conversations"]}
        rows={[
          ["GPU HBM (left after weights)", "about 450 GB", "about 1.4 million", "about 170"],
          ["CPU DRAM", "2 TB", "about 6 million", "about 750"],
          ["Local NVMe SSDs", "about 30 TB", "about 90 million", "about 11,000"],
          ["A cluster-wide pool (DRAM + SSD of many servers)", "hundreds of TB", "billions", "millions"],
        ]}
      />
      <p>
        The GPU holds only a sliver of what the machine could keep. Recall from <em>Memory hierarchy and the von Neumann bottleneck</em> that this is the familiar shape: every step down is bigger, cheaper and slower. The question is whether &ldquo;slower&rdquo; is still fast enough.
      </p>
      <Figure title="Each step down holds more and moves slower" caption="Notice that each step down holds about 4× and then 15× more tokens, while bandwidth falls about 65× from HBM to PCIe and 7× again to one SSD.">
        <MemoryLadder />
      </Figure>

      <h2>Load or recompute?</h2>
      <p>
        Suppose a conversation&rsquo;s KV has been evicted from the GPU, and the user sends the next message. There are two ways to get the KV back:
      </p>
      <ul>
        <li><strong>Recompute</strong>: run prefill over the old tokens again. That costs FLOPs, and recall from <em>Prefill vs decode</em> that prefill is compute-bound.</li>
        <li><strong>Load</strong>: copy the saved KV from wherever it was put. That costs bytes over a link.</li>
      </ul>
      <p>
        Work it through for Llama 3 8B on one H100 with an 8,192-token conversation.
      </p>
      <ul>
        <li><strong>Bytes</strong>: 8,192 tokens × 128 KiB = 1.07 GB of KV.</li>
        <li><strong>Recompute</strong>: 2 × 8.03 billion × 8,192 ≈ 132 TFLOP for the weights, plus about 18 TFLOP for causal attention, so about 150 TFLOP. At 55% of 989 TFLOP/s that is about <strong>275 ms</strong>.</li>
        <li><strong>Load from CPU memory</strong> over PCIe 5.0 x16 (64 GB/s per direction on paper, about 50 GB/s in practice): 1.07 GB ÷ 50 GB/s ≈ <strong>21 ms</strong>, thirteen times faster.</li>
        <li><strong>Load from a local SSD</strong> at about 7 GB/s: about 150 ms. Slower than DRAM, still faster than recomputing.</li>
      </ul>
      <p>
        So there is a single number that decides the contest, much like arithmetic intensity decided compute- versus memory-bound in <em>The roofline model</em>. Call it the model&rsquo;s <strong>FLOPs per KV byte</strong>: how much compute it takes to produce one byte of KV.
      </p>
      <Tex block>{"\\frac{\\text{FLOPs to recompute a token}}{\\text{KV bytes per token}} \\approx \\frac{2P}{\\text{KV}_{\\text{tok}}} \\qquad \\text{load wins if} \\quad \\text{link bandwidth} > \\frac{\\text{achieved FLOP/s}}{2P / \\text{KV}_{\\text{tok}}}"}</Tex>
      <p>
        For Llama 3 8B: 2 × 8.03 × 10⁹ ÷ 131,072 ≈ 123,000 FLOPs per byte. An H100 achieving about 540 TFLOP/s therefore produces KV at about 540 × 10¹² ÷ 123,000 ≈ <strong>4.4 GB/s</strong>. Any link faster than 4.4 GB/s brings KV back faster than the GPU could recompute it.
        PCIe, the network and even a single NVMe drive all clear that bar. And the attention term, which the formula leaves out, grows with the square of the context, so at long context recomputing gets worse still.
      </p>
      <Figure title="Load the old cache or compute it again?" caption="Pick a model and drag the context length. Watch the clay recompute bar pull away from the load bars as context grows, and watch the break-even bandwidth fall from Llama 3 8B to 70B to DeepSeek-V3: the better a model compresses its KV, the more offloading wins.">
        <LoadOrRecompute />
      </Figure>
      <p>
        The model comparison holds a surprise. You might guess that a model with a tiny KV cache, like DeepSeek-V3 with <em>Multi-head latent attention</em>, has less reason to offload. The opposite is true.
        Its KV is about 69 KiB per token while each token costs 2 × 37 billion FLOPs to recompute, so it has over a million FLOPs per KV byte, nine times more than Llama 3 8B. Saving its KV is cheap and recomputing it is expensive.
        The same goes for <em>KV cache quantization</em>: storing KV in FP8 halves the bytes and doubles the ratio. Every trick that shrinks the KV cache also makes offloading more attractive.
      </p>
      <Callout kind="idea" title="Recomputing steals from everyone; loading mostly does not">
        The two options also differ in <em>who pays</em>. Recomputing uses the GPU&rsquo;s tensor cores, which every other request in the batch needs at the same moment. Loading uses the GPU&rsquo;s <Term tip="Dedicated DMA hardware on the GPU that moves data between GPU memory and host memory (or other devices) without using the streaming multiprocessors.">copy engines</Term> and the PCIe or network link, which are otherwise mostly idle during decode.
        So even when the two take similar time, loading is usually the better deal for the whole server.
      </Callout>
      <Quiz
        q="Model A has 2 × 10¹¹ FLOPs per token to recompute and 400 KiB of KV per token. Model B has 1.6 × 10¹⁰ FLOPs per token and 128 KiB per token. Both run on GPUs achieving 500 TFLOP/s. For which model does an SSD at 3 GB/s beat recomputing?"
        choices={[
          "Neither: SSDs are always too slow.",
          "Only model B, because its KV is smaller.",
          "Only model A, because it needs about 1 GB/s to break even while B needs about 4 GB/s.",
          "Both, at any context length.",
        ]}
        answer={2}
        explain="A: 2×10¹¹ ÷ 409,600 ≈ 490,000 FLOPs per byte, so the GPU produces KV at 500×10¹² ÷ 490,000 ≈ 1 GB/s; a 3 GB/s SSD is faster. B: 1.6×10¹⁰ ÷ 131,072 ≈ 122,000 FLOPs per byte, so about 4.1 GB/s; the SSD loses at short context (attention would tip it at long context). The ratio of compute to KV bytes, not the KV size alone, decides."
      />

      <h2>Moving blocks without stalling the GPU</h2>
      <p>
        A 21 ms load is only free if the GPU does something useful meanwhile. Two techniques make that happen.
      </p>
      <p>
        <strong>Layer-by-layer overlap.</strong> The model needs layer 1&rsquo;s KV before layer 2&rsquo;s, and so on. So the engine starts copying layer 1&rsquo;s blocks, and as soon as they land it runs layer 1 while layer 2&rsquo;s blocks are in flight.
        With 32 layers, the request waits only for the first layer&rsquo;s copy; the rest hides behind compute. It is the same double-buffering idea as the asynchronous copies in <em>HBM controllers and async copy</em>, one level further out.
      </p>
      <Code title="overlapping KV loads with compute, conceptually (two CUDA streams)">{`copy_stream, compute_stream = cuda.Stream(), cuda.Stream()
ready = [cuda.Event() for _ in range(num_layers)]

with cuda.stream(copy_stream):                  # DMA engines, not the SMs
    for layer in range(num_layers):
        gpu_kv[layer].copy_(pinned_cpu_kv[layer], non_blocking=True)
        ready[layer].record()

with cuda.stream(compute_stream):               # tensor cores
    for layer in range(num_layers):
        compute_stream.wait_event(ready[layer])  # waits only if this layer is not here yet
        h = model.layers[layer](h, kv=gpu_kv[layer])`}</Code>
      <Figure title="Start working as soon as the first layer lands" caption="Notice that with layer-by-layer loading the only visible wait is the first copy, so the request ends at about 24 ms instead of 42 ms, close to the 21 ms that compute alone would take (assuming each layer computes about as long as it copies).">
        <OverlapTimeline />
      </Figure>
      <p>
        <strong>Big, contiguous transfers.</strong> Recall from <em>Fragmentation and PagedAttention</em> that vLLM found swapping slow with small blocks: one 16-token block of Llama 3 8B is only 64 KiB per layer (keys plus values), and thousands of tiny PCIe copies waste most of the link on per-transfer overhead.
        Offloading systems therefore move KV in larger chunks (LMCache defaults to chunks of a few hundred tokens), keep the CPU side in <Term tip="Host memory locked in place so the GPU's DMA engines can read and write it directly, without the operating system moving it.">pinned memory</Term>, and lay out each chunk so a whole layer copies in one go.
      </p>

      <h2>Where the cold KV goes</h2>
      <p>
        The tiers behave differently enough that systems use them for different jobs. One new word for the last row: <strong>RDMA</strong> lets one server read another server&rsquo;s memory
        directly over the network, through its network card (the NIC).
      </p>

      <Picture3D scene="tiers" title="Cold blocks move down the steps" caption="Not to scale. Each step down has more room and takes longer to reach." />
      <DataTable
        head={["Tier", "Bandwidth per GPU (about)", "Good for"]}
        rows={[
          ["GPU HBM", "3.35 TB/s (H100)", "Running requests and the hottest prefixes"],
          ["CPU DRAM over PCIe 5.0 x16", "64 GB/s on paper, about 50 in practice", "Paused conversations, agents waiting on tools, preempted requests"],
          ["CPU DRAM over NVLink-C2C (Grace Hopper)", "900 GB/s total, 450 each way", "Treating CPU memory almost as an extension of HBM"],
          ["Local NVMe SSD", "about 7 GB/s (PCIe 4.0 drive), about 14 (PCIe 5.0)", "Long-lived prefixes: system prompts, documents, yesterday's chats"],
          ["Remote pool over RDMA", "about 50 GB/s per 400 Gb/s NIC", "Sharing KV across servers; reuse after a request lands on another replica"],
        ]}
      />
      <p>
        On a <Term tip="NVIDIA's chip that pairs a Grace CPU and a Hopper GPU in one module, joined by the NVLink-C2C link instead of PCIe.">GH200 Grace Hopper</Term> the CPU&rsquo;s memory is close enough that it changes the picture: at 450 GB/s, an 8K-token conversation of Llama 3 8B comes back in about 2.4 ms, less than one decode step.
        On ordinary PCIe servers, DRAM is the workhorse tier and SSD the long-term store.
      </p>
      <Analogy title="A restaurant kitchen's cold storage">
        <p>
          In the kitchen picture from Part A, HBM is the chef&rsquo;s counter. Prepared ingredients for orders still being cooked stay on the counter. Sauces that will be needed again later today go into the walk-in fridge next door (DRAM): a short walk to fetch.
          Bulk stock goes into the freezer downstairs (SSD). Remaking a sauce from scratch (recompute) is always possible, but it occupies the stove that every other order needs.
        </p>
        <p>Where it breaks: in a kitchen, fetching and cooking use the same pair of hands. On a GPU, copies run on separate hardware, so fetching is nearly free while the chef keeps cooking.</p>
      </Analogy>

      <h2>Systems that do this today</h2>
      <p>
        Offloading started as an emergency exit and has become a design principle.
      </p>
      <ul>
        <li><strong>Preemption swap.</strong> The original vLLM swapped a preempted request&rsquo;s blocks to CPU memory when the pool ran out (<em>Fragmentation and PagedAttention</em>). That only kept running requests alive; it was not a cache.</li>
        <li><strong>CPU and disk as a prefix cache.</strong> vLLM&rsquo;s KV connector interface lets external stores plug in. <strong>LMCache</strong>, from the University of Chicago group behind CacheGen and CacheBlend, keeps evicted KV chunks in CPU memory, on local disk or in a remote store, keyed by the same kind of prefix hash you met in the previous chapter. SGLang&rsquo;s <strong>HiCache</strong> extends its radix tree down to host memory and storage in the same spirit.</li>
        <li><strong>KV block managers.</strong> NVIDIA Dynamo&rsquo;s KV Block Manager tracks blocks across GPU, CPU and SSD tiers and moves them with NIXL, a transfer library that speaks NVLink, PCIe, RDMA and storage protocols through one interface.</li>
        <li><strong>A cluster-wide KV store.</strong> Moonshot AI&rsquo;s <strong>Mooncake</strong>, which serves the Kimi chatbot, pools the spare DRAM and SSD of a whole GPU cluster into one KV cache that any server can read over RDMA (FAST 2025, best paper). Its subtitle says it all: &ldquo;trading more storage for less computation&rdquo;. In real-trace tests it raised effective request capacity by 59%–498% while meeting latency targets, and in production it handled 115% and 107% more requests on A800 and H800 clusters than the previous system.</li>
        <li><strong>APIs priced around it.</strong> DeepSeek&rsquo;s API stores cached prefixes on disk and bills cache hits at a small fraction of the normal input price, a direct consequence of the arithmetic above for an MLA model.</li>
      </ul>
      <Code title="vLLM with LMCache keeping KV in CPU memory (example settings)">{`export LMCACHE_LOCAL_CPU=True           # keep evicted KV chunks in host memory
export LMCACHE_MAX_LOCAL_CPU_SIZE=200   # GB of host memory to use
export LMCACHE_CHUNK_SIZE=256           # tokens per stored chunk: big, efficient transfers

vllm serve meta-llama/Llama-3.1-8B-Instruct \\
  --kv-transfer-config '{"kv_connector":"LMCacheConnectorV1","kv_role":"kv_both"}'`}</Code>
      <Figure title="Fetch the cache from another server" caption="Notice that the request landed on server 3 but its conversation&rsquo;s KV came from server 1&rsquo;s DRAM over RDMA, so it did not need the server that computed it.">
        <ClusterPool />
      </Figure>

      <h2>Making the cache smaller instead</h2>
      <p>
        The other way out of the memory squeeze is to store less. Some of these methods you have met already; others throw information away and need care.
      </p>
      <DataTable
        head={["Technique", "Idea", "Saving", "Cost"]}
        rows={[
          [<>Fewer KV heads or a latent (<em>MHA, MQA and GQA</em>, <em>Multi-head latent attention</em>)</>, "Many query heads share one K/V head, or K/V are compressed into a small latent vector", "4–8× (GQA), more with MLA", "Chosen at training time"],
          [<>Lower precision (<em>KV cache quantization</em>)</>, "Store K and V in FP8, INT4 or smaller", "2× (FP8) to 4× (INT4)", "Small accuracy loss, growing at 4 bits and long context"],
          ["Sliding-window layers", "Most layers attend only to the last few thousand tokens (Gemma 3: 5 local layers per global one, window of 1,024)", "Large at long context", "Architecture choice; the global layers still hold everything"],
          ["Attention sinks plus a recent window (StreamingLLM)", "Keep the first few tokens, which attract a lot of attention, plus the most recent window; drop the middle", "Bounded cache for endless streams", "The middle is forgotten"],
          ["Keep the important tokens (H2O, SnapKV)", "Track which tokens get the most attention and evict the rest", "Often 5× or more", "Can drop a fact the model needs later"],
          ["Read less, store all (Quest and similar)", "Keep every page but load only the pages most relevant to the current query", "Bandwidth, not memory", "Approximate attention"],
          ["Compress for transfer (CacheGen)", "Encode KV into a compact bitstream before sending it over the network or to disk", "Several times fewer bytes moved", "Encode/decode work"],
        ]}
      />
      <Callout kind="warn" title="Eviction methods forget">
        The first three rows are exact or near-exact. The eviction methods are not: once a token&rsquo;s keys and values are dropped, nothing later can attend to it. They look fine on average benchmarks and then fail on the one question that needs a detail from the middle of a long document (the &ldquo;needle in a haystack&rdquo;).
        Offloading, by contrast, loses nothing. That is why production systems lean on GQA/MLA, FP8 and tiered storage first, and use token eviction mainly for special cases like endless streams.
      </Callout>

      <h2>Putting it together: a policy for every block</h2>
      <p>
        A modern engine treats the KV cache as a multi-level cache with a policy, much like a CPU&rsquo;s caches from Part A, only managed in software.
      </p>
      <ol>
        <li>Blocks of <strong>running requests</strong> stay in HBM. Nothing else may push them out.</li>
        <li>When a request finishes or pauses, its blocks stay in HBM as a <strong>prefix cache</strong> for as long as the space is not needed.</li>
        <li>When HBM is needed, cold blocks are <strong>copied down</strong> to CPU memory, and later to SSD or a remote pool, instead of being thrown away, as long as loading them back beats recomputing (it nearly always does).</li>
        <li>When a request arrives whose prefix lives in a lower tier, its blocks are <strong>loaded back</strong> layer by layer, overlapped with compute.</li>
        <li>Underneath, the cache is made as <strong>small</strong> as the model and accuracy budget allow: GQA or MLA, then FP8 KV.</li>
      </ol>
      <Figure title="Every saved block has a way back" caption="Notice that every cached level has a way back to &ldquo;in use&rdquo;, and each is cheaper than the dashed path from &ldquo;deleted&rdquo;, which means recomputing.">
        <BlockLifecycle />
      </Figure>
      <Picture>
        <p>
          The KV cache is no longer a scratchpad that lives and dies with a request. It is a stored asset on a ladder of memories: hot blocks on the GPU, warm ones in CPU memory, cold ones on flash or across the network.
          Whether a block is worth keeping comes down to one ratio, the FLOPs it took to make each byte, compared with the bandwidth of the link it would come back over.
        </p>
      </Picture>
      <Quiz
        q="An agent waits 20 seconds for a tool while holding 30,000 tokens of Llama 3 70B KV (about 10 GB across 8 GPUs). The server is full and new requests are queueing. What is usually best?"
        choices={[
          "Keep the KV in HBM; moving it is too slow.",
          "Delete it and recompute when the tool returns.",
          "Copy it to CPU memory now and load it back, layer by layer, when the tool returns.",
          "Drop the middle 20,000 tokens with an eviction method.",
        ]}
        answer={2}
        explain="10 GB over eight PCIe links at about 50 GB/s each takes about 25 ms each way, overlapped with compute, and frees HBM for other users for 20 seconds. Recomputing 30,000 tokens of a 70B model would cost over 4 PFLOP of GPU time that the queue needs, and eviction loses information the agent may need."
      />
      <Callout kind="note" title="Simplifications">
        The bandwidths are achievable-ish per-GPU figures; real ones depend on topology, how many GPUs share a PCIe switch or NIC, and on contention with other traffic. The recompute estimate assumes 55% of peak and ignores the time the request waits for a slot in the batch.
        Production systems also weigh the price of memory: 2 TB of DRAM costs far less than another GPU, which is the real reason storage is traded for computation.
      </Callout>

      <Recap items={[
        <>Idle KV (paused chats, agents waiting on tools, cached prefixes) competes with running requests for scarce HBM; one server has about 4× more DRAM and 65× more flash than spare HBM.</>,
        <>An evicted block can be recomputed (GPU FLOPs) or loaded back (link bytes); loading wins when link bandwidth exceeds achieved FLOP/s divided by the model&rsquo;s FLOPs per KV byte, about 4.4 GB/s for Llama 3 8B on an H100.</>,
        <>Models with small KV per token (GQA, MLA, FP8 KV) have more FLOPs per KV byte, so offloading pays off even more for them; long contexts tip it further because attention grows quadratically.</>,
        <>Loads hide behind compute when done layer by layer in large chunks from pinned memory; systems like LMCache, SGLang HiCache, Dynamo&rsquo;s KV Block Manager and Mooncake build tiered and cluster-wide KV stores.</>,
        <>Shrinking the cache with GQA/MLA and quantization is exact or nearly so; token-eviction methods save more but can forget what the model later needs.</>,
      ]} />
      <p>
        That ends the lesson on managing the KV cache. You now know how to pack it without gaps, how to share it between requests, and how to move it out of the way and back again.
      </p>
      <p>Next: <em>Inside a serving engine</em>, because batching, scheduling and the KV cache are parts of one program, and it is time to follow a request through all of it.</p>
    </>
  );
}
