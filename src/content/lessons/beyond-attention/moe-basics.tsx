"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt, DataTable, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. One token through a 4-expert layer, top-2, with numbers.
 * ------------------------------------------------------------------------- */
const SC = [1, 3, 0, 2];
const OUTS = [[9, 9], [4, 0], [9, 9], [0, 8]];
const G1 = Math.exp(3) / (Math.exp(3) + Math.exp(2)), G3 = 1 - G1;
function RouteByHand() {
  const steps = [
    { title: "A token arrives", text: "Attention has just finished. The token's vector now needs the “thinking” half of the layer. Here there are four small MLPs, the experts, instead of one big one." },
    { title: "The router gives every expert a score", text: "The router is one small matrix. Multiplying the token by it gives one score per expert: 1, 3, 0 and 2. This costs almost nothing." },
    { title: "Keep the best two", text: "Experts 2 and 4 win. Experts 1 and 3 do nothing at all for this token. Their weights are not even read." },
    { title: "Turn the two scores into shares", text: <>A softmax over 3 and 2 gives {G1.toFixed(2)} and {G3.toFixed(2)}. They add up to 1.</> },
    { title: "Mix the two answers", text: <>Expert 2 said [4, 0] and expert 4 said [0, 8]. The layer&apos;s output is {G1.toFixed(2)} × [4, 0] + {G3.toFixed(2)} × [0, 8] = [{(G1 * 4).toFixed(1)}, {(G3 * 8).toFixed(1)}].</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={234} label="A router scores four experts, keeps two, and mixes their outputs">
        <Box x={4} y={92} w={82} h={48} label="token" tone="blue" fill />
        <Arrow x1={88} y1={116} x2={112} y2={116} active={s >= 1} />
        <Box x={116} y={92} w={84} h={48} label="router" sub="scores" tone="plum" fill active={s >= 1} />
        {SC.map((v, i) => {
          const y = 8 + i * 57, win = i === 1 || i === 3, on = s < 2 || win;
          return (
            <g key={i}>
              <Arrow x1={202} y1={116} x2={292} y2={y + 22} active={s >= 1 && on} tone={win && s >= 2 ? "clay" : "muted"} />
              {s >= 1 && <Label x={266} y={i < 2 ? y + 22 : y + 16} size={13} tone={win && s >= 2 ? "clay" : "ink"} bold>{v}</Label>}
              <Box x={296} y={y} w={110} h={44} label={`expert ${i + 1}`} tone={win && s >= 2 ? "clay" : "line"} fill={win && s >= 2} active={on} />
              {s >= 3 && win && <Label x={440} y={y + 18} size={13} tone="clay" bold>× {(i === 1 ? G1 : G3).toFixed(2)}</Label>}
              {s >= 4 && win && <Label x={440} y={y + 36} size={12}>[{OUTS[i].join(", ")}]</Label>}
              {s >= 4 && win && <Arrow x1={474} y1={y + 22} x2={506} y2={i === 1 ? 104 : 130} tone="clay" />}
            </g>
          );
        })}
        <motion.g initial={false} animate={{ opacity: s >= 4 ? 1 : 0.1 }}><Box x={510} y={92} w={84} h={48} label="output" sub={s >= 4 ? `[${(G1 * 4).toFixed(1)}, ${(G3 * 8).toFixed(1)}]` : ""} tone="sage" fill /></motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Stored vs used, real models.
 * ------------------------------------------------------------------------- */
const REAL = [
  { n: "Mixtral 8x7B", total: 46.7, act: 12.9, ex: "2 of 8" },
  { n: "Qwen3-Next 80B", total: 80, act: 3, ex: "10 of 512 + 1 shared" },
  { n: "DeepSeek-V3", total: 671, act: 37, ex: "8 of 256 + 1 shared" },
];
function StoredUsed() {
  const [i, setI] = useState(2);
  const m = REAL[i];
  return (
    <div>
      <Choice value={i} onChange={setI} options={REAL.map((r, k) => ({ value: k, label: r.n }))} />
      <div className="mt-4">
        <Bars key={i} max={m.total} format={(v) => `${v}B weights`} items={[
          { label: "Stored in memory", value: m.total, tone: "blue" },
          { label: "Used for one token", value: m.act, tone: "clay" },
        ]} />
      </div>
      <Stats items={[["Per layer", m.ex], ["Share used", `${((m.act / m.total) * 100).toFixed(0)}%`], ["Work per token", `≈ ${(m.act * 2).toFixed(0)} GFLOP`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. A small routing simulation: rich-get-richer vs a balancing bias. 8 experts, top-2, 400 tokens a step.
 * ------------------------------------------------------------------------- */
const E = 8, STEPS = 40, TOKS = 400;
function simulate(balance: boolean) {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const skill = Array.from({ length: E }, (_, i) => 0.12 * Math.sin(i * 2.4 + 1));
  const bias = Array(E).fill(0);
  const hist: number[][] = [];
  for (let t = 0; t <= STEPS; t++) {
    const load = Array(E).fill(0);
    for (let k = 0; k < TOKS; k++) {
      const s = skill.map((v, i) => [v + bias[i] + rnd() * 1.2, i]).sort((a, b) => b[0] - a[0]);
      load[s[0][1]]++; load[s[1][1]]++;
    }
    hist.push(load);
    const mean = (2 * TOKS) / E;
    for (let i = 0; i < E; i++) {
      skill[i] += 0.05 * (load[i] / mean - 1); // experts that get more tokens learn more and score higher
      if (balance) bias[i] -= 0.12 * Math.sign(load[i] - mean) * Math.min(1, Math.abs(load[i] / mean - 1) * 2);
    }
  }
  return hist;
}
const SIM = { off: simulate(false), on: simulate(true) };
function Balance() {
  const [m, setM] = useState<"off" | "on">("off");
  const [t, setT] = useState(0);
  const load = SIM[m][t], mean = (2 * TOKS) / E, idle = load.filter((v) => v < mean * 0.1).length;
  return (
    <div>
      <Choice label="Balancing" value={m} onChange={setM} options={[{ value: "off", label: "Off" }, { value: "on", label: "On" }]} />
      <div className="relative mt-4 flex h-44 items-end gap-2 border-b border-line">
        <div className="absolute inset-x-0 border-t border-dashed" style={{ bottom: `${(mean / 400) * 100}%`, borderColor: palette.ink }} />
        {load.map((v, i) => <motion.div key={i} className="flex-1 rounded-t-md" style={{ background: v > mean * 1.8 ? palette.clay : v < mean * 0.1 ? palette.line : palette.sage, opacity: 0.75 }} initial={false} animate={{ height: `${Math.max(0.5, (v / 400) * 100)}%` }} />)}
      </div>
      <div className="mt-1 flex gap-2 text-center text-xs text-muted">{load.map((v, i) => <div key={i} className="flex-1">E{i + 1}<div className="font-mono text-ink">{v}</div></div>)}</div>
      <div className="mt-3"><Slider label="Training step" value={t} min={0} max={STEPS} onChange={setT} /></div>
      <Stats items={[["Busiest expert", `${(Math.max(...load) / mean).toFixed(1)}× fair share`], ["Nearly idle experts", `${idle} of 8`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Same work, more combinations.
 * ------------------------------------------------------------------------- */
const choose = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return Math.round(r); };
function Finer() {
  const [s, setS] = useState(1);
  const n = 16 * s, k = 2 * s;
  const picked = new Set(Array.from({ length: k }, (_, i) => (i * 29 + 5) % n));
  const c = choose(n, k);
  return (
    <div>
      <Choice label="Cut each expert into" value={s} onChange={setS} options={[{ value: 1, label: "1 (whole)" }, { value: 2, label: "2" }, { value: 4, label: "4" }]} />
      <div className="mt-4 grid gap-1" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
        {Array.from({ length: 16 }).map((_, e) => (
          <div key={e} className="grid h-24 gap-[2px]" style={{ gridTemplateRows: `repeat(${s}, minmax(0, 1fr))` }}>
            {Array.from({ length: s }).map((_, j) => <div key={j} className="rounded-[4px] transition-colors" style={{ background: picked.has(e * s + j) ? palette.clay : tint("blue", 24) }} />)}
          </div>
        ))}
      </div>
      <Stats items={[["Experts", n], ["Used per token", k], ["Weights used", "1/8"], ["Possible teams", c.toLocaleString("en-US")]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapters changed how a model remembers. This one leaves the memory alone and changes the other half of the layer, the MLP. Bigger models know more. But in an ordinary model, every weight takes part in every token. Ask an ordinary model with 671 billion weights to write the word &quot;the&quot;, and all 671 billion get multiplied. That seems wasteful: surely
        the part that knows about chemistry is not needed for a cake recipe. A <strong>mixture of experts</strong> (MoE) acts on that thought. It keeps the big model and uses a small part of it for each token. Most of the largest open models now work this way.
      </p>
      <p>
        You met the idea in one paragraph in <em>Parameter and FLOP budget</em>. Here we open it up: how a token finds its experts, why the experts tend to go wrong during training, and what the design costs when you run it.
      </p>

      <h2>Where the weights are, and what to split</h2>
      <p>
        Recall from <em>MLP blocks, norms and residuals</em> that each layer has two halves. Attention lets tokens talk to each other. The MLP then works on each token alone, and it holds most of the weights. In Llama 3 8B it is about 70% of the model.
      </p>
      <p>
        So the MLP is the part to attack. Because it handles each token by itself, different tokens can go through <em>different</em> MLPs without disturbing each other. An MoE layer replaces the one MLP with many, called <strong>experts</strong>, and adds a small
        <strong> router</strong> that decides which ones each token visits. Attention stays as it was.
      </p>

      <Picture3D scene="experts" title="Eight experts, two at work" caption="Step through five tokens. The chosen pair changes, but the number of busy experts does not." />
      <Analogy title="A hospital, not a committee">
        <p>
          A hospital has two hundred specialists. You do not see all of them. The front desk hears your problem and sends you to two, and a third doctor who sees everybody. The hospital&apos;s knowledge is that of two hundred people, but your visit costs the time of three. The
          building, however, must be big enough for all of them, whether they are busy or not. That last point is where MoE hurts at inference.
        </p>
      </Analogy>

      <h2>One token, by hand</h2>
      <Figure title="A router sends each token to two experts" caption="Step through a layer with four experts where each token uses two. Real layers do exactly this, with vectors of thousands of numbers and up to hundreds of experts.">
        <RouteByHand />
      </Figure>
      <p>In one line, with <Tex>{"W_r"}</Tex> the router&apos;s matrix and <Tex>{"g_i"}</Tex> the shares:</p>
      <Tex block>{"y = \\sum_{i \\,\\in\\, \\text{top-}k(W_r x)} g_i \\cdot \\text{Expert}_i(x)"}</Tex>
      <p>
        Two details are easy to miss. The choice is made <strong>for each token</strong>, not for each question, so the words of one sentence scatter to different experts. And it is made again <strong>in every layer</strong>. A token that visits 8 of 256 experts in each of 58 layers takes
        one of an astronomical number of routes through the model.
      </p>

      <h2>Big to store, small to run</h2>
      <Figure title="Store a lot, use a little" caption="Switch between three real models. The blue bar decides how many GPUs you need to hold the model. The terracotta bar decides how much arithmetic a token takes. Totals are the published figures.">
        <StoredUsed />
      </Figure>
      <p>
        A normal, or <strong>dense</strong>, model has one size. An MoE has two, and you must always ask which one is meant. &quot;30B-A3B&quot; in a model&apos;s name means 30 billion weights in total and 3 billion active. DeepSeekMoE 16B matched the dense LLaMA2 7B with only about 40% of the computation,
        while storing more than twice the weights.
      </p>
      <Picture>
        <p>
          An MoE is a <strong>wide bookshelf and a small desk</strong>. All the books must be in the room. For each token you take down a few, use them, and put them back.
        </p>
      </Picture>

      <h2>What do experts become expert in?</h2>
      <p>
        The name suggests one expert for law and one for biology. That is not what happens. Nobody assigns subjects; the experts and the router learn together from scratch. When the Mixtral team looked at where tokens went, they found no clear pattern by topic: biology papers and
        philosophy papers used the experts in much the same way.
      </p>
      <p>
        What they did see looked more like <strong>grammar</strong>. The word <code>self</code> in Python code kept going to the same expert. So did the spaces used for indentation. Neighbouring tokens also shared experts more often than chance would give. So think of an expert as a
        specialist in a <em>kind of token</em>, not a subject.
      </p>

      <h2>The popular expert problem</h2>
      <p>
        At the start of training the router is random, and by luck some experts get a few more tokens. They get more practice, so they improve faster. The router notices they are better and sends them even more. Soon two experts do all the work and the others have learned nothing. You are paying to
        store a big model and using a small one.
      </p>
      <Figure title="Without balancing, a few experts do all the work" caption="A small simulation with 8 experts and 400 tokens per step, each token choosing 2. Drag the training step with balancing off and watch the crowd form. Then switch it on. The dashed line is a fair share, 100 tokens.">
        <Balance />
      </Figure>
      <p>There are two common cures:</p>
      <ul>
        <li>
          <strong>A penalty.</strong> Add an extra term to the training loss that grows when the load is uneven. It works, but it pulls the model away from its real job, so the penalty must be kept small.
        </li>
        <li>
          <strong>A handicap.</strong> DeepSeek-V3 gives each expert a number that is added to its score, only when choosing. After every training step, busy experts have theirs lowered slightly and idle ones raised. The shares <Tex>{"g_i"}</Tex> still use the original scores. It is like a restaurant
          host who quietly steers guests to the empty tables without changing the menu. The figure uses this method.
        </li>
      </ul>
      <p>
        Balance matters at inference too, and for a second reason. When experts live on different GPUs, a popular expert means one GPU that everyone waits for. You will meet this again, with the fixes, in <em>Serving a mixture of experts</em>.
      </p>

      <h2>Many small experts, and one for everybody</h2>
      <p>
        Early designs had a few large experts. Mixtral has 8. Newer ones have hundreds of small ones. The reason is neat: cut every expert into smaller pieces and choose more of them, and the work per token stays the same, but the number of possible <em>teams</em> explodes.
      </p>
      <Figure title="Smaller experts make more teams" caption="Cut the 16 experts into smaller pieces. The terracotta area, which is the work, never changes. The number of different teams goes from 120 to over 4 billion. This is the example from the DeepSeekMoE paper.">
        <Finer />
      </Figure>
      <p>
        With more teams, each token can get a combination that suits it closely. But small experts have a weakness: every one of them needs some common knowledge, such as basic grammar, and would waste space learning it again. So DeepSeek&apos;s design adds a <strong>shared expert</strong> that every
        token always visits. It holds what everybody needs, and the others are free to specialise. DeepSeek-V3 has 256 routed experts, of which 8 are used, plus 1 shared.
      </p>

      <h2>What it means when you run one</h2>
      <DataTable head={["Property", "Consequence at inference"]} rows={[
        ["All experts must be stored", "Memory follows the total. DeepSeek-V3 needs about 671 GB in FP8, before any KV cache"],
        ["Few are used per token", "For one user, few weights are read per token, so decoding is fast for the model's size"],
        ["Different tokens use different experts", "In a batch, nearly every expert is needed by someone, so the saving in reading fades"],
        ["Each expert sees only a slice of the batch", "Small matrix multiplies, which keep a GPU less busy. You need a much larger batch"],
        ["Experts are separate blocks", "They can be spread over GPUs, or kept in cheap CPU memory on a small machine"],
        ["Attention is unchanged", "The KV cache is as large as ever. MoE does nothing for it"],
      ]} />
      <p>
        The fourth row deserves a number. With a batch of 64 tokens, 256 experts and 8 per token, there are 64 × 8 = 512 visits to share among 256 experts: <strong>2 tokens each</strong>. A dense model would push all 64 through one big multiply. Recall from
        <em> Matrix times vector, or matrix times matrix?</em> how much a matrix unit loves large batches, and you can see why MoE serving wants hundreds of users at once.
      </p>
      <Callout>
        An MoE separates two things that a dense model ties together: <strong>how much the model knows</strong> (weights stored) and <strong>how much each token costs</strong> (weights used). You pay for the first in memory and for the second in time.
      </Callout>
      <Callout kind="warn" title="What this picture leaves out">
        Total and active weights do not predict quality by themselves; training data and method matter as much. The simulation is a cartoon of the feedback loop, not of a real training run. Some older designs also cap how many tokens an expert accepts and drop the rest, which makes a token&apos;s result
        depend on its neighbours in the batch. Current serving engines avoid that.
      </Callout>

      <Quiz
        q="A dense model and an MoE both store 70B weights. The MoE uses 10B per token. For a single user, how do they compare?"
        choices={[
          "The MoE needs less memory and is faster",
          "Both need the same memory for weights, and the MoE decodes faster",
          "The MoE needs more memory and is slower",
          "They are the same in every way",
        ]}
        answer={1}
        explain="All experts must be stored, so memory is equal. For one user, only the active weights are read per token, and since decode speed is set by bytes read, the MoE is several times faster."
      />
      <Quiz
        q="Why does DeepSeek-V3 add its balancing number only when choosing experts, and not when mixing their answers?"
        choices={[
          "To save memory",
          "So that balancing the load changes who is asked, but not how much each answer counts",
          "Because the softmax cannot handle it",
          "To make the experts smaller",
        ]}
        answer={1}
        explain="The number exists only to spread the traffic. If it also changed the mixing shares, an unpopular expert's opinion would count for more simply because it was idle."
      />

      <Recap items={[
        <>An MoE layer replaces one MLP with many experts, and a small router sends each token to its top few, separately in every layer.</>,
        <>It has two sizes: total weights set the memory, active weights set the work. DeepSeek-V3 stores 671B and uses 37B.</>,
        <>Experts specialise by kind of token more than by subject.</>,
        <>Without balancing, a few experts take over. A loss penalty or a routing handicap keeps all of them in use.</>,
        <>Many small experts plus a shared one give far more combinations for the same work, but they need large batches to run efficiently.</>,
      ]} />
      <p>
        That ends the lesson on different model designs. You now know how a model can swap a growing memory for a fixed one, mix the two kinds,
        and use only a few of its weights for each token. All of these are decided before the model is trained.
      </p>
      <p>Next: <em>Quantization basics</em>, because there is also a way to shrink a model that already exists: store every number with fewer bits.</p>
    </>
  );
}
