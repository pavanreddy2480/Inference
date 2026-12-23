"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { SharedHeads } from "@/components/figures/basics";

/* Shared model shapes (from the published configs). */
type Shape = { name: string; L: number; q: number; kv: number; dh: number; params: number };
const LLAMA3_8B: Shape = { name: "Llama 3 8B", L: 32, q: 32, kv: 8, dh: 128, params: 8.03e9 };
const LLAMA3_70B: Shape = { name: "Llama 3 70B", L: 80, q: 64, kv: 8, dh: 128, params: 70.6e9 };
/** KV cache bytes per token: K and V, every layer, every KV head, FP16/BF16 (2 bytes). */
const kvPerToken = (L: number, kv: number, dh: number, bytes = 2) => 2 * L * kv * dh * bytes;
const kib = (b: number) => `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KiB`;
const H100_BW = 3.35e12;

const groupTones: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal", "clay", "blue", "sage", "plum", "ochre", "teal", "clay", "blue", "sage", "plum"];

/* ----------------------------------------------------------------------------
 * 1. The problem: KV cache bytes vs weight bytes, MHA vs GQA, for a 70B model.
 * ------------------------------------------------------------------------- */
function TheProblem() {
  const [tokK, setTokK] = useState(64); // thousands of cached tokens across all requests
  const tokens = tokK * 1000;
  const weights = LLAMA3_70B.params * 2;
  const mha = kvPerToken(80, 64, 128) * tokens;
  const gqa = kvPerToken(80, 8, 128) * tokens;
  const max = Math.max(weights, mha) * 1.02;
  return (
    <div>
      <Slider label="Tokens in the cache" value={tokK} min={1} max={512} onChange={setTokK} format={(v) => `${v}K`} />
      <p className="mb-3 mt-1 text-xs text-muted">Total over all requests: e.g. 64K could be one 64K-token chat, or 16 chats of 4K tokens each.</p>
      <Bars max={max} format={(v) => fmt(v, "B")} items={[
        { label: "Model weights (70B params, BF16)", value: weights, tone: "ochre" },
        { label: "KV cache if every head kept its own K,V (64 KV heads)", value: mha, tone: "clay", note: `${kib(kvPerToken(80, 64, 128))} per token` },
        { label: "KV cache as actually built (8 shared KV heads)", value: gqa, tone: "sage", note: `${kib(kvPerToken(80, 8, 128))} per token` },
      ]} />
      <p className="mt-3 text-center text-sm text-soft">
        Every decode step reads <strong>all</strong> of these bytes. With 64 KV heads the cache passes the weights at about{" "}
        <span className="font-mono">{Math.round(weights / kvPerToken(80, 64, 128) / 1000)}K</span> tokens; with 8 it takes{" "}
        <span className="font-mono">{Math.round(weights / kvPerToken(80, 8, 128) / 1000)}K</span>.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Query heads mapped to KV heads: the main sharing diagram.
 * ------------------------------------------------------------------------- */
const KV_OPTS = [16, 8, 4, 2, 1];
function Sharing() {
  const [idx, setIdx] = useState(2);
  const kv = KV_OPTS[idx];
  const Q = 16;
  const per = Q / kv;
  const W = 680, x0 = 20, colW = (W - 2 * x0) / Q; // 40 px per query head
  const qy = 48, kvy = 176;
  const name = kv === Q ? "MHA: every query head has its own K and V" : kv === 1 ? "MQA: one K and V shared by all 16 query heads" : `GQA: ${kv} KV heads, each shared by ${per} query heads`;
  const cells = kv * 2;
  return (
    <div>
      <Svg w={W} h={300} label="Sixteen query heads connected to a smaller number of shared key/value heads">
        <Label x={W / 2} y={20} size={13} tone="ink" bold>{name}</Label>
        <Label x={x0} y={qy - 8} anchor="start" size={11}>16 query heads (computed fresh for the new token, never cached)</Label>
        {Array.from({ length: Q }).map((_, h) => {
          const g = Math.floor(h / per);
          const cx = x0 + h * colW + colW / 2;
          const gx = x0 + (g * per + per / 2) * colW;
          return (
            <g key={h}>
              <motion.line x1={cx} y1={qy + 30} y2={kvy} stroke={palette[groupTones[g]]} strokeWidth={1.4} initial={false}
                animate={{ x2: gx, opacity: 0.8 }} transition={{ duration: 0.45 }} />
              <motion.rect x={x0 + h * colW + 4} y={qy} width={colW - 8} height={30} rx={6} initial={false}
                animate={{ fill: palette[groupTones[g]] }} fillOpacity={0.35} stroke={palette.line} transition={{ duration: 0.45 }} />
              <text x={cx} y={qy + 19} textAnchor="middle" fontSize={11} fill={palette.ink}>q{h + 1}</text>
            </g>
          );
        })}
        {Array.from({ length: Q }).map((_, g) => {
          const on = g < kv;
          const bx = x0 + g * per * colW + 4;
          const bw = per * colW - 8;
          return (
            <motion.g key={g} initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: 0.3 }}>
              <motion.rect y={kvy} height={34} rx={6} initial={false} animate={{ x: on ? bx : x0 + g * colW + 4, width: on ? bw : colW - 8 }}
                fill={palette[groupTones[g]]} fillOpacity={0.22} stroke={palette[groupTones[g]]} strokeWidth={1.6} transition={{ duration: 0.45 }} />
              {on && <text x={bx + bw / 2} y={kvy + 21} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{bw > 60 ? `K,V head ${g + 1}` : "K,V"}</text>}
            </motion.g>
          );
        })}
        <Label x={x0} y={kvy + 52} anchor="start" size={11}>{kv} key/value head{kv > 1 ? "s" : ""}: this is what goes into the KV cache</Label>
        {/* What one token stores per layer */}
        <Label x={x0} y={262} anchor="start" size={11} tone="ink" bold>Stored per token, per layer:</Label>
        {Array.from({ length: 32 }).map((_, i) => (
          <motion.rect key={i} x={210 + i * 14} y={250} width={11} height={18} rx={2} initial={false}
            animate={{ opacity: i < cells ? 1 : 0.12, fill: i % 2 === 0 ? palette.blue : palette.plum }} fillOpacity={0.6} transition={{ duration: 0.3, delay: i * 0.01 }} />
        ))}
        <Label x={210} y={290} anchor="start" size={11}>{cells} vectors of 128 numbers (blue = K, purple = V) = {cells * 128 * 2} bytes at 2 bytes each</Label>
      </Svg>
      <Slider label="Number of KV heads" value={idx} min={0} max={KV_OPTS.length - 1} onChange={setIdx} format={() => String(kv)} />
      <Stats items={[["Query heads", "16"], ["KV heads", String(kv)], ["Query heads per KV head", String(per)], ["Cache vs MHA", kv === Q ? "1×" : `${Q / kv}× smaller`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. One decode step: who fetches what from memory.
 * ------------------------------------------------------------------------- */
function FetchStepper() {
  const steps = [
    { title: "MHA: head 1 fetches its own K and V", text: <>For every cached token, query head 1 needs that token&apos;s key and value from <em>its own</em> K,V head. That is 128 + 128 numbers, 512 bytes, pulled from HBM.</> },
    { title: "MHA: heads 2, 3 and 4 do the same", text: <>Each head has different K,V, so each needs its own 512 bytes. Four heads, four separate fetches: 2,048 bytes per cached token. Each byte is used for about 1 FLOP, far below the H100&apos;s ridge of about 295 FLOP/byte.</> },
    { title: "GQA: one fetch for the whole group", text: <>Now the four query heads share one K,V head. It is read once (512 bytes) and all four heads use it while it sits on chip. Same arithmetic, a quarter of the bytes.</> },
    { title: "The result: more math per byte", text: <>Arithmetic per cached byte rises from about 1 to about 4 FLOP/byte. Decode attention is still memory-bound, but it moves 4× fewer bytes, so it finishes about 4× sooner.</> },
  ];
  const hx = [370, 450, 530, 610];
  return (
    <Stepper steps={steps} render={(s) => {
      const gqa = s >= 2;
      const fetches = s === 0 ? 1 : s === 1 ? 4 : gqa ? 1 : 0;
      const bytes = s === 0 ? 512 : s === 1 ? 2048 : 512;
      return (
        <Svg w={660} h={250} label="Memory fetches for four query heads under MHA and under GQA">
          <rect x={20} y={40} width={210} height={170} rx={12} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
          <Label x={125} y={62} size={12} tone="ink" bold>HBM: the KV cache</Label>
          {(gqa ? [0] : [0, 1, 2, 3]).map((k) => (
            <g key={k}>
              <rect x={40} y={78 + k * 32} width={78} height={24} rx={5} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
              <rect x={124} y={78 + k * 32} width={78} height={24} rx={5} fill={palette.plum} fillOpacity={0.35} stroke={palette.plum} />
              <text x={79} y={94 + k * 32} textAnchor="middle" fontSize={11} fill={palette.ink}>K{gqa ? "" : k + 1}</text>
              <text x={163} y={94 + k * 32} textAnchor="middle" fontSize={11} fill={palette.ink}>V{gqa ? "" : k + 1}</text>
            </g>
          ))}
          <rect x={320} y={40} width={330} height={170} rx={12} fill={palette.sunken} stroke={palette.line} />
          <Label x={485} y={62} size={12} tone="ink" bold>On chip: query heads</Label>
          {hx.map((x, k) => {
            const active = gqa || (s === 0 ? k === 0 : s === 1);
            return (
              <g key={k}>
                <motion.circle cx={x} cy={150} r={24} stroke={palette.clay} strokeWidth={1.6} initial={false}
                  animate={{ fill: active ? palette.clay : palette.card, fillOpacity: active ? 0.3 : 1 }} />
                <text x={x} y={155} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>q{k + 1}</text>
              </g>
            );
          })}
          {gqa && <rect x={346} y={84} width={288} height={28} rx={6} fill={palette.sage} fillOpacity={0.25} stroke={palette.sage} />}
          {gqa && <text x={490} y={103} textAnchor="middle" fontSize={11} fill={palette.ink}>one shared K,V copy, used by all four</text>}
          {Array.from({ length: fetches }).map((_, k) => (
            <motion.circle key={`${s}-${k}`} r={7} fill={palette.clay}
              initial={{ cx: 205, cy: 90 + (gqa ? 0 : k * 32), opacity: 0 }}
              animate={{ cx: gqa ? 490 : hx[s === 0 ? 0 : k], cy: gqa ? 98 : 124, opacity: [0, 1, 1, 0] }}
              transition={{ duration: 1.1, delay: k * 0.25 }} />
          ))}
          <Label x={20} y={238} anchor="start" size={12} tone="ink">Bytes fetched per cached token: <tspan fontWeight={700}>{s === 0 ? "512 (so far)" : bytes.toLocaleString("en-US")}</tspan></Label>
          <Label x={650} y={238} anchor="end" size={12} tone={gqa ? "sage" : "clay"} bold>{s === 3 ? "≈ 4 FLOP per byte" : gqa ? "1 fetch, 4 uses" : "≈ 1 FLOP per byte"}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Calculator: KV size and decode bytes per step.
 * ------------------------------------------------------------------------- */
function Calculator() {
  const [model, setModel] = useState<"8b" | "70b">("8b");
  const m = model === "8b" ? LLAMA3_8B : LLAMA3_70B;
  const opts = [m.q, m.q / 2, m.q / 4, m.q / 8, m.q / 16, m.q / 32, m.q / 64].filter((v) => v >= 1 && Number.isInteger(v));
  const [kvIdx, setKvIdx] = useState(2);
  const kvI = Math.min(kvIdx, opts.length - 1);
  const kv = opts[kvI];
  const [ctx, setCtx] = useState(8192);
  const [batch, setBatch] = useState(16);
  const perTok = kvPerToken(m.L, kv, m.dh);
  const kvTotal = perTok * ctx * batch;
  const wBytes = m.params * 2;
  const step = wBytes + kvTotal;
  const ms = (step / H100_BW) * 1000;
  const fitTokens = (80e9 * Math.max(1, Math.ceil(wBytes / 80e9)) - wBytes) / perTok;
  const W = 640;
  const sc = (v: number) => (v / Math.max(step, 1)) * (W - 40);
  return (
    <div>
      <Choice label="Model shape" value={model} onChange={(v) => { setModel(v); setKvIdx(model === v ? kvIdx : v === "8b" ? 2 : 3); }}
        options={[{ value: "8b", label: "Llama 3 8B (32 layers, 32 Q heads)" }, { value: "70b", label: "Llama 3 70B (80 layers, 64 Q heads)" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="KV heads" value={kvI} min={0} max={opts.length - 1} onChange={setKvIdx} format={() => `${kv}${kv === m.kv ? " (real)" : kv === m.q ? " (MHA)" : kv === 1 ? " (MQA)" : ""}`} />
        <Slider label="Context per request" value={Math.log2(ctx)} min={9} max={17} onChange={(v) => setCtx(2 ** v)} format={() => `${ctx >= 1024 ? ctx / 1024 + "K" : ctx} tok`} />
        <Slider label="Batch (requests)" value={Math.log2(batch)} min={0} max={8} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
      </div>
      <Svg w={W} h={86} label="Bytes read in one decode step, split into weights and KV cache">
        <Label x={20} y={18} anchor="start" size={12} tone="ink" bold>Bytes read per decode step</Label>
        <motion.rect x={20} y={28} height={30} rx={5} fill={palette.ochre} fillOpacity={0.55} initial={false} animate={{ width: Math.max(2, sc(wBytes)) }} />
        <motion.rect y={28} height={30} rx={5} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ x: 20 + sc(wBytes), width: Math.max(2, sc(kvTotal)) }} />
        <Label x={20} y={76} anchor="start" size={11}>weights {fmt(wBytes, "B")}</Label>
        <Label x={W - 20} y={76} anchor="end" size={11} tone="clay">KV cache {fmt(kvTotal, "B")}</Label>
      </Svg>
      <Stats items={[
        ["KV per token", kib(perTok)],
        ["KV cache total", fmt(kvTotal, "B")],
        ["Step time at 3.35 TB/s", `${ms.toFixed(ms < 10 ? 1 : 0)} ms`],
        [model === "8b" ? "Tokens that fit in 80 GB" : "Tokens that fit in 2×80 GB", fitTokens > 0 ? fmt(fitTokens) : "none"],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Quality vs speed, from the GQA paper (T5-XXL, Table 1).
 * ------------------------------------------------------------------------- */
function Tradeoff() {
  const pts = [
    { n: "MHA-Large", t: 0.37, s: 46.0, tone: "blue" as Tone },
    { n: "MHA-XXL", t: 1.51, s: 47.2, tone: "clay" as Tone },
    { n: "MQA-XXL", t: 0.24, s: 46.6, tone: "plum" as Tone },
    { n: "GQA-8-XXL", t: 0.28, s: 47.1, tone: "sage" as Tone },
  ];
  const [hover, setHover] = useState(3);
  const X = (t: number) => +(70 + (t / 1.6) * 540).toFixed(1);
  const Y = (s: number) => +(210 - ((s - 45.8) / 1.6) * 180).toFixed(1);
  return (
    <div>
      <Svg w={640} h={260} label="Inference time versus quality for MHA, MQA and GQA versions of T5">
        <line x1={70} y1={210} x2={620} y2={210} stroke={palette.line} />
        <line x1={70} y1={20} x2={70} y2={210} stroke={palette.line} />
        {[0, 0.4, 0.8, 1.2, 1.6].map((t) => (
          <g key={t}><line x1={X(t)} y1={210} x2={X(t)} y2={214} stroke={palette.line} /><Label x={X(t)} y={228} size={11}>{t.toFixed(1)} s</Label></g>
        ))}
        {[46, 46.5, 47, 47.5].map((s) => (
          <g key={s}><line x1={66} y1={Y(s)} x2={70} y2={Y(s)} stroke={palette.line} /><Label x={62} y={Y(s) + 4} anchor="end" size={11}>{s.toFixed(1)}</Label></g>
        ))}
        <Label x={345} y={252} size={11}>time per sample (lower is faster) →</Label>
        <text x={16} y={115} fontSize={11} fill={palette.muted} transform="rotate(-90 16 115)" textAnchor="middle">quality score ↑</text>
        {pts.map((p, i) => (
          <g key={p.n} onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} style={{ cursor: "pointer" }}>
            <motion.circle cx={X(p.t)} cy={Y(p.s)} initial={false} animate={{ r: hover === i ? 11 : 8 }} fill={palette[p.tone]} fillOpacity={0.6} stroke={palette[p.tone]} strokeWidth={2} />
            <Label x={X(p.t) + (p.n === "MQA-XXL" || p.n === "MHA-XXL" ? -14 : 14)} y={Y(p.s) + (p.n === "MQA-XXL" ? 22 : 4)} anchor={p.n === "MQA-XXL" || p.n === "MHA-XXL" ? "end" : "start"} size={12} tone="ink" bold={hover === i}>{p.n}</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-1 text-center text-sm text-soft">
        <strong>{pts[hover].n}</strong>: {pts[hover].t.toFixed(2)} s per sample, average score {pts[hover].s.toFixed(1)}.{" "}
        {hover === 3 ? "Almost MHA-XXL quality at almost MQA speed." : hover === 2 ? "Fastest, but loses some quality." : hover === 1 ? "Best quality, but over 5× slower than the shared versions." : "A smaller model with full MHA: slower than GQA-XXL and worse."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Uptraining: mean-pool the K/V heads in each group, then train briefly.
 * ------------------------------------------------------------------------- */
const HEADVALS = [[0.9, 0.1, 0.4], [0.7, 0.3, 0.2], [0.2, 0.8, 0.6], [0.4, 0.6, 0.8]];
function Uptrain() {
  const steps = [
    { title: "Start from a trained MHA model", text: "Four query heads, each with its own key projection (shown as three numbers each for brevity). We want two KV heads instead of four." },
    { title: "Group the heads", text: "Heads 1 and 2 form group A; heads 3 and 4 form group B. Each group will share one key projection (and, the same way, one value projection)." },
    { title: "Average within each group", text: "The new shared projection is the mean of the old ones. The GQA paper found this mean-pooling works better than keeping one head or starting from random weights." },
    { title: "Train a little more", text: "Averaging loses some detail, so the model is trained for a short while longer (about 5% of the original pre-training compute in the GQA paper) to adapt." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const merged = [0, 1, 2].map((k) => [(HEADVALS[0][k] + HEADVALS[1][k]) / 2, (HEADVALS[2][k] + HEADVALS[3][k]) / 2]);
      return (
        <Svg w={620} h={220} label="Converting four key heads into two by averaging each pair">
          {HEADVALS.map((hv, h) => {
            const g = h < 2 ? 0 : 1;
            const x = 30 + h * 80 + g * 20;
            return (
              <g key={h}>
                <Label x={x + 30} y={30} size={11} tone="ink" bold>K head {h + 1}</Label>
                {hv.map((v, k) => (
                  <motion.rect key={k} x={x} y={42 + k * 34} width={60} height={28} rx={5} initial={false}
                    animate={{ fill: palette[g ? "blue" : "clay"], fillOpacity: s >= 1 ? 0.15 + v * 0.6 : 0.1 + v * 0.3 }} stroke={palette.line} />
                ))}
                {hv.map((v, k) => <text key={"t" + k} x={x + 30} y={61 + k * 34} textAnchor="middle" fontSize={12} fill={palette.ink}>{v.toFixed(1)}</text>)}
              </g>
            );
          })}
          {s >= 1 && <Label x={110} y={164} size={12} tone="clay" bold>group A</Label>}
          {s >= 1 && <Label x={290} y={164} size={12} tone="blue" bold>group B</Label>}
          <motion.g initial={false} animate={{ opacity: s >= 2 ? 1 : 0.15 }}>
            {[0, 1].map((g) => (
              <g key={g}>
                <Label x={460 + g * 90} y={30} size={11} tone="ink" bold>shared {g ? "B" : "A"}</Label>
                {merged.map((mv, k) => (
                  <g key={k}>
                    <rect x={430 + g * 90} y={42 + k * 34} width={60} height={28} rx={5} fill={palette[g ? "blue" : "clay"]} fillOpacity={0.15 + mv[g] * 0.6} stroke={palette[g ? "blue" : "clay"]} />
                    <text x={460 + g * 90} y={61 + k * 34} textAnchor="middle" fontSize={12} fill={palette.ink}>{s >= 2 ? mv[g].toFixed(2) : "?"}</text>
                  </g>
                ))}
              </g>
            ))}
            <Label x={505} y={164} size={11}>mean of each pair</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 3 ? 1 : 0 }}>
            <rect x={140} y={180} width={340} height={30} rx={15} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} />
            <Label x={310} y={200} size={12} tone="ink">+ short extra training (≈5% of original compute)</Label>
          </motion.g>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * Real models table rows.
 * ------------------------------------------------------------------------- */
const MODELS: { n: string; L: number; q: number; kv: number; dh: number; type: string }[] = [
  { n: "Llama 2 7B", L: 32, q: 32, kv: 32, dh: 128, type: "MHA" },
  { n: "Falcon 7B", L: 32, q: 71, kv: 1, dh: 64, type: "MQA" },
  { n: "Mistral 7B", L: 32, q: 32, kv: 8, dh: 128, type: "GQA" },
  { n: "Llama 3 8B", L: 32, q: 32, kv: 8, dh: 128, type: "GQA" },
  { n: "Llama 2 70B", L: 80, q: 64, kv: 8, dh: 128, type: "GQA" },
  { n: "Llama 3 70B", L: 80, q: 64, kv: 8, dh: 128, type: "GQA" },
  { n: "Llama 3.1 405B", L: 126, q: 128, kv: 8, dh: 128, type: "GQA" },
];

export default function Chapter() {
  return (
    <>
      <p>
        Part C ended by following one decode step across a GPU, kernel by kernel. Remember what that step costs. To write one more
        token, the GPU reads two things from memory: <strong>all the weights</strong>, once, and <strong>the whole KV cache</strong> of
        every user in the batch. For Llama 3 8B on an H100, the 16 GB of weights take about 5 ms to read. The cache of one user with
        8,000 tokens adds about 1 GB, and sixteen such users add about 17 GB, which doubles the step. The math units mostly wait.
      </p>
      <p>
        So far we took the model as given and tried to run it well. In this part we change the model itself, so that there is less to read.
        We will keep a smaller cache (this lesson), try different model designs, use fewer bits for each number, use fewer weights, and take
        fewer steps. Then we check that the answers are still good, and fit a model on your own device.
      </p>
      <p>
        We start with the cache, because it grows with every token and every user while the weights stay the same size. How can we make it
        smaller? This chapter shows the most widely used way: let attention heads <strong>share</strong> their keys and values.
      </p>

      <h2>The problem: the cache outgrows the model</h2>
      <p>
        Recall from <em>The KV cache</em> what we store. For every token, in every layer, each attention head keeps one key vector and one
        value vector, so that later tokens can look back at it without recomputing anything. The size per token is:
      </p>
      <Tex block>{"\\text{KV bytes per token} = 2 \\times L \\times n_{kv} \\times d_{head} \\times \\text{bytes per number}"}</Tex>
      <p>
        The 2 is for K and V, <Tex>{"L"}</Tex> is the number of layers, <Tex>{"n_{kv}"}</Tex> the number of heads that keep keys and values,
        and <Tex>{"d_{head}"}</Tex> the length of each vector. Take a 70B-parameter model with 80 layers and 64 heads of size 128,
        stored in BF16 (2 bytes). If every head keeps its own K and V, one token costs
        <Tex>{"2 \\times 80 \\times 64 \\times 128 \\times 2"}</Tex> ≈ 2.6 MB. A single 4,000-token conversation is then about 10.5 GB. The model&apos;s weights
        are 140 GB, so 14 such conversations outweigh the model itself.
      </p>
      <Figure title="With MHA, the cache outgrows the GPU" caption="Drag the slider: the red bar (every head with its own K,V) overtakes the weights after only about 54K cached tokens. The green bar is the same 70B model with 8 shared KV heads, which is how Llama 3 70B is actually built.">
        <TheProblem />
      </Figure>
      <p>
        Big cache means two kinds of pain. <strong>Speed:</strong> every decode step reads all of it, so step time grows with it.
        <strong> Capacity:</strong> GPU memory is fixed, so a bigger cache per token means fewer users or shorter conversations per GPU.
        Both point to the same question: do we really need a separate key and value for every head?
      </p>

      <h2>Multi-head attention: every head brings its own</h2>
      <p>
        In <em>Multi-head attention</em> you saw that a layer splits attention into many small heads, each with its own query, key and
        value projections. Each head asks its own kind of question: one might track grammar, another which name a pronoun refers to.
        This original design is called <strong>multi-head attention (MHA)</strong>: <Tex>{"h"}</Tex> query heads and <Tex>{"h"}</Tex> key/value heads.
      </p>
      <p>
        Look at what each part does during decode. The <strong>query</strong> belongs to the new token only. It is computed fresh, used
        once and thrown away; it is never cached. The <strong>keys and values</strong> belong to all the old tokens. They are what sits in the
        cache and what gets read every step. So the expensive part is not the number of questions; it is the number of separate
        key/value copies the questions search through.
      </p>
      <Analogy>
        <p>
          Picture 16 researchers in a library, each with a different question. In MHA every researcher has a private copy of the
          whole catalogue, printed in their own format. Sharing means a few researchers use the same catalogue copy. They still ask
          different questions; they just look things up in the same place. (The analogy breaks in one way: in a real model the shared
          catalogue is learned, so it becomes a compromise that suits the whole group.)
        </p>
      </Analogy>

      <h2>MQA and GQA: share the keys and values</h2>
      <p>
        <strong>Multi-query attention (MQA)</strong>, proposed by Noam Shazeer in 2019, goes all the way: keep all the query heads, but give
        them <em>one</em> key head and <em>one</em> value head, shared by everyone. The cache shrinks by a factor of <Tex>{"h"}</Tex>.
        For 64 heads that is 64× smaller.
      </p>

      <Picture3D scene="sharing" title="Same questions, fewer things to remember" caption="Count the blocks at the bottom of each row. Only those blocks are saved in the cache." />
      <p>
        That turned out to cost some quality, and training could be less stable. <strong>Grouped-query attention (GQA)</strong>, from
        Ainslie and colleagues at Google in 2023, takes the middle road: split the query heads into <Tex>{"g"}</Tex> groups, and give each
        group one shared K,V head. With 32 query heads and 8 KV heads, each KV head serves a group of 4. MHA and MQA are just the two
        ends of this dial: <Tex>{"g = h"}</Tex> is MHA, <Tex>{"g = 1"}</Tex> is MQA.
      </p>
      <Figure title="Query heads can share keys and values" caption="Move the slider from 16 KV heads (MHA) down to 1 (MQA). Lines show which shared K,V head each query head reads. The strip at the bottom is what one token adds to the cache in one layer.">
        <Sharing />
      </Figure>
      <Picture>
        <p>
          Many questions, fewer answer sheets. Query heads stay separate, so the model still asks many different questions. Only the
          key/value heads are merged, and they are exactly what fills the cache. Cache size scales with the number of <em>KV heads</em>, not query heads.
        </p>
      </Picture>

      <h2>Why sharing speeds up decode</h2>
      <p>
        Smaller cache means fewer bytes per step, but there is a neater way to see it, using <em>The roofline model</em> from Part A. In MHA, each
        cached key or value number is read from memory and then used by exactly one head: about one multiply-add per two bytes.
        That is roughly <strong>1 FLOP per byte</strong>, hopelessly below the H100&apos;s ridge point of about 295 FLOP/byte. With GQA, a
        K,V head read once is used by every query head in its group while it sits on chip.
      </p>
      <Figure title="Same math, one trip instead of four" caption="Step through one decode step for four query heads. Watch the number of trips to HBM: four in MHA, one in GQA, for the same arithmetic.">
        <FetchStepper />
      </Figure>
      <Callout>
        Grouping <Tex>{"G"}</Tex> query heads on one K,V head divides the KV cache, and the bytes read per decode step, by <Tex>{"G"}</Tex>.
        It raises attention&apos;s arithmetic intensity from about 1 to about <Tex>{"G"}</Tex> FLOP/byte. Prefill, which is already
        compute-bound, barely changes.
      </Callout>

      <h2>Putting numbers on it</h2>
      <p>
        Here is the whole decode-step budget for two real model shapes. The weights are read once per step no matter how many requests
        are in the batch (that is why batching helps), but every request brings its own cache. Try a long context with a big batch, then
        drag the KV heads to the MHA end.
      </p>
      <Figure title="Fewer KV heads, faster steps" caption="Defaults are Llama 3 8B's real setup (8 KV heads). Step time assumes the step is purely limited by one H100's 3.35 TB/s; the 70B model really spans several GPUs, but the proportions are the same.">
        <Calculator />
      </Figure>
      <p>
        A worked example for Llama 3 8B: per token, <Tex>{"2 \\times 32 \\times 8 \\times 128 \\times 2 = 131{,}072"}</Tex> bytes, which is
        128 KiB. Sixteen requests of 8K tokens hold 131,072 tokens, so the cache is 17.2 GB, more than the 16 GB of weights. With MHA
        (32 KV heads) it would be 68.7 GB, and the step would take about 25 ms instead of about 10 ms.
      </p>

      <h2>What does it cost in quality?</h2>
      <p>
        Sharing is a constraint: heads in a group can no longer look at different versions of the past. The GQA paper measured this on
        T5-XXL (an 11-billion-parameter encoder-decoder model). Their results fit in one picture:
      </p>
      <Figure title="GQA is almost as fast as MQA and almost as good as MHA" caption="Hover or tap the points. Data from the GQA paper (Table 1, average over summarisation and translation tasks; time is per sample on their TPU setup). GQA-8 sits almost on top of MQA in speed and almost level with MHA in quality.">
        <Tradeoff />
      </Figure>
      <p>
        That is why GQA became the default. With 8 KV heads the cache is 4× to 16× smaller than MHA (depending on how many query heads
        the model has), and the quality loss is small enough that model builders accept it gladly. The
        exact number of KV heads is a design choice; 8 is popular partly because it divides nicely across 8 GPUs, as you will see below.
      </p>

      <h2>Real models</h2>
      <p>Here is what some well-known models chose. The last column is the cache per token at 2 bytes per number.</p>
      <DataTable head={["Model", "Layers", "Query heads", "KV heads", "Head dim", "Type", "KV per token"]}
        rows={MODELS.map((m) => [m.n, m.L, m.q, m.kv, m.dh, m.type, kib(kvPerToken(m.L, m.kv, m.dh))])} />
      <p>
        Two things stand out. Falcon 7B, with pure MQA, stores only 8 KiB per token, 16× less than Llama 3 8B. And Llama 3.1 405B, a model
        fifty times bigger than Llama 3 8B, stores only about four times as much per token, because it keeps 8 KV heads no matter how many
        query heads it adds. Since 2023, almost every large open model uses GQA, and DeepSeek&apos;s models use the different
        trick in the next chapter.
      </p>

      <h2>Converting an existing model: uptraining</h2>
      <p>
        Training a large model from scratch is expensive. If you already have an MHA model, can you turn it into GQA? The GQA paper showed
        a cheap recipe they called <Term tip="Continuing to train an existing checkpoint for a short while after changing its architecture, rather than training from scratch.">uptraining</Term>:
      </p>
      <Figure title="Average the old heads, then keep training" caption="Step through the conversion of four key heads into two shared ones. Numbers are illustrative; the same is done for the value projections.">
        <Uptrain />
      </Figure>
      <p>
        The paper converted T5-XXL this way using about 5% of its original training compute and recovered nearly all of the MHA quality.
        Today most new models are trained with GQA from the start, but the trick still appears when adapting older checkpoints.
      </p>

      <h2>One catch: splitting across GPUs</h2>
      <p>
        Big models are often split across GPUs by giving each GPU a share of the heads (this is called tensor parallelism, and Part E covers it).
        With 8 KV heads and 8 GPUs, each GPU holds exactly one KV head: perfect. With 16 GPUs there are not enough KV heads to go around,
        so each KV head must be <em>copied</em> onto two GPUs, and the savings partly disappear.
      </p>

      <Figure title="More GPUs than heads means copies" caption="Go from 8 to 16 GPUs. Each head now exists twice, and the cache on each GPU stops shrinking."><SharedHeads /></Figure>
      <Callout kind="warn">
        The memory savings of GQA assume the number of GPUs splitting a layer does not exceed the number of KV heads. Past that point the
        KV heads are duplicated, and cache memory per GPU stops shrinking.
      </Callout>

      <Quiz
        q="A model has 64 query heads and 8 KV heads. How much smaller is its KV cache than the same model with MHA?"
        choices={["2×", "8×", "16×", "64×"]}
        answer={1}
        explain="MHA would have 64 KV heads. The cache scales with the number of KV heads, so 64 / 8 = 8× smaller. The number of query heads does not enter the cache size at all."
      />
      <Quiz
        q="Why does GQA speed up decode but barely change prefill?"
        choices={[
          "Prefill does not use attention",
          "Decode is limited by reading the cache; prefill is limited by arithmetic, which GQA does not reduce",
          "GQA only works for the first token",
          "Prefill uses MQA automatically",
        ]}
        answer={1}
        explain="GQA cuts bytes, not FLOPs: every query head still does the same multiply-adds. Decode is memory-bound so fewer bytes means faster steps; prefill is compute-bound so it hardly notices."
      />
      <Quiz
        q="Falcon 7B has 32 layers, 1 KV head and head dimension 64. What is its KV cache per token in BF16?"
        choices={["8 KiB", "64 KiB", "128 KiB", "512 bytes"]}
        answer={0}
        explain="2 × 32 × 1 × 64 × 2 bytes = 8,192 bytes = 8 KiB. Compare Llama 3 8B at 128 KiB."
      />

      <Recap items={[
        <>Decode reads the whole KV cache every step, and its size is <Tex>{"2 L\\, n_{kv}\\, d_{head}"}</Tex> numbers per token. Only the KV heads count, not the query heads.</>,
        <><strong>MHA</strong>: every head has its own K,V. <strong>MQA</strong>: one K,V shared by all. <strong>GQA</strong>: groups share, a dial between the two.</>,
        <>Sharing a K,V head across <Tex>{"G"}</Tex> query heads divides cache memory and decode bytes by <Tex>{"G"}</Tex>, and raises attention&apos;s FLOP per byte from about 1 to about <Tex>{"G"}</Tex>.</>,
        <>GQA with about 8 KV heads keeps nearly all of MHA&apos;s quality, which is why Llama 3, Mistral and most recent open models use it.</>,
        <>An MHA model can be converted by averaging the K,V heads in each group and training briefly (about 5% of the original compute in the GQA paper).</>,
      ]} />
      <p>Next: <em>Multi-head latent attention (MLA)</em>, because sharing makes heads give something up, and DeepSeek found a way to shrink the cache further while every head keeps its own keys and values.</p>
    </>
  );
}
