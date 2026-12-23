"use client";
import { useState } from "react";
import {
  Callout, Code, DataTable, Figure, Slider, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, Stepper, Svg, Label, Arrow, palette, type Tone,
} from "@/components/kit";
import { WhichCopy } from "@/components/figures/serving";

/* Shared numbers: Llama 3 8B on one H100 SXM (same as the previous chapter). */
const PARAMS = 8.03e9;
const KV_PER_TOK = 131072; // 128 KiB per token, FP16
const PEAK = 989e12; // H100 dense BF16
const MFU = 0.55; // a typical share of peak that a large prefill reaches (assumption)
const WEIGHT_READ_MS = (16e9 / 3.35e12) * 1000; // about 4.8 ms: a prefill can never beat one read of the weights

/** Roofline estimate of prefill time for n new tokens (attention term ignored; fine below a few thousand tokens). */
function prefillMs(n: number) {
  if (n <= 0) return 0;
  const compute = ((2 * PARAMS * n) / (PEAK * MFU)) * 1000;
  return Math.max(compute, WEIGHT_READ_MS);
}

/* ----------------------------------------------------------------------------
 * The one interactive figure: what a cache hit buys.
 * ------------------------------------------------------------------------- */
function Savings() {
  const [prefix, setPrefix] = useState(2000);
  const [suffix, setSuffix] = useState(200);
  const [hit, setHit] = useState(90);
  const [rps, setRps] = useState(20);
  const BLOCK = 16;
  const reusable = Math.floor(prefix / BLOCK) * BLOCK; // only full blocks are shared
  const total = prefix + suffix;
  const coldMs = prefillMs(total);
  const warmMs = prefillMs(total - reusable);
  const avgMs = (hit / 100) * warmMs + (1 - hit / 100) * coldMs;
  const gpuShareCold = (coldMs / 1000) * rps; // GPU-seconds of prefill per second of traffic
  const gpuShareAvg = (avgMs / 1000) * rps;
  const prefixMB = (reusable * KV_PER_TOK) / 1e6;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Shared prefix" value={prefix} min={0} max={16000} step={100} onChange={setPrefix} format={(v) => `${v.toLocaleString("en-US")} tok`} />
        <Slider label="Unique part" value={suffix} min={16} max={4000} step={16} onChange={setSuffix} format={(v) => `${v.toLocaleString("en-US")} tok`} />
        <Slider label="Cache hit rate" value={hit} min={0} max={100} onChange={setHit} format={(v) => `${v}%`} />
        <Slider label="Requests per second" value={rps} min={1} max={60} onChange={setRps} format={(v) => `${v}/s`} />
      </div>
      <Stats items={[
        ["Prefill, no cache", `${coldMs.toFixed(0)} ms`],
        ["Prefill, cache hit", `${warmMs.toFixed(1)} ms`],
        ["Average with hit rate", `${avgMs.toFixed(0)} ms`],
      ]} />
      <Stats items={[
        ["GPU busy on prefill, no cache", `${(gpuShareCold * 100).toFixed(0)}%`],
        ["GPU busy on prefill, cached", `${(gpuShareAvg * 100).toFixed(0)}%`],
        ["Memory to keep the prefix", `${prefixMB >= 1000 ? (prefixMB / 1000).toFixed(2) + " GB" : prefixMB.toFixed(0) + " MB"}`],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">
        Llama 3 8B on one H100: prefill time ≈ 2 × 8.03B × tokens ÷ (55% of 989 TFLOP/s), never less than one 4.8 ms read of the 16 GB of weights.
        Attention FLOPs are ignored, so long prompts are slightly optimistic. Over 100% busy means one GPU cannot keep up.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static diagrams. One helper draws every labelled segment (token, block, prompt part).
 * ------------------------------------------------------------------------- */
function Seg({ x, y, w, h = 28, tone, text, size = 12, dim = false, dashed = false }: {
  x: number; y: number; w: number; h?: number; tone: Tone; text?: string; size?: number; dim?: boolean; dashed?: boolean;
}) {
  return (
    <g opacity={dim ? 0.45 : 1}>
      <rect x={x} y={y} width={w} height={h} rx={5} fill={palette[tone]} fillOpacity={0.18} stroke={palette[tone]} strokeWidth={1.4} strokeDasharray={dashed ? "4 3" : undefined} />
      {text && <text x={+(x + w / 2).toFixed(1)} y={+(y + h / 2 + size * 0.36).toFixed(1)} textAnchor="middle" fontSize={size} fill={palette.ink}>{text}</text>}
    </g>
  );
}

function ThreeRequests() {
  const rows = [
    { name: "Request 1", t: "t = 0 s", q: "question A, 50 tok", tone: "clay" as Tone },
    { name: "Request 2", t: "t = 0.4 s", q: "question B, 80 tok", tone: "teal" as Tone },
    { name: "Request 3", t: "t = 0.9 s", q: "question C, 40 tok", tone: "plum" as Tone },
  ];
  return (
    <Svg w={660} h={222} label="Three requests whose prompts start with the same 2,000-token system prompt, each prefilled from scratch at about 60 ms">
      {rows.map((r, i) => {
        const y = 22 + i * 52;
        return (
          <g key={r.name}>
            <Label x={10} y={y + 13} anchor="start" size={12} tone="ink" bold>{r.name}</Label>
            <Label x={10} y={y + 28} anchor="start" size={11}>{r.t}</Label>
            <Seg x={100} y={y} w={262} tone="blue" text="system prompt, 2,000 tokens" />
            <Seg x={364} y={y} w={118} tone={r.tone} text={r.q} size={11} />
            <rect x={496} y={y + 4} width={20} height={20} rx={3} fill={palette.card} stroke={palette.clay} strokeWidth={1.4} />
            {[0, 1, 2].map((k) => <line key={k} x1={500 + k * 6} y1={y + 1} x2={500 + k * 6} y2={y + 27} stroke={palette.clay} strokeWidth={1} />)}
            <rect x={499} y={y + 7} width={14} height={14} rx={2} fill={palette.card} stroke={palette.clay} />
            <Label x={524} y={y + 12} anchor="start" size={11} tone="ink">prefill: 32 TFLOP</Label>
            <Label x={524} y={y + 26} anchor="start" size={11}>about 60 ms</Label>
          </g>
        );
      })}
      <path d="M100 178 V186 H362 V178" fill="none" stroke={palette.ochre} strokeWidth={1.5} />
      <Label x={231} y={204} size={12} tone="ochre" bold>identical work, computed 3 times</Label>
      <Label x={423} y={204} size={11}>unique per request</Label>
    </Svg>
  );
}

const TOKS1 = ["Today", "is", "Monday", ".", "You", "are", "a", "helpful", "assistant"];
const TOKS2 = ["Today", "is", "Tuesday", ".", "You", "are", "a", "helpful", "assistant"];
function CausalBoundary() {
  const X0 = 64, CW = 66, TW = 60;
  const cx = (j: number) => X0 + j * CW + TW / 2;
  const kvCol = (j: number, y: number) => {
    const ok = j < 2;
    return [0, 1, 2].map((l) => (
      <rect key={l} x={cx(j) - 7} y={y + l * 15} width={14} height={12} rx={2} fill={palette[ok ? "sage" : "clay"]} fillOpacity={ok ? 0.6 : 0.45} stroke={palette[ok ? "sage" : "clay"]} strokeWidth={1} />
    ));
  };
  return (
    <Svg w={660} h={300} label="Two nine-token prompts that differ only in token 3; key and value columns match for the first two tokens and differ for every token after">
      <Label x={330} y={16} size={12} tone="clay">attention carries the difference forward</Label>
      {TOKS1.map((_, j) => j > 2 && (
        <path key={j} d={`M${cx(2)} 56 Q${+((cx(2) + cx(j)) / 2).toFixed(1)} ${+(56 - 10 - (j - 2) * 3.5).toFixed(1)} ${cx(j)} 56`} fill="none" stroke={palette.clay} strokeWidth={1} opacity={0.7} markerEnd="url(#arrow)" />
      ))}
      <Label x={10} y={78} anchor="start" size={11} tone="ink" bold>prompt 1</Label>
      <Label x={10} y={262} anchor="start" size={11} tone="ink" bold>prompt 2</Label>
      {TOKS1.map((t, j) => <Seg key={`a${j}`} x={X0 + j * CW} y={60} w={TW} h={26} tone={j === 2 ? "clay" : "line"} text={t} size={12} />)}
      {TOKS2.map((t, j) => <Seg key={`b${j}`} x={X0 + j * CW} y={244} w={TW} h={26} tone={j === 2 ? "clay" : "line"} text={t} size={12} />)}
      {TOKS1.map((_, j) => <g key={`k${j}`}>{kvCol(j, 94)}{kvCol(j, 192)}</g>)}
      {["L1", "L2", "L3"].map((l, k) => <g key={l}><Label x={56} y={104 + k * 15} anchor="end" size={11}>{l}</Label><Label x={56} y={202 + k * 15} anchor="end" size={11}>{l}</Label></g>)}
      <Label x={20} y={146} anchor="start" size={11}>K/V</Label>
      <Label x={20} y={160} anchor="start" size={11}>per layer</Label>
      {TOKS1.map((_, j) => <Label key={`e${j}`} x={cx(j)} y={170} size={16} tone={j < 2 ? "sage" : "clay"} bold>{j < 2 ? "=" : "≠"}</Label>)}
      <line x1={X0 + 2 * CW - 3} y1={40} x2={X0 + 2 * CW - 3} y2={278} stroke={palette.ink} strokeWidth={1.2} strokeDasharray="5 4" />
      <Label x={X0 + 2 * CW - 9} y={292} anchor="end" size={12} tone="sage" bold>reused</Label>
      <Label x={X0 + 2 * CW + 3} y={292} anchor="start" size={12} tone="ink" bold>reuse stops here: identical words after it still differ</Label>
    </Svg>
  );
}

const HC_BLOCKS: { t: [string, string]; state: "hit" | "miss" | "partial"; h?: string; phys?: number }[] = [
  { t: ["You are", "a helpful"], state: "hit", h: "h₀", phys: 12 },
  { t: ["support bot", "for Acme"], state: "hit", h: "h₁", phys: 3 },
  { t: [". Be", "polite and"], state: "hit", h: "h₂", phys: 40 },
  { t: ["brief. Q:", "how"], state: "miss", h: "h₃" },
  { t: ["do I", "return"], state: "miss", h: "h₄" },
  { t: ["an item?", ""], state: "partial" },
];
const POOL = [12, 5, 3, 8, 40, 17, 21, 26, 30, 33, 44, 47];
const POOL_OTHER = [8, 21, 33, 47];
function HashChain() {
  const BX = 12, BW = 100, BG = 8, BY = 80;
  const bx = (i: number) => BX + i * (BW + BG);
  const px = (id: number) => { const k = POOL.indexOf(id); return { x: 20 + (k % 6) * 62, y: 226 + Math.floor(k / 6) * 46 }; };
  return (
    <Svg w={660} h={346} label="Request 2's six blocks with chained hashes; blocks 0 to 2 hit in the hash table and point at physical blocks 12, 3 and 40, block 3 misses, and the partial block 5 is not hashed">
      <Label x={12} y={14} anchor="start" size={12} tone="ink" bold>request 2, block size 4</Label>
      {HC_BLOCKS.map((b, i) => {
        const tone: Tone = b.state === "hit" ? "sage" : b.state === "miss" ? "clay" : "line";
        const x = bx(i);
        return (
          <g key={i}>
            {b.h && <>
              <rect x={x + 30} y={24} width={40} height={20} rx={10} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} />
              <Label x={x + 50} y={38} size={12} tone="ink">{b.h}</Label>
            </>}
            {b.h && i > 0 && <Arrow x1={bx(i - 1) + 72} y1={34} x2={x + 28} y2={34} tone="plum" />}
            <line x1={x + 50} y1={44} x2={x + 50} y2={BY} stroke={palette.plum} strokeWidth={1} opacity={b.h ? 0.6 : 0} />
            <rect x={x} y={BY} width={BW} height={46} rx={6} fill={palette[tone]} fillOpacity={b.state === "partial" ? 0.06 : 0.18} stroke={palette[tone]} strokeWidth={1.4} strokeDasharray={b.state === "partial" ? "4 3" : undefined} />
            {b.state === "partial" && <rect x={x} y={BY} width={BW / 2} height={46} rx={6} fill={palette.muted} fillOpacity={0.18} />}
            <Label x={x + BW / 2} y={BY + 19} size={12} tone="ink">{b.t[0]}</Label>
            {b.t[1] && <Label x={x + BW / 2} y={BY + 36} size={12} tone="ink">{b.t[1]}</Label>}
            <Label x={x + BW / 2} y={BY + 64} size={11} tone={tone === "line" ? "muted" : tone} bold>
              {b.state === "hit" ? `${i}: hit` : b.state === "miss" ? `${i}: compute now` : `${i}: partial`}
            </Label>
          </g>
        );
      })}
      <g transform={`rotate(-10 ${bx(3) + 84} ${BY - 18})`}>
        <rect x={bx(3) + 58} y={BY - 29} width={52} height={22} rx={4} fill={palette.card} stroke={palette.clay} strokeWidth={2} />
        <Label x={bx(3) + 84} y={BY - 13} size={12} tone="clay" bold>MISS</Label>
      </g>
      <Label x={bx(3) + 6} y={BY + 84} anchor="start" size={11} tone="clay">matching stops at the first miss</Label>
      <Label x={bx(5) + 50} y={BY + 84} size={11}>never shared</Label>
      <Label x={20} y={212} anchor="start" size={12} tone="ink" bold>physical KV pool</Label>
      {POOL.map((id) => {
        const { x, y } = px(id);
        const hit = [12, 3, 40].includes(id), other = POOL_OTHER.includes(id);
        return (
          <g key={id}>
            <rect x={x} y={y} width={54} height={36} rx={5} fill={hit ? palette.sage : other ? palette.muted : palette.sunken} fillOpacity={hit ? 0.35 : other ? 0.2 : 1} stroke={hit ? palette.sage : palette.line} strokeWidth={hit ? 1.6 : 1} />
            <Label x={x + 27} y={y + 22} size={12} tone={hit ? "ink" : "muted"}>#{id}</Label>
          </g>
        );
      })}
      {HC_BLOCKS.slice(0, 3).map((b, i) => {
        const p = px(b.phys!);
        return <line key={i} x1={bx(i) + 50} y1={BY + 70} x2={p.x + 27} y2={p.y - 2} stroke={palette.sage} strokeWidth={1.4} strokeDasharray="2 3" markerEnd="url(#arrow)" />;
      })}
      <g transform="translate(20 322)">
        <rect width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage} /><Label x={18} y={10} anchor="start" size={11}>reused</Label>
        <rect x={84} width={12} height={12} rx={2} fill={palette.muted} fillOpacity={0.2} stroke={palette.line} /><Label x={102} y={10} anchor="start" size={11}>other requests</Label>
        <rect x={210} width={12} height={12} rx={2} fill={palette.sunken} stroke={palette.line} /><Label x={228} y={10} anchor="start" size={11}>free</Label>
      </g>
      <Label x={470} y={212} anchor="start" size={12} tone="ink" bold>hash table</Label>
      {[["h₀", 12], ["h₁", 3], ["h₂", 40]].map(([h, p], k) => (
        <g key={k}>
          <rect x={470} y={224 + k * 30} width={170} height={26} rx={5} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} strokeWidth={1} />
          <Label x={490} y={241 + k * 30} anchor="start" size={12} tone="ink">{h}  →  block #{p}</Label>
        </g>
      ))}
      <Label x={470} y={328} anchor="start" size={11}>h₃: not in the table</Label>
    </Svg>
  );
}

