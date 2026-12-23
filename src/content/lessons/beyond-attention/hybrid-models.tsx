"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, palette, fmt, DataTable, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. Fast-weight memory: two notes written to one small table.
 * ------------------------------------------------------------------------- */
function Table2x2() {
  const [deg, setDeg] = useState(90);
  const r = (deg * Math.PI) / 180;
  const k1 = [1, 0], k2 = [Math.cos(r), Math.sin(r)];
  const v1 = 5, v2 = 3;
  const S = [k1[0] * v1 + k2[0] * v2, k1[1] * v1 + k2[1] * v2];
  const got1 = S[0], got2 = S[0] * k2[0] + S[1] * k2[1];
  const X = 100, Y = 120, R = 76;
  return (
    <div>
      <div className="grid items-center gap-4 sm:grid-cols-2">
        <Svg w={210} h={150} label={`Two keys drawn as arrows ${deg} degrees apart`}>
          <line x1={X} y1={Y} x2={X + R} y2={Y} stroke={palette.blue} strokeWidth={4} strokeLinecap="round" />
          <motion.line x1={X} y1={Y} stroke={palette.clay} strokeWidth={4} strokeLinecap="round" initial={false} animate={{ x2: +(X + R * k2[0]).toFixed(1), y2: +(Y - R * k2[1]).toFixed(1) }} />
          <Label x={X + R + 16} y={Y + 4} size={14} tone="blue" bold>Ann</Label>
          <text x={+(X + (R + 16) * k2[0]).toFixed(1)} y={+(Y - (R + 14) * k2[1]).toFixed(1)} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.clay}>Ben</text>
        </Svg>
        <div className="rounded-xl bg-sunken p-4 text-center">
          <div className="text-sm text-muted">the whole memory: two numbers</div>
          <div className="mt-1 font-mono text-xl text-ink">[{S.map((v) => v.toFixed(1)).join(", ")}]</div>
        </div>
      </div>
      <div className="mt-3"><Slider label="Angle between keys" value={deg} min={10} max={90} step={5} onChange={setDeg} format={(v) => `${v}°`} /></div>
      <Stats items={[["Ask for Ann (true: 5)", got1.toFixed(1)], ["Ask for Ben (true: 3)", got2.toFixed(1)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Delta rule vs plain sum.
 * ------------------------------------------------------------------------- */
const EV = [{ t: "Ann is on floor 3", v: 3 }, { t: "Ann moved to floor 5", v: 5 }, { t: "Ann moved to floor 2", v: 2 }];
function Overwrite() {
  const [m, setM] = useState<"sum" | "delta">("sum");
  const [n, setN] = useState(2);
  let s = 0;
  const trace = EV.map((e) => { const old = s; s = m === "sum" ? s + e.v : s + (e.v - s); return { old, now: s }; });
  const last = trace[n - 1], ok = last.now === EV[n - 1].v;
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "sum", label: "Only add" }, { value: "delta", label: "Erase, then add" }]} />
      <div className="mt-4 space-y-2">
        {EV.map((e, i) => (
          <motion.div key={i} initial={false} animate={{ opacity: i < n ? 1 : 0.25 }} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line px-3 py-2 text-sm">
            <span className="font-medium text-ink">{e.t}</span>
            <span className="font-mono text-soft">{m === "sum" ? `${trace[i].old} + ${e.v}` : `${trace[i].old} + (${e.v} − ${trace[i].old})`} = <strong className="text-ink">{trace[i].now}</strong></span>
          </motion.div>
        ))}
      </div>
      <div className="mt-3"><Slider label="Facts read so far" value={n} min={1} max={3} onChange={setN} /></div>
      <p className="mt-2 text-center text-sm text-soft">Which floor is Ann on? Memory says <strong style={{ color: ok ? palette.sage : palette.clay }}>{last.now}</strong>, and the truth is {EV[n - 1].v}.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Layer stacks of real models.
 * ------------------------------------------------------------------------- */
function Stacks() {
  const models: { n: string; note: string; layers: boolean[] }[] = [
    { n: "Llama 3 8B", note: "attention everywhere", layers: Array(32).fill(true) },
    { n: "Jamba (2024)", note: "1 attention : 7 Mamba", layers: Array.from({ length: 32 }, (_, i) => i % 8 === 4) },
    { n: "Qwen3-Next 80B (2025)", note: "1 attention : 3 linear", layers: Array.from({ length: 48 }, (_, i) => i % 4 === 3) },
    { n: "Pure Mamba 2.8B", note: "no attention", layers: Array(64).fill(false) },
  ];
  return (
    <div className="space-y-4">
      {models.map((m) => (
        <div key={m.n}>
          <div className="mb-1 flex justify-between gap-2 text-sm"><strong className="text-ink">{m.n}</strong><span className="text-muted">{m.note}</span></div>
          <div className="flex gap-[2px]">{m.layers.map((a, i) => <div key={i} className="h-8 flex-1 rounded-[3px]" style={{ background: a ? palette.clay : tint("sage", 45) }} />)}</div>
        </div>
      ))}
      <div className="flex flex-wrap gap-4 text-xs text-muted"><span><span className="mr-1 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: palette.clay }} />attention layer (diary)</span><span><span className="mr-1 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: tint("sage", 45) }} />fixed-memory layer (notepad)</span><span>one block per layer, first layer on the left</span></div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Memory for Qwen3-Next's shape. Attention: 2 KV heads × 256 × 2. Linear: 32 × 128 × 128.
 * ------------------------------------------------------------------------- */
const KV_TOK = 2 * 2 * 256 * 2; // bytes per token per attention layer, BF16
const ST_LAYER = 32 * 128 * 128 * 2; // bytes per linear layer
function Memory() {
  const [e, setE] = useState(15);
  const [every, setEvery] = useState(4);
  const n = 2 ** e, att = 48 / every, lin = 48 - att;
  const kv = att * KV_TOK * n, st = lin * ST_LAYER, all = 48 * KV_TOK * n;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Tokens in the chat" value={e} min={8} max={18} onChange={setE} format={(x) => (x < 10 ? String(2 ** x) : `${2 ** x / 1024}K`)} />
        <Choice label="Attention in" value={every} onChange={setEvery} options={[{ value: 1, label: "every layer" }, { value: 2, label: "1 of 2" }, { value: 4, label: "1 of 4" }, { value: 8, label: "1 of 8" }]} />
      </div>
      <div className="mt-4">
        <Bars format={(v) => fmt(v, "B")} max={Math.max(all, kv + st)} items={[
          { label: "All 48 layers attention", value: all, tone: "clay" },
          { label: `KV cache of ${att} attention layers`, value: kv, tone: "ochre" },
          { label: `Fixed state of ${lin} linear layers`, value: st, tone: "sage" },
        ]} />
      </div>
      <Stats items={[["Hybrid total", fmt(kv + st, "B")], ["Compared with all attention", `${((kv + st) / all * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Prefix caching with snapshots.
 * ------------------------------------------------------------------------- */
function Snapshots() {
  const [match, setMatch] = useState(22);
  const [gap, setGap] = useState(8);
  const T = 32, snap = Math.floor(match / gap) * gap;
  const row = (upto: number, tone: Tone) => (
    <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${T}, minmax(0, 1fr))` }}>
      {Array.from({ length: T }).map((_, i) => <div key={i} className="h-7 rounded-[3px] transition-colors" style={{ background: i < upto ? palette[tone] : i < match ? tint("clay", 55) : tint("muted", 14) }} />)}
    </div>
  );
  return (
    <div className="space-y-3">
      <Slider label="Blocks in common" value={match} min={1} max={T} onChange={setMatch} />
      <Choice label="Save a snapshot every" value={gap} onChange={setGap} options={[{ value: 4, label: "4 blocks" }, { value: 8, label: "8 blocks" }, { value: 16, label: "16 blocks" }]} />
      <div><div className="mb-1 text-sm text-ink">Attention layers: cut the list anywhere</div>{row(match, "ochre")}</div>
      <div><div className="mb-1 text-sm text-ink">Fixed-memory layers: only from a snapshot</div>{row(snap, "sage")}
        <div className="relative mt-1 h-4 text-[11px] text-muted">{Array.from({ length: Math.floor(T / gap) }).map((_, i) => <span key={i} className="absolute -translate-x-1/2" style={{ left: `${Math.min(97, (((i + 1) * gap) / T) * 100)}%` }}>▲</span>)}</div>
      </div>
      <Stats items={[["Blocks shared", match], ["Blocks reusable", snap], ["Blocks to recompute", match - snap]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with a trade. Attention remembers perfectly but its memory never stops growing. A state-space model has a fixed memory but loses details. You might expect a long argument over which is better. In practice, model
        builders asked a different question: does every layer need to be the same? A <strong>hybrid model</strong> gives most layers a cheap notepad and keeps the diary in just a few. Many of the open models released since late 2025 are built this way.
      </p>

      <h2>Another road to a notepad: linear attention</h2>
      <p>
        Mamba came from the mathematics of leaky buckets. There is a second road to the same place, and it starts from attention itself. Leave out the softmax, and attention becomes: compare the query with each key, and add up the values in proportion.
        For two past tokens:
      </p>
      <Tex block>{"y = (q \\cdot k_1)\\, v_1 + (q \\cdot k_2)\\, v_2"}</Tex>
      <p>Now move the parentheses, the same kind of trick as in <em>Multi-head latent attention (MLA)</em>. The query is a common factor, so it can come out:</p>
      <Tex block>{"y = q \\cdot \\underbrace{(k_1 v_1 + k_2 v_2)}_{S}"}</Tex>
      <p>
        Everything about the past is now inside one table, <Tex>S</Tex>. A new token adds its own <Tex>k v</Tex> to the table, and then both can be forgotten. The table is as big as a key times a value and
        <strong> never grows</strong>. This is <strong>linear attention</strong>. (With the softmax in place you cannot do this, because the softmax needs to see all the scores together.)
      </p>
      <p>
        How can one small table hold many facts? Try it. We store &quot;Ann → 5&quot; and &quot;Ben → 3&quot;. Ann&apos;s key is the direction (1, 0) and Ben&apos;s is (0, 1). The table becomes 5·(1, 0) + 3·(0, 1) = [5, 3]. Ask with Ann&apos;s key: (1, 0) · [5, 3] = 5. Correct.
      </p>
      <Figure title="Similar keys mix up the memories" caption="At 90° both answers are perfect. Bring Ben's key closer to Ann's, and each answer picks up some of the other. This is how a fixed memory fails: it does not run out of room, it blurs.">
        <Table2x2 />
      </Figure>
      <p>
        With keys of 128 numbers there are 128 fully separate directions, and many more that are nearly separate. That is a lot of facts, but it is a limit. Attention has no such limit.
      </p>

      <h2>Rubbing out before writing</h2>
      <p>
        Plain linear attention has another flaw. It can only add. If Ann was on floor 3 and moves to floor 5, the table adds both, and you get 8, a floor nobody ever mentioned.
      </p>
      <p>
        The repair is to look first. Ask the table what it currently says for this key, and write only the <em>difference</em> between that and the new value. This is the <strong>delta rule</strong>:
      </p>
      <Tex block>{"S_{\\text{new}} = S + k\\,(v - \\underbrace{k \\cdot S}_{\\text{what it says now}})"}</Tex>
      <Figure title="Replace an old fact instead of piling on" caption="Read the facts one by one with each rule. Adding piles the old answers up. The delta rule replaces them, so the memory always holds the latest one.">
        <Overwrite />
      </Figure>
      <p>
        Add a dial that lets everything fade, as in Mamba, and you have <strong>Gated DeltaNet</strong>, the notepad inside Qwen3-Next. Kimi Linear uses a refined version with a separate fading dial for each channel. So the two roads meet: a fixed state, updated at
        each token, with learned control over what to keep, erase and write.
      </p>

      <h2>Why not go all the way?</h2>
      <p>
        If the notepad is this clever, why keep any attention? Because blur is fatal for some jobs: copying a phone number, following the exact format of an example, finding the one line of code that matters. The team behind Jamba tested the mix directly.
        On a movie review test, a pure Mamba model scored 48.8, an attention model 84.1, and a hybrid with <strong>one attention layer in eight</strong> scored 90.9. A few diary layers were enough to bring back what the notepads lost.
      </p>
      <Analogy title="A detective and a filing cabinet">
        <p>
          A detective works mostly from memory: who seemed nervous, how the evening went. For the exact words of a statement, they walk to the filing cabinet. They do not need a cabinet beside every chair. They need one they can reach a few times along the way. Attention layers are the cabinet,
          and what one of them finds is passed up to every layer above it.
        </p>
      </Analogy>
      <Figure title="Hybrid models keep only a few attention layers" caption="Each block is one layer. Terracotta layers keep a growing KV cache, green layers keep a fixed state. Notice how little terracotta is left in the hybrids. The position of Jamba's attention layer inside each group of eight is drawn for illustration.">
        <Stacks />
      </Figure>
      <DataTable head={["Model", "Fixed-memory layers", "Attention layers", "Ratio"]} rows={[
        ["Jamba (AI21, 2024)", "28 Mamba", "4", "7 : 1"],
        ["Qwen3-Next 80B (2025)", "36 Gated DeltaNet", "12", "3 : 1"],
        ["Kimi Linear 48B (2025)", "Kimi Delta Attention", "MLA", "3 : 1"],
        ["Nemotron 3 Nano 30B (NVIDIA, 2025)", "23 Mamba-2", "6 GQA", "about 4 : 1"],
      ]} />

      <h2>How much memory does the mix save?</h2>
      <p>Use Qwen3-Next&apos;s published shape. It has 48 layers, and every fourth one is attention.</p>
      <ul>
        <li><strong>An attention layer</strong> stores 2 KV heads × 256 numbers × 2 (key and value) = 1,024 numbers per token, or 2 KB in BF16. Twelve of them add <strong>24 KB per token</strong>.</li>
        <li><strong>A linear layer</strong> stores 32 heads, each with a 128 × 128 table: about 524,000 numbers, or 1 MB. Thirty-six of them take <strong>about 38 MB</strong>, once, however long the chat is.</li>
      </ul>
      <p>
        So the notepads are not free. In a very short chat they cost more than the cache they replace. At 128K tokens the hybrid holds about 3.3 GB, where attention in every layer would take 12.9 GB.
      </p>
      <Figure title="The fixed memory pays off in long chats" caption="Start with a short chat and drag up. The green bar is a fixed entry fee, and it stops mattering at around a thousand tokens. After that, the attention share decides everything. BF16; the small convolution windows are left out.">
        <Memory />
      </Figure>
      <Picture>
        <p>
          The memory of a hybrid is a <strong>flat floor plus a gentler slope</strong>. The floor is the notepads. The slope is the few attention layers that are left: keep one in four, and the slope is a quarter as steep.
        </p>
      </Picture>
      <p>
        Speed follows memory. The Kimi Linear paper reports 1.84 ms per output token at a context of one million tokens, against 11.48 ms for a comparable model with full attention. That is about 6 times faster. At short contexts the gap is small, because
        both spend their time reading weights.
      </p>

      <h2>Two kinds of memory, one engine</h2>
      <p>
        A <strong>serving engine</strong> is the program that runs a model for many users; Part E is about them. For such a program, a hybrid is awkward. Most of its machinery assumes that a request&apos;s memory is a list of small blocks, one group per stretch of tokens. A state is not a list. It is a single lump that changes in place.
      </p>
      <p>
        <strong>Prefix caching</strong> shows the problem best. It means keeping the memory of an old prompt, so that a new prompt with the same opening does not have to read it again. Suppose a new prompt shares its first 22 blocks with an old one. In the attention layers, you keep the first 22 blocks and drop the rest. But the notepad now contains <em>everything</em> the old conversation went on to say, and you
        cannot subtract it. You can only return to a point where you saved a copy.
      </p>
      <Figure title="Reuse needs a saved snapshot" caption="Drag how much two prompts have in common, and change how often a copy is saved. The solid part can be reused, the pale terracotta part must be computed again. More snapshots waste less work, but each one takes tens of megabytes.">
        <Snapshots />
      </Figure>
      <p>The same trouble appears in other tricks that later chapters explain. Engines have an answer for each case:</p>
      <DataTable head={["Feature", "With a KV cache", "With a fixed state"]} rows={[
        ["Speculative decoding (guess a few tokens ahead, then check them)", "Wrong guesses? Cut them off the end", "Keep one copy of the state per guessed token, and promote the last correct one"],
        ["Moving from prefill to decode machines", "Send blocks as they are finished", "Send the whole state in one piece at the end"],
        ["Memory planning", "One pool of equal blocks", "Two pools, or a careful scheme for sharing one"],
        ["Running out of memory", "Drop some blocks", "Drop a whole snapshot, and restart from an earlier one"],
      ]} />
      <p>
        vLLM and SGLang, two widely used engines, both support hybrids today, but the support is younger than for ordinary attention. If you plan to deploy one, check that the features you rely on, prefix caching above all, work for that exact model.
      </p>

      <h2>Three ways to escape the growing cache</h2>
      <p>You have now seen all three families. They solve different halves of the problem, and new models often combine them:</p>
      <DataTable head={["Approach", "Memory stored", "Read per token", "What you give up"]} rows={[
        ["Smaller entries (GQA, MLA)", "Smaller, still grows", "Smaller, still grows", "A little quality, or some extra maths"],
        ["Learned sparse attention", "Still grows", "Close to flat", "An extra index to keep and search"],
        ["Hybrid layers", "Grows a few times slower", "Grows a few times slower", "Exact recall in most layers; simple rewinding"],
      ]} />
      <Callout>
        You do not need perfect recall in every layer. Keep it in a <strong>few</strong> layers, let the rest carry a fixed summary, and the growing part of the memory shrinks by the same ratio.
      </Callout>
      <Callout kind="warn" title="What this picture leaves out">
        The facts-in-a-table examples use one head and tidy numbers. In a real model nothing is stored as neatly as &quot;Ann → 5&quot;. Hybrids are also still changing quickly, and the best ratio depends on the task: some teams have gone back to full attention for long
        reasoning. Treat 3 : 1 as a common choice, not a law.
      </Callout>

      <Quiz
        q="A hybrid has attention in 1 of every 4 layers. As a chat grows very long, its memory approaches what fraction of an all-attention model's?"
        choices={["Zero, because the state is fixed", "One quarter", "One half", "The same"]}
        answer={1}
        explain="The fixed states become negligible, but the attention layers that remain still store every token. One layer in four growing means a quarter of the growth."
      />
      <Quiz
        q="Two requests share their first 10,000 tokens and then differ. An engine has the final memory of the first request. Why can't a pure state-space model reuse it for the second?"
        choices={[
          "The state is too large to copy",
          "The state already includes what came after the shared part, and that cannot be removed",
          "State-space models do not have prompts",
          "The weights changed in between",
        ]}
        answer={1}
        explain="The state is overwritten at every token. Unless the engine saved a copy at or before the 10,000-token point, the shared part has to be processed again."
      />

      <Recap items={[
        <>Drop the softmax and attention collapses into one fixed table, <Tex>{"S = \\sum k\\,v"}</Tex>, which is updated once per token. That is linear attention.</>,
        <>A fixed table blurs when keys are similar. The delta rule corrects stale entries by writing only the difference.</>,
        <>Hybrids keep a few attention layers for exact recall: 1 in 8 in Jamba, 1 in 4 in Qwen3-Next and Kimi Linear.</>,
        <>Memory becomes a fixed floor plus a slope that shrinks with the share of attention layers. The gain shows at long context.</>,
        <>A state cannot be rewound, so prefix caching needs snapshots and speculative decoding needs copies.</>,
      ]} />
      <p>Next: <em>Mixture of experts</em>, because so far we changed only the attention half of the layer, and the other half, the MLP, holds most of the weights.</p>
    </>
  );
}
