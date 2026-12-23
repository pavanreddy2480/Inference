"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Box, Arrow, Code, DataTable, Tex, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * 1. Instruction streams: everyone does everything vs specialized roles.
 * ------------------------------------------------------------------------- */
type Op = "addr" | "copy" | "sync" | "wait" | "mma" | "arrive" | "idle";
const OPS: Record<Op, { tone: Tone; name: string }> = {
  addr: { tone: "blue", name: "address math" },
  copy: { tone: "plum", name: "issue copy" },
  sync: { tone: "ochre", name: "barrier / __syncthreads" },
  wait: { tone: "ochre", name: "barrier / __syncthreads" },
  arrive: { tone: "sage", name: "signal barrier" },
  mma: { tone: "clay", name: "tensor-core MMA" },
  idle: { tone: "line", name: "asleep (costs nothing)" },
};
const UNIFORM: Op[] = ["addr", "addr", "copy", "copy", "sync", "mma", "mma", "mma", "mma", "sync", "addr", "addr", "copy", "copy", "sync", "mma", "mma", "mma", "mma", "sync", "addr", "addr"];
const PRODUCER: Op[] = ["addr", "copy", "idle", "idle", "idle", "addr", "copy", "idle", "idle", "idle", "addr", "copy", "idle", "idle", "idle", "addr", "copy", "idle", "idle", "idle", "addr", "copy"];
const CONSUMER: Op[] = ["wait", "mma", "mma", "mma", "mma", "arrive", "mma", "mma", "mma", "mma", "arrive", "mma", "mma", "mma", "mma", "arrive", "mma", "mma", "mma", "mma", "arrive", "mma"];

