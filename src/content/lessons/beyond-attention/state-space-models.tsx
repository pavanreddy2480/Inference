"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, fmt, DataTable, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
} from "@/components/kit";
import { DiaryOrNotepad } from "@/components/figures/solids";

const tint = (t: Tone, p = 18) => `color-mix(in srgb, ${palette[t]} ${p}%, transparent)`;

/* ----------------------------------------------------------------------------
 * 1. Diary or notepad.
 * ------------------------------------------------------------------------- */
const STATE_28B = 64 * 5120 * (16 + 4) * 2; // Mamba-2.8B: layers × inner width × (SSM state + conv window) × 2 bytes
const KV_8B = 32 * 2 * 8 * 128 * 2; // Llama 3 8B, bytes per token
function Growth() {
  const [e, setE] = useState(10);
  const n = 2 ** e;
  return (
    <div>
      <Slider label="Tokens read so far" value={e} min={4} max={20} onChange={setE} format={(x) => fmt(2 ** x)} />
      <div className="mt-4">
        <Bars log max={KV_8B * 2 ** 20} format={(v) => fmt(v, "B")} items={[
          { label: "Transformer (Llama 3 8B): KV cache", value: KV_8B * n, tone: "clay" },
          { label: "State-space model (Mamba 2.8B): state", value: STATE_28B, tone: "sage" },
        ]} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. A leaky memory: h = a h + (1-a) x.
 * ------------------------------------------------------------------------- */
const IMP = [0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 0, 0];
function Leaky() {
  const [a, setA] = useState(0.5);
  let h = 0;
  const hs = IMP.map((x) => (h = a * h + x));
  const W = 580, cw = W / IMP.length;
  return (
    <div>
      <Svg w={W} h={210} label="Inputs arrive over time and the memory rises and then fades at a rate set by a">
        <Label x={4} y={14} anchor="start" size={12} tone="blue" bold>input</Label>
        <Label x={4} y={84} anchor="start" size={12} tone="clay" bold>memory h</Label>
        <line x1={0} y1={64} x2={W} y2={64} stroke={palette.line} />
        <line x1={0} y1={184} x2={W} y2={184} stroke={palette.line} />
        {IMP.map((x, i) => (
          <g key={i}>
            <rect x={+(i * cw + 5).toFixed(1)} y={64 - x * 5} width={+(cw - 10).toFixed(1)} height={x * 5} rx={3} fill={palette.blue} fillOpacity={0.6} />
            <motion.rect x={+(i * cw + 5).toFixed(1)} width={+(cw - 10).toFixed(1)} rx={3} fill={palette.clay} fillOpacity={0.6} initial={false} animate={{ y: 184 - hs[i] * 8, height: hs[i] * 8 }} />
            {hs[i] >= 0.05 && <text x={+(i * cw + cw / 2).toFixed(1)} y={200} textAnchor="middle" fontSize={11} fill={palette.muted}>{hs[i].toFixed(1)}</text>}
          </g>
        ))}
      </Svg>
      <Slider label="Kept each step (a)" value={a} min={0} max={0.95} step={0.05} onChange={setA} format={(v) => `${Math.round(v * 100)}%`} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Selection: the reader sets the step size per token. A = -1, B = 1.
 * ------------------------------------------------------------------------- */
const SENT: [string, number][] = [["The", 1], ["code", 2], ["is", 1], ["7", 7], ["um", 3], ["anyway", 2], ["so", 1], ["what", 2], ["was", 1], ["it?", 2]];
const ideal = SENT.map(([w]) => w === "7");
function Selective() {
  const [mode, setMode] = useState<"same" | "pick">("same");
  const [big, setBig] = useState<boolean[]>(ideal);
  let h = 0;
  const out = SENT.map(([, x], i) => {
    const d = mode === "same" ? 0.5 : big[i] ? 4 : 0.02;
    h = Math.exp(-d) * h + (1 - Math.exp(-d)) * x;
    return h;
  });
  const err = Math.abs(out[out.length - 1] - 7);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "same", label: "Same step for every word" }, { value: "pick", label: "Choose the step per word" }]} />
      <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-10">
        {SENT.map(([w, x], i) => {
          const b = mode === "pick" && big[i];
          return (
            <button key={i} disabled={mode === "same"} aria-pressed={b} onClick={() => setBig(big.map((v, k) => (k === i ? !v : v)))}
              className="rounded-lg border p-1.5 text-center transition" style={{ borderColor: b ? palette.clay : palette.line, background: b ? tint("clay", 22) : "transparent" }}>
              <div className="truncate text-sm font-medium text-ink">{w}</div>
              <div className="text-[11px] text-muted">carries {x}</div>
              <div className="mt-1 font-mono text-sm" style={{ color: palette.clay }}>{out[i].toFixed(1)}</div>
              <div className="text-[11px] text-muted">{mode === "same" ? "blend" : b ? "write" : "skip"}</div>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-center text-sm text-soft">Memory after the last word: <strong className="text-ink">{out[out.length - 1].toFixed(1)}</strong>. {err < 0.7 ? "The 7 survived." : "The 7 is gone."}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Joining steps: (a, b) pairs combine associatively.
 * ------------------------------------------------------------------------- */
const S0: [number, number][] = [[0.5, 8], [0.5, 4], [0.5, 2], [0.5, 6]];
const join = (p: [number, number], q: [number, number]): [number, number] => [p[0] * q[0], q[0] * p[1] + q[1]];
function Scan() {
  const l = join(S0[0], S0[1]), r = join(S0[2], S0[3]), f = join(l, r);
  const s = (p: [number, number]) => `keep ×${p[0]}`, t = (p: [number, number]) => `add ${p[1]}`;
  const steps = [
    { title: "Four updates, waiting in line", text: "Each update says: keep this share of the old memory, then add this. Done one after another, that is four steps." },
    { title: "Join neighbours, both pairs at once", text: <>Doing update 1 and then update 2 is itself one update. Keep 0.5 × 0.5 = 0.25 of the old memory, and add 0.5 × 8 + 4 = 8. The right-hand pair can be joined at the same moment.</> },
    { title: "Join the results", text: <>Keep 0.25 × 0.25 = 0.0625, add 0.25 × 8 + 7 = 9. Two rounds instead of four steps, and the answer is exactly the same.</> },
  ];
  return (
    <Stepper steps={steps} render={(k) => (
      <Svg w={600} h={210} label="Four sequential updates joined pairwise in two parallel rounds">
        {S0.map((p, i) => <Box key={i} x={10 + i * 148} y={10} w={134} h={48} label={s(p)} sub={t(p)} tone="blue" fill size={13} />)}
        {[l, r].map((p, i) => (
          <motion.g key={i} initial={false} animate={{ opacity: k >= 1 ? 1 : 0.08 }}>
            <Arrow x1={77 + i * 296} y1={60} x2={128 + i * 296} y2={84} /><Arrow x1={225 + i * 296} y1={60} x2={174 + i * 296} y2={84} />
            <Box x={84 + i * 296} y={86} w={134} h={48} label={s(p)} sub={t(p)} tone="ochre" fill size={13} />
          </motion.g>
        ))}
        <motion.g initial={false} animate={{ opacity: k >= 2 ? 1 : 0.08 }}>
          <Arrow x1={151} y1={136} x2={264} y2={156} /><Arrow x1={447} y1={136} x2={336} y2={156} />
          <Box x={222} y={158} w={156} h={48} label={s(f)} sub={t(f)} tone="clay" fill size={13} />
        </motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. Decode speed: equal weights, growing cache vs fixed state.
 * ------------------------------------------------------------------------- */
function DecodeRace() {
  const [e, setE] = useState(13);
  const [b, setB] = useState(16);
  const n = 2 ** e, W = 16e9, BW = 3.35e12, ST = 50e6;
  const kv = b * n * KV_8B, fits = W + kv <= 80e9;
  const tA = (W + kv) / BW, tM = (W + 2 * b * ST) / BW;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Tokens per request" value={e} min={9} max={17} onChange={setE} format={(x) => (x === 9 ? "0.5K" : `${2 ** x / 1024}K`)} />
        <Slider label="Requests together" value={b} min={1} max={64} onChange={setB} />
      </div>
      <div className="mt-4">
        <Bars format={(v) => fmt(v, "B")} items={[
          { label: <>Transformer: bytes read per step {!fits && <strong style={{ color: palette.clay }}>(does not fit in 80 GB)</strong>}</>, value: W + kv, tone: "clay" },
          { label: "State-space model: bytes read and written per step", value: W + 2 * b * ST, tone: "sage" },
        ]} />
      </div>
      <Stats items={[["Transformer", fits ? `${(b / tA).toFixed(0)} tok/s` : "out of memory"], ["State-space", `${(b / tM).toFixed(0)} tok/s`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Everything in the last lesson tried to make the KV cache smaller or cheaper to read. But the cache still grows with every token, because attention insists on being able to look back at every word exactly
        as it was. People do not read like that. After 300 pages you do not remember each word; you hold a running sense of the story and update it as you go. <strong>State-space models</strong> work this way. They keep a memory of
        fixed size, and the best-known one is called <strong>Mamba</strong>.
      </p>

      <h2>A diary or a notepad</h2>
      <p>
        There are two ways to remember a long conversation. Keep a <strong>diary</strong>: write down everything and reread it all whenever you need something. Or keep a <strong>notepad</strong> with one page: after each sentence, rub out what no longer
        matters and write in what does. Attention keeps a diary. A state-space model keeps a notepad.
      </p>
      <Figure title="The notepad never grows" caption="Drag the number of tokens. The notepad never changes size. After about 100 tokens the diary is already bigger, and at a million it is about 10,000 times bigger. The two models differ in size, so compare the shapes of the curves, not the exact values. BF16.">
        <Growth />
      </Figure>
      <p>
        You have met a notepad model before. The RNN in <em>CNN, RNN, Transformer patterns</em> also carried a small memory from word to word, and it lost to the transformer for two reasons: it forgot too easily, and it could not be
        trained in parallel. Mamba is an attempt to fix both. Let us build it up from the simplest possible memory.
      </p>

      <h2>The simplest memory: a leaky bucket</h2>
      <p>Take one number, <Tex>h</Tex>, and update it with each input <Tex>x</Tex>:</p>
      <Tex block>{"h_{\\text{new}} = a \\cdot h_{\\text{old}} + x"}</Tex>
      <p>
        The number <Tex>a</Tex> says how much of the old memory to keep. With <Tex>a</Tex> = 0.5 and an input of 8, the memory goes 8, 4, 2, 1, 0.5… It remembers, but the memory fades, like water leaking from a bucket.
      </p>
      <Figure title="A memory that slowly leaks" caption="Two inputs arrive: an 8 and later a 4. Drag how much is kept. Near 0% the memory lives in the moment. At 95% the first input is still felt at the end, but now everything piles up together.">
        <Leaky />
      </Figure>
      <p>
        No single setting is right. Some things should be remembered for a sentence, others for a chapter. So use <em>many</em> buckets, each leaking at its own rate. Mamba uses 16 per <strong>channel</strong> (a channel is one of the numbers in the vector that describes a token). A few leak fast and catch
        local detail; a few leak slowly and hold the long story.
      </p>
      <p>Written for a whole set of buckets at once, this is the <strong>state-space model</strong> that gives the family its name:</p>
      <Tex block>{"h_t = \\bar{A}\\, h_{t-1} + \\bar{B}\\, x_t, \\qquad y_t = C\\, h_t"}</Tex>
      <p>
        <Tex>{"\\bar{A}"}</Tex> says how fast each bucket leaks, <Tex>{"\\bar{B}"}</Tex> how the input is poured in, and <Tex>C</Tex> how the output is read from the levels. The list of levels <Tex>h</Tex> is the <strong>state</strong>. It is all the model remembers.
      </p>

      <h2>The big idea: let each word decide</h2>
      <p>
        So far every word is treated alike: &quot;um&quot; is poured in as eagerly as the one number you needed to remember. Mamba&apos;s key step, called <strong>selection</strong>, is to let the current word set the taps.
      </p>
      <p>
        It does this with one dial per channel called the <strong>step size</strong>, written <Tex>{"\\Delta"}</Tex>. In the simplest case the update becomes a blend:
      </p>
      <Tex block>{"h_{\\text{new}} = e^{-\\Delta}\\, h_{\\text{old}} + (1 - e^{-\\Delta})\\, x"}</Tex>
      <ul>
        <li><strong>Tiny Δ:</strong> <Tex>{"e^{-\\Delta}"}</Tex> is close to 1. The old memory stays, and this word is ignored.</li>
        <li><strong>Large Δ:</strong> <Tex>{"e^{-\\Delta}"}</Tex> is close to 0. The old memory is wiped, and this word is written in its place.</li>
      </ul>
      <p>
        The model computes <Tex>{"\\Delta"}</Tex> from the word itself, along with <Tex>B</Tex> and <Tex>C</Tex>. The leak rates in <Tex>A</Tex> stay fixed once trained, but since what counts is <Tex>{"\\Delta"}</Tex> times <Tex>A</Tex>, each word still controls
        how much is forgotten.
      </p>
      <Figure title="Choose what to remember, word by word" caption="Try to carry the 7 to the end. With one step size for every word, the filler washes it out. Now choose per word: click to switch between write and skip. What happens if you also write 'it?' at the end? In a real model the network makes these choices, separately for thousands of channels.">
        <Selective />
      </Figure>
      <Analogy title="A meeting with one whiteboard">
        <p>
          The whiteboard has a fixed size. A good note-taker ignores small talk, writes down decisions, and rubs out things that have been replaced. How useful the board is at the end depends on their judgement, not on the size of the board.
          Selection is that judgement. The weakness is the same too: once something has been rubbed out, no one can get it back.
        </p>
      </Analogy>

      <h2>Training it without waiting in line</h2>
      <p>
        Each update needs the one before it. That looks like a queue, and queues are a disaster for a GPU. This is what held RNNs back. But these updates have a special form, &quot;multiply by something, then add something&quot;, and
        two of those in a row make another one of the same form. So they can be joined in any grouping:
      </p>
      <Figure title="A long chain done in a few rounds" caption="Step through four updates joined in two rounds. A thousand updates need only about ten rounds, with plenty of parallel work in each.">
        <Scan />
      </Figure>
      <p>
        This is called a <strong>parallel scan</strong>. It lets Mamba read a whole prompt at once, in training and in prefill. A classic RNN cannot do this, because it bends the memory through a curve at each step, and curves do not join up neatly.
      </p>

      <h2>A whole Mamba layer</h2>
      <Figure title="What one Mamba layer keeps" caption="One layer, left to right. The purple boxes are all it has to remember between tokens: a window of the last few inputs, and the state.">
        <Svg w={620} h={210} label="Mamba block: widen, short convolution, selective state-space model, multiply by a gate, narrow">
          <Box x={4} y={62} w={74} h={50} label="token" sub="width d" tone="blue" fill size={12} />
          <Arrow x1={80} y1={80} x2={104} y2={62} /><Arrow x1={80} y1={98} x2={104} y2={150} />
          <Box x={108} y={36} w={92} h={50} label="widen" sub="to 2d" tone="ochre" fill size={12} />
          <Box x={108} y={130} w={92} h={50} label="gate" sub="to 2d" tone="ochre" fill size={12} />
          <Arrow x1={202} y1={61} x2={222} y2={61} />
          <Box x={226} y={36} w={104} h={50} label="mix last 4" sub="short window" tone="plum" fill size={12} />
          <Arrow x1={332} y1={61} x2={352} y2={61} />
          <Box x={356} y={30} w={116} h={62} label="selective SSM" sub="16 per channel" tone="plum" fill size={12} />
          <Arrow x1={474} y1={61} x2={500} y2={82} />
          <path d="M 202 155 L 510 155 L 510 116" fill="none" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" />
          <circle cx={510} cy={96} r={16} fill={palette.sunken} stroke={palette.ink} /><Label x={510} y={101} size={16} tone="ink">×</Label>
          <Arrow x1={528} y1={96} x2={544} y2={96} />
          <Box x={548} y={71} w={68} h={50} label="narrow" sub="back to d" tone="ochre" fill size={12} />
          <Label x={360} y={200} size={12}>the gate decides which channels are let through</Label>
        </Svg>
      </Figure>
      <p>
        There is no separate attention and MLP: one kind of layer does both jobs. Count the memory for Mamba 2.8B, with 64 layers of width 2,560. The inner width is 5,120. Each channel keeps 16 state numbers plus a window of 4 inputs, so
        64 × 5,120 × 20 ≈ 6.6 million numbers, or <strong>13 MB</strong> in BF16. That is the entire memory of the conversation, whether it is ten words long or a whole book.
      </p>
      <Callout kind="note" title="Mamba-2">
        The 2024 follow-up restructured the update so that most of the work is ordinary matrix multiplication, which is what GPUs do best. That made larger states affordable, typically 64 to 128 numbers per channel instead of 16. Its authors also showed that this kind of model and
        a kind of attention without softmax are two views of the same mathematics, which is where the next chapter begins.
      </Callout>

      <h2>What it does to decoding</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em> that each step reads all the weights and then everyone&apos;s KV cache. Batching shares the weights, but the cache part grows with both users and length. Remove the cache, and each step costs the same at token
        100,000 as at token 10.
      </p>

      <Figure title="One memory grows, the other does not" caption="Drag to turn, and move the slider. Volumes are to scale."><DiaryOrNotepad /></Figure>
      <Figure title="Longer texts slow only the transformer" caption="Both models here have 16 GB of weights on one H100 (3.35 TB/s). Drag the length: the transformer slows down and then no longer fits, while the state-space model does not notice. The 50 MB state per request is an assumed round number. These are upper limits from bandwidth alone.">
        <DecodeRace />
      </Figure>
      <p>
        At short lengths the two are nearly equal, because the weights dominate and both must read them. State-space models are not faster at everything. They <em>stay</em> as fast as they were at the start.
      </p>
      <Picture>
        <p>
          Attention: a shelf of diaries that gets longer with every word, and a reader who walks the whole shelf each time. Mamba: one sheet of paper, rewritten at every word, always in the reader&apos;s hand.
        </p>
      </Picture>

      <h2>The catch</h2>
      <p>A fixed notepad has to throw things away, and it must decide <em>before</em> it knows what you will ask.</p>
      <ul>
        <li><strong>Exact lookup is hard.</strong> &quot;What was the phone number on page 12?&quot; is easy for attention, which still has page 12. A notepad may have dropped it.</li>
        <li><strong>Copying the pattern of examples is weaker.</strong> When you show a model a few solved examples, it looks back at them closely. In a study by the makers of Jamba, a model you will meet in the next chapter, a pure Mamba model scored 48.8 on a movie review test where an attention model scored 84.1, often because it ignored the requested answer format.</li>
        <li><strong>There is no going back.</strong> The KV cache is a list: to return to an earlier point, you cut off the end. The state is overwritten in place, so the earlier version is gone. That gets in the way of two tricks you will meet later: reusing the memory of a shared opening text (<em>Prefix and radix caching</em>), and guessing several words ahead, then taking back the wrong ones (<em>Draft and verify</em>).</li>
      </ul>
      <DataTable head={["", "Attention", "State-space model"]} rows={[
        ["Memory per request", "Grows with every token", "Fixed"],
        ["Cost of the next token", "Grows with length", "Constant"],
        ["Reading a prompt of n tokens", "Work grows as n²", "Work grows as n"],
        ["Finding one exact old detail", "Excellent", "Unreliable"],
        ["Undoing the last few tokens", "Easy: cut the list", "Only from a saved copy"],
      ]} />
      <Callout>
        A state-space model trades <strong>perfect recall</strong> for <strong>constant cost</strong>. Selection makes the trade a good one by letting each word decide what the memory keeps.
      </Callout>

      <Quiz
        q="Two 7B models run on the same GPU, one user each, 200 tokens of context. One is a transformer and one is a state-space model. Which decodes faster?"
        choices={["The state-space model, by about 10 times", "The transformer, by about 10 times", "About the same", "The transformer cannot run"]}
        answer={2}
        explain="At 200 tokens the KV cache is tiny next to the weights, and both models must read all their weights for every token. The state-space model's advantage grows with context length."
      />
      <Quiz
        q="In the selective update, the network outputs a very small Δ for the word “um”. What does that do?"
        choices={["Wipes the memory and writes “um”", "Leaves the memory almost unchanged", "Doubles the memory", "Stops the generation"]}
        answer={1}
        explain="With a tiny step size, e^(−Δ) is almost 1, so nearly all of the old memory is kept and almost none of the new input gets in."
      />

      <Recap items={[
        <>Attention keeps every token (a diary). A state-space model keeps a fixed-size state (a notepad) and updates it at every token.</>,
        <>The core is a set of leaky memories, each fading at its own rate: <Tex>{"h_t = \\bar{A} h_{t-1} + \\bar{B} x_t"}</Tex>.</>,
        <>Mamba&apos;s selection lets each word set the step size Δ: small means ignore this word, large means overwrite.</>,
        <>Because updates can be joined in any grouping, a parallel scan processes a whole prompt at once, which RNNs could not do.</>,
        <>Decode cost and memory no longer grow with length, but exact recall gets worse and the state cannot be rewound.</>,
      ]} />
      <p>Next: <em>Hybrid and linear-attention models</em>, because you do not have to choose: a few attention layers can do the exact recall while cheap memory does the rest.</p>
    </>
  );
}
