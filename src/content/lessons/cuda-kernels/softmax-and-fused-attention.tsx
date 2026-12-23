"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone,
  Analogy, Recap, Quiz, Stats, Choice, Bars,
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
 * 5. Naive attention: the round trips through HBM.
 * ------------------------------------------------------------------------- */
function NaiveTrips() {
  const n = 4096, d = 128;
  const qkvo = n * d * 2, S = n * n * 2;
  const steps = [
    { title: "Read Q and K", text: <>Load the queries and keys from HBM. For one head with 4,096 tokens and head size 128, each is 4,096 × 128 × 2 bytes = 1 MB.</>, rd: 2 * qkvo, wr: 0, hbm: ["Q", "K"], chip: "S = Q Kᵀ" },
    { title: "Write the score matrix S", text: <>Every query is scored against every key: a 4,096 × 4,096 grid, 33.5 MB. It is far too big for on-chip memory, so it is written out to HBM.</>, rd: 0, wr: S, hbm: ["S"], chip: "" },
    { title: "Read S back, softmax, write P", text: <>Softmax needs each full row, so S is read back, turned into probabilities P, and P (another 33.5 MB) is written out.</>, rd: S, wr: S, hbm: ["S", "P"], chip: "P = softmax(S)" },
    { title: "Read P and V, write O", text: <>Finally P is read again together with V to form the output O = P·V, which is written back (1 MB).</>, rd: S + qkvo, wr: qkvo, hbm: ["P", "V", "O"], chip: "O = P V" },
    { title: "Tally", text: <>About 4 MB of real inputs and outputs, but about 134 MB of traffic for S and P. The n × n matrix dominates, and it grows with the <em>square</em> of the length.</>, rd: 0, wr: 0, hbm: [], chip: "" },
  ];
  const cum = steps.map((_, i) => steps.slice(0, i + 1).reduce((a, s) => a + s.rd + s.wr, 0));
  return (
    <Stepper steps={steps.map(({ title, text }) => ({ title, text }))} render={(s) => {
      const st = steps[s];
      const big = (k: string) => k === "S" || k === "P";
      return (
        <Svg w={660} h={230} label="Naive attention moving the score matrix to and from HBM">
          <rect x={20} y={30} width={300} height={150} rx={12} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
          <Label x={170} y={50} size={12} tone="ink" bold>HBM (80 GB, 3.35 TB/s)</Label>
          {["Q", "K", "V", "O", "S", "P"].map((k, i) => {
            const x = i < 4 ? 40 + i * 44 : 216 + (i - 4) * 52;
            const w = big(k) ? 46 : 34, h = big(k) ? 90 : 34;
            const active = st.hbm.includes(k);
            const exists = k === "S" ? s >= 1 : k === "P" ? s >= 2 : k === "O" ? s >= 3 : true;
            return (
              <motion.g key={k} initial={false} animate={{ opacity: exists ? 1 : 0.15 }}>
                <motion.rect x={x} y={big(k) ? 70 : 100} width={w} height={h} rx={6} initial={false}
                  animate={{ fill: active ? palette.clay : palette.card, fillOpacity: active ? 0.45 : 1 }} stroke={palette.line} />
                <text x={x + w / 2} y={big(k) ? 120 : 122} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{k}</text>
              </motion.g>
            );
          })}
          <Label x={130} y={166} size={11}>inputs/outputs: 1 MB each</Label>
          <Label x={265} y={174} size={11}>33.5 MB each</Label>
          <rect x={430} y={60} width={210} height={90} rx={12} fill={palette.sunken} stroke={palette.line} />
          <Label x={535} y={80} size={12} tone="ink" bold>GPU chip (fast, small)</Label>
          <Label x={535} y={112} size={13} tone="clay">{st.chip}</Label>
          {st.rd > 0 && <motion.circle key={"r" + s} r={7} fill={palette.blue} initial={{ cx: 320, cy: 90, opacity: 0 }} animate={{ cx: 428, cy: 90, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9 }} />}
          {st.wr > 0 && <motion.circle key={"w" + s} r={7} fill={palette.clay} initial={{ cx: 428, cy: 130, opacity: 0 }} animate={{ cx: 320, cy: 130, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9, delay: 0.4 }} />}
          <Label x={374} y={84} size={11} tone="blue">read</Label>
          <Label x={374} y={148} size={11} tone="clay">write</Label>
          <Label x={20} y={214} anchor="start" size={12} tone="ink">HBM traffic so far: <tspan fontWeight={700}>{fmt(cum[Math.min(s, 3)], "B")}</tspan> (one head, n = 4,096)</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. The score matrix grows with n².
 * ------------------------------------------------------------------------- */
function ScoreSize() {
  const [lg, setLg] = useState(12);
  const n = 2 ** lg;
  const perHead = n * n * 2;
  return (
    <div>
      <Slider label="Sequence length n" value={lg} min={10} max={17} onChange={setLg} format={() => `${n >= 1024 ? n / 1024 + "K" : n}`} />
      <div className="mt-4">
        <Bars log max={80e9 * 1.2} format={(v) => fmt(v, "B")} items={[
          { label: "On-chip shared memory of ONE streaming multiprocessor (H100)", value: 228e3, tone: "sage" },
          { label: "Q, K, V and O for one head (4 × n × 128 × 2 bytes)", value: 4 * n * 128 * 2, tone: "blue" },
          { label: "Score matrix S for one head (n × n × 2 bytes)", value: perHead, tone: "clay" },
          { label: "S for all 32 heads of one layer (Llama 3 8B)", value: perHead * 32, tone: "clay" },
          { label: "Total HBM on an H100", value: 80e9, tone: "plum" },
        ]} />
      </div>
      <p className="mt-2 text-center text-sm text-soft">Doubling n doubles Q, K, V and O but <strong>quadruples</strong> S.</p>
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
        <Slider label="Query heads per KV head" value={Math.log2(g)} min={0} max={5} onChange={(v) => setG(2 ** v)} format={() => `${g}${g === 1 ? " (each its own)" : g === 4 ? " (Llama 3 8B)" : g === 32 ? " (one for all)" : ""}`} />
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
        In <em>Making a matrix multiply fast</em> the hard part was feeding arithmetic. This chapter is about the opposite kind of kernel: operations that do
        almost no arithmetic at all, like softmax, normalization and activation functions, and that are slow purely because of the bytes they
        move. Then we put the two kinds together, because attention is a softmax caught between two matrix multiplies.
      </p>
      <p>
        You will see how a row gets split among threads, how threads agree on a maximum without going through memory, how two half-finished
        softmaxes can be merged, and why the softmax inside attention causes so much traffic.
      </p>

      <h2>Softmax: cheap math, expensive bytes</h2>
      <p>
        Softmax turns a row of scores into probabilities. First subtract the row maximum
        <Tex>{"m"}</Tex>, then exponentiate, then divide by the sum <Tex>{"\\ell"}</Tex>. Subtracting the maximum does not change the answer, but it keeps the
        numbers from overflowing: in FP16, <Tex>{"e^{12}"}</Tex> is already too big to store.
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
      <Figure title="Read each score once, not six times" caption="Pick a kernel design and watch the number of trips per element. Separate kernels move each logit six times; the best possible is two (read once, write once). Then switch to the vocabulary row and try 'Row kept on chip': a 513 KB row is too big for one SM.">
        <SoftmaxPasses />
      </Figure>
      <p>
        Every row of this figure is <strong>fusion</strong>, from <em>Models as computational graphs</em>: merge operations into one kernel so the
        intermediate results never go back to HBM. Folding the temperature into the softmax kernel saves two trips. Computing max and sum in one
        pass saves another. Holding the whole row on chip saves the last re-read, when the row fits.
      </p>

      <h2>Sharing one row among many threads</h2>
      <p>
        A softmax kernel must split each row among threads, and the threads must then <em>agree</em> on two numbers: the row max and the row sum.
        Agreement is a reduction, like the block sum in <em>Threads, blocks and grids</em>. But a warp has a faster tool than shared memory:
        the <strong>warp shuffles</strong> from <em>SIMT, warps and SMs</em>. There the total ended up in lane 0 only. Here every lane needs the answer, so the lanes swap values in pairs.
      </p>
      <Figure title="Swap and keep the larger" caption="Step through a butterfly reduction. Each round, lanes swap values with a partner and keep the larger one. After three rounds all eight lanes hold the max; a 32-lane warp needs five.">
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
      <Figure title="One row may be too long for one thread" caption="Choose a row length and an owner. Notice when the per-thread share outgrows the registers (a rough limit of 64 values per thread here): from then on the row must be read twice.">
        <RowOwner />
      </Figure>
      <p>
        Splitting a row across blocks raises a question: how do two blocks that each saw half a row combine their answers? Each block reports only its own max and its own sum; the merge rescales each sum to the common max:
      </p>
      <Tex block>{"m = \\max(m_1, m_2), \\qquad \\ell = \\ell_1\\, e^{m_1 - m} + \\ell_2\\, e^{m_2 - m}"}</Tex>
      <Figure title="Merge two half-done softmaxes" caption="Drag block 2's values up and down. Whichever block holds the larger max, the merged sum matches the direct sum over all eight values exactly.">
        <MergePartials />
      </Figure>
      <Analogy title="Two scorekeepers">
        <p>
          Two people each tally half of the votes, but each writes their tally in units of &ldquo;their own biggest vote&rdquo;. To combine, you do
          not recount the votes: you convert the smaller-unit tally with one exchange rate and add. That exchange rate is
          <Tex>{"e^{m_i - m}"}</Tex>, and it is why partial softmax results can be computed anywhere, in any order, and merged later.
        </p>
      </Analogy>

      <h2>Attention: a softmax between two matrix multiplies</h2>
      <p>
        Now the most important softmax of all. Remember the recipe from <em>Self-attention step by step</em>, for one head: scores <Tex>{"S = QK^\\top"}</Tex>, probabilities
        <Tex>{"P = \\text{softmax}(S)"}</Tex> row by row, output <Tex>{"O = PV"}</Tex>. Written as three separate operations, each one reads its
        inputs from HBM and writes its result back, because the score matrix is far too big to stay on the chip.
      </p>
      <Figure title="The score table costs the most traffic" caption="Step through one head of naive attention on a 4,096-token prompt. Watch the traffic counter: the inputs and output are about 4 MB, but S and P cause over 130 MB of reads and writes.">
        <NaiveTrips />
      </Figure>
      <p>
        The score matrix has one entry for every (query, key) pair, so it has <Tex>{"n^2"}</Tex> entries. Q, K, V and O only have
        <Tex>{"n \\times d"}</Tex>. With <Tex>{"d = 128"}</Tex>, as soon as <Tex>{"n"}</Tex> is more than a few hundred tokens, S is the biggest thing
        in the room, and it keeps getting bigger faster.
      </p>
      <Figure title="Double the length, four times the scores" caption="Drag the length. Each step doubles n: Q, K, V and O grow 2×, the score matrix grows 4×. At 128K tokens one layer's scores (all 32 heads) would take over 1 TB, more than ten H100s hold.">
        <ScoreSize />
      </Figure>
      <p>
        Here is the cruel part. Producing and consuming S takes only a few FLOPs per entry, so naive attention spends most of its time
        moving S to and from HBM, not computing. On the roofline, naive attention does about <Tex>{"d/2 \\approx 64"}</Tex> FLOPs per
        byte moved, well below the H100&apos;s ridge of about 295. It is memory-bound because of a matrix nobody needs to keep.
      </p>

      <h2>With one query, joining the steps is easy</h2>
      <p>
        The cure is fusion again: one <strong>fused attention</strong> kernel that does all three steps and never writes S or P to HBM. How hard that is
        depends on how many queries there are.
      </p>
      <p>
        Start with decode. Each sequence has one new query per head, so its scores are a single row, not a table. The kernel walks along the KV cache. It loads
        a few cached keys and values, scores them in registers, turns the scores into weights, adds up the weighted values, and moves on. Different warps and blocks can each take a
        piece of the cache, because their partial results merge with the rule you dragged above: the partial output is rescaled by the same exchange rate as the partial sum.
      </p>
      <p>
        So the work left is one long read of the cache. Its arithmetic intensity is easy to count. Each cached key and value
        (2 × <Tex>{"d"}</Tex> numbers, 4<Tex>{"d"}</Tex> bytes in BF16) is used by every query head that shares it, each doing about 4<Tex>{"d"}</Tex> FLOPs.
        Remember from <em>The KV cache</em> that some models let a few query heads share one key/value head (grouped-query attention, GQA). With <Tex>{"g"}</Tex> query heads per KV head:
      </p>
      <Tex block>{"I_{\\text{decode attention}} \\approx \\frac{4d \\cdot g}{4d} = g \\ \\text{FLOP per byte}"}</Tex>
      <Figure title="Decode attention reads far more than it computes" caption="Drag the group size. Plain multi-head attention sits at 1 FLOP per byte; Llama 3 8B's GQA at 4. Even sharing one KV head across all 32 query heads stays ten times below the ridge. Then drag the context: memory time grows linearly with it.">
        <DecodeAttention />
      </Figure>
      <p>
        A good decode-attention kernel is therefore judged by bandwidth, like a decode GEMM. It must load each KV head once and apply it to all
        <Tex>{"g"}</Tex> query heads in the group. Otherwise it reads the cache <Tex>{"g"}</Tex> times and throws the saving away.
      </p>

      <h2>With a whole prompt, it is hard</h2>
      <p>
        In prefill there are thousands of queries at once, so the scores are the full <Tex>{"n \\times n"}</Tex> table. It does not fit on the chip, and softmax
        wants to see a whole row before it can divide by the sum. To fuse this case, the kernel must work on small pieces of the table and still get every row exactly right.
        You already hold the key to it: partial softmax results can be merged. Turning that rule into a kernel is the next chapter.
      </p>
      <Callout>
        A fused kernel is not faster because it computes less. It is faster because the intermediate results live in registers and shared memory
        instead of HBM. Fusion is a decision about <em>where data lives</em>, and the limits on fusion are the sizes of those on-chip memories.
      </Callout>

      <Callout kind="warn" title="Simplifications">
        The figures count only the main tensors. Real kernels also pay for masking, the exponentials (on Hopper the special-function units that
        compute <Tex>{"e^x"}</Tex> are far slower than the tensor cores), and for
        repeated K/V reads that mostly hit the 50 MB L2 cache.
      </Callout>

      <Quiz
        q="A softmax kernel reads each 4,096-element FP32 row once into registers (one warp per row), then writes the result. Roughly how much faster is it than separate max, sum and normalize kernels on the same row?"
        choices={["About the same: softmax is compute-bound", "About 2×: four trips per element become two", "About 100×", "Slower, because shuffles are expensive"]}
        answer={1}
        explain="Separate kernels: read (max), read (sum), read + write (normalize) = 4 trips per element. The fused one-warp-per-row kernel makes 2. Softmax is memory-bound, so time follows bytes: about 2× faster."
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
        <>Attention run as three kernels writes the <Tex>{"n \\times n"}</Tex> scores and probabilities to HBM and reads them back, so its traffic grows with <Tex>{"n^2"}</Tex>. Joining the steps would remove that traffic.</>,
        <>Decode attention has intensity ≈ query heads per KV head; it is a bandwidth kernel that must read each KV head once and split long contexts across SMs.</>,
      ]} />
      <p>Next: <em>FlashAttention</em>, because it joins the three steps for a whole prompt, one small tile at a time.</p>
    </>
  );
}
