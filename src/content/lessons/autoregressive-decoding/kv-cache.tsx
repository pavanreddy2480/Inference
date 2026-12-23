"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, usePlay, type Tone,
  Picture, Recap, Quiz, Stats, Choice, Bars, Term, DataTable,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const r1 = (v: number) => Math.round(v * 10) / 10;
const GB = 1e9;

/* Real configs (from the Llama 3 model cards / config files). */
const MODELS = {
  "8b": { name: "Llama 3 8B", layers: 32, kvHeads: 8, headDim: 128, params: 8.03e9 },
  "70b": { name: "Llama 3 70B", layers: 80, kvHeads: 8, headDim: 128, params: 70.6e9 },
};
type ModelKey = keyof typeof MODELS;
const kvPerToken = (m: ModelKey, bytes = 2) => 2 * MODELS[m].layers * MODELS[m].kvHeads * MODELS[m].headDim * bytes;

/* ----------------------------------------------------------------------------
 * Figure 1: without a cache, every step redoes all earlier tokens.
 * ------------------------------------------------------------------------- */
function Recompute() {
  const [mode, setMode] = useState<"none" | "cache">("none");
  const [n, btn] = usePlay();
  const N = 10, c = 30, x0 = 120, y0 = 40;
  const words = ["The", "cat", "sat", "on", "the", "mat", "and", "then", "fell", "asleep"];
  const work = mode === "none" ? (N * (N + 1)) / 2 : N;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choice value={mode} onChange={setMode} options={[{ value: "none", label: "No cache: recompute" }, { value: "cache", label: "With KV cache" }]} />
        {btn}
      </div>
      <Svg w={660} h={y0 + N * c + 40} label="Grid of generation steps by token positions. Without a cache each step recomputes every earlier token; with a cache only the new one.">
        {words.map((w, i) => <Label key={w + i} x={x0 + i * c + c / 2 - 1} y={y0 - 10} size={11}>{w}</Label>)}
        {Array.from({ length: N }).map((_, s) => (
          <g key={s}>
            <Label x={x0 - 10} y={y0 + s * c + 19} anchor="end" size={11}>{`step ${s + 1}`}</Label>
            {Array.from({ length: s + 1 }).map((_, t) => {
              const isNew = t === s;
              const tone: Tone = isNew ? "clay" : mode === "none" ? "ochre" : "blue";
              return (
                <motion.rect key={`${n}-${mode}-${s}-${t}`} x={x0 + t * c} y={y0 + s * c} width={c - 3} height={c - 3} rx={4}
                  fill={palette[tone]} stroke={palette[tone]} strokeWidth={1}
                  initial={{ opacity: n ? 0 : 1, fillOpacity: 0 }}
                  animate={{ opacity: 1, fillOpacity: isNew || mode === "none" ? 0.55 : 0.06 }}
                  transition={{ delay: n ? s * 0.25 + t * 0.012 : 0, duration: 0.2 }} />
              );
            })}
          </g>
        ))}
        <g>
          <rect x={440} y={y0 + 10} width={14} height={14} rx={3} fill={palette.clay} fillOpacity={0.55} />
          <Label x={460} y={y0 + 21} anchor="start" size={11}>new token: computed</Label>
          <rect x={440} y={y0 + 34} width={14} height={14} rx={3} fill={mode === "none" ? palette.ochre : palette.blue} fillOpacity={mode === "none" ? 0.55 : 0.06} stroke={mode === "none" ? palette.ochre : palette.blue} />
          <Label x={460} y={y0 + 45} anchor="start" size={11}>{mode === "none" ? "old token: recomputed again" : "old token: K,V read from cache"}</Label>
          <Label x={440} y={y0 + 90} anchor="start" size={13} tone="ink" bold>{`token computations: ${work}`}</Label>
          <Label x={440} y={y0 + 110} anchor="start" size={11}>{mode === "none" ? "1 + 2 + … + 10 = 55" : "1 per step = 10"}</Label>
          <Label x={440} y={y0 + 150} anchor="start" size={11}>for a 1,000-token text:</Label>
          <Label x={440} y={y0 + 168} anchor="start" size={13} tone={mode === "none" ? "ochre" : "sage"} bold>{mode === "none" ? "500,500 computations" : "1,000 computations"}</Label>
        </g>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: the cache in action (reference Stepper, extended).
 * ------------------------------------------------------------------------- */
function CacheDemo() {
  const steps = [
    { title: "Prefill: process the prompt", text: "The prompt “The cat sat” goes through the model in one pass. In every layer, each token makes a key (K) and a value (V). We store them: that store is the KV cache." },
    { title: "Decode: a new token arrives", text: "The sampler picked “on”. Only this one token goes through the layers. It makes its own query (Q), key and value." },
    { title: "Its query reads the whole cache", text: "Attention compares the new query with every cached key, then mixes the cached values. Nothing about “The”, “cat” or “sat” is recomputed." },
    { title: "Append, and move on", text: "The new token's K and V are appended to the cache. The query is thrown away: no future token will ever need it." },
    { title: "Next token, same again", text: "“mat” arrives: one token of compute, one longer read of the cache, one more K,V pair stored. The cache grows by exactly one entry per token." },
  ];
  const labels = ["The", "cat", "sat", "on", "mat"];
  const cached = [3, 3, 3, 4, 4];
  const newTok = [-1, 3, 3, -1, 4];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={220} label="KV cache: keys and values stored per token; the new token's query reads them all">
        {labels.map((label, k) => {
          const inCache = k < cached[s] || (s === 4 && k === 4);
          const isNew = k === newTok[s];
          const tone: Tone = isNew ? "clay" : k < cached[s] ? "blue" : "line";
          const appended = (s === 3 && k === 3) || (s === 4 && k === 4);
          return (
            <g key={k}>
              <motion.rect x={40 + k * 118} y={20} width={96} height={36} rx={8} fill={palette[tone]} strokeWidth={1.5}
                animate={{ fillOpacity: inCache || isNew ? 0.2 : 0.03, stroke: palette[tone], opacity: k <= Math.max(cached[s] - 1, newTok[s]) || (s === 4) ? 1 : 0.25 }} />
              <Label x={88 + k * 118} y={43} size={14} tone="ink" bold>{label}</Label>
              <motion.g initial={false} animate={{ opacity: inCache && !(isNew && !appended) ? 1 : 0, y: inCache ? 0 : -8 }} transition={{ duration: 0.4 }}>
                <rect x={44 + k * 118} y={110} width={42} height={32} rx={6} fill={palette.blue} fillOpacity={appended ? 0.75 : 0.4} />
                <rect x={90 + k * 118} y={110} width={42} height={32} rx={6} fill={palette.plum} fillOpacity={appended ? 0.75 : 0.4} />
                <Label x={65 + k * 118} y={130} size={12} tone="ink" bold>K</Label>
                <Label x={111 + k * 118} y={130} size={12} tone="ink" bold>V</Label>
              </motion.g>
              {isNew && (
                <motion.g initial={{ opacity: 0 }} animate={{ opacity: s === 3 ? 0.3 : 1 }}>
                  <rect x={66 + k * 118} y={64} width={44} height={26} rx={6} fill={palette.clay} fillOpacity={0.5} />
                  <Label x={88 + k * 118} y={82} size={12} tone="ink" bold>Q</Label>
                </motion.g>
              )}
            </g>
          );
        })}
        {(s === 2 || s === 4) && labels.slice(0, cached[s]).map((_, k) => (
          <motion.line key={`q${s}${k}`} x1={88 + newTok[s] * 118} y1={90} x2={65 + k * 118} y2={108} stroke={palette.clay} strokeWidth={1.5}
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: k * 0.12, duration: 0.4 }} />
        ))}
        <rect x={30} y={102} width={600} height={48} rx={10} fill="none" stroke={palette.muted} strokeDasharray="5 4" />
        <Label x={36} y={170} anchor="start" size={12} tone="ink" bold>{`KV cache (one layer shown): ${cached[s] + (s === 4 ? 1 : 0)} entries`}</Label>
        <Label x={36} y={190} anchor="start" size={11}>Every layer has its own cache like this one; Llama 3 8B has 32 of them.</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * Figure 3: exactly what is stored, from the whole cache down to one number.
 * ------------------------------------------------------------------------- */
