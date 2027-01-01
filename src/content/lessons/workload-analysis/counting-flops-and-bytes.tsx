"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, MatrixGrid, Tex, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";
import { UsedOnce } from "@/components/figures/anatomy/once";
import { SixBytesOneAdd } from "@/components/figures/anatomy/sixbytes";
import { TwoMeters } from "@/components/figures/anatomy/bills";
import { PairBoard } from "@/components/figures/anatomy/pairs";

/* ----------------------------------------------------------------------------
 * 2. Matmul: where 2MNK comes from (kept from the first version).
 * ------------------------------------------------------------------------- */
function MatmulSteps() {
  const steps = [
    { title: "One output element", text: <>Output <Tex>{"C_{ij}"}</Tex> is a dot product of row <Tex>{"i"}</Tex> of A with column <Tex>{"j"}</Tex> of B: <Tex>{"K"}</Tex> MACs, so <Tex>{"2K"}</Tex> FLOPs.</> },
    { title: "One row of outputs", text: <>The same row of A meets every column of B. Row <Tex>{"i"}</Tex> of A is <em>reused</em> <Tex>{"N"}</Tex> times. Reuse is the whole story of this lesson.</> },
    { title: "The whole product", text: <>There are <Tex>{"M \\times N"}</Tex> outputs, each costing <Tex>{"2K"}</Tex>: <Tex>{"2MNK"}</Tex> FLOPs in total. In the ideal case, memory traffic is just: read A once, read B once, write C once.</> },
  ];
  const M = 4, K = 6, N = 5, cell = 26;
  return (
    <Stepper steps={steps} render={(s) => {
      const hlA = (r: number): Tone | undefined => (s === 2 ? "blue" : r === 1 ? "blue" : undefined);
      const hlB = (c: number): Tone | undefined => (s === 0 ? (c === 2 ? "sage" : undefined) : "sage");
      const hlC = (r: number, c: number): Tone | undefined => (s === 0 ? (r === 1 && c === 2 ? "clay" : undefined) : s === 1 ? (r === 1 ? "clay" : undefined) : "clay");
      return (
        <Svg w={580} h={240} label="Matrix multiply C = A times B, with the active row, column and output highlighted">
          <MatrixGrid x={40} y={50} rows={M} cols={K} cell={cell} hl={(r) => hlA(r)} label="A  (M × K)" />
          <Label x={215} y={110} size={22} tone="ink">×</Label>
          <MatrixGrid x={235} y={50} rows={K} cols={N} cell={cell} hl={(_, c) => hlB(c)} label="B  (K × N)" />
          <Label x={385} y={110} size={22} tone="ink">=</Label>
          <MatrixGrid x={405} y={50} rows={M} cols={N} cell={cell} hl={hlC} label="C  (M × N)" />
          <Label x={40 + (K * cell) / 2} y={50 + M * cell + 18} size={12}>K</Label>
          <Label x={235 + (N * cell) / 2} y={50 + K * cell + 18} size={12}>N</Label>
          <Label x={405 + (N * cell) / 2} y={50 + M * cell + 18} size={12}>N</Label>
          <Label x={28} y={50 + (M * cell) / 2 + 4} size={12}>M</Label>
          <Label x={223} y={50 + (K * cell) / 2 + 4} size={12}>K</Label>
        </Svg>
      );
    }} />
  );
}

const presets = [
  { name: "Decode, 1 token", m: 1, k: 4096, n: 4096 },
  { name: "Decode, 64 users", m: 64, k: 4096, n: 4096 },
  { name: "Prefill, 2048 tokens", m: 2048, k: 4096, n: 4096 },
  { name: "Square 8192³", m: 8192, k: 8192, n: 8192 },
];

