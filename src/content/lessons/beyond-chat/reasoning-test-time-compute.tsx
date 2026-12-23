"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Label, Slider, Code, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, Tex,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Same question, two kinds of model: what the GPU actually does.
 * ------------------------------------------------------------------------- */
function TwoAnswers() {
  const [mode, setMode] = useState<"chat" | "reason">("reason");
  const [ms, setMs] = useState(20);
  const prompt = 200, answer = 250, think = mode === "reason" ? 6000 : 0;
  const total = prompt + think + answer;
  const maxTot = 200 + 6000 + 250;
  const W = 600, X0 = 20, sx = (t: number) => (t / maxTot) * W;
  const prefillW = Math.max(sx(prompt), 6);
  const decodeSec = ((think + answer) * ms) / 1000;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "chat", label: "Chat model" }, { value: "reason", label: "Reasoning model" }]} />
      <Svg w={640} h={150} label="Tokens read and written for one question by a chat model and by a reasoning model">
        <rect x={X0} y={20} width={12} height={12} rx={3} fill={palette.blue} fillOpacity={0.5} /><Label x={X0 + 18} y={30} anchor="start" size={11}>prompt (prefill)</Label>
        <rect x={X0 + 130} y={20} width={12} height={12} rx={3} fill={palette.plum} fillOpacity={0.5} /><Label x={X0 + 148} y={30} anchor="start" size={11}>thinking tokens (decode, hidden or shown)</Label>
        <rect x={X0 + 410} y={20} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.7} /><Label x={X0 + 428} y={30} anchor="start" size={11}>answer (decode)</Label>
        <motion.rect x={X0} y={56} height={40} rx={4} fill={palette.blue} fillOpacity={0.5} stroke={palette.blue} initial={false} animate={{ width: prefillW }} />
        <motion.rect y={56} height={40} rx={4} fill={palette.plum} fillOpacity={0.45} stroke={palette.plum} initial={false}
          animate={{ x: X0 + prefillW + 1, width: Math.max(sx(think) - 1, 0), opacity: think ? 1 : 0 }} transition={{ duration: 0.6 }} />
        <motion.rect y={56} height={40} rx={4} fill={palette.clay} fillOpacity={0.7} stroke={palette.clay} initial={false}
          animate={{ x: X0 + prefillW + sx(think) + 1, width: Math.max(sx(answer), 6) }} transition={{ duration: 0.6 }} />
        {think > 0 && <Label x={X0 + prefillW + sx(think) / 2} y={81} size={12} tone="ink" bold>6,000 thinking tokens</Label>}
        <Label x={X0} y={120} anchor="start" size={12} tone="ink">{`${total.toLocaleString("en-US")} tokens in total, ${(think + answer).toLocaleString("en-US")} of them written one at a time`}</Label>
        <Label x={X0} y={142} anchor="start" size={11}>tokens →  (bar length is to scale)</Label>
      </Svg>
      <div className="mt-3"><Slider label="Time per decode step" value={ms} min={5} max={50} onChange={setMs} format={(v) => `${v} ms`} /></div>
      <Stats items={[
        ["Tokens written", (think + answer).toLocaleString("en-US")],
        ["Time writing", `${decodeSec.toFixed(decodeSec < 10 ? 1 : 0)} s`],
        ["Output vs chat", `${((think + answer) / answer).toFixed(0)}×`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Accuracy vs thinking budget (illustrative curve, log x axis).
 * ------------------------------------------------------------------------- */
const acc = (b: number) => 0.12 + 0.68 / (1 + Math.exp(-(Math.log2(b) - Math.log2(2500)) / 1.1));
function BudgetCurve() {
  const [e, setE] = useState(11); // log2 of budget
  const b = 2 ** e;
  const W = 600, H = 230, L = 50, R = 20, T = 20, B = 40;
  const xs = (lb: number) => L + ((lb - 7) / (15 - 7)) * (W - L - R);
  const ys = (a: number) => T + (1 - a) * (H - T - B);
  const pts = Array.from({ length: 81 }, (_, i) => 7 + i * 0.1).map((lb) => `${xs(lb).toFixed(1)},${ys(acc(2 ** lb)).toFixed(1)}`).join(" ");
  const ticks = [128, 512, 2048, 8192, 32768];
  return (
    <div>
      <Svg w={W} h={H} label="Illustrative curve: accuracy on hard problems rises with the thinking budget, then flattens">
        {[0, 0.25, 0.5, 0.75, 1].map((a) => (
          <g key={a}><line x1={L} x2={W - R} y1={ys(a)} y2={ys(a)} stroke={palette.line} strokeOpacity={0.4} />
            <Label x={L - 6} y={ys(a) + 4} anchor="end" size={11}>{`${a * 100}%`}</Label></g>
        ))}
        {ticks.map((t) => <Label key={t} x={xs(Math.log2(t))} y={H - B + 16} size={11}>{t >= 1024 ? `${t / 1024}k` : String(t)}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 4} size={11}>thinking tokens per problem (log scale: each tick is ×4)</Label>
        <polyline points={pts} fill="none" stroke={palette.plum} strokeWidth={2.2} />
        <motion.line x1={0} x2={0} y1={T} y2={H - B} stroke={palette.muted} strokeDasharray="4 4" initial={false} animate={{ x: xs(e) }} />
        <motion.circle r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: xs(e), cy: ys(acc(b)) }} />
      </Svg>
      <div className="mt-3"><Slider label="Thinking budget" value={e} min={7} max={15} step={0.5} onChange={setE} format={(v) => { const k = 2 ** v / 1024; return `${k < 1 ? Math.round(2 ** v) : k < 10 ? k.toFixed(1) + "k" : Math.round(k) + "k"} tok`; }} /></div>
      <Stats items={[
        ["Accuracy (illustrative)", `${(acc(b) * 100).toFixed(0)}%`],
        ["Decode time at 20 ms/token", `${((b * 20) / 1000).toFixed(0)} s`],
        ["Accuracy per doubling", `+${((acc(b * 2) - acc(b)) * 100).toFixed(1)} pts`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Longer vs wider: sequential thinking, majority vote, verifier.
 * ------------------------------------------------------------------------- */
const SAMPLES = [
  { ans: "42", ok: true, len: 0.62 }, { ans: "38", ok: false, len: 0.48 }, { ans: "42", ok: true, len: 0.8 },
  { ans: "42", ok: true, len: 0.55 }, { ans: "40", ok: false, len: 0.7 },
];
function Wider() {
  const steps = [
    { title: "One prompt", text: "The question is read once (prefill). Its KV cache can be shared by every sample that follows: this is prefix caching inside a single request." },
    { title: "Five samples in parallel", text: "The server starts five independent chains of thought from the same prompt. Sampling with temperature makes each one take a different path. They run in the same decode batch, so each step reads the weights once for all five." },
    { title: "Each chain ends with an answer", text: "Chains have different lengths. Three of them reach 42, the others 38 and 40. Any single chain is right only 3 times in 5." },
    { title: "Majority vote", text: "Self-consistency: count the final answers and return the most common one. Wrong answers tend to scatter; right answers tend to agree. The vote returns 42." },
    { title: "Or ask a verifier", text: "Best-of-N: a separate scoring model (a reward model or verifier) rates every chain, and the best-rated one wins. Better verifiers make 'wider' pay off more, at the price of running the verifier too." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={250} label="Five reasoning samples from one prompt, then a majority vote">
        <rect x={10} y={100} width={80} height={46} rx={8} fill={palette.blue} fillOpacity={0.18} stroke={palette.blue} />
        <Label x={50} y={127} size={12} tone="ink" bold>prompt</Label>
        <motion.g animate={{ opacity: s === 0 ? 1 : 0 }}>
          <Label x={110} y={118} anchor="start" size={12} tone="ink">prefilled once</Label>
          <Label x={110} y={136} anchor="start" size={11}>its KV cache will be shared by every sample</Label>
        </motion.g>
        {SAMPLES.map((smp, i) => {
          const y = 22 + i * 44;
          const len = 330 * smp.len;
          const show = s >= 1;
          const done = s >= 2;
          const tone: Tone = s >= 3 ? (smp.ok ? "sage" : "clay") : "plum";
          return (
            <g key={i}>
              <motion.path d={`M 90 123 C 110 123, 100 ${y + 10}, 120 ${y + 10}`} fill="none" stroke={palette.line} strokeWidth={1.4} animate={{ opacity: show ? 1 : 0 }} />
              <motion.rect x={120} y={y} height={20} rx={4} fill={palette.plum} fillOpacity={0.35} stroke={palette.plum}
                initial={false} animate={{ width: show ? (done ? len : len * 0.45) : 0 }} transition={{ duration: 0.6, delay: i * 0.05 }} />
              <motion.g animate={{ opacity: done ? 1 : 0 }}>
                <rect x={128 + len} y={y - 2} width={44} height={24} rx={6} fill={palette[tone]} fillOpacity={0.25} stroke={palette[tone]} />
                <Label x={150 + len} y={y + 15} size={12} tone="ink" bold>{smp.ans}</Label>
              </motion.g>
              {s === 4 && <Label x={190 + len} y={y + 15} anchor="start" size={11} tone={smp.ok ? "sage" : "muted"}>{`score ${smp.ok ? (0.7 + i * 0.05).toFixed(2) : (0.2 + i * 0.04).toFixed(2)}`}</Label>}
            </g>
          );
        })}
        <motion.g animate={{ opacity: s === 3 ? 1 : 0 }}>
          <rect x={500} y={96} width={110} height={56} rx={10} fill={palette.sage} fillOpacity={0.18} stroke={palette.sage} />
          <Label x={555} y={118} size={12} tone="ink" bold>vote: 42</Label>
          <Label x={555} y={137} size={11}>3 of 5 agree</Label>
        </motion.g>
        <Label x={310} y={244} size={11}>{s === 0 ? "" : "bar length = tokens in that chain of thought"}</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Majority vote vs perfect verifier, exact binomial math.
 * ------------------------------------------------------------------------- */
function binom(n: number, k: number) { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; }
function majority(p: number, n: number) {
  let s = 0;
  for (let k = Math.floor(n / 2) + 1; k <= n; k++) s += binom(n, k) * p ** k * (1 - p) ** (n - k);
  return s;
}
function VoteMath() {
  const [p, setP] = useState(0.6);
  const [n, setN] = useState(9);
  const vote = majority(p, n);
  const oracle = 1 - (1 - p) ** n;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="One chain is right" value={p} min={0.2} max={0.9} step={0.05} onChange={setP} format={(v) => `${(v * 100).toFixed(0)}%`} />
        <Slider label="Samples (N)" value={n} min={1} max={63} step={2} onChange={setN} />
      </div>
      <div className="mt-4">
        <Bars max={1} format={(v) => `${(v * 100).toFixed(0)}%`} items={[
          { label: "One chain", value: p, tone: "plum" },
          { label: `Majority of ${n} (strict majority must be right)`, value: vote, tone: "sage" },
          { label: `Best of ${n} with a perfect verifier (any chain right)`, value: oracle, tone: "teal", note: "The ceiling: real verifiers sit between the vote and this line." },
        ]} />
      </div>
      <Stats items={[["Decode tokens vs one chain", `${n}×`], ["Weight reads per step", "1× (batched)"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. KV cache memory map: how many long thinkers fit on one GPU.
 * ------------------------------------------------------------------------- */
function MemoryMap() {
  const [ctxK, setCtxK] = useState(2);
  const GB = 1e9;
  const weights = 16 * GB, hbm = 80 * GB, reserve = 4 * GB;
  const perTok = 128 * 1024;
  const perSeq = perTok * ctxK * 1024;
  const free = hbm - weights - reserve;
  const seqs = Math.floor(free / perSeq);
  const cols = 40, rows = 8, cells = cols * rows; // 320 cells, each 0.2 GB
  const cellBytes = hbm / cells;
  const wCells = Math.round(weights / cellBytes), rCells = Math.round(reserve / cellBytes);
  const kvCells = Math.round((seqs * perSeq) / cellBytes);
  const stepBytes = weights + seqs * perSeq; // a full-batch decode step reads weights + every sequence's KV (worst case: all at full length)
  const stepMs = (stepBytes / 3.35e12) * 1000;
  const tps = seqs / (stepMs / 1000);
  const cs = 14.5;
  return (
    <div>
      <Svg w={620} h={190} label="Memory map of an 80 GB GPU: weights, reserve, and KV cache slots for sequences">
        {Array.from({ length: cells }).map((_, i) => {
          const r = Math.floor(i / cols), c = i % cols;
          const tone: Tone | null = i < wCells ? "blue" : i < wCells + rCells ? "line" : i < wCells + rCells + kvCells ? "clay" : null;
          return <motion.rect key={i} x={20 + c * cs} y={20 + r * cs} width={cs - 2} height={cs - 2} rx={2} initial={false}
            animate={{ fill: tone ? palette[tone] : palette.sunken, fillOpacity: tone ? (tone === "clay" ? 0.6 : 0.45) : 1 }} transition={{ duration: 0.3 }} />;
        })}
        <rect x={20} y={150} width={12} height={12} rx={2} fill={palette.blue} fillOpacity={0.45} /><Label x={38} y={160} anchor="start" size={11}>weights 16 GB</Label>
        <rect x={150} y={150} width={12} height={12} rx={2} fill={palette.line} fillOpacity={0.45} /><Label x={168} y={160} anchor="start" size={11}>activations, reserve</Label>
        <rect x={310} y={150} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.6} /><Label x={328} y={160} anchor="start" size={11}>KV cache of live sequences</Label>
        <Label x={20} y={182} anchor="start" size={11}>each square ≈ 0.25 GB of an 80 GB H100 · Llama 3 8B in FP16, 128 KiB of KV per token</Label>
      </Svg>
      <div className="mt-3"><Slider label="Tokens per sequence" value={ctxK} min={1} max={32} onChange={setCtxK} format={(v) => `${v}k`} /></div>
      <Stats items={[
        ["Sequences that fit", String(seqs)],
        ["KV per sequence", `${(perSeq / 2 ** 30).toFixed(2)} GiB`],
        ["One decode step", `≈ ${stepMs.toFixed(0)} ms`],
        ["GPU output rate", `≈ ${fmt(tps)} tok/s`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Tokens per answer, chat to heavy reasoning.
 * ------------------------------------------------------------------------- */
function CostLadder() {
  const [ms, setMs] = useState(2.5);
  const rows: { label: string; tok: number; tone: Tone }[] = [
    { label: "Chat answer", tok: 300, tone: "clay" },
    { label: "Short reasoning (low effort)", tok: 2000, tone: "plum" },
    { label: "Long reasoning (high effort)", tok: 20000, tone: "plum" },
    { label: "Best-of-16, long reasoning", tok: 320000, tone: "ochre" },
  ];
  return (
    <div>
      <Bars log format={(v) => `${fmt(v)} tok`} items={rows.map((r) => ({
        label: r.label, value: r.tok, tone: r.tone, note: `≈ ${((r.tok * ms) / 1000).toFixed(r.tok * ms < 10000 ? 1 : 0)} GPU-seconds of decode`,
      }))} />
      <div className="mt-4"><Slider label="GPU-ms per token" value={ms} min={0.5} max={10} step={0.5} onChange={setMs} format={(v) => `${v} ms`} /></div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Ask a chat model a hard maths question and it starts answering at once. Ask a <strong>reasoning model</strong> (OpenAI&apos;s o-series,
        DeepSeek-R1, Claude or Gemini with extended thinking, Qwen3 in thinking mode) and it first writes a long private draft: it tries an approach,
        checks it, backs up, tries another. Only then does it write the answer. That draft can be thousands of tokens long. This chapter
        explains why spending more tokens makes a model smarter, the ways you can spend them, and what all that writing does to a serving system
        that was built around short answers.
      </p>

      <h2>Thinking is writing tokens</h2>
      <p>
        A language model has no hidden scratchpad. Each token it writes costs one forward pass, a fixed amount of work (about
        2 × parameters FLOPs, from <em>Parameter and FLOP budget</em>), and the only way it can &quot;think more&quot; about a problem is to write more tokens.
        Every intermediate result it writes goes into the context, where later tokens can read it through attention. A reasoning model has been trained, usually with
        reinforcement learning (try many answers, reward the ones that turn out right), to use this: to write out its working before committing to an answer.
      </p>
      <p>Take one question, a 200-token prompt and a 250-token answer, and compare the two models:</p>
      <Figure title="Thinking first makes the answer much longer" caption="Switch between the two models, then change the time per decode step. The prompt barely changes; the decode work grows about 25-fold. Token counts are illustrative.">
        <TwoAnswers />
      </Figure>
      <p>
        Recall from <em>Prefill vs decode</em> that the prompt is read in one parallel pass, while every output token is a separate step. A reasoning
        model moves almost all of its work into the slow, one-at-a-time phase. At 20 ms per step, the 6,250 tokens above take about two minutes
        to write. This is the mirror image of the agent in the last chapter: agents are <em>read</em>-heavy, reasoning models are <em>write</em>-heavy.
      </p>
      <Analogy title="Scratch paper">
        <p>
          A student solving a hard problem in their head will often get it wrong; the same student with scratch paper does better, because each
          line they write is a result they no longer have to hold in mind. The thinking tokens are the scratch paper. The analogy holds in one more
          way: the paper costs nothing to read back, but every line takes time to write. It breaks in another: the student can think silently
          between lines, and the model cannot. All of its thinking happens one token at a time.
        </p>
      </Analogy>

      <h2>Why thinking longer helps: test-time compute</h2>
      <p>
        For years the main way to make a model better was to make it bigger or train it longer: spend more compute <em>before</em> deployment.
        Reasoning models add a second dial: spend more compute <strong>at test time</strong>, per question. OpenAI&apos;s o1 announcement (2024)
        showed accuracy on competition maths rising steadily as the thinking budget grew on a log scale. DeepSeek&apos;s R1 paper (2025) shows
        the same thing emerging during training: as reinforcement learning rewarded correct answers, the model&apos;s responses grew longer on
        their own, and its pass rate on the AIME 2024 maths competition rose from 15.6% to 71.0% (DeepSeek-R1-Zero). The final R1 model scores
        79.8%. The paper allows up to 32,768 generated tokens per answer when evaluating.
      </p>
      <Figure title="Each doubling buys less" caption="Drag the budget along the log axis. Each doubling of thinking costs twice the decode time but buys less accuracy than the last. The curve's shape is illustrative, not a specific model's.">
        <BudgetCurve />
      </Figure>
      <p>
        The curve has two lessons. First, more thinking really helps on hard problems, which is why it is worth the cost. Second, returns
        diminish: going from 8k to 16k tokens doubles the cost of a question and may add only a few points. On an easy question
        (&quot;what is the capital of France?&quot;) the curve is flat from the start, and every thinking token is wasted. That is why
        products expose a <strong>reasoning effort</strong> or <strong>thinking budget</strong> setting, and why the best systems try to decide per
        question how much to think.
      </p>
      <Picture>
        <p>
          Picture a dial on every request labelled <em>tokens of thought</em>. Turning it up buys accuracy on hard questions at a price that is paid
          entirely in decode steps: memory-bound, sequential, and holding a growing KV cache the whole time.
        </p>
      </Picture>

      <h2>Longer or wider: two ways to spend the budget</h2>
      <p>
        There are two basic ways to spend more compute on one question. <strong>Sequential</strong>: let one chain of thought run longer, so the model
        can check and revise its own work. <strong>Parallel</strong>: sample several independent chains and pick among their answers. Parallel
        sampling is older; <Term tip="Wang et al., 2022: sample many chains of thought and take the most common final answer.">self-consistency</Term> showed in
        2022 that a majority vote over sampled chains of thought beats a single chain on maths benchmarks.
      </p>
      <Figure title="Try several chains and vote" caption="Step through one question answered five ways at once. Notice that the prompt is read once, and that the vote does not need to know which chain is right.">
        <Wider />
      </Figure>
      <p>
        How much does a vote help? If each chain is right with probability <Tex>p</Tex> and you need a strict majority of <Tex>N</Tex> chains to be
        right, you can count the ways. Take three chains, each right 60% of the time. All three are right with probability 0.6³ = 0.216.
        Exactly two are right with probability 3 × 0.6² × 0.4 = 0.432. Together the vote is right 64.8% of the time, a little better than one chain. A verifier that could recognise a correct chain perfectly would do even better:
        it fails only when <em>every</em> chain is wrong, with probability <Tex>{"(1-p)^N"}</Tex>.
      </p>
      <Figure title="Voting helps only when most chains are right" caption="Set how often one chain is right and how many you sample. Notice that voting helps a lot when p is above 50% and hurts when it is below, while a perfect verifier helps either way.">
        <VoteMath />
      </Figure>
      <p>
        Real results match the picture. DeepSeek-R1-Zero&apos;s AIME score rises from 71.0% with one sample to 86.7% with a majority vote over 64.
        Snell and colleagues (2024) studied how to split a fixed budget between longer and wider and found that choosing the strategy per question
        (more revision for easier questions, more search for harder ones) was over 4× more efficient than plain best-of-N, and that on problems where
        a small model already succeeds sometimes, extra test-time compute could beat a model 14× larger at equal FLOPs.
      </p>
      <Callout kind="note" title="Tree search">
        Between the two extremes sit search methods: sample several partial chains, score each step with a <em>process reward model</em>, keep the
        promising branches and extend them. To a serving engine they look like many sequences that share long, branching prefixes, which is exactly the
        case the radix tree in <em>Prefix and radix caching</em> was built for.
      </Callout>

      <h2>What long thinking does to the server</h2>
      <p>
        Now connect this to the hardware. Recall from <em>Why decode is memory-bound</em> that one decode step reads all the weights from HBM to
        produce one token per sequence, and from <em>Why batching works</em> that the fix is to decode many sequences together so one weight read
        serves all of them. Reasoning breaks that fix in a sneaky way. Each sequence also carries a KV cache that grows by one token every step, and
        a 20,000-token chain of thought has a 20,000-token cache. Memory fills up with KV instead of sequences.
      </p>
      <p>
        Work it through for Llama 3 8B on one 80 GB H100. The weights take 16 GB; leave about 4 GB for activations, which leaves about 60 GB for
        KV cache. At 128 KiB per token, that is room for roughly 450,000 tokens. Shared among 2,000-token chats, it holds about 220 sequences.
        Shared among 32,000-token reasoning traces, it holds only about 13.
      </p>
      <Figure title="Long thoughts push other users out" caption="Drag the tokens per sequence from chat length to reasoning length. Watch the batch shrink and the GPU's total output rate collapse: each step still reads about the whole memory, but serves fewer sequences. Assumes every sequence is at full length and 3.35 TB/s.">
        <MemoryMap />
      </Figure>
      <p>
        The step time hardly changes, because a full GPU reads about the same number of bytes per step whether they are weights shared by 200 users
        or KV caches belonging to 13. What collapses is how many tokens each step produces. In roofline terms, the KV reads have arithmetic intensity
        of about 1 FLOP per byte no matter the batch: they cannot be amortised, because each cache belongs to one sequence.
        This is why a reasoning token tends to cost more than a chat token on the same hardware, and why reasoning traffic pushes engines towards
        the KV-saving tools of Parts D and E: grouped-query and latent attention, FP8 or 4-bit KV caches, and offloading.
      </p>
      <Figure title="How long thinking multiplies the bill" caption="Change the GPU-milliseconds each token costs (a whole GPU's time divided by tokens per second). The log axis hides how big the gaps are: the last bar is 1,000 times the first.">
        <CostLadder />
      </Figure>

      <h2>Serving tricks that matter more for reasoning</h2>
      <p>None of these are new, but each one pays off more when answers are thousands of tokens long:</p>
      <ul>
        <li>
          <strong>Speculative decoding</strong> (<em>Draft and verify</em>). Long decode is exactly the memory-bound, sequential phase it speeds up,
          and chains of thought are full of predictable phrasing (&quot;Wait, let me check&quot;) that a draft model guesses well.
        </li>
        <li>
          <strong>Prefix sharing for parallel samples.</strong> Asking for <Tex>N</Tex> samples should prefill the prompt once and let all of them
          point at the same KV blocks (copy-on-write in <em>Fragmentation and PagedAttention</em>). vLLM does this for the <code>n</code> parameter.
        </li>
        <li>
          <strong>Separating the thinking from the answer.</strong> Models mark their reasoning with special tokens (DeepSeek-R1 uses{" "}
          <code>&lt;think&gt;…&lt;/think&gt;</code>). The engine can parse it out, stream it separately, hide it, or stop it at a budget.
        </li>
        <li>
          <strong>Budgets and early stopping.</strong> The cheapest thinking token is the one not written. APIs let the caller cap it, and
          engines can stop parallel samples early once enough of them agree.
        </li>
        <li>
          <strong>Scheduling for long outputs.</strong> A request that will decode for two minutes occupies a batch slot and a growing slice of KV
          memory the whole time. Schedulers must not admit more than will fit when every trace grows (or they will have to preempt), and latency
          targets shift from time-to-first-token to total time-to-answer.
        </li>
      </ul>
      <Code title="Serving a reasoning model with vLLM, and asking for 8 samples">{`
# server: parse <think>...</think> into a separate field of the response
vllm serve deepseek-ai/DeepSeek-R1-Distill-Qwen-7B \\
    --reasoning-parser deepseek_r1 \\
    --max-model-len 32768

# client (OpenAI-compatible API)
from openai import OpenAI
client = OpenAI(base_url="http://localhost:8000/v1", api_key="none")
resp = client.chat.completions.create(
    model="deepseek-ai/DeepSeek-R1-Distill-Qwen-7B",
    messages=[{"role": "user", "content": "How many primes are below 100?"}],
    n=8,                 # 8 chains, one shared prompt prefill
    max_tokens=16000,    # the thinking budget, in effect
    temperature=0.6,
)
answers = [c.message.content for c in resp.choices]   # then vote
`}</Code>
      <p>
        Hosted APIs expose the same dial in friendlier forms: OpenAI&apos;s <code>reasoning_effort</code> (low, medium, high) and Anthropic&apos;s
        extended thinking with a <code>budget_tokens</code> limit. Either way, thinking tokens are billed as output tokens, the expensive kind,
        which reflects the decode cost you saw above.
      </p>

      <Callout kind="warn" title="Simplifications">
        The accuracy curve is illustrative; real curves depend on the model and the task, and models sometimes &quot;overthink&quot;, getting worse
        with very long traces. The memory map assumes every sequence sits at full length; real batches mix lengths, so the average context is what
        matters. The vote figure treats chains as independent, but samples from one model share its blind spots, so real gains are smaller.
      </Callout>
      <Callout>
        Reasoning trades <strong>decode steps</strong> for accuracy. Decode steps are memory-bound, and long ones drag a growing KV cache behind
        them, so the cost of a thought is paid mostly in HBM capacity and bandwidth, not in FLOPs.
      </Callout>

      <Quiz
        q="A GPU serving 2,000-token chats reaches a high total output rate. Switching to 30,000-token reasoning traces on the same model, the time per decode step stays about the same but total throughput drops more than tenfold. Why?"
        choices={[
          "Long contexts make each FLOP slower",
          "The KV cache of each long trace uses memory that would have held many more sequences, so each step serves far fewer of them",
          "Reasoning models have more parameters",
          "Prefill takes longer for reasoning prompts",
        ]}
        answer={1}
        explain="The step still reads roughly the whole memory, but now most of it is per-sequence KV cache that cannot be shared. Fewer sequences per step means fewer tokens per step."
      />
      <Quiz
        q="Each sampled chain of thought gets the right answer 40% of the time. What happens to accuracy if you take a strict majority vote over many chains?"
        choices={["It rises towards 100%", "It falls towards 0%", "It stays at 40%", "It rises to exactly 50%"]}
        answer={1}
        explain="If a single chain is right less than half the time, more votes make the wrong side more likely to win a strict majority. (Plurality voting can still help when wrong answers scatter across many values, which is why self-consistency works in practice.) A verifier that recognises correct chains avoids this trap."
      />

      <Recap items={[
        <>A model can only think by writing tokens; reasoning models are trained to write long chains of thought before they answer.</>,
        <>Test-time compute is a second scaling dial: more thinking buys accuracy on hard problems, with diminishing returns per doubling.</>,
        <>Budgets can go longer (one chain revises itself) or wider (many chains, then a vote or a verifier); the best split depends on the question.</>,
        <>Thinking is decode: sequential and memory-bound, and each trace&apos;s growing KV cache crowds other sequences out of the batch.</>,
        <>Speculative decoding, prefix sharing for parallel samples, KV compression, budgets and length-aware scheduling all pay off more for reasoning traffic.</>,
      ]} />
      <p>Next: <em>Making images: diffusion models</em>, which turn the picture round again: a few dozen big steps limited by arithmetic, instead of thousands of small ones limited by memory.</p>
    </>
  );
}
