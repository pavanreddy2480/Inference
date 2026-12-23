"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Box, Label, DataTable, Tex, palette, fmt, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* ----------------------------------------------------------------------------
 * Chip data. Bandwidth, memory and power from NVIDIA datasheets / product pages.
 * fp16: dense FP16 tensor throughput in TFLOP/s (approximate for the Jetsons; see text).
 * ------------------------------------------------------------------------- */
type Chip = {
  id: string; name: string; short: string; sms: number; fp16: number; mem: number; bw: number;
  bus: number; rate: number; memType: string; watts: number; wattsText: string; tone: Tone;
};
const CHIPS: Chip[] = [
  { id: "nano", name: "Jetson Orin Nano Super", short: "Orin Nano", sms: 8, fp16: 17, mem: 8, bw: 102, bus: 128, rate: 6.4, memType: "LPDDR5", watts: 25, wattsText: "7–25 W", tone: "sage" },
  { id: "agx", name: "Jetson AGX Orin 64GB", short: "AGX Orin", sms: 16, fp16: 42, mem: 64, bw: 204.8, bus: 256, rate: 6.4, memType: "LPDDR5", watts: 60, wattsText: "15–60 W", tone: "teal" },
  { id: "l4", name: "NVIDIA L4", short: "L4", sms: 58, fp16: 121, mem: 24, bw: 300, bus: 192, rate: 12.5, memType: "GDDR6", watts: 72, wattsText: "72 W", tone: "blue" },
  { id: "h100", name: "H100 SXM", short: "H100", sms: 132, fp16: 989, mem: 80, bw: 3350, bus: 5120, rate: 5.23, memType: "HBM3", watts: 700, wattsText: "up to 700 W", tone: "clay" },
];

const tps = (v: number) => (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2));

/* ----------------------------------------------------------------------------
 * 1. Same blueprint, different count: SMs drawn as squares.
 * ------------------------------------------------------------------------- */
