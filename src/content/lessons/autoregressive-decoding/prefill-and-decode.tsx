"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, MatrixGrid, Tex, palette, fmt, usePlay,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { ReadThenWrite } from "@/components/figures/solids";

/* ----------------------------------------------------------------------------
 * Hardware and model numbers used throughout (approximate).
 * H100 SXM: ~989 TFLOP/s dense BF16, ~3.35 TB/s HBM3, 80 GB.
 * Llama 3 8B: ~8.03B params, 32 layers, d = 4096, 8 KV heads × 128 dims.
 * ------------------------------------------------------------------------- */
const PEAK = 989e12, BW = 3.35e12, RIDGE = PEAK / BW;
const P = 8.03e9, WBYTES = 2 * P, L = 32, D = 4096;
const KV_PER_TOK = 2 * L * 8 * 128 * 2; // 128 KiB in BF16
const MFU = 0.6; // fraction of peak math a good prefill kernel reaches (rough)
const r1 = (v: number) => Math.round(v * 10) / 10;

const prefillFlops = (n: number) => 2 * P * n + 2 * L * n * n * D; // matmuls + causal attention
const prefillTime = (n: number) => Math.max(prefillFlops(n) / (PEAK * MFU), WBYTES / BW);
const decodeTime = (ctx: number) => Math.max((WBYTES + ctx * KV_PER_TOK) / BW, (2 * P) / PEAK);
const ms = (s: number) => (s < 0.1 ? `${(s * 1000).toFixed(s < 0.01 ? 2 : 1)} ms` : s < 10 ? `${s.toFixed(2)} s` : `${s.toFixed(0)} s`);

/* ----------------------------------------------------------------------------
 * Figure 1: the same weights, two shapes of input.
 * ------------------------------------------------------------------------- */
