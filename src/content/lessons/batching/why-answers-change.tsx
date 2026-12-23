"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, palette, DataTable, Code, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { DoesItMatter } from "@/components/figures/serving";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. The experiment.
 * ------------------------------------------------------------------------- */
function Fork() {
  return (
    <Svg w={600} h={200} label="1,000 identical requests share 102 tokens and then split: 992 continue with Queens, New York and 8 with New York City">
      <rect x={10} y={84} width={270} height={34} rx={8} fill={palette.blue} fillOpacity={0.35} />
      <Label x={145} y={106} size={14} tone="ink" bold>tokens 1 to 102: identical</Label>
      <Label x={145} y={72} size={13}>1,000 runs, temperature 0</Label>
      <motion.path d="M 282 98 C 330 98, 330 50, 372 50" fill="none" stroke={palette.sage} strokeWidth={18} strokeOpacity={0.6} initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.7 }} />
      <motion.path d="M 282 104 C 330 104, 330 152, 372 152" fill="none" stroke={palette.clay} strokeWidth={3} initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 0.7 }} />
      <Label x={384} y={46} anchor="start" size={14} tone="ink" bold>“Queens, New York”</Label>
      <Label x={384} y={66} anchor="start" size={13} tone="sage" bold>992 runs</Label>
      <Label x={384} y={148} anchor="start" size={14} tone="ink" bold>“New York City”</Label>
      <Label x={384} y={168} anchor="start" size={13} tone="clay" bold>8 runs</Label>
      <Label x={282} y={190} size={13}>token 103</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Adding with three digits.
 * ------------------------------------------------------------------------- */
