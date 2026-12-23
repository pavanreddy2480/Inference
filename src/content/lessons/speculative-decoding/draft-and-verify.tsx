"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Slider, Choice, Stats, Svg, Label, Tex, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Term,
} from "@/components/kit";

/* Llama 3 8B in BF16 on an H100 SXM, ideal roofline numbers.
 * Memory: 16 GB of weights / 3.35 TB/s ≈ 4.78 ms per forward pass, however many tokens are in it.
 * Compute: 2 × 8e9 FLOP per token / 989e12 FLOP/s ≈ 0.0162 ms per token. */
const MEM_MS = 16e9 / 3.35e12 * 1e3;
const FLOP_MS = 16e9 / 989e12 * 1e3;
const passMs = (n: number) => Math.max(MEM_MS, n * FLOP_MS);
const KNEE = MEM_MS / FLOP_MS; // ≈ 295 tokens

/* Deterministic "random" numbers (LCG) so server and browser render the same thing. */
function lcg(seed: number, n: number) {
  let s = seed >>> 0;
  return Array.from({ length: n }, () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; });
}

/* ----------------------------------------------------------------------------
 * 1. Time of one forward pass vs how many tokens are in it.
 * ------------------------------------------------------------------------- */
function PassCurve({ mode }: { mode: "one" | "batch" }) {
  const [lg, setLg] = useState(mode === "one" ? 2 : 0);
  const [k, setK] = useState(4);
  const W = 640, H = 270, L = 56, R = 18, T = 18, B = 48, XMAX = 12; // 1 … 4096 tokens
  const X = (n: number) => +(L + (Math.log2(n) / XMAX) * (W - L - R)).toFixed(1);
  const YMAX = 70;
  const Y = (ms: number) => +(T + (1 - ms / YMAX) * (H - T - B)).toFixed(1);
  const curve = Array.from({ length: 121 }, (_, i) => `${i ? "L" : "M"} ${(L + (i / 10 / XMAX) * (W - L - R)).toFixed(1)} ${Y(passMs(2 ** (i / 10)))}`).join(" ");
  const n1 = 2 ** lg; // tokens in the plain pass (1 user: n tokens being checked; batch: B users)
  const n2 = mode === "batch" ? n1 * (k + 1) : n1;
  const t1 = passMs(mode === "batch" ? n1 : 1), t2 = passMs(n2);
  return (
    <div>
      <Svg w={W} h={H} label="Time of one forward pass of Llama 3 8B on an H100 versus the number of tokens processed in that pass: flat until about 300 tokens, then rising">
        {[0, 10, 20, 30, 40, 50, 60, 70].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>
        ))}
        {[1, 4, 16, 64, 256, 1024, 4096].map((n) => <Label key={n} x={X(n)} y={H - B + 16} size={11}>{n}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>Tokens processed in one forward pass (log scale)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>ms per pass</text>
        <rect x={L} y={T} width={X(KNEE) - L} height={H - T - B} fill={palette.sage} fillOpacity={0.08} />
        <Label x={L + 8} y={T + 16} anchor="start" size={11} tone="sage" bold>memory-bound: extra tokens ride for free</Label>
        <line x1={X(KNEE)} x2={X(KNEE)} y1={T} y2={H - B} stroke={palette.plum} strokeDasharray="4 4" />
        <Label x={X(KNEE) + 6} y={T + 36} anchor="start" size={11} tone="plum">knee ≈ {KNEE.toFixed(0)} tokens</Label>
        <path d={curve} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        {mode === "batch" && <motion.circle initial={false} animate={{ cx: X(n1), cy: Y(t1) }} r={7} fill={palette.blue} stroke="var(--card-strong)" strokeWidth={2} />}
        <motion.circle initial={false} animate={{ cx: X(n2), cy: Y(t2) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        {mode === "one"
          ? <Slider label="Tokens in the pass" value={lg} min={0} max={12} onChange={setLg} format={() => String(n1)} />
          : <>
              <Slider label="Batch size (users)" value={lg} min={0} max={9} onChange={setLg} format={() => String(n1)} />
              <Slider label="Drafted tokens k" value={k} min={1} max={8} onChange={setK} />
            </>}
      </div>
      {mode === "one"
        ? <Stats items={[["Time for the pass", `${passMs(n1).toFixed(2)} ms`], ["Time per token", `${(passMs(n1) / n1).toFixed(3)} ms`], ["Compute busy", `${Math.min(100, (n1 * FLOP_MS / passMs(n1)) * 100).toFixed(1)}%`]]} />
        : <Stats items={[["Plain decode step (blue)", `${t1.toFixed(1)} ms`], [`Verify ${k + 1} per user (red)`, `${t2.toFixed(1)} ms`], ["Verification costs", `${(t2 / t1).toFixed(2)}× a step`]]} />}
      <p className="mt-2 text-center text-xs text-muted">Ideal roofline: 16 GB of BF16 weights at 3.35 TB/s vs 16 GFLOP per token at 989 TFLOP/s. KV-cache reads and kernel inefficiency are ignored, so real GPUs bend earlier.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One pass checks every position at once (causal attention).
 * ------------------------------------------------------------------------- */
const VIN = ["The", "capital", "of", "France", "is", "Paris", ",", "a", "city"];
const VOUT = ["Paris", ",", "the", "city", "of"]; // target's prediction after positions 4..8
const NCTX = 5;
function CausalVerify() {
  const [sel, setSel] = useState(2);
  const W = 640, H = 250, cw = 68, x0 = 14;
  const cx = (i: number) => x0 + i * cw + cw / 2;
  const pos = NCTX - 1 + sel; // input index whose output we look at
  return (
    <div>
      <Svg w={W} h={H} label="One forward pass of the target over the context plus four draft tokens produces a prediction at every position; each prediction sees only tokens to its left">
        <Label x={10} y={20} anchor="start" size={11} bold>Target&apos;s prediction for the next token</Label>
        {VOUT.map((t, j) => {
          const i = NCTX - 1 + j, on = j === sel;
          const draft = VIN[i + 1];
          const ok = j > 2 ? null : draft === t;
          return (
            <g key={j} onClick={() => setSel(j)} style={{ cursor: "pointer" }}>
              <motion.rect x={cx(i) - 30} y={30} width={60} height={30} rx={7} stroke={palette.clay} strokeWidth={on ? 2.5 : 1.2}
                initial={false} animate={{ fill: palette.clay, fillOpacity: on ? 0.3 : 0.1 }} />
              <Label x={cx(i)} y={50} size={12} tone="ink" bold>{t}</Label>
              <Label x={cx(i)} y={76} size={11} tone={ok === null ? "muted" : ok ? "sage" : "clay"} bold>{ok === null ? "unused" : ok ? "✓ matches" : "✗ differs"}</Label>
            </g>
          );
        })}
        <rect x={x0} y={92} width={VIN.length * cw} height={44} rx={10} fill={palette.plum} fillOpacity={0.12} stroke={palette.plum} />
        <Label x={x0 + (VIN.length * cw) / 2} y={119} size={12} tone="ink" bold>one forward pass of the big target model (all 9 positions together)</Label>
        {VIN.map((t, i) => {
          const seen = i <= pos;
          return (
            <g key={i}>
              {seen && <line x1={cx(i)} y1={160} x2={cx(pos)} y2={62} stroke={palette.clay} strokeOpacity={0.35} strokeWidth={1.2} />}
              <motion.rect x={cx(i) - 31} y={162} width={62} height={30} rx={7} strokeWidth={1.3}
                stroke={i < NCTX ? palette.line : palette.blue} initial={false}
                animate={{ fill: i < NCTX ? palette.sunken : palette.blue, fillOpacity: i < NCTX ? 1 : 0.2, opacity: seen ? 1 : 0.3 }} />
              <Label x={cx(i)} y={182} size={12} tone="ink">{t}</Label>
            </g>
          );
        })}
        <Label x={x0 + (NCTX * cw) / 2} y={212} size={11}>context (already decided)</Label>
        <Label x={x0 + NCTX * cw + (4 * cw) / 2} y={212} size={11} tone="blue" bold>4 draft guesses</Label>
        <Label x={W / 2} y={238} size={11} tone="clay">The selected prediction can see the {pos + 1} highlighted inputs and nothing to their right.</Label>
      </Svg>
      <div className="mt-3">
        <Choice label="Look at the prediction after" value={sel} onChange={setSel}
          options={VOUT.map((_, j) => ({ value: j, label: `“${VIN[NCTX - 1 + j]}”` }))} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. One round, step by step (greedy).
 * ------------------------------------------------------------------------- */
const CTX = ["The", "capital", "of", "France", "is"];
const DRAFT = ["Paris", ",", "a", "city"];
const TGT = ["Paris", ",", "the", "city", "of"];
const ACC = 2;
function Round() {
  const steps = [
    { title: "Where we are", text: "The big target model has written “The capital of France is”. Plain decoding would now run the target once for each new token, about 4.8 ms each for an 8B model on an H100." },
    { title: "Draft: a small model guesses 4 tokens", text: "A small draft model (same tokenizer, maybe 10× smaller) runs 4 quick steps, one after another, and proposes “Paris , a city”. Each draft step costs a small fraction of a target step." },
    { title: "Verify: the target runs once over all 4 guesses", text: "The target reads the context plus the 4 guesses in a single pass and writes down its own choice at 5 positions: after “is”, after each guess, and one extra after the last guess. This pass costs about one decode step." },
    { title: "Compare from left to right", text: "“Paris” matches. “,” matches. At the third position the target wants “the” but the draft said “a”: the first disagreement. Everything after it was built on a wrong word, so it is thrown away, including the target's own later predictions." },
    { title: "Keep the matches plus the target's correction", text: "The round ends with “Paris , the”: 2 accepted guesses plus 1 token from the target itself. 3 tokens for one target pass. The next round starts from “the”." },
  ];
  const cell = (x: number, y: number, t: string, tone: Tone, dim = false, key = "") => (
    <motion.g key={key || `${x}-${y}`} initial={false} animate={{ opacity: dim ? 0.22 : 1 }}>
      <motion.rect x={x} y={y} width={88} height={34} rx={8} strokeWidth={1.5} initial={false}
        animate={{ fill: palette[tone], stroke: palette[tone] }} fillOpacity={0.2} />
      <Label x={x + 44} y={y + 22} size={13} tone="ink" bold>{t}</Label>
    </motion.g>
  );
  const verdict = (i: number): Tone => (i < ACC ? "sage" : i === ACC ? "clay" : "line");
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="One round of speculative decoding: draft four tokens, verify with one target pass, keep the agreeing prefix and the correction">
        <Label x={8} y={38} anchor="start" size={12} tone="ink" bold>Text</Label>
        {CTX.map((t, i) => cell(90 + i * 100, 16, t, "line", false, "c" + i))}
        <Label x={8} y={98} anchor="start" size={12} tone="blue" bold>Draft</Label>
        {s >= 1 && DRAFT.map((t, i) => cell(90 + i * 100, 76, t, s >= 3 ? verdict(i) : "blue", s >= 3 && i > ACC, "d" + i))}
        <Label x={8} y={158} anchor="start" size={12} tone="clay" bold>Target</Label>
        {s >= 2 && TGT.map((t, i) => cell(90 + i * 100, 136, t, s >= 3 ? (i <= ACC ? verdict(i) : "line") : "clay", s >= 3 && i > ACC, "t" + i))}
        {s >= 2 && DRAFT.map((_, i) => <line key={i} x1={134 + i * 100} x2={134 + i * 100} y1={111} y2={135} stroke={palette.muted} strokeDasharray="3 3" />)}
        {s === 3 && <Label x={90 + ACC * 100 + 44} y={192} size={12} tone="clay" bold>first disagreement</Label>}
        {s >= 4 && <>
          <Label x={8} y={224} anchor="start" size={12} tone="sage" bold>Kept</Label>
          {["Paris", ",", "the"].map((t, i) => cell(90 + i * 100, 202, t, "sage", false, "k" + i))}
          <Label x={400} y={224} anchor="start" size={12} tone="sage" bold>= 3 tokens, 1 target pass</Label>
        </>}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Two timelines: plain decoding vs speculative decoding.
 * ------------------------------------------------------------------------- */
const U = lcg(7, 400);
function simulate(alpha: number, k: number, N: number) {
  const rounds: number[] = [];
  let made = 0, u = 0;
  while (made < N) {
    let acc = 0;
    while (acc < k && U[u++ % U.length] < alpha) acc++;
    const got = Math.min(acc + 1, N - made);
    rounds.push(got);
    made += got;
  }
  return rounds;
}
function Timeline() {
  const [alpha, setAlpha] = useState(0.8);
  const [k, setK] = useState(4);
  const [c, setC] = useState(0.1);
  const N = 24;
  const rounds = simulate(alpha, k, N);
  const roundT = k * c + 1;
  const specT = rounds.length * roundT;
  const span = Math.max(N, specT);
  const W = 640, L = 96, R = 14, S = (W - L - R) / span;
  return (
    <div>
      <Svg w={W} h={200} label="Two timelines producing 24 tokens: plain decoding uses 24 target passes; speculative decoding uses fewer, longer rounds">
        <Label x={8} y={44} anchor="start" size={12} tone="ink" bold>Plain</Label>
        {Array.from({ length: N }).map((_, i) => (
          <rect key={i} x={L + i * S} y={28} width={Math.max(1, S - 1.5)} height={26} rx={3} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} strokeWidth={0.8} />
        ))}
        <Label x={L + N * S - 2} y={72} anchor="end" size={11}>{N} target passes</Label>
        <Label x={8} y={124} anchor="start" size={12} tone="ink" bold>Speculative</Label>
        {rounds.map((got, r) => {
          const x = L + r * roundT * S;
          return (
            <g key={r}>
              {Array.from({ length: k }).map((_, j) => (
                <rect key={j} x={x + j * c * S} y={108} width={Math.max(0.8, c * S - 0.8)} height={26} rx={2} fill={palette.blue} fillOpacity={0.45} />
              ))}
              <rect x={x + k * c * S} y={108} width={Math.max(1, S - 1.5)} height={26} rx={3} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} strokeWidth={0.8} />
              {S >= 16 && <Label x={x + k * c * S + S / 2} y={126} size={11} tone="ink" bold>+{got}</Label>}
            </g>
          );
        })}
        <Label x={L + specT * S - 2} y={152} anchor="end" size={11}>{rounds.length} target passes</Label>
        <line x1={L} x2={W - R} y1={176} y2={176} stroke={palette.line} />
        <Label x={L} y={192} anchor="start" size={11}>0</Label>
        <Label x={W - R} y={192} anchor="end" size={11}>{span.toFixed(1)} target-step times</Label>
        <Label x={(L + W - R) / 2} y={192} size={11}><tspan fill={palette.blue}>■</tspan> draft step   <tspan fill={palette.clay}>■</tspan> target pass</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Draft right (α)" value={alpha} min={0.3} max={0.95} step={0.05} onChange={setAlpha} format={(v) => `${Math.round(v * 100)}%`} />
        <Slider label="Guesses per round k" value={k} min={1} max={8} onChange={setK} />
        <Slider label="Draft step cost" value={c} min={0.02} max={0.5} step={0.02} onChange={setC} format={(v) => `${Math.round(v * 100)}% of target`} />
      </div>
      <Stats items={[["Rounds", rounds.length], ["Tokens per round", (N / rounds.length).toFixed(2)], ["Time (target steps)", `${specT.toFixed(1)} vs ${N}`], ["Speedup", `${(N / specT).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Rejection sampling keeps the output distribution exact.
 * ------------------------------------------------------------------------- */
const VOC = ["the", "a", "its", "this"];
const P = [0.5, 0.3, 0.15, 0.05];
const QS: Record<string, number[]> = {
  example: [0.3, 0.6, 0.05, 0.05],
  close: [0.45, 0.35, 0.12, 0.08],
  poor: [0.05, 0.15, 0.1, 0.7],
};
function Rejection() {
  const [which, setWhich] = useState<"example" | "close" | "poor">("example");
  const q = QS[which];
  const mins = P.map((p, i) => Math.min(p, q[i]));
  const alpha = mins.reduce((a, b) => a + b, 0);
  const resid = P.map((p, i) => Math.max(0, p - q[i]));
  const rs = resid.reduce((a, b) => a + b, 0);
  const residN = resid.map((r) => (rs > 0 ? r / rs : 0));
  const out = P.map((_, i) => mins[i] + (1 - alpha) * residN[i]);
  const W = 640, H = 230, base = 180, sc = 200;
  const gx = (i: number) => 40 + i * 70;
  const rx = (i: number) => 380 + i * 62;
  return (
    <div>
      <Choice label="Draft model" value={which} onChange={setWhich}
        options={[{ value: "example", label: "Worked example" }, { value: "close", label: "Close to target" }, { value: "poor", label: "Poor draft" }]} />
      <Svg w={W} h={H} label="Bars of the target and draft probabilities for four tokens, their overlap, and the leftover distribution used after a rejection">
        <Label x={170} y={18} size={12} tone="ink" bold>Target p (red) vs draft q (blue)</Label>
        {VOC.map((t, i) => (
          <g key={t}>
            <motion.rect x={gx(i)} width={26} initial={false} animate={{ y: base - P[i] * sc, height: P[i] * sc }} fill={palette.clay} fillOpacity={0.55} rx={3} />
            <motion.rect x={gx(i) + 28} width={26} initial={false} animate={{ y: base - q[i] * sc, height: q[i] * sc }} fill={palette.blue} fillOpacity={0.55} rx={3} />
            <motion.rect x={gx(i)} width={54} initial={false} animate={{ y: base - mins[i] * sc, height: mins[i] * sc }} fill="none" stroke={palette.sage} strokeWidth={2} strokeDasharray="4 3" rx={3} />
            <Label x={gx(i) + 27} y={base + 18} size={12} tone="ink" bold>{t}</Label>
            <Label x={gx(i) + 13} y={base - P[i] * sc - 5} size={11} tone="clay">{P[i].toFixed(2)}</Label>
            <Label x={gx(i) + 41} y={base - q[i] * sc - 5} size={11} tone="blue">{q[i].toFixed(2)}</Label>
          </g>
        ))}
        <line x1={30} x2={330} y1={base} y2={base} stroke={palette.line} />
        <Label x={170} y={base + 40} size={11} tone="sage" bold>dashed = overlap min(p, q); its total is α = {alpha.toFixed(2)}</Label>
        <line x1={350} x2={350} y1={20} y2={210} stroke={palette.line} strokeDasharray="3 4" />
        <Label x={495} y={18} size={12} tone="ink" bold>After a rejection, sample from</Label>
        <Label x={495} y={34} size={11}>max(0, p − q), rescaled to sum to 1</Label>
        {VOC.map((t, i) => (
          <g key={t}>
            <motion.rect x={rx(i)} width={40} initial={false} animate={{ y: base - residN[i] * sc * 0.6, height: residN[i] * sc * 0.6 }} fill={palette.ochre} fillOpacity={0.6} rx={3} />
            <Label x={rx(i) + 20} y={base - residN[i] * sc * 0.6 - 5} size={11} tone="ochre">{residN[i].toFixed(2)}</Label>
            <Label x={rx(i) + 20} y={base + 18} size={12} tone="ink" bold>{t}</Label>
          </g>
        ))}
        <line x1={370} x2={630} y1={base} y2={base} stroke={palette.line} />
      </Svg>
      <DataTable
        head={["Token", "Draft proposes it (q)", "Accept with min(1, p/q)", "Proposed and kept", "+ rejected, then resampled", "= final probability", "Target p"]}
        rows={VOC.map((t, i) => [
          <strong key="t">{t}</strong>, q[i].toFixed(2), Math.min(1, P[i] / q[i]).toFixed(2), mins[i].toFixed(3),
          `${(1 - alpha).toFixed(2)} × ${residN[i].toFixed(2)} = ${((1 - alpha) * residN[i]).toFixed(3)}`,
          <strong key="o" style={{ color: palette.sage }}>{out[i].toFixed(3)}</strong>, P[i].toFixed(2),
        ])}
      />
    </div>
  );
}

const ROUND_CODE = `
def speculative_round(target, draft, text, k):
    # 1. Draft: k cheap sequential steps, remembering the draft's probabilities q
    guesses, qs = [], []
    for _ in range(k):
        q = draft.next_token_probs(text + guesses)
        x = sample(q)
        guesses.append(x); qs.append(q)

    # 2. Verify: ONE target pass returns its distribution p at k+1 positions
    ps = target.probs_at_each_position(text, guesses)   # shape [k+1, vocab]

    # 3. Accept left to right
    for i, x in enumerate(guesses):
        p, q = ps[i], qs[i]
        if random() < min(1, p[x] / q[x]):
            text.append(x)                               # accepted
        else:
            leftover = normalize(maximum(p - q, 0))
            text.append(sample(leftover))                # the correction
            return text                                  # stop the round
    text.append(sample(ps[k]))               # all accepted: bonus token
    return text
`;

export default function Chapter() {
  return (
    <>
      <p>
        The last two lessons changed the model itself: fewer bits, then fewer weights. This lesson leaves the model alone and
        looks at how it writes. A language model writes one token at a time. Token 101 cannot start until token 100 exists, because token 100 is part of its input. For
        Llama 3 8B on an H100 each of those steps reads all 16 GB of weights and takes about 4.8 ms, and during that time the GPU&apos;s arithmetic
        units are almost entirely idle. This chapter shows a way to turn that idle arithmetic into <strong>several tokens per step</strong>, without
        changing what the model writes. It is called <strong>speculative decoding</strong>. By the end you will be able to run one round of it by hand,
        explain why the output is exactly the same as normal decoding, and say when it stops paying off.
      </p>

      <h2>One word at a time, and a GPU that waits</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em>: one decode step does about 2 FLOPs per weight (16 GFLOP for 8B parameters) but has to
        stream every weight from HBM. On an H100 that is 16 GB ÷ 3.35 TB/s ≈ 4.8 ms of reading for about 16 µs of arithmetic. The compute
        units are busy less than 1% of the time.
      </p>
      <p>
        Now ask a strange question: what if the pass processed <em>several</em> tokens instead of one? The weights are read once either way. Only the
        arithmetic grows, and there is about 300 times more arithmetic available than decode uses. So up to a few hundred tokens, a pass costs the
        same as a single token. That is exactly why prefill, which feeds the whole prompt in one pass, is so much faster per token than decode
        (<em>Prefill vs decode</em>).
      </p>
      <Figure title="Five tokens cost about the same as one" caption="Drag the number of tokens in the pass from 1 up to 256. Notice the pass time stays at about 4.8 ms while the time per token collapses. Only past the knee does arithmetic start to cost time.">
        <PassCurve mode="one" />
      </Figure>
      <p>
        The catch is that during decode we do not <em>have</em> several tokens to feed. Each one depends on the previous one. Unless someone hands us
        good guesses.
      </p>

      <h2>Checking is cheaper than writing</h2>
      <Analogy title="The apprentice and the master">
        <p>
          A master translator is careful and slow: every word they write costs them a full minute of thought. Their apprentice is fast and
          usually right on easy words. So the apprentice scribbles the next few words ahead, and the master reads the whole draft in one
          minute, the same minute it would take to write one word, and crosses out everything from the first mistake onward, writing the correct word
          in its place. On a good day the master moves several words forward per minute. The text is still entirely the master&apos;s: every word
          kept is one the master agreed with.
        </p>
        <p>
          The analogy fits because, for a memory-bound model, &ldquo;reading&rdquo; five tokens really does cost the same as writing one. It breaks in one
          place: the master&apos;s check is not a glance but a full forward pass, so it costs as much as a decode step, not less.
        </p>
      </Analogy>
      <p>
        Why can the target check all the guesses at once? Because of the <strong>causal mask</strong> (from <em>Self-attention step by step</em>): the output at each
        position only looks at tokens to its left. Feed the target the context plus four guesses, and the output at every position is exactly
        what the target would have predicted had it reached that point by normal decoding. One pass gives you the target&apos;s opinion at all five
        positions: after the last real token, after each of the first three guesses, and one more after the last guess.
      </p>
      <Figure title="One pass checks every guess" caption="Click a prediction (top row) or pick it below. The lines show what it can see: only the inputs to its left. That is why one pass gives the same answers as five separate decode steps. Predictions after the first mismatch are unused, because they were made on top of a wrong guess.">
        <CausalVerify />
      </Figure>
      <Callout>
        A guess can be <em>verified</em> in parallel even though it could only be <em>generated</em> sequentially. Speculative decoding exploits that
        gap: a cheap model generates, the expensive model verifies.
      </Callout>

      <h2>One round, step by step</h2>
      <p>
        The setup has two models. The <strong>target</strong> is the big model whose output you want. The <strong>draft</strong> is a much smaller model
        that shares the target&apos;s <Term tip="The list of tokens a model can read and write. Draft and target must use the same one, otherwise their token ids do not line up and guesses cannot be compared.">vocabulary</Term>,
        for example Llama 3.2 1B drafting for Llama 3.1 8B or 70B. Each <strong>round</strong> has three moves: draft <Tex>{"k"}</Tex> tokens, verify them
        all in one target pass, keep the longest prefix the target agrees with plus one token from the target itself. Here it is with greedy
        decoding, where &ldquo;agree&rdquo; means &ldquo;the target&apos;s top token is the same&rdquo;.
      </p>
      <Figure title="Keep the good guesses, fix the first bad one" caption="Step through one round with k = 4. Green = accepted, red = first disagreement (replaced by the target's own token), faded = thrown away.">
        <Round />
      </Figure>
      <p>Three outcomes are possible in every round, and they set the rhythm of the whole method:</p>
      <ul>
        <li><strong>The first guess is wrong.</strong> You keep only the target&apos;s correction: 1 token, the same as plain decoding, plus the wasted draft time.</li>
        <li><strong>The first disagreement is at guess <Tex>{"i"}</Tex>.</strong> You keep <Tex>{"i-1"}</Tex> guesses plus the correction: <Tex>{"i"}</Tex> tokens.</li>
        <li><strong>All <Tex>{"k"}</Tex> guesses match.</strong> You keep all of them <em>and</em> the target&apos;s prediction after the last guess, which came out of the same pass for free: <Tex>{"k+1"}</Tex> tokens.</li>
      </ul>
      <p>
        So a round never produces fewer than one token per target pass. What it costs on top is the drafting: <Tex>{"k"}</Tex> small sequential steps. Let&apos;s see
        what that adds up to over a whole sentence.
      </p>
      <Figure title="Fewer big passes, the same text" caption="24 tokens, written two ways. Each red block is one target pass; small blue blocks are draft steps. Raise the draft's accuracy and watch the rounds get longer; make the draft expensive and watch the advantage vanish. (Accept/reject outcomes come from a fixed pseudo-random sequence.)">
        <Timeline />
      </Figure>
      <p>
        With the draft right 80% of the time, 4 guesses per round and draft steps costing 10% of a target step, the 24 tokens need far fewer target
        passes. Each round now takes 1.4 target-step times instead of 1, but delivers around three tokens, so the whole sentence finishes
        roughly twice as fast. The next chapter, <em>Acceptance rate and speedup</em>, turns this into a formula.
      </p>

      <h2>Why the output is exactly the same</h2>
      <p>
        With greedy decoding the exactness is easy to see: every kept token is one the target itself would have picked as its top choice, and the
        correction <em>is</em> the target&apos;s top choice. The text is identical, word for word, to running the target alone.
      </p>
      <p>
        Most chat systems sample instead (<em>From scores to the next word</em>), and then &ldquo;does the draft match?&rdquo; has no yes/no answer: the target
        might have chosen &ldquo;a&rdquo; with probability 0.3. The fix, from Leviathan et al. (2023) and Chen et al. (2023), is a small piece of
        probability called <strong>rejection sampling</strong>. Let <Tex>{"q(x)"}</Tex> be the draft&apos;s probability for the token <Tex>{"x"}</Tex> it proposed and
        <Tex>{"\\,p(x)"}</Tex> the target&apos;s probability for the same token, read off the verification pass.
      </p>
      <ol>
        <li>Accept <Tex>{"x"}</Tex> with probability <Tex>{"\\min\\left(1, \\tfrac{p(x)}{q(x)}\\right)"}</Tex>. If the target likes the token at least as much as the draft did, always keep it; if the draft was overconfident, keep it only sometimes.</li>
        <li>If rejected, sample a replacement from the <strong>leftover</strong> distribution <Tex>{"\\max(0,\\ p(x) - q(x))"}</Tex>, rescaled to sum to 1, and end the round.</li>
        <li>If every guess is accepted, sample one bonus token from the target&apos;s distribution after the last guess.</li>
      </ol>
      <h3>A worked example you can check by hand</h3>
      <p>
        Four possible next words. The target says <Tex>{"p = (0.5, 0.3, 0.15, 0.05)"}</Tex> for (the, a, its, this). The draft is a bit off and says
        <Tex>{"\\ q = (0.3, 0.6, 0.05, 0.05)"}</Tex>: it overrates &ldquo;a&rdquo;.
      </p>
      <ul>
        <li><strong>&ldquo;the&rdquo;</strong>: the draft proposes it with probability 0.3 and it is always kept (0.5 ≥ 0.3). It can also come out of a rejection.</li>
        <li><strong>&ldquo;a&rdquo;</strong>: proposed with probability 0.6 but kept only with probability 0.3/0.6 = 0.5, so it ends up in the text with probability 0.6 × 0.5 = 0.3. That is exactly <Tex>{"p"}</Tex>(a).</li>
        <li>The chance of a rejection is <Tex>{"1 - \\sum_x \\min(p, q) = 1 - (0.3 + 0.3 + 0.05 + 0.05) = 0.3"}</Tex>. The leftover is <Tex>{"\\max(0, p - q) = (0.2, 0, 0.1, 0)"}</Tex>, rescaled to <Tex>{"(2/3, 0, 1/3, 0)"}</Tex>.</li>
        <li>So &ldquo;the&rdquo; appears with probability 0.3 + 0.3 × 2/3 = 0.5, and &ldquo;its&rdquo; with 0.05 + 0.3 × 1/3 = 0.15. Every word comes out with exactly the target&apos;s probability.</li>
      </ul>
      <Figure title="The answer always follows the big model" caption="Switch between drafts. The final column always equals the target's p, whatever the draft says. What changes is α, the overlap: a poor draft gets rejected often (slow) but never changes the output.">
        <Rejection />
      </Figure>
      <Picture>
        <p>
          Picture the target&apos;s distribution as a shape and the draft&apos;s as another shape laid on top. Where they overlap, the draft&apos;s proposals are kept
          as they are. Where the draft sticks out above the target, some proposals are thrown back. The leftover sampling then fills in exactly the parts of the
          target&apos;s shape the draft did not cover. The result is always the target&apos;s shape; the size of the overlap only decides how fast you get there.
        </p>
      </Picture>
      <p>The whole round fits in a few lines:</p>
      <Code title="one round of speculative sampling (simplified)">{ROUND_CODE}</Code>
      <p>
        A bad draft costs <em>speed</em>, never <em>quality</em>. That property is what made speculative decoding the rare optimization you can switch on in production
        without testing the model&apos;s quality all over again. The programs that run models for users, called serving engines, all ship it (vLLM, SGLang, TensorRT-LLM and llama.cpp are the ones you will meet).
      </p>

      <h2>What it really costs</h2>
      <p>The free lunch has three prices.</p>
      <ul>
        <li>
          <strong>Memory.</strong> The draft model needs its own weights and its own KV cache. Llama 3.2 1B in BF16 is about 2.5 GB, roughly 15% extra
          next to an 8B target and under 2% next to a 70B one.
        </li>
        <li>
          <strong>Wasted work.</strong> Rejected guesses cost draft time, and the target computed (and cached keys and values for) positions that were thrown
          away. Engines roll the KV cache back to the last accepted token.
        </li>
        <li>
          <strong>Spare compute.</strong> Verification is only &ldquo;free&rdquo; while the pass stays left of the knee, the point (about 300 tokens here) where arithmetic starts to take longer than reading the weights. A server batching many users already fills
          the pass with tokens: 64 users × 5 tokens each is 320 tokens, past the ideal knee. Then each verification pass really does cost more than a plain step.
        </li>
      </ul>
      <Figure title="With many users, checking is no longer free" caption="Raise the batch size. The blue dot is a plain decode step for all users; the red dot is a verification pass with k+1 tokens per user. At small batches they cost the same; at large batches verification gets expensive.">
        <PassCurve mode="batch" />
      </Figure>
      <Callout kind="warn" title="Where it helps, and where it does not">
        Speculative decoding is a <strong>latency</strong> tool for when the GPU has spare compute: a single user, a small batch, a large model on
        fast hardware. In a heavily batched server, decode is already closer to compute-bound and the extra verified tokens are not free, so
        engines shrink <Tex>{"k"}</Tex> or switch speculation off as load grows. Real kernels also bend before the ideal knee shown here.
      </Callout>
      <DataTable
        head={["", "Plain decoding", "Speculative decoding"]}
        rows={[
          ["Target passes per token", "1", "1 ÷ (tokens per round), as low as 1/(k+1)"],
          ["Extra work", "none", "k draft steps per round, wasted guesses"],
          ["Extra memory", "none", "draft weights + draft KV cache"],
          ["Output", "target's distribution", "exactly the target's distribution"],
          ["Best when", "large batches", "small batches, memory-bound decode"],
        ]}
      />

      <Quiz
        q="A draft proposes 5 tokens. The target disagrees with the third one. How many tokens does the round add to the text?"
        choices={["2", "3", "5", "6"]}
        answer={1}
        explain="The first two guesses are accepted, and the target's own token replaces the third guess. 2 + 1 = 3. Guesses 4 and 5 are thrown away because they were built on the rejected third token."
      />
      <Quiz
        q="With sampling, the draft gives a token probability 0.4 and the target gives it 0.1. What happens when the draft proposes it?"
        choices={["Always accepted", "Accepted with probability 0.25", "Always rejected", "Accepted with probability 0.1"]}
        answer={1}
        explain="Accept with min(1, p/q) = 0.1/0.4 = 0.25. The draft proposes it 40% of the time and it survives a quarter of those, so it ends up in the text 10% of the time: exactly the target's probability."
      />

      <Recap items={[
        <>Decode is memory-bound: a pass over a few hundred tokens costs about the same as a pass over one (about 4.8 ms for an 8B model on an H100).</>,
        <>Speculative decoding lets a cheap <strong>draft</strong> model guess <Tex>{"k"}</Tex> tokens, then the <strong>target</strong> checks them all in one pass, thanks to the causal mask.</>,
        <>Each round keeps the agreeing prefix plus one target token: between 1 and <Tex>{"k+1"}</Tex> tokens per target pass.</>,
        <>Rejection sampling (accept with <Tex>{"\\min(1, p/q)"}</Tex>, resample from <Tex>{"\\max(0, p-q)"}</Tex>) makes the output exactly the target&apos;s distribution: a bad draft costs speed, never quality.</>,
        <>It pays off when compute is spare (small batches); it costs draft memory and wasted work, and fades at large batch sizes.</>,
      ]} />
      <p>Next: <em>Acceptance rate and speedup</em>, which turns how often the draft is right into how much faster you go.</p>
    </>
  );
}
