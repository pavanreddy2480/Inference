"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Tex, palette, type Tone } from "@/components/kit";
import { useState } from "react";
import { Slider, fmt } from "@/components/kit";

const tokens = ["The", "cat", "sat", "on"];

function CacheDemo() {
  const steps = [
    { title: "Prefill: process the prompt", text: "All prompt tokens go through the model together. Each layer produces a key (K) and value (V) vector per token, which we store." },
    { title: "Generate token 1", text: "Only the newest token is run through the network. Its query attends to the cached K/V of every earlier token." },
    { title: "Cache grows by one entry", text: "The new token's K and V are appended. Nothing old is recomputed." },
    { title: "Generate token 2", text: "Same again: one new row of work, one longer read of the cache." },
  ];
  const cached = [3, 3, 4, 4];
  const newTok = [-1, 3, -1, 4];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={170} label="KV cache growing as tokens are generated">
        {[0, 1, 2, 3, 4].map((k) => {
          const inCache = k < cached[s];
          const isNew = k === newTok[s];
          const tone: Tone = isNew ? "clay" : inCache ? "blue" : "line";
          const label = k < 3 ? ["The", "cat", "sat"][k] : k === 3 ? "on" : "mat";
          return (
            <g key={k}>
              <motion.rect x={40 + k * 110} y={20} width={90} height={36} rx={8} animate={{ fillOpacity: inCache || isNew ? 0.2 : 0.04, stroke: palette[tone] }} fill={palette[tone]} strokeWidth={1.5} />
              <Label x={85 + k * 110} y={43} size={14} tone="ink" bold>{label}</Label>
              <motion.g animate={{ opacity: inCache ? 1 : 0, y: inCache ? 0 : -8 }}>
                <rect x={44 + k * 110} y={80} width={38} height={30} rx={6} fill={palette.blue} fillOpacity={0.45} />
                <rect x={88 + k * 110} y={80} width={38} height={30} rx={6} fill={palette.plum} fillOpacity={0.45} />
                <Label x={63 + k * 110} y={99} size={11} tone="ink">K</Label><Label x={107 + k * 110} y={99} size={11} tone="ink">V</Label>
              </motion.g>
            </g>
          );
        })}
        <Label x={20} y={140} anchor="start" size={12}>{s === 0 ? "Cache after prefill: 3 entries" : `Cache: ${cached[s]} entries`}</Label>
      </Svg>
    )} />
  );
}

function SizeCalc() {
  const [ctx, setCtx] = useState(8192);
  const [users, setUsers] = useState(16);
  // Llama-3-8B style: 32 layers, 8 KV heads, head dim 128, FP16
  const perToken = 2 * 32 * 8 * 128 * 2;
  const total = perToken * ctx * users;
  return (
    <div className="space-y-2">
      <Slider label="Context length" value={ctx} min={512} max={131072} step={512} onChange={setCtx} format={(v) => `${v} tok`} />
      <Slider label="Concurrent requests" value={users} min={1} max={256} onChange={setUsers} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Per token</div><div className="font-mono text-sm">{(perToken / 1024).toFixed(0)} KiB</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Total KV cache</div><div className="font-mono text-sm">{fmt(total, "B")}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Generating text one token at a time would be wasteful if every step re-processed the whole conversation. The
        <strong> KV cache</strong> is the trick that avoids that, and it is also the main thing that fills GPU memory in serving.
      </p>

      <h2>What gets cached</h2>
      <p>
        In attention, each token produces a query, a key and a value. A new token's query is compared against the keys of
        <em> all previous tokens</em> and then mixes their values. Previous tokens' keys and values never change, so we
        compute them once and keep them.
      </p>
      <Figure caption="Blue = keys, purple = values. After the first pass, each step adds one entry and reads all the others.">
        <CacheDemo />
      </Figure>

      <Callout>
        Without the cache, step <Tex>{"t"}</Tex> costs work proportional to <Tex>{"t"}</Tex> tokens through every layer.
        With it, step <Tex>{"t"}</Tex> processes one token, but must read <Tex>{"t"}</Tex> cached entries.
        The cache turns recomputation into memory traffic.
      </Callout>

      <h2>How big is it?</h2>
      <p>Per token, the cache stores a key and a value for every layer and every KV head:</p>
      <Tex block>{"\\text{bytes/token} = 2 \\times L \\times n_{kv} \\times d_{head} \\times \\text{bytes}"}</Tex>
      <p>It then grows linearly with context length and with the number of concurrent requests.</p>
      <Figure caption="Example uses an 8B-class model: 32 layers, 8 KV heads, head dimension 128, FP16.">
        <SizeCalc />
      </Figure>
      <p>
        At long contexts and high concurrency the cache can exceed the size of the model weights. That pressure motivates
        grouped-query attention, KV quantization and paged memory management, covered in later lessons.
      </p>
    </>
  );
}
