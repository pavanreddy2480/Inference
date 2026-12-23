"use client";
import { useState } from "react";
import {
  Callout, Code, Figure, Slider, Stats, Choice, Tex, DataTable, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Traffic model for a tiled GEMM (C = A·B, A is M×K, B is K×N), output-stationary
 * tile loops (k innermost over tiles): every A tile is loaded once per column of
 * C tiles, every B tile once per row of C tiles, C written once.
 *   elements moved = M·K·(N/Tn) + K·N·(M/Tm) + M·N
 * ------------------------------------------------------------------------- */
function traffic(M: number, N: number, K: number, Tm: number, Tn: number) {
  return M * K * Math.ceil(N / Tn) + K * N * Math.ceil(M / Tm) + M * N;
}

/* Widget 1: tiny 4×4×4 GEMM, count element moves by hand. */
function TinyCounter() {
  const [plan, setPlan] = useState<"none" | "t2" | "t4">("none");
  const M = 4;
  const rows: Record<typeof plan, { a: number; b: number; c: number; buf: string; note: string }> = {
    none: { a: 64, b: 64, c: 16, buf: "3 numbers (one of A, B, C)", note: "Every multiply fetches a fresh A and B value." },
    t2: { a: traffic(M, M, M, 2, 2) - 16 - 32, b: 32, c: 16, buf: "12 numbers (three 2×2 tiles)", note: "Each tile is reused for 2 multiplies before it leaves." },
    t4: { a: 16, b: 16, c: 16, buf: "48 numbers (all of A, B, C)", note: "Everything is read once: the minimum possible." },
  };
  const r = rows[plan];
  return (
    <div>
      <Choice value={plan} onChange={setPlan} options={[
        { value: "none", label: "No tiling" }, { value: "t2", label: "2×2 tiles" }, { value: "t4", label: "Whole matrices fit" },
      ]} />
      <Stats items={[
        ["Buffer needed", r.buf],
        ["A values fetched", String(r.a)],
        ["B values fetched", String(r.b)],
        ["Total moves (incl. 16 C writes)", String(r.a + r.b + r.c)],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">{r.note} The 64 multiplies never change; only the traffic does.</p>
    </div>
  );
}

/* Widget 2: one H100 SM, BF16, square tiles. */
function TileExplorer() {
  const [n, setN] = useState(4096);
  const [te, setTe] = useState(7); // tile = 2^te
  const [tk, setTk] = useState(64);
  const T = 2 ** te;
  const smem = (T * tk + tk * T) * 2; // A and B tiles in BF16
  const regs = T * T * 4; // FP32 accumulators
  const bytes = traffic(n, n, n, T, T) * 2;
  const flops = 2 * n ** 3;
  const ai = flops / bytes;
  const tms = (bytes / 3.35e12) * 1e3;
  const cms = (flops / 989e12) * 1e3;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Matrix size M = N = K" value={n} min={1024} max={16384} step={1024} onChange={setN} />
        <Slider label="Output tile Tm = Tn" value={te} min={4} max={10} onChange={setTe} format={() => `${T}`} />
        <Slider label="Reduction tile Tk" value={tk} min={16} max={256} step={16} onChange={setTk} />
      </div>
      <Stats items={[
        ["A + B tiles (shared memory)", `${(smem / 1024).toFixed(0)} KiB of ~228`],
        ["C accumulators (FP32)", `${(regs / 1024).toFixed(0)} KiB`],
        ["HBM traffic", `${(bytes / 1e9).toFixed(2)} GB`],
        ["FLOP per HBM byte", `${ai.toFixed(0)} (ridge ≈ 295)`],
        ["Time if memory-bound", `${tms.toFixed(2)} ms`],
        ["Time if compute-bound", `${cms.toFixed(2)} ms`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        {smem > 228 * 1024 ? "The A and B tiles alone overflow shared memory: this tile size is illegal. " : ""}
        {regs > 256 * 1024 ? "The accumulators exceed one SM's 256 KiB register file: illegal. " : ""}
        {ai < 295 ? "Below the ridge: from HBM alone this schedule would be memory-bound." : "Above the ridge: compute-bound."}
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Here is a puzzle. Two engineers write a matrix multiply for the same chip. Both do exactly the same 137 billion floating-point operations, in the same precision,
        and get bit-for-bit similar answers. One runs ten times faster than the other. Nothing about the arithmetic differs. What differs is the <em>order</em> in which the
        work is done and <em>which pieces of data sit close to the multipliers</em> while it happens.
      </p>
      <p>
        This chapter is about that order. You will learn to read a computation as a <strong>loop nest</strong>, see why reordering and splitting the loops (<strong>tiling</strong>)
        changes how much data moves, count the traffic of a schedule by hand, and see the same idea written in NumPy, Triton and TVM. The name for a choice of order, split and placement is a
        <strong> mapping</strong>, and the rest of this lesson is about finding good ones.
      </p>

      <h2>The same math, many programs</h2>
      <p>
        Recall from <em>Matrix multiplication, the core operation</em> that each output <Tex>{"C[m][n]"}</Tex> is a dot product of row <Tex>{"m"}</Tex> of A with column <Tex>{"n"}</Tex> of B.
        Written as code, it is three loops:
      </p>
      <Code title="the specification: what to compute">{`
for m in range(M):          # rows of C
    for n in range(N):      # columns of C
        for k in range(K):  # the dot product
            C[m][n] += A[m][k] * B[k][n]
`}</Code>
      <p>
        Because addition is (almost) order-independent, you may write these three loops in any of <Tex>{"3! = 6"}</Tex> orders and get the same <Tex>{"C"}</Tex>.
        The arithmetic is identical. But the <strong>access pattern</strong> is not. Look at what the innermost loop touches in two of the orders:
      </p>
      <DataTable
        head={["Loop order (outer → inner)", "Inner loop walks along", "Stays fixed in the inner loop", "Natural name"]}
        rows={[
          ["m, n, k", "a row of A and a column of B", "C[m][n] (one accumulator)", "output stationary"],
          ["m, k, n", "a row of B and a row of C", "A[m][k] (one input value)", "input stationary"],
          ["k, n, m", "a column of A and a column of C", "B[k][n] (one weight)", "weight stationary"],
        ]}
      />
      <p>
        You met these names in <em>Weight, output, input and row stationary</em>. Now you can see where they come from: <strong>the operand whose indices do not appear in the innermost loop stays put</strong>.
        A loop order <em>is</em> a dataflow.
      </p>
      <ImageSlot
        id="loop-order-what-stays"
        title="Three loop orders, three things that stay put"
        brief={<>Three columns, one per loop order (m,n,k / m,k,n / k,n,m). In each column draw small A, B and C grids (4×4). Highlight with an arrow the row or column
          the innermost loop sweeps through in each matrix, and draw one cell with a thick border and a pin icon labelled &ldquo;stays in a register&rdquo; (C[m][n], A[m][k],
          B[k][n] respectively). Title each column with its stationary name. The reader should notice that the pinned operand is the one whose indices are missing from the inner loop.</>}
      />

      <h2>A tiny example you can count by hand</h2>
      <p>
        To see why order and splitting matter, picture a toy chip with a big slow memory (call it DRAM) and a tiny fast <Term tip="A small on-chip memory, like a GPU's shared memory or an accelerator's scratchpad, managed by software.">buffer</Term> next
        to one multiplier. Every number the multiplier uses must first be copied into the buffer. We will count the copies, because each copy costs time and energy
        (recall from <em>Hardware cost of multipliers and MACs</em> that a DRAM read costs hundreds of times more energy than the multiply itself).
      </p>
      <p>Take 4 × 4 matrices, so <Tex>{"M = N = K = 4"}</Tex> and there are 64 multiplies.</p>
      <h3>No tiling: a buffer that holds three numbers</h3>
      <p>
        In the <code>m, n, k</code> order with a buffer that only holds one A value, one B value and the running C sum, every one of the 64 multiplies needs a fresh A value and a fresh B value.
        That is 64 + 64 reads, plus 16 writes of finished C values: <strong>144 moves</strong> for 64 multiplies. Each value of A is fetched 4 times, once for every column of C that needs it.
      </p>
      <h3>2 × 2 tiles: a buffer that holds twelve numbers</h3>
      <p>
        Now cut each matrix into 2 × 2 blocks, called <strong>tiles</strong>. Treat each tile as a single &ldquo;super-number&rdquo;: the 4 × 4 multiply becomes a 2 × 2 multiply of tiles,
        and the same three loops run over tiles instead of numbers. The buffer now holds one tile of A, one of B and one of C (3 × 4 = 12 numbers).
      </p>
      <Code title="tiled: outer loops over tiles, inner loops inside a tile">{`
T = 2
for m0 in range(0, 4, T):                 # which C tile (row)
    for n0 in range(0, 4, T):             # which C tile (column)
        c = zeros(T, T)                   # C tile lives in the buffer
        for k0 in range(0, 4, T):         # walk along the shared dimension
            a = load(A[m0:m0+T, k0:k0+T]) # 4 numbers from DRAM
            b = load(B[k0:k0+T, n0:n0+T]) # 4 numbers from DRAM
            for m in range(T):            # 8 multiplies, all from the buffer
                for n in range(T):
                    for k in range(T):
                        c[m][n] += a[m][k] * b[k][n]
        store(C[m0:m0+T, n0:n0+T], c)     # 4 numbers to DRAM
`}</Code>
      <p>
        Count it. There are 2 × 2 C tiles, and each needs 2 steps along <Tex>{"k"}</Tex>, so 8 tile-steps. Each step loads 4 A numbers and 4 B numbers: 32 + 32 reads. Add 16 C writes: <strong>80 moves</strong>.
        Each A value is now fetched twice instead of four times, because once it is in the buffer it is used for two columns of C before it leaves.
      </p>
      <h3>Everything fits: a buffer that holds 48 numbers</h3>
      <p>
        If the buffer could hold all three matrices, each number would be read once and each result written once: 16 + 16 + 16 = <strong>48 moves</strong>, the minimum possible.
      </p>
      <Figure caption="Pick a plan. The 64 multiplies never change. Notice that traffic falls as the tile grows, and that the price is a bigger buffer.">
        <TinyCounter />
      </Figure>
      <DataTable
        head={["Plan", "Buffer size", "DRAM moves", "Multiplies per move"]}
        rows={[
          ["No tiling", "3 numbers", "144", "0.44"],
          ["2 × 2 tiles", "12 numbers", "80", "0.80"],
          ["Whole matrices", "48 numbers", "48", "1.33"],
        ]}
      />
      <Picture>
        <p>
          A tile is a <strong>chunk of the problem small enough to sit next to the multipliers</strong>. While it sits there, every number in it gets used many times.
          Bigger tiles mean more uses per trip, so fewer trips. The buffer size caps how big a tile can be. Almost every performance trick in this lesson is a version of
          &ldquo;pick the biggest tiles that still fit, and order the loops so the expensive operand moves least&rdquo;.
        </p>
      </Picture>

      <h2>The traffic formula</h2>
      <p>The count generalises. With the tile loops in the order shown (C tile resident, walk along k), each A tile is reloaded once per column of C tiles and each B tile once per row of C tiles:</p>
      <Tex block>{"\\text{elements moved} \\;=\\; \\underbrace{MK\\cdot\\tfrac{N}{T_n}}_{A} \\;+\\; \\underbrace{KN\\cdot\\tfrac{M}{T_m}}_{B} \\;+\\; \\underbrace{MN}_{C}"}</Tex>
      <p>
        Check it against our toy: <Tex>{"16\\cdot\\tfrac{4}{2} + 16\\cdot\\tfrac{4}{2} + 16 = 80"}</Tex>. For square problems and square tiles, the FLOPs are <Tex>{"2N^3"}</Tex> and the A and B traffic is
        about <Tex>{"2N^3/T"}</Tex> elements, so in BF16 (2 bytes per element):
      </p>
      <Tex block>{"\\text{arithmetic intensity} \\approx \\frac{2N^3}{2\\cdot 2N^3/T} = \\frac{T}{2}\\ \\text{FLOP per byte}"}</Tex>
      <p>
        That is a lovely result. The intensity of a tiled GEMM, which you met in <em>The roofline model</em>, does not depend on the matrix size at all. It depends only on the <strong>tile size</strong>.
        Notice that <Tex>{"T_k"}</Tex>, the tile length along the reduction, does not appear: it changes how big each load is, not how many times a number is loaded.
      </p>
      <ImageSlot
        id="tile-reuse-strip"
        title="Why a bigger output tile means fewer loads"
        brief={<>Draw C as a large grid with one Tm × Tn tile shaded. To its left, A with the matching Tm-tall horizontal strip shaded; above C, B with the matching Tn-wide vertical strip shaded.
          Arrows show the strips sliding along K in Tk steps. Label: &ldquo;the A strip is reused for Tn columns&rdquo;, &ldquo;the B strip is reused for Tm rows&rdquo;. Inset: the same with a tile twice as wide,
          showing half as many tiles across C, so each A strip is loaded half as often. The reader should notice that reuse grows with the C tile's width and height, not with Tk.</>}
      />

      <h2>Scale it up: one SM of an H100</h2>
      <p>
        Now the real thing. An H100 SXM does about 989 TFLOP/s of dense BF16 and reads HBM at 3.35 TB/s, so its ridge is about 295 FLOP per byte.
        On a GPU, one thread block computes one C tile. Its A and B tiles sit in the SM&rsquo;s <strong>shared memory</strong> (up to about 228 KiB per SM on H100) and the C tile sits in
        <strong> registers</strong> as FP32 accumulators (256 KiB of registers per SM). This is the tiled GEMM from <em>Optimizing GEMM</em>, seen through the traffic formula.
      </p>
      <p>
        A common choice is a 128 × 128 C tile with <Tex>{"T_k = 64"}</Tex>. The A and B tiles take <Tex>{"2 \\times 128 \\times 64 \\times 2"}</Tex> bytes = 32 KiB, the accumulators
        <Tex>{"128\\times128\\times4"}</Tex> bytes = 64 KiB. Plug a 4096-cubed GEMM into the formula: A and B are each reloaded 32 times, about 1.07 GB each, so about 2.2 GB of traffic for
        137 GFLOP. That is about <strong>64 FLOP per byte</strong>, a long way below the ridge of 295.
      </p>
      <Figure caption="Grow the output tile and watch the FLOP per byte rise as T/2. Then try to reach the ridge of 295: notice the tile you need overflows the SM's registers long before you get there.">
        <TileExplorer />
      </Figure>
      <p>
        So how do real GEMMs on H100 reach 70% or more of peak? Because there is a <em>second</em> level of tiling you have not counted yet. The 50 MB L2 cache sits between HBM and the SMs.
        If the thread blocks running at the same moment work on neighbouring C tiles, they share A and B tiles through L2, and the HBM traffic drops far below what one SM&rsquo;s tile suggests.
        Libraries order their blocks on purpose (Triton calls this &ldquo;grouped ordering&rdquo;, CUTLASS calls it &ldquo;swizzling&rdquo;) so that a group of blocks covers a square patch of C.
        That is tiling again, one level up.
      </p>
      <Callout kind="idea" title="The big idea">
        Every level of the memory hierarchy gets its own tile. The registers hold a tile of the shared-memory tile, shared memory holds a tile of what L2 holds, and L2 holds a tile of HBM.
        At each level, reuse is set by the tile size and the loop order, and capped by that level&rsquo;s capacity.
      </Callout>
      <ImageSlot
        id="multilevel-tiling-nest"
        title="Nested tiles across the memory hierarchy"
        brief={<>A set of nested rectangles, like Russian dolls, over a big C matrix: the whole C (in HBM, 4096 × 4096), a group of 8 × 8 block tiles sharing data through L2 (outlined),
          one 128 × 128 block tile in shared memory / registers (shaded), and inside it one 16 × 8 tensor-core fragment (tiny, highlighted). Next to each, its memory level and capacity:
          HBM 80 GB, L2 50 MB, shared memory 228 KiB per SM, registers 256 KiB per SM. The reader should notice that each level tiles the level above it.</>}
      />

      <h2>Splitting a loop, in three languages</h2>
      <p>
        Tiling is a mechanical program transformation. A loop <code>for m in range(M)</code> is <strong>split</strong> into an outer loop over tiles and an inner loop within a tile,
        and then the loops are <strong>reordered</strong> so all the tile loops sit outside all the intra-tile loops. The arithmetic is untouched. Different tools let you say this in different ways.
      </p>
      <h3>Triton: you write one tile, the grid supplies the outer loops</h3>
      <p>
        In Triton (introduced in <em>Software stacks and lock-in</em> and covered in depth in the <em>ML compilers</em> lesson), you write the body for one C tile. The outer <code>m0, n0</code> loops become the launch grid, one program per tile;
        the <code>k0</code> loop is written explicitly; the inner loops are hidden inside <code>tl.dot</code>, which the compiler lowers to tensor-core instructions.
      </p>
      <Code title="Triton: the body of one 128×128 tile (simplified)">{`
@triton.jit
def matmul(A, B, C, M, N, K, BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr):
    pid_m, pid_n = tl.program_id(0), tl.program_id(1)    # = the m0, n0 tile loops
    rm = pid_m * BM + tl.arange(0, BM)
    rn = pid_n * BN + tl.arange(0, BN)
    rk = tl.arange(0, BK)
    acc = tl.zeros((BM, BN), dtype=tl.float32)          # C tile in registers
    for k0 in range(0, K, BK):                          # the k0 tile loop
        a = tl.load(A + rm[:, None] * K + (k0 + rk)[None, :])
        b = tl.load(B + (k0 + rk)[:, None] * N + rn[None, :])
        acc += tl.dot(a, b)                             # the m, n, k intra-tile loops
    tl.store(C + rm[:, None] * N + rn[None, :], acc)

# launch: one program per C tile
grid = (M // 128, N // 128)
matmul[grid](A, B, C, M, N, K, BM=128, BN=128, BK=64)
`}</Code>
      <h3>TVM: write the math once, then a schedule</h3>
      <p>
        TVM separates the two ideas of this chapter cleanly: a <strong>compute</strong> definition says <em>what</em>, and a <strong>schedule</strong> says <em>in which order and pieces</em>.
        You can change the schedule as much as you like without touching the math, which is exactly what an auto-tuner needs.
      </p>
      <Code title="TVM tensor expression: the same tiling as a schedule (classic te API)">{`
k = te.reduce_axis((0, K), name="k")
C = te.compute((M, N), lambda m, n: te.sum(A[m, k] * B[k, n], axis=k))

s = te.create_schedule(C.op)
m, n = s[C].op.axis
mo, mi = s[C].split(m, factor=128)      # m -> m0, m
no, ni = s[C].split(n, factor=128)      # n -> n0, n
ko, ki = s[C].split(k, factor=64)       # k -> k0, k
s[C].reorder(mo, no, ko, mi, ni, ki)    # tile loops outside, intra-tile inside
s[C].bind(mo, te.thread_axis("blockIdx.y"))   # spatial: spread over SMs
s[C].bind(no, te.thread_axis("blockIdx.x"))
`}</Code>
      <p>
        Newer TVM versions express the same schedule on its TensorIR with <code>sch.split</code>, <code>sch.reorder</code> and <code>sch.bind</code>; Halide, where this compute/schedule split
        was popularised, uses the same verbs. The vocabulary is the point: <strong>split, reorder, bind, and cache into a buffer</strong>.
      </p>

      <h2>Spatial and temporal loops</h2>
      <p>
        So far every loop ran one step after another in time. These are <strong>temporal</strong> loops. But a chip has many multipliers, so some loops can instead be spread out in space:
        every iteration runs at the same moment on a different processing element (PE). These are <strong>spatial</strong> loops. In the TVM code, <code>bind</code> turned the tile loops into spatial ones, spread across the GPU&rsquo;s SMs.
      </p>
      <p>
        On a 4 × 4 systolic array (recall <em>How a systolic array computes</em>), a mapping might make the inner <code>m</code> and <code>n</code> loops spatial, one PE per output, and keep
        <code>k</code> temporal, with values flowing in over 4 cycles. Written as a loop nest, a spatial loop is often marked <code>parallel_for</code>:
      </p>
      <Code title="a mapping for a 4×4 PE array: two spatial loops, one temporal">{`
for m0 in range(0, M, 4):              # temporal, DRAM -> buffer
  for n0 in range(0, N, 4):            # temporal
    for k in range(K):                 # temporal: one step per cycle
      parallel_for m in range(4):      # spatial: PE row
        parallel_for n in range(4):    # spatial: PE column
          C[m0+m][n0+n] += A[m0+m][k] * B[k][n0+n]
`}</Code>
      <p>
        Spatial loops have their own reuse: when 4 PEs in a row all need the same <code>A[m][k]</code>, the value can be read from the buffer once and broadcast, or passed from neighbour to neighbour.
        The choice of which loops go spatial decides which operand is shared across the array, and what fraction of PEs have work. A 4 × 4 array running a problem with <Tex>{"N = 2"}</Tex> leaves half the PEs idle,
        a waste called low <strong>utilisation</strong>.
      </p>
      <ImageSlot
        id="spatial-vs-temporal"
        title="The same loop, unrolled in time or spread in space"
        brief={<>Top half, &ldquo;temporal&rdquo;: one PE box and a timeline with four ticks t=0..3, each tick labelled with the iteration it runs (n=0, n=1, n=2, n=3).
          Bottom half, &ldquo;spatial&rdquo;: four PE boxes side by side all at t=0, each labelled n=0..3, with one A value broadcast to all four by a forked arrow.
          The reader should notice that both do the same four iterations; one uses time, the other uses hardware, and the spatial version shares the A value.</>}
      />

      <h2>Convolutions and attention are loop nests too</h2>
      <p>
        A matrix multiply has three loops. A 2-D convolution has seven: batch, output channels, input channels, output rows, output columns, filter rows and filter columns.
        That is why accelerator papers talk about a &ldquo;7-D&rdquo; loop nest and why mapping convolutions is harder than mapping GEMMs: more loops to order and more ways to split each one.
      </p>
      <Code title="a convolution layer as a loop nest">{`
for n in range(N):              # batch
  for k in range(K):            # output channels (filters)
    for c in range(C):          # input channels
      for p in range(P):        # output rows
        for q in range(Q):      # output columns
          for r in range(R):    # filter rows
            for s in range(S):  # filter columns
              Out[n][k][p][q] += In[n][c][p+r][q+s] * W[k][c][r][s]
`}</Code>
      <p>
        Transformers are mostly GEMMs (the projections and MLP), so the three-loop picture covers most of their FLOPs. Attention adds a chain of two GEMMs with a softmax between them,
        and <em>FlashAttention</em> is precisely a mapping decision: tile the query and key loops so the score matrix lives in SRAM and is never written to HBM.
        The math of attention did not change. The loop nest did.
      </p>

      <h2>How many mappings are there?</h2>
      <p>
        Count the choices for our 4096-cubed GEMM on a chip with three memory levels (DRAM, buffer, registers). Each of the three loop bounds, 4096 = <Tex>{"2^{12}"}</Tex>, must be split into
        three factors, one per level, whose product is 4096. Splitting twelve factors of 2 into three groups can be done in <Tex>{"\\binom{14}{2} = 91"}</Tex> ways per loop, so <Tex>{"91^3 \\approx 754{,}000"}</Tex> tilings.
        At each of the three levels the loops can also be ordered in <Tex>{"3! = 6"}</Tex> ways: <Tex>{"6^3 = 216"}</Tex>. Together that is about <strong>160 million</strong> mappings, before even deciding which loops are spatial.
        For a convolution, with seven loops of awkward sizes, the count easily passes billions.
      </p>
      <DataTable
        head={["Decision", "What it controls", "What goes wrong if chosen badly"]}
        rows={[
          ["Tile sizes per level", "How much of each tensor is held at each memory level", "Too small: reloads everything. Too big: does not fit, illegal"],
          ["Loop order per level", "Which tensor stays put (the dataflow)", "The most expensive tensor gets reloaded most"],
          ["Spatial vs temporal", "Which loops spread over PEs", "Idle PEs, low utilisation"],
          ["Placement / bypass", "Which levels each tensor passes through", "Wasted buffer space, extra energy per access"],
        ]}
      />
      <p>
        Most of those 160 million are illegal (their tiles do not fit) or obviously bad. But many thousands are legal and differ by large factors. Nobody can build or run them all, which raises the
        question of the next chapter: how do you predict, quickly and without hardware, how fast and how energy-hungry a mapping will be?
      </p>
      <Analogy title="Packing for a long trip with a small suitcase">
        <p>
          Imagine a month-long trip with a carry-on suitcase (the buffer) and a storage unit at home (DRAM) you can visit, but each visit costs a day.
          What you pack for each week (the tile) and in which order you plan the weeks (the loop order) decide how many trips home you need.
          Pack the things you use every day, and plan weeks that use the same clothes back to back. The trip, like the math, is the same; the number of trips home is the cost.
          The analogy breaks in one place: a real chip has several suitcases nested inside each other, one per memory level.
        </p>
      </Analogy>

      <Quiz
        q={<>You double the output tile of a large square GEMM from 128 × 128 to 256 × 256 and keep <Tex>{"T_k"}</Tex> the same. Roughly what happens to the HBM traffic for A and B?</>}
        choices={["It doubles, because each load is bigger", "It halves, because each A and B value is reused twice as many times before it is reloaded", "It stays the same, because the FLOPs are the same", "It drops by four, because the tile area quadrupled"]}
        answer={1}
        explain={<>Each A strip is reloaded once per column of C tiles, and there are now half as many columns of tiles (and likewise for B). Traffic falls by 2, and intensity rises from about 64 to 128 FLOP/byte. The tile area quadruples, but the traffic only depends on its width and height separately, as <Tex>{"1/T_m + 1/T_n"}</Tex>.</>}
      />
      <Quiz
        q={<>In the loop order <code>k, n, m</code> (k outermost, m innermost), which operand can stay in a register during the innermost loop?</>}
        choices={["A[m][k]", "B[k][n]", "C[m][n]", "None of them"]}
        answer={1}
        explain={<>The innermost loop varies only <code>m</code>. <code>B[k][n]</code> has no <code>m</code> in its indices, so it is the same value for the whole inner loop: a weight-stationary order. A and C change with every step.</>}
      />

      <Recap items={[
        <>A loop nest is a program for the chip: reordering loops never changes the result, but it changes which data stays close to the multipliers.</>,
        <>The operand whose indices are missing from the innermost loop stays put; that is where the stationary-dataflow names come from.</>,
        <>Tiling splits each loop into a tile loop and an intra-tile loop; a tiled GEMM moves about <Tex>{"MK\\,N/T_n + KN\\,M/T_m + MN"}</Tex> elements, so intensity grows as <Tex>{"T/2"}</Tex> in BF16.</>,
        <>Every memory level gets its own tile; on an H100, registers and shared memory hold the block tile and L2 gives a second level of reuse.</>,
        <>Loops can be temporal (in sequence) or spatial (across PEs); a mapping is the full choice of tiles, order, spatial loops and placement, and there are millions of them.</>,
      ]} />
      <p>Next: <em>Timeloop and Accelergy cost models</em>, which predict the latency and energy of a mapping by counting, without running it.</p>
    </>
  );
}
