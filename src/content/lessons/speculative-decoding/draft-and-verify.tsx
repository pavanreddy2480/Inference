"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Tex, palette, type Tone } from "@/components/kit";

const ctx = ["The", "capital", "of", "France", "is"];
const drafts = ["Paris", ",", "a", "city", "of"];
const target = ["Paris", ",", "the", "city", "of"]; // target's own choice at each position
const ACC = 2; // first two drafts accepted

function Demo() {
  const steps = [
    { title: "Current text", text: "The target model (large, accurate, slow) has generated this much. Normal decoding would now run it once per new token." },
    { title: "Draft: a cheap model guesses 5 tokens", text: "A small draft model runs 5 quick sequential steps, proposing a continuation. It is often right on easy tokens." },
    { title: "Verify: one target pass scores every guess", text: "The target model processes all 5 guesses in a single forward pass, giving its own distribution at each position (and one more after the last). This costs about one decode step, because decode is memory-bound." },
    { title: "Accept the longest agreeing prefix", text: "“Paris” and “,” match what the target would produce. At position 3 the target prefers “the” over “a”, so the draft is rejected there." },
    { title: "Keep the target's correction", text: "The target's token at the first mismatch (“the”) is used instead. Result: 3 new tokens from one target pass. The remaining guesses are discarded and the loop repeats." },
  ];
  const tok = (x: number, y: number, t: string, tone: Tone, dim = false) => (
    <motion.g key={x + t + y} animate={{ opacity: dim ? 0.25 : 1 }}>
      <rect x={x} y={y} width={84} height={34} rx={8} fill={palette[tone]} fillOpacity={0.2} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + 42} y={y + 22} size={13} tone="ink" bold>{t}</Label>
    </motion.g>
  );
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={230} label="Speculative decoding: draft proposes tokens, target verifies in one pass">
        <Label x={10} y={42} anchor="start" size={12} tone="ink" bold>Text</Label>
        {ctx.map((t, i) => tok(70 + i * 90, 20, t, "line"))}
        <Label x={10} y={102} anchor="start" size={12} tone="blue" bold>Draft</Label>
        {drafts.map((t, i) => s >= 1 && tok(70 + i * 90 + 0, 85, t, s >= 3 ? (i < ACC ? "sage" : i === ACC ? "clay" : "line") : "blue", s >= 3 && i > ACC))}
        <Label x={10} y={172} anchor="start" size={12} tone="plum" bold>Target</Label>
        {s >= 2 && target.map((t, i) => tok(70 + i * 90, 150, t, s >= 3 ? (i < ACC ? "sage" : i === ACC ? "clay" : "line") : "plum", s >= 3 && i > ACC))}
        {s >= 2 && drafts.map((_, i) => <line key={i} x1={112 + i * 90} x2={112 + i * 90} y1={119} y2={150} stroke={palette.muted} strokeDasharray="3 3" />)}
        {s >= 4 && <Label x={70} y={215} anchor="start" size={12} tone="sage" bold>Accepted: Paris , + corrected “the” = 3 tokens from one target pass</Label>}
      </Svg>
    )} />
  );
}

function Rate() {
  return (
    <Svg w={640} h={150} label="Cost comparison: normal decoding uses three target passes for three tokens; speculative uses one target pass plus cheap drafts">
      <Label x={10} y={28} anchor="start" size={12} tone="ink" bold>Normal</Label>
      {[0, 1, 2].map((i) => <g key={i}><rect x={90 + i * 150} y={10} width={140} height={28} rx={6} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} /><Label x={160 + i * 150} y={29} size={12} tone="ink">target pass</Label></g>)}
      <Label x={10} y={98} anchor="start" size={12} tone="ink" bold>Speculative</Label>
      {[0, 1, 2, 3, 4].map((i) => <rect key={i} x={90 + i * 28} y={80} width={24} height={28} rx={5} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} />)}
      <rect x={240} y={80} width={140} height={28} rx={6} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
      <Label x={310} y={99} size={12} tone="ink">one target pass</Label>
      <Label x={115} y={128} size={11} tone="blue">5 cheap drafts</Label>
      <Label x={390} y={99} anchor="start" size={12} tone="sage" bold>→ 3 tokens done, ~1.5× sooner</Label>
      <line x1={90 + 3 * 150} x2={90 + 3 * 150} y1={4} y2={120} stroke={palette.sage} strokeDasharray="4 4" />
      <Label x={90 + 3 * 150 + 6} y={60} anchor="start" size={11} tone="sage">3 tokens</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Decoding is sequential: token <Tex>{"t+1"}</Tex> cannot start until token <Tex>{"t"}</Tex> exists. But as the last lesson showed, each step
        is memory-bound and the GPU's compute sits idle. <strong>Speculative decoding</strong> spends that idle compute to emit
        several tokens per target-model pass.
      </p>

      <h2>Guess cheaply, check in parallel</h2>
      <p>
        Checking a guess is much cheaper than generating from scratch. If someone hands you five candidate tokens, the target model
        can compute its next-token distribution at <em>all five positions at once</em>, exactly like prefill, because every input is already known. A
        pass over 6 tokens reads the same weights as a pass over 1, so it takes nearly the same time while memory-bound.
      </p>
      <Figure caption="Step through one round. Green = accepted, orange = first mismatch (replaced by the target's token), faded = discarded.">
        <Demo />
      </Figure>
      <Figure caption="The target model is the expensive part; drafting is cheap, and a successful round amortizes one expensive pass over several tokens.">
        <Rate />
      </Figure>

      <h2>Why the output is still exact</h2>
      <p>
        Naively accepting only exact matches would be correct for greedy decoding. For sampling, the standard scheme is
        <strong> rejection sampling</strong>. Let <Tex>{"q(x)"}</Tex> be the draft's probability for its proposed token and <Tex>{"p(x)"}</Tex> the target's.
      </p>
      <ul>
        <li>Accept the draft token with probability <Tex>{"\\min\\left(1, \\tfrac{p(x)}{q(x)}\\right)"}</Tex>.</li>
        <li>On rejection, sample a replacement from the residual distribution <Tex>{"\\propto \\max(0,\\ p(x) - q(x))"}</Tex> and stop the round.</li>
        <li>If all guesses are accepted, sample one bonus token from the target's distribution after the last guess.</li>
      </ul>
      <p>
        This procedure provably yields samples from exactly the target distribution <Tex>{"p"}</Tex>. A poor draft model costs speed, never quality.
        Every round produces at least one token (the correction or the bonus), so it is never slower in tokens per target pass.
      </p>

      <Callout>
        Speculative decoding converts spare compute into fewer sequential target steps, with output identical in distribution to normal
        decoding. How much you gain depends on how often the draft is right, which the next chapter quantifies.
      </Callout>
      <Callout kind="warn">
        It helps latency of a single stream when the GPU is underused. At large batch sizes the GPU is already busy and the extra verification FLOPs can
        slow things down.
      </Callout>
    </>
  );
}
