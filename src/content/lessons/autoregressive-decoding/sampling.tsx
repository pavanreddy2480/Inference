"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Box, Arrow, Tex, Tabs, palette } from "@/components/kit";

const words = ["the", "a", "dog", "cat", "bird", "ran", "sky", "of"];
const logits = [3.2, 2.6, 2.4, 2.0, 1.1, 0.6, -0.2, -1.0];

function Distribution() {
  const [temp, setTemp] = useState(1);
  const [topK, setTopK] = useState(8);
  const [topP, setTopP] = useState(1);

  const scaled = logits.map((l) => l / temp);
  const m = Math.max(...scaled);
  const ex = scaled.map((s) => Math.exp(s - m));
  const Z = ex.reduce((a, b) => a + b, 0);
  const p = ex.map((e) => e / Z); // already sorted descending since logits are
  let cum = 0;
  const keep = p.map((v, i) => {
    const inP = cum < topP || i === 0; // nucleus: smallest prefix with mass >= topP
    cum += v;
    return i < topK && inP;
  });
  const kept = p.reduce((a, v, i) => a + (keep[i] ? v : 0), 0);
  const q = p.map((v, i) => (keep[i] ? v / kept : 0));

  const W = 640, H = 230, bw = 56, base = 180, scale = 150;
  return (
    <div>
      <Svg w={W} h={H} label="Next-token probabilities after temperature, top-k and top-p filtering">
        {q.map((v, i) => {
          const x = 40 + i * 74;
          return (
            <g key={i}>
              <rect x={x} y={base - p[i] * scale} width={bw} height={p[i] * scale} rx={4} fill="none" stroke={palette.line} strokeDasharray="3 3" />
              <motion.rect x={x} width={bw} rx={4} fill={keep[i] ? palette.clay : palette.line} fillOpacity={keep[i] ? 0.6 : 0.15}
                animate={{ y: base - v * scale, height: Math.max(v * scale, 0) }} transition={{ duration: 0.25 }} />
              <Label x={x + bw / 2} y={base + 18} size={12} tone="ink">{words[i]}</Label>
              <Label x={x + bw / 2} y={base - Math.max(v, p[i]) * scale - 6} size={11}>{keep[i] ? `${(v * 100).toFixed(0)}%` : "×"}</Label>
            </g>
          );
        })}
        <line x1={30} x2={W - 20} y1={base} y2={base} stroke={palette.line} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Temperature" value={temp} min={0.1} max={2} step={0.05} onChange={setTemp} format={(v) => v.toFixed(2)} />
        <Slider label="Top-k" value={topK} min={1} max={8} onChange={setTopK} />
        <Slider label="Top-p" value={topP} min={0.3} max={1} step={0.05} onChange={setTopP} format={(v) => v.toFixed(2)} />
      </div>
      <p className="mt-3 text-center text-xs text-muted">Dashed outline = distribution after temperature only. Filled = what remains after top-k/top-p and renormalizing. Toy 8-word vocabulary.</p>
    </div>
  );
}

