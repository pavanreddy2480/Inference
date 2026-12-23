"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Code, DataTable, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term,
} from "@/components/kit";

/* H100 SXM peaks used throughout (vendor datasheet, dense). */
const BW = 3.35e12, TC = 989e12, FP32 = 67e12;

/* A tiny seeded generator so "random" traces are identical on server and client. */
function lcg(seed: number) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
}

/* ----------------------------------------------------------------------------
 * 1. Anatomy of an Nsight Systems timeline (mock, illustrative).
 * ------------------------------------------------------------------------- */
type Seg = { s: number; e: number; t?: string };
function buildTrace() {
  const r = lcg(7);
  const api: Seg[] = [], gpu: Seg[] = [], cpu: Seg[] = [], nvtx: Seg[] = [], copy: Seg[] = [];
  let t = 4;
  for (let step = 0; step < 3; step++) {
    const st = t;
    cpu.push({ s: t, e: t + 2 });
    t += 2;
    let gEnd = gpu.length ? gpu[gpu.length - 1].e : 0;
    for (let k = 0; k < 14; k++) {
      api.push({ s: t, e: t + 0.9 });
      const d = k % 5 === 2 ? 7 + r() * 3 : 1 + r() * 1.5;
      const gs = Math.max(t + 1.4, gEnd + 0.3);
      gpu.push({ s: gs, e: gs + d });
      gEnd = gs + d;
      t += 2.2;
    }
    // sync: wait for the GPU, copy the token back
    api.push({ s: t, e: gEnd + 1.2, t: "sync" });
    copy.push({ s: gEnd + 0.2, e: gEnd + 1.0 });
    t = gEnd + 1.2;
    cpu.push({ s: t, e: t + 4 });
    t += 4.5;
    nvtx.push({ s: st, e: t - 0.3, t: `decode step ${step + 1}` });
  }
  return { api, gpu, cpu, nvtx, copy, end: t };
}
const TRACE = buildTrace();

