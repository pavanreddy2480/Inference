"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Box, Arrow, Label, Tex } from "@/components/kit";

const stages = [
  { k: "Client", sub: "HTTP / gRPC", tone: "blue" as const },
  { k: "Queue", sub: "admission", tone: "ochre" as const },
  { k: "Tokenize", sub: "text → ids", tone: "plum" as const },
  { k: "Prefill", sub: "whole prompt", tone: "clay" as const },
  { k: "Decode", sub: "token by token", tone: "clay" as const },
  { k: "Detokenize", sub: "ids → text", tone: "plum" as const },
  { k: "Stream", sub: "back to client", tone: "blue" as const },
];

function Pipeline() {
  const steps = [
    { title: "Request arrives", text: "The client sends a prompt and sampling options (max tokens, temperature). A gateway authenticates it and routes it to a model replica." },
    { title: "Wait in the queue", text: "If the GPU is busy, the request waits. A scheduler decides when it joins a running batch. Queue time counts toward the user's wait." },
    { title: "Tokenize", text: "Text is split into integer token ids (roughly 3–4 characters each in English). This is cheap CPU work." },
    { title: "Prefill", text: "All prompt tokens go through the network at once. This is large matrix–matrix work that keeps the GPU busy, and it produces the first output token. Its duration sets time-to-first-token (TTFT)." },
    { title: "Decode loop", text: "Each new token needs one forward pass that reads all the weights and the KV cache. The loop repeats until an end token or the length limit. Each pass is a time-per-output-token (TPOT) step." },
    { title: "Detokenize", text: "Ids are turned back into text as they appear. Some tokens are partial characters, so a little buffering is needed." },
    { title: "Stream and finish", text: "Tokens are streamed to the client as they are produced. When done, the request's KV cache memory is freed for others." },
  ];
  return (
    <Stepper autoPlayMs={2200} steps={steps} render={(s) => (
      <Svg w={660} h={190} label="Pipeline of stages a request passes through">
        {stages.map((st, i) => (
          <g key={st.k}>
            <Box x={6 + i * 94} y={50} w={80} h={56} label={st.k} sub={st.sub} tone={st.tone} fill={i === s} active={i === s} size={12} />
            {i < stages.length - 1 && <Arrow x1={88 + i * 94} y1={78} x2={98 + i * 94} y2={78} active={i < s} />}
          </g>
        ))}
        {/* decode loop arrow */}
        <motion.path d="M 428 50 C 428 14, 340 14, 340 50" fill="none" strokeWidth={1.8} stroke="var(--clay)" strokeDasharray="5 4"
          animate={{ opacity: s === 4 ? 1 : 0.2 }} markerEnd="url(#arrow)" />
        <Label x={384} y={12} size={11} tone="clay">repeat per token</Label>
        <motion.circle r={7} fill="var(--clay)" animate={{ cx: 46 + s * 94, cy: 138 }} transition={{ type: "spring", stiffness: 120, damping: 18 }} />
        <Label x={330} y={175} size={12}>where the request is now</Label>
      </Svg>
    )} />
  );
}

function Timeline() {
  // proportional illustrative timeline
  const segs = [
    { n: "queue", w: 70, tone: "var(--ochre)" },
    { n: "tokenize", w: 14, tone: "var(--plum)" },
    { n: "prefill", w: 90, tone: "var(--clay)" },
    ...Array.from({ length: 9 }, (_, i) => ({ n: `t${i + 2}`, w: 36, tone: "var(--blue)" })),
  ];
  let x = 10;
  return (
    <Svg w={660} h={120} label="Timeline of a request: queue, prefill, then many decode steps">
      {segs.map((s, i) => { const r = <rect key={i} x={x} y={40} width={s.w - 2} height={34} rx={5} fill={s.tone} fillOpacity={0.55} />; x += s.w; return r; })}
      <Label x={45} y={92} size={11}>queue</Label>
      <Label x={160} y={92} size={11}>prefill</Label>
      <Label x={420} y={92} size={11}>decode steps: one token each</Label>
      <line x1={10} x2={10} y1={28} y2={106} stroke="var(--muted)" />
      <line x1={184} x2={184} y1={28} y2={106} stroke="var(--clay)" strokeDasharray="4 3" />
      <Label x={184} y={22} size={11} tone="clay" bold>first token (TTFT)</Label>
      <Label x={10} y={22} size={11} anchor="start">arrive</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        When you call an LLM API you see a prompt go in and words stream out. In between, the request passes through
        several stages, and each stage stresses different hardware. Knowing the stages tells you where time goes.
      </p>

      <h2>The path of one request</h2>
      <Figure caption="Step through the pipeline. Only prefill and decode run on the accelerator; the rest is CPU and network.">
        <Pipeline />
      </Figure>

      <h2>Two very different phases</h2>
      <p>
        Prefill and decode do the same math per token, but not the same <em>shape</em> of work.
      </p>
      <ul>
        <li><strong>Prefill</strong> processes <Tex>{"N"}</Tex> prompt tokens in parallel. Each weight is loaded once and used for <Tex>{"N"}</Tex> tokens, so the GPU's arithmetic units are the limit (compute-bound).</li>
        <li><strong>Decode</strong> processes one new token per request per step. Each weight is loaded and used once, so memory bandwidth is the limit (memory-bound). Batching many requests together reuses each weight load.</li>
      </ul>
      <Figure caption="Illustrative timeline. One long prefill, then many short, equal decode steps. The first token is available at the end of prefill.">
        <Timeline />
      </Figure>

      <Callout>
        A request's latency is queue + prefill + (number of output tokens × decode step time). Long prompts hurt the first
        term; long answers hurt the last. Almost everything in this course attacks one of those two.
      </Callout>
      <p>Next: the metrics (TTFT, TPOT, throughput, cost) that turn this timeline into numbers.</p>
    </>
  );
}