function Shapes() {
  const [phase, setPhase] = useState<"prefill" | "decode">("prefill");
  const [n, btn] = usePlay();
  const rows = phase === "prefill" ? 6 : 1;
  const c = 26;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choice value={phase} onChange={setPhase} options={[{ value: "prefill", label: "Prefill (whole prompt)" }, { value: "decode", label: "Decode (one new token)" }]} />
        {btn}
      </div>
      <Svg w={660} h={260} label="Activations times a weight matrix. Prefill has one row per prompt token; decode has a single row.">
        <MatrixGrid x={30} y={50} rows={rows} cols={4} cell={c} hl={() => (phase === "prefill" ? "clay" : "sage")} label={phase === "prefill" ? "6 prompt tokens" : "1 new token"} />
        {Array.from({ length: rows }).map((_, i) => (
          <Label key={i} x={24} y={50 + i * c + 17} anchor="end" size={11}>{phase === "prefill" ? `t${i + 1}` : "t7"}</Label>
        ))}
        <Label x={155} y={110} size={22} tone="ink">×</Label>
        <MatrixGrid x={180} y={50} rows={4} cols={4} cell={c} hl={(r, col) => (col === 0 && n > 0 ? "ochre" : "blue")} label="weights (same for both)" />
        <Label x={305} y={110} size={22} tone="ink">=</Label>
        <MatrixGrid x={330} y={50} rows={rows} cols={4} cell={c} hl={(r, col) => (col === 0 && n > 0 ? "ochre" : undefined)} label="outputs" />
        {n > 0 && Array.from({ length: rows }).map((_, i) => (
          <motion.circle key={`${n}-${phase}-${i}`} r={5} fill={palette.ochre}
            initial={{ cx: 192, cy: 62, opacity: 0 }} animate={{ cx: 342, cy: 62 + i * c, opacity: [0, 1, 1, 0.9] }}
            transition={{ duration: 0.8, delay: 0.25 + i * 0.22 }} />
        ))}
        <rect x={460} y={44} width={190} height={130} rx={10} fill={palette.sunken} />
        <Label x={555} y={68} size={12} tone="ink" bold>{phase === "prefill" ? "matrix × matrix" : "vector × matrix"}</Label>
        <Label x={555} y={86} size={11}>{phase === "prefill" ? "(GEMM)" : "(GEMV)"}</Label>
        <Label x={555} y={114} size={12} tone="ink">each weight fetched once,</Label>
        <Label x={555} y={132} size={12} tone={phase === "prefill" ? "clay" : "sage"} bold>{phase === "prefill" ? "used 6 times" : "used 1 time"}</Label>
        <Label x={555} y={158} size={11}>{phase === "prefill" ? "(once per prompt token)" : "(then thrown away)"}</Label>
        <Label x={330} y={236} size={11}>{n > 0 ? "Orange: one column of weights, carried to every row that uses it." : "Press Play to follow one column of weights."}</Label>
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 2: the life of one request, in slow motion.
 * ------------------------------------------------------------------------- */
const REPLY = ["Cats", " love", " mats", " because", " they", " are", " soft", ",", " warm", " and", " at", " floor", " level", ".", "<end>"];
function RequestTimeline() {
  const [n, btn] = usePlay();
  const prompt = 2000;
  const ttft = prefillTime(prompt);
  const step = decodeTime(prompt);
  const total = ttft + step * (REPLY.length - 1);
  const X0 = 20, W = 620;
  const X = (t: number) => X0 + (t / (total * 1.05)) * W;
  const slow = 15; // 1 ms of GPU time = 15 ms on screen
  const pfEnd = X(ttft);
  return (
    <div>
      <Svg w={660} h={200} label="Timeline: a long prefill block, then one short decode step per output token">
        <line x1={X0} x2={X0 + W} y1={110} y2={110} stroke={palette.line} />
        {[0, 50, 100, 150].filter((t) => t / 1000 < total).map((t) => (
          <g key={t}>
            <line x1={X(t / 1000)} x2={X(t / 1000)} y1={110} y2={116} stroke={palette.line} />
            <Label x={X(t / 1000)} y={130} size={11}>{t} ms</Label>
          </g>
        ))}
        <motion.rect key={`p${n}`} x={X0} y={72} height={34} rx={6} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay}
          initial={{ width: n ? 0 : pfEnd - X0 }} animate={{ width: r1(pfEnd - X0) }} transition={{ duration: n ? ttft * slow : 0, ease: "linear" }} />
        <Label x={(X0 + pfEnd) / 2} y={94} size={12} tone="ink" bold>prefill: 2,000-token prompt</Label>
        {REPLY.map((w, i) => {
          const t0 = ttft + i * step - step, t1 = ttft + i * step;
          const x0 = i === 0 ? pfEnd : X(t0), x1 = X(t1);
          return (
            <g key={`${n}-${i}`}>
              {i > 0 && (
                <motion.rect x={r1(x0 + 0.8)} y={72} width={r1(x1 - x0 - 1.6)} height={34} rx={3} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage}
                  initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: n ? t0 * slow : 0, duration: 0.05 }} />
              )}
              <motion.text x={r1(x1)} y={i % 2 ? 46 : 60} textAnchor="middle" fontSize={11} fill={w === "<end>" ? palette.sage : palette.ink} fontWeight={600}
                initial={{ opacity: n ? 0 : 1 }} animate={{ opacity: 1 }} transition={{ delay: n ? t1 * slow : 0, duration: 0.1 }}>{w.trim()}</motion.text>
              <motion.line x1={r1(x1)} x2={r1(x1)} y1={i % 2 ? 50 : 64} y2={70} stroke={palette.muted} strokeWidth={0.8}
                initial={{ opacity: n ? 0 : 0.7 }} animate={{ opacity: 0.7 }} transition={{ delay: n ? t1 * slow : 0 }} />
            </g>
          );
        })}
        <line x1={pfEnd} x2={pfEnd} y1={140} y2={160} stroke={palette.clay} strokeWidth={2} />
        <Label x={pfEnd} y={176} size={12} tone="clay" bold>{`first token at ≈${(ttft * 1000).toFixed(0)} ms (TTFT)`}</Label>
        <Label x={X0 + W} y={176} anchor="end" size={12} tone="sage" bold>{`then one token every ≈${(step * 1000).toFixed(1)} ms`}</Label>
        <Label x={X0} y={196} anchor="start" size={11}>Llama 3 8B, BF16, one H100, one user. Played back 15× slower than real time.</Label>
      </Svg>
      <div className="mt-2 flex justify-center">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 3: the roofline, with the prefill and decode points.
 * ------------------------------------------------------------------------- */
