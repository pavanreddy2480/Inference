"use client";
import { useState } from "react";
import {
  Callout, Code, DataTable, Figure, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Svg, Arrow, Label, palette, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Eager vs fused RMSNorm: bytes moved and kernel launches.
 * x has shape [tokens, 4096] in BF16. Eager runs five kernels; fused runs one.
 * Bandwidth 3.35 TB/s (H100 SXM peak), launch + Python overhead about 5 µs per
 * eager op (illustrative). Small reductions are counted as zero bytes.
 * ------------------------------------------------------------------------- */
const HIDDEN = 4096;
const BW = 3.35e12;
function EagerVsFused() {
  const [logTok, setLogTok] = useState(13); // 2^13 = 8192 tokens
  const [launch, setLaunch] = useState(5);
  const tokens = 2 ** logTok;
  const tensor = tokens * HIDDEN * 2; // bytes of one BF16 activation tensor
  // eager: pow (R+W), mean (R), mul by rsqrt (R+W), mul by weight (R+W) = 7 tensor passes
  const eagerBytes = 7 * tensor;
  const fusedBytes = 2 * tensor; // read x once, write y once
  const eagerKernels = 5, fusedKernels = 1;
  const eagerT = eagerBytes / BW * 1e6 + eagerKernels * launch;
  const fusedT = fusedBytes / BW * 1e6 + fusedKernels * launch;
  const mb = (b: number) => (b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${(b / 1e3).toFixed(0)} KB`);
  const us = (t: number) => (t >= 1000 ? `${(t / 1000).toFixed(2)} ms` : `${t.toFixed(1)} µs`);
  const launchShare = (eagerKernels * launch) / eagerT;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Tokens in the batch (rows of x)" value={logTok} min={0} max={16} onChange={setLogTok} format={() => `${tokens.toLocaleString("en-US")}`} />
        <Slider label="Launch + Python overhead per eager op" value={launch} min={1} max={20} onChange={setLaunch} format={(v) => `${v} µs`} />
      </div>
      <Stats items={[
        ["One activation tensor", mb(tensor)],
        ["Eager: bytes moved (5 kernels)", mb(eagerBytes)],
        ["Fused: bytes moved (1 kernel)", mb(fusedBytes)],
        ["Eager time", us(eagerT)],
        ["Fused time", us(fusedT)],
        ["Speed-up from fusing", `${(eagerT / fusedT).toFixed(1)}×`],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">
        {launchShare > 0.5
          ? `At this size launches are ${(launchShare * 100).toFixed(0)}% of eager time: the GPU mostly waits for Python. Fusing removes four launches.`
          : `At this size bytes dominate (launches are ${(launchShare * 100).toFixed(0)}% of eager time). Fusing cuts the traffic by 3.5×.`}
        {" "}Simple model: peak 3.35 TB/s, no caching between kernels, illustrative launch cost.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Triton program instances: which elements does each pid own?
 * ------------------------------------------------------------------------- */
function PidTable() {
  const [n, setN] = useState(10);
  const [block, setBlock] = useState(4);
  const grid = Math.ceil(n / block);
  const rows = Array.from({ length: grid }).map((_, pid) => {
    const offs = Array.from({ length: block }).map((_, k) => pid * block + k);
    const live = offs.filter((o) => o < n);
    const dead = offs.filter((o) => o >= n);
    return [
      <code key="p">{pid}</code>,
      <span key="o" className="font-mono text-sm">[{offs.join(", ")}]</span>,
      <span key="l" className="font-mono text-sm">{live.length ? live.join(", ") : "none"}</span>,
      <span key="d" className="font-mono text-sm">{dead.length ? dead.join(", ") : "none"}</span>,
    ];
  });
  return (
    <div>
      <div className="space-y-2">
        <Slider label="n (length of the vector)" value={n} min={1} max={20} onChange={setN} />
        <Choice label="BLOCK" value={block} onChange={setBlock} options={[2, 4, 8].map((b) => ({ value: b, label: String(b) }))} />
      </div>
      <Stats items={[["grid = cdiv(n, BLOCK)", String(grid)], ["Lanes masked off", String(grid * block - n)]]} />
      <DataTable head={["pid", "offs = pid·BLOCK + arange(BLOCK)", "loaded and stored", "masked (offs ≥ n)"]} rows={rows} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Static figures.
 * ------------------------------------------------------------------------- */

/** A box with a bold title and up to two short lines under it. */
function StageBox({ x, y, w, h, tone, title, lines = [], size = 12 }: {
  x: number; y: number; w: number; h: number; tone: Tone; title: string; lines?: string[]; size?: number;
}) {
  const top = y + h / 2 - (lines.length * 14) / 2 + 4;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + w / 2} y={top} size={size} tone="ink" bold>{title}</Label>
      {lines.map((l, i) => <Label key={i} x={x + w / 2} y={top + 15 + i * 14} size={11}>{l}</Label>)}
    </g>
  );
}

function Mono({ x, y, lines }: { x: number; y: number; lines: string[] }) {
  return (
    <g>
      {lines.map((l, i) => (
        <text key={i} x={x} y={y + i * 15} fontSize={11} fill={palette.ink} style={{ fontFamily: "var(--font-mono, monospace)", whiteSpace: "pre" }}>{l}</text>
      ))}
    </g>
  );
}

const PIPE_X = (i: number) => 8 + i * 136;
const PIPE_W = 116;

function CompilePipeline() {
  const samples: string[][] = [
    ["y = x.pow(2)", "  .mean(-1)", "r = rsqrt(y+eps)", "out = x*r*g"],
    ["6 FX nodes:", "pow, mean,", "add, rsqrt,", "mul, mul"],
    ["aten.pow", "aten.mean", "aten.add", "aten.rsqrt", "aten.mul ×2"],
    [],
    ["@triton.jit", "def k(X, W, Y):", " x = tl.load(…)", " s = tl.sum(x*x)", " tl.store(…)"],
  ];
  return (
    <Svg w={680} h={272} label="The torch.compile pipeline from Python through TorchDynamo, AOTAutograd and TorchInductor to Triton or C++ code, with what each stage holds for RMSNorm">
      <path d={`M${PIPE_X(1) + 58},44 Q${PIPE_X(0) + 126},6 ${PIPE_X(0) + 58},44`} fill="none" stroke={palette.muted} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <Label x={PIPE_X(1) + 70} y={26} anchor="start" size={11}>graph break: fall back to Python</Label>
      <StageBox x={PIPE_X(0)} y={46} w={PIPE_W} h={70} tone="blue" title="Your Python" lines={["nn.Module"]} />
      <StageBox x={PIPE_X(1)} y={46} w={PIPE_W} h={70} tone="plum" title="TorchDynamo" lines={["bytecode →", "FX graph + guards"]} />
      <StageBox x={PIPE_X(2)} y={46} w={PIPE_W} h={70} tone="plum" title="AOTAutograd" lines={["decomposed ATen", "ops, functional"]} />
      <StageBox x={PIPE_X(3)} y={46} w={PIPE_W} h={70} tone="clay" title="TorchInductor" lines={["fuse, schedule,", "plan memory"]} />
      <StageBox x={PIPE_X(4)} y={46} w={PIPE_W} h={32} tone="clay" title="Triton (GPU)" />
      <StageBox x={PIPE_X(4)} y={84} w={PIPE_W} h={32} tone="clay" title="C++/OpenMP (CPU)" size={11} />
      {[0, 1, 2].map((i) => <Arrow key={i} x1={PIPE_X(i) + PIPE_W + 2} y1={81} x2={PIPE_X(i + 1) - 2} y2={81} />)}
      <Arrow x1={PIPE_X(3) + PIPE_W + 2} y1={76} x2={PIPE_X(4) - 2} y2={63} />
      <Arrow x1={PIPE_X(3) + PIPE_W + 2} y1={86} x2={PIPE_X(4) - 2} y2={100} />
      {samples.map((s, i) => (
        <g key={i}>
          <rect x={PIPE_X(i)} y={130} width={PIPE_W} height={98} rx={8} fill={palette.sunken} stroke={palette.line} strokeWidth={0.6} />
          <Mono x={PIPE_X(i) + 6} y={148} lines={s} />
        </g>
      ))}
      <rect x={PIPE_X(3) + 10} y={150} width={PIPE_W - 20} height={34} rx={8} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />
      <Label x={PIPE_X(3) + PIPE_W / 2} y={171} size={12} tone="ink" bold>1 fused kernel</Label>
      <Label x={PIPE_X(3) + PIPE_W / 2} y={202} size={11}>(5 eager kernels</Label>
      <Label x={PIPE_X(3) + PIPE_W / 2} y={216} size={11}>in RMSNorm)</Label>
      <Arrow x1={8} y1={250} x2={668} y2={250} />
      <Label x={338} y={266} size={11}>each stage hands a simpler, more concrete program to the next</Label>
    </Svg>
  );
}

/* The same vector, seen by CUDA threads and by Triton programs. */
const VX = (i: number) => 90 + i * 42;

function VecCells({ y, maskLabel }: { y: number; maskLabel?: boolean }) {
  return (
    <g>
      {Array.from({ length: 12 }).map((_, i) => {
        const past = i >= 10;
        return (
          <g key={i}>
            <rect x={VX(i)} y={y} width={40} height={28} rx={4} fill={past ? palette.sunken : palette.blue} fillOpacity={past ? 1 : 0.25}
              stroke={past ? palette.muted : palette.blue} strokeDasharray={past ? "4 3" : undefined} />
            <Label x={VX(i) + 20} y={y + 18} size={12} tone={past ? "muted" : "ink"}>{i}</Label>
          </g>
        );
      })}
      {maskLabel && <Label x={VX(10) + 41} y={y - 6} size={11} tone="clay" bold>mask</Label>}
    </g>
  );
}

function Bracket({ x, w, y, up, tone, label, bold }: { x: number; w: number; y: number; up?: boolean; tone: Tone; label: string; bold?: boolean }) {
  const d = up ? -7 : 7;
  return (
    <g>
      <path d={`M${x},${y - d} v${d} h${w} v${-d}`} fill="none" stroke={palette[tone]} strokeWidth={bold ? 2.2 : 1.4} />
      <Label x={x + w / 2} y={up ? y - 12 : y + 18} size={11} tone={bold ? tone : "muted"} bold={bold}>{label}</Label>
    </g>
  );
}

function BlocksVsThreads() {
  return (
    <Svg w={660} h={292} label="A ten-element vector: CUDA puts one thread under each element in blocks of four; Triton gives each block of four to one program, masking the two lanes past the end">
      <Label x={20} y={22} anchor="start" size={12} tone="ink" bold>CUDA: one thread per element</Label>
      <Label x={VX(10) + 41} y={22} size={11}>past the end</Label>
      <VecCells y={32} />
      {Array.from({ length: 12 }).map((_, i) => {
        const cx = VX(i) + 20, off = i >= 10;
        return (
          <g key={i}>
            <path d={`M${cx},68 q5,4 0,8 q-5,4 0,8 q5,4 0,8`} fill="none" stroke={off ? palette.muted : palette.ink} strokeOpacity={off ? 0.5 : 1} strokeWidth={1.6} />
            <circle cx={cx} cy={66} r={3} fill={off ? palette.muted : palette.ink} />
            {off && <path d={`M${cx - 9},70 l18,20 M${cx + 9},70 l-18,20`} stroke={palette.clay} strokeWidth={2} />}
          </g>
        );
      })}
      {[0, 1, 2].map((b) => <Bracket key={b} x={VX(b * 4)} w={166} y={104} tone="muted" label={`block ${b} · 4 threads`} />)}
      <Label x={VX(10) + 41} y={140} size={11} tone="clay">if (i &lt; n) fails</Label>
      <line x1={20} x2={640} y1={154} y2={154} stroke={palette.line} strokeWidth={0.6} />
      <Label x={20} y={176} anchor="start" size={12} tone="ink" bold>Triton: one program per block</Label>
      <VecCells y={196} maskLabel />
      {[0, 1, 2].map((b) => <Bracket key={b} x={VX(b * 4)} w={166} y={234} tone="clay" label={`pid ${b}`} bold />)}
      <Label x={330} y={280} size={11}>the compiler maps each block onto threads, vector loads and shared memory</Label>
    </Svg>
  );
}

/* How a Triton kernel is lowered to machine code. */
function TritonLowering() {
  const X = 90, W = 320;
  return (
    <Svg w={600} h={384} label="Triton compilation as a vertical stack: Python, Triton IR, TritonGPU IR, LLVM IR, then PTX for NVIDIA or AMDGCN for AMD">
      <StageBox x={X} y={14} w={W} h={50} tone="blue" title="Python @triton.jit function" lines={["your kernel, written on blocks"]} />
      <StageBox x={X} y={88} w={W} h={50} tone="plum" title="Triton IR" lines={["operations on whole blocks, e.g. tt.load, tt.dot"]} />
      <StageBox x={X} y={162} w={W} h={62} tone="plum" title="TritonGPU IR" lines={["layouts: which thread owns which elements;", "shared memory, pipelining"]} />
      <StageBox x={X} y={248} w={W} h={50} tone="plum" title="LLVM IR" lines={["per-thread code"]} />
      <StageBox x={70} y={330} w={170} h={40} tone="clay" title="PTX → cubin (NVIDIA)" />
      <StageBox x={260} y={330} w={170} h={40} tone="clay" title="AMDGCN (AMD)" />
      <Arrow x1={250} y1={65} x2={250} y2={86} />
      <Arrow x1={250} y1={139} x2={250} y2={160} />
      <Arrow x1={250} y1={225} x2={250} y2={246} />
      <Arrow x1={230} y1={299} x2={160} y2={328} />
      <Arrow x1={270} y1={299} x2={340} y2={328} />
      <path d="M422,88 h8 V298 h-8" fill="none" stroke={palette.muted} strokeWidth={1.5} />
      <Label x={440} y={118} anchor="start" size={12} tone="ink" bold>MLIR</Label>
      <Label x={440} y={134} anchor="start" size={11}>dialects</Label>
      <Label x={440} y={189} anchor="start" size={11} tone="clay" bold>← blocks become</Label>
      <Label x={452} y={203} anchor="start" size={11} tone="clay" bold>threads here</Label>
      <Label x={70} y={39} anchor="end" size={11}>blocks</Label>
      <Label x={70} y={113} anchor="end" size={11}>blocks</Label>
      <Label x={70} y={277} anchor="end" size={11}>threads</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last three chapters described what an ML compiler does in general: lower a graph through levels of IR (<em>How a compiler steps down</em>),
        the big compiler families (<em>XLA, TVM and MLIR</em>), and the optimizations that pay (<em>What compilers speed up</em>).
        So which one do you use on a normal working day? This chapter is about the path most people take on GPUs. You write ordinary PyTorch, add one line, <code>torch.compile(model)</code>,
        and a compiler captures your model, fuses it, and writes GPU kernels for you. The language those kernels are written in is <strong>Triton</strong>,
        which you can also use directly when you need a kernel nobody has written yet.
      </p>
      <p>
        By the end you will know what happens inside that one line, why it sometimes gives a big speed-up and sometimes none, how to read the kernels it
        generates, and how to write a small Triton kernel yourself.
      </p>

      <h2>The problem: eager PyTorch runs one op at a time</h2>
      <p>
        Normal PyTorch is <strong>eager</strong>: each line of Python runs right away. When you write <code>y = x * w</code>, PyTorch launches a GPU
        kernel that reads <code>x</code> and <code>w</code> from HBM, multiplies them, and writes <code>y</code> back to HBM. The next line launches another
        kernel, which reads <code>y</code> back in. Eager mode is wonderful for writing and debugging, because every intermediate value is a real tensor you
        can print. But it has two costs, both of which you met in Part C.
      </p>
      <p>Take RMSNorm, the normalization layer in almost every modern LLM (recall <em>MLP blocks, norms and residuals</em>):</p>
      <Code title="RMSNorm in eager PyTorch">{`def rmsnorm(x, w, eps=1e-6):
    var = x.pow(2).mean(-1, keepdim=True)   # kernel 1: square, kernel 2: mean over the row
    r = torch.rsqrt(var + eps)              # kernel 3 (tiny): 1/sqrt
    return x * r * w                        # kernel 4: x*r, kernel 5: (x*r)*w`}</Code>
      <p>
        Count what each kernel moves. Say <code>x</code> holds 8,192 tokens of width 4,096 in BF16: <Tex>{"8192 \\times 4096 \\times 2"}</Tex> bytes,
        about 67 MB. Squaring reads it and writes a new 67 MB tensor. The mean reads that tensor again. Multiplying by <code>r</code> reads <code>x</code>{" "}
        and writes another 67 MB tensor; multiplying by <code>w</code> reads that and writes the output. That is seven full trips of 67 MB, about 470 MB,
        for a layer whose real job is “read x once, write y once”: 134 MB. At 3.35 TB/s the eager version needs about 140 µs of pure memory time, the ideal
        version about 40 µs.
      </p>
      <p>
        The second cost is overhead. Every eager op goes through the Python interpreter and PyTorch’s dispatcher, then a kernel launch: a few microseconds
        each (see <em>Launch overhead and CUDA graphs</em>). For big tensors that is noise. For decode, where a step works on a handful of tokens, the kernels
        themselves take a few microseconds too, and the GPU spends much of its time waiting for Python to ask for the next one.
      </p>
      <Figure title="Joined steps save time in two ways" caption="Drag the batch size down to a few tokens: eager time is almost all launch overhead. Drag it up to tens of thousands: eager time is mostly extra trips to HBM. Fusion fixes both, for different reasons.">
        <EagerVsFused />
      </Figure>
      <p>
        A compiler that can see all five ops at once can write one kernel that loads a row of <code>x</code> into registers, squares and sums it, computes
        the scale, multiplies, and stores the result. One launch, one read, one write. That is the job of <code>torch.compile</code>.
      </p>

      <h2>What torch.compile does, stage by stage</h2>
      <p>
        <code>torch.compile</code> arrived with PyTorch 2.0 in 2023. Using it is one line, and nothing happens until the first call:
      </p>
      <Code title="using torch.compile">{`model = torch.compile(model)            # default mode, default backend ("inductor")
out = model(x)                          # first call: capture + compile (slow, seconds to minutes)
out = model(x)                          # later calls: run the compiled code (fast)`}</Code>
      <p>Behind that line are four stages, each handing a simpler, more concrete program to the next:</p>
      <ol>
        <li>
          <strong>TorchDynamo captures a graph.</strong> Dynamo hooks into CPython just before it runs your function’s bytecode. It steps through the
          bytecode symbolically, and every time it sees a tensor operation it records it into an <strong>FX graph</strong> (PyTorch’s simple graph IR: a
          list of nodes, each one op with its inputs) instead of running it. Plain Python around the tensors (loops over layers, attribute lookups, if
          statements on config values) is executed during tracing and disappears from the graph: a loop over 32 layers becomes 32 copies of the layer’s ops.
        </li>
        <li>
          <strong>AOTAutograd and decomposition.</strong> The graph is traced again at the level of ATen, PyTorch’s ~2,000 internal C++ ops. Big ops are
          <strong> decomposed</strong> into a smaller set of primitives (for example, a layer norm becomes means, subtractions and multiplies), and in-place
          updates are rewritten as pure functions so the compiler can reorder them safely. In training this stage also builds the backward graph ahead of
          time, which is where the name comes from.
        </li>
        <li>
          <strong>TorchInductor fuses and schedules.</strong> Inductor, the default backend, groups the primitives into kernels: chains of pointwise ops and
          reductions over the same data become one fused kernel, and matrix multiplies either go to a vendor library (cuBLAS) or to a Triton template. It
          also plans buffer reuse, the memory planning you met in <em>What compilers speed up</em>.
        </li>
        <li>
          <strong>Code generation.</strong> On NVIDIA and AMD GPUs Inductor writes <strong>Triton</strong> source code; on CPUs it writes C++ with OpenMP
          and vector instructions. Triton then compiles its kernels down to machine code.
        </li>
      </ol>
      <Figure title="From Python to a finished kernel" caption="Notice the program getting more concrete at each stage, from Python source to Triton code, and that RMSNorm's five eager kernels come out as one fused kernel. A graph break sends control back to plain Python.">
        <CompilePipeline />
      </Figure>
      <p>
        You can watch the first stage yourself. A <em>backend</em> is any function that receives the FX graph; this one prints it and then runs it unchanged:
      </p>
      <Code title="peek at the graph Dynamo captured">{`import torch

def show_graph(gm: torch.fx.GraphModule, example_inputs):
    gm.graph.print_tabular()
    return gm.forward          # run the captured graph as-is

f = torch.compile(rmsnorm, backend=show_graph)
f(torch.randn(8, 4096), torch.ones(4096))

# opcode         name     target                     args
# placeholder    l_x_     L_x_                       ()
# placeholder    l_w_     L_w_                       ()
# call_method    pow_1    pow                        (l_x_, 2)
# call_method    mean     mean                       (pow_1, -1)
# call_function  add      <built-in function add>    (mean, 1e-06)
# call_function  rsqrt    <built-in method rsqrt>    (add,)
# call_function  mul      <built-in function mul>    (l_x_, rsqrt)
# call_function  mul_1    <built-in function mul>    (mul, l_w_)
# output         output   output                     ((mul_1,),)
# (output abridged; exact names vary by version)`}</Code>

      <h2>Guards, recompiles and graph breaks</h2>
      <p>
        Dynamo’s trace is only valid for the situation it saw. If the first call used a float32 tensor of shape [8, 4096] on the GPU, the compiled code
        assumes exactly that. So Dynamo stores a list of <strong>guards</strong> with the compiled code: cheap checks such as “x is a CUDA tensor”,
        “x.dtype is bfloat16”, “x.shape[1] == 4096”, “self.training is False”. On every call the guards run first. If they all pass, the compiled code runs. If
        one fails, Dynamo traces and compiles again, a <strong>recompile</strong>, and keeps both versions.
      </p>
      <h3>Shapes that change</h3>
      <p>
        Shapes change all the time in inference: prompts have different lengths and batches grow and shrink. Compiling a new version for every length would be
        hopeless, so PyTorch uses <strong>automatic dynamic shapes</strong>. The first call compiles for the exact shape it saw. When a dimension changes,
        Dynamo recompiles once with that dimension as a symbol (say <code>s0</code>), and the new code works for any value of it. Guards then check relations
        such as <code>s0 &gt; 1</code> instead of exact numbers. You can also mark a dimension dynamic up front with <code>torch._dynamo.mark_dynamic(x, 0)</code>.
        Dynamo stops recompiling a function after a small limit (8 by default) and falls back to eager, with a warning, because endless recompiles mean
        something in your code changes on every call.
      </p>
      <h3>Graph breaks</h3>
      <p>
        Some Python Dynamo cannot turn into graph ops: printing a tensor, converting one to a Python number (<code>.item()</code>,
        <code> .tolist()</code>), branching on a tensor’s value, calling an unsupported library. When Dynamo meets one it does not fail. It ends the graph
        there, compiles what it has, lets ordinary Python run the troublesome line, and starts a new graph after it. That is a <strong>graph break</strong>.
      </p>
      <Code title="two common graph breaks">{`def step(x, w):
    h = torch.relu(x @ w)
    if h.sum() > 0:            # branch on a tensor's VALUE: graph break
        h = h * 2
    print(h.mean())            # printing a tensor: graph break
    return h + 1

# Dynamo produces 3 graphs here, with Python running in between.
# The fused kernel can never span a break, and each break adds a round trip to Python.`}</Code>
      <p>
        Graph breaks are silent by design, which is why they are the most common reason a compile gives less speed-up than expected. Ways to find and remove them:
      </p>
      <DataTable
        head={["Tool", "What it tells you"]}
        rows={[
          [<code key="a">TORCH_LOGS=&quot;graph_breaks,recompiles&quot;</code>, "every break with the line and the reason; every recompile with the guard that failed"],
          [<code key="b">torch._dynamo.explain(f)(x)</code>, "a summary: number of graphs, number of breaks, and why"],
          [<code key="c">torch.compile(f, fullgraph=True)</code>, "turns any graph break into an error, so you can be sure the whole model is one graph"],
          [<code key="d">TORCH_LOGS=&quot;output_code&quot;</code>, "prints the Triton or C++ code Inductor generated"],
        ]}
      />
      <Callout kind="warn" title="Fix breaks by keeping decisions on the GPU">
        Replace a Python branch on a tensor value with <code>torch.where</code>; move logging out of the compiled region; keep configuration values as plain
        Python numbers, not tensors. For a custom kernel or a library call Dynamo cannot trace, register it as a custom op (<code>torch.library</code>) so it
        appears in the graph as one opaque node instead of causing a break.
      </Callout>
      <Analogy title="A court stenographer with a checklist">
        <p>
          Dynamo is like a stenographer who writes down everything said in a meeting so it can be replayed later without the people. On the front page they
          note the conditions (“same room, same six people”): those are the guards. If the conditions change, they take fresh notes. And when someone says
          something they cannot write down (a gesture, a phone call), they stop the transcript, let it happen live, and start a new page: a graph break. The
          analogy breaks in one place: the stenographer’s transcript is then rewritten into something much faster than the original meeting.
        </p>
      </Analogy>

      <h2>What Inductor writes, and the modes</h2>
      <p>
        Run the RMSNorm with <code>TORCH_LOGS=&quot;output_code&quot;</code> and Inductor prints one Triton kernel for all five ops. Cleaned up, it looks
        roughly like this (the real code has generated names such as <code>triton_per_fused_add_mean_mul_pow_rsqrt_0</code> and more bookkeeping):
      </p>
      <Code title="the kind of kernel Inductor generates for RMSNorm (simplified)">{`@triton.jit
def fused_rmsnorm(x_ptr, w_ptr, out_ptr, n_cols, RBLOCK: tl.constexpr):
    row = tl.program_id(0)                       # one program per row (token)
    cols = tl.arange(0, RBLOCK)                  # RBLOCK = 4096: the whole row at once
    x = tl.load(x_ptr + row * n_cols + cols).to(tl.float32)
    var = tl.sum(x * x, axis=0) / n_cols         # square + mean, in registers
    r = tl.math.rsqrt(var + 1e-6)
    w = tl.load(w_ptr + cols).to(tl.float32)
    tl.store(out_ptr + row * n_cols + cols, (x * r * w).to(tl.bfloat16))`}</Code>
      <p>
        Notice what happened. The square, the mean and the two multiplies never touch HBM; the row lives in registers from load to store. Inductor calls
        this a <em>persistent reduction</em>: the whole reduced dimension fits in one program, so it can be summed and reused without a second pass. It is
        exactly the kernel you would have written by hand after <em>Softmax and fused attention</em>.
      </p>
      <p>
        Matrix multiplies are different. Inductor does not try to beat cuBLAS by default; it calls it, and fuses the cheap ops around it where it can
        (a bias add or activation after a matmul, for example). The speed-up of <code>torch.compile</code> therefore comes mostly from the memory-bound ops
        between matmuls, plus fewer launches, not from faster matmuls. The PyTorch 2 paper (ASPLOS 2024) reports a geometric-mean speed-up of 2.27× for
        inference and 1.41× for training across more than 180 real models on an NVIDIA A100. Large LLMs whose time is dominated by big matmuls usually gain
        less than that average; small models and decode steps full of little ops gain more.
      </p>
      <DataTable
        head={["mode", "What it adds", "When to use it"]}
        rows={[
          [<code key="1">&quot;default&quot;</code>, "fusion and Triton code generation; matmuls via cuBLAS", "a good start; reasonable compile time"],
          [<code key="2">&quot;reduce-overhead&quot;</code>, "also records the compiled step as a CUDA graph and replays it", "small batches and decode, where launches dominate; needs static shapes and costs extra memory"],
          [<code key="3">&quot;max-autotune&quot;</code>, "also benchmarks Triton matmul templates against cuBLAS and picks the fastest per shape, plus CUDA graphs", "long-running inference where minutes of compile time pay off"],
          [<code key="4">&quot;max-autotune-no-cudagraphs&quot;</code>, "the autotuning without CUDA graphs", "when shapes vary too much for graphs"],
        ]}
      />
      <p>
        Compilation is not free: a large model can take from tens of seconds to several minutes on the first call, and each recompile adds more. PyTorch caches
        compiled kernels on disk so a restart on the same machine is much faster, and serving engines warm up by compiling the batch sizes they expect before
        accepting traffic (recall the warm-up step in <em>Cold starts, weight loading and autoscaling</em>). For deployment without Python, there is also
        <strong> AOTInductor</strong>: it compiles an exported model ahead of time into a shared library packaged as a <code>.pt2</code> file, which you will meet
        again in the next chapter.
      </p>
      <Quiz
        q="You compile a model and see almost no speed-up. TORCH_LOGS shows a graph break inside every transformer layer, caused by a line that calls .item() on a tensor to decide how many tokens to keep. What is the best fix?"
        choices={[
          "Switch to mode=\"max-autotune\" so the matmuls get faster",
          "Rewrite the logic with tensor ops (for example torch.where or a mask) so the decision stays on the GPU and the layer becomes one graph",
          "Increase the recompile limit",
          "Run the model in float32 so Dynamo can trace it",
        ]}
        answer={1}
        explain=".item() copies a value to Python, so Dynamo must end the graph there, run Python, and start again: every layer is split, fusion cannot cross the split, and each break costs a round trip. Autotuning the matmuls does not touch the problem. Expressing the decision with tensor ops keeps everything in one graph."
      />

      <h2>Triton: write blocks, not threads</h2>
      <p>
        Now the language underneath. In CUDA (see <em>Threads, blocks and grids</em>) you write the program for <em>one thread</em>, and you manage the rest
        by hand: which thread loads which element, how loads are coalesced, what goes into shared memory and when to synchronize, how to feed the tensor cores.
        Triton, created by Philippe Tillet (a research paper in 2019, released by OpenAI in 2021), raises the level by one step. You write the program for one
        <strong> block of data</strong>, using whole-array operations on that block, and the Triton compiler decides how to spread the block over threads, when to
        stage it through shared memory, and how to use tensor cores.
      </p>
      <DataTable
        head={["You decide in CUDA", "In Triton"]}
        rows={[
          ["Work per thread and thread indexing", "work per program instance (a block); threads are hidden"],
          ["Memory coalescing", "automatic: you load a contiguous block"],
          ["Shared memory allocation and __syncthreads()", "automatic"],
          ["Tensor-core instructions (mma fragments)", "write tl.dot(a, b); the compiler picks the instruction"],
          ["Software pipelining of loads", "set num_stages; the compiler builds the pipeline"],
          ["Tile sizes", "still yours, as constexpr parameters, usually autotuned"],
        ]}
      />
      <h3>A first kernel</h3>
      <Code title="fused add + ReLU in Triton">{`import triton
import triton.language as tl

@triton.jit
def add_relu(x_ptr, y_ptr, out_ptr, n, BLOCK: tl.constexpr):
    pid = tl.program_id(0)                       # which block am I?
    offs = pid * BLOCK + tl.arange(0, BLOCK)     # the indices of my block
    mask = offs < n                              # lanes past the end do nothing
    x = tl.load(x_ptr + offs, mask=mask)
    y = tl.load(y_ptr + offs, mask=mask)
    tl.store(out_ptr + offs, tl.maximum(x + y, 0), mask=mask)

n = x.numel()
grid = (triton.cdiv(n, 1024),)                   # how many program instances
add_relu[grid](x, y, out, n, BLOCK=1024)`}</Code>
      <p>
        Read it line by line. The launch creates <code>grid</code> copies of the program, the <strong>program instances</strong>, each with its own
        <code> pid</code>. <code>tl.arange(0, BLOCK)</code> is a whole vector <code>[0, 1, …, BLOCK−1]</code>, so <code>offs</code> is the vector of indices this
        instance owns. <code>x_ptr + offs</code> is a vector of addresses, and <code>tl.load</code> fetches the whole block at once. The vector length is rarely a
        multiple of the block, so the last instance would run off the end; the <code>mask</code> switches those lanes off. Work it through by hand for a tiny case:
      </p>
      <Figure title="The last block goes past the end" caption="Set n = 10 and BLOCK = 4: three program instances; the last one owns indices 8–11, and 10 and 11 are masked. Try n = 16: no masking at all.">
        <PidTable />
      </Figure>
      <Figure title="Think in blocks, not threads" caption="Notice that Triton's unit of thought is the block: you write one program for indices 0–3, 4–7 or 8–11, and a mask switches off 10 and 11. Which thread handles which element is left to the compiler.">
        <BlocksVsThreads />
      </Figure>
      <h3>A kernel worth writing: fused softmax</h3>
      <p>
        Add-ReLU is too simple to beat <code>torch.compile</code>. A row-wise softmax shows Triton’s real strength: a reduction plus pointwise math, all on
        data held on chip. This is the classic tutorial kernel, close to what you wrote in CUDA in <em>Softmax and fused attention</em>, but in a dozen lines:
      </p>
      <Code title="row-wise softmax: one program per row">{`@triton.jit
def softmax_kernel(out_ptr, in_ptr, stride, n_cols, BLOCK: tl.constexpr):
    row = tl.program_id(0)
    cols = tl.arange(0, BLOCK)                   # BLOCK = next power of 2 >= n_cols
    mask = cols < n_cols
    x = tl.load(in_ptr + row * stride + cols, mask=mask, other=-float("inf"))
    x = x - tl.max(x, axis=0)                    # subtract the row max for stability
    num = tl.exp(x)
    y = num / tl.sum(num, axis=0)
    tl.store(out_ptr + row * stride + cols, y, mask=mask)`}</Code>
      <p>
        One read of the row, one write, everything else in registers: the same three-to-four-times traffic saving as the fused RMSNorm. Masked lanes load
        −∞ so they contribute <Tex>{"e^{-\\infty} = 0"}</Tex> to the sum.
      </p>
      <h3>Matmuls with tl.dot, and autotuning</h3>
      <p>
        For a matrix multiply, each program computes one tile of the output. It loops over K, loading a tile of A and a tile of B each time and calling
        <code> tl.dot</code>, which Triton turns into tensor-core instructions. The tile sizes and pipeline depth are left as parameters, and
        <code> @triton.autotune</code> times a list of candidates on the real GPU for each new problem shape, exactly the autotuning idea from <em>What compilers speed up</em>:
      </p>
      <Code title="the shape of a Triton matmul (abridged)">{`@triton.autotune(
    configs=[
        triton.Config({"BM": 128, "BN": 256, "BK": 64}, num_warps=8, num_stages=3),
        triton.Config({"BM": 64,  "BN": 128, "BK": 32}, num_warps=4, num_stages=4),
        # ... more candidates
    ],
    key=["M", "N", "K"],                         # re-tune when these change
)
@triton.jit
def matmul(a_ptr, b_ptr, c_ptr, M, N, K, ..., BM: tl.constexpr, BN: tl.constexpr, BK: tl.constexpr):
    pid_m, pid_n = ...                           # which output tile am I?
    acc = tl.zeros((BM, BN), dtype=tl.float32)   # accumulator lives in registers
    for k in range(0, K, BK):
        a = tl.load(a_tile_ptrs, ...)            # BM x BK tile of A
        b = tl.load(b_tile_ptrs, ...)            # BK x BN tile of B
        acc += tl.dot(a, b)                      # tensor cores
        # advance the tile pointers along K
    tl.store(c_tile_ptrs, acc.to(tl.bfloat16), ...)`}</Code>
      <p>
        This is the tiled GEMM from <em>Making a matrix multiply fast</em>, with the hardest parts (shared-memory staging, async copies, mma fragments) done by the compiler.
        A well-tuned Triton matmul gets close to cuBLAS on common shapes, which is why Inductor can offer Triton templates as autotuning candidates.
        That closeness is also why custom kernels in many serving engines are written in Triton: a quantized matmul that dequantizes 4-bit weights in
        registers (recall <em>Running quantized models fast</em>), a MoE kernel that groups tokens by expert, or attention variants.
      </p>
      <h3>How Triton compiles</h3>
      <p>
        Triton is itself an MLIR-based compiler (recall <em>XLA, TVM and MLIR</em>). Your Python function is parsed into the Triton dialect, where values
        are whole blocks. It is then lowered to a GPU dialect that decides the <em>layout</em>: which thread holds which elements of each block, and where
        shared memory is needed. Then it goes to LLVM IR, and finally to PTX and a binary for NVIDIA GPUs, or to AMD GPU code for ROCm. The same source runs on both,
        though the best tile sizes differ.
      </p>
      <Figure title="Blocks become threads only at the end" caption="Notice that the code stays in whole blocks down to the TritonGPU step, where layouts decide which thread owns which elements. Below that it is ordinary per-thread code for NVIDIA or AMD.">
        <TritonLowering />
      </Figure>
      <Picture title="Three levels of control">
        <p>
          Picture a ladder. On the top rung you write PyTorch and let <code>torch.compile</code> write every kernel; you control almost nothing and pay almost
          nothing. On the middle rung you write a Triton kernel: you choose the blocks and the math, the compiler handles threads and memory staging. On the
          bottom rung you write CUDA (or CUTLASS) and control every thread, every byte of shared memory and every tensor-core instruction. Each step down
          buys a little more speed with a lot more effort, so you step down only for the few kernels where it pays.
        </p>
      </Picture>

      <h2>Putting it together for inference</h2>
      <p>
        In practice the two tools combine. Serving engines such as vLLM run the model through <code>torch.compile</code> to fuse the small ops (norms,
        activations, rotary embeddings, residual adds), then capture the compiled decode step as CUDA graphs for each batch size they expect. Attention and
        quantized matmuls are hand-written kernels (in CUDA, CUTLASS or Triton) registered as custom ops, so the compiler treats each as one node and fuses
        around it. A rough guide to choosing:
      </p>
      <DataTable
        head={["Situation", "Reach for", "Why"]}
        rows={[
          ["A model full of small elementwise and normalization ops", "torch.compile", "fusion everywhere with one line"],
          ["Decode at small batch, launch-bound", "torch.compile with CUDA graphs (\"reduce-overhead\")", "removes Python and launch overhead"],
          ["An op the compiler handles badly (new attention variant, custom quant format, MoE grouping)", "a Triton kernel, registered as a custom op", "a few dozen lines, close to hand-tuned speed"],
          ["The single hottest kernel, where the last 10–20% matters", "CUDA, CUTLASS or a vendor library", "full control of the hardware"],
          ["Big dense matmuls", "leave them to cuBLAS (or max-autotune)", "already near peak"],
        ]}
      />
      <Callout title="The big idea">
        <code>torch.compile</code> turns eager PyTorch into a few fused Triton kernels, which removes extra HBM trips and launch overhead around the matmuls.
        Triton lets you write the kernels the compiler cannot, at the level of blocks instead of threads. Most of the speed-up comes from fusion, so the
        first thing to check when it disappoints is whether graph breaks are blocking it.
      </Callout>
      <Quiz
        q="A Triton vector kernel is launched with n = 1,000,000 and BLOCK = 1,024. How many program instances run, and what does the mask do in the last one?"
        choices={[
          "976 instances; the mask is not needed because 1,000,000 is even",
          "977 instances; in the last one only 576 of the 1,024 lanes are inside the vector, and the mask stops the other 448 from loading or storing",
          "1,000,000 instances, one per element",
          "1 instance that loops over the whole vector",
        ]}
        answer={1}
        explain="grid = cdiv(1,000,000, 1,024) = 977. The first 976 instances cover 976 × 1,024 = 999,424 elements, leaving 576 for the last instance. Its other 448 lanes would point past the end of the array, so the mask turns them off."
      />

      <Recap items={[
        <>Eager PyTorch runs one kernel per op: every intermediate goes to HBM and back, and every op pays Python and launch overhead.</>,
        <><code>torch.compile</code> = Dynamo (capture an FX graph with guards) → AOTAutograd (decompose, functionalize) → Inductor (fuse, plan memory) → Triton or C++ code.</>,
        <>Guards trigger recompiles when inputs change; automatic dynamic shapes avoid one compile per length; graph breaks split the graph and quietly kill fusion.</>,
        <>The speed-up comes from fusing the memory-bound ops between matmuls and from fewer launches; matmuls mostly stay with cuBLAS unless you autotune.</>,
        <>Triton programs operate on blocks (<code>program_id</code>, <code>arange</code>, masks, <code>tl.dot</code>); the compiler handles threads, shared memory and tensor cores.</>,
      ]} />
      <p>
        Next: <em>Model formats and runtimes: ONNX, TensorRT, GGUF</em>, because a fast model still has to be packed into files and sent to the machines that run it.
      </p>
    </>
  );
}