/* Radix tree: one node position table, three states. */
type EdgeS = "new" | "hit" | "idle";
function TreeEdge({ x1, y1, x2, y2, s, label, w = 3, below = false }: { x1: number; y1: number; x2: number; y2: number; s: EdgeS; label: string; w?: number; below?: boolean }) {
  const tone: Tone = s === "new" ? "clay" : s === "hit" ? "sage" : "muted";
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={palette[tone]} strokeWidth={w} strokeLinecap="round" opacity={s === "idle" ? 0.5 : 1} />
      <circle cx={x2} cy={y2} r={5} fill={palette.card} stroke={palette[tone]} strokeWidth={2} />
      <Label x={+((x1 + x2) / 2).toFixed(1)} y={+((y1 + y2) / 2 + (below ? 20 : -9)).toFixed(1)} size={12} tone={s === "idle" ? "muted" : "ink"}>{label}</Label>
    </g>
  );
}
const RADIX_STEPS = [
  { title: "After R1: system prompt + Q1", text: <>The tree was empty, so all 2,040 tokens were computed and stored as one edge from the root.</>, tally: "reused 0 / computed 2,040" },
  { title: "After R2: system prompt + Q2", text: <>R2 matches the first 2,000 tokens, then diverges. The edge is <strong>split</strong> at that point; only Q2 is computed.</>, tally: "reused 2,000 / computed 60" },
  { title: "After R3: R1's conversation, next turn", text: <>R3 walks down the Q1 branch, including the answer that was stored while it was decoded. Only the 30-token follow-up is new.</>, tally: "reused 2,160 / computed 30" },
];
function RadixGrowth() {
  return (
    <Stepper steps={RADIX_STEPS} render={(s) => (
      <Svg w={660} h={230} label={`Radix tree of cached prompts after request ${s + 1}`}>
        <circle cx={30} cy={120} r={7} fill={palette.ink} />
        <Label x={30} y={146} size={11}>root</Label>
        {s === 0 && <TreeEdge x1={30} y1={120} x2={500} y2={120} s="new" label="system prompt (2,000) + Q1 (40)" w={4} />}
        {s >= 1 && <>
          <TreeEdge x1={30} y1={120} x2={240} y2={120} s="hit" label="system prompt (2,000)" w={6} />
          <TreeEdge x1={240} y1={120} x2={370} y2={64} s={s === 2 ? "hit" : "idle"} label="Q1 (40)" />
          <TreeEdge x1={240} y1={120} x2={370} y2={176} s={s === 1 ? "new" : "idle"} label="Q2 (60)" below />
          <Label x={228} y={146} anchor="end" size={11} tone="ochre">split here</Label>
        </>}
        {s === 2 && <>
          <TreeEdge x1={370} y1={64} x2={500} y2={64} s="hit" label="answer 1 (120)" />
          <TreeEdge x1={500} y1={64} x2={630} y2={64} s="new" label="follow-up (30)" />
        </>}
        <Label x={630} y={212} anchor="end" size={12} tone="ink" bold>{RADIX_STEPS[s].tally}</Label>
        <g transform="translate(20 204)">
          <line x1={0} y1={4} x2={18} y2={4} stroke={palette.clay} strokeWidth={3} /><Label x={24} y={8} anchor="start" size={11}>computed now</Label>
          <line x1={118} y1={4} x2={136} y2={4} stroke={palette.sage} strokeWidth={3} /><Label x={142} y={8} anchor="start" size={11}>reused</Label>
          <line x1={200} y1={4} x2={218} y2={4} stroke={palette.muted} strokeWidth={3} opacity={0.5} /><Label x={224} y={8} anchor="start" size={11}>cached, not used</Label>
        </g>
      </Svg>
    )} />
  );
}