function Roofline() {
  const [n, setN] = useState(2000);
  const W = 660, H = 300, l = 64, r = 20, t = 20, b = 50;
  const xmin = -0.15, xmax = 4.2, ymin = 0.3, ymax = 3.3; // log10: intensity 0.3..16k FLOP/B, TFLOP/s 2..2000
  const X = (i: number) => l + ((Math.log10(i) - xmin) / (xmax - xmin)) * (W - l - r);
  const Y = (tf: number) => H - b - ((Math.log10(tf) - ymin) / (ymax - ymin)) * (H - t - b);
  const roof = (i: number) => Math.min(PEAK, BW * i) / 1e12;
  const pts = Array.from({ length: 80 }, (_, k) => 10 ** (xmin + (k / 79) * (xmax - xmin)));
  const path = pts.map((i, k) => `${k ? "L" : "M"} ${X(i).toFixed(1)} ${Y(Math.max(10 ** ymin, roof(i))).toFixed(1)}`).join(" ");
  // intensity of one forward pass over n tokens ≈ FLOPs / weight bytes (activations ignored)
  const intensity = (m: number) => prefillFlops(m) / WBYTES;
  const pf = intensity(n), dc = (2 * P) / (WBYTES + 2000 * KV_PER_TOK);
  const tMath = prefillFlops(n) / PEAK, tMem = WBYTES / BW;
  return (
    <div>
      <Svg w={W} h={H} label="Roofline of an H100 with the decode point near 1 FLOP per byte and the prefill point far to the right">
        {[1, 10, 100, 1000, 10000].map((i) => (
          <g key={i}>
            <line x1={X(i)} x2={X(i)} y1={t} y2={H - b} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={X(i)} y={H - b + 16} size={11}>{fmt(i)}</Label>
          </g>
        ))}
        {[10, 100, 1000].map((v) => (
          <g key={v}>
            <line x1={l} x2={W - r} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={l - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label>
          </g>
        ))}
        <Label x={(l + W - r) / 2} y={H - 10} size={12} tone="ink">arithmetic intensity (FLOPs per byte read, log scale)</Label>
        <text x={14} y={(t + H - b) / 2} transform={`rotate(-90 14 ${(t + H - b) / 2})`} textAnchor="middle" fontSize={12} fill={palette.ink}>TFLOP/s (log)</text>
        <path d={path} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <line x1={X(RIDGE)} x2={X(RIDGE)} y1={Y(989)} y2={H - b} stroke={palette.muted} strokeDasharray="4 4" />
        <Label x={X(RIDGE) + 6} y={H - b - 8} anchor="start" size={11}>ridge ≈ 295</Label>
        <Label x={X(12) - 8} y={Y(roof(12)) - 4} anchor="end" size={11}>memory roof: 3.35 TB/s</Label>
        <Label x={W - r} y={Y(989) + 18} anchor="end" size={11}>compute roof: 989 TFLOP/s</Label>
        <circle cx={r1(X(dc))} cy={r1(Y(roof(dc)))} r={8} fill={palette.sage} stroke={palette.card} strokeWidth={1.5} />
        <Label x={X(dc) + 12} y={Y(roof(dc)) + 18} anchor="start" size={12} tone="sage" bold>{`decode ≈ ${dc.toFixed(1)} FLOP/B`}</Label>
        <motion.circle r={8} fill={palette.clay} stroke={palette.card} strokeWidth={1.5} initial={false}
          animate={{ cx: r1(X(pf)), cy: r1(Y(roof(pf))) }} transition={{ duration: 0.2 }} />
        <motion.text fontSize={12} fontWeight={600} fill={palette.clay} textAnchor={X(pf) > 360 ? "end" : "start"} initial={false}
          animate={{ x: r1(X(pf) > 360 ? X(pf) - 12 : X(pf) + 12), y: r1(X(pf) > 360 ? Y(roof(pf)) - 12 : Y(roof(pf)) + 20) }} transition={{ duration: 0.2 }}>
          {`prefill of ${n.toLocaleString("en-US")} tokens ≈ ${fmt(pf)} FLOP/B`}
        </motion.text>
      </Svg>
      <Slider label="Prompt length" value={n} min={16} max={8192} step={1} onChange={setN} format={(v) => `${v} tok`} />
      <Stats items={[
        ["prefill: time if only math counted", ms(tMath)],
        ["prefill: time to read the weights", ms(tMem)],
        ["prefill is", tMath > tMem ? "compute-bound" : "memory-bound"],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">Decode point: one token at 2,000 tokens of context (weights + KV cache read). Ideal times at 100% of peak.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 4: TTFT and TPOT calculator.
 * ------------------------------------------------------------------------- */
function Calculator() {
  const [prompt, setPrompt] = useState(2000);
  const [out, setOut] = useState(300);
  const ttft = prefillTime(prompt);
  let dec = 0;
  for (let i = 0; i < out; i++) dec += decodeTime(prompt + i);
  const tpot = dec / out;
  const total = ttft + dec;
  const W = 620, pw = Math.max(3, (ttft / total) * W), dw = W - pw;
  const ticks = Math.min(out, 60);
  return (
    <div>
      <Svg w={660} h={110} label="One request: a prefill block followed by decode steps, drawn to scale">
        <motion.rect x={20} y={30} height={40} rx={6} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} initial={false} animate={{ width: r1(pw) }} transition={{ duration: 0.2 }} />
        <motion.rect y={30} height={40} rx={6} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} initial={false} animate={{ x: r1(20 + pw), width: r1(dw) }} transition={{ duration: 0.2 }} />
        {Array.from({ length: ticks - 1 }).map((_, i) => {
          const x = r1(20 + pw + ((i + 1) * dw) / ticks);
          return <line key={i} x1={x} x2={x} y1={32} y2={68} stroke={palette.sage} strokeOpacity={0.5} />;
        })}
        <Label x={20} y={20} anchor="start" size={11}>request arrives</Label>
        <Label x={640} y={20} anchor="end" size={11}>last token</Label>
        <Label x={20} y={92} anchor="start" size={12} tone="clay" bold>{`prefill ${(100 * ttft / total).toFixed(0)}%`}</Label>
        <Label x={640} y={92} anchor="end" size={12} tone="sage" bold>{`${out} decode steps: ${(100 * dec / total).toFixed(0)}% of the time`}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Prompt length" value={prompt} min={50} max={32000} step={50} onChange={setPrompt} format={(v) => `${v} tok`} />
        <Slider label="Output length" value={out} min={1} max={2000} step={1} onChange={setOut} format={(v) => `${v} tok`} />
      </div>
      <Stats items={[["TTFT (prefill)", ms(ttft)], ["TPOT (avg per token)", ms(tpot)], ["Output speed", `${(1 / tpot).toFixed(0)} tok/s`], ["Total", ms(total)]]} />
      <p className="mt-2 text-center text-xs text-muted">
        Llama 3 8B in BF16 on one H100, one request alone. Prefill assumed to reach about 60% of peak math; decode assumed to read weights + KV cache
        at the full 3.35 TB/s. Real systems are somewhat slower. A rough model, not a benchmark.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figure 5: a long prefill stalls everyone else; chunked prefill smooths it.
 * ------------------------------------------------------------------------- */
function Chunked() {
  const [mode, setMode] = useState<"plain" | "chunked">("plain");
  const W = 600, X0 = 50, T = 340; // ms shown
  const X = (t: number) => X0 + (t / T) * W;
  // plain: 5 ms decode steps, then a 245 ms prefill, then decode steps resume
  type Blk = { t0: number; t1: number; kind: "d" | "p" | "m" };
  const blocks: Blk[] = [];
  if (mode === "plain") {
    let t = 0;
    for (let i = 0; i < 8; i++) { blocks.push({ t0: t, t1: t + 5, kind: "d" }); t += 5; }
    blocks.push({ t0: t, t1: t + 245, kind: "p" }); t += 245;
    while (t + 5 <= T) { blocks.push({ t0: t, t1: t + 5, kind: "d" }); t += 5; }
  } else {
    let t = 0;
    for (let i = 0; i < 8; i++) { blocks.push({ t0: t, t1: t + 5, kind: "d" }); t += 5; }
    for (let i = 0; i < 16; i++) { blocks.push({ t0: t, t1: t + 16, kind: "m" }); t += 16; }
    while (t + 5 <= T) { blocks.push({ t0: t, t1: t + 5, kind: "d" }); t += 5; }
  }
  const tone = (k: Blk["kind"]) => (k === "d" ? palette.sage : k === "p" ? palette.clay : palette.ochre);
  const tokensA = blocks.map((b) => b.t1).filter((t) => t <= T);
  const gaps = tokensA.slice(1).map((t, i) => t - tokensA[i]);
  const worst = Math.max(...gaps);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "plain", label: "Prefill all at once" }, { value: "chunked", label: "Chunked prefill" }]} />
      <Svg w={660} h={190} label="GPU timeline. Without chunking, a long prefill blocks other users' decode steps; with chunking, each step mixes a chunk of prefill with decode tokens.">
        <Label x={X0 - 6} y={52} anchor="end" size={12} tone="ink" bold>GPU</Label>
        {blocks.map((b, i) => (
          <motion.rect key={`${mode}-${i}`} y={34} height={28} rx={3} fill={tone(b.kind)} fillOpacity={0.4} stroke={tone(b.kind)} strokeWidth={1}
            initial={{ opacity: 0 }} animate={{ opacity: 1, x: r1(X(b.t0) + 0.6), width: r1(X(b.t1) - X(b.t0) - 1.2) }} transition={{ delay: i * 0.015 }} />
        ))}
        {mode === "plain" && <Label x={X(40 + 122)} y={53} size={12} tone="ink" bold>new user&apos;s 8,000-token prefill</Label>}
        <Label x={X0 - 6} y={104} anchor="end" size={12} tone="ink" bold>user A</Label>
        <line x1={X0} x2={X0 + W} y1={100} y2={100} stroke={palette.line} />
        {tokensA.map((t, i) => (
          <motion.circle key={`${mode}-a${i}`} cx={r1(X(t))} cy={100} r={3} fill={palette.sage} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.015 }} />
        ))}
        <Label x={X0} y={130} anchor="start" size={11}>each dot = a new token on user A&apos;s screen</Label>
        {[0, 100, 200, 300].map((t) => <Label key={t} x={X(t)} y={150} size={11}>{t} ms</Label>)}
        <Label x={X0} y={178} anchor="start" size={12} tone={mode === "plain" ? "clay" : "sage"} bold>
          {`longest wait between user A's tokens: ≈${worst.toFixed(0)} ms`}
        </Label>
        <rect x={430} y={166} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.5} />
        <Label x={446} y={176} anchor="start" size={11}>decode</Label>
        <rect x={500} y={166} width={12} height={12} rx={2} fill={mode === "plain" ? palette.clay : palette.ochre} fillOpacity={0.5} />
        <Label x={516} y={176} anchor="start" size={11}>{mode === "plain" ? "prefill" : "prefill chunk + decode"}</Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Schematic, with rough times for Llama 3 8B on one H100: 8,000-token prefill ≈ 245 ms; a 512-token chunk plus decode ≈ 15 ms.</p>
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
        You know that the whole chat goes in as one long text, and you know the loop that answers it: run the model, pick a token, append it, run again. Look closely at that loop. The very first run is different from all the others. The first run has to read your whole prompt, maybe
        thousands of tokens. Every later run adds just one token. These two kinds of work have names, <strong>prefill</strong> and{" "}
        <strong>decode</strong>, and they stress a GPU in opposite ways. This chapter shows why, and why it matters for how fast an
        answer feels.
      </p>

      <h2>Two phases of one request</h2>
      <p>
        <strong>Prefill</strong> is the reading phase. When your prompt arrives, every one of its tokens is already known, so the
        model can process all of them in a single forward pass. Causal attention makes sure token 5 only looks at tokens 1–5, so
        computing all positions together gives exactly the same answer as doing them one by one, just much faster. Prefill ends
        with the first output token.
      </p>
      <p>
        <strong>Decode</strong> is the writing phase. Each pass handles exactly <em>one</em> new token: the one the sampler just
        picked. It cannot run ahead, because the next token does not exist yet.
      </p>

      <Figure title="One wide pass, then many narrow ones" caption="Drag to turn. Each column is a token and each floor is a layer. Red is computed now, plum is remembered."><ReadThenWrite /></Figure>
      <p>
        You might worry that decode must re-read the whole prompt each time. It does not: during prefill, each layer saves the
        keys and values that attention needs for every token, and decode reuses them. That store is the <strong>KV cache</strong>,
        the subject of the next chapter. For now, all you need is: <em>a decode step only pushes one token through the layers</em>.
      </p>

      <h2>Same weights, different shapes</h2>
      <p>
        Inside every layer, most of the work is multiplying activations by weight matrices. During prefill, the activations for a
        2,000-token prompt form a tall matrix: 2,000 rows (one per token) by 4,096 columns. Multiplying a matrix by a matrix is a{" "}
        <Term tip="General Matrix-Matrix multiply: a BLAS level-3 operation. Each weight loaded from memory is used once per row of the input.">GEMM</Term>.
        During decode there is a single row, so it is a vector times a matrix, a{" "}
        <Term tip="General Matrix-Vector multiply: a BLAS level-2 operation. Each weight loaded from memory is used exactly once.">GEMV</Term>.
      </p>
      <p>
        The weights are the same in both cases. What changes is how many times each weight gets used after it is fetched from
        memory.
      </p>
      <Figure title="Prefill shares each weight, decode does not" caption="Switch between prefill and decode, and press Play. In prefill, one fetched column of weights feeds every token's row; in decode it feeds just one.">
        <Shapes />
      </Figure>
      <Analogy>
        <p>
          Picture a chef who must walk to the pantry for each ingredient. Cooking 2,000 portions at once, one trip for flour
          serves 2,000 plates. Cooking one portion, the same trip serves one plate. The walk (fetching weights from memory) costs
          the same either way; only the cooking (the math) scales with the number of plates.
        </p>
      </Analogy>

      <h2>A request, start to finish</h2>
      <p>
        Put the two phases on a clock. Take Llama 3 8B in 16-bit precision on one H100 GPU, with a 2,000-token prompt. Prefill does
        about <Tex>{"2 \\times 8\\text{B} \\times 2000 \\approx 32"}</Tex> trillion FLOPs, plus a little more for attention. At a
        realistic ~60% of the H100&apos;s 989 TFLOP/s, that takes about 55 ms. Then each decode step takes about 5 ms, for reasons
        we will unpack in a moment.
      </p>
      <Figure title="One long read, then a steady drip" caption="Press Play. A long block of reading, then the answer drips out one token at a time. The first token waits for the whole prefill.">
        <RequestTimeline />
      </Figure>
      <p>
        Notice something odd. Prefill handled 2,000 tokens in 55 ms: about 0.03 ms per token. Decode handles 1 token in about 5 ms.
        Per token, decode is over 100 times slower. Why?
      </p>

      <h2>Opposite bottlenecks</h2>
      <p>
        Recall <em>The roofline model</em>. Any piece of work has an <strong>arithmetic intensity</strong>: FLOPs
        done per byte read from memory. Below the H100&apos;s ridge point of about 295 FLOP/byte, the chip waits on memory; above it,
        the chip waits on its math units.
      </p>
      <p>Now count, for one forward pass over <Tex>{"n"}</Tex> tokens of an 8-billion-parameter model in 16-bit numbers:</p>
      <ul>
        <li><strong>Bytes read</strong>: every weight, once. <Tex>{"8\\text{B} \\times 2\\text{ bytes} = 16"}</Tex> GB, no matter what <Tex>{"n"}</Tex> is.</li>
        <li><strong>FLOPs</strong>: each weight does one multiply-add (2 FLOPs) per token. <Tex>{"2 \\times 8\\text{B} \\times n"}</Tex>.</li>
      </ul>
      <Tex block>{"\\text{intensity} \\approx \\frac{2 \\cdot P \\cdot n}{2 \\cdot P} = n \\ \\text{FLOP/byte}"}</Tex>
      <p>
        The intensity is simply the number of tokens in the pass. A 2,000-token prefill sits at about 2,000 FLOP/byte, far right of
        the ridge: <strong>compute-bound</strong>. A decode step has <Tex>{"n = 1"}</Tex>, intensity about 1:{" "}
        <strong>memory-bound</strong>, using well under 1% of the chip&apos;s math.
      </p>
      <Figure title="Prefill reaches the roof, decode stays on the slope" caption="Drag the prompt length. Below about 300 tokens, even prefill is memory-bound; beyond that it climbs onto the flat compute roof. Decode stays stuck at the bottom left.">
        <Roofline />
      </Figure>
      <Picture>
        <p>
          The same GPU, two personalities. In prefill it is a factory floor with every machine busy. In decode it is a factory
          that spends almost all its time waiting for the delivery truck (memory), then finishes the actual work in an instant.
        </p>
      </Picture>

      <h2>TTFT and TPOT: what users feel</h2>
      <p>
        The two phases map neatly onto the two latency numbers from <em>Latency, throughput and cost</em>:
      </p>
      <ul>
        <li><strong>Time to first token (TTFT)</strong> is mostly prefill (plus any time spent waiting in a queue). It grows with prompt length: double the prompt, roughly double the TTFT, and a bit more for very long prompts because attention&apos;s cost grows with the square of the length.</li>
        <li><strong>Time per output token (TPOT)</strong>, also called inter-token latency, is the decode step. It barely depends on the prompt at all, because each step reads the same 16 GB of weights. It creeps up slowly as the KV cache grows.</li>
      </ul>
      <Figure title="Which part takes the time?" caption="Drag the sliders. A long prompt stretches the red block (TTFT). A long answer stretches the green block, and for most chat requests decode takes most of the time.">
        <Calculator />
      </Figure>
      <p>
        Worked example: a 2,000-token prompt and a 300-token answer. TTFT is about 55 ms; TPOT about 5 ms; the answer takes about
        1.5 s, and over 95% of that is decode. That is why so much of inference engineering is about decode, even though prefill
        does almost all the arithmetic.
      </p>

      <Quiz
        q="A user pastes a 20-page document (about 10,000 tokens) and asks for a one-word answer. Which phase dominates their wait?"
        choices={["Prefill", "Decode", "They are about equal", "Sampling"]}
        answer={0}
        explain="One output token means one decode step (~5 ms), but reading 10,000 tokens is a big compute-bound prefill, several hundred milliseconds on one H100. TTFT is the whole story here."
      />

      <h2>Serving many users: mixing the phases</h2>
      <p>
        A real server handles many requests at once, so at any moment some are in prefill and many are in decode. The simplest
        scheduler runs a new request&apos;s whole prefill as soon as it arrives. But a long prefill can occupy the GPU for hundreds of
        milliseconds, and every user who is in the middle of decoding gets no new tokens during that time: their text visibly
        freezes.
      </p>
      <p>
        <strong>Chunked prefill</strong> fixes this. The long prompt is cut into chunks of, say, 512 tokens, and each GPU step
        processes one chunk <em>together with</em> one decode token from every other active user. Because the decode work is
        memory-bound and the chunk is compute-bound, they fit together well: the chunk keeps the math units busy while the weights
        are being streamed for everyone anyway.
      </p>
      <Figure title="Small slices keep other users moving" caption="Switch between the two schedules. Without chunking, user A's text freezes for about a quarter of a second; with chunking, A keeps getting tokens, just a little slower.">
        <Chunked />
      </Figure>
      <p>
        The cost is that the new user&apos;s TTFT goes up a little, because their prompt is spread over many steps. Large deployments
        sometimes go further and run prefill and decode on <em>separate</em> GPUs, each tuned for its own bottleneck. Both ideas
        come back in Part E.
      </p>

      <Quiz
        q="Why does decode use well under 1% of an H100's math capacity when serving one user?"
        choices={[
          "The sampler is slow",
          "Each weight read from memory is used for only one multiply-add, so the GPU spends nearly all its time waiting for memory",
          "Attention is quadratic",
          "Decode uses lower precision",
        ]}
        answer={1}
        explain="With one token per pass, intensity is about 1 FLOP per byte, far below the ridge point of about 295. Memory bandwidth, not math, sets the pace."
      />

      <Recap items={[
        <><strong>Prefill</strong> reads the whole prompt in one pass (a GEMM); <strong>decode</strong> produces one token per pass (a GEMV).</>,
        <>Both read all the weights once per pass. Prefill uses each weight for every prompt token; decode uses it once. So intensity ≈ number of tokens in the pass.</>,
        <>Prefill sits far right of the roofline ridge (compute-bound); decode sits at about 1 FLOP/byte (memory-bound).</>,
        <><strong>TTFT</strong> is mostly prefill and grows with prompt length. <strong>TPOT</strong> is the decode step, about 5 ms for Llama 3 8B on one H100.</>,
        <>For typical chat, decode takes most of the wall-clock time. <strong>Chunked prefill</strong> mixes prompt chunks with decode steps so long prompts do not freeze other users.</>,
      ]} />

      <p>Next: <em>The KV cache</em>, the store of saved keys and values that lets each decode step process only one token.</p>
    </>
  );
}
