"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Svg, Label, Tex, DataTable, Box, Arrow, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

/* Peak dense FP16/BF16 tensor throughput and HBM bandwidth, from vendor datasheets. */
const CHIPS = [
  { id: "a100", name: "A100 SXM (80 GB)", peak: 312e12, bw: 2.039e12, tone: "teal" as Tone },
  { id: "h100", name: "H100 SXM", peak: 989e12, bw: 3.35e12, tone: "clay" as Tone },
  { id: "h200", name: "H200 SXM", peak: 989e12, bw: 4.8e12, tone: "ochre" as Tone },
  { id: "mi300x", name: "MI300X", peak: 1307e12, bw: 5.3e12, tone: "plum" as Tone },
  { id: "b200", name: "B200 (HGX)", peak: 2250e12, bw: 8e12, tone: "blue" as Tone },
];
type Chip = (typeof CHIPS)[number];

/* ----------------------------------------------------------------------------
 * 1. The factory: a conveyor belt feeding a team of workers.
 * ------------------------------------------------------------------------- */
function Factory() {
  const [belt, setBelt] = useState(4); // boxes per minute
  const [workers, setWorkers] = useState(8); // each does 1 job per minute → 8 jobs/min
  const [perBox, setPerBox] = useState(1); // jobs per box (intensity)
  const supply = belt * perBox; // jobs/min the belt can feed
  const done = Math.min(workers, supply);
  const busy = Math.round(done);
  const beltUtil = Math.min(1, workers / supply);
  const pile = supply > workers;
  const limit = supply < workers ? "the belt (memory)" : supply > workers ? "the workers (compute)" : "both, exactly balanced";
  return (
    <div>
      <Svg w={640} h={230} label="A conveyor belt carries boxes from a warehouse to a factory of workers; either the belt or the workers limit output">
        <rect x={10} y={60} width={90} height={100} rx={10} fill={palette.card} stroke={palette.ochre} strokeWidth={1.5} />
        <Label x={55} y={104} size={12} tone="ink" bold>Warehouse</Label>
        <Label x={55} y={122} size={11}>(memory)</Label>
        {/* belt */}
        <rect x={100} y={128} width={250} height={14} rx={7} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: belt }).map((_, i) => (
          <motion.rect key={`${belt}-${i}`} y={106} width={18} height={18} rx={3} fill={palette.ochre} fillOpacity={0.6} stroke={palette.ochre}
            initial={false} animate={{ x: 110 + (i * 220) / belt }} />
        ))}
        <Label x={225} y={164} size={11}>belt: {belt} boxes / min</Label>
        {/* pile at the door */}
        {pile && Array.from({ length: 3 }).map((_, i) => (
          <rect key={"p" + i} x={352 + (i % 2) * 10} y={108 - Math.floor(i / 2) * 20 - (i % 2) * 0} width={18} height={18} rx={3} fill={palette.ochre} fillOpacity={0.35} stroke={palette.ochre} strokeDasharray="3 2" />
        ))}
        {pile && <Label x={366} y={70} size={11} tone="ochre" bold>piling up</Label>}
        <rect x={384} y={30} width={246} height={170} rx={12} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
        <Label x={507} y={50} size={12} tone="ink" bold>Factory (compute)</Label>
        {Array.from({ length: workers }).map((_, i) => {
          const isBusy = i < busy;
          const cx = 412 + (i % 8) * 27, cy = 80 + Math.floor(i / 8) * 34;
          return (
            <g key={i}>
              <motion.circle cx={cx} cy={cy} r={9} stroke={palette.clay} strokeWidth={1.5}
                initial={false} animate={{ fill: isBusy ? palette.clay : palette.card, fillOpacity: isBusy ? 0.6 : 1 }} />
              <rect x={cx - 7} y={cy + 11} width={14} height={9} rx={3} fill={isBusy ? palette.clay : palette.sunken} fillOpacity={isBusy ? 0.4 : 1} />
            </g>
          );
        })}
        <Label x={507} y={186} size={11}>{busy} of {workers} workers busy · each box holds {perBox} job{perBox > 1 ? "s" : ""}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Belt speed (bandwidth)" value={belt} min={1} max={10} onChange={setBelt} format={(v) => `${v} box/min`} />
        <Slider label="Workers (compute)" value={workers} min={1} max={24} onChange={setWorkers} format={(v) => `${v} jobs/min`} />
        <Slider label="Jobs per box (intensity)" value={perBox} min={1} max={8} onChange={setPerBox} format={(v) => `${v}`} />
      </div>
      <Stats items={[["Jobs the belt can feed", `${supply}/min`], ["Jobs finished", `${done}/min`], ["Belt busy", `${Math.round(beltUtil * 100)}%`], ["Workers busy", `${Math.round((done / workers) * 100)}%`]]} />
      <p className="mt-3 text-center text-sm font-medium text-ink">Output is limited by {limit}.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Time = max(compute time, memory time), for real workloads on a chosen chip.
 * ------------------------------------------------------------------------- */
