"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette, type Tone } from "@/components/kit";

type N = { id: string; label: string; tok: number; x: number; y: number; parent?: string; born: number; req: string };
const nodes: N[] = [
  { id: "sys", label: "system prompt", tok: 500, x: 190, y: 85, born: 1, req: "R1" },
  { id: "q1", label: "question 1", tok: 40, x: 360, y: 40, parent: "sys", born: 1, req: "R1" },
  { id: "q2", label: "question 2", tok: 60, x: 360, y: 130, parent: "sys", born: 2, req: "R2" },
  { id: "f", label: "follow-up", tok: 30, x: 520, y: 40, parent: "q1", born: 3, req: "R3" },
];
const steps = [
  { title: "Empty cache", text: "A radix tree stores cached KV blocks keyed by the token sequence that produced them. Each edge is a run of tokens; the node holds their KV." },
  { title: "R1: system prompt + question 1", text: "Nothing is cached, so all 540 tokens are computed. The tree now holds a shared trunk (the system prompt) with R1's question hanging off it." },
  { title: "R2: same system prompt + question 2", text: "The lookup walks the tree and matches the whole 500-token system prompt. Only the 60 new tokens are prefilled: 89% of the work is skipped." },
  { title: "R3: continues R1's conversation", text: "Matches system prompt and question 1 (540 tokens); only the 30-token follow-up is computed. Multi-turn chat gets this for free." },
  { title: "Memory pressure: evict", text: "When blocks run out, the cache evicts least-recently-used leaves that no running request is using. 'question 2' goes first; the trunk stays, because many branches depend on it." },
];
// per step: hit tokens, computed tokens for the newest request
const work = [[0, 0], [0, 540], [500, 60], [540, 30], [0, 0]];

