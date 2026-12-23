"use client";
import { useState } from "react";
import {
  Callout, Figure, Slider, Stats, Tex, Code, DataTable, ImageSlot,
  Analogy, Picture, Recap, Quiz,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * The running example: C = A·B for 3×3 matrices on an output-stationary array.
 * PE(i,j) owns C[i][j]. At cycle t (counted from 0) it receives A[i][k] from the
 * left and B[k][j] from above with k = t - i - j, multiplies them and adds.
 * ------------------------------------------------------------------------- */
const N = 3;
const A = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];
const B = [[1, 0, 2], [0, 1, 1], [2, 1, 0]];

function sumsAfter(cycles: number) {
  return A.map((_, i) => A.map((__, j) => {
    let s = 0;
    for (let t = 0; t < cycles; t++) {
      const k = t - i - j;
      if (k >= 0 && k < N) s += A[i][k] * B[k][j];
    }
    return s;
  }));
}

function Mono({ children }: { children: React.ReactNode }) {
  return <span className="whitespace-pre font-mono text-[13px]">{children}</span>;
}

/** Cycle-by-cycle trace: who fires, what they compute, and every running sum. */
function TraceTable() {
  const total = 3 * N - 2;
  const rows = Array.from({ length: total }, (_, t) => {
    const fired: string[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const k = t - i - j;
      if (k >= 0 && k < N) fired.push(`(${i},${j}): ${A[i][k]}×${B[k][j]}`);
    }
    const s = sumsAfter(t + 1);
    return [
      <Mono key="c">{t + 1}</Mono>,
      <span key="f" className="font-mono text-[13px]">{fired.join("   ")}</span>,
      <Mono key="s">{s.map((r) => r.map((v) => String(v).padStart(2, " ")).join(" ")).join("\n")}</Mono>,
    ];
  });
  return <DataTable head={["Cycle", "Cells that fire: (row, col): A × B", "All nine running sums after the cycle"]} rows={rows} />;
}

/** What enters the edges of the array on each cycle (the skew). */
function ScheduleTable() {
  const total = 3 * N - 2;
  const cell = (v: number | undefined) => (v === undefined ? <span className="text-muted">·</span> : <Mono>{v}</Mono>);
  const rows = Array.from({ length: total }, (_, t) => [
    <Mono key="c">{t + 1}</Mono>,
    ...[0, 1, 2].map((i) => { const k = t - i; return <span key={`a${i}`}>{cell(k >= 0 && k < N ? A[i][k] : undefined)}</span>; }),
    ...[0, 1, 2].map((j) => { const k = t - j; return <span key={`b${j}`}>{cell(k >= 0 && k < N ? B[k][j] : undefined)}</span>; }),
  ]);
  return <DataTable head={["Cycle", "into row 0", "into row 1", "into row 2", "into col 0", "into col 1", "into col 2"]} rows={rows} />;
}

/** Feeding cost vs work: inputs per cycle grow like N, MACs like N². */
function EdgeVsArea() {
  const [n, setN] = useState(128);
  const macs = n * n;
  const inputs = 2 * n;
  return (
    <div>
      <Slider label="Array side N" value={n} min={2} max={256} step={2} onChange={setN} format={(v) => `${v}×${v}`} />
      <Stats items={[
        ["Multiply-accumulates per cycle", macs.toLocaleString("en-US")],
        ["New values entering per cycle (left + top edge)", inputs.toLocaleString("en-US")],
        ["MACs per value fetched", (macs / inputs).toFixed(1)],
        ["Bytes per cycle in BF16", `${(inputs * 2).toLocaleString("en-US")} B`],
      ]} />
    </div>
  );
}