const JOBS = [
  { id: "add", name: "Add two 100M-number tensors", flops: 1e8, bytes: 6e8 },
  { id: "dec1", name: "8B model: decode, 1 user", flops: 16e9, bytes: 16e9 },
  { id: "dec64", name: "8B model: decode, 64 users", flops: 64 * 16e9, bytes: 16e9 + 64 * 2 * 4096 * 2 * 32 },
  { id: "pre", name: "8B model: prefill 2,048 tokens", flops: 2048 * 16e9, bytes: 16e9 + 2048 * 4096 * 2 * 32 * 2 },
];
const fmtTime = (s: number) => (s >= 1e-3 ? `${(s * 1e3).toFixed(s >= 1e-2 ? 1 : 2)} ms` : `${(s * 1e6).toFixed(s >= 1e-5 ? 1 : 2)} µs`);

function TimeBars() {
  const [job, setJob] = useState("dec1");
  const [chipId, setChipId] = useState("h100");
  const j = JOBS.find((x) => x.id === job)!;
  const c = CHIPS.find((x) => x.id === chipId)!;
  const tc = j.flops / c.peak, tm = j.bytes / c.bw;
  const total = Math.max(tc, tm);
  const W = 600, L = 140, BW = 420;
  const bar = (y: number, label: string, t: number, tone: Tone, note: string) => (
    <g>
      <Label x={L - 10} y={y + 18} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={L} y={y} width={BW} height={28} rx={6} fill={palette.sunken} />
      <motion.rect x={L} y={y} height={28} rx={6} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, (t / total) * BW) }} transition={{ duration: 0.6 }} />
      <Label x={L + 8} y={y + 46} anchor="start" size={11}>{note}: {fmtTime(t)}</Label>
    </g>
  );
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Job" value={job} onChange={setJob} options={JOBS.map((x) => ({ value: x.id, label: x.name.replace("8B model: ", "") }))} />
        <Choice label="Chip" value={chipId} onChange={setChipId} options={CHIPS.map((x) => ({ value: x.id, label: x.name.split(" ")[0] }))} />
      </div>
      <Svg w={W} h={200} label="Two bars: time to do the arithmetic and time to move the bytes; the longer one sets the total">
        {bar(20, "Arithmetic", tc, "clay", `${fmt(j.flops)}FLOP ÷ ${fmt(c.peak)}FLOP/s`)}
        {bar(90, "Memory", tm, "ochre", `${fmt(j.bytes)}B ÷ ${fmt(c.bw)}B/s`)}
        <motion.line y1={10} y2={130} stroke={palette.ink} strokeWidth={2} strokeDasharray="4 3" initial={false} animate={{ x1: L + BW, x2: L + BW }} />
        <Label x={W / 2 + 40} y={176} size={13} tone="ink" bold>
          Best possible time ≈ {fmtTime(total)} · limited by {tm > tc ? "memory" : "arithmetic"} ({(Math.max(tc, tm) / Math.min(tc, tm)).toFixed(0)}× longer)
        </Label>
      </Svg>
      <p className="mt-1 text-center text-xs text-muted">{j.name}. FP16 weights; FLOPs ≈ 2 × 8B per token. Peak dense FP16/BF16 figures from vendor datasheets.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Shared log-log axes.
 * ------------------------------------------------------------------------- */
