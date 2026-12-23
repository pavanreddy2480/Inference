"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette, DataTable, Code, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { GreenDashboard, SwapTheOrder } from "@/components/figures/serving";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. Two distributions and the KL divergence between them.
 * ------------------------------------------------------------------------- */
const WORDS = ["Paris", "Lyon", "the", "a"];
const P = [0.8, 0.1, 0.06, 0.04];
const NOISE = [-1, 0.9, 0.5, 0.7];
function KL() {
  const [d, setD] = useState(4);
  const w = P.map((p, i) => p * Math.exp(NOISE[i] * d * 0.12)), z = w.reduce((a, b) => a + b, 0), Q = w.map((v) => v / z);
  const kl = P.reduce((a, p, i) => a + p * Math.log(p / Q[i]), 0);
  const best = Q.indexOf(Math.max(...Q));
  return (
    <div>
      <p className="mb-3 text-center text-ink">The capital of France is <span className="text-muted">___</span></p>
      <div className="space-y-3">
        {WORDS.map((t, i) => (
          <div key={t} className="grid grid-cols-[3.5rem_1fr_3rem] items-center gap-2 text-sm">
            <span className="text-ink">{t}</span>
            <div className="space-y-1">
              <div className="h-3 rounded" style={{ width: `${(P[i] * 100).toFixed(1)}%`, background: palette.blue, opacity: 0.7 }} />
              <motion.div className="h-3 rounded" style={{ background: palette.clay, opacity: 0.7 }} initial={false} animate={{ width: `${(Q[i] * 100).toFixed(1)}%` }} />
            </div>
            <span className="text-right font-mono text-xs leading-4 text-muted">{(P[i] * 100).toFixed(0)}%<br />{(Q[i] * 100).toFixed(0)}%</span>
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted">Blue: original model. Terracotta: faster model.</p>
      <div className="mt-3"><Slider label="Damage from speeding up" value={d} min={0} max={14} onChange={setD} /></div>
      <Stats items={[["KL divergence", kl.toFixed(3)], ["Top word", WORDS[best]], ["Top word unchanged?", best === 0 ? "yes" : "no"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Published scores: Kurtic et al. 2024, Tables 2 and 3.
 * ------------------------------------------------------------------------- */
const TESTS = {
  v1: { n: "General tests", d: { "8B": [74.06, 73.55, 74.29, 73.11], "70B": [84.4, 84.16, 84.29, 84.0], "405B": [86.79, 86.89, 86.2, 86.78] } },
  v2: { n: "Harder tests", d: { "8B": [27.6, 27.9, 28.0, 26.5], "70B": [41.7, 41.7, 40.5, 40.6], "405B": [48.7, 48.7, 47.9, 48.2] } },
  he: { n: "Writing code", d: { "8B": [67.3, 67.3, 67.1, 67.1], "70B": [79.7, 80.0, 78.7, 80.5], "405B": [86.8, 87.0, 86.9, 85.1] } },
};
function Published() {
  const [t, setT] = useState<keyof typeof TESTS>("v1");
  const [m, setM] = useState<"8B" | "70B" | "405B">("8B");
  const r = TESTS[t].d[m];
  return (
    <div>
      <div className="space-y-2">
        <Choice value={t} onChange={setT} options={(Object.keys(TESTS) as (keyof typeof TESTS)[]).map((k) => ({ value: k, label: TESTS[k].n }))} />
        <Choice label="Llama 3.1" value={m} onChange={setM} options={(["8B", "70B", "405B"] as const).map((v) => ({ value: v, label: v }))} />
      </div>
      <div className="mt-4">
        <Bars max={100} format={(v) => v.toFixed(1)} items={["BF16 (original)", "FP8", "INT8", "INT4 weights"].map((l, i) => ({ label: l, value: r[i], tone: (["blue", "sage", "ochre", "clay"] as Tone[])[i], note: i ? `${r[i] >= r[0] ? "+" : "−"}${Math.abs(r[i] - r[0]).toFixed(1)} points` : undefined }))} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Is the drop bigger than the noise?
 * ------------------------------------------------------------------------- */
const SIZES = [100, 164, 500, 1000, 2000, 5000, 14000];
function Noise() {
  const [k, setK] = useState(1);
  const [drop, setDrop] = useState(2);
  const n = SIZES[k], p = 0.8, half = 1.96 * Math.sqrt((p * (1 - p)) / n) * 100;
  const X = (v: number) => +(30 + ((v - 66) / 28) * 540).toFixed(1);
  const row = (c: number, y: number, tone: Tone, name: string) => (
    <g>
      <motion.line y1={y} y2={y} stroke={palette[tone]} strokeWidth={12} strokeOpacity={0.35} strokeLinecap="round" initial={false} animate={{ x1: X(c - half), x2: X(c + half) }} />
      <motion.circle cy={y} r={7} fill={palette[tone]} initial={false} animate={{ cx: X(c) }} />
      <Label x={X(80)} y={y - 16} size={13} tone="ink" bold>{name}: {c.toFixed(1)}%</Label>
    </g>
  );
  const clear = drop > half * Math.SQRT2;
  return (
    <div>
      <Svg w={600} h={172} label="Two scores with their ranges of uncertainty">
        {row(80, 42, "blue", "original")}{row(80 - drop, 106, "clay", "faster")}
        <line x1={30} y1={140} x2={570} y2={140} stroke={palette.line} />
        {[70, 75, 80, 85, 90].map((v) => <Label key={v} x={X(v)} y={160} size={12}>{v}%</Label>)}
      </Svg>
      <div className="space-y-2">
        <Slider label="Questions in the test" value={k} min={0} max={SIZES.length - 1} onChange={setK} format={(i) => SIZES[i].toLocaleString("en-US")} />
        <Slider label="Drop you measured" value={drop} min={0} max={8} step={0.5} onChange={setDrop} format={(v) => `${v.toFixed(1)} pts`} />
      </div>
      <p className="mt-3 text-center text-sm text-soft">Each score is uncertain by about ±{half.toFixed(1)} points. <strong style={{ color: clear ? palette.clay : palette.ochre }}>{clear ? "This drop is larger than chance would explain." : "This drop could easily be luck."}</strong></p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Paired comparison.
 * ------------------------------------------------------------------------- */
function Paired() {
  const [b, setB] = useState(40);
  const [c, setC] = useState(22);
  const z = b + c ? Math.abs(b - c) / Math.sqrt(b + c) : 0;
  const cells: [string, number, Tone][] = [["Both right", 800 - b, "sage"], ["Broke: right before, wrong now", b, "clay"], ["Fixed: wrong before, right now", c, "blue"], ["Both wrong", 200 - c, "muted"]];
  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        {cells.map(([t, v, tone], i) => <div key={t} className="rounded-xl p-3 text-center" style={{ background: tint(tone, i === 1 || i === 2 ? 30 : 12) }}><div className="font-mono text-xl text-ink">{v}</div><div className="text-xs text-soft">{t}</div></div>)}
      </div>
      <div className="mt-4 space-y-2">
        <Slider label="Broke" value={b} min={0} max={100} onChange={setB} />
        <Slider label="Fixed" value={c} min={0} max={100} onChange={setC} />
      </div>
      <Stats items={[["Score change", `${c >= b ? "+" : "−"}${(Math.abs(c - b) / 10).toFixed(1)} pts`], ["Signal: |broke − fixed| ÷ √(broke + fixed)", z.toFixed(1)], ["Verdict", z >= 1.96 ? "real change" : "could be luck"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Small step errors compound.
 * ------------------------------------------------------------------------- */
function Compound() {
  const [n, setN] = useState(20);
  const a = Math.pow(0.99, n), b = Math.pow(0.98, n);
  return (
    <div>
      <Slider label="Steps in the task" value={n} min={1} max={100} onChange={setN} />
      <div className="mt-4"><Bars max={100} format={(v) => `${v.toFixed(0)}%`} items={[
        { label: "Original: 99% right at each step", value: a * 100, tone: "blue" },
        { label: "Faster: 98% right at each step", value: b * 100, tone: "clay" },
      ]} /></div>
      <Stats items={[["Gap per step", "1 point"], ["Gap for the whole task", `${((a - b) * 100).toFixed(0)} points`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The ladder of checks.
 * ------------------------------------------------------------------------- */
const RUNGS: [string, string, Tone][] = [["Same words?", "minutes", "blue"], ["Standard tests", "an hour or so", "ochre"], ["Your own tests", "hours", "plum"], ["A little real traffic", "days", "clay"], ["Everyone", "keep watching", "sage"]];
function Ladder() {
  const steps = [
    { title: "Compare the predictions", text: "Run both models over a few thousand tokens of your own text and compare their next-word chances. A broken kernel, a wrong scale or a bad template shows up here at once." },
    { title: "Run standard tests", text: "Use a handful that cover knowledge, maths, code and instruction following. Compare question by question with the original, on the same engine and settings." },
    { title: "Run your own tests", text: "A few hundred real examples from your application, with a clear rule for right and wrong. This is the check that matters most, and the one people skip." },
    { title: "Try it on a slice of traffic", text: "Send 1 to 5% of requests to the new version (a canary) and compare what users do: retries, complaints, length of replies, refusals." },
    { title: "Roll out, and keep the old one ready", text: "Keep a small set of tests running on a schedule. Engines, drivers and templates change too, and any of them can lower quality without an error message." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <div className="space-y-1.5">
        {RUNGS.map(([t, time, tone], i) => (
          <motion.div key={t} initial={false} animate={{ opacity: i <= s ? 1 : 0.35 }} className="flex items-center justify-between rounded-lg border px-4 py-2.5 text-sm" style={{ marginLeft: `${i * 4}%`, borderColor: i === s ? palette[tone] : palette.line, background: i === s ? tint(tone, 24) : i < s ? tint(tone, 10) : "transparent" }}>
            <strong className="text-ink">{i < s ? "✓ " : ""}{t}</strong><span className="text-muted">{time}</span>
          </motion.div>
        ))}
      </div>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You have spent this part making models cheaper: a smaller memory, fewer bits, fewer weights, fewer steps. Every chapter came with a small print line saying &quot;with little loss in quality&quot;. Now it is your model, your users and your change. The new version is twice as fast. <strong>Is it still good?</strong> This is
        harder to answer than it sounds, because a damaged model does not crash. It goes on writing fluent, confident sentences. They are just wrong a little more often.
      </p>

      <h2>A failure with no error message</h2>
      <p>
        If a web server breaks, you get an error. If a quantized model breaks, you get a polite paragraph with the wrong date in it. Speed dashboards stay green. In fact they look better than ever. The only way to notice is to measure quality on purpose, and to do it <em>before</em> the switch, while you still have the original to compare with.
      </p>

      <Figure title="Everything is green and the answer is wrong" caption="Switch models. The numbers are made up, but the problem is real."><GreenDashboard /></Figure>
      <Analogy title="New glasses">
        <p>
          You try cheaper lenses. Looking at your hand, everything seems fine. The trouble shows only on the small letters at the bottom of the optician&apos;s chart. A few friendly chats with a model are looking at your hand. You need the chart, and it should have the letters <em>you</em> have to read every day.
        </p>
      </Analogy>

      <h2>The quickest check: does it predict the same words?</h2>
      <p>
        You have a big advantage here. You are not asking whether the model is good in general. You are asking whether it still behaves like <strong>the original</strong>, and the original is right there. So feed both the same text and compare the chances they give to the next word. The standard measure of the
        difference is the <strong>KL divergence</strong>, the same one that measured the gap between student and teacher in <em>Knowledge distillation</em>:
      </p>
      <Tex block>{"\\text{KL} = \\sum_{\\text{words}} p \\,\\ln\\frac{p}{q}"}</Tex>
      <p>
        Here <Tex>p</Tex> is the original&apos;s chance for a word and <Tex>q</Tex> is the new model&apos;s. If they agree on everything, each term is ln(1) = 0. A small example: the original says 80% and 20% for two words, the new one says 70% and 30%. Then KL = 0.8 × ln(0.8/0.7) + 0.2 × ln(0.2/0.3) = 0.107 − 0.081 = <strong>0.026</strong>.
      </p>
      <Figure title="The warning rises before the answers change" caption="Increase the damage. The KL rises straight away, long before the top word changes. That is why it is a good early warning. The chances are illustrative.">
        <KL />
      </Figure>
      <p>
        It needs no questions and no answer key, and a few thousand tokens give a steady number in minutes. A close relative is <strong>perplexity</strong>, which you met in <em>Quantization basics</em>. It asks how surprised a model is by real text. KL is the sharper tool for this job, because two models can be equally surprised on average and still
        disagree word by word.
      </p>
      <p>
        One rule: give both models the <em>same text</em> to read. Do not let each write its own answer and compare those. As you will see in <em>Why the same prompt gives different answers</em>, two runs of the same model can part ways after one near-tie (two words with almost equal chances), and that tells you nothing about quality.
      </p>

      <h2>The usual check: can it still do the task?</h2>
      <p>
        KL says how much the model has changed, not whether the change matters. For that, give it work with known answers. Standard tests, called <strong>benchmarks</strong>, cover general knowledge (MMLU), school maths (GSM8K), writing code (HumanEval) and more. One large study by Kurtic and colleagues (2024) ran over 500,000 evaluations on
        quantized Llama 3.1 models:
      </p>
      <Figure title="Most scores barely move" caption="Pick a test and a model size. Most differences are under one point, some go up instead of down, and the small model loses the most at 4 bits. General is Open LLM Leaderboard v1, harder is v2, and code is HumanEval. Scores from the paper's tables.">
        <Published />
      </Figure>
      <p>
        This is good news: well-made quantized models hold up. But look closer. In a few cases the quantized model scores <em>higher</em> than the original. Did throwing away bits make it smarter? Almost certainly not. You are looking at noise, and you must learn to see it before you trust any score.
      </p>

      <h2>Is a two-point drop real?</h2>
      <p>
        A test is a sample. If a model truly gets 80% of all possible questions right and you ask it 164, you may see 77% or 83% by luck alone. The size of that wobble is easy to work out:
      </p>
      <Tex block>{"\\text{uncertainty} \\approx \\pm 1.96 \\sqrt{\\frac{p(1-p)}{n}}"}</Tex>
      <p>
        HumanEval has 164 problems. With <Tex>p</Tex> = 0.8 that gives ±6.1 points. A two-point drop on such a test means nothing. With 14,000 questions, about the size of MMLU, it is ±0.7, and two points is a clear signal. To halve the wobble you need four times as many questions.
      </p>
      <Figure title="Few questions cannot prove a small drop" caption="Set the drop to 2 points and increase the number of questions. The same measurement goes from meaningless to convincing.">
        <Noise />
      </Figure>

      <h2>A sharper way: compare question by question</h2>
      <p>
        There is a trick that gets much more out of the same test. Both models answered the <em>same</em> questions. The hard ones were hard for both and the easy ones easy for both, so those tell you nothing about the change. Look only at the questions where the two models <strong>disagree</strong>.
      </p>
      <p>
        Say that out of 1,000 questions, 40 were right before and wrong now, and 22 went the other way. If the change were harmless, breaks and fixes should come out about even, like coin flips. The strength of the signal is
      </p>
      <Tex block>{"\\frac{|40 - 22|}{\\sqrt{40 + 22}} = \\frac{18}{7.9} \\approx 2.3"}</Tex>
      <p>
        Anything above about 2 is unlikely to be luck. So a drop of 1.8 points on 1,000 questions is probably real. If you had compared only the two totals, you would have called it noise. (Statisticians know this as McNemar&apos;s test.)
      </p>
      <Figure title="Compare the same questions side by side" caption="Change how many answers broke and how many were fixed. The same score change can be a strong signal or a weak one: try 40 and 22, then 90 and 72.">
        <Paired />
      </Figure>
      <p>
        This also gives you something better than a number: a <strong>list of the broken questions</strong>. Read them. Twenty minutes with that list usually tells you more than the score. Are they all maths? All in Hindi? All long?
      </p>

      <h2>What an average hides</h2>
      <p>
        Optimizations rarely hurt everything evenly. They hurt whatever was already fragile: rare languages, long documents, exact formats, long chains of reasoning. An average over many easy questions buries all of that. The last one is worth seeing in numbers, because small errors multiply:
      </p>
      <Figure title="Small losses add up over many steps" caption="A loss of one point per step sounds like nothing. Drag the number of steps to see what an agent or a long reasoning chain makes of it. Assumes any wrong step ruins the task.">
        <Compound />
      </Figure>
      <p>So choose your tests to match what you changed:</p>
      <DataTable head={["You changed", "Main risk", "Test this first"]} rows={[
        ["Weights to FP8 or INT8", "Low; outliers in activations", "KL, plus one general test"],
        ["Weights to 4 bits or fewer", "Rare knowledge, maths, small models", "Maths, code, other languages, question by question"],
        ["KV cache to fewer bits, or dropping entries", "Forgetting details far back", "Finding facts in long documents"],
        ["Pruning or a distilled student", "Whole skills can go missing", "Everything you care about; treat it as a new model"],
        ["Speculative decoding", "None in theory; bugs in practice", "KL should be almost zero. If it is not, something is broken"],
        ["Engine version, kernels, chat template", "Silent mistakes", "KL and a fixed set of prompts, at every upgrade"],
      ]} />

      <h2>When there is no answer key</h2>
      <p>
        &quot;Write a friendly email&quot; has no single right answer. Then you compare instead of marking: show two replies side by side and ask which is better. People do this best. A strong language model can do it cheaply, with two precautions. Judges tend to favour the reply they see first, so <strong>show every pair in both orders</strong>.
        They also tend to favour longer replies, so check the lengths. If the new version wins about half the time, the two are as good as each other, and that is exactly the result you hope for.
      </p>

      <Figure title="Show every pair in both orders" caption="This judge likes whatever it sees first. The percentages are made up."><SwapTheOrder /></Figure>

      <h2>Putting it together: a ladder of checks</h2>
      <p>Go from cheap to expensive, and stop at the first failure. There is no point in running a day of tests on a model whose predictions are already wrong.</p>
      <Figure title="Start with cheap checks, end with real users" caption="Step up the ladder. Each rung costs more time than the one before and catches problems the lower rungs miss.">
        <Ladder />
      </Figure>
      <Code title="Rung 2: the same test on both versions, saving each answer for a paired comparison">{`
pip install "lm_eval[vllm]"

# --log_samples keeps every answer, not only the score
for m in my-org/model-bf16 my-org/model-int4; do
  lm_eval --model vllm \\
      --model_args pretrained=$m,gpu_memory_utilization=0.85 \\
      --tasks gsm8k,ifeval \\
      --apply_chat_template \\
      --batch_size auto \\
      --log_samples --output_path results/
done
`}</Code>
      <Callout kind="warn" title="Decide what is acceptable before you look">
        Write the rule down first, for example: &quot;no more than 1 point lost on maths, no real drop on our own tests, no broken JSON&quot;. After you have seen that the new model is twice as fast, every drop starts to look acceptable.
      </Callout>
      <Picture>
        <p>
          Quality checking is a <strong>set of sieves</strong>, from coarse to fine. KL catches wreckage. Benchmarks catch lost skills. Your own tests catch what your users will notice. Real traffic catches what you did not think of.
        </p>
      </Picture>
      <Callout>
        Never ask &quot;is this model good?&quot; Ask &quot;<strong>is it different from the original in a way my users would notice?</strong>&quot; That question has a cheap answer, because you have the original to compare with.
      </Callout>

      <Quiz
        q="After quantizing, your score on a 164-question coding test goes from 80% to 78%. What should you conclude?"
        choices={["The model lost 2% of its coding skill", "Nothing yet: the test is too small to detect a change that size", "The quantized model is broken", "The test must have been run wrongly"]}
        answer={1}
        explain="The uncertainty on 164 questions at 80% is about ±6 points. Use more questions, or compare question by question and count breaks against fixes."
      />
      <Quiz
        q="You turn on speculative decoding and the KL against the original jumps from near zero to 0.3. What does that suggest?"
        choices={["That is the normal price of speculation", "The draft model is too small", "There is a bug, because speculative decoding should not change the predictions", "The prompt set is too easy"]}
        answer={2}
        explain="Correct speculative decoding gives exactly the target model's distribution (see Draft and verify). A poor draft model makes it slower, not different. A large change means that something is implemented or configured wrongly."
      />

      <Recap items={[
        <>A damaged model does not crash. It stays fluent and gets things wrong a little more often, so quality must be measured on purpose.</>,
        <>First compare next-word chances with the original on the same text (KL). It is fast and catches broken setups.</>,
        <>A score is a sample: about ±6 points at 164 questions, ±0.7 at 14,000. Do not react to noise.</>,
        <>Compare question by question, count breaks against fixes, and read the ones that broke.</>,
        <>Averages hide damage in long contexts, rare languages, strict formats and many-step tasks. Test what your change puts at risk, and what your users do.</>,
      ]} />
      <p>You now have a smaller, faster model, and a way to prove that it is still good. What remains is to put it to work somewhere small.</p>
      <p>Next: <em>Small chips and big chips</em>, because on a robot, a phone or a laptop you need every one of these savings at once.</p>
    </>
  );
}
