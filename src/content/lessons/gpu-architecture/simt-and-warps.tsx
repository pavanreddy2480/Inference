"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Label, Box, DataTable, Code, Slider, Choice, Stats, Tex, Term,
  Analogy, Picture, Recap, Quiz, palette, type Tone,
} from "@/components/kit";
import { LanesAndRow } from "@/components/figures/basics";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * 1. A launch: N elements, blocks of B threads, warps of 32. Inspect one element.
 * ------------------------------------------------------------------------- */
function GridExplorer() {
  const [n, setN] = useState(1000);
  const [bs, setBs] = useState(128);
  const [pick, setPick] = useState(300);
  const i = Math.min(pick, n - 1);
  const blocks = Math.ceil(n / bs);
  const wpb = bs / 32;
  const warps = blocks * wpb;
  const perRow = 16, cw = 36, ch = 30, x0 = 32, y0 = 30, gap = 6;
  const rows = Math.ceil(warps / perRow);
  const H = y0 + rows * (ch + gap) + 24;
  const bi = Math.floor(i / bs), ti = i % bs, wi = Math.floor(i / 32), lane = i % 32;
  return (
    <div>
      <Svg w={640} h={H} label="All the warps created by one kernel launch, grouped into blocks; the warp holding the inspected element is highlighted">
        <Label x={x0} y={18} anchor="start" size={12} bold tone="ink">{blocks} blocks × {wpb} warps = {warps} warps launched</Label>
        {Array.from({ length: warps }).map((_, w) => {
          const b = Math.floor(w / wpb);
          const first = w * 32, last = first + 31;
          const state = first >= n ? "idle" : last >= n ? "partial" : "full";
          const x = x0 + (w % perRow) * cw, y = y0 + Math.floor(w / perRow) * (ch + gap);
          const sel = w === wi;
          return (
            <g key={w}>
              <motion.rect x={x} y={y} width={cw - 4} height={ch} rx={5}
                initial={false}
                animate={{ fillOpacity: state === "idle" ? 0.05 : state === "partial" ? 0.22 : b % 2 ? 0.5 : 0.3 }}
                fill={sel ? palette.clay : palette.blue} stroke={sel ? palette.clay : palette.line} strokeWidth={sel ? 2.5 : 1}
                strokeDasharray={state === "partial" ? "4 3" : undefined} />
              <text x={x + (cw - 4) / 2} y={y + ch / 2 + 4} textAnchor="middle" fontSize={11} fill={state === "idle" ? palette.muted : palette.ink}>{w}</text>
            </g>
          );
        })}
        {Array.from({ length: blocks }).map((_, b) => {
          const w = b * wpb; const x = x0 + (w % perRow) * cw, y = y0 + Math.floor(w / perRow) * (ch + gap);
          return <line key={b} x1={x - 2} x2={x - 2} y1={y - 2} y2={y + ch + 2} stroke={palette.ink} strokeWidth={2} />;
        })}
        <Label x={x0} y={H - 6} anchor="start" size={11}>dark bars = block boundaries · dashed = warp with some threads past N · faded = warp with no work</Label>
      </Svg>
      <div className="mt-3 space-y-3">
        <Choice label="Threads per block" value={bs} onChange={setBs} options={[64, 128, 256].map((v) => ({ value: v, label: String(v) }))} />
        <div className="space-y-2">
          <Slider label="Elements N" value={n} min={100} max={2000} step={20} onChange={setN} />
          <Slider label="Inspect element i" value={i} min={0} max={n - 1} onChange={setPick} />
        </div>
      </div>
      <Stats items={[["blockIdx.x", bi], ["threadIdx.x", ti], ["warp in block", Math.floor(ti / 32)], ["lane", lane]]} />
      <p className="mt-3 text-center text-sm text-soft">
        Element {i} is handled by thread {ti} of block {bi}: <span className="font-mono">{bi} × {bs} + {ti} = {i}</span>. Threads launched beyond N: {blocks * bs - n}.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. SIMT: one instruction stream, 32 lanes with their own registers.
 * ------------------------------------------------------------------------- */
const PROG = [
  { op: "i = global thread index", short: "compute i" },
  { op: "LD   R1 ← a[i]", short: "load a" },
  { op: "LD   R2 ← b[i]", short: "load b" },
  { op: "FADD R3 ← R1 + R2", short: "add" },
  { op: "ST   c[i] ← R3", short: "store" },
];
function SimtStepper() {
  const steps = [
    { title: "Every lane works out its own index", text: "The scheduler fetches and decodes the first instruction once. All 32 lanes run it, but each lane has a different threadIdx, so each gets a different i." },
    { title: "One load instruction, 32 different addresses", text: "LD is issued once for the whole warp. Each lane fills its own copy of register R1 with a different element of a." },
    { title: "Same again for b", text: "Still one instruction for 32 lanes. The work of fetching and decoding it is shared by all of them, which is where SIMT saves energy." },
    { title: "One FADD, 32 additions", text: "All 32 lanes add at the same moment, each on its own registers. The hardware is a 32-wide vector unit; the programmer never wrote a vector." },
    { title: "One store, 32 results", text: "Each lane writes its own c[i]. To you it looked like 32 independent threads; to the hardware it was five instructions." },
  ];
  const lanes = 8;
  const a = (i: number) => 2 * i + 1, b = (_: number) => 10;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={260} label="Instruction list on the left, eight of the warp's 32 lanes on the right with their register values">
        <Label x={20} y={20} anchor="start" size={12} bold tone="ink">Instruction stream (one per warp)</Label>
        {PROG.map((p, k) => (
          <g key={k}>
            <motion.rect x={16} y={32 + k * 40} width={232} height={32} rx={7} fill={palette.plum} initial={false}
              animate={{ fillOpacity: k === s ? 0.28 : 0.06 }} stroke={k === s ? palette.plum : palette.line} strokeWidth={k === s ? 2 : 1} />
            <text x={26} y={53 + k * 40} fontSize={12} fontFamily="var(--font-mono)" fill={k <= s ? palette.ink : palette.muted}>{p.op}</text>
          </g>
        ))}
        <path d={`M 250 ${48 + s * 40} L 286 ${48 + s * 40}`} stroke={palette.plum} strokeWidth={2} markerEnd="url(#arrow)" />
        <Label x={460} y={20} size={12} bold tone="ink">Lanes 0–7 of 32 (each has its own registers)</Label>
        {["i", "R1", "R2", "R3"].map((r, ri) => <Label key={r} x={306} y={62 + ri * 44} anchor="end" size={12} tone="muted" bold>{r}</Label>)}
        {Array.from({ length: lanes }).map((_, l) => {
          const vals = [l, a(l), b(l), a(l) + b(l)];
          return (
            <g key={l}>
              <Label x={330 + l * 40} y={38} size={11}>L{l}</Label>
              {vals.map((v, ri) => {
                const shown = s >= ri;
                const now = ri === s || (s === 4 && ri === 3);
                return (
                  <motion.g key={ri} initial={false} animate={{ opacity: shown ? 1 : 0.2 }}>
                    <rect x={313 + l * 40} y={44 + ri * 44} width={34} height={28} rx={5} fill={now ? palette.clay : palette.blue} fillOpacity={now ? 0.35 : 0.12} stroke={now ? palette.clay : palette.line} />
                    <text x={330 + l * 40} y={63 + ri * 44} textAnchor="middle" fontSize={12} fill={palette.ink}>{shown ? v : "·"}</text>
                  </motion.g>
                );
              })}
            </g>
          );
        })}
        <Label x={640 - 10} y={250} anchor="end" size={11}>… lanes 8–31 do the same on their own data · a[i] = 2i + 1, b[i] = 10 (illustrative)</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Software names vs hardware places.
 * ------------------------------------------------------------------------- */
const MAP = [
  { sw: "Grid", hw: "Whole GPU", note: "One kernel launch. Its blocks are handed out to whichever SMs have room, in no guaranteed order. An H100 SXM has 132 SMs." },
  { sw: "Block", hw: "One SM", note: "A block is placed on a single SM and stays there until all its threads finish. That is why its threads can share fast on-chip memory and wait for each other with __syncthreads(). One SM can host several blocks at once." },
  { sw: "Warp", hw: "One warp scheduler", note: "Each SM has four sub-partitions, each with its own warp scheduler. A warp is assigned to one of them and issues one instruction at a time to that sub-partition's lanes." },
  { sw: "Thread", hw: "One lane", note: "A thread is one lane of its warp: a slot in the 32-wide datapath plus its own private registers. Threads are cheap because they are not separate processors." },
];
function MapFigure() {
  const [k, setK] = useState(1);
  return (
    <div>
      <Svg w={640} h={232} label="Four software levels on the left, matched to four hardware levels on the right">
        <Label x={150} y={18} size={12} bold tone="ink">What you write (software)</Label>
        <Label x={490} y={18} size={12} bold tone="ink">Where it runs (hardware)</Label>
        {MAP.map((m, i) => {
          const on = i === k;
          return (
            <g key={m.sw} onClick={() => setK(i)} style={{ cursor: "pointer" }}>
              <Box x={40 + i * 14} y={30 + i * 50} w={220 - i * 28} h={40} label={m.sw} tone="blue" fill active={on} />
              <Box x={380 + i * 14} y={30 + i * 50} w={220 - i * 28} h={40} label={m.hw} tone="clay" fill active={on} size={12} />
              <motion.line x1={262 - i * 14} y1={50 + i * 50} x2={376 + i * 14} y2={50 + i * 50} stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)"
                initial={false} animate={{ opacity: on ? 1 : 0.2 }} />
            </g>
          );
        })}
      </Svg>
      <div className="mt-3"><Choice value={k} onChange={setK} options={MAP.map((m, i) => ({ value: i, label: m.sw }))} /></div>
      <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <span className="font-semibold text-ink">{MAP[k].sw} → {MAP[k].hw}. </span>{MAP[k].note}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Inside one H100 SM.
 * ------------------------------------------------------------------------- */
type Part = "sched" | "rf" | "fp32" | "int" | "fp64" | "tc" | "ldst" | "smem";
const PARTS: Record<Part, { name: string; tone: Tone; text: string }> = {
  sched: { name: "Warp scheduler + dispatch", tone: "plum", text: "Each cycle it looks at its resident warps (up to 16 per scheduler on H100), picks one whose next instruction is ready, and issues it. Four schedulers per SM means up to four warp-instructions issued per cycle." },
  rf: { name: "Register file, 64 KB per sub-partition", tone: "clay", text: "16,384 registers of 32 bits per sub-partition, 65,536 (256 KB) per SM. Every resident thread's registers live here permanently, which is what makes switching between warps free. Across 132 SMs that is about 33 MB of registers, not far from the 50 MB L2 cache." },
  fp32: { name: "32 FP32 lanes", tone: "clay", text: "The ordinary floating-point units: 32 per sub-partition, 128 per SM, 16,896 per GPU. One warp-instruction keeps all 32 busy for one cycle. Each can do one fused multiply-add per cycle, which gives the H100 its roughly 67 TFLOP/s of plain FP32." },
  int: { name: "16 INT32 lanes", tone: "teal", text: "Integer units for address and index arithmetic. With 16 lanes, a 32-thread integer instruction takes two cycles to pass through." },
  fp64: { name: "16 FP64 lanes", tone: "teal", text: "Double precision, for scientific computing. Inference never uses these." },
  tc: { name: "Tensor core", tone: "ochre", text: "One per sub-partition, four per SM. A matrix-multiply engine that consumes small tiles of a matrix product per instruction in BF16, FP16, FP8 and more. This is where the 989 TFLOP/s of dense BF16 comes from; the chapter “Tensor cores and mixed precision” opens it up." },
  ldst: { name: "Load/store + special functions", tone: "blue", text: "Load/store units turn a warp's 32 addresses into memory requests. Special-function units compute things like exp, sin and reciprocal square root approximately and fast, which softmax and normalisation use." },
  smem: { name: "L1 cache / shared memory, 256 KB", tone: "blue", text: "One pool of on-chip SRAM per SM, split between a hardware-managed L1 cache and programmer-managed shared memory (up to 228 KB). Shared by all four sub-partitions, so all warps of a block can exchange data here. The next chapter is about this and the levels below it." },
};
function SmFloorPlan() {
  const [sel, setSel] = useState<Part>("rf");
  const P = (key: Part, x: number, y: number, w: number, h: number, label: string) => {
    const on = sel === key;
    return (
      <g key={key + x + y} onClick={() => setSel(key)} style={{ cursor: "pointer" }}>
        <motion.rect x={x} y={y} width={w} height={h} rx={5} fill={palette[PARTS[key].tone]} initial={false}
          animate={{ fillOpacity: on ? 0.45 : 0.14 }} stroke={palette[PARTS[key].tone]} strokeWidth={on ? 2.2 : 1} />
        <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={palette.ink} fontWeight={on ? 600 : 400}>{label}</text>
      </g>
    );
  };
  const quad = (qx: number, qy: number, q: number) => (
    <g key={q}>
      <rect x={qx} y={qy} width={298} height={128} rx={8} fill="none" stroke={palette.line} />
      <Label x={qx + 8} y={qy + 15} anchor="start" size={11}>sub-partition {q}</Label>
      {P("sched", qx + 110, qy + 4, 180, 20, "warp scheduler")}
      {P("rf", qx + 8, qy + 28, 282, 22, "register file 64 KB")}
      {P("fp32", qx + 8, qy + 54, 130, 30, "32 × FP32")}
      {P("int", qx + 142, qy + 54, 72, 30, "16 × INT")}
      {P("fp64", qx + 218, qy + 54, 72, 30, "16 × FP64")}
      {P("tc", qx + 8, qy + 88, 130, 32, "tensor core")}
      {P("ldst", qx + 142, qy + 88, 148, 32, "LD/ST · SFU")}
    </g>
  );
  return (
    <div>
      <Svg w={640} h={330} label="Floor plan of one H100 streaming multiprocessor: four sub-partitions and a shared L1/shared-memory block; click a part">
        <rect x={12} y={6} width={616} height={318} rx={12} fill={palette.card} stroke={palette.ink} strokeOpacity={0.4} />
        {quad(20, 14, 0)}{quad(322, 14, 1)}{quad(20, 148, 2)}{quad(322, 148, 3)}
        {P("smem", 20, 282, 600, 34, "L1 data cache / shared memory · 256 KB (shared by the whole SM)")}
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
        <div className="mb-1 font-semibold text-ink">{PARTS[sel].name}</div>{PARTS[sel].text}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Latency hiding: a cycle-level toy scheduler.
 * ------------------------------------------------------------------------- */
function simulate(nWarps: number, burst: number, lat: number, T: number) {
  const ready = Array(nWarps).fill(0), left = Array(nWarps).fill(burst);
  const issue: number[][] = Array.from({ length: nWarps }, () => []);
  let rr = 0, busy = 0;
  for (let t = 0; t < T; t++) {
    for (let k = 0; k < nWarps; k++) {
      const w = (rr + k) % nWarps;
      if (ready[w] <= t) {
        issue[w].push(t); busy++;
        left[w]--;
        if (left[w] === 0) { left[w] = burst; ready[w] = t + 1 + lat; rr = (w + 1) % nWarps; } else rr = w;
        break;
      }
    }
  }
  // merge issue cycles into [start, end) runs
  const runs = issue.map((cs) => {
    const out: [number, number][] = [];
    for (const c of cs) { const l = out[out.length - 1]; if (l && l[1] === c) l[1] = c + 1; else out.push([c, c + 1]); }
    return out;
  });
  return { runs, util: busy / T };
}
function LatencyHiding() {
  const [nW, setNW] = useState(4);
  const [burst, setBurst] = useState(20);
  const [lat, setLat] = useState(480);
  const T = 1500;
  const { runs, util } = useMemo(() => simulate(nW, burst, lat, T), [nW, burst, lat]);
  const L = 50, W = 570, rowH = 17;
  const X = (c: number) => +(L + (c / T) * W).toFixed(1);
  const H = 40 + nW * rowH + 30;
  const need = 1 + lat / burst;
  return (
    <div>
      <Svg w={640} h={H} label="Timeline of warps on one scheduler: solid bars are cycles spent issuing instructions, thin lines are cycles waiting on memory">
        <Label x={L} y={16} anchor="start" size={11}>time → ({T.toLocaleString("en-US")} cycles)</Label>
        {runs.map((rs, w) => (
          <g key={w}>
            <Label x={L - 8} y={34 + w * rowH + 9} anchor="end" size={11}>W{w}</Label>
            <line x1={L} x2={L + W} y1={34 + w * rowH + 5} y2={34 + w * rowH + 5} stroke={palette.muted} strokeOpacity={0.35} strokeDasharray="2 3" />
            {rs.map(([a, b]) => <rect key={a} x={X(a)} y={34 + w * rowH} width={Math.max(1.2, X(b) - X(a))} height={rowH - 3} rx={1.5} fill={palette.clay} fillOpacity={0.75} />)}
          </g>
        ))}
        <Label x={L} y={H - 8} anchor="start" size={11}>solid = issuing instructions · dotted = waiting for memory</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Resident warps" value={nW} min={1} max={16} onChange={setNW} />
        <Slider label="Instructions between loads" value={burst} min={2} max={60} onChange={setBurst} />
        <Slider label="Memory latency" value={lat} min={30} max={800} step={10} onChange={setLat} format={(v) => `${v} cyc`} />
      </div>
      <Stats items={[["Scheduler busy", `${(util * 100).toFixed(0)}%`], ["Warps needed ≈ 1 + latency ÷ burst", need.toFixed(0)], ["Max per scheduler (H100)", "16"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Warp-shuffle reduction: 32 values summed in 5 steps, no memory.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const VALS = (() => { const r = lcg(7); return Array.from({ length: 32 }, () => 1 + Math.floor(r() * 9)); })();
function ShuffleReduce() {
  const offs = [16, 8, 4, 2, 1];
  const states = useMemo(() => {
    const out = [VALS.slice()];
    for (const o of offs) { const v = out[out.length - 1]; out.push(v.map((x, i) => x + (i + o < 32 ? v[i + o] : x))); }
    return out;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const total = VALS.reduce((a, b) => a + b, 0);
  const steps = [
    { title: "32 lanes, 32 partial sums", text: "Each lane holds one number in a register (illustrative values). We want their total, without touching memory." },
    ...offs.map((o) => ({
      title: `v += __shfl_down_sync(mask, v, ${o})`,
      text: o === 1 ? `Lane 0 now holds the total, ${total}. Five instructions instead of 31 additions in sequence, and not a single byte went to memory.` : `Each lane reads the register of the lane ${o} places to its right, directly through the warp's crossbar, and adds it. Only lanes 0–${o - 1} still matter (the rest dim).`,
    })),
  ];
  const cw = 19, x0 = 16;
  return (
    <Stepper steps={steps} render={(s) => {
      const v = states[s], o = s > 0 ? offs[s - 1] : 0, live = s === 0 ? 32 : o;
      return (
        <Svg w={640} h={150} label="Thirty-two lane registers; arrows show each lane reading a value from a lane further right">
          {s > 0 && Array.from({ length: o }).map((_, i) => {
            const xa = x0 + (i + o) * cw + 8, xb = x0 + i * cw + 8;
            const h = 18 + Math.min(42, o * 2.6);
            return <path key={i} d={`M ${xa} 72 Q ${((xa + xb) / 2).toFixed(1)} ${(72 - h).toFixed(1)} ${xb + 3} 72`} fill="none" stroke={palette.plum} strokeOpacity={0.55} strokeWidth={1.2} markerEnd="url(#arrow)" />;
          })}
          {v.map((x, i) => (
            <motion.g key={i} initial={false} animate={{ opacity: i < live ? 1 : 0.25 }}>
              <rect x={x0 + i * cw} y={76} width={cw - 2} height={28} rx={4} fill={i === 0 && s === 5 ? palette.clay : palette.sage} fillOpacity={i === 0 && s === 5 ? 0.5 : 0.22} stroke={palette.line} />
              <text x={x0 + i * cw + (cw - 2) / 2} y={94} textAnchor="middle" fontSize={11} fill={palette.ink}>{i < live ? x : "·"}</text>
            </motion.g>
          ))}
          {[0, 8, 16, 24, 31].map((i) => <Label key={i} x={x0 + i * cw + 8} y={122} size={11}>{`L${i}`}</Label>)}
          <Label x={320} y={144} size={11}>lane registers after step {s}{s > 0 ? ` (offset ${o})` : ""}</Label>
        </Svg>
      );
    }} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last lesson took the CPU as far as it goes: vector lanes, caches, many cores and small matrix engines. Now we open the other
        machine, the one that runs most big models. An H100 GPU has 16,896 floating-point lanes. It will also happily keep about 270,000 threads alive at the same moment: sixteen threads for every lane.
        A CPU would never do that; on a CPU, more threads than cores just means time-slicing. So why does a GPU want so many more threads than it can
        compute with? This chapter answers that question by opening the chip up. You will see how the threads you write are grouped into
        <strong> warps</strong>, how warps run on a <strong>streaming multiprocessor</strong>, and why the GPU&apos;s whole design is a bet on always having
        another warp ready while the others wait for memory.
      </p>
      <p>
        Recall from <em>Doing many things at once</em> the GPU as an army of simple workers, and from <em>SIMD: one instruction, many numbers</em> how one instruction can drive
        many lanes. Here we replace the cartoon with the real machine: the names, the numbers and a few lines of real CUDA.
      </p>

      <h2>You write one thread, you launch thousands</h2>
      <p>
        A GPU program is called a <strong>kernel</strong>: a function that every thread runs. You write it from the point of view of a single thread.
        Here is the classic first kernel, adding two arrays:
      </p>
      <Code title="vector_add.cu">{`
__global__ void add(const float* a, const float* b, float* c, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;  // my element
    if (i < n) c[i] = a[i] + b[i];  // last block may overhang
}

// launch: enough blocks of 128 threads to cover n elements
add<<<(n + 127) / 128, 128>>>(a, b, c, n);
`}</Code>
      <p>
        The launch creates a <strong>grid</strong> of <strong>blocks</strong> (also called thread blocks or CTAs). Every block has the same number of threads,
        at most 1,024. Inside the kernel, each thread finds out who it is from three built-in variables: <code>blockIdx.x</code> (which block),
        <code> blockDim.x</code> (threads per block) and <code>threadIdx.x</code> (which thread inside the block). Combining them gives a unique index
        <Tex>{"i"}</Tex>, and that index decides which element the thread works on. Nothing else distinguishes one thread from another.
      </p>
      <p>
        The hardware then slices every block into groups of 32 consecutive threads. Each group is a <strong>warp</strong>, and the warp, not the thread,
        is what the GPU actually schedules.
      </p>
      <Figure title="Threads travel in groups of 32" caption="Change the block size and N, then slide the element to inspect. Notice that a warp is always 32 threads, so block sizes should be multiples of 32, and that the last block usually has threads with nothing to do (the if (i < n) guard).">
        <GridExplorer />
      </Figure>

      <h2>A warp is one instruction, 32 lanes</h2>
      <p>
        The 32 threads of a warp share a single instruction stream. The scheduler fetches and decodes an instruction once and all 32 lanes execute it
        together, each on its own registers. NVIDIA calls this <strong>SIMT</strong>, single instruction, multiple threads. It is SIMD in disguise:
        the hardware is a 32-wide vector unit, but you write scalar code for one thread and the hardware assembles the vector for you.
      </p>
      <Figure title="One instruction, 32 different values" caption="Step through the vector-add kernel. One instruction is issued per step (left), yet every lane gets its own values (right). Instructions are simplified from real GPU assembly.">
        <SimtStepper />
      </Figure>
      <p>
        Compare this with CPU SIMD from <em>SIMD: one instruction, many numbers</em>, where you (or the compiler) pack eight floats into an AVX register by hand. SIMT buys two
        things. Programming is easier, because each thread can have its own address and can even take its own branch (the hardware masks lanes off
        when they disagree, at a cost you will measure in <em>Occupancy and divergence</em>). And the fetch-and-decode work is paid once per 32 operations,
        so almost all the energy goes into arithmetic, which is the GPU&apos;s whole point.
      </p>
      <Callout kind="note" title="Threads in a warp are not quite lockstep">
        Since the Volta generation (2017), each thread has its own program counter, so a warp may split and regroup in ways older GPUs did not allow. In practice
        the lanes still run together most of the time, but code that relies on implicit lockstep is a bug. CUDA provides explicit warp-level operations with a
        <code> _sync</code> suffix and a mask of participating lanes, such as <code>__syncwarp()</code> and <code>__shfl_down_sync()</code>.
      </Callout>

      <h2>Where threads, warps and blocks run</h2>
      <p>
        Grids, blocks, warps and threads are software names. Each one lands on a specific piece of hardware, and knowing the mapping explains most of the rules
        that CUDA imposes.
      </p>
      <Figure title="A block stays on one core" caption="Click a level (or use the buttons). Notice the asymmetry: a block is pinned to one SM for its whole life, which is why only threads in the same block can cooperate through fast shared memory.">
        <MapFigure />
      </Figure>

      <h2>Inside a streaming multiprocessor</h2>
      <p>
        The GPU is built from many identical <strong>streaming multiprocessors</strong> (SMs). Each SM is a little processor of its own, with its own
        schedulers, registers, arithmetic units and on-chip memory. An H100 SXM has 132 of them. Each SM is split into four <strong>sub-partitions</strong>,
        and each sub-partition has one warp scheduler feeding its own slice of the machine.
      </p>
      <Figure title="Inside one GPU core" caption="One H100 SM, schematic and not to scale. Click any part to see what it does. Notice how much of the area is registers and arithmetic, and how little is control.">
        <SmFloorPlan />
      </Figure>
      <Picture3D scene="core" title="The same core as a real object" caption="A simplified core, not to scale. Find the four matching quarters and the one strip that they share." />
      <DataTable
        head={["", "A100 SXM", "H100 SXM"]}
        rows={[
          ["SMs per GPU", "108", "132"],
          ["FP32 lanes per SM (per GPU)", "64 (6,912)", "128 (16,896)"],
          ["Tensor cores per SM", "4", "4"],
          ["Warp schedulers per SM", "4", "4"],
          ["Max resident threads per SM (warps)", "2,048 (64)", "2,048 (64)"],
          ["Max resident threads per GPU", "221,184", "270,336"],
          ["Registers per SM", "64K × 32-bit (256 KB)", "64K × 32-bit (256 KB)"],
          ["L1 / shared memory per SM", "192 KB (up to 164 KB shared)", "256 KB (up to 228 KB shared)"],
          ["L2 cache", "40 MB", "50 MB"],
        ]}
      />
      <p className="text-sm">
        Numbers from NVIDIA&apos;s Ampere and Hopper architecture documents and CUDA tuning guides. The &ldquo;threads per GPU&rdquo; row is SMs × 2,048.
      </p>
      <p>
        There is the opening puzzle in numbers: 270,336 resident threads for 16,896 FP32 lanes. Each lane has about 16 threads queued up for it. The next section explains why.
      </p>

      <h2>Why so many threads: hiding the wait</h2>
      <p>
        Recall from <em>Memory hierarchy and the von Neumann bottleneck</em> that fetching a number from main memory takes far longer than using it.
        On a Hopper GPU, microbenchmarks measure a global-memory load at roughly 480 clock cycles. A CPU core fights this with big caches and by guessing
        ahead. A GPU takes the opposite approach: when a warp has to wait, the scheduler simply issues an instruction from a different warp that is ready.
      </p>
      <p>
        This switch costs nothing. On a CPU, switching threads means saving one thread&apos;s registers to memory and loading another&apos;s, which takes
        microseconds. On a GPU, every resident warp&apos;s registers already sit in the SM&apos;s 256 KB register file, all the time. Switching is just the
        scheduler choosing a different row of registers on the next cycle.
      </p>
      <Analogy title="A chess master playing a simultaneous exhibition">
        <p>
          A grandmaster walks along a row of boards, making one move at each. While one opponent thinks (a warp waiting on memory), the master is already
          moving at the next board. Each board stays set up on its own table (registers stay resident), so moving between boards costs only a step.
          With enough boards, the master never stands still. With too few, the master waits at a board for someone to finish thinking.
        </p>
        <p>
          Where it breaks: the room has a fixed number of tables, so the number of boards is limited by how much space each game needs. That limit is
          <em> occupancy</em>, and it gets its own chapter.
        </p>
      </Analogy>
      <Figure title="While one warp waits, another works" caption="A toy model of one scheduler: each warp issues a burst of instructions, then waits for memory. Start with 4 warps and 480 cycles of latency (most of the time is idle), then add warps until the scheduler is busy. Shorten the latency to 30 cycles (shared memory) and see how few warps you need.">
        <LatencyHiding />
      </Figure>
      <p>
        The rule the simulation reveals is simple: while one warp waits <Tex>{"L"}</Tex> cycles, the others must cover the gap with their own bursts of <Tex>{"k"}</Tex> independent
        instructions, so you need about <Tex>{"1 + L/k"}</Tex> warps per scheduler. With <Tex>{"L = 480"}</Tex> and <Tex>{"k = 20"}</Tex>, that is 25 warps, but a Hopper scheduler holds at most 16.
        So real kernels cannot rely on more warps alone. They also make each warp issue many independent loads before it needs any of the results, which raises
        <Tex>{"k"}</Tex>. Both tricks come back in the next two chapters.
      </p>
      <Picture>
        <p>
          An SM is a room with four schedulers, each surrounded by up to 16 warps whose registers never leave the room. Every cycle each scheduler glances at its warps,
          picks one that is ready, and fires its next instruction across 32 lanes. Memory is slow, but nobody waits for it, as long as somebody else is ready.
        </p>
      </Picture>
      <Callout>
        A GPU does not make memory fast. It makes waiting cheap, by keeping far more threads resident than it has lanes and switching between them for free.
        Everything about GPU performance tuning follows from keeping enough ready work in front of the schedulers.
      </Callout>

      <h2>How the 32 lanes of a warp add up their results</h2>
      <p>
        Because the 32 lanes of a warp live side by side, they can exchange register values directly, without going through any memory. The
        <Term tip="A warp-level instruction that lets each lane read a register from another lane of the same warp in a single step."> shuffle</Term> instructions
        do this, and the most common use is a <strong>warp reduction</strong>: summing (or taking the maximum of) 32 values. You will meet it in softmax, layer
        normalisation and decode kernels, wherever a row of numbers must be collapsed into one.
      </p>
      <Code title="warp_reduce.cu">{`
__device__ float warp_sum(float v) {
    for (int offset = 16; offset > 0; offset /= 2)
        v += __shfl_down_sync(0xffffffff, v, offset);  // v of lane+offset
    return v;  // lane 0 holds the total
}
`}</Code>
      <Figure title="Five rounds add up 32 values" caption="Step through the five shuffles. Notice that the number of useful lanes halves each step, and that lane 0 ends with the sum of all 32 values after only five instructions.">
        <ShuffleReduce />
      </Figure>

      <h2>What this means for inference</h2>
      <p>
        Inference kernels are written around warps. A decode-step matrix-vector product, for example, often gives each warp one or a few rows of the weight
        matrix: the 32 lanes each read a slice of the row, multiply it by the matching slice of the activation vector, and finish with a warp reduction like the one above.
        Recall from <em>Why decode is memory-bound</em> that this kind of kernel spends almost all its time waiting for weights to arrive from HBM, so it lives or
        dies by latency hiding: by having enough warps in flight, each with enough loads outstanding, to keep the memory system saturated.
      </p>

      <Figure title="32 lanes share one row" caption="Drag the slider to add the partial sums in pairs."><LanesAndRow /></Figure>
      <p>
        Large matrix multiplications, by contrast, run on the <strong>tensor cores</strong>, the small matrix engines you saw in the SM floor plan (the last chapter of
        this lesson is about them). There the art is feeding them fast enough, and that needs the on-chip memory you have not met yet.
      </p>
      <Callout kind="warn" title="What this picture leaves out">
        Real schedulers have more rules than the toy model (instruction dependencies, several kinds of stall, dual issue of some instruction mixes), latencies vary
        with load, and Hopper adds <strong>thread block clusters</strong> (up to 16 blocks spread over neighbouring SMs that can read each other&apos;s shared memory) and engines that copy data in the
        background. Both come back in the next lesson, <em>Writing fast GPU code</em>. The core idea, many warps hiding latency on a few schedulers, holds throughout.
      </Callout>

      <Quiz
        q="A kernel is launched with 96 threads per block. How many warps does each block contain, and how many lanes are wasted?"
        choices={["3 warps, none wasted", "3 warps, 32 lanes wasted", "4 warps, 32 lanes wasted", "96 warps, none wasted"]}
        answer={0}
        explain="96 / 32 = 3 full warps, so no lanes are idle. A block of 100 threads would need 4 warps, and the last one would run with only 4 of its 32 lanes active: 28 lanes wasted."
      />
      <Quiz
        q="Why can a GPU switch to another warp in a single cycle, when a CPU thread switch takes microseconds?"
        choices={[
          "GPU threads have no registers",
          "Every resident warp's registers already live in the SM's register file, so nothing is saved or restored",
          "The GPU uses a faster operating system",
          "Warps share one set of registers",
        ]}
        answer={1}
        explain="The register file is sized to hold the state of all resident warps at once (256 KB per SM). Switching is just choosing a different warp's registers on the next cycle. The price is that register use per thread limits how many warps can be resident."
      />

      <Recap items={[
        <>You write a kernel for one thread; a launch creates a <strong>grid</strong> of <strong>blocks</strong>, and each block is cut into <strong>warps</strong> of 32 consecutive threads.</>,
        <>A warp runs one instruction at a time across 32 lanes, each with its own registers: <strong>SIMT</strong>, which is SIMD that the hardware builds for you.</>,
        <>A block lives on one <strong>SM</strong>; an H100 has 132 SMs, each with 4 schedulers, 128 FP32 lanes, 4 tensor cores and a 256 KB register file.</>,
        <>Global memory takes hundreds of cycles; the GPU hides it by switching each cycle to another ready warp, which is free because all registers stay resident.</>,
        <>You need roughly <Tex>{"1 + L/k"}</Tex> warps per scheduler to hide a latency of <Tex>{"L"}</Tex> cycles; more independent work per warp means fewer warps are needed.</>,
      ]} />
      <p>Next: <em>GPU memory hierarchy</em>, because those warps are waiting for memory, and there are four kinds of it at four very different distances.</p>
    </>
  );
}
