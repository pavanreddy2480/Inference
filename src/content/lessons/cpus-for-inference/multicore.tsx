"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, Arrow, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term, Code,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const r1 = (v: number) => +v.toFixed(1);
const TT: Tone[] = ["clay", "blue", "sage", "ochre", "plum", "teal", "clay", "blue"];

/* ----------------------------------------------------------------------------
 * 1. Splitting a matrix-vector product across threads.
 * ------------------------------------------------------------------------- */
function SplitWork() {
  const [mode, setMode] = useState<"rows" | "cols">("rows");
  const [t, setT] = useState(4);
  const R = 8, C = 16, cell = 22;
  const mx = 90, my = 40;
  const owner = (r: number, c: number) => (mode === "rows" ? Math.floor((r * t) / R) : Math.floor((c * t) / C));
  const yx = mx + C * cell + 60;
  // Llama 3 8B MLP down projection: 4096 x 14336 BF16
  const mb = (4096 * 14336 * 2) / 1e6;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Split" value={mode} onChange={setMode} options={[{ value: "rows", label: "By output rows" }, { value: "cols", label: "By input columns" }]} />
        <Choice label="Threads" value={t} onChange={setT} options={[1, 2, 4, 8].map((v) => ({ value: v, label: String(v) }))} />
      </div>
      <Svg w={640} h={288} label="A weight matrix coloured by which thread reads each part, and the output vector it produces">
        <Label x={mx + (C * cell) / 2} y={my - 14} size={12} bold tone="ink">weight matrix W (rows = outputs)</Label>
        {Array.from({ length: R }).flatMap((_, r) => Array.from({ length: C }).map((_, c) => {
          const o = owner(r, c);
          return (
            <motion.rect key={`${r}-${c}`} x={mx + c * cell} y={my + r * cell} width={cell - 2} height={cell - 2} rx={3}
              initial={false} animate={{ fill: palette[TT[o]], fillOpacity: 0.2 + 0.4 * ((o % 2) ? 0.6 : 1) }} stroke={palette.line} strokeWidth={0.5} />
          );
        }))}
        <Label x={yx + 11} y={my - 14} size={12} bold tone="ink">y</Label>
        {Array.from({ length: R }).map((_, r) => {
          const o = Math.floor((r * t) / R);
          return (
            <g key={r}>
              <motion.rect x={yx} y={my + r * cell} width={cell - 2} height={cell - 2} rx={3} initial={false}
                animate={{ fill: mode === "rows" ? palette[TT[o]] : palette.sunken, fillOpacity: mode === "rows" ? 0.6 : 1 }} stroke={palette.line} strokeWidth={0.5} />
              {mode === "cols" && t > 1 && Array.from({ length: t }).map((_, k) => (
                <rect key={k} x={r1(yx + 28 + k * 11)} y={my + r * cell + 4} width={9} height={cell - 10} rx={2} fill={palette[TT[k]]} fillOpacity={0.6} />
              ))}
            </g>
          );
        })}
        <Label x={yx - 20} y={my + (R * cell) / 2 + 4} size={16} tone="ink">→</Label>
        {mode === "cols" && t > 1 && <Label x={yx + 30} y={my + R * cell + 16} anchor="start" size={11} tone="clay">{`${t} partial sums per output`}</Label>}
        <Label x={20} y={my + R * cell + 42} anchor="start" size={12} tone="ink">
          {mode === "rows"
            ? "Each thread owns whole rows, so it finishes its outputs alone. No thread waits for another until the layer ends."
            : t > 1 ? "Each thread owns a slice of every dot product. The partial sums must be added together: an extra sync step."
              : "With one thread there is nothing to split."}
        </Label>
        <Label x={20} y={my + R * cell + 62} anchor="start" size={11}>Toy 8×16 matrix. Colours show which thread reads each weight.</Label>
      </Svg>
      <Stats items={[["Real layer (Llama 3 8B MLP down)", `${mb.toFixed(0)} MB`], ["Weights each thread reads", `${(mb / t).toFixed(0)} MB`], ["Extra reduction step", mode === "cols" && t > 1 ? "yes" : "no"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Little's law: one core's bandwidth is set by misses in flight.
 * ------------------------------------------------------------------------- */
function LittlesLaw() {
  const [n, setN] = useState(16);
  const [lat, setLat] = useState(100);
  const bw = (n * 64) / lat; // GB/s (bytes per ns)
  const socket = 614;
  const W = 640, x1 = 110, x2 = 540, y = 70;
  const shown = Math.min(n, 48);
  return (
    <div>
      <Svg w={W} h={160} label="A core and DRAM connected by a pipe; dots are cache-line requests in flight">
        <Box x={10} y={40} w={90} h={60} label="core" sub="L1/L2 misses" tone="clay" fill />
        <Box x={x2 + 10} y={40} w={80} h={60} label="DRAM" tone="ochre" fill />
        <rect x={x1} y={y - 14} width={x2 - x1} height={28} rx={14} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: shown }).map((_, i) => {
          const len = x2 - x1 - 20;
          const x = x1 + 10 + ((i + 0.5) / shown) * len;
          return <motion.circle key={`${shown}-${i}`} cx={r1(x)} cy={y + (i % 2 ? 5 : -5)} r={4.5} fill={palette.ochre} fillOpacity={0.8} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.01 }} />;
        })}
        <Label x={(x1 + x2) / 2} y={y - 22} size={11}>{`${n} cache lines (64 B each) in flight`}</Label>
        <Label x={(x1 + x2) / 2} y={y + 34} size={11}>{`each takes about ${lat} ns to come back`}</Label>
        <Label x={W / 2} y={146} size={13} bold tone="ink">{`one core: ${n} × 64 B ÷ ${lat} ns ≈ ${bw.toFixed(1)} GB/s`}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Misses in flight" value={n} min={1} max={64} onChange={setN} />
        <Slider label="Memory latency" value={lat} min={60} max={160} step={5} onChange={setLat} format={(v) => `${v} ns`} />
      </div>
      <Stats items={[["One core", `${bw.toFixed(1)} GB/s`], ["Socket DRAM peak (12 × DDR5-6400)", `${socket} GB/s`], ["Cores needed to saturate it", `≈ ${Math.ceil(socket / bw)}`]]} />
      <p className="mt-2 text-center text-xs text-muted">Values are illustrative but typical: server cores keep a few dozen line requests outstanding (with prefetchers) at around 100 ns of DRAM latency.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Decode speed vs threads on real machines.
 * ------------------------------------------------------------------------- */
const MACHINES = [
  { id: "laptop", name: "Laptop", cores: 8, bw: 89.6, cap: 32, note: "dual-channel DDR5-5600 (89.6 GB/s), 32 GB" },
  { id: "m4max", name: "M4 Max", cores: 16, bw: 546, cap: 128, note: "Apple M4 Max: 546 GB/s unified memory, up to 128 GB" },
  { id: "epyc", name: "EPYC 9005", cores: 128, bw: 614, cap: 3000, note: "one socket, 12 × DDR5-6400 ≈ 614 GB/s" },
  { id: "xeon", name: "Xeon 6980P", cores: 128, bw: 845, cap: 3000, note: "one socket, 12 × MRDIMM-8800 ≈ 845 GB/s" },
];
const MODELS = [
  { id: "8q4", name: "8B, 4-bit", gb: (8.03 * 4.5) / 8 },
  { id: "8bf", name: "8B, BF16", gb: 8.03 * 2 },
  { id: "70q4", name: "70B, 4-bit", gb: (70.6 * 4.5) / 8 },
];

function DecodeScaling() {
  const [mid, setMid] = useState("epyc");
  const [model, setModel] = useState("8q4");
  const [per, setPer] = useState(12);
  const m = MACHINES.find((x) => x.id === mid)!;
  const md = MODELS.find((x) => x.id === model)!;
  const [th, setTh] = useState(16);
  const threads = Math.min(th, m.cores);
  const bwAt = (k: number) => Math.min(k * per, m.bw);
  const tok = (k: number) => bwAt(k) / md.gb;
  const fits = md.gb <= m.cap * 0.8;
  const W = 640, H = 250, L = 56, R = 18, T = 16, B = 44;
  const maxTok = m.bw / md.gb;
  const yMax = maxTok * 1.15;
  const X = (k: number) => r1(L + ((k - 1) / Math.max(1, m.cores - 1)) * (W - L - R));
  const Y = (v: number) => r1(T + (1 - v / yMax) * (H - T - B));
  const path = Array.from({ length: m.cores }, (_, i) => `${i ? "L" : "M"}${X(i + 1)},${Y(tok(i + 1))}`).join(" ");
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * maxTok);
  const sat = Math.ceil(m.bw / per);
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Machine" value={mid} onChange={setMid} options={MACHINES.map((x) => ({ value: x.id, label: x.name }))} />
        <Choice label="Model" value={model} onChange={setModel} options={MODELS.map((x) => ({ value: x.id, label: x.name }))} />
      </div>
      <Svg w={W} h={H} label="Decode tokens per second versus number of threads; it rises then flattens when memory bandwidth is saturated">
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v.toFixed(v < 10 ? 1 : 0)}</Label>
          </g>
        ))}
        {[1, Math.round(m.cores / 4), Math.round(m.cores / 2), Math.round((3 * m.cores) / 4), m.cores].map((v) => (
          <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v}</Label>
        ))}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>threads (one per core)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>tokens/s</text>
        <line x1={L} x2={W - R} y1={Y(maxTok)} y2={Y(maxTok)} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={W - R} y={Y(maxTok) - 6} anchor="end" size={11} tone="ochre">{`bandwidth ceiling: ${m.bw} GB/s ÷ ${md.gb.toFixed(1)} GB`}</Label>
        <path d={path} fill="none" stroke={palette.clay} strokeWidth={2.5} opacity={fits ? 1 : 0.3} />
        <motion.circle r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(threads), cy: Y(tok(threads)) }} />
        {!fits && <Label x={(L + W) / 2} y={(T + H - B) / 2} size={14} bold tone="clay">{`does not fit in ${m.cap} GB of memory`}</Label>}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Threads" value={threads} min={1} max={m.cores} onChange={setTh} />
        <Slider label="Bandwidth per core" value={per} min={4} max={120} onChange={setPer} format={(v) => `${v} GB/s`} />
      </div>
      <Stats items={[["Bandwidth in use", `${bwAt(threads).toFixed(0)} GB/s`], ["Decode speed (ceiling)", fits ? `${tok(threads).toFixed(1)} tok/s` : "n/a"], ["Threads that saturate DRAM", `≈ ${Math.min(sat, m.cores)}${sat > m.cores ? " (never)" : ""}`]]} />
      <p className="mt-2 text-center text-xs text-muted">{m.note}. 4-bit ≈ 4.5 bits per weight including scales. Peak bandwidths; real runs typically reach 60–80% of the ceiling.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Barriers: the slowest thread sets the pace.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

