"use client";
import { Callout, Figure, Tabs, Svg, Box, Arrow, Label, DataTable, Tex, palette } from "@/components/kit";

function MedusaDiagram() {
  return (
    <Svg w={640} h={250} label="Medusa: extra heads on the last hidden state each predict a token further ahead">
      <Box x={20} y={95} w={110} h={50} label="Target model" sub="frozen backbone" tone="plum" fill />
      <Arrow x1={130} y1={120} x2={190} y2={120} />
      <Label x={160} y={108} size={11}>hidden</Label>
      <Box x={190} y={95} w={90} h={50} label="LM head" sub="next token t+1" tone="sage" fill />
      <Box x={190} y={15} w={90} h={44} label="Head 1" sub="token t+2" tone="clay" fill />
      <Box x={190} y={175} w={90} h={44} label="Head 2" sub="token t+3" tone="clay" fill />
      <Arrow x1={160} y1={120} x2={190} y2={37} />
      <Arrow x1={160} y1={120} x2={190} y2={197} />
      <Arrow x1={280} y1={37} x2={340} y2={60} /><Arrow x1={280} y1={120} x2={340} y2={110} /><Arrow x1={280} y1={197} x2={340} y2={160} />
      <Box x={340} y={50} w={150} h={120} label="Candidate tree" sub="top few per head" tone="blue" fill />
      <Arrow x1={490} y1={110} x2={540} y2={110} />
      <Box x={540} y={80} w={90} h={60} label="Verify" sub="one pass, tree mask" tone="plum" />
      <Label x={20} y={235} anchor="start" size={12}>Heads are small MLPs trained on top of a frozen (or fine-tuned) model; no second model to host.</Label>
    </Svg>
  );
}

function EagleDiagram() {
  return (
    <Svg w={640} h={240} label="EAGLE: a small autoregressive layer predicts the next hidden feature, reusing the target LM head">
      <Box x={20} y={80} w={120} h={60} label="Target model" sub="features f_t" tone="plum" fill />
      <Arrow x1={140} y1={110} x2={200} y2={110} />
      <Box x={200} y={70} w={130} h={80} label="Draft layer" sub="1 transformer layer" tone="clay" fill />
      <Label x={265} y={175} size={11}>input: features f_t + embedding of token t+1</Label>
      <Arrow x1={330} y1={110} x2={390} y2={110} />
      <Box x={390} y={80} w={90} h={60} label="f̂_{t+1}" sub="predicted feature" tone="blue" fill />
      <Arrow x1={480} y1={110} x2={530} y2={110} />
      <Box x={530} y={80} w={95} h={60} label="LM head" sub="shared with target" tone="sage" fill />
      <path d="M 435 80 C 435 20, 265 20, 265 70" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <Label x={350} y={20} size={11}>feed back to draft the next step</Label>
      <Label x={20} y={220} anchor="start" size={12}>Drafting in feature space is easier than in token space; feeding the sampled token removes ambiguity.</Label>
    </Svg>
  );
}

function SelfDiagram() {
  return (
    <Svg w={640} h={220} label="Self-speculation: draft from early layers or from the prompt itself">
      <Label x={160} y={18} size={13} tone="ink" bold>Early exit (layer skipping)</Label>
      {[0, 1, 2, 3, 4, 5].map((i) => <Box key={i} x={20 + i * 50} y={40} w={44} h={30} label={`L${i + 1}`} tone={i < 3 ? "clay" : "plum"} fill />)}
      <Label x={95} y={92} size={11} tone="clay">draft: stop here → LM head</Label>
      <Label x={245} y={92} size={11} tone="plum">verify: run all layers</Label>
      <Label x={480} y={18} size={13} tone="ink" bold>Prompt lookup (n-gram)</Label>
      <Box x={360} y={40} w={260} h={30} label="… the quick brown fox jumps over …" tone="line" />
      <Box x={400} y={110} w={190} h={30} label="… the quick brown ?" tone="blue" fill />
      <Arrow x1={470} y1={110} x2={470} y2={72} tone="blue" />
      <Label x={490} y={165} size={11}>match last n tokens earlier in context, propose what followed</Label>
      <Label x={20} y={205} anchor="start" size={12}>Neither needs a separate trained draft network.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A separate draft model works but has costs: you must find or train one with a compatible tokenizer, host it next to the target, and keep its
        KV cache. Newer methods draft using the target model's own internals, which lowers cost and tends to raise acceptance.
      </p>

      <Figure caption="Three ways to draft without a standalone small LLM.">
        <Tabs tabs={[
          { label: "Medusa", content: <MedusaDiagram /> },
          { label: "EAGLE", content: <EagleDiagram /> },
          { label: "Self-speculation", content: <SelfDiagram /> },
        ]} />
      </Figure>

      <h2>Medusa: extra decoding heads</h2>
      <p>
        Keep the target model and attach a few small <strong>heads</strong> (each a small MLP plus an output projection) to its final hidden state. The original
        head predicts token <Tex>{"t+1"}</Tex>; head <Tex>{"i"}</Tex> predicts token <Tex>{"t+1+i"}</Tex>, guessing several steps ahead in parallel. Because the heads
        predict independently, taking the top few choices from each head yields many candidate continuations. These are arranged as a <strong>tree</strong> and
        verified in one pass using a <em>tree attention mask</em>, in which each node attends only to its ancestors. Heads are cheap to train, but
        guesses far ahead are weaker because the heads do not see the tokens in between.
      </p>

      <h2>EAGLE: draft in feature space</h2>
      <p>
        EAGLE trains a lightweight draft network, about one transformer layer, that works on the target's <strong>hidden features</strong> instead of tokens. It predicts the next
        feature vector, then reuses the target's own LM head to get token probabilities. It also takes the already-sampled token as input, which resolves the
        uncertainty a feature alone leaves about what was actually chosen. The draft is autoregressive, so later guesses see earlier ones, and it too produces a tree.
        EAGLE-style drafters typically reach higher acceptance than Medusa heads, at slightly more draft cost.
      </p>

      <h2>Self-speculation</h2>
      <ul>
        <li><strong>Layer skipping / early exit</strong> (e.g. LayerSkip-style training): run only the first layers as the draft, then the full model to verify. One set of weights; the draft's KV entries for early layers can be reused.</li>
        <li><strong>Prompt lookup / n-gram drafting</strong>: when the output copies the input (summaries, code edits, retrieval), find the last few tokens earlier in the context and propose what followed them. No training at all, strong on those tasks, useless on novel text.</li>
      </ul>

      <DataTable
        head={["Method", "Extra training", "Draft quality", "Extra memory"]}
        rows={[
          ["Separate small model", "Pick or distill one", "Good if well matched", "Second model + its cache"],
          ["Medusa heads", "Train heads only", "Moderate", "Small"],
          ["EAGLE", "Train one layer", "Higher", "Small"],
          ["N-gram lookup", "None", "Great when copying, poor otherwise", "None"],
        ]}
      />

      <Callout kind="warn">
        Tree verification checks many candidate tokens per round, which is extra compute and extra attention work. It pays off while the GPU has spare compute (low batch);
        serving engines tune tree size to the load.
      </Callout>
      <Callout>
        All of these keep the same two-part recipe: a cheap proposer, and one parallel verification by the real model. They differ in how cheaply and accurately they propose.
      </Callout>
    </>
  );
}
