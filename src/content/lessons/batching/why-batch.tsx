"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Analogy, Bars, Callout, Choice, Code, Figure, Label, MatrixGrid, Picture, Quiz, Recap, Slider, Stats, Svg, Tex, Term,
  fmt, palette, usePlay,
} from "@/components/kit";

/* Llama 3 8B in BF16 on one H100 SXM (vendor peaks: 989 TFLOP/s dense BF16, 3.35 TB/s HBM3). */
const P = 8e9; // parameters (8.03B, rounded)
const WBYTES = 16e9; // 2 bytes per parameter
const KV_TOK = 131072; // 128 KiB of K and V per token: 2 x 32 layers x 8 KV heads x 128 dims x 2 bytes
const BW = 3.35e12;
const PEAK = 989e12;
const HBM = 80e9;
const KV_BUDGET = 56e9; // 80 GB minus 16 GB weights minus ~8 GB runtime/activations (illustrative)

const f1 = (v: number) => +v.toFixed(1);
const ms = (s: number) => (s * 1e3 >= 100 ? `${(s * 1e3).toFixed(0)} ms` : s * 1e3 >= 1 ? `${(s * 1e3).toFixed(2)} ms` : `${(s * 1e6).toFixed(1)} µs`);

function step(b: number, ctx: number) {
  const kv = b * ctx * KV_TOK;
  const tMem = (WBYTES + kv) / BW;
  const tMath = (2 * P * b) / PEAK;
  const t = Math.max(tMem, tMath);
  return { kv, tMem, tMath, t, tps: b / t, fits: kv <= KV_BUDGET };
}

/* ----------------------------------------------------------------------------
 * 1. One decode step on the GPU timeline: memory lane vs math lane.
 * ------------------------------------------------------------------------- */
