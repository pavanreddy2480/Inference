"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, MatrixGrid, Tex, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";
import { ThreeLevels } from "@/components/figures/anatomy/wear";
import { FullBus } from "@/components/figures/anatomy/bus";
import { PrivateNotes } from "@/components/figures/anatomy/notes";
import { LineSheetCube } from "@/components/figures/solids";

const S = 2; // FP16 bytes
const RIDGE = 295; // H100 SXM: ~989 TFLOP/s dense BF16 / 3.35 TB/s

/* ----------------------------------------------------------------------------
 * 1. The three levels side by side.
 * ------------------------------------------------------------------------- */
function Levels() {
  const col = (x: number, title: string, name: string, op: string, work: string, data: string, ratio: string, note: string, tone: Tone) => (
    <g key={title}>
      <rect x={x} y={10} width={186} height={206} rx={12} fill={palette.card} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + 93} y={34} size={14} tone="ink" bold>{title}</Label>
      <Label x={x + 93} y={52} size={12} tone={tone} bold>{name}</Label>
      <Label x={x + 93} y={72} size={12}>{op}</Label>
      <Label x={x + 93} y={104} size={12} tone="ink">work: {work}</Label>
      <Label x={x + 93} y={124} size={12} tone="ink">data: {data}</Label>
      <rect x={x + 20} y={140} width={146} height={32} rx={8} fill={palette[tone]} fillOpacity={0.2} />
      <Label x={x + 93} y={161} size={13} tone="ink" bold>{ratio}</Label>
      <Label x={x + 93} y={196} size={11}>{note}</Label>
    </g>
  );
  return (
    <Svg w={600} h={226} label="Work versus data for BLAS levels 1, 2 and 3">
      {col(8, "Level 1", "vector · vector", "dot, y ← αx + y", "~n", "~n", "FLOP/B: constant", "no reuse at all", "clay")}
      {col(207, "Level 2", "matrix · vector (GEMV)", "y ← A x", "~n²", "~n²", "FLOP/B: constant", "matrix used once", "ochre")}
      {col(406, "Level 3", "matrix · matrix (GEMM)", "C ← A B", "~n³", "~n²", "FLOP/B: grows with n", "every number reused n×", "sage")}
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Scaling n: intensity of each level.
 * ------------------------------------------------------------------------- */
function LevelScaling() {
  const [lg, setLg] = useState(10);
  const n = 2 ** lg;
  const l1 = (2 * n) / (S * (2 * n + 1));
  const l2 = (2 * n * n) / (S * (n * n + 2 * n));
  const l3 = (2 * n * n * n) / (S * 3 * n * n);
  return (
    <div>
      <Slider label="Size n" value={lg} min={2} max={14} onChange={setLg} format={() => n.toLocaleString("en-US")} />
      <div className="mt-4">
        <Bars log max={RIDGE * 20} format={(v) => `${v < 10 ? v.toFixed(2) : v.toFixed(0)} FLOP/B`} items={[
          { label: "Level 1: dot product of two n-vectors", value: l1, tone: "clay" },
          { label: "Level 2: n×n matrix × vector", value: l2, tone: "ochre" },
          { label: "Level 3: n×n matrix × n×n matrix", value: l3, tone: "sage" },
          { label: "What an H100 needs to stay busy (ridge point)", value: RIDGE, tone: "plum" },
        ]} />
      </div>
      <p className="mt-2 text-center text-xs text-muted">FP16 (2 bytes per number), ideal traffic. Levels 1 and 2 never move as n grows; level 3 climbs past the ridge.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Tiling: how GEMM turns reuse into fewer memory trips.
 * ------------------------------------------------------------------------- */
function Tiling() {
  const [T, setT] = useState<1 | 2 | 4>(2);
  const [play, btn] = usePlay();
  const n = 8, cell = 20;
  const tiles = (n / T) ** 2;
  const loads = (2 * n * n * n) / T; // elements fetched from main memory
  const naiveLoads = 2 * n * n * n;
  const order = Array.from({ length: tiles }, (_, i) => [Math.floor(i / (n / T)), i % (n / T)]);
  const dur = 4;
  return (
    <div>
      <Choice label="Tile size" value={T} onChange={setT} options={[{ value: 1, label: "1×1 (no tiling)" }, { value: 2, label: "2×2" }, { value: 4, label: "4×4" }]} />
      <Svg w={600} h={230} label="GEMM computed tile by tile: a strip of rows of A and a strip of columns of B are loaded for each output tile">
        <MatrixGrid x={20} y={40} rows={n} cols={n} cell={cell} label="A" />
        <MatrixGrid x={210} y={40} rows={n} cols={n} cell={cell} label="B" />
        <MatrixGrid x={400} y={40} rows={n} cols={n} cell={cell} label="C" />
        <Label x={190} y={124} size={16} tone="ink">×</Label>
        <Label x={380} y={124} size={16} tone="ink">=</Label>
        {/* moving highlights; translate in whole tiles */}
        <motion.rect key={`a${play}${T}`} x={20} y={40} width={n * cell - 2} height={T * cell - 2} rx={4} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue}
          animate={play ? { y: order.map(([r]) => r * T * cell) } : { y: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <motion.rect key={`b${play}${T}`} x={210} y={40} width={T * cell - 2} height={n * cell - 2} rx={4} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage}
          animate={play ? { x: order.map(([, c]) => c * T * cell) } : { x: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <motion.rect key={`c${play}${T}`} x={400} y={40} width={T * cell - 2} height={T * cell - 2} rx={4} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay}
          animate={play ? { x: order.map(([, c]) => c * T * cell), y: order.map(([r]) => r * T * cell) } : { x: 0, y: 0 }} transition={{ duration: dur, ease: "linear" }} />
        <Label x={300} y={222} size={12}>
          {T === 1 ? "each output fetches a full row of A and a full column of B, used once" : `each ${T}×${T} output tile fetches ${T} rows of A and ${T} columns of B; every fetched number is used ${T}×`}
        </Label>
      </Svg>
      <div className="mt-2">{btn}</div>
      <Stats items={[["Output tiles", tiles], ["Numbers fetched from memory", loads.toLocaleString("en-US")], ["vs. no tiling", `${(naiveLoads / loads).toFixed(0)}× fewer`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Decode vs prefill shapes.
 * ------------------------------------------------------------------------- */
function DecodePrefill() {
  const [mode, setMode] = useState<"decode" | "prefill">("decode");
  const w = mode === "decode" ? 8 : 150;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "decode", label: "Decode: 1 new token" }, { value: "prefill", label: "Prefill: 2,048-token prompt" }]} />
      <Svg w={600} h={220} label="Weight matrix multiplied by one token vector during decode or by a wide block of tokens during prefill">
        <rect x={30} y={30} width={160} height={160} rx={8} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={110} y={106} size={13} tone="ink" bold>weights</Label>
        <Label x={110} y={124} size={11}>4096 × 4096</Label>
        <Label x={110} y={142} size={11}>33.6 MB</Label>
        <Label x={210} y={116} size={18} tone="ink">×</Label>
        <motion.rect x={230} y={30} height={160} rx={6} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage} strokeWidth={1.5} initial={false} animate={{ width: w }} />
        <text x={mode === "decode" ? 234 : 305} y={20} fontSize={11} fill={palette.muted} textAnchor="middle">
          {mode === "decode" ? "1 token" : "2,048 tokens"}
        </text>
        <rect x={400} y={36} width={190} height={148} rx={12} fill={palette.sunken} />
        <Label x={495} y={60} size={12} tone="ink" bold>{mode === "decode" ? "GEMV" : "GEMM"}</Label>
        <Label x={495} y={84} size={12}>each weight used {mode === "decode" ? "once" : "2,048×"}</Label>
        <Label x={495} y={108} size={12}>intensity ≈ {mode === "decode" ? "1" : "1,000"} FLOP/B</Label>
        <Label x={495} y={140} size={14} tone={mode === "decode" ? "clay" : "sage"} bold>{mode === "decode" ? "memory-bound" : "compute-bound"}</Label>
        <Label x={495} y={164} size={11}>{mode === "decode" ? "waiting on the weights" : "the math units are the limit"}</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter you learned to count FLOPs and bytes, and saw that the same layer can be &ldquo;grocery-heavy&rdquo; with one token and &ldquo;cooking-heavy&rdquo;
        with two thousand. Why is one so much better than the other? The question is so old that the world&apos;s matrix libraries were organised around it decades ago. The libraries are
        called <Term tip="Basic Linear Algebra Subprograms: a standard set of routines (dot products, matrix-vector and matrix-matrix multiply) first defined in the 1970s and 80s. cuBLAS, oneMKL, OpenBLAS and rocBLAS all implement it.">BLAS</Term>, and
        they sort their routines into three <strong>levels</strong>. The levels are not about difficulty. They are about one thing: <strong>how many times each number gets used once you have paid to fetch it</strong>.
      </p>

      <h2>Three levels, three shapes</h2>
      <ul>
        <li><strong>Level 1, vector–vector:</strong> dot products, scaled additions (<code>axpy</code>: multiply one list by a number and add it to another). Each number is loaded, used once, discarded.</li>
        <li><strong>Level 2, matrix–vector</strong> (<strong>GEMV</strong>, general matrix-vector multiply): every matrix entry is loaded and used for exactly one multiply-add. Only the short vector gets reused.</li>
        <li><strong>Level 3, matrix–matrix</strong> (<strong>GEMM</strong>, general matrix-matrix multiply): each entry of A meets every column of B, and each entry of B meets every row of A.</li>
      </ul>

      <Figure title="A line, a sheet and a cube of work" caption="Drag to turn. The red cells are the work, and the green and blue plates are the numbers you must fetch."><LineSheetCube /></Figure>
      <Figure title="Only level 3 does more work than reading" caption="Work grows faster than data only at level 3. That one difference decides whether a chip can be kept busy.">
        <Levels />
      </Figure>

      <h2>Seeing reuse</h2>
      <p>
        Here is the same idea at a size you can count on your fingers. Every peg is one number you fetched, and it gets one ring for each multiply-add that uses it. Remember that fetching a number costs the same whether it is then used once or a hundred times, so tall stacks are what we want.
      </p>
      <ThreeLevels />
      <Analogy title="A bus and its passengers">
        <p>
          Think of the weight matrix as a bus that is expensive to drive from the depot (memory) to the city (the compute units). A GEMV is driving the whole bus
          for one passenger. A GEMM is the same trip with a full bus. The fuel (bytes) is the same; the useful work per trip is many times larger.
        </p>
      </Analogy>

      <h2>What happens as matrices get bigger</h2>
      <p>
        At size 4 the difference is modest. At the sizes in real models it is enormous. For square size <Tex>{"n"}</Tex> in FP16:
      </p>
      <Tex block>{"I_{\\text{L1}} \\approx 0.5 \\qquad I_{\\text{L2}} \\approx 1 \\qquad I_{\\text{L3}} \\approx \\frac{2n^3}{2 \\cdot 3n^2} = \\frac{n}{3}"}</Tex>
      <Figure title="Only matrix times matrix climbs" caption="Drag n. Levels 1 and 2 are pinned near 1 FLOP/byte; level 3 rises with size and crosses the level an H100 needs (log scale).">
        <LevelScaling />
      </Figure>
      <DataTable
        head={["Level", "Examples", "FLOPs", "Data", "Usually limited by"]}
        rows={[
          ["1", "dot, axpy, scale", "~n", "~n", "Memory bandwidth"],
          ["2", "GEMV (matrix × vector)", "~n²", "~n²", "Memory bandwidth"],
          ["3", "GEMM (matrix × matrix)", "~n³", "~n²", "Compute, once large enough"],
        ]}
      />
      <Callout>
        Levels 1 and 2 have a fixed intensity of about 1 FLOP/byte or less, whatever their size, so on a GPU they always run at the speed of memory.
        Level 3 is the only kind of work that can use a modern accelerator&apos;s full arithmetic power, and only when the matrices are big enough.
      </Callout>

      <h2>From GEMV to GEMM, one vector at a time</h2>
      <p>
        This is batching again, now with an exact price tag. Take one weight matrix <Tex>{"W"}</Tex> and, instead of one input vector, multiply it by
        <Tex>{"N"}</Tex> of them at once (stack them side by side into a matrix). At <Tex>{"N = 1"}</Tex> it is a GEMV; as <Tex>{"N"}</Tex> grows it becomes a GEMM:
      </p>
      <Tex block>{"I(N) = \\frac{2MKN}{s\\,(MK + KN + MN)} \\;\\xrightarrow{\\;N \\ll M,K\\;}\\; \\frac{2N}{s} = N \\text{ in FP16}"}</Tex>
      <p>
        Because the weights dominate the bytes and are read once however many vectors use them, intensity rises almost exactly in step with <Tex>{"N"}</Tex>:
        double the vectors, double the useful work per byte, at nearly no extra memory cost.
      </p>
      <p>Here is the bus from before, with real numbers. Add passengers and watch the marker move toward 295, the line where an H100 stops waiting for memory.</p>
      <FullBus />

      <h2>From reuse on paper to reuse in practice</h2>
      <p>
        These numbers are for a perfect kernel. If the processor computed each output of C separately, it would fetch a row of A and a column of B
        <em> from main memory</em> every time and throw them away, turning a GEMM back into a pile of dot products. The cure is the tiling you already know: bring a strip of A and a strip of B into fast on-chip memory, then compute a whole <Tex>{"T\\times T"}</Tex> block of outputs from them.
      </p>
      <Figure title="Bigger tiles, fewer trips" caption="Pick a tile size and press Play. Bigger tiles mean each fetched number serves more outputs, so total memory traffic falls by a factor of T.">
        <Tiling />
      </Figure>
      <p>
        A tile does <Tex>{"2T^2K"}</Tex> FLOPs from <Tex>{"2TK"}</Tex> fetched numbers, an intensity of about <Tex>{"T/s"}</Tex> <em>as seen by main memory</em>.
        Tiles are limited by how much fast on-chip memory (registers, caches) the chip has, which is why GEMM libraries are intricate pieces of engineering, while GEMV kernels mostly stream data as fast as memory allows. In Part C you will build these tiles yourself on a GPU.
      </p>
      <Picture>
        <p>
          A GEMM is a workshop that fetches a crate of parts and builds many products from it before fetching the next crate. A GEMV fetches a crate per product.
          The size of the workbench (on-chip memory) caps how big a crate it can work from.
        </p>
      </Picture>

      <h2>Where this shows up in language models</h2>
      <p>Reading a prompt and writing an answer, the two phases from <em>Anatomy of a request</em>, are these two levels:</p>
      <Figure title="Same weights, two different jobs" caption="Toggle between the two phases. Same weights, completely different behaviour.">
        <DecodePrefill />
      </Figure>
      <ul>
        <li><strong>Prefill</strong> pushes all the prompt&apos;s tokens through each weight matrix together: a big GEMM, compute-bound.</li>
        <li><strong>Decode for one user</strong> produces one token at a time: a GEMV against every weight matrix in the model, memory-bound.</li>
        <li><strong>Decode for many users at once</strong> (batching) stacks their tokens: the weight multiplies become GEMMs with <Tex>{"N"}</Tex> = batch size. This is why batching raises throughput almost for free, up to a point.</li>
      </ul>
      <p>Press One step, then add users or make their texts longer. The red counter stays at 1, and the gold one grows.</p>
      <PrivateNotes />
      <Callout kind="warn" title="Batching does not rescue attention">
        Weights are shared across users; KV caches are not. When a new token looks back at the earlier text, it reads that user&apos;s own notes, and nobody else can use them. So this traffic grows with both the number of users and the length of their texts. Part D and Part E return to it.
      </Callout>

      <Recap items={[
        <>BLAS levels sort routines by reuse: level 1 (vector·vector) and level 2 (matrix·vector, GEMV) use each number about once; level 3 (matrix·matrix, GEMM) reuses each number many times.</>,
        <>Levels 1–2 have intensity ≈ 1 FLOP/byte or less at any size: memory-bound. Level 3 grows with size and can reach the compute limit.</>,
        <>Multiplying one weight matrix by <Tex>{"N"}</Tex> vectors raises intensity to about <Tex>{"N"}</Tex> (FP16): the core reason serving systems batch.</>,
        <>GEMM kernels get their reuse by <strong>tiling</strong> through fast on-chip memory.</>,
        <>Prefill is GEMM (compute-bound), decode is GEMV (memory-bound), and batching helps the weights but not each user&apos;s KV cache.</>,
      ]} />
      <p>Next: <em>The roofline model</em>, which turns these intensities into one picture that says how fast any chip can possibly go.</p>
    </>
  );
}