function RadixEviction() {
  const T = { x: 220, y: 92 };
  const F = { x: 220, y: 236 };
  const leaves = [
    { n: "Q1", y: 30, ref: 1, t: "running" },
    { n: "Q2", y: 72, ref: 0, t: "40 s ago", ev: true },
    { n: "Q3", y: 114, ref: 1, t: "running" },
    { n: "Q4", y: 156, ref: 0, t: "3 s ago" },
  ];
  const badge = (x: number, y: number, r: number) => (
    <g>
      <circle cx={x} cy={y} r={10} fill={r > 0 ? palette.sage : palette.sunken} fillOpacity={r > 0 ? 0.3 : 1} stroke={r > 0 ? palette.sage : palette.line} />
      <Label x={x} y={y + 4} size={11} tone="ink" bold>{r}</Label>
    </g>
  );
  const cross = (x: number, y: number) => (
    <g stroke={palette.clay} strokeWidth={2.4} strokeLinecap="round">
      <line x1={x - 7} y1={y - 7} x2={x + 7} y2={y + 7} /><line x1={x - 7} y1={y + 7} x2={x + 7} y2={y - 7} />
    </g>
  );
  return (
    <Svg w={660} h={312} label="A radix tree with a shared system-prompt trunk, four question leaves and a few-shot branch; the unused leaves Q2 and Q5 are evicted first">
      <circle cx={30} cy={164} r={7} fill={palette.ink} />
      <Label x={30} y={190} size={11}>root</Label>
      <line x1={30} y1={164} x2={T.x} y2={T.y} stroke={palette.blue} strokeWidth={9} strokeLinecap="round" opacity={0.7} />
      <Label x={88} y={106} size={12} tone="ink" bold>system prompt</Label>
      <line x1={30} y1={164} x2={F.x} y2={F.y} stroke={palette.blue} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
      <Label x={128} y={234} size={12} tone="ink">few-shot examples</Label>
      {leaves.map((l) => (
        <g key={l.n} opacity={l.ev ? 0.55 : 1}>
          <line x1={T.x} y1={T.y} x2={360} y2={l.y} stroke={palette.blue} strokeWidth={2.5} strokeDasharray={l.ev ? "4 3" : undefined} opacity={0.7} />
          <circle cx={360} cy={l.y} r={5} fill={palette.card} stroke={palette.blue} strokeWidth={2} />
        </g>
      ))}
      {leaves.map((l) => (
        <g key={l.n + "t"}>
          <Label x={372} y={l.y + 4} anchor="start" size={12} tone="ink" bold>{l.n}</Label>
          {badge(410, l.y, l.ref)}
          <Label x={428} y={l.y + 4} anchor="start" size={11}>{l.t}</Label>
          {l.ev && <>{cross(510, l.y)}<Label x={524} y={l.y + 4} anchor="start" size={11} tone="clay" bold>evicted (LRU leaf, ref 0)</Label></>}
        </g>
      ))}
      <line x1={F.x} y1={F.y} x2={360} y2={F.y} stroke={palette.blue} strokeWidth={2.5} strokeDasharray="4 3" opacity={0.45} />
      <circle cx={360} cy={F.y} r={5} fill={palette.card} stroke={palette.blue} strokeWidth={2} opacity={0.55} />
      <Label x={372} y={F.y + 4} anchor="start" size={12} tone="ink" bold>Q5</Label>
      {badge(410, F.y, 0)}
      <Label x={428} y={F.y + 4} anchor="start" size={11}>55 s ago</Label>
      {cross(510, F.y)}<Label x={524} y={F.y + 4} anchor="start" size={11} tone="clay" bold>evicted (LRU leaf, ref 0)</Label>
      {badge(T.x, T.y - 22, 2)}
      <Label x={T.x + 14} y={T.y - 32} anchor="start" size={11}>1 s ago</Label>
      {badge(F.x, F.y + 22, 0)}
      <Label x={F.x + 14} y={F.y + 36} anchor="start" size={11}>55 s ago: becomes a leaf once Q5 is gone</Label>
      <Label x={20} y={36} anchor="start" size={11} tone="ink" bold>trunk = inner node:</Label>
      <Label x={20} y={51} anchor="start" size={11}>cannot be evicted while</Label>
      <Label x={20} y={66} anchor="start" size={11}>it has children</Label>
      <line x1={112} y1={70} x2={176} y2={106} stroke={palette.muted} strokeWidth={1} />
      <g transform="translate(20 300)">
        {badge(6, -4, 1)}<Label x={22} y={0} anchor="start" size={11}>running requests using the node (reference count)</Label>
      </g>
    </Svg>
  );
}