function MatmulCalc() {
  const [m, setM] = useState(0);
  const [k, setK] = useState(12);
  const [n, setN] = useState(12);
  const [b, setB] = useState(2);
  const M = 2 ** m, K = 2 ** k, N = 2 ** n;
  const flops = 2 * M * N * K;
  const bytesA = b * M * K, bytesB = b * K * N, bytesC = b * M * N;
  const bytes = bytesA + bytesB + bytesC;
  const ai = flops / bytes;
  const btn = (on: boolean) => `rounded-full border px-3 py-1 text-sm transition ${on ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`;
  let x = 0;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2">
        {presets.map((p) => (
          <button key={p.name} className={btn(M === p.m && K === p.k && N === p.n)}
            onClick={() => { setM(Math.log2(p.m)); setK(Math.log2(p.k)); setN(Math.log2(p.n)); }}>{p.name}</button>
        ))}
      </div>
      <div className="space-y-2">
        <Slider label="M (tokens / rows)" value={m} min={0} max={14} onChange={setM} format={() => String(M)} />
        <Slider label="K (input size)" value={k} min={4} max={14} onChange={setK} format={() => String(K)} />
        <Slider label="N (output size)" value={n} min={4} max={14} onChange={setN} format={() => String(N)} />
      </div>
      <div className="mt-3">
        <Choice label="Bytes per number" value={b} onChange={setB} options={[{ value: 1, label: "1 (FP8/INT8)" }, { value: 2, label: "2 (FP16)" }, { value: 4, label: "4 (FP32)" }]} />
      </div>
      <Stats items={[["FLOPs", fmt(flops)], ["Bytes moved", fmt(bytes, "B")], ["Intensity", `${ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B`]]} />
      <Svg w={600} h={70} label="Share of bytes moved for A, B and C">
        <Label x={10} y={14} anchor="start" size={11}>where the bytes go</Label>
        {([["A (activations in)", bytesA, "blue"], ["B (weights)", bytesB, "sage"], ["C (activations out)", bytesC, "clay"]] as const).map(([name, v, tone]) => {
          const w = (v / bytes) * 580;
          const el = (
            <g key={name}>
              <rect x={10 + x} y={22} width={Math.max(w, 0)} height={28} fill={palette[tone]} fillOpacity={0.45} stroke={palette.line} />
              {w > 120 && <Label x={10 + x + w / 2} y={41} size={12} tone="ink" bold>{name} {Math.round((v / bytes) * 100)}%</Label>}
            </g>
          );
          x += w;
          return el;
        })}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Convolution: a filter sliding over an image, with a counter.
 * ------------------------------------------------------------------------- */
function ConvSlide() {
  const [play, btn] = usePlay();
  const G = 6, k = 3, out = G - k + 1, cell = 26;
  const positions = Array.from({ length: out * out }, (_, i) => [Math.floor(i / out), i % out]);
  return (
    <div>
      <Svg w={600} h={220} label="A 3 by 3 filter slides over a 6 by 6 image; each position produces one output number">
        <MatrixGrid x={30} y={40} rows={G} cols={G} cell={cell} label="Input image (6×6, 1 channel)" />
        <motion.rect key={play} width={k * cell - 2} height={k * cell - 2} rx={6} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} strokeWidth={2}
          initial={{ x: 30, y: 40 }}
          animate={play ? { x: positions.map(([, c]) => 30 + c * cell), y: positions.map(([r]) => 40 + r * cell) } : { x: 30, y: 40 }}
          transition={{ duration: 6, ease: "linear" }} />
        <Label x={250} y={120} size={20} tone="ink">→</Label>
        <MatrixGrid x={290} y={66} rows={out} cols={out} cell={cell} label="Output (4×4)" />
        {positions.map(([r, c], i) => (
          <motion.rect key={`${play}-${i}`} x={290 + c * cell} y={66 + r * cell} width={cell - 2} height={cell - 2} rx={4} fill={palette.clay}
            initial={{ opacity: 0 }} animate={{ opacity: play ? 0.55 : 0 }} transition={{ delay: play ? (i / positions.length) * 6 + 0.2 : 0, duration: 0.2 }} />
        ))}
        <Label x={480} y={60} anchor="start" size={12} tone="ink" bold>Per output:</Label>
        <Label x={480} y={80} anchor="start" size={12}>3 × 3 = 9 MACs</Label>
        <Label x={480} y={104} anchor="start" size={12} tone="ink" bold>All outputs:</Label>
        <Label x={480} y={124} anchor="start" size={12}>16 × 9 = 144 MACs</Label>
        <Label x={480} y={148} anchor="start" size={12} tone="ink" bold>Weights:</Label>
        <Label x={480} y={168} anchor="start" size={12}>only 9, reused 16×</Label>
      </Svg>
      <div className="mt-2">{btn}</div>
    </div>
  );
}

