"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Choice, Stats, Svg, Label, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* Expected tokens per round and speedup (Leviathan et al. 2023). */
const expTokens = (a: number, k: number) => (a >= 0.9999 ? k + 1 : (1 - a ** (k + 1)) / (1 - a));
const speedup = (a: number, k: number, c: number) => expTokens(a, k) / (1 + k * c);
const bestK = (a: number, c: number, K = 16) => {
  let b = 1;
  for (let k = 2; k <= K; k++) if (speedup(a, k, c) > speedup(a, b, c)) b = k;
  return b;
};
const pct = (v: number) => `${Math.round(v * 100)}%`;

/* Seeded pseudo-random numbers (mulberry32): identical on server and browser. */
function rng(seed: number, n: number) {
  let a = seed >>> 0;
  return Array.from({ length: n }, () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

/* ----------------------------------------------------------------------------
 * 1. Acceptance rate = overlap of the two distributions.
 * ------------------------------------------------------------------------- */
const WORDS = ["the", "a", "its", "this", "one", "my"];
const PT = [0.42, 0.24, 0.14, 0.1, 0.06, 0.04];
const OTHER = [0.08, 0.1, 0.04, 0.18, 0.4, 0.2];
function Overlap() {
  const [m, setM] = useState(0.4);
  const q = PT.map((p, i) => +((1 - m) * p + m * OTHER[i]).toFixed(4));
  const mins = PT.map((p, i) => Math.min(p, q[i]));
  const alpha = mins.reduce((a, b) => a + b, 0);
  const W = 640, H = 220, base = 170, sc = 300, gw = 96, x0 = 40;
  return (
    <div>
      <Svg w={W} h={H} label="Target and draft probabilities for six candidate words; the shaded overlap is the acceptance rate">
        {WORDS.map((w, i) => {
          const x = x0 + i * gw;
          return (
            <g key={w}>
              <motion.rect x={x} width={34} initial={false} animate={{ y: base - PT[i] * sc, height: PT[i] * sc }} fill={palette.clay} fillOpacity={0.5} rx={3} />
              <motion.rect x={x + 36} width={34} initial={false} animate={{ y: base - q[i] * sc, height: q[i] * sc }} fill={palette.blue} fillOpacity={0.5} rx={3} />
              <motion.rect x={x - 2} width={74} initial={false} animate={{ y: base - mins[i] * sc, height: mins[i] * sc }} fill={palette.sage} fillOpacity={0.25} stroke={palette.sage} strokeWidth={1.5} rx={3} />
              <Label x={x + 35} y={base + 18} size={12} tone="ink" bold>{w}</Label>
            </g>
          );
        })}
        <line x1={30} x2={W - 20} y1={base} y2={base} stroke={palette.line} />
        <Label x={W - 20} y={22} anchor="end" size={12}><tspan fill={palette.clay}>■</tspan> target p   <tspan fill={palette.blue}>■</tspan> draft q   <tspan fill={palette.sage}>■</tspan> overlap min(p, q)</Label>
        <Label x={W / 2} y={base + 42} size={12} tone="sage" bold>total overlap = α = {alpha.toFixed(2)}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="How different is the draft?" value={m} min={0} max={1} step={0.05} onChange={setM} format={pct} />
      </div>
      <Stats items={[["Acceptance rate α", alpha.toFixed(2)], ["Rejected (1 − α)", (1 - alpha).toFixed(2)]]} />
      <p className="mt-2 text-center text-xs text-muted">Probabilities are illustrative. At 0% the draft is a perfect copy of the target and every guess is accepted.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Distribution of tokens produced by one round.
 * ------------------------------------------------------------------------- */
function RoundLengths() {
  const [alpha, setAlpha] = useState(0.8);
  const [k, setK] = useState(4);
  const probs = Array.from({ length: k + 1 }, (_, i) => (i < k ? alpha ** i * (1 - alpha) : alpha ** k));
  const E = expTokens(alpha, k);
  const W = 640, H = 240, L = 50, R = 20, T = 20, B = 44;
  const bw = (W - L - R) / (k + 1);
  const Y = (p: number) => T + (1 - p) * (H - T - B);
  const Xc = (n: number) => L + (n - 0.5) * bw; // n tokens, 1..k+1
  return (
    <div>
      <Svg w={W} h={H} label="Probability that a round produces 1, 2, … k+1 tokens, with the average marked">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{pct(v)}</Label></g>
        ))}
        {probs.map((p, i) => (
          <g key={`${k}-${i}`}>
            <motion.rect x={L + i * bw + 6} width={bw - 12} rx={4} fill={i === k ? palette.plum : palette.sage} fillOpacity={0.55}
              initial={false} animate={{ y: Y(p), height: Y(0) - Y(p) }} />
            <Label x={Xc(i + 1)} y={Y(p) - 6} size={11} tone="ink">{(p * 100).toFixed(1)}%</Label>
            <Label x={Xc(i + 1)} y={H - B + 16} size={11}>{i + 1}</Label>
          </g>
        ))}
        <motion.line initial={false} animate={{ x1: L + E * bw - bw / 2, x2: L + E * bw - bw / 2 }} y1={T} y2={H - B} stroke={palette.clay} strokeWidth={2} strokeDasharray="5 4" />
        <motion.text initial={false} animate={{ x: L + E * bw - bw / 2 + 6 }} y={T + 14} fontSize={12} fontWeight={600} fill={palette.clay}>average {E.toFixed(2)}</motion.text>
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Tokens produced by the round</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Acceptance rate α" value={alpha} min={0.3} max={0.95} step={0.05} onChange={setAlpha} format={(v) => v.toFixed(2)} />
        <Slider label="Drafted tokens k" value={k} min={1} max={8} onChange={setK} />
      </div>
      <Stats items={[["Expected tokens", E.toFixed(2)], ["Upper limit (k+1)", k + 1], ["All guesses accepted", `${(alpha ** k * 100).toFixed(1)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Simulated rounds converge to the formula.
 * ------------------------------------------------------------------------- */
function Simulator() {
  const [alpha, setAlpha] = useState(0.7);
  const [k, setK] = useState(5);
  const [seed, setSeed] = useState(1);
  const R = 32;
  const u = rng(seed * 7919 + 3, R * 10);
  const rounds = Array.from({ length: R }, (_, r) => {
    let a = 0;
    while (a < k && u[r * 10 + a] < alpha) a++;
    return a;
  });
  const total = rounds.reduce((s, a) => s + a + 1, 0);
  const W = 640, cs = 17, x0 = 40, top = 14, H = top + (k + 1) * cs + 40;
  return (
    <div>
      <Svg w={W} h={H} label="Thirty-two simulated rounds, each a column of accepted guesses topped by one token from the target">
        {rounds.map((a, r) => (
          <g key={r}>
            {Array.from({ length: a + 1 }).map((_, j) => {
              const tone: Tone = j < a ? "sage" : a === k ? "plum" : "clay";
              return (
                <motion.rect key={j} x={x0 + r * 18} y={top + (k - j) * cs} width={15} height={cs - 3} rx={3}
                  fill={palette[tone]} fillOpacity={0.6} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: r * 0.02 }} />
              );
            })}
            <Label x={x0 + r * 18 + 7.5} y={top + (k + 1) * cs + 12} size={11}>{a + 1}</Label>
          </g>
        ))}
        <Label x={x0} y={H - 6} anchor="start" size={11}><tspan fill={palette.sage}>■</tspan> accepted guess   <tspan fill={palette.clay}>■</tspan> target&apos;s correction   <tspan fill={palette.plum}>■</tspan> bonus (all accepted)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Acceptance rate α" value={alpha} min={0.3} max={0.95} step={0.05} onChange={setAlpha} format={(v) => v.toFixed(2)} />
        <Slider label="Drafted tokens k" value={k} min={1} max={8} onChange={setK} />
      </div>
      <div className="mt-3 flex justify-center">
        <button onClick={() => setSeed(seed + 1)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">Run 32 new rounds</button>
      </div>
      <Stats items={[["Simulated tokens / round", (total / R).toFixed(2)], ["Formula", expTokens(alpha, k).toFixed(2)], ["Target passes saved", `${total - R} of ${total}`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Diminishing returns: E[tokens] saturates at 1/(1-α).
 * ------------------------------------------------------------------------- */
const ALPHAS = [0.5, 0.7, 0.8, 0.9];
const ATONE: Tone[] = ["teal", "blue", "clay", "plum"];
function Saturation() {
  const [sel, setSel] = useState(0.8);
  const W = 640, H = 270, L = 50, R = 90, T = 16, B = 44, K = 16, YM = 10;
  const X = (k: number) => +(L + (k / K) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - v / YM) * (H - T - B)).toFixed(1);
  return (
    <div>
      <Choice label="Highlight α" value={sel} onChange={setSel} options={ALPHAS.map((a) => ({ value: a, label: a.toFixed(1) }))} />
      <Svg w={W} h={H} label="Expected tokens per round versus drafted tokens for several acceptance rates, each levelling off at one over one minus alpha">
        {[0, 2, 4, 6, 8, 10].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>
        ))}
        {[0, 2, 4, 6, 8, 10, 12, 14, 16].map((k) => <Label key={k} x={X(k)} y={H - B + 16} size={11}>{k}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Drafted tokens per round (k)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>expected tokens</text>
        <path d={`M ${X(0)} ${Y(1)} L ${X(9)} ${Y(10)}`} stroke={palette.muted} strokeDasharray="3 4" fill="none" />
        <Label x={X(6) - 8} y={Y(7.2)} anchor="end" size={11}>perfect draft: k+1</Label>
        {ALPHAS.map((a, i) => {
          const on = a === sel;
          const d = Array.from({ length: K + 1 }, (_, k) => `${k ? "L" : "M"} ${X(k)} ${Y(expTokens(a, k))}`).join(" ");
          const lim = 1 / (1 - a);
          return (
            <motion.g key={a} initial={false} animate={{ opacity: on ? 1 : 0.3 }}>
              <line x1={L} x2={W - R} y1={Y(lim)} y2={Y(lim)} stroke={palette[ATONE[i]]} strokeDasharray="5 4" strokeWidth={1.2} />
              <path d={d} fill="none" stroke={palette[ATONE[i]]} strokeWidth={on ? 3 : 2} />
              <Label x={W - R + 6} y={Y(lim) + 4} anchor="start" size={11} tone={ATONE[i]} bold>α={a}: max {+lim.toFixed(1)}</Label>
            </motion.g>
          );
        })}
      </Svg>
      <Stats items={[[`α = ${sel}, k = 4`, expTokens(sel, 4).toFixed(2)], [`α = ${sel}, k = 8`, expTokens(sel, 8).toFixed(2)], ["Ceiling 1/(1−α)", (1 / (1 - sel)).toFixed(1)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Speedup versus k.
 * ------------------------------------------------------------------------- */
function Explorer() {
  const [alpha, setAlpha] = useState(0.8);
  const [k, setK] = useState(4);
  const [c, setC] = useState(0.05);
  const W = 640, H = 270, L = 50, R = 20, T = 20, B = 44, K = 12;
  const pts = Array.from({ length: K }, (_, i) => ({ k: i + 1, s: speedup(alpha, i + 1, c) }));
  const maxS = 6;
  const X = (v: number) => +(L + ((v - 1) / (K - 1)) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - Math.min(v, maxS) / maxS) * (H - T - B)).toFixed(1);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${X(p.k)} ${Y(p.s)}`).join(" ");
  const best = pts.reduce((a, b) => (b.s > a.s ? b : a));
  const cur = speedup(alpha, k, c);
  return (
    <div>
      <Svg w={W} h={H} label="Predicted speedup versus number of drafted tokens for the chosen acceptance rate and draft cost">
        {[0, 1, 2, 3, 4, 5, 6].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}×</Label></g>
        ))}
        <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={W - R} y={Y(1) - 6} anchor="end" size={11} tone="ochre">no speculation = 1×</Label>
        {pts.map((p) => <Label key={p.k} x={X(p.k)} y={H - B + 16} size={11}>{p.k}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Drafted tokens per round (k)</Label>
        <motion.path d={path} fill="none" stroke={palette.ink} strokeWidth={2.5} initial={false} animate={{ d: path }} />
        <circle cx={X(best.k)} cy={Y(best.s)} r={5} fill={palette.sage} />
        <Label x={X(best.k)} y={Y(best.s) - 12} size={11} tone="sage" bold>best k = {best.k}</Label>
        <motion.circle initial={false} animate={{ cx: X(k), cy: Y(cur) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Acceptance rate α" value={alpha} min={0.3} max={0.95} step={0.01} onChange={setAlpha} format={(v) => v.toFixed(2)} />
        <Slider label="Drafted tokens k" value={k} min={1} max={K} onChange={setK} />
        <Slider label="Draft cost c" value={c} min={0.01} max={0.5} step={0.01} onChange={setC} format={(v) => `${Math.round(v * 100)}% of target`} />
      </div>
      <Stats items={[["Tokens per round", expTokens(alpha, k).toFixed(2)], ["Cost per round", `${(1 + k * c).toFixed(2)} steps`], ["Speedup", `${cur.toFixed(2)}×`], ["At best k", `${best.s.toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Heat map: speedup at the best k, over acceptance rate and draft cost.
 * ------------------------------------------------------------------------- */
const HA = [0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95];
const HC = [0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5];
function Heat() {
  const [pick, setPick] = useState<[number, number]>([6, 2]);
  const W = 640, cw = 54, ch = 30, x0 = 92, y0 = 34;
  const H = y0 + HC.length * ch + 50;
  const [ai, ci] = pick;
  const a = HA[ai], c = HC[ci], kb = bestK(a, c);
  return (
    <div>
      <Svg w={W} h={H} label="Grid of predicted speedups at the best k, for acceptance rates across and draft costs down">
        <Label x={x0 + (HA.length * cw) / 2} y={16} size={12} tone="ink" bold>acceptance rate α →</Label>
        {HA.map((v, i) => <Label key={v} x={x0 + i * cw + cw / 2} y={y0 - 4} size={11}>{v.toFixed(2)}</Label>)}
        <Label x={8} y={y0 + 18} anchor="start" size={11} tone="ink" bold>draft cost c</Label>
        {HC.map((cv, j) => (
          <g key={cv}>
            <Label x={x0 - 8} y={y0 + j * ch + ch / 2 + 4} anchor="end" size={11}>{pct(cv)}</Label>
            {HA.map((av, i) => {
              const s = speedup(av, bestK(av, cv), cv);
              const on = i === ai && j === ci;
              const tone: Tone = s < 1.05 ? "ochre" : "sage";
              const op = +(s < 1.05 ? 0.25 : Math.min(0.85, 0.1 + (s - 1) * 0.16)).toFixed(2);
              return (
                <g key={av} onClick={() => setPick([i, j])} style={{ cursor: "pointer" }}>
                  <rect x={x0 + i * cw + 1} y={y0 + j * ch + 1} width={cw - 2} height={ch - 2} rx={4} fill={palette[tone]} fillOpacity={op}
                    stroke={on ? palette.clay : "none"} strokeWidth={2.5} />
                  <Label x={x0 + i * cw + cw / 2} y={y0 + j * ch + ch / 2 + 4} size={11} tone="ink">{s.toFixed(1)}×</Label>
                </g>
              );
            })}
          </g>
        ))}
        <Label x={W / 2} y={H - 18} size={11}>Click a cell. Darker green = bigger speedup; each cell uses its own best k (1 to 16).</Label>
      </Svg>
      <Stats items={[["α, c", `${a.toFixed(2)}, ${pct(c)}`], ["Best k", kb], ["Tokens per round", expTokens(a, kb).toFixed(2)], ["Speedup", `${speedup(a, kb, c).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Speedup versus batch size: verification stops being free.
 * ------------------------------------------------------------------------- */
const KNEE = 295; // tokens per pass where an 8B BF16 model on an H100 turns compute-bound (ideal roofline)
const Tpass = (n: number) => Math.max(1, n / KNEE);
const batchSpeedup = (a: number, k: number, c: number, b: number) => (expTokens(a, k) * Tpass(b)) / (k * c * Tpass(b) + Tpass(b * (k + 1)));
function BatchCurve() {
  const [alpha, setAlpha] = useState(0.8);
  const [k, setK] = useState(4);
  const [lb, setLb] = useState(0);
  const c = 0.05;
  const W = 640, H = 260, L = 50, R = 20, T = 16, B = 44, XM = 10, YM = 3.5;
  const X = (l: number) => +(L + (l / XM) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - Math.min(v, YM) / YM) * (H - T - B)).toFixed(1);
  const d = Array.from({ length: 101 }, (_, i) => `${i ? "L" : "M"} ${X(i / 10)} ${Y(batchSpeedup(alpha, k, c, 2 ** (i / 10)))}`).join(" ");
  const b = 2 ** lb, s = batchSpeedup(alpha, k, c, b);
  return (
    <div>
      <Svg w={W} h={H} label="Predicted speedup of speculative decoding versus batch size: flat at small batches, then falling below one">
        {[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}×</Label></g>
        ))}
        <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={W - R} y={Y(1) - 6} anchor="end" size={11} tone="ochre">break-even</Label>
        {Array.from({ length: 11 }, (_, i) => <Label key={i} x={X(i)} y={H - B + 16} size={11}>{2 ** i}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Batch size (users decoding together, log scale)</Label>
        <path d={d} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <motion.circle initial={false} animate={{ cx: X(lb), cy: Y(s) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={lb} min={0} max={10} onChange={setLb} format={() => String(b)} />
        <Slider label="Acceptance rate α" value={alpha} min={0.5} max={0.95} step={0.05} onChange={setAlpha} format={(v) => v.toFixed(2)} />
        <Slider label="Drafted tokens k" value={k} min={1} max={8} onChange={setK} />
      </div>
      <Stats items={[["Tokens in a verify pass", b * (k + 1)], ["Verify pass cost", `${Tpass(b * (k + 1)).toFixed(2)}× base`], ["Speedup", `${s.toFixed(2)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Model: Llama 3 8B in BF16 on an H100, ideal roofline (knee ≈ 295 tokens per pass), draft cost c = 5%. Real kernels lose efficiency earlier, so the drop starts sooner in practice.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In <em>Draft and verify</em> you saw a draft model guess tokens and the target check them all in one pass. The obvious question is: how much faster
        does that make things? If the draft guesses 4 tokens and is &ldquo;usually right&rdquo;, do you get 5× the speed? 3×? 1.2×? This chapter builds the
        answer from two numbers, how often the draft is right and how much a draft step costs, and checks it against published results. At the end you
        will be able to predict the speedup of a setup on the back of an envelope, and choose how many tokens to draft.
      </p>

      <h2>The acceptance rate</h2>
      <p>
        Everything hinges on one number, the <strong>acceptance rate</strong> <Tex>{"\\alpha"}</Tex>: the probability that the target keeps a given draft token. With greedy decoding it
        is simply how often the draft&apos;s top token equals the target&apos;s. With sampling, recall the rule from the last chapter: accept with probability
        <Tex>{"\\ \\min(1, p/q)"}</Tex>. Averaged over everything the draft might propose, that works out to a neat formula (Leviathan et al., 2023):
      </p>
      <Tex block>{"\\alpha = \\sum_x \\min\\bigl(p(x),\\, q(x)\\bigr)"}</Tex>
      <p>
        In words: <Tex>{"\\alpha"}</Tex> is the <strong>overlap</strong> of the two distributions. Where both models put probability on the same words, guesses survive.
        Where the draft puts probability the target does not, guesses get thrown back.
      </p>
      <Figure title="The overlap is the acceptance rate" caption="Slide the draft away from the target. Notice the green overlap shrinking: that area is the acceptance rate. Even a rather different draft keeps a decent overlap on the common words.">
        <Overlap />
      </Figure>
      <p>
        What makes <Tex>{"\\alpha"}</Tex> high? A draft from the same family, trained on similar data, ideally <em>distilled</em> from the target (<em>Knowledge
        distillation</em>) so it learned to copy the target&apos;s distribution. And easy text: code, JSON, boilerplate and repeated phrases are predictable; a
        creative story at high temperature is not. Real systems see <Tex>{"\\alpha"}</Tex> anywhere from about 0.5 to 0.9, and it changes from token to token.
      </p>

      <h2>How many tokens does a round produce?</h2>
      <p>
        Assume, to keep things simple, that every guess is accepted with the same probability <Tex>{"\\alpha"}</Tex>, independently. A round drafts <Tex>{"k"}</Tex> tokens and
        stops at the first rejection. Count the outcomes:
      </p>
      <ul>
        <li>First guess rejected (probability <Tex>{"1-\\alpha"}</Tex>): 1 token, the target&apos;s correction.</li>
        <li>First accepted, second rejected (<Tex>{"\\alpha(1-\\alpha)"}</Tex>): 2 tokens.</li>
        <li>…and so on, until all <Tex>{"k"}</Tex> are accepted (<Tex>{"\\alpha^k"}</Tex>): <Tex>{"k+1"}</Tex> tokens, thanks to the bonus token.</li>
      </ul>
      <p>
        A shortcut for the average: the round always gets its 1 target token, plus guess 1 if it survives (<Tex>{"\\alpha"}</Tex>), plus guess 2 if both 1 and 2 survive
        (<Tex>{"\\alpha^2"}</Tex>), and so on. Adding these up is a geometric series:
      </p>
      <Tex block>{"\\mathbb{E}[\\text{tokens per round}] = 1 + \\alpha + \\alpha^2 + \\dots + \\alpha^k = \\frac{1 - \\alpha^{k+1}}{1 - \\alpha}"}</Tex>
      <p>
        <strong>Worked example.</strong> <Tex>{"\\alpha = 0.8,\\ k = 4"}</Tex>: 1 + 0.8 + 0.64 + 0.512 + 0.4096 = 3.36 tokens per round. The formula agrees:
        (1 − 0.8⁵) / 0.2 = (1 − 0.328) / 0.2 = 3.36. Not 5, because the chance that all four guesses survive is only 0.8⁴ ≈ 41%.
      </p>
      <Figure title="How far does a round get?" caption="Move α and k. The bars are the chance of each outcome; the dashed line is the average. Notice how much weight sits on the last bar (all accepted) when α is high, and how little when it is low.">
        <RoundLengths />
      </Figure>
      <p>Formulas are easier to trust when you watch them happen. Here are rounds played out with a coin that lands &ldquo;accept&rdquo; with probability <Tex>{"\\alpha"}</Tex>:</p>
      <Figure title="Luck varies, the average holds" caption="Each column is one round: green guesses survived, then one token from the target on top. Re-run a few times. With only 32 rounds the simulated average wobbles, but it stays around the formula's value.">
        <Simulator />
      </Figure>

      <h2>Diminishing returns</h2>
      <p>
        Why not draft 20 tokens? Look at the series again. The <Tex>{"i"}</Tex>-th guess only contributes <Tex>{"\\alpha^i"}</Tex>, because it only counts if all earlier guesses
        survived. At <Tex>{"\\alpha = 0.8"}</Tex> the 10th guess adds 0.8¹⁰ ≈ 0.11 tokens on average. Even infinitely many guesses can only reach
      </p>
      <Tex block>{"\\lim_{k\\to\\infty} \\mathbb{E}[\\text{tokens}] = \\frac{1}{1-\\alpha}"}</Tex>
      <p>which is 5 tokens per round at <Tex>{"\\alpha = 0.8"}</Tex> and 10 at <Tex>{"\\alpha = 0.9"}</Tex>.</p>
      <Figure title="More guesses stop helping" caption="Expected tokens per round as k grows, for four acceptance rates. Each curve flattens onto its ceiling 1/(1−α). Notice that raising α lifts the ceiling far more than raising k.">
        <Saturation />
      </Figure>
      <Analogy title="A chain of dominoes">
        <p>
          A round is a chain of dominoes where each one only falls if the previous one did. Each domino falls with probability <Tex>{"\\alpha"}</Tex>. Adding more dominoes to the end
          of a long chain rarely matters: the chain has almost always stopped before it gets there. Making every domino more reliable helps the whole chain.
        </p>
      </Analogy>

      <h2>What a round costs, and the speedup</h2>
      <p>
        Tokens are only half the story; time is the other half. Measure time in units of one target decode step. A draft step costs <Tex>{"c"}</Tex> of that (a draft 20×
        smaller costs roughly <Tex>{"c \\approx 0.05"}</Tex>, plus some overhead). A round runs <Tex>{"k"}</Tex> draft steps and one verification pass, which costs about one
        target step as long as decode is memory-bound (the flat part of the curve in <em>Draft and verify</em>). So a round costs <Tex>{"1 + kc"}</Tex>, and
      </p>
      <Tex block>{"\\text{speedup} \\;\\approx\\; \\frac{\\text{tokens per round}}{\\text{cost per round}} \\;=\\; \\frac{(1-\\alpha^{k+1})/(1-\\alpha)}{1 + k\\,c}"}</Tex>
      <p>
        <strong>Worked example.</strong> <Tex>{"\\alpha = 0.8,\\ k = 4,\\ c = 0.05"}</Tex>: 3.36 tokens for 1 + 4 × 0.05 = 1.2 steps, a speedup of 3.36 / 1.2 ≈ 2.8×.
        With a worse, costlier draft, <Tex>{"\\alpha = 0.6,\\ c = 0.2"}</Tex>, the same <Tex>{"k = 4"}</Tex> gives 2.31 / 1.8 ≈ 1.3×.
      </p>
      <Figure title="There is a best number of guesses" caption="Speedup versus k. Early guesses pay off; later ones are rarely reached (α^k shrinks) but each still costs c. Try α = 0.5 with a 30% draft cost: the curve sinks below 1× and speculation makes things slower.">
        <Explorer />
      </Figure>
      <Picture>
        <p>
          Picture a fraction. On top, tokens per round: a staircase that flattens toward <Tex>{"1/(1-\\alpha)"}</Tex>. Underneath, cost per round: a straight ramp that rises by
          <Tex>{"\\ c"}</Tex> for every extra guess. The best <Tex>{"k"}</Tex> is where the next step on the staircase is no longer taller than the next bit of ramp.
        </p>
      </Picture>
      <p>Which matters more, a more accurate draft or a cheaper one? Every cell below uses its own best <Tex>{"k"}</Tex>:</p>
      <Figure title="A good, cheap draft wins" caption="Predicted speedup across acceptance rates (columns) and draft costs (rows). Click cells along a row, then down a column. Notice that a cheap draft with α = 0.7 beats an expensive one with α = 0.9.">
        <Heat />
      </Figure>

      <h2>Checking against real results</h2>
      <p>
        The original paper (Leviathan, Kalman and Matias, ICML 2023) ran T5-XXL (11B) as the target on a TPU v4 (Google&apos;s own AI chip) at batch size 1, with three different
        drafts. It shows the trade-off directly:
      </p>
      <DataTable
        head={["Task (T5-XXL target)", "Draft", "Temperature", "Measured α", "Measured speedup"]}
        rows={[
          ["English→German", "T5-small (77M)", "0 (greedy)", "0.75", "3.4×"],
          ["English→German", "T5-base (250M)", "0 (greedy)", "0.80", "2.8×"],
          ["English→German", "T5-large (800M)", "0 (greedy)", "0.82", "1.7×"],
          ["English→German", "T5-small", "1 (sampling)", "0.62", "2.6×"],
          ["Summarization (CNN/DM)", "T5-small", "0 (greedy)", "0.65", "3.1×"],
          ["Summarization (CNN/DM)", "T5-small", "1 (sampling)", "0.53", "2.3×"],
        ]}
      />
      <p>
        Bigger drafts were more accurate (α 0.75 → 0.82) but slower overall (3.4× → 1.7×), because their cost <Tex>{"c"}</Tex> grew faster than their acceptance. And sampling
        at temperature 1 lowers α compared with greedy: a flatter target distribution is harder to overlap. DeepMind&apos;s concurrent work (Chen et al., 2023) reported 2–2.5×
        on the 70B Chinchilla model with a small draft model.
      </p>
      <p>
        A second check, from a modern model. DeepSeek-V3 was trained with an extra module that predicts one token further ahead, and can use it as a draft with
        <Tex>{"\\ k = 1"}</Tex>. Its technical report gives a second-token acceptance rate of 85–90% and 1.8× tokens per second. The formula with <Tex>{"k = 1"}</Tex> says
        <Tex>{"\\ 1 + \\alpha"}</Tex> = 1.85 to 1.9 tokens per round, divided by a small draft cost: right around 1.8×.
      </p>
      <Callout>
        Speedup ≈ (tokens per round) ÷ (cost per round). The top is limited by <Tex>{"1/(1-\\alpha)"}</Tex>, so acceptance rate sets the ceiling; draft cost <Tex>{"c"}</Tex> and the choice of
        <Tex>{"\\ k"}</Tex> decide how close you get to it. A cheap draft that is often right beats an accurate one that is slow.
      </Callout>

      <h2>When the formula breaks</h2>
      <p>The formula is a good first guess. Three things make reality messier.</p>
      <h3>Verification is not always one step</h3>
      <p>
        We assumed the verification pass costs one target step. That holds while the pass sits on the flat, memory-bound part of the curve. A server running 64 users
        with <Tex>{"k = 4"}</Tex> puts 64 × 5 = 320 tokens into each verification pass, past the ideal knee of about 295 for an 8B model on an H100, so each pass now takes longer than a plain step.
        The extra tokens are only free when nobody else is using the arithmetic.
      </p>
      <Figure title="Big batches take the gain away" caption="Drag the batch size up. Notice the speedup holds flat for small batches, then drops through break-even once the verification pass becomes compute-bound. Lower k helps at large batches.">
        <BatchCurve />
      </Figure>
      <p>
        This is why serving engines adapt: they draft fewer tokens, or switch speculation off, as the batch grows. EAGLE-3&apos;s authors, for example, report a 1.38× throughput
        gain in SGLang at batch size 64, well below their single-user speedups.
      </p>
      <h3>α is not a constant</h3>
      <p>
        Acceptance swings from token to token: a closing bracket is near-certain, the first word of a new paragraph is not. Rejections also tend to come in clusters (a hard
        passage is hard for several tokens). Engines therefore adapt <Tex>{"k"}</Tex> on the fly, drafting further when the draft is confident and stopping early when it is not.
      </p>
      <h3>The draft has overheads</h3>
      <p>
        A draft step for a 1B model is not exactly 1/8 of an 8B step: small kernels waste time on launches (<em>Launch overhead and CUDA graphs</em>), and the draft keeps its own
        KV cache in memory. In practice <Tex>{"c"}</Tex> for a separate small model is often 0.1 or more, which is a big motivation for the next chapter.
      </p>
      <Callout kind="warn" title="Simplifications">
        The formula assumes independent, equal acceptance at every position, a verification pass that costs exactly one target step, and no overheads. Use it to understand
        trade-offs and pick a starting <Tex>{"k"}</Tex>; measure the real speedup on your own traffic.
      </Callout>

      <Quiz
        q="α = 0.9. Roughly how many tokens per round can you get, at most, no matter how large k is?"
        choices={["0.9", "1.9", "10", "Unlimited, if k is large enough"]}
        answer={2}
        explain="The series 1 + α + α² + … converges to 1/(1−α) = 1/0.1 = 10. Each additional guess only counts if every earlier guess survived, so long chains are rarely completed."
      />
      <Quiz
        q="Draft A: α = 0.8, c = 0.05. Draft B: α = 0.9, c = 0.4. Both use k = 4. Which is faster?"
        choices={["A, about 2.8× vs 1.6×", "B, because it is right more often", "They are about equal", "Neither beats plain decoding"]}
        answer={0}
        explain="A: 3.36 tokens / 1.2 steps ≈ 2.8×. B: 4.10 tokens / 2.6 steps ≈ 1.6×. B's extra accuracy is eaten by its draft cost, just like T5-large in the original paper."
      />

      <Recap items={[
        <>The acceptance rate is the overlap of the two distributions: <Tex>{"\\alpha = \\sum_x \\min(p(x), q(x))"}</Tex>.</>,
        <>A round yields <Tex>{"(1-\\alpha^{k+1})/(1-\\alpha)"}</Tex> tokens on average: 3.36 at α = 0.8, k = 4, never more than <Tex>{"1/(1-\\alpha)"}</Tex>.</>,
        <>A round costs <Tex>{"1 + kc"}</Tex> target steps, so speedup ≈ tokens per round ÷ (1 + kc). There is a best k, usually a handful.</>,
        <>A cheap draft often beats an accurate but expensive one (T5-small 3.4× vs T5-large 1.7× in the original paper).</>,
        <>The prediction assumes verification is free, which fails at large batches: speculation is a small-batch, latency tool.</>,
      ]} />
      <p>Next: <em>Medusa, EAGLE and self-speculation</em>, ways to make the draft almost free by drafting from the target model itself.</p>
    </>
  );
}
