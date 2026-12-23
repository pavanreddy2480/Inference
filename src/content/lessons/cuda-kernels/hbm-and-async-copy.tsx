"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, Box, Arrow, Code, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. The package: stacks, bus width, pin rate.
 * ------------------------------------------------------------------------- */
const MEMS = [
  { id: "4090", name: "RTX 4090", kind: "GDDR6X", parts: 12, bits: 32, rate: 21, bw: 1.01, cap: "24 GB", hbm: false },
  { id: "a100", name: "A100 80GB", kind: "HBM2e", parts: 5, bits: 1024, rate: 3.2, bw: 2.04, cap: "80 GB", hbm: true },
  { id: "h100", name: "H100 SXM", kind: "HBM3", parts: 5, bits: 1024, rate: 5.2, bw: 3.35, cap: "80 GB", hbm: true },
  { id: "h200", name: "H200", kind: "HBM3e", parts: 6, bits: 1024, rate: 6.3, bw: 4.8, cap: "141 GB", hbm: true },
  { id: "b200", name: "B200", kind: "HBM3e", parts: 8, bits: 1024, rate: 7.8, bw: 8, cap: "≈ 180 GB", hbm: true },
] as const;

function Package() {
  const [id, setId] = useState<string>("h100");
  const m = MEMS.find((x) => x.id === id)!;
  const width = m.parts * m.bits;
  // positions: HBM stacks left/right of die; GDDR chips around the board
  const pos = (i: number): [number, number] => {
    if (m.hbm) { const side = i % 2, row = Math.floor(i / 2); return [side ? 470 : 60, 34 + row * 42]; }
    const side = i % 2, row = Math.floor(i / 2); return [side ? 500 : 50, 30 + row * 27];
  };
  return (
    <div>
      <Choice value={id} onChange={setId} options={MEMS.map((x) => ({ value: x.id, label: x.name }))} />
      <Svg w={640} h={230} label="A GPU die with its memory chips or HBM stacks around it; the wires show bus width">
        <rect x={20} y={14} width={600} height={190} rx={12} fill={palette.sunken} fillOpacity={0.5} stroke={palette.line} />
        <Label x={320} y={222} size={11}>{m.hbm ? "silicon interposer: thousands of wires, millimetres long" : "circuit board: few wires, centimetres long, driven very fast"}</Label>
        <Box x={230} y={60} w={180} h={100} label={m.name} sub="GPU die(s)" tone="clay" fill />
        {Array.from({ length: m.parts }).map((_, i) => {
          const [x, y] = pos(i);
          const w = m.hbm ? 110 : 90, h = m.hbm ? 34 : 20;
          const ex = x < 300 ? x + w : x, ty = y + h / 2;
          return (
            <motion.g key={id + i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.05 }}>
              <line x1={ex} y1={ty} x2={x < 300 ? 230 : 410} y2={110} stroke={palette.ochre} strokeOpacity={0.7} strokeWidth={m.hbm ? 7 : 1.2} />
              {m.hbm
                ? [0, 1, 2, 3].map((d) => <rect key={d} x={x} y={y + d * 8} width={w} height={7} rx={2} fill={palette.plum} fillOpacity={0.25 + d * 0.12} stroke={palette.plum} strokeWidth={0.8} />)
                : <rect x={x} y={y} width={w} height={h} rx={3} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />}
              <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{m.hbm ? `stack · ${m.bits} bit` : `${m.bits}-bit`}</text>
            </motion.g>
          );
        })}
      </Svg>
      <Stats items={[
        ["Bus width", `${width.toLocaleString("en-US")} bits`],
        ["Per-pin rate", `≈ ${m.rate} Gb/s`],
        ["Bandwidth", `${m.bw} TB/s`],
        ["Capacity", m.cap],
      ]} />
      <p className="mt-2 text-center text-xs text-muted">{m.kind}. Bandwidth = bus width × per-pin rate ÷ 8 = {width.toLocaleString("en-US")} × {m.rate} ÷ 8 ≈ {(width * m.rate / 8 / 1000).toFixed(2)} TB/s (datasheet: {m.bw} TB/s). Per-pin rates are derived from the datasheet bandwidth.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. DRAM rows: open-row hits vs scattered accesses (illustrative timings).
 * ------------------------------------------------------------------------- */
function RowBuffer() {
  const [mode, setMode] = useState<"seq" | "rand">("seq");
  const ACT = 4, RD = 1, PRE = 4;
  type Cmd = { k: "ACT" | "RD" | "PRE"; t: number; d: number };
  const cmds: Cmd[] = [];
  let t = 0;
  if (mode === "seq") {
    for (let r = 0; r < 2; r++) {
      cmds.push({ k: "ACT", t, d: ACT }); t += ACT;
      for (let j = 0; j < 12; j++) { cmds.push({ k: "RD", t, d: RD }); t += RD; }
      cmds.push({ k: "PRE", t, d: PRE }); t += PRE;
    }
  } else {
    for (let r = 0; r < 4; r++) {
      cmds.push({ k: "ACT", t, d: ACT }); t += ACT;
      cmds.push({ k: "RD", t, d: RD }); t += RD;
      cmds.push({ k: "PRE", t, d: PRE }); t += PRE;
    }
  }
  const reads = cmds.filter((c) => c.k === "RD").length;
  const sc = 560 / 40;
  const tone: Record<Cmd["k"], Tone> = { ACT: "plum", RD: "sage", PRE: "ochre" };
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "seq", label: "Sequential addresses" }, { value: "rand", label: "Scattered addresses" }]} />
      <Svg w={620} h={190} label="Timeline of DRAM commands: open a row, read bursts from it, close it">
        <Label x={30} y={24} anchor="start" size={12} tone="ink" bold>One DRAM bank, commands over time</Label>
        {cmds.map((c, i) => (
          <motion.g key={mode + i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
            <rect x={30 + c.t * sc} y={44} width={c.d * sc - 1.5} height={40} rx={3} fill={palette[tone[c.k]]} fillOpacity={c.k === "RD" ? 0.75 : 0.35} stroke={palette[tone[c.k]]} />
            {c.k !== "RD" && <Label x={30 + (c.t + c.d / 2) * sc} y={68} size={11} tone="ink">{c.k}</Label>}
          </motion.g>
        ))}
        <line x1={30} x2={590} y1={96} y2={96} stroke={palette.line} />
        <Label x={590} y={112} anchor="end" size={11}>time → (illustrative units)</Label>
        {[["ACT", "open a row (copy it into the row buffer)", "plum"], ["RD", "read one burst from the open row", "sage"], ["PRE", "close the row (write it back)", "ochre"]].map(([k, d, tn], i) => (
          <g key={k}>
            <rect x={30} y={128 + i * 18} width={12} height={12} rx={2} fill={palette[tn as Tone]} fillOpacity={0.6} />
            <Label x={48} y={138 + i * 18} anchor="start" size={11}><tspan fontWeight={700}>{k}</tspan>: {d}</Label>
          </g>
        ))}
      </Svg>
      <Stats items={[["Bursts delivered", `${reads}`], ["Time spent moving data", `${Math.round((reads * RD / t) * 100)}%`], ["Time on row open/close", `${Math.round(((t - reads * RD) / t) * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Sector efficiency: a warp reading floats at a stride.
 * ------------------------------------------------------------------------- */
function Sectors() {
  const [stride, setStride] = useState(1);
  const addrs = Array.from({ length: 32 }, (_, i) => i * stride * 4);
  const sectors = new Set(addrs.map((a) => Math.floor(a / 32)));
  const nS = sectors.size;
  const eff = 128 / (nS * 32);
  const showSectors = 32;
  const sw = 560 / showSectors;
  return (
    <div>
      <Svg w={620} h={170} label="32 threads each reading one 4-byte float; the memory system fetches whole 32-byte sectors">
        <Label x={30} y={22} anchor="start" size={12} tone="ink" bold>Memory, in 32-byte sectors (first {showSectors} shown)</Label>
        {Array.from({ length: showSectors }).map((_, s) => {
          const hit = sectors.has(s);
          return (
            <g key={s}>
              <motion.rect x={30 + s * sw} y={36} width={sw - 2} height={46} rx={3} stroke={palette.line} initial={false}
                animate={{ fill: hit ? palette.ochre : palette.sunken, fillOpacity: hit ? 0.35 : 1 }} />
              {Array.from({ length: 8 }).map((_, w) => {
                const used = addrs.includes((s * 8 + w) * 4);
                return used ? <rect key={w} x={30 + s * sw + 1} y={38 + w * 5.5} width={sw - 4} height={4.5} fill={palette.clay} rx={1} /> : null;
              })}
            </g>
          );
        })}
        <rect x={30} y={100} width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.35} stroke={palette.line} />
        <Label x={48} y={110} anchor="start" size={11}>sector fetched from HBM / L2</Label>
        <rect x={250} y={102} width={12} height={6} rx={1} fill={palette.clay} />
        <Label x={268} y={110} anchor="start" size={11}>4 bytes a thread actually wanted</Label>
        <Label x={30} y={146} anchor="start" size={12} tone="ink">
          Thread i reads float number i × {stride}: {nS} sector{nS > 1 ? "s" : ""} = {nS * 32} bytes fetched for 128 useful bytes
        </Label>
      </Svg>
      <div className="mt-3"><Slider label="Stride (floats)" value={stride} min={1} max={16} onChange={setStride} /></div>
      <Stats items={[["Sectors per warp load", `${nS}`], ["Useful bytes", `${Math.round(eff * 100)}%`], ["Effective bandwidth on H100", `≈ ${(3.35 * eff).toFixed(2)} TB/s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Little's law: how many bytes must be in flight?
 * ------------------------------------------------------------------------- */
function Littles() {
  const [bw, setBw] = useState(3.35);
  const [lat, setLat] = useState(500);
  const inflight = bw * 1e12 * lat * 1e-9; // bytes
  const perSM = inflight / 132;
  const warps = perSM / 512;
  const maxW = 64;
  return (
    <div>
      <Svg w={620} h={190} label="A pipe from HBM to the SMs: its length is the latency, its width the bandwidth, and its volume the bytes that must be in flight">
        <Label x={30} y={24} anchor="start" size={12} tone="ink" bold>The memory pipe</Label>
        <rect x={30} y={50} width={70} height={80} rx={8} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} />
        <Label x={65} y={94} size={12} tone="ink" bold>HBM</Label>
        <motion.rect x={100} y={+(90 - (4 + (bw / 8) * 30)).toFixed(1)} height={+(8 + (bw / 8) * 60).toFixed(1)} initial={false} animate={{ width: 50 + (lat / 1000) * 330 }} rx={4} fill={palette.ochre} fillOpacity={0.35} stroke={palette.ochre} />
        <motion.rect initial={false} animate={{ x: 150 + (lat / 1000) * 330 }} y={50} width={80} height={80} rx={8} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} />
        <motion.text initial={false} animate={{ x: 190 + (lat / 1000) * 330 }} y={94} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>132 SMs</motion.text>
        <Label x={30} y={160} anchor="start" size={12}>length = latency ({lat} ns) · width = bandwidth ({bw.toFixed(2)} TB/s) · volume = bytes in flight</Label>
        <Label x={30} y={180} anchor="start" size={12} tone="ink">Bytes in flight ≈ bandwidth × latency = <tspan fontWeight={700}>{(inflight / 1e6).toFixed(2)} MB</tspan> (≈ {(perSM / 1024).toFixed(1)} KB per SM)</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Bandwidth" value={bw} min={1} max={8} step={0.05} onChange={setBw} format={(v) => `${v.toFixed(2)} TB/s`} />
        <Slider label="Latency" value={lat} min={200} max={1000} step={50} onChange={setLat} format={(v) => `${v} ns`} />
      </div>
      <Stats items={[
        ["Needed per SM", `${(perSM / 1024).toFixed(1)} KB`],
        ["Warps waiting on one 16 B/lane load", `${warps.toFixed(0)} per SM`],
        ["Max warps per SM", `${maxW}`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Three ways to fill shared memory.
 * ------------------------------------------------------------------------- */
const WAYS = {
  sync: {
    label: "Classic load/store", path: ["HBM", "L2", "Registers", "Shared"], busy: "all 128 threads",
    instr: "8 loads + 8 stores per thread, plus address math", note: "Each thread loads 16 B into a register, stalls until it arrives, stores it to shared memory, then everyone meets at __syncthreads().",
  },
  async: {
    label: "cp.async (Ampere)", path: ["HBM", "L2", "Shared"], busy: "all 128 threads, briefly",
    instr: "8 cp.async per thread, plus address math", note: "Each thread issues 16-byte copies that go straight to shared memory. The instruction returns at once; the thread waits only when it needs the data.",
  },
  tma: {
    label: "TMA (Hopper)", path: ["HBM", "L2", "Shared"], busy: "1 thread, 1 instruction",
    instr: "1 instruction for the whole 2-D tile", note: "One thread hands the Tensor Memory Accelerator a tile description (tensor map + coordinates). The TMA generates every address and signals a barrier when the bytes have landed.",
  },
} as const;
type Way = keyof typeof WAYS;

function CopyPaths() {
  const [w, setW] = useState<Way>("sync");
  const d = WAYS[w];
  const nodes: [string, number][] = [["HBM", 40], ["L2", 190], ["Registers", 340], ["Shared", 490]];
  const on = (n: string) => (d.path as readonly string[]).includes(n);
  return (
    <div>
      <Choice value={w} onChange={setW} options={(Object.keys(WAYS) as Way[]).map((k) => ({ value: k, label: WAYS[k].label }))} />
      <Svg w={640} h={170} label="The path a tile takes from HBM to shared memory for each copy method">
        {nodes.map(([n, x]) => <Box key={n} x={x} y={40} w={110} h={54} label={n} sub={n === "Shared" ? "memory (SMEM)" : n === "Registers" ? "of each thread" : n === "L2" ? "50 MB cache" : "80 GB"} tone={n === "HBM" ? "plum" : n === "Shared" ? "sage" : n === "Registers" ? "clay" : "blue"} fill active={on(n)} size={13} />)}
        <Arrow x1={150} y1={67} x2={188} y2={67} />
        <Arrow x1={300} y1={67} x2={338} y2={67} active={w === "sync"} />
        <Arrow x1={450} y1={67} x2={488} y2={67} active={w === "sync"} />
        <motion.path d="M 300 80 C 360 140, 430 140, 488 82" fill="none" stroke={palette.sage} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: w === "sync" ? 0.12 : 1 }} />
        <motion.g initial={false} animate={{ opacity: w === "sync" ? 0 : 1 }}><Label x={395} y={136} size={11} tone="sage" bold>bypasses registers</Label></motion.g>
        <Label x={320} y={162} size={12} tone="ink">Busy issuing the copy: <tspan fontWeight={700}>{d.busy}</tspan></Label>
      </Svg>
      <Stats items={[["Instructions for one 128×64 BF16 tile (16 KB)", d.instr], ["Registers used to stage data", w === "sync" ? "yes" : "none"]]} />
      <p className="mt-2 text-center text-sm text-soft">{d.note}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. The ring of stages.
 * ------------------------------------------------------------------------- */
function Ring() {
  type St = { tile: number | null; st: "empty" | "loading" | "ready" | "compute" };
  const steps: { title: string; text: ReactNode; s: St[] }[] = [
    { title: "Prologue: issue copies for tiles 0 and 1", text: <>Before any math, start two copies. They return immediately; the bytes travel in the background. Stage 2 stays free for now.</>,
      s: [{ tile: 0, st: "loading" }, { tile: 1, st: "loading" }, { tile: null, st: "empty" }] },
    { title: "Wait for tile 0, then compute it; issue tile 2", text: <>The threads wait only until tile 0 has landed, then run tensor-core math on stage 0. In the same breath they issue the copy for tile 2 into the free stage 2.</>,
      s: [{ tile: 0, st: "compute" }, { tile: 1, st: "ready" }, { tile: 2, st: "loading" }] },
    { title: "Compute tile 1; refill stage 0 with tile 3", text: <>Stage 0 is finished, so it is reused for tile 3. Tile 1 has been waiting, ready, so math starts on it without any stall.</>,
      s: [{ tile: 3, st: "loading" }, { tile: 1, st: "compute" }, { tile: 2, st: "ready" }] },
    { title: "Compute tile 2; refill stage 1 with tile 4", text: <>The pattern repeats: every stage cycles loading → ready → compute → loading. Two copies are always in flight while one tile is being multiplied.</>,
      s: [{ tile: 3, st: "ready" }, { tile: 4, st: "loading" }, { tile: 2, st: "compute" }] },
    { title: "Steady state", text: <>Time per tile is now about max(copy, math), not their sum. The number of stages sets how much latency can hide: more stages, more bytes in flight, more shared memory used.</>,
      s: [{ tile: 3, st: "compute" }, { tile: 4, st: "ready" }, { tile: 5, st: "loading" }] },
  ];
  const tone: Record<St["st"], Tone> = { loading: "plum", compute: "clay", ready: "sage", empty: "line" };
  return (
    <Stepper steps={steps.map(({ title, text }) => ({ title, text }))} render={(k) => {
      const cur = steps[k].s;
      const done = (t: number) => k >= 1 && t < (cur.find((c) => c.st === "compute")?.tile ?? 0);
      return (
        <Svg w={620} h={200} label="Three shared-memory stages cycling between loading, ready and computing">
          <Label x={30} y={22} anchor="start" size={12} tone="ink" bold>K tiles of A and B, in HBM</Label>
          {Array.from({ length: 8 }).map((_, t) => {
            const c = cur.find((x) => x.tile === t);
            const tn: Tone | undefined = c ? tone[c.st] : done(t) ? "line" : undefined;
            return (
              <g key={t}>
                <motion.rect x={30 + t * 46} y={32} width={40} height={28} rx={5} stroke={palette.line} initial={false}
                  animate={{ fill: tn ? palette[tn] : palette.sunken, fillOpacity: tn ? (done(t) && !c ? 0.15 : 0.4) : 1 }} />
                <Label x={50 + t * 46} y={51} size={11} tone="ink">{done(t) && !c ? "✓" : t}</Label>
              </g>
            );
          })}
          {cur.map((c, i) => (
            <Box key={i} x={40 + i * 190} y={94} w={160} h={60} label={`Stage ${i}${c.tile !== null ? ` · tile ${c.tile}` : ""}`} sub={c.st} tone={tone[c.st]} fill size={13} />
          ))}
          <Label x={310} y={184} size={12}>shared memory: 3 stages × (A tile + B tile)</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Timeline: stages vs latency.
 * ------------------------------------------------------------------------- */
function simulate(n: number, S: number, lat: number, xfer: number, math: number) {
  const issue: number[] = [], xs: number[] = [], xe: number[] = [], ms: number[] = [], me: number[] = [];
  for (let i = 0; i < n; i++) {
    // a stage is free when the math S tiles ago finished; with S = 1 we also wait for our own previous math
    issue[i] = i < S ? 0 : me[i - S];
    if (S === 1 && i > 0) issue[i] = me[i - 1];
    xs[i] = Math.max(issue[i] + lat, i > 0 ? xe[i - 1] : 0);
    xe[i] = xs[i] + xfer;
    ms[i] = Math.max(xe[i], i > 0 ? me[i - 1] : 0);
    me[i] = ms[i] + math;
  }
  return { issue, xs, xe, ms, me, total: me[n - 1] };
}

function Timeline() {
  const [S, setS] = useState(1);
  const [lat, setLat] = useState(6);
  const [math, setMath] = useState(4);
  const xfer = 2, n = 8;
  const r = simulate(n, S, lat, xfer, math);
  const ref = simulate(n, 1, lat, xfer, math).total;
  const sc = 560 / ref;
  const rows = Math.min(S, 4);
  const busy = (n * math) / r.total;
  return (
    <div>
      <Choice label="Shared-memory stages" value={S} onChange={setS} options={[1, 2, 3, 4].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={620} h={90 + rows * 30} label="Timeline of copies and tensor-core math for eight tiles, with a chosen number of pipeline stages">
        <Label x={30} y={18} anchor="start" size={12} tone="ink" bold>Copies (light = waiting on latency, dark = bytes arriving)</Label>
        {Array.from({ length: n }).map((_, i) => {
          const y = 26 + (i % rows) * 30;
          return (
            <g key={i}>
              <motion.rect initial={false} animate={{ x: 30 + r.issue[i] * sc, width: Math.max(1, (r.xs[i] - r.issue[i]) * sc - 1) }} y={y} height={22} rx={3} fill={palette.plum} fillOpacity={0.15} stroke={palette.plum} strokeOpacity={0.4} />
              <motion.rect initial={false} animate={{ x: 30 + r.xs[i] * sc, width: xfer * sc - 1 }} y={y} height={22} rx={3} fill={palette.plum} fillOpacity={0.6} />
            </g>
          );
        })}
        <Label x={30} y={44 + rows * 30} anchor="start" size={12} tone="ink" bold>Tensor-core math</Label>
        {Array.from({ length: n }).map((_, i) => (
          <motion.rect key={"m" + i} initial={false} animate={{ x: 30 + r.ms[i] * sc, width: math * sc - 1 }} y={52 + rows * 30} height={22} rx={3} fill={palette.clay} fillOpacity={0.6} />
        ))}
        <line x1={30 + ref * sc} x2={30 + ref * sc} y1={20} y2={80 + rows * 30} stroke={palette.line} strokeDasharray="3 3" />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Copy latency" value={lat} min={0} max={12} onChange={setLat} format={(v) => `${v} units`} />
        <Slider label="Math per tile" value={math} min={1} max={8} onChange={setMath} format={(v) => `${v} units`} />
      </div>
      <Stats items={[["Total time", `${r.total} units`], ["vs 1 stage", `${(ref / r.total).toFixed(2)}× faster`], ["Tensor cores busy", `${Math.round(busy * 100)}%`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Both the fast matrix multiply and FlashAttention rest on one promise: the next tile is always there when the tensor cores want it. Who keeps
        that promise? An H100 can do almost a thousand trillion operations per second, but it reads its memory at only 3.35 TB/s, and every byte takes hundreds of cycles to arrive. This chapter is
        about the two halves of the answer: <strong>HBM</strong>, the memory that makes multi-terabyte-per-second bandwidth possible at all,
        and <strong>asynchronous copy</strong>, the machinery that moves those bytes into the SM while the tensor cores are busy with the previous ones.
      </p>
      <p>
        You will see why HBM is built wide rather than fast, why scattered reads waste most of it, how much data must be &ldquo;in the air&rdquo;
        to use it, and how <code>cp.async</code> and the Tensor Memory Accelerator turn a load-wait-compute loop into a pipeline.
      </p>

      <h2>Why HBM is wide, not fast</h2>
      <p>
        Bandwidth is a product of two things: how many wires (bits) you have, and how many times per second each wire can change value.
        A gaming GPU&apos;s GDDR memory takes the &ldquo;fast&rdquo; route: a 384-bit bus whose pins toggle about 21 billion times a second, across
        centimetres of circuit board. That is hard and power-hungry, and it tops out around 1 TB/s.
      </p>
      <p>
        <strong>High Bandwidth Memory</strong> takes the &ldquo;wide&rdquo; route. Each HBM <em>stack</em> is 4 to 12 DRAM dies piled on top of each other
        and connected vertically by thousands of tiny copper columns (<Term tip="Through-silicon vias: vertical wires that pass straight through a thinned silicon die.">TSVs</Term>).
        A stack talks to the GPU over a <strong>1,024-bit</strong> interface. Such a wide bus is only possible because the stack sits a few
        millimetres from the GPU on a shared slab of silicon, the <Term tip="A thin silicon base on which the GPU die and HBM stacks are mounted side by side, wired together with very fine traces.">interposer</Term>,
        where wires can be packed far denser than on a circuit board. Short wires also mean less energy per bit.
      </p>
      <Figure title="Many wires beat fast wires" caption="Pick a GPU. Watch the wire thickness and the bus width: the GDDR card has twelve thin 32-bit links, the HBM parts have five to eight 1,024-bit ones. Bandwidth is bus width × per-pin rate, and HBM wins on width while running each pin several times slower.">
        <Package />
      </Figure>
      <p>
        Real numbers: an H100 SXM has five active HBM3 stacks, a 5,120-bit bus and 3.35 TB/s. An H200 uses six faster HBM3e stacks for 4.8 TB/s
        and 141 GB. A B200 has eight stacks, about 8 TB/s. The price is cost and supply: HBM is several times more expensive per gigabyte than
        ordinary DRAM, and the advanced packaging needed to mount it is a well-known production bottleneck.
      </p>
      <Callout kind="note" title="Inside a stack">
        A HBM3 stack is split into 16 independent 64-bit <em>channels</em>, each split again into two 32-bit <em>pseudo-channels</em>, so one stack
        is really 32 small memories working in parallel. Each has its own <strong>banks</strong>. The GPU&apos;s memory controllers (on H100, ten 512-bit controllers,
        two per stack) spread consecutive addresses across all of them so that a big sequential read keeps every channel busy at once.
      </Callout>

      <h2>Memory likes to be read in long runs</h2>
      <p>
        Peak bandwidth assumes you ask for the right kind of bytes. Inside every DRAM bank the data sits in rows, and a row must be
        <strong> opened</strong> (copied into a small buffer next to the bank) before any of it can be read, then <strong>closed</strong> before another
        row in the same bank can be opened. Once a row is open, reading consecutive bursts from it is fast. Jumping to a new row every time is slow.
      </p>
      <Figure title="Reading in order avoids the reopening cost" caption="Switch between the two patterns. With sequential addresses most of the time is spent actually sending data (green). With scattered addresses each read pays for opening and closing a row, and the bank is busy doing bookkeeping most of the time. Timings are illustrative; the controller hides some of this by juggling many banks at once.">
        <RowBuffer />
      </Figure>
      <p>
        So the coalescing rule from <em>GPU memory hierarchy</em> has a second reason behind it. Scattered reads waste most of each 32-byte sector, <em>and</em> they
        make the memory open and close rows all the time. The figure puts a number on the first part.
      </p>
      <Figure title="Spread-out reads waste most of each trip" caption="Drag the stride. At stride 1 the warp's 128 bytes fill exactly 4 sectors: 100% useful. At stride 8 or more, every thread lands in its own sector and only 12.5% of the fetched bytes are used, so a 3.35 TB/s memory behaves like a 0.42 TB/s one.">
        <Sectors />
      </Figure>
      <p>
        For inference this is mostly good news: weight matrices and cached keys and values are large blocks, read front to back. The rule
        for kernel writers is to lay data out so that neighbouring threads read neighbouring addresses, and to move it in big tiles.
      </p>

      <h2>Why a few warps cannot ask for enough</h2>
      <p>
        Remember <strong>Little&apos;s law</strong> from <em>GPU memory hierarchy</em>: the bytes in flight must equal bandwidth times latency. There we used the wait on a quiet
        GPU, about 480 cycles, and got 6 KB per SM. When the memory is busy, requests queue up behind each other and the wait grows. So let us plan
        with 500 nanoseconds, about twice as long:
      </p>
      <Tex block>{"\\text{bytes in flight} = \\text{bandwidth} \\times \\text{latency} \\approx 3.35\\,\\text{TB/s} \\times 500\\,\\text{ns} \\approx 1.7\\,\\text{MB}"}</Tex>
      <Analogy title="Think of it like a pipeline of trucks">
        <p>
          A warehouse ships goods along a long road. The road can carry a truck every few seconds, but each trip takes an hour. If the factory orders
          one truck and waits for it before ordering the next, the road sits almost empty. To use the road fully, the factory must keep an hour&apos;s
          worth of trucks on the road at all times: many orders placed <em>before</em> the first one arrives. The road is the memory bus, its
          length is latency, and the trucks on the road are the bytes in flight.
        </p>
      </Analogy>
      <Figure title="Keep enough requests in the pipe" caption="Drag latency and bandwidth. The volume of the pipe is the data that must be requested but not yet delivered. On an H100 with a 500 ns wait it is about 13 KB per SM. If each warp can have only one 16-byte-per-lane load (512 B) outstanding, that needs about 25 warps per SM doing nothing but waiting.">
        <Littles />
      </Figure>
      <p>
        Spread over 132 SMs that is about 13 KB each, or some 25 warps doing nothing but waiting. That number is the problem. A tensor-core
        GEMM wants few, fat warps, each holding a large FP32 accumulator in registers, so there are not 25 spare warps per SM to sit waiting on loads. We need
        a single warp to be able to keep <em>many</em> kilobytes in flight while it does something else. That is what asynchronous copy provides.
      </p>

      <h2>Copies that run in the background: cp.async and TMA</h2>
      <p>
        The classic way to fill shared memory, from <em>Making a matrix multiply fast</em>, is: each thread loads a value from global memory into a register,
        stores it into shared memory, and everyone waits at <code>__syncthreads()</code>. Every byte passes through a register, every thread spends
        instructions on it, and while the load is outstanding the thread cannot use that register for anything else.
      </p>
      <p>
        You have already met the two better ways by name. Now see how they work. Ampere added <code>cp.async</code>: a copy from global memory straight into shared memory. The thread issues it and moves on; the data never
        touches its registers. Later it asks, &ldquo;have my copies landed yet?&rdquo; and waits only then. Hopper added the <strong>Tensor Memory Accelerator
        (TMA)</strong>, a small copy engine in each SM. One thread gives it a description of a whole 2-D (up to 5-D) tile, and the TMA computes every
        address, moves the bytes, and signals a barrier in shared memory when they have arrived.
      </p>
      <Figure title="Who does the carrying?" caption="Switch between the three methods. Notice which boxes the data passes through and who is busy issuing the copy: all threads with registers in the way, all threads briefly, or one thread once.">
        <CopyPaths />
      </Figure>
      <Code title="Hopper: one thread asks the TMA for a whole tile (CUDA C++, simplified from the CUDA Programming Guide)">{`
__shared__ alignas(128) __nv_bfloat16 tile[64][64];   // 8 KB
__shared__ cuda::barrier<cuda::thread_scope_block> bar;
if (threadIdx.x == 0) init(&bar, blockDim.x);
__syncthreads();

cuda::barrier<cuda::thread_scope_block>::arrival_token tok;
if (threadIdx.x == 0) {
  // tensor_map describes the global matrix; (x, y) picks the tile
  cde::cp_async_bulk_tensor_2d_global_to_shared(&tile, &tensor_map, x, y, bar);
  tok = cuda::device::barrier_arrive_tx(bar, 1, sizeof(tile)); // expect 8 KB
} else {
  tok = bar.arrive();
}
// ... free to do other work here ...
bar.wait(std::move(tok));     // returns once all 8 KB have landed`}</Code>

      <h2>The pipeline: compute one tile while the next ones load</h2>
      <p>
        Non-blocking copies are only useful if there is somewhere for the next tile to go while the current one is being used. So the kernel splits its
        shared memory into several <strong>stages</strong>, a ring of buffers. While the tensor cores work on stage 0, copies are filling stages 1 and 2.
        When stage 0 is done, it is refilled with a tile further ahead. This is <strong>software pipelining</strong>.
      </p>
      <Figure title="Load one while computing another" caption="Step through the ring. Watch each stage cycle loading (purple) → ready (green) → compute (red) → loading. From step 2 on, the tensor cores never wait: the next tile is always already there.">
        <Ring />
      </Figure>
      <Code title="a 3-stage cp.async pipeline on Ampere (sketch; load_tile_async issues one 16-byte cp.async per thread per chunk)">{`
constexpr int STAGES = 3;
for (int s = 0; s < STAGES - 1; ++s) {           // prologue: start 2 copies
  load_tile_async(smem[s], A, B, s);
  __pipeline_commit();
}
for (int k = 0; k < num_k_tiles; ++k) {
  __pipeline_wait_prior(STAGES - 2);            // tile k has landed
  __syncthreads();                              // ...for every thread
  int next = k + STAGES - 1;                    // refill last step's stage
  if (next < num_k_tiles) load_tile_async(smem[next % STAGES], A, B, next);
  __pipeline_commit();
  mma_on_tile(smem[k % STAGES], acc);           // tensor cores, copies in flight
}`}</Code>
      <p>
        How many stages? Enough to cover the latency. With one buffer, every tile pays the full trip. With two, one copy overlaps one tile of math, which is
        enough only if the latency is shorter than the math. When latency is long, three or four stages keep several copies in flight at once, exactly as
        Little&apos;s law asked.
      </p>
      <Figure title="Two buffers hide the wait" caption="Choose the number of stages and drag the latency. With 1 stage the tensor cores (red) sit idle during every copy. With 2 stages short latencies are hidden, but long ones still leave gaps. With 3–4 stages the red bars run back to back and the run approaches 8 × math time. The dashed line marks the 1-stage finish.">
        <Timeline />
      </Figure>
      <Picture>
        <p>
          A conveyor of shared-memory slots running in a ring. Copies are dropped onto the far end of the conveyor long before they are needed, the
          tensor cores eat from the near end, and as long as the conveyor is long enough (enough stages) to span the memory latency, they never see an empty slot.
        </p>
      </Picture>
      <Callout kind="warn" title="Overlap hides the shorter job, not the longer one">
        With perfect overlap, time ≈ <Tex>{"n \\cdot \\max(T_{copy}, T_{math})"}</Tex>. If moving the bytes is the slower part, as in decode, the kernel is
        memory-bound and no pipeline can make it faster than bandwidth allows. What pipelining buys there is reaching that bandwidth limit at all,
        instead of falling well short of it because of latency. Stages also cost shared memory (228 KB per SM on H100), which caps tile sizes.
      </Callout>
      <Quiz
        q="A kernel streams weights for a decode step. Its loads are perfectly coalesced, but profiling shows only 40% of peak HBM bandwidth. What is the most likely fix?"
        choices={["Use FP32 instead of BF16", "Keep more bytes in flight: more pipeline stages, or more warps issuing loads", "Use fewer, larger warps", "Add __syncthreads() after every load"]}
        answer={1}
        explain="Coalescing is fine, so each request is efficient; there just are not enough requests outstanding to cover the latency (Little's law). Deeper async pipelines or more concurrent loads raise the bytes in flight until the bus is full."
      />
      <Quiz
        q="Why does cp.async help even when a kernel has plenty of warps?"
        choices={[
          "It makes HBM faster",
          "Data skips the registers, so threads spend fewer instructions and registers on copying and those registers can hold accumulators instead",
          "It removes the need for shared memory",
          "It compresses the data",
        ]}
        answer={1}
        explain="The bytes take the same trip from HBM. The saving is inside the SM: no register staging, fewer instructions, and the thread is free to keep computing while the copy completes."
      />

      <Recap items={[
        <>HBM gets its bandwidth from <strong>width</strong>: 1,024 bits per stack, stacks millimetres from the GPU on an interposer. Bandwidth = bus width × per-pin rate.</>,
        <>DRAM is fastest on long sequential runs; the SM moves 32-byte sectors, so scattered or strided reads waste most of the bandwidth.</>,
        <><strong>Little&apos;s law</strong>: to use bandwidth B with latency L you need B × L bytes in flight, about 1.7 MB (13 KB per SM) on an H100.</>,
        <><code>cp.async</code> (Ampere) copies global → shared without registers and without blocking; the <strong>TMA</strong> (Hopper) moves a whole tile from one instruction and signals a barrier.</>,
        <>A multi-stage ring of shared-memory buffers overlaps copies with tensor-core math, so time per tile approaches max(copy, math).</>,
      ]} />
      <p>Next: <em>Warp specialization</em>, because every warp here still does two jobs, copying and computing, and splitting those jobs closes the last gaps.</p>
    </>
  );
}