function OneStep() {
  const [b, setB] = useState(1);
  const [n, btn] = usePlay();
  const s = step(b, 1024);
  const W = 640, L = 132, R = 620, axisMs = 8;
  const X = (sec: number) => f1(L + ((sec * 1e3) / axisMs) * (R - L));
  const layers = 32;
  const seg = s.tMem / layers, mathSeg = s.tMath / layers;
  const anim = n > 0;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Choice label="Users sharing the step" value={b} onChange={setB} options={[1, 8, 64].map((v) => ({ value: v, label: String(v) }))} />
        {btn}
      </div>
      <Svg w={W} h={196} label="Timeline of one decode step: a long memory lane of 32 layer reads and a nearly empty math lane">
        <Label x={L - 10} y={52} anchor="end" size={12} tone="ink" bold>Memory</Label>
        <Label x={L - 10} y={67} anchor="end" size={11}>weights + KV</Label>
        <Label x={L - 10} y={114} anchor="end" size={12} tone="ink" bold>Math</Label>
        <Label x={L - 10} y={129} anchor="end" size={11}>tensor cores</Label>
        <rect x={L} y={38} width={R - L} height={32} rx={6} fill={palette.sunken} />
        <rect x={L} y={100} width={R - L} height={32} rx={6} fill={palette.sunken} />
        <g key={`${n}-${b}`}>
          {Array.from({ length: layers }).map((_, i) => {
            const x0 = X(i * seg), w0 = Math.max(1, X((i + 1) * seg) - x0 - 1);
            const mx = X((i + 1) * seg), mw = Math.max(1.2, X((i + 1) * seg + mathSeg) - mx);
            return (
              <g key={i}>
                <motion.rect x={x0} y={40} height={28} rx={2} fill={palette.ochre} fillOpacity={0.65}
                  initial={anim ? { width: 0 } : false} animate={{ width: w0 }} transition={{ duration: 0.06, delay: i * 0.07 }} />
                <motion.rect x={Math.min(mx, R - mw)} y={102} height={28} width={mw} rx={1} fill={palette.clay}
                  initial={anim ? { opacity: 0 } : false} animate={{ opacity: 1 }} transition={{ duration: 0.05, delay: i * 0.07 + 0.06 }} />
              </g>
            );
          })}
        </g>
        {[0, 2, 4, 6, 8].map((v) => (
          <g key={v}>
            <line x1={X(v / 1e3)} x2={X(v / 1e3)} y1={140} y2={146} stroke={palette.line} />
            <Label x={X(v / 1e3)} y={160} size={11}>{v} ms</Label>
          </g>
        ))}
        <Label x={(L + R) / 2} y={186} size={11}>one decode step for Llama 3 8B (BF16) on an H100, 1,024 tokens of context each</Label>
      </Svg>
      <Stats items={[
        ["Bytes read", `${fmt(WBYTES + s.kv)}B`],
        ["Math", `${fmt(2 * P * b)}FLOP`],
        ["Step time (memory)", ms(s.tMem)],
        ["Tensor cores busy", `${((s.tMath / s.t) * 100).toFixed(s.tMath / s.t < 0.01 ? 2 : 0)}%`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. GEMV becomes GEMM: B rows share one read of W.
 * ------------------------------------------------------------------------- */
function MatMul() {
  const [b, setB] = useState(1);
  const c = 22;
  return (
    <div>
      <Svg w={640} h={226} label="Activation matrix with one row per request times the weight matrix gives one output row per request">
        <MatrixGrid x={20} y={44} rows={b} cols={6} cell={c} hl={() => "sage"} label={`Inputs: ${b} row${b > 1 ? "s" : ""}`} />
        <Label x={176} y={44 + 3 * c + 4} size={20} tone="ink">×</Label>
        <MatrixGrid x={200} y={44} rows={6} cols={6} cell={c} hl={() => "blue"} label="Weights W" />
        <Label x={356} y={44 + 3 * c + 4} size={20} tone="ink">=</Label>
        <MatrixGrid x={380} y={44} rows={b} cols={6} cell={c} hl={() => "clay"} label={`Outputs: ${b} row${b > 1 ? "s" : ""}`} />
        <Label x={266} y={200} size={11} tone="blue">read from memory once per step</Label>
        <Label x={590} y={70} size={12} tone="ink" bold>{b === 1 ? "GEMV" : "GEMM"}</Label>
        <Label x={590} y={88} size={11}>{b === 1 ? "matrix × vector" : "matrix × matrix"}</Label>
        <Label x={590} y={120} size={12} tone="ink" bold>{b} × 36</Label>
        <Label x={590} y={138} size={11}>multiply-adds</Label>
        <Label x={590} y={170} size={12} tone="ink" bold>36</Label>
        <Label x={590} y={188} size={11}>weights read</Label>
      </Svg>
      <div className="mt-3"><Slider label="Requests in the batch" value={b} min={1} max={6} onChange={setB} /></div>
      <Stats items={[["Weights read", "36"], ["Multiply-adds", String(36 * b)], ["Work per weight read", `${b} MAC`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Worked example: Ann, Ben and Cat, one at a time or together.
 * ------------------------------------------------------------------------- */
function ThreeUsers() {
  const [mode, setMode] = useState<"seq" | "batch">("seq");
  const tokens = 100;
  const tOne = step(1, 600).t, tThree = step(3, 600).t;
  const dur = mode === "seq" ? tokens * tOne : tokens * tThree;
  const W = 640, L = 70, R = 620, axis = 1.6;
  const X = (s: number) => f1(L + (s / axis) * (R - L));
  const people = ["Ann", "Ben", "Cat"];
  const end = mode === "seq" ? 3 * dur : dur;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "seq", label: "One at a time" }, { value: "batch", label: "Batched together" }]} />
      <Svg w={W} h={190} label="Timeline of three users each asking for 100 tokens, served one at a time or together">
        {people.map((p, i) => {
          const start = mode === "seq" ? i * dur : 0;
          const y = 22 + i * 42;
          return (
            <g key={p}>
              <Label x={L - 10} y={y + 18} anchor="end" size={12} tone="ink" bold>{p}</Label>
              <rect x={L} y={y} width={R - L} height={28} rx={6} fill={palette.sunken} />
              <motion.rect y={y} height={28} rx={6} fill={palette.ochre} fillOpacity={0.25} stroke={palette.ochre} strokeDasharray="4 3"
                initial={false} animate={{ x: L, width: Math.max(0, X(start) - L) }} transition={{ duration: 0.5 }} />
              <motion.rect y={y} height={28} rx={6} fill={palette.clay} fillOpacity={0.6}
                initial={false} animate={{ x: X(start), width: X(start + dur) - X(start) }} transition={{ duration: 0.5 }} />
              {mode === "seq" && i > 0 && <Label x={L + (X(start) - L) / 2} y={y + 18} size={11} tone="ochre">waiting</Label>}
              <Label x={(X(start) + X(start + dur)) / 2} y={y + 18} size={11} tone="ink">100 tokens</Label>
            </g>
          );
        })}
        {[0, 0.4, 0.8, 1.2, 1.6].map((v) => (
          <g key={v}><line x1={X(v)} x2={X(v)} y1={150} y2={156} stroke={palette.line} /><Label x={X(v)} y={170} size={11}>{(v * 1000).toFixed(0)} ms</Label></g>
        ))}
      </Svg>
      <Stats items={[
        ["Cat's first token", mode === "seq" ? ms(2 * dur + tOne) : ms(tThree)],
        ["Everyone done", ms(end)],
        ["Per-user speed", `${(1 / (mode === "seq" ? tOne : tThree)).toFixed(0)} tok/s`],
        ["GPU output", `${(300 / end).toFixed(0)} tok/s`],
      ]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Throughput vs batch size, with context length.
 * ------------------------------------------------------------------------- */
function Curve() {
  const [bExp, setBExp] = useState(3);
  const [cExp, setCExp] = useState(10);
  const b = 2 ** bExp, ctx = 2 ** cExp;
  const cur = step(b, ctx);
  const W = 640, H = 260, L = 64, R = 20, T = 16, B = 40;
  const pts = useMemo(() => Array.from({ length: 41 }, (_, i) => 2 ** (i / 4)), []);
  const maxTps = Math.max(...pts.map((p) => step(p, ctx).tps));
  const X = (v: number) => f1(L + (Math.log2(v) / 10) * (W - L - R));
  const Y = (v: number) => f1(T + (1 - v / (maxTps * 1.08)) * (H - T - B));
  const fitPts = pts.filter((p) => step(p, ctx).fits);
  const overPts = pts.filter((p, i) => !step(p, ctx).fits || (i > 0 && !step(pts[i - 1], ctx).fits) || (i + 1 < pts.length && !step(pts[i + 1], ctx).fits && step(p, ctx).fits));
  const path = (ps: number[]) => ps.map((p, i) => `${i ? "L" : "M"} ${X(p)} ${Y(step(p, ctx).tps)}`).join(" ");
  const limit = !cur.fits ? "KV cache does not fit in 80 GB" : cur.tMath > cur.tMem ? "compute-bound" : cur.kv > WBYTES ? "memory-bound: KV reads dominate" : "memory-bound: weight reads dominate";
  return (
    <div>
      <Svg w={W} h={H} label="Throughput in tokens per second versus batch size on a log axis; it rises steeply then flattens">
        {[1, 4, 16, 64, 256, 1024].map((p) => (
          <g key={p}><line x1={X(p)} x2={X(p)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(p)} y={H - B + 16} size={11}>{p}</Label></g>
        ))}
        {[0.25, 0.5, 0.75, 1].map((fr) => (
          <g key={fr}><line x1={L} x2={W - R} y1={Y(maxTps * fr)} y2={Y(maxTps * fr)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 6} y={Y(maxTps * fr) + 4} anchor="end" size={11}>{fmt(maxTps * fr)}</Label></g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 6} size={12} bold>Batch size (sequences decoding together)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>tokens / s</text>
        {overPts.length > 1 && <path d={path(overPts.filter((p) => p >= (fitPts[fitPts.length - 1] ?? 1)))} fill="none" stroke={palette.muted} strokeWidth={2} strokeDasharray="5 4" />}
        <path d={path(fitPts)} fill="none" stroke={palette.clay} strokeWidth={2.5} />
        {fitPts.length < pts.length && <Label x={W - R - 4} y={T + 14} anchor="end" size={11}>dashed: KV cache would not fit</Label>}
        <motion.circle initial={false} animate={{ cx: X(b), cy: Y(cur.tps) }} r={7} fill={cur.fits ? palette.clay : palette.muted} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Batch size" value={bExp} min={0} max={10} onChange={setBExp} format={() => String(b)} />
        <Slider label="Context per sequence" value={cExp} min={7} max={15} onChange={setCExp} format={() => `${ctx.toLocaleString("en-US")} tok`} />
      </div>
      <Stats items={[
        ["Step time", ms(cur.t)],
        ["Throughput", `${fmt(cur.tps)} tok/s`],
        ["Per-user speed", `${(1 / cur.t).toFixed(0)} tok/s`],
        ["KV read per step", `${fmt(cur.kv)}B`],
      ]} />
      <p className="mt-3 text-center text-sm font-medium" style={{ color: cur.tMath > cur.tMem ? palette.sage : palette.ochre }}>{limit}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Where does the batch live? HBM memory map.
 * ------------------------------------------------------------------------- */
function MemoryMap() {
  const [b, setB] = useState(32);
  const [cExp, setCExp] = useState(12);
  const ctx = 2 ** cExp;
  const perSeq = ctx * KV_TOK;
  const kv = b * perSeq;
  const need = WBYTES + 8e9 + kv;
  const fits = need <= HBM;
  const maxB = Math.floor(KV_BUDGET / perSeq);
  const L = 20, R = 620, Wd = R - L;
  const X = (bytes: number) => f1(L + (Math.min(bytes, HBM) / HBM) * Wd);
  const shown = Math.min(b, maxB + 40);
  return (
    <div>
      <Svg w={640} h={150} label="An 80 GB memory bar holding the weights, a runtime reserve and one KV cache slice per sequence">
        <Label x={L} y={20} anchor="start" size={12} tone="ink" bold>H100 memory: 80 GB</Label>
        <Label x={R} y={20} anchor="end" size={12} tone={fits ? "sage" : "clay"} bold>{fits ? `${fmt(HBM - need)}B free` : `needs ${fmt(need)}B: does not fit`}</Label>
        <rect x={L} y={34} width={Wd} height={46} rx={6} fill={palette.sunken} stroke={palette.line} />
        <rect x={L} y={34} width={X(WBYTES) - L} height={46} rx={6} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
        <Label x={(L + X(WBYTES)) / 2} y={62} size={11} tone="ink">weights 16 GB</Label>
        <rect x={X(WBYTES)} y={34} width={X(WBYTES + 8e9) - X(WBYTES)} height={46} fill={palette.muted} fillOpacity={0.2} stroke={palette.line} />
        <Label x={(X(WBYTES) + X(WBYTES + 8e9)) / 2} y={62} size={11}>runtime</Label>
        {Array.from({ length: shown }).map((_, i) => {
          const x0 = WBYTES + 8e9 + i * perSeq;
          if (x0 >= HBM) return null;
          const over = x0 + perSeq > WBYTES + 8e9 + KV_BUDGET;
          return <rect key={i} x={X(x0)} y={36} width={Math.max(0.6, X(x0 + perSeq) - X(x0) - (perSeq > 4e8 ? 1 : 0))} height={42}
            fill={over ? palette.clay : palette.ochre} fillOpacity={0.55} />;
        })}
        <Label x={X(WBYTES + 8e9) + 4} y={100} anchor="start" size={11} tone="ochre">one slice = one sequence's KV cache ({fmt(perSeq)}B each)</Label>
        <Label x={L} y={130} anchor="start" size={11}>KV cache in use: {fmt(kv)}B for {b} sequences × {ctx.toLocaleString("en-US")} tokens</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Sequences" value={b} min={1} max={256} onChange={setB} />
        <Slider label="Context per sequence" value={cExp} min={9} max={15} onChange={setCExp} format={() => `${ctx.toLocaleString("en-US")} tok`} />
      </div>
      <Stats items={[["KV per token", "128 KiB"], ["KV per sequence", `${fmt(perSeq)}B`], ["Max sequences that fit", String(maxB)]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Cost per million tokens vs batch size.
 * ------------------------------------------------------------------------- */
function CostBars() {
  const rows = [1, 8, 32, 128].map((b) => {
    const s = step(b, 1024);
    return { b, hours: 1e6 / s.tps / 3600, tps: s.tps };
  });
  return (
    <Bars log format={(v) => `${v.toFixed(v < 0.1 ? 3 : 2)} GPU-h`} items={rows.map((r, i) => ({
      label: `batch ${r.b}`, value: r.hours, tone: (["clay", "ochre", "blue", "sage"] as const)[i],
      note: `${fmt(r.tps)} tok/s from one GPU`,
    }))} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Request-level (dynamic) batching: a waiting window.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
}
const ARRIVALS = (() => {
  const r = lcg(7);
  let t = 0;
  const out: number[] = [];
  for (let i = 0; i < 26; i++) { t += -Math.log(1 - r()) * 10; out.push(+t.toFixed(1)); }
  return out.filter((v) => v < 280);
})();

function DynamicWindow() {
  const [win, setWin] = useState(20);
  const maxB = 8;
  const batches: { start: number; launch: number; idx: number[] }[] = [];
  let i = 0;
  while (i < ARRIVALS.length) {
    const open = ARRIVALS[i], deadline = open + win;
    const idx: number[] = [];
    let j = i;
    while (j < ARRIVALS.length && ARRIVALS[j] <= deadline && idx.length < maxB) { idx.push(j); j++; }
    const launch = idx.length === maxB ? ARRIVALS[idx[maxB - 1]] : deadline;
    batches.push({ start: open, launch, idx });
    i = j;
  }
  const waits = batches.flatMap((bt) => bt.idx.map((k) => bt.launch - ARRIVALS[k]));
  const avgWait = waits.reduce((a, v) => a + v, 0) / waits.length;
  const W = 640, L = 20, R = 620, axis = 320;
  const X = (t: number) => f1(L + (t / axis) * (R - L));
  return (
    <div>
      <Svg w={W} h={170} label="Requests arriving over time are grouped into batches that launch when the waiting window closes or the batch is full">
        <Label x={L} y={18} anchor="start" size={12} tone="ink" bold>Arrivals (dots) and batch launches (bars)</Label>
        <line x1={L} x2={R} y1={60} y2={60} stroke={palette.line} />
        {ARRIVALS.map((a, k) => <circle key={k} cx={X(a)} cy={60} r={4.5} fill={palette.blue} />)}
        {batches.map((bt, k) => (
          <g key={k}>
            <motion.rect initial={false} animate={{ x: X(bt.start), width: Math.max(3, X(bt.launch) - X(bt.start)) }} y={76 + (k % 2) * 26} height={18} rx={5}
              fill={palette.ochre} fillOpacity={0.25} stroke={palette.ochre} />
            <motion.line initial={false} animate={{ x1: X(bt.launch), x2: X(bt.launch) }} y1={48} y2={96 + (k % 2) * 26} stroke={palette.clay} strokeWidth={2} />
            <motion.text initial={false} animate={{ x: X(bt.launch) + 3 }} y={89 + (k % 2) * 26} fontSize={11} fontWeight={600} fill={palette.clay}>{bt.idx.length}</motion.text>
          </g>
        ))}
        {[0, 100, 200, 300].map((v) => <Label key={v} x={X(v)} y={160} size={11}>{v} ms</Label>)}
      </Svg>
      <div className="mt-3"><Slider label="Max wait window" value={win} min={0} max={60} onChange={setWin} format={(v) => `${v} ms`} /></div>
      <Stats items={[
        ["Batches launched", String(batches.length)],
        ["Average batch size", (waits.length / batches.length).toFixed(1)],
        ["Average added wait", `${avgWait.toFixed(1)} ms`],
        ["Worst added wait", `${Math.max(...waits).toFixed(0)} ms`],
      ]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <em>Fitting a model in 8 GB</em> planned one model for one person. A real service is not like that. Thousands of people type into the
        same chatbot at once, and the company pays for every GPU-second. This lesson, <em>Sharing one GPU</em>, is about the trick that makes serving
        affordable at all: doing many people&apos;s work in the same pass through the model. This first chapter explains <strong>why</strong> that works,
        using only facts you already have, and where it stops working.
      </p>
      <p>
        By the end you will be able to predict, with a pencil, how much faster a GPU serves 64 users than one, why long conversations shrink that gain,
        and why the simplest way of forming batches is a bad fit for chatbots.
      </p>

      <h2>A quick reminder: one user leaves the GPU idle</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em>: to write one token, the model must multiply that token&apos;s activations by every weight matrix in every
        layer. For Llama 3 8B in BF16 that means streaming about 16 GB of weights from HBM into the chip. An H100 SXM moves about 3.35 TB/s, so the reading alone
        takes about <strong>4.8 ms</strong>. The arithmetic is about 2 FLOPs per parameter, 16 GFLOP, which the tensor cores could finish in about 16 µs.
      </p>
      <p>
        Put those two numbers on a timeline, the way <em>Profiling with Nsight</em> showed you real kernels, and the picture is lopsided.
      </p>
      <Figure title="More users fill the idle math" caption="Press Play to stream one decode step layer by layer. With 1 user the math lane is almost empty (each clay tick is drawn at least 1 px wide). Now pick 8 and 64 users: the memory lane barely grows, the math lane fills up.">
        <OneStep />
      </Figure>
      <p>
        With one user, the tensor cores do useful work for well under 1% of the step. Everything else is waiting for bytes. You already know the name for this
        from <em>The roofline model</em>: one-user decode has an arithmetic intensity of about 1 FLOP per byte, while the H100&apos;s ridge is near 295.
      </p>

      <h2>One read, many tokens</h2>
      <p>
        Here is the escape. The weights are the same for every user. If ten people are each waiting for their next token, nothing stops us from reading each weight
        matrix <em>once</em> and multiplying it by all ten activation vectors while it is on the chip. Stack the ten vectors into a matrix with one row per user,
        and the matrix-vector product (GEMV, from <em>Matrix times vector, or matrix times matrix?</em>) becomes a matrix-matrix product (GEMM). This is a <strong>batch</strong>: a group of
        requests processed together in the same forward pass.
      </p>
      <Figure title="One matrix, many rows" caption="Drag the batch size. The weight matrix (blue) does not change and is read once; each extra row of inputs adds a full row of outputs and B times the multiply-adds for the same weight traffic.">
        <MatMul />
      </Figure>
      <p>
        In numbers: with a batch of <Tex>{"B"}</Tex> sequences, one step still reads the 16 GB of weights once but does <Tex>{"B"}</Tex> times the arithmetic and
        produces <Tex>{"B"}</Tex> tokens. Arithmetic intensity rises from about 1 to about <Tex>{"B"}</Tex> FLOP per byte. The weight bytes per generated token fall as <Tex>{"1/B"}</Tex>.
      </p>
      <Analogy title="The museum guide">
        <p>
          A guide walks the full route through a museum and explains each painting. The walk takes the same 40 minutes whether one visitor follows or thirty.
          The route is the model&apos;s weights, walking it is reading them from memory, and each visitor is a sequence that gets one new token per walk. A guide
          who takes visitors one at a time does thirty walks; a guide with a group does one.
        </p>
        <p>
          The analogy also shows the limits. Each visitor carries a notebook of everything said so far (the KV cache), and a big group fills the hallway (memory).
          And if the group gets huge, the guide spends more time answering questions than walking (compute). We will meet both limits below.
        </p>
      </Analogy>

      <h2>A worked example: Ann, Ben and Cat</h2>
      <p>
        Three people, Ann, Ben and Cat, each send a short message at the same moment and each want a 100-token reply. Their contexts are short (a few hundred tokens), so
        each step is about 4.8 ms of weight reading plus a sliver of KV reading.
      </p>
      <ul>
        <li><strong>One at a time:</strong> Ann&apos;s 100 steps take about 0.48 s. Then Ben&apos;s, then Cat&apos;s. Cat stares at a blank screen for almost a second before her first word appears, and the GPU produces about 207 tokens per second.</li>
        <li><strong>Batched:</strong> every step reads the weights once and produces three tokens, one for each person. The step barely gets longer, so all three replies finish in about 0.48 s and the GPU produces about 620 tokens per second.</li>
      </ul>
      <Figure title="Batching finishes everyone sooner" caption="Toggle between serving one at a time and batching. Notice that batching does not make any single reply slower, but it removes Cat's wait entirely and triples the GPU's output.">
        <ThreeUsers />
      </Figure>
      <Callout>
        Batching works because decode is memory-bound. While the weight read dominates the step, extra sequences ride along almost for free: throughput grows nearly
        in proportion to the batch, and each user&apos;s speed hardly drops.
      </Callout>

      <h2>Scaling up: the throughput curve</h2>
      <p>
        How far can this go? A simple model gives the step time as the longer of two times (the roofline rule, <Tex>{"t \\approx \\max(\\text{bytes}/\\text{BW},\\ \\text{FLOPs}/\\text{peak})"}</Tex>):
      </p>
      <Tex block>{"t_{\\text{step}} \\approx \\max\\!\\left(\\frac{W + B\\cdot C\\cdot k}{\\text{BW}},\\ \\frac{2PB}{\\text{peak}}\\right)"}</Tex>
      <p>
        Here <Tex>{"W"}</Tex> is the weight bytes (16 GB), <Tex>{"B"}</Tex> the batch size, <Tex>{"C"}</Tex> the context length per sequence,{" "}
        <Tex>{"k"}</Tex> the KV bytes per token (128 KiB for Llama 3 8B, from <em>The KV cache</em>) and <Tex>{"P"}</Tex> the parameter count. The new term is{" "}
        <Tex>{"B \\cdot C \\cdot k"}</Tex>: every sequence must also read its <em>own</em> KV cache every step, and those bytes are not shared, so they do not amortize.
      </p>
      <p>
        Plug in batch 64 with 1,024 tokens of context: weights 16 GB, KV 64 × 1,024 × 128 KiB ≈ 8.6 GB, so the step is about 24.6 GB / 3.35 TB/s ≈ 7.3 ms and
        produces 64 tokens: about 8,700 tokens per second, roughly 42 times the single user, while each user still gets about 136 tokens per second.
      </p>
      <Figure title="Long contexts bend the curve down" caption="Drag the batch size and the context. With short contexts the curve climbs until compute catches up (near batch 300 here). With long contexts the KV reads take over long before that and the curve flattens early. Ideal peak numbers for an H100 SXM; real kernels land lower.">
        <Curve />
      </Figure>
      <p>
        Two different walls bend the curve. With short contexts, you eventually hit the <strong>compute roof</strong>: past a batch of roughly 300 (the ridge point,
        since intensity ≈ <Tex>{"B"}</Tex>), the tensor cores are full and more sequences just make every step longer. With long contexts you hit the
        <strong> KV wall</strong> first: each new sequence brings its own bytes, and the step becomes memory-bound on the KV cache instead of the weights.
      </p>

      <h2>Where the batch lives: memory</h2>
      <p>
        There is a third wall, and in practice it usually comes first. Every sequence in the batch keeps its KV cache in HBM for as long as it is running. On an
        80 GB H100 with 16 GB of weights and some room for the runtime (activations, CUDA graphs, buffers; here about 8 GB), roughly 56 GB is left for KV.
      </p>
      <Figure title="Memory decides how many fit" caption="Drag the number of sequences and their context length. At 4K tokens each sequence needs about 0.5 GB of KV, so about 100 fit. At 32K only about 13 fit, and the batch, and with it the throughput, collapses.">
        <MemoryMap />
      </Figure>
      <p>
        This is why the KV cache gets a whole lesson of its own (<em>Managing the KV cache</em>, the next one), and why the KV-shrinking tricks you already met, such as GQA, MLA and
        KV cache quantization, matter so much for serving: every byte saved per token is more sequences in the batch.
      </p>
      <Quiz
        q="A server runs Llama 3 8B with a batch of 128 at 1,024 tokens of context. The team doubles every user's context to 2,048 tokens. What happens first?"
        choices={[
          "The step becomes compute-bound because there is more arithmetic per token",
          "Each step reads twice as much KV, and fewer sequences fit in memory, so throughput drops",
          "Nothing changes: the weights are the same size",
          "The weights must be re-read once per sequence",
        ]}
        answer={1}
        explain="Context length does not change the per-token weight math, but every sequence reads its whole KV cache each step. Doubling C doubles the B·C·k term (17 GB → 34 GB here) and halves how many sequences fit in the same memory."
      />

      <h2>What it buys: cost per token</h2>
      <p>
        Throughput is what you pay for. A GPU rents by the hour whether it makes 200 tokens per second or 20,000, so the cost of a token is the GPU-hour divided by
        the tokens it produced in that hour.
      </p>
      <Figure title="Bigger batches make tokens cheap" caption="GPU-hours needed to produce one million output tokens with Llama 3 8B on one H100 (ideal model, 1,024-token contexts). Log scale: each step is ×10. Batch 128 is about 60 times cheaper per token than batch 1.">
        <CostBars />
      </Figure>
      <p>
        At a rental price of a few dollars per GPU-hour, that is the difference between paying dollars and paying a few cents per million tokens. Every pricing page
        for an LLM API quietly assumes large batches.
      </p>
      <Picture>
        <p>
          One step is a truck delivering the whole model from HBM to the chip. The truck&apos;s trip costs about the same no matter how many passengers&apos;
          tokens ride in it, so fill it up. Each passenger, though, brings a suitcase (their KV cache) that rides every trip too, and the parking lot (HBM) only has so
          many spaces.
        </p>
      </Picture>

      <h2>How do requests end up in the same batch?</h2>
      <p>
        So far we assumed users were magically ready at the same moment. Real requests arrive whenever people press Enter. The classic answer, used by general
        inference servers for image classifiers and the like, is <Term tip="Collect requests that arrive within a short window (or until the batch is full), then run them together as one batch.">dynamic batching</Term>:
        hold the first request for a few milliseconds, collect whoever else arrives, then launch them together. NVIDIA Triton, for example, configures it like this:
      </p>
      <Code title="config.pbtxt (NVIDIA Triton Inference Server)">{`dynamic_batching {
  preferred_batch_size: [ 4, 8 ]
  max_queue_delay_microseconds: 100
}`}</Code>
      <Figure title="Waiting a little builds a bigger batch" caption="Requests arrive at random times (blue dots, a simulated stream averaging one every 10 ms). Drag the waiting window: a longer window builds bigger batches but makes every request wait longer before it even starts.">
        <DynamicWindow />
      </Figure>
      <p>
        For an image classifier, where every request takes the same few milliseconds, this works well. For an LLM it has a serious flaw. A batch here is a group of
        <em> requests</em>, and an LLM request is not one pass but hundreds of steps. Someone who asks &ldquo;yes or no?&rdquo; would sit in the same batch as someone
        asking for an essay, holding a slot while it finishes; a request that arrives one millisecond after launch waits for the whole essay. Fixing that is the
        subject of the next chapter.
      </p>
      <Callout kind="warn" title="Simplifications">
        The numbers here use vendor peak bandwidth and compute and ignore attention FLOPs, kernel launch overhead and imperfect overlap. Real engines reach perhaps
        70–90% of peak bandwidth in decode, so real step times are longer. The 8 GB runtime reserve is a round illustrative figure. Use the model for the shape of
        the curves, not for exact capacity planning.
      </Callout>
      <Quiz
        q="Batching 64 users instead of 1 makes the GPU about 40 times more productive. Why doesn't it make each user's tokens 40 times slower?"
        choices={[
          "Because the batch runs on 64 different GPUs",
          "Because each step was dominated by reading weights, which is shared, so the step only grows a little",
          "Because each user's tokens are computed with lower precision",
          "Because the KV cache is shared between users",
        ]}
        answer={1}
        explain="Step time is set by bytes moved. The 16 GB of weights are read once for all 64 users; only their KV bytes and the (still small) math grow. So the step goes from about 4.8 ms to about 7.3 ms while producing 64 tokens instead of 1."
      />

      <Recap items={[
        <>A single decode step reads all the weights (16 GB for Llama 3 8B) to make one token; on an H100 that leaves the tensor cores busy for well under 1% of the time.</>,
        <>Batching multiplies one read of each weight matrix by many users&apos; activations (GEMV → GEMM), so arithmetic intensity grows to about <Tex>{"B"}</Tex> and throughput grows almost linearly.</>,
        <>Each sequence also reads its own KV cache every step. These bytes do not amortize, so long contexts flatten the throughput curve early.</>,
        <>Three walls limit the batch: KV memory capacity (usually first), KV bandwidth, and the compute roof near the ridge point.</>,
        <>Bigger batches cut the cost per token by one to two orders of magnitude, but grouping whole requests (dynamic batching) fits LLMs poorly because requests run for very different numbers of steps.</>,
      ]} />
      <p>Next: <em>Continuous batching</em>, which regroups the batch after every single step so nobody waits for someone else&apos;s essay.</p>
    </>
  );
}