function useAxes(W: number, H: number, xr: [number, number], yr: [number, number]) {
  const L = 62, R = 18, T = 20, B = 50;
  const X = (v: number) => +(L + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - B)).toFixed(1);
  const axes = (xt: number[], yt: number[], xlabel: string, ylabel: string): ReactNode => (
    <g>
      {xt.map((v) => <g key={"x" + v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{v < 1 ? v : fmt(v)}</Label></g>)}
      {yt.map((v) => <g key={"y" + v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
      <Label x={(L + W - R) / 2} y={H - 10} size={12} bold>{xlabel}</Label>
      <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>{ylabel}</text>
    </g>
  );
  return { X, Y, axes, L, R, T, B };
}

/* ----------------------------------------------------------------------------
 * 3. The interactive roofline, with real kernels plotted.
 * ------------------------------------------------------------------------- */
const KERNELS = [
  { name: "elementwise add", ai: 1 / 6, dy: 18 },
  { name: "decode, 1 user", ai: 1, dy: -16 },
  { name: "decode, 64 users", ai: 62, dy: 18 },
  { name: "prefill 2k tokens", ai: 1000, dy: 20 },
];
function Roofline() {
  const [batch, setBatch] = useState(1);
  const [peakT, setPeakT] = useState(989);
  const [bwT, setBwT] = useState(3.35);
  const peak = peakT * 1e12, bw = bwT * 1e12;
  const ridge = peak / bw;
  const ai = batch;
  const perf = Math.min(peak, bw * ai);
  const W = 640, H = 340;
  const { X, Y, axes } = useAxes(W, H, [Math.log10(0.1), Math.log10(4096)], [10, 15.5]);
  const s0 = 0.1;
  const roof = `M ${X(s0)} ${Y(bw * s0)} L ${X(ridge)} ${Y(peak)} L ${X(4096)} ${Y(peak)}`;
  return (
    <div>
      <Svg w={W} h={H} label="Roofline plot: attainable FLOP/s rises with arithmetic intensity until it hits the compute ceiling">
        {axes([0.1, 1, 10, 100, 1000], [1e11, 1e12, 1e13, 1e14, 1e15], "Arithmetic intensity (FLOP per byte moved)", "attainable FLOP/s")}
        <path d={`${roof} L ${X(4096)} ${Y(1e10)} L ${X(s0)} ${Y(1e10)} Z`} fill={palette.sunken} fillOpacity={0.6} />
        <motion.path d={roof} fill="none" stroke={palette.ink} strokeWidth={2.5} animate={{ d: roof }} />
        <Label x={X(ridge)} y={Y(peak) - 10} size={11} tone="plum" bold anchor="end">ridge ≈ {ridge.toFixed(0)} FLOP/B</Label>
        <Label x={X(4)} y={Y(bw * 4) + 30} size={11} tone="ochre" bold anchor="start">memory roof: slope = bandwidth</Label>
        <Label x={X(4000)} y={Y(peak) - 10} size={11} tone="clay" bold anchor="end">compute roof</Label>
        {KERNELS.map((k) => {
          const p = Math.min(peak, bw * k.ai);
          return (
            <g key={k.name}>
              <circle cx={X(k.ai)} cy={Y(p)} r={4.5} fill={palette.blue} />
              <Label x={X(k.ai)} y={Y(p) + k.dy} size={11} tone="blue">{k.name}</Label>
            </g>
          );
        })}
        <motion.line animate={{ x1: X(ai), x2: X(ai) }} y1={20} y2={H - 50} stroke={palette.clay} strokeDasharray="4 4" />
        <motion.circle animate={{ cx: X(ai), cy: Y(perf) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-4 space-y-2">
        <Slider label="Batch size (decode)" value={Math.log2(batch)} min={0} max={11} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
        <Slider label="Peak compute" value={peakT} min={100} max={2500} step={10} onChange={setPeakT} format={(v) => `${v} TFLOP/s`} />
        <Slider label="Memory bandwidth" value={bwT} min={0.5} max={8} step={0.05} onChange={setBwT} format={(v) => `${v.toFixed(2)} TB/s`} />
      </div>
      <Stats items={[["Intensity", `${ai} FLOP/B`], ["Attainable", fmt(perf, "FLOP/s")], ["Share of peak", `${((perf / peak) * 100).toFixed(1)}%`]]} />
      <p className="mt-3 text-center text-sm font-medium" style={{ color: ai < ridge ? palette.clay : palette.sage }}>
        The red dot (one decode-step weight matmul at this batch size) is {ai < ridge ? "memory-bound" : "compute-bound"}.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Five chips' rooflines on one chart.
 * ------------------------------------------------------------------------- */
function ChipRoofs() {
  const [on, setOn] = useState<string>("all");
  const W = 640, H = 320;
  const { X, Y, axes } = useAxes(W, H, [0, Math.log10(4096)], [12, 15.6]);
  const shown = (c: Chip) => on === "all" || on === c.id;
  return (
    <div>
      <Choice value={on} onChange={setOn} options={[{ value: "all", label: "All" }, ...CHIPS.map((c) => ({ value: c.id, label: c.name.split(" ")[0] }))]} />
      <Svg w={W} h={H} label="Rooflines of five accelerators on log-log axes">
        {axes([1, 10, 100, 1000], [1e12, 1e13, 1e14, 1e15], "Arithmetic intensity (FLOP/byte)", "FLOP/s (dense FP16)")}
        {CHIPS.map((c) => {
          const r = c.peak / c.bw;
          const d = `M ${X(1)} ${Y(c.bw)} L ${X(r)} ${Y(c.peak)} L ${X(4096)} ${Y(c.peak)}`;
          return (
            <motion.g key={c.id} initial={false} animate={{ opacity: shown(c) ? 1 : 0.12 }}>
              <path d={d} fill="none" stroke={palette[c.tone]} strokeWidth={2.4} />
              <circle cx={X(r)} cy={Y(c.peak)} r={4.5} fill={palette[c.tone]} />
              {shown(c) && on !== "all" && <Label x={X(r)} y={Y(c.peak) - 10} size={11} tone={c.tone} bold>ridge ≈ {r.toFixed(0)}</Label>}
            </motion.g>
          );
        })}
        {CHIPS.map((c, i) => (
          <g key={"lg" + c.id}>
            <rect x={W - 160} y={170 + i * 18} width={12} height={12} rx={3} fill={palette[c.tone]} />
            <Label x={W - 142} y={180 + i * 18} anchor="start" size={11}>{c.name}</Label>
          </g>
        ))}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Several ceilings on one chip.
 * ------------------------------------------------------------------------- */
function Ceilings() {
  const [fmtSel, setFmtSel] = useState<"fp32" | "bf16" | "fp8">("bf16");
  const W = 640, H = 300, bw = 3.35e12;
  const { X, Y, axes } = useAxes(W, H, [0, Math.log10(4096)], [12, 15.6]);
  const roofs = [
    { id: "fp32", name: "FP32 on regular cores", peak: 67e12, tone: "teal" as Tone, bytes: 4 },
    { id: "bf16", name: "BF16 on Tensor Cores", peak: 989e12, tone: "clay" as Tone, bytes: 2 },
    { id: "fp8", name: "FP8 on Tensor Cores", peak: 1979e12, tone: "plum" as Tone, bytes: 1 },
  ] as const;
  const sel = roofs.find((r) => r.id === fmtSel)!;
  const aiGemv = 2 / sel.bytes; // decode GEMV: 2 FLOP per weight, `bytes` per weight
  return (
    <div>
      <Choice label="Number format" value={fmtSel} onChange={setFmtSel} options={roofs.map((r) => ({ value: r.id, label: r.id.toUpperCase() }))} />
      <Svg w={W} h={H} label="H100 roofline with three compute ceilings for FP32, BF16 and FP8, and a decode point that moves with the format">
        {axes([1, 10, 100, 1000], [1e12, 1e13, 1e14, 1e15], "Arithmetic intensity (FLOP/byte)", "FLOP/s")}
        <path d={`M ${X(1)} ${Y(bw)} L ${X(4096)} ${Y(bw * 4096)}`} fill="none" stroke={palette.ochre} strokeWidth={1.5} strokeDasharray="5 4" />
        {roofs.map((r) => (
          <g key={r.id}>
            <motion.line x1={X(r.peak / bw)} x2={X(4096)} y1={Y(r.peak)} y2={Y(r.peak)} stroke={palette[r.tone]} initial={false} animate={{ strokeWidth: r.id === fmtSel ? 3 : 1.5, opacity: r.id === fmtSel ? 1 : 0.45 }} />
            <Label x={X(4000)} y={Y(r.peak) - 6} anchor="end" size={11} tone={r.tone} bold>{r.name}: {fmt(r.peak, "FLOP/s")}</Label>
          </g>
        ))}
        <path d={`M ${X(1)} ${Y(bw)} L ${X(sel.peak / bw)} ${Y(sel.peak)}`} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <motion.circle initial={false} animate={{ cx: X(aiGemv), cy: Y(bw * aiGemv) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
        <motion.text initial={false} animate={{ x: X(aiGemv) + 12, y: Y(bw * aiGemv) + 4 }} fontSize={11} fontWeight={600} fill={palette.clay}>decode GEMV in {sel.id.toUpperCase()}</motion.text>
      </Svg>
      <Stats items={[["Bytes per weight", sel.bytes], ["Decode intensity", `${aiGemv} FLOP/B`], ["Attainable", fmt(Math.min(sel.peak, bw * aiGemv), "FLOP/s")]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. What to do once you know where you are.
 * ------------------------------------------------------------------------- */
function Diagnose() {
  return (
    <Svg w={640} h={300} label="Decision diagram: compute intensity, compare with the ridge, then choose memory or compute optimizations">
      <Box x={220} y={10} w={200} h={46} label="Count FLOPs and bytes" sub="intensity I = FLOPs / bytes" tone="blue" fill />
      <Arrow x1={320} y1={58} x2={320} y2={84} />
      <Box x={220} y={86} w={200} h={46} label="Compare with ridge P / B" sub="of your chip" tone="plum" fill />
      <Arrow x1={260} y1={134} x2={140} y2={168} />
      <Arrow x1={380} y1={134} x2={500} y2={168} />
      <Label x={170} y={146} size={11} tone="ochre" bold>I below ridge</Label>
      <Label x={472} y={146} size={11} tone="clay" bold>I above ridge</Label>
      <Box x={20} y={170} w={250} h={120} tone="ochre" />
      <Label x={145} y={192} size={13} tone="ink" bold>Memory-bound: move fewer bytes</Label>
      {["batch more requests (reuse weights)", "quantize: fewer bytes per number", "fuse operations: skip round trips", "buy bandwidth (HBM3e, more chips)"].map((t, i) => (
        <Label key={t} x={36} y={216 + i * 19} anchor="start" size={11}>• {t}</Label>
      ))}
      <Box x={370} y={170} w={250} h={120} tone="clay" />
      <Label x={495} y={192} size={13} tone="ink" bold>Compute-bound: do less math</Label>
      {["use faster units (Tensor Cores, FP8)", "skip work (sparsity, pruning)", "smaller models, fewer tokens", "check: is the kernel near the roof?"].map((t, i) => (
        <Label key={t} x={386} y={216 + i * 19} anchor="start" size={11}>• {t}</Label>
      ))}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You can now count the work (FLOPs) and the traffic (bytes) of any operation, and you have seen that reuse decides their ratio. This chapter turns those
        numbers into a <strong>prediction</strong>: the fastest any chip could possibly run your operation, before you write or run a line of code. The tool is a single
        picture called the <strong>roofline model</strong>, and people who make programs fast draw it all the time.
      </p>

      <h2>Two ways to be slow</h2>
      <p>
        Every processor has the same two parts: units that do arithmetic, and a path that brings them numbers from memory.
        So a chip can only be slow for one of two reasons. Either it cannot do the arithmetic fast enough, or it cannot deliver the numbers fast enough.
      </p>
      <Analogy title="The factory and the conveyor belt">
        <p>
          Picture a factory fed by a conveyor belt from a warehouse. Each box on the belt contains materials for some number of jobs. If the workers are fast but
          the belt is slow, workers stand around waiting. If the belt is fast but the workers are few, boxes pile up at the door. Output is set by whichever is
          slower, and how many jobs each box holds decides which one that is.
        </p>
      </Analogy>
      <Figure title="A road and a factory" caption="Play with the factory. Try 1 job per box (like decode) and then 8 jobs per box (like prefill), and watch which side sits idle.">
        <Factory />
      </Figure>
      <p>Map it onto a chip:</p>
      <DataTable
        head={["Factory", "Chip", "Unit"]}
        rows={[
          ["Workers' speed", <><strong>Peak compute</strong> <Tex>{"P"}</Tex></>, "FLOP/s"],
          ["Belt speed", <><strong>Memory bandwidth</strong> <Tex>{"B"}</Tex></>, "bytes/s"],
          ["Jobs per box", <><strong>Arithmetic intensity</strong> <Tex>{"I"}</Tex> of the operation</>, "FLOP/byte"],
        ]}
      />

      <h2>Time is the longer of two times</h2>
      <p>
        For one operation, the arithmetic takes at least <Tex>{"\\text{FLOPs}/P"}</Tex> seconds and the data movement takes at least <Tex>{"\\text{bytes}/B"}</Tex>
        seconds. A well-written kernel overlaps them (fetching the next numbers while computing on the current ones), so the total is set by the longer one:
      </p>
      <Tex block>{"t \\;\\geq\\; \\max\\!\\left(\\frac{\\text{FLOPs}}{P},\\; \\frac{\\text{bytes}}{B}\\right)"}</Tex>
      <Figure title="The longer bar is the limit" caption="Pick a job and a chip. The longer bar is the bottleneck; shrinking the shorter bar would gain nothing.">
        <TimeBars />
      </Figure>
      <p>
        Look at decode for one user on an H100: the arithmetic would take about 16 microseconds, but reading 16 GB of weights takes about 4.8 milliseconds,
        roughly 300 times longer. The chip&apos;s enormous compute is almost entirely idle. Now flip to prefill: the same weights are read once, but there is
        2,048 times more arithmetic to do, and the bottleneck switches sides.
      </p>

      <h2>From times to a roof</h2>
      <p>
        Divide the work by the time to get the speed, in FLOP/s. With <Tex>{"\\text{bytes} = \\text{FLOPs} / I"}</Tex>, the inequality above becomes:
      </p>
      <Tex block>{"\\text{attainable FLOP/s} \\;=\\; \\min\\bigl(\\,P,\\; B \\times I\\,\\bigr)"}</Tex>
      <ul>
        <li>If <Tex>{"I"}</Tex> is small, <Tex>{"B \\times I"}</Tex> is the smaller term: speed rises in a straight line with intensity. This is the slanted <strong>memory roof</strong>.</li>
        <li>If <Tex>{"I"}</Tex> is large, <Tex>{"P"}</Tex> is smaller: speed is capped flat at peak. This is the <strong>compute roof</strong>.</li>
        <li>They meet at the <strong>ridge point</strong>, <Tex>{"I^* = P / B"}</Tex>: the intensity at which the chip is exactly balanced.</li>
        </ul>
        <p>
          Try it by hand on a toy chip with <Tex>{"P = 100"}</Tex> FLOP/s and <Tex>{"B = 10"}</Tex> bytes/s. Its ridge is at 100 ÷ 10 = 10 FLOP/byte. An operation with intensity 2
          can reach 10 × 2 = 20 FLOP/s, a fifth of the peak. One with intensity 50 would need only 100 ÷ 50 = 2 bytes/s, so the belt is no problem, and it runs at
          the peak of 100.
        </p>
      <p>
        Plot that on logarithmic axes (each grid line 10× the last) and you get the shape of a roof. Every operation lives somewhere under it.
      </p>
      <Figure title="The slope is memory, the roof is math" caption="The roofline. Blue dots are real operations; the red dot is a decode-step weight matmul whose batch size you control. Defaults are an H100 SXM.">
        <Roofline />
      </Figure>
      <Picture>
        <p>
          Picture a house in side view. The left side of the roof slopes up (memory-bound: faster memory or fewer bytes raises you), the right side is flat
          (compute-bound: only faster arithmetic helps). Your operation is a ball that can never rise above the roof. Find where it sits horizontally (its intensity) and
          you know which half of the roof is pressing down on it.
        </p>
      </Picture>
      <Callout>
        Left of the ridge, adding compute does nothing; only moving fewer bytes, or faster memory, helps. Right of it, bandwidth is irrelevant and only more
        FLOP/s (or fewer FLOPs) helps. Knowing which side you are on tells you which optimisations are worth trying, and which are a waste of time.
      </Callout>

      <h2>Real chips, real ridges</h2>
      <p>
        Every chip has its own roof. Compute has grown much faster than memory bandwidth over the years, so ridge points have drifted right: each generation needs
        more reuse to stay busy.
      </p>
      <Figure title="Every chip has its own roof" caption="Rooflines of five datacenter accelerators (dense FP16/BF16 peak, HBM bandwidth). Click one to see its ridge.">
        <ChipRoofs />
      </Figure>
      <DataTable
        head={["Chip", "Peak FP16/BF16 (dense)", "Memory bandwidth", "Ridge point"]}
        rows={CHIPS.map((c) => [c.name, `${(c.peak / 1e12).toFixed(0)} TFLOP/s`, `${(c.bw / 1e12).toFixed(2)} TB/s`, `≈ ${(c.peak / c.bw).toFixed(0)} FLOP/B`])}
      />
      <p className="text-sm">
        Figures are vendor peak numbers without sparsity (NVIDIA and AMD also quote 2× higher &ldquo;with sparsity&rdquo; figures, which need a special 2:4 pattern of
        zeros). Real kernels typically reach 60–80% of the compute peak and 80–90% of the bandwidth peak.
      </p>
      <p>
        An H200 has the same compute as an H100 but 43% more bandwidth, so its ridge is lower and memory-bound work (like decode) runs up to 43% faster on it.
        Nothing about the arithmetic changed. That is the roofline paying for itself as a buying guide.
      </p>

      <h2>One chip, several roofs</h2>
      <p>
        A chip does not have a single compute peak. It depends on which units do the work and in what number format. An H100 has ordinary cores for FP32 and
        <Term tip="Matrix-multiply units inside NVIDIA GPUs that compute small matrix products in one step. They are much faster than the regular cores but only for matmul-shaped work in reduced precision.">Tensor Cores</Term> for
        low-precision matrix math, each with its own ceiling. Lower precision also shrinks the bytes, which moves the operation to the right.
      </p>
      <Figure title="A smaller format raises the roof" caption="H100 SXM with three compute ceilings. Switching the weights to a smaller format raises the roof and also raises the decode point's intensity (fewer bytes per weight).">
        <Ceilings />
      </Figure>
      <p>
        Notice what happens to decode. In FP8 every weight is 1 byte, so the same 2 FLOPs per weight now cost 1 byte instead of 2: intensity doubles and so does the
        attainable speed, even though decode is nowhere near any compute roof. This is why quantization speeds up memory-bound inference: it is a bandwidth trick, not an arithmetic one.
      </p>

      <h2>Using the roofline to decide what to do</h2>
      <Figure title="Where you are tells you what to fix" caption="The roofline turns 'make it faster' into a short list of things that can actually work.">
        <Diagnose />
      </Figure>
      <p>
        One more use: compare a measured speed with the roof. If you measure above the roof, your measurement is wrong. If you are far below it, the kernel
        itself is wasting time (poor tiling, time lost starting each kernel, a bad order of reading memory), and that gap is your opportunity.
      </p>
      <Callout kind="warn" title="Simplifications">
        The basic roofline ignores latency, caches, the time to start each kernel and imperfect overlap, so real kernels land below the roof. Extended versions add a roof
        per cache level and per unit type. It is an upper bound that tells you where to look, not a forecast.
      </Callout>

      <Quiz
        q="A chip has 1,000 TFLOP/s peak and 4 TB/s bandwidth. An operation has intensity 50 FLOP/byte. What is its best possible speed?"
        choices={["1,000 TFLOP/s", "200 TFLOP/s", "50 TFLOP/s", "4 TFLOP/s"]}
        answer={1}
        explain="min(1000, 4 × 50) = 200 TFLOP/s. The ridge is 250 FLOP/B, so at 50 the operation is memory-bound and can use at most 20% of peak."
      />
      <Quiz
        q="Your decode kernel is memory-bound. Which upgrade helps most?"
        choices={["A chip with 2× the FLOP/s and the same bandwidth", "A chip with the same FLOP/s and 1.5× the bandwidth", "Faster CPU", "More Tensor Cores"]}
        answer={1}
        explain="On the slanted part of the roof, speed = bandwidth × intensity. More bandwidth lifts you; more compute raises a ceiling you are not touching."
      />

      <Recap items={[
        <>A chip is limited by peak compute <Tex>{"P"}</Tex> (FLOP/s) or memory bandwidth <Tex>{"B"}</Tex> (bytes/s). Time ≈ max(FLOPs/<Tex>{"P"}</Tex>, bytes/<Tex>{"B"}</Tex>).</>,
        <>Attainable speed = <Tex>{"\\min(P,\\, B \\times I)"}</Tex>. On log axes this is a roof: a slanted memory part and a flat compute part.</>,
        <>The ridge point <Tex>{"P/B"}</Tex> is the intensity needed to keep the chip busy: about 150–300 FLOP/byte for current datacenter GPUs in FP16.</>,
        <>Decode (intensity ≈ 1 per user) sits far left: memory-bound, using under 1% of compute. Batching and quantization move it right.</>,
        <>Below the ridge, cut bytes; above it, cut FLOPs or use faster units; far below the roof, fix the kernel.</>,
      ]} />
      <p>
          That is the end of Part A. You know what a model is, how its numbers are stored, how a chip fetches and multiplies them, and how to say, with a pencil and
          before running anything, whether arithmetic or memory will hold it back. One box is still closed. We have kept saying &ldquo;a language model reads all its
          weights for each token&rdquo; without looking at what those weights do. Part B opens that box.
        </p>
        <p>Next: <em>Tokens and embeddings</em>, because before a model can work on your sentence, the words have to become lists of numbers.</p>
    </>
  );
}
