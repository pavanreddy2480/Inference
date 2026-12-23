"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, usePlay,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

const PEAK = 989e12, BW = 3.35e12;

/* ----------------------------------------------------------------------------
 * 1. Online softmax, worked step by step.
 * ------------------------------------------------------------------------- */
const ROWS: Record<string, { s: number[]; v: number[] }> = {
  a: { s: [2, 4, 1, 5, 3, 0], v: [10, 20, 30, 40, 50, 60] },
  b: { s: [6, 1, 2, 0, 3, 1], v: [10, 20, 30, 40, 50, 60] },
};
function OnlineSoftmax() {
  const [which, setWhich] = useState<"a" | "b">("a");
  const { s: sc, v } = ROWS[which];
  // build the trace
  type St = { m: number; l: number; o: number; scale: number };
  const trace: St[] = [{ m: -Infinity, l: 0, o: 0, scale: 1 }];
  for (let j = 0; j < sc.length; j++) {
    const p = trace[j];
    const m = Math.max(p.m, sc[j]);
    const scale = p.m === -Infinity ? 0 : Math.exp(p.m - m);
    const e = Math.exp(sc[j] - m);
    trace.push({ m, l: p.l * scale + e, o: p.o * scale + e * v[j], scale });
  }
  const mx = Math.max(...sc);
  const den = sc.reduce((a, x) => a + Math.exp(x - mx), 0);
  const exact = sc.reduce((a, x, j) => a + Math.exp(x - mx) * v[j], 0) / den;
  const fin = trace[sc.length];
  const steps = [
    { title: "Start empty", text: <>Running max <Tex>{"m = -\\infty"}</Tex>, running sum <Tex>{"\\ell = 0"}</Tex>, running output <Tex>{"o = 0"}</Tex>. We will see the six scores one at a time, never all at once.</> },
    ...sc.map((x, j) => {
      const p = trace[j], c = trace[j + 1];
      const raised = c.m > p.m && j > 0;
      return {
        title: `Score ${j + 1}: s = ${x}, value = ${v[j]}`,
        text: raised
          ? <>New max! <Tex>{`m: ${p.m} \\to ${c.m}`}</Tex>. Everything so far was measured against the old max, so shrink it by <Tex>{`e^{${p.m}-${c.m}} = ${c.scale.toFixed(3)}`}</Tex>, then add this score&apos;s weight <Tex>{`e^{${x}-${c.m}} = ${Math.exp(x - c.m).toFixed(3)}`}</Tex>. Now <Tex>{`\\ell = ${c.l.toFixed(3)},\\; o = ${c.o.toFixed(2)}`}</Tex>.</>
          : j === 0
            ? <>First score, so <Tex>{`m = ${c.m}`}</Tex>. Its weight is <Tex>{`e^{${x}-${c.m}} = 1`}</Tex>. So <Tex>{`\\ell = 1`}</Tex> and <Tex>{`o = 1 \\times ${v[j]} = ${c.o.toFixed(2)}`}</Tex>.</>
            : <>Max stays <Tex>{`${c.m}`}</Tex>, nothing to rescale. Add weight <Tex>{`e^{${x}-${c.m}} = ${Math.exp(x - c.m).toFixed(3)}`}</Tex>: <Tex>{`\\ell = ${c.l.toFixed(3)},\\; o = ${c.o.toFixed(2)}`}</Tex>.</>,
      };
    }),
    { title: "Divide once at the end", text: <>Output = <Tex>{`o / \\ell = ${fin.o.toFixed(2)} / ${fin.l.toFixed(3)} = ${(fin.o / fin.l).toFixed(3)}`}</Tex>. Ordinary softmax over the whole row gives <Tex>{`${exact.toFixed(3)}`}</Tex>. Identical: not an approximation.</> },
  ];
  return (
    <div>
      <Choice label="Example row" value={which} onChange={setWhich} options={[{ value: "a", label: "max arrives late" }, { value: "b", label: "max arrives first" }]} />
      <Stepper key={which} steps={steps} render={(k) => {
        const seen = Math.min(k, sc.length);
        const c = trace[seen];
        const lastRaised = k >= 2 && k <= sc.length && trace[k].m > trace[k - 1].m;
        return (
          <Svg w={640} h={200} label="Running max, sum and output updated one score at a time">
            <Label x={20} y={28} anchor="start" size={12} tone="ink" bold>scores</Label>
            <Label x={20} y={78} anchor="start" size={12} tone="ink" bold>values</Label>
            {sc.map((x, j) => {
              const cur = j === k - 1 && k <= sc.length;
              return (
                <g key={j}>
                  <motion.rect x={90 + j * 66} y={10} width={56} height={30} rx={6} stroke={palette.line} initial={false}
                    animate={{ fill: cur ? palette.clay : j < seen ? palette.sage : palette.sunken, fillOpacity: cur ? 0.55 : j < seen ? 0.3 : 1 }} />
                  <text x={118 + j * 66} y={30} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{x}</text>
                  <rect x={90 + j * 66} y={60} width={56} height={28} rx={6} fill={palette.plum} fillOpacity={j < seen ? 0.25 : 0.06} stroke={palette.line} />
                  <text x={118 + j * 66} y={79} textAnchor="middle" fontSize={12} fill={palette.ink}>{v[j]}</text>
                </g>
              );
            })}
            {[["running max m", c.m === -Infinity ? "−∞" : String(c.m), "ochre"], ["running sum ℓ", c.l.toFixed(3), "blue"], ["running output o", c.o.toFixed(2), "clay"]].map(([lab, val, tone], i) => (
              <g key={lab as string}>
                <rect x={30 + i * 200} y={112} width={180} height={54} rx={10} fill={palette[tone as Tone]} fillOpacity={0.12} stroke={palette[tone as Tone]} />
                <Label x={120 + i * 200} y={132} size={11}>{lab}</Label>
                <motion.text key={`${k}-${i}`} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} x={120 + i * 200} y={156} textAnchor="middle" fontSize={15} fontWeight={700} fontFamily="var(--font-code)" fill={palette.ink}>{val}</motion.text>
              </g>
            ))}
            <Label x={320} y={192} size={11} tone={lastRaised ? "clay" : "muted"} bold={lastRaised}>
              {k > sc.length ? `final: o / ℓ = ${(fin.o / fin.l).toFixed(3)}   (full softmax: ${exact.toFixed(3)})` : lastRaised ? `max went up: old ℓ and o multiplied by ${trace[k].scale.toFixed(3)}` : "only three numbers are kept, however long the row"}
            </Label>
          </Svg>
        );
      }} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Tile sweep: query blocks sweep K/V blocks through SRAM (causal).
 * ------------------------------------------------------------------------- */
const NB = 6;
const ORDER: [number, number][] = [];
for (let r = 0; r < NB; r++) for (let c = 0; c <= r; c++) ORDER.push([r, c]);
function TileSweep() {
  const [t, setT] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "-60px" });
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setT((x) => {
      if (x >= ORDER.length - 1) { setPlaying(false); return x; }
      return x + 1;
    }), 420);
    return () => clearInterval(id);
  }, [playing]);
  useEffect(() => { if (seen && t === -1) { setT(0); setPlaying(true); } }, [seen, t]);
  const cur = t >= 0 ? ORDER[t] : null;
  const done = (r: number, c: number) => ORDER.findIndex(([a, b]) => a === r && b === c) < t;
  const rowsDone = cur ? cur[0] : 0;
  const finishedRow = (r: number) => cur ? (r < cur[0] || (cur[1] === cur[0] && r === cur[0])) : false;
  const cell = 34, gx = 70, gy = 50;
  return (
    <div ref={ref}>
      <Svg w={660} h={300} label="Query blocks sweeping key/value blocks; masked tiles above the diagonal are skipped">
        <Label x={gx + (NB * cell) / 2} y={18} size={12} tone="ink" bold>Score matrix as tiles</Label>
        <Label x={gx + (NB * cell) / 2} y={38} size={11}>K/V block →</Label>
        {Array.from({ length: NB }).map((_, r) => <Label key={r} x={gx - 8} y={gy + r * cell + 22} anchor="end" size={11}>Q{r}</Label>)}
        {Array.from({ length: NB }).flatMap((_, r) => Array.from({ length: NB }).map((_, c) => {
          const masked = c > r;
          const now = cur && cur[0] === r && cur[1] === c;
          const dn = !masked && done(r, c);
          return (
            <motion.rect key={`${r}-${c}`} x={gx + c * cell} y={gy + r * cell} width={cell - 4} height={cell - 4} rx={5} initial={false}
              animate={{ fill: now ? palette.clay : dn ? palette.sage : palette.sunken, fillOpacity: now ? 0.75 : dn ? 0.4 : masked ? 0.35 : 1 }}
              stroke={palette.line} strokeDasharray={masked ? "3 3" : undefined} transition={{ duration: 0.2 }} />
          );
        }))}
        <Label x={gx + (NB * cell) / 2} y={gy + NB * cell + 18} size={11}>dashed: masked by causality, never loaded</Label>
        {/* SRAM */}
        <rect x={330} y={40} width={310} height={120} rx={12} fill={palette.sunken} stroke={palette.line} />
        <Label x={485} y={60} size={12} tone="ink" bold>On-chip SRAM</Label>
        {cur && (
          <g>
            <rect x={350} y={74} width={70} height={30} rx={6} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} />
            <text x={385} y={94} textAnchor="middle" fontSize={12} fill={palette.ink}>Q{cur[0]}</text>
            <motion.g key={t} initial={{ x: -30, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.25 }}>
              <rect x={430} y={74} width={90} height={30} rx={6} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
              <text x={475} y={94} textAnchor="middle" fontSize={12} fill={palette.ink}>K{cur[1]}, V{cur[1]}</text>
            </motion.g>
            <rect x={530} y={74} width={95} height={30} rx={6} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
            <text x={577} y={94} textAnchor="middle" fontSize={12} fill={palette.ink}>m, ℓ, O</text>
            <Label x={485} y={130} size={11}>{cur[1] === cur[0] ? "diagonal tile: apply the causal mask here" : "score tile → update m, ℓ, O → discard tile"}</Label>
            <Label x={485} y={148} size={11}>{cur[1] === cur[0] ? `row Q${cur[0]} complete: O / ℓ written to HBM` : ""}</Label>
          </g>
        )}
        {/* HBM output */}
        <rect x={330} y={180} width={310} height={80} rx={12} fill={palette.plum} fillOpacity={0.08} stroke={palette.plum} />
        <Label x={485} y={200} size={12} tone="ink" bold>HBM: output O</Label>
        {Array.from({ length: NB }).map((_, r) => (
          <motion.rect key={r} x={350 + r * 47} y={212} width={40} height={32} rx={5} initial={false}
            animate={{ fill: finishedRow(r) ? palette.sage : palette.card, fillOpacity: finishedRow(r) ? 0.5 : 1 }} stroke={palette.line} />
        ))}
        {Array.from({ length: NB }).map((_, r) => <text key={r} x={370 + r * 47} y={233} textAnchor="middle" fontSize={11} fill={palette.ink}>O{r}</text>)}
        <Label x={20} y={290} anchor="start" size={12} tone="ink">Tiles computed: {Math.max(0, t + 1)} of {NB * NB} ({ORDER.length} needed, {NB * NB - ORDER.length} skipped). The n × n matrix never reaches HBM.</Label>
      </Svg>
      <div className="mt-3 flex items-center gap-2 font-sans">
        <button className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover" onClick={() => { if (t >= ORDER.length - 1) setT(0); setPlaying(!playing); }}>
          {playing ? "Pause" : t >= ORDER.length - 1 ? "Play again" : "Play"}
        </button>
        <div className="flex-1"><Slider label="Tile" value={Math.max(0, t)} min={0} max={ORDER.length - 1} onChange={(x) => { setPlaying(false); setT(x); }} format={(x) => `${x + 1} / ${ORDER.length}`} /></div>
        <span className="text-xs text-muted">rows done: {rowsDone}</span>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Inside a fused attention kernel: one thread block's loop.
 * ------------------------------------------------------------------------- */