function Tree({ s }: { s: number }) {
  const alive = (n: N) => n.born <= s && !(s === 4 && n.id === "q2");
  const cur = ["", "R1", "R2", "R3", ""][s];
  return (
    <div>
      <Svg w={640} h={190} label="Radix tree of cached prompt segments with hits and newly computed segments highlighted">
        <g>
          <circle cx={30} cy={85} r={9} fill={palette.sunken} stroke={palette.line} />
          <Label x={30} y={108} size={11}>root</Label>
          {nodes.filter(alive).map((n) => {
            const p = n.parent ? nodes.find((m) => m.id === n.parent)! : { x: 30 - 80, y: 85 };
            const fromX = n.parent ? p.x + 55 : 39;
            const fromY = n.parent ? p.y + 22 : 85;
            return <motion.line key={`e-${n.id}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} x1={fromX} y1={fromY} x2={n.x - 55} y2={n.y + 22} stroke={palette.muted} strokeWidth={1.5} />;
          })}
          {nodes.filter(alive).map((n) => {
            const isNew = n.born === s && s > 0 && s < 4;
            const t: Tone = isNew ? "clay" : "sage";
            return (
              <motion.g key={n.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: `${n.x}px ${n.y + 22}px` }}>
                <rect x={n.x - 55} y={n.y} width={110} height={44} rx={9} fill={palette[t]} fillOpacity={0.22} stroke={palette[t]} strokeWidth={1.8} />
                <Label x={n.x} y={n.y + 19} size={12} tone="ink" bold>{n.label}</Label>
                <Label x={n.x} y={n.y + 35} size={11}>{n.tok} tok · {n.req}</Label>
              </motion.g>
            );
          })}
        </g>
        <g transform="translate(20 165)">
          <rect width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.4} stroke={palette.clay} /><Label x={18} y={11} anchor="start" size={11}>just computed</Label>
          <rect x={120} width={12} height={12} rx={3} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} /><Label x={138} y={11} anchor="start" size={11}>cached (reusable)</Label>
        </g>
      </Svg>
      {cur && (
        <div className="mt-2 grid grid-cols-2 gap-3 text-center">
          <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{cur}: tokens reused from cache</div><div className="font-mono text-sm">{work[s][0]}</div></div>
          <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{cur}: tokens prefilled</div><div className="font-mono text-sm">{work[s][1]}</div></div>
        </div>
      )}
    </div>
  );
}

function Savings() {
  const [prefix, setPrefix] = useState(2000);
  const [suffix, setSuffix] = useState(200);
  const [hit, setHit] = useState(80);
  const block = 16;
  const reusable = Math.floor(prefix / block) * block;
  const total = prefix + suffix;
  const expectedReuse = (reusable * hit) / 100;
  const saved = expectedReuse / total;
  return (
    <div className="space-y-2">
      <Slider label="Shared prefix" value={prefix} min={0} max={8000} step={16} onChange={setPrefix} format={(v) => `${v} tok`} />
      <Slider label="Unique suffix" value={suffix} min={16} max={2000} step={16} onChange={setSuffix} format={(v) => `${v} tok`} />
      <Slider label="Cache hit rate" value={hit} min={0} max={100} onChange={setHit} format={(v) => `${v}%`} />
      <Svg w={600} h={70} label="Prompt split into reusable prefix and computed suffix">
        <motion.rect x={20} y={14} height={30} rx={6} fill={palette.sage} fillOpacity={0.5} stroke={palette.sage} animate={{ width: Math.max(1, (expectedReuse / total) * 560) }} />
        <motion.rect y={14} height={30} rx={6} fill={palette.clay} fillOpacity={0.4} stroke={palette.clay} animate={{ x: 20 + (expectedReuse / total) * 560, width: Math.max(1, (1 - expectedReuse / total) * 560) }} />
        <Label x={20} y={62} anchor="start" size={11}>reused from cache</Label>
        <Label x={580} y={62} anchor="end" size={11}>prefilled</Label>
      </Svg>
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Prefill compute saved</div><div className="font-mono text-sm">{(saved * 100).toFixed(0)}%</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Block-aligned reusable prefix</div><div className="font-mono text-sm">{reusable} tok</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Many requests begin with identical text: a system prompt, few-shot examples, a document that several questions refer to, or the earlier turns of a chat. Their KV cache would be identical too, so computing it again is waste.
        <strong> Prefix caching</strong> keeps it and reuses it.
      </p>

      <h2>Why a prefix can be reused</h2>
      <p>
        In a causal model, a token's keys and values depend only on the tokens <em>before</em> it. If two prompts share their first <Tex>{"n"}</Tex> tokens, the KV for those <Tex>{"n"}</Tex> positions is exactly equal, so one copy can serve both.
        This only works for a <em>prefix</em>: if the shared text appears after a difference, its KV differs because the context differs.
      </p>

      <h2>How it is stored</h2>
      <p>
        Paged memory makes sharing cheap: two block tables simply point at the same physical blocks, with a reference count and copy-on-write if one sequence needs to modify a shared block.
        To find matches, engines either hash each full block together with the hash of everything before it (vLLM's automatic prefix caching), or keep a <strong>radix tree</strong> over token sequences (SGLang's RadixAttention), whose shared branches are common prefixes.
      </p>
      <Figure caption="Three requests arriving at a radix-tree cache. Step through hits, new branches, and eviction.">
        <Stepper steps={steps} render={(s) => <Tree s={s} />} />
      </Figure>

      <h2>How much does it save?</h2>
      <p>
        It cuts prefill compute, and therefore TTFT, by the fraction of the prompt that hits. It does nothing for decode. Only complete blocks are shared, so the usable prefix rounds down to a multiple of the block size.
      </p>
      <Figure caption="Block size 16. Long shared prompts with short unique questions benefit most.">
        <Savings />
      </Figure>

      <Callout kind="warn">
        Prefix caches are fragile in practice: a timestamp or request ID early in the prompt makes every request unique and the hit rate drops to zero. Put stable content first and variable content last.
        Shared caches across tenants can also leak information through timing, so multi-tenant services often isolate them.
      </Callout>
      <Callout>
        Cached blocks occupy memory that running requests also want, so they are kept only as long as they are useful, using LRU eviction of unreferenced leaves. That tension leads to offloading, next.
      </Callout>
    </>
  );
}
