"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Svg, Label, DataTable, Code, Slider, Choice, Stats, Bars, Tex, Term,
  Analogy, Picture, Recap, Quiz, palette, type Tone,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* H100 SXM numbers. Capacities from NVIDIA docs; latencies from microbenchmarks of a Hopper GPU
 * (Luo et al., "Benchmarking and Dissecting the Nvidia Hopper GPU Architecture", 2024); register and shared-memory
 * bandwidths are computed from per-SM widths at ≈1.98 GHz. */
const LEVELS: { name: string; short: string; tone: Tone; size: string; total: number; lat: string; latNum: number; bw: string; bwNum: number; who: string; note: string }[] = [
  { name: "Registers", short: "Registers", tone: "clay", size: "256 KB per SM", total: 33.8e6, lat: "≈ 1 cycle (operand read)", latNum: 1, bw: "hundreds of TB/s (est.)", bwNum: 400e12, who: "one thread", note: "Each thread's private variables. Allocated by the compiler. A thread can use at most 255 registers; if a kernel needs more, values spill to slow local memory (which really lives in HBM, cached in L1)." },
  { name: "Shared memory / L1", short: "Shared / L1", tone: "ochre", size: "256 KB per SM (≤ 228 KB shared)", total: 33.8e6, lat: "≈ 30 cycles", latNum: 30, bw: "≈ 33 TB/s total (128 B per cycle per SM)", bwNum: 33e12, who: "threads of one block", note: "On-chip SRAM inside each SM. You choose how much is shared memory (a scratchpad you fill and read explicitly) and the rest acts as an automatic L1 cache. This is where tiles of a matrix are staged for reuse." },
  { name: "L2 cache", short: "L2", tone: "sage", size: "50 MB per GPU", total: 50e6, lat: "≈ 260 cycles", latNum: 260, bw: "a few times HBM (measured, varies)", bwNum: 7e12, who: "all SMs", note: "Shared by every SM and managed by hardware. All traffic to HBM passes through it. When many blocks read the same data at about the same time, L2 serves the repeats." },
  { name: "HBM (global memory)", short: "HBM", tone: "blue", size: "80 GB per GPU", total: 80e9, lat: "≈ 480 cycles", latNum: 480, bw: "3.35 TB/s", bwNum: 3.35e12, who: "all threads, all kernels", note: "Stacked DRAM next to the GPU die. Holds the weights, activations and KV cache. This is the bandwidth from *Why decode is memory-bound*: the one that sets the speed of LLM decode." },
  { name: "CPU memory (over PCIe 5)", short: "Host", tone: "muted" as Tone, size: "hundreds of GB", total: 512e9, lat: "microseconds", latNum: 3000, bw: "≈ 64 GB/s per direction (PCIe 5 x16)", bwNum: 64e9, who: "copied in explicitly", note: "Not part of the GPU, but the next stop down. Offloading weights or KV cache to host memory is possible but about 50 times slower than HBM." },
];