function SmCount() {
  const [id, setId] = useState("agx");
  const c = CHIPS.find((x) => x.id === id)!;
  const cols = 22, cell = 24;
  return (
    <div>
      <Choice value={id} onChange={setId} options={CHIPS.map((x) => ({ value: x.id, label: x.short }))} />
      <Svg w={600} h={200} label="A grid of 132 squares, one per streaming multiprocessor; the chosen chip lights up as many as it has">
        {Array.from({ length: 132 }).map((_, i) => {
          const on = i < c.sms;
          return (
            <motion.rect key={i} x={36 + (i % cols) * cell} y={14 + Math.floor(i / cols) * cell} width={cell - 5} height={cell - 5} rx={4}
              initial={false} animate={{ fill: on ? palette[c.tone] : palette.sunken, fillOpacity: on ? 0.6 : 1 }}
              transition={{ duration: 0.25, delay: on ? Math.min(i, 60) * 0.006 : 0 }} stroke={palette.line} strokeWidth={0.6} />
          );
        })}
        <Label x={300} y={180} size={13} tone="ink" bold>{c.name}: {c.sms} SMs lit, out of the 132 an H100 has</Label>
      </Svg>
      <Stats items={[["Dense FP16", `≈ ${c.fp16} TFLOP/s`], ["Memory", `${c.mem} GB ${c.memType}`], ["Bandwidth", c.bw >= 1000 ? `${(c.bw / 1000).toFixed(2)} TB/s` : `${c.bw} GB/s`], ["Power", c.wattsText]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Bandwidth = bus width × data rate.
 * ------------------------------------------------------------------------- */
function BusWidth() {
  const [bus, setBus] = useState(128);
  const [rate, setRate] = useState(6.4);
  const bw = (bus * rate) / 8; // GB/s
  const lanes = Math.min(64, Math.round(bus / 16));
  const preset = (c: Chip) => { setBus(c.bus); setRate(c.rate); };
  return (
    <div>
      <div className="flex flex-wrap gap-2 text-sm">
        {CHIPS.map((c) => (
          <button key={c.id} onClick={() => preset(c)} className="min-h-9 cursor-pointer rounded-full bg-sunken px-4 py-1.5 font-sans text-[0.92rem] font-medium text-ink transition hover:bg-hover">{c.short} ({c.memType})</button>
        ))}
      </div>
      <Svg w={620} h={190} label="Wires between the memory chips and the processor; more wires or a faster rate per wire give more bandwidth">
        <rect x={20} y={40} width={120} height={110} rx={10} fill={palette.blue} fillOpacity={0.12} stroke={palette.blue} strokeWidth={1.5} />
        <Label x={80} y={92} size={13} tone="ink" bold>Memory</Label>
        <Label x={80} y={110} size={11}>DRAM chips</Label>
        <rect x={480} y={40} width={120} height={110} rx={10} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} strokeWidth={1.5} />
        <Label x={540} y={92} size={13} tone="ink" bold>GPU</Label>
        <Label x={540} y={110} size={11}>SMs + L2</Label>
        {Array.from({ length: lanes }).map((_, i) => {
          const y = 46 + ((i + 0.5) * 98) / lanes;
          return <motion.line key={`${lanes}-${i}`} x1={140} x2={480} y1={y} y2={y} stroke={palette.ochre} strokeWidth={Math.max(0.8, Math.min(3, 30 / lanes))}
            initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, delay: i * 0.004 }} />;
        })}
        <Label x={310} y={24} size={11} tone="ochre">{rate.toFixed(1)} Gbit/s per wire</Label>
        <Label x={310} y={178} size={12} tone="ink">{bus.toLocaleString("en-US")} data wires (each line here is {bus > 1024 ? "80" : "16"} wires)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Bus width (bits)" value={Math.log2(bus)} min={6} max={13} step={0.0625} onChange={(v) => setBus(Math.round(2 ** v / 16) * 16)} format={() => `${bus}-bit`} />
        <Slider label="Data rate per wire" value={rate} min={2} max={24} step={0.1} onChange={setRate} format={(v) => `${v.toFixed(1)} Gb/s`} />
      </div>
      <Stats items={[["Bandwidth = width × rate ÷ 8", bw >= 1000 ? `${(bw / 1000).toFixed(2)} TB/s` : `${bw.toFixed(1)} GB/s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Discrete GPU vs unified memory: where the weights travel.
 * ------------------------------------------------------------------------- */
function Unified() {
  const steps = [
    { title: "Discrete GPU: two separate memories", text: <>A server or desktop GPU has its own memory (HBM or GDDR) on the card. The CPU has its own DRAM on the motherboard. A PCIe link joins them.</> },
    { title: "Load: weights cross PCIe once", text: <>The model file is read into CPU memory and then copied over PCIe (about 32 GB/s each way for PCIe 4.0 x16) into GPU memory. Slow, but it happens once at startup.</> },
    { title: "Run: the GPU reads its own fast memory", text: <>Every token, the GPU re-reads the weights from its own memory at full speed. The CPU memory and PCIe sit idle.</> },
    { title: "Jetson: one pool, shared by everyone", text: <>On a Jetson the CPU, GPU, video encoders and camera pipeline all sit on one chip and share one LPDDR5 pool. There is nothing to copy: the GPU reads the weights where the CPU put them.</> },
    { title: "The catch: everyone shares the bandwidth too", text: <>The same 8 GB and 102 GB/s also serve the operating system, the camera frames and your app. If the camera pipeline streams 10 GB/s, the model gets that much less.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const discrete = s < 3;
      return (
        <Svg w={640} h={230} label="Discrete GPU with two memories joined by PCIe, versus a Jetson with one shared memory pool">
          {discrete ? (
            <g>
              <Box x={20} y={30} w={170} h={70} label="CPU" sub="few cores" tone="blue" fill />
              <Box x={20} y={130} w={170} h={70} label="System DRAM" sub="e.g. 64 GB DDR5" tone="blue" />
              <Box x={430} y={30} w={190} h={70} label="GPU" sub="132 SMs" tone="clay" fill />
              <Box x={430} y={130} w={190} h={70} label="GPU memory" sub="80 GB HBM3, 3.35 TB/s" tone="clay" />
              <line x1={105} y1={100} x2={105} y2={130} stroke={palette.muted} strokeWidth={2} />
              <motion.line x1={525} y1={100} x2={525} y2={130} stroke={palette.ochre} initial={false} animate={{ strokeWidth: s === 2 ? 7 : 2 }} />
              <rect x={190} y={52} width={240} height={26} rx={6} fill={palette.sunken} stroke={palette.line} />
              <Label x={310} y={70} size={12} tone="ink">PCIe link ≈ 32 GB/s</Label>
              {s === 1 && <motion.circle key="p1" r={8} fill={palette.ochre} initial={{ cx: 105, cy: 165 }} animate={{ cx: [105, 105, 310, 525, 525], cy: [165, 65, 65, 65, 165] }} transition={{ duration: 1.6 }} />}
              {s === 2 && <motion.circle key="p2" r={8} fill={palette.ochre} initial={{ cx: 525, cy: 165 }} animate={{ cy: [165, 70, 165, 70] }} transition={{ duration: 1.6 }} />}
              <Label x={310} y={222} size={12} tone={s === 2 ? "clay" : "muted"}>{s === 2 ? "per token: GPU ⇄ its own memory, nothing crosses PCIe" : s === 1 ? "startup: file → DRAM → PCIe → GPU memory" : "two memories, two address spaces"}</Label>
            </g>
          ) : (
            <g>
              <rect x={20} y={20} width={600} height={90} rx={12} fill={palette.card} stroke={palette.plum} strokeWidth={1.5} />
              <Label x={36} y={40} anchor="start" size={12} tone="plum" bold>One chip (system-on-chip)</Label>
              <Box x={40} y={50} w={120} h={48} label="CPU" sub="6 Arm cores" tone="blue" fill />
              <Box x={180} y={50} w={150} h={48} label="GPU" sub="8 SMs" tone="clay" fill />
              <Box x={350} y={50} w={120} h={48} label="Video / ISP" sub="camera" tone="teal" fill />
              <Box x={490} y={50} w={110} h={48} label="DLA / OS" tone="line" fill />
              <rect x={20} y={140} width={600} height={60} rx={12} fill={palette.blue} fillOpacity={0.1} stroke={palette.blue} strokeWidth={1.5} />
              <Label x={320} y={166} size={13} tone="ink" bold>8 GB LPDDR5, 102 GB/s, shared</Label>
              <Label x={320} y={186} size={11}>{s === 4 ? "OS ≈ 1.5 GB · camera buffers · app · model weights · KV cache" : "weights live here once; CPU and GPU both see them"}</Label>
              {[100, 255, 410, 545].map((x, i) => (
                <motion.line key={x} x1={x} x2={x} y1={98} y2={140} stroke={palette.ochre} initial={false}
                  animate={{ strokeWidth: s === 4 ? 4 : i === 1 ? 4 : 1.5, opacity: s === 4 || i === 1 ? 1 : 0.35 }} />
              ))}
              <Label x={320} y={222} size={12} tone={s === 4 ? "ochre" : "sage"}>{s === 4 ? "every unit pulls from the same 102 GB/s" : "no copy step: zero-copy between CPU and GPU"}</Label>
            </g>
          )}
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 4. Decode speed bound and fit, for each chip.
 * ------------------------------------------------------------------------- */
function DecodeBound() {
  const [params, setParams] = useState(8);
  const [bits, setBits] = useState(4.5);
  const [ctx, setCtx] = useState(4);
  const wBytes = params * 1e9 * (bits / 8);
  const kvPerTok = params <= 8 ? 131072 : params <= 14 ? 196608 : 327680; // FP16 KV, Llama-3-like GQA
  const kvBytes = ctx * 1024 * kvPerTok;
  const total = wBytes + kvBytes;
  const W = 620, rowH = 44, L = 150, BW = 300;
  const best = 3350e9 / total;
  return (
    <div>
      <Svg w={W} h={CHIPS.length * rowH + 16} label="Upper bound on single-user decode tokens per second for each chip, or 'does not fit'">
        {CHIPS.map((c, i) => {
          const usable = c.mem * 1e9 * (c.id === "nano" ? 0.75 : c.id === "agx" ? 0.85 : 0.92);
          const fits = total <= usable;
          const t = (c.bw * 1e9) / total;
          const w = fits ? Math.max(4, (Math.log10(t) + 0.3) / (Math.log10(best) + 0.3) * BW) : 0;
          return (
            <g key={c.id}>
              <Label x={L - 10} y={i * rowH + 30} anchor="end" size={12} tone="ink">{c.name}</Label>
              <rect x={L} y={i * rowH + 12} width={BW} height={26} rx={6} fill={palette.sunken} />
              <motion.rect x={L} y={i * rowH + 12} height={26} rx={6} fill={fits ? palette[c.tone] : palette.line} fillOpacity={0.6} initial={false} animate={{ width: w }} />
              <Label x={fits ? L + w + 8 : L + 8} y={i * rowH + 30} anchor="start" size={12} tone={fits ? "ink" : "clay"} bold>
                {fits ? `≤ ${tps(t)} tok/s` : `does not fit (${fmt(total, "B")} > ~${fmt(usable, "B")} free)`}
              </Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Model parameters" value={params} min={1} max={70} onChange={setParams} format={(v) => `${v}B`} />
        <Slider label="Bits per weight" value={bits} min={2.5} max={16} step={0.5} onChange={setBits} format={(v) => `${v}`} />
        <Slider label="Context (KV cache)" value={ctx} min={0} max={32} onChange={setCtx} format={(v) => `${v}K tokens`} />
      </div>
      <Stats items={[["Weights", fmt(wBytes, "B")], ["KV cache (FP16)", fmt(kvBytes, "B")], ["Read per token", fmt(total, "B")]]} />
      <p className="mt-2 text-center text-xs text-muted">Bound = bandwidth ÷ bytes read per token (batch 1). Bars use a log scale. Free memory assumes the OS and runtime keep some (more on a Jetson, which shares its pool). Real speeds land at roughly 60–85% of the bound.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Prefill: time to first token is compute-bound.
 * ------------------------------------------------------------------------- */
function Prefill() {
  const [prompt, setPrompt] = useState(2000);
  const [eff, setEff] = useState(50);
  const params = 8e9;
  const flops = 2 * params * prompt;
  const rows = CHIPS.map((c) => ({ c, t: flops / (c.fp16 * 1e12 * (eff / 100)) }));
  const maxT = Math.max(...rows.map((r) => r.t));
  const W = 620, L = 150, BW = 330;
  const fmtS = (s: number) => (s >= 1 ? `${s.toFixed(1)} s` : `${(s * 1000).toFixed(0)} ms`);
  return (
    <div>
      <Svg w={W} h={CHIPS.length * 44 + 16} label="Time to process the prompt (prefill) on each chip, set by compute">
        {rows.map(({ c, t }, i) => {
          const w = Math.max(3, (t / maxT) * BW);
          return (
            <g key={c.id}>
              <Label x={L - 10} y={i * 44 + 30} anchor="end" size={12} tone="ink">{c.name}</Label>
              <rect x={L} y={i * 44 + 12} width={BW} height={26} rx={6} fill={palette.sunken} />
              <motion.rect x={L} y={i * 44 + 12} height={26} rx={6} fill={palette[c.tone]} fillOpacity={0.6} initial={false} animate={{ width: w }} />
              <Label x={L + w + 8} y={i * 44 + 30} anchor="start" size={12} tone="ink" bold>{fmtS(t)}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Prompt length" value={prompt} min={100} max={16000} step={100} onChange={setPrompt} format={(v) => `${v.toLocaleString("en-US")} tok`} />
        <Slider label="Share of peak reached" value={eff} min={20} max={80} step={5} onChange={setEff} format={(v) => `${v}%`} />
      </div>
      <Stats items={[["Prefill work (8B model)", `${fmt(flops, "FLOP")}`], ["H100 vs Orin Nano", `${(989 / 17).toFixed(0)}× faster`]]} />
      <p className="mt-2 text-center text-xs text-muted">Time ≈ 2 × parameters × prompt tokens ÷ (dense FP16 peak × share reached). Attention FLOPs ignored. Jetson peaks are approximate.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Energy per token vs batch size.
 * ------------------------------------------------------------------------- */
function Energy() {
  const [lb, setLb] = useState(0);
  const B = 2 ** lb;
  const wBytes = 4.5e9; // 8B model at about 4.5 bits per weight
  const rows = CHIPS.map((c) => {
    const tMem = wBytes / (c.bw * 1e9);
    const tCmp = (2 * 8e9 * B) / (c.fp16 * 1e12 * 0.5);
    const step = Math.max(tMem, tCmp);
    const tokS = B / step;
    const j = (c.watts * step) / B;
    return { c, tokS, j, bound: tCmp > tMem ? "compute" : "memory" };
  });
  const lo = Math.log10(0.001), hi = Math.log10(5);
  const W = 620, L = 150, BW = 300;
  const x = (j: number) => Math.max(4, ((Math.log10(j) - lo) / (hi - lo)) * BW);
  return (
    <div>
      <Svg w={W} h={CHIPS.length * 44 + 16} label="Energy per generated token for each chip at the chosen batch size">
        {rows.map(({ c, j, tokS, bound }, i) => (
          <g key={c.id}>
            <Label x={L - 10} y={i * 44 + 30} anchor="end" size={12} tone="ink">{c.name}</Label>
            <rect x={L} y={i * 44 + 12} width={BW} height={26} rx={6} fill={palette.sunken} />
            <motion.rect x={L} y={i * 44 + 12} height={26} rx={6} fill={palette[c.tone]} fillOpacity={0.6} initial={false} animate={{ width: x(j) }} />
            <Label x={L + x(j) + 8} y={i * 44 + 24} anchor="start" size={12} tone="ink" bold>{j >= 0.1 ? j.toFixed(2) : (j * 1000).toFixed(0) + " m"}J/token</Label>
            <Label x={L + x(j) + 8} y={i * 44 + 38} anchor="start" size={11}>{fmt(tokS)} tok/s total, {bound}-bound</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3"><Slider label="Users batched together" value={lb} min={0} max={8} onChange={setLb} format={() => `${B}`} /></div>
      <p className="mt-2 text-center text-xs text-muted">Rough model: 8B weights at about 4.5 bits (4.5 GB), each chip at its full rated power, compute at 50% of peak, KV traffic ignored. Log scale. Illustrative, not measured.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now have a whole box of ways to make a model cheaper, and a way to check that it is still good. This last lesson of the part uses that box in the place that
        needs it most: a small device of your own.
      </p>
      <p>
        A <Term tip="NVIDIA's family of small computer modules for robots, drones and cameras. Each puts Arm CPU cores, an NVIDIA GPU and memory on one board.">Jetson</Term> module
        is about the size of a credit card and runs on the power of a phone charger. An H100 is a 700-watt slab that needs a server, fans and a datacenter. Yet both run the same
        CUDA code, and both GPUs are built from the same blocks you met in <em>SIMT, warps and SMs</em>: streaming multiprocessors (SMs), Tensor Cores, an L2 cache and a memory system.
      </p>
      <p>
        In this chapter we compare edge GPUs with cloud GPUs part by part, and ask one practical question:
        which models can run where, and how fast? By the end you will be able to look at a spec sheet and predict both answers in your head.
      </p>

      <h2>Same blueprint, different size</h2>
      <p>
        The simplest difference is count. An H100 has 132 SMs. The Jetson Orin chips use the same Ampere-generation SM design as the A100 but have only 8 or 16 of them, and they
        clock lower to save power. Everything else scales down with them: fewer Tensor Cores, a smaller L2, a narrower memory bus.
      </p>

      <Picture3D scene="devices" title="The same idea in four sizes" caption="All four are drawn at about the same scale." />
      <Figure title="A smaller chip has fewer cores and slower memory" caption="Pick a chip. Each square is one SM, the unit you met in How a GPU is built. Notice how the memory bandwidth tile shrinks even faster than the SM count.">
        <SmCount />
      </Figure>
      <p>
        From the Orin Nano to the H100, compute grows about 58× (17 to 989 TFLOP/s), but bandwidth grows about 33× (102 GB/s to 3.35 TB/s), and power grows about 28×. Keep the
        bandwidth number in mind: from <em>Why decode is memory-bound</em> you know it is the one that sets the speed of generating text.
      </p>

      <h2>Feeding the chip: LPDDR, GDDR and HBM</h2>
      <p>
        Why is edge bandwidth so much lower? Memory bandwidth is not magic; it is wires times speed. A memory bus is a set of parallel data wires between the DRAM chips and the processor.
        Each wire carries a certain number of bits per second, so:
      </p>
      <Tex block>{"\\text{bandwidth (bytes/s)} = \\frac{\\text{bus width (bits)} \\times \\text{data rate per wire (bits/s)}}{8}"}</Tex>
      <p>
        For the Orin Nano Super: 128 wires × 6.4 Gbit/s ÷ 8 = 102.4 GB/s. For the H100: five HBM3 stacks of 1,024 wires each, 5,120 wires at about 5.2 Gbit/s, giving 3.35 TB/s. The three kinds of
        memory make different trade-offs:
      </p>
      <ul>
        <li><strong>LPDDR</strong> (&ldquo;low-power DDR&rdquo;, used in phones, laptops and Jetsons): few wires, modest speed, very low power, cheap per gigabyte, and soldered right next to the chip.</li>
        <li><strong>GDDR</strong> (gaming cards and the L4, a small datacenter card): runs each wire very fast (12–28 Gbit/s) on a medium bus. Fast, but power-hungry per bit.</li>
        <li><strong>HBM</strong> (datacenter GPUs): stacks of DRAM dies placed beside the GPU on a silicon interposer, with thousands of short wires. Huge bandwidth, but expensive and limited in capacity per stack.</li>
      </ul>
      <Figure title="HBM wins with more wires" caption="Click a preset or drag the sliders. Notice that HBM wins by having forty times more wires, not by running them faster: its rate per wire is lower than GDDR6.">
        <BusWidth />
      </Figure>
      <Analogy title="Lanes on a highway">
        <p>
          Bandwidth is like highway capacity: lanes times the speed of each lane. LPDDR is a two-lane country road with a gentle speed limit, cheap to build and frugal on fuel. GDDR is a
          few lanes of autobahn. HBM is a 5,000-lane highway where each lane is merely brisk. The cars (bytes) do not move faster on HBM; there are just far more of them side by side.
        </p>
      </Analogy>

      <h2>One pool of memory, shared by everyone</h2>
      <p>
        The second difference is where the memory lives. A server GPU is a separate card with its own memory, joined to the CPU by a PCIe link. A Jetson is a <Term tip="System-on-chip: CPU, GPU and other units built on one piece of silicon, sharing one memory controller.">system-on-chip</Term>:
        CPU, GPU, video encoders and camera processors share one chip and one pool of LPDDR. This is called <strong>unified memory</strong>, and you will see it again in phones and Macs in the next chapter.
      </p>
      <Figure title="Shared memory removes the copy" caption="Step through. Notice what disappears on the Jetson (the PCIe copy) and what appears (contention: every unit shares the same pool and the same bandwidth).">
        <Unified />
      </Figure>
      <p>
        Unified memory is a gift for small systems: no duplicate copy of the weights, and the CPU can prepare data the GPU reads directly. But it also means the &ldquo;8 GB&rdquo; on
        the box is not 8 GB for your model. The operating system, the display and the camera take their share first, and they also compete for every byte per second.
      </p>

      <h2>What it means for generating tokens</h2>
      <p>
        Now combine the two numbers you have. From <em>Why decode is memory-bound</em>: at batch size 1, every new token reads every weight once (plus the KV cache), so
      </p>
      <Tex block>{"\\text{tokens/s} \\;\\le\\; \\frac{\\text{memory bandwidth}}{\\text{bytes of weights} + \\text{bytes of KV cache}}"}</Tex>
      <p>
        <strong>Worked example.</strong> Llama 3 8B stored at about 4.5 bits per weight is 8.03 × 10⁹ × 4.5 ÷ 8 ≈ 4.5 GB. On the Orin Nano Super: 102 ÷ 4.5 ≈ 23 tokens/s at most. On an H100:
        3,350 ÷ 4.5 ≈ 740 tokens/s. In 16-bit (16 GB) the model does not even load on the Nano. Try it:
      </p>
      <Figure title="It must fit first, then bandwidth sets the speed" caption="Drag the model size, the bits per weight and the context. Two different walls: capacity decides whether the model loads at all (grey bars); bandwidth decides how fast it runs once it does.">
        <DecodeBound />
      </Figure>
      <Callout>
        On the edge, both limits bite at once. Capacity is a hard wall (the model fits or it does not), and bandwidth sets the speed once it fits. Quantization helps with both:
        half the bits means half the bytes to store <em>and</em> half the bytes to read per token. That is why edge inference is almost always quantized inference.
      </Callout>

      <h2>Prefill: where edge compute shows</h2>
      <p>
        Decode is not the whole story. Before the first token appears, the model must read your prompt (the prefill from <em>Prefill vs decode</em>). Prefill processes all prompt tokens
        together, so it reuses each weight many times and is <strong>compute-bound</strong>. Here the 58× compute gap shows up directly: it is the time you wait before anything appears on screen.
      </p>
      <Figure title="Long documents make small chips wait" caption="Drag the prompt length. A short question is fine everywhere, but a long document makes the small Jetson wait many seconds before the first word, while the H100 finishes in a blink.">
        <Prefill />
      </Figure>
      <p>
        This is why edge assistants keep prompts short, cache the prompt of a fixed system message (reusing its KV cache across turns), and use small models. A 2,000-token prompt on an 8B model
        is 32 TFLOP of work; at half of its 17 TFLOP/s peak the Nano needs nearly four seconds.
      </p>

      <h2>The power wall, and why the cloud is efficient</h2>
      <p>
        An edge device has a power budget measured in watts, set by its battery or by how much heat a fanless box can shed. Under sustained load, a hot edge chip lowers its clock
        (<Term tip="Lowering clock speed to stay within a temperature or power limit.">thermal throttling</Term>), so real speeds drift below the first-minute numbers.
      </p>
      <p>
        But here is a surprise. For one user, the H100 and the Jetson spend a similar amount of energy per token: the H100 burns 28× the power but runs roughly 30× faster. The cloud&apos;s
        real advantage is <strong>batching</strong>. From <em>Why decode is memory-bound</em>: when 64 users share one pass over the weights, the bytes are read once and used 64 times.
        A single-user device cannot do that.
      </p>
      <Figure title="Batching saves far more energy than a small chip" caption="Drag the batch size from 1 to 256. At batch 1 all chips are within a few times of each other. Batching drives the H100's energy per token down about forty times, until it turns compute-bound; a phone or robot serving one person never gets that discount.">
        <Energy />
      </Figure>
      <Picture>
        <p>
          Picture two kitchens. The datacenter is a huge restaurant kitchen: expensive to run, but it cooks for hundreds at once, so each plate is cheap. The edge device is a camping stove:
          tiny, frugal, always with you, but it only ever cooks for one. You choose the camping stove not because it is cheaper per plate but because it works where the restaurant cannot
          reach: offline, with no network delay, and with your data never leaving the device.
        </p>
      </Picture>

      <h2>Same software, different habits</h2>
      <p>The CUDA and TensorRT stack runs on both, but edge deployments look different:</p>
      <DataTable
        head={["", "Edge (Jetson)", "Cloud (H100)"]}
        rows={[
          ["Typical users per GPU", "one (a robot, a camera, a person)", "tens to hundreds, batched"],
          ["Weights", "INT8 / INT4, often 4-bit", "BF16, FP8, increasingly FP4"],
          ["Shapes", "fixed, compiled ahead of time", "change all the time, as users come and go"],
          ["Scale-out", "one module, alone", "fast links to 8 GPUs and beyond"],
          ["Limited by", "capacity, bandwidth, heat", "cost per token, KV cache space"],
        ]}
      />
      <Callout kind="warn" title="Simplifications">
        The decode bound ignores kernel overheads, attention compute and the CPU-side sampling loop, which matter more on small chips. Jetson compute figures here are dense FP16 estimates
        (NVIDIA quotes INT8 TOPS with sparsity, which is four times larger). Newer modules such as the Jetson AGX Thor (128 GB LPDDR5X, 273 GB/s) raise capacity a lot but bandwidth only modestly.
      </Callout>

      <Quiz
        q="A Jetson AGX Orin (204.8 GB/s, 64 GB) and an L4 (300 GB/s, 24 GB) both run a 30B model at 4.5 bits per weight (about 17 GB). Which is faster for one user, and by roughly how much?"
        choices={["AGX Orin, because it has more memory", "L4, by about 1.5×", "L4, by about 3× because it has more SMs", "They are the same: both fit the model"]}
        answer={1}
        explain="Both fit, so capacity no longer matters. Decode at batch 1 is bandwidth-bound: 300 / 204.8 ≈ 1.46. Extra SMs help prefill, not single-user decode."
      />
      <Quiz
        q="Why does the H100 use far less energy per token than a Jetson when serving 128 users, but not when serving one?"
        choices={[
          "Its transistors are more efficient",
          "Batching reuses each weight byte for many users, and memory traffic is most of the energy",
          "HBM uses less power than LPDDR",
          "The H100 runs at a lower clock",
        ]}
        answer={1}
        explain="At batch 1 both chips are memory-bound and pay roughly the same energy per byte moved. Batching amortizes the weight reads over many tokens, which only a shared server can do."
      />

      <Recap items={[
        <>Edge and cloud GPUs share the same SM design; they differ in how many SMs, how much memory and how much bandwidth they have, within a power budget of watts versus hundreds of watts.</>,
        <>Bandwidth = bus width × rate per wire. LPDDR (edge) is narrow and frugal; HBM (cloud) is thousands of wires wide.</>,
        <>Jetsons use unified memory: no PCIe copy, but the OS, camera and model share both the capacity and the bandwidth.</>,
        <>Single-user decode speed ≈ bandwidth ÷ bytes per token; capacity decides whether the model fits at all. Quantization helps with both.</>,
        <>Prefill is compute-bound, so long prompts expose the edge&apos;s small compute; batching is the cloud&apos;s efficiency advantage.</>,
      ]} />
      <p>Next: <em>NPUs and Apple silicon</em>, the chips in phones and laptops, which add a third kind of processor and push unified memory much further.</p>
    </>
  );
}
