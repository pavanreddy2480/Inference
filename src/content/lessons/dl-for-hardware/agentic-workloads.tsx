"use client";
import { useState } from "react";
import { Callout, Figure, Stepper, Svg, Box, Arrow, Label, Slider, Tex, DataTable, palette, fmt } from "@/components/kit";

function Loop() {
  const steps = [
    { title: "Model call", text: "The model reads the task and the history, and decides: answer, or call a tool." },
    { title: "Tool call", text: "The model emits a structured call (search, run code, query a database). The GPU may sit idle, or serve others, while the tool runs." },
    { title: "Tool result appended", text: "The result is added to the context. The context is now longer than it was a moment ago." },
    { title: "Model call again", text: "The model is called again with the whole longer history. Almost all of it was already processed in the previous call." },
    { title: "Repeat, then answer", text: "This loop may run a few times or dozens. Only the last call produces the user's answer." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const on = [0, 3];
      return (
        <Svg w={600} h={200} label="Agent loop: model call, tool call, result appended, model call again">
          <Box x={20} y={70} w={130} h={60} label="LLM call" sub="prefill + decode" tone="clay" fill active={s === 0 || s === 3 || s === 4} />
          <Box x={240} y={20} w={130} h={56} label="Tool" sub="search · code · API" tone="ochre" fill active={s === 1} />
          <Box x={240} y={124} w={130} h={56} label="Context grows" sub="history + result" tone="blue" fill active={s === 2} />
          <Box x={450} y={70} w={130} h={60} label="LLM call" sub="mostly cached prefix" tone="clay" fill active={s === 3 || s === 4} />
          <Arrow x1={150} y1={90} x2={238} y2={55} active={s >= 1} />
          <Arrow x1={305} y1={78} x2={305} y2={122} active={s >= 2} />
          <Arrow x1={372} y1={150} x2={448} y2={112} active={s >= 3} />
          <Label x={300} y={196} size={12}>{on.includes(s) ? "GPU busy" : s === 4 ? "loop repeats" : "GPU idle for this request"}</Label>
        </Svg>
      );
    }} />
  );
}

function Context() {
  const [steps, setSteps] = useState(10);
  const [added, setAdded] = useState(1500); // tool output + new text per step
  const base = 3000; // system prompt + task
  const out = 150; // generated per step
  let noCache = 0, cache = base;
  const bars: { ctx: number }[] = [];
  for (let i = 0; i < steps; i++) {
    const ctx = base + i * (added + out);
    bars.push({ ctx });
    noCache += ctx;
    if (i > 0) cache += added + out;
  }
  const finalCtx = base + (steps - 1) * (added + out);
  const W = 600, H = 170, L = 10, bw = (W - 2 * L) / 30;
  const maxCtx = base + 29 * (4000 + out);
  return (
    <div>
      <Svg w={W} h={H} label="Context length at each model call grows with every step">
        {bars.map((b, i) => {
          const h = (b.ctx / maxCtx) * (H - 30);
          return (
            <g key={i}>
              <rect x={L + i * bw + 1} y={H - 20 - h} width={bw - 2} height={h} rx={2} fill={palette.blue} fillOpacity={0.35} />
              <rect x={L + i * bw + 1} y={H - 20 - h} width={bw - 2} height={Math.min(h, ((added + out) / maxCtx) * (H - 30))} rx={2} fill={palette.clay} fillOpacity={0.75} />
            </g>
          );
        })}
        <Label x={W / 2} y={H - 4} size={12}>model call # (blue = reused prefix, red = new tokens)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Agent steps" value={steps} min={1} max={30} onChange={setSteps} />
        <Slider label="New tokens / step" value={added} min={100} max={4000} step={100} onChange={setAdded} format={(v) => `${v} tok`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Final context", fmt(finalCtx)], ["Prefill, no cache", fmt(noCache) + " tok"], ["Prefill, prefix cache", fmt(cache) + " tok"]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm text-soft">Cache saves <span className="font-mono text-ink">{((1 - cache / noCache) * 100).toFixed(0)}%</span> of prefill work.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A chatbot turn is one request. An <strong>agent</strong> turns a goal into many model calls interleaved with tool use: search the
        web, run code, read files, call APIs. To the serving stack this looks like a very different, much heavier workload.
      </p>

      <h2>The agent loop</h2>
      <Figure caption="Each pass through the loop is a new model call over a longer history.">
        <Loop />
      </Figure>

      <h2>What changes for the system</h2>
      <DataTable
        head={["Property", "Chat", "Agent", "Effect"]}
        rows={[
          ["Calls per task", "1", "Often 5–50+", "Latency multiplies; tail latency compounds"],
          ["Context length", "Hundreds–thousands of tokens", "Tens–hundreds of thousands", "Large KV caches, long prefills"],
          ["Input : output tokens", "Moderate", "Heavily input-dominated", "Prefill cost matters more than decode"],
          ["Gaps between calls", "None", "Seconds (tool time)", "Idle KV cache must be kept, moved or recomputed"],
          ["Output format", "Free text", "Structured calls (JSON)", "Constrained decoding, parsing errors"],
        ]}
      />

      <h2>Context grows, but the prefix repeats</h2>
      <p>
        Each call contains everything from the previous call plus a little more. Recomputing that shared prefix every time wastes work
        that grows roughly with the <em>square</em> of the number of steps. <strong>Prefix caching</strong> keeps the KV cache of previously
        seen prefixes and reuses it, so only the new tokens are prefilled.
      </p>
      <Figure caption="Illustrative: 3,000-token starting prompt, 150 generated tokens per step plus the tool output you set.">
        <Context />
      </Figure>
      <p>
        Caching moves the cost from compute to memory: the KV cache for a 100k-token context is many gigabytes, and it must live somewhere
        (GPU memory, host memory or disk) while a tool runs. Routing the follow-up call to the replica that already holds its prefix also becomes a scheduling concern.
      </p>

      <Callout>
        Agents shift pressure from decode speed to <strong>long-context prefill, KV-cache capacity and cache reuse</strong>. Serving
        decisions such as batching, memory tiers and request routing all change because of it.
      </Callout>
      <Callout kind="warn" title="Simplification">
        The plot assumes every call hits the cache perfectly. In practice caches evict, prefixes diverge, and tool results are often
        inserted mid-context, which breaks reuse.
      </Callout>
      <p>That completes the hardware view of models. Next up: counting FLOPs and bytes precisely so we can predict performance.</p>
    </>
  );
}
