"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice,
} from "@/components/kit";

/* Llama 3 8B shape */
const L8 = { L: 32, d: 4096, kvPerTok: 2 * 32 * 8 * 128 * 2, params: 8.03e9 };

/* ----------------------------------------------------------------------------
 * 1. The two costs of a long prompt: linear memory, quadratic attention.
 * ------------------------------------------------------------------------- */
function CostCurves() {
  const [lg, setLg] = useState(15); // log2 n
  const n = 2 ** lg;
  const lin = (x: number) => 2 * L8.params * x; // weight matmuls
  const att = (x: number) => 2 * x * x * L8.d * L8.L; // causal QK^T + PV, all layers
  const W = 640, Lx = 70, R = 620, T = 20, B = 210;
  const x0 = 10, x1 = 20; // log2 range 1K..1M
  const ymin = 12, ymax = 19; // log10 FLOPs
  const X = (l2: number) => +(Lx + ((l2 - x0) / (x1 - x0)) * (R - Lx)).toFixed(1);
  const Y = (f: number) => +(B - ((Math.log10(f) - ymin) / (ymax - ymin)) * (B - T)).toFixed(1);
  const path = (f: (x: number) => number) => Array.from({ length: 41 }, (_, i) => x0 + (i * (x1 - x0)) / 40)
    .map((l2, i) => `${i ? "L" : "M"} ${X(l2).toFixed(1)} ${Math.max(T, Y(f(2 ** l2))).toFixed(1)}`).join(" ");
  const cross = (2 * L8.params) / (2 * L8.d * L8.L);
  return (
    <div>
      <Svg w={W} h={250} label="Prefill FLOPs versus prompt length: weight matmuls grow linearly, attention grows quadratically">
        <line x1={Lx} y1={B} x2={R} y2={B} stroke={palette.line} />
        <line x1={Lx} y1={T} x2={Lx} y2={B} stroke={palette.line} />
        {[10, 12, 14, 16, 18, 20].map((l2) => <Label key={l2} x={X(l2)} y={B + 16} size={11}>{l2 >= 20 ? "1M" : `${2 ** (l2 - 10)}K`}</Label>)}
        {[12, 14, 16, 18].map((e) => <Label key={e} x={Lx - 6} y={Y(10 ** e) + 4} anchor="end" size={11}>{`1e${e}`}</Label>)}
        <Label x={345} y={B + 34} size={11}>prompt length (log scale) →</Label>
        <path d={path(lin)} fill="none" stroke={palette.blue} strokeWidth={2.5} />
        <path d={path(att)} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <Label x={Lx + 12} y={T + 14} anchor="start" size={12} tone="blue" bold>weight matmuls (∝ n)</Label>
        <Label x={Lx + 12} y={T + 32} anchor="start" size={12} tone="clay" bold>attention scores (∝ n²)</Label>
        <line x1={X(Math.log2(cross))} y1={T} x2={X(Math.log2(cross))} y2={B} stroke={palette.muted} strokeDasharray="4 4" />
        <Label x={X(Math.log2(cross)) + 4} y={T + 10} anchor="start" size={11}>cross at ≈ {Math.round(cross / 1000)}K</Label>
        <motion.line initial={false} animate={{ x1: X(lg), x2: X(lg) }} y1={T} y2={B} stroke={palette.ink} strokeWidth={1.5} />
        <motion.circle initial={false} animate={{ cx: X(lg), cy: Y(lin(n)) }} r={5} fill={palette.blue} />
        <motion.circle initial={false} animate={{ cx: X(lg), cy: Math.max(T, Y(att(n))) }} r={5} fill={palette.clay} />
      </Svg>
      <Slider label="Prompt length" value={lg} min={10} max={20} onChange={setLg} format={() => (n >= 1048576 ? "1M" : `${n / 1024}K`) + " tok"} />
      <Stats items={[
        ["KV cache (one request)", fmt(L8.kvPerTok * n, "B")],
        ["Prefill FLOPs", fmt(lin(n) + att(n))],
        ["Attention share", `${((100 * att(n)) / (lin(n) + att(n))).toFixed(0)}%`],
        ["Prefill time at full H100 peak", `${((lin(n) + att(n)) / 989e12).toFixed(n < 8192 ? 3 : 1)} s`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Mask helper and sliding-window mask.
 * ------------------------------------------------------------------------- */
const N = 16;
function Mask({ f, tone = "clay", label, hl }: { f: (r: number, c: number) => boolean; tone?: Tone; label: string; hl?: (r: number, c: number) => Tone | undefined }) {
  const cell = 15;
  return (
    <Svg w={360} h={290} label={label}>
      <Label x={190} y={14} size={11}>key position (older → newer) →</Label>
      <text x={14} y={150} fontSize={11} fill={palette.muted} transform="rotate(-90 14 150)" textAnchor="middle">query position ↓</text>
      {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => {
        const on = f(r, c);
        const t = hl?.(r, c) ?? tone;
        return (
          <motion.rect key={`${r}-${c}`} x={70 + c * cell} y={24 + r * cell} width={cell - 2} height={cell - 2} rx={2} initial={false}
            animate={{ fill: on ? palette[t] : palette.sunken, fillOpacity: on ? 0.65 : 1 }} stroke={palette.line} strokeWidth={0.5} transition={{ duration: 0.2 }} />
        );
      }))}
    </Svg>
  );
}
function SlidingWindow() {
  const [w, setW] = useState(4);
  let on = 0, full = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c <= r; c++) { full++; if (r - c < w) on++; }
  return (
    <div>
      <div className="grid items-center gap-4 sm:grid-cols-[1fr_1fr]">
        <Mask f={(r, c) => c <= r && r - c < w} label={`Sliding window mask with window ${w}`} hl={(r, c) => (r === N - 1 && c <= r && r - c < w ? "ochre" : undefined)} />
        <div className="space-y-3 font-sans text-sm text-soft">
          <p>Each row is one query token; coloured cells are the earlier tokens it may look at. The bottom row (yellow) is the newest token.</p>
          <p>With full causal attention the triangle fills in. With a window, each row keeps only a band of width <strong>W</strong> along the diagonal.</p>
        </div>
      </div>
      <Slider label="Window W" value={w} min={1} max={N} onChange={setW} />
      <Stats items={[["Scores computed", `${on} of ${full}`], ["KV entries kept per layer", `${Math.min(w, N)} (not ${N})`], ["Work per new token", w >= N ? "grows with n" : "fixed"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Receptive field: information hops W tokens per layer.
 * ------------------------------------------------------------------------- */
function Reach() {
  const [layers, setLayers] = useState(3);
  const [w, setW] = useState(3);
  const T = 22, cell = 25, x0 = 20;
  const last = T - 1;
  // reach[l] = earliest token that can influence the last token at layer l (0 = input)
  const lo = (l: number) => Math.max(0, last - l * (w - 1));
  return (
    <div>
      <Svg w={640} h={60 + layers * 34 + 40} label="How far back the newest token can see after several windowed layers">
        {Array.from({ length: layers + 1 }).map((_, li) => {
          const l = layers - li; // draw top = last layer
          const y = 20 + li * 34;
          const from = lo(layers - l);
          return (
            <g key={li}>
              <Label x={x0 + T * cell + 6} y={y + 16} anchor="start" size={11}>{l === 0 ? "input" : `layer ${l}`}</Label>
              {Array.from({ length: T }).map((_, t) => {
                const inside = t >= from && (l === layers ? t === last : true);
                return (
                  <motion.rect key={t} x={x0 + t * cell} y={y} width={cell - 4} height={22} rx={4} initial={false}
                    animate={{ fill: l === layers && t === last ? palette.clay : inside ? palette.ochre : palette.sunken, fillOpacity: inside ? (l === layers ? 0.7 : 0.45) : 1 }}
                    stroke={palette.line} strokeWidth={0.6} transition={{ duration: 0.25 }} />
                );
              })}
            </g>
          );
        })}
        <Label x={20} y={60 + layers * 34 + 26} anchor="start" size={12} tone="ink">
          After {layers} layer{layers > 1 ? "s" : ""} with window {w}, the newest token can be influenced by tokens up to {Math.min(last, layers * (w - 1))} positions back.
        </Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Layers" value={layers} min={1} max={6} onChange={setLayers} />
        <Slider label="Window W" value={w} min={2} max={6} onChange={setW} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Gallery of sparse patterns.
 * ------------------------------------------------------------------------- */
function Patterns() {
  const [p, setP] = useState<"local" | "global" | "strided" | "block">("global");
  const kinds = {
    local: { f: (r: number, c: number) => c <= r && r - c < 4, note: "Sliding window: only the 4 most recent tokens. Cheap, but blind beyond the window in a single layer.", hl: undefined },
    global: { f: (r: number, c: number) => c <= r && (r - c < 4 || c < 2), note: "Local + global: a window, plus a few special tokens (here the first two) that everyone can see. Longformer-style models also let those global tokens see everything.", hl: (r: number, c: number) => (c < 2 && r - c >= 4 ? "blue" as Tone : undefined) },
    strided: { f: (r: number, c: number) => c <= r && (r - c < 3 || (r - c) % 4 === 0), note: "Strided (dilated): a short window plus every 4th earlier token, so one layer reaches far back at low cost, as in the Sparse Transformer.", hl: (r: number, c: number) => (r - c >= 3 ? "plum" as Tone : undefined) },
    block: { f: (r: number, c: number) => c <= r && (Math.floor(r / 4) === Math.floor(c / 4) || (r === N - 1 || r % 4 === 3) && c % 4 === 0), note: "Block-sparse: work in 4-token blocks; each block attends within itself, plus a few selected blocks. Block shapes suit GPU tiles (think FlashAttention) far better than scattered cells.", hl: (r: number, c: number) => (Math.floor(r / 4) !== Math.floor(c / 4) ? "teal" as Tone : undefined) },
  }[p];
  let on = 0;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (kinds.f(r, c)) on++;
  return (
    <div>
      <Choice value={p} onChange={setP} options={[{ value: "local", label: "Window" }, { value: "global", label: "Window + global" }, { value: "strided", label: "Strided" }, { value: "block", label: "Block-sparse" }]} />
      <div className="mt-2 grid items-center gap-4 sm:grid-cols-[1fr_1fr]">
        <Mask f={kinds.f} hl={kinds.hl} label={`${p} sparse attention pattern`} />
        <div className="space-y-2 font-sans text-sm text-soft">
          <p>{kinds.note}</p>
          <p className="font-mono text-xs text-muted">computed: {on} of {(N * (N + 1)) / 2} causal cells</p>
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Attention sinks (illustrative weights).
 * ------------------------------------------------------------------------- */
function Sinks() {
  const [mode, setMode] = useState<"full" | "window" | "sinks">("full");
  const T = 20, W = 6;
  // illustrative attention of the newest token: big weight on token 0, rest spread, recent tokens a bit higher
  const raw = Array.from({ length: T }, (_, i) => (i === 0 ? 9 : i < 3 ? 1.2 : 0.4 + (i > T - 5 ? 1.2 : 0) + ((i * 7) % 5) * 0.08));
  const keep = (i: number) => mode === "full" || i >= T - W || (mode === "sinks" && i < 4);
  const tot = raw.reduce((a, v, i) => a + (keep(i) ? v : 0), 0);
  const wts = raw.map((v, i) => (keep(i) ? v / tot : 0));
  const status = mode === "full" ? "Normal: about half the attention parks on the first token, the rest on useful words." : mode === "window" ? "First token evicted: the weight it absorbed is forced onto recent tokens, and the model's outputs fall apart." : "First 4 tokens kept as sinks: the parking spot is back, and the model streams on with a fixed-size cache.";
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "full", label: "Full cache" }, { value: "window", label: "Window only" }, { value: "sinks", label: "Window + 4 sink tokens" }]} />
      <Svg w={640} h={220} label="Attention weights of the newest token across earlier positions">
        <line x1={30} y1={170} x2={620} y2={170} stroke={palette.line} />
        {wts.map((v, i) => (
          <g key={i}>
            <motion.rect x={34 + i * 29} width={22} rx={3} initial={false} animate={{ y: 170 - v * 260, height: Math.max(0.5, v * 260) }}
              fill={palette[i < 4 ? "blue" : "clay"]} fillOpacity={keep(i) ? 0.6 : 0.1} transition={{ duration: 0.4 }} />
            {!keep(i) && <text x={45 + i * 29} y={164} textAnchor="middle" fontSize={11} fill={palette.muted}>×</text>}
            <text x={45 + i * 29} y={186} textAnchor="middle" fontSize={11} fill={palette.muted}>{i}</text>
          </g>
        ))}
        <Label x={325} y={204} size={11}>position of earlier token (0 = start of the text); blue = first four tokens</Label>
        <Label x={620} y={24} anchor="end" size={12} tone={mode === "window" ? "clay" : "ink"} bold>{mode === "window" ? "broken" : "healthy"}</Label>
      </Svg>
      <p className="mt-1 text-center text-sm text-soft">{status}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. RoPE dials and context extension.
 * ------------------------------------------------------------------------- */
const D = 128, BASE = 10000, LTRAIN = 4096;
const PAIRS = [{ i: 0, name: "fast pair (i = 0)" }, { i: 50, name: "middle pair (i = 50)" }, { i: 63, name: "slowest pair (i = 63)" }];
const theta = (i: number, base = BASE) => Math.pow(base, (-2 * i) / D);
type Method = "none" | "pi" | "ntk" | "yarn";
function effTheta(i: number, s: number, m: Method) {
  const t = theta(i);
  if (m === "none" || s === 1) return t;
  if (m === "pi") return t / s;
  if (m === "ntk") return theta(i, BASE * Math.pow(s, D / (D - 2)));
  // YaRN "NTK-by-parts": keep fast pairs, interpolate slow ones, blend in between
  const r = LTRAIN / ((2 * Math.PI) / t);
  const a = 1, b = 32;
  const g = Math.min(1, Math.max(0, (r - a) / (b - a)));
  return (1 - g) * (t / s) + g * t;
}
function Dial({ cx, cy, i, pos, s, m, name }: { cx: number; cy: number; i: number; pos: number; s: number; m: Method; name: string }) {
  const R = 62;
  const t0 = theta(i), te = effTheta(i, s, m);
  const trainedArc = LTRAIN * t0; // radians covered during training (unwrapped)
  const ang = pos * te;
  const full = trainedArc >= 2 * Math.PI;
  const seen = full || ang <= trainedArc + 1e-9;
  const pt = (a: number, r = R) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
  const arcEnd = pt(Math.min(trainedArc, 2 * Math.PI - 0.001));
  const large = Math.min(trainedArc, 2 * Math.PI) > Math.PI ? 1 : 0;
  const [nx, ny] = pt(ang % (2 * Math.PI), R - 8);
  const stepDeg = (te * 180) / Math.PI;
  return (
    <g>
      <circle cx={cx} cy={cy} r={R} fill={palette.card} stroke={palette.line} strokeWidth={1.2} />
      {full
        ? <circle cx={cx} cy={cy} r={R} fill="none" stroke={palette.sage} strokeWidth={8} strokeOpacity={0.45} />
        : <path d={`M ${cx} ${(cy - R).toFixed(1)} A ${R} ${R} 0 ${large} 1 ${arcEnd[0].toFixed(1)} ${arcEnd[1].toFixed(1)}`} fill="none" stroke={palette.sage} strokeWidth={8} strokeOpacity={0.45} />}
      <motion.line x1={cx} y1={cy} initial={false} animate={{ x2: +nx.toFixed(1), y2: +ny.toFixed(1) }} stroke={seen ? palette.ink : palette.clay} strokeWidth={3} strokeLinecap="round" transition={{ duration: 0.3 }} />
      <circle cx={cx} cy={cy} r={4} fill={palette.ink} />
      <Label x={cx} y={cy - R - 12} size={12} tone="ink" bold>{name}</Label>
      <Label x={cx} y={cy + R + 18} size={11} tone={seen ? "sage" : "clay"} bold>{seen ? "angle seen in training" : "never seen in training"}</Label>
      <Label x={cx} y={cy + R + 34} size={11}>{stepDeg >= 1 ? `${stepDeg.toFixed(1)}°` : `${stepDeg.toFixed(3)}°`} per token</Label>
    </g>
  );
}
function RopeDials() {
  const [m, setM] = useState<Method>("none");
  const [s, setS] = useState(4);
  const [frac, setFrac] = useState(1);
  const target = LTRAIN * s;
  const pos = Math.round(frac * target);
  return (
    <div>
      <Choice label="Method" value={m} onChange={setM} options={[{ value: "none", label: "Do nothing" }, { value: "pi", label: "Position interpolation" }, { value: "ntk", label: "NTK-aware" }, { value: "yarn", label: "YaRN" }]} />
      <Svg w={640} h={230} label="Three RoPE rotation dials showing which angles were seen during training and the angle used at the chosen position">
        {PAIRS.map((p, k) => <Dial key={p.i} cx={110 + k * 210} cy={100} i={p.i} pos={pos} s={s} m={m} name={p.name} />)}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Target length" value={s} min={1} max={8} onChange={setS} format={(v) => `${(LTRAIN * v) / 1024}K (×${v})`} />
        <Slider label="Position" value={frac} min={0} max={1} step={0.01} onChange={setFrac} format={() => pos.toLocaleString("en-US")} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Model trained on 4,096 tokens; head size 128, base 10,000. Green arc = angles the dial reached during training.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Ring attention: K/V chunks travel around a ring of GPUs.
 * ------------------------------------------------------------------------- */
function Ring() {
  const G = 4;
  const steps = Array.from({ length: G }, (_, r) => ({
    title: r === 0 ? "Round 1: each GPU uses its own chunk" : `Round ${r + 1}: pass K,V one step around the ring`,
    text: r === 0
      ? "The long sequence is cut into 4 chunks. GPU g holds the queries and the keys/values of chunk g, and starts by attending to its own keys and values."
      : r < G - 1
        ? "Each GPU sends its current K,V chunk to the next GPU and receives one from the previous. The transfer overlaps with computing on the chunk it just got. Running (m, ℓ, O) are updated with the online-softmax rule."
        : "After 4 rounds every query chunk has seen every K,V chunk. No GPU ever held the whole sequence, yet the result is exact attention.",
  }));
  const tones: Tone[] = ["clay", "blue", "sage", "plum"];
  const pos = [[320, 50], [520, 130], [320, 210], [120, 130]];
  return (
    <Stepper steps={steps} render={(r) => (
      <Svg w={640} h={260} label="Four GPUs in a ring passing key/value chunks">
        <circle cx={320} cy={130} r={110} fill="none" stroke={palette.line} strokeDasharray="5 5" />
        {pos.map(([x, y], g) => {
          const kv = (g - r + G * 4) % G;
          return (
            <g key={g}>
              <rect x={x - 70} y={y - 26} width={140} height={52} rx={10} fill={palette.card} stroke={palette.line} />
              <Label x={x} y={y - 8} size={11} tone="ink" bold>GPU {g + 1}</Label>
              <rect x={x - 60} y={y} width={52} height={20} rx={4} fill={palette[tones[g]]} fillOpacity={0.3} stroke={palette[tones[g]]} />
              <text x={x - 34} y={y + 14} textAnchor="middle" fontSize={11} fill={palette.ink}>Q{g + 1}</text>
              <motion.rect key={`${r}-${g}`} x={x + 6} y={y} width={54} height={20} rx={4} fill={palette[tones[kv]]} fillOpacity={0.55} stroke={palette[tones[kv]]}
                initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }} />
              <text x={x + 33} y={y + 14} textAnchor="middle" fontSize={11} fill={palette.ink}>KV{kv + 1}</text>
            </g>
          );
        })}
        <Label x={320} y={134} size={12}>round {r + 1} of {G}</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        GQA and MLA make each cached token smaller. But they do not change <em>how many</em> tokens there are, and that number keeps going up.
        Models are now asked to read whole codebases, books and hours of conversation: hundreds of thousands of tokens, sometimes millions.
        The KV cache grows with every one of them, and attention compares every token with every earlier one. This chapter looks at what long context really costs, the tricks that limit <em>who attends to whom</em>, how a model
        trained on short texts is stretched to read long ones, and how a sequence too big for one GPU is split across many.
      </p>

      <h2>What a long context costs</h2>
      <p>There are two separate bills, and they grow at different rates.</p>
      <ul>
        <li><strong>Memory, linear in n.</strong> The KV cache holds one entry per token. Llama 3 8B keeps 128 KiB per token, so a 128K-token conversation needs about 17 GB of cache, more than the model&apos;s weights. Decode reads all of it for every new token.</li>
        <li><strong>Prefill compute, quadratic in n.</strong> Reading the prompt means scoring every token against every earlier one: about <Tex>{"n^2/2"}</Tex> pairs per head per layer. Double the prompt, quadruple that work.</li>
      </ul>
      <p>
        For short prompts the quadratic part hides behind the ordinary weight multiplications, which are linear in <Tex>{"n"}</Tex>. But a
        square always overtakes a line eventually.
      </p>
      <Figure title="Attention takes over on long prompts" caption="Prefill FLOPs for Llama 3 8B. Drag the length: below about 60K tokens the weight matmuls dominate; beyond it, attention takes over and keeps growing 4× per doubling. (Remember FlashAttention from Part C: it fixes attention's memory traffic, not these FLOPs.)">
        <CostCurves />
      </Figure>
      <p>
        So long context needs two kinds of help: ways to make attention do less work (and keep less cache), and ways to make a model
        <em> able</em> to use positions it never saw in training. We take them in that order.
      </p>

      <h2>Sliding windows: only look back a fixed distance</h2>
      <p>
        Most of what a word needs is nearby: the rest of its sentence, the paragraph around it. <strong>Sliding-window attention</strong> makes
        that a rule. Each token attends only to the last <Tex>{"W"}</Tex> tokens. Older keys and values can be dropped from that layer&apos;s
        cache, so its cache never holds more than <Tex>{"W"}</Tex> entries, and each new token costs the same no matter how long the text gets.
      </p>
      <Figure title="A window stops the cost from growing" caption="Drag the window. Each row is a token; coloured cells are what it may look at. Notice the cost per row stops growing once the window is full.">
        <SlidingWindow />
      </Figure>
      <p>
        Mistral 7B (2023) used a window of 4,096 tokens in every layer. Its documentation describes it as trained with an 8K context, a
        fixed-size cache, and a theoretical attention span of about 128K tokens. How can a model see further than its window? Because layers
        stack.
      </p>
      <Figure title="Stacked layers see further than one window" caption="Change the layers and the window. In each layer a token gathers information from W tokens; the next layer gathers from tokens that already gathered. The reach grows by about W per layer.">
        <Reach />
      </Figure>
      <Analogy>
        <p>
          A message passed down a line of people, where each person only talks to their neighbours. It does reach the end, but only after many
          hand-offs, and details get lost on the way. That is the weakness of windows: far-away facts arrive second-hand and blurred,
          so a task like finding one sentence in a 100-page document can fail.
        </p>
      </Analogy>

      <h2>Sparse patterns: mostly local, a little global</h2>
      <p>
        The fix is to keep most attention local but leave a few long-distance paths open. Researchers have tried many shapes. Some let a
        handful of special tokens be seen by everyone; some add a sparse set of far-away positions; some work in blocks, which fit GPU tiles
        nicely.
      </p>
      <Figure title="Four ways to skip most of the grid" caption="Switch between patterns. All of them compute far fewer than the full triangle's 136 cells while keeping some route to distant tokens.">
        <Patterns />
      </Figure>
      <p>
        Today&apos;s most popular version is simpler still: mix <strong>whole layers</strong>. Most layers use a small sliding window and a few
        layers use full global attention. Gemma 3 (2025) alternates five local layers (window 1,024) with one global layer and reaches 128K
        tokens. Only the global layers keep a full-length cache, so total KV memory drops several-fold. Llama 4 uses a related scheme: three of
        every four layers attend within 8K-token chunks, and every fourth layer sees the whole context.
      </p>
      <Picture>
        <p>
          A building where most floors only have local corridors, and every few floors there is an express elevator. Local floors are cheap;
          the elevators keep every room reachable.
        </p>
      </Picture>

      <h2>Attention sinks: don&apos;t evict the first tokens</h2>
      <p>
        One surprise turned up when people tried running a plain windowed cache on a model trained with full attention. As soon as the very
        first tokens slid out of the window, the output turned to gibberish. Xiao and colleagues (StreamingLLM, 2023) found why: models
        dump a large share of attention onto the first few tokens, whatever they say. Softmax weights must add up to 1, so when a head has
        nothing useful to look at, it parks its weight on those early tokens. They called them <strong>attention sinks</strong>.
      </p>
      <Figure title="Throw away the first token and the model breaks" caption="Illustrative weights for one head. Toggle the three cache policies: evicting the sink forces its weight onto other tokens; keeping just four sink tokens restores normal behaviour.">
        <Sinks />
      </Figure>
      <p>
        Keeping the first four tokens plus a recent window lets such a model stream for millions of tokens with a fixed-size cache (the paper
        reports up to 4 million, and up to 22× faster than recomputing the window). It does not make the model <em>remember</em> what was evicted;
        it just stops the window from breaking it.
      </p>

      <h2>Stretching the positions: RoPE scaling</h2>
      <p>
        Everything so far reduces cost. A separate problem is <em>whether the model works at all</em> beyond the length it was trained on.
        In <em>Position: telling the model where each word is</em> you saw how RoPE encodes position. Split the query and key into pairs of
        numbers; rotate pair <Tex>{"i"}</Tex> by an angle <Tex>{"p \\cdot \\theta_i"}</Tex> for position <Tex>{"p"}</Tex>, with
        <Tex>{"\\theta_i = \\text{base}^{-2i/d}"}</Tex>. Picture each pair as a dial. Pair 0 spins fast (about 57° per token), recording fine,
        local order. The last pairs spin so slowly that over the whole training length they turn only part of the way round, recording
        coarse, long-range position.
      </p>
      <p>
        Now the problem is easy to see. Train on 4,096 tokens and the slowest dial only ever reaches about 27°. At position 16,000 it points at
        about 106°, an angle the model has never seen. Attention scores computed with unfamiliar angles behave unpredictably, and quality
        collapses. The remedies all bend the dials so that long positions land on familiar angles:
      </p>
      <ul>
        <li><strong>Position interpolation</strong> (Chen et al., 2023): divide every position by the stretch factor <Tex>{"s"}</Tex>. Every dial slows down, so nothing leaves the familiar range. The cost: the fast dials slow too, so neighbouring tokens look more alike. A short fine-tune (within 1,000 steps in the paper) took LLaMA models to 32K tokens.</li>
        <li><strong>NTK-aware scaling</strong> (2023, first shared online; NTK, short for neural tangent kernel, is the theory that inspired it): raise the base instead. That barely changes the fast dials and slows the slow ones by about <Tex>{"s"}</Tex>, keeping local detail sharp.</li>
        <li><strong>YaRN</strong> (Peng et al., 2023): treat each dial by its speed. Dials that complete many turns in training are left alone; dials that never complete a turn are interpolated fully; those in between are blended. It also slightly sharpens the softmax at long lengths. The paper reports needing about 10× fewer tokens and 2.5× fewer training steps than earlier methods.</li>
      </ul>
      <Figure title="Stretch the dials to reach longer texts" caption="Pick a method and a target length, then drag the position to the far end. Watch the slowest dial: with no scaling its needle turns red (an angle never seen); every method brings it back into the green arc. Then compare the fast dial's degrees per token: position interpolation blurs it, NTK and YaRN keep it. Notice NTK still leaves the middle dial out of range, one reason YaRN treats each band separately.">
        <RopeDials />
      </Figure>
      <p>
        Real models use these widely. DeepSeek-V3 was pre-trained at 4K and extended to 128K with YaRN in two stages. Llama 3.1 uses a
        similar per-frequency scaling to reach 128K from an 8K base.
      </p>
      <Callout kind="warn">
        RoPE scaling lets a model <em>read</em> longer inputs; it does not make them cheaper. A 128K-token prompt still needs a 128K-token KV
        cache and quadratic prefill. And "accepts 1M tokens" is not the same as "uses 1M tokens well": quality at long range must be
        measured, not assumed.
      </Callout>

      <h2>Where real models are</h2>
      <DataTable head={["Model (release)", "Context length", "How"]} rows={[
        ["Llama 2 (2023)", "4K", "RoPE, full attention"],
        ["Mistral 7B (2023)", "8K trained", "Sliding window of 4,096 in every layer"],
        ["Llama 3 (Apr 2024)", "8K", "RoPE, full attention, GQA"],
        ["Llama 3.1 (Jul 2024)", "128K", "Per-frequency RoPE scaling, long-context training"],
        ["DeepSeek-V3 (Dec 2024)", "128K", "Pre-trained at 4K, YaRN extension; MLA keeps the cache small"],
        ["Gemma 3 (Mar 2025)", "128K (32K for 1B)", "5 local (window 1,024) : 1 global layers"],
        ["Llama 4 Maverick / Scout (Apr 2025)", "1M / 10M", "Chunked RoPE layers + global layers without positions"],
      ]} />
      <p>
        Each figure is the maximum the release states. How well a model actually uses the far end of that range varies, and is measured with
        long-context benchmarks.
      </p>

      <h2>One more tool, for when one GPU is not enough: ring attention</h2>
      <p>
        At a million tokens, even the activations of one prompt may not fit on a single GPU. <strong>Ring attention</strong> (Liu et al., 2023),
        one form of what frameworks call <strong>context parallelism</strong>, splits the sequence across GPUs. Each GPU keeps its own chunk of
        queries and passes its chunk of keys and values around a ring, so every query chunk eventually meets every key chunk. The online softmax you met in <em>FlashAttention</em> combines the pieces exactly.
      </p>
      <Figure title="Pass the blocks round a ring of GPUs" caption="Step through the rounds. The coloured K,V block moves one GPU around the ring each round; after four rounds every query chunk has attended to the whole sequence.">
        <Ring />
      </Figure>
      <p>
        Sending K,V around overlaps with computing on the chunk just received, so with fast links the communication is mostly hidden. Part E explains how a model itself is split across GPUs.
      </p>

      <Quiz
        q="A prompt grows from 32K to 128K tokens. Roughly how do the KV cache size and attention's prefill FLOPs change?"
        choices={["Both 4×", "Cache 4×, attention FLOPs 16×", "Cache 16×, attention FLOPs 4×", "Both 16×"]}
        answer={1}
        explain="The cache has one entry per token: 4× the tokens, 4× the cache. Attention compares pairs of tokens: 4× the tokens means 16× the pairs."
      />
      <Quiz
        q="A model has 24 layers, each with a sliding window of 4,096 tokens. Can a token be influenced by text 50,000 tokens earlier?"
        choices={["No, never beyond 4,096", "Yes, in principle: information can hop about 4,096 tokens per layer, up to roughly 98K", "Only if the cache is quantised", "Only with attention sinks"]}
        answer={1}
        explain="Each layer hops up to W tokens, so 24 layers can reach about 24 × 4,096 ≈ 98K tokens back. In practice information relayed that far is weak and blurred."
      />
      <Quiz
        q="Why does a RoPE model trained on 4K tokens fail at 16K without any scaling?"
        choices={["Its KV cache overflows", "The slow rotation dials reach angles it never saw in training", "Softmax cannot handle more than 4K entries", "Its vocabulary is too small"]}
        answer={1}
        explain="Fast dials wrap around many times in training, so every angle is familiar. Slow dials only covered part of a turn; beyond 4K they point at unseen angles. Interpolation, NTK and YaRN pull them back into the familiar range."
      />

      <Recap items={[
        <>Long context costs <strong>memory linear in n</strong> (the KV cache, read every decode step) and <strong>prefill compute quadratic in n</strong> (all token pairs), which dominates beyond tens of thousands of tokens.</>,
        <><strong>Sliding windows</strong> cap each layer&apos;s cache and per-token cost; stacking layers still lets information travel about W tokens per layer.</>,
        <><strong>Sparse and mixed patterns</strong> keep some long-range paths: global tokens, strided or block patterns, or (most common now) a few global layers among many local ones, as in Gemma 3.</>,
        <><strong>Attention sinks</strong>: models park attention on the first tokens; keep them when evicting, or a windowed cache breaks.</>,
        <><strong>RoPE scaling</strong> (interpolation, NTK, YaRN) bends the rotation dials so long positions land on angles seen in training; it extends reach, not efficiency. <strong>Ring attention</strong> splits one huge sequence across GPUs.</>,
      ]} />
      <p>Next: <em>Learned sparse attention</em>, because a fixed window can miss the one fact you need, so why not let the model choose which old tokens to read?</p>
    </>
  );
}