function Streams() {
  const [mode, setMode] = useState<"uni" | "spec">("uni");
  const cw = 24;
  const row = (ops: Op[], y: number, label: string, sub: string) => (
    <g>
      <Label x={16} y={y + 14} anchor="start" size={12} tone="ink" bold>{label}</Label>
      <Label x={16} y={y + 30} anchor="start" size={11}>{sub}</Label>
      {ops.map((o, i) => (
        <motion.rect key={mode + y + i} x={130 + i * cw} y={y} width={cw - 3} height={32} rx={4} fill={palette[OPS[o].tone]}
          fillOpacity={o === "idle" ? 0.08 : o === "mma" ? 0.7 : 0.4} stroke={o === "idle" ? palette.line : "none"} strokeDasharray="2 2"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.02 }} />
      ))}
    </g>
  );
  const cons = mode === "uni" ? UNIFORM : CONSUMER;
  const mmaShare = cons.filter((o) => o === "mma").length / cons.length;
  const legend: Op[] = ["mma", "addr", "copy", "sync", "arrive", "idle"];
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "uni", label: "Every warp does everything" }, { value: "spec", label: "Producer + consumers" }]} />
      <Svg w={680} h={190} label="Instruction streams of the warps in a GEMM kernel, colour-coded by kind of instruction">
        {mode === "uni"
          ? row(UNIFORM, 30, "Warps 0–7", "all identical")
          : <>{row(PRODUCER, 14, "Producer warp", "1 warp")}{row(CONSUMER, 62, "Consumer warps", "the rest")}</>}
        <Label x={130} y={118} anchor="start" size={11}>time →</Label>
        {legend.map((o, i) => (
          <g key={o}>
            <rect x={130 + (i % 3) * 190} y={134 + Math.floor(i / 3) * 22} width={14} height={14} rx={3} fill={palette[OPS[o].tone]} fillOpacity={o === "idle" ? 0.1 : 0.55} stroke={o === "idle" ? palette.line : "none"} />
            <Label x={150 + (i % 3) * 190} y={145 + Math.floor(i / 3) * 22} anchor="start" size={11}>{OPS[o].name}</Label>
          </g>
        ))}
      </Svg>
      <Stats items={[["Consumer slots issuing MMA", `${Math.round(mmaShare * 100)}%`], ["Who waits on memory", mode === "uni" ? "everyone, together" : "only the producer"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The ring with full/empty barriers.
 * ------------------------------------------------------------------------- */
function Roles() {
  const steps: { title: string; text: ReactNode }[] = [
    { title: "Producer waits for an empty slot", text: <>The producer owns data movement. Before reusing slot 0 it waits on slot 0&apos;s <strong>empty</strong> barrier. At the start every slot is empty, so it passes at once.</> },
    { title: "Producer asks the TMA to fill the slot", text: <>One thread issues a TMA copy of the next A and B tiles into slot 0 and tells slot 0&apos;s <strong>full</strong> barrier how many bytes to expect. Then it moves straight on to slot 1.</> },
    { title: "Bytes land; the full barrier flips", text: <>The TMA hardware counts bytes into the barrier. When all have arrived the barrier completes by itself, and consumers sleeping on it wake up. Meanwhile slot 1 is already filling.</> },
    { title: "Consumers multiply from the slot", text: <>Consumer warpgroups never touch global memory. They issue <code>wgmma</code> on slot 0 straight from shared memory, accumulating into registers.</> },
    { title: "Consumers signal empty; the ring turns", text: <>When their MMAs on slot 0 are done, the consumers arrive on slot 0&apos;s <strong>empty</strong> barrier. The producer, which has been filling slots 1 and 2, can now refill slot 0 with a tile further ahead.</> },
  ];
  const slots: { tone: Tone; t: string }[][] = [
    [{ tone: "line", t: "empty" }, { tone: "line", t: "empty" }, { tone: "line", t: "empty" }],
    [{ tone: "plum", t: "filling" }, { tone: "line", t: "empty" }, { tone: "line", t: "empty" }],
    [{ tone: "sage", t: "full" }, { tone: "plum", t: "filling" }, { tone: "line", t: "empty" }],
    [{ tone: "clay", t: "in use" }, { tone: "sage", t: "full" }, { tone: "plum", t: "filling" }],
    [{ tone: "plum", t: "refill" }, { tone: "clay", t: "in use" }, { tone: "sage", t: "full" }],
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="A producer warp fills shared-memory slots and consumer warps compute from them, coordinated by full and empty barriers">
        <Box x={10} y={40} w={140} h={90} label="Producer" sub="1 warp · TMA" tone="plum" fill active={s <= 1 || s === 4} />
        <Box x={490} y={40} w={140} h={90} label="Consumers" sub="2 warpgroups · wgmma" tone="clay" fill active={s >= 2} />
        <Label x={320} y={30} size={12} tone="ink" bold>shared-memory ring</Label>
        {slots[s].map((c, i) => <Box key={i} x={190 + i * 90} y={50} w={80} h={70} label={`slot ${i}`} sub={c.t} tone={c.tone} fill size={13} />)}
        <Arrow x1={150} y1={85} x2={188} y2={85} tone="plum" active={s === 1 || s === 4} />
        <Arrow x1={452} y1={85} x2={488} y2={85} tone="clay" active={s === 3} />
        <motion.path d="M 230 124 C 230 160, 300 166, 470 150" fill="none" stroke={palette.sage} strokeWidth={2} markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 2 ? 1 : 0.15 }} />
        <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0.3 }}><Label x={350} y={176} size={11} tone="sage" bold>full barrier: “data ready” (completed by the TMA)</Label></motion.g>
        <motion.path d="M 560 132 L 560 210 L 80 210 L 80 134" fill="none" stroke={palette.ochre} strokeWidth={2} strokeDasharray="5 4" markerEnd="url(#arrow)" initial={false} animate={{ opacity: s === 4 ? 1 : 0.15 }} />
        <motion.g initial={false} animate={{ opacity: s === 4 || s === 0 ? 1 : 0.3 }}><Label x={320} y={230} size={11} tone="ochre" bold>empty barrier: “slot free” (consumers → producer)</Label></motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Inside one mbarrier: arrivals and transaction bytes.
 * ------------------------------------------------------------------------- */
function Mbarrier() {
  const total = 32;
  const steps = [
    { title: "Initialise", text: <>The barrier lives in shared memory. It is created expecting <strong>1 arrival</strong> (the producer thread). Its <strong>phase</strong> bit starts at 0. Consumers call <em>wait(phase 0)</em> and go to sleep.</>, arr: 0, tx: 0, phase: 0, sleeping: true },
    { title: "Producer: arrive and expect 32 KB", text: <>The producer issues the TMA copy and arrives on the barrier saying &ldquo;also expect 32,768 bytes&rdquo;. The arrival count is now met, but bytes are still pending, so the phase cannot complete yet.</>, arr: 1, tx: 32, phase: 0, sleeping: true },
    { title: "Bytes arrive", text: <>As the TMA writes each chunk into shared memory it subtracts the byte count from the barrier. No thread has to do anything.</>, arr: 1, tx: 12, phase: 0, sleeping: true },
    { title: "Count reaches zero: the phase flips", text: <>Arrivals met and zero bytes pending: the phase completes and flips to 1. The consumers waiting on phase 0 wake up, guaranteed that the whole tile is in shared memory.</>, arr: 1, tx: 0, phase: 1, sleeping: false },
    { title: "Reuse for the next round", text: <>The barrier resets its counts automatically. Next time round the ring, consumers wait on phase 1, and so on: the phase bit tells old and new rounds apart, so one barrier serves the whole loop.</>, arr: 0, tx: 0, phase: 1, sleeping: true },
  ];
  return (
    <Stepper steps={steps.map(({ title, text }) => ({ title, text }))} render={(s) => {
      const st = steps[s];
      return (
        <Svg w={620} h={200} label="An mbarrier with an arrival counter, a pending-bytes counter and a phase bit">
          <rect x={150} y={20} width={320} height={130} rx={12} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
          <Label x={310} y={42} size={12} tone="ink" bold>mbarrier (8 bytes in shared memory)</Label>
          <Label x={170} y={74} anchor="start" size={12}>arrivals: <tspan fontWeight={700} fill={palette.ink}>{st.arr} / 1</tspan></Label>
          <Label x={170} y={104} anchor="start" size={12}>bytes pending:</Label>
          <rect x={270} y={92} width={180} height={16} rx={4} fill={palette.sunken} />
          <motion.rect x={270} y={92} height={16} rx={4} fill={palette.ochre} fillOpacity={0.6} initial={false} animate={{ width: (st.tx / total) * 180 }} />
          <Label x={360} y={124} size={11}>{st.tx} KB</Label>
          <Label x={170} y={140} anchor="start" size={12}>phase: <tspan fontWeight={700} fill={st.phase ? palette.sage : palette.ink}>{st.phase}</tspan></Label>
          <Box x={10} y={50} w={110} h={60} label="Producer" sub={s === 1 ? "arrive + expect" : "—"} tone="plum" fill active={s === 1} />
          <Box x={500} y={50} w={110} h={60} label="Consumers" sub={st.sleeping ? "asleep" : "awake!"} tone={st.sleeping ? "line" : "clay"} fill />
          <Arrow x1={122} y1={80} x2={148} y2={80} tone="plum" active={s === 1} />
          <Arrow x1={472} y1={80} x2={498} y2={80} tone="sage" active={s === 3} />
          <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0.2 }}>
            <Label x={310} y={186} size={11} tone="ochre" bold>TMA → shared memory, counting bytes off as they land</Label>
          </motion.g>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Register budget: setmaxnreg.
 * ------------------------------------------------------------------------- */
function Registers() {
  const [nc, setNc] = useState(2);
  const [prod, setProd] = useState(40);
  const [cons, setCons] = useState(232);
  const FILE = 65536;
  const used = 128 * prod + nc * 128 * cons;
  const ok = used <= FILE;
  const even = Math.floor(FILE / ((nc + 1) * 128) / 8) * 8;
  const accum = 128; // 64×256 FP32 tile per warpgroup → 128 regs/thread
  const W = 560, sc = W / FILE;
  return (
    <div>
      <Choice label="Consumer warpgroups" value={nc} onChange={setNc} options={[1, 2, 3].map((v) => ({ value: v, label: String(v) }))} />
      <Svg w={640} h={180} label="The SM's 65,536 registers divided between the producer warpgroup and the consumer warpgroups">
        <Label x={40} y={24} anchor="start" size={12} tone="ink" bold>Register file of one SM: 65,536 × 32-bit (256 KB)</Label>
        <rect x={40} y={36} width={W} height={40} rx={6} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={40} y={36} height={40} rx={6} fill={palette.plum} fillOpacity={0.5} initial={false} animate={{ width: Math.min(W, 128 * prod * sc) }} />
        {Array.from({ length: nc }).map((_, i) => (
          <motion.rect key={i} y={36} height={40} fill={palette.clay} fillOpacity={0.35 + i * 0.12} stroke={palette.card} initial={false}
            animate={{ x: 40 + Math.min(W, (128 * prod + i * 128 * cons) * sc), width: Math.max(0, Math.min(W - Math.min(W, (128 * prod + i * 128 * cons) * sc), 128 * cons * sc)) }} />
        ))}
        {!ok && <Label x={40 + W} y={96} anchor="end" size={12} tone="clay" bold>over budget by {(used - FILE).toLocaleString("en-US")} registers: will not launch</Label>}
        <rect x={40} y={110} width={12} height={12} rx={2} fill={palette.plum} fillOpacity={0.5} />
        <Label x={58} y={120} anchor="start" size={11}>producer: 128 threads × {prod}</Label>
        <rect x={250} y={110} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.5} />
        <Label x={268} y={120} anchor="start" size={11}>consumers: {nc} × 128 threads × {cons}</Label>
        <Label x={40} y={152} anchor="start" size={12} tone="ink">64×256 FP32 accumulator: {accum} regs per consumer thread · even split: {even}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Producer regs" value={prod} min={24} max={256} step={8} onChange={setProd} />
        <Slider label="Consumer regs" value={cons} min={24} max={256} step={8} onChange={setCons} />
      </div>
      <Stats items={[["Registers used", `${used.toLocaleString("en-US")} / 65,536`], ["Consumer room beyond accumulator", `${cons - accum} per thread`], ["Fits?", ok ? "yes" : "no"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Cooperative vs ping-pong consumers.
 * ------------------------------------------------------------------------- */
function PingPong() {
  const [mode, setMode] = useState<"coop" | "pp">("coop");
  const [kind, setKind] = useState<"gemm" | "attn">("gemm");
  const [E, setE] = useState(3);
  const M = 8, tiles = 4;
  const side = kind === "gemm" ? "epilogue" : "softmax";
  type Seg = { wg: 0 | 1; t0: number; d: number; k: "mma" | "side"; tile: number };
  const segs: Seg[] = [];
  let tEnd = 0;
  if (mode === "coop") {
    let t = 0;
    for (let i = 0; i < tiles; i++) {
      for (const wg of [0, 1] as const) segs.push({ wg, t0: t, d: M, k: "mma", tile: i });
      t += M;
      for (const wg of [0, 1] as const) segs.push({ wg, t0: t, d: E, k: "side", tile: i });
      t += E;
    }
    tEnd = t;
  } else {
    // the tensor cores alternate between WG0 and WG1; each WG runs its side job while the other one multiplies
    let tc = 0;
    const free = [0, 0];
    for (let i = 0; i < tiles; i++) {
      const wg = (i % 2) as 0 | 1;
      const s0 = Math.max(tc, free[wg]);
      segs.push({ wg, t0: s0, d: M, k: "mma", tile: i });
      tc = s0 + M;
      segs.push({ wg, t0: tc, d: E, k: "side", tile: i });
      free[wg] = tc + E;
    }
    tEnd = Math.max(...segs.map((s) => s.t0 + s.d));
  }
  const mmaTime = tiles * M;
  const busy = mmaTime / tEnd;
  const ref = tiles * (M + 6);
  const sc = 520 / ref;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Schedule" value={mode} onChange={setMode} options={[{ value: "coop", label: "Cooperative" }, { value: "pp", label: "Ping-pong" }]} />
        <Choice label="Kernel" value={kind} onChange={setKind} options={[{ value: "gemm", label: "GEMM (epilogue)" }, { value: "attn", label: "Attention (softmax)" }]} />
      </div>
      <Svg w={640} h={200} label="Timeline of two consumer warpgroups alternating tensor-core work and side work">
        {[0, 1].map((wg) => <Label key={wg} x={96} y={48 + wg * 44} anchor="end" size={12} tone="ink" bold>Warpgroup {wg + 1}</Label>)}
        <Label x={96} y={150} anchor="end" size={12} tone="ink" bold>Tensor cores</Label>
        {segs.map((s, i) => (
          <motion.g key={mode + kind + i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.03 }}>
            <rect x={110 + s.t0 * sc} y={30 + s.wg * 44} width={Math.max(1, s.d * sc - 2)} height={28} rx={4} fill={s.k === "mma" ? palette.clay : palette.teal} fillOpacity={0.6} />
            {s.d * sc > 40 && <Label x={110 + (s.t0 + s.d / 2) * sc} y={49 + s.wg * 44} size={11} tone="ink">{s.k === "mma" ? `tile ${s.tile + 1}` : side}</Label>}
          </motion.g>
        ))}
        {segs.filter((s) => s.k === "mma").map((s, i) => (
          <rect key={"tc" + i} x={110 + s.t0 * sc} y={134} width={Math.max(1, s.d * sc - 2)} height={24} rx={4} fill={palette.clay} fillOpacity={mode === "coop" ? 0.8 : 0.6} />
        ))}
        <line x1={110} x2={630} y1={170} y2={170} stroke={palette.line} />
        <Label x={630} y={190} anchor="end" size={11}>time → (illustrative units)</Label>
      </Svg>
      <div className="mt-3"><Slider label={`${side[0].toUpperCase() + side.slice(1)} length`} value={E} min={1} max={8} onChange={setE} format={(v) => `${v} units`} /></div>
      <Stats items={[["Total time", `${tEnd} units`], ["Tensor cores busy", `${Math.round(busy * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Hopper vs Blackwell role layout.
 * ------------------------------------------------------------------------- */
function RoleMap() {
  const [gen, setGen] = useState<"h" | "b">("h");
  const H = gen === "h";
  return (
    <div>
      <Choice value={gen} onChange={setGen} options={[{ value: "h", label: "Hopper (H100)" }, { value: "b", label: "Blackwell (B200)" }]} />
      <Svg w={640} h={220} label="Which warps do which job in a warp-specialized GEMM on Hopper and on Blackwell">
        <Box x={20} y={30} w={170} h={70} label="Producer warp" sub="TMA loads" tone="plum" fill />
        <Box x={235} y={30} w={170} h={70} label={H ? "Consumer WG 1" : "MMA warp"} sub={H ? "wgmma + epilogue" : "1 thread issues tcgen05.mma"} tone="clay" fill />
        <Box x={450} y={30} w={170} h={70} label={H ? "Consumer WG 2" : "Epilogue warpgroup(s)"} sub={H ? "wgmma + epilogue" : "TMEM → registers → HBM"} tone={H ? "clay" : "teal"} fill />
        <Arrow x1={190} y1={65} x2={233} y2={65} tone="plum" />
        <Arrow x1={405} y1={65} x2={448} y2={65} tone={H ? "muted" : "clay"} active={!H} />
        <rect x={20} y={128} width={600} height={70} rx={10} fill={palette.sunken} stroke={palette.line} />
        <Label x={320} y={150} size={12} tone="ink" bold>Where the FP32 accumulator lives</Label>
        <Label x={320} y={174} size={12}>{H ? "in the consumers' registers: 128+ per thread, hence setmaxnreg" : "in 256 KB of tensor memory (TMEM) per SM: registers stay free"}</Label>
        <Label x={320} y={192} size={11}>{H ? "each consumer both multiplies and stores its results" : "multiplying and storing results are now separate roles too"}</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter every warp in a GEMM kernel had two jobs: issue copies for future tiles, and multiply the current one. Asynchronous copies
        made the first job cheap, but not free: someone still computes addresses, issues copies, waits at barriers, and all of that sits in the same
        instruction stream as the tensor-core math. On Hopper, with tensor cores much faster than before, those small gaps add up. So what if copying and multiplying were not done by the same warps?
      </p>
      <p>
        <strong>Warp specialization</strong> is the fix: give different warps different jobs. A few <em>producer</em> warps only move data; the
        rest, the <em>consumers</em>, only do math. They talk through barriers in shared memory. This is how the fastest Hopper and Blackwell kernels
        are built, including FlashAttention-3 and the matrix multiplies of CUTLASS, NVIDIA&apos;s open library of kernel building blocks (you will meet it in the next chapter). By the end of this chapter you will be able to read the structure of such a kernel
        and say why each piece is there.
      </p>

      <h2>Why split the jobs</h2>
      <p>
        Picture the instruction stream of one warp in an ordinary pipelined GEMM. It computes some addresses, issues copies, hits a
        <code> __syncthreads()</code>, issues a burst of MMAs, hits another barrier, and repeats. Every warp does the same thing in lockstep, so whenever
        they are all doing bookkeeping, the tensor cores have nothing to do. And if one copy is late, <em>every</em> warp stalls at the barrier together.
      </p>
      <Figure title="Give loading and math to different warps" caption="Toggle between the two designs. Notice the red MMA cells: in the uniform kernel they are interrupted by blue, purple and ochre bookkeeping; with specialization the consumers issue MMAs nearly back to back, and the producer spends most of its time asleep, which costs no issue slots. Instruction mix is illustrative.">
        <Streams />
      </Figure>
      <Analogy title="Think of it like a restaurant kitchen">
        <p>
          Remember the kitchen from Part A, with the chef as compute and the pantry as memory. In a small kitchen every cook fetches their own ingredients,
          so every cook regularly walks away from the stove. A busy kitchen has <em>runners</em> who only fetch, and cooks who never leave the stove.
          The pass between them, the shelf where runners put ingredients and cooks take them, is the shared-memory ring. The runners need no knives and the
          cooks need no trolleys, which is the register story below.
        </p>
      </Analogy>
      <p>
        Two Hopper features make the split practical. The TMA (from <em>HBM controllers and async copy</em>) means a whole tile can be fetched by a single
        thread, so one producer warp is plenty. And <code>wgmma</code> (from <em>Tensor cores and mixed precision</em>) reads its operands from shared memory
        and runs asynchronously, so consumers can keep several MMAs queued.
      </p>

      <h2>The handshake: full and empty barriers</h2>
      <p>
        Producer and consumers share a ring of slots in shared memory, just like the stages of the previous chapter. Each slot has two barriers.
        The <strong>full</strong> barrier says &ldquo;this slot&apos;s data has arrived&rdquo; (producer → consumers). The <strong>empty</strong> barrier says
        &ldquo;we are done with this slot&rdquo; (consumers → producer). Nobody ever waits on anything else.
      </p>
      <Figure title="Full goes forward, empty comes back" caption="Step through one turn of the ring. Watch the two curved arrows: the green 'full' signal goes forward, the dashed 'empty' signal goes back. The producer and consumers never wait for each other directly, only for a slot's state.">
        <Roles />
      </Figure>
      <p>
        The barrier itself is a Hopper hardware object called an <strong>mbarrier</strong>: 8 bytes in shared memory holding an arrival count, a
        count of <Term tip="Bytes that an asynchronous copy has promised to deliver and that the barrier is still waiting for.">pending transaction bytes</Term> and a
        <strong> phase</strong> bit. Its clever part is that the TMA hardware itself counts the bytes in, so the barrier completes exactly when the data is
        really there, without any thread checking.
      </p>
      <Figure title="Wake up when the last byte lands" caption="Step through one round of a single mbarrier. Watch the ochre bar drain as bytes land, and the phase bit flip from 0 to 1 at the moment the consumers wake.">
        <Mbarrier />
      </Figure>
      <Code title="the skeleton of a warp-specialized GEMM on Hopper (simplified pseudo-CUDA, in the style of CUTLASS)">{`
int wg = threadIdx.x / 128;                   // which warpgroup am I?
if (wg == 0) {                                // ---- producer ----
  reg_dealloc<40>();                          // give registers away
  if (threadIdx.x == 0)
    for (int k = 0; k < num_k_tiles; ++k) {
      int s = k % STAGES;
      empty[s].wait(phase_of(k));             // slot free?
      full[s].arrive_expect_tx(TILE_BYTES);
      tma_load(smemA[s], tmapA, k, full[s]);  // TMA counts bytes into full[s]
      tma_load(smemB[s], tmapB, k, full[s]);
    }
} else {                                      // ---- consumers ----
  reg_alloc<232>();                           // take the registers
  float acc[128] = {};                        // 64x256 FP32 tile per warpgroup
  for (int k = 0; k < num_k_tiles; ++k) {
    int s = k % STAGES;
    full[s].wait(phase_of(k));                // data landed?
    wgmma(acc, smemA[s], smemB[s]);           // async tensor-core MMA
    wgmma_wait();
    empty[s].arrive();                        // hand the slot back
  }
  epilogue(acc);                              // scale, convert, store
}`}</Code>
      <Picture>
        <p>
          Two loops, running at the same time on the same SM and never calling each other: a small producer loop that keeps the ring full, and a big
          consumer loop that keeps the tensor cores busy. The ring of slots, with one full and one empty barrier each, is the only thing they share.
        </p>
      </Picture>

      <h2>Different jobs, different register budgets</h2>
      <p>
        Registers are the scarcest resource in a GEMM. An SM has 65,536 32-bit registers. A consumer warpgroup computing a 64×256 output tile in FP32
        needs 16,384 accumulator values, which is 128 registers per thread before it holds a single address or loop counter. A producer needs only a handful.
        But CUDA normally gives every thread in a kernel the <em>same</em> register count. Split evenly over 3 warpgroups (384 threads), that is at most
        about 170 per thread: tight for consumers, wasteful for the producer.
      </p>
      <p>
        Hopper added the <code>setmaxnreg</code> instruction: a warpgroup can give registers back or claim more at run time. CUTLASS&apos;s Hopper
        GEMMs, for example, shrink the producer to 40 registers per thread and grow two consumer warpgroups to 232, which adds up to 64,512 of the
        65,536. FlashAttention-3 uses similar splits.
      </p>
      <Figure title="Share the registers by job" caption="Change the number of consumer warpgroups and drag the register counts. With 2 consumers, 40 and 232 fit; try giving everyone 168 (the even split) and see how little room consumers keep beyond the 128-register accumulator. Push past 65,536 and the kernel cannot launch.">
        <Registers />
      </Figure>
      <DataTable
        head={["", "Producer", "Consumer"]}
        rows={[
          ["How many", "1 warpgroup (often only 1 thread is active)", "1–3 warpgroups"],
          ["Job", "wait for empty slot, issue TMA, set expected bytes", "wait for full slot, wgmma, release slot, epilogue"],
          ["Registers / thread (CUTLASS Hopper GEMM)", "40", "232"],
          ["Touches HBM", "reads A and B", "only to write the output"],
        ]}
      />
      <Quiz
        q="Why can a warp-specialized GEMM get away with only one producer warp, when Little's law asks for over a megabyte in flight?"
        choices={[
          "Because the producer runs at a higher clock",
          "Because each TMA instruction moves a whole tile (tens of KB), and the producer issues several before any are consumed, so a single thread can keep many KB in flight",
          "Because the consumers also load data",
          "Because HBM latency is lower on Hopper",
        ]}
        answer={1}
        explain="Bytes in flight is what matters, not the number of threads. One TMA copy of a 128×64 BF16 tile is 16 KB; with 3–4 stages of A and B tiles in flight, one thread has far more than the ~13 KB per SM that Little's law requires."
      />

      <h2>Ping-pong: two teams take turns</h2>
      <p>
        Specialization removes the copy bookkeeping from the consumers, but they still have one non-MMA job: the <strong>epilogue</strong>. When an output tile
        is finished they scale it, maybe add a bias or apply an activation, convert to BF16 and store it. During that time, if both consumer warpgroups
        worked on the same tile (the <em>cooperative</em> schedule), the tensor cores sit idle.
      </p>
      <p>
        The <strong>ping-pong</strong> schedule gives each consumer warpgroup its own output tile and makes them take turns on the tensor cores: while
        warpgroup 1 runs its MMAs, warpgroup 2 does its epilogue, then they swap. FlashAttention-3 uses exactly this trick for attention, where the side job
        is the softmax. It matters there because exponentials run on a separate, much slower unit: the paper notes that an H100 SXM has 989 TFLOP/s
        of FP16 matmul but only about 3.9 TFLOP/s of special functions such as <Tex>{"\\exp"}</Tex>.
      </p>
      <Figure title="Two teams take turns on the tensor cores" caption="Toggle cooperative and ping-pong, then drag the side-job length. Cooperative leaves a gap in the tensor-core row for every epilogue or softmax. Ping-pong fills it with the other warpgroup's MMAs, as long as the side job is shorter than the MMA work. Durations are illustrative.">
        <PingPong />
      </Figure>
      <p>
        The FlashAttention-3 paper measured the effect directly: ping-pong scheduling took its FP16 forward pass from about 570 to 620–640 TFLOP/s
        (head dimension 128). With the other Hopper techniques it reaches up to about 740 TFLOP/s, 75% of the H100&apos;s dense peak, where
        FlashAttention-2, written in the older all-warps-alike style, managed about 35%.
      </p>

      <h2>Blackwell splits the jobs further</h2>
      <p>
        On Blackwell the trend continues. The MMA instruction (<code>tcgen05.mma</code>) is launched by a <em>single thread</em>, and its accumulator lives
        not in registers but in a new 256 KB per-SM <strong>tensor memory</strong>. So the &ldquo;consumer&rdquo; splits again: one warp only issues MMAs,
        and separate epilogue warps read finished tiles out of tensor memory and store them. The register-budget juggling of Hopper mostly disappears,
        but the shape of the kernel, specialized warps passing slots around a ring through barriers, is the same.
      </p>
      <Figure title="Each new chip splits the jobs further" caption="Switch between the two generations. On Hopper the consumers both multiply and store; on Blackwell loading, multiplying and storing are three separate roles, and the accumulator moves out of the registers.">
        <RoleMap />
      </Figure>
      <Callout>
        Warp specialization turns a kernel into a small <strong>assembly line</strong> inside one SM: loaders, multipliers and finishers, each doing one
        job at full speed, connected by a ring of buffers with full/empty barriers. Everything in this lesson, from tensor cores to HBM to async copy,
        exists to keep the multiply stage of that line from ever waiting.
      </Callout>
      <Callout kind="warn" title="Hard to write, easy to use">
        Slot counts, tile shapes, register splits and barrier phases all interact, and a single wrong phase bit deadlocks the kernel. Almost nobody writes
        these from scratch: they come from CUTLASS, cuBLAS, FlashAttention, or small special-purpose languages such as Triton that generate them (Part F). It also helps mainly
        compute-bound work (prefill, large-batch GEMMs, long-context attention); a batch-1 decode GEMV is limited by HBM bandwidth no matter how the warps are organised.
      </Callout>
      <Quiz
        q="In the ping-pong schedule, what happens if the epilogue takes longer than a tile's MMA work?"
        choices={[
          "Nothing; ping-pong always keeps the tensor cores 100% busy",
          "The tensor cores idle while waiting for a warpgroup to finish its epilogue, so the gain shrinks",
          "The kernel deadlocks",
          "The producer takes over the epilogue",
        ]}
        answer={1}
        explain="Ping-pong can only hide a side job behind the other warpgroup's MMA work. If the side job is longer, the tensor cores finish one warpgroup's tile and then wait. Try it in the figure by dragging the length above 8."
      />

      <Recap items={[
        <><strong>Warp specialization</strong> gives warps different jobs: producers only move data (via TMA), consumers only run tensor-core MMAs.</>,
        <>They share a ring of shared-memory slots, each guarded by a <strong>full</strong> and an <strong>empty</strong> mbarrier; the TMA counts bytes into the full barrier itself.</>,
        <><code>setmaxnreg</code> moves registers from producers (e.g. 40 per thread) to consumers (e.g. 232), which need about 128 just for a 64×256 FP32 accumulator.</>,
        <><strong>Ping-pong</strong> lets two consumer warpgroups alternate, so one&apos;s epilogue or softmax hides behind the other&apos;s MMAs; FlashAttention-3 reaches about 75% of H100 peak this way.</>,
        <>Blackwell goes further: a single thread issues MMAs into tensor memory, and loading, multiplying and storing become three separate roles.</>,
      ]} />
      <p>
        You now know how a fast kernel is made, from the first line of index arithmetic to a small assembly line inside each SM.
      </p>
      <p>Next: <em>cuBLAS, cuDNN and CUTLASS</em>, because you should almost never have to write all of this yourself.</p>
    </>
  );
}
