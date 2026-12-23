"use client";
import { useState, type ReactNode } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, Svg, Box, Arrow,
  Label, palette, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget: static shapes and bucketing. A compiler that needs static shapes
 * compiles one program per shape. Serving pads each batch up to a bucket.
 * ------------------------------------------------------------------------- */
type Policy = "exact" | "pow2" | "mult16";
const MAXB = 256;
function bucketOf(b: number, p: Policy): number {
  if (p === "exact") return b;
  if (p === "pow2") return Math.pow(2, Math.ceil(Math.log2(b)));
  return Math.ceil(b / 16) * 16;
}
function bucketsCount(p: Policy): number {
  const s = new Set<number>();
  for (let b = 1; b <= MAXB; b++) s.add(bucketOf(b, p));
  return s.size;
}
function avgWaste(p: Policy): number {
  // average padding waste over all batch sizes 1..256, each equally likely (illustrative)
  let w = 0;
  for (let b = 1; b <= MAXB; b++) w += 1 - b / bucketOf(b, p);
  return w / MAXB;
}

function Buckets() {
  const [b, setB] = useState(37);
  const [p, setP] = useState<Policy>("pow2");
  const [compileS, setCompileS] = useState(20);
  const bk = bucketOf(b, p);
  const n = bucketsCount(p);
  const totalMin = (n * compileS) / 60;
  return (
    <div>
      <Choice<Policy> value={p} onChange={setP} label="Bucket policy" options={[
        { value: "exact", label: "One per batch size" },
        { value: "pow2", label: "Powers of two" },
        { value: "mult16", label: "Multiples of 16" },
      ]} />
      <div className="mt-3 space-y-2">
        <Slider label="Requests in this batch" value={b} min={1} max={MAXB} onChange={setB} />
        <Slider label="Compile time per shape" value={compileS} min={2} max={120} onChange={setCompileS} format={(v) => `${v} s`} />
      </div>
      <Stats items={[
        ["Runs as batch", String(bk)],
        ["Wasted work in this batch", `${Math.round((1 - b / bk) * 100)}%`],
        ["Programs to compile (1 to 256)", String(n)],
        ["Total warm-up compile", totalMin < 1 ? `${Math.round(totalMin * 60)} s` : `${totalMin.toFixed(0)} min`],
        ["Average waste, all sizes", `${Math.round(avgWaste(p) * 100)}%`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Illustrative: every batch size from 1 to 256 is treated as equally likely, and padded rows cost as much as real ones. Real compile times range from about a second for a small function to minutes for a large model.
      </p>
    </div>
  );
}

const JIT_CODE = `import jax, jax.numpy as jnp

def layer(x, W, b):
    print("tracing for shape", x.shape)       # runs only while tracing
    return jax.nn.relu(x @ W + b)

fast = jax.jit(layer)
W, b = jnp.ones((512, 256)), jnp.zeros(256)

fast(jnp.ones((8, 512)), W, b)    # prints: tracing for shape (8, 512)   -> compile
fast(jnp.ones((8, 512)), W, b)    # prints nothing: cached program reused
fast(jnp.ones((9, 512)), W, b)    # prints: tracing for shape (9, 512)   -> compile again

lowered = fast.lower(jnp.ones((8, 512)), W, b)
print(lowered.as_text())             # StableHLO, before XLA's passes
print(lowered.compile().as_text())   # optimized HLO, after fusion and layout`;

const HLO_CODE = `%fused_computation (p0: f32[8,256], p1: f32[256]) -> f32[8,256] {
  %bcast = f32[8,256] broadcast(%p1), dimensions={1}
  %add   = f32[8,256] add(%p0, %bcast)
  %zero  = f32[8,256] broadcast(f32[] constant(0)), dimensions={}
  ROOT %relu = f32[8,256] maximum(%add, %zero)
}

ENTRY %main (x: f32[8,512], W: f32[512,256], b: f32[256]) -> f32[8,256] {
  %dot = f32[8,256] dot(%x, %W), lhs_contracting_dims={1}, rhs_contracting_dims={0}
  ROOT %fusion = f32[8,256] fusion(%dot, %b), kind=kLoop, calls=%fused_computation
}`;

const SHARD_CODE = `from jax.sharding import NamedSharding, PartitionSpec as P

mesh = jax.make_mesh((8,), ("model",))                    # 8 chips in a row
W = jax.device_put(W, NamedSharding(mesh, P(None, "model")))  # split W's columns 8 ways

y = jax.jit(layer)(x, W, b)
# You wrote no communication. XLA's SPMD partitioner gives each chip a
# [512, 32] slice of W, computes its slice of y, and inserts collectives
# wherever a later operation needs the full tensor.`;

const TE_CODE = `from tvm import te

M, N, K = 1024, 1024, 1024
A = te.placeholder((M, K), name="A")
B = te.placeholder((K, N), name="B")
k = te.reduce_axis((0, K), name="k")

# WHAT: one line of math. No loops, no tiles, no threads.
C = te.compute((M, N), lambda i, j: te.sum(A[i, k] * B[k, j], axis=k), name="C")`;

const SCHED_CODE = `import tvm
sch = tvm.tir.Schedule(mod)              # mod: the computation above, as TensorIR
blk = sch.get_block("C")
i, j, k = sch.get_loops(blk)

# HOW (one choice among millions): 32 x 32 tiles, parallel rows, vector columns
i0, i1 = sch.split(i, factors=[None, 32])
j0, j1 = sch.split(j, factors=[None, 32])
sch.reorder(i0, j0, k, i1, j1)
sch.parallel(i0)
sch.vectorize(j1)`;

const MLIR_CODE = `func.func @layer(%x: tensor<8x512xf32>, %W: tensor<512x256xf32>,
                 %b: tensor<256xf32>) -> tensor<8x256xf32> {
  %zero = arith.constant 0.0 : f32
  %init = tensor.empty() : tensor<8x256xf32>
  %acc0 = linalg.fill ins(%zero : f32) outs(%init : tensor<8x256xf32>) -> tensor<8x256xf32>
  %mm   = linalg.matmul ins(%x, %W : tensor<8x512xf32>, tensor<512x256xf32>)
                        outs(%acc0 : tensor<8x256xf32>) -> tensor<8x256xf32>
  %y = linalg.generic {
         indexing_maps = [affine_map<(i, j) -> (i, j)>,    // mm[i, j]
                          affine_map<(i, j) -> (j)>,       // b[j]
                          affine_map<(i, j) -> (i, j)>],   // y[i, j]
         iterator_types = ["parallel", "parallel"]}
       ins(%mm, %b : tensor<8x256xf32>, tensor<256xf32>) outs(%init : tensor<8x256xf32>) {
    ^bb0(%m: f32, %bias: f32, %out: f32):
      %s = arith.addf %m, %bias : f32
      %r = arith.maximumf %s, %zero : f32
      linalg.yield %r : f32
  } -> tensor<8x256xf32>
  return %y : tensor<8x256xf32>
}`;

const MLIR_TILED = `// after a tiling pass: a loop over 32-column tiles (scf dialect),
// and inside it the SAME named op on slices (still "linalg.matmul")
%res = scf.for %j = %c0 to %c256 step %c32 iter_args(%acc = %acc0) -> (tensor<8x256xf32>) {
  %Wj  = tensor.extract_slice %W[0, %j] [512, 32] [1, 1]
           : tensor<512x256xf32> to tensor<512x32xf32>
  %Cj  = tensor.extract_slice %acc[0, %j] [8, 32] [1, 1]
           : tensor<8x256xf32> to tensor<8x32xf32>
  %t   = linalg.matmul ins(%x, %Wj : tensor<8x512xf32>, tensor<512x32xf32>)
                       outs(%Cj : tensor<8x32xf32>) -> tensor<8x32xf32>
  %upd = tensor.insert_slice %t into %acc[0, %j] [8, 32] [1, 1]
           : tensor<8x32xf32> into tensor<8x256xf32>
  scf.yield %upd : tensor<8x256xf32>
}`;

/* ----------------------------------------------------------------------------
 * Static figures. Mono = code text in SVG; Chip = a small chip icon.
 * ------------------------------------------------------------------------- */
function Mono({ x, y, children, tone = "ink", size = 12, anchor = "start" }: {
  x: number; y: number; children: ReactNode; tone?: Tone; size?: number; anchor?: "start" | "middle" | "end";
}) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={size} fill={palette[tone]} fontFamily="var(--font-code)" style={{ whiteSpace: "pre" }}>{children}</text>;
}
function Chip({ x, y, w = 70, label }: { x: number; y: number; w?: number; label: string }) {
  const pins = Math.max(3, Math.floor(w / 16));
  return (
    <g>
      {Array.from({ length: pins }).map((_, i) => {
        const px = +(x + 8 + (i * (w - 16)) / (pins - 1)).toFixed(1);
        return (
          <g key={i} stroke={palette.muted} strokeWidth={1.2}>
            <line x1={px} y1={y - 5} x2={px} y2={y} /><line x1={px} y1={y + 28} x2={px} y2={y + 33} />
          </g>
        );
      })}
      <rect x={x} y={y} width={w} height={28} rx={4} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} strokeWidth={1.4} />
      <Label x={x + w / 2} y={y + 18} size={11.5} tone="ink" bold>{label}</Label>
    </g>
  );
}

const FW = ["PyTorch", "JAX", "TensorFlow", "ONNX"];
const HW = ["NVIDIA GPU", "AMD GPU", "TPU", "CPU", "phone NPU", "WebGPU"];
function NByM() {
  const fy = (i: number) => 64 + i * 52, cy = (i: number) => 50 + i * 38;
  return (
    <Svg w={660} h={304} label="Left: 4 frameworks wired directly to 6 chips with 24 lines. Right: every framework and chip wired to one shared IR, 10 lines">
      <Label x={160} y={24} size={13} tone="ink" bold>without a shared IR</Label>
      <Label x={500} y={24} size={13} tone="ink" bold>with a shared IR</Label>
      <line x1={330} y1={14} x2={330} y2={290} stroke={palette.line} strokeDasharray="4 4" />
      {FW.flatMap((_, i) => HW.map((__, j) => (
        <line key={`${i}-${j}`} x1={90} y1={fy(i) + 15} x2={226} y2={cy(j) + 13} stroke={palette.muted} strokeWidth={0.9} strokeOpacity={0.8} />
      )))}
      {FW.map((f, i) => <Box key={f} x={10} y={fy(i)} w={80} h={30} label={f} tone="blue" size={12} />)}
      {HW.map((h, j) => <Box key={h} x={226} y={cy(j)} w={94} h={26} label={h} tone="clay" size={11.5} />)}
      <Label x={160} y={292} size={12} tone="clay" bold>4 × 6 = 24 bridges</Label>

      {FW.map((_, i) => <line key={i} x1={430} y1={fy(i) + 15} x2={450} y2={158} stroke={palette.muted} strokeWidth={1.2} />)}
      {HW.map((_, j) => <line key={j} x1={550} y1={158} x2={566} y2={cy(j) + 13} stroke={palette.muted} strokeWidth={1.2} />)}
      {FW.map((f, i) => <Box key={f} x={350} y={fy(i)} w={80} h={30} label={f} tone="blue" size={12} />)}
      <Box x={448} y={128} w={104} h={60} label="shared IR" sub="+ optimizations" tone="plum" fill size={13} />
      {HW.map((h, j) => <Box key={h} x={566} y={cy(j)} w={90} h={26} label={h} tone="clay" size={11.5} />)}
      <Label x={500} y={292} size={12} tone="sage" bold>4 + 6 = 10 bridges</Label>
    </Svg>
  );
}

function XlaPipeline() {
  const st = [
    { x: 8, label: "Python fn" }, { x: 116, label: "trace", sub: "jaxpr" }, { x: 224, label: "StableHLO" },
    { x: 332, label: "HLO passes" }, { x: 440, label: "backend" },
  ];
  return (
    <Svg w={660} h={292} label="XLA pipeline from Python function to trace, StableHLO, HLO passes, backend and chips, with a compile cache keyed on shapes">
      <rect x={200} y={36} width={240} height={46} rx={10} fill={palette.sage} fillOpacity={0.12} stroke={palette.sage} strokeWidth={1.5} />
      <Label x={320} y={55} size={12} tone="ink" bold>compile cache</Label>
      <Label x={320} y={72} size={11}>key: function + shapes + dtypes</Label>
      <line x1={270} y1={120} x2={270} y2={86} stroke={palette.sage} strokeWidth={1.4} strokeDasharray="4 3" markerEnd="url(#arrow)" />
      <Label x={276} y={106} anchor="start" size={11} tone="sage">lookup</Label>
      <path d="M54,118 C54,60 120,59 196,59" fill="none" stroke={palette.sage} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <path d="M440,59 C540,59 600,62 600,88" fill="none" stroke={palette.sage} strokeWidth={1.6} strokeDasharray="5 4" markerEnd="url(#arrow)" />
      <Label x={330} y={20} size={11} tone="sage">2nd call, same shapes: hit → run the compiled program</Label>

      {st.map((s, i) => (
        <g key={s.label}>
          <Box x={s.x} y={120} w={92} h={44} label={s.label} sub={s.sub} tone={i === 3 ? "plum" : i === 0 ? "blue" : "line"} size={12} />
          {i < 4 && <Arrow x1={s.x + 92} y1={142} x2={s.x + 106} y2={142} />}
        </g>
      ))}
      {["CPU", "GPU", "TPU"].map((c, i) => (
        <g key={c}>
          <Arrow x1={532} y1={142} x2={562} y2={+(104 + i * 38 + 6).toFixed(1)} />
          <Chip x={566} y={96 + i * 38} w={80} label={c} />
        </g>
      ))}
      {["simplify", "fuse", "layout", "shard (SPMD)", "assign buffers"].map((t, i) => (
        <Label key={t} x={378} y={186 + i * 17} size={11.5} tone="plum">{t}</Label>
      ))}
      {["LLVM, cuBLAS,", "Triton", "TPU codegen"].map((t, i) => <Label key={t} x={486} y={186 + i * 17} size={11.5}>{t}</Label>)}
      <Label x={330} y={282} size={12} tone="clay" bold>a new shape = a new trace and a new compile</Label>
    </Svg>
  );
}

function SpmdAnnotation() {
  return (
    <Svg w={660} h={306} label="W split into 8 column stripes by one annotation; the partitioner produces 8 per-chip programs and inserts an all-gather">
      <Mono x={100} y={30} anchor="middle" size={12} tone="clay">P(None, &quot;model&quot;)</Mono>
      <Label x={100} y={52} size={12} tone="ink" bold>W [512, 256]</Label>
      {Array.from({ length: 8 }).map((_, i) => (
        <g key={i}>
          <rect x={20 + i * 20} y={62} width={20} height={176} fill={palette.blue} fillOpacity={i % 2 ? 0.16 : 0.3} stroke={palette.blue} strokeWidth={1} />
          <text x={34 + i * 20} y={150} transform={`rotate(-90 ${34 + i * 20} 150)`} textAnchor="middle" fontSize={11} fill={palette.ink}>chip {i}</text>
        </g>
      ))}
      <Label x={100} y={258} size={11} tone="clay">you wrote: one line</Label>

      <Arrow x1={192} y1={150} x2={270} y2={150} />
      <Label x={231} y={128} size={11} tone="plum">XLA SPMD</Label>
      <Label x={231} y={142} size={11} tone="plum">partitioner</Label>

      {Array.from({ length: 8 }).map((_, i) => {
        const x = 280 + (i % 4) * 94, y = 46 + Math.floor(i / 4) * 68;
        return (
          <g key={i}>
            <rect x={x} y={y} width={88} height={60} rx={8} fill={palette.card} stroke={palette.clay} strokeWidth={1.3} />
            <Label x={x + 44} y={y + 17} size={11} tone="ink" bold>chip {i}</Label>
            <Mono x={x + 44} y={y + 35} anchor="middle" size={11}>x·W[:, s]</Mono>
            <Mono x={x + 44} y={y + 51} anchor="middle" size={11}>→ y[:, s]</Mono>
            {i >= 4 && <line x1={x + 44} y1={y + 60} x2={x + 44} y2={188} stroke={palette.ochre} strokeWidth={1.5} />}
          </g>
        );
      })}
      <Label x={280} y={34} anchor="start" size={11}>s = that chip&apos;s 32 columns</Label>
      <rect x={280} y={188} width={370} height={26} rx={6} fill={palette.ochre} fillOpacity={0.2} stroke={palette.ochre} strokeWidth={1.4} />
      <Label x={465} y={205} size={11.5} tone="ink">all-gather (inserted by the compiler)</Label>
      <Arrow x1={465} y1={214} x2={465} y2={238} />
      <rect x={370} y={240} width={190} height={26} rx={6} fill={palette.clay} fillOpacity={0.15} stroke={palette.clay} strokeWidth={1.4} />
      <Label x={465} y={257} size={11.5} tone="ink">full y [8, 256]</Label>
      <Label x={465} y={290} size={11} tone="plum">compiler wrote: 8 programs + the collective</Label>
    </Svg>
  );
}

function ComputeSchedule() {
  const cards = [
    { chip: "CPU", lines: ["32 × 32 tiles", "parallel i", "vectorize j (AVX-512)"] },
    { chip: "GPU", lines: ["128 × 128 blocks", "bind to threads", "stage in shared memory"] },
    { chip: "phone NPU", lines: ["tiles sized to", "its 1 MB SRAM"] },
  ];
  const loop = ["propose schedules", "predict (cost model)", "measure on device", "update the model"];
  return (
    <Svg w={660} h={282} label="One compute definition fans out to three schedules for CPU, GPU and phone NPU, beside the tuning loop propose, predict, measure, update">
      <Box x={110} y={12} w={280} h={52} tone="blue" fill />
      <Mono x={250} y={36} anchor="middle" size={12.5}>C[i,j] = Σk A[i,k] · B[k,j]</Mono>
      <Label x={250} y={55} size={11}>what: written once</Label>
      {cards.map((c, i) => {
        const x = 10 + i * 165;
        return (
          <g key={c.chip}>
            <Arrow x1={250} y1={64} x2={x + 78} y2={104} />
            <rect x={x} y={106} width={155} height={92} rx={10} fill={palette.ochre} fillOpacity={0.1} stroke={palette.ochre} strokeWidth={1.5} />
            <Label x={x + 12} y={126} anchor="start" size={12} tone="ochre" bold>how: {c.chip}</Label>
            {c.lines.map((l, k) => <Label key={l} x={x + 12} y={148 + k * 17} anchor="start" size={11.5} tone="ink">{l}</Label>)}
            <line x1={x + 78} y1={198} x2={x + 78} y2={214} stroke={palette.muted} strokeWidth={1.2} />
            <Chip x={x + 33} y={222} w={90} label={c.chip} />
          </g>
        );
      })}
      <Label x={577} y={98} size={12} tone="ink" bold>search per chip</Label>
      {loop.map((l, i) => (
        <g key={l}>
          <rect x={512} y={108 + i * 40} width={130} height={26} rx={6} fill={palette.card} stroke={palette.plum} strokeWidth={1.3} />
          <Label x={577} y={125 + i * 40} size={11} tone="ink">{l}</Label>
          {i < 3 && <Arrow x1={577} y1={134 + i * 40} x2={577} y2={146 + i * 40} />}
        </g>
      ))}
      <path d="M642,241 L652,241 L652,121 L646,121" fill="none" stroke={palette.plum} strokeWidth={1.4} markerEnd="url(#arrow)" />
      <Label x={577} y={268} size={11} tone="plum">best schedule saved in a log</Label>
    </Svg>
  );
}

function MlirDialects() {
  const main = [
    { y: 20, label: "stablehlo / torch", sub: "graph", tone: "blue" as Tone },
    { y: 96, label: "linalg on tensors", tone: "ochre" as Tone },
    { y: 172, label: "scf.for + linalg on slices", tone: "ochre" as Tone },
    { y: 248, label: "memref", sub: "buffers", tone: "ochre" as Tone },
  ];
  const passes = ["convert", "tile", "bufferize"];
  return (
    <Svg w={660} h={470} label="MLIR dialects from stablehlo down to linalg, scf, memref, then vector to llvm for CPU or gpu to nvvm for GPU; IREE, StableHLO, torch-mlir and Triton enter at different points">
      {main.map((m, i) => (
        <g key={m.label}>
          <Box x={160} y={m.y} w={200} h={42} label={m.label} sub={m.sub} tone={m.tone} size={12.5} />
          {i < 3 && <><Arrow x1={260} y1={m.y + 42} x2={260} y2={m.y + 74} /><Label x={268} y={m.y + 62} anchor="start" size={11} tone="plum">{passes[i]}</Label></>}
        </g>
      ))}
      <Arrow x1={230} y1={290} x2={150} y2={324} />
      <Arrow x1={290} y1={290} x2={370} y2={324} />
      <Box x={60} y={326} w={170} h={42} label="vector → llvm" sub="CPU" tone="ochre" size={12.5} />
      <Box x={290} y={326} w={170} h={42} label="gpu → nvvm / rocdl" sub="GPU" tone="ochre" size={12.5} />
      <Arrow x1={145} y1={368} x2={145} y2={398} />
      <Arrow x1={375} y1={368} x2={375} y2={398} />
      <Box x={70} y={400} w={150} h={36} label="machine code" tone="clay" fill size={12} />
      <Box x={300} y={400} w={150} h={36} label="machine code" tone="clay" fill size={12} />

      <line x1={480} y1={20} x2={480} y2={436} stroke={palette.teal} strokeWidth={2} />
      <line x1={474} y1={20} x2={486} y2={20} stroke={palette.teal} strokeWidth={2} />
      <line x1={474} y1={436} x2={486} y2={436} stroke={palette.teal} strokeWidth={2} />
      <Label x={492} y={200} anchor="start" size={12} tone="teal" bold>IREE</Label>
      <Label x={492} y={216} anchor="start" size={11}>uses the whole road</Label>
      <Arrow x1={496} y1={41} x2={364} y2={41} />
      <Label x={500} y={36} anchor="start" size={11.5} tone="teal" bold>StableHLO,</Label>
      <Label x={500} y={52} anchor="start" size={11.5} tone="teal" bold>torch-mlir</Label>
      <Box x={500} y={300} w={150} h={42} label="Triton" sub="own tt / ttg dialects" tone="teal" size={12.5} />
      <Arrow x1={500} y1={330} x2={464} y2={344} />
      <Label x={575} y={362} size={11}>joins at llvm / nvvm</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter you met the ladder every ML compiler climbs down: graph, loops, instructions. Who has built one, and how do they differ? This chapter visits three famous projects that build that ladder in very different ways.
        <strong> XLA</strong> compiles a whole program at once and is the engine under JAX and Google&rsquo;s TPUs. <strong>TVM</strong> separates <em>what</em> to compute from <em>how</em>, then searches for the
        best <em>how</em> on each chip. <strong>MLIR</strong> is not a compiler at all but a kit for building compilers, and most new ones, including Triton&rsquo;s, are built with it.
      </p>
      <p>
        By the end you will be able to read a little of each one&rsquo;s IR, explain what each is best at, and recognise their fingerprints in tools you use: a JAX recompile warning, an
        MLC-LLM model running in a browser, a Triton kernel&rsquo;s intermediate files.
      </p>

      <h2>The problem all three solve</h2>
      <p>
        Count the combinations. There are at least four popular ways to write a model (PyTorch, JAX, TensorFlow, an exported ONNX file) and at least six kinds of chip people want to run it on
        (NVIDIA GPUs, AMD GPUs, TPUs, server CPUs, phone NPUs, browsers through WebGPU). If every framework talks to every chip directly, someone has to build and maintain{" "}
        <Tex>{"4 \\times 6 = 24"}</Tex> bridges. If both sides talk to one shared IR in the middle, the count drops to <Tex>{"4 + 6 = 10"}</Tex>, and every optimization written once for the
        shared IR helps all 24 combinations.
      </p>
      <p>
        The older answer was a <strong>library</strong>: a hand-written kernel for every operator on every chip, like cuDNN. That breaks down because of fusion. A library can ship
        &ldquo;matmul&rdquo; and &ldquo;matmul + bias + relu&rdquo;, but a model invents new chains all the time (matmul + bias + GELU + dropout, RMSNorm + scale + FP8 cast…), and nobody can hand-write every combination
        for every chip. A compiler <em>generates</em> the fused kernel for whatever chain it finds. That is the job XLA, TVM and MLIR-based compilers share.
      </p>

      <Figure title="One shared middle saves many bridges" caption="Count the lines in each panel. Notice that the shared IR in the middle turns a product (4 × 6 = 24 bridges) into a sum (4 + 6 = 10), and every optimization on the shared IR helps all 24 pairs.">
        <NByM />
      </Figure>

      <h2>XLA: compile the whole program</h2>
      <p>
        <strong>XLA</strong> (Accelerated Linear Algebra) was built at Google for TensorFlow, open-sourced in 2017, and is now developed in the open as <strong>OpenXLA</strong>. It is the compiler behind
        <strong> JAX</strong>, the only practical way to program TPUs, and also usable from PyTorch through PyTorch/XLA. Its defining choice: take the <em>entire</em> function you ask it to compile, see every
        operator at once, and optimize globally.
      </p>

      <h3>From Python to a compiled program</h3>
      <p>
        When you wrap a function in <code>jax.jit</code>, nothing is computed at first. JAX <strong>traces</strong> the function: it runs the Python once with placeholder values that carry only a shape and a dtype,
        and records every operation into a <em>jaxpr</em>. That becomes <strong>StableHLO</strong>, a portable graph IR with versioning guarantees, so that a program saved today still loads next year.
        XLA converts it to its internal <strong>HLO</strong> and runs its passes: algebraic simplification, fusion, layout assignment, sharding, and <strong>buffer assignment</strong> (deciding where every
        intermediate lives in memory). Finally a backend emits code: LLVM for CPUs and GPUs (plus calls to cuBLAS or generated Triton kernels for matmuls on NVIDIA GPUs), or a TPU code generator.
      </p>
      <Code title="tracing, caching and peeking at the IR in JAX">{JIT_CODE}</Code>
      <p>
        The <code>print</code> is the giveaway. It runs only while tracing, so it shows you exactly when XLA compiles. Same shapes: cached, no new compile. A new shape, even one row more: trace and compile again.
        After compiling you can read what XLA did. On a CPU, our layer comes out roughly like this (simplified):
      </p>
      <Code title="optimized HLO (simplified): the dot, then one fused kernel for bias + relu">{HLO_CODE}</Code>
      <p>
        Read it from the bottom. <code>ENTRY</code> is the program: a <code>dot</code> (the matmul) followed by a single <code>fusion</code> node. That fusion node <em>calls</em> a small sub-computation containing
        the broadcast, the add and the maximum (relu). It will become one loop over the 2,048 outputs, so the intermediate sum never hits memory. <code>kind=kLoop</code> is XLA&rsquo;s name for this
        elementwise kind of fusion. On a GPU, the output differs: XLA may fold the bias and relu into the matmul call itself. The exact text varies between versions; the shape of the idea does not.
      </p>

      <Figure title="Compile once, reuse afterwards" caption="Follow a first call left to right, then the green dashed path of a second call. Notice that compilation happens once per distinct shape: same shapes hit the cache, a new shape compiles again.">
        <XlaPipeline />
      </Figure>

      <h3>The price of seeing everything: static shapes</h3>
      <p>
        XLA&rsquo;s global optimizations (fusing across the whole model, planning every buffer to the byte) work because every shape is a known number. The flip side is that every new shape is a new program.
        For training, where the batch shape never changes, this is free. For serving, where batch size and sequence length change with every step, it is the central headache.
      </p>
      <p>
        The standard fix is <strong>bucketing</strong>: compile a handful of sizes ahead of time and pad each real batch up to the next bucket. A batch of 37 requests runs as a batch of 64 with 27 rows of padding.
        That padding is pure waste, so the bucket choice is a trade between <em>compile time and memory for programs</em> (more buckets) and <em>wasted computation</em> (fewer buckets).
      </p>
      <Figure title="Fewer sizes, more padding" caption="Pick a bucket policy and drag the batch size. Notice that powers of two need only 9 programs for 1 to 256 requests but waste up to half the work just above a power of two; multiples of 16 need 16 programs and waste far less.">
        <Buckets />
      </Figure>
      <p>
        During decode the waste costs less than this suggests, because decode is memory-bound (recall <em>Why decode is memory-bound</em>): the weights are read once for the whole batch, so padded rows mostly add
        a little compute that was idle anyway. During prefill, padding a 3,000-token prompt to 4,096 really does cost about a third more work. TPU serving stacks, such as the JAX-based ones, use exactly this bucketing.
      </p>

      <h3>Sharding with one annotation</h3>
      <p>
        XLA&rsquo;s whole-program view pays off most across chips. You annotate how a few tensors should be split, and XLA&rsquo;s <Term tip="Single Program, Multiple Data: every chip runs the same program on its own slice of the data. XLA rewrites one big program into this per-chip form.">SPMD</Term> partitioner
        works out how every other tensor is split and inserts the collectives you met in <em>Collectives and NCCL</em>:
      </p>
      <Code title="tensor parallelism by annotation in JAX">{SHARD_CODE}</Code>
      <p>
        This is the same column split as in <em>Tensor parallelism</em>, but you did not write the all-gather or the all-reduce; the compiler did, because it could see every operator that consumes <code>y</code>.
      </p>

      <Figure title="Write one line, the compiler splits the work" caption="Notice that the user wrote only the one-line annotation on W; the eight per-chip programs and the all-gather that rebuilds y were derived by the compiler.">
        <SpmdAnnotation />
      </Figure>

      <h2>TVM: separate what from how, then search</h2>
      <p>
        <strong>Apache TVM</strong> started at the University of Washington (Chen et al., OSDI 2018). Its core idea comes from <strong>Halide</strong>, an image-processing language from 2013: write the
        <em> algorithm</em> (what each output equals) once, and describe the <em>schedule</em> (loop order, tiles, parallelism, vectorization) separately. Changing the schedule can never change the answer,
        only the speed. That makes the schedule something a machine can search over safely.
      </p>
      <Code title="the WHAT: a 1024³ matmul in TVM's tensor expression language">{TE_CODE}</Code>
      <Code title="the HOW: one hand-written schedule in TensorIR">{SCHED_CODE}</Code>
      <p>
        Each schedule primitive is a loop transformation from <em>Loop nests and tiling</em>: <code>split</code> cuts a loop into tile and inside-tile loops, <code>reorder</code> changes nesting, <code>parallel</code>{" "}
        spreads a loop over cores, <code>vectorize</code> maps a loop onto SIMD lanes. On a GPU you would instead <code>bind</code> loops to thread blocks and threads and stage tiles in shared memory.
      </p>

      <h3>Why search instead of think</h3>
      <p>
        How many schedules are there? Take just the split factors. 1024 has 11 power-of-two divisors (1, 2, …, 1024). A two-level split of <code>i</code>, <code>j</code> and <code>k</code> already gives{" "}
        <Tex>{"11^3 \\approx 1{,}300"}</Tex> combinations. Real schedules split each loop three or four ways, choose a loop order, choose what to cache in which memory, pick vector widths and unroll factors.
        The space quickly reaches millions, and the best point depends on the chip&rsquo;s cache sizes, number of cores and instruction set.
      </p>
      <p>
        So TVM searches. Its tuners went through three generations: <strong>AutoTVM</strong> (2018) searched templates written by humans; <strong>Ansor</strong> (OSDI 2020) generated the templates itself;
        <strong> MetaSchedule</strong> (NeurIPS 2022) made search a general, programmable part of TensorIR. All of them do the same loop: propose candidate schedules, ask a learned
        <strong> cost model</strong> to predict which are fast, actually run the most promising few hundred on the real device, feed the timings back into the model, repeat. The final best schedule per
        operator and shape is saved in a log so it never needs tuning again. You will see this measure-and-keep loop again, in miniature, in Triton&rsquo;s autotuner in the next chapter.
      </p>

      <Figure title="Say what to compute, then how" caption="Notice that the blue definition of C never changes; only the ochre schedule is rewritten per chip, and the loop on the right searches for the best one by measuring.">
        <ComputeSchedule />
      </Figure>

      <p>
        TVM&rsquo;s strength is breadth. Because the same algorithm can be scheduled for anything with a code generator, it reaches devices that have no cuDNN: Arm CPUs, mobile GPUs, Vulkan, Metal, WebGPU,
        and custom accelerators. The best-known LLM example is <strong>MLC-LLM</strong> (and its browser version WebLLM), which compiles models with TVM so the same Llama can run on an iPhone, an Android phone,
        or in a browser tab. Its weaknesses: tuning takes hours per model and target, and on NVIDIA data-center GPUs the very best LLM kernels (FlashAttention, FP8 GEMMs) have mostly been written by hand or in Triton,
        not found by search. Its graph level is <strong>Relax</strong> (which replaced the older Relay) and was redesigned to handle dynamic shapes symbolically, which matters for LLMs.
      </p>

      <Quiz
        q="In TVM, you change a schedule from 32 × 32 tiles to 64 × 16 tiles and add vectorization. What can change?"
        choices={[
          "Only the speed: the computed values are identical by construction",
          "The speed and the numerical result, because the loops run in a different order",
          "Only the output shape",
          "Nothing, unless you also change the compute definition",
        ]}
        answer={0}
        explain={<>That is the whole point of the algorithm/schedule split: a schedule is restricted to transformations that preserve the answer, so a tuner can try thousands of them without checking correctness.
          (Strictly, reordering a floating-point sum can change the last bits, the same way any parallel reduction does; the math is the same.)</>}
      />

      <h2>MLIR: a kit for building compilers</h2>
      <p>
        By 2018, every ML compiler team was rebuilding the same plumbing: a text format and parser for their IR, a verifier, a printer, a pass manager, a way to attach source locations for error messages,
        a way to lower to LLVM. <strong>MLIR</strong> (Multi-Level Intermediate Representation; Lattner et al., 2020, now part of the LLVM project) is that plumbing, built once. Its key idea is the
        <strong> dialect</strong>: a named set of operations and types. You never use &ldquo;the&rdquo; MLIR IR; you use a mix of dialects, and passes convert operations from one dialect to another, one level at a time.
      </p>
      <p>Here is our layer written in MLIR, using four dialects at once: <code>func</code> (functions), <code>arith</code> (scalar math), <code>tensor</code> (tensor values) and <code>linalg</code> (structured loop operations):</p>
      <Code title="the layer in MLIR: linalg on tensors">{MLIR_CODE}</Code>
      <p>
        Two things to notice. First, <code>linalg.matmul</code> is a named operation that still knows it is a matmul. Second, <code>linalg.generic</code> describes a loop nest without writing loops: the
        <code> indexing_maps</code> say that output <code>[i, j]</code> reads <code>mm[i, j]</code> and <code>b[j]</code>, and the little body says what to compute per element. This is the &ldquo;loop level that still remembers its meaning&rdquo;
        from the previous chapter. A tiling pass then rewrites it like this:
      </p>
      <Code title="after tiling: scf.for loops around the same named op">{MLIR_TILED}</Code>
      <p>
        The loop now belongs to the <code>scf</code> (structured control flow) dialect, and the matmul inside works on 512 × 32 slices, but it is <em>still</em> <code>linalg.matmul</code>, so a later pass can still
        recognise it and choose tensor-core instructions. Further passes convert tensors into memory buffers (<code>memref</code>, a step called <em>bufferization</em>), loops into <code>vector</code> operations
        or <code>gpu</code> kernels, and finally everything into the <code>llvm</code> or <code>nvvm</code> dialect, which becomes machine code. Each pass is small, testable and reusable by every project that uses those dialects.
      </p>

      <Figure title="Many front doors, one shared lower half" caption="Follow the flow from top to bottom. Notice that many projects enter at different points but share the lower half of the same road of dialects and passes.">
        <MlirDialects />
      </Figure>

      <p>
        Because the parts are shared, a lot of the ecosystem now runs on MLIR: <strong>StableHLO</strong> is an MLIR dialect; <strong>IREE</strong> is an end-to-end MLIR compiler and runtime targeting CPUs, GPUs and
        Vulkan devices; <strong>torch-mlir</strong> imports PyTorch programs; <strong>Triton&rsquo;s</strong> compiler lowers through its own MLIR dialects before LLVM; XLA uses MLIR internally for parts of its GPU code
        generation; Modular&rsquo;s <strong>Mojo</strong> language is built on it; and many NPU vendors build their compilers from MLIR pieces. MLIR&rsquo;s weakness is the flip side of its strength: it gives you
        excellent parts and no finished optimizer. Deciding <em>which</em> passes to run, in what order, with which tile sizes, is still the hard work each project does itself.
      </p>

      <Analogy title="Three kinds of kitchen">
        <p>
          XLA is a restaurant with a head chef who reads the whole night&rsquo;s menu before cooking anything, then plans every pan and burner for the evening; brilliant, but a surprise order means re-planning.
          TVM is a chef who writes each recipe once and then experiments with techniques on each new stove until a timer says which is fastest. MLIR is the kitchen-equipment catalogue: ovens, knives and
          standard pan sizes that any restaurant can buy, so new restaurants open faster. Where it breaks: real compilers mix these roles. XLA now uses MLIR parts, and TVM&rsquo;s IR borrows MLIR ideas.
        </p>
      </Analogy>

      <h2>Side by side</h2>
      <DataTable
        head={["", "XLA", "TVM", "MLIR"]}
        rows={[
          ["What it is", "End-to-end compiler", "End-to-end compiler with auto-tuning", "Infrastructure for building compilers"],
          ["Core idea", "Whole-program optimization", "Algorithm / schedule split, then search", "Dialects and progressive lowering"],
          ["Graph IR", "StableHLO / HLO", "Relax", "Any dialect you define (stablehlo, torch, tosa…)"],
          ["Loop IR", "Fused HLO, MLIR-based emitters", "TensorIR", "linalg, affine, scf, vector"],
          ["Shapes", "Static; bucket for serving", "Symbolic shapes in Relax", "Static or dynamic (? dims)"],
          ["Where you meet it", "JAX, TPUs, PyTorch/XLA", "MLC-LLM, edge devices, custom chips", "Inside Triton, IREE, StableHLO, vendor toolchains"],
          ["Main cost", "Recompiles on new shapes", "Hours of tuning per target", "You still build the optimizer"],
        ]}
      />
      <Callout kind="warn" title="The categories blur">
        Treat the table as each project&rsquo;s centre of gravity, not a hard boundary. XLA&rsquo;s graph IR is an MLIR dialect and its GPU backend generates Triton kernels; TVM has borrowed MLIR&rsquo;s ideas;
        PyTorch&rsquo;s own compiler, <code>torch.compile</code>, takes yet another route through Triton. When someone says &ldquo;we use MLIR&rdquo;, ask which dialects and whose passes.
      </Callout>

      <h3>Which one will you actually touch?</h3>
      <ul>
        <li><strong>Serving on TPUs, or writing JAX:</strong> XLA, whether you notice it or not. Learn to read <code>.compile().as_text()</code> and to control shapes.</li>
        <li><strong>Serving with PyTorch on GPUs:</strong> mostly <code>torch.compile</code> and Triton, covered in <em>torch.compile and Triton</em>.</li>
        <li><strong>Shipping to phones, browsers or unusual hardware:</strong> TVM (through MLC-LLM) or an MLIR-based stack such as IREE, or an exported format with a vendor runtime, covered in <em>Model formats and runtimes: ONNX, TensorRT, GGUF</em>.</li>
        <li><strong>Building a compiler for a new chip:</strong> MLIR, almost certainly.</li>
      </ul>

      <Picture>
        <p>
          Hold three images. XLA: one big lens over the whole program, which sees everything and so needs every shape fixed in advance. TVM: a recipe card plus a robot that tries cooking techniques on each new stove and remembers
          the fastest. MLIR: a box of standard, interlocking parts (dialects and passes) from which the other two kinds of compiler, and most new ones, are assembled.
        </p>
      </Picture>

      <Quiz
        q="A team serving a JAX model on TPUs sees latency spikes of several seconds, but only for the first request of certain batch sizes. What is the most likely cause, and fix?"
        choices={[
          "The TPU is overheating; add cooling",
          "Each new batch shape triggers a fresh XLA trace and compile; pad batches to a few fixed buckets and compile them at startup",
          "The KV cache is full; add memory",
          "XLA is falling back to the CPU; disable fusion",
        ]}
        answer={1}
        explain={<>XLA compiles one program per distinct shape. The first request at a new batch size pays the full compile; later ones hit the cache. Bucketing limits the number of shapes, and compiling all buckets during warm-up moves the cost out of the request path.</>}
      />

      <Recap
        items={[
          <>A shared IR turns N frameworks × M chips into N + M bridges, and a compiler can generate fused kernels that no library could pre-write.</>,
          <>XLA traces the whole program into StableHLO/HLO, optimizes it globally (fusion, layout, buffers, SPMD sharding) and emits code; the price is one compile per distinct shape, handled in serving by bucketing.</>,
          <>TVM separates what to compute from how; a schedule changes only speed, so auto-tuners (AutoTVM, Ansor, MetaSchedule) can search millions of schedules with a learned cost model and real measurements.</>,
          <>MLIR is infrastructure: dialects plus passes for progressive lowering; StableHLO, IREE, Triton and many vendor compilers are built on it.</>,
          <>The lines blur, so think of each as a centre of gravity: global view (XLA), search (TVM), shared parts (MLIR).</>,
        ]}
      />
      <p>Next: <em>What compilers speed up</em>, because you now know how these compilers are built, but not yet how much time and memory they save.</p>
    </>
  );
}