function Barriers() {
  const [t, setT] = useState(8);
  const [noisy, setNoisy] = useState(false);
  const phases = 3;
  const rnd = lcg(7 + t);
  const work = Array.from({ length: phases }, () => Array.from({ length: t }, () => 0.88 + 0.24 * rnd()));
  if (noisy) work[1][Math.min(2, t - 1)] += 0.9;
  const ends: number[] = [];
  let start = 0;
  const starts: number[] = [];
  for (let p = 0; p < phases; p++) { starts.push(start); start += Math.max(...work[p]); ends.push(start); }
  const total = start;
  const useful = work.flat().reduce((a, b) => a + b, 0);
  const eff = useful / (total * t);
  const W = 640, L = 70, R = 14, top = 28;
  const rh = Math.min(22, 176 / t);
  const scale = (W - L - R) / 4.35;
  const names = ["QKV matmul", "attention", "MLP"];
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Threads" value={t} onChange={setT} options={[4, 8, 16].map((v) => ({ value: v, label: String(v) }))} />
        <Choice label="Operating system" value={noisy ? "noisy" : "quiet"} onChange={(v) => setNoisy(v === "noisy")} options={[{ value: "quiet", label: "Quiet machine" }, { value: "noisy", label: "One thread gets interrupted" }]} />
      </div>
      <Svg w={W} h={top + t * rh + 50} label="Timeline of threads doing three pieces of work separated by barriers; idle time while waiting for the slowest thread">
        {starts.map((s, p) => (
          <Label key={p} x={r1(L + (s + (ends[p] - s) / 2) * scale)} y={top - 10} size={11} tone="ink">{names[p]}</Label>
        ))}
        {Array.from({ length: t }).map((_, i) => (
          <g key={i}>
            {rh >= 14 && <Label x={L - 8} y={top + i * rh + rh / 2 + 4} anchor="end" size={11}>{`thread ${i}`}</Label>}
            {work.map((wp, p) => (
              <g key={p}>
                <motion.rect initial={false} x={r1(L + starts[p] * scale)} y={r1(top + i * rh + 1)} height={r1(rh - 3)} rx={3}
                  animate={{ width: r1(wp[i] * scale) }} fill={palette.clay} fillOpacity={0.55} />
                <motion.rect initial={false} y={r1(top + i * rh + 1)} height={r1(rh - 3)} rx={3}
                  animate={{ x: r1(L + (starts[p] + wp[i]) * scale), width: r1(Math.max(0, (ends[p] - starts[p] - wp[i]) * scale)) }}
                  fill={palette.ochre} fillOpacity={0.25} stroke={palette.ochre} strokeDasharray="3 2" strokeWidth={0.6} />
              </g>
            ))}
          </g>
        ))}
        {rh < 14 && <Label x={L - 8} y={top + (t * rh) / 2 + 4} anchor="end" size={11}>{`${t} threads`}</Label>}
        {ends.map((e, p) => (
          <motion.line key={p} initial={false} animate={{ x1: r1(L + e * scale), x2: r1(L + e * scale) }} y1={top - 4} y2={top + t * rh} stroke={palette.plum} strokeWidth={2} />
        ))}
        <Label x={L} y={top + t * rh + 20} anchor="start" size={11}>clay = working · dashed ochre = waiting at the barrier (purple line) for the slowest thread</Label>
        <Label x={L} y={top + t * rh + 40} anchor="start" size={12} bold tone={eff > 0.85 ? "sage" : "clay"}>{`cores doing useful work: ${Math.round(eff * 100)}% of the time`}</Label>
      </Svg>
      <p className="mt-2 text-center text-xs text-muted">Illustrative timings with ±12% random variation per thread (seeded). Each thread gets an equal share of each operation.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. NUMA: where the memory lives.
 * ------------------------------------------------------------------------- */
const PLACEMENTS = [
  { id: "one", label: "All memory on socket 0", bw: 400, link: true, mem: [1, 0.15] },
  { id: "inter", label: "Interleaved", bw: 800, link: true, mem: [1, 1] },
  { id: "local", label: "One process per socket", bw: 1228, link: false, mem: [1, 1] },
];

function Numa() {
  const [pl, setPl] = useState("one");
  const p = PLACEMENTS.find((x) => x.id === pl)!;
  const gb = (70.6 * 4.5) / 8;
  return (
    <div>
      <Choice label="Placement" value={pl} onChange={setPl} options={PLACEMENTS.map((x) => ({ value: x.id, label: x.label }))} />
      <Svg w={640} h={250} label="Two sockets, each with its own cores and memory, joined by a slower link">
        {[0, 1].map((s) => (
          <g key={s}>
            <rect x={20 + s * 340} y={14} width={260} height={222} rx={14} fill={palette.sunken} stroke={palette.line} />
            <Label x={150 + s * 340} y={36} size={12} bold tone="ink">{`Socket ${s}`}</Label>
            {[0, 1, 2, 3].map((c) => <Box key={c} x={36 + s * 340 + c * 58} y={48} w={50} h={34} label={`cores`} tone={s ? "plum" : "blue"} fill size={11} />)}
            <Box x={36 + s * 340} y={96} w={228} h={30} label="shared L3" tone={s ? "plum" : "blue"} size={12} />
            <motion.g initial={false} animate={{ opacity: 0.3 + 0.7 * p.mem[s] }}>
              <Box x={56 + s * 340} y={170} w={188} h={52} label="local DRAM" sub={p.id === "one" && s === 1 ? "idle" : "≈ 614 GB/s"} tone="ochre" fill size={12} />
            </motion.g>
            <Arrow x1={150 + s * 340} y1={168} x2={150 + s * 340} y2={128} tone="ochre" active={p.mem[s] > 0.5} />
          </g>
        ))}
        <motion.g initial={false} animate={{ opacity: p.link ? 1 : 0.2 }}>
          <Arrow x1={282} y1={104} x2={356} y2={104} tone="clay" />
          <Arrow x1={356} y1={118} x2={282} y2={118} tone="clay" />
          <Label x={320} y={92} size={11} tone="clay" bold>link</Label>
          <Label x={320} y={142} size={11} tone="clay">slower, ~1.5–2×</Label>
          <Label x={320} y={156} size={11} tone="clay">the latency</Label>
        </motion.g>
      </Svg>
      <Stats items={[["Effective bandwidth", `≈ ${p.bw} GB/s`], ["70B 4-bit decode ceiling", `≈ ${(p.bw / gb).toFixed(0)} tok/s`], ["Cross-socket traffic", p.link ? "heavy" : "tiny (activations only)"]]} />
      <p className="mt-2 text-center text-xs text-muted">Illustrative model: 614 GB/s per socket, a socket-to-socket link assumed to carry 200 GB/s each way. Real link speeds vary by platform.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Chapter
 * ------------------------------------------------------------------------- */
export default function Chapter() {
  return (
    <>
      <p>
        A server CPU has up to 128 or even 192 cores. The last two chapters made one core fast and kept it fed. The natural next step is to use them all. Run llama.cpp on
        such a machine, though, and you may find that 32 threads generate tokens exactly as fast as 128, and that a two-socket server is slower than
        one socket. The cores are there. Something else is in charge.
      </p>
      <p>
        This chapter explains what. You already know the big idea of many cores and Amdahl&apos;s law from <em>Doing many things at once</em>. Here we go to
        the machine: how a layer is cut up between threads, why a single core cannot pull more than a trickle from memory, how many cores it takes to
        drain the memory system, why every thread waits for the slowest one, and why memory on a big server has an address <em>and</em> a location.
      </p>

      <h2>Cutting a layer into pieces</h2>
      <p>
        During decode, every layer is a matrix-vector product: a weight matrix <Tex>{"W"}</Tex> times one activation vector <Tex>{"x"}</Tex> (recall
        <em> Matrix times vector, or matrix times matrix?</em>). There are two natural ways to share it among threads. Give each thread a band of <strong>output rows</strong>,
        and it computes complete dot products on its own. Or give each thread a band of <strong>input columns</strong>, and every thread produces a partial
        sum for every output, which then have to be added together.
      </p>
      <Figure title="Split by rows and nobody has to talk" caption="Switch between the two splits and change the thread count. Notice that the row split needs no communication at all, while the column split adds a reduction step that grows with the thread count.">
        <SplitWork />
      </Figure>
      <p>
        Inference engines almost always split by output rows (or, for a matrix-matrix product, by blocks of output). Each thread reads a disjoint slice of
        the weights, so no two threads ever touch the same bytes, and the only coordination is at the end of each operation. Threads come from a
        <strong> thread pool</strong> created once at start-up: creating an operating-system thread costs tens of microseconds, far too much to pay for every
        matmul of every token.
      </p>
      <Code title="the row split in C with OpenMP">{`
// y = W x, with W stored row by row (rows x cols).
// OpenMP hands each thread a contiguous band of rows; the implicit
// barrier at the end of the loop is the only synchronisation.
#pragma omp parallel for schedule(static)
for (int r = 0; r < rows; r++) {
  float s = 0;
  for (int c = 0; c < cols; c++)       // vectorised in practice
    s += W[r * cols + c] * x[c];
  y[r] = s;
}`}</Code>

      <h2>One core cannot drain memory</h2>
      <p>
        Here is the surprise. A server socket with twelve DDR5-6400 channels can deliver about 12 × 6.4 × 10⁹ × 8 bytes ≈ <strong>614 GB/s</strong>. One core
        streaming through a weight matrix gets only a small fraction of that, often 10 to 20 GB/s. The reason is not the wires. It is how many requests the
        core can have <em>waiting</em> at once.
      </p>
      <p>
        Every cache miss is a request for one 64-byte line, and DRAM takes about 100 ns to answer. A core can only track a limited number of outstanding
        misses (it has a small table of <Term tip="Miss-handling slots, also called line fill buffers: each one tracks one cache line that has been requested from the next level but has not arrived yet. When all are busy, new misses must wait.">miss-handling slots</Term>,
        a dozen or two at L1, a few dozen more at L2 with the help of prefetchers). This is <strong>Little&apos;s law</strong>, the same rule that set the number of accumulators in <em>SIMD: one instruction, many numbers</em>:
      </p>
      <Tex block>{"\\text{bandwidth} = \\frac{\\text{bytes in flight}}{\\text{latency}} = \\frac{16 \\times 64\\ \\text{B}}{100\\ \\text{ns}} \\approx 10\\ \\text{GB/s}"}</Tex>
      <Figure title="It takes many cores to use all the memory" caption="Change the number of misses a core can keep in flight and the memory latency. Notice how many cores it takes before the socket's 614 GB/s is used up.">
        <LittlesLaw />
      </Figure>
      <Analogy title="A post office with a few pigeonholes">
        <p>
          Picture ordering parcels from a warehouse a fixed distance away. Each parcel takes the same time to arrive no matter how fast the roads are, and you
          only have sixteen pigeonholes to hold &ldquo;ordered, not yet arrived&rdquo; tickets. Your delivery rate is sixteen parcels per round trip, however
          wide the motorway is. To use the motorway fully you need more people ordering at once, which is exactly what extra cores are. The analogy is close:
          the pigeonholes are the miss-handling slots, the trip time is DRAM latency.
        </p>
      </Analogy>

      <h2>How decode scales with threads</h2>
      <p>
        Put those two facts together. Each thread adds roughly its own per-core bandwidth, until the threads together ask for more than the memory
        system can deliver. After that, extra threads only queue behind each other. Because decode reads every weight once per token (recall <em>Why decode
        is memory-bound</em>), its speed is capped by
      </p>
      <Tex block>{"\\text{tokens/s} \\;\\le\\; \\frac{\\text{memory bandwidth}}{\\text{bytes of weights}}"}</Tex>
      <p>
        Worked example: Llama 3 8B in a 4-bit format is about 8.03 × 10⁹ × 4.5 bits ≈ 4.5 GB. On a laptop with dual-channel DDR5-5600 (89.6 GB/s) the
        ceiling is about 20 tokens per second. On a 12-channel server socket at 614 GB/s it is about 136. In BF16 (16 GB) the same server manages at most
        about 38.
      </p>
      <Figure title="After a while, more threads do nothing" caption="Pick a machine and a model, then drag the thread count. Notice the knee: after a few dozen threads the curve goes flat, because the memory system is full, not the cores.">
        <DecodeScaling />
      </Figure>
      <p>
        Two consequences follow. First, on a big server, using all 128 cores for <em>decode</em> wastes most of them; engines often run decode with fewer
        threads, or serve several requests at once so that each weight read is shared by a batch (which, as you saw at the end of Part B, raises the arithmetic intensity). Second, <em>prefill</em> is different: it is compute-bound, so it keeps scaling with cores almost to the end. The same machine
        has two very different &ldquo;right&rdquo; thread counts for the two phases.
      </p>
      <Callout>
        On a CPU, decode speed is set by memory bandwidth divided by model size. Past the point where the cores saturate DRAM, more cores add nothing;
        fewer bytes per weight (quantization) and more memory channels are what make tokens come faster.
      </Callout>

      <h2>Everybody waits for the slowest thread</h2>
      <p>
        A transformer layer is a chain of operations: the next matmul needs the whole output of the previous one. So after each operation the threads meet at
        a <strong>barrier</strong>: nobody starts the next piece until everybody has finished this one. The time of each step is the time of the
        <em> slowest</em> thread, not the average.
      </p>
      <Figure title="Everyone waits for the slowest thread" caption="Toggle 'one thread gets interrupted'. Notice that one delayed thread makes every other thread idle for the whole delay. Then raise the thread count: the random spread wastes a bigger share as pieces get smaller.">
        <Barriers />
      </Figure>
      <p>
        This matters more than it looks. One decode token of Llama 3 8B passes through 32 layers with half a dozen synchronised operations each, so a few hundred
        barriers per token. If the whole token takes about 7 ms, each operation gets only tens of microseconds, and a single hiccup of the operating system
        (a timer interrupt, another process, a thread moved to a different core) can stall all threads. Practical rules that follow:
      </p>
      <ul>
        <li><strong>Pin threads to cores</strong> (for example with <code>OMP_PROC_BIND</code> or <code>taskset</code>) so they keep their caches and are not moved around.</li>
        <li><strong>Never use more threads than physical cores.</strong> Oversubscribed threads take turns, and the one that is off the CPU holds up the barrier.</li>
        <li>
          <strong>Hyper-threads rarely help.</strong> Two hardware threads on one core (SMT) share its FMA pipes and caches; for a tuned matmul that already
          fills the pipes, the second thread only competes. Inference servers usually run one thread per physical core.
        </li>
        <li><strong>Keep a core free</strong> for the operating system and the serving code on busy machines, so the interruptions land somewhere harmless.</li>
      </ul>

      <h2>NUMA: memory has a location</h2>
      <p>
        Big servers often have two sockets, and even a single large chip may be divided into regions. Each socket has its own memory channels. A core can read
        the other socket&apos;s memory, but the request crosses a socket-to-socket link that adds latency (often 1.5–2× local) and has much less bandwidth than
        the local channels. This is <strong>NUMA</strong>, non-uniform memory access. Intel calls the on-chip regions sub-NUMA clusters; AMD lets you split a
        socket into NUMA nodes with a setting called NPS.
      </p>

      <Picture3D scene="sockets" title="Two processors, two memories" caption="A simplified server board. Pick a core and follow the way to both groups of memory." />
      <p>
        On Linux, a page of memory is placed on the node of the thread that <strong>first touches</strong> it. If one thread loads the whole model, all of it
        lands on that thread&apos;s socket, and the other socket&apos;s cores must pull every byte across the link.
      </p>
      <Figure title="Keep the weights near the cores" caption="Try the three placements. Notice that the hardware is identical in all three; only where the weights live and which cores read them changes, and the decode ceiling moves by about 3×.">
        <Numa />
      </Figure>
      <Code title="keeping a process and its memory on one socket (Linux)">{`
# one inference process per socket, each with
# its own copy (or shard) of the weights
numactl --cpunodebind=0 --membind=0  ./server --threads 64 --port 8000 &
numactl --cpunodebind=1 --membind=1  ./server --threads 64 --port 8001 &`}</Code>
      <Picture>
        <p>
          Picture the chip as a set of desks, each with its own filing cabinet (the memory channels), all sharing one narrow corridor to the other wing. Work
          goes fast when every clerk reads from the cabinet beside them. The total speed is the sum of all the cabinets that are being read, so the job is to
          spread the files over every cabinet and to give each clerk the files next to them.
        </p>
      </Picture>

      <h2>A checklist for when it does not scale</h2>
      <p>Each trap in this chapter leaves its own mark. Match what you see to the cause:</p>
      <DataTable
        head={["Symptom", "Likely cause", "What to try"]}
        rows={[
          ["Tokens/s stops rising after ~16–32 threads", "DRAM bandwidth saturated", "Quantize; batch requests; use the spare cores for something else"],
          ["More threads makes it slower", "Oversubscription or hyper-threads", "One thread per physical core, pinned"],
          ["Two sockets slower than one", "Weights on one node, cross-socket reads", "One process per socket with numactl, or interleave"],
          ["Speed jumps around between runs", "Threads migrating, OS noise", "Pin threads, leave a core free"],
        ]}
      />

      <Quiz
        q="A single-socket server has 614 GB/s of memory bandwidth and each core can stream about 12 GB/s. You run 4-bit Llama 3 8B (about 4.5 GB) with 128 threads. Roughly what decode ceiling should you expect, and how many threads would reach it?"
        choices={["About 340 tok/s, needs all 128 threads", "About 136 tok/s, reached with about 52 threads", "About 136 tok/s, needs all 128 threads", "About 27 tok/s, reached with 1 thread"]}
        answer={1}
        explain="The ceiling is 614 ÷ 4.5 ≈ 136 tokens/s. 614 ÷ 12 ≈ 52 threads already ask for all the bandwidth; the other 76 add nothing for decode (though they help prefill)."
      />
      <Quiz
        q="A two-socket server runs one inference process across all cores, and the model is loaded by the main thread. Decode is slower than on one socket alone. Why?"
        choices={[
          "The second socket's cores are slower",
          "First touch put all the weights on socket 0, so half the cores read through the slow socket-to-socket link",
          "Two sockets have half the cache",
          "Amdahl's law limits two-socket scaling to 1×",
        ]}
        answer={1}
        explain="The page placement follows the first thread to touch the memory. All weights live on socket 0, socket 1's DRAM sits idle, and socket 1's cores fight over the narrow link. Running one process per socket with local memory fixes it."
      />

      <Recap items={[
        <>Split a layer by output rows: each thread reads its own weights and computes whole outputs, so the only coordination is a barrier at the end.</>,
        <>One core&apos;s bandwidth = misses in flight × 64 B ÷ latency, roughly 10–20 GB/s on servers, so it takes dozens of cores to drain a 614 GB/s socket.</>,
        <>Decode speed ≤ memory bandwidth ÷ weight bytes; past saturation, more threads do nothing, while prefill keeps scaling with cores.</>,
        <>Barriers make every step as slow as the slowest thread: pin threads, one per physical core, no oversubscription, little benefit from hyper-threads.</>,
        <>On NUMA machines memory has a location; first touch decides it. Keep each process&apos;s threads and weights on the same socket.</>,
      ]} />
      <p>Next: <em>Matrix units on CPUs: AMX and SME</em>, because prefill does keep scaling with arithmetic, and new CPUs have a much stronger engine for it.</p>
    </>
  );
}
