"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, palette, DataTable, type Tone,
  Analogy, Picture, Recap, Stats, Choice, Bars,
} from "@/components/kit";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;
const int = (v: number) => Math.round(v).toLocaleString("en-US");

/* ----------------------------------------------------------------------------
 * 1. A sentence fills in. `at` is the pass in which each word is written.
 * ------------------------------------------------------------------------- */
const WORDS: [string, number][] = [["The", 1], ["baker", 2], ["opened", 2], ["the", 1], ["oven", 3], ["and", 1], ["took", 3], ["out", 3], ["a", 2], ["warm", 4], ["loaf", 3], [".", 1]];
function FillIn() {
  return (
    <Stepper
      steps={[
        { title: "Start with blanks", text: "Twelve empty places. The model has only the question to go on." },
        { title: "Pass 1", text: "It guesses all twelve at once and keeps the guesses it is sure of: the small words and the full stop." },
        { title: "Pass 2", text: "Now it can see the kept words. That makes “baker” and “opened” safe to write." },
        { title: "Pass 3", text: "With a baker in place, “oven” and “loaf” are easy." },
        { title: "Pass 4", text: "One blank is left, and everything around it helps. Twelve words took four passes." },
      ]}
      render={(s) => (
        <div className="flex flex-wrap gap-2" role="img" aria-label={`After pass ${s}: ${WORDS.map(([w, at]) => (at <= s ? w : "blank")).join(" ")}`}>
          {WORDS.map(([w, at], i) => (
            <motion.span key={i} initial={false} animate={{ backgroundColor: at === s ? tint("clay", 40) : at < s ? tint("blue", 26) : palette.sunken }}
              className="grid h-11 min-w-14 place-items-center rounded-lg px-3 text-[0.95rem] font-medium text-ink">
              {at <= s ? w : <span className="text-muted">?</span>}
            </motion.span>
          ))}
        </div>
      )}
    />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Keep only the sure guesses.
 * ------------------------------------------------------------------------- */
const GUESS: [string, number][] = [["The", 0.98], ["cat", 0.62], ["sat", 0.71], ["on", 0.95], ["the", 0.97], ["old", 0.34], ["mat", 0.83], [".", 0.99]];
function Threshold() {
  const [t, setT] = useState(0.9);
  const kept = GUESS.filter(([, p]) => p >= t).length;
  return (
    <div>
      <div className="space-y-1.5">
        {GUESS.map(([w, p], i) => {
          const on = p >= t;
          return (
            <div key={i} className="grid grid-cols-[3rem_1fr_5.5rem] items-center gap-3 text-sm">
              <strong className="text-right text-ink">{w}</strong>
              <div className="relative h-6 rounded-md bg-sunken">
                <motion.div className="h-full rounded-md" initial={false} animate={{ backgroundColor: on ? palette.clay : palette.muted, opacity: on ? 0.7 : 0.3 }} style={{ width: `${p * 100}%` }} />
                <div className="absolute inset-y-0 w-0.5" style={{ left: `${t * 100}%`, background: palette.ink }} />
              </div>
              <span className="tabular-nums" style={{ color: on ? palette.clay : palette.muted }}>{(p * 100).toFixed(0)}% {on ? "keep" : "wait"}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-4"><Slider label="How sure is sure enough" value={t} min={0.3} max={0.98} step={0.01} onChange={setT} format={(v) => `${(v * 100).toFixed(0)}%`} /></div>
      <Stats items={[["Words written in this pass", `${kept} of 8`], ["Risk of a wrong word", t >= 0.85 ? "low" : t >= 0.6 ? "medium" : "high"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Two blanks that belong together.
 * ------------------------------------------------------------------------- */
function Together() {
  const [m, setM] = useState<"both" | "one">("both");
  const both = m === "both";
  const row = (title: string, a: [string, number, boolean][], b: [string, number, boolean][]) => (
    <div>
      <div className="mb-2 text-sm font-medium text-soft">{title}</div>
      <div className="grid grid-cols-2 gap-3">
        {[a, b].map((col, i) => (
          <div key={i} className="space-y-1.5 rounded-xl bg-sunken p-3">
            <div className="text-xs text-muted">Blank {i + 1}</div>
            {col.map(([w, p, pick]) => (
              <div key={w} className="flex justify-between rounded-md px-2 py-1 text-sm text-ink" style={{ background: pick ? tint("clay", 36) : "transparent" }}><span>{w}</span><span className="tabular-nums">{p}%</span></div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
  return (
    <div>
      <Choice value={m} onChange={setM} options={[{ value: "both", label: "Fill both at once" }, { value: "one", label: "Fill one, then look again" }]} />
      <div className="mt-4 space-y-4">
        {both
          ? row("One pass. Each blank picks its own favourite.", [["New", 51, true], ["Los", 49, false]], [["Angeles", 52, true], ["York", 48, false]])
          : <>
            {row("Pass 1. Keep only the first blank.", [["New", 51, true], ["Los", 49, false]], [["Angeles", 52, false], ["York", 48, false]])}
            {row("Pass 2. The second blank can now see “New”.", [["New", 100, true]], [["York", 99, true], ["Angeles", 1, false]])}
          </>}
      </div>
      <div className="mt-4 rounded-xl px-4 py-3 text-center text-lg font-medium text-ink" style={{ background: tint(both ? "clay" : "sage", 20) }}>She moved to <strong>{both ? "New Angeles" : "New York"}</strong>.</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Race on the roofline. Llama-3-8B-sized model, FP16, H100 SXM peaks.
 * ------------------------------------------------------------------------- */
const READ = 16.06e9 / 3.35e12, MATH = 16.06e9 / 989e12, CANVAS = 256;
function Race() {
  const [steps, setSteps] = useState(32);
  const [users, setUsers] = useState(1);
  const ar = users / Math.max(READ, users * MATH);
  const pass = Math.max(READ, users * CANVAS * MATH);
  const df = (users * CANVAS) / (steps * pass);
  return (
    <div>
      <Bars format={int} max={Math.max(ar, df)} items={[
        { label: "One word at a time", value: ar, tone: "blue" },
        { label: "Canvas of 256", value: df, tone: "clay" },
      ]} />
      <div className="mt-5 space-y-2">
        <Slider label="Passes per canvas" value={steps} min={4} max={256} step={4} onChange={setSteps} />
        <Slider label="Users at once" value={users} min={1} max={64} onChange={setUsers} />
      </div>
      <Stats items={[["Canvas pass", `${(pass * 1e3).toFixed(1)} ms`], ["Held back by", users * CANVAS * MATH > READ ? "math" : "reading weights"], ["Canvas vs one at a time", `${(df / ar).toFixed(df < ar ? 2 : 1)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Blocks, left to right.
 * ------------------------------------------------------------------------- */
function Blocks() {
  const names = ["Prompt", "Block 1", "Block 2", "Block 3"];
  const phase = [[1, 0, 0, 0], [2, 1, 0, 0], [2, 2, 0, 0], [2, 2, 1, 0], [2, 2, 2, 1]];
  return (
    <Stepper
      steps={[
        { title: "Read the prompt", text: "One pass, and its keys and values go into the cache, as in any language model." },
        { title: "Clean up block 1", text: "Several passes over the same block. Each pass reads the prompt from the cache. Inside the block, every place can look at every other place." },
        { title: "Freeze block 1", text: "Its words will not change again, so its keys and values can be cached too." },
        { title: "Clean up block 2", text: "It looks back at the prompt and block 1, both from the cache." },
        { title: "And so on", text: "Left to right between blocks, all at once inside a block." },
      ]}
      render={(s) => (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" role="img" aria-label={names.map((n, i) => `${n}: ${["empty", "being worked on", "in the cache"][phase[s][i]]}`).join(", ")}>
          {names.map((n, i) => {
            const p = phase[s][i];
            return (
              <motion.div key={n} initial={false} animate={{ backgroundColor: p === 2 ? tint("blue", 34) : p === 1 ? tint("clay", 34) : palette.sunken }} className="rounded-xl p-3">
                <div className="text-sm font-semibold text-ink">{n}</div>
                <div className="mt-2 grid grid-cols-8 gap-1">
                  {Array.from({ length: 16 }, (_, k) => <span key={k} className="h-3 rounded-sm" style={{ background: p === 0 ? palette.line : p === 1 && i > 0 && (k * 7) % 16 > 7 ? palette.line : p === 1 ? palette.clay : palette.blue, opacity: 0.75 }} />)}
                </div>
                <div className="mt-2 text-xs text-soft">{["empty", i ? "being worked on" : "being read", "in the cache"][p]}</div>
              </motion.div>
            );
          })}
        </div>
      )}
    />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The image models of the last chapter never draw the top left corner first. They work on the whole canvas at once and make it clearer with each pass. Every language model in this course does the opposite: one word, then the next, then the next. So here is a fair question. Could a model write text the way
        those models paint?
      </p>
      <p>
        It can. Such a model is called a <strong>diffusion language model</strong>. This chapter shows how it works, why it can be several times faster for one user, and why most chatbots still write one word at a time.
      </p>

      <h2>What is noise, for a word?</h2>
      <p>
        You can make a pixel a little noisy: grey becomes slightly darker grey. You cannot make the word &quot;cat&quot; slightly noisy. It is either &quot;cat&quot; or another word. So text models use a simpler kind of damage: they <strong>hide</strong> words. A hidden word becomes a blank, and a page of pure noise is
        a page of blanks.
      </p>
      <p>
        Training is a guessing game. Take a real sentence, hide a random share of its words (sometimes a few, sometimes nearly all), and ask the model to fill them in. To write something new, start with only blanks and let it fill them over several passes.
      </p>
      <Figure title="A sentence fills in, but not left to right" caption="Step through it. Terracotta words were written in this pass. Notice that the easy words come first, wherever they stand. The example is made up.">
        <FillIn />
      </Figure>
      <Analogy title="A crossword, not a letter">
        <p>
          You write a letter from the first word to the last. You solve a crossword by filling in what you are sure of, anywhere on the grid, and each answer you write makes its neighbours easier. A diffusion language model works on text like a crossword.
        </p>
      </Analogy>

      <h2>Which blanks should it fill first?</h2>
      <p>
        In each pass the model makes a guess for <em>every</em> blank, and each guess comes with a probability, as in <em>From scores to the next word</em>. A simple rule works well: keep the guesses above some level of confidence, turn the rest back into blanks, and go again. If no guess is good enough, keep the best
        one, so that there is always progress.
      </p>
      <Figure title="A lower bar means fewer passes and more mistakes" caption="Drag the bar. At 90% only the safe words are kept, and the others wait for more context. At 30% the sentence is done in one pass, including guesses that were little better than luck. The numbers are illustrative.">
        <Threshold />
      </Figure>
      <p>
        Why not accept everything at once and be done? Because the guesses in one pass are made <strong>without seeing each other</strong>. Suppose a sentence ends with two blanks: &quot;She moved to ___ ___.&quot; Both New York and Los Angeles are likely.
      </p>
      <Figure title="Two good guesses can make one bad answer" caption="Switch between the two ways. Filled together, each blank picks its own favourite and the result is a city that does not exist. Filled one after the other, the second blank can see the first. The percentages are illustrative.">
        <Together />
      </Figure>
      <p>
        This is the central trade of the whole idea. More words per pass is faster. Fewer words per pass lets each word take account of the others. Writing one word per pass gives the most care, and takes as many passes as an ordinary model.
      </p>

      <h2>Why this can be much faster</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em> what limits an ordinary model with one user. To write one token, the chip reads all the weights and then does very little math with them. Take an 8-billion-weight model in 16-bit on an H100:
      </p>
      <ul>
        <li>Reading 16 GB of weights at 3.35 TB/s takes about <strong>4.8 ms</strong>.</li>
        <li>The math for one token takes about <strong>0.016 ms</strong>. The rest of the time the math units wait.</li>
        <li>The math for a canvas of 256 tokens takes about <strong>4.2 ms</strong>. It still fits inside those 4.8 ms.</li>
      </ul>
      <p>
        So a pass over 256 blanks costs about the same time as a pass for one token. An ordinary model needs 256 passes to write 256 tokens. If the canvas is finished in 32 passes, that is 256 ÷ 32 = <strong>8 times faster</strong>.
      </p>
      <Figure title="The big win is for one user" caption="Tokens per second on one H100, for all users together. First change the passes with one user. Then set 32 passes and add users: around 9 users the lead is gone. Best case for both: peak speeds, weights only, no cache reads.">
        <Race />
      </Figure>
      <p>
        Why does the lead disappear? Batching. Ordinary decoding fills the idle math units with <em>other people&apos;s</em> tokens, and every one of those tokens is kept. The canvas fills them with 256 guesses per user, and with 32 passes it makes 32 guesses for every token it keeps. When the math units have nothing better to do,
        wasted guesses are free. On a full server they are not.
      </p>
      <Callout>
        A diffusion language model trades <strong>extra math</strong> for <strong>fewer reads of the weights</strong>. That is a good trade when the chip is waiting for memory, and a bad one when it is already busy.
      </Callout>
      <p>
        You have seen this trade before. Speculative decoding also spends idle math on guesses that may be thrown away, and it also helps most with few users.
      </p>

      <h2>The trouble with the cache</h2>
      <p>
        An ordinary model only looks back. Once a token is written, its keys and values never change, and that is why the KV cache works. In a diffusion model every place looks at every other place, left and right. Fill in one blank and the keys and values of <em>all</em> the places change a little. The first large model of this kind,
        LLaDA, therefore used no cache at all and recomputed everything in every pass.
      </p>
      <p>
        The fix is a compromise: cut the text into <strong>blocks</strong>. Go from left to right between blocks, and use the crossword method only inside the current one.
      </p>
      <Figure title="Finished blocks go into the cache" caption="Step through it. Blue is finished and cached. Terracotta is being worked on.">
        <Blocks />
      </Figure>
      <p>
        How much does it matter? The Fast-dLLM team added a block cache and the &quot;keep what you are sure of&quot; rule to LLaDA 8B, with no new training. Here is what they measured on an A100, writing 256 tokens for school maths problems:
      </p>
      <Figure title="A cache and more words per pass: 8 times faster" caption="Tokens per second for one user. The share of correct answers barely moved: 79.3% before, 78.5% with both. Source: the Fast-dLLM paper (2025), table 1.">
        <Bars format={(v) => v.toFixed(1)} items={[
          { label: "LLaDA as released", value: 6.7, tone: "blue" },
          { label: "More words per pass", value: 16.5, tone: "ochre" },
          { label: "Block cache", value: 21.2, tone: "ochre" },
          { label: "Both", value: 54.4, tone: "sage" },
        ]} />
      </Figure>
      <p>
        Look at the first bar again, though. 6.7 tokens per second is slow. Being <em>able</em> to write in parallel is not enough. The speed only appears once the engine has a cache and needs few passes.
      </p>

      <h2>Where it stands</h2>
      <DataTable head={["Model", "What it showed"]} rows={[
        ["LLaDA 8B (2025)", "Trained from scratch on 2.3 trillion tokens. As a base model it scored close to Llama 3 8B on general knowledge (65.9 vs 65.4 on MMLU), better on school maths, and worse on several other tests"],
        ["Fast-dLLM (2025)", "The same model, up to 11 times faster with a block cache and a confidence rule"],
        ["DiffusionGemma 26B (2026)", "Cleans up 256 tokens at a time and runs in vLLM. For a single user on an H200: 1,288 tokens per second, reported as about 6 times an ordinary model"],
      ]} />
      <p>
        That last number is for one user, exactly where our calculation says the lead should be largest. Working in both directions also has a use of its own: a blank in the <em>middle</em> of a text can see what comes after it. That suits filling a gap in code, or rewriting one sentence of a page. In a test where the model had to recall
        the line of a poem <em>before</em> a given line, LLaDA got 45.6% right and GPT-4o 34.3%, although GPT-4o was far better at recalling the line after.
      </p>
      <p>
        There are real weaknesses too. A 2026 study put several of these models to work as agents. In simulated household and science tasks, the diffusion models finished between 2% and 8%, and an ordinary model of similar size finished 45%. They often repeated the same action again and again. Agents must act, look, and then decide,
        and today&apos;s diffusion models are poor at that.
      </p>
      <DataTable head={["Situation", "Better fit today", "Why"]} rows={[
        ["One user, short wait matters most", "Diffusion is worth testing", "Idle math units turn into speed"],
        ["Filling a gap in code or text", "Diffusion is worth testing", "It sees both sides of the gap"],
        ["A busy chat service", "One token at a time", "Batching already keeps the chip busy, with no wasted guesses"],
        ["Agents and tool calls", "One token at a time", "Much better results so far"],
      ]} />
      <Callout kind="warn" title="Simplifications">
        The race above uses peak speeds and leaves out attention over the prompt, cache reads and sampling. Real passes are slower for both kinds of model. The number of passes is also not fixed: many models stop early when a block no longer changes. And speeds from different papers use different chips and models, so compare the
        ratios inside one test, not the numbers across tests.
      </Callout>
      <Picture>
        <p>
          A page of blanks lying under a lamp. Each time the lamp flashes, the model sees the whole page and writes in the words it is sure of. An ordinary model gets one word per flash. This one gets many, but only if it can trust its guesses.
        </p>
      </Picture>

      <Recap items={[
        <>For text, noise means hidden words. The model starts from blanks and fills them in over several passes.</>,
        <>It keeps the guesses it is sure of. Guesses made in the same pass cannot see each other, so filling too many at once causes mistakes.</>,
        <>For one user, a pass over 256 places takes about as long as a pass for one, because reading the weights sets the time.</>,
        <>On a busy server batching already uses the spare math, and the lead shrinks or turns into a loss.</>,
        <>Working in blocks from left to right brings the KV cache back.</>,
      ]} />
      <p className="text-[0.9rem]">Sources: <a href="https://arxiv.org/html/2502.09992v3" target="_blank" rel="noreferrer">LLaDA</a>, <a href="https://arxiv.org/html/2505.22618v2" target="_blank" rel="noreferrer">Fast-dLLM</a>, <a href="https://vllm.ai/blog/2026-06-10-diffusion-gemma" target="_blank" rel="noreferrer">DiffusionGemma in vLLM</a>, <a href="https://arxiv.org/pdf/2601.12979" target="_blank" rel="noreferrer">the study of agents</a>.</p>
      <p>Next: <em>Vision, speech and search</em>, because models also have to read pictures, hear sound and find documents, and each of those mixes the big steps and the small steps in its own way.</p>
    </>
  );
}
