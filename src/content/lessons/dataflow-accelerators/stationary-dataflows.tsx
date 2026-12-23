"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Choice, Bars, Tex, Code, DataTable, ImageSlot,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Global-buffer traffic of one GEMM, O[M×N] = I[M×K] · W[K×N], on a P×P array,
 * for the three classic dataflows. Simple counting model (see the text):
 *  - the stationary tensor is read once;
 *  - a streamed tensor is re-read once per tile of the *other* spatial dimension;
 *  - when K is split across tiles, partial sums are written and read back
 *    between tiles, unless an accumulator memory beside the array holds them.
 * Inputs and weights are BF16 (2 bytes), partial sums FP32 (4 bytes).
 * ------------------------------------------------------------------------- */
const P = 128;
type Shape = "q" | "up";
const SHAPES: Record<Shape, { label: string; K: number; N: number }> = {
  q: { label: "Q projection, 4096 → 4096", K: 4096, N: 4096 },
  up: { label: "MLP up projection, 4096 → 14336", K: 4096, N: 14336 },
};

function traffic(M: number, K: number, N: number, acc: boolean) {
  const c = (x: number) => Math.ceil(x / P);
  const psum = acc ? M * N * 2 : (M * N * c(K) + M * N * (c(K) - 1)) * 4; // bytes
  const out = M * N * 2;
  return {
    ws: { I: M * K * c(N) * 2, W: K * N * 2, O: acc ? out : psum },
    os: { I: M * K * c(N) * 2, W: K * N * c(M) * 2, O: out },
    is: { I: M * K * 2, W: K * N * c(M) * 2, O: acc ? out : psum },
    min: M * K * 2 + K * N * 2 + out,
  };
}