/** Fill and drain: utilisation of a big array on a short or long stream. */
function FillDrain() {
  const [n, setN] = useState(128);
  const [len, setLen] = useState(512);
  const cycles = len + 2 * (n - 1);
  const util = len / cycles;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Array side N" value={n} min={4} max={256} step={4} onChange={setN} format={(v) => `${v}×${v}`} />
        <Slider label="Length of the stream (K)" value={len} min={8} max={8192} step={8} onChange={setLen} />
      </div>
      <Stats items={[
        ["Cycles of useful streaming", len.toLocaleString("en-US")],
        ["Extra cycles to fill and drain, 2(N−1)", (2 * (n - 1)).toLocaleString("en-US")],
        ["Total cycles", cycles.toLocaleString("en-US")],
        ["Average share of cells busy", `${(util * 100).toFixed(0)}%`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Multiplying two numbers is cheap. Fetching them is not. Recall from <em>Hardware cost of multipliers and MACs</em> that an 8-bit multiply
        costs about 0.2 pJ on a 45 nm chip, while reading 64 bits from even a small 8 KB SRAM costs about 10 pJ, fifty times more, and DRAM costs
        a thousand times more again. A chip that fetched both operands from memory for every multiply would spend almost all its energy and
        time moving data, not computing.
      </p>
      <p>
        In 1978 H. T. Kung and Charles Leiserson proposed a way out: wire many small multiply-accumulate cells into a grid and let the data
        flow from cell to cell, so that each number fetched from memory is used again and again on its way across the chip. Kung called these
        designs <strong>systolic arrays</strong>, after <em>systole</em>, the beat of the heart that pushes blood through the body in rhythmic
        pulses. Forty years later the same idea sits at the heart of Google&rsquo;s TPU, Amazon&rsquo;s Trainium, Tesla&rsquo;s FSD chip and many phone NPUs.
      </p>
      <p>
        In this chapter you will multiply two 3×3 matrices on a systolic array by hand, one clock tick at a time, until the trick feels obvious.
        Then you will see why it scales so well, what it costs, and how a real array handles matrices with thousands of rows.
      </p>

      <h2>The problem: feeding the multipliers</h2>
      <p>
        Think about a single matrix multiply <Tex>{"C = AB"}</Tex> with all three matrices 4096×4096, the size of one projection in
        Llama 3 8B during a long prefill. It needs <Tex>{"4096^3 \\approx 68.7"}</Tex> billion multiply-accumulates (MACs). Each MAC reads
        one element of <Tex>{"A"}</Tex>, one of <Tex>{"B"}</Tex>, and updates one element of <Tex>{"C"}</Tex>. If every MAC fetched its two
        inputs from memory, that would be 137 billion fetches. But the matrices only hold <Tex>{"3 \\times 4096^2 \\approx 50"}</Tex> million
        distinct numbers. Each element of <Tex>{"A"}</Tex> is used 4096 times, once for every column of <Tex>{"B"}</Tex>.
      </p>
      <p>
        You met this in <em>Matrix multiplication, the core operation</em>: there is enormous <strong>reuse</strong> available, and the game is to exploit it. A CPU
        exploits it with caches and registers; a GPU with shared memory, registers and tensor-core fragments, each level a programmer or
        compiler has to manage. A systolic array exploits it with <em>wires</em>. Once a number enters the grid, it hops to the neighbouring
        cell on the next clock tick, and that cell uses it too. Nobody goes back to memory for it.
      </p>
      <Analogy title="A bucket brigade">
        <p>
          Picture a line of people putting out a fire. Nobody walks to the well; each person takes the bucket from their neighbour, does their
          bit, and passes it on. The well (memory) is visited once per bucket, however long the line is. A systolic array is a grid of such
          lines: numbers from <Tex>{"A"}</Tex> are passed rightwards along each row, numbers from <Tex>{"B"}</Tex> are passed downwards along
          each column, and every person where two buckets meet does one multiply and keeps a running total.
        </p>
        <p>
          Where the analogy breaks: in a real array everybody passes at exactly the same instant, on the clock edge. That lockstep timing is
          what makes the right numbers meet at the right place without anybody coordinating.
        </p>
      </Analogy>

      <h2>One cell, one tick</h2>
      <p>
        Each cell of the grid is called a <strong>processing element</strong> (PE). In the version we will build first, a PE contains four things:
      </p>
      <ul>
        <li>a <strong>multiplier and an adder</strong> (one MAC unit),</li>
        <li>a register <Tex>{"a"}</Tex> that holds the number that arrived from the left,</li>
        <li>a register <Tex>{"b"}</Tex> that holds the number that arrived from above,</li>
        <li>an <strong>accumulator</strong> register <Tex>{"c"}</Tex> that holds this PE&rsquo;s running sum.</li>
      </ul>
      <p>On every clock tick, every PE does the same three things at once:</p>
      <Tex block>{"c \\leftarrow c + a \\cdot b, \\qquad a \\to \\text{right neighbour}, \\qquad b \\to \\text{neighbour below}"}</Tex>
      <p>
        That is the whole program. There is no instruction fetch per PE, no address calculation, no cache lookup. The PE only talks to the
        cells touching it, so the wires are short, which keeps them fast and cheap in energy. All the cleverness lies in <em>when</em> each
        number enters the grid.
      </p>
      <ImageSlot
        id="pe-anatomy"
        title="Inside one processing element"
        brief={<>A single square cell, drawn large. Inside: a multiplier circle (×) feeding an adder circle (+), whose output loops back into
          a register box labelled &ldquo;c (running sum)&rdquo;. An input arrow enters from the left labelled &ldquo;a in&rdquo; into a small register
          box &ldquo;a&rdquo;, which feeds the multiplier and also exits on the right as &ldquo;a out → next cell&rdquo;. Same from the top: &ldquo;b in&rdquo;
          → register &ldquo;b&rdquo; → multiplier, and exits at the bottom &ldquo;b out → cell below&rdquo;. A small clock symbol in a corner. Caption line
          inside the picture: &ldquo;every tick: c ← c + a·b, pass a right, pass b down&rdquo;. The reader should notice that the cell only touches its
          four neighbours, never memory.</>}
      />

      <h2>A 3×3 multiply, by hand</h2>
      <p>Here are the two matrices we will multiply:</p>
      <Tex block>{"A = \\begin{bmatrix}1&2&3\\\\4&5&6\\\\7&8&9\\end{bmatrix}, \\qquad B = \\begin{bmatrix}1&0&2\\\\0&1&1\\\\2&1&0\\end{bmatrix}"}</Tex>
      <p>
        We use a 3×3 grid of PEs. PE <Tex>{"(i,j)"}</Tex>, in row <Tex>{"i"}</Tex> and column <Tex>{"j"}</Tex> (counting from 0), is responsible
        for one output, <Tex>{"C_{ij} = A_{i0}B_{0j} + A_{i1}B_{1j} + A_{i2}B_{2j}"}</Tex>. It keeps that sum in its own accumulator from start
        to finish, so this layout is called <strong>output stationary</strong>: the output stays put while the inputs move.
      </p>
      <p>
        Row <Tex>{"i"}</Tex> of <Tex>{"A"}</Tex> is fed into the left end of grid row <Tex>{"i"}</Tex>, one element per tick, and drifts right.
        Column <Tex>{"j"}</Tex> of <Tex>{"B"}</Tex> is fed into the top of grid column <Tex>{"j"}</Tex> and drifts down. If we pushed everything
        in at once, the wrong numbers would meet. Take PE (0,1). Element <Tex>{"B_{01}"}</Tex> enters column 1 right at that PE, on tick 1, but
        <Tex>{"A_{00}"}</Tex> must first hop through PE (0,0) and arrives a tick later, by which time <Tex>{"B_{01}"}</Tex> has moved on and
        <Tex>{"B_{11}"}</Tex> is waiting. The PE would compute <Tex>{"A_{00}B_{11}"}</Tex>, a product that belongs to no output. So we <strong>skew</strong> the inputs: row <Tex>{"i"}</Tex> of <Tex>{"A"}</Tex> starts
        <Tex>{"i"}</Tex> ticks late, and column <Tex>{"j"}</Tex> of <Tex>{"B"}</Tex> starts <Tex>{"j"}</Tex> ticks late.
      </p>
      <p>Here is exactly what enters each edge on each tick. A dot means nothing enters (a zero, or an idle slot):</p>
      <ScheduleTable />
      <p>
        Read the &ldquo;into row 1&rdquo; column: <Tex>{"A_{1}"}</Tex> = 4, 5, 6 enters on ticks 2, 3, 4, one tick behind row 0. And &ldquo;into col 2&rdquo;
        enters <Tex>{"B"}</Tex>&rsquo;s third column, 2, 1, 0, starting on tick 3. The input matrices look like they have been pushed over into a
        parallelogram, which is why diagrams of systolic arrays always show slanted staircases of numbers waiting at the edges.
      </p>
      <ImageSlot
        id="skewed-inputs"
        title="The 3×3 array with its skewed inputs waiting at the edges"
        brief={<>A 3×3 grid of square PEs, each showing &ldquo;Σ = 0&rdquo;. To the left of each grid row, the elements of that row of A queue up
          horizontally, right-to-left in the order they will enter, shifted further left by one slot per row: row 0 shows &ldquo;3 2 1&rdquo; touching the grid,
          row 1 shows &ldquo;6 5 4 ·&rdquo; (one empty slot nearest the grid), row 2 shows &ldquo;9 8 7 · ·&rdquo;. Above each grid column, B&rsquo;s column queues
          vertically the same way: column 0 &ldquo;1 0 2&rdquo; (2 on top, 1 nearest the grid), column 1 &ldquo;0 1 1&rdquo; with one empty slot, column 2
          &ldquo;2 1 0&rdquo; with two empty slots. A-values in clay, B-values in blue. Small arrows: A moves right, B moves down. The reader should notice the
          staircase (parallelogram) shape of the queues.</>}
      />
      <p>
        Now follow the arithmetic. With this skew, element <Tex>{"A_{ik}"}</Tex> reaches PE <Tex>{"(i,j)"}</Tex> after entering at tick <Tex>{"i + k"}</Tex>
        and hopping <Tex>{"j"}</Tex> cells to the right, so it arrives on tick <Tex>{"i + j + k"}</Tex>. Element <Tex>{"B_{kj}"}</Tex> enters at tick
        <Tex>{"j + k"}</Tex> and hops <Tex>{"i"}</Tex> cells down, so it also arrives on tick <Tex>{"i + j + k"}</Tex>. They always meet. That one line
        of algebra is the entire correctness proof of the array.
      </p>
      <Tex block>{"\\text{PE}(i,j)\\text{ computes } A_{ik}\\,B_{kj} \\text{ on tick } t = i + j + k \\quad(\\text{ticks counted from } 0)"}</Tex>
      <p>
        Below is the full trace, tick by tick. The middle column lists the PEs that have a pair of numbers that tick, and what they multiply.
        The right column shows all nine accumulators as a 3×3 block after the tick (top row is PEs (0,0), (0,1), (0,2)).
      </p>
      <TraceTable />
      <p>Walk through a few ticks yourself:</p>
      <ul>
        <li><strong>Tick 1.</strong> Only PE (0,0) has both inputs: <Tex>{"A_{00}=1"}</Tex> and <Tex>{"B_{00}=1"}</Tex>. Its sum becomes 1. It then passes the 1 from A
          to the right and the 1 from B downwards.</li>
        <li><strong>Tick 2.</strong> PE (0,0) gets the next pair, 2 × 0. PE (0,1) gets the A-value 1 that PE (0,0) passed right, and B&rsquo;s first column-1
          element, 0. PE (1,0) gets the B-value 1 passed down, and A&rsquo;s row-1 first element, 4. Three cells work.</li>
        <li><strong>Tick 3.</strong> Six cells are busy at once, a band across the top-left half of the grid. PE (1,1) sees its first pair, 4 × 0. PE (0,0) finishes:
          its sum is 1 + 0 + 6 = 7, which is <Tex>{"C_{00}"}</Tex>.</li>
        <li><strong>Ticks 4 to 7.</strong> The busy wave moves toward the bottom-right corner and thins out. On tick 7 only PE (2,2) works, adding
          its last product 9 × 0.</li>
      </ul>
      <p>The final accumulators hold the answer, which you can check with ordinary row-times-column arithmetic:</p>
      <Tex block>{"C = AB = \\begin{bmatrix}7&5&4\\\\16&11&13\\\\25&17&22\\end{bmatrix}"}</Tex>
      <ImageSlot
        id="wavefront-snapshots"
        title="The diagonal wave of activity, ticks 1 to 7"
        brief={<>Seven small 3×3 grids in a row (or two rows on a phone), labelled &ldquo;tick 1&rdquo; … &ldquo;tick 7&rdquo;. In each, the PEs that fire are
          filled clay and show their product, using the exact pairs from the trace table (tick 3: (0,0) &ldquo;3×2&rdquo;, (0,1) &ldquo;2×1&rdquo;,
          (0,2) &ldquo;1×2&rdquo;, (1,0) &ldquo;5×0&rdquo;, (1,1) &ldquo;4×0&rdquo;, (2,0) &ldquo;7×1&rdquo;). Finished PEs are filled sage with their final value; idle PEs
          are pale grey. Under each grid, the number of busy cells: 1, 3, 6, 7, 6, 3, 1. The reader should notice a diagonal band sweeping from the
          top-left to the bottom-right, thick in the middle and thin at both ends. Each PE fires exactly 3 times in total.</>}
      />
      <Callout title="Count the memory reads">
        <p>
          The array did 27 multiply-accumulates. It read 9 numbers of <Tex>{"A"}</Tex> and 9 numbers of <Tex>{"B"}</Tex> from memory, 18 reads in all,
          and wrote 9 results. Every input was used by 3 PEs as it travelled. In a naive loop that fetches both operands for every MAC, the same work
          needs 54 reads. And the advantage grows with the size of the grid.
        </p>
      </Callout>

      <h2>Why it scales: the edge versus the area</h2>
      <p>
        Look at the grid from the outside. New numbers only enter along two edges, the left edge and the top edge. An <Tex>{"N \\times N"}</Tex> array
        therefore takes in <Tex>{"2N"}</Tex> new values per tick. But all <Tex>{"N^2"}</Tex> cells inside are working. So each value fetched from
        memory feeds <Tex>{"N^2 / 2N = N/2"}</Tex> multiply-accumulates. Double the side of the array and you get four times the compute for only
        twice the memory traffic.
      </p>
      <Figure caption="Drag the array size. Notice that MACs per tick grow like the square of N while the inputs per tick grow only linearly, so the reuse per fetched value keeps climbing.">
        <EdgeVsArea />
      </Figure>
      <p>
        At 128×128, the size of the arrays in most TPU generations, the grid does 16,384 MACs per tick while taking in only 256 new values, 64 MACs per
        value. At 256×256, as in the first TPU and the newest ones, it is 128 MACs per value. That ratio is the reason systolic arrays are so
        efficient: compared with fetching operands per MAC, most of the energy that would go into moving data is saved by the short
        neighbour-to-neighbour wires.
      </p>
      <ImageSlot
        id="edge-vs-area"
        title="Feeding happens at the edges, work happens in the area"
        brief={<>Two grids side by side: a 4×4 and an 8×8, drawn at the same cell size. In both, the cells on the left and top edges have small clay/blue
          arrows entering; the interior cells are filled light clay to show they are all working. Under the 4×4: &ldquo;8 inputs per tick, 16 MACs&rdquo;.
          Under the 8×8: &ldquo;16 inputs per tick, 64 MACs&rdquo;. A single line under both: &ldquo;double the side → 2× the feeding, 4× the work&rdquo;. The reader
          should notice that the number of arrows doubles while the number of busy cells quadruples.</>}
      />
      <Picture>
        <p>
          A systolic array is a square of tiny calculators fed only along its edges. Numbers march in from the left and the top, one step per clock
          tick, and wherever an <Tex>{"A"}</Tex>-number and a <Tex>{"B"}</Tex>-number meet, the cell multiplies them into its running total. The skew
          at the edges is what makes the right pairs meet. Memory only has to keep the edges supplied.
        </p>
      </Picture>

      <h2>The price: filling and draining</h2>
      <p>
        The trace also shows the cost. On tick 1 only one PE out of nine worked, and on tick 7 only one again. A systolic array takes time to fill up
        with data (the <strong>fill</strong>) and time to empty (the <strong>drain</strong>). Our 3×3 multiply took 7 ticks to do 3 ticks&rsquo; worth of work per
        cell: on average only <Tex>{"27 / (9 \\times 7) \\approx 43\\%"}</Tex> of the cells were busy.
      </p>
      <p>
        In general, an <Tex>{"N \\times N"}</Tex> array that streams <Tex>{"K"}</Tex> pairs through each cell needs about
      </p>
      <Tex block>{"T \\approx K + 2(N - 1) \\text{ ticks}"}</Tex>
      <p>
        (plus a few ticks to shift the finished sums out). For our example, <Tex>{"K = 3"}</Tex> and <Tex>{"N = 3"}</Tex> give <Tex>{"3 + 4 = 7"}</Tex>.
        The fill and drain cost <Tex>{"2(N-1)"}</Tex> is fixed, so it hurts most when the stream is short. Transformer matrices have <Tex>{"K"}</Tex> in the thousands,
        and real chips start the next block of work while the previous one drains, so in practice a well-fed array stays busy most of the time.
      </p>
      <Figure caption="Set a 256×256 array and a stream of 64. Then raise the stream to 4096. The same fixed fill-and-drain cost becomes negligible.">
        <FillDrain />
      </Figure>
      <Quiz
        q="A 128×128 output-stationary array multiplies two 128×128 matrices (so K = 128). Roughly what fraction of the time is the average cell busy?"
        choices={["About 99%", "About 50%", "About 33%", "About 1%"]}
        answer={2}
        explain={<>The work is K = 128 ticks per cell, but the job takes about 128 + 2 × 127 = 382 ticks, so each cell is busy about 128 / 382 ≈ 34% of the time.
          With K = 4096 the same array would be about 94% busy. Small, square-ish matrices are a poor fit for a big array unless the next job is overlapped with the drain.</>}
      />

      <h2>Keeping the weights still instead</h2>
      <p>
        Output stationary is one choice of what stays put. For neural networks there is a more popular one. In a layer <Tex>{"Y = XW"}</Tex>, the weights
        <Tex>{"W"}</Tex> are the same for every token, while the activations <Tex>{"X"}</Tex> change with every request. So the TPU and many other chips load a
        block of weights into the PEs once, one weight per PE, and keep it there while many rows of activations stream through. This is called
        <strong> weight stationary</strong>.
      </p>
      <p>
        In a weight-stationary array, PE <Tex>{"(k,j)"}</Tex> holds <Tex>{"W_{kj}"}</Tex>. An activation <Tex>{"x_k"}</Tex> enters row <Tex>{"k"}</Tex> from the left
        and moves right, visiting every column. Partial sums move <em>down</em> each column: a PE takes the partial sum from above, adds its own
        product <Tex>{"x_k W_{kj}"}</Tex>, and passes it on. When a partial sum falls out of the bottom of column <Tex>{"j"}</Tex>, it has collected
        <Tex>{"\\sum_k x_k W_{kj} = y_j"}</Tex>, one finished output.
      </p>
      <p>
        Try it with one token, <Tex>{"x = [1, 2, 3]"}</Tex>, and the same <Tex>{"B"}</Tex> as before as the weights. Row <Tex>{"k"}</Tex> gets its value
        <Tex>{"k"}</Tex> ticks late (the skew again), so the partial sum for column 0 picks up <Tex>{"1 \\times 1"}</Tex> in row 0, then <Tex>{"2 \\times 0"}</Tex> in row 1
        one tick later, then <Tex>{"3 \\times 2"}</Tex> in row 2:
      </p>
      <DataTable
        head={["Column j", "Row 0 adds", "Row 1 adds", "Row 2 adds", "Falls out of the bottom"]}
        rows={[
          ["0", "1 × 1 = 1", "2 × 0 = 0", "3 × 2 = 6", <strong key="a">y₀ = 7</strong>],
          ["1", "1 × 0 = 0", "2 × 1 = 2", "3 × 1 = 3", <strong key="b">y₁ = 5</strong>],
          ["2", "1 × 2 = 2", "2 × 1 = 2", "3 × 0 = 0", <strong key="c">y₂ = 4</strong>],
        ]}
      />
      <p>
        The answer <Tex>{"[7, 5, 4]"}</Tex> is the first row of the <Tex>{"C"}</Tex> we computed before, as it should be. Now stream a second token right behind
        the first, then a third, one per tick. The weights never move. With <Tex>{"M"}</Tex> tokens streaming through, every weight that was loaded once is used
        <Tex>{"M"}</Tex> times.
      </p>
      <ImageSlot
        id="weight-stationary-flow"
        title="Weight-stationary array: weights stay, activations go right, partial sums go down"
        brief={<>A 3×3 grid. Each PE shows a fixed weight from B in blue (row 0: 1 0 2, row 1: 0 1 1, row 2: 2 1 0), with a small pin icon to show it stays.
          Activations x₀=1, x₁=2, x₂=3 enter from the left, skewed by one slot per row, in clay, arrows pointing right. Partial sums flow downward in each
          column (sage arrows), with running values written on the arrows between rows for column 0: &ldquo;1&rdquo; after row 0, &ldquo;1&rdquo; after row 1,
          &ldquo;7&rdquo; leaving the bottom. Under the grid, three output boxes y₀=7, y₁=5, y₂=4. A faint second token waiting behind the first on the left.
          The reader should notice that only activations and partial sums move; weights are loaded once and reused by every token.</>}
      />
      <p>
        That one sentence explains a lot about inference. During prefill, a prompt of thousands of tokens streams through each loaded weight block, and the
        array is busy. During decode, each sequence contributes one token per step, so a weight block is loaded, used for one row, and replaced. The
        array spends its time waiting for weights. This is the same <em>decode is memory-bound</em> story from Part B, now seen at the level of wires,
        and it is why batching many sequences together matters so much on systolic hardware.
      </p>
      <Callout kind="note" title="The next lesson goes deeper">
        <p>
          Output stationary and weight stationary are two members of a family; there is also input stationary and Eyeriss&rsquo;s row stationary. The chapter
          <em> Weight, output, input and row stationary</em> compares them properly and counts the memory traffic of each.
        </p>
      </Callout>

      <h2>Big matrices on a fixed-size array</h2>
      <p>
        A real array is fixed in silicon, say 128×128. A real layer is not: the query projection of Llama 3 8B has a 4096×4096 weight matrix. The
        solution is the same tiling you met in <em>Matrix multiplication, the core operation</em>. Cut the weight matrix into 128×128 tiles, <Tex>{"32 \\times 32 = 1024"}</Tex>
        tiles in all. For each tile:
      </p>
      <ol>
        <li>Load the tile&rsquo;s 16,384 weights into the array (on real chips this overlaps with the previous tile&rsquo;s work, using a second set of
          weight registers).</li>
        <li>Stream all <Tex>{"M"}</Tex> token rows through it. Each row brings the 128 activations that match this tile&rsquo;s rows of <Tex>{"W"}</Tex>.</li>
        <li>Out of the bottom come <Tex>{"M"}</Tex> partial results, 128 numbers each. They are added into an accumulator memory beside the array,
          because the full dot product needs the 32 tiles stacked along <Tex>{"K"}</Tex>.</li>
      </ol>
      <p>
        Here is the same schedule as a loop nest. It is plain Python, but it is close to what a compiler like XLA generates for a weight-stationary
        array:
      </p>
      <Code title="Tiling Y = X @ W onto a P×P weight-stationary array (sketch)">{`P = 128                       # array side, fixed in silicon
M, K, N = X.shape[0], *W.shape

for n0 in range(0, N, P):                 # which 128 output columns
    acc = zeros(M, P)                     # accumulator memory next to the array
    for k0 in range(0, K, P):             # which 128 rows of W
        array.load_weights(W[k0:k0+P, n0:n0+P])   # 16,384 weights, loaded once
        for m in range(M):                # stream every token row through
            acc[m] += array.push(X[m, k0:k0+P])   # one row in per tick
    Y[:, n0:n0+P] = acc`}</Code>
      <p>
        Count the weight loads: each of the 16.8 million weights is loaded into the array exactly once per pass over <Tex>{"X"}</Tex>, and then used
        <Tex>{"M"}</Tex> times. With a 2,048-token prompt, each weight load pays for 2,048 MACs. With one decode token, it pays for one.
      </p>
      <ImageSlot
        id="tiling-onto-array"
        title="A 4096×4096 weight matrix cut into 128×128 tiles"
        brief={<>Left: a large square labelled &ldquo;W, 4096 × 4096&rdquo;, divided into a faint 32×32 grid, with one tile highlighted in blue labelled
          &ldquo;one 128×128 tile&rdquo;. An arrow from that tile to a small square on the right labelled &ldquo;systolic array, 128×128&rdquo;. A tall thin
          clay rectangle &ldquo;X rows (M tokens)&rdquo; streams into the array from the left. Below the array, an ochre box &ldquo;accumulators: add 32 tiles
          along K&rdquo;. Note under the picture: &ldquo;1024 tiles; each loaded once, reused by all M tokens&rdquo;. The reader should notice the tile is the unit
          that is loaded and the token rows are what streams.</>}
      />

      <h2>What a systolic array cannot do</h2>
      <p>
        The simplicity that makes the array efficient also makes it rigid. Keep these limits in mind; the rest of this part keeps coming back to them.
      </p>
      <ul>
        <li><strong>It only does dense matrix products.</strong> Softmax, layer norm, activation functions, rotary embeddings and residual adds need
          other hardware next to the array: a vector unit, as you will see in <em>TPU architecture</em>.</li>
        <li><strong>Odd shapes waste cells.</strong> A dimension of 100 on a 128-wide array leaves 28 rows of PEs multiplying zeros. Model designers
          choose sizes like 128, 4096 and 14,336 partly for this reason.</li>
        <li><strong>Sparsity does not help for free.</strong> A zero still marches through the grid and occupies a tick. Skipping zeros needs extra logic,
          which is why structured patterns like 2:4 (from <em>2:4 structured sparsity</em>) are the ones hardware supports.</li>
        <li><strong>Small batches starve it.</strong> As the weight-stationary example showed, the array is only efficient when many rows share each
          loaded block.</li>
      </ul>
      <Callout kind="warn" title="What the picture leaves out">
        <p>
          Real arrays work on low-precision inputs (INT8, BF16, FP8) but accumulate in wider formats (INT32 or FP32), so the accumulator registers are
          bigger than the input registers. They are double-buffered so the next weight tile loads while the current one computes. And the skew is
          produced by small delay buffers at the edges, not by software. The principle is unchanged.
        </p>
      </Callout>
      <Quiz
        q="A chip designer doubles the side of a systolic array from 128 to 256 at the same clock speed. What happens to peak compute and to the bandwidth needed to keep the edges fed?"
        choices={[
          "Both double",
          "Compute ×4, edge bandwidth ×2",
          "Compute ×2, edge bandwidth ×4",
          "Both ×4",
        ]}
        answer={1}
        explain={<>Compute scales with the number of cells, N², so it grows 4×. Inputs enter along the edges, 2N values per tick, so the feeding bandwidth only doubles.
          That favourable ratio is why systolic arrays tend to be big. The catch is that the matrices must be big too, or the extra cells sit idle.</>}
      />

      <Recap items={[
        <>A systolic array is a grid of multiply-accumulate cells that pass numbers to their neighbours on every clock tick, so each value fetched from memory is reused across a whole row or column.</>,
        <>Skewing the inputs (row i starts i ticks late, column j starts j ticks late) makes A<sub>ik</sub> and B<sub>kj</sub> meet at cell (i,j) on tick i + j + k.</>,
        <>An N×N array takes in 2N values per tick but does N² MACs, so reuse per fetched value grows like N/2.</>,
        <>Fill and drain cost about 2(N − 1) ticks, so arrays need long streams (large K or many tokens) to stay busy.</>,
        <>Weight-stationary arrays keep a tile of weights in place and stream token rows through it: wonderful for prefill and large batches, starved during small-batch decode.</>,
      ]} />
      <p>Next, in <em>TPU architecture</em>, you will see how Google built a whole chip, and then a whole datacentre, around a weight-stationary systolic array.</p>
    </>
  );
}
