"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Slider, Svg, Box, Arrow, Label, Tex, palette, fmt } from "@/components/kit";

const E = 8;
const scores = [0.4, 2.1, -0.3, 1.5, 0.1, -1.2, 0.8, 0.2];
const topIdx = [1, 3];
const sm = (() => { const e = topIdx.map((i) => Math.exp(scores[i])); const z = e.reduce((a, b) => a + b, 0); return e.map((v) => v / z); })();

function RoutingDemo() {
  const steps = [
    { title: "One token arrives at the MoE layer", text: "After attention, the token's vector reaches the feed-forward (MLP) part of the layer. In a dense model it would go through one big MLP. Here there are 8 smaller MLPs, the experts." },
    { title: "The router scores every expert", text: "A tiny linear layer maps the token vector to 8 scores, one per expert. It is learned jointly with the rest of the model." },
    { title: "Keep the top-2", text: "Only the two highest-scoring experts will run. The other six do no work for this token, which is the entire point." },
    { title: "Weight and combine", text: "Softmax over just the chosen scores gives the mixing weights. The output is the weighted sum of the two experts' outputs, then it continues as in a dense layer." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={280} label="A token is routed to the top-2 of 8 experts and their outputs are combined">
        <Box x={10} y={110} w={80} h={44} label="token" sub="vector x" tone="blue" fill />
        <Arrow x1={90} y1={132} x2={140} y2={132} />
        <Box x={140} y={105} w={90} h={54} label="Router" sub="linear + scores" tone="clay" fill active={s >= 1} />
        {Array.from({ length: E }).map((_, i) => {
          const chosen = topIdx.includes(i);
          const on = s < 2 ? true : chosen;
          const y = 8 + i * 33;
          return (
            <g key={i}>
              <Arrow x1={230} y1={132} x2={300} y2={y + 14} active={s >= 1 && on} tone={chosen && s >= 2 ? "clay" : "muted"} />
              <Box x={300} y={y} w={110} h={28} label={`Expert ${i + 1}`} tone={chosen && s >= 2 ? "clay" : "line"} fill={chosen && s >= 2} active={s >= 1 ? on : true} size={12} />
              {s >= 1 && <motion.text x={425} y={y + 19} fontSize={12} fill={chosen && s >= 2 ? palette.clay : palette.muted} fontWeight={chosen && s >= 2 ? 700 : 400} initial={{ opacity: 0 }} animate={{ opacity: s >= 1 ? 1 : 0 }}>
                {scores[i] > 0 ? "+" : ""}{scores[i].toFixed(1)}
              </motion.text>}
              {s >= 3 && chosen && <Label x={485} y={y + 19} anchor="start" size={12} tone="clay" bold>× {sm[topIdx.indexOf(i)].toFixed(2)}</Label>}
              {s >= 3 && chosen && <Arrow x1={410} y1={y + 14} x2={560} y2={132} tone="clay" />}
            </g>
          );
        })}
        {s >= 3 && <Box x={560} y={105} w={75} h={54} label="Σ" sub="output" tone="sage" fill />}
      </Svg>
    )} />
  );
}

function Capacity() {
  const [experts, setExperts] = useState(8);
  const [k, setK] = useState(2);
  // Mixtral-8x7B-like split: ~1.6B shared (attention + embeddings), ~0.70B of MLP weights per expert (summed over layers)
  const shared = 1.63e9, perExpert = 0.704e9;
  const kk = Math.min(k, experts);
  const total = shared + experts * perExpert;
  const active = shared + kk * perExpert;
  const W = 600;
  return (
    <div>
      <Svg w={640} h={110} label="Total parameters versus parameters used per token">
        <rect x={20} y={15} width={W} height={32} rx={6} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={20} y={15} height={32} rx={6} fill={palette.blue} fillOpacity={0.45} animate={{ width: (total / 150e9) * W }} />
        <Label x={28} y={36} anchor="start" size={12} tone="ink" bold>stored: {fmt(total, "")} params</Label>
        <rect x={20} y={60} width={W} height={32} rx={6} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={20} y={60} height={32} rx={6} fill={palette.clay} fillOpacity={0.5} animate={{ width: (active / 150e9) * W }} />
        <Label x={28} y={81} anchor="start" size={12} tone="ink" bold>used per token: {fmt(active, "")} params</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Experts per layer" value={experts} min={2} max={64} onChange={(v) => { setExperts(v); setK((x) => Math.min(x, v)); }} />
        <Slider label="Active per token (k)" value={kk} min={1} max={Math.min(8, experts)} onChange={setK} />
      </div>
      <p className="mt-3 text-center text-sm text-soft">Active fraction: <span className="font-mono">{((active / total) * 100).toFixed(0)}%</span>. At 8 experts, k=2 this mirrors Mixtral 8x7B (≈47B stored, ≈13B active).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A transformer layer has two big parts: attention and a feed-forward MLP, and the MLP holds most of the parameters. A
        <strong> mixture of experts</strong> (MoE) replaces that one MLP with many parallel MLPs called <strong>experts</strong> and, for each token, runs only a few of
        them. The model gets far more capacity (parameters) without a matching rise in per-token compute.
      </p>

      <h2>The routing step</h2>
      <p>
        A small <strong>router</strong> (also called a gate) decides which experts see each token. With router weights <Tex>{"W_r"}</Tex> and token vector <Tex>{"x"}</Tex>:
      </p>
      <Tex block>{"y = \\sum_{i \\in \\text{TopK}(W_r x)} g_i \\, \\text{Expert}_i(x), \\qquad g = \\text{softmax over the selected scores}"}</Tex>
      <Figure caption="One token through one MoE layer, top-2 of 8. The router is applied independently to every token and every MoE layer.">
        <RoutingDemo />
      </Figure>
      <p>
        Experts are not hand-assigned topics. They specialize, loosely, through training, and different tokens in the same sentence
        usually go to different experts. Many modern models also add a <strong>shared expert</strong> that every token always uses, plus finer-grained, more numerous routed experts (for example, 256 routed experts with 8 active per token).
      </p>

      <h2>Capacity versus compute</h2>
      <p>
        Attention and embeddings are shared by all tokens; only the MLPs multiply. Per token, you pay for the shared part plus <Tex>{"k"}</Tex> experts but
        store all <Tex>{"E"}</Tex> of them.
      </p>
      <Figure caption="Drag the expert count: stored parameters grow, parameters used per token barely move. Split estimated from Mixtral 8x7B's published totals.">
        <Capacity />
      </Figure>

      <Callout>
        An MoE decouples <em>parameters stored</em> from <em>FLOPs per token</em>. Quality tracks total capacity reasonably well while compute tracks only the active experts.
      </Callout>

      <h2>Making it train well</h2>
      <p>
        Left alone, routers collapse: a few experts get most tokens, grow stronger, and get even more tokens, wasting the rest. Training therefore adds a <strong>load-balancing</strong> signal (an auxiliary loss, or in some
        recent models a bias adjustment that nudges the routing) so that tokens spread roughly evenly across experts. Even so, load is never perfectly uniform at inference, which matters for serving.
      </p>

      <Callout kind="warn">
        &ldquo;8x7B&rdquo; does not mean 56B: attention and embeddings are shared, so Mixtral 8x7B has about 47B parameters, and activates about 13B per token.
      </Callout>

      <p>Next: what these properties, a lot of memory but little math per token, do to serving.</p>
    </>
  );
}
