"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, palette } from "@/components/kit";

const expTokens = (a: number, k: number) => (a >= 0.9999 ? k + 1 : (1 - a ** (k + 1)) / (1 - a));
const speedup = (a: number, k: number, c: number) => expTokens(a, k) / (1 + k * c);

function Explorer() {
  const [alpha, setAlpha] = useState(0.8);
  const [k, setK] = useState(4);
  const [c, setC] = useState(0.05);

  const W = 640, H = 270, L = 50, R = 20, T = 20, B = 44, K = 12;
  const pts = Array.from({ length: K }, (_, i) => ({ k: i + 1, s: speedup(alpha, i + 1, c) }));
  const maxS = Math.max(3, ...pts.map((p) => p.s)) * 1.1;
  const X = (v: number) => L + ((v - 1) / (K - 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - v / maxS) * (H - T - B);
  const path = pts.map((p, i) => `${i ? "L" : "M"} ${X(p.k)} ${Y(p.s)}`).join(" ");
  const best = pts.reduce((a, b) => (b.s > a.s ? b : a));
  const cur = speedup(alpha, k, c);

  return (
    <div>
      <Svg w={W} h={H} label="Speedup versus number of drafted tokens, for the chosen acceptance rate and draft cost">
        {[0, 1, 2, 3, 4, 5].filter((v) => v < maxS).map((v) => (
          <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}×</Label></g>
        ))}
        <line x1={L} x2={W - R} y1={Y(1)} y2={Y(1)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={W - R} y={Y(1) - 5} anchor="end" size={11} tone="ochre">no speculation = 1×</Label>
        {pts.map((p) => <Label key={p.k} x={X(p.k)} y={H - B + 18} size={11}>{p.k}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Drafted tokens per round (k)</Label>
        <motion.path d={path} fill="none" stroke={palette.ink} strokeWidth={2.5} animate={{ d: path }} />
        <motion.circle animate={{ cx: X(k), cy: Y(cur) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <Label x={X(best.k)} y={Y(best.s) - 12} size={11} tone="sage" bold>best k={best.k}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Acceptance rate α" value={alpha} min={0.3} max={0.98} step={0.01} onChange={setAlpha} format={(v) => v.toFixed(2)} />
        <Slider label="Drafted tokens k" value={k} min={1} max={K} onChange={setK} />
        <Slider label="Draft cost c" value={c} min={0.01} max={0.5} step={0.01} onChange={setC} format={(v) => `${(v * 100).toFixed(0)}% of target`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Tokens per round", expTokens(alpha, k).toFixed(2)], ["Cost per round", `${(1 + k * c).toFixed(2)} target steps`], ["Speedup", `${cur.toFixed(2)}×`]].map(([n, v]) => (
          <div key={n} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{n}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Speculative decoding is only as good as the draft model's guesses. This chapter derives how many tokens a round yields on
        average, what a round costs, and how those combine into a speedup you can predict.
      </p>

      <h2>Expected tokens per round</h2>
      <p>
        Let <Tex>{"\\alpha"}</Tex> be the probability that the target accepts any one drafted token (assume it is the same for each position, and
        independent). A round drafts <Tex>{"k"}</Tex> tokens. Token 1 is kept with probability <Tex>{"\\alpha"}</Tex>, token 2 only if token 1 was kept, and so on,
        so the run of accepted tokens is geometric, truncated at <Tex>{"k"}</Tex>. On top of the accepted run the round always adds exactly one
        token (the correction on a reject, the bonus if all pass). The expected total is
      </p>
      <Tex block>{"\\mathbb{E}[\\text{tokens}] = 1 + \\alpha + \\alpha^2 + \\dots + \\alpha^k = \\frac{1 - \\alpha^{k+1}}{1 - \\alpha}"}</Tex>
      <p>
        At <Tex>{"\\alpha = 0.8,\\ k=4"}</Tex> that is <Tex>{"(1-0.8^5)/0.2 \\approx 3.36"}</Tex> tokens per round. The tokens-per-round curve saturates at <Tex>{"1/(1-\\alpha)"}</Tex>:
        no number of drafts can beat it.
      </p>

      <h2>Cost of a round</h2>
      <p>
        Let one target decode step cost 1. A draft step costs <Tex>{"c"}</Tex> (for a draft 20× smaller, <Tex>{"c \\approx 0.05"}</Tex>, plus overhead). A round runs <Tex>{"k"}</Tex> draft steps
        and one verification, which we approximate as one target step while memory-bound:
      </p>
      <Tex block>{"\\text{speedup} \\approx \\frac{(1-\\alpha^{k+1})/(1-\\alpha)}{1 + k\\,c}"}</Tex>

      <Figure caption="Speedup versus k. Early drafts pay off; later ones are rarely reached (α^k shrinks) but always cost c each. Try α=0.5 and a costly draft: the curve falls below 1×.">
        <Explorer />
      </Figure>

      <h2>What this says</h2>
      <ul>
        <li><strong>Acceptance rate dominates.</strong> It depends on how well the draft matches the target (same family and tokenizer, ideally distilled from it) and on the text: code and boilerplate are easy, creative prose is harder. Typical reported <Tex>{"\\alpha"}</Tex> ranges from about 0.6 to 0.9.</li>
        <li><strong>There is an optimal k.</strong> Too small leaves speedup unused; too large pays draft cost for tokens that are seldom accepted.</li>
        <li><strong>Draft cost matters.</strong> A draft that is accurate but 30% of the target's cost barely helps.</li>
      </ul>

      <Callout kind="warn">
        The formula assumes verification costs one target step. With large batches or large <Tex>{"k"}</Tex>, verifying <Tex>{"k+1"}</Tex> tokens per request pushes the pass toward compute-bound and
        the real speedup falls short. Real acceptance also varies from token to token rather than being a constant <Tex>{"\\alpha"}</Tex>.
      </Callout>

      <Callout>
        Speedup <Tex>{"\\approx"}</Tex> (tokens per round) / (cost per round). Raise acceptance with a better-matched draft, and cut the draft's cost, which is
        what the next chapter's methods do by drafting from the target model itself.
      </Callout>
    </>
  );
}
