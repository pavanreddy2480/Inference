"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Tabs, Svg, Box, Arrow, Label, MatrixGrid, Slider, DataTable, Stepper, palette, fmt, Tex,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 0. The three shapes at a glance.
 * ------------------------------------------------------------------------- */
function Shapes() {
  return (
    <Tabs tabs={[
      {
        label: "CNN",
        content: (
          <Svg w={600} h={190} label="A small filter slides across an image, reusing the same weights at every position">
            <MatrixGrid x={20} y={40} rows={6} cols={6} cell={24} label="image" hl={(r, c) => (r >= 1 && r <= 3 && c >= 2 && c <= 4 ? "clay" : undefined)} />
            <MatrixGrid x={240} y={70} rows={3} cols={3} cell={24} label="3×3 filter (9 weights)" hl={() => "plum"} />
            <MatrixGrid x={420} y={40} rows={4} cols={4} cell={24} label="output" hl={(r, c) => (r === 1 && c === 2 ? "clay" : undefined)} />
            <Arrow x1={168} y1={100} x2={236} y2={110} />
            <Arrow x1={316} y1={110} x2={416} y2={100} />
            <Label x={300} y={180} size={12}>one small set of weights, slid over the whole image</Label>
          </Svg>
        ),
      },
      {
        label: "RNN",
        content: (
          <Svg w={600} h={190} label="A recurrent network applies the same cell step after step, each depending on the last">
            {[0, 1, 2, 3].map((i) => (
              <g key={i}>
                <Box x={30 + i * 140} y={70} w={96} h={50} label="Cell" sub={`step ${i + 1}`} tone="clay" fill size={12} />
                <Arrow x1={78 + i * 140} y1={155} x2={78 + i * 140} y2={122} />
                <Label x={78 + i * 140} y={172} size={12}>{["the", "cat", "sat", "down"][i]}</Label>
                {i < 3 && <Arrow x1={128 + i * 140} y1={95} x2={168 + i * 140} y2={95} tone="clay" />}
              </g>
            ))}
            <Label x={300} y={40} size={12}>a memory (hidden state) is passed along: step t must wait for step t−1</Label>
          </Svg>
        ),
      },
      {
        label: "Transformer",
        content: (
          <Svg w={600} h={190} label="A transformer processes all tokens at once; attention connects every pair">
            <MatrixGrid x={30} y={45} rows={5} cols={1} cell={26} label="tokens" hl={() => "blue"} />
            <Box x={100} y={60} w={130} h={100} label="Same weights" sub="all tokens at once" tone="clay" fill size={12} />
            <Arrow x1={60} y1={110} x2={98} y2={110} />
            <Arrow x1={232} y1={110} x2={300} y2={110} />
            <MatrixGrid x={320} y={45} rows={5} cols={5} cell={26} label="who looks at whom (N × N)" hl={(r, c) => (c <= r ? "ochre" : undefined)} />
            <Label x={300} y={185} size={12}>parallel across tokens, but every pair of tokens interacts</Label>
          </Svg>
        ),
      },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 1. Convolution, animated: a 3×3 filter sliding over a 6×6 image.
 * ------------------------------------------------------------------------- */
const IMG = [
  [0, 0, 1, 1, 0, 0],
  [0, 1, 2, 2, 1, 0],
  [1, 2, 3, 3, 2, 1],
  [1, 2, 3, 3, 2, 1],
  [0, 1, 2, 2, 1, 0],
  [0, 0, 1, 1, 0, 0],
];
const FILT = [[1, 0, -1], [1, 0, -1], [1, 0, -1]]; // vertical-edge detector
const CONV = Array.from({ length: 4 }, (_, r) => Array.from({ length: 4 }, (_, c) =>
  FILT.reduce((a, fr, i) => a + fr.reduce((b, w, j) => b + w * IMG[r + i][c + j], 0), 0)));

function ConvSlide() {
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const t = setInterval(() => setPos((p) => { if (p >= 15) { setPlaying(false); return 15; } return p + 1; }), 550);
    return () => clearInterval(t);
  }, [playing]);
  const r = Math.floor(pos / 4), c = pos % 4, cell = 30;
  return (
    <div>
      <Svg w={620} h={250} label="A 3 by 3 filter slides over a 6 by 6 image; at each position it produces one output number">
        <MatrixGrid x={20} y={40} rows={6} cols={6} cell={cell} label="image (6×6)" values={(i, j) => IMG[i][j]}
          hl={(i, j) => (i >= r && i < r + 3 && j >= c && j < c + 3 ? "blue" : undefined)} />
        <motion.rect animate={{ x: 20 + c * cell - 3, y: 40 + r * cell - 3 }} width={3 * cell + 4} height={3 * cell + 4} rx={6} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        <MatrixGrid x={240} y={70} rows={3} cols={3} cell={cell} label="filter (9 weights)" values={(i, j) => FILT[i][j]} hl={() => "plum"} />
        <Label x={285} y={190} size={11}>same 9 weights</Label>
        <Label x={285} y={205} size={11}>at every position</Label>
        <MatrixGrid x={420} y={55} rows={4} cols={4} cell={cell} label="output (4×4)"
          values={(i, j) => (i * 4 + j <= pos ? CONV[i][j] : "")} hl={(i, j) => (i === r && j === c ? "clay" : i * 4 + j < pos ? "sage" : undefined)} />
        <Label x={310} y={244} size={12} tone="ink" bold>{`position ${pos + 1} of 16: 9 multiply-adds → ${CONV[r][c]}`}</Label>
      </Svg>
      <div className="mt-2 flex items-center gap-4">
        <button onClick={() => { if (pos >= 15) setPos(0); setPlaying(!playing); }} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">
          {playing ? "Pause" : pos >= 15 ? "Play again" : "Slide"}
        </button>
        <div className="flex-1"><Slider label="Filter position" value={pos} min={0} max={15} onChange={(v) => { setPlaying(false); setPos(v); }} format={(v) => `${v + 1} / 16`} /></div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Input reuse heat map: how many windows read each pixel.
 * ------------------------------------------------------------------------- */
function InputReuse() {
  const [k, setK] = useState(3);
  const n = 8, out = n - k + 1;
  const count = (i: number, j: number) => {
    const rr = Math.min(i, out - 1) - Math.max(0, i - k + 1) + 1;
    const cc = Math.min(j, out - 1) - Math.max(0, j - k + 1) + 1;
    return Math.max(0, rr) * Math.max(0, cc);
  };
  const max = k * k;
  const tones: Tone[] = ["sunken" as Tone, "teal", "teal", "blue", "blue", "plum", "plum", "clay", "clay", "clay"];
  return (
    <div>
      <Svg w={600} h={270} label="Each pixel of the input is read by many overlapping filter positions">
        <MatrixGrid x={40} y={30} rows={n} cols={n} cell={28} values={(i, j) => count(i, j)}
          hl={(i, j) => { const v = count(i, j); return v === 0 ? undefined : tones[Math.min(9, Math.ceil((v / max) * 9))]; }} />
        <Label x={420} y={80} size={14} tone="ink" bold>{`${k}×${k} filter on an 8×8 image`}</Label>
        <Label x={420} y={110} size={12}>each number = how many filter positions</Label>
        <Label x={420} y={128} size={12}>read that pixel</Label>
        <Label x={420} y={170} size={12} tone="ink">{`middle pixels are reused up to ${max}×`}</Label>
        <Label x={420} y={190} size={12} tone="ink">{`each weight is reused ${out * out}×`}</Label>
      </Svg>
      <Slider label="Filter size" value={k} min={1} max={5} onChange={setK} format={(v) => `${v}×${v}`} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. RNN: step by step, a hidden state carried forward.
 * ------------------------------------------------------------------------- */
const WORDS = ["the", "cat", "sat", "on", "the", "mat"];
function RNNSteps() {
  const steps = [
    { title: "Start with an empty memory", text: "The hidden state h is a vector of numbers, the network's running summary of everything it has read so far. It starts at zero." },
    ...WORDS.map((w, i) => ({
      title: `Step ${i + 1}: read "${w}"`,
      text: i === 0
        ? <>The cell combines the word with the old h (two small matrix-vector multiplies) and produces a new h. The weights are read from memory for this one word.</>
        : <>Same cell, same weights, again. It cannot start until step {i} has finished, because it needs that step&apos;s h. The weights are read again for just one word&apos;s worth of work.</>,
    })),
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={620} h={200} label="An RNN reads one word at a time and carries a hidden state forward">
        {WORDS.map((w, i) => {
          const x = 20 + i * 100, done = s > i + 1, cur = s === i + 1;
          return (
            <g key={i}>
              <motion.rect x={x} y={70} width={80} height={50} rx={10} stroke={palette.clay} strokeWidth={1.5}
                animate={{ fill: cur ? palette.clay : palette.card, fillOpacity: cur ? 0.3 : 1, opacity: done || cur ? 1 : 0.3 }} />
              <text x={x + 40} y={100} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>cell</text>
              <text x={x + 40} y={160} textAnchor="middle" fontSize={13} fill={palette.ink} opacity={done || cur ? 1 : 0.4}>{w}</text>
              <Arrow x1={x + 40} y1={145} x2={x + 40} y2={123} active={done || cur} />
              {i < 5 && <Arrow x1={x + 80} y1={95} x2={x + 98} y2={95} tone="clay" active={done} />}
              {(done || cur) && <motion.circle initial={{ scale: 0 }} animate={{ scale: 1 }} cx={x + 90} cy={70} r={7} fill={palette.plum} />}
            </g>
          );
        })}
        <Label x={310} y={40} size={12} tone="ink">{s === 0 ? "h = 0" : `h now summarises: "${WORDS.slice(0, s).join(" ")}"`}</Label>
        <Label x={310} y={192} size={11}>purple dot = hidden state handed to the next step</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Timeline: RNN serial vs transformer parallel.
 * ------------------------------------------------------------------------- */
function Timeline() {
  const [n, setN] = useState(6);
  const [mode, setMode] = useState<"rnn" | "tf">("rnn");
  const W = 600, unit = Math.min(80, 500 / n);
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "rnn", label: "RNN" }, { value: "tf", label: "Transformer (prompt)" }]} />
      <Svg w={W} h={60 + n * 22} label="Timeline of work: an RNN runs one token after another, a transformer processes all prompt tokens together">
        {Array.from({ length: n }).map((_, i) => (
          <g key={i}>
            <Label x={40} y={40 + i * 22 + 4} anchor="end" size={11}>{`tok ${i + 1}`}</Label>
            <motion.rect y={30 + i * 22} height={16} rx={4} fill={mode === "rnn" ? palette.clay : palette.sage} fillOpacity={0.6}
              animate={{ x: mode === "rnn" ? 50 + i * unit : 50, width: mode === "rnn" ? unit - 4 : unit * 1.4 }} transition={{ duration: 0.5 }} />
          </g>
        ))}
        <Label x={W / 2} y={50 + n * 22} size={12} tone="ink" bold>
          {mode === "rnn" ? `${n} steps, one after another` : "all tokens in one wide step (a bit longer, but only once)"}
        </Label>
      </Svg>
      <Slider label="Tokens" value={n} min={2} max={12} onChange={setN} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Attention: click a token to see who it looks at.
 * ------------------------------------------------------------------------- */
const TOK = ["The", "cat", "sat", "because", "it", "was", "tired"];
const ATT: number[][] = [
  [1],
  [0.3, 0.7],
  [0.1, 0.6, 0.3],
  [0.05, 0.2, 0.45, 0.3],
  [0.05, 0.7, 0.1, 0.05, 0.1],
  [0.05, 0.3, 0.1, 0.1, 0.35, 0.1],
  [0.02, 0.5, 0.08, 0.1, 0.15, 0.1, 0.05],
];
function AttentionDemo() {
  const [q, setQ] = useState(4);
  const x = (i: number) => 50 + i * 85;
  return (
    <div>
      <Svg w={620} h={200} label="Each token looks back at every earlier token; line thickness shows how much attention it pays">
        {ATT[q].map((a, k) => (
          <motion.path key={`${q}-${k}`} d={`M ${x(q)} 130 Q ${(x(q) + x(k)) / 2} ${130 - 30 - Math.abs(q - k) * 14} ${x(k)} 130`} fill="none"
            stroke={palette.ochre} initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 0.3 + a }} strokeWidth={1 + a * 10}
            transition={{ duration: 0.5, delay: k * 0.05 }} />
        ))}
        {TOK.map((t, i) => (
          <g key={i} style={{ cursor: "pointer" }} onClick={() => setQ(i)}>
            <rect x={x(i) - 38} y={132} width={76} height={34} rx={9} fill={i === q ? palette.clay : palette.card} fillOpacity={i === q ? 0.3 : 1}
              stroke={i === q ? palette.clay : i < q ? palette.ochre : palette.line} strokeWidth={1.5} />
            <text x={x(i)} y={154} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink} opacity={i > q ? 0.4 : 1}>{t}</text>
          </g>
        ))}
        <Label x={310} y={190} size={12} tone="ink">{`"${TOK[q]}" looks at ${q + 1} token${q ? "s" : ""}. Click any word.`}</Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">Weights are made up for illustration; a real model learns them.</p>
    </div>
  );
}

function AttentionGrowth() {
  const [n, setN] = useState(4096);
  const pairs = (n * (n + 1)) / 2;
  return (
    <div>
      <Slider label="Context length (tokens)" value={Math.log2(n)} min={7} max={17} onChange={(v) => setN(2 ** v)} format={() => n.toLocaleString("en-US")} />
      <div className="mt-4">
        <Bars log format={(v) => fmt(v)} items={[
          { label: "Tokens (work in the matmul layers grows like this)", value: n, tone: "blue" },
          { label: "Token pairs that interact in attention (grows like N²/2)", value: pairs, tone: "ochre" },
        ]} />
      </div>
      <Stats items={[["Tokens", n.toLocaleString("en-US")], ["Pairs", fmt(pairs)], ["Double the tokens →", "4× the pairs"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Weight reuse across the patterns.
 * ------------------------------------------------------------------------- */
function Reuse() {
  const [hw, setHw] = useState(56);
  const [batch, setBatch] = useState(1);
  const [tok, setTok] = useState(512);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="CNN feature map (H=W)" value={hw} min={7} max={112} onChange={setHw} />
        <Slider label="Prompt tokens" value={tok} min={1} max={4096} onChange={setTok} />
        <Slider label="Batch (requests)" value={Math.log2(batch)} min={0} max={8} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
      </div>
      <p className="mt-4 mb-2 text-sm text-soft">Times each weight is used after one fetch from memory:</p>
      <Bars log format={(v) => `${fmt(v)}×`} items={[
        { label: "CNN conv layer (positions × batch)", value: hw * hw * batch, tone: "sage" },
        { label: "Transformer prefill (prompt tokens × batch)", value: tok * batch, tone: "sage" },
        { label: "RNN step (batch)", value: batch, tone: "clay" },
        { label: "Transformer decode step (batch)", value: batch, tone: "clay" },
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now know that models are graphs, and that matrix multiplies do most of the arithmetic in them. Three families of models, <strong>CNNs</strong>,
        <strong> RNNs</strong> and <strong>Transformers</strong>, arrange those multiplies in very different ways, and that changes how well they run on hardware. The key question for each is the one from the matrix chapter:
        <strong> how many times is each number reused after it is fetched from memory?</strong> High reuse keeps arithmetic units busy. Low reuse
        leaves them waiting for memory.
      </p>
      <Figure title="Three shapes of network" caption="The three shapes at a glance. Switch tabs; each is explained in detail below.">
        <Shapes />
      </Figure>

      <h2>CNNs: a magnifying glass sliding over a picture</h2>
      <p>
        A <strong>convolutional neural network</strong> (CNN) is built for images. Instead of connecting every pixel to every neuron (which would
        need billions of weights for a photo), it uses a small <strong>filter</strong>, typically 3×3, that slides across the image. At each position
        it multiplies its 9 weights by the 9 pixels under it, adds them up, and writes one output number. The output is a new image, called a
        <strong> feature map</strong>, that lights up wherever the pattern the filter is tuned for appears.
      </p>

      <Picture3D scene="convolution" title="Nine pixels in, one number out" caption="Drag to move the filter across the picture. The slider shows 9 of its 36 stops." />
      <Figure title="A small filter slides over the picture" caption="Press Slide, or drag the position. This filter detects vertical edges: bright on the left, dark on the right gives a big number.">
        <ConvSlide />
      </Figure>
      <Analogy>
        <p>
          Imagine looking for Waldo with a magnifying glass. You move it across the page, one spot at a time, always asking the same question:
          &quot;is there a red-and-white stripe here?&quot; The question (the filter) never changes; only the spot does. That is why a CNN needs so few weights.
        </p>
      </Analogy>
      <p>This sliding creates <strong>two kinds of reuse</strong>, and both are great news for hardware:</p>
      <ul>
        <li><strong>Weight reuse.</strong> The same 9 weights are used at every one of the positions. A 56×56 feature map uses each weight 3,136 times per image.</li>
        <li><strong>Input reuse.</strong> Neighbouring windows overlap, so each pixel is read by up to 9 different positions.</li>
      </ul>
      <Figure title="Pixels in the middle are read the most" caption="How often each input pixel is read. Change the filter size and watch the reuse in the middle grow.">
        <InputReuse />
      </Figure>
      <p>
        A real example: ResNet-50, a classic image classifier, has about 25.6 million weights but does roughly 4 billion multiply-adds per
        224×224 image. That is over 150 MACs for every weight fetched, even for a single image. Weights are small enough to keep on-chip, and the work
        is huge and regular. That is why CNNs were the first target of AI accelerators, and why they are usually <strong>compute-bound</strong>: the arithmetic sets the speed. It is the opposite of memory-bound, where the waiting sets the speed.
      </p>

      <h2>RNNs: reading one word at a time</h2>
      <p>
        A <strong>recurrent neural network</strong> (RNN) handles sequences such as text or audio the way you read a sentence: one word at a time,
        keeping a running memory. That memory is a vector called the <strong>hidden state</strong>. At each step, a small network (the
        <strong> cell</strong>) combines the current word with the previous hidden state to produce a new hidden state.
      </p>
      <Figure title="Each step waits for the last" caption="Step through the sentence. The same cell is used at every step, and each step waits for the one before it.">
        <RNNSteps />
      </Figure>
      <p>Two properties make RNNs awkward for modern hardware:</p>
      <ul>
        <li><strong>A chain of dependencies.</strong> Step 5 needs step 4&apos;s hidden state, which needs step 3&apos;s, and so on. The steps cannot run in parallel. A thousand-word document is a thousand steps in a row, no matter how many arithmetic units you have.</li>
        <li><strong>Little reuse.</strong> Each step is a matrix-<em>vector</em> multiply: every weight is fetched and used once (per sequence in the batch). The only reuse comes from batching different sequences together.</li>
      </ul>
      <Figure title="One long line or one wide block" caption="Toggle between the two. An RNN's work is a long thin line; a transformer reading a prompt is one wide block.">
        <Timeline />
      </Figure>

      <h2>Transformers: everyone looks at everyone</h2>
      <p>
        The <strong>Transformer</strong> (2017) is the architecture behind today&apos;s language models. It drops the step-by-step chain. Every token
        of the input goes through the same layers <em>at the same time</em>, so the layers become big matrix-<em>matrix</em> multiplies with
        excellent reuse, like a CNN. Instead of a hidden state carried along, tokens share information through <strong>attention</strong>: each token looks back at all earlier tokens and decides which ones matter for it. How it decides is the heart of Part B; here we only need the shape of the work.
      </p>
      <Figure title="Each word looks back at the others" caption='Click a word. Lines show how strongly it attends to each earlier word. "it" should look mostly at "cat".'>
        <AttentionDemo />
      </Figure>
      <Analogy>
        <p>
          An RNN is a game of telephone: each person whispers a summary to the next, and the message must pass down the line in order. A transformer is
          a group chat: everyone can read every earlier message directly, and everyone can be reading at the same time.
        </p>
      </Analogy>
      <p>
        The price of &quot;everyone looks at everyone&quot; is that the number of pairs grows with the <em>square</em> of the length. Double the
        context, and attention does four times the work. For 1,000 tokens that is about a million pairs; for 2,000 it is four million. This is why long context is expensive. Part D has a whole chapter on cures.
      </p>
      <Figure title="Pairs grow much faster than words" caption="Tokens versus interacting pairs as the context grows (log scale).">
        <AttentionGrowth />
      </Figure>

      <h3>The twist: generation turns a transformer back into an RNN</h3>
      <p>
        When a transformer <em>reads</em> your prompt, all tokens go through together. That is the <strong>prefill</strong> phase you met in <em>Anatomy of a request</em>, and it has CNN-like reuse. But when it <em>writes</em> an answer, it must produce one token at a time, because each new token depends on the previous
        one. That is <strong>decode</strong>, and each step is again a matrix-vector multiply with almost no reuse, like an RNN.
      </p>
      <Figure title="Decode reuses weights as little as an RNN" caption="Weight reuse for each pattern (log scale). Decode collapses to the batch size, exactly like an RNN.">
        <Reuse />
      </Figure>

      <DataTable
        head={["", "Parallel across", "Weight reuse", "Usually limited by"]}
        rows={[
          ["CNN", "Pixels and batch", "Very high (positions × batch)", "Compute"],
          ["RNN", "Batch only", "= batch size", "Memory, and the serial chain"],
          ["Transformer prefill", "Tokens and batch", "Prompt length × batch", "Compute"],
          ["Transformer decode", "Batch only", "= batch size", "Memory"],
        ]}
      />
      <Picture>
        <p>
          Picture three machines. The CNN is a <strong>stamp</strong> pressed all over a page: one small tool, used thousands of times. The RNN is a
          <strong> bucket brigade</strong>: one handoff after another, never faster than the line. The transformer is a <strong>round table</strong>{" "}
          where everyone talks to everyone at once, except when it is writing, when it becomes a bucket brigade again.
        </p>
      </Picture>
      <Callout>
        A transformer is two workloads in one model: a CNN-like, compute-bound prefill and an RNN-like, memory-bound decode. Most of the
        inference tricks you will meet later exist to give decode more reuse, mainly by batching many users together.
      </Callout>

      <Quiz
        q={<>A 3×3 convolution runs over a 112×112 feature map (with padding, so the output is also 112×112). How many times is each weight used per image?</>}
        choices={["9", "112", "12,544", "1"]}
        answer={2}
        explain="Each weight is used once at every output position: 112 × 112 = 12,544 times."
      />
      <Quiz
        q="Why can't you speed up an RNN on a long sequence by adding more arithmetic units?"
        choices={["RNNs have too many weights", "Each step needs the previous step's hidden state, so steps must run one after another", "RNNs only use integers", "The attention matrix is too big"]}
        answer={1}
        explain="The dependency chain is the bottleneck. Extra units can only help within a step or across a batch, not across steps."
      />

      <Recap items={[
        <>Reuse decides performance: how many times a fetched number is used before it is thrown away.</>,
        <>CNNs slide a small filter over an image. Weights and pixels are reused heavily, so CNNs are compute-bound.</>,
        <>RNNs read one token at a time with a hidden state. Steps form a serial chain and each is a matrix-vector multiply with little reuse.</>,
        <>Transformers process all tokens together and mix them with attention, whose cost grows with the square of the context length.</>,
        <>Prefill is CNN-like (compute-bound); decode is RNN-like (memory-bound). Batching is how decode gets its reuse back.</>,
      ]} />
      <p>
          That ends the lesson on the math. You now know that models are recipes made mostly of matrix multiplies, and that the shape of the recipe decides how
          often each fetched number is reused.
        </p>
        <p>Next: <em>Counting FLOPs and bytes</em>, because &ldquo;high reuse&rdquo; and &ldquo;low reuse&rdquo; are only words until we can put numbers on them.</p>
    </>
  );
}