function LevelExplorer() {
  const [sel, setSel] = useState(1);
  const l = LEVELS[sel];
  return (
    <div>
      <Svg w={640} h={316} label="GPU memory hierarchy as a stack from registers at the top to CPU memory at the bottom; click a level">
        {LEVELS.map((v, i) => {
          const w = 280 + i * 70, on = sel === i;
          return (
            <g key={v.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
              <motion.rect x={320 - w / 2} y={10 + i * 56} width={w} height={48} rx={10} fill={palette[v.tone]} initial={false}
                animate={{ fillOpacity: on ? 0.38 : 0.12 }} stroke={palette[v.tone]} strokeWidth={on ? 2.5 : 1.2} />
              <Label x={320} y={30 + i * 56} size={13} tone="ink" bold>{v.name}</Label>
              <Label x={320} y={47 + i * 56} size={11}>{v.size} · {v.lat}</Label>
            </g>
          );
        })}
        <Label x={14} y={30} anchor="start" size={11} tone="clay" bold>small, fast,</Label>
        <Label x={14} y={45} anchor="start" size={11} tone="clay" bold>near the math</Label>
        <Label x={320} y={308} size={11} tone="blue" bold>↓ bigger, slower, farther from the math</Label>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <div className="mb-1 font-semibold text-ink">{l.name}</div>
        <div className="mb-1 text-xs text-muted">visible to: {l.who} · bandwidth: {l.bw}</div>
        {l.note.replace(/\*/g, "")}
      </div>
    </div>
  );
}

function LevelBars() {
  const [m, setM] = useState<"bw" | "size" | "lat">("bw");
  const items = LEVELS.slice(0, m === "lat" ? 4 : 5).map((l) => ({
    label: m === "bw" && (l.short === "Registers" || l.short === "L2") ? `${l.short} (rough estimate)` : l.short,
    tone: (l.tone === "muted" ? "teal" : l.tone) as Tone,
    value: m === "bw" ? l.bwNum : m === "size" ? l.total : l.latNum,
  }));
  const f = (v: number) => m === "bw" ? `${v >= 1e12 ? (v / 1e12).toFixed(v >= 1e14 ? 0 : 1) + " TB/s" : (v / 1e9).toFixed(0) + " GB/s"}` : m === "size" ? (v >= 1e9 ? `${(v / 1e9).toFixed(0)} GB` : `${(v / 1e6).toFixed(0)} MB`) : `${v.toLocaleString("en-US")} cycles`;
  return (
    <div>
      <Choice label="Compare" value={m} onChange={setM} options={[{ value: "bw", label: "Bandwidth" }, { value: "size", label: "Total capacity" }, { value: "lat", label: "Latency" }]} />
      <div className="mt-4" key={m}><Bars log items={items} format={f} /></div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Tiling: how big a tile, how much reuse, does it fit.
 * ------------------------------------------------------------------------- */
function TileCalc() {
  const [lt, setLt] = useState(5); // tile = 2^lt
  const T = 2 ** lt;
  const smemKB = (2 * T * T * 2 * 2) / 1024; // A and B tiles, FP16, double-buffered
  const fits = smemKB <= 227;
  const intensity = T / 2; // 2T^3 FLOPs per 4T^2 bytes
  const side = Math.min(T, 8), cs = 160 / side;
  const ar = Math.min(2, side - 1), ac = Math.min(5, side - 1), bc = Math.min(3, side - 1);
  const grid = (x0: number, kind: "a" | "b" | "c") => Array.from({ length: side * side }).map((_, k) => {
    const r = Math.floor(k / side), c = k % side;
    let tone: Tone = kind === "c" ? "clay" : "blue", op = 0.1;
    if (kind === "a" && r === ar && c === ac) op = 0.75;
    if (kind === "b" && r === ac && c === bc) { op = 0.75; tone = "ochre"; }
    if (kind === "c" && r === ar) op = 0.45;
    if (kind === "c" && c === bc) { op = r === ar ? 0.7 : 0.45; tone = r === ar ? "clay" : "ochre"; }
    if (kind === "c" && r === ar) tone = c === bc ? "clay" : "blue";
    return <rect key={kind + k} x={x0 + c * cs} y={30 + r * cs} width={cs - 2} height={cs - 2} rx={Math.min(3, cs / 6)} fill={palette[tone]} fillOpacity={op} />;
  });
  return (
    <div>
      <Svg w={640} h={236} label="An output tile of C computed from a tile of A and a tile of B; one element of A is reused by a whole row of C and one element of B by a whole column">
        <Label x={90} y={20} size={12} bold tone="ink">A tile</Label>
        {grid(10, "a")}
        <Label x={200} y={115} size={18} tone="muted">×</Label>
        <Label x={300} y={20} size={12} bold tone="ink">B tile</Label>
        {grid(220, "b")}
        <Label x={410} y={115} size={18} tone="muted">=</Label>
        <Label x={516} y={20} size={12} bold tone="ink">C tile</Label>
        {grid(436, "c")}
        <Label x={320} y={210} size={12} tone="ink">The blue A value feeds a whole row of C; the ochre B value feeds a whole column.</Label>
        <Label x={320} y={228} size={11}>{T > 8 ? `T = ${T}: drawn as 8 × 8 for legibility; each loaded value is used ${T} times` : `T = ${T}: each loaded value is used ${T} times`}</Label>
      </Svg>
      <div className="mt-3"><Slider label="Tile side T" value={lt} min={2} max={8} onChange={setLt} format={() => String(T)} /></div>
      <Stats items={[
        ["Reuse per loaded value", `${T}×`],
        ["Intensity vs. shared mem", `${intensity} FLOP/B`],
        ["Shared memory needed", `${smemKB >= 1 ? smemKB.toFixed(0) : smemKB.toFixed(2)} KB`],
        ["Fits in 227 KB?", fits ? "yes" : "no"],
      ]} />
      <p className="mt-3 text-center text-sm" style={{ color: fits ? palette.sage : palette.clay }}>
        {fits ? `Fits. Bytes fetched from outside the SM drop by ${T}× compared with reading every operand from memory.` : "Too big: two double-buffered FP16 tiles of this size do not fit in one SM's shared memory."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Bank conflicts.
 * ------------------------------------------------------------------------- */
const PATTERNS = [
  { id: "s1", label: "stride 1", addr: (t: number) => t, text: "Thread t reads word t. Every thread hits a different bank: one cycle." },
  { id: "s2", label: "stride 2", addr: (t: number) => 2 * t, text: "Thread t reads word 2t. Threads 0 and 16 both land in bank 0: a 2-way conflict, two cycles." },
  { id: "s32", label: "column of 32×32", addr: (t: number) => 32 * t, text: "Reading a column of a float[32][32] array: every element is 32 words apart, so all 32 threads hit bank 0. 32 cycles." },
  { id: "s33", label: "column, padded to 33", addr: (t: number) => 33 * t, text: "Declare the array as float[32][33]. One unused word per row shifts each row by one bank, and the column read is conflict-free again." },
  { id: "bc", label: "all same word", addr: (_: number) => 5, text: "All threads read the same word. The hardware broadcasts it: one cycle, no conflict. Conflicts need different words in the same bank." },
];
function Banks() {
  const [p, setP] = useState("s32");
  const pat = PATTERNS.find((x) => x.id === p)!;
  const addrs = Array.from({ length: 32 }, (_, t) => pat.addr(t));
  const perBank: Map<number, Set<number>> = new Map();
  addrs.forEach((a) => { const b = a % 32; if (!perBank.has(b)) perBank.set(b, new Set()); perBank.get(b)!.add(a); });
  const ways = Math.max(...Array.from(perBank.values()).map((s) => s.size));
  const cw = 19, x0 = 16;
  return (
    <div>
      <Choice value={p} onChange={setP} options={PATTERNS.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={640} h={200} label="Thirty-two threads at the top connected to thirty-two shared-memory banks at the bottom">
        <Label x={x0} y={16} anchor="start" size={11}>threads of one warp</Label>
        {addrs.map((a, t) => {
          const b = a % 32;
          const hot = (perBank.get(b)?.size ?? 1) > 1;
          return (
            <g key={t}>
              <rect x={x0 + t * cw} y={22} width={cw - 3} height={18} rx={3} fill={palette.clay} fillOpacity={0.4} />
              <motion.line x1={x0 + t * cw + 8} y1={41} initial={false} animate={{ x2: x0 + b * cw + 8 }} y2={138} stroke={hot ? palette.clay : palette.sage} strokeOpacity={hot ? 0.7 : 0.5} strokeWidth={1.2} />
            </g>
          );
        })}
        {Array.from({ length: 32 }).map((_, b) => {
          const n = perBank.get(b)?.size ?? 0;
          return (
            <g key={b}>
              <motion.rect x={x0 + b * cw} y={138} width={cw - 3} height={22} rx={3} initial={false}
                animate={{ fill: n > 1 ? palette.clay : n === 1 ? palette.sage : palette.sunken, fillOpacity: n > 1 ? 0.6 : n === 1 ? 0.35 : 1 }} stroke={palette.line} />
              {n > 1 && <text x={x0 + b * cw + 8} y={153} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{n}</text>}
            </g>
          );
        })}
        <Label x={x0} y={178} anchor="start" size={11}>32 banks (each 4 bytes wide; word w lives in bank w mod 32)</Label>
        <Label x={624} y={196} anchor="end" size={13} bold tone={ways > 1 ? "clay" : "sage"}>{ways === 1 ? "no conflict: 1 cycle" : `${ways}-way conflict: ${ways} cycles`}</Label>
      </Svg>
      <p className="mt-2 text-center text-sm text-soft">{pat.text}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Coalescing in 32-byte sectors.
 * ------------------------------------------------------------------------- */
function Coalesce() {
  const [ls, setLs] = useState(0);
  const [mis, setMis] = useState(false);
  const stride = 2 ** ls;
  const off = mis ? 4 : 0; // bytes
  const sectors = new Set<number>();
  for (let t = 0; t < 32; t++) sectors.add(Math.floor((off + t * stride * 4) / 32));
  const nSec = sectors.size;
  const eff = 128 / (nSec * 32);
  const list = Array.from(sectors).sort((a, b) => a - b);
  const cols = 32, cw = 19, x0 = 16;
  return (
    <div>
      <Svg w={640} h={190} label="Each of 32 threads reads a 4-byte float; the memory system fetches whole 32-byte sectors">
        <Label x={x0} y={16} anchor="start" size={11}>threads 0–31, each reading one 4-byte float</Label>
        {Array.from({ length: 32 }).map((_, t) => {
          const sec = Math.floor((off + t * stride * 4) / 32);
          const k = list.indexOf(sec);
          return (
            <g key={t}>
              <rect x={x0 + t * cw} y={22} width={cw - 3} height={18} rx={3} fill={palette.clay} fillOpacity={0.4} />
              <motion.line x1={x0 + t * cw + 8} y1={41} initial={false} animate={{ x2: x0 + Math.min(k, cols - 1) * cw + 8 }} y2={108} stroke={palette.muted} strokeOpacity={0.5} />
            </g>
          );
        })}
        {Array.from({ length: cols }).map((_, k) => (
          <motion.rect key={k} x={x0 + k * cw} y={108} width={cw - 3} height={24} rx={3} initial={false}
            animate={{ fill: k < nSec ? palette.ochre : palette.sunken, fillOpacity: k < nSec ? 0.55 : 1 }} stroke={palette.line} />
        ))}
        <Label x={x0} y={150} anchor="start" size={11}>32-byte sectors the memory system must fetch</Label>
        <Label x={624} y={176} anchor="end" size={13} bold tone={eff > 0.9 ? "sage" : "clay"}>{nSec} sectors = {nSec * 32} bytes fetched for 128 useful bytes ({(eff * 100).toFixed(0)}% used)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Stride (floats)" value={ls} min={0} max={5} onChange={setLs} format={() => String(stride)} />
        <Choice label="Start address" value={mis ? "m" : "a"} onChange={(v) => setMis(v === "m")} options={[{ value: "a", label: "aligned" }, { value: "m", label: "off by 4 bytes" }]} />
      </div>
      <Stats items={[["Useful bytes", "128"], ["Bytes moved", String(nSec * 32)], ["Effective HBM bandwidth", `${(3.35 * eff).toFixed(2)} TB/s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Little's law: bytes in flight decide achieved bandwidth.
 * ------------------------------------------------------------------------- */
function InFlight() {
  const [warps, setWarps] = useState(16);
  const [vec, setVec] = useState(4);
  const [ilp, setIlp] = useState(1);
  const lat = 480; // cycles
  const needPerSM = 12.8 * lat; // bytes per cycle per SM × latency
  const inflight = warps * 32 * vec * ilp;
  const frac = Math.min(1, inflight / needPerSM);
  const W = 560, L = 50;
  return (
    <div>
      <Svg w={640} h={140} label="A bar of bytes in flight per SM compared with the amount needed to keep HBM saturated">
        <Label x={L} y={20} anchor="start" size={12} bold tone="ink">Bytes in flight per SM</Label>
        <rect x={L} y={30} width={W} height={34} rx={6} fill={palette.sunken} />
        <motion.rect x={L} y={30} height={34} rx={6} fill={palette.ochre} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, Math.min(1.25, inflight / needPerSM) / 1.25 * W) }} />
        <line x1={L + W / 1.25} x2={L + W / 1.25} y1={24} y2={72} stroke={palette.plum} strokeWidth={2} strokeDasharray="4 3" />
        <Label x={L + W / 1.25} y={88} size={11} tone="plum" bold>needed ≈ {(needPerSM / 1024).toFixed(1)} KB</Label>
        <Label x={L} y={88} anchor="start" size={11}>{(inflight / 1024).toFixed(1)} KB</Label>
        <Label x={320} y={124} size={13} bold tone={frac >= 1 ? "sage" : "clay"}>achieved ≈ {(3.35 * frac).toFixed(2)} TB/s of 3.35 TB/s ({(frac * 100).toFixed(0)}%)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Warps per SM" value={warps} min={1} max={64} onChange={setWarps} />
        <Slider label="Bytes per load" value={Math.log2(vec)} min={2} max={4} onChange={(v) => setVec(2 ** v)} format={() => `${vec} B${vec === 16 ? " (float4)" : vec === 8 ? " (float2)" : " (float)"}`} />
        <Slider label="Loads in flight per thread" value={ilp} min={1} max={4} onChange={setIlp} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Does it fit in L2?
 * ------------------------------------------------------------------------- */
function FitsL2() {
  const items = [
    { label: "H100 L2 cache", value: 50e6, tone: "sage" as Tone },
    { label: "One 4096 × 4096 FP16 matrix (Llama 3 8B query projection)", value: 4096 * 4096 * 2, tone: "blue" as Tone },
    { label: "One Llama 3 8B layer, FP16 (≈ 218M params)", value: 218e6 * 2, tone: "blue" as Tone },
    { label: "KV cache, 1 sequence × 4,096 tokens, Llama 3 8B", value: 128 * 1024 * 4096, tone: "ochre" as Tone },
    { label: "Llama 3 8B weights, FP16", value: 16.06e9, tone: "clay" as Tone },
  ];
  return <Bars log items={items} format={(v) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)} GB` : `${(v / 1e6).toFixed(0)} MB`)} />;
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter, warps spent hundreds of cycles waiting for memory. So where should a number live, so that nobody has to wait long for it?
      </p>
      <p>
        Remember from <em>The roofline model</em> the H100&apos;s ridge point: about 989 TFLOP/s of BF16 arithmetic against 3.35 TB/s from HBM, so every byte that
        comes from HBM must be used in roughly 295 floating-point operations before the arithmetic becomes the bottleneck. A matrix multiplication can supply
        that much reuse in principle. But reuse has to happen <em>somewhere</em>: the reused numbers must sit in a memory that is close to the arithmetic,
        fast enough to feed it, and big enough to hold them.
      </p>
      <p>
        This chapter maps that &ldquo;somewhere&rdquo;. A GPU has four levels of memory with very different sizes, speeds and rules about who can see what.
        By the end you will know the real numbers for each, how to fill shared memory yourself, and the two access-pattern rules (banks and coalescing)
        that decide whether a kernel gets the bandwidth on the spec sheet or a fraction of it.
      </p>

      <h2>Four levels, a hundred-fold apart</h2>
      <p>
        You met the general idea in <em>Memory hierarchy and the von Neumann bottleneck</em>: small memories are fast, big ones are slow, so keep the data
        you are using close. The GPU version has a twist. Its closest levels are enormous by CPU standards, because each SM must hold the working data of
        up to 64 warps at once.
      </p>
      <p>
        Here is where those levels sit in a real chip. Registers and shared memory are inside the processor, the L2 cache runs across its middle, and HBM stands beside it in towers:
      </p>
      <Picture3D scene="hero" title="Where the memory sits in a real chip" caption="An H100-style chip with its front sliced off. Tap the numbers. Notice that the levels get larger and farther away as you move out from the processor." />
      <Figure title="Four levels of memory" caption="Click each level. Sizes are for an H100 SXM; latencies are microbenchmark measurements on a Hopper GPU and approximate. The bottom level is not on the GPU at all.">
        <LevelExplorer />
      </Figure>
      <Analogy title="Back in the kitchen">
        <p>
          Keep the kitchen from Part A, now with many cooking stations. A cook&apos;s <strong>hands</strong> are the registers: only that cook can use what is in them.
          Each station has a <strong>counter</strong> that its team (one block) shares and stocks on purpose: shared memory. The kitchen has one big <strong>walk-in fridge</strong> that all stations
          use, restocked automatically: the L2 cache. The <strong>warehouse</strong> down the road holds everything: HBM.
        </p>
        <p>
          The analogy fits one important rule: a team can only use its own counter. Blocks cannot see each other&apos;s shared memory (Hopper&apos;s clusters
          bend this rule a little, for neighbouring stations).
        </p>
      </Analogy>
      <Figure title="The fastest level is the smallest" caption="Switch between bandwidth, capacity and latency (log scales: each grid step is ×10). Notice that the levels trade places: the fastest level is the smallest, and the only level big enough for a model is the slowest on the GPU.">
        <LevelBars />
      </Figure>
      <p>
        Numbers with this many zeros are hard to feel, so here are three of the levels as cubes:
      </p>
      <Picture3D scene="sizes" title="The closest memory is only a speck" caption="The volumes are to scale. Compare the big cube with the red speck in front of it." />
      <DataTable
        head={["Level", "Who can see it", "Who manages it", "Lifetime"]}
        rows={[
          ["Registers", "one thread", "the compiler", "the thread"],
          ["Shared memory", "threads of one block", "you, explicitly", "the block"],
          ["L1 / L2 cache", "one SM / all SMs", "the hardware", "until evicted"],
          ["HBM (global)", "every thread of every kernel", "you (allocate and free)", "until freed"],
        ]}
      />
      <p className="text-sm">
        The register and shared-memory bandwidths are estimates from per-SM widths: shared memory delivers 128 bytes per cycle per SM, which across 132 SMs at about 2 GHz is roughly 33 TB/s, ten
        times HBM. Registers are wider still, because every arithmetic instruction reads two or three operands from them.
      </p>

      <h2>Shared memory: a scratchpad you fill yourself</h2>
      <p>
        A CPU cache decides by itself what to keep. GPU <strong>shared memory</strong> does not decide anything: it is a plain block of fast on-chip SRAM, and the
        kernel writes into it and reads from it explicitly. That sounds like extra work, and it is, but it gives you a guarantee a cache never can: the
        data you put there stays there until you are done with it.
      </p>
      <Code title="tiled matmul (the core loop, simplified)">{`
__shared__ float As[32][32], Bs[32][32];  // on-chip, per block

for (int k0 = 0; k0 < K; k0 += 32) {
    As[ty][tx] = A[row * K + k0 + tx];  // one element each
    Bs[ty][tx] = B[(k0 + ty) * N + col];
    __syncthreads();                    // whole tile loaded

    for (int k = 0; k < 32; ++k)        // reuse it 32 times
        acc += As[ty][k] * Bs[k][tx];
    __syncthreads();                    // before overwriting
}
`}</Code>
      <p>
        This is the tiling idea from <em>Matrix multiplication, the core operation</em>, made concrete. Here <code>ty</code> and <code>tx</code> are a thread&apos;s
        row and column inside its block. The 1,024 threads of a 32 × 32 block load a tile of
        <Tex>{"A"}</Tex> and a tile of <Tex>{"B"}</Tex> together, one element each, then wait at <code>__syncthreads()</code>, a barrier that no thread of the block
        passes until all have arrived. After that each thread reads 32 values of each tile from shared memory. Every element that came from outside the SM
        is used 32 times.
      </p>
      <Figure title="Bigger tiles reuse more" caption="Grow the tile. Reuse (and arithmetic intensity measured against the bytes that enter shared memory) grows with the tile side T, but so does the shared memory needed. Past T = 128 the tiles no longer fit if you keep two copies of each (one in use, one being loaded, which is called double buffering).">
        <TileCalc />
      </Figure>
      <p>
        Work the numbers for <Tex>{"T = 128"}</Tex> in FP16: one step loads two 128 × 128 tiles (64 KB) and does <Tex>{"2 \\times 128^3 \\approx 4.2"}</Tex> million
        FLOPs, an intensity of 64 FLOP per byte. That is still below the ridge of 295, and yet real GEMM kernels reach 70–80% of peak. The rest of the reuse
        comes from two places: <strong>registers</strong> (each thread keeps a small sub-tile of its results and operands there, reusing them again) and the
        <strong> L2 cache</strong> (neighbouring blocks read the same rows of <Tex>{"A"}</Tex> and columns of <Tex>{"B"}</Tex> at about the same time, so HBM sees each
        byte far fewer times than the shared-memory loads suggest). Good kernels tile at every level of the hierarchy, which <em>Making a matrix multiply fast</em> builds step by step.
      </p>

      <h2>Banks: shared memory&apos;s one rule</h2>
      <p>
        Shared memory serves a whole warp at once because it is split into 32 <strong>banks</strong>, each four bytes wide, that can work in parallel. Consecutive
        4-byte words go to consecutive banks, so word <Tex>{"w"}</Tex> lives in bank <Tex>{"w \\bmod 32"}</Tex>. If the 32 threads of a warp ask for words in 32
        different banks, all are served in one cycle. If several ask for <em>different</em> words in the <em>same</em> bank, the bank serves them one after another:
        a <strong>bank conflict</strong>.
      </p>
      <Figure title="Reading down a column hits one bank" caption="Pick an access pattern. Watch the lines bunch into one bank when a warp reads down a column, and spread out again when the row is padded by one word.">
        <Banks />
      </Figure>
      <p>
        The column case is the one that bites in practice: transposes and the <Tex>{"B"}</Tex> operand of a matmul read down columns. The one-word padding trick
        (<code>float tile[32][33]</code>) costs 3% more memory and removes the conflict entirely. Libraries also use <em>swizzled</em> layouts, which permute
        addresses with an XOR so that no padding is needed.
      </p>

      <h2>L2: the cache all SMs share</h2>
      <p>
        Every byte travelling between the SMs and HBM passes through the 50 MB L2 cache. It is shared by all 132 SMs, so it catches data that several blocks need
        at about the same time, like the tiles of a matmul that neighbouring blocks share. For inference, though, the sizes tell a clear story.
      </p>
      <Figure title="One matrix may fit, a model never does" caption="Sizes on a log scale against the H100's 50 MB L2. A single weight matrix can fit; a whole layer, a long KV cache and the model cannot.">
        <FitsL2 />
      </Figure>
      <p>
        Decode reads every weight once per step, and all the weights together are over 300 times bigger than L2, so by the time the next step comes round the cache
        holds something else. That is why decode speed is set by HBM bandwidth, as <em>Why decode is memory-bound</em> showed, and why no cache trick rescues it. L2 matters
        most <em>within</em> a kernel: for sharing tiles between blocks, and for small tensors that several kernels in a row touch. Hopper also lets software mark a region
        of memory as <Term tip="An access-policy window: CUDA lets you ask the L2 to prefer keeping a given address range, for example a small tensor reused by many kernels.">persisting</Term> in L2.
      </p>
      <h2>Coalescing: the rule for reading HBM</h2>
      <p>
        So most bytes must come from HBM, which programmers call <strong>global memory</strong>. It has its own rule. The memory system never fetches a single float; it moves data in aligned 32-byte <strong>sectors</strong> (four sectors make a
        128-byte cache line). When a warp issues a load, the hardware collects the 32 addresses and fetches every sector that any of them touches. If the 32 threads
        read 32 consecutive floats, that is exactly 128 bytes in 4 sectors, and nothing is wasted. This merging is called <strong>coalescing</strong>.
      </p>
      <Figure title="Scattered threads waste the bus" caption="Increase the stride between neighbouring threads, then try a misaligned start. Notice that from stride 8 on, every thread drags in a whole 32-byte sector for one 4-byte float, and the effective bandwidth falls to an eighth of the peak.">
        <Coalesce />
      </Figure>
      <p>
        The practical rule: <strong>make consecutive threads read consecutive addresses.</strong> For a row-major matrix, that means the thread index should run
        along a row, not down a column. When the algorithm needs column access, load a tile with coalesced row reads into shared memory first, then read the
        columns from there (minding the banks). Wider loads help too: a thread that loads a <code>float4</code> (16 bytes) moves four times the data with the same number of instructions.
      </p>
      <Callout>
        The bandwidth on the spec sheet is only reachable with coalesced, aligned access. A strided or scattered pattern can turn 3.35 TB/s into less than half a terabyte per second
        without changing a single arithmetic instruction. In memory-bound inference kernels, the data layout often matters more than anything else.
      </Callout>

      <h2>Keeping enough bytes on their way</h2>
      <p>
        Coalescing makes each request efficient. There is a second condition: there must be <em>enough</em> requests outstanding. This is <strong>Little&apos;s law</strong>,
        a rule from queueing theory: the amount of work in a pipeline equals its throughput times its latency. To stream 3.35 TB/s through a memory with about 480 cycles of latency,
        the GPU must have <Tex>{"\\text{bandwidth} \\times \\text{latency}"}</Tex> bytes on their way at every moment.
      </p>
      <p>
        Per SM, at about 2 GHz: <Tex>{"3.35\\,\\text{TB/s} \\div 132 \\div 1.98\\,\\text{GHz} \\approx 12.8"}</Tex> bytes per cycle, times 480 cycles, is about
        <strong> 6 KB</strong> in flight per SM. If every thread loads one 4-byte float and then waits for it, that needs 1,536 threads, 48 warps per SM.
      </p>
      <Figure title="Enough requests keep the memory busy" caption="Start at 16 warps with 4-byte loads: only a third of the bandwidth. Then either add warps, or switch to 16-byte loads, or let each thread issue several loads before waiting. Each route reaches full bandwidth with a different number of warps.">
        <InFlight />
      </Figure>
      <p>
        This is the same latency-hiding story as in <em>SIMT, warps and SMs</em>, now counted in bytes instead of instructions. It is why memory-bound kernels use wide loads
        and ask for several numbers before they need the first one. It also raises a question for the next chapter: how many warps can you actually fit on an SM?
      </p>

      <Picture>
        <p>
          Picture a pyramid of four floors. HBM at the bottom holds everything and streams it upward at 3.35 TB/s, through a shared L2 floor, into 132 private rooms
          (SMs), each with a 256 KB counter of shared memory and a 256 KB wall of registers. Good kernels carry each number up once, then use it as many times as possible
          on the top floors before letting it go.
        </p>
      </Picture>
      <Callout kind="warn" title="Simplifications">
        Latencies here are typical measured values without contention; under heavy load they grow. L1 sits beside shared memory in the same SRAM and also caches
        global loads; a few small special-purpose caches are left out. Exact bandwidths of L2 and the register file are not published, so treat those as estimates.
      </Callout>

      <Quiz
        q="A warp reads a float[32][32] tile in shared memory down a column (thread t reads tile[t][5]). How long does the read take, and what is the usual fix?"
        choices={[
          "1 cycle; nothing to fix",
          "2 cycles; use float2",
          "About 32 cycles, because all 32 words are in the same bank; pad the rows to 33 floats",
          "About 32 cycles, because shared memory is slow; move the tile to registers",
        ]}
        answer={2}
        explain="Each row is 32 words, so tile[t][5] is word 32t + 5, which is always bank 5. All 32 threads queue at one bank. With 33 floats per row, the word is 33t + 5, which lands in bank (t + 5) mod 32: all different."
      />
      <Quiz
        q="A memory-bound kernel reaches only 40% of HBM bandwidth. Its accesses are coalesced. Which change is most likely to help?"
        choices={[
          "Use more registers per thread to cache values",
          "Have each thread load 16 bytes (float4) or issue several independent loads before using them",
          "Add more arithmetic per byte",
          "Use a smaller block size",
        ]}
        answer={1}
        explain="With coalescing already fine, the likely problem is too few bytes in flight (Little's law). Wider loads or more independent loads per thread raise the bytes in flight without needing more warps."
      />

      <Recap items={[
        <>A GPU has registers (per thread), shared memory and L1 (per SM), L2 (whole GPU) and HBM (off-chip). On an H100 they span roughly 1, 30, 260 and 480 cycles.</>,
        <>Shared memory is a programmer-managed scratchpad: load a tile once, <code>__syncthreads()</code>, then reuse it many times. Tile side = reuse factor.</>,
        <>Shared memory has 32 banks; different words in the same bank serialise. Padding or swizzling fixes column access.</>,
        <>HBM is read in 32-byte sectors; consecutive threads must read consecutive addresses (coalescing) to get the rated bandwidth.</>,
        <>To saturate HBM you need about bandwidth × latency ≈ 6 KB in flight per SM: many warps, wide loads, or several loads per thread.</>,
      ]} />
      <p>Next: <em>Occupancy and divergence</em>, because hiding the wait needs many warps, and we have not yet asked how many an SM can hold.</p>
    </>
  );
}