function NsysAnatomy() {
  const [focus, setFocus] = useState<"nvtx" | "cpu" | "api" | "gpu" | "copy">("gpu");
  const rows: { id: typeof focus; name: string; segs: Seg[]; tone: Tone }[] = [
    { id: "nvtx", name: "NVTX", segs: TRACE.nvtx, tone: "plum" },
    { id: "cpu", name: "CPU thread", segs: TRACE.cpu, tone: "blue" },
    { id: "api", name: "CUDA API", segs: TRACE.api, tone: "teal" },
    { id: "gpu", name: "Kernels", segs: TRACE.gpu, tone: "clay" },
    { id: "copy", name: "Memcpy", segs: TRACE.copy, tone: "ochre" },
  ];
  const text: Record<typeof focus, ReactNode> = {
    nvtx: <>Labels <strong>you</strong> add to your code (<code>nvtx.range_push(&quot;decode step&quot;)</code>). They cost almost nothing and turn an anonymous wall of bars into named phases you can find.</>,
    cpu: <>What the CPU thread is doing outside CUDA calls: Python, the framework, your sampling logic, the tokenizer. Long blocks here with an idle GPU below them are pure lost time.</>,
    api: <>Every CUDA call the CPU makes. Short ticks are kernel launches (each about a microsecond or more). The wide bar at the end of each step is a synchronize: the CPU waiting for the GPU.</>,
    gpu: <>What actually ran on the GPU, one bar per kernel. Width is run time. Spaces between bars are moments when the GPU had nothing to do.</>,
    copy: <>Memory copies between CPU and GPU. Here a tiny one at the end of each step brings the sampled token back to the CPU.</>,
  };
  const L = 92, W = 650, span = W - L - 10;
  const X = (t: number) => +(L + (t / TRACE.end) * span).toFixed(1);
  return (
    <div>
      <Choice label="Explain the row" value={focus} onChange={setFocus} options={rows.map((r) => ({ value: r.id, label: r.name }))} />
      <Svg w={W} h={222} label="A mock Nsight Systems timeline with rows for NVTX ranges, the CPU thread, CUDA API calls, GPU kernels and memory copies">
        {rows.map((row, i) => {
          const y = 18 + i * 36, on = row.id === focus;
          return (
            <motion.g key={row.id} initial={false} animate={{ opacity: on ? 1 : 0.35 }}>
              <Label x={L - 8} y={y + 16} anchor="end" size={11} tone={on ? "ink" : "muted"} bold={on}>{row.name}</Label>
              <rect x={L} y={y} width={span} height={24} rx={3} fill={palette.sunken} />
              {row.segs.map((sg, k) => (
                <g key={k}>
                  <rect x={X(sg.s)} y={y + 2} width={Math.max(1.2, X(sg.e) - X(sg.s) - 0.4)} height={20} rx={2} fill={palette[row.tone]} fillOpacity={sg.t === "sync" ? 0.3 : 0.65} stroke={palette[row.tone]} strokeWidth={0.6} />
                  {row.id === "nvtx" && sg.t && <text x={(X(sg.s) + X(sg.e)) / 2} y={y + 16} textAnchor="middle" fontSize={11} fill={palette.ink}>{sg.t}</text>}
                  {sg.t === "sync" && X(sg.e) - X(sg.s) > 30 && <text x={(X(sg.s) + X(sg.e)) / 2} y={y + 16} textAnchor="middle" fontSize={11} fill={palette.ink}>sync</text>}
                </g>
              ))}
            </motion.g>
          );
        })}
        <line x1={L} x2={W - 10} y1={206} y2={206} stroke={palette.line} />
        <Label x={L} y={220} anchor="start" size={11}>time →</Label>
        <Label x={W - 10} y={220} anchor="end" size={11}>about 0.2 ms shown (illustrative)</Label>
      </Svg>
      <p className="mt-3 text-sm leading-relaxed text-soft">{text[focus]}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Three traces, three diagnoses.
 * ------------------------------------------------------------------------- */
const CASES = {
  a: {
    name: "Trace A", api: (i: number) => i * 4, gpu: (i: number) => ({ s: i * 4 + 2.5, d: 1.5 }), n: 30, sync: false,
    verdict: "Launch-bound", tone: "blue" as Tone,
    why: <>The GPU row is mostly empty: short kernels separated by gaps, while the CUDA API row is a solid stream of launches. The CPU cannot issue work fast enough. Fix it outside the kernels: CUDA graphs, fusion, bigger batches (<em>Launch overhead and CUDA graphs</em>).</>,
  },
  b: {
    name: "Trace B", api: (i: number) => i * 1.3, gpu: (i: number) => ({ s: i < 8 ? 2 + i * 15 : 999, d: 14.6 }), n: 8, sync: false,
    verdict: "Kernel-bound", tone: "clay" as Tone,
    why: <>Kernels sit back to back with no gaps; the CPU finished launching long ago. The time is inside the kernels, so the timeline has told you all it can. Pick the biggest kernel and open it in Nsight Compute.</>,
  },
  c: {
    name: "Trace C", api: (i: number) => (i < 10 ? i * 2.5 : 999), gpu: (i: number) => ({ s: i < 10 ? i * 2.6 + 2 : 999, d: 2.2 }), n: 10, sync: true,
    verdict: "Synchronization-bound", tone: "ochre" as Tone,
    why: <>After a burst of kernels, the CPU waits on a synchronize, copies a result back, and then does a long stretch of CPU work while the GPU idles. Something (an <code>.item()</code>, a stop-condition check, CPU-side sampling) forces a round trip every step. Fix: keep the decision on the GPU, or overlap the CPU work with the next step.</>,
  },
};
function Diagnose() {
  const [k, setK] = useState<keyof typeof CASES>("a");
  const [show, setShow] = useState(false);
  const c = CASES[k];
  const end = 120, L = 92, W = 650, span = W - L - 10;
  const X = (t: number) => +(L + (Math.min(t, end) / end) * span).toFixed(1);
  const idx = Array.from({ length: c.n }, (_, i) => i);
  const gpuSegs = idx.map((i) => c.gpu(i)).filter((g) => g.s < end);
  const lastG = gpuSegs.length ? gpuSegs[gpuSegs.length - 1].s + gpuSegs[gpuSegs.length - 1].d : 0;
  return (
    <div>
      <Choice label="Trace" value={k} onChange={(v) => { setK(v); setShow(false); }} options={Object.entries(CASES).map(([id, cs]) => ({ value: id as keyof typeof CASES, label: cs.name }))} />
      <Svg w={W} h={150} label="A simplified timeline with CPU, CUDA API and GPU kernel rows; each trace shows a different bottleneck">
        {["CPU thread", "CUDA API", "Kernels"].map((n, i) => (
          <g key={n}>
            <Label x={L - 8} y={34 + i * 38} anchor="end" size={11} tone="ink">{n}</Label>
            <rect x={L} y={18 + i * 38} width={span} height={24} rx={3} fill={palette.sunken} />
          </g>
        ))}
        {c.sync && <rect x={X(lastG + 6)} y={20} width={X(end) - X(lastG + 6)} height={20} rx={2} fill={palette.blue} fillOpacity={0.6} />}
        {c.sync && <text x={(X(lastG + 6) + X(end)) / 2} y={34} textAnchor="middle" fontSize={11} fill={palette.ink}>CPU-side work</text>}
        {idx.map((i) => c.api(i) < end && <rect key={"a" + i} x={X(c.api(i))} y={58} width={Math.max(1.5, X(c.api(i) + 1) - X(c.api(i)))} height={20} rx={1} fill={palette.teal} fillOpacity={0.7} />)}
        {c.sync && <rect x={X(26)} y={58} width={X(lastG + 1) - X(26)} height={20} rx={2} fill={palette.teal} fillOpacity={0.25} stroke={palette.teal} />}
        {c.sync && <text x={(X(26) + X(lastG + 1)) / 2} y={72} textAnchor="middle" fontSize={11} fill={palette.ink}>sync</text>}
        {c.sync && <rect x={X(lastG + 1)} y={100} width={6} height={20} rx={1} fill={palette.ochre} />}
        {gpuSegs.map((g, i) => <rect key={"g" + i} x={X(g.s)} y={98} width={Math.max(1.5, X(g.s + g.d) - X(g.s) - 0.5)} height={20} rx={2} fill={palette.clay} fillOpacity={0.65} stroke={palette.clay} strokeWidth={0.6} />)}
        <Label x={W - 10} y={142} anchor="end" size={11}>same time span in all three traces (illustrative)</Label>
      </Svg>
      <div className="mt-3 flex items-center gap-3">
        <button onClick={() => setShow(!show)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">{show ? "Hide diagnosis" : "Show diagnosis"}</button>
        <span className="text-sm text-muted">Decide first: where is the time going?</span>
      </div>
      {show && (
        <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-xl bg-sunken p-4 text-sm leading-relaxed text-soft">
          <strong style={{ color: palette[c.tone] }}>{c.verdict}.</strong> {c.why}
        </motion.div>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. How Nsight Compute measures: kernel replay.
 * ------------------------------------------------------------------------- */
function Replay() {
  const groups = ["DRAM and L2 traffic", "instruction mix", "warp stall sampling", "shared memory, L1"];
  const steps = [
    { title: "Your program launches the kernel", text: <>Nsight Compute sits between your program and the driver. When a kernel you selected is launched, it stops the program right there.</> },
    { title: "Save everything the kernel might change", text: <>It copies aside the GPU memory the kernel can write, so the kernel can be run again from exactly the same starting state.</> },
    { title: "Pass 1: run with one group of counters", text: <>The GPU has only a limited number of hardware counters that can be read at the same time. The first pass collects one compatible group, for example bytes moved to and from DRAM.</> },
    { title: "Restore, then pass 2, 3, …", text: <>Memory is restored, caches are flushed, and the kernel runs again to collect the next group. A full set of sections can take dozens of passes.</> },
    { title: "Combine and let the program continue", text: <>All passes are merged into one report for that single launch, and your program continues to the next kernel. Profiling one kernel this way can turn microseconds into seconds of wall time, which is why you pick which launches to profile.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const pass = s < 2 ? 0 : s === 2 ? 1 : 4;
      return (
        <Svg w={640} h={210} label="Nsight Compute stops at a kernel, saves memory, and replays the kernel several times to collect different counter groups">
          <Box x={14} y={20} w={130} h={50} label="Your program" sub={s === 4 ? "continues" : s === 0 ? "launches kernel" : "paused"} tone="blue" fill={s === 0 || s === 4} />
          <Arrow x1={146} y1={45} x2={196} y2={45} active={s >= 0} />
          <Box x={198} y={20} w={130} h={50} label="Nsight Compute" sub="intercepts" tone="plum" fill={s >= 1 && s <= 3} />
          <Arrow x1={263} y1={72} x2={263} y2={108} active={s >= 1} />
          <Box x={198} y={110} w={130} h={46} label="Saved memory" sub="restore before each pass" tone="ochre" fill={s === 1 || s === 3} active={s >= 1} size={12} />
          {groups.map((g, i) => {
            const on = i < pass;
            return (
              <g key={g}>
                <motion.rect x={370} y={16 + i * 40} width={256} height={32} rx={8} initial={false}
                  animate={{ fill: on ? palette.clay : palette.card, fillOpacity: on ? 0.3 : 1, opacity: on ? 1 : 0.4 }} stroke={palette.clay} strokeWidth={1.2} />
                <Label x={384} y={36 + i * 40} anchor="start" size={11} tone="ink" bold>pass {i + 1}</Label>
                <Label x={436} y={36 + i * 40} anchor="start" size={11} tone="ink">{g}</Label>
              </g>
            );
          })}
          <Arrow x1={330} y1={45} x2={366} y2={32} active={s >= 2} />
          <Label x={498} y={190} size={11}>{s >= 3 ? "4 passes shown; a full report needs many more" : s === 2 ? "one group of counters per pass" : "nothing measured yet"}</Label>
          <Label x={263} y={190} size={11} tone="ink">{s === 4 ? "report: 1 launch, all metrics" : `kernel runs so far: ${pass}`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * Shared kernel presets (H100 SXM, illustrative measurements).
 * ------------------------------------------------------------------------- */
type K = { id: string; name: string; short: string; flops: number; bytes: number; t: number; peak: number; peakName: string };
const KERNELS: K[] = [
  { id: "gemv", name: "Decode MLP-up GEMV, well written", short: "GEMV (good)", flops: 2 * 4096 * 28672, bytes: 4096 * 28672 * 2, t: 82e-6, peak: FP32, peakName: "FP32 cores" },
  { id: "bad", name: "Same GEMV, uncoalesced loads", short: "GEMV (bad)", flops: 2 * 4096 * 28672, bytes: 4096 * 28672 * 2, t: 400e-6, peak: FP32, peakName: "FP32 cores" },
  { id: "norm", name: "Decode RMSNorm, 4,096 values", short: "RMSNorm", flops: 4 * 4096, bytes: 3 * 4096 * 2, t: 3e-6, peak: FP32, peakName: "FP32 cores" },
  { id: "gemm", name: "Prefill MLP-up GEMM, 4,096 tokens", short: "GEMM", flops: 2 * 4096 * 4096 * 28672, bytes: 4096 * 28672 * 2 * 2 + 4096 * 4096 * 2, t: 1.37e-3, peak: TC, peakName: "BF16 tensor cores" },
];
const tfmt = (s: number) => (s >= 1e-3 ? `${(s * 1e3).toFixed(2)} ms` : `${(s * 1e6).toFixed(s < 1e-5 ? 1 : 0)} µs`);

/* ----------------------------------------------------------------------------
 * 4. Speed of Light: two percentages.
 * ------------------------------------------------------------------------- */
function SpeedOfLight() {
  const [id, setId] = useState("gemv");
  const k = KERNELS.find((x) => x.id === id)!;
  const [scale, setScale] = useState(1);
  const t = k.t * scale;
  const mem = k.bytes / t / BW, comp = k.flops / t / k.peak;
  const W = 640, L = 150, BWd = 440;
  const bar = (y: number, label: string, v: number, tone: Tone, sub: string) => (
    <g>
      <Label x={L - 10} y={y + 18} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={L} y={y} width={BWd} height={28} rx={6} fill={palette.sunken} />
      <motion.rect x={L} y={y} height={28} rx={6} fill={palette[tone]} fillOpacity={0.65} initial={false} animate={{ width: Math.max(2, Math.min(1, v) * BWd) }} transition={{ duration: 0.4 }} />
      <Label x={L + BWd - 6} y={y + 19} anchor="end" size={12} tone="ink" bold>{(v * 100).toFixed(v < 0.01 ? 2 : 0)}%</Label>
      <Label x={L + 2} y={y + 44} anchor="start" size={11}>{sub}</Label>
    </g>
  );
  const top = Math.max(mem, comp);
  const verdict = top > 1.02 ? "Above 100%: impossible. The measurement (or the byte/FLOP count) is wrong."
    : top >= 0.6 ? `Close to the ${mem > comp ? "memory" : "compute"} roof: the kernel is ${mem > comp ? "memory" : "compute"}-bound and doing its job. Only fewer ${mem > comp ? "bytes" : "FLOPs"} will help.`
    : "Both low: the kernel is neither memory- nor compute-bound. It is latency-bound or badly written: look at stalls, access patterns and how many SMs it keeps busy.";
  return (
    <div>
      <Choice label="Kernel" value={id} onChange={(v) => { setId(v); setScale(1); }} options={KERNELS.map((x) => ({ value: x.id, label: x.short }))} />
      <Svg w={W} h={140} label="Two bars: memory throughput and compute throughput as a percentage of the H100's peak">
        {bar(14, "Memory (DRAM)", mem, "ochre", `${fmt(k.bytes, "B")} in ${tfmt(t)} = ${fmt(k.bytes / t, "B/s")} of 3.35 TB/s`)}
        {bar(80, "Compute", comp, "clay", `${fmt(k.flops, "FLOP")} in ${tfmt(t)} = ${fmt(k.flops / t, "FLOP/s")} of ${fmt(k.peak, "FLOP/s")} (${k.peakName})`)}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Measured duration" value={scale} min={0.25} max={3} step={0.05} onChange={setScale} format={() => tfmt(t)} />
      </div>
      <p className="mt-3 text-center text-sm font-medium" style={{ color: top > 1.02 ? palette.clay : palette.ink }}>{verdict}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. The same kernels on the roofline.
 * ------------------------------------------------------------------------- */
function MeasuredRoofline() {
  const [id, setId] = useState("bad");
  const W = 640, H = 320, Lm = 62, R = 18, T = 20, B = 50;
  const xr = [-1, 4], yr = [9, 15.3];
  const X = (v: number) => +(Lm + ((Math.log10(v) - xr[0]) / (xr[1] - xr[0])) * (W - Lm - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - (Math.log10(v) - yr[0]) / (yr[1] - yr[0])) * (H - T - B)).toFixed(1);
  const roof = (peak: number) => `M ${X(0.1)} ${Y(BW * 0.1)} L ${X(peak / BW)} ${Y(peak)} L ${X(1e4)} ${Y(peak)}`;
  const k = KERNELS.find((x) => x.id === id)!;
  const ai = k.flops / k.bytes, perf = k.flops / k.t, att = Math.min(k.peak, BW * ai);
  return (
    <div>
      <Choice label="Kernel" value={id} onChange={setId} options={KERNELS.map((x) => ({ value: x.id, label: x.short }))} />
      <Svg w={W} h={H} label="Roofline of an H100 with four measured kernels plotted below the roof">
        {[0.1, 1, 10, 100, 1000, 10000].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{v < 1 ? v : fmt(v)}</Label></g>)}
        {[1e9, 1e10, 1e11, 1e12, 1e13, 1e14, 1e15].map((v) => <g key={v}><line x1={Lm} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={Lm - 8} y={Y(v) + 4} anchor="end" size={11}>{fmt(v)}</Label></g>)}
        <Label x={(Lm + W - R) / 2} y={H - 10} size={12} bold>Arithmetic intensity (FLOP per DRAM byte)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>achieved FLOP/s</text>
        <path d={roof(TC)} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <path d={`M ${X(FP32 / BW)} ${Y(FP32)} L ${X(1e4)} ${Y(FP32)}`} fill="none" stroke={palette.ink} strokeWidth={1.4} strokeDasharray="5 4" />
        <Label x={X(9000)} y={Y(TC) - 8} anchor="end" size={11} tone="ink">BF16 tensor-core roof</Label>
        <Label x={X(25)} y={Y(FP32) + 16} anchor="start" size={11} tone="ink">FP32-core roof (no tensor cores)</Label>
        <Label x={X(0.13)} y={Y(3e13)} anchor="start" size={11} tone="ochre" bold>slanted memory roof: 3.35 TB/s</Label>
        {KERNELS.map((x) => {
          const a = x.flops / x.bytes, p = x.flops / x.t, on = x.id === id;
          return (
            <motion.g key={x.id} initial={false} animate={{ opacity: on ? 1 : 0.4 }}>
              {on && <line x1={X(a)} x2={X(a)} y1={Y(p) - 8} y2={Y(Math.min(x.peak, BW * a)) + 4} stroke={palette.clay} strokeWidth={1.5} strokeDasharray="3 3" />}
              <circle cx={X(a)} cy={Y(p)} r={on ? 7 : 5} fill={on ? palette.clay : palette.blue} stroke="var(--card-strong)" strokeWidth={1.5} />
              <Label x={x.id === "gemv" ? X(a) - 10 : X(a) + 10} y={Y(p) + (x.id === "bad" ? 16 : x.id === "gemv" ? -8 : x.id === "gemm" ? 20 : 4)} anchor={x.id === "gemv" ? "end" : "start"} size={11} tone={on ? "clay" : "blue"} bold={on}>{x.short}</Label>
            </motion.g>
          );
        })}
      </Svg>
      <Stats items={[["Intensity", `${ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B`], ["Achieved", fmt(perf, "FLOP/s")], ["Roof here", fmt(att, "FLOP/s")], ["Fraction of roof", `${((perf / att) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Warp stall reasons (illustrative shares).
 * ------------------------------------------------------------------------- */
const STALLS: Record<string, { label: string; value: number; tone: Tone }[]> = {
  gemv: [{ label: "Long scoreboard (waiting on global memory)", value: 64, tone: "ochre" }, { label: "LG throttle (memory request queue full)", value: 12, tone: "ochre" }, { label: "Wait (fixed instruction latency)", value: 8, tone: "plum" }, { label: "Selected (actually issuing)", value: 7, tone: "sage" }, { label: "Other", value: 9, tone: "teal" }],
  bad: [{ label: "Long scoreboard (waiting on global memory)", value: 71, tone: "ochre" }, { label: "LG throttle (memory request queue full)", value: 18, tone: "ochre" }, { label: "Selected (actually issuing)", value: 3, tone: "sage" }, { label: "Other", value: 8, tone: "teal" }],
  norm: [{ label: "Barrier (waiting at __syncthreads)", value: 34, tone: "plum" }, { label: "Long scoreboard (waiting on global memory)", value: 30, tone: "ochre" }, { label: "Short scoreboard (shared memory, shuffles)", value: 16, tone: "plum" }, { label: "Selected (actually issuing)", value: 8, tone: "sage" }, { label: "Other", value: 12, tone: "teal" }],
  gemm: [{ label: "Math pipe throttle (tensor cores busy)", value: 30, tone: "clay" }, { label: "Selected (actually issuing)", value: 18, tone: "sage" }, { label: "Wait (fixed instruction latency)", value: 16, tone: "plum" }, { label: "Barrier (waiting at __syncthreads)", value: 14, tone: "plum" }, { label: "Long scoreboard (waiting on global memory)", value: 8, tone: "ochre" }, { label: "Other", value: 14, tone: "teal" }],
};
function StallReasons() {
  const [id, setId] = useState("gemv");
  const note: Record<string, string> = {
    gemv: "Almost all waiting is on memory, as it should be for a GEMV. With memory throughput near peak, this is the healthy kind of waiting.",
    bad: "The same waiting on memory, but now memory throughput is low too: the requests are wasteful, not the memory slow. The fix is in the access pattern.",
    norm: "Barriers and shuffles dominate: the kernel spends its short life summing 4,096 values across threads. And only one block exists, so 131 of 132 SMs are idle.",
    gemm: "Warps wait for the tensor cores to accept more work. That is what compute-bound looks like from the inside.",
  };
  return (
    <div>
      <Choice label="Kernel" value={id} onChange={setId} options={KERNELS.map((x) => ({ value: x.id, label: x.short }))} />
      <div className="mt-4" key={id}>
        <Bars items={STALLS[id]} format={(v) => `${v}%`} max={100} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-soft">{note[id]}</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. A profile-fix-profile loop on the decode GEMV.
 * ------------------------------------------------------------------------- */
function GemvLoop() {
  const versions = [
    { name: "v1: one thread per row", sol: 0.19, ncu: "Memory 19% of peak. Rule fires: uncoalesced global accesses, ~32 sectors per request.", tone: "clay" as Tone },
    { name: "v2: one warp per row", sol: 0.62, ncu: "Memory 62%. Accesses coalesced; stalls are long scoreboard, few loads in flight.", tone: "ochre" as Tone },
    { name: "v3: 16-byte loads, unrolled", sol: 0.88, ncu: "Memory 88%. Each lane keeps several 16-byte loads in flight; all 132 SMs busy.", tone: "sage" as Tone },
    { name: "v4: stop", sol: 0.88, ncu: "Near the roof. More tuning can win a few percent at most. To go faster, read fewer bytes.", tone: "sage" as Tone },
  ];
  const steps = [
    { title: "v1: one thread per output row", text: <>The obvious first kernel: thread <em>i</em> computes output <em>i</em> by walking along row <em>i</em> of the weight matrix. In each load instruction, the 32 threads of a warp touch 32 different rows, each 8 KB apart. Nsight Compute flags it: every request needs about 32 separate memory sectors instead of a few.</> },
    { title: "v2: one warp per row, neighbours read neighbours", text: <>Give each row to a whole warp. Lane <em>j</em> reads elements <em>j</em>, <em>j</em>+32, <em>j</em>+64…, so each load instruction reads one contiguous 64-byte stretch: coalesced (recall <em>GPU memory hierarchy</em>). A warp shuffle sums the 32 partial results. Throughput triples.</> },
    { title: "v3: wider loads, more in flight", text: <>The stall profile still says warps mostly wait on memory, and throughput is below peak, so not enough bytes are in flight to cover HBM latency. Each lane now loads 16 bytes (8 BF16 values) at once and unrolls the loop so several loads are outstanding, and the grid is sized so every SM has work.</> },
    { title: "v4: recognise the roof and stop", text: <>At about 88% of 3.35 TB/s the kernel is within a few percent of what well-tuned memory-bound kernels reach. The roofline says no rewrite can make it much faster. The remaining levers are reading fewer bytes (quantization) or reusing them (batching), not more kernel tuning.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const v = versions[s];
      return (
        <Svg w={640} h={236} label="How a warp's 32 threads touch memory in three versions of a GEMV kernel, and the memory throughput each reaches">
          <Label x={20} y={20} anchor="start" size={12} tone="ink" bold>Weight rows in memory (each row 8 KB); cells a warp reads in one load instruction</Label>
          {Array.from({ length: 4 }).map((_, r) => (
            <g key={r}>
              <Label x={20} y={50 + r * 26} anchor="start" size={11}>row {r}</Label>
              {Array.from({ length: 40 }).map((_, c) => {
                const hit = s === 0 ? c === 0 : r === 0 && (s === 1 ? c < 4 : c < 32);
                return <motion.rect key={c} x={70 + c * 13} y={38 + r * 26} width={11} height={18} rx={2} initial={false}
                  animate={{ fill: hit ? palette[v.tone] : palette.sunken, fillOpacity: hit ? 0.7 : 1 }} stroke={palette.line} strokeWidth={0.6} />;
              })}
            </g>
          ))}
          <Label x={70} y={156} anchor="start" size={11}>
            {s === 0 ? "32 lanes → 32 different rows: scattered" : s === 1 ? "32 lanes × 2 B = 64 B, one stretch of one row" : "32 lanes × 16 B = 512 B, one stretch (each cell = 16 B)"}
          </Label>
          <Label x={20} y={190} anchor="start" size={12} tone="ink" bold>DRAM throughput</Label>
          <rect x={140} y={176} width={420} height={22} rx={5} fill={palette.sunken} />
          <motion.rect x={140} y={176} height={22} rx={5} fill={palette[v.tone]} fillOpacity={0.65} initial={false} animate={{ width: v.sol * 420 }} transition={{ duration: 0.5 }} />
          <Label x={568} y={192} anchor="start" size={12} tone="ink" bold>{Math.round(v.sol * 100)}%</Label>
          <Label x={20} y={224} anchor="start" size={11}>ncu: {v.ncu}</Label>
        </Svg>
      );
    }} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You can now predict how fast a kernel ought to run (<em>The roofline model</em>), and the last chapter showed that time can also leak away between kernels. But a prediction is only half the job. When a real program is slower than the prediction, you need to
        find out <em>where</em> the time went, and guessing is famously unreliable: engineers routinely spend days speeding up code that was never the bottleneck.
      </p>
      <p>
        This chapter teaches the two NVIDIA tools that answer the question with measurements. <strong>Nsight Systems</strong> shows the whole program on a
        timeline. <strong>Nsight Compute</strong> takes a single kernel apart with hardware counters. Used together, and tied back to the roofline, they turn
        &ldquo;it&apos;s slow&rdquo; into a specific, fixable cause.
      </p>

      <h2>Two tools, two zoom levels</h2>
      <p>
        A slow decode step can be slow for two very different kinds of reasons. Either the GPU is not running anything for part of the time (gaps, waiting on
        the CPU, synchronization), or it is running something and that something is slow. You need a different instrument for each.
      </p>
      <Analogy title="A traffic camera and a mechanic">
        <p>
          A traffic camera over a city shows you every car at once: where traffic is jammed, where the road is empty, which junction everybody waits at. It
          cannot tell you why one particular car is slow. For that you put the car on a mechanic&apos;s bench and read its engine sensors. Nsight Systems is the
          traffic camera; Nsight Compute is the bench. Always start with the camera: there is no point tuning an engine that spends most of its time parked.
        </p>
      </Analogy>
      <DataTable
        head={["", "Nsight Systems (nsys)", "Nsight Compute (ncu)"]}
        rows={[
          ["Question", "Where does the time go across the whole program?", "Why is this one kernel slow?"],
          ["Shows", "Timeline of CPU threads, CUDA calls, kernels, copies", "Hardware counters for one kernel launch"],
          ["Overhead", "Low: the program runs at nearly full speed", "High: each profiled kernel is replayed many times"],
          ["Typical finding", "Gaps, syncs, CPU-bound phases, the biggest kernels", "Memory vs compute limit, stalls, bad access patterns"],
        ]}
      />

      <h2>Nsight Systems: the whole program on one timeline</h2>
      <p>You run your program under <code>nsys</code>, and it records a timestamp for every CUDA call and every kernel:</p>
      <Code title="profiling a generation script">{`
# Whole-program timeline: CUDA calls, kernels, copies, OS calls, NVTX labels
nsys profile --trace=cuda,nvtx,osrt -o decode python generate.py

# Text summaries: top kernels by total time, top CUDA API calls, ...
nsys stats decode.nsys-rep`}</Code>
      <p>
        Opening the report in the Nsight Systems GUI gives you rows stacked over a shared time axis. To make it readable, mark the phases of your program
        with <Term tip="NVIDIA Tools Extension: a tiny API for naming ranges of time in your code. The profiler shows them as labelled bars. In PyTorch: torch.cuda.nvtx.range_push('name') and range_pop().">NVTX</Term> ranges,
        such as one per decode step. Here is what each row means:
      </p>
      <Figure title="Read the rows together" caption="Click each row's name to see what it records. Notice how the CUDA API row lines up with the kernels below it, and where the GPU row is empty.">
        <NsysAnatomy />
      </Figure>
      <p>
        The skill to learn is reading the <em>shape</em> of a timeline. Three shapes cover most of what you will see in inference work:
      </p>
      <Figure title="What is holding it back?" caption="Pick a trace and decide for yourself what limits it before you reveal the diagnosis.">
        <Diagnose />
      </Figure>
      <p>
        Only the second shape, kernels packed back to back, is a reason to open Nsight Compute. The other two are about how work reaches the GPU, and no
        amount of kernel tuning will fix them. Nsight Systems also gives you the list you need next: <code>nsys stats</code> ranks kernels by total time, and
        the top two or three usually account for most of a decode step.
      </p>

      <h2>Nsight Compute: one kernel under the microscope</h2>
      <p>
        Nsight Compute answers a narrower question with much more detail. It reads the GPU&apos;s hardware{" "}
        <Term tip="Small registers in the GPU that count events: bytes moved at each memory level, instructions of each type, cycles each warp spent waiting and why.">performance counters</Term> while
        a chosen kernel runs. Because the hardware can only count a few things at a time, it runs that kernel many times:
      </p>
      <Figure title="The profiler runs your kernel again and again" caption="Step through a kernel replay. Notice that the program is paused and the same launch is run again and again, each time measuring something different.">
        <Replay />
      </Figure>
      <Code title="profile one specific GEMV launch">{`
# -k: kernels whose name matches; skip warm-up launches; profile one
ncu --set full -k regex:gemv --launch-skip 50 --launch-count 1 \\
    -o gemv python generate.py`}</Code>
      <p>
        Two side effects of replay matter for interpreting results. By default Nsight Compute flushes the caches before each pass, so a kernel that would
        find its data in L2 during a real run looks slower. And it locks the GPU clocks to their base frequency so that numbers are repeatable, which also
        makes absolute times differ from a normal run. The percentages it reports are what you should read, not the stopwatch.
      </p>

      <h2>Speed of Light: the first two numbers to read</h2>
      <p>
        The report opens with a section called <strong>GPU Speed Of Light Throughput</strong>. &ldquo;Speed of light&rdquo; means the hardware&apos;s peak,
        the speed nothing can exceed. The section gives two percentages: how close the kernel came to the peak of the busiest <em>memory</em> unit, and of the
        busiest <em>compute</em> unit. You can estimate the same idea by hand from bytes, FLOPs and duration:
      </p>
      <Figure title="One full bar means the kernel does its job" caption="Pick a kernel and drag its measured duration. Notice that one of the two bars reaching high means the kernel is doing its job; both bars low means something is wrong. Durations are illustrative, peaks are H100 SXM.">
        <SpeedOfLight />
      </Figure>
      <p>Reading the two numbers gives you one of three verdicts:</p>
      <ul>
        <li><strong>Memory near peak</strong> (above roughly 60–80%): memory-bound and working well. The good decode GEMV is here.</li>
        <li><strong>Compute near peak</strong>: compute-bound and working well. The prefill GEMM is here.</li>
        <li><strong>Both low</strong>: the kernel is <Term tip="Its run time is dominated by waiting for individual results (memory round trips, synchronization) rather than by the rate at which any unit can work. Typical for tiny kernels and badly structured code.">latency-bound</Term>.
          Neither resource is the limit; the kernel is wasting time some other way. The uncoalesced GEMV and the tiny RMSNorm are here.</li>
      </ul>

      <h2>The same numbers, drawn on the roofline</h2>
      <p>
        Those percentages are the roofline in disguise. Nsight Compute can also draw it: it plots your kernel as a dot at its measured intensity and achieved
        FLOP/s, under the chip&apos;s roofs. The vertical distance from the dot up to the roof is exactly the speed you are leaving on the table.
      </p>
      <Figure title="How far below the roof are you?" caption="The same four kernels, now as measured dots. Select each and compare the 'fraction of roof'. Both GEMVs share an intensity of 1, but one sits far below the roof.">
        <MeasuredRoofline />
      </Figure>
      <p>
        Notice what the horizontal position tells you and what the vertical position tells you. The two GEMVs do identical work, so they have identical
        intensity: the roofline says both <em>should</em> run at about 3 TFLOP/s. One reaches 85% of that roof, the other under 20%. Intensity is a property of
        the algorithm; height under the roof is a property of the code.
      </p>
      <Picture>
        <p>
          Keep the roofline in your head as a target board. Nsight Systems tells you which kernels are worth aiming at (the big ones, with no gaps around
          them). The roofline tells you where each one <em>could</em> be. Nsight Compute tells you where it actually is, and the stall reasons tell you what
          is holding it down. Profile, fix the biggest gap, profile again.
        </p>
      </Picture>

      <h2>Why is it below the roof? Warp stall reasons</h2>
      <p>
        Remember from <em>SIMT, warps and SMs</em> that each SM scheduler picks a ready warp to issue an instruction every cycle, and hides latency by
        switching between warps. Nsight Compute samples the warps and records, for each one that was <em>not</em> issuing, the reason it was stuck. The
        distribution of those reasons is the most direct view of what a kernel is waiting for.
      </p>
      <Figure title="Where do the warps wait?" caption="Pick a kernel to see where its warps spend their time. The shares are illustrative, but the dominant reason for each kind of kernel is typical.">
        <StallReasons />
      </Figure>
      <DataTable
        head={["Stall reason", "The warp is waiting for…", "Usual fix"]}
        rows={[
          ["Long scoreboard", "data from global memory (L1/L2/DRAM)", "fine if memory throughput is high; otherwise coalesce, vectorize, keep more loads in flight"],
          ["LG throttle", "space in the queue of outstanding memory requests", "fewer, wider loads (16 bytes per thread instead of 2)"],
          ["Barrier", "other warps of its block at __syncthreads()", "less synchronization, more work per block, warp-level reductions"],
          ["Short scoreboard", "shared memory or special math results", "avoid bank conflicts, fewer shuffles"],
          ["Math pipe throttle", "a busy arithmetic unit", "nothing: the kernel is compute-bound (good), or switch to faster units"],
        ]}
      />
      <Callout>
        A stall reason is only a problem in combination with low throughput. A GEMV whose warps wait on memory 70% of the time while DRAM runs at 85% of peak
        is healthy: memory is supposed to be the limit. The same stall with DRAM at 19% means the memory requests themselves are wasteful.
      </Callout>

      <h2>A worked loop: fixing a decode GEMV</h2>
      <p>
        Here is the whole method applied to the kernel that dominates decode, the matrix-vector product <Tex2 /> for one weight matrix. Nsight Systems
        showed the MLP GEMVs as the biggest kernels with no gaps around them, so they are worth the effort. The numbers are illustrative but typical.
      </p>
      <Figure title="Change the access pattern, change the speed" caption="Step through four versions. Watch the pattern of cells one warp reads in a single instruction, and the DRAM throughput bar.">
        <GemvLoop />
      </Figure>
      <Code title="v2: one warp per row (the change that matters most)">{`
__global__ void gemv_warp_per_row(const bf16* W, const bf16* x, bf16* y, int K) {
    int row  = blockIdx.x * (blockDim.x / 32) + threadIdx.x / 32;
    int lane = threadIdx.x % 32;
    float acc = 0.f;
    for (int k = lane; k < K; k += 32)          // lanes read neighbours
        acc += __bfloat162float(W[(size_t)row * K + k]) * __bfloat162float(x[k]);
    for (int off = 16; off > 0; off /= 2)       // sum across the warp
        acc += __shfl_down_sync(0xffffffff, acc, off);
    if (lane == 0) y[row] = __float2bfloat16(acc);
}`}</Code>
      <p>
        The most important step is the last one: knowing when to stop. Once a memory-bound kernel runs near the bandwidth roof, its speed is set by the
        number of bytes it reads. From there, the only big wins come from changing those bytes, which is what quantization (storing weights in fewer bits, Part D) and batching (sharing each read between users, Part E) do.
      </p>
      <Callout kind="warn" title="Pitfalls when profiling">
        Profile realistic shapes: a decode kernel at batch 1 and at batch 64 behave differently. Skip the first launches, which include warm-up and
        autotuning. Remember that Nsight Compute flushes caches and locks clocks, so compare percentages, not absolute times, with a normal run. And profile
        the program as it runs in production (with CUDA graphs, if it uses them); Nsight Systems can show the kernels inside a graph.
      </Callout>

      <Quiz
        q="Nsight Compute reports a kernel at 12% of memory peak and 9% of compute peak. What should you look at next?"
        choices={["Buy a GPU with more bandwidth", "Use tensor cores", "Stall reasons, access patterns and how many SMs the grid keeps busy", "Nothing: low percentages mean the kernel is efficient"]}
        answer={2}
        explain="Neither resource is anywhere near its limit, so the kernel is latency-bound or badly structured. More bandwidth or more FLOP/s would not help it. The stall reasons and memory-access statistics will say what it is waiting for."
      />
      <Quiz
        q="Your Nsight Systems trace of a decode loop shows the GPU busy only 40% of the time, with many short kernels separated by gaps. What is the right next step?"
        choices={["Profile the biggest kernel in Nsight Compute", "Reduce launch overhead: CUDA graphs, fusion, or larger batches", "Rewrite the GEMV with 16-byte loads", "Increase the clock speed"]}
        answer={1}
        explain="The GPU is idle 60% of the time, waiting for work. Even an infinitely fast kernel would only remove the 40%. The gaps are a launch problem, so fix how work reaches the GPU first."
      />

      <Recap items={[
        <>Always start with Nsight Systems: a timeline shows whether time is lost between kernels (launches, syncs, CPU work) or inside them.</>,
        <>Add NVTX ranges to name the phases of your program; use <code>nsys stats</code> to rank kernels by total time.</>,
        <>Nsight Compute replays one kernel many times to read hardware counters; it flushes caches and locks clocks, so read percentages.</>,
        <>Speed of Light gives memory and compute throughput as a fraction of peak: one high means bound and working; both low means latency-bound.</>,
        <>The distance from a kernel&apos;s dot to the roofline is the available speed-up; stall reasons tell you what holds it down, and near the roof you stop.</>,
      ]} />
      <p>Next: <em>One decode step on a GPU, kernel by kernel</em>, because you now have every tool you need to follow a real model through the GPU from start to end.</p>
    </>
  );
}

function Tex2() {
  return <><em>y</em> = <em>W</em>·<em>x</em></>;
}