function WhatIsStored() {
  const [layer, setLayer] = useState(1);
  const [head, setHead] = useState(1);
  const T = 6; // tokens shown
  return (
    <div>
      <Svg w={680} h={300} label="The cache as 32 layers, each holding 8 KV heads, each holding one key and one value vector of 128 numbers per token">
        <Label x={60} y={20} size={12} tone="ink" bold>32 layers</Label>
        {Array.from({ length: 32 }).map((_, i) => (
          <rect key={i} x={20} y={30 + i * 7.5} width={80} height={6} rx={2}
            fill={i + 1 === layer ? palette.clay : palette.blue} fillOpacity={i + 1 === layer ? 0.8 : 0.25} />
        ))}
        <Label x={60} y={286} size={11}>{`layer ${layer} selected`}</Label>
        <line x1={102} y1={r1(30 + (layer - 1) * 7.5 + 3)} x2={140} y2={40} stroke={palette.clay} />
        <line x1={102} y1={r1(30 + (layer - 1) * 7.5 + 3)} x2={140} y2={270} stroke={palette.clay} />
        <rect x={140} y={30} width={250} height={244} rx={10} fill={palette.card} stroke={palette.clay} />
        <Label x={265} y={22} size={12} tone="ink" bold>{`layer ${layer}: 8 KV heads`}</Label>
        {Array.from({ length: 8 }).map((_, h) => {
          const y = 40 + h * 29;
          const sel = h + 1 === head;
          return (
            <g key={h} onClick={() => setHead(h + 1)} style={{ cursor: "pointer" }}>
              {sel && <rect x={144} y={y - 3} width={242} height={28} rx={6} fill={palette.clay} fillOpacity={0.1} />}
              <Label x={176} y={y + 14} anchor="end" size={11} tone={sel ? "ink" : "muted"} bold={sel}>{`h${h + 1}`}</Label>
              {Array.from({ length: T }).map((_, t) => (
                <g key={t}>
                  <rect x={184 + t * 34} y={y} width={15} height={10} rx={2} fill={palette.blue} fillOpacity={0.5} />
                  <rect x={184 + t * 34} y={y + 11} width={15} height={10} rx={2} fill={palette.plum} fillOpacity={0.5} />
                  <rect x={200 + t * 34} y={y} width={13} height={21} rx={2} fill="none" />
                </g>
              ))}
            </g>
          );
        })}
        <Label x={292} y={290} size={11}>columns = tokens so far (6 shown)</Label>
        <line x1={388} y1={r1(40 + (head - 1) * 29 + 10)} x2={420} y2={70} stroke={palette.clay} />
        <rect x={420} y={50} width={250} height={150} rx={10} fill={palette.card} stroke={palette.clay} />
        <Label x={545} y={42} size={12} tone="ink" bold>{`layer ${layer}, head ${head}, one token`}</Label>
        <Label x={432} y={78} anchor="start" size={12} tone="ink" bold>key K</Label>
        {Array.from({ length: 16 }).map((_, i) => (
          <rect key={"k" + i} x={432 + i * 14} y={86} width={12} height={16} rx={2} fill={palette.blue} fillOpacity={0.2 + ((i * 53 + layer * 7 + head * 11) % 70) / 100} />
        ))}
        <Label x={432} y={128} anchor="start" size={12} tone="ink" bold>value V</Label>
        {Array.from({ length: 16 }).map((_, i) => (
          <rect key={"v" + i} x={432 + i * 14} y={136} width={12} height={16} rx={2} fill={palette.plum} fillOpacity={0.2 + ((i * 31 + layer * 5 + head * 13) % 70) / 100} />
        ))}
        <Label x={545} y={172} size={11}>each is 128 numbers (16 drawn)</Label>
        <Label x={545} y={188} size={11}>2 bytes each in BF16</Label>
        <Label x={545} y={228} size={12} tone="ink" bold>one token, whole model:</Label>
        <Label x={545} y={248} size={12} tone="clay" bold>2 × 32 × 8 × 128 × 2 B</Label>
        <Label x={545} y={268} size={12} tone="clay" bold>= 131,072 B = 128 KiB</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Layer" value={layer} min={1} max={32} onChange={setLayer} />
        <Slider label="KV head" value={head} min={1} max={8} onChange={setHead} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 4: size calculator vs GPU memory.
 * ------------------------------------------------------------------------- */
function SizeCalc() {
  const [m, setM] = useState<ModelKey>("8b");
  const [ctx, setCtx] = useState(8192);
  const [users, setUsers] = useState(16);
  const [gpus, setGpus] = useState(1);
  const perTok = kvPerToken(m);
  const weights = MODELS[m].params * 2;
  const kv = perTok * ctx * users;
  const cap = gpus * 80 * GB;
  const need = weights + kv;
  const W = 620, scale = W / Math.max(cap, need);
  const fits = need <= cap;
  const maxUsers = Math.max(0, Math.floor((cap - weights) / (perTok * ctx)));
  return (
    <div>
      <div className="flex flex-wrap gap-4">
        <Choice label="Model" value={m} onChange={(v) => { setM(v); if (v === "70b" && gpus < 2) setGpus(4); }} options={[{ value: "8b", label: "Llama 3 8B" }, { value: "70b", label: "Llama 3 70B" }]} />
        <Choice label="H100s (80 GB each)" value={gpus} onChange={setGpus} options={[1, 2, 4, 8].map((g) => ({ value: g, label: String(g) }))} />
      </div>
      <Svg w={660} h={120} label="Stacked bar of weights plus KV cache compared with total GPU memory">
        <motion.rect x={20} y={30} height={40} rx={4} fill={palette.blue} fillOpacity={0.5} initial={false} animate={{ width: r1(weights * scale) }} transition={{ duration: 0.25 }} />
        <motion.rect y={30} height={40} rx={4} fill={fits ? palette.plum : palette.clay} fillOpacity={0.5} initial={false}
          animate={{ x: r1(20 + weights * scale), width: r1(Math.max(1, kv * scale)) }} transition={{ duration: 0.25 }} />
        <motion.line y1={20} y2={80} stroke={palette.ink} strokeWidth={2} strokeDasharray="5 3" initial={false} animate={{ x1: r1(20 + cap * scale), x2: r1(20 + cap * scale) }} />
        <motion.text y={16} fontSize={11} fontWeight={600} fill={palette.ink} textAnchor="end" initial={false} animate={{ x: r1(20 + cap * scale) }}>{`GPU memory: ${gpus * 80} GB`}</motion.text>
        <Label x={20} y={96} anchor="start" size={12} tone="blue" bold>{`weights ${(weights / GB).toFixed(0)} GB`}</Label>
        <Label x={640} y={96} anchor="end" size={12} tone={fits ? "plum" : "clay"} bold>{`KV cache ${(kv / GB).toFixed(1)} GB${fits ? "" : ": does not fit!"}`}</Label>
        <Label x={20} y={114} anchor="start" size={11}>(BF16 weights and cache; real servers also reserve a few GB for activations and the runtime)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Context per request" value={ctx} min={512} max={131072} step={512} onChange={setCtx} format={(v) => `${(v / 1024).toFixed(v < 10240 ? 1 : 0)}K tok`} />
        <Slider label="Concurrent requests" value={users} min={1} max={256} onChange={setUsers} />
      </div>
      <Stats items={[
        ["KV per token", `${perTok / 1024} KiB`],
        ["KV per request", fmt(perTok * ctx, "B")],
        ["Total KV cache", fmt(kv, "B")],
        ["Max requests that fit", weights > cap ? "weights don't fit" : String(maxUsers)],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 5: the cache grows every token; GPU memory fills up.
 * ------------------------------------------------------------------------- */
const REQS = [
  { start: 0.0, prompt: 10, out: 6 },
  { start: 0.08, prompt: 12, out: 4 },
  { start: 0.16, prompt: 8, out: 6 },
  { start: 0.5, prompt: 10, out: 4 },
  { start: 0.7, prompt: 14, out: 4 },
  { start: 0.85, prompt: 10, out: 4 },
]; // sizes in GB (Llama 3 8B: 1 GB ≈ 7,600 tokens of cache)
function Growth() {
  const [n, btn] = usePlay();
  const [t, setT] = useState(1);
  useEffect(() => {
    if (!n) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const v = Math.min(1, (now - t0) / 6000);
      setT(v);
      if (v < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  const CAP = 80, WEIGHTS = 16;
  const sizeAt = (r: (typeof REQS)[number], tt: number) => {
    if (tt < r.start) return 0;
    return r.prompt + r.out * Math.min(1, (tt - r.start) / (1 - r.start));
  };
  // A request is admitted if, when it arrives, its prompt fits next to the caches already admitted.
  const admitted: boolean[] = [];
  REQS.forEach((r, i) => {
    const usedThen = WEIGHTS + REQS.slice(0, i).reduce((a, q, k) => a + (admitted[k] ? sizeAt(q, r.start) : 0), 0);
    admitted.push(usedThen + r.prompt <= CAP);
  });
  const sizes = REQS.map((r, i) => (t < r.start ? 0 : admitted[i] ? sizeAt(r, t) : -1));
  const W = 620, X = (gb: number) => 20 + (gb / CAP) * W;
  const tones: Tone[] = ["plum", "teal", "ochre", "sage", "clay", "plum"];
  let x = X(WEIGHTS);
  const tokens = Math.round(t * 2000);
  return (
    <div>
      <Svg w={660} h={240} label="GPU memory bar: fixed weights plus a growing KV cache segment for each active request">
        <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>one H100: 80 GB</Label>
        <Label x={640} y={20} anchor="end" size={12}>{n ? `time: step ${tokens}` : "end state shown: press Play"}</Label>
        <rect x={20} y={32} width={W} height={46} rx={6} fill={palette.sunken} stroke={palette.line} />
        <rect x={20} y={32} width={r1(X(WEIGHTS) - 20)} height={46} rx={6} fill={palette.blue} fillOpacity={0.45} />
        <Label x={r1((20 + X(WEIGHTS)) / 2)} y={60} size={11} tone="ink" bold>weights 16 GB</Label>
        {sizes.map((s, i) => {
          if (s <= 0) return null;
          const x0 = x, w = (s / CAP) * W;
          x += w;
          return (
            <g key={i}>
              <rect x={r1(x0)} y={32} width={r1(Math.max(0, w - 1))} height={46} fill={palette[tones[i]]} fillOpacity={0.5} />
              {w > 26 && <Label x={r1(x0 + w / 2)} y={60} size={11} tone="ink">{`R${i + 1}`}</Label>}
            </g>
          );
        })}
        {REQS.map((r, i) => {
          const s = sizes[i];
          const y = 100 + i * 21;
          const waiting = t >= r.start && s < 0;
          return (
            <g key={i}>
              <Label x={60} y={y + 12} anchor="end" size={11} tone="ink">{`request ${i + 1}`}</Label>
              <rect x={70} y={y} width={r1(Math.max(0, (s / CAP) * W))} height={14} rx={3} fill={palette[tones[i]]} fillOpacity={0.5} />
              <Label x={r1(76 + Math.max(0, (s / CAP) * W))} y={y + 12} anchor="start" size={11} tone={waiting ? "clay" : "muted"}>
                {t < r.start ? "not arrived" : waiting ? "waiting: no memory left" : `${s.toFixed(1)} GB of cache (~${fmt(s * 7630)} tokens)`}
              </Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
      <p className="mt-2 text-center text-xs text-muted">Schematic: six long-context requests on Llama 3 8B (128 KiB of cache per token, so 1 GB ≈ 7,600 tokens). Sizes are illustrative.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 7: reserving max length vs paged blocks.
 * ------------------------------------------------------------------------- */
function Paging() {
  const [mode, setMode] = useState<"reserve" | "paged">("reserve");
  const lens = [5, 11, 3, 8]; // tokens actually used, in blocks
  const MAX = 16, c = 18;
  const tones: Tone[] = ["plum", "teal", "ochre", "sage"];
  // paged: blocks scattered across a pool
  const pool = 48;
  const owner: number[] = Array(pool).fill(-1);
  if (mode === "paged") {
    const order: number[] = [];
    lens.forEach((l, r) => { for (let i = 0; i < l; i++) order.push(r); });
    // scatter blocks across the pool deterministically (7 and 48 share no factor, so no collisions)
    order.forEach((r, i) => { owner[(i * 7) % pool] = r; });
  }
  const used = lens.reduce((a, b) => a + b, 0);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "reserve", label: "Reserve max length per request" }, { value: "paged", label: "Paged blocks (PagedAttention)" }]} />
      <Svg w={660} h={200} label="KV memory layout: reserving the maximum length wastes space; paging hands out small blocks on demand">
        {mode === "reserve" ? lens.map((l, r) => (
          <g key={r}>
            <Label x={70} y={40 + r * 36} anchor="end" size={11} tone="ink">{`request ${r + 1}`}</Label>
            {Array.from({ length: MAX }).map((_, i) => (
              <rect key={i} x={80 + i * (c + 2)} y={26 + r * 36} width={c} height={c} rx={3}
                fill={i < l ? palette[tones[r]] : palette.sunken} fillOpacity={i < l ? 0.55 : 1}
                stroke={i < l ? palette[tones[r]] : palette.line} strokeDasharray={i < l ? undefined : "3 2"} />
            ))}
          </g>
        )) : Array.from({ length: pool }).map((_, i) => {
          const o = owner[i];
          return (
            <motion.rect key={i} x={80 + (i % 16) * (c + 2)} y={26 + Math.floor(i / 16) * 36} width={c} height={c} rx={3}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.01 }}
              fill={o >= 0 ? palette[tones[o]] : palette.sunken} fillOpacity={o >= 0 ? 0.55 : 1} stroke={o >= 0 ? palette[tones[o]] : palette.line} />
          );
        })}
        {mode === "paged" && <Label x={70} y={76} anchor="end" size={11} tone="ink">shared pool</Label>}
        <Label x={20} y={180} anchor="start" size={12} tone={mode === "reserve" ? "clay" : "sage"} bold>
          {mode === "reserve"
            ? `${MAX * 4} blocks reserved, ${used} used: ${(100 - (100 * used) / (MAX * 4)).toFixed(0)}% wasted`
            : `${used} blocks used, ${pool - used} free for new requests: nothing reserved in advance`}
        </Label>
        <Label x={640} y={180} anchor="end" size={11}>one square = one block of, say, 16 tokens</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * The chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        The previous chapter promised that a decode step only pushes <em>one</em> token through the model. That promise rests on
        a single trick, the <strong>KV cache</strong>. It is the reason decoding is affordable at all, and it is also the thing that
        fills up GPU memory and decides how many users one GPU can serve. This chapter builds it from scratch, measures it, and
        watches it grow.
      </p>

      <h2>The problem: attention looks back at everything</h2>
      <p>
        Recall <em>Self-attention step by step</em>. At every layer, each token makes three vectors: a <strong>query</strong>{" "}
        (Q, &ldquo;what am I looking for?&rdquo;), a <strong>key</strong> (K, &ldquo;what do I contain?&rdquo;) and a{" "}
        <strong>value</strong> (V, &ldquo;what do I pass on if you pick me?&rdquo;). The newest token&apos;s query is compared with the keys of{" "}
        <em>all</em> earlier tokens, and the result mixes their values.
      </p>
      <p>
        So to generate token 1,001, attention in every layer needs the keys and values of tokens 1 to 1,000. The naive way to get
        them is to run all 1,001 tokens through the model again. Then for token 1,002, run all 1,002 again. And so on.
      </p>
      <Figure title="Without a cache, every step repeats old work" caption="Press Play with “No cache”: each step redoes every earlier token, so the work forms a growing triangle. Switch to “With KV cache” and replay: only the diagonal is new work.">
        <Recompute />
      </Figure>
      <p>
        The triangle is the problem. Generating <Tex>{"n"}</Tex> tokens without a cache costs{" "}
        <Tex>{"1 + 2 + \\dots + n = \\tfrac{n(n+1)}{2}"}</Tex> token computations: work that grows with the <em>square</em> of the
        length. For a 1,000-token answer that is about 500 times more work than necessary.
      </p>

      <h2>The insight: old keys and values never change</h2>
      <p>
        Here is the key observation. Because attention is <strong>causal</strong>, a token only ever looks at tokens before it. So
        the key and value that &ldquo;cat&rdquo; produces in layer 5 depend only on &ldquo;The cat&rdquo;, and nothing written later can change
        them. Once computed, they are final.
      </p>
      <p>
        So compute them once, and keep them. During prefill, every layer stores the K and V of every prompt token. During each
        decode step, the new token computes its own Q, K and V, its query reads all the stored keys and values, and its own K and V
        are appended to the store. That store is the KV cache.
      </p>
      <Figure title="The new token asks, the old ones are ready" caption="Step through. The new token (red) brings a query that reads every cached key; then its own K and V join the cache. Old tokens are never recomputed.">
        <CacheDemo />
      </Figure>
      <Callout title="Key idea">
        The KV cache is not an approximation: the output is exactly the same as recomputing from scratch. It trades memory for
        compute. Each decode step now does one token&apos;s worth of matrix math, but must <em>read</em> the keys and values of every
        earlier token.
      </Callout>
      <p>
        Why are queries not cached? A query is only used by its own token, at the moment that token is processed. No later token
        ever asks for an earlier token&apos;s query. Likewise the MLP outputs of old tokens are never needed again. Only K and V are
        looked up by the future, so only K and V are kept.
      </p>

      <h2>Exactly what is stored</h2>
      <p>
        Let us be precise for Llama 3 8B. It has 32 layers. In each layer, attention has 32 query heads, but only{" "}
        <strong>8 key/value heads</strong>: groups of 4 query heads share one K and one V. This is called{" "}
        <Term tip="Grouped-query attention: several query heads share one key/value head. It shrinks the KV cache with little loss in quality. It has its own chapter in Part D.">grouped-query attention (GQA)</Term>.
        Each head works with vectors of 128 numbers.
      </p>
      <p>So for every token, in every layer, for every KV head, the cache holds one key vector and one value vector of 128 numbers each.</p>
      <Figure title="One key and one value for every token, head and layer" caption="Drag the layer and head sliders (or click a head). Every layer, every KV head, every token: one key and one value of 128 numbers.">
        <WhatIsStored />
      </Figure>
      <p>
        Put all the layers and tokens together and the cache is a solid block of numbers that grows in one direction:
      </p>
      <Picture3D scene="kvcache" title="The cache grows by one column per token" caption="Drag the slider to write more tokens. Watch the free space shrink while the old columns stay the same." />

      <h2>How big does it get?</h2>
      <p>Multiply it out. Per token, the cache stores:</p>
      <Tex block>{"\\text{bytes per token} = \\underbrace{2}_{K,\\,V} \\times \\underbrace{L}_{\\text{layers}} \\times \\underbrace{n_{kv}}_{\\text{KV heads}} \\times \\underbrace{d_{head}}_{\\text{dims}} \\times \\underbrace{b}_{\\text{bytes/number}}"}</Tex>
      <p>
        For Llama 3 8B in BF16: <Tex>{"2 \\times 32 \\times 8 \\times 128 \\times 2 = 131{,}072"}</Tex> bytes, exactly 128 KiB per
        token. Llama 3 70B has 80 layers with the same 8 KV heads of 128 dims: <Tex>{"2 \\times 80 \\times 8 \\times 128 \\times 2"}</Tex>{" "}
        = 320 KiB per token.
      </p>
      <p>Then the total simply multiplies by how many tokens each request holds and how many requests are running at once:</p>
      <Tex block>{"\\text{KV cache} = \\text{bytes per token} \\times \\text{context length} \\times \\text{batch size}"}</Tex>
      <p>
        Worked example: one 8K-token conversation on Llama 3 8B holds <Tex>{"8192 \\times 128\\text{ KiB} = 1"}</Tex> GiB of cache.
        Sixteen such conversations: 16 GiB, already as big as the model&apos;s weights. One full 128K-token context: 16 GiB by itself.
      </p>
      <Figure title="When does the cache outgrow the model?" caption="Pick a model and drag the sliders. Find the point where the purple KV cache becomes bigger than the blue weights, and where it no longer fits.">
        <SizeCalc />
      </Figure>

      <h2>The cache grows with every token</h2>
      <p>
        Weights are a fixed cost: load once, done. The cache is different: it is <em>per request</em> and it{" "}
        <em>grows by one entry per token</em>, through the whole conversation. A request arrives, prefill writes its prompt&apos;s K
        and V in one go (a jump), and then every decode step adds 128 KiB more. When a request finishes, its cache is freed.
      </p>
      <Figure title="Caches grow until the GPU is full" caption="Press Play. Each request's cache starts with its prompt and grows a little every step. Watch the GPU fill up until a new request has to wait.">
        <Growth />
      </Figure>
      <p>
        That is the practical limit on serving. Decode, as the next chapter shows, gets far more efficient when many requests run
        together in a batch. But every request in the batch needs its own cache in memory. So the batch size is capped by how many
        caches fit next to the weights.
      </p>
      <Figure title="Long contexts leave room for few users" caption="How many requests fit on one 80 GB H100 next to Llama 3 8B's 16 GB of weights, if each request uses its full context (BF16 cache).">
        <Bars log format={(v) => `${v} requests`} items={[
          { label: "2K tokens each (0.27 GB)", value: 238, tone: "sage" },
          { label: "8K tokens each (1.07 GB)", value: 59, tone: "teal" },
          { label: "32K tokens each (4.3 GB)", value: 14, tone: "ochre" },
          { label: "128K tokens each (17 GB)", value: 3, tone: "clay" },
        ]} />
      </Figure>
      <Picture>
        <p>
          The GPU&apos;s memory is a desk. The model&apos;s weights are a big reference book that takes up a fixed corner. Each user
          gets a notepad (their KV cache) that gains one line per word written. The number of users you can serve at once is the
          number of notepads that fit on the rest of the desk, and long conversations mean thick notepads.
        </p>
      </Picture>

      <Quiz
        q="You double the context length of every request and keep the batch size the same. What happens to the KV cache?"
        choices={["It stays the same", "It doubles", "It quadruples", "It halves"]}
        answer={1}
        explain="The cache is bytes-per-token × tokens × requests. It grows linearly with context: twice the tokens, twice the cache. (Attention compute is what grows quadratically without a cache.)"
      />

      <h2>How engineers fight back</h2>
      <p>
        Because the cache limits batch size, and batch size drives cost, a lot of inference engineering is about shrinking it or
        packing it better. Each of these gets its own chapter later (the first in Part E, the other two in Part D); here is the map.
      </p>
      <p>
        <strong>Waste less space: PagedAttention.</strong> Early servers reserved one big contiguous slab per request, sized for the{" "}
        <em>maximum</em> length, because they could not know how long the answer would be. Most of that slab sat empty. PagedAttention
        (the idea behind vLLM) instead hands out small fixed-size blocks on demand, like pages of virtual memory in an operating
        system. Nothing is reserved that is not used.
      </p>
      <Figure title="Paging fills the holes" caption="Toggle between the two layouts. Reserving the maximum leaves most squares empty; paging gives every block to whoever needs it next.">
        <Paging />
      </Figure>
      <p>
        <strong>Store fewer numbers: GQA and MLA.</strong> If Llama 3 8B gave every one of its 32 query heads its own K and V (plain
        multi-head attention), its cache would be 4× bigger: 512 KiB per token. Sharing 8 KV heads is already a 4× saving. DeepSeek&apos;s
        multi-head latent attention (MLA) compresses K and V even further.
      </p>
      <p>
        <strong>Store smaller numbers: KV quantization.</strong> Keeping the cache in 8-bit (FP8 or INT8) instead of 16-bit halves
        it, usually with little quality loss.
      </p>
      <DataTable
        head={["Llama 3 8B variant", "KV cache per token", "8K-token request"]}
        rows={[
          ["32 KV heads (plain MHA), BF16", "512 KiB", "4 GiB"],
          ["8 KV heads (GQA, the real model), BF16", "128 KiB", "1 GiB"],
          ["8 KV heads, FP8 cache", "64 KiB", "0.5 GiB"],
        ]}
      />

      <Quiz
        q="Why does a KV cache let a decode step process only one token?"
        choices={[
          "Because the model forgets earlier tokens",
          "Because earlier tokens' keys and values never change (causal attention), so they can be stored and reused",
          "Because the cache stores earlier tokens' outputs, so attention is skipped",
          "Because queries are cached",
        ]}
        answer={1}
        explain="Causal attention means a token's K and V depend only on earlier tokens, so they are final once computed. The new token still runs attention, reading every cached K and V, but nothing old is recomputed."
      />

      <Recap items={[
        <>Without a cache, every step recomputes all earlier tokens: total work grows with the <strong>square</strong> of the length.</>,
        <>Old tokens&apos; <strong>keys and values never change</strong> (causal attention), so we store them once: the <strong>KV cache</strong>. Exact, not approximate.</>,
        <>Stored: for every token, layer and KV head, one key and one value vector. <Tex>{"2 \\times L \\times n_{kv} \\times d_{head} \\times b"}</Tex> bytes per token: 128 KiB for Llama 3 8B, 320 KiB for 70B (BF16).</>,
        <>The cache grows by one entry per token, per request. At long contexts it outgrows the weights, and <strong>memory, not compute, caps the batch size</strong>.</>,
        <>Fixes: <strong>PagedAttention</strong> (no wasted reservations), <strong>GQA/MLA</strong> (fewer numbers per token), <strong>KV quantization</strong> (smaller numbers).</>,
      ]} />

      <p>Next: <em>Why decode is memory-bound</em>, because each step must read all the weights <em>and</em> this whole cache to make one token, and we should measure what that costs.</p>
    </>
  );
}
