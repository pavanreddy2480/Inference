"use client";
import { useState } from "react";
import {
  Analogy, Callout, Code, DataTable, Figure, ImageSlot, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";

/* Public per-chip figures (vendor docs / papers):
 * H100 SXM: 80 GB HBM3, 3.35 TB/s.
 * Cerebras WSE-3: 44 GB on-wafer SRAM, 21 PB/s aggregate memory bandwidth (cerebras.ai).
 * GroqChip: 230 MB on-chip SRAM, about 80 TB/s on-die bandwidth (Groq product brief).
 * SambaNova SN40L socket: 520 MB SRAM, 64 GB HBM at about 1.8 TB/s, up to 1.5 TB DDR (arXiv 2405.07518). */
const CHIPS = [
  { name: "NVIDIA H100 SXM", where: "HBM", cap: 80e9, bw: 3.35e12 },
  { name: "Cerebras WSE-3 (one wafer)", where: "on-wafer SRAM", cap: 44e9, bw: 21e15 },
  { name: "GroqChip (LPU)", where: "on-chip SRAM", cap: 230e6, bw: 80e12 },
  { name: "SambaNova SN40L (one socket)", where: "HBM tier", cap: 64e9, bw: 1.8e12 },
];
const KV_70B = 327680; // Llama 3 70B, FP16: 320 KiB per token

function bytesStr(b: number) {
  if (b >= 1e12) return `${(b / 1e12).toFixed(1)} TB`;
  if (b >= 1e9) return `${(b / 1e9).toFixed(b >= 1e11 ? 0 : 1)} GB`;
  return `${(b / 1e6).toFixed(0)} MB`;
}

function FitCalc() {
  const [params, setParams] = useState(70);
  const [bits, setBits] = useState(16);
  const [users, setUsers] = useState(8);
  const [ctxK, setCtxK] = useState(8);
  const weights = params * 1e9 * (bits / 8);
  // KV cache scaled from Llama 3 70B (320 KiB/token in FP16) by parameter count, kept in FP16.
  const kv = users * ctxK * 1024 * KV_70B * (params / 70);
  const total = weights + kv;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Model parameters" value={params} min={8} max={405} onChange={setParams} format={(v) => `${v} B`} />
        <Slider label="Bits per weight" value={bits} min={4} max={16} step={4} onChange={setBits} format={(v) => (v === 16 ? "16 (BF16)" : v === 8 ? "8 (FP8)" : v === 4 ? "4" : `${v}`)} />
        <Slider label="Users served at once" value={users} min={1} max={64} onChange={setUsers} />
        <Slider label="Context per user" value={ctxK} min={1} max={128} onChange={setCtxK} format={(v) => `${v}K tokens`} />
      </div>
      <Stats items={[
        ["Weights", bytesStr(weights)],
        ["KV cache (FP16)", bytesStr(kv)],
        ["Total to hold", bytesStr(total)],
      ]} />
      <div className="mt-4">
        <DataTable
          head={["Chip", "Fast memory per chip", "Chips just to hold it", "Memory time per token (each chip reads its slice)"]}
          rows={CHIPS.map((c) => {
            const n = Math.ceil(total / c.cap);
            const t = weights / n / c.bw; // seconds: each chip reads its share of the weights, all in parallel
            return [
              c.name,
              `${bytesStr(c.cap)} (${c.where})`,
              n.toLocaleString("en-US"),
              t >= 1e-3 ? `≈ ${(t * 1e3).toFixed(1)} ms` : `≈ ${(t * 1e6).toFixed(1)} µs`,
            ];
          })}
        />
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Take Llama 3 8B in BF16 on one H100, the running example from Part B. Every new token at batch size 1 has to read all 16 GB of weights from HBM.
        At 3.35 TB/s that takes about 4.8 ms, so no matter how clever the software, one user can get at most about 210 tokens per second. In 2024
        Cerebras announced that its system served the same model at about <strong>1,800 tokens per second</strong> for a single user, in full 16-bit
        precision. That is roughly nine times faster than the H100&apos;s memory ceiling.
      </p>
      <p>
        This is not a trick. It comes from a different way of building a chip, called <strong>spatial</strong> computing: instead of one processor
        doing step after step and fetching weights from far-away memory, the model is laid out across the silicon, each piece of hardware keeps its own
        slice of the weights right beside it, and data flows from one piece to the next. In this chapter you will work out by hand why that helps, then
        meet three companies that took the idea in three different directions (Cerebras, Groq and SambaNova), and finally see the bill: capacity, and
        the KV cache.
      </p>

      <h2>Programs in time, programs in space</h2>
      <p>
        Recall from <em>How a computer works</em> and <em>The von Neumann bottleneck</em> how a normal processor runs a program: it fetches an
        instruction, fetches the data, computes, writes the result back, and moves on. A GPU does the same thing on a grand scale. As you saw in
        <em> One decode step on a GPU</em>, a transformer layer becomes a sequence of kernels (a matrix multiply, then a norm, then attention, then another
        matrix multiply), and between kernels the intermediate tensors usually go out to HBM and come back. The same silicon is reused over and over,
        one operation after another. We can call this a program <strong>in time</strong>.
      </p>
      <p>
        A spatial chip turns this sideways. Each operation in the graph gets its <em>own</em> patch of hardware, and the patches are wired together in
        the order of the graph. Data enters at one end and leaves at the other, like goods on a conveyor belt. Nothing is written back to a big shared
        memory in between. That is a program <strong>in space</strong>. You already know a small version: the systolic array in
        <em> How a systolic array computes</em> is a spatial design for one matrix multiply. Spatial chips apply the same idea to whole layers, or the whole model.
      </p>
      <Analogy title="One chef, or an assembly line">
        In the kitchen picture from Part A, a GPU is a superb chef with a huge team who cooks one recipe step for every order, puts the half-finished
        plates back in the walk-in pantry, then fetches them again for the next step. A spatial chip is an assembly line: station 1 chops, station 2 fries,
        station 3 plates, and each station keeps its own ingredients on its own shelf. A plate never goes back to the pantry. The analogy breaks in one
        important place: a real assembly line can only cook what it was laid out for. Changing the menu (a new model) means rebuilding the line,
        which on these chips is the compiler&apos;s job.
      </Analogy>

      <h3>A worked example: three operations, four tokens</h3>
      <p>
        Take a tiny graph with three steps per token: <strong>A</strong> (a matrix multiply), <strong>B</strong> (add a bias) and <strong>C</strong> (apply
        ReLU). Assume each step takes 1 time unit on its hardware, and that moving a result to or from off-chip memory costs 2 units. Four tokens
        arrive together.
      </p>
      <p>
        <strong>In time (GPU style):</strong> run kernel A for all four tokens, write the result to memory (2), read it back (2), run B, write (2), read (2), run C.
        Ignoring the parallelism inside each kernel, that is 3 compute units plus 8 units of memory traffic, about <strong>11 units</strong>, and most of it is waiting.
      </p>
      <p>
        <strong>In space:</strong> A, B and C each have their own station, wired in a row. Token 1 enters A at time 1, moves to B at time 2 and to C at
        time 3. Meanwhile token 2 follows one step behind:
      </p>
      <DataTable
        head={["Time", "Station A (matmul)", "Station B (bias)", "Station C (ReLU)", "Finished"]}
        rows={[
          ["1", "token 1", "·", "·", "–"],
          ["2", "token 2", "token 1", "·", "–"],
          ["3", "token 3", "token 2", "token 1", "token 1"],
          ["4", "token 4", "token 3", "token 2", "token 2"],
          ["5", "·", "token 4", "token 3", "token 3"],
          ["6", "·", "·", "token 4", "token 4"],
        ]}
      />
      <p>
        All four are done after <strong>6 units</strong>, and none of them touched off-chip memory. Once the line is full (time 3 and 4), every station is busy
        every step. This is the <em>pipelining</em> you met in <em>Parallel computing</em>, done with whole operations instead of instruction stages.
        Two things made it work: each station had its weights and its input right beside it, and results moved directly to the next station.
      </p>
      <ImageSlot
        id="time-vs-space"
        title="The same graph run in time and in space"
        brief={<>Two panels side by side. Left, &ldquo;In time (GPU)&rdquo;: one big compute block in the middle and an HBM box below it. Three arrows loop
          down and up between them labelled &ldquo;A → write → read → B → write → read → C&rdquo;, with a time bar underneath showing 3 short compute
          segments (clay) and 4 long memory segments (ochre), total &ldquo;≈ 11 units&rdquo;. Right, &ldquo;In space (spatial chip)&rdquo;: three small
          stations A, B, C in a row, each with a small SRAM square glued to it holding &ldquo;its weights&rdquo;; tokens 1–4 drawn as dots moving left to
          right, staggered by one station; time bar shows &ldquo;6 units, no off-chip trips&rdquo;. The reader should notice that the ochre memory segments
          disappear on the right.</>}
      />

      <h2>Why keeping weights on chip changes everything</h2>
      <p>
        The worked example hid the real win. For decode, the costly part is not the intermediate activations but the <strong>weights</strong>: from
        <em> Why decode is memory-bound</em>, each token must touch every weight once, and a GPU has to stream them all from HBM every step. If the weights
        already sit in SRAM next to the arithmetic units, that stream never happens. The speed limit becomes how fast each little SRAM can feed its
        neighbouring compute, and because there are hundreds of thousands of little SRAMs working at once, their <em>total</em> bandwidth is enormous.
      </p>
      <p>
        The rule from <em>Why decode is memory-bound</em> still applies; only the numbers change. At batch 1, the time to make one token is roughly
      </p>
      <Tex block>{"t_{\\text{token}} \\approx \\frac{\\text{bytes of weights read}}{\\text{memory bandwidth}}"}</Tex>
      <p>
        and the vendor numbers differ by orders of magnitude:
      </p>
      <DataTable
        head={["Chip", "Fast memory", "Capacity per chip", "Bandwidth to that memory"]}
        rows={[
          ["NVIDIA H100 SXM", "HBM3 (off-die)", "80 GB", "3.35 TB/s"],
          ["Cerebras WSE-3", "SRAM spread over the wafer", "44 GB", "21 PB/s (aggregate)"],
          ["GroqChip", "SRAM on the die", "230 MB", "about 80 TB/s"],
          ["SambaNova SN40L", "SRAM + HBM + DDR tiers", "520 MB / 64 GB / up to 1.5 TB", "HBM about 1.8 TB/s"],
        ]}
      />
      <p>
        Cerebras&apos;s 21 PB/s is about 6,000 times an H100&apos;s HBM (Cerebras quotes about 7,000× against 3 TB/s). Groq&apos;s on-die bandwidth is about 24 times
        an H100&apos;s. But look at the capacity column: Groq holds 230 <em>megabytes</em> per chip, about 350 times less than an H100. That single
        trade, bandwidth for capacity, is the theme of this chapter.
      </p>
      <Picture title="The core picture">
        A spatial chip is a city of tiny workshops, each with its own small storeroom of weights. Tokens travel the streets from workshop to workshop.
        Nobody drives to the giant warehouse out of town (HBM) for every token, so the city is very fast, but the storerooms are small, so a big model
        needs a very big city.
      </Picture>

      <h2>Cerebras: make the whole wafer one chip</h2>
      <p>
        Chips are made on round silicon wafers about 300 mm across, which are normally cut into dozens or hundreds of separate dies. An H100 die is about 814 mm².
        Cerebras does not cut the wafer. It keeps the largest square that fits as a single chip, the <strong>Wafer-Scale Engine</strong>. The third
        generation, WSE-3 (2024), measures 46,225 mm² (about 21.5 cm on a side) and, according to Cerebras, holds:
      </p>
      <ul>
        <li>4 trillion transistors on TSMC&apos;s 5 nm process,</li>
        <li>about 900,000 small AI cores, each with its own local SRAM and a router to its neighbours,</li>
        <li>44 GB of SRAM in total, with 21 PB/s of aggregate memory bandwidth,</li>
        <li>a peak of 125 PFLOP/s of AI compute (a vendor peak; Cerebras counts sparse arithmetic in this figure).</li>
      </ul>
      <p>
        The cores form a 2D mesh: each one talks directly to its four neighbours over on-wafer wires. Data moving across the wafer never leaves
        silicon, which is why communication is cheap. A CS-3 system packages one wafer with its power delivery and water cooling.
      </p>
      <ImageSlot
        id="wafer-scale-engine"
        title="From a wafer of dies to one wafer-scale chip"
        brief={<>Left: a round 300 mm wafer cut into a grid of about 60 GPU-size dies, one die highlighted and labelled &ldquo;H100-class die ≈ 814 mm²&rdquo;.
          Right: the same wafer with one large square (≈ 21.5 cm side) labelled &ldquo;WSE-3: 46,225 mm², one chip&rdquo;. A zoom bubble from the square shows a
          3×3 patch of tiles, each tile = &ldquo;core + SRAM + router&rdquo;, with short arrows to the 4 neighbours (&ldquo;2D mesh&rdquo;). One tile is crossed out with a dashed detour
          around it labelled &ldquo;defect: routed around&rdquo;. The reader should notice the scale difference and that each core has its own memory.</>}
      />
      <h3>The yield problem</h3>
      <p>
        Every wafer has a few manufacturing defects. When a wafer is diced, a defect only kills the die it lands on. On a wafer-scale chip, a single
        defect could kill the whole thing. Cerebras&apos;s answer is redundancy: the cores are tiny, spare cores are built in, and the mesh is configured
        after testing to route around broken ones. Because each core is small, a defect costs a tiny fraction of the chip.
      </p>
      <h3>Running a model bigger than one wafer</h3>
      <p>
        44 GB is a lot of SRAM but not a lot of memory. Worked example with Llama 3.1 70B in 16-bit: 70.6 billion weights × 2 bytes ≈ 141 GB, and
        141 ÷ 44 ≈ 3.2, so you need <strong>four wafers</strong> just for the weights. Cerebras says 70B-class models &ldquo;fit on as few as four systems&rdquo;, split
        at layer boundaries: the first wafer holds roughly the first quarter of the layers, the next wafer the next quarter, and so on. A token&apos;s
        activations (only about 16 KB at <Tex>{"d_{\\text{model}} = 8192"}</Tex> in BF16) hop from wafer to wafer, which is cheap. At launch in August 2024, Cerebras
        reported about 450 tokens per second per user on this model, and later announcements claimed several times more after software improvements.
      </p>
      <p>
        For training, where the weights, gradients and optimizer state are far too big for SRAM, Cerebras uses the opposite mode, <strong>weight
        streaming</strong>: weights live in an external memory box (offered from 1.5 TB up to 1.2 PB) and are streamed onto the wafer layer by layer, while
        activations stay on the wafer. That is fine for training&apos;s huge batches, where each weight is used many times once it arrives, but it would
        throw away the bandwidth advantage at batch 1, which is why inference keeps the weights resident.
      </p>

      <h2>Groq: a chip where the compiler knows every cycle</h2>
      <p>
        Groq takes a different road. Its chip, originally called the Tensor Streaming Processor and now marketed as the <strong>LPU</strong> (language
        processing unit), is a normal-size die. The GroqChip has 230 MB of SRAM, runs at 900 MHz, and peaks at 750 TOPS INT8 and 188 TFLOP/s FP16
        (Groq and Argonne documentation). Its unusual part is not its size but its <strong>determinism</strong>.
      </p>
      <p>
        A GPU is full of hardware that decides things at run time: caches that may hit or miss, warp schedulers that pick which warp runs next,
        memory controllers that reorder requests. All of that makes the exact timing of any instruction unpredictable. As you saw in
        <em> Occupancy and divergence</em>, the GPU copes by keeping many warps in flight and hiding the delays. The GroqChip removes this machinery.
        There are no caches and no dynamic scheduling. The chip is organized as vertical <strong>slices</strong> of one kind each (memory, vector math,
        matrix math, data switching), and data streams horizontally across them, one hop per cycle, while instructions flow down each slice in
        lockstep.
      </p>
      <ImageSlot
        id="groq-slices"
        title="Groq&rsquo;s streaming layout"
        brief={<>A wide rectangle (the chip) divided into vertical columns labelled, left to right: MEM, VXM (vector), MXM (matrix), SXM (switch), MXM, VXM, MEM.
          Horizontal arrows run across all columns labelled &ldquo;data streams east/west, one hop per cycle&rdquo;. Small downward arrows at the top of each column
          labelled &ldquo;instructions issued in a fixed, compiler-chosen order&rdquo;. A clock strip underneath with ticks t, t+1, t+2… and one data value
          shown at a different column on each tick. Side note: &ldquo;no caches, no arbitration: the compiler knows where every value is on every cycle&rdquo;.
          The reader should notice the grid of space (columns) × time (cycles) that the compiler fills in.</>}
      />
      <p>
        Because every operation takes a known number of cycles, the compiler can plan the whole program ahead of time, cycle by cycle, like a train
        timetable. Groq extends this to many chips: the links between chips are also scheduled in advance, so a group of chips behaves like one big
        deterministic machine. The practical results are very low latency and almost no <Term tip="Tail latency: the slowest requests, often measured as the 99th percentile (p99). A system can have a good average but a bad tail.">tail latency</Term>:
        the same request takes the same time every run.
      </p>
      <h3>The cost: hundreds of chips</h3>
      <p>
        Now do the capacity arithmetic. Llama 3.1 70B in 16-bit is about 141 GB. At 230 MB per chip that is 141,000 ÷ 230 ≈ <strong>614 chips</strong>,
        before any KV cache, or roughly 300 in 8-bit. Groq has publicly described running Llama 2 70B across 576 chips (eight racks of 72). The weights are
        cut into thin slices across all those chips, and each token sweeps through them as a deterministic pipeline. That is a lot of silicon, power
        and floor space for one copy of a model; the design pays off only if those hundreds of chips stay busy, which means pipelining many requests
        through them.
      </p>
      <Callout kind="note" title="Industry note">
        In December 2025 NVIDIA agreed to license Groq&apos;s inference technology and hire several of its leaders, in a deal reported at about
        $20 billion. Whatever happens to the products, the ideas in this section (static scheduling, SRAM-resident weights) are now part of the
        mainstream conversation.
      </Callout>

      <h2>SambaNova: reconfigurable dataflow with a memory ladder</h2>
      <p>
        SambaNova&apos;s chip is the <strong>RDU</strong>, reconfigurable dataflow unit. Its fourth generation, the SN40L (described in the 2024 paper
        &ldquo;SambaNova SN40L: Scaling the AI Memory Wall with Dataflow and Composition of Experts&rdquo;), has two 5 nm dies per socket containing 1,040
        <strong> PCUs</strong> (pattern compute units: small SIMD and systolic-style engines) and 1,040 <strong>PMUs</strong> (pattern memory units: SRAM
        scratchpads with their own address logic), laid out as a checkerboard and joined by a programmable on-chip network. Peak BF16 compute is 638 TFLOP/s.
      </p>
      <p>
        The compiler takes a whole chunk of the graph (for example an entire decoder layer: projections, attention, MLP) and maps it onto the grid
        as one pipeline, exactly like stations A, B and C in the worked example. This is the operator fusion you met in <em>Computational graphs</em>,
        taken to the extreme: one &ldquo;kernel&rdquo; can span hundreds of operations. The paper reports 2× to 13× speedups from this fusion
        over running the same operations unfused.
      </p>
      <ImageSlot
        id="rdu-checkerboard"
        title="An RDU: compute and memory tiles in a checkerboard, with one layer mapped onto it"
        brief={<>A grid of about 4 rows × 8 columns of square tiles alternating PCU (clay, &ldquo;compute&rdquo;) and PMU (blue, &ldquo;SRAM&rdquo;). A highlighted snake-like path
          through about 10 tiles labelled in order &ldquo;QKV matmul → attention → out proj → MLP up → MLP down&rdquo;, with arrows between them. Below the grid, three
          stacked bars for the memory ladder: &ldquo;SRAM 520 MB&rdquo; (small, fastest), &ldquo;HBM 64 GB, ≈ 1.8 TB/s&rdquo; (medium), &ldquo;DDR up to 1.5 TB, ≈ 200 GB/s&rdquo;
          (largest, slowest). The reader should notice that one whole layer runs as a single pipeline across many tiles, fed from the tiers below.</>}
      />
      <p>
        SambaNova does not try to keep everything in SRAM. Each socket has a three-level <strong>memory ladder</strong>: 520 MB of on-chip SRAM, 64 GB of
        HBM (about 1.8 TB/s) and up to 1.5 TB of plain DDR memory (about 200 GB/s). The idea, which the company calls <em>Composition of Experts</em>,
        is to keep many models (or many fine-tuned variants) parked in the cheap DDR tier and copy the one you need into HBM when a request
        arrives. The paper reports that switching models this way is about 15 to 31 times faster than on DGX systems, which must copy from host memory.
        It also reports, for an eight- or sixteen-socket system, Llama 3.1 70B at about 457 output tokens per second per user and Llama 3.1 405B at about 129.
      </p>

      <h2>Comparing the three</h2>
      <DataTable
        head={["", "Cerebras WSE-3", "Groq LPU", "SambaNova SN40L"]}
        rows={[
          ["Basic idea", "One wafer-size chip, 2D mesh of tiny cores", "Deterministic slices, compiler schedules every cycle", "Reconfigurable compute/memory tiles running fused pipelines"],
          ["Where weights live for inference", "On-wafer SRAM (44 GB per wafer)", "On-chip SRAM (230 MB per chip)", "HBM (64 GB) with SRAM staging; DDR for parked models"],
          ["Chips for Llama 3.1 70B, 16-bit", "≈ 4 wafers", "≈ 600 chips", "8–16 sockets in public results"],
          ["Main strength", "Huge bandwidth per user", "Predictable, low latency", "Fusion, many models per node"],
          ["Main constraint", "Wafer cost, power, cooling; capacity", "Capacity per chip; chip count", "HBM bandwidth like a GPU's; mapping complexity"],
        ]}
      />
      <Quiz
        q={<>A model has 30 GB of weights (16-bit). Which design can hold one complete copy on a single chip, with all weights read from SRAM?</>}
        choices={[<>GroqChip</>, <>Cerebras WSE-3</>, <>SambaNova SN40L, from its SRAM</>, <>None of them</>]}
        answer={1}
        explain={<>Only the wafer has enough SRAM: 44 GB ≥ 30 GB. A GroqChip holds 0.23 GB, so you would need about 130 of them. The SN40L&apos;s SRAM is 0.52 GB;
          it would keep the weights in its 64 GB HBM tier instead, which runs at HBM speed, not SRAM speed.</>}
      />

      <h2>The bill: capacity, and the KV cache</h2>
      <p>
        So far we have counted only weights. Recall from <em>The KV cache</em> that every user also needs memory for their keys and values, and that it
        grows with context. For Llama 3 70B in FP16 that is about 320 KiB per token. Eight users with 8,000 tokens of context each need
        8 × 8,192 × 320 KiB ≈ 21 GB, about half a wafer or about 90 extra GroqChips. A GPU stores the KV cache in its large HBM; an SRAM-only design must spend
        precious SRAM, or extra chips, on it. This is why spatial chips look best at small batches and moderate contexts, and why long-context,
        many-user serving pushes them towards more chips or towards a slower memory tier.
      </p>
      <p>
        Use the calculator below to feel the trade. It shows how many chips you need just to <em>hold</em> the model plus its KV cache, and a rough
        idealised memory time per token: if the weights are split evenly over that many chips and every chip reads its own slice at the same time, how long does that read take?
      </p>
      <Figure caption="Drag the model size and the context. Notice how the Groq chip count explodes with context, while the memory time per token on the SRAM chips stays in microseconds instead of milliseconds. The KV cache is scaled from Llama 3 70B (320 KiB per token in FP16) in proportion to parameter count: an approximation. Capacities and bandwidths are vendor figures.">
        <FitCalc />
      </Figure>
      <p>
        Read the last column carefully. On a GPU the weight read is milliseconds per token, so it <em>is</em> the speed limit. On the SRAM machines it
        shrinks to microseconds, because each chip holds only a small slice and reads it at SRAM speed. Memory stops being the bottleneck, and other things
        take over: the hops between chips, the pipeline through the layers, and the arithmetic. That is why measured speeds (hundreds to a few
        thousand tokens per second per user) are far below what this column suggests, yet still several times faster per user than a GPU.
      </p>
      <Callout kind="idea" title="The one-sentence summary">
        Spatial chips beat the memory wall by keeping weights in SRAM right beside the arithmetic and streaming activations between neighbours, which
        buys very high tokens per second per user; the price is capacity, so big models and long contexts need many chips, and everything depends on a
        compiler that can lay the model out well.
      </Callout>

      <h2>Where they win, where GPUs win</h2>
      <p>
        Recall from <em>Latency, throughput and cost</em> that &ldquo;fast&rdquo; can mean two things. <strong>Per-user speed</strong> (tokens per second for one
        stream) is what a chat user or an agent waiting on a long chain of calls feels. <strong>Throughput per dollar</strong> (tokens per second for the
        whole machine, divided by its cost) is what the bill reflects. A GPU at large batch reads its weights once and uses them for hundreds of users;
        from <em>Why batching works</em>, batching moves it towards the compute roof. Spatial chips need less batching to be efficient on bandwidth,
        but they need many more chips to hold a model.
      </p>
      <ImageSlot
        id="speed-vs-throughput"
        title="Two goals: speed per user and throughput per dollar"
        brief={<>A scatter-style sketch. X axis: &ldquo;tokens per second per user&rdquo; (log, from 30 to 3,000). Y axis: &ldquo;total tokens per second per dollar&rdquo;
          (qualitative, no numbers). Place a cloud labelled &ldquo;GPU, large batch&rdquo; at moderate x, high y; &ldquo;GPU, batch 1&rdquo; at moderate x, low y;
          &ldquo;SRAM spatial chips&rdquo; far right at moderate y. An arrow along the GPU points labelled &ldquo;batching trades per-user speed for throughput&rdquo;.
          Caption inside: &ldquo;illustrative positions, not measurements&rdquo;. The reader should notice the two chip families optimise different axes.</>}
      />
      <p>
        Some practical points to weigh:
      </p>
      <ul>
        <li><strong>Model support.</strong> Each new architecture (a new attention variant, a new MoE router) needs compiler work before it runs well. GPUs get new models on day one.</li>
        <li><strong>Precision.</strong> SRAM is expensive, so these chips are pushed hard towards low-bit weights, which interacts with the accuracy questions from <em>Quantization basics</em>.</li>
        <li><strong>How you buy them.</strong> Most people use these chips as a cloud API rather than buying hardware, so the comparison is often price per million tokens and speed, not chips.</li>
      </ul>
      <Callout kind="warn" title="Treat headline numbers carefully">
        Tokens-per-second claims depend on the model, precision, prompt length, batch size and number of chips. Peak FLOP/s figures may count sparsity.
        Our bandwidth-over-bytes bound ignores compute, inter-chip links and pipeline bubbles. Compare like with like.
      </Callout>
      <Quiz
        q={<>A company serves a 70B model to thousands of users with short prompts and does not care much about per-user speed beyond reading speed (about 20 tokens/s). Which hardware argument is strongest?</>}
        choices={[
          <>Spatial SRAM chips, because their bandwidth per chip is far higher</>,
          <>GPUs with large batches, because many users share each weight read and HBM holds the KV cache cheaply</>,
          <>It makes no difference, since decode is memory-bound on all hardware</>,
        ]}
        answer={1}
        explain={<>When per-user speed is not the goal, the GPU&apos;s weakness at batch 1 does not matter. Large batches amortise each weight read across many users,
          and 80–192 GB of HBM per GPU holds a lot of KV cache. The spatial chips&apos; headline advantage is per-user speed, which this customer does not need.</>}
      />

      <h2>What the picture leaves out</h2>
      <p>
        The architectures here are simplified. Real Cerebras cores also have compute for sparse data, Groq&apos;s chips also have a host interface and
        chip-to-chip links that need their own schedule, and SambaNova&apos;s compiler decides how much of a layer to fuse based on how many tiles it has.
        All three depend on the same thing you will study in the <em>Mapping, tiling and design-space exploration</em> lesson: choosing how to lay a
        computation out over hardware. A short taste of what that looks like from the user&apos;s side, for a hosted spatial-chip API (they generally
        offer the same OpenAI-style interface as GPU services):
      </p>
      <Code title="Using a hosted spatial-chip service looks like any other API">{`from openai import OpenAI

# Base URL and model name are placeholders: each provider documents its own.
client = OpenAI(base_url="https://api.example-spatial-cloud.com/v1", api_key="...")
reply = client.chat.completions.create(
    model="llama-3.3-70b",
    messages=[{"role": "user", "content": "Explain systolic arrays in one line."}],
)
print(reply.choices[0].message.content)`}</Code>
      <p>
        The hardware is radical, but to most developers it is a URL. Its differences show up as speed, price, context limits and which models are on the menu.
      </p>

      <Recap items={[
        <>A GPU runs a model <em>in time</em>, one kernel after another, streaming weights from HBM; a spatial chip lays the model out <em>in space</em> and pipelines data between neighbouring units.</>,
        <>Keeping weights in SRAM beside the arithmetic removes the weight stream that makes GPU decode memory-bound, so per-user speed can be many times higher.</>,
        <>Cerebras keeps a whole wafer as one chip (44 GB SRAM, 21 PB/s); a 70B model in 16-bit needs about four wafers.</>,
        <>Groq removes caches and run-time scheduling so the compiler plans every cycle; 230 MB per chip means hundreds of chips per large model.</>,
        <>SambaNova fuses whole layers into pipelines on a grid of compute and memory tiles and adds an SRAM / HBM / DDR ladder to hold many models.</>,
        <>The price of all of them is capacity: weights plus KV cache decide the chip count, and GPUs still win on throughput per dollar at large batch.</>,
      ]} />
      <p>
        Next, back to GPUs, but not NVIDIA&apos;s: <em>AMD Instinct and ROCm</em> looks at the main GPU alternative and the software that has to come with it.
      </p>
    </>
  );
}
