"use client";
import { useEffect, useRef, useState } from "react";
import { motion, useInView } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, usePlay,
} from "@/components/kit";

const PEAK = 989e12, BW = 3.35e12;

/* ----------------------------------------------------------------------------
 * 1. Naive attention: the round trips through HBM.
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
 * 2. The score matrix grows with n².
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
 * 3. Online softmax, worked step by step.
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
 * 4. Tile sweep: query blocks sweep K/V blocks through SRAM (causal).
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
        <button className="rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover" onClick={() => { if (t >= ORDER.length - 1) setT(0); setPlaying(!playing); }}>
          {playing ? "Pause" : t >= ORDER.length - 1 ? "↻ Replay" : "▶ Play"}
        </button>
        <div className="flex-1"><Slider label="Tile" value={Math.max(0, t)} min={0} max={ORDER.length - 1} onChange={(x) => { setPlaying(false); setT(x); }} format={(x) => `${x + 1} / ${ORDER.length}`} /></div>
        <span className="text-xs text-muted">rows done: {rowsDone}</span>
      </div>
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
        The last two chapters shrank the KV cache. This one is about a different cost of attention, one that bites hardest when the model
        reads a long prompt: the giant table of scores that compares every token with every other token. FlashAttention, introduced by
        Tri Dao and colleagues in 2022, computes <em>exactly</em> the same attention as before, with the same arithmetic, yet runs several
        times faster. It does it purely by being smarter about <strong>where the numbers live</strong>.
      </p>

      <h2>What naive attention does to memory</h2>
      <p>
        Recall the recipe from <em>Self-attention step by step</em>, for one head: scores <Tex>{"S = QK^\\top"}</Tex>, probabilities
        <Tex>{"P = \\text{softmax}(S)"}</Tex> row by row, output <Tex>{"O = PV"}</Tex>. Written as three separate operations, each one reads its
        inputs from the GPU&apos;s main memory (HBM) and writes its result back. From <em>The memory hierarchy</em> you know the GPU also has a
        tiny, very fast on-chip memory (SRAM), but the score matrix is far too big to stay there.
      </p>
      <Figure caption="Step through one head of naive attention on a 4,096-token prompt. Watch the traffic counter: the inputs and output are about 4 MB, but S and P cause over 130 MB of reads and writes.">
        <NaiveTrips />
      </Figure>
      <p>
        The score matrix has one entry for every (query, key) pair, so it has <Tex>{"n^2"}</Tex> entries. Q, K, V and O only have
        <Tex>{"n \\times d"}</Tex>. With <Tex>{"d = 128"}</Tex>, as soon as <Tex>{"n"}</Tex> is more than a few hundred tokens, S is the biggest thing
        in the room, and it keeps getting bigger faster.
      </p>
      <Figure caption="Drag the length. Each step doubles n: Q, K, V and O grow 2×, the score matrix grows 4×. At 128K tokens one layer's scores (all 32 heads) would take over 1 TB, more than ten H100s hold.">
        <ScoreSize />
      </Figure>
      <p>
        Here is the cruel part. Producing and consuming S takes only a few FLOPs per entry, so naive attention spends most of its time
        moving S to and from HBM, not computing. Using the roofline from Part A: naive attention does about <Tex>{"d/2 \\approx 64"}</Tex> FLOPs per
        byte moved, well below the H100&apos;s ridge of about 295. It is memory-bound because of a matrix nobody needs to keep.
      </p>

      <h2>The idea: never write S at all</h2>
      <p>
        What if we cut the work into small <strong>tiles</strong> that fit in SRAM? Take a block of, say, 128 queries, and a block of 128 keys
        and values. Their scores form a 128 × 128 tile, 32 KB, which fits on chip. Compute it, use it, throw it away, move to the next block
        of keys. Only the final output ever goes back to HBM.
      </p>
      <p>
        There is one obstacle, and it is the softmax. Softmax turns a row of scores into probabilities by dividing by the sum over the
        <em> whole row</em>:
      </p>
      <Tex block>{"p_j = \\frac{e^{s_j - m}}{\\sum_k e^{s_k - m}}, \\qquad m = \\max_k s_k"}</Tex>
      <p>
        (Subtracting the row maximum <Tex>{"m"}</Tex> changes nothing mathematically, but keeps the exponentials from overflowing: in FP16,
        <Tex>{"e^{12}"}</Tex> is already too big to store.) Both the max and the sum need the whole row. If we only see one tile of keys at a
        time, how can we divide by a sum we have not finished computing?
      </p>

      <h2>Online softmax: fix it up as you go</h2>
      <p>
        The answer is to keep three running numbers per query, and to <em>correct</em> them whenever new information arrives. Keep the
        largest score seen so far, <Tex>{"m"}</Tex>; the sum of weights so far, <Tex>{"\\ell"}</Tex>; and the weighted sum of values so far, <Tex>{"o"}</Tex>.
        All weights are measured relative to the current <Tex>{"m"}</Tex>. If a bigger score shows up, every old weight was measured against the
        wrong reference, but they were all off by the same factor <Tex>{"e^{m_{old} - m_{new}}"}</Tex>, so one multiplication fixes them all.
      </p>
      <Figure caption="Step through one query's row of six scores, seen one at a time. Watch what happens when a new maximum appears, then check the final answer against ordinary softmax. Switch examples to see a row where the max comes first.">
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

      <h2>The tile sweep</h2>
      <p>
        Now put it together. Each block of queries is loaded into SRAM once. Blocks of keys and values stream past it. For each pair the GPU
        computes a small score tile, folds it into the running statistics and discards it. With a causal mask (each token may only look at
        earlier tokens) tiles entirely above the diagonal are pure masking, so they are skipped outright, saving nearly half the work.
      </p>
      <Figure caption="Press Play (or drag the tile slider). Red is the tile being computed in SRAM, green tiles are done. Each output block is written to HBM exactly once, when its row finishes. The dashed tiles are never touched.">
        <TileSweep />
      </Figure>
      <Picture>
        <p>
          A conveyor belt. Queries sit at a workbench on chip. Keys and values ride past on a belt, one block at a time. Each block is used
          and gone; the only thing on the bench that grows is a tiny running tally. The giant score table is never built.
        </p>
      </Picture>
      <p>
        The whole loop runs inside <strong>one fused kernel</strong> (a single GPU program) instead of three separate operations, which is
        what lets intermediate results stay on chip. In GPU terms, each query block is handled by one thread block on one streaming
        multiprocessor (SM), and many query blocks run on different SMs at once.
      </p>

      <h2>How many bytes does that save?</h2>
      <p>
        Naive attention moves about <Tex>{"4n^2 + 4nd"}</Tex> numbers per head (S written and read, P written and read, plus inputs and output).
        FlashAttention moves about <Tex>{"4nd"}</Tex>: read Q, K and V, write O. The FLOPs, about <Tex>{"4n^2 d"}</Tex>, are identical.
      </p>
      <Figure caption="One layer of Llama 3 8B (32 heads of 128) reading a prompt on an H100, with the full mask for simplicity. Each pair of bars is memory time and math time; the slower one sets the pace. Drag the length and watch naive stay memory-bound while flash becomes compute-bound.">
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

      <h2>FlashAttention-2 and -3</h2>
      <p>
        The idea stayed the same; the engineering kept improving. <strong>FlashAttention-2</strong> (2023) reorganised which thread does
        what, so more work runs in parallel and less time is spent on non-matmul operations: about 2× faster than the first version.
        <strong> FlashAttention-3</strong> (2024) was rewritten for the H100&apos;s new features: asynchronous data-movement units that fetch the
        next tile while tensor cores work on the current one, overlapping the softmax with matrix multiplies, and FP8 support.
      </p>
      <Figure caption="Approximate best-case attention throughput reported in the FlashAttention-2 and -3 papers. The same algorithm, retuned for each GPU generation.">
        <Generations />
      </Figure>
      <p>
        The lesson for inference engineers: the tile sizes and overlap tricks are tuned per GPU. A kernel tuned for one generation leaves a
        lot on the table on the next.
      </p>

      <h2>And during decode?</h2>
      <p>
        At decode time there is just <strong>one</strong> query per request. Its score row has only <Tex>{"n"}</Tex> entries, so there is
        no big matrix to avoid; the cost is reading the KV cache, as you saw in the last two chapters. But FlashAttention&apos;s layout
        creates a new problem. It parallelises over query blocks, and with one query there is only one block per head. At batch 1, a model
        with 32 heads keeps only 32 SMs busy out of an H100&apos;s 132, and each one sweeps a very long cache alone.
      </p>
      <p>
        <strong>Flash-Decoding</strong> (2023) fixes this by splitting along the keys instead, also called <strong>split-K</strong>. Cut the
        cache into chunks, let different SMs handle different chunks in parallel, each producing its own partial <Tex>{"(m, \\ell, O)"}</Tex>,
        then merge the partials with exactly the online-softmax rescaling you stepped through above.
      </p>
      <Figure caption="Toggle the two schedules and press Play. Splitting the cache lets many SMs read it at once, so the memory system is kept busy. The merge step reuses the online-softmax rule.">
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
        <><strong>Online softmax</strong> makes tiling possible: keep a running max, sum and output, and rescale them by <Tex>{"e^{m_{old}-m_{new}}"}</Tex> when the max rises. The result is exact.</>,
        <>Same FLOPs, about <Tex>{"4nd"}</Tex> instead of <Tex>{"4n^2"}</Tex> numbers moved per head; long prefills become compute-bound. FlashAttention-2 and -3 retune the same idea for newer GPUs.</>,
        <>At decode, <strong>Flash-Decoding</strong> splits the KV cache across SMs and merges the partial results with the same rescaling rule.</>,
      ]} />
      <p>Next: long-context techniques, which go after attention&apos;s remaining costs when prompts reach hundreds of thousands of tokens.</p>
    </>
  );
}