function FlashKernel() {
  const steps = [
    { title: "Launch: one block per query tile", text: <>The grid has one block per (query tile, head, sequence). With 128-query tiles, 4,096 tokens and 32 heads, that is 32 × 32 = 1,024 blocks per sequence, plenty to fill 132 SMs.</> },
    { title: "Load the Q tile once", text: <>The block copies its 128 queries × 128 dims of Q (32 KB in BF16) into shared memory. It stays there for the whole loop.</> },
    { title: "Stream in the next K and V tiles", text: <>An asynchronous copy (<code>cp.async</code> or TMA) brings tile j of K and V into shared memory, while the previous tile is still being used. This is the double buffering from <em>Making a matrix multiply fast</em>.</> },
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
 * 4. The on-chip budget of one block.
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
 * 5. Bytes and time: naive vs flash, one layer of Llama 3 8B prefill.
 * ------------------------------------------------------------------------- */
function BytesCalc() {
  const [lg, setLg] = useState(13);
  const n = 2 ** lg;
  const d = 128, heads = 32;
  const flops = heads * 4 * n * n * d; // QK^T and PV, full (non-causal) for a clean comparison
  const naiveB = heads * 2 * (4 * n * n + 4 * n * d);
  const flashB = heads * 2 * (4 * n * d);
  const t = (b: number) => Math.max(b / BW, flops / PEAK);
  const tn = t(naiveB), tf = t(flashB);
  const W = 640;
  const max = Math.max(tn, tf);
  const bar = (y: number, mem: number, name: string, tone: Tone) => {
    const tm = mem / BW, tc = flops / PEAK;
    return (
      <g>
        <Label x={10} y={y + 14} anchor="start" size={12} tone="ink" bold>{name}</Label>
        <motion.rect x={150} y={y} height={16} rx={4} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, (tm / max) * 330) }} />
        <motion.rect x={150} y={y + 20} height={16} rx={4} fill={palette.ochre} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, (tc / max) * 330) }} />
        <Label x={500} y={y + 13} anchor="start" size={11}>move bytes {(tm * 1e3).toFixed(2)} ms</Label>
        <Label x={500} y={y + 33} anchor="start" size={11}>do math {(tc * 1e3).toFixed(2)} ms</Label>
      </g>
    );
  };
  return (
    <div>
      <Slider label="Prompt length n" value={lg} min={10} max={17} onChange={setLg} format={() => `${n / 1024}K tok`} />
      <Svg w={W} h={110} label="Memory time and compute time for naive and flash attention">
        {bar(8, naiveB, "Naive attention", "clay")}
        {bar(60, flashB, "FlashAttention", "sage")}
      </Svg>
      <Stats items={[
        ["Naive HBM traffic", fmt(naiveB, "B")],
        ["Flash HBM traffic", fmt(flashB, "B")],
        ["Naive FLOP/byte", (flops / naiveB).toFixed(0)],
        ["Flash FLOP/byte", fmt(flops / flashB)],
      ]} />
      <p className="mt-2 text-center text-sm text-soft">
        Naive is <strong style={{ color: palette.clay }}>{naiveB / BW > flops / PEAK ? "memory-bound" : "compute-bound"}</strong>; flash is{" "}
        <strong style={{ color: palette.sage }}>{flashB / BW > flops / PEAK ? "memory-bound" : "compute-bound"}</strong>. Estimated speed-up: {(tn / tf).toFixed(1)}×.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. FlashAttention generations (published figures).
 * ------------------------------------------------------------------------- */
function Generations() {
  return (
    <Bars format={(v) => `${v} TFLOP/s`} items={[
      { label: "FlashAttention-2 on A100 (up to ~73% of 312 peak)", value: 228, tone: "blue", note: "about 2× FlashAttention-1 (2023)" },
      { label: "FlashAttention-2 on H100 (~35% utilisation)", value: 350, tone: "blue", note: "written for older GPUs; leaves Hopper's new features unused" },
      { label: "FlashAttention-3 on H100, FP16", value: 740, tone: "sage", note: "about 75% utilisation (2024)" },
      { label: "FlashAttention-3 on H100, FP8", value: 1200, tone: "clay", note: "close to 1.2 PFLOP/s" },
    ]} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Flash-Decoding: split the cache across many SMs, then merge.
 * ------------------------------------------------------------------------- */
function FlashDecoding() {
  const [mode, setMode] = useState<"one" | "split">("split");
  const [play, btn] = usePlay();
  const split = mode === "split";
  const chunks = 4;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <Choice value={mode} onChange={setMode} options={[{ value: "one", label: "One block sweeps the whole cache" }, { value: "split", label: "Flash-Decoding: split, then merge" }]} />
        {btn}
      </div>
      <Svg w={660} h={250} label="A single decode query attending over a long KV cache, either serially or split across several processors">
        <Label x={20} y={28} anchor="start" size={12} tone="ink" bold>KV cache (long context), 1 query token</Label>
        {Array.from({ length: 16 }).map((_, i) => (
          <rect key={i} x={20 + i * 38} y={40} width={34} height={26} rx={4} fill={palette[split ? (["blue", "plum", "sage", "ochre"] as Tone[])[Math.floor(i / 4)] : "blue"]} fillOpacity={0.3} stroke={palette.line} />
        ))}
        {(split ? Array.from({ length: chunks }) : [0]).map((_, k) => {
          const x0 = split ? 20 + k * 152 : 20;
          const tone: Tone = split ? (["blue", "plum", "sage", "ochre"] as Tone[])[k] : "blue";
          return (
            <g key={`${mode}-${k}`}>
              <rect x={split ? x0 + 20 : 240} y={110} width={112} height={44} rx={10} fill={palette.card} stroke={palette[tone]} strokeWidth={1.6} />
              <text x={split ? x0 + 76 : 296} y={130} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>SM {k + 1}</text>
              <text x={split ? x0 + 76 : 296} y={146} textAnchor="middle" fontSize={11} fill={palette.muted}>{split ? "partial m, ℓ, O" : "all 16 chunks"}</text>
              <motion.rect key={`p${play}`} y={36} height={34} rx={5} fill="none" stroke={palette.clay} strokeWidth={2.5}
                initial={{ x: x0 - 2, width: 38, opacity: play ? 1 : 0 }}
                animate={play ? { x: [x0 - 2, x0 - 2 + (split ? 3 : 15) * 38], opacity: [1, 1, 0.2] } : { opacity: 0 }}
                transition={{ duration: split ? 1.2 : 4.8, ease: "linear" }} />
            </g>
          );
        })}
        {split && (
          <g>
            {Array.from({ length: chunks }).map((_, k) => <motion.line key={k} x1={96 + k * 152} y1={156} x2={330} y2={192} stroke={palette.muted} strokeWidth={1.4} initial={false} animate={{ opacity: play ? 1 : 0.4 }} />)}
            <motion.rect x={260} y={192} width={140} height={36} rx={10} fill={palette.clay} stroke={palette.clay} initial={false}
              animate={{ fillOpacity: play ? [0.05, 0.05, 0.35] : 0.08 }} transition={{ duration: 1.6, times: [0, 0.75, 1] }} />
            <text x={330} y={215} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>merge: rescale + add</text>
          </g>
        )}
        <Label x={20} y={246} anchor="start" size={11}>{split ? "Four SMs each read a quarter of the cache at the same time; their (m, ℓ, O) are merged with the online-softmax rule." : "One SM reads every chunk in turn while the other 131 SMs of an H100 sit idle."}</Label>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with a problem. When a model reads a long prompt, attention builds a giant table of scores, <Tex>{"S"}</Tex>, that compares every token
        with every other token, and moving that table takes far longer than the math. How can one kernel do attention without ever storing the table? FlashAttention, introduced by
        Tri Dao and colleagues in 2022, computes <em>exactly</em> the same attention as before, with the same arithmetic, yet runs several
        times faster. It does it purely by being smarter about <strong>where the numbers live</strong>.
      </p>

      <h2>The idea: never write the score table</h2>
      <p>
        What if we cut the work into small <strong>tiles</strong> that fit in SRAM? Take a block of, say, 128 queries, and a block of 128 keys
        and values. Their scores form a 128 × 128 tile, 32 KB, which fits on chip. Compute it, use it, throw it away, move to the next block
        of keys. Only the final output ever goes back to HBM.
      </p>

      <Picture3D scene="scoretiles" title="Make a tile, use it, forget it" caption="Drag through the 15 tiles. The full table never exists in memory." />
      <p>
        There is one obstacle, and it is the softmax. To turn a row of scores into probabilities we need the row&apos;s maximum <Tex>{"m"}</Tex> and the sum
        of <Tex>{"e^{s - m}"}</Tex> over the row. Both the max and the sum need the whole row. If we only see one tile of keys at a
        time, how can we divide by a sum we have not finished computing?
      </p>

      <h2>Online softmax: correct it as you go</h2>
      <p>
        The last chapter gave us the tool: two partial softmaxes can be merged with one rescale. Here the first partial is &ldquo;everything seen so far&rdquo; and the
        second is &ldquo;the tile that has just arrived&rdquo;. So we keep three running values per query, and <em>correct</em> them whenever a new tile comes in. Keep the
        largest score seen so far, <Tex>{"m"}</Tex>; the sum of weights so far, <Tex>{"\\ell"}</Tex>; and the weighted sum of values so far, <Tex>{"o"}</Tex>.
        All weights are measured relative to the current <Tex>{"m"}</Tex>. If a bigger score shows up, every old weight was measured against the
        wrong reference, but they were all off by the same factor <Tex>{"e^{m_{old} - m_{new}}"}</Tex>, so one multiplication fixes them all.
      </p>
      <Figure title="Softmax without seeing everything first" caption="Step through one query's row of six scores, seen one at a time. Watch what happens when a new maximum appears, then check the final answer against ordinary softmax. Switch examples to see a row where the max comes first.">
        <OnlineSoftmax />
      </Figure>
      <Analogy>
        <p>
          Imagine averaging prices in different currencies while you walk through a market, always converting to the currency of the most
          expensive item you have seen. When you meet a pricier item in a new currency, you do not re-walk the market: you convert your
          running total once, at the exchange rate, and carry on. The rescale factor <Tex>{"e^{m_{old}-m_{new}}"}</Tex> is that exchange rate.
        </p>
      </Analogy>
      <p>
        In FlashAttention the same rule runs on tiles instead of single scores: each tile updates <Tex>{"m"}</Tex>,
        <Tex>{"\\ell"}</Tex> and <Tex>{"O"}</Tex> for 128 queries at once:
      </p>
      <Tex block>{"m' = \\max(m, \\tilde m), \\quad \\ell' = e^{m-m'}\\ell + \\sum_j e^{s_j-m'}, \\quad O' = e^{m-m'}O + \\sum_j e^{s_j-m'}v_j"}</Tex>

      <h2>Sweeping over the table, tile by tile</h2>
      <p>
        Now put it together. Each block of queries is loaded into SRAM once. Blocks of keys and values stream past it. For each pair the GPU
        computes a small score tile, folds it into the running statistics and discards it. With a causal mask (each token may only look at
        earlier tokens) tiles entirely above the diagonal are pure masking, so they are skipped outright, saving nearly half the work.
      </p>
      <Figure title="One tile at a time, never the whole grid" caption="Press Play (or drag the tile slider). Red is the tile being computed in SRAM, green tiles are done. Each output block is written to HBM exactly once, when its row finishes. The dashed tiles are never touched.">
        <TileSweep />
      </Figure>
      <Picture>
        <p>
          A conveyor belt. Queries sit at a workbench on chip. Keys and values ride past on a belt, one block at a time. Each block is used
          and gone; the only thing on the bench that grows is a tiny running tally. The giant score table is never built.
        </p>
      </Picture>
      <p>
        The whole loop runs inside <strong>one fused kernel</strong> instead of three separate operations, which is
        what lets intermediate results stay on chip. In GPU terms, each query block is handled by one thread block on one streaming
        multiprocessor (SM), and many query blocks run on different SMs at once.
      </p>

      <h2>Inside one thread block</h2>
      <p>
        That is the algorithm. Now look at one of those thread blocks up close and ask a single question: <em>where does every piece live</em> while it runs?
      </p>
      <Figure title="What lives where inside the kernel" caption="Step through the life of one thread block. Bright items are in use at that step. Notice that S and P exist only in the warps' registers, and that only Q, K and V are read from HBM and only O is written.">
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
          <strong>A row belongs to one warp.</strong> The kernel splits the <em>query</em> rows of a tile among the warps instead of
          splitting the keys. A row&apos;s max and sum are then reduced with shuffles inside one warp, with no shared-memory exchange between warps on every tile.
        </li>
        <li>
          <strong>The intermediates are register-resident.</strong> On Tensor Cores, the result of one <code>mma</code> is already spread across the
          warp&apos;s registers in a known layout, and that same layout can be fed into the next <code>mma</code> as an input. So P goes from
          the first GEMM to the second without ever being stored.
        </li>
        <li>
          <strong>Loads overlap math.</strong> While the block computes on tile <Tex>{"j"}</Tex>, the copy engine fetches tile <Tex>{"j+1"}</Tex>:
          the double buffering from <em>Making a matrix multiply fast</em>.
        </li>
      </ul>
      <Picture>
        <p>
          Look at the workbench again, now with its parts named. The Q tile sits clamped to the bench (shared memory). K and V tiles ride in on the belt, two at a time,
          so the next is always arriving while the current one is used. In each worker&apos;s hands (registers) are three things that never leave
          the bench: a strip of scores, a running max and sum, and the half-finished output rows. Only the finished output goes out the door.
        </p>
      </Picture>

      <h3>The budget: how big can the tiles be?</h3>
      <p>
        Bigger tiles mean more reuse (each K tile serves more queries), but everything in the picture above must fit on one SM: the Q tile and the
        K and V buffers in shared memory, and the S and O accumulators in registers, at most 255 per thread.
      </p>
      <Figure title="The registers run out first" caption="Drag the tile sizes and the head dimension. With 4 warps, a 128 × 128 output accumulator alone is 128 registers per thread. Head dim 256 or a 256-row query tile breaks the register budget: real kernels then use more warps or smaller tiles.">
        <Budget />
      </Figure>
      <p>
        This is why fused attention kernels ship many variants, one per head dimension and GPU generation, and why a new head size in a new model
        can arrive months before an optimized kernel for it does. The register counts here are rough (the exact number depends on the compiler),
        but the shape of the trade-off is real.
      </p>

      <h2>How many bytes does that save?</h2>
      <p>
        Naive attention moves about <Tex>{"4n^2 + 4nd"}</Tex> numbers per head (S written and read, P written and read, plus inputs and output).
        FlashAttention moves about <Tex>{"4nd"}</Tex>: read Q, K and V, write O. The FLOPs, about <Tex>{"4n^2 d"}</Tex>, are identical.
      </p>
      <Figure title="How many bytes does it save?" caption="One layer of Llama 3 8B (32 heads of 128) reading a prompt on an H100, with the full mask for simplicity. Each pair of bars is memory time and math time; the slower one sets the pace. Drag the length and watch naive stay memory-bound while flash becomes compute-bound.">
        <BytesCalc />
      </Figure>
      <Callout kind="warn">
        This is the ideal count. Strictly, each block of K and V is read again for every query block, but those repeated reads mostly hit the
        GPU&apos;s 50 MB L2 cache rather than HBM. Real kernels also pay for the softmax&apos;s exponentials, which is one reason they reach 35–75% of peak rather than 100%.
      </Callout>
      <Callout>
        FlashAttention does not reduce FLOPs and does not approximate. It returns the same numbers as standard attention (up to normal
        floating-point rounding) while cutting memory traffic from <Tex>{"O(n^2)"}</Tex> to <Tex>{"O(n)"}</Tex> per head, and extra memory
        from <Tex>{"n^2"}</Tex> scores to a few numbers per query.
      </Callout>

      <h2>The same idea, retuned: FlashAttention-2 and -3</h2>
      <p>
        The idea stayed the same; the engineering kept improving. <strong>FlashAttention-2</strong> (2023) reorganised which thread does
        what, so more work runs in parallel and less time is spent on non-matmul operations: about 2× faster than the first version.
        <strong> FlashAttention-3</strong> (2024) was rewritten for the H100&apos;s new features: asynchronous data-movement units that fetch the
        next tile while tensor cores work on the current one, overlapping the softmax with matrix multiplies, and FP8 support.
      </p>
      <Figure title="The same idea, retuned for each chip" caption="Approximate best-case attention throughput reported in the FlashAttention-2 and -3 papers. The same algorithm, retuned for each GPU generation.">
        <Generations />
      </Figure>
      <p>
        What this means for you: the tile sizes and overlap tricks are tuned per GPU. A kernel tuned for one generation leaves a
        lot on the table on the next.
      </p>

      <h2>During decode: split the cache instead</h2>
      <p>
        At decode time there is just <strong>one</strong> query per request. Its score row has only <Tex>{"n"}</Tex> entries, so there is
        no big matrix to avoid; the cost is reading the KV cache, as you saw in the last chapter. But FlashAttention&apos;s layout
        creates a new problem. It parallelises over query blocks, and with one query there is only one block per head. At batch 1, a model
        with 32 heads keeps only 32 SMs busy out of an H100&apos;s 132, and each one sweeps a very long cache alone.
      </p>
      <p>
        <strong>Flash-Decoding</strong> (2023) fixes this by splitting along the keys instead, the same <strong>split-K</strong> idea you met for matrix multiplies. Cut the
        cache into chunks, let different SMs handle different chunks in parallel, each producing its own partial <Tex>{"(m, \\ell, O)"}</Tex>,
        then merge the partials with exactly the online-softmax rescaling you stepped through above.
      </p>
      <Figure title="Split a long cache across many cores" caption="Toggle the two schedules and press Play. Splitting the cache lets many SMs read it at once, so the memory system is kept busy. The merge step reuses the online-softmax rule.">
        <FlashDecoding />
      </Figure>
      <p>
        Its authors reported decoding up to 8× faster on very long sequences (CodeLlama 34B, up to 64K tokens), with the biggest gains at small
        batch sizes and long contexts, exactly when one block per head would leave the GPU idle.
      </p>

      <Quiz
        q="FlashAttention makes attention several times faster. Which of these does it reduce?"
        choices={["The number of FLOPs", "The traffic to and from HBM", "The size of the KV cache", "The precision of the result"]}
        answer={1}
        explain="Same FLOPs, same exact result, same KV cache. It wins by never writing the n × n score matrix to HBM, which turns a memory-bound computation into a compute-bound one for long sequences."
      />
      <Quiz
        q="In online softmax, the running max goes from 4 to 6. What happens to the running sum ℓ and output o?"
        choices={["They are reset to zero", "They are multiplied by e^(4−6) ≈ 0.135 before adding the new term", "They are multiplied by e^(6−4)", "Nothing; only m changes"]}
        answer={1}
        explain="Old weights were measured relative to max 4. Relative to the new max 6 each is smaller by e^(4−6), so ℓ and o are scaled by that factor, then the new score's weight is added."
      />
      <Quiz
        q="In a fused attention kernel, where does the score tile S = QKⱼᵀ live?"
        choices={["In HBM, then read back", "In L2 cache", "In shared memory only", "In the registers of the warps that computed it"]}
        answer={3}
        explain="The Tensor Core mma leaves its result in the warp's registers, the softmax is applied there, and the same registers feed the P·V mma. S never leaves the warp."
      />
      <Quiz
        q="Why does decode need Flash-Decoding (split-K) rather than plain FlashAttention?"
        choices={[
          "Decode has a larger score matrix",
          "With one query per head there is too little parallel work, so most of the GPU idles while one block reads the cache",
          "Decode cannot use softmax",
          "FlashAttention is approximate at decode",
        ]}
        answer={1}
        explain="FlashAttention parallelises over query blocks. Decode has a single query, so splitting the long key/value cache across SMs is what keeps the GPU and its memory system busy."
      />

      <Recap items={[
        <>Naive attention writes the <Tex>{"n \\times n"}</Tex> score matrix to HBM and reads it back, so its memory traffic grows with <Tex>{"n^2"}</Tex> and it is memory-bound.</>,
        <><strong>Tiling</strong>: process blocks of queries against blocks of keys and values inside fast on-chip SRAM, in one fused kernel; S never leaves the chip.</>,
        <>Inside a block, Q and the streamed K/V tiles sit in shared memory; S, P, the running values and O sit in registers. Those two budgets (227 KB, 255 registers per thread) limit the tile size.</>,
        <><strong>Online softmax</strong> makes tiling possible: keep a running max, sum and output, and rescale them by <Tex>{"e^{m_{old}-m_{new}}"}</Tex> when the max rises. The result is exact.</>,
        <>Same FLOPs, about <Tex>{"4nd"}</Tex> instead of <Tex>{"4n^2"}</Tex> numbers moved per head; long prefills become compute-bound. FlashAttention-2 and -3 retune the same idea for newer GPUs.</>,
        <>At decode, <strong>Flash-Decoding</strong> splits the KV cache across SMs and merges the partial results with the same rescaling rule.</>,
      ]} />
      <p>Next: <em>HBM controllers and async copy</em>, because every tile in this chapter must arrive before it is needed, and now we look at how that is done.</p>
    </>
  );
}