const LAYOUT_BAD: [string, number][] = [["timestamp 10:42:07", 124], ["user name", 76], ["system prompt (2,000)", 150], ["tool definitions (1,500)", 156], ["question", 80]];
const LAYOUT_GOOD: [string, number][] = [["tool definitions (1,500)", 156], ["system prompt (2,000)", 150], ["conversation so far", 128], ["timestamp, user name", 132], ["question", 66]];
function PromptLayouts() {
  const row = (segs: [string, number][], y: number, reuseUntil: number) => {
    let x = 12;
    return segs.map(([t, w], i) => {
      const el = <Seg key={t} x={x} y={y} w={w - 3} h={32} tone={i < reuseUntil ? "sage" : "clay"} text={t} size={11} />;
      x += w;
      return el;
    });
  };
  const goodX = 12 + 156 + 150 + 128;
  return (
    <Svg w={660} h={240} label="The same prompt parts in two orders: with the timestamp first nothing is reused; with stable parts first more than 3,500 tokens are reused">
      <Label x={12} y={22} anchor="start" size={12} tone="ink" bold>cache-hostile: variable content first</Label>
      {row(LAYOUT_BAD, 34, 0)}
      <path d="M12 74 l6 -7 l6 7 z" fill={palette.clay} />
      <Label x={30} y={84} anchor="start" size={11} tone="clay" bold>first difference: token 1</Label>
      <Label x={648} y={84} anchor="end" size={12} tone="clay" bold>0 tokens reused</Label>
      <Label x={12} y={130} anchor="start" size={12} tone="ink" bold>cache-friendly: stable content first</Label>
      {row(LAYOUT_GOOD, 142, 3)}
      <path d={`M${goodX} 182 l6 -7 l6 7 z`} fill={palette.clay} />
      <Label x={goodX + 18} y={192} anchor="start" size={11} tone="clay" bold>first difference</Label>
      <path d={`M12 202 V210 H${goodX - 4} V202`} fill="none" stroke={palette.sage} strokeWidth={1.5} />
      <Label x={+((12 + goodX) / 2).toFixed(1)} y={228} size={12} tone="sage" bold>3,500+ tokens reused</Label>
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
        <em>Fragmentation and PagedAttention</em> ended with two samples of one prompt sharing the same blocks. Can complete strangers share too? Picture a customer-support chatbot. Every request starts with the same 2,000-token system prompt: who the bot is, the company&rsquo;s policies, a few example answers.
        Then comes the customer&rsquo;s actual question, maybe 50 tokens. The server prefills all 2,050 tokens, computes their keys and values, writes the answer, and throws the KV cache away.
        A second later the next customer arrives, and the server computes the keys and values of the <em>same</em> 2,000 tokens all over again.
      </p>
      <p>
        This chapter is about not doing that. <strong>Prefix caching</strong> keeps the KV cache of text that many requests share and reuses it. You will see why only a <em>prefix</em> can be reused,
        how vLLM finds a match by hashing blocks, how SGLang organises the cache as a tree of prompts, what it saves (and what it does not), and how to write prompts that hit the cache.
      </p>

      <h2>The same work, again and again</h2>
      <p>
        First, how much work is wasted? Recall the rule of thumb from <em>Parameter and FLOP budget</em>: a forward pass costs about 2 FLOPs per parameter per token.
        For Llama 3 8B the 2,000-token system prompt costs 2 × 8.03 billion × 2,000 ≈ <strong>32 TFLOP</strong> of prefill. Recall from <em>Prefill vs decode</em> that prefill is compute-bound, so at a realistic 55% of an H100&rsquo;s 989 TFLOP/s that takes about <strong>60 ms</strong>.
      </p>
      <p>
        Sixty milliseconds sounds small. Now multiply. At 20 requests per second, the GPU spends 20 × 60 ms = 1.2 seconds of compute <em>every second</em> recomputing the identical system prompt.
        One H100 cannot keep up with the system prompt alone, before it has written a single word for anyone. And every one of those customers waits an extra 60 ms for their first token.
      </p>
      <Figure title="Three requests repeat the same work" caption="Notice that the long blue system prompt is the same in all three requests, so two thirds of this GPU work repeats a computation that was already done.">
        <ThreeRequests />
      </Figure>

      <h2>Why a prefix, and only a prefix, can be reused</h2>
      <p>
        Can we really reuse keys and values computed for a different request? Recall from <em>Self-attention step by step</em> that in a decoder-only model each token may look only at itself and the tokens <em>before</em> it (the causal mask).
        So the key and value of token number 7, in every layer, depend on tokens 1 to 7 and on nothing after them.
      </p>
      <p>
        That gives the rule. If two prompts agree on their first <Tex>{"n"}</Tex> tokens, then the keys and values for those <Tex>{"n"}</Tex> positions are <strong>exactly equal</strong> in both, bit for bit (given the same model, weights and numeric format).
        Whatever comes afterwards cannot reach back and change them. One stored copy can serve both requests.
      </p>
      <p>
        The rule also shows the limit. Suppose two prompts differ only in token 3: <em>&ldquo;Today is Monday. You are a helpful assistant&hellip;&rdquo;</em> versus <em>&ldquo;Today is Tuesday. You are a helpful assistant&hellip;&rdquo;</em>.
        The words &ldquo;You are a helpful assistant&rdquo; are the same, but the attention in layer 1 mixes &ldquo;Monday&rdquo; or &ldquo;Tuesday&rdquo; into them, so from layer 2 on their keys and values are different.
        So from token 3 onwards nothing can be reused, even though most of the text is identical. Identical text in the middle of a prompt is not reusable; only a shared <em>beginning</em> is.
      </p>
      <Figure title="The match ends at the first difference" caption="Notice that the key and value columns match only for the tokens before the first difference; &ldquo;You are a helpful assistant&rdquo; is identical text, yet its K/V differs because attention mixed in Monday or Tuesday.">
        <CausalBoundary />
      </Figure>
      <Quiz
        q="Two prompts are identical except that one has an extra space in its very first line. How much of the KV cache can they share?"
        choices={[
          "Almost all of it, since 99.9% of the text is the same.",
          "Only the tokens before the first token that differs.",
          "All of it, because whitespace is ignored by the model.",
          "Everything except the line with the space.",
        ]}
        answer={1}
        explain="Each token's keys and values depend on every token before it. The extra space changes the token sequence (it usually produces a different token), so every position from that point on sees a different history and gets different K and V. Only the identical beginning is shareable."
      />

      <h2>Finding a match: hashing blocks</h2>
      <p>
        The previous chapter, <em>Fragmentation and PagedAttention</em>, already did the hard part. The KV cache lives in fixed-size blocks (16 tokens in vLLM), each request has a block table, and two block tables may point at the same physical block, protected by a reference count.
        For parallel sampling the sharing was easy because the engine <em>knew</em> the samples shared a prompt. Across unrelated requests the engine must <em>discover</em> it: when a new prompt arrives, which of its blocks already exist in memory?
      </p>
      <p>
        vLLM&rsquo;s answer, called <strong>automatic prefix caching</strong>, is to give every full block a name that describes the entire history leading up to it. The name is a hash:
      </p>
      <Tex block>{"h_i = \\text{hash}\\big(h_{i-1},\\ \\text{tokens of block } i,\\ \\text{extras}\\big)"}</Tex>
      <p>
        Because <Tex>{"h_{i-1}"}</Tex> already summarises every block before it, two blocks get the same hash only if they hold the same tokens <em>and</em> sit behind the same prefix. That is exactly the condition under which their KV is identical.
        The <em>extras</em> cover anything else that changes the KV: which LoRA adapter is active (a small add-on that changes the model for one task), the hashes of any images in the block, and an optional <strong>cache salt</strong> (a secret word per customer, explained below).
        A global table maps each hash to the physical block holding its KV.
      </p>
      <p>Here is a worked example with a toy block size of 4 tokens. Request 1 has been served; request 2 arrives.</p>
      <DataTable
        head={["Block", "Request 1 tokens", "Request 2 tokens", "Hash for request 2", "Result"]}
        rows={[
          ["0", "You are a helpful", "You are a helpful", "h₀ = hash(∅, tokens)", "hit: reuse physical block #12"],
          ["1", "support bot for Acme", "support bot for Acme", "h₁ = hash(h₀, tokens)", "hit: reuse #3"],
          ["2", ". Be polite and", ". Be polite and", "h₂ = hash(h₁, tokens)", "hit: reuse #40"],
          ["3", "brief. Q: where", "brief. Q: how", "h₃ = hash(h₂, tokens)", "miss: tokens differ, compute"],
          ["4", "is my parcel?", "do I return", "h₄ = hash(h₃, tokens)", "miss: computed"],
          ["5", "(partial, 0 tok)", "an item? (2 tok)", "not hashed yet", "partial block, never shared"],
        ]}
      />
      <p>
        The engine walks request 2&rsquo;s blocks in order, looking up each hash, and stops at the first miss. The 12 tokens of blocks 0–2 are not prefilled at all: their block table entries simply point at the existing physical blocks, whose reference counts go up by one.
        Prefill starts at token 13. Note the rounding: the matched prefix is always a whole number of blocks, and a partly filled last block is never shared, because more tokens will still be written into it.
      </p>
      <Code title="the lookup, in Python-like pseudocode">{`def allocate_with_prefix_cache(tokens, block_size=16):
    table, parent = [], None
    for i in range(len(tokens) // block_size):         # full blocks only
        chunk = tuple(tokens[i*block_size:(i+1)*block_size])
        h = hash((parent, chunk, extra_keys))           # extra_keys: LoRA id, image hashes, cache_salt
        block = cached_blocks.get(h)
        if block is None:                               # first miss: stop matching
            break
        block.ref_count += 1
        table.append(block)
        parent = h
    num_cached = len(table) * block_size
    return table, num_cached                            # prefill runs only on tokens[num_cached:]`}</Code>
      <Figure title="Each hash includes the one before it" caption="Notice that each hash feeds into the next, so blocks 0–2 hit and point straight at existing physical blocks, while matching stops at the first miss and the partial last block is never hashed.">
        <HashChain />
      </Figure>
      <p>
        What happens to a cached block when the request that used it finishes? Its reference count drops to zero, but vLLM does not erase it. The block goes onto the free list <em>with its contents and hash intact</em>.
        If a new request asks for that hash before the block is handed out again, it is a hit. When the engine needs a fresh block, it takes the one that has gone unused the longest: <strong>least recently used</strong> (LRU) eviction.
        So the prefix cache costs no extra memory at all. It lives in memory that would otherwise be idle, and running requests always win.
      </p>

      <h2>A tree of prefixes: RadixAttention</h2>
      <p>
        SGLang, from the LMSYS group (Zheng et al., NeurIPS 2024), organises the same idea differently. Think of all the prompts the server has seen recently. Many share a beginning, branch apart, and some branch again.
        That shape is a tree, and SGLang stores it as a <Term tip="A tree in which each edge is labelled with a run of tokens, not a single token, and a node with only one child is merged into its parent. It stores many sequences that share beginnings compactly.">radix tree</Term>:
        each edge holds a run of tokens together with their KV blocks, and the path from the root to any node spells out a cached prefix. SGLang calls the technique <strong>RadixAttention</strong>.
      </p>
      <p>Follow three requests through it.</p>
      <ol>
        <li><strong>R1 = system prompt + question 1.</strong> The tree is empty, so all tokens are computed. Afterwards the tree has one edge from the root: &ldquo;system prompt + question 1&rdquo;.</li>
        <li><strong>R2 = system prompt + question 2.</strong> The lookup walks down from the root and matches the system prompt, then diverges. The edge is <em>split</em> at that point into a shared &ldquo;system prompt&rdquo; edge with two children, &ldquo;question 1&rdquo; and &ldquo;question 2&rdquo;. Only question 2 is prefilled.</li>
        <li><strong>R3 = R1&rsquo;s conversation, next turn:</strong> system prompt + question 1 + the bot&rsquo;s answer + a follow-up. It matches all the way down the &ldquo;question 1&rdquo; branch, and only the answer (already generated, so its KV was already stored when it was decoded) and follow-up hang off as a new child. In practice only the follow-up needs prefill.</li>
      </ol>
      <Figure title="The shared start becomes one trunk" caption="Step through the three requests. Notice the edge split in step 2, and how the shared trunk serves every branch below it.">
        <RadixGrowth />
      </Figure>
      <p>
        Each node carries a reference count of running requests that use it. When memory runs short, SGLang evicts the <strong>least recently used leaf</strong> whose count is zero. Evicting leaves first is the clever part: a shared trunk like the system prompt is an inner node,
        so it stays cached as long as any branch below it survives, and only becomes a leaf (and evictable) once all its branches have gone.
      </p>
      <p>
        The tree also lets the scheduler help. When many requests are waiting, SGLang serves the ones with the <strong>longest cached prefix</strong> first, instead of strictly first come, first served, so that requests sharing a branch run while that branch is still in memory.
        The paper proves that visiting requests in depth-first order of the tree maximises the hit rate (when the cache can hold the longest request), and warns that pure greedy ordering can starve unlucky requests, so real schedulers mix in fairness.
        Across agent, few-shot, reasoning, JSON, RAG and multi-turn chat benchmarks, SGLang reported hit rates of 50–99% and <strong>up to 6.4× higher throughput</strong> than the engines it was compared against.
      </p>
      <Figure title="Remove the oldest leaf first" caption="Notice that only leaves with a reference count of 0 are evicted, oldest first, so the widely shared system prompt is the last thing to go.">
        <RadixEviction />
      </Figure>
      <DataTable
        head={["", "Block hashing (vLLM)", "Radix tree (SGLang)"]}
        rows={[
          ["Lookup", "Hash each full block, probe a hash table, stop at the first miss", "Walk down the tree comparing tokens"],
          ["Match granularity", "Whole blocks (16 tokens by default)", "Token-level in the tree; KV still stored in pages"],
          ["Eviction", "LRU over free blocks (reference count 0)", "LRU over leaves (reference count 0)"],
          ["Scheduling", "First come, first served by default", "Can prefer requests with longer cached prefixes"],
          ["Default", "On in vLLM V1", "On; turn off with --disable-radix-cache"],
        ]}
      />
      <Analogy title="A shared stack of photocopies">
        <p>
          Imagine an office where every new case starts with the same 40-page policy pack. Instead of printing it for each case, the clerk keeps a copy on the shelf and clips it to the front of each new folder.
          Some cases also share a second section, say the returns appendix, so that sits on the shelf too, filed under the policy pack. When the shelf is full, the clerk throws out the copy nobody has touched for longest,
          starting with the most specific appendices; the policy pack, which everything else builds on, goes last.
        </p>
        <p>Where it breaks: a photocopy can be clipped to any folder, in any position. Cached KV only works at the very front; an appendix is useless unless everything before it matches too.</p>
      </Analogy>

      <h2>What it saves, and what it does not</h2>
      <p>
        A cache hit removes prefill work for the matched tokens. That cuts two things: <strong>time to first token</strong> (TTFT) for the user, and <strong>GPU compute</strong> that the server can spend on other requests.
        It does nothing for decode. The output tokens still have to be generated one by one, and each decode step still reads the full KV cache, shared part included (recall from <em>Why decode is memory-bound</em> that decode cost grows with context length, not with how the context was computed).
      </p>
      <Figure title="Long shared starts save the most" caption="Drag the shared prefix, the unique part and the hit rate. Notice that a long shared prefix with a short question gives the biggest win, that the cached prefill can never drop below the 4.8 ms weight read, and how quickly an uncached system prompt saturates the GPU as requests per second rise.">
        <Savings />
      </Figure>
      <p>
        Two details from the figure are worth spelling out. First, the time with a hit does not fall to zero. Even a tiny prefill must stream all 16 GB of weights through the chip once, about 4.8 ms on an H100. That is the roofline from <em>The roofline model</em> again: with few tokens, prefill turns memory-bound.
        Second, the memory cost is real but modest. A 2,000-token prefix of Llama 3 8B is 2,000 × 128 KiB ≈ 262 MB, stored <em>once</em> no matter how many requests use it at the same time. Without caching, 50 concurrent requests would each hold their own copy, about 13 GB. So sharing also <em>saves</em> memory, which allows a bigger batch.
      </p>
      <p>The win is largest wherever many requests share a long beginning:</p>
      <ul>
        <li><strong>System prompts and few-shot examples</strong>: the chatbot above.</li>
        <li><strong>Multi-turn chat</strong>: turn 5 of a conversation is turns 1–4 plus a new message, so the whole history is a prefix of the next request.</li>
        <li><strong>Agents</strong>: each step re-sends the growing history plus a tool result. You will see in <em>Agentic and multi-step workloads</em> that this can make prefix caching the difference between affordable and not.</li>
        <li><strong>Many questions about one document</strong>: put the document first, the question last.</li>
        <li><strong>Parallel sampling, beam search and tree search</strong>: many continuations of one prompt.</li>
      </ul>
      <Picture>
        <p>
          The KV pool is not only a workspace for running requests; it is also a cache of past prompts, organised as a tree of shared beginnings. A new request walks down that tree as far as its tokens match,
          borrows every block on the way, and computes only the branch that is new. Idle blocks stay filled until someone needs the space.
        </p>
      </Picture>

      <h2>Writing prompts that hit the cache</h2>
      <p>
        Because matching stops at the first differing token, the <em>order</em> of a prompt decides the hit rate. The rule is simple: <strong>stable content first, variable content last</strong>.
      </p>
      <Figure title="Put what never changes first" caption="Notice that the same content, reordered so the stable parts come first, moves the first difference from token 1 to after 3,500+ tokens.">
        <PromptLayouts />
      </Figure>
      <p>Common ways teams accidentally get a hit rate of zero:</p>
      <ul>
        <li>A <strong>timestamp, request ID or user name</strong> at the top of the system prompt. Put it after the stable part, or leave it out.</li>
        <li><strong>Tool definitions or JSON</strong> serialised in a random order (for example, keys taken from an unordered map). Sort them.</li>
        <li><strong>Editing history</strong>: summarising or trimming the start of a long conversation changes the prefix, so the next turn misses completely.</li>
        <li><strong>Retrieved documents</strong> (looked up and pasted into the prompt, known as RAG) inserted before the instructions, in a different order each time.</li>
      </ul>
      <p>
        Commercial APIs expose the same mechanism and price it. Anthropic&rsquo;s API lets you mark the end of the cacheable part with <code>cache_control</code>; the prefix is built in the order tools, then system prompt, then messages, so changing a tool definition invalidates everything after it.
        A cache write costs 1.25× the normal input price (for the default 5-minute lifetime) and a read costs a tenth of it or less, depending on the model. OpenAI caches long prompts automatically and also bills cached tokens at a discount.
        Those prices are a fair hint at the underlying economics: a cache hit really does skip most of the work.
      </p>
      <Code title="marking a cacheable prefix with Anthropic's Messages API">{`{
  "model": "claude-sonnet-5-6",
  "max_tokens": 1024,
  "system": [
    { "type": "text", "text": "<2,000 tokens of policies and examples>",
      "cache_control": { "type": "ephemeral" } }
  ],
  "messages": [ { "role": "user", "content": "Where is my parcel?" } ]
}`}</Code>
      <p>On your own GPUs, the engines do this without any change to the request:</p>
      <Code title="turning prefix caching on (or off) in open-source engines">{`# vLLM V1: automatic prefix caching is on by default
vllm serve meta-llama/Llama-3.1-8B-Instruct            # --no-enable-prefix-caching turns it off

# SGLang: RadixAttention is on by default
python -m sglang.launch_server --model-path meta-llama/Llama-3.1-8B-Instruct   # --disable-radix-cache turns it off`}</Code>
      <Quiz
        q="A chat app puts the current date and time, to the second, as the first line of its 3,000-token system prompt. Prefix caching is on. What hit rate should it expect on the system prompt?"
        choices={[
          "About 100%, because the rest of the prompt never changes.",
          "About 50%.",
          "Close to 0%, because the first block differs for almost every request.",
          "It depends on the block size only.",
        ]}
        answer={2}
        explain="The first block contains the timestamp, so its hash differs every second, and every later block's hash includes the first one. Matching stops at block 0. Moving the timestamp to the end of the prompt (or rounding it to the day) restores nearly full reuse."
      />

      <h2>Across many GPUs, and between customers</h2>
      <p>
        A prefix cache lives in one engine&rsquo;s GPU memory. If a deployment runs ten copies of the model behind a load balancer that sends requests at random, a follow-up message lands on the replica holding its conversation only one time in ten.
        So large deployments route by cache: they send each request to the replica most likely to hold its prefix. That is <strong>cache-aware routing</strong>, covered in <em>Request routing and load balancing</em>; NVIDIA Dynamo, llm-d and the SGLang router all do a version of it.
      </p>

      <Figure title="Go back to the copy that remembers you" caption="Four new messages arrive from one chat. Switch between the two ways of sending them."><WhichCopy /></Figure>
      <p>
        A second limit is size. GPU memory holds a few hundred thousand tokens of KV; popular system prompts, long documents and paused conversations would happily fill far more.
        The natural next step is to move cold blocks to CPU memory or SSD instead of evicting them, the subject of the next chapter.
      </p>
      <Callout kind="warn" title="A shared cache can leak information">
        If users of one service share a cache, a cache hit is <em>observable</em>: the first token arrives noticeably faster. An attacker can time requests to learn whether someone else recently sent a particular prefix, a known timing side channel in hosted LLM APIs.
        Multi-tenant services therefore scope caches per customer or organisation. vLLM supports this with a per-request <code>cache_salt</code>, which is folded into the first block&rsquo;s hash so that different tenants can never match each other&rsquo;s blocks.
      </Callout>
      <Callout kind="note" title="Simplifications">
        The figure ignores attention FLOPs, which make long prefills cost more than the linear estimate, and so makes long-prompt savings look slightly smaller than they are.
        &ldquo;Bit-for-bit equal&rdquo; is true mathematically. In practice the last digits can differ between a fresh prefix and a cached one, for the reason you saw in <em>Why the same prompt gives different answers</em>. Both are valid results of the model.
      </Callout>

      <Quiz
        q="Prefix caching is on and the hit rate is 95% on a 6,000-token shared prefix. Which metric improves the least?"
        choices={[
          "Time to first token.",
          "Prefill GPU compute per request.",
          "Time per output token during decode.",
          "KV memory used by many concurrent requests that share the prefix.",
        ]}
        answer={2}
        explain="The cache skips prefill work, which helps TTFT and compute, and shared blocks are stored once, which saves memory. But each decode step still reads the whole 6,000-token KV cache, shared or not, so time per output token barely changes."
      />
      <Recap items={[
        <>In a causal model each token&rsquo;s keys and values depend only on the tokens before it, so prompts that share a beginning share that part of the KV cache exactly; identical text later in a prompt does not.</>,
        <>vLLM names each full block by a hash of its tokens and the previous block&rsquo;s hash, looks the chain up in a table and stops at the first miss; matches are whole blocks.</>,
        <>SGLang stores cached prefixes as a radix tree, evicts least recently used leaves first so shared trunks survive, and can schedule requests to maximise hits; it reported up to 6.4× higher throughput.</>,
        <>A hit cuts TTFT and prefill compute (never below one weight read) and stores shared KV once; it does not speed up decode.</>,
        <>Put stable content first and variable content last; scope caches per tenant, and route requests to the replica that holds their prefix.</>,
      ]} />
      <p>Next: <em>Offloading and compression</em>, where the KV cache spills out of GPU memory into CPU memory, SSDs and remote stores, or shrinks so that it fits.</p>
    </>
  );
}