function ConvCalc() {
  const [hw, setHw] = useState(56);
  const [cin, setCin] = useState(64);
  const [cout, setCout] = useState(64);
  const [k, setK] = useState(3);
  const s = 2;
  const flops = 2 * hw * hw * cin * k * k * cout;
  const inB = s * hw * hw * cin, wB = s * k * k * cin * cout, outB = s * hw * hw * cout;
  const bytes = inB + wB + outB;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Image size (H = W)" value={hw} min={7} max={224} onChange={setHw} />
        <Slider label="Input channels" value={cin} min={3} max={2048} onChange={setCin} />
        <Slider label="Output channels (filters)" value={cout} min={8} max={2048} onChange={setCout} />
        <Slider label="Filter size k×k" value={k} min={1} max={7} step={2} onChange={setK} format={(v) => `${v}×${v}`} />
      </div>
      <Stats items={[["FLOPs", fmt(flops)], ["Bytes (FP16)", fmt(bytes, "B")], ["Intensity", `${(flops / bytes).toFixed(0)} FLOP/B`]]} />
      <div className="mt-4">
        <Bars format={(v) => fmt(v, "B")} items={[
          { label: "Input activations", value: inB, tone: "blue" },
          { label: "Filter weights", value: wB, tone: "sage" },
          { label: "Output activations", value: outB, tone: "clay" },
        ]} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">Output size equals input size here ("same" padding, stride 1). Try 224 / 3 / 64 (an early layer) vs 7 / 2048 / 512 (a late layer).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Many times now we have said, loosely, that AI hardware is limited by arithmetic and by data movement. Now we put numbers on it. Before running a single line of code, you can sit down with a pencil and work out two numbers for any piece of a model:
        <strong> how much arithmetic it does</strong> and <strong>how many bytes it must move</strong>. Those two numbers, and their ratio,
        predict whether the chip will be busy or bored. This chapter teaches you to count them for the operations that make up a neural network.
      </p>

      <h2>Every operation sends two bills</h2>
      <Analogy>
        <p>
          Think of a kitchen. Cooking takes time (chopping, stirring), and so do grocery deliveries. A recipe that needs one onion
          for an hour of slow cooking keeps the cook busy and the delivery driver idle. A recipe that needs a whole truckload of
          ingredients for one quick stir leaves the cook waiting at the door. To plan a kitchen you need both numbers: how much
          cooking, and how many deliveries.
        </p>
      </Analogy>
      <p>For a computer, the two bills are:</p>
      <ul>
        <li>
          <strong>FLOPs</strong>: the number of <Term tip="Floating-point operation: one addition or one multiplication on floating-point numbers. Not to be confused with FLOP/s, which is a rate (operations per second).">floating-point operations</Term>.
          One add is 1 FLOP; one multiply is 1 FLOP. A <strong>multiply-accumulate (MAC)</strong>, <Tex>{"c \\leftarrow c + a\\times b"}</Tex>, is therefore <strong>2 FLOPs</strong>.
        </li>
        <li>
          <strong>Bytes</strong>: data moved between main memory (the GPU&apos;s HBM or a CPU&apos;s DRAM) and the chip. We count the <em>ideal</em> case,
          where every input is read once and every output written once. Real code can only do worse.
        </li>
      </ul>
      <p>Their ratio is the arithmetic intensity you met with matrix multiplication. Here is its exact form:</p>

      <p>Push in a job card and read the two meters. The pointer shows who has to wait.</p>
      <TwoMeters />
      <Tex block>{"\\text{arithmetic intensity } I = \\frac{\\text{FLOPs}}{\\text{bytes moved}} \\quad \\left[\\tfrac{\\text{FLOP}}{\\text{byte}}\\right]"}</Tex>
      <Picture>
        <p>
          Intensity is &ldquo;how much cooking per grocery bag&rdquo;. High intensity: each byte that arrives is used for lots of arithmetic. Low intensity: bytes arrive,
          get used once, and leave. Keep this picture; the next two chapters are built on it.
        </p>
      </Picture>
      <Callout kind="warn" title="FLOPs vs FLOP/s vs MACs">
        <strong>FLOPs</strong> (a count) is how much work a job contains. <strong>FLOP/s</strong> (a rate) is how fast a chip can do work. Vendors quote FLOP/s
        counting a MAC as 2; some papers count MACs instead and get numbers half as large. Always check which one you are reading.
      </Callout>

      <h2>The simplest case: a dot product</h2>
      <p>
        Multiply two lists pairwise and add up the results. Watch the counters: each pair costs 4 bytes to bring in (two FP16 numbers) and buys 2 FLOPs of work.
      </p>
      <UsedOnce />
      <p>
        However long the vectors are, the ratio never changes: 2 FLOPs per 4 bytes, <strong>0.5 FLOP/byte</strong>. Nothing is reused. That makes a dot product
        on its own a &ldquo;grocery-heavy&rdquo; recipe, and as we will see, a modern GPU needs hundreds of FLOPs per byte to stay busy.
      </p>

      <h2>Matrix multiply: the operation that dominates</h2>
      <p>
        A layer of neurons multiplies an activation matrix <Tex>{"A"}</Tex> (<Tex>{"M"}</Tex> tokens × <Tex>{"K"}</Tex> inputs) by a weight matrix
        <Tex>{"B"}</Tex> (<Tex>{"K"}</Tex> inputs × <Tex>{"N"}</Tex> outputs). Each output element is one dot product of length <Tex>{"K"}</Tex>.
      </p>
      <Figure title="Every row is used again and again" caption="Step through where 2MNK comes from. Notice how each row of A is used again and again.">
        <MatmulSteps />
      </Figure>
      <Tex block>{"\\text{FLOPs} = 2MNK \\qquad \\text{bytes} = s\\,(MK + KN + MN)"}</Tex>
      <p>
        where <Tex>{"s"}</Tex> is bytes per number (2 for FP16). The big difference from a dot product: the work grows as a <em>product</em> of three sizes,
        while the data only grows as products of two. Every number in A is used <Tex>{"N"}</Tex> times and every weight in B is used <Tex>{"M"}</Tex> times.
        That reuse is free intensity.
      </p>
      <h3>Worked example: one weight matrix of a 7-billion-parameter model</h3>
      <p>
        Take a weight matrix of size 4096 × 4096 (typical for a model with ~7 billion parameters) in FP16, and push one token through it (<Tex>{"M = 1"}</Tex>):
      </p>
      <ul>
        <li>FLOPs: <Tex>{"2 \\times 1 \\times 4096 \\times 4096 \\approx 33.6"}</Tex> million.</li>
        <li>Bytes: weights <Tex>{"2 \\times 4096^2 \\approx 33.6"}</Tex> MB, plus a tiny 8 KB in and 8 KB out.</li>
        <li>Intensity: <strong>≈ 1 FLOP/byte</strong>. The weights dominate, and each is used exactly once.</li>
      </ul>
      <p>
        Now push 2,048 tokens through the same weights at once (a long prompt). FLOPs grow 2,048×, but the weights are still read only once:
        intensity jumps to about <strong>1,000 FLOP/byte</strong>. Same layer, a thousand times more &ldquo;cooking per bag&rdquo;. Try it:
      </p>
      <Figure title="Count the work and the bytes" caption="Matmul calculator. Click the presets, then watch where the bytes go: at M = 1 almost all traffic is weights.">
        <MatmulCalc />
      </Figure>
      <Callout>
        FLOPs scale with <Tex>{"M \\cdot N \\cdot K"}</Tex>; bytes scale with <Tex>{"MK + KN + MN"}</Tex>. When one dimension is tiny (<Tex>{"M = 1"}</Tex>),
        intensity collapses to about <Tex>{"2/s"}</Tex>, no matter how large the matrix. When all three are large, intensity grows roughly with the smallest of them.
      </Callout>

      <h2>Convolution: a matmul in disguise</h2>
      <p>
        Remember the sliding filter of a CNN: at each position it does a little dot product with the pixels underneath. A real layer has many filters, and each one makes its own output image, called a <strong>channel</strong>. The next layer&apos;s filters look through all of those channels at once.
      </p>
      <Figure title="The same nine weights at every stop" caption="Press Play: one 3×3 filter visits 16 positions. Its 9 weights are reused at every stop.">
        <ConvSlide />
      </Figure>
      <p>
        Unroll the sliding windows and the arithmetic is exactly a matmul with <Tex>{"M = H_o W_o"}</Tex> (output pixels), <Tex>{"K = C_{in} k^2"}</Tex> (pixels under a filter) and
        <Tex>{"N = C_{out}"}</Tex> (filters):
      </p>
      <Tex block>{"\\text{FLOPs} = 2\\, H_o W_o \\cdot C_{in} k^2 \\cdot C_{out}"}</Tex>
      <p>
        Bytes are counted from the real tensors (input image, filters, output image), not the unrolled copy, because good kernels never build it in memory.
        Early layers have big images and few channels, so <em>activations</em> dominate traffic; late layers have tiny images and many channels, so <em>weights</em> dominate.
      </p>
      <Figure title="Early and late layers differ" caption="Convolution calculator (batch 1, FP16). Compare an early layer with a late one.">
        <ConvCalc />
      </Figure>

      <h2>The cheap-looking operations: one number at a time</h2>
      <p>
        Element-wise operations, such as activation functions, adding two tensors and scaling, touch every number but do only a handful of FLOPs each. They look free on a FLOP count,
        but they are pure grocery runs:
      </p>
      <SixBytesOneAdd />
      <p>On a GPU, a job like this is limited entirely by memory speed.</p>
      <p>This is why the fusion from <em>Models as computational graphs</em> pays off: if the data is already on-chip, the extra trip disappears.</p>

      <h2>A preview: attention grows with the square of the length</h2>
      <p>
        One operation is left, and you only need its outline for now. In a Transformer, tokens share information through attention: each token looks at the
        others and takes a little from each. Part B shows how. To count the work, all we need is this: every token is described by a list of <Tex>{"d"}</Tex> numbers,
        and for every <em>pair</em> of tokens the model does two small jobs.
      </p>

      <p>In the loom below, each pair costs 32 FLOPs, because the lists are short, with <Tex>{"d = 8"}</Tex>. The two jobs under it show where that number comes from.</p>
      <PairBoard />
      <ol>
        <li><strong>Compare.</strong> A dot product of two lists of length <Tex>{"d"}</Tex> says how well the pair matches: <Tex>{"2d"}</Tex> FLOPs.</li>
        <li><strong>Collect.</strong> One list is scaled by that match and added to a running total: another <Tex>{"2d"}</Tex> FLOPs.</li>
      </ol>
      <p>With <Tex>{"n"}</Tex> tokens there are <Tex>{"n \\times n"}</Tex> pairs, so:</p>
      <Tex block>{"\\text{FLOPs} \\approx n^2 \\times 4d = 4n^2 d"}</Tex>
      <p>
        By hand: 10 tokens with <Tex>{"d = 8"}</Tex> make 100 pairs of 32 FLOPs each, 3,200 in total. Twice as many tokens make 400 pairs and 12,800 FLOPs, four times the work.
      </p>
      <p>
        While <em>writing</em>, only the one new token has to look back at the <Tex>{"n"}</Tex> earlier ones, so the work is <Tex>{"4nd"}</Tex>. But for every earlier token
        it must read two stored lists from the KV cache, <Tex>{"2nd"}</Tex> numbers of <Tex>{"s"}</Tex> bytes each. The intensity is
        <Tex>{"4nd / (2nds) = 2/s"}</Tex>: with 2-byte numbers that is 1, however long the text gets.
      </p>

      <h2>Putting it together: a rule of thumb for a whole model</h2>
      <p>
        Add up every layer and you get one of the most useful approximations in the field. Almost all of a language model&apos;s weights sit in matrices, and each weight does
        one MAC, or 2 FLOPs, per token. So for a model with <Tex>{"P"}</Tex> parameters, leaving out the attention between tokens:
      </p>
      <Tex block>{"\\text{FLOPs per token} \\approx 2P \\qquad \\text{weight bytes per decode step} \\approx s\\,P"}</Tex>
      <DataTable
        head={["Model (2 bytes per weight)", "FLOPs per token", "Weight bytes read per step", "Intensity at 1 token"]}
        rows={[
          ["8B parameters", "≈ 16 GFLOP", "≈ 16 GB", "≈ 1"],
          ["70B parameters", "≈ 140 GFLOP", "≈ 140 GB", "≈ 1"],
          ["405B parameters", "≈ 810 GFLOP", "≈ 810 GB", "≈ 1"],
        ]}
      />
      <p>
        Generating one token for one user reads every weight once and uses it once. That intensity of about 1 is the single most important number in LLM inference,
        and the next two chapters explain why it is so bad, and what to do about it.
      </p>
      <Callout kind="warn" title="What counting leaves out">
        Ideal byte counts assume perfect reuse through caches and on-chip memory; real kernels move more. FLOP counts ignore whether the chip has a fast unit
        for that kind of FLOP (an exponential, for example, does not run on matrix units). Counting gives you a floor on bytes and a fixed amount of work; it is a
        starting point, not a stopwatch.
      </Callout>

      <Recap items={[
        <>Every operation has two costs: <strong>FLOPs</strong> (arithmetic) and <strong>bytes</strong> (data moved to and from memory). A MAC is 2 FLOPs.</>,
        <><strong>Arithmetic intensity</strong> = FLOPs ÷ bytes: how much work each byte buys. It belongs to the operation, not the chip.</>,
        <>Matmul: <Tex>{"2MNK"}</Tex> FLOPs over <Tex>{"s(MK+KN+MN)"}</Tex> bytes. Reuse makes intensity grow with size; a skinny dimension kills it.</>,
        <>Convolution is a matmul in disguise; attention does about <Tex>{"4n^2d"}</Tex> FLOPs, so its work grows with the square of the text length.</>,
        <>A dense model does ≈ <Tex>{"2P"}</Tex> FLOPs per token and decoding reads ≈ <Tex>{"sP"}</Tex> bytes: intensity ≈ 1 for a single user.</>,
      ]} />
      <p>Next: <em>Matrix times vector, or matrix times matrix?</em>, which takes the odd result from this chapter, 1 FLOP per byte for one token and 1,000 for a long prompt, and shows where the difference comes from.</p>
    </>
  );
}