function TrafficCalc() {
  const [shape, setShape] = useState<Shape>("q");
  const [logM, setLogM] = useState(0);
  const [acc, setAcc] = useState<"yes" | "no">("no");
  const M = 2 ** logM;
  const { K, N } = SHAPES[shape];
  const t = traffic(M, K, N, acc === "yes");
  const mb = (b: number) => b / 1e6;
  const tot = (x: { I: number; W: number; O: number }) => x.I + x.W + x.O;
  const f = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(2)} GB` : `${v.toFixed(v < 10 ? 2 : 0)} MB`);
  return (
    <div>
      <Choice value={shape} onChange={setShape} options={(Object.keys(SHAPES) as Shape[]).map((k) => ({ value: k, label: SHAPES[k].label }))} />
      <div className="mt-2" />
      <Choice label="Accumulator memory beside the array?" value={acc} onChange={setAcc}
        options={[{ value: "no", label: "No: partial sums go back to the buffer" }, { value: "yes", label: "Yes: partial sums stay local" }]} />
      <div className="mt-3" />
      <Slider label="Tokens in the batch, M" value={logM} min={0} max={13} onChange={setLogM} format={() => M.toLocaleString("en-US")} />
      <div className="mt-3" />
      <Bars format={f} items={[
        { label: "Weight stationary", value: mb(tot(t.ws)), tone: "blue", note: `W ${f(mb(t.ws.W))}, I ${f(mb(t.ws.I))}, sums ${f(mb(t.ws.O))}` },
        { label: "Output stationary", value: mb(tot(t.os)), tone: "sage", note: `W ${f(mb(t.os.W))}, I ${f(mb(t.os.I))}, sums ${f(mb(t.os.O))}` },
        { label: "Input stationary", value: mb(tot(t.is)), tone: "plum", note: `W ${f(mb(t.is.W))}, I ${f(mb(t.is.I))}, sums ${f(mb(t.is.O))}` },
        { label: "Floor: every tensor moved once", value: mb(t.min), tone: "muted" },
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Simplified counting model on a 128×128 array, BF16 inputs and weights, FP32 partial sums. Traffic to the on-chip global buffer, not DRAM.</p>
    </div>
  );
}

/** Which dataflows can fill a P×P array when M is small. */
function FillCalc() {
  const [m, setM] = useState(1);
  const used = (a: number) => Math.min(a, P) / P;
  return (
    <div>
      <Slider label="Tokens in the batch, M" value={m} min={1} max={256} onChange={setM} />
      <Stats items={[
        ["Weight stationary (array holds K × N)", `${(used(4096) * used(4096) * 100).toFixed(0)}% of cells hold data, but each loaded tile is used by only ${m} row${m > 1 ? "s" : ""}`],
        ["Output stationary (array holds M × N)", `${(used(m) * 100).toFixed(m < 13 ? 1 : 0)}% of cells hold an output`],
        ["Input stationary (array holds M × K)", `${(used(m) * 100).toFixed(m < 13 ? 1 : 0)}% of cells hold an input`],
      ]} />
    </div>
  );
}

const ROW_FILTER = [1, 2, 1];
const ROW_INPUT = [3, 1, 4, 1, 5];

export default function Chapter() {
  return (
    <>
      <p>
        Every multiply-accumulate in a neural network touches three numbers: a <strong>weight</strong>, an <strong>input</strong> activation, and a
        <strong> partial sum</strong> that it reads, adds to, and writes back. In <em>How a systolic array computes</em> you saw two ways to arrange this on
        a grid: keep the outputs still and stream the rest (output stationary), or keep the weights still and stream the rest (weight stationary). Those are
        two members of a small family of <strong>dataflows</strong>.
      </p>
      <p>
        A dataflow is a decision about which of the three numbers stays put inside each processing element (PE) while the other two move. That sounds like
        a detail. It is not: on a modern accelerator, moving a number costs more energy than multiplying it, so the dataflow decides how much of the chip&rsquo;s
        power goes into arithmetic and how much into shuffling data. In this chapter you will see where the energy goes, meet the four classic dataflows,
        count the memory traffic each one causes for a real Llama layer, work through Eyeriss&rsquo;s clever row-stationary dataflow by hand, and see which
        dataflows hide inside chips and kernels you already know.
      </p>

      <h2>Where the energy goes</h2>
      <p>
        In <em>Hardware cost of multipliers and MACs</em> you compared the energy of arithmetic with the energy of memory. Researchers at MIT who designed the
        Eyeriss accelerator measured the same thing from the point of view of a single MAC in a spatial chip. Normalising the cost of one MAC to 1, they
        reported roughly these relative energies to fetch one operand:
      </p>
      <DataTable
        head={["Where the operand comes from", "Typical size", "Energy relative to one MAC"]}
        rows={[
          ["The PE's own register file", "under 1 KB", "about 1×"],
          ["A neighbouring PE", "(one hop on the array)", "about 2×"],
          ["The on-chip global buffer", "100 to 500 KB", "about 6×"],
          ["Off-chip DRAM", "gigabytes", "about 200×"],
        ]}
      />
      <p>
        Now count. A MAC needs a weight, an input and a partial sum, and writes the partial sum back: four accesses. If all four went to DRAM, one MAC
        would cost about <Tex>{"4 \\times 200 = 800"}</Tex> times the arithmetic itself. If all four came from the PE&rsquo;s registers, about 4 times. The two
        hundred-fold gap between those is what a dataflow is trying to close. The goal is simple to state: <strong>serve as many accesses as possible from the
        cheap levels</strong>, by reusing each value many times once it has climbed down the hierarchy.
      </p>
      <ImageSlot
        id="energy-ladder"
        title="The energy ladder of one operand fetch"
        brief={<>A vertical ladder of four rungs, cheapest at the bottom. Bottom rung: a tiny box inside a PE labelled &ldquo;register file, 1×&rdquo;
          (sage). Next: two PEs side by side with an arrow between them, &ldquo;neighbour PE, 2×&rdquo;. Next: a wide ochre bar &ldquo;global buffer (SRAM),
          6×&rdquo;. Top: a large blue block off the chip outline, &ldquo;DRAM, 200×&rdquo;. To the right of each rung, a horizontal bar proportional to the cost
          on a log scale (1, 2, 6, 200), with the DRAM bar dramatically longer. A small MAC symbol at the bottom labelled &ldquo;the arithmetic: 1×&rdquo;.
          The reader should notice that a DRAM fetch costs as much as two hundred multiply-adds.</>}
      />

      <h2>Three kinds of reuse</h2>
      <p>
        Take one layer, <Tex>{"O = I \\cdot W"}</Tex>, with <Tex>{"M"}</Tex> tokens, <Tex>{"K"}</Tex> input features and <Tex>{"N"}</Tex> output features:
      </p>
      <Tex block>{"O_{mn} = \\sum_{k=1}^{K} I_{mk}\\, W_{kn}"}</Tex>
      <p>Each of the three tensors can be reused, in a different way:</p>
      <ul>
        <li><strong>Weight reuse.</strong> Weight <Tex>{"W_{kn}"}</Tex> is used once for every token: <Tex>{"M"}</Tex> times. For the Q projection of
          Llama 3 8B in a 2,048-token prefill, that is 2,048 uses per weight. In a decode step with one sequence, it is one use.</li>
        <li><strong>Input reuse.</strong> Input <Tex>{"I_{mk}"}</Tex> is used once for every output feature: <Tex>{"N"}</Tex> times, 4,096 times for the
          Q projection, regardless of batch size.</li>
        <li><strong>Partial-sum reuse.</strong> Output <Tex>{"O_{mn}"}</Tex> is built up from <Tex>{"K"}</Tex> products. Its running sum is read and written
          <Tex>{"K"}</Tex> times, 4,096 times, before it is final.</li>
      </ul>
      <p>
        A PE only has room for a few numbers, so it cannot exploit all three kinds of reuse at once. It can pin one kind of number in its registers and use it
        until its reuse is exhausted. The other two must travel: between PEs (cheap), or to and from the global buffer (less cheap). That choice is the
        dataflow.
      </p>
      <Analogy title="A kitchen with one tiny counter">
        <p>
          Return to the kitchen from Part A. Each cook (PE) has a counter with room for one item. A cook making many sandwiches can keep the <em>knife and
          butter</em> on the counter and have bread brought over (one thing stays, the others come and go), or keep the <em>sandwich being built</em> on the
          counter and have each ingredient brought over in turn. Either way someone is walking to the pantry. The dataflow decides who walks, for what,
          and how often.
        </p>
      </Analogy>

      <h2>The four classic dataflows</h2>
      <p>
        Vivienne Sze, Yu-Hsin Chen, Joel Emer and colleagues, who built Eyeriss, sorted accelerators into a few families by what stays in the PE. Here
        they are, in the order they are easiest to understand.
      </p>
      <h3>Weight stationary (WS)</h3>
      <p>
        Each PE loads a weight once and keeps it. Inputs are broadcast or passed along so that every PE holding a weight that needs them sees them, and partial
        sums flow from PE to PE (down a column, in a systolic array) collecting one product from each. This is the TPU&rsquo;s MXU and NVIDIA&rsquo;s open-source
        NVDLA. It is natural for inference, where weights are the one tensor that is the same for every request.
      </p>
      <h3>Output stationary (OS)</h3>
      <p>
        Each PE owns one output and keeps its running sum in a register from the first product to the last. Inputs and weights both stream past. The 3×3
        example of the previous chapter was output stationary, as was the ShiDianNao vision accelerator. Partial sums never travel, which saves the accesses
        that happen most often (<Tex>{"K"}</Tex> per output), at the cost of streaming two tensors instead of one.
      </p>
      <h3>Input stationary (IS)</h3>
      <p>
        Each PE holds an input activation and keeps it while weights stream past and partial sums move on to be finished elsewhere. It is the mirror image of
        weight stationary, with inputs and weights swapped. It is rarer, but useful when inputs are reused far more than weights, as in the sparse CNN
        accelerator SCNN.
      </p>
      <h3>Row stationary (RS)</h3>
      <p>
        Eyeriss&rsquo;s own dataflow, designed for convolutions. Instead of maximising one kind of reuse, each PE holds a <em>row</em> of filter weights, slides a row
        of the input past it, and passes rows of partial sums to its neighbour. It tries to exploit all three kinds of reuse a little. It gets its own
        section below.
      </p>
      <ImageSlot
        id="three-dataflows"
        title="Weight, output and input stationary side by side"
        brief={<>Three panels, each a row of four PE boxes under a long ochre bar &ldquo;global buffer&rdquo;. In every PE, a small coloured square shows what is
          pinned, with a pin icon: blue &ldquo;W&rdquo; (weight stationary), sage &ldquo;O&rdquo; (output stationary), plum &ldquo;I&rdquo; (input stationary). Arrows
          between the buffer and the PEs and between neighbouring PEs show what moves: in WS, clay input arrows broadcast down and sage partial-sum arrows hop
          PE to PE and finally up to the buffer; in OS, blue weight arrows and clay input arrows both stream in, and only one sage arrow per PE goes up at the
          very end (&ldquo;written once&rdquo;); in IS, blue weight arrows stream and sage partial sums hop. Under each panel, one line: &ldquo;WS: weights read once,
          sums travel&rdquo;, &ldquo;OS: sums never travel, two tensors stream&rdquo;, &ldquo;IS: inputs read once, sums travel&rdquo;. The reader should notice that in every
          panel exactly one thing is pinned and two things move.</>}
      />

      <h2>Counting the traffic for a real layer</h2>
      <p>
        Let us make this quantitative for a 128×128 array, the size of an MXU in most TPUs, running a Llama 3 8B projection. A 2D array has room for two of the
        three GEMM dimensions; the third streams through over time. Each dataflow picks a different pair:
      </p>
      <DataTable
        head={["Dataflow", "Array holds a tile of", "Streams through time", "Tensor read once"]}
        rows={[
          ["Weight stationary", "W: K × N (128 × 128)", "the M token rows", "W"],
          ["Output stationary", "O: M × N", "the K reduction", "O (written once)"],
          ["Input stationary", "I: M × K", "the N output columns", "I"],
        ]}
      />
      <p>
        Now think about the tensors that are <em>not</em> stationary. Take weight stationary. The array holds a 128×128 tile of <Tex>{"W"}</Tex>, so to cover a
        4096×4096 weight matrix it must be loaded with <Tex>{"32 \\times 32 = 1024"}</Tex> tiles. Each time, all <Tex>{"M"}</Tex> token rows must stream through
        with the matching 128 input values. So each input value is read once for every tile in its row of tiles: <Tex>{"N/128 = 32"}</Tex> times. That gives a
        simple rule:
      </p>
      <Tex block>{"\\text{reads of a streamed tensor} = (\\text{its size}) \\times \\frac{\\text{the other spatial dimension}}{128}"}</Tex>
      <p>
        Apply it to all three dataflows, with <Tex>{"\\lceil \\cdot \\rceil"}</Tex> meaning &ldquo;round up&rdquo; (a partial tile still costs a full pass):
      </p>
      <DataTable
        head={["Dataflow", "Weight reads", "Input reads", "Partial-sum traffic"]}
        rows={[
          ["Weight stationary", <Tex key="a">{"KN"}</Tex>, <Tex key="b">{"MK \\lceil N/128 \\rceil"}</Tex>, <>write and re-read <Tex>{"MN"}</Tex> sums about <Tex>{"\\lceil K/128 \\rceil"}</Tex> times</>],
          ["Output stationary", <Tex key="c">{"KN \\lceil M/128 \\rceil"}</Tex>, <Tex key="d">{"MK \\lceil N/128 \\rceil"}</Tex>, <>write <Tex>{"MN"}</Tex> results once</>],
          ["Input stationary", <Tex key="e">{"KN \\lceil M/128 \\rceil"}</Tex>, <Tex key="f">{"MK"}</Tex>, <>write and re-read <Tex>{"MN"}</Tex> sums about <Tex>{"\\lceil K/128 \\rceil"}</Tex> times</>],
        ]}
      />
      <p>
        Work through the Q projection (<Tex>{"K = N = 4096"}</Tex>) with a 4,096-token prefill, counting elements. The weights are 16.8 million values. Any streamed
        tensor costs <Tex>{"4096 \\times 4096 \\times 32 \\approx 537"}</Tex> million reads. So:
      </p>
      <ul>
        <li><strong>Output stationary:</strong> two streamed tensors, about 537 M + 537 M reads, plus 16.8 M result writes. About 1.09 billion accesses.</li>
        <li><strong>Weight stationary:</strong> 16.8 M weight reads plus 537 M input reads, but partial sums: 32 tiles along <Tex>{"K"}</Tex> each produce 16.8 M
          partial sums that must be written and read back. That adds about a billion accesses, in 4-byte FP32 at that.</li>
        <li><strong>Weight stationary with an accumulator memory:</strong> if a dedicated SRAM beside the array holds the partial sums while the 32 tiles are
          added (as the TPU&rsquo;s accumulators do), the partial-sum traffic to the global buffer disappears. Total: about 16.8 M + 537 M + 16.8 M, roughly half
          of output stationary.</li>
      </ul>
      <p>Try it yourself, including the case that matters most for LLM serving, a single decode token:</p>
      <Figure caption="Start at M = 1 (one decode token): all three dataflows land on the same floor, the cost of reading every weight once. Then raise M to 4,096 and switch the accumulator on and off. Notice that the dataflows only differ once there is reuse to exploit.">
        <TrafficCalc />
      </Figure>
      <Callout title="What the calculator shows">
        <p>
          At decode, <Tex>{"M = 1"}</Tex>, every dataflow is dominated by reading the weights once, and no choice of what stays put can avoid that: the weights
          have no reuse to exploit. Dataflows only matter when there is reuse, which in LLM inference means prefill or large decode batches. And the best
          real designs are hybrids: weight stationary in the array, output stationary in the accumulators beside it.
        </p>
      </Callout>
      <p>
        Traffic is not the only issue at small <Tex>{"M"}</Tex>. Look at what each dataflow places in the array. Output and input stationary put the <Tex>{"M"}</Tex> dimension
        across one side of the array, so with a single token only one row out of 128 has anything to do. Weight stationary fills the whole array with weights, but
        each loaded tile is used for only <Tex>{"M"}</Tex> ticks before the next one is needed, so the array waits on weight loading (the TPU v1 bottleneck from
        <em> TPU architecture</em>).
      </p>
      <Figure caption="Drag M from 1 upwards. Notice that output and input stationary cannot even occupy the array until M reaches the array side, while weight stationary occupies it but starves for weights.">
        <FillCalc />
      </Figure>
      <Quiz
        q="In the simple counting model, why does output stationary read the weights ⌈M/128⌉ times while weight stationary reads them once?"
        choices={[
          "Output stationary stores weights in FP32, so it needs more reads",
          "Output stationary holds a tile of outputs, so every 128 tokens form a new tile that needs all the weights streamed through again",
          "Weight stationary compresses the weights",
          "Output stationary has no global buffer",
        ]}
        answer={1}
        explain={<>An output-stationary array covers 128 tokens × 128 output features at a time. To finish those outputs, all K weights of those 128 columns must stream past.
          The next group of 128 tokens is a new tile, and the same weights must stream past again. Weight stationary instead loads each weight once and streams all M tokens
          through it.</>}
      />

      <h2>Row stationary, by hand</h2>
      <p>
        Transformers are mostly plain matrix multiplies, but convolutions dominated vision models when Eyeriss was built (2016), and they have a richer reuse
        structure. In a convolution, a small filter slides across an image, so every weight is reused at many positions, every input pixel is used by several
        overlapping filter positions, and every output sums many products. Eyeriss&rsquo;s <strong>row stationary</strong> dataflow tries to catch all three.
      </p>
      <h3>One PE: a 1D convolution</h3>
      <p>
        The building block is a one-dimensional convolution done entirely inside one PE. The PE keeps one row of the filter in its registers, here three
        weights <Tex>{"[1, 2, 1]"}</Tex>, and one row of the input, <Tex>{"[3, 1, 4, 1, 5]"}</Tex>, slides past. Each output is the dot product of the filter
        with a window of three inputs:
      </p>
      <DataTable
        head={["Output", "Input window in the PE", "Products with the filter row", "Partial sum"]}
        rows={[0, 1, 2].map((o) => {
          const win = ROW_INPUT.slice(o, o + 3);
          const prods = win.map((v, i) => `${ROW_FILTER[i]}×${v}`);
          const s = win.reduce((a, v, i) => a + v * ROW_FILTER[i], 0);
          return [String(o), `[${win.join(", ")}]`, prods.join(" + "), <strong key={o}>{s}</strong>];
        })}
      />
      <p>
        Notice the reuse inside this one PE. The three weights were loaded once and used three times each (weight reuse). Each new output needed only
        <em> one</em> new input, because the window slides by one and two of its three values are already in the registers (input reuse). And the partial
        sum for each output stayed in the PE while its three products were added (partial-sum reuse). All of it from the cheapest level, the register file.
      </p>
      <ImageSlot
        id="row-stationary-pe"
        title="One PE doing a 1D convolution"
        brief={<>A single large PE box. Inside: a blue register strip holding the filter row &ldquo;1 2 1&rdquo; with a pin icon; below it a clay strip that
          is a sliding window of three input slots currently showing &ldquo;3 1 4&rdquo;. Entering from the left, the rest of the input row &ldquo;1 5&rdquo; waits in
          a queue. A small sage register &ldquo;Σ&rdquo; on the right, with outputs leaving as a row &ldquo;9 10 11&rdquo;. Three tiny snapshots below the PE show the
          window at positions 0, 1, 2: &ldquo;[3 1 4] → 9&rdquo;, &ldquo;[1 4 1] → 10&rdquo;, &ldquo;[4 1 5] → 11&rdquo;, with the newly arrived input highlighted. The reader
          should notice that each step brings in only one new input.</>}
      />
      <h3>Many PEs: a 2D convolution</h3>
      <p>
        A 2D convolution is a sum of 1D convolutions. Take a 3×3 filter over a 5×5 image, which gives a 3×3 output. Output row 0 is: filter row 0 convolved
        with input row 0, plus filter row 1 with input row 1, plus filter row 2 with input row 2. Output row 1 uses the same filter rows with input rows 1, 2 and
        3. Eyeriss arranges a 3×3 block of PEs so that:
      </p>
      <ul>
        <li>PE <Tex>{"(r, c)"}</Tex> holds <strong>filter row</strong> <Tex>{"r"}</Tex> and receives <strong>input row</strong> <Tex>{"r + c"}</Tex>.</li>
        <li>Each PE produces one row of partial sums, and these flow <strong>vertically</strong> through column <Tex>{"c"}</Tex>, adding up the three rows into
          <strong> output row</strong> <Tex>{"c"}</Tex>.</li>
        <li>Filter rows are reused <strong>horizontally</strong>: all three PEs in grid row <Tex>{"r"}</Tex> hold the same filter row.</li>
        <li>Input rows are reused <strong>diagonally</strong>: input row 2 is needed by PEs (2,0), (1,1) and (0,2), so it is sent to all three.</li>
      </ul>
      <ImageSlot
        id="row-stationary-array"
        title="Row stationary on a 3×3 PE array: filter rows across, input rows diagonally, partial sums up"
        brief={<>A 3×3 grid of PEs. Label each PE with two small tags: a blue tag &ldquo;F r&rdquo; (filter row r = grid row) and a clay tag &ldquo;In r+c&rdquo;.
          So row 0: F0/In0, F0/In1, F0/In2; row 1: F1/In1, F1/In2, F1/In3; row 2: F2/In2, F2/In3, F2/In4. Blue horizontal arrows across each grid row show
          the same filter row being shared. Clay diagonal lines connect the PEs that share an input row (e.g. In2 joins (2,0), (1,1), (0,2)). Sage vertical
          arrows run up each column into an output box at the top: &ldquo;output row 0&rdquo;, &ldquo;output row 1&rdquo;, &ldquo;output row 2&rdquo;. A side note: &ldquo;5×5
          input, 3×3 filter → 3×3 output&rdquo;. The reader should notice the three directions of reuse: filters across, inputs diagonally, partial sums
          vertically.</>}
      />
      <p>
        The real Eyeriss chip (65 nm, 2016) has 168 PEs in a 12 × 14 grid and a 108 KB global buffer, and a mapping step folds layers of any size onto that grid.
        In the authors&rsquo; comparison on AlexNet&rsquo;s convolution layers, row stationary used about 1.4 to 2.5 times less energy than the weight-, output- and
        input-stationary alternatives on the same hardware budget, because it balances the three kinds of reuse instead of maximising one.
      </p>
      <Callout kind="warn" title="Why transformers care less about row stationary">
        <p>
          Row stationary shines on convolutions, where every tensor has local, sliding-window reuse. A transformer layer is a plain matrix multiply: no
          sliding window, so the extra cleverness has little to catch, and its control is more complex. For LLMs, the simpler three dataflows (plus accumulators)
          are what you will find. Eyeriss v2 went further and made the dataflow flexible per layer.
        </p>
      </Callout>

      <h2>Dataflows you have already met</h2>
      <p>
        The vocabulary of dataflows is not only for exotic chips. It describes the GPU kernels from Part C and Part B just as well, once you think of a
        streaming multiprocessor&rsquo;s registers and shared memory as the &ldquo;PE&rdquo; and HBM as the far memory.
      </p>
      <DataTable
        head={["Hardware or kernel", "What stays put", "Dataflow"]}
        rows={[
          ["Google TPU MXU, AWS Trainium, NVDLA", "A tile of weights in the array; sums in accumulators beside it", "Weight stationary (+ output stationary accumulators)"],
          ["Tiled GEMM on a GPU (cuBLAS, CUTLASS)", "Each warp's output tile in registers, while A and B tiles stream through shared memory", "Output stationary"],
          ["FlashAttention", "A block of queries and its output accumulator in on-chip memory, while K and V blocks stream past", "Query and output stationary"],
          ["ShiDianNao", "One output pixel per PE", "Output stationary"],
          ["SCNN", "Input activations (sparse)", "Input stationary"],
          ["Eyeriss", "Filter rows and sliding input rows", "Row stationary"],
        ]}
      />
      <p>
        Recall <em>FlashAttention</em>: the kernel loads a block of queries into SRAM once, keeps a running output and running softmax statistics for it, and
        streams every block of keys and values past it. That is a dataflow choice: the output is stationary, exactly to avoid writing the huge attention matrix
        (a gigantic set of partial results) back to HBM.
      </p>
      <p>Here is the GEMM loop nest from the previous chapters, written two ways. The arithmetic is identical; only the order of the loops, and so what stays put, changes:</p>
      <Code title="The same GEMM, two dataflows (P = array side)">{`# Weight stationary: the W tile is the outer thing; tokens stream through it
