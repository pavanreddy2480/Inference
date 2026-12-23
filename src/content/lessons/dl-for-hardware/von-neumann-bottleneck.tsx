"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Svg, Box, Label, Slider, Tex, DataTable, palette, fmt,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. The von Neumann machine: one shared road between processor and memory.
 * ------------------------------------------------------------------------- */
function VonNeumann() {
  const [n, btn] = usePlay();
  const items: { t: string; tone: Tone; dir: 1 | -1 }[] = [
    { t: "instr", tone: "plum", dir: 1 }, { t: "w", tone: "blue", dir: 1 }, { t: "x", tone: "blue", dir: 1 },
    { t: "instr", tone: "plum", dir: 1 }, { t: "y", tone: "sage", dir: -1 }, { t: "instr", tone: "plum", dir: 1 },
  ];
  return (
    <div>
      <Svg w={660} h={220} label="Processor and memory connected by one bus. Instructions and data take turns on the same road.">
        <Box x={20} y={50} w={180} h={110} label="Processor" sub="ALU + registers" tone="clay" fill />
        <Box x={460} y={30} w={180} h={150} label="Memory" sub="program + data, together" tone="blue" fill />
        <rect x={200} y={92} width={260} height={26} rx={6} fill={palette.sunken} stroke={palette.line} />
        <Label x={330} y={142} size={12} bold>one bus: a single road</Label>
        <Label x={330} y={160} size={11}>instructions and data share it, one at a time</Label>
        {n > 0 && items.map((it, i) => (
          <motion.g key={`${n}-${i}`} initial={{ x: it.dir === 1 ? 230 : 0, opacity: 0 }}
            animate={{ x: it.dir === 1 ? 0 : 230, opacity: [0, 1, 1, 0] }} transition={{ duration: 1.1, delay: i * 0.75, ease: "linear" }}>
            <rect x={212} y={96} width={36} height={18} rx={9} fill={palette[it.tone]} fillOpacity={0.35} stroke={palette[it.tone]} />
            <text x={230} y={109} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{it.t}</text>
          </motion.g>
        ))}
        <Label x={330} y={200} size={11}>purple: instructions · blue: data in · green: results out</Label>
      </Svg>
      <div className="mt-2 font-sans">{btn}</div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. A fast chef waiting at a slow door: compute vs bandwidth timeline.
 * ------------------------------------------------------------------------- */
function WaitingChef() {
  const [reuse, setReuse] = useState(1);
  // H100-ish: 989 TFLOP/s dense BF16, 3.35 TB/s. Per 2-byte value: time to fetch vs time to use it `reuse` times (2 FLOPs per use).
  const P = 989e12, B = 3.35e12;
  const tFetch = 2 / B; // seconds per value
  const tMath = (2 * reuse) / P;
  const busy = Math.min(1, tMath / tFetch);
  const W = 620, L = 110, R = 20, span = W - L - R;
  const unit = span / 4; // show 4 fetches
  const mathW = Math.min(unit, unit * (tMath / tFetch));
  return (
    <div>
      <Svg w={W} h={160} label="Timeline: memory delivers one value per slot; the ALU finishes its work on that value in a sliver of the slot and then waits">
        <Label x={L - 10} y={50} anchor="end" size={12} tone="ink" bold>memory</Label>
        <Label x={L - 10} y={104} anchor="end" size={12} tone="ink" bold>ALU</Label>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect x={L + i * unit + 2} y={34} width={unit - 4} height={26} rx={5} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
            <text x={L + i * unit + unit / 2} y={51} textAnchor="middle" fontSize={11} fill={palette.ink}>fetch 1 value</text>
            <rect x={L + i * unit + 2} y={88} width={unit - 4} height={26} rx={5} fill={palette.sunken} stroke={palette.line} />
            <motion.rect x={L + i * unit + 2} y={88} height={26} rx={5} fill={palette.clay} fillOpacity={0.6} animate={{ width: Math.max(2, mathW - 4) }} />
            {mathW < unit * 0.6 && <text x={L + i * unit + unit / 2 + mathW / 2} y={105} textAnchor="middle" fontSize={11} fill={palette.muted}>waiting…</text>}
          </g>
        ))}
        <Label x={W / 2 + 40} y={145} size={12}>ALU busy {(busy * 100).toFixed(busy < 0.1 ? 2 : 0)}% of the time</Label>
      </Svg>
      <Slider label="Uses of each value" value={Math.log2(reuse)} min={0} max={10} onChange={(v) => setReuse(2 ** v)} format={() => `${reuse}×`} />
      <p className="mt-2 text-center text-xs text-muted">H100-class numbers: about 990 TFLOP/s of BF16 math, about 3.35 TB/s from memory. The ALU only catches up at roughly 300 uses per value.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. The memory hierarchy, clickable, for a CPU and a GPU.
 * ------------------------------------------------------------------------- */
type Lvl = { n: string; size: string; lat: string; bw: string; note: string; tone: Tone };
const CPU_LV: Lvl[] = [
  { n: "Registers", size: "a few KB per core", lat: "< 1 ns (same tick)", bw: "huge", note: "Operands the ALU is using right now.", tone: "clay" },
  { n: "L1 cache", size: "~48 KB data per core", lat: "~1 ns (4–5 ticks)", bw: "hundreds of GB/s per core", note: "Tiny, private to each core, built from fast SRAM.", tone: "ochre" },
  { n: "L2 cache", size: "~1–2 MB per core", lat: "~3–4 ns", bw: "~100+ GB/s per core", note: "Larger, still private to a core.", tone: "sage" },
  { n: "L3 cache", size: "~32–128 MB, shared", lat: "~10–15 ns", bw: "shared by all cores", note: "Shared by all cores on the chip.", tone: "teal" },
  { n: "DRAM (DDR5)", size: "16–256 GB", lat: "~80–100 ns", bw: "~60–100 GB/s (desktop)", note: "Main memory on separate chips (DIMMs) on the motherboard.", tone: "blue" },
  { n: "SSD", size: "1–8 TB", lat: "~50–100 µs", bw: "~7–14 GB/s (NVMe)", note: "Storage: survives power off. Models are loaded from here once.", tone: "plum" },
];
const GPU_LV: Lvl[] = [
  { n: "Registers", size: "256 KB per SM (33 MB total)", lat: "same tick", bw: "huge", note: "Each of the 132 SMs (GPU cores) has its own big register file.", tone: "clay" },
  { n: "L1 / shared memory", size: "256 KB per SM", lat: "~tens of ticks", bw: "tens of TB/s total", note: "Programmer-controlled scratchpad plus cache, inside each SM.", tone: "ochre" },
  { n: "L2 cache", size: "50 MB, shared", lat: "~hundreds of ticks", bw: "several TB/s", note: "Shared by all SMs.", tone: "sage" },
  { n: "HBM3", size: "80 GB", lat: "~500+ ns", bw: "3.35 TB/s", note: "Stacks of DRAM placed right beside the GPU die in the same package.", tone: "blue" },
  { n: "CPU memory over PCIe", size: "up to TBs", lat: "~µs", bw: "~64 GB/s (PCIe 5 x16)", note: "Host memory. Reachable, but ~50× slower than HBM.", tone: "plum" },
];

function Hierarchy() {
  const [which, setWhich] = useState<"cpu" | "gpu">("gpu");
  const [sel, setSel] = useState(3);
  const lv = which === "cpu" ? CPU_LV : GPU_LV;
  const s = Math.min(sel, lv.length - 1);
  const W = 640, top = 20, rowH = 40;
  return (
    <div>
      <Choice value={which} onChange={(v) => { setWhich(v); setSel(v === "cpu" ? 4 : 3); }}
        options={[{ value: "cpu", label: "Desktop CPU" }, { value: "gpu", label: "H100 GPU" }]} />
      <Svg w={W} h={top + lv.length * rowH + 30} label="Memory hierarchy drawn as a pyramid: small and fast at the top, big and slow at the bottom. Click a level.">
        {lv.map((l, i) => {
          const wdt = 140 + (i / (lv.length - 1)) * 330;
          const x = 240 - wdt / 2;
          return (
            <g key={l.n} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
              <motion.rect x={x} y={top + i * rowH} width={wdt} height={rowH - 6} rx={8} stroke={palette[l.tone]} strokeWidth={i === s ? 2.5 : 1.5}
                animate={{ fill: palette[l.tone], fillOpacity: i === s ? 0.35 : 0.12 }} />
              <text x={x + wdt / 2} y={top + i * rowH + 22} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{l.n}</text>
            </g>
          );
        })}
        <Label x={580} y={top + 18} size={12} tone="clay" bold>smaller, faster,</Label>
        <Label x={580} y={top + 34} size={12} tone="clay" bold>closer to the ALU</Label>
        <Label x={580} y={top + (lv.length - 1) * rowH + 6} size={12} tone="blue" bold>bigger, slower,</Label>
        <Label x={580} y={top + (lv.length - 1) * rowH + 22} size={12} tone="blue" bold>farther away</Label>
        <line x1={580} y1={top + 44} x2={580} y2={top + (lv.length - 1) * rowH - 12} stroke={palette.muted} strokeWidth={1.5} markerEnd="url(#arrow)" />
        <Label x={240} y={top + lv.length * rowH + 18} size={11}>width ≈ capacity (not to scale: the real range is about a billion to one)</Label>
      </Svg>
      <div className="mt-2 rounded-xl bg-sunken p-4 font-sans text-sm">
        <div className="font-semibold" style={{ color: palette[lv[s].tone] }}>{lv[s].n}</div>
        <div className="mt-1 text-soft">{lv[s].note}</div>
      </div>
      <Stats items={[["Size", lv[s].size], ["Latency", lv[s].lat], ["Bandwidth", lv[s].bw]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Human time scale.
 * ------------------------------------------------------------------------- */
const HUMAN = [
  { n: "Register", ns: 0.3, h: "0.3 s: a blink", tone: "clay" as Tone },
  { n: "L1 cache", ns: 1, h: "1 s: grab from the counter", tone: "ochre" as Tone },
  { n: "L2 cache", ns: 4, h: "4 s: reach into a drawer", tone: "sage" as Tone },
  { n: "L3 cache", ns: 12, h: "12 s: walk to the shelf", tone: "teal" as Tone },
  { n: "DRAM", ns: 90, h: "1.5 min: go to the pantry", tone: "blue" as Tone },
  { n: "NVMe SSD", ns: 80000, h: "~1 day: drive to another city", tone: "plum" as Tone },
  { n: "Spinning hard disk", ns: 8e6, h: "~3 months: a long voyage", tone: "muted" as Tone },
];
function HumanTime() {
  return (
    <Bars log format={(v) => (v < 1000 ? `${v} ns` : v < 1e6 ? `${(v / 1000).toFixed(0)} µs` : `${(v / 1e6).toFixed(0)} ms`)}
      items={HUMAN.map((h) => ({ label: h.n, value: h.ns, tone: h.tone === "muted" ? "plum" : h.tone, note: `If 1 ns were 1 second → ${h.h}` }))} />
  );
}

/* ----------------------------------------------------------------------------
 * 5. Energy per operation (Horowitz 45 nm, ratios).
 * ------------------------------------------------------------------------- */
const OPS = [
  { n: "8-bit integer add", pj: 0.03, tone: "sage" as Tone },
  { n: "32-bit integer add", pj: 0.1, tone: "sage" as Tone },
  { n: "16-bit float multiply", pj: 1.1, tone: "sage" as Tone },
  { n: "32-bit float multiply", pj: 3.7, tone: "sage" as Tone },
  { n: "32-bit read, small on-chip SRAM (8 KB)", pj: 5, tone: "ochre" as Tone },
  { n: "32-bit read, large on-chip SRAM (~1 MB)", pj: 50, tone: "ochre" as Tone },
  { n: "32-bit read, off-chip DRAM", pj: 640, tone: "clay" as Tone },
];

function ReuseEnergy() {
  const [reuse, setReuse] = useState(1);
  const dram = 640 / 2; // per 16-bit value, rough
  const compute = 1.1 + 0.4; // 16-bit multiply + add, rough
  const move = dram / reuse;
  const total = compute + move;
  return (
    <div className="font-sans">
      <Slider label="Uses per DRAM fetch" value={Math.log2(reuse)} min={0} max={10} onChange={(v) => setReuse(2 ** v)} format={() => `${reuse}×`} />
      <div className="mt-4 flex h-8 overflow-hidden rounded-lg">
        <motion.div animate={{ width: `${(compute / total) * 100}%` }} style={{ background: palette.sage, opacity: 0.75 }} />
        <motion.div animate={{ width: `${(move / total) * 100}%` }} style={{ background: palette.clay, opacity: 0.75 }} />
      </div>
      <div className="mt-2 flex justify-between text-xs text-soft">
        <span style={{ color: palette.sage }}>arithmetic {compute.toFixed(1)} pJ</span>
        <span style={{ color: palette.clay }}>data movement {move.toFixed(1)} pJ per use</span>
      </div>
      <p className="mt-3 text-center text-sm text-soft">
        Moving data costs <span className="font-mono text-ink">{(move / compute).toFixed(move / compute < 1 ? 2 : 0)}×</span> the energy of the math
        {move > compute ? "." : ". Now the arithmetic dominates."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. A tiny cache simulator: 4 slots, lines of 4 values.
 * ------------------------------------------------------------------------- */
type Pattern = "sequential" | "reuse" | "random";
const LINE = 4, SLOTS = 4, N = 24;
function accesses(p: Pattern): number[] {
  if (p === "sequential") return Array.from({ length: N }, (_, i) => i);
  if (p === "reuse") return Array.from({ length: N }, (_, i) => [0, 1, 2, 3, 4, 5][i % 6]);
  // deterministic "random" spread over 64 addresses
  return Array.from({ length: N }, (_, i) => (i * 37 + 11) % 64);
}
function simulate(addrs: number[]) {
  const cache: number[] = []; // LRU list of line ids
  return addrs.map((a) => {
    const line = Math.floor(a / LINE);
    const k = cache.indexOf(line);
    const hit = k >= 0;
    if (hit) cache.splice(k, 1);
    else if (cache.length >= SLOTS) cache.shift();
    cache.push(line);
    return { a, line, hit, cache: [...cache] };
  });
}

function CacheSim() {
  const [p, setP] = useState<Pattern>("sequential");
  const [t, setT] = useState(N);
  const trace = simulate(accesses(p));
  const now = trace[Math.max(0, t - 1)];
  const shown = trace.slice(0, t);
  const hits = shown.filter((x) => x.hit).length;
  const cellW = 22, x0 = 20, y0 = 40;
  return (
    <div>
      <Choice value={p} onChange={(v) => { setP(v); setT(N); }} options={[
        { value: "sequential", label: "Walk an array in order" },
        { value: "reuse", label: "Reuse the same few values" },
        { value: "random", label: "Jump around randomly" },
      ]} />
      <Svg w={660} h={230} label="Memory addresses grouped into cache lines; the cache holds four lines. Each access is a hit if its line is already in the cache.">
        <Label x={x0} y={y0 - 14} anchor="start" size={12} bold tone="ink">memory (64 values, grouped into lines of 4)</Label>
        {Array.from({ length: 64 }).map((_, a) => {
          const line = Math.floor(a / LINE);
          const inCache = now.cache.includes(line);
          const isNow = t > 0 && now.a === a;
          return (
            <motion.rect key={a} x={x0 + (a % 32) * (cellW - 3) + Math.floor((a % 32) / LINE) * 4} y={y0 + Math.floor(a / 32) * 26} width={cellW - 6} height={20} rx={3}
              stroke={isNow ? palette.ink : palette.line} strokeWidth={isNow ? 2 : 0.8}
              animate={{ fill: isNow ? (now.hit ? palette.sage : palette.clay) : inCache ? palette.ochre : palette.sunken, fillOpacity: isNow ? 0.8 : inCache ? 0.35 : 1 }} />
          );
        })}
        <Label x={x0} y={y0 + 76} anchor="start" size={12} bold tone="ink">cache (4 line slots)</Label>
        {Array.from({ length: SLOTS }).map((_, k) => {
          const line = now.cache[k];
          return (
            <g key={k}>
              <rect x={x0 + k * 120} y={y0 + 86} width={108} height={30} rx={6} fill={line !== undefined ? palette.ochre : palette.card} fillOpacity={line !== undefined ? 0.25 : 1} stroke={palette.ochre} />
              <text x={x0 + k * 120 + 54} y={y0 + 106} textAnchor="middle" fontSize={12} fill={palette.ink}>{line !== undefined ? `values ${line * LINE}–${line * LINE + 3}` : "empty"}</text>
            </g>
          );
        })}
        <Label x={x0} y={y0 + 146} anchor="start" size={12} bold tone="ink">access history</Label>
        {shown.map((x, i) => (
          <g key={i}>
            <rect x={x0 + i * 26} y={y0 + 156} width={22} height={22} rx={4} fill={x.hit ? palette.sage : palette.clay} fillOpacity={0.5} />
            <text x={x0 + i * 26 + 11} y={y0 + 171} textAnchor="middle" fontSize={10.5} fill={palette.ink}>{x.a}</text>
          </g>
        ))}
      </Svg>
      <Slider label="Accesses so far" value={t} min={1} max={N} onChange={setT} />
      <Stats items={[["Hits (green)", hits], ["Misses (red): trips to DRAM", t - hits], ["Hit rate", `${((hits / t) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Model weights vs on-chip memory sizes.
 * ------------------------------------------------------------------------- */
function WeightsVsCache() {
  return (
    <Bars log format={(v) => fmt(v, "B")} items={[
      { label: "H100 L1 / shared memory, one SM", value: 256e3, tone: "ochre" },
      { label: "H100 L2 cache (whole chip)", value: 50e6, tone: "sage" },
      { label: "All H100 on-chip SRAM combined (registers + L1 + L2), roughly", value: 117e6, tone: "sage" },
      { label: "Llama 3 8B weights in BF16", value: 16e9, tone: "clay", note: "about 140× more than all on-chip memory" },
      { label: "H100 HBM", value: 80e9, tone: "blue" },
      { label: "Llama 3 70B weights in BF16", value: 140e9, tone: "clay", note: "does not even fit in one GPU's HBM" },
    ]} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter we met the kitchen: a lightning-fast chef, a tiny counter, a huge pantry and a single door between them. This
        chapter is about that door. For AI inference, it is the single most important fact about computers: <strong>moving a number costs far
        more time and energy than doing arithmetic on it</strong>. Once you see why, half of this course falls into place.
      </p>

      <h2>One road between processor and memory</h2>
      <p>
        In 1945 John von Neumann described a design that almost every computer still follows: a processor, a memory that holds both the program
        and the data, and a connection between them. Its strength is flexibility: change the program in memory and the same machine does a new job.
        Its weakness is that everything, every instruction and every number, must travel over that one connection.
      </p>
      <Figure title="Everything shares one road" caption="Press Play. Instructions, inputs and results all queue for the same road.">
        <VonNeumann />
      </Figure>
      <p>
        The phrase <strong>von Neumann bottleneck</strong> (coined by John Backus in 1977) names the problem: the processor can only work as fast as
        that road can feed it. For decades, processors got faster much more quickly than memory did, so the gap kept widening. People call this the
        <strong> memory wall</strong>.
      </p>

      <h2>How wide is the gap today?</h2>
      <p>
        Take an NVIDIA H100, our example GPU. It can do roughly <strong>990 trillion</strong> 16-bit floating-point operations per second (with its
        matrix units). Its memory can deliver about <strong>3.35 trillion bytes</strong> per second. Divide one by the other:
      </p>
      <Tex block>{"\\frac{990 \\times 10^{12}\\ \\text{FLOP/s}}{3.35 \\times 10^{12}\\ \\text{byte/s}} \\approx 295\\ \\text{FLOPs per byte}"}</Tex>
      <p>
        So for the chip to stay busy, every byte that comes in from memory must be used in about 300 operations. A 16-bit number is 2 bytes, so each
        number fetched must be used about 600 FLOPs, or 300 multiply-adds. If it is used only once, the arithmetic units spend more than 99% of their time waiting.
      </p>
      <Figure title="The chef spends far longer waiting than cooking" caption="Each blue block is the time to fetch one 16-bit value. The red sliver is how long the ALU needs to use it. Drag to reuse each value more.">
        <WaitingChef />
      </Figure>
      <Analogy>
        <p>
          A chef who can chop a carrot in a millisecond is no use if a helper brings one carrot per second through a narrow door. The fix is not a
          faster chef. It is to bring ingredients in bulk, keep them close, and cook many dishes from each trip.
        </p>
      </Analogy>

      <h2>Energy: moving is what burns the power</h2>
      <p>
        Time is one cost. Energy is the other, and for datacenters and phones it may matter even more. You saw these measurements in <em>Hardware cost of multipliers and MACs</em>. Look at them again, now with the door in mind:
      </p>
      <Figure title="The trip costs more than the math" caption="Energy per operation, log scale (Horowitz, ISSCC 2014, 45 nm process). Modern chips are more efficient across the board, but the ratios are similar.">
        <Bars log format={(v) => `${v} pJ`} items={OPS.map((o) => ({ label: o.n, value: o.pj, tone: o.tone }))} />
      </Figure>
      <p>
        Reading one 32-bit number from DRAM costs about <strong>170× the energy</strong> of multiplying two 32-bit floats, and about 6,000× an 8-bit add.{" "}
        <strong>DRAM</strong> is the main memory, on separate chips. The energy goes into driving long wires: off-chip wires are millimetres to centimetres long, on-chip wires are micrometres. Moving charge
        across distance is what costs.
      </p>
      <p>
        The escape is <strong>reuse</strong>. If each number fetched from DRAM is used many times while it sits on-chip, the cost of the trip is shared, in time as well as in energy.
      </p>
      <Figure title="Use each number many times" caption="A rough 16-bit multiply-add whose operand comes from DRAM. A language model writing for a single user sits at the far left (each weight used once per token).">
        <ReuseEnergy />
      </Figure>

      <h2>The memory hierarchy: keep things close</h2>
      <p>
        To reuse a number, the chip has to keep it somewhere close by. So why not make all memory close and fast?</p>
      <p>
        Physics forces a trade-off. Memory that is <strong>fast</strong> must be small and close to the ALU, built from <Term tip="Static RAM: each bit is a little loop of about 6 transistors. Fast and needs no refreshing, but takes lots of area, so it is used for small on-chip memories.">SRAM</Term> on
        the chip itself. Memory that is <strong>big</strong> must be cheap per bit, built from <Term tip="Dynamic RAM: each bit is one transistor and a tiny capacitor. Very dense and cheap, but slower, and it must be refreshed constantly. Lives on separate chips.">DRAM</Term> on
        separate chips, and therefore farther away. So computers stack several layers: a tiny, instant layer at the top, then bigger and slower ones below.
      </p>
      <Figure title="Small and near, or big and far" caption="Click a level to see its size, latency and bandwidth. Figures are typical and approximate; check a specific chip's datasheet for exact values.">
        <Hierarchy />
      </Figure>
      <p>
        <strong>Latency</strong> is how long you wait for the first byte. <strong>Bandwidth</strong> is how many bytes per second flow once data is
        moving. A useful picture: latency is the length of a pipe, bandwidth is its width. For AI, bandwidth usually matters more, because we stream
        huge blocks of weights rather than single numbers.
      </p>
      <p>The numbers are hard to feel in nanoseconds, so stretch time: pretend one nanosecond is one second.</p>
      <Figure title="If one tick were one second" caption="Latency of one access, log scale, with a human-time translation. Approximate typical values.">
        <HumanTime />
      </Figure>
      <Picture>
        <p>
          The counter (registers) is within reach. The drawers (caches) are a few steps away. The pantry (DRAM, or <strong>HBM</strong>, high-bandwidth memory, which is DRAM stacked right beside an AI chip) is down the hall. The SSD is in
          another city. Good programs, and good AI chips, are organised so that the chef almost never has to walk down the hall.
        </p>
      </Picture>

      <h2>Caches and locality</h2>
      <p>
        A <strong>cache</strong> is a small fast memory that automatically keeps copies of recently used data. When the processor asks for an address, the
        cache checks if it already has it: a <strong>hit</strong> (fast) or a <strong>miss</strong> (go to DRAM, slow). Caches do not fetch single numbers;
        they fetch a whole <strong>cache line</strong> of neighbours, typically 64 bytes, betting you will want those next.
      </p>
      <p>Caches work because real programs have <strong>locality</strong>:</p>
      <ul>
        <li><strong>Spatial locality:</strong> after using one address, you will probably use its neighbours (walking through an array).</li>
        <li><strong>Temporal locality:</strong> after using a value, you will probably use it again soon (a loop reusing the same weights).</li>
      </ul>
      <Figure title="Neighbours come along for free" caption="A toy cache with 4 slots, each holding a line of 4 values. Pick an access pattern and drag through it. Green = hit, red = miss.">
        <CacheSim />
      </Figure>
      <p>
        Walking an array in order gets 3 hits for every miss (spatial locality). Reusing a few values gets nearly all hits (temporal locality). Jumping
        around randomly misses almost every time: the cache cannot help. Much of the work in writing fast AI code is rearranging computation so that values are reused while they are still in the cache. Cutting a big matrix multiply into small blocks for this reason is called <strong>tiling</strong>.
      </p>

      <h2>Why AI weights do not fit in cache</h2>
      <p>
        Now put the pieces together for inference. A cache only helps if the data you reuse fits in it. Compare sizes:
      </p>
      <Figure title="A model never fits in the cache" caption="Bytes, log scale. On-chip memory is measured in megabytes; model weights in gigabytes. On-chip total is a rough estimate.">
        <WeightsVsCache />
      </Figure>
      <p>
        An 8-billion-parameter model is about 140 times larger than all the fast memory on an H100. So to generate each token, the GPU must
        <strong> stream every weight in from HBM</strong>, use it, and throw it away to make room for the next. For one user, each weight is used for a
        single multiply-add per token. That is the mostly-waiting case from the start of this chapter. This is why decoding, the word-by-word writing phase, is called <strong>memory-bound</strong>. (LLM is short for large language model.) Many techniques in this course exist to fight it. You do not need to know them yet; the table shows where each one is explained:
      </p>
      <DataTable
        head={["Technique", "How it fights the bottleneck", "Explained in"]}
        rows={[
          ["Batching", "Each weight fetched once serves many users' tokens", "Part E"],
          ["Quantization", "Fewer bytes per weight, so more weights per second through the door", "Part D"],
          ["Tiling and fusion", "Keep in-between results in on-chip SRAM instead of sending them to HBM and back", "Parts C and F"],
          ["High-bandwidth memory (HBM)", "Widen the door itself: thousands of wires, memory stacked beside the chip", "Parts C and G"],
          ["Caching (KV cache, prefix cache)", "Store results instead of recomputing them", "Parts B and E"],
          ["In-memory and near-memory compute", "Move the chef into the pantry", "Part H"],
        ]}
      />
      <Callout>
        For LLM inference the question is rarely &quot;how fast can the chip multiply?&quot; but &quot;how fast can it bring in the weights, and how many
        times does it use each one?&quot; Keep that question in mind through every chapter that follows.
      </Callout>

      <Quiz
        q="A chip does 400 TFLOP/s and its memory delivers 2 TB/s. About how many FLOPs must it do per byte fetched to stay busy?"
        choices={["2", "200", "800", "0.005"]}
        answer={1}
        explain="400×10¹² ÷ 2×10¹² = 200 FLOPs per byte. Anything less and the arithmetic units wait on memory."
      />
      <Quiz
        q="Why does a cache barely help when a GPU generates one token for one user of a 70B model?"
        choices={["Caches are disabled on GPUs", "The weights are far bigger than the cache and each is used only once per token", "The weights are stored as integers", "HBM is faster than the cache"]}
        answer={1}
        explain="140 GB of weights stream through 50 MB of L2. Each weight is used once and evicted before it is needed again, so there is no reuse for the cache to exploit."
      />

      <Recap items={[
        <>In a von Neumann machine, the processor and memory share one connection. Everything must cross it: the <strong>von Neumann bottleneck</strong>.</>,
        <>Modern AI chips can do roughly 300 FLOPs in the time it takes to fetch one byte from main memory.</>,
        <>The <strong>memory hierarchy</strong> (registers → caches → DRAM/HBM → SSD) trades size for speed: small and fast near the ALU, big and slow far away.</>,
        <>Moving data costs far more energy than arithmetic: a DRAM read is ~170× a 32-bit multiply. <strong>Reuse</strong> is the only way to amortise it.</>,
        <>Model weights are gigabytes; on-chip memory is megabytes. So LLM decoding streams weights from HBM and is <strong>memory-bound</strong>.</>,
      ]} />
      <p>Next: <em>Why chips stopped getting faster</em>. Memory is one wall. Heat is the other, and it shaped every AI chip.</p>
    </>
  );
}