function Beam() {
  // beam width 2, two steps
  const n = (x: number, y: number, t: string, s: string, tone: "clay" | "sage" | "line", a = true) => <Box key={t + x + y} x={x} y={y} w={90} h={44} label={t} sub={s} tone={tone} fill={tone !== "line"} active={a} />;
  return (
    <Svg w={640} h={230} label="Beam search with width 2 keeps the two best partial sequences at each step">
      <Box x={20} y={93} w={70} h={44} label="<start>" tone="line" />
      <Arrow x1={90} y1={115} x2={150} y2={60} /><Arrow x1={90} y1={115} x2={150} y2={115} /><Arrow x1={90} y1={115} x2={150} y2={170} active={false} dashed />
      {n(150, 38, "the", "logp −0.9", "clay")}
      {n(150, 93, "a", "−1.1", "sage")}
      {n(150, 148, "my", "−2.3 (pruned)", "line", false)}
      <Arrow x1={240} y1={60} x2={320} y2={25} /><Arrow x1={240} y1={60} x2={320} y2={85} />
      <Arrow x1={240} y1={115} x2={320} y2={145} /><Arrow x1={240} y1={115} x2={320} y2={200} active={false} dashed />
      {n(320, 3, "the dog", "−2.4 (pruned)", "line", false)}
      {n(320, 63, "the cat", "−1.9", "clay")}
      {n(320, 123, "a dog", "−1.6", "sage")}
      {n(320, 178, "a bird", "−2.8 (pruned)", "line", false)}
      <Label x={535} y={95} size={12} anchor="start" tone="ink" bold>Keep top 2 by total</Label>
      <Label x={535} y={113} size={12} anchor="start">log-probability:</Label>
      <Label x={535} y={133} size={12} anchor="start" tone="sage">“a dog” and “the cat”</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Each decode pass ends with <strong>logits</strong>: one raw score per vocabulary entry (often 32k–200k of them). Turning
        scores into the single token that gets appended is the sampling step. It costs almost nothing in compute but shapes
        output quality, diversity and, with more exotic methods, latency.
      </p>

      <h2>From logits to probabilities</h2>
      <p>
        A softmax with a <strong>temperature</strong> <Tex>{"T"}</Tex> gives probabilities:
      </p>
      <Tex block>{"p_i = \\frac{e^{z_i / T}}{\\sum_j e^{z_j / T}}"}</Tex>
      <p>
        <Tex>{"T<1"}</Tex> sharpens the distribution toward the top token; <Tex>{"T>1"}</Tex> flattens it; <Tex>{"T\\to 0"}</Tex> is <strong>greedy</strong> decoding
        (always the argmax). Greedy is deterministic and good for extraction or code, but can get repetitive.
      </p>

      <h2>Truncating the tail</h2>
      <p>
        Pure sampling can pick a very unlikely token, and with 100k candidates the tail adds up. Two filters cut it off before sampling:
      </p>
      <ul>
        <li><strong>Top-k</strong>: keep only the <Tex>{"k"}</Tex> highest-probability tokens.</li>
        <li><strong>Top-p (nucleus)</strong>: keep the smallest set of top tokens whose probabilities sum to at least <Tex>{"p"}</Tex>. The set size adapts: small when the model is confident, large when it is unsure.</li>
      </ul>
      <p>The survivors are renormalized and one token is drawn at random.</p>
      <Figure caption="Try temperature 0.3 (spiky), then top-p 0.7 (tail disappears), then top-k 2.">
        <Distribution />
      </Figure>

      <h2>Beam search</h2>
      <p>
        Instead of committing to one token, <strong>beam search</strong> keeps the <Tex>{"B"}</Tex> best partial sequences by total
        log-probability, extends each, and prunes back to <Tex>{"B"}</Tex>. It can find higher-probability whole sequences than greedy
        (a locally worse first word may lead to a better sentence), and suits translation and similar tasks. For open-ended chat it
        tends toward bland text, so it is rarer there.
      </p>
      <Figure caption="Width 2. Greedy would have followed “the” only; beam search finds “a dog” scores better overall.">
        <Beam />
      </Figure>

      <Callout kind="warn" title="Serving cost">
        Beam search multiplies the work by <Tex>{"B"}</Tex> sequences per request, each with its own (partly shared) KV cache.
        Temperature, top-k and top-p only add a sort or cumulative sum over the vocabulary, negligible next to the model, though
        on a big batch the sort is not entirely free.
      </Callout>

      <Callout>
        Sampling happens outside the model: the network just emits logits. That is what lets later techniques such as speculative
        decoding verify many guessed tokens against the very same distribution.
      </Callout>

      <p>Next, why that one forward pass per token is limited by memory rather than math.</p>
    </>
  );
}
