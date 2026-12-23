"use client";
import { useState } from "react";
import {
  Callout, Figure, Code, DataTable, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, ImageSlot,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget: the same layer, y = relu(x @ W + b), shown at four levels.
 * x: [8, 512], W: [512, 256], b: [256], FP32. Listings are lightly abridged.
 * ------------------------------------------------------------------------- */
type Level = { label: string; title: string; code: string; knows: string; decides: string; hides: string };
const LEVELS: Level[] = [
  {
    label: "Python",
    title: "What you write (PyTorch or JAX)",
    code: `def layer(x, W, b):
    return relu(x @ W + b)

y = layer(x, W, b)      # x: [8, 512]  W: [512, 256]  b: [256]`,
    knows: "Nothing yet. Python runs line by line and calls one library kernel per operator.",
    decides: "Nothing. Every operator is dispatched on its own, in order.",
    hides: "Everything: there is no whole-program view to optimize.",
  },
  {
    label: "Graph IR",
    title: "Graph IR (StableHLO, as printed by jax.jit(layer).lower(...).as_text())",
    code: `func.func @main(%x: tensor<8x512xf32>, %W: tensor<512x256xf32>,
                %b: tensor<256xf32>) -> tensor<8x256xf32> {
  %0 = stablehlo.dot_general %x, %W, contracting_dims = [1] x [0]
         : (tensor<8x512xf32>, tensor<512x256xf32>) -> tensor<8x256xf32>
  %1 = stablehlo.broadcast_in_dim %b, dims = [1]
         : (tensor<256xf32>) -> tensor<8x256xf32>
  %2 = stablehlo.add %0, %1 : tensor<8x256xf32>
  %3 = stablehlo.maximum %2, %zeros : tensor<8x256xf32>
  return %3 : tensor<8x256xf32>
}`,
    knows: "Every operator, every shape and dtype, and who feeds whom. It knows %0 is a matrix multiply, not just some loops.",
    decides: "Which operators to fuse, which constants to precompute, memory layouts, and how to split work across chips.",
    hides: "Loops, memory addresses, threads. A matmul is one line; how it runs is not decided yet.",
  },
  {
    label: "Loop IR",
    title: "Loop IR (pseudo-code in the style of TVM TensorIR / MLIR scf; tiled 32 × 32, relu fused)",
    code: `for i0 in parallel(0, 8, step=8):           # tile rows
  for j0 in parallel(0, 256, step=32):      # tile columns -> one thread block each
    acc = alloc_local[8, 32]                # lives in registers
    for i, j in tile: acc[i, j] = b[j0 + j]
    for k in range(0, 512):                 # reduction loop
      for i, j in tile:
        acc[i, j] += x[i0 + i, k] * W[k, j0 + j]
    for i, j in tile:
      y[i0 + i, j0 + j] = max(acc[i, j], 0) # bias and relu fused in`,
    knows: "Index variables, loop bounds, buffers and which memory each buffer lives in.",
    decides: "Tile sizes, loop order, which loops run in parallel, what is staged in fast memory, vector width.",
    hides: "Registers and exact instructions. It no longer says \"matmul\" in so many words.",
  },
  {
    label: "Hardware IR",
    title: "Hardware IR (NVIDIA PTX, a few lines from the inner loop)",
    code: `ld.global.nc.f32   %f1, [%rd4];            // x[i, k]
ld.global.nc.f32   %f2, [%rd7];            // W[k, j]
fma.rn.f32         %f3, %f1, %f2, %f3;     // acc += x * W
add.s64            %rd7, %rd7, 1024;       // next row of W
...
max.f32            %f9, %f3, 0f00000000;   // relu
st.global.f32      [%rd12], %f9;           // y[i, j]`,
    knows: "Instructions, virtual registers, address arithmetic. With tensor cores, the multiply would be an mma.sync instruction instead of fma.",
    decides: "Instruction choice, register allocation, instruction order (the vendor's assembler, ptxas, finishes this into SASS).",
    hides: "Nothing more to hide: this is one step above the bits the chip executes.",
  },
];

function LevelViewer() {
  const [i, setI] = useState(1);
  const L = LEVELS[i];
  return (
    <div>
      <Choice value={i} onChange={setI} options={LEVELS.map((l, k) => ({ value: k, label: l.label }))} />
      <div className="mt-3"><Code title={L.title}>{L.code}</Code></div>
      <DataTable
        head={["At this level", ""]}
        rows={[
          ["It knows", L.knows],
          ["It decides", L.decides],
          ["It hides", L.hides],
        ]}
      />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You write one line, <code>y = torch.relu(x @ W + b)</code>. A few milliseconds later an H100 is executing instructions with names like
        <code> ld.global</code>, <code>mma.sync</code> and <code>st.global</code>, spread over thousands of threads. Something translated the first into the second,
        and made choices along the way: which operations to merge, how to cut the matrices into tiles, which tiles go to which thread, which numbers stay in registers.
        That something is an <strong>ML compiler</strong>.
      </p>
      <p>
        This chapter is about how such a compiler is organised inside. The short version: it does not translate in one jump. It walks the program down a ladder of
        <strong> intermediate representations</strong>, each one a precise language that shows some details and hides others. By the end you will be able to read a few
        lines of each level, say what each level is good for, and explain why putting an optimization on the wrong rung makes it nearly impossible.
      </p>

      <h2>The gap between one line and a kernel</h2>
      <p>
        Recall from <em>Models as computational graphs</em> that a model is a graph of operators on tensors, and that running each operator as its own kernel wastes trips to memory.
        Recall from <em>Loop nests and tiling</em> that one matrix multiply can be written as many different loop nests, and that the best one depends on the chip&rsquo;s memories.
        And recall from <em>cuBLAS, cuDNN and CUTLASS</em> that at the bottom, a GPU runs instructions on registers.
      </p>
      <p>
        Those are three different kinds of decisions. &ldquo;Merge the add into the matmul&rdquo; is a decision about the <em>graph</em>. &ldquo;Use 128 × 128 tiles and keep them in shared memory&rdquo;
        is a decision about <em>loops and memory</em>. &ldquo;Use the tensor-core instruction and keep the accumulator in registers 12 to 75&rdquo; is a decision about the <em>machine</em>.
        A compiler that tried to make all three at once, on one representation, would drown in detail. So it makes them one level at a time.
      </p>

      <Analogy title="Building a house">
        <p>
          An architect draws a floor plan: rooms, doors, which room connects to which. An engineer turns it into structural drawings: where each beam goes, how thick, what it rests on.
          A site manager turns those into work orders: which crew pours which slab on which day, with which tools. Each drawing serves one expert, and each expert can only do their job
          on their drawing. You cannot decide to merge two rooms by editing a work order, and you cannot schedule the concrete truck on a floor plan.
        </p>
        <p>
          An ML compiler has the same three drawings: the <strong>graph</strong> (rooms and doors), the <strong>loop nest</strong> (beams and slabs) and the <strong>instructions</strong> (work orders).
          Where the analogy breaks: a building site can send a question back to the architect, but a compiler mostly goes one way, down.
        </p>
      </Analogy>

      <ImageSlot
        id="ir-ladder"
        title="The IR ladder: one layer at three levels"
        brief={<>A vertical ladder with three wide rungs, top to bottom: &ldquo;Graph IR&rdquo; (blue), &ldquo;Loop IR&rdquo; (ochre), &ldquo;Hardware IR&rdquo; (clay). Above the top rung, the Python line
          <code> y = relu(x @ W + b)</code>; below the bottom rung, a small GPU chip icon. On each rung draw the same layer as that level sees it: top, three boxes matmul → add → relu joined by arrows
          with shapes [8,512]·[512,256] written on the edges; middle, a nested loop sketch with a 32 × 32 tile highlighted on an output grid; bottom, four instruction lines (ld, fma, max, st).
          A downward arrow on the left labelled &ldquo;lowering: less abstract, more control&rdquo;. On the right of each rung, one short line of what is decided there: &ldquo;fuse, fold, layout&rdquo;,
          &ldquo;tile, order, parallelize&rdquo;, &ldquo;pick instructions, assign registers&rdquo;. The reader should notice the same computation getting more detailed at each step down.</>}
      />

      <h2>What an IR actually is</h2>
      <p>
        An <strong>intermediate representation</strong> (IR) is a program written in a language made for compilers rather than for people. It has three ingredients:
      </p>
      <ul>
        <li><strong>Operations</strong>, such as <code>add</code>, <code>dot_general</code> or <code>fma</code>.</li>
        <li><strong>Values</strong>, the results of operations, with names like <code>%0</code> and <code>%1</code>.</li>
        <li><strong>Types</strong> on every value, such as <code>tensor&lt;8x256xf32&gt;</code>: an 8 × 256 tensor of 32-bit floats. The type carries the shape.</li>
      </ul>
      <p>
        Most ML IRs follow one more rule: every value is assigned exactly once. This is called <Term tip="Static single assignment: each named value is defined by exactly one operation and never overwritten, so every use points to one definition.">SSA form</Term>.
        It sounds like a small detail, but it means the IR <em>is</em> a graph: each value is a node, each use is an edge, and the compiler can answer &ldquo;who produces this?&rdquo; and
        &ldquo;who uses this?&rdquo; instantly. Here is our layer in a minimal SSA form:
      </p>
      <Code title="the layer as SSA (each % name is defined once)">{`%0 = matmul(%x, %W)      : [8,512] x [512,256] -> [8,256]
%1 = add(%0, %b)         : [8,256] + [256]     -> [8,256]   (b broadcast over rows)
%2 = relu(%1)            : [8,256]             -> [8,256]`}</Code>
      <p>
        A compiler works by running <strong>passes</strong>. A pass reads the IR, finds a pattern, and rewrites it into something equivalent but better. &ldquo;Replace <code>transpose(transpose(%a))</code> by
        <code> %a</code>&rdquo; is a pass. &ldquo;Merge <code>add</code> and <code>relu</code> into the matmul&rdquo; is a pass. A pass that rewrites a program from a higher-level IR into a lower-level one is called
        <strong> lowering</strong>. A compiler is a long list of passes: some rewrite within one level, some lower to the next.
      </p>

      <ImageSlot
        id="ssa-graph"
        title="SSA text and the graph it describes are the same thing"
        brief={<>Left half: the three SSA lines above in monospace. Right half: the same program as a graph, with input ovals %x, %W, %b (blue) at the top, operation boxes matmul, add, relu (clay)
          below, and arrows for each use. Draw a thin dotted line from each SSA name (%0, %1, %2) on the left to its box on the right. Annotate one arrow &ldquo;a use&rdquo; and one box &ldquo;a definition&rdquo;.
          The reader should notice that &ldquo;assigned exactly once&rdquo; is what lets text and graph match one to one.</>}
      />

      <Figure caption="Pick a level. The same layer, relu(x·W + b), is shown at each one, with what that level knows, what it decides, and what it hides. Listings are real formats, lightly abridged.">
        <LevelViewer />
      </Figure>

      <h2>Level 1: the graph</h2>
      <p>
        The top level is the <strong>graph IR</strong>. Every node is an operator on whole tensors, and every edge carries a tensor with a known shape and type. Different frameworks have their own:
        PyTorch captures an <strong>FX graph</strong>, JAX produces a <strong>jaxpr</strong> and then <strong>StableHLO</strong>, ONNX files store an <strong>ONNX graph</strong>. They differ in spelling, not in spirit.
        Here is what JAX prints for our layer (lightly abridged):
      </p>
      <Code title="jax.make_jaxpr(layer)(x, W, b)">{`{ lambda ; a:f32[8,512] b:f32[512,256] c:f32[256]. let
    d:f32[8,256] = dot_general[dimension_numbers=(([1], [0]), ([], []))] a b
    e:f32[1,256] = broadcast_in_dim[shape=(1, 256) broadcast_dimensions=(1,)] c
    f:f32[8,256] = add d e
    g:f32[8,256] = max f 0.0
  in (g,) }`}</Code>
      <p>
        The graph level knows <em>what</em> each operator means. That makes it the right place for rewrites that depend on meaning:
      </p>
      <ul>
        <li><strong>Constant folding.</strong> If an operator&rsquo;s inputs are all known at compile time, compute it now and store the result. In inference the weights are constants, so a lot can be folded.</li>
        <li><strong>Algebraic simplification.</strong> <code>x * 1 → x</code>, <code>transpose(transpose(x)) → x</code>, <code>reshape</code> followed by its inverse → nothing.</li>
        <li><strong>Common-subexpression and dead-code elimination.</strong> Compute a repeated expression once; delete results nobody uses.</li>
        <li><strong>Layout assignment.</strong> Choose whether a tensor is stored row-major, column-major, or in a blocked layout the hardware prefers, and insert the transposes once rather than everywhere.</li>
        <li><strong>Fusion decisions.</strong> Group operators that should become one kernel (the subject of <em>Operator fusion, memory planning and autotuning</em>).</li>
        <li><strong>Sharding.</strong> Split tensors and operators across several chips, inserting the collectives you met in <em>Collectives and NCCL</em>.</li>
      </ul>

      <h3>A worked graph rewrite: folding a normalization into the weights</h3>
      <p>
        A classic example from vision models: a convolution or linear layer followed by batch normalization. At inference time batch norm uses fixed statistics: a mean <Tex>{"\\mu"}</Tex>,
        a standard deviation <Tex>{"\\sigma"}</Tex>, a scale <Tex>{"\\gamma"}</Tex> and a shift <Tex>{"\\beta"}</Tex>, all constants. So
      </p>
      <Tex block>{"y = \\gamma \\cdot \\frac{(Wx + b) - \\mu}{\\sigma} + \\beta = \\underbrace{\\tfrac{\\gamma}{\\sigma} W}_{W'}\\, x \\; + \\; \\underbrace{\\tfrac{\\gamma}{\\sigma}(b - \\mu) + \\beta}_{b'}"}</Tex>
      <p>
        Try it with one output channel: <Tex>{"W = [2,\\ 4]"}</Tex>, <Tex>{"b = 1"}</Tex>, <Tex>{"\\mu = 3"}</Tex>, <Tex>{"\\sigma = 2"}</Tex>, <Tex>{"\\gamma = 0.5"}</Tex>, <Tex>{"\\beta = 1"}</Tex>.
        Then <Tex>{"\\gamma/\\sigma = 0.25"}</Tex>, so <Tex>{"W' = [0.5,\\ 1]"}</Tex> and <Tex>{"b' = 0.25 \\cdot (1 - 3) + 1 = 0.5"}</Tex>.
        For the input <Tex>{"x = [1,\\ 1]"}</Tex>: the original gives <Tex>{"Wx + b = 7"}</Tex>, then <Tex>{"0.5 \\cdot (7-3)/2 + 1 = 2"}</Tex>; the folded layer gives <Tex>{"0.5 + 1 + 0.5 = 2"}</Tex>. Same answer, one operator fewer, and the
        batch-norm kernel (a full read and write of the activations) is gone for free. The compiler could only see this because, at the graph level, it knew one node was a linear layer and the next was a
        normalization with constant parameters.
      </p>

      <ImageSlot
        id="bn-folding"
        title="Folding batch norm into the weights"
        brief={<>Two rows. Top row, &ldquo;before&rdquo;: input x (blue) → box &ldquo;linear W, b&rdquo; → box &ldquo;batch norm μ σ γ β&rdquo; → output y, with an HBM round trip (ochre arrows down and up) drawn between the two boxes.
          Bottom row, &ldquo;after&rdquo;: x → one box &ldquo;linear W&prime; = (γ/σ)W, b&prime;&rdquo; → y, no round trip. Beside the bottom row, the worked numbers: W = [2, 4] → W&prime; = [0.5, 1], b = 1 → b&prime; = 0.5,
          and &ldquo;x = [1, 1] → y = 2 in both&rdquo;. The reader should notice the whole second operator vanishes because its parameters are constants known at compile time.</>}
      />

      <p>
        What the graph level cannot do is talk about <em>how</em> a matmul runs. To it, <code>dot_general</code> is one indivisible node. Tile sizes, thread blocks and shared memory do not exist yet.
      </p>

      <h2>Level 2: loops and buffers</h2>
      <p>
        Lowering a graph node gives a <strong>loop IR</strong> (also called tensor IR or scheduling IR): explicit loop nests over index variables, reading and writing named buffers. Examples are
        TVM&rsquo;s <strong>TensorIR</strong>, MLIR&rsquo;s <strong>linalg</strong>, <strong>scf</strong> and <strong>affine</strong> dialects, and TorchInductor&rsquo;s loop-level IR. Our matmul, straight after lowering, is the
        textbook triple loop:
      </p>
      <Code title="the matmul, just lowered (no decisions made yet)">{`for i in range(8):
  for j in range(256):
    y[i, j] = b[j]
    for k in range(512):
      y[i, j] += x[i, k] * W[k, j]
    y[i, j] = max(y[i, j], 0)`}</Code>
      <p>
        Now the compiler can see the things that the graph hid, and the decisions from <em>Loop nests and tiling</em> become available as passes:
      </p>
      <ul>
        <li><strong>Tiling</strong>: split <code>j</code> into blocks of 32 so that one 8 × 32 output tile and the matching 512 × 32 slice of W can be worked on together.
          That slice is <Tex>{"512 \\times 32 \\times 4 = 64"}</Tex> KiB in FP32, and the accumulator tile is only <Tex>{"8 \\times 32 \\times 4 = 1"}</Tex> KiB, small enough for registers.</li>
        <li><strong>Reordering</strong>: put the <code>k</code> loop inside or outside the tile loops, which changes which operand is reused.</li>
        <li><strong>Parallel mapping</strong>: map the 256 / 32 = 8 column tiles to 8 thread blocks, and the elements inside a tile to threads.</li>
        <li><strong>Memory promotion</strong>: copy the current slice of W into shared memory once and let every thread read it from there.</li>
        <li><strong>Vectorization and unrolling</strong>: process 4 or 8 neighbouring <code>j</code> values per instruction, and unroll the <code>k</code> loop to cut loop overhead.</li>
        <li><strong>Loop fusion</strong>: the bias add and the relu become statements inside the same loop nest, so their data never leaves registers. This is how a fusion decided at the graph level is actually carried out.</li>
      </ul>

      <ImageSlot
        id="loop-tiling"
        title="From the triple loop to tiles on the output"
        brief={<>Left: the 8 × 256 output matrix y drawn as a long flat grid (ochre outline), cut into 8 column tiles of 8 × 32, one tile highlighted in clay and labelled &ldquo;one thread block&rdquo;.
          Above it, the 512 × 256 matrix W with the matching 512 × 32 vertical slice highlighted (blue, labelled &ldquo;64 KiB, staged in shared memory&rdquo;); to its left, x as an 8 × 512 strip (blue, fully used by every tile).
          Inside the highlighted output tile write &ldquo;accumulator: 1 KiB, registers&rdquo;. Right: the tiled loop nest from the level viewer with the two tile loops coloured to match.
          The reader should notice that a tile pairs one output block with exactly the inputs it needs.</>}
      />

      <p>
        The loop level knows loops and memories, but it has started to forget meaning. After tiling and unrolling, the fact that this was &ldquo;a matrix multiply&rdquo; is buried in index arithmetic.
        That matters, as you will see below.
      </p>

      <h2>Level 3: the machine</h2>
      <p>
        The last lowering turns loops into <strong>instructions</strong> for a specific chip. On CPUs this usually means <strong>LLVM IR</strong>, which LLVM then turns into x86 or Arm machine code.
        On NVIDIA GPUs it means <strong>PTX</strong>, a virtual instruction set, which NVIDIA&rsquo;s assembler <code>ptxas</code> turns into the real machine code, <strong>SASS</strong>. Three jobs happen here:
      </p>
      <ul>
        <li><strong>Instruction selection</strong>: a 16 × 8 × 16 block of a BF16 matrix multiply becomes one tensor-core <code>mma</code> instruction issued by a warp, instead of 2,048 scalar <code>fma</code>s (recall <em>Tensor cores and mixed precision</em>).</li>
        <li><strong>Register allocation</strong>: map an unlimited number of virtual values onto the hardware&rsquo;s registers (at most 255 per thread on recent NVIDIA GPUs). Too many live values and some spill to slow local memory.</li>
        <li><strong>Instruction scheduling</strong>: order instructions so that a load is issued long before its result is needed, hiding memory latency.</li>
      </ul>
      <p>
        ML compilers rarely do these themselves. Their job usually ends at LLVM IR or PTX, and the vendor&rsquo;s backend, tuned over decades, does the rest. The value an ML compiler adds lives mostly on the top two rungs.
      </p>

      <Callout kind="idea" title="Each optimization has a home">
        Every optimization is easy at exactly one level and hard everywhere else. Fusing two operators is a one-line edit on a graph and a painful surgery on assembly. Tiling is natural on loops and meaningless on a graph,
        which has no loops. Register allocation needs the real registers. A compiler is mostly the discipline of putting each optimization where it is cheap to express.
      </Callout>

      <h2>Why lowering too early hurts</h2>
      <p>
        Lowering is a one-way door. Each step adds detail and removes structure, and getting the structure back (called <em>raising</em>) is hard. Consider two programs at the loop level:
        one is a matmul written as three loops; the other is the same three loops after tiling, unrolling and vectorizing. Both are correct. But only the first one makes it easy for a pass to say
        &ldquo;this is a matmul, so call the tensor-core template&rdquo;. In the second, that knowledge is smeared across hundreds of index expressions.
      </p>
      <p>
        So good compilers <strong>keep high-level operations as long as possible</strong>. MLIR&rsquo;s <code>linalg.matmul</code> is a loop-level operation that still remembers it is a matmul.
        TVM&rsquo;s TensorIR wraps each computation in a named <em>block</em> so that a schedule can find it after loops have been rearranged. Triton keeps a whole tile as one value (<code>tl.dot(a, b)</code> on
        two tiles) until late, so it can pick tensor-core instructions. The table below summarises where each optimization lives.
      </p>
      <DataTable
        head={["Optimization", "Graph IR", "Loop IR", "Hardware IR"]}
        rows={[
          ["Fold constants, simplify algebra", "easy", "possible, clumsy", "almost impossible"],
          ["Decide which ops to fuse", "easy", "hard (must match loops)", "impossible"],
          ["Split across chips (sharding)", "easy", "hard", "impossible"],
          ["Tile, reorder, parallelize", "impossible (no loops)", "easy", "too late"],
          ["Stage data in shared memory", "impossible", "easy", "too late"],
          ["Pick tensor-core instructions", "too early", "easy if the op is still named", "easy"],
          ["Allocate registers", "impossible", "too early", "easy"],
        ]}
      />

      <ImageSlot
        id="lowering-funnel"
        title="Lowering is a one-way door"
        brief={<>A funnel drawn top to bottom. At the wide top: a single box &ldquo;matmul&rdquo; (blue). In the middle: a neat triple loop i, j, k. At the narrow bottom: a dense block of about twenty unrolled instruction lines.
          A green downward arrow labelled &ldquo;lowering: easy&rdquo; on the left; a red upward arrow with a question mark labelled &ldquo;raising: hard&rdquo; on the right. Next to the middle stage, a small tag
          &ldquo;linalg.matmul / TensorIR block: still remembers its name&rdquo;. The reader should notice that structure is easy to lose and hard to recover.</>}
      />

      <Quiz
        q="A compiler has already lowered a model to fully unrolled, vectorized loops. Now someone wants it to replace the attention computation with a FlashAttention kernel. Why is this hard at this point?"
        choices={[
          "Loops cannot express attention",
          "The fact that a group of loops is \"attention\" (matmul, softmax, matmul) is no longer visible; recognising it means reverse-engineering index arithmetic",
          "FlashAttention only works on TPUs",
          "Vectorized code cannot call other kernels",
        ]}
        answer={1}
        explain={<>Pattern-matching &ldquo;this is attention&rdquo; is a graph-level job: three named nodes in a row. After lowering, the same computation is hundreds of loops and index expressions, and recovering its meaning (raising)
          is hard and fragile. That is why compilers replace attention with a fused kernel at the graph level, before lowering.</>}
      />

      <h2>Shapes: known, unknown and symbolic</h2>
      <p>
        Notice that every type above had concrete numbers in it: <code>tensor&lt;8x512xf32&gt;</code>. With concrete shapes, every loop bound is a constant, every tile size divides cleanly (or the compiler knows exactly
        how much is left over), and memory can be planned to the byte. That is a <strong>static shape</strong>.
      </p>
      <p>
        Inference rarely has static shapes. The batch grows and shrinks with traffic; the prompt might be 12 tokens or 12,000. IRs handle this with <strong>dynamic</strong> dimensions, written
        <code> tensor&lt;?x4096xf16&gt;</code> in MLIR, or <strong>symbolic</strong> ones, where the compiler tracks a name like <code>s0</code> and facts about it (&ldquo;s0 ≥ 1&rdquo;, &ldquo;s0 is a multiple of 16&rdquo;).
        The cost is that some decisions now have to be made at run time, or covered by a small set of pre-compiled variants. You will see how XLA and torch.compile each deal with this in the next two chapters.
      </p>

      <h2>Real compiler stacks</h2>
      <p>
        Real compilers have more than three rungs, but they all follow the same descent. Some read like a list of IR names, which is now a list you can decode:
      </p>
      <DataTable
        head={["Stack", "Graph level", "Loop / tile level", "Hardware level"]}
        rows={[
          ["PyTorch torch.compile", "FX graph (from TorchDynamo)", "Inductor loop IR → Triton (tile IR, built on MLIR)", "LLVM IR → PTX → SASS"],
          ["JAX / XLA", "jaxpr → StableHLO → HLO", "fused HLO computations, MLIR-based emitters", "LLVM IR → PTX, or TPU code"],
          ["Apache TVM", "Relax (formerly Relay)", "TensorIR", "LLVM IR, CUDA C, Metal, Vulkan…"],
          ["MLIR-based (IREE and others)", "StableHLO / torch dialects", "linalg → scf / vector", "LLVM, SPIR-V, vendor NPU code"],
        ]}
      />

      <ImageSlot
        id="real-stacks"
        title="Four real stacks on the same ladder"
        brief={<>Four vertical columns side by side, titled PyTorch, JAX/XLA, TVM, IREE. Each column is a stack of small labelled boxes using the names from the table above, top to bottom.
          Draw three faint horizontal bands behind all columns, labelled on the far left &ldquo;graph&rdquo; (blue band), &ldquo;loops / tiles&rdquo; (ochre band) and &ldquo;hardware&rdquo; (clay band), so each box sits in its band.
          The reader should notice that very different projects line up on the same three levels.</>}
      />

      <Picture>
        <p>
          Picture a staircase with three landings. On the top landing the program is a graph of named operators: rearrange rooms here (fold, simplify, fuse, shard). On the middle landing it is loop nests over buffers:
          place the beams here (tile, reorder, parallelize, stage in fast memory). On the bottom landing it is instructions: write the work orders here (pick instructions, assign registers).
          You can always walk down, but walking back up is hard, so every decision should be made on the highest landing where it can be made.
        </p>
      </Picture>

      <Quiz
        q="Which of these optimizations should a compiler do at the graph level rather than the loop level?"
        choices={[
          "Choosing a 128 × 64 tile for a matmul",
          "Keeping a GEMM accumulator in registers",
          "Removing a transpose that is immediately undone by another transpose",
          "Unrolling the reduction loop by 4",
        ]}
        answer={2}
        explain={<>Two transposes cancelling is a fact about operator meaning, visible as two adjacent nodes in a graph. After lowering, they would be two copy loops with swapped indices, much harder to spot.
          Tile sizes, register use and unrolling are loop and machine decisions that do not exist at the graph level.</>}
      />

      <Recap
        items={[
          <>An ML compiler lowers a model through a ladder of intermediate representations: graph, loops, then instructions.</>,
          <>An IR is operations, values and types, usually in SSA form, which makes the program a graph the compiler can query and rewrite with passes.</>,
          <>The graph level knows operator meaning: fold constants, simplify, fuse, choose layouts, shard. The loop level knows loops and memories: tile, reorder, parallelize, stage data. The hardware level picks instructions and registers.</>,
          <>Lowering throws away structure, so good compilers keep named operations as long as possible and make each decision on the highest level that can express it.</>,
          <>Static shapes make every decision exact; dynamic or symbolic shapes push some decisions to run time or to a set of pre-compiled variants.</>,
        ]}
      />
      <p>Next: <em>XLA, TVM and MLIR</em>, three real projects that arrange this ladder in very different ways.</p>
    </>
  );
}
