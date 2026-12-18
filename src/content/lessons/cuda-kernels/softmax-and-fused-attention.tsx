"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

const PEAK = 989e12, BW = 3.35e12; // H100 SXM dense BF16, HBM3
const VOCAB = 128256; // Llama 3

/* ----------------------------------------------------------------------------
 * 1. How many times does each logit cross the HBM bus?
 * ------------------------------------------------------------------------- */
type Pass = { k: string; ops: ("R" | "W")[] };
const IMPLS: { value: string; label: string; passes: Pass[]; note: string; needsFit?: boolean }[] = [
  { value: "naive", label: "Separate kernels", note: "a scale kernel, then max, sum and normalize as three more kernels",
    passes: [{ k: "scale", ops: ["R", "W"] }, { k: "max", ops: ["R"] }, { k: "sum of exp", ops: ["R"] }, { k: "normalize", ops: ["R", "W"] }] },
  { value: "fused3", label: "One kernel, 3 passes", note: "scale folded in; the kernel still reads the row three times",
    passes: [{ k: "max", ops: ["R"] }, { k: "sum of exp", ops: ["R"] }, { k: "normalize", ops: ["R", "W"] }] },
  { value: "online", label: "One kernel, online", note: "max and sum in a single pass (online softmax), then normalize",
    passes: [{ k: "max + sum", ops: ["R"] }, { k: "normalize", ops: ["R", "W"] }] },
  { value: "onchip", label: "Row kept on chip", note: "read once into registers/shared memory, write once", needsFit: true,
    passes: [{ k: "everything", ops: ["R", "W"] }] },
];
function SoftmaxPasses() {
  const [impl, setImpl] = useState("naive");
  const [row, setRow] = useState<"attn" | "vocab">("vocab");
  const [batch, setBatch] = useState(64);
  const n = row === "vocab" ? VOCAB : 4096;
  const rowBytes = n * 4; // FP32 logits
  const fits = rowBytes <= 227e3;
  const it = IMPLS.find((x) => x.value === impl)!;
  const accesses = it.passes.reduce((a, p) => a + p.ops.length, 0);
  const bytes = accesses * rowBytes * batch;
  const ideal = 2 * rowBytes * batch;
  let x = 30;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Row" value={row} onChange={setRow} options={[{ value: "attn", label: "4,096 attention scores" }, { value: "vocab", label: "128,256 vocabulary logits" }]} />
        <Choice label="Kernel" value={impl} onChange={setImpl} options={IMPLS.map((i) => ({ value: i.value, label: i.label }))} />
      </div>
      <Svg w={640} h={162} label="Each pass over the row drawn as read and write boxes; fewer boxes means less HBM traffic">
        {it.passes.map((p, i) => {
          const w = p.ops.length * 58 + 10;
          const gx = x; x += w + 14;
          return (
            <motion.g key={`${impl}-${i}`} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.12 }}>
              <rect x={gx} y={30} width={w} height={70} rx={10} fill={palette.card} stroke={palette.line} />
              <Label x={gx + w / 2} y={50} size={11} tone="ink" bold>{p.k}</Label>
              {p.ops.map((o, j) => (
                <g key={j}>
                  <rect x={gx + 8 + j * 58} y={60} width={50} height={30} rx={6} fill={o === "R" ? palette.blue : palette.clay} fillOpacity={0.4} stroke={o === "R" ? palette.blue : palette.clay} />
                  <Label x={gx + 33 + j * 58} y={80} size={11} tone="ink" bold>{o === "R" ? "read" : "write"}</Label>
                </g>
              ))}
            </motion.g>
          );
        })}
        <Label x={30} y={128} anchor="start" size={12} tone="ink">{it.note} · {accesses} trips per element</Label>
        {it.needsFit && !fits && <Label x={30} y={146} anchor="start" size={12} tone="clay" bold>A 513 KB row does not fit in one SM&apos;s 228 KB of shared memory: not possible here.</Label>}
      </Svg>
      <Slider label="Batch (rows)" value={batch} min={1} max={256} onChange={setBatch} />
      <Stats items={[["Row size (FP32)", fmt(rowBytes, "B")], ["HBM traffic", fmt(bytes, "B")], ["Time at 3.35 TB/s", `${((bytes / BW) * 1e6).toFixed(1)} µs`], ["vs read-once-write-once", `${(bytes / ideal).toFixed(1)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Butterfly reduction with warp shuffles.
 * ------------------------------------------------------------------------- */
const LANES = [3, 7, 1, 4, 9, 2, 6, 5];
function shuffleStates() {
  const out = [LANES.slice()];
  let cur = LANES.slice();
  for (const off of [4, 2, 1]) {
    cur = cur.map((v, i) => Math.max(v, cur[i ^ off]));
    out.push(cur.slice());
  }
  return out;
}
function WarpShuffle() {
  const st = shuffleStates();
  const offs = [0, 4, 2, 1];
  const steps = [
    { title: "Each lane holds its own partial max", text: <>Eight lanes are drawn (a real warp has 32). Each has already scanned its share of the row and holds one number in a register.</> },
    { title: "Offset 4: swap with the lane 4 away", text: <><code>__shfl_xor_sync(mask, v, 4)</code> lets lane <code>i</code> read lane <code>i XOR 4</code>&apos;s register directly. Everyone keeps the larger value. No shared memory, no barrier.</> },
    { title: "Offset 2", text: <>Same again with partners 2 apart. Each lane now holds the max of four values.</> },
    { title: "Offset 1: every lane knows the answer", text: <>After log₂(8) = 3 rounds every lane holds the row max, 9. A full warp needs log₂(32) = 5 rounds, a handful of cycles each.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const vals = st[s];
      const off = offs[s];
      const cw = 70, ox = 40, y = 80;
      return (
        <Svg w={640} h={180} label="Eight warp lanes exchanging values in a butterfly pattern until all hold the maximum">
          {vals.map((v, i) => {
            const isMax = v === 9;
            return (
              <g key={i}>
                <motion.rect x={ox + i * cw} y={y} width={cw - 12} height={40} rx={8} stroke={palette.line} initial={false}
                  animate={{ fill: isMax ? palette.sage : palette.blue, fillOpacity: isMax ? 0.5 : 0.25 }} />
                <Label x={ox + i * cw + (cw - 12) / 2} y={y + 26} size={16} tone="ink" bold>{v}</Label>
                <Label x={ox + i * cw + (cw - 12) / 2} y={y + 60} size={11}>lane {i}</Label>
              </g>
            );
          })}
          {off > 0 && LANES.map((_, i) => {
            const j = i ^ off;
            if (j < i) return null;
            const x1 = ox + i * cw + (cw - 12) / 2, x2 = ox + j * cw + (cw - 12) / 2;
            const lift = 20 + off * 12;
            return <motion.path key={`${s}-${i}`} d={`M ${x1} ${y - 4} Q ${(x1 + x2) / 2} ${y - lift} ${x2} ${y - 4}`} fill="none" stroke={palette.plum} strokeWidth={1.6}
              markerEnd="url(#arrow)" markerStart="url(#arrow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5 }} />;
          })}
          <Label x={320} y={172} size={11}>{s === 0 ? "start" : `round ${s}: partners differ in bit ${Math.log2(off)} of the lane number`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. Which hardware unit owns a row?
 * ------------------------------------------------------------------------- */
const ROWLENS = [1024, 4096, 32768, VOCAB];
function RowOwner() {
  const [len, setLen] = useState(4096);
  const [own, setOwn] = useState<"warp" | "block" | "split">("warp");
  const workers = own === "warp" ? 32 : own === "block" ? 1024 : 8 * 1024;
  const perThread = Math.ceil(len / workers);
  const regsOk = perThread <= 64;
  const segs = own === "split" ? 8 : 32; // drawn groups
  const segTone: Tone = own === "warp" ? "blue" : own === "block" ? "plum" : "teal";
  const verdict = own === "split"
    ? "Uses 8 SMs for one row. Each block produces a partial (max, sum); a second step merges them with the online-softmax rule."
    : regsOk
      ? `Each thread holds ${perThread} value${perThread > 1 ? "s" : ""} in registers: the row is read once and written once.`
      : `${perThread} values per thread will not fit in registers: the kernel must re-read the row (online softmax: 2 reads + 1 write).`;
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Row length" value={len} onChange={setLen} options={ROWLENS.map((n) => ({ value: n, label: n.toLocaleString("en-US") }))} />
        <Choice label="One row per" value={own} onChange={setOwn} options={[{ value: "warp", label: "warp (32 threads)" }, { value: "block", label: "block (1,024 threads)" }, { value: "split", label: "8 blocks" }]} />
      </div>
      <Svg w={640} h={120} label="A row of numbers divided among the threads or blocks that own it">
        <rect x={20} y={30} width={600} height={34} rx={8} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: segs }).map((_, i) => (
          <motion.rect key={`${own}-${i}`} x={20 + (i * 600) / segs + 1} y={31} width={600 / segs - 2} height={32} rx={6}
            fill={palette[segTone]} fillOpacity={i % 2 ? 0.25 : 0.45} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.01 }} />
        ))}
        <Label x={320} y={20} size={12} tone="ink" bold>{len.toLocaleString("en-US")} values · {own === "split" ? "8 blocks × 1,024 threads" : own === "warp" ? "32 lanes of one warp" : "32 warps of one block"}</Label>
        <Label x={320} y={86} size={11}>{own === "warp" ? "one warp per row: reduce with shuffles only" : own === "block" ? "each band is one warp; warps combine their results through shared memory" : "each band is one block on its own SM"}</Label>
        <Label x={320} y={106} size={12} tone="ink">{perThread.toLocaleString("en-US")} value{perThread > 1 ? "s" : ""} per thread</Label>
      </Svg>
      <p className="mt-2 text-center text-sm" style={{ color: own !== "split" && !regsOk ? palette.clay : palette.sage }}>{verdict}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Merging two partial softmax results.
 * ------------------------------------------------------------------------- */
function MergePartials() {
  const [shift, setShift] = useState(2);
  const a = [1, 3, 2, 0];
  const b = [0, 1, -1, 2].map((v) => v + shift);
  const m1 = Math.max(...a), m2 = Math.max(...b);
  const l1 = a.reduce((s, v) => s + Math.exp(v - m1), 0);
  const l2 = b.reduce((s, v) => s + Math.exp(v - m2), 0);
  const m = Math.max(m1, m2);
  const l = l1 * Math.exp(m1 - m) + l2 * Math.exp(m2 - m);
  const direct = [...a, ...b].reduce((s, v) => s + Math.exp(v - m), 0);
  const bar = (vals: number[], x: number, tone: Tone) => vals.map((v, i) => (
    <g key={i}>
      <motion.rect x={x + i * 34} width={26} rx={4} fill={palette[tone]} fillOpacity={0.5} initial={false}
        animate={{ y: 110 - Math.max(0, v + 2) * 12, height: Math.max(2, (v + 2) * 12) }} />
      <Label x={x + i * 34 + 13} y={126} size={11} tone="ink">{v}</Label>
    </g>
  ));
  return (
    <div>
      <Svg w={640} h={230} label="Two halves of a row each summarised by a max and a sum, merged into the summary of the whole row">
        <Label x={86} y={20} size={12} tone="ink" bold>block 1</Label>
        {bar(a, 20, "blue")}
        <Label x={86} y={148} size={12} tone="blue">m₁ = {m1}, ℓ₁ = {l1.toFixed(3)}</Label>
        <Label x={300} y={20} size={12} tone="ink" bold>block 2</Label>
        {bar(b, 234, "plum")}
        <Label x={300} y={148} size={12} tone="plum">m₂ = {m2}, ℓ₂ = {l2.toFixed(3)}</Label>
        <rect x={430} y={34} width={196} height={124} rx={10} fill={palette.sunken} stroke={palette.line} />
        <Label x={528} y={56} size={12} tone="ink" bold>merge</Label>
        <Label x={444} y={82} anchor="start" size={12}>m = max(m₁, m₂) = {m}</Label>
        <Label x={444} y={106} anchor="start" size={12}>ℓ = ℓ₁e^(m₁−m) + ℓ₂e^(m₂−m)</Label>
        <Label x={444} y={130} anchor="start" size={13} tone="clay" bold>  = {l.toFixed(3)}</Label>
        <Label x={320} y={196} size={12} tone="sage" bold>direct sum over all 8 values: {direct.toFixed(3)} ✓</Label>
        <Label x={320} y={218} size={11}>Only two numbers per block cross to the merge step, however long each half is.</Label>
      </Svg>
      <Slider label="Shift block 2 up/down" value={shift} min={-3} max={4} onChange={setShift} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Inside a fused attention kernel: one thread block's loop.
 * ------------------------------------------------------------------------- */
function FlashKernel() {
  const steps = [
    { title: "Launch: one block per query tile", text: <>The grid has one block per (query tile, head, sequence). With 128-query tiles, 4,096 tokens and 32 heads, that is 32 × 32 = 1,024 blocks per sequence, plenty to fill 132 SMs.</> },
    { title: "Load the Q tile once", text: <>The block copies its 128 queries × 128 dims of Q (32 KB in BF16) into shared memory. It stays there for the whole loop.</> },
    { title: "Stream in the next K and V tiles", text: <>An asynchronous copy (<code>cp.async</code> or TMA) brings tile j of K and V into shared memory, while the previous tile is still being used. This is the double buffering from <em>Optimizing GEMM</em>.</> },
    { title: "S = Q Kⱼᵀ on Tensor Cores, into registers", text: <>Each warp multiplies its slice of Q rows by the K tile. The 128 × 64 tile of scores lands in the warps&apos; <em>registers</em>, spread across their threads. It never touches shared memory, let alone HBM.</> },
    { title: "Online softmax, in registers", text: <>For each of its rows, a warp finds the new max with a few shuffles, rescales its running sum ℓ and its output accumulator O by e^(m_old − m_new), and turns scores into weights P. Because a row belongs to one warp, no other warp needs to be consulted.</> },
    { title: "O += P Vⱼ on Tensor Cores", text: <>P is converted to BF16 in registers and multiplied by the V tile. O, 128 × 128 FP32 accumulators, also lives in registers. Then back to step 3 with the next K/V tile.</> },
    { title: "Finish: divide and write once", text: <>After the last tile, each row is divided by its ℓ and the block writes its 128 × 128 slice of O to HBM: the only large write of the whole kernel. A per-row log-sum-exp is saved for the backward pass in training.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const hot = (on: boolean): number => (on ? 1 : s === 0 ? 0.6 : 0.3);
      const kvTile = s >= 2 ? Math.min(s - 2, 1) : -1;
      return (
        <Svg w={640} h={290} label="A fused attention kernel: HBM on the left, one SM on the right with shared memory and four warps with registers">
          <rect x={14} y={20} width={170} height={252} rx={12} fill={palette.sunken} stroke={palette.line} />
          <Label x={99} y={40} size={12} tone="ink" bold>HBM</Label>
          <motion.g initial={false} animate={{ opacity: hot(s === 1) }}>
            <rect x={28} y={52} width={40} height={60} rx={6} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
            <Label x={48} y={86} size={12} tone="ink" bold>Q</Label>
          </motion.g>
          {[0, 1, 2, 3].map((j) => (
            <motion.g key={j} initial={false} animate={{ opacity: hot(s === 2 && j === kvTile + 1) || (s >= 3 && s <= 5 && j === 1 ? 0.7 : 0.3) }}>
              <rect x={80 + j * 0} y={52 + j * 28} width={42} height={24} rx={5} fill={palette.plum} fillOpacity={0.35} stroke={palette.plum} />
              <Label x={101} y={69 + j * 28} size={11} tone="ink">K{j}</Label>
              <rect x={130} y={52 + j * 28} width={42} height={24} rx={5} fill={palette.teal} fillOpacity={0.35} stroke={palette.teal} />
              <Label x={151} y={69 + j * 28} size={11} tone="ink">V{j}</Label>
            </motion.g>
          ))}
          <motion.g initial={false} animate={{ opacity: hot(s === 6) }}>
            <rect x={28} y={200} width={60} height={56} rx={6} fill={s === 6 ? palette.sage : palette.card} fillOpacity={0.45} stroke={palette.sage} />
            <Label x={58} y={232} size={12} tone="ink" bold>O</Label>
          </motion.g>
          <Label x={136} y={232} size={11}>S, P: never</Label>

          <rect x={230} y={20} width={396} height={252} rx={12} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
          <Label x={428} y={40} size={12} tone="ink" bold>one SM, one thread block</Label>
          <rect x={244} y={50} width={368} height={64} rx={8} fill={palette.sunken} stroke={palette.line} />
          <Label x={256} y={66} anchor="start" size={11}>shared memory</Label>
          <motion.g initial={false} animate={{ opacity: s >= 1 ? hot(s === 1 || s === 3) : (s === 0 ? 0.45 : 0.1) }}>
            <rect x={256} y={74} width={90} height={32} rx={5} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
            <Label x={301} y={95} size={11} tone="ink" bold>Q tile</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 2 ? hot(s === 2 || s === 3) : (s === 0 ? 0.45 : 0.1) }}>
            <rect x={356} y={74} width={74} height={32} rx={5} fill={palette.plum} fillOpacity={0.35} stroke={palette.plum} />
            <Label x={393} y={95} size={11} tone="ink" bold>K tile</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 2 ? hot(s === 2 || s === 5) : (s === 0 ? 0.45 : 0.1) }}>
            <rect x={440} y={74} width={74} height={32} rx={5} fill={palette.teal} fillOpacity={0.35} stroke={palette.teal} />
            <Label x={477} y={95} size={11} tone="ink" bold>V tile</Label>
          </motion.g>
          <motion.g initial={false} animate={{ opacity: s >= 2 ? hot(s === 2) : (s === 0 ? 0.45 : 0.1) }}>
            <rect x={524} y={74} width={78} height={32} rx={5} fill={palette.card} stroke={palette.line} strokeDasharray="4 3" />
            <Label x={563} y={95} size={11}>next K, V</Label>
          </motion.g>
          {[0, 1, 2, 3].map((w) => (
            <g key={w}>
              <rect x={244} y={126 + w * 36} width={368} height={30} rx={6} fill={palette.sunken} stroke={palette.line} />
              <Label x={254} y={145 + w * 36} anchor="start" size={11} tone="ink" bold>warp {w}</Label>
              <motion.g initial={false} animate={{ opacity: s >= 3 ? hot(s === 3 || s === 4) : (s === 0 ? 0.45 : 0.1) }}>
                <rect x={314} y={130 + w * 36} width={84} height={22} rx={4} fill={palette.clay} fillOpacity={0.35} stroke={palette.clay} />
                <Label x={356} y={145 + w * 36} size={11} tone="ink">{s >= 5 ? "P (bf16)" : "S slice"}</Label>
              </motion.g>
              <motion.g initial={false} animate={{ opacity: s >= 1 ? hot(s === 4) : (s === 0 ? 0.45 : 0.1) }}>
                <rect x={406} y={130 + w * 36} width={70} height={22} rx={4} fill={palette.plum} fillOpacity={0.25} stroke={palette.plum} />
                <Label x={441} y={145 + w * 36} size={11} tone="ink">m, ℓ</Label>
              </motion.g>
              <motion.g initial={false} animate={{ opacity: s >= 1 ? hot(s === 4 || s === 5 || s === 6) : (s === 0 ? 0.45 : 0.1) }}>
                <rect x={484} y={130 + w * 36} width={120} height={22} rx={4} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
                <Label x={544} y={145 + w * 36} size={11} tone="ink">O rows (fp32)</Label>
              </motion.g>
            </g>
          ))}
          {(s === 1 || s === 2) && <motion.circle key={"in" + s} r={7} cy={s === 1 ? 82 : 90} fill={s === 1 ? palette.blue : palette.plum}
            initial={{ cx: 184, opacity: 0 }} animate={{ cx: s === 1 ? 256 : 360, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.8 }} />}
          {s === 6 && <motion.circle key="out" r={7} cy={228} fill={palette.sage} initial={{ cx: 484, opacity: 0 }} animate={{ cx: 90, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9 }} />}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. The on-chip budget of one block.
 * ------------------------------------------------------------------------- */
function Budget() {
  const [br, setBr] = useState(128);
  const [bc, setBc] = useState(64);
  const [d, setD] = useState(128);
  const [stages, setStages] = useState(2);
  const smem = (br * d + stages * 2 * bc * d) * 2; // BF16
  const threads = 128; // 4 warps
  const regO = (br * d) / threads, regS = (br * bc) / threads;
  const regs = regO + regS + 30; // + addresses, m, l, fragments (rough)
  const smemOk = smem <= 227 * 1024, regOk = regs <= 255;
  const bar = (y: number, label: string, v: number, max: number, ok: boolean, txt: string) => (
    <g>
      <Label x={20} y={y - 8} anchor="start" size={12} tone="ink" bold>{label}</Label>
      <rect x={20} y={y} width={600} height={22} rx={6} fill={palette.sunken} />
      <motion.rect x={20} y={y} height={22} rx={6} fill={ok ? palette.sage : palette.clay} fillOpacity={0.55} initial={false} animate={{ width: Math.min(600, (v / max) * 600) }} />
      <line x1={20 + 600 * (max === 300 ? 255 / 300 : (227 * 1024) / max)} x2={20 + 600 * (max === 300 ? 255 / 300 : (227 * 1024) / max)} y1={y - 4} y2={y + 26} stroke={palette.ink} strokeDasharray="3 3" />
      <Label x={20} y={y + 40} anchor="start" size={11}>{txt}</Label>
    </g>
  );
  return (
    <div>
      <Svg w={640} h={150} label="Two bars: shared memory and registers per thread used by a fused attention block, against their limits">
        {bar(28, "Shared memory per block", smem, 300 * 1024, smemOk, `${(smem / 1024).toFixed(0)} KB of 227 KB (dashed line) · Q tile + ${stages} × (K + V) tiles, BF16`)}
        {bar(98, "Registers per thread (4 warps)", regs, 300, regOk, `≈ ${regs.toFixed(0)} of 255 · O: ${regO} + S: ${regS} + ~30 for addresses and stats (rough)`)}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Query tile Br" value={br} min={64} max={256} step={64} onChange={setBr} />
        <Slider label="Key tile Bc" value={bc} min={32} max={256} step={32} onChange={setBc} />
        <Slider label="Head dim d" value={d} min={64} max={256} step={64} onChange={setD} />
        <Slider label="K/V buffers" value={stages} min={1} max={3} onChange={setStages} />
      </div>
      <p className="mt-2 text-center text-sm" style={{ color: smemOk && regOk ? palette.sage : palette.clay }}>
        {!regOk ? "Too many registers: the compiler spills to slow local memory, or you must use more warps per block." : !smemOk ? "Does not fit in shared memory: the block cannot launch." : "Fits. Bigger tiles mean more reuse, until one of these two budgets runs out."}
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Decode attention: intensity = query heads per KV head.
 * ------------------------------------------------------------------------- */
function DecodeAttention() {
  const [g, setG] = useState(4);
  const [lg, setLg] = useState(13);
  const ctx = 2 ** lg;
  const kvHeads = 32 / g; // Llama-3-8B-like: 32 query heads
  const bytes = 32 * kvHeads * 128 * 2 * 2 * ctx; // layers × kv heads × d × (K,V) × BF16 × tokens
  const flops = 32 * 32 * 128 * 4 * ctx; // layers × q heads × d × (2 for QK + 2 for PV) × tokens
  const ai = flops / bytes;
  const ridge = PEAK / BW;
  const X = (v: number) => +(40 + (Math.log10(v) / Math.log10(1000)) * 560).toFixed(1);
  return (
    <div>
      <Svg w={640} h={120} label="A log axis of arithmetic intensity: decode attention sits at the number of query heads per KV head, far left of the ridge">
        <line x1={40} x2={600} y1={60} y2={60} stroke={palette.line} strokeWidth={2} />
        {[1, 10, 100, 1000].map((v) => (<g key={v}><line x1={X(v)} x2={X(v)} y1={54} y2={66} stroke={palette.line} /><Label x={X(v)} y={84} size={11}>{v}</Label></g>))}
        <rect x={40} y={50} width={X(ridge) - 40} height={20} fill={palette.ochre} fillOpacity={0.15} />
        <line x1={X(ridge)} x2={X(ridge)} y1={36} y2={72} stroke={palette.plum} strokeWidth={2} strokeDasharray="4 3" />
        <Label x={X(ridge)} y={30} size={11} tone="plum" bold>H100 ridge ≈ 295</Label>
        <motion.circle cy={60} r={9} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(ai) }} />
        <motion.text y={108} fontSize={12} fontWeight={600} fill={palette.clay} textAnchor="middle" initial={false} animate={{ x: Math.max(110, X(ai)) }}>
          {ai.toFixed(0)} FLOP per byte of KV cache
        </motion.text>
        <Label x={600} y={108} anchor="end" size={11}>FLOP/byte (log)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Query heads per KV head" value={Math.log2(g)} min={0} max={5} onChange={(v) => setG(2 ** v)} format={() => `${g}${g === 1 ? " (MHA)" : g === 4 ? " (Llama 3 8B)" : g === 32 ? " (MQA)" : ""}`} />
        <Slider label="Context length" value={lg} min={10} max={17} onChange={setLg} format={() => `${ctx / 1024}K tokens`} />
      </div>
      <Stats items={[["KV read per decode step", fmt(bytes, "B")], ["Memory time", `${((bytes / BW) * 1e3).toFixed(2)} ms`], ["Math time", `${((flops / PEAK) * 1e3).toFixed(3)} ms`], ["Bound by", ai < ridge ? "memory" : "compute"]]} />
      <p className="mt-2 text-center text-xs text-muted">A Llama-3-8B-shaped model (32 layers, 32 query heads of 128, BF16 cache), batch 1, attention only. Weights are not counted.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In <em>Optimizing GEMM</em> the hard part was feeding arithmetic. This chapter is about the opposite kind of kernel: operations that do
        almost no arithmetic at all, like softmax, normalization and activation functions, and that are slow purely because of the bytes they
        move. Then we put the two kinds together and look inside the most important fused kernel in inference, attention.
      </p>
      <p>
        You already know the <em>algorithm</em> from <em>FlashAttention</em>: tile the computation and fix up the softmax as you go. Here we go
        one level down, to the CUDA: how a row gets split among threads, how threads agree on a maximum without talking through memory, and
        what one thread block holds in its registers and shared memory while it sweeps over the keys.
      </p>

      <h2>Cheap math, expensive bytes</h2>
      <p>
        Softmax turns a row of scores into probabilities. One reminder of its numerically safe form: subtract the row maximum
        <Tex>{"m"}</Tex> before exponentiating, then divide by the sum <Tex>{"\\ell"}</Tex>:
      </p>
      <Tex block>{"p_i = \\frac{e^{x_i - m}}{\\ell}, \\qquad m = \\max_j x_j, \\qquad \\ell = \\sum_j e^{x_j - m}"}</Tex>
      <p>
        That is a few FLOPs per element: a subtraction, an exponential, an addition, a division. Each element is 4 bytes in FP32. With intensity
        around 1 FLOP per byte, softmax sits at the far left of the roofline, hundreds of times below the ridge. Its speed is set entirely by
        <strong> how many times each element crosses the HBM bus</strong>.
      </p>
      <p>
        A concrete inference case: after the last layer, the model produces one logit per vocabulary entry for every sequence in the batch.
        Llama 3 has 128,256 entries, so each row is about 513 KB in FP32. Sampling divides by a temperature and applies softmax to every row.
      </p>
      <Figure caption="Pick a kernel design and watch the number of trips per element. Separate kernels move each logit six times; the best possible is two (read once, write once). Then switch to the vocabulary row and try 'Row kept on chip': a 513 KB row is too big for one SM.">
        <SoftmaxPasses />
      </Figure>
      <p>
        Every row of this figure is <strong>fusion</strong>, from <em>Models as computational graphs</em>: merge operations into one kernel so the
        intermediate results never go back to HBM. Folding the temperature into the softmax kernel saves two trips. Computing max and sum in one
        pass saves another. Holding the whole row on chip saves the last re-read, when the row fits.
      </p>

      <h2>One row, many threads</h2>
      <p>
        A softmax kernel must split each row among threads, and the threads must then <em>agree</em> on two numbers: the row max and the row sum.
        Agreement is a reduction, like the block sum in <em>Threads, blocks and grids</em>. But a warp has a faster tool than shared memory:
        <strong> warp shuffles</strong>. The 32 threads of a warp execute in lockstep and sit next to the same register file, so the hardware lets
        a thread read another lane&apos;s register directly.
      </p>
      <Figure caption="Step through a butterfly reduction. Each round, lanes swap values with a partner and keep the larger one. After three rounds all eight lanes hold the max; a 32-lane warp needs five.">
        <WarpShuffle />
      </Figure>
      <Code title="warp_reduce.cuh">{`
__device__ float warp_max(float v) {
    for (int off = 16; off > 0; off /= 2)                 // 16, 8, 4, 2, 1
        v = fmaxf(v, __shfl_xor_sync(0xffffffff, v, off));
    return v;                                             // every lane has the max
}
__device__ float warp_sum(float v) {
    for (int off = 16; off > 0; off /= 2)
        v += __shfl_xor_sync(0xffffffff, v, off);
    return v;
}
`}</Code>
      <p>
        Who owns a row is the main design decision. Short rows go one per warp: shuffles alone finish the reduction and each lane keeps its few
        values in registers. Longer rows go one per block: each warp reduces its share with shuffles, the warps swap their 32 partial results
        through shared memory, and a barrier separates the stages. Very long rows (like a vocabulary row at batch 1) can be split across several
        blocks so that more than one SM works on them.
      </p>
      <Figure caption="Choose a row length and an owner. Notice when the per-thread share outgrows the registers (a rough limit of 64 values per thread here): from then on the row must be read twice.">
        <RowOwner />
      </Figure>
      <p>
        Splitting a row across blocks raises a question: how do two blocks that each saw half a row combine their answers? The same way online
        softmax fixes itself up. Each block reports only its own max and its own sum; the merge rescales each sum to the common max:
      </p>
      <Tex block>{"m = \\max(m_1, m_2), \\qquad \\ell = \\ell_1\\, e^{m_1 - m} + \\ell_2\\, e^{m_2 - m}"}</Tex>
      <Figure caption="Drag block 2's values up and down. Whichever block holds the larger max, the merged sum matches the direct sum over all eight values exactly.">
        <MergePartials />
      </Figure>
      <Analogy title="Two scorekeepers">
        <p>
          Two people each tally half of the votes, but each writes their tally in units of &ldquo;their own biggest vote&rdquo;. To combine, you do
          not recount the votes: you convert the smaller-unit tally with one exchange rate and add. That exchange rate is
          <Tex>{"e^{m_i - m}"}</Tex>, and it is why partial softmax results can be computed anywhere, in any order, and merged later.
        </p>
      </Analogy>

      <h2>Fused attention: the kernel itself</h2>
      <p>
        Now combine the two worlds. Attention for one head is <Tex>{"O = \\text{softmax}(QK^\\top / \\sqrt{d})\\,V"}</Tex>: a GEMM, a softmax, a
        GEMM. You saw in <em>FlashAttention</em> why running them as three kernels drowns in traffic for the score matrix. A fused attention
        kernel does all three in one launch, and the interesting question for this chapter is <em>where every piece lives</em> while it runs.
      </p>
      <Figure caption="Step through the life of one thread block. Bright items are in use at that step. Notice that S and P exist only in the warps' registers, and that only Q, K and V are read from HBM and only O is written.">
        <FlashKernel />
      </Figure>
      <Code title="fused attention, one thread block (simplified; scale and causal mask omitted)">{`
// grid: (num_query_tiles, heads, batch)   block: 4 warps = 128 threads
load_tile(sQ, Q + q_tile * Br * d);            // Q -> shared memory, once
float m[ROWS] = -inf, l[ROWS] = 0, O[ROWS][D] = 0;   // registers

for (int j = 0; j < num_kv_tiles; ++j) {
    async_load_tile(sK[(j+1) % 2], K + (j+1) * Bc * d);   // prefetch
    async_load_tile(sV[(j+1) % 2], V + (j+1) * Bc * d);   // next K, V

    S = mma(sQ, sK[j % 2]^T);              // Tensor Cores -> registers
    m_new = max(m, warp_row_max(S));                    // a few shuffles per row
    P     = exp(S - m_new);
    alpha = exp(m - m_new);                             // rescale factor
    l = alpha * l + warp_row_sum(P);
    O = alpha * O + mma(to_bf16(P), sV[j % 2]);         // Tensor Cores again
    m = m_new;
    wait_for_prefetch();  __syncthreads();
}
store_tile(O_out + q_tile * Br * d, O / l);             // the only big HBM write
`}</Code>
      <p>
        Three design choices make this fast, and each one connects to something you have already seen:
      </p>
      <ul>
        <li>
          <strong>A row belongs to one warp.</strong> FlashAttention-2 splits the <em>query</em> rows of a tile among the warps instead of
          splitting the keys. A row&apos;s max and sum are then reduced with shuffles inside one warp, with no shared-memory exchange between warps on every tile.
        </li>
        <li>
          <strong>The intermediates are register-resident.</strong> On Tensor Cores, the result of one <code>mma</code> is already spread across the
          warp&apos;s registers in a known layout, and that same layout can be fed into the next <code>mma</code> as an input. So P goes from
          the first GEMM to the second without ever being stored.
        </li>
        <li>
          <strong>Loads overlap math.</strong> While the block computes on tile <Tex>{"j"}</Tex>, the copy engine fetches tile <Tex>{"j+1"}</Tex>:
          the double buffering of the GEMM chapter. FlashAttention-3 goes further on Hopper, with TMA copies, separate producer and consumer
          warps, and overlapping the softmax of one tile with the GEMMs of another.
        </li>
      </ul>
      <Picture>
        <p>
          A workbench and a conveyor belt. The Q tile sits clamped to the bench (shared memory). K and V tiles ride in on the belt, two at a time,
          so the next is always arriving while the current one is used. In each worker&apos;s hands (registers) are three things that never leave
          the bench: a strip of scores, a running max and sum, and the half-finished output rows. Only the finished output goes out the door.
        </p>
      </Picture>

      <h3>The budget: how big can the tiles be?</h3>
      <p>
        Bigger tiles mean more reuse (each K tile serves more queries), but everything in the picture above must fit on one SM: the Q tile and the
        K and V buffers in shared memory, and the S and O accumulators in registers, at most 255 per thread.
      </p>
      <Figure caption="Drag the tile sizes and the head dimension. With 4 warps, a 128 × 128 output accumulator alone is 128 registers per thread. Head dim 256 or a 256-row query tile breaks the register budget: real kernels then use more warps or smaller tiles.">
        <Budget />
      </Figure>
      <p>
        This is why fused attention kernels ship many variants, one per head dimension and GPU generation, and why a new head size in a new model
        can arrive months before an optimized kernel for it does. The register counts here are rough (the exact number depends on the compiler),
        but the shape of the trade-off is real.
      </p>
      <Callout>
        A fused kernel is not faster because it computes less. It is faster because the intermediate results live in registers and shared memory
        instead of HBM. Fusion is a decision about <em>where data lives</em>, and the limits on fusion are the sizes of those on-chip memories.
      </Callout>

      <h2>Decode attention is a different kernel</h2>
      <p>
        During decode, each sequence has one new query per head, and the work is to read that sequence&apos;s entire KV cache. There is no big
        score matrix to avoid; the kernel is a long, memory-bound scan. Its arithmetic intensity is easy to count. Each cached key and value
        (2 × <Tex>{"d"}</Tex> numbers, 4<Tex>{"d"}</Tex> bytes in BF16) is used by every query head that shares it, each doing about 4<Tex>{"d"}</Tex> FLOPs.
        So with <Tex>{"g"}</Tex> query heads per KV head (grouped-query attention, from <em>MHA, MQA and GQA</em>):
      </p>
      <Tex block>{"I_{\\text{decode attention}} \\approx \\frac{4d \\cdot g}{4d} = g \\ \\text{FLOP per byte}"}</Tex>
      <Figure caption="Drag the group size. Plain multi-head attention sits at 1 FLOP per byte; Llama 3 8B's GQA at 4. Even sharing one KV head across all 32 query heads stays ten times below the ridge. Then drag the context: memory time grows linearly with it.">
        <DecodeAttention />
      </Figure>
      <p>
        So a good decode-attention kernel is judged by bandwidth, like a decode GEMM. It must load each KV head once and apply it to all
        <Tex>{"g"}</Tex> query heads in the group (otherwise it reads the cache <Tex>{"g"}</Tex> times and throws GQA&apos;s saving away), it must find
        the cache in its pages (paged KV caches are the subject of a later lesson), and at small batch sizes it must split the context across
        blocks, the Flash-Decoding trick, so that all 132 SMs pull bytes at once. The partial results are merged with exactly the rule you
        dragged in the merge figure.
      </p>
      <Callout kind="warn" title="Simplifications">
        The figures count only the main tensors. Real kernels also pay for masking, the exponentials (on Hopper the special-function units that
        compute <Tex>{"e^x"}</Tex> are far slower than the Tensor Cores, which is one reason FlashAttention-3 overlaps softmax with GEMM), and for
        repeated K/V reads that mostly hit the 50 MB L2 cache.
      </Callout>

      <Quiz
        q="A softmax kernel reads each 4,096-element FP32 row once into registers (one warp per row), then writes the result. Roughly how much faster is it than separate max, sum and normalize kernels on the same row?"
        choices={["About the same: softmax is compute-bound", "About 2×: four trips per element become two", "About 100×", "Slower, because shuffles are expensive"]}
        answer={1}
        explain="Separate kernels: read (max), read (sum), read + write (normalize) = 4 trips per element. The fused one-warp-per-row kernel makes 2. Softmax is memory-bound, so time follows bytes: about 2× faster."
      />
      <Quiz
        q="In a fused attention kernel, where does the score tile S = QKⱼᵀ live?"
        choices={["In HBM, then read back", "In L2 cache", "In shared memory only", "In the registers of the warps that computed it"]}
        answer={3}
        explain="The Tensor Core mma leaves its result in the warp's registers, the softmax is applied there, and the same registers feed the P·V mma. S never leaves the warp."
      />
      <Quiz
        q="A model uses 8 query heads per KV head. What is the approximate intensity of its decode attention kernel, and is it memory- or compute-bound on an H100?"
        choices={["8 FLOP/byte, memory-bound", "295 FLOP/byte, balanced", "1 FLOP/byte, memory-bound", "800 FLOP/byte, compute-bound"]}
        answer={0}
        explain="Each cached K/V byte serves g = 8 query heads, about 8 FLOPs per byte, far below the ridge of about 295. It is memory-bound, provided the kernel reads each KV head once for the whole group."
      />

      <Recap items={[
        <>Softmax, normalization and activations do about 1 FLOP per byte; their speed is the number of HBM trips per element, so fusing them is the whole game.</>,
        <>A row is reduced by a warp with <code>__shfl_xor_sync</code> butterflies (5 rounds for 32 lanes), or by a block with shuffles plus shared memory.</>,
        <>Partial (max, sum) pairs merge exactly by rescaling with <Tex>{"e^{m_i - m}"}</Tex>, so long rows can be split across warps, blocks or SMs.</>,
        <>A fused attention block keeps Q and streamed K/V tiles in shared memory and S, P, the row statistics and O in registers; only Q, K, V are read and O written.</>,
        <>Tile sizes are limited by 227 KB of shared memory and 255 registers per thread, which is why kernels are specialised per head size and GPU.</>,
        <>Decode attention has intensity ≈ query heads per KV head; it is a bandwidth kernel that must read each KV head once and split long contexts across SMs.</>,
      ]} />
      <p>Next: <em>cuBLAS, cuDNN and CUTLASS</em>, the libraries that package kernels like these, and how to decide when to write your own.</p>
    </>
  );
}