for n0 in range(0, N, P):
    for k0 in range(0, K, P):
        w_tile = W[k0:k0+P, n0:n0+P]          # loaded once, held in the PEs
        for m in range(M):                     # stream every token
            acc[m, n0:n0+P] += X[m, k0:k0+P] @ w_tile    # sums go to accumulators

# Output stationary: the O tile is the outer thing; K streams through it
for m0 in range(0, M, P):
    for n0 in range(0, N, P):
        o_tile = zeros(P, P)                   # held in the PEs until finished
        for k in range(K):                     # stream the reduction
            o_tile += outer(X[m0:m0+P, k], W[k, n0:n0+P])
        O[m0:m0+P, n0:n0+P] = o_tile           # written once`}</Code>
      <p>
        Seeing a dataflow as a loop order is the key to the <em>Mapping, tiling and design-space exploration</em> lesson: tools such as Timeloop describe a dataflow
        precisely as a loop nest, and search over loop orders and tile sizes for the cheapest one.
      </p>
      <Picture>
        <p>
          Every MAC needs a weight, an input and a partial sum. A PE can keep only one kind close; the other two must be fetched from farther away. A dataflow is that
          choice: weights still (great when many tokens share them), outputs still (partial sums never travel), inputs still (rarely), or a balanced mix (row
          stationary, for convolutions). The best choice depends on which dimension of the layer is large, and when there is no reuse at all, as in single-token
          decode, no choice can save you from reading every weight.
        </p>
      </Picture>
      <Quiz
        q="A team builds a weight-stationary accelerator for an LLM chat service. At low traffic, most decode steps have a batch of 2. What will the chip's efficiency mostly depend on?"
        choices={[
          "The size of the PE register files",
          "Whether it uses row stationary instead",
          "How fast it can load weights from memory, because each loaded tile is used by only 2 rows",
          "The precision of the partial sums",
        ]}
        answer={2}
        explain={<>With M = 2, each weight is used twice per load. The array finishes its work in 2 ticks and then waits for the next tile. Memory bandwidth for weights sets the
          speed, as on TPU v1 and on every GPU during small-batch decode. Changing the dataflow cannot create reuse that the workload does not have; batching can.</>}
      />

      <Recap items={[
        <>A dataflow chooses which of the three operands of a MAC (weight, input, partial sum) stays in each PE while the other two move.</>,
        <>Fetching from DRAM costs about 200 times a MAC and from the global buffer about 6 times, so dataflows try to serve accesses from registers and neighbouring PEs.</>,
        <>On a P×P array each streamed tensor is re-read once per tile of the other spatial dimension, and splitting K spills partial sums unless accumulators hold them.</>,
        <>Weight stationary with output-stationary accumulators (the TPU recipe) suits LLM prefill; at single-token decode, every dataflow is bound by reading the weights once.</>,
        <>Row stationary (Eyeriss) balances weight, input and partial-sum reuse for convolutions; GPU GEMMs and FlashAttention are output-stationary designs in disguise.</>,
      ]} />
      <p>Next, in <em>SambaNova, Cerebras and Groq</em>, you will meet chips that take spatial dataflow to the extreme, laying a whole model out across the silicon.</p>
    </>
  );
}