const r3 = (x: number) => +x.toPrecision(3);
function ThreeDigits() {
  const [o, setO] = useState<"lr" | "small">("lr");
  const nums = o === "lr" ? [100, 0.4, 0.4, 0.4] : [0.4, 0.4, 0.4, 100];
  let s = nums[0];
  const lines = nums.slice(1).map((x) => { const exact = +(s + x).toFixed(4), from = s; s = r3(exact); return { from, x, exact, to: s }; });
  return (
    <div>
      <Choice value={o} onChange={setO} options={[{ value: "lr", label: "Start with 100" }, { value: "small", label: "Start with the small ones" }]} />
      <div className="mt-4 space-y-2 font-mono text-sm">
        {lines.map((l, i) => (
          <motion.div key={`${o}${i}`} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.15 }} className="flex flex-wrap justify-between gap-2 rounded-lg bg-sunken px-3 py-2">
            <span className="text-soft">{l.from} + {l.x} = {l.exact}</span>
            <span style={{ color: l.exact === l.to ? palette.sage : palette.clay }}>keep 3 digits: <strong>{l.to}</strong></span>
          </motion.div>
        ))}
      </div>
      <Stats items={[["This order gives", String(s)], ["True sum", "101.2"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. A real 32-bit sum, split into blocks. Runs in the browser.
 * ------------------------------------------------------------------------- */
const XS = (() => { let s = 12345; return Array.from({ length: 4096 }, () => { s = (s * 1103515245 + 12345) % 2147483648; return Math.fround((s / 2147483648 - 0.5) * 20); }); })();
function sumBlocks(b: number) {
  let total = 0;
  for (let i = 0; i < XS.length; i += b) { let p = 0; for (let j = i; j < i + b; j++) p = Math.fround(p + XS[j]); total = Math.fround(total + p); }
  return total;
}
const TRUE = XS.reduce((a, b) => a + b, 0);
function RealSum() {
  const [e, setE] = useState(12);
  const v = sumBlocks(2 ** e).toFixed(6), t = TRUE.toFixed(6);
  let same = 0; while (same < t.length && v[same] === t[same]) same++;
  return (
    <div>
      <div className="rounded-xl bg-sunken p-4 text-center font-mono text-2xl text-ink">{v.slice(0, same)}<span style={{ color: palette.clay }}>{v.slice(same)}</span></div>
      <p className="mb-3 mt-2 text-center text-sm text-soft">Sum of the same 4,096 numbers. Digits in terracotta differ from the precise answer, {t}.</p>
      <Slider label="Numbers per block" value={e} min={2} max={12} onChange={setE} format={(x) => (2 ** x).toLocaleString("en-US")} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Who else is on the bus?
 * ------------------------------------------------------------------------- */
function Neighbours() {
  const [n, setN] = useState(1);
  const shape = n === 1 ? "a matrix times one vector" : n < 8 ? "a small matrix multiply" : "a full matrix multiply";
  const blocks = n === 1 ? 4096 : n < 8 ? 256 : 32;
  return (
    <div>
      <div className="grid grid-cols-8 gap-2">
        {Array.from({ length: 16 }).map((_, i) => <motion.div key={i} initial={false} animate={{ opacity: i < n ? 1 : 0.2 }} className="grid h-11 place-items-center rounded-lg text-xs font-medium text-ink" style={{ background: tint(i === 0 ? "clay" : "blue", i < n ? 40 : 12) }}>{i === 0 ? "you" : ""}</motion.div>)}
      </div>
      <div className="mt-4"><Slider label="Requests in this step" value={n} min={1} max={16} onChange={setN} /></div>
      <Stats items={[["The GPU runs", shape], ["Numbers added per block", blocks.toLocaleString("en-US")], ["Your score", sumBlocks(blocks).toFixed(6)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. When does a tiny wobble change the word?
 * ------------------------------------------------------------------------- */
function Tie() {
  const [gap, setGap] = useState(0);
  const [w, setW] = useState(-1);
  const top = 21.4, second = 21.4 - 0.0004 * gap, a = top + w * 0.0003, b = second - w * 0.0003;
  const flip = b > a;
  return (
    <div>
      <div className="space-y-2">
        {[["Queens", a], ["New", b]].map(([t, v], i) => {
          const win = i === 0 ? !flip : flip;
          return <div key={String(t)} className="flex items-center justify-between rounded-xl border px-4 py-3" style={{ borderColor: win ? palette.sage : palette.line, background: win ? tint("sage", 16) : "transparent" }}><strong className="w-20 text-ink">{t}</strong><span className="font-mono text-ink">{(v as number).toFixed(4)}</span><span className="w-20 text-right text-sm" style={{ color: win ? palette.sage : palette.muted }}>{win ? "chosen" : ""}</span></div>;
        })}
      </div>
      <div className="mt-4 space-y-2">
        <Slider label="Real lead of “Queens”" value={gap} min={0} max={10} onChange={setGap} format={(v) => (v * 0.0004).toFixed(4)} />
        <Slider label="Rounding wobble" value={w} min={-1} max={1} step={0.5} onChange={setW} format={(v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v * 0.0003).toFixed(5)}`} />
      </div>
    </div>
  );
}
function Chain() {
  const [n, setN] = useState(1000);
  const [k, setK] = useState(1);
  const p = [0.00001, 0.0001, 0.001][k];
  const any = 1 - Math.pow(1 - p, n);
  return (
    <div>
      <Choice label="Chance that one token flips" value={k} onChange={setK} options={[{ value: 0, label: "1 in 100,000" }, { value: 1, label: "1 in 10,000" }, { value: 2, label: "1 in 1,000" }]} />
      <div className="mt-3"><Slider label="Tokens in the answer" value={n} min={50} max={10000} step={50} onChange={setN} format={(v) => v.toLocaleString("en-US")} /></div>
      <div className="mt-4"><Bars max={100} format={(v) => `${v.toFixed(0)}%`} items={[{ label: "Chance that two runs end up different", value: any * 100, tone: "clay" }]} /></div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Set the temperature to 0 and the model always takes the top-scoring word. There are no dice. The weights are fixed and the prompt is the same, so the answer must be the same every time. Try it on a busy server and it often is not. The usual shrug is &quot;GPUs are random&quot;. They
        are not. The true reason is stranger, and you already have all the pieces: it is a side effect of the batching you have been learning about in this lesson.
      </p>

      <h2>The experiment</h2>
      <p>
        In September 2025 a team at Thinking Machines Lab sent one prompt, &quot;Tell me about Richard Feynman&quot;, to a 235-billion-weight Qwen3 model 1,000 times at temperature 0. They got <strong>80 different answers</strong>.
      </p>
      <Figure title="1,000 runs agree, then split" caption="All 1,000 answers agreed for the first 102 tokens. At token 103 they split over Feynman's birthplace, and after that they went their separate ways.">
        <Fork />
      </Figure>
      <p>
        Look at the shape of this. If the chip were simply making random errors, the answers would drift apart everywhere. Instead they agree perfectly for a hundred words and then fork at one spot. We need to explain two things: where a tiny difference comes from, and why it shows up only at certain words.
      </p>

      <h2>Clearing the first suspect: sampling</h2>
      <p>
        At a normal temperature, of course, answers vary on purpose. The sampler rolls dice, as in <em>From scores to the next word</em>. You can fix those dice with a <strong>seed</strong>. At temperature 0 there are no dice at all. So the sampler is innocent here. The scores themselves
        must be coming out slightly different.
      </p>

      <h2>Computers add in a way that depends on the order</h2>
      <p>
        In school, (a + b) + c equals a + (b + c). In a computer it may not. Recall from <em>Floating point</em> that a number keeps only a fixed count of digits, and the rest are rounded away after each step. Imagine a computer that keeps just three digits, and add 100 + 0.4 + 0.4 + 0.4:
      </p>
      <Figure title="The order of adding changes the total" caption="Switch the order. Starting with 100, each 0.4 is rounded away and lost. Starting with the small numbers, they build up to 1.2 first and survive. Same numbers, two answers.">
        <ThreeDigits />
      </Figure>
      <p>
        Real chips keep about 7 digits in FP32 and 3 in BF16, so the effect is smaller, but it never goes away. Here is a real sum, done in your browser in 32-bit numbers. A chip adds long lists in blocks: sum each block, then add up the block totals.
      </p>
      <Figure title="Regroup a sum and the last digits move" caption="Drag the block size. Only the grouping changes. The first digits hold firm and the last ones move. Every result is a correct sum, rounded along a different path.">
        <RealSum />
      </Figure>
      <p>
        Still, this alone does not explain the experiment. If the chip adds in the <em>same</em> order every time, it gets the same result every time, down to the last bit. Run the same GPU program on the same data twice and that is usually what happens. So something must be changing the order.
      </p>

      <h2>The culprit: who else is in the batch</h2>
      <p>
        Your request does not run alone. Under continuous batching it shares each step with whoever else is there: 3 others now, 40 in a moment. And the batch size changes how the work is carried out. One request is a matrix times a vector. Several are a matrix times a matrix, which goes through a different routine, cut into
        different tiles, with the additions grouped differently. Recall the shapes in <em>Matrix times vector, or matrix times matrix?</em>
      </p>
      <Figure title="Your neighbours change your last digits" caption="Add other people's requests to the step. Your own numbers never change, but the last digits of your score do. The link between batch size and block size is simplified; the sums are real.">
        <Neighbours />
      </Figure>
      <p>
        So the program is perfectly repeatable <em>if you repeat the whole batch</em>. You cannot. The batch depends on other people&apos;s traffic at that very moment. From where you sit, that looks like randomness.
      </p>
      <Analogy title="Splitting the bill">
        <p>
          You always order the same dish, and the restaurant always rounds to the nearest coin. Alone, you pay exactly the menu price. At a table of six, the bill is added up, divided and rounded, and your share comes out a coin different. Nobody made a mistake and nobody rolled dice. What you
          paid depended on who else sat down.
        </p>
      </Analogy>
      <Callout>
        Each run of the GPU program is repeatable. What is not repeatable is the <strong>batch around you</strong>, and with it the order in which your numbers are added.
      </Callout>

      <h2>From the last digit to a different sentence</h2>
      <p>
        A change in the sixth digit sounds harmless, and for most tokens it is. The top word usually leads by a wide margin. But now and then two words are almost tied. &quot;Queens, New York&quot; and &quot;New York City&quot; are both good ways to say where Feynman was born. There, the sixth digit decides.
      </p>
      <Figure title="A tiny wobble decides a near tie" caption="Set the real lead to zero and move the wobble: the winner changes with it. Now give 'Queens' a lead of 0.0008 or more, and no wobble of this size can flip it. The scores are illustrative.">
        <Tie />
      </Figure>
      <p>
        After the flip there is no way back. The chosen word becomes part of the input for every later word, so the two answers now have different histories and drift apart in earnest. One near-tie is enough. And long answers meet more near-ties:
      </p>
      <Tex block>{"P(\\text{at least one flip}) = 1 - (1-p)^{n}"}</Tex>
      <Figure title="Tiny odds add up over a long answer" caption="Even at 1 flip in 10,000 tokens, a 1,000-token answer has about a 10% chance of changing, and a 10,000-token chain of reasoning is more likely than not to change. The flip rates are illustrative.">
        <Chain />
      </Figure>
      <Picture>
        <p>
          A ball rolling along a ridge. For most of the way the path is a deep groove, and a breath of wind does nothing. At a few points the ridge is knife-sharp, and the same breath decides which valley the ball ends up in.
        </p>
      </Picture>

      <h2>Other things that change the last digit</h2>
      <DataTable head={["What changed", "Why the numbers move"]} rows={[
        ["A different GPU model, or a different number of GPUs", "Other tile sizes, and results from several GPUs added in another order"],
        ["A new version of the engine or its libraries", "New kernels that group the work differently"],
        ["A prefix cache hit (the engine still remembers the start of your prompt; next lesson)", "That start was computed earlier, in a batch of another shape"],
        ["Chunked prefill", "The prompt is cut in different places depending on the traffic"],
        ["Quantization or another number format", "This one is not a last-digit effect: the weights themselves are different"],
        ["The provider updated the model", "A different model. No setting on your side can prevent it"],
      ]} />

      <h2>Can it be fixed?</h2>
      <p>
        Yes, at a price. Write the kernels so that each request&apos;s numbers are always grouped the same way, <em>whatever the batch size</em>. These are called <strong>batch-invariant</strong> kernels. With them, the team got 1,000 identical answers out of 1,000. The cost is speed, because you give up the freedom
        to pick the fastest grouping for each batch.
      </p>
      <Figure title="Same answers every time costs speed" caption="Time to finish the same set of requests with Qwen3 8B on one GPU, as reported for the experiment. The first version doubled the time. Better attention kernels won back a good part of it.">
        <Bars format={(v) => `${v} s`} items={[
          { label: "Normal vLLM", value: 26, tone: "blue" },
          { label: "Repeatable, first version", value: 55, tone: "clay" },
          { label: "Repeatable, improved attention kernel", value: 42, tone: "sage" },
        ]} />
      </Figure>
      <p>vLLM now has this as an option, marked as beta:</p>
      <Code title="Repeatable answers in vLLM">{`
# server: use kernels that do not depend on the batch
VLLM_BATCH_INVARIANT=1 vllm serve meta-llama/Llama-3.1-8B-Instruct

# client: no dice either
client.chat.completions.create(
    model="meta-llama/Llama-3.1-8B-Instruct",
    messages=[{"role": "user", "content": "Tell me about Richard Feynman"}],
    temperature=0,          # or keep a temperature and pass seed=...
)
`}</Code>
      <p>
        Even then, the promise holds only for the same type of hardware and the same version of the software.
      </p>

      <h2>When does it matter?</h2>
      <ul>
        <li><strong>Usually it does not.</strong> Both answers are equally good. &quot;Different&quot; is not &quot;worse&quot;.</li>
        <li><strong>In tests, change the test.</strong> Checking that a reply matches a saved text word for word will fail at random. Check what matters instead: is the number right, does the JSON parse, does the code run?</li>
        <li><strong>When hunting a bug, you want it on.</strong> Otherwise you cannot tell whether your change or the traffic altered the output.</li>
        <li><strong>In reinforcement learning, it can matter a lot.</strong> The model that writes the practice answers and the model being trained are supposed to be the same. If their numbers differ slightly, training learns from a mismatch.</li>
      </ul>
      <Callout kind="warn" title="Temperature 0 is not a quality setting">
        People often choose temperature 0 to make a model &quot;reliable&quot;. It removes the dice, but as you have seen it does not guarantee the same answer, and it certainly does not guarantee a correct one. A model can be wrong in exactly the same way 1,000 times out of 1,000.
      </Callout>

      <Quiz
        q="You run a model on your own GPU, one request at a time, temperature 0, same software. You send the same prompt 100 times with caching off. What should you expect?"
        choices={["About 8 different answers", "100 different answers", "The same answer nearly every time", "It depends on the time of day"]}
        answer={2}
        explain="With no other traffic, the batch is always just you, so the additions are grouped the same way every time. It is the changing batch, not the GPU, that usually causes the variation."
      />
      <Quiz
        q="Why did all 1,000 answers agree for 102 tokens before splitting?"
        choices={[
          "The GPU makes its first error after about 100 tokens",
          "The tiny differences were there all along, but only at token 103 were two words close enough for them to matter",
          "The KV cache filled up at token 103",
          "The temperature rises during the answer",
        ]}
        answer={1}
        explain="Rounding differences appear from the first token. They change the output only when the top two candidates are nearly tied."
      />

      <Recap items={[
        <>Computer addition rounds after every step, so the grouping of a sum changes its last digits.</>,
        <>The grouping depends on the shape of the work, and that depends on how many other requests share your batch.</>,
        <>A tiny change matters only where two words are nearly tied. After one flip, the answers go separate ways.</>,
        <>Longer answers meet more near-ties, so they are less likely to repeat exactly.</>,
        <>Batch-invariant kernels make answers repeatable on the same hardware and software, at a cost in speed. Most applications should make their tests tolerant instead.</>,
      ]} />
      <p>
        That ends the lesson on sharing one GPU. You now know why a batch is nearly free, how people join and leave it, how long prompts are cut up, who goes first, and why your
        neighbours can change your answer.
      </p>

      <Figure title="Sometimes it matters, mostly it does not" caption="Four situations and what to do in each."><DoesItMatter /></Figure>
      <p>Next: <em>Fragmentation and PagedAttention</em>, because what limits the batch is room for everybody&apos;s KV cache, and that room is easy to waste.</p>
    </>
  );
}
