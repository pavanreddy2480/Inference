"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Code, DataTable, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Bars, Term, usePlay,
} from "@/components/kit";
import { FewerLaunches } from "@/components/figures/basics";

const us = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)} ms` : `${v.toFixed(v >= 100 ? 0 : 1)} µs`);

/* ----------------------------------------------------------------------------
 * Shared: simulate a CPU issuing kernels into a stream and the GPU running them.
 * ------------------------------------------------------------------------- */
type Span = { s: number; e: number };
function simulate(durs: number[], cpuCost: number, gpuGap: number, sync: boolean) {
  const cpu: Span[] = [], gpu: Span[] = [];
  let t = 0, gEnd = 0;
  for (const d of durs) {
    const cs = t, ce = t + cpuCost;
    cpu.push({ s: cs, e: ce });
    const gs = Math.max(ce, gEnd + (gpu.length ? gpuGap : 0));
    const ge = gs + d;
    gpu.push({ s: gs, e: ge });
    gEnd = ge;
    t = sync ? Math.max(ce, ge) : ce;
  }
  return { cpu, gpu, total: gEnd };
}

/* ----------------------------------------------------------------------------
 * 1. The path of one launch, CPU to SM.
 * ------------------------------------------------------------------------- */
function LaunchPath() {
  const boxes = [
    { label: "Your code", sub: "y = norm(x)", tone: "blue" as Tone },
    { label: "Framework", sub: "picks kernel", tone: "blue" as Tone },
    { label: "CUDA driver", sub: "writes command", tone: "ochre" as Tone },
    { label: "Queue", sub: "the stream", tone: "ochre" as Tone },
    { label: "Front end", sub: "hands out blocks", tone: "plum" as Tone },
    { label: "SMs", sub: "do the math", tone: "clay" as Tone },
  ];
  const steps = [
    { title: "Your code asks for an operation", text: <>Python calls something like <code>torch.rms_norm(x)</code>. Nothing has touched the GPU yet: this is ordinary CPU code running one instruction at a time.</> },
    { title: "The framework decides which kernel to run", text: <>PyTorch looks at the tensor&apos;s shape, type and device, picks a kernel, allocates the output tensor and works out the grid size. In eager PyTorch this bookkeeping is often the most expensive part, on the order of ten microseconds per operation.</> },
    { title: "The driver writes a launch command", text: <>The CUDA driver packs the kernel&apos;s address, grid size and arguments into a small command. NVIDIA&apos;s guidance is to budget roughly 1 to 5 µs of driver and hardware overhead per launch.</> },
    { title: "The command waits in a queue", text: <>The command lands in a <strong>stream</strong>, a first-in-first-out queue in memory that the GPU reads. The CPU call returns at once: the launch is <em>asynchronous</em>, so the CPU can go and prepare the next one.</> },
    { title: "The GPU front end picks it up", text: <>Hardware on the GPU reads the next command, waits until the previous kernel in the same stream has finished, and hands thread blocks out to SMs. This costs well under a microsecond to a couple of microseconds.</> },
    { title: "The SMs run the kernel", text: <>Only now does useful work happen. For a decode-time RMSNorm over 4,096 numbers, that work takes a few microseconds, about the same as everything before it.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={660} h={200} label="The six stages a kernel launch goes through, from Python code on the CPU to the SMs on the GPU">
        <rect x={6} y={30} width={322} height={110} rx={12} fill={palette.blue} fillOpacity={0.05} stroke={palette.blue} strokeDasharray="4 3" />
        <rect x={334} y={30} width={320} height={110} rx={12} fill={palette.clay} fillOpacity={0.05} stroke={palette.clay} strokeDasharray="4 3" />
        <Label x={166} y={22} size={12} tone="blue" bold>CPU</Label>
        <Label x={494} y={22} size={12} tone="clay" bold>GPU (the queue lives in memory both can see)</Label>
        {boxes.map((b, i) => (
          <g key={b.label}>
            <Box x={14 + i * 107} y={58} w={94} h={56} label={b.label} sub={b.sub} tone={b.tone} fill={i === s} active={i <= s} size={13} />
            {i < 5 && <Arrow x1={110 + i * 107} y1={86} x2={119 + i * 107} y2={86} active={i < s} />}
          </g>
        ))}
        <motion.circle r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={1.5} initial={false} animate={{ cx: 61 + s * 107, cy: 132 }} transition={{ duration: 0.5 }} />
        <Label x={330} y={170} size={12} tone="ink">
          {s < 5 ? "overhead: no arithmetic has happened yet" : "useful work, finally"}
        </Label>
        <Label x={330} y={190} size={11}>stage {s + 1} of 6</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. Two timelines: does the CPU stay ahead of the GPU?
 * ------------------------------------------------------------------------- */
function Race() {
  const [kern, setKern] = useState(8);
  const [cpuCost, setCpuCost] = useState(5);
  const [sync, setSync] = useState<"async" | "sync">("async");
  const N = 10, gap = 0.5;
  const sim = simulate(Array(N).fill(kern), cpuCost, gap, sync === "sync");
  const total = Math.max(sim.total, sim.cpu[N - 1].e);
  const L = 70, W = 640, span = W - L - 16;
  const X = (t: number) => +(L + (t / total) * span).toFixed(1);
  const busy = (N * kern) / sim.total;
  const bound = sync === "async" && cpuCost <= kern + gap ? "the GPU (good: it is never waiting)" : "the CPU (the GPU sits idle between kernels)";
  const row = (spans: Span[], y: number, tone: Tone, label: string) => (
    <g>
      <Label x={L - 10} y={y + 18} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={L} y={y} width={span} height={28} rx={4} fill={palette.sunken} />
      {spans.map((sp, i) => (
        <motion.rect key={i} y={y + 2} height={24} rx={3} fill={palette[tone]} fillOpacity={0.6} stroke={palette[tone]} strokeWidth={1}
          initial={false} animate={{ x: X(sp.s), width: Math.max(1.5, X(sp.e) - X(sp.s) - 0.6) }} transition={{ duration: 0.4 }} />
      ))}
    </g>
  );
  return (
    <div>
      <Choice label="CPU behaviour" value={sync} onChange={setSync} options={[{ value: "async", label: "Launch and move on" }, { value: "sync", label: "Wait after every kernel" }]} />
      <Svg w={W} h={150} label="Timeline of ten kernel launches on the CPU and the ten kernels they start on the GPU">
        {row(sim.cpu, 16, "blue", "CPU")}
        {row(sim.gpu, 70, "clay", "GPU")}
        {sim.gpu.map((g, i) => i > 0 && g.s - sim.gpu[i - 1].e > 1.2 && (
          <rect key={"gap" + i} x={X(sim.gpu[i - 1].e)} y={98} width={Math.max(0, X(g.s) - X(sim.gpu[i - 1].e))} height={4} fill={palette.ochre} />
        ))}
        <Label x={L} y={124} anchor="start" size={11}>0</Label>
        <Label x={W - 16} y={124} anchor="end" size={11}>{us(total)}</Label>
        <Label x={(L + W) / 2} y={142} size={11} tone="ochre">ochre ticks under the GPU row = idle gaps</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Kernel run time" value={kern} min={1} max={30} onChange={setKern} format={(v) => `${v} µs`} />
        <Slider label="CPU cost per launch" value={cpuCost} min={1} max={30} onChange={setCpuCost} format={(v) => `${v} µs`} />
      </div>
      <Stats items={[["Useful GPU work", us(N * kern)], ["Wall time", us(total)], ["GPU busy", `${Math.round(busy * 100)}%`]]} />
      <p className="mt-3 text-center text-sm font-medium text-ink">Limited by {bound}.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Decode: how many kernels, and who is the bottleneck?
 * ------------------------------------------------------------------------- */
const DECODE_CASES = {
  "8b": { name: "Llama 3 8B on 1 GPU", bytes: 16.1e9, layers: 32, extra: 0 },
  "70b": { name: "Llama 3 70B, split over 8 GPUs", bytes: 141.2e9 / 8, layers: 80, extra: 2 },
};
const GPUS = { a100: { name: "A100", bw: 2.04e12 }, h100: { name: "H100", bw: 3.35e12 }, b200: { name: "B200", bw: 8e12 } };
function DecodeBudget() {
  const [m, setM] = useState<keyof typeof DECODE_CASES>("8b");
  const [g, setG] = useState<keyof typeof GPUS>("h100");
  const [perLayer, setPerLayer] = useState(12);
  const [cpuCost, setCpuCost] = useState(10);
  const mc = DECODE_CASES[m], gc = GPUS[g];
  const kernels = mc.layers * (perLayer + mc.extra) + 4;
  const gpuT = (mc.bytes / (gc.bw * 0.85)) * 1e6 + kernels * 1; // µs: bytes at 85% of peak + ~1 µs per kernel boundary
  const cpuT = kernels * cpuCost;
  const step = Math.max(gpuT, cpuT);
  const W = 640, L = 120, BW = 470;
  const bar = (y: number, label: string, t: number, tone: Tone, note: string) => (
    <g>
      <Label x={L - 10} y={y + 19} anchor="end" size={12} tone="ink" bold>{label}</Label>
      <rect x={L} y={y} width={BW} height={28} rx={6} fill={palette.sunken} />
      <motion.rect x={L} y={y} height={28} rx={6} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: Math.max(2, (t / step) * BW) }} transition={{ duration: 0.5 }} />
      <Label x={L + 8} y={y + 46} anchor="start" size={11}>{note}: {us(t)}</Label>
    </g>
  );
  return (
    <div>
      <div className="space-y-3">
        <Choice label="Model" value={m} onChange={setM} options={[{ value: "8b", label: "8B, 1 GPU" }, { value: "70b", label: "70B, 8 GPUs" }]} />
        <Choice label="GPU" value={g} onChange={setG} options={Object.entries(GPUS).map(([k, v]) => ({ value: k as keyof typeof GPUS, label: v.name }))} />
      </div>
      <Svg w={W} h={170} label="Two bars comparing the CPU time to launch every kernel of one decode step with the GPU time to run them">
        {bar(14, "CPU launches", cpuT, "blue", `${kernels} kernels × ${cpuCost} µs`)}
        {bar(82, "GPU work", gpuT, "clay", `${(mc.bytes / 1e9).toFixed(1)} GB ÷ (85% of ${(gc.bw / 1e12).toFixed(2)} TB/s) + ~1 µs per kernel`)}
        <Label x={W / 2} y={160} size={13} tone="ink" bold>
          One token ≈ {us(step)} · {(1e6 / step).toFixed(0)} tokens/s · limited by the {cpuT > gpuT ? "CPU" : "GPU"}
        </Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Kernels per layer" value={perLayer} min={6} max={16} onChange={setPerLayer} />
        <Slider label="CPU cost per launch" value={cpuCost} min={1} max={40} onChange={setCpuCost} format={(v) => `${v} µs`} />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Capture, instantiate, replay.
 * ------------------------------------------------------------------------- */
function CaptureReplay() {
  const names = ["norm", "qkv", "rope", "attn", "o_proj", "norm", "mlp_up", "act", "mlp_dn"];
  const steps = [
    { title: "Begin capture", text: <><code>cudaStreamBeginCapture(stream)</code> flips the stream into recording mode. From now on, launches into it are written down instead of run.</> },
    { title: "Run the step once, as usual", text: <>Your code launches its kernels exactly as before. Each launch becomes a <strong>node</strong> in a graph, with an edge to the launch before it. The GPU does nothing.</> },
    { title: "End capture: you hold a graph", text: <><code>cudaStreamEndCapture</code> returns the recorded graph: a list of kernels, their arguments (including the memory addresses they read and write), and the order they must run in.</> },
    { title: "Instantiate: check and pre-build once", text: <><code>cudaGraphInstantiate</code> validates the whole graph and pre-builds the launch commands. This costs tens to hundreds of microseconds, paid once.</> },
    { title: "Replay: one launch for everything", text: <><code>cudaGraphLaunch</code> sends the whole graph with one call of a few microseconds. The GPU runs the nodes back to back with no CPU in the loop.</> },
    { title: "Next token: same graph, new data", text: <>Copy the new token into the <em>same</em> input buffer the graph was recorded with, then replay again. The graph reads whatever is at those addresses now.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const recorded = s === 0 ? 0 : s === 1 ? 6 : names.length;
      const frozen = s >= 3, running = s >= 4;
      return (
        <Svg w={660} h={240} label="Capturing a sequence of kernel launches into a CUDA graph and replaying it with one launch">
          <rect x={10} y={20} width={200} height={190} rx={12} fill={palette.blue} fillOpacity={0.05} stroke={palette.blue} />
          <Label x={110} y={40} size={12} tone="blue" bold>CPU</Label>
          {["begin capture", "launch × 9", "end capture", "instantiate", "graph launch", "copy input, launch"].map((t, i) => (
            <g key={t}>
              <motion.rect x={24} y={52 + i * 25} width={172} height={20} rx={5} initial={false}
                animate={{ fill: i === s ? palette.blue : palette.card, fillOpacity: i === s ? 0.3 : 1, opacity: i <= s ? 1 : 0.35 }} stroke={palette.line} />
              <Label x={110} y={66 + i * 25} size={11} tone="ink">{t}</Label>
            </g>
          ))}
          <motion.rect x={230} y={20} width={420} height={190} rx={12} initial={false} animate={{ fill: frozen ? palette.plum : palette.card, fillOpacity: frozen ? 0.07 : 1 }} stroke={palette.plum} strokeDasharray={frozen ? undefined : "4 3"} />
          <Label x={440} y={40} size={12} tone="plum" bold>{frozen ? "Executable graph (frozen)" : s >= 2 ? "Recorded graph" : "Graph being recorded"}</Label>
          {names.map((n, i) => {
            const col = i % 5, r = Math.floor(i / 5);
            const x = 246 + col * 80, y = 62 + r * 74;
            const on = i < recorded;
            return (
              <g key={i}>
                <motion.g initial={false} animate={{ opacity: on ? 1 : 0.12 }}>
                  <rect x={x} y={y} width={66} height={30} rx={8} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
                  {running && <motion.rect key={`run-${s}`} x={x} y={y} height={30} rx={8} fill={palette.clay} fillOpacity={0.45}
                    initial={{ width: 0 }} animate={{ width: 66 }} transition={{ duration: 0.25, delay: 0.15 + i * 0.12 }} />}
                  <text x={x + 33} y={y + 19} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{n}</text>
                </motion.g>
                {i < names.length - 1 && col < 4 && <Arrow x1={x + 67} y1={y + 15} x2={x + 79} y2={y + 15} active={i + 1 < recorded} />}
                {i === 4 && <path d={`M ${x + 33} ${y + 31} L ${x + 33} ${y + 50} L ${279} ${y + 50} L 279 ${y + 72}`} fill="none" stroke={palette.muted} strokeWidth={1.8} markerEnd="url(#arrow)" opacity={recorded > 5 ? 1 : 0.25} />}
              </g>
            );
          })}
          <Label x={440} y={196} size={11}>{s === 1 ? "nodes appear as launches are recorded; nothing runs" : running ? "the GPU walks the graph on its own" : frozen ? "commands pre-built, addresses fixed" : s === 0 ? "recording mode" : "9 nodes, 8 dependencies"}</Label>
          <Label x={330} y={230} size={11} tone="ink">GPU kernels run in this step: {running ? 9 : 0}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Eager vs graph for one (short) decode step.
 * ------------------------------------------------------------------------- */
const STEP_KERNELS = [3, 9, 3, 5, 6, 3, 22, 3, 12, 3, 9, 3, 5, 6, 3, 22, 3, 12]; // µs, illustrative: two small layers
function EagerVsGraph() {
  const [n, btn] = usePlay();
  const [cpuCost, setCpuCost] = useState(10);
  const eager = simulate(STEP_KERNELS, cpuCost, 0.5, false);
  const graphLaunch = 3;
  const graph = simulate(STEP_KERNELS, 0, 0.5, false);
  const gShift = graphLaunch;
  const total = Math.max(eager.total, graph.total + gShift);
  const L = 92, W = 640, span = W - L - 14;
  const X = (t: number) => +(L + (t / total) * span).toFixed(1);
  const work = STEP_KERNELS.reduce((a, b) => a + b, 0);
  const row = (spans: Span[], y: number, tone: Tone, shift = 0, h = 20) => spans.map((sp, i) => (
    <motion.rect key={`${n}-${y}-${i}`} y={y} height={h} rx={3} fill={palette[tone]} fillOpacity={0.6} stroke={palette[tone]} strokeWidth={0.8}
      initial={n > 0 ? { opacity: 0 } : false} animate={{ opacity: 1, x: X(sp.s + shift), width: Math.max(1.5, X(sp.e + shift) - X(sp.s + shift) - 0.6) }}
      transition={{ opacity: { duration: 0.15, delay: n > 0 ? ((sp.s + shift) / total) * 2.4 : 0 }, x: { duration: 0.3 }, width: { duration: 0.3 } }} />
  ));
  return (
    <div>
      <Svg w={W} h={232} label="Two timelines of the same decode step: launched kernel by kernel, and launched as one CUDA graph">
        <Label x={14} y={18} anchor="start" size={12} tone="ink" bold>Eager: one launch per kernel</Label>
        <Label x={L - 8} y={44} anchor="end" size={11}>CPU</Label>
        <Label x={L - 8} y={70} anchor="end" size={11}>GPU</Label>
        <rect x={L} y={30} width={span} height={20} fill={palette.sunken} rx={3} />
        <rect x={L} y={56} width={span} height={20} fill={palette.sunken} rx={3} />
        {row(eager.cpu, 30, "blue")}
        {row(eager.gpu, 56, "clay")}
        <Label x={X(eager.total)} y={92} anchor="end" size={11} tone="ink">done at {us(eager.total)}</Label>

        <Label x={14} y={126} anchor="start" size={12} tone="ink" bold>CUDA graph: one launch for the step</Label>
        <Label x={L - 8} y={152} anchor="end" size={11}>CPU</Label>
        <Label x={L - 8} y={178} anchor="end" size={11}>GPU</Label>
        <rect x={L} y={138} width={span} height={20} fill={palette.sunken} rx={3} />
        <rect x={L} y={164} width={span} height={20} fill={palette.sunken} rx={3} />
        <rect x={X(0)} y={138} width={X(graphLaunch) - X(0)} height={20} rx={3} fill={palette.blue} fillOpacity={0.6} stroke={palette.blue} />
        {row(graph.gpu, 164, "clay", gShift)}
        <Label x={X(graph.total + gShift)} y={200} anchor="start" size={11} tone="ink"> done at {us(graph.total + gShift)}</Label>
        <Label x={W - 14} y={224} anchor="end" size={11}>18 kernels; run times are illustrative</Label>
      </Svg>
      <div className="mt-3 flex items-center gap-3">{btn}<span className="text-sm text-muted">replays both timelines in time order</span></div>
      <div className="mt-3 space-y-2">
        <Slider label="CPU cost per launch" value={cpuCost} min={1} max={30} onChange={setCpuCost} format={(v) => `${v} µs`} />
      </div>
      <Stats items={[["Kernel work", us(work)], ["Eager", us(eager.total)], ["Graph", us(graph.total + gShift)], ["Speed-up", `${(eager.total / (graph.total + gShift)).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Graphs are frozen: one graph per batch size, pad up to the next.
 * ------------------------------------------------------------------------- */
const CAPTURED = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256];
function PadToGraph() {
  const [b, setB] = useState(37);
  const g = CAPTURED.find((c) => c >= b);
  const W = 640, L = 20, span = 600;
  const X = (v: number) => +(L + (Math.log2(v) / Math.log2(320)) * span).toFixed(1);
  const pad = g ? g - b : 0;
  return (
    <div>
      <Svg w={W} h={160} label="Captured batch sizes on a scale, with the live batch size snapping up to the next captured graph">
        <line x1={L} x2={L + span} y1={70} y2={70} stroke={palette.line} strokeWidth={1.5} />
        {CAPTURED.map((c) => (
          <g key={c}>
            <motion.circle cx={X(c)} cy={70} r={c === g ? 9 : 6} initial={false} animate={{ fill: c === g ? palette.plum : palette.card }} stroke={palette.plum} strokeWidth={1.5} />
            <Label x={X(c)} y={96} size={11} tone={c === g ? "plum" : "muted"} bold={c === g}>{c}</Label>
          </g>
        ))}
        <Label x={L} y={20} anchor="start" size={11} tone="plum" bold>circles = batch sizes captured as graphs at startup (log scale)</Label>
        <motion.g initial={false} animate={{ x: X(b) }} transition={{ duration: 0.25 }}>
          <path d="M 0 40 L -6 30 L 6 30 Z" fill={palette.clay} />
          <text x={0} y={54} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.clay}>{b}</text>
        </motion.g>
        <Label x={W / 2} y={132} size={13} tone="ink" bold>
          {g ? `${b} live requests → replay the batch-${g} graph with ${pad} empty slot${pad === 1 ? "" : "s"}` : `${b} requests: larger than any graph → run eagerly`}
        </Label>
        <Label x={W / 2} y={152} size={11}>padding slots do real (wasted) math, but cost almost nothing while decode is memory-bound</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Live batch size" value={b} min={1} max={300} onChange={setB} />
      </div>
      <Stats items={[["Graph used", g ? `batch ${g}` : "none (eager)"], ["Padded slots", g ? pad : "–"], ["Slots wasted", g ? `${Math.round((pad / g) * 100)}%` : "–"]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Say you now use the best library kernel for every operation. Is the model as fast as the hardware allows? For decoding one token
        of Llama 3 8B on an H100 the roofline says about 5 ms, because the GPU must read 16 GB of weights at 3.35 TB/s. Yet a plain PyTorch loop can be several
        times slower than that, while the GPU&apos;s memory sits idle most of the time. Nothing is wrong with the kernels. The time is lost <em>between</em> them.
      </p>
      <p>
        This chapter explains where that time goes: what it costs to start a kernel, why decode suffers more than any other workload, and how{" "}
        <strong>CUDA graphs</strong> remove most of the cost by recording a whole step once and replaying it with a single command. You will also see what a
        graph cannot do, and how serving engines work around that.
      </p>

      <h2>A kernel does not start by itself</h2>
      <p>
        Remember that a kernel is a function the CPU asks the GPU to run. The asking is not
        free. Before any SM does any arithmetic, the request travels through several layers of software on the CPU and some hardware on the GPU.
      </p>
      <Figure title="A long walk before the work starts" caption="Step through one launch. Notice that five of the six stages are pure overhead, and for a small decode kernel they take about as long as the real work.">
        <LaunchPath />
      </Figure>
      <p>
        Each stage is cheap on its own, a few microseconds at most. It matters only when the kernel itself is also tiny. A large training matmul runs for
        milliseconds, so a 5 µs launch is a rounding error. A decode-time RMSNorm over 4,096 numbers runs for a few microseconds, so the launch is about half of
        the total.
      </p>
      <Analogy title="The order ticket">
        <p>
          Return to the kitchen from Part A. The chef (the GPU) cooks very fast, but only from written order tickets, and the waiter (the CPU) writes them by
          hand, one per dish. For a banquet roast that takes an hour, nobody notices the minute spent writing its ticket. For a tasting menu of forty tiny
          dishes that each take thirty seconds, the chef spends most of the evening waiting for the next ticket. The fix in a real kitchen is a printed set
          menu: hand over one card and the chef cooks the whole sequence without waiting. That card is a CUDA graph.
        </p>
      </Analogy>

      <h2>When the launch cost hides, and when it shows</h2>
      <p>
        There is one saving grace, which you met in <em>Threads, blocks and grids</em>: launches are asynchronous. The CPU puts kernels in the stream&apos;s queue
        and does not wait for them. So as long as the CPU adds launches faster than the GPU finishes kernels, the queue never empties and the launch cost is completely hidden.
      </p>
      <Figure title="The CPU must stay ahead" caption="Set the kernel time to 8 µs and the CPU cost to 5 µs: the CPU stays ahead and the GPU is busy. Now raise the CPU cost above the kernel time and watch gaps open. Finally switch to 'wait after every kernel'.">
        <Race />
      </Figure>
      <p>
        The rule is simple: <strong>the GPU is fed when the CPU&apos;s cost per launch is smaller than the GPU&apos;s time per kernel</strong>. When it is not, the
        GPU finishes each kernel and then waits for the next order. This state is called being <strong>launch-bound</strong> or{" "}
        <Term tip="The program is slow because the CPU cannot issue work fast enough, not because the GPU is slow. A GPU trace shows short kernels separated by idle gaps.">CPU-bound</Term>.
      </p>
      <p>
        The second mode in the figure shows the worst case. Any operation that needs a result back on the CPU (printing a value, calling <code>.item()</code>{" "}
        in PyTorch, checking whether the model emitted an end-of-sequence token, or an explicit <code>cudaStreamSynchronize</code>) forces the CPU to wait until
        the queue drains. After that, the next launch starts from an empty queue and its full latency is exposed again.
      </p>
      <p>NVIDIA measured exactly these three situations in its introduction to CUDA graphs, with a tiny kernel that runs for 2.9 µs on a V100:</p>
      <Figure title="Waiting after every launch costs the most" caption="Average time per kernel for a 2.9 µs kernel launched 20 times per step (NVIDIA, V100, CUDA 10.1). Synchronizing after each launch more than triples the cost; a graph gets closest to the kernel's own run time.">
        <Bars format={(v) => `${v} µs`} items={[
          { label: "Kernel run time alone", value: 2.9, tone: "sage" },
          { label: "Launch + synchronize after every kernel", value: 9.6, tone: "ochre", note: "the queue is always empty, so every launch's latency is exposed" },
          { label: "Launch all 20, synchronize once per step", value: 3.8, tone: "blue" },
          { label: "The same 20 kernels as one CUDA graph", value: 3.4, tone: "clay" },
        ]} />
      </Figure>

      <h2>Why decode is the worst case</h2>
      <p>
        Remember from <em>Prefill vs decode</em> that decode processes one new token per sequence per step. Every layer still runs all its operations: two
        normalizations, the Q/K/V projection, rotary position embedding, writing the new key and value into the KV cache, attention, the output projection, the
        MLP&apos;s up, activation and down steps, and two residual additions. That is around a dozen kernels per layer, so roughly 400 kernels for a 32-layer model,{" "}
        <em>for every single token</em>.
      </p>
      <p>
        The big matmuls in that list take tens of microseconds each, which is comfortably longer than a launch. But about half the kernels are small
        element-wise or normalization operations on 4,096 numbers, which finish in a few microseconds. The CPU must still pay its full price for each one. Add it
        up and the CPU&apos;s total launch time per token can match or exceed the GPU&apos;s total work time.
      </p>
      <Figure title="A faster GPU exposes a slow CPU" caption="A per-token budget. Start with 8B on an H100 at 10 µs per launch, then switch to B200: the GPU gets faster but the CPU does not, so the step becomes CPU-bound. Then try 70B split over 8 GPUs. Kernel counts and costs are illustrative.">
        <DecodeBudget />
      </Figure>
      <p>Three things to learn from that calculator, and all three point the same way:</p>
      <ul>
        <li><strong>Faster GPUs make it worse.</strong> A B200 reads the weights more than twice as fast as an H100, but the CPU writes launch commands at the same speed. Every hardware generation shrinks the GPU bar and leaves the CPU bar alone.</li>
        <li><strong>Splitting a model across GPUs makes it worse.</strong> Big models can be sliced over 8 GPUs (Part E shows how). Each GPU reads only an eighth of the weights, but it still runs every layer, plus extra communication kernels. Less work per kernel, same number of kernels.</li>
        <li><strong>Small batches make it worse.</strong> At batch size 1 every kernel does the least possible work. Batching more users makes each kernel longer while the launch count stays the same.</li>
      </ul>
      <p>
        This is not a theoretical worry. In the PyTorch team&apos;s <em>gpt-fast</em> write-up, plain eager PyTorch decoded Llama-7B on an A100 at 25.5
        tokens per second, and a trace showed the run was dominated by CPU overhead. Compiling the decode step and running it as a CUDA graph raised that to
        107 tokens per second, a 4× gain without changing a single matmul.
      </p>

      <h2>The fix: record once, replay many times</h2>
      <p>
        The idea of a CUDA graph is to stop describing the same work every step. A decode step for a given batch size launches the same kernels, with the same
        grid sizes, reading and writing the same buffers, every time. So you describe it <strong>once</strong>, let the driver turn the description into
        ready-made commands, and from then on send a single &ldquo;run that again&rdquo; per step.
      </p>
      <p>
        A <strong>CUDA graph</strong> is a set of <strong>nodes</strong> (kernel launches, memory copies, memsets) and <strong>edges</strong> (&ldquo;this must
        finish before that starts&rdquo;). The easiest way to build one is <strong>stream capture</strong>: run your normal code once while the stream is in
        recording mode.
      </p>
      <Figure title="Record once, replay with one launch" caption="Step through capture and replay. Notice that the GPU runs nothing until step 5, and that from then on the CPU's job per token is one launch plus one small copy.">
        <CaptureReplay />
      </Figure>
      <Code title="decode_graph.cu: capture one decode step, replay it per token">{`
cudaGraph_t graph;
cudaGraphExec_t step;

// 1. Record: launches go into the graph, nothing runs.
cudaStreamBeginCapture(stream, cudaStreamCaptureModeGlobal);
for (int l = 0; l < 32; ++l) {
    rmsnorm<<<1, 1024, 0, stream>>>(x, norm_w[l], h);
    gemv<<<grid_qkv, 256, 0, stream>>>(w_qkv[l], h, qkv);
    // ... rope, attention, o_proj, MLP: about a dozen launches per layer
}
lm_head<<<grid_vocab, 256, 0, stream>>>(w_out, x, logits);
cudaStreamEndCapture(stream, &graph);

// 2. Check and pre-build once.
cudaGraphInstantiate(&step, graph, 0);

// 3. Every token: write the input where the graph expects it, replay.
for (int t = 0; t < max_tokens; ++t) {
    cudaMemcpyAsync(d_token, &next_token, sizeof(int),
                    cudaMemcpyHostToDevice, stream);
    cudaGraphLaunch(step, stream);
    // ... copy the sampled token back, check for end of sequence
}`}</Code>
      <p>
        Notice the arguments. Every kernel in the graph was recorded with specific device addresses (<code>x</code>, <code>h</code>, <code>qkv</code>…). The
        graph does not remember the <em>values</em> in those buffers, only <em>where</em> they are. So feeding a new token means writing it into the same
        buffer the graph reads, not handing the graph a new one. PyTorch wraps the same pattern:
      </p>
      <Code title="the same idea in PyTorch">{`
g = torch.cuda.CUDAGraph()
static_tok = torch.zeros(batch, dtype=torch.long, device="cuda")

# (warm up a few eager steps on a side stream first, so lazy setup is done)
with torch.cuda.graph(g):
    static_logits = model.decode_step(static_tok)   # recorded, not run

for t in range(max_tokens):
    static_tok.copy_(next_tok)   # new data, same address
    g.replay()                   # one launch for ~400 kernels
    next_tok = sample(static_logits)`}</Code>
      <p>
        In practice you rarely write either by hand. PyTorch&apos;s compiler, <code>torch.compile(mode=&quot;reduce-overhead&quot;)</code>, captures graphs for you, and serving engines
        such as vLLM, SGLang and TensorRT-LLM capture their decode step as graphs at startup.
      </p>
      <Figure title="A graph no longer cares how slow the CPU is" caption="Press Play to watch the same short step run both ways. Then push the CPU cost up: the eager timeline stretches, the graph timeline does not move.">
        <EagerVsGraph />
      </Figure>
      <p>
        With the graph, the GPU-side gaps between kernels also shrink. The front end already has the entire chain, so it can start each kernel the moment its
        predecessor finishes. NVIDIA reports that recent CUDA versions launch a straight-line graph in roughly constant CPU time, a couple of microseconds,
        whether it has 10 nodes or several hundred.
      </p>
      <Picture>
        <p>
          Picture two queues feeding the GPU. Without graphs, the CPU drops in one ticket at a time, and whenever it falls behind, the GPU stares at an empty
          queue. With a graph, the CPU drops in a single thick booklet that already contains every ticket for the step, and the GPU flips through it at its
          own pace. The work in the booklet is identical; only the handing-over changed.
        </p>
      </Picture>
      <Callout>
        Launch overhead is a fixed cost per kernel, so it hurts most when kernels are short: decode, small batches, small models, fast GPUs, and models split
        across many GPUs. CUDA graphs turn hundreds of per-kernel costs into one per step.
      </Callout>

      <h2>What a graph freezes</h2>
      <p>
        A graph is fast because it is fixed. Everything that was decided on the CPU during capture is baked in, and that sets the rules for what you may
        capture:
      </p>
      <DataTable
        head={["Frozen at capture", "What breaks if it changes", "How engines cope"]}
        rows={[
          ["Grid sizes and tensor shapes", "A different batch size needs different grids", "Capture one graph per batch size; pad up to the nearest"],
          ["Memory addresses", "New tensors at new addresses are invisible to the graph", "Static input/output buffers; copy data in and out"],
          ["CPU-side decisions", "Python if/else is evaluated once, during capture", "Keep control flow on the GPU, or outside the graph"],
          ["No synchronization inside", "A sync or a copy to the CPU during capture is an error", "Sync only between replays"],
        ]}
      />
      <p>
        The first row is the one you notice most. A serving engine has a different number of active requests at each step. Capturing every possible batch
        size would take too long and too much memory, so engines capture a list of sizes at startup and pad the live batch up to the nearest one. Above the
        largest captured size, kernels are long enough that launch overhead no longer matters, and the engine runs eagerly.
      </p>
      <Figure title="Round up to the nearest saved size" caption="Drag the live batch size. It snaps up to the next captured graph; the gap is padding. Above the largest size the engine falls back to eager launches. The list of sizes is an example; engines let you configure it.">
        <PadToGraph />
      </Figure>
      <p>
        Padding looks wasteful, but remember from <em>Why decode is memory-bound</em> that decode time is set by reading the weights, which happens once no matter
        how many rows the batch has. Running 40 rows instead of 37 adds almost no time. The real costs of graphs are elsewhere: each captured graph holds its
        own copies of the intermediate buffers, so dozens of sizes cost GPU memory, and capturing them all adds seconds to startup.
      </p>
      <h2>The other fix: fewer kernels</h2>
      <p>
        Graphs shrink the cost per kernel. <em>Fusion</em>, which you met in <em>Models as computational graphs</em>, shrinks the number of kernels: an
        RMSNorm folded into the residual add before it, or the activation folded into the matmul that produces its input, removes a launch and a round trip
        through memory at the same time. Real engines do both. The extreme version, a single persistent &ldquo;megakernel&rdquo; that runs the whole forward
        pass, removes launches entirely, at the price of being very hard to write.
      </p>

      <Figure title="Fewer kernels, fewer gaps" caption="Switch to the fused version. Two launches disappear."><FewerLaunches /></Figure>
      <Callout kind="warn" title="Common surprises">
        A graph captured before warm-up can record one-off work such as memory allocation or library autotuning, so warm up first. Random number generation,
        dynamic shapes (like a KV cache that grows by concatenation) and any <code>.item()</code> call break capture or force a fallback to eager mode. And a
        graph does nothing for long kernels: if your trace shows no gaps, the problem is elsewhere.
      </Callout>

      <Quiz
        q="A decode step launches 400 kernels. On GPU A each step's work takes 6 ms; on GPU B, which has twice the memory bandwidth, it takes 3 ms. The CPU needs 10 µs per launch. Without graphs, how much faster is B than A?"
        choices={["2× faster", "About 1.5× faster", "No faster at all", "Slower"]}
        answer={1}
        explain="Launching takes 400 × 10 µs = 4 ms per step. On A the GPU work (6 ms) is longer, so a step takes about 6 ms. On B the CPU's 4 ms is now the bottleneck, so a step takes about 4 ms, not 3. 6 ÷ 4 = 1.5×. A CUDA graph would let B reach its full 2×."
      />
      <Quiz
        q="You capture a decode step as a CUDA graph. On the next token you allocate a fresh input tensor, fill it with the new token ids and replay the graph. What happens?"
        choices={["The graph uses the new tensor", "The graph reads the old buffer, so it decodes from the wrong input", "CUDA raises an error", "The graph re-captures itself"]}
        answer={1}
        explain="The graph recorded device addresses, not tensors. Replaying it reads whatever sits at the old address. That is why graph code keeps static buffers and copies new data into them before each replay."
      />

      <Recap items={[
        <>Every kernel launch costs a few microseconds of CPU and GPU overhead before any arithmetic happens; in eager PyTorch the framework adds more.</>,
        <>Launches are asynchronous, so overhead hides as long as the CPU stays ahead of the GPU; a synchronization empties the queue and exposes it.</>,
        <>Decode runs hundreds of short kernels per token, so it is easily launch-bound, and faster GPUs, splitting a model over several GPUs and small batches make this worse.</>,
        <>A CUDA graph records a step's launches once and replays them with one call, removing nearly all per-kernel CPU cost.</>,
        <>Graphs freeze shapes and addresses: engines capture one graph per batch size, pad up to it, and copy inputs into static buffers.</>,
      ]} />
      <p>Next: <em>Profiling with Nsight</em>, because before you fix a slow run you must see whether the time goes into the gaps or into the kernels.</p>
    </>
  );
}
