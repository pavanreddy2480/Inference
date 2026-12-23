"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt, DataTable, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { TeachThePicker, ScatteredReads } from "@/components/figures/basics";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. Move the needle: which rule still reads it?
 * ------------------------------------------------------------------------- */
const N = 32;
/** Made-up relevance of each past token, apart from the one the reader moves. */
const REL = Array.from({ length: N }, (_, i) => ((i * 37 + 11) % 23) / 60);
function Needle() {
  const [pos, setPos] = useState(9);
  const rel = REL.map((r, i) => (i === pos ? 1 : r));
  const top = new Set(rel.map((r, i) => [r, i]).sort((a, b) => b[0] - a[0]).slice(0, 8).map((x) => x[1]));
  const rows: [string, (i: number) => boolean][] = [
    ["Window: the last 8", (i) => i >= N - 8],
    ["Fixed pattern: every 4th", (i) => i % 4 === 0],
    ["Learned: the 8 most relevant", (i) => top.has(i)],
  ];
  return (
    <div className="space-y-4">
      <div>
        <div className="mb-1 text-sm text-soft">Click a word to move the important fact:</div>
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
          {rel.map((_, i) => <button key={i} aria-label={`Put the fact at position ${i + 1}`} onClick={() => setPos(i)} className="h-9 rounded-[3px] hover:opacity-70" style={{ background: i === pos ? palette.clay : tint("blue", 22) }} />)}
        </div>
        <div className="mt-0.5 flex justify-between text-[11px] text-muted"><span>oldest</span><span>newest</span></div>
      </div>
      {rows.map(([name, on]) => (
        <div key={name}>
          <div className="mb-1 flex justify-between text-sm"><span className="text-ink">{name}</span><strong style={{ color: on(pos) ? palette.sage : palette.clay }}>{on(pos) ? "finds the fact" : "misses it"}</strong></div>
          <div className="grid gap-[2px]" style={{ gridTemplateColumns: `repeat(${N}, minmax(0, 1fr))` }}>
            {rel.map((_, i) => <div key={i} className="h-5 rounded-[3px] transition-colors" style={{ background: on(i) ? (i === pos ? palette.clay : palette.sage) : tint("muted", 14) }} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Skim, pick, read.
 * ------------------------------------------------------------------------- */
function Pipeline() {
  const steps = [
    { title: "A new token arrives with a question", text: "As always, it makes a query. This time it makes two: a tiny one for skimming and the usual full one for reading." },
    { title: "Skim everything", text: "The tiny query is compared with a tiny key for every past token. This part, the lightning indexer, touches the whole history, but with very small numbers." },
    { title: "Keep the best 2,048", text: "Sort the scores and keep the positions with the highest ones. Everything else is ignored for this token, in this layer." },
    { title: "Read only those, properly", text: "Full attention (MLA, from earlier in this lesson) runs on the 2,048 chosen tokens. The softmax is taken over them alone." },
  ];
  const picked = [2, 3, 9, 14, 20, 21];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={230} label="Learned sparse attention: small index keys are scanned, a few positions are picked, and full attention reads only those">
        <Box x={8} y={18} w={96} h={48} label="tiny query" sub="for skimming" tone="ochre" fill active={s >= 0} size={12} />
        <Box x={8} y={150} w={96} h={48} label="full query" sub="for reading" tone="clay" fill active={s === 0 || s === 3} size={12} />
        <Label x={360} y={14} size={12} tone="ink" bold>index keys: one small key per past token</Label>
        <Label x={360} y={222} size={12} tone="ink" bold>full cached entries (the big ones)</Label>
        {Array.from({ length: 24 }).map((_, i) => {
          const on = picked.includes(i), x = 128 + i * 19.4;
          return (
            <g key={i}>
              <motion.rect x={+x.toFixed(1)} y={26} width={15} height={26} rx={3} stroke={palette.ochre} fill={palette.ochre} initial={false} animate={{ fillOpacity: s >= 1 ? (on ? 0.95 : 0.25) : 0.12 }} transition={{ delay: s === 1 ? i * 0.02 : 0 }} />
              {on && <motion.line x1={+(x + 7.5).toFixed(1)} x2={+(x + 7.5).toFixed(1)} y1={56} y2={122} stroke={palette.sage} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s >= 2 ? 1 : 0 }} />}
              <motion.rect x={+x.toFixed(1)} y={128} width={15} height={74} rx={3} stroke={on && s >= 2 ? palette.clay : palette.line} fill={palette.clay} initial={false} animate={{ fillOpacity: s >= 3 && on ? 0.8 : 0.08 }} />
            </g>
          );
        })}
        <Arrow x1={106} y1={40} x2={124} y2={40} active={s === 1} />
        <Arrow x1={106} y1={174} x2={124} y2={174} active={s === 3} />
        {s >= 2 && <Label x={252} y={86} size={12} tone="sage" bold>top-k only</Label>}
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. The indexer by hand: score = sum_h w_h ReLU(q_h . k).
 * ------------------------------------------------------------------------- */
const TOK = ["The", "key", "is", "under", "the", "mat"];
const KEY = [[0, 0], [2, 1], [0, 1], [1, 2], [0, 0], [1, 3]];
const QH = [[2, 0], [-1, 1]];
const WH = [1, 2];
function ByHand() {
  const [k, setK] = useState(2);
  const rows = KEY.map((key) => {
    const d = QH.map((q) => q[0] * key[0] + q[1] * key[1]);
    return { d, s: d.reduce((a, v, h) => a + WH[h] * Math.max(0, v), 0) };
  });
  const keep = new Set(rows.map((r, i) => [r.s, -i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, k).map((x) => -x[1]));
  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-center text-sm">
          <thead className="text-xs text-muted"><tr><th className="p-1.5 text-left font-medium">past token</th><th className="p-1.5 font-medium">index key</th><th className="p-1.5 font-medium">head 1<br />(2, 0) · key</th><th className="p-1.5 font-medium">head 2<br />(−1, 1) · key</th><th className="p-1.5 font-medium">score</th><th className="p-1.5" /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className="border-t border-line transition-colors" style={{ background: keep.has(i) ? tint("sage", 16) : undefined }}>
                <td className="p-1.5 text-left font-medium text-ink">{TOK[i]}</td>
                <td className="p-1.5 font-mono">({KEY[i].join(", ")})</td>
                {r.d.map((v, h) => <td key={h} className="p-1.5 font-mono">{v < 0 ? <><s>−{-v}</s> 0</> : v}</td>)}
                <td className="p-1.5 font-mono font-semibold text-ink">{r.s}</td>
                <td className="p-1.5 text-xs" style={{ color: keep.has(i) ? palette.sage : palette.muted }}>{keep.has(i) ? "read" : "skip"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3"><Slider label="Tokens to keep (k)" value={k} min={1} max={6} onChange={setK} /></div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Multiply-adds per new token per layer, DeepSeek-V3.2 shape.
 * ------------------------------------------------------------------------- */
const FULL = 128 * 576 + 128 * 512; // absorbed MLA: score against 512+64, then mix 512-number latents, 128 heads
const IDX = 64 * 128; // 64 indexer heads, 128-number key
const K = 2048;
const dense = (n: number) => n * FULL;
const sparse = (n: number) => n * IDX + Math.min(n, K) * FULL;
function Cost() {
  const [e, setE] = useState(17);
  const n = 2 ** e;
  return (
    <div>
      <Slider label="Tokens so far" value={e} min={10} max={20} onChange={setE} format={(x) => (x >= 20 ? "1M" : `${2 ** x / 1024}K`)} />
      <div className="mt-4">
        <Bars format={(v) => fmt(v)} items={[
          { label: "Full attention: read every token", value: dense(n), tone: "clay" },
          { label: "Skim every token", value: n * IDX, tone: "ochre" },
          { label: "Read the chosen tokens", value: Math.min(n, K) * FULL, tone: "sage" },
        ]} />
      </div>
      <Stats items={[["Full", fmt(dense(n))], ["Sparse, total", fmt(sparse(n))], ["Saving", `${(dense(n) / sparse(n)).toFixed(1)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. What the cache holds.
 * ------------------------------------------------------------------------- */
function CacheView() {
  const [m, setM] = useState<"cap" | "read">("cap");
  const n = 131072, L = 61;
  const cap = m === "cap";
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "cap", label: "Memory it takes up" }, { value: "read", label: "Bytes read per new token" }]} />
      <div className="mt-4">
        <Bars format={(v) => fmt(v, "B")} items={[
          { label: "Full attention", value: n * 576 * L * 2, tone: "clay" },
          { label: "Sparse attention", value: cap ? n * (576 * 2 + 128) * L : (n * 128 + K * 576 * 2) * L, tone: "sage" },
        ]} />
      </div>
      <p className="mt-3 text-sm text-soft">{cap ? "The cache gets slightly bigger. Every old token must stay, because any of them may be chosen next time, and each now has an index key as well." : "Each step reads far less. That is what makes decoding faster at long context."}</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with a compromise. A sliding window is cheap because each token only looks at its recent neighbours. But the fact you need might
        be 90,000 tokens back, and a window decides what to skip <em>before knowing what matters</em>. What if the model could look at the question first, and then
        choose which old tokens are worth reading? That is <strong>learned sparse attention</strong>. When DeepSeek put it into production in September 2025, it cut its API prices by more than half.
      </p>

      <h2>Position is a poor guess at importance</h2>
      <p>
        Recall from <em>Self-attention step by step</em> that a softmax gives every past token a weight, and the weights add up to 1. With 100,000 tokens, almost all of
        those weights are close to zero. The model fetches 100,000 entries from memory, multiplies them all, and then effectively throws most of them away.
      </p>
      <p>
        So skipping is a good idea. The only question is how to choose. Windows and fixed patterns choose by <em>where</em> a token is. Learned sparse attention chooses by <em>what it says</em>.
      </p>
      <Figure title="The important word can hide anywhere" caption="Click along the top row to hide the important fact somewhere else. All three methods read 8 of the 32 tokens. Only one of them never loses it.">
        <Needle />
      </Figure>
      <p>
        But there is a puzzle. To know which tokens are relevant, you have to compare the query with all of them, and that is exactly the work we were trying to avoid. The way out is to do
        that comparison <strong>badly but very cheaply</strong>.
      </p>

      <h2>Skim first, then read</h2>
      <p>
        DeepSeek Sparse Attention (DSA) splits attention into two passes. A small helper called the <strong>lightning indexer</strong> skims the entire history with tiny keys and gives each past
        token a rough score. The top 2,048 go through to full attention. The rest are not touched.
      </p>
      <Figure title="Skim everything, then read a little" caption="Step through one new token. The skim covers everything but handles very little data per token; the read is thorough but covers only a few tokens.">
        <Pipeline />
      </Figure>
      <Analogy title="The index at the back of a book">
        <p>
          You want every mention of &quot;volcano&quot; in an 800-page book. You could read all 800 pages. Or you could run your eye down the index, which is thousands of times shorter than the
          book, and then read just the pages it points to. The index is not good enough to answer your question. It only has to be good enough to send you to the right pages. The analogy breaks in one place: a
          book&apos;s index is fixed, while this one scores every page again for each new question.
        </p>
      </Analogy>

      <h2>The indexer by hand</h2>
      <p>
        The indexer works like a stripped-down attention layer. Each past token <Tex>s</Tex> has one small key <Tex>{"k_s"}</Tex>. The new token has a few small queries <Tex>{"q_h"}</Tex>, one per
        indexer head, and a weight <Tex>{"w_h"}</Tex> saying how much each head matters right now. The score is
      </p>
      <Tex block>{"\\text{score}(s) = \\sum_h w_h \\cdot \\text{ReLU}(q_h \\cdot k_s)"}</Tex>
      <p>
        <strong>ReLU</strong> replaces negative numbers with zero, so a head can vote for a token but never against it. There is no softmax and nothing is mixed. It only produces a number to sort by.
      </p>
      <p>
        Take the sentence &quot;The key is under the mat&quot;, and a new token that is asking <em>where?</em> Head 1 has query (2, 0) and weight 1. Head 2 has query (−1, 1) and weight 2. For &quot;mat&quot;, with key (1, 3): head 1 gives
        2·1 + 0·3 = 2, head 2 gives −1·1 + 1·3 = 2, and the score is 1·2 + 2·2 = <strong>6</strong>, the highest in the sentence.
      </p>
      <Figure title="Skim four tokens by hand" caption="Change k and see which tokens would be read. Struck-out numbers were negative and became zero. Keys and queries are made up so that you can check them in your head.">
        <ByHand />
      </Figure>
      <p>
        In DeepSeek-V3.2&apos;s published configuration the indexer has 64 heads, and each key is 128 numbers long. The same key serves all 64 heads, as in multi-query attention, so there is only one small key per token to store.
        The scores are rough enough that the arithmetic can run in FP8.
      </p>

      <h2>How do you teach it what to pick?</h2>
      <p>
        &quot;Keep the top 2,048&quot; is a hard yes-or-no choice, and training works by small nudges. If a token was not picked, nothing in the output tells the indexer that it <em>should</em> have been. So DeepSeek gave the
        indexer its own teacher: the full attention it is trying to imitate.
      </p>

      <Figure title="The indexer learns from full attention" caption="Step through. The scores are made up."><TeachThePicker /></Figure>
      <ol>
        <li><strong>Warm-up.</strong> Keep full attention running and freeze the rest of the model. Train only the indexer, so that its scores match where the real attention is looking. This took 1,000 steps and about 2 billion tokens.</li>
        <li><strong>Go sparse.</strong> Switch the top-k choice on and train the whole model, so that it adapts to reading only 2,048 tokens. This took 15,000 steps and about 944 billion tokens. The indexer goes on learning from the attention weights of the tokens it picked.</li>
      </ol>
      <p>
        This is why you cannot simply switch the method on for any existing model. The rest of the network has to learn to live with it.
      </p>

      <h2>Counting the saving</h2>
      <p>
        Count multiply-adds for one new token in one layer. In full MLA, 128 heads each compare against 576 numbers per past token and then mix 512 numbers: about 139,000 multiply-adds
        per past token. The indexer needs 64 heads × 128 numbers ≈ 8,200. So skimming a token costs <strong>17 times less</strong> than reading it.
      </p>
      <p>At 128K tokens of context:</p>
      <ul>
        <li>Full: 131,072 × 139,264 ≈ 18.3 billion</li>
        <li>Sparse: 131,072 × 8,192 (skim) + 2,048 × 139,264 (read) ≈ 1.07 + 0.29 ≈ 1.36 billion, about <strong>13 times less</strong></li>
      </ul>
      <Figure title="The skim pays off only for long texts" caption="Drag the context length. Up to 2K tokens nothing is skipped, so the indexer is pure extra work. As the context grows, reading stops growing and only the skim is left. Multiply-adds per new token and layer, computed from the published sizes.">
        <Cost />
      </Figure>
      <Picture>
        <p>
          Two lines on a chart. Full attention is a steep line that never stops climbing. Sparse attention climbs steeply for the first 2,048 tokens and then
          continues along a line 17 times flatter. It still climbs. It is much cheaper, not free.
        </p>
      </Picture>

      <h2>What it does not save: room in memory</h2>
      <p>
        It would be easy to think that a model reading 2,048 tokens only needs to remember 2,048. It does not work that way. The next token may ask a different question and need a completely different set. So
        the whole cache has to stay, and the index keys come on top.
      </p>
      <Figure title="A slightly bigger cache, far fewer reads" caption="Switch between the two views for a 128K-token conversation on DeepSeek's 61 layers. The cache takes slightly more room, but each step reads about 8 times fewer bytes. Assumes BF16 cache entries and FP8 index keys.">
        <CacheView />
      </Figure>
      <Callout>
        Learned sparse attention cuts the <strong>reading</strong>, in compute and in bandwidth. It does not cut the <strong>storing</strong>. A sliding window cuts both, but pays by forgetting.
      </Callout>

      <h2>What it asks of the serving engine</h2>
      <ul>
        <li><strong>A second cache.</strong> Index keys must be stored, and it must follow the KV cache wherever that goes: when two requests share the same opening text, or when prefill and decode run on different machines (Part E covers both).</li>
        <li><strong>A fast top-k.</strong> Finding the 2,048 largest of 100,000 numbers, for every token, in every layer, is real work. NVIDIA&apos;s engineers wrote a special GPU version for TensorRT-LLM, their engine for running language models, that averaged about 7 times faster than PyTorch&apos;s standard one.</li>
        <li><strong>Scattered reads.</strong> The chosen tokens are spread all over memory. Memory chips are fastest at long, continuous runs, so the kernel must gather many small pieces efficiently. Remember coalescing from <em>GPU memory hierarchy</em>: scattered addresses waste much of HBM&apos;s bandwidth.</li>
      </ul>

      <Figure title="Scattered tokens waste the trip" caption="Memory is fetched in blocks (green). Red tokens are the ones we want. Compare the two cases."><ScatteredReads /></Figure>

      <h2>The wider family</h2>
      <DataTable head={["Method", "How it chooses", "What it costs"]} rows={[
        ["Sliding window", "The most recent tokens", "Forgets anything older, unless other layers carry it"],
        ["Fixed sparse pattern", "Set positions, decided in advance", "Blind to content"],
        ["Block selection (NSA by DeepSeek, MoBA by Moonshot, both 2025)", "Learned scores for whole blocks of neighbouring tokens", "Friendlier to memory, but coarser: one good token brings its whole block"],
        ["DSA (DeepSeek-V3.2, 2025)", "Learned scores for single tokens", "A light skim of the whole history for every token"],
      ]} />
      <p>
        Apart from the sliding window, all of these still keep the full history.
      </p>

      <Callout kind="warn" title="What this picture leaves out">
        The counts cover attention only. A layer also runs its MLP or experts, so the whole model speeds up by less than 13 times. Quality at long context depends on the indexer picking well, and a fact that needs
        many scattered tokens at once is harder than one needle. DeepSeek reports little change in quality on its benchmarks, but it is worth testing on your own long documents.
      </Callout>

      <Quiz
        q="A chat has 1,500 tokens so far. How does DSA with k = 2,048 compare with full attention for the next token?"
        choices={["About 17 times cheaper", "About 13 times cheaper", "Slightly more expensive", "It cannot run"]}
        answer={2}
        explain="With fewer than 2,048 tokens, every one of them is selected, so full attention still reads everything. The skim is extra work on top. The savings only appear at long context."
      />
      <Quiz
        q="Your GPU runs out of memory holding 128K-token conversations. Would switching from full to learned sparse attention fix it?"
        choices={["Yes, only 2,048 tokens are kept", "No, every token must stay in the cache because any of them may be picked later", "Yes, the indexer replaces the cache", "Only if k is made smaller"]}
        answer={1}
        explain="Sparse attention reduces how much is read per step, not how much is stored. For capacity you need a smaller cache per token (GQA, MLA, or fewer bits per number), a place outside the GPU to put old entries, or a design that does not keep every token."
      />

      <Recap items={[
        <>At long context most attention weights are near zero, so most of the reading is wasted. The hard part is choosing what to skip.</>,
        <>Learned sparse attention skims every past token with a tiny key, keeps the top 2,048, and runs full attention on those only.</>,
        <>The indexer learns by imitating full attention first; then the whole model is trained to live with the sparse choice.</>,
        <>At DeepSeek-V3.2&apos;s sizes a skim is about 17 times cheaper than a read, which gives roughly 13 times less attention work at 128K tokens and nothing below 2K.</>,
        <>It saves compute and bandwidth, not cache space. The full history must stay in memory.</>,
      ]} />
      <p>
        That ends the lesson on a cheaper memory. You now know three ways to cut its cost: store less per token (GQA, MLA), keep fewer tokens
        (windows), or keep them all and read only a few (learned sparse attention).
      </p>
      <p>Next: <em>State-space models: Mamba</em>, because there is a bolder question left: what if we did not keep the history at all?</p>
    </>
  );
}
