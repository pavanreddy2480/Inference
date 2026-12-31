"use client";
import { useState } from "react";
import {
  Callout, Figure, Tabs, Svg, Box, Arrow, Label, MatrixGrid, Slider, DataTable, fmt,
  Analogy, Picture, Recap, Stats, Bars,
} from "@/components/kit";
import { SlidingFilter } from "@/components/figures/anatomy/filter";
import { PinBed } from "@/components/figures/anatomy/pinbed";
import { OneWordAtATime } from "@/components/figures/anatomy/relay";
import { LineOrBlock } from "@/components/figures/anatomy/drum";
import { LookBack } from "@/components/figures/anatomy/threads";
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
      <SlidingFilter />
      <p>This filter detects vertical edges: bright on the left and dark on the right gives a big number. The other way round gives a big negative number.</p>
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
      <p>Run the sweep and watch the hill grow. Every notch is one more use of a pixel that was fetched once.</p>
      <PinBed />
      <p>
        A real example: ResNet-50, a classic image classifier, has about 25.6 million weights but does roughly 4 billion multiply-adds per
        224×224 image. That is over 150 MACs for every weight fetched, even for a single image. Weights are small enough to keep on-chip, and the work
        is huge and regular. That is why CNNs were the first target of AI accelerators, and why they are usually <strong>compute-bound</strong>: the arithmetic sets the speed. It is the opposite of memory-bound, where the waiting sets the speed.
      </p>

      <h2>RNNs: reading one word at a time</h2>
      <p>
        A <strong>recurrent neural network</strong> (RNN) handles sequences such as text or audio the way you read a sentence: one word at a time,
        keeping a running memory. That memory is a vector called the <strong>hidden state</strong>, written <strong>h</strong>. At each step, a small network (the
        <strong> cell</strong>) combines the current word with the previous hidden state to produce a new hidden state.
      </p>
      <OneWordAtATime />
      <p>Two properties make RNNs awkward for modern hardware:</p>
      <ul>
        <li><strong>A chain of dependencies.</strong> Step 5 needs step 4&apos;s hidden state, which needs step 3&apos;s, and so on. The steps cannot run in parallel. A thousand-word document is a thousand steps in a row, no matter how many arithmetic units you have.</li>
        <li><strong>Little reuse.</strong> Each step is a matrix-<em>vector</em> multiply: every weight is fetched and used once (per sequence in the batch). The only reuse comes from batching different sequences together.</li>
      </ul>
      <p>Watch the gold bead. It is the hidden state, and each RNN pen has to wait for it.</p>
      <LineOrBlock />

      <h2>Transformers: everyone looks at everyone</h2>
      <p>
        The <strong>Transformer</strong> (2017) is the architecture behind today&apos;s language models. It drops the step-by-step chain. Every token
        of the input goes through the same layers <em>at the same time</em>, so the layers become big matrix-<em>matrix</em> multiplies with
        excellent reuse, like a CNN. Instead of a hidden state carried along, tokens share information through <strong>attention</strong>: each token looks back at all earlier tokens and decides which ones matter for it. How it decides is the heart of Part B; here we only need the shape of the work.
      </p>
      <p>Choose &ldquo;it&rdquo; and see which word it looks at hardest.</p>
      <LookBack />
      <Analogy>
        <p>
          An RNN is a game of telephone: each person whispers a summary to the next, and the message must pass down the line in order. A transformer is
          a group chat: everyone can read every earlier message directly, and everyone can be reading at the same time.
        </p>
      </Analogy>
      <p>
        The price of &quot;everyone looks at everyone&quot; is that the number of pairs grows with the <em>square</em> of the length. Double the
        context, and attention does four times the work. For 1,000 tokens that is about half a million pairs; for 2,000 it is two million. This is why long context is expensive. Part D has a whole chapter on cures.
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
