"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, Box, Arrow, DataTable, Tex, Code, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";

const r1 = (v: number) => +v.toFixed(1);

/* ----------------------------------------------------------------------------
 * 1. FLOPs do not predict latency (MnasNet paper, Table 1; Pixel 1 phone, batch 1).
 * ------------------------------------------------------------------------- */
const PHONE = [
  { name: "MobileNetV2 1.0", macs: 300, ms: 75, acc: 72.0, tone: "blue" as Tone, dx: 8, dy: 16 },
  { name: "MnasNet-A1", macs: 312, ms: 78, acc: 75.2, tone: "sage" as Tone, dx: 8, dy: -10 },
  { name: "NASNet-A", macs: 564, ms: 183, acc: 74.0, tone: "clay" as Tone, dx: -10, dy: 4 },
  { name: "MobileNetV1", macs: 575, ms: 113, acc: 70.6, tone: "clay" as Tone, dx: 10, dy: 16 },
  { name: "MobileNetV2 1.4", macs: 585, ms: 143, acc: 74.7, tone: "blue" as Tone, dx: 10, dy: 4 },
];
function FlopsVsLatency() {
  const [sel, setSel] = useState(2);
  const W = 640, H = 270, L = 60, R = 20, T = 18, B = 46;
  const X = (m: number) => r1(L + ((m - 250) / 400) * (W - L - R));
  const Y = (ms: number) => r1(T + (1 - (ms - 50) / 150) * (H - T - B));
  const m = PHONE[sel];
  return (
    <div>
      <Svg w={W} h={H} label="Five mobile networks plotted by multiply-accumulate count and measured phone latency; equal MACs can mean very different latency">
        {[50, 100, 150, 200].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v}</Label></g>)}
        {[300, 400, 500, 600].map((v) => <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(v)} y={H - B + 16} size={11}>{v}M</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Multiply-accumulates per image (MACs)</Label>
        <text transform={`translate(16 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>ms on a Pixel 1 phone</text>
        <rect x={X(555)} y={T + 4} width={X(595) - X(555)} height={H - B - T - 8} rx={8} fill={palette.ochre} fillOpacity={0.08} stroke={palette.ochre} strokeDasharray="4 4" />
        <Label x={X(575)} y={H - B - 10} size={11} tone="ochre" bold>≈ same MACs</Label>
        {PHONE.map((p, i) => (
          <g key={p.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <circle cx={X(p.macs)} cy={Y(p.ms)} r={i === sel ? 9 : 6.5} fill={palette[p.tone]} fillOpacity={i === sel ? 0.9 : 0.6} stroke="var(--card-strong)" strokeWidth={2} />
            <Label x={X(p.macs) + (p.dx > 0 ? p.dx + 4 : p.dx - 4)} y={Y(p.ms) + p.dy} anchor={p.dx > 0 ? "start" : "end"} size={11} tone="ink" bold={i === sel}>{p.name}</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3">
        <Choice label="Model" value={sel} onChange={setSel} options={PHONE.map((p, i) => ({ value: i, label: p.name }))} />
      </div>
      <Stats items={[["MACs", `${m.macs}M`], ["Phone latency", `${m.ms} ms`], ["ImageNet top-1", `${m.acc}%`], ["ms per 100M MACs", (m.ms / m.macs * 100).toFixed(1)]]} />
      <p className="mt-2 text-center text-xs text-muted">Data: Tan et al., MnasNet (CVPR 2019), Table 1. Latency on one big core of a Pixel 1, batch 1.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. The search loop.
 * ------------------------------------------------------------------------- */
function Loop() {
  const steps = [
    { title: "Define the search space", text: "List the choices for every block: how many layers, how wide, which kernel size, which operation. Each combination is one candidate network. Spaces of 10¹⁹ or more candidates are normal." },
    { title: "Propose a candidate", text: "A search strategy picks one: a reinforcement-learning controller (MnasNet), an evolutionary algorithm, a gradient step on architecture weights (ProxylessNAS, FBNet), or a sample from a trained supernet (Once-for-All)." },
    { title: "Score it: accuracy AND latency", text: "Accuracy comes from a cheap proxy: a few epochs of training, or weights inherited from a supernet. Latency comes from the real chip: measured on the device, or added up from a table of per-operation timings. This is the step that makes NAS hardware-aware." },
    { title: "Turn both into one number and steer", text: "Combine them into a reward, for example accuracy × (latency / target)^w, or ‘maximise accuracy subject to latency ≤ budget’. The strategy moves toward candidates that scored well." },
    { title: "Repeat, then train the winner properly", text: "MnasNet sampled about 8,000 candidates. At the end, the best few are trained fully and re-measured on the device before one is shipped." },
  ];
  const labels = ["Search space", "Strategy", "Evaluate", "Reward"];
  const subs = ["all the choices", "proposes one", "accuracy + latency", "one score"];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={200} label="The hardware-aware NAS loop: search space, search strategy, evaluation on the device, reward, repeat">
        {labels.map((l, i) => (
          <Box key={l} x={10 + i * 160} y={50} w={130} h={56} label={l} sub={subs[i]} tone={i === 2 ? "clay" : "blue"}
            fill={i === s || (s === 4 && i > 0)} active={s === 4 ? i > 0 : i === s} />
        ))}
        {[0, 1, 2].map((i) => <Arrow key={i} x1={142 + i * 160} y1={78} x2={168 + i * 160} y2={78} active={i === s || i + 1 === s || s === 4} />)}
        <motion.path d="M 555 108 C 555 168, 245 168, 245 110" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)"
          initial={false} animate={{ opacity: s >= 3 ? 1 : 0.25 }} />
        <Label x={400} y={178} size={11} tone={s >= 3 ? "ink" : "muted"}>repeat thousands of times</Label>
        <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0.25 }}>
          <rect x={360} y={10} width={100} height={26} rx={8} fill={palette.clay} fillOpacity={0.15} stroke={palette.clay} />
          <Label x={410} y={28} size={11} tone="clay" bold>target chip</Label>
          <Arrow x1={410} y1={36} x2={410} y2={50} tone="clay" />
        </motion.g>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. A latency lookup table: two devices disagree. Illustrative numbers.
 * ------------------------------------------------------------------------- */
const OPS = [
  { name: "skip", macs: 0, phone: 0, gpu: 0 },
  { name: "MB3 3×3", macs: 10, phone: 4.0, gpu: 0.30 },
  { name: "MB3 5×5", macs: 12, phone: 5.0, gpu: 0.32 },
  { name: "MB6 3×3", macs: 20, phone: 7.5, gpu: 0.36 },
  { name: "MB6 5×5", macs: 23, phone: 9.5, gpu: 0.38 },
  { name: "MB6 7×7", macs: 27, phone: 12.5, gpu: 0.41 },
];
const FIXED = { macs: 40, phone: 20, gpu: 1.2 };
const PRESETS: Record<string, number[]> = {
  deep: [1, 1, 1, 1, 1, 1],
  wide: [5, 5, 5, 0, 0, 0],
};
function LookupTable() {
  const [arch, setArch] = useState<number[]>(PRESETS.deep);
  const preset = Object.keys(PRESETS).find((k) => PRESETS[k].join() === arch.join()) ?? "custom";
  const tot = (key: "macs" | "phone" | "gpu") => FIXED[key] + arch.reduce((s, o) => s + OPS[o][key], 0);
  const W = 640, H = 236;
  const bx = (i: number) => 86 + i * 80;
  return (
    <div>
      <Choice label="Start from" value={preset} onChange={(v) => v !== "custom" && setArch(PRESETS[v])}
        options={[{ value: "deep", label: "Deep and narrow" }, { value: "wide", label: "Shallow and wide" }, { value: "custom", label: "Your own" }]} />
      <Svg w={W} h={H} label="A six-layer network; click a layer to change its operation; its latency is looked up in a per-device table and summed">
        <Box x={8} y={40} w={70} h={56} label="stem" sub="fixed" tone="line" />
        <Box x={570} y={40} w={62} h={56} label="head" sub="fixed" tone="line" />
        {arch.map((o, i) => {
          const skip = o === 0;
          return (
            <g key={i} onClick={() => setArch(arch.map((v, j) => (j === i ? (v + 1) % OPS.length : v)))} style={{ cursor: "pointer" }}>
              <motion.rect x={bx(i)} y={40} width={72} height={56} rx={10} strokeWidth={1.5} initial={false}
                animate={{ fill: skip ? palette.sunken : palette.clay, fillOpacity: skip ? 1 : 0.1 + 0.05 * o, stroke: skip ? palette.line : palette.clay }}
                strokeDasharray={skip ? "4 4" : undefined} />
              <Label x={bx(i) + 36} y={64} size={12} tone="ink" bold>{OPS[o].name}</Label>
              <Label x={bx(i) + 36} y={82} size={11}>{skip ? "no layer" : `${OPS[o].macs}M MACs`}</Label>
              <Label x={bx(i) + 36} y={116} size={11} tone="ochre">{OPS[o].phone.toFixed(1)} ms</Label>
              <Label x={bx(i) + 36} y={132} size={11} tone="plum">{OPS[o].gpu.toFixed(2)} ms</Label>
            </g>
          );
        })}
        <Label x={8} y={24} anchor="start" size={11}>Click a layer to cycle its operation</Label>
        <Label x={80} y={116} anchor="end" size={11} tone="ochre" bold>phone</Label>
        <Label x={80} y={132} anchor="end" size={11} tone="plum" bold>GPU</Label>
        {(["macs", "phone", "gpu"] as const).map((k, i) => {
          const max = [200, 120, 4][i], v = tot(k);
          const tone: Tone = ["blue", "ochre", "plum"][i] as Tone;
          return (
            <g key={k}>
              <Label x={130} y={168 + i * 22} anchor="end" size={11} tone={tone} bold>{["total MACs", "phone ms", "GPU ms"][i]}</Label>
              <rect x={138} y={157 + i * 22} width={440} height={14} rx={4} fill={palette.sunken} />
              <motion.rect x={138} y={157 + i * 22} height={14} rx={4} fill={palette[tone]} fillOpacity={0.6} initial={false} animate={{ width: r1((v / max) * 440) }} />
              <Label x={586} y={168 + i * 22} anchor="start" size={11} tone="ink">{k === "macs" ? `${v}M` : k === "gpu" ? v.toFixed(2) : v.toFixed(1)}</Label>
            </g>
          );
        })}
      </Svg>
      <Stats items={[["Layers kept", arch.filter((o) => o > 0).length], ["MACs", `${tot("macs")}M`], ["Phone latency", `${tot("phone").toFixed(1)} ms`], ["GPU latency", `${tot("gpu").toFixed(2)} ms`]]} />
      <p className="mt-2 text-center text-xs text-muted">Table entries are illustrative, shaped like the trends ProxylessNAS reports: phone time tracks MACs, while on a GPU each extra layer costs a roughly fixed amount and a wider or bigger kernel is nearly free.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. MnasNet reward: soft vs hard latency constraint.
 * ------------------------------------------------------------------------- */
function Reward() {
  const [lat, setLat] = useState(78);
  const [acc, setAcc] = useState(75.2);
  const [mode, setMode] = useState<"soft" | "hard">("soft");
  const T0 = 75;
  const mult = (l: number) => (mode === "soft" ? (l / T0) ** -0.07 : l <= T0 ? 1 : (l / T0) ** -1);
  const W = 640, H = 250, L = 56, R = 20, T = 18, B = 46;
  const X = (l: number) => r1(L + ((l - 25) / 175) * (W - L - R));
  const Y = (m: number) => r1(T + (1 - (m - 0.3) / 0.8) * (H - T - B));
  const d = Array.from({ length: 176 }, (_, i) => `${i ? "L" : "M"} ${X(25 + i)} ${Y(mult(25 + i))}`).join(" ");
  const reward = (acc / 100) * mult(lat);
  return (
    <div>
      <Choice label="Latency treated as" value={mode} onChange={setMode}
        options={[{ value: "soft", label: "Soft constraint (w = −0.07)" }, { value: "hard", label: "Hard constraint" }]} />
      <Svg w={W} h={H} label="The multiplier applied to accuracy as a function of measured latency, for a 75 ms target">
        {[0.4, 0.6, 0.8, 1.0].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v.toFixed(1)}</Label></g>)}
        {[25, 50, 75, 100, 150, 200].map((v) => <Label key={v} x={X(v)} y={H - B + 16} size={11}>{v}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Measured latency of the candidate (ms)</Label>
        <text transform={`translate(16 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>multiplier on accuracy</text>
        <line x1={X(T0)} x2={X(T0)} y1={T} y2={H - B} stroke={palette.plum} strokeDasharray="4 4" />
        <Label x={X(T0) + 6} y={T + 12} anchor="start" size={11} tone="plum">target T = 75 ms</Label>
        <path d={d} fill="none" stroke={palette.ink} strokeWidth={2.5} />
        <motion.circle initial={false} animate={{ cx: X(lat), cy: Y(mult(lat)) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Candidate latency" value={lat} min={25} max={200} onChange={setLat} format={(v) => `${v} ms`} />
        <Slider label="Candidate accuracy" value={acc} min={68} max={78} step={0.1} onChange={setAcc} format={(v) => `${v.toFixed(1)}%`} />
      </div>
      <Stats items={[["Multiplier", mult(lat).toFixed(4)], ["Reward = accuracy × multiplier", reward.toFixed(4)], ["2× slower costs", mode === "soft" ? `${((1 - 2 ** -0.07) * 100).toFixed(1)}% of reward` : "50% (if over T)"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Weight sharing in a supernet (Once-for-All style elastic kernel, width, depth).
 * ------------------------------------------------------------------------- */
function Supernet() {
  const [ks, setKs] = useState(5);
  const [ex, setEx] = useState(4);
  const [depth, setDepth] = useState(3);
  const ch = ex === 3 ? 3 : ex === 4 ? 4 : 6; // channels drawn (out of 6) ∝ expansion ratio
  const cell = 11, g = 7 * cell;
  const off = (7 - ks) / 2;
  const W = 640, H = 230;
  return (
    <div>
      <Svg w={W} h={H} label="One big layer's weights; a smaller sub-network uses the centre of each kernel, the first channels and the first layers">
        <Label x={10} y={20} anchor="start" size={12} tone="ink" bold>One supernet layer: 6 channels, 7×7 kernels</Label>
        {Array.from({ length: 6 }).map((_, c) => {
          const x0 = 24 + c * 46, y0 = 46 + (5 - c) * 14;
          const on = c < ch;
          return (
            <g key={c}>
              {Array.from({ length: 49 }).map((_, k) => {
                const r = Math.floor(k / 7), q = k % 7;
                const inK = r >= off && r < 7 - off && q >= off && q < 7 - off;
                return (
                  <motion.rect key={k} x={x0 + q * cell} y={y0 + r * cell} width={cell - 1.5} height={cell - 1.5} rx={1.5} initial={false}
                    animate={{ fill: on && inK ? palette.clay : palette.sunken, fillOpacity: on && inK ? 0.7 : 1 }} stroke={palette.line} strokeWidth={0.4} />
                );
              })}
              <Label x={x0 + g / 2} y={y0 + g + 14} size={11} tone={on ? "clay" : "muted"}>ch {c + 1}</Label>
            </g>
          );
        })}
        <Label x={500} y={20} size={12} tone="ink" bold>A unit of 4 layers</Label>
        {Array.from({ length: 4 }).map((_, i) => (
          <g key={i}>
            <motion.rect x={440} y={36 + i * 42} width={120} height={32} rx={8} initial={false} strokeWidth={1.5}
              animate={{ fill: i < depth ? palette.clay : palette.sunken, fillOpacity: i < depth ? 0.2 : 1, stroke: i < depth ? palette.clay : palette.line }} />
            <Label x={500} y={57 + i * 42} size={11} tone={i < depth ? "ink" : "muted"}>{i < depth ? `layer ${i + 1}: used` : `layer ${i + 1}: skipped`}</Label>
          </g>
        ))}
        <Label x={500} y={222} size={11}>sub-network keeps the first {depth}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Choice label="Kernel size" value={ks} onChange={setKs} options={[3, 5, 7].map((v) => ({ value: v, label: `${v}×${v}` }))} />
        <Choice label="Width (expansion ratio)" value={ex} onChange={setEx} options={[3, 4, 6].map((v) => ({ value: v, label: `×${v}` }))} />
        <Choice label="Depth of this unit" value={depth} onChange={setDepth} options={[2, 3, 4].map((v) => ({ value: v, label: `${v} layers` }))} />
      </div>
      <Stats items={[["Weights used in this layer", `${ch * ks * ks} of ${6 * 49}`], ["Choices per layer", "3 × 3 = 9"], ["Choices per unit", "9² + 9³ + 9⁴ = 7,371"], ["5 units", "7,371⁵ ≈ 2×10¹⁹"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Pareto front with a latency budget (synthetic candidates).
 * ------------------------------------------------------------------------- */
const rnd = (i: number) => { const x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const CANDS = Array.from({ length: 44 }, (_, i) => {
  const lat = 4 + rnd(i + 1) * 36;
  const acc = 70 + 9 * (1 - Math.exp(-lat / 14)) - rnd(i + 99) * 3.2;
  return { lat: +lat.toFixed(2), acc: +acc.toFixed(2) };
});
const FRONT = CANDS.filter((p) => !CANDS.some((q) => q !== p && q.lat <= p.lat && q.acc >= p.acc)).sort((a, b) => a.lat - b.lat);
function Pareto() {
  const [budget, setBudget] = useState(15);
  const feas = CANDS.filter((c) => c.lat <= budget);
  const best = feas.reduce<(typeof CANDS)[number] | null>((b, c) => (!b || c.acc > b.acc ? c : b), null);
  const W = 640, H = 290, L = 56, R = 20, T = 20, B = 48;
  const X = (v: number) => r1(L + ((v - 2) / 40) * (W - L - R));
  const Y = (v: number) => r1(T + (1 - (v - 66) / 14) * (H - T - B));
  return (
    <div>
      <Svg w={W} h={H} label="Candidate architectures plotted by latency and accuracy, with the Pareto front and a latency budget">
        {[68, 72, 76, 80].map((a) => <g key={a}><line x1={L} x2={W - R} y1={Y(a)} y2={Y(a)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(a) + 4} anchor="end" size={11}>{a}%</Label></g>)}
        {[10, 20, 30, 40].map((l) => <g key={l}><line x1={X(l)} x2={X(l)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.3} /><Label x={X(l)} y={H - B + 16} size={11}>{l}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Measured latency on the target device (ms)</Label>
        <text transform={`translate(16 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>accuracy</text>
        <motion.rect initial={false} animate={{ width: X(budget) - L }} x={L} y={T} height={H - T - B} fill={palette.sage} fillOpacity={0.1} />
        <motion.line initial={false} animate={{ x1: X(budget), x2: X(budget) }} y1={T} y2={H - B} stroke={palette.sage} strokeWidth={2} />
        <path d={FRONT.map((p, i) => `${i ? "L" : "M"} ${X(p.lat)} ${Y(p.acc)}`).join(" ")} fill="none" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="4 3" />
        {CANDS.map((c, i) => <circle key={i} cx={X(c.lat)} cy={Y(c.acc)} r={4.5} fill={c.lat <= budget ? palette.blue : palette.muted} fillOpacity={c.lat <= budget ? 0.85 : 0.35} />)}
        {best && <motion.circle initial={false} animate={{ cx: X(best.lat), cy: Y(best.acc) }} r={9} fill="none" stroke={palette.clay} strokeWidth={3} />}
        <Label x={W - R - 4} y={Y(70.5)} anchor="end" size={11}>dashed: Pareto front</Label>
      </Svg>
      <div className="mt-3"><Slider label="Latency budget" value={budget} min={5} max={40} step={0.5} onChange={setBudget} format={(v) => `${v} ms`} /></div>
      <Stats items={[["Candidates that fit", `${feas.length} of ${CANDS.length}`], ["Best that fits", best ? `${best.acc.toFixed(1)}%` : "none"], ["Its latency", best ? `${best.lat.toFixed(1)} ms` : "–"]]} />
      <p className="mt-2 text-center text-xs text-muted">Synthetic candidates, for illustration.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. One network per chip: ProxylessNAS, Table 4.
 * ------------------------------------------------------------------------- */
const DEV = ["V100 GPU", "Xeon CPU", "Pixel 1 phone"];
const SPEC = [
  { name: "searched for GPU", acc: 75.1, lat: [5.1, 204.9, 124] },
  { name: "searched for CPU", acc: 75.3, lat: [7.4, 138.7, 116] },
  { name: "searched for phone", acc: 74.6, lat: [7.2, 164.1, 78] },
];
function Specialised() {
  const [dev, setDev] = useState(2);
  const W = 640, H = 200, x0 = 190, cw = 140, y0 = 44, rh = 44;
  const col = SPEC.map((s) => s.lat[dev]);
  const best = col.indexOf(Math.min(...col));
  return (
    <div>
      <Choice label="Run on" value={dev} onChange={setDev} options={DEV.map((d, i) => ({ value: i, label: d }))} />
      <Svg w={W} h={H} label="Latency of three ProxylessNAS models, each searched for one device, measured on all three devices">
        {DEV.map((d, j) => <Label key={d} x={x0 + j * cw + cw / 2} y={30} size={12} tone={j === dev ? "ink" : "muted"} bold={j === dev}>{d}</Label>)}
        {SPEC.map((s, i) => (
          <g key={s.name}>
            <Label x={x0 - 12} y={y0 + i * rh + 20} anchor="end" size={12} tone="ink" bold>{s.name}</Label>
            <Label x={x0 - 12} y={y0 + i * rh + 34} anchor="end" size={11}>{s.acc}% top-1</Label>
            {s.lat.map((v, j) => {
              const on = j === dev, win = on && i === best;
              return (
                <g key={j}>
                  <motion.rect x={x0 + j * cw + 4} y={y0 + i * rh + 3} width={cw - 8} height={rh - 6} rx={8} initial={false}
                    animate={{ fill: win ? palette.sage : on ? palette.ochre : palette.sunken, fillOpacity: win ? 0.35 : on ? 0.15 : 1 }}
                    stroke={i === j ? palette.plum : "none"} strokeWidth={1.5} strokeDasharray="4 3" />
                  <Label x={x0 + j * cw + cw / 2} y={y0 + i * rh + 27} size={13} tone={on ? "ink" : "muted"} bold={win}>{v} ms</Label>
                </g>
              );
            })}
          </g>
        ))}
        <Label x={x0 + 1.5 * cw} y={H - 8} size={11} tone="plum">dashed outline: the device each model was searched for</Label>
      </Svg>
      <Stats items={[["Fastest on this device", SPEC[best].name], ["Slowest / fastest", `${(Math.max(...col) / Math.min(...col)).toFixed(2)}×`]]} />
      <p className="mt-2 text-center text-xs text-muted">Data: Cai et al., ProxylessNAS (ICLR 2019), Table 4. GPU at batch 8, CPU (2× Xeon E5-2640 v4) and phone at batch 1.</p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 8. Puzzle-style per-layer search for an LLM (toy, illustrative scores).
 * ------------------------------------------------------------------------- */
const VARS = [
  { name: "full", cost: 1.0, tone: "plum" as Tone },
  { name: "1 KV head", cost: 0.85, tone: "blue" as Tone },
  { name: "½ FFN", cost: 0.7, tone: "teal" as Tone },
  { name: "no attn", cost: 0.45, tone: "ochre" as Tone },
];
const IMP = [0.5, 0.7, 1.4, 1.6, 1.6, 1.3, 0.6, 0.35]; // how much each layer hurts when slimmed (illustrative)
const VLOSS = [0, 0.25, 0.6, 1.5];
function solve(budget: number) {
  let best = { q: -1, pick: [] as number[], cost: 0 };
  const n = IMP.length, pick = new Array(n).fill(0);
  const rec = (i: number, cost: number, loss: number) => {
    if (cost > budget + 1e-9) return;
    if (i === n) {
      const q = 100 - loss;
      if (q > best.q + 1e-9) best = { q, pick: [...pick], cost };
      return;
    }
    for (let v = 0; v < VARS.length; v++) { pick[i] = v; rec(i + 1, cost + VARS[v].cost, loss + IMP[i] * VLOSS[v]); }
  };
  rec(0, 0, 0);
  return best;
}
function PuzzleToy() {
  const [budget, setBudget] = useState(6);
  const sol = useMemo(() => solve(budget), [budget]);
  const W = 640, H = 200, bw = 68, x0 = 48;
  return (
    <div>
      <Svg w={W} h={H} label="An eight-layer model where each layer independently picks a block variant; the search keeps quality highest under a time budget">
        <Label x={8} y={22} anchor="start" size={11}>Layer importance (how much quality slimming it costs)</Label>
        {IMP.map((v, i) => (
          <g key={i}>
            <rect x={x0 + i * bw + 10} y={66 - v * 22} width={bw - 20} height={v * 22} rx={3} fill={palette.muted} fillOpacity={0.35} />
            <Label x={x0 + i * bw + bw / 2} y={84} size={11}>L{i + 1}</Label>
          </g>
        ))}
        {sol.pick.map((v, i) => (
          <g key={i}>
            <motion.rect x={x0 + i * bw + 3} y={96} width={bw - 6} rx={8} initial={false} strokeWidth={1.5}
              animate={{ height: r1(28 + VARS[v].cost * 40), fill: palette[VARS[v].tone], stroke: palette[VARS[v].tone] }} fillOpacity={0.25} />
            <Label x={x0 + i * bw + bw / 2} y={118} size={11} tone="ink" bold>{VARS[v].name}</Label>
            {v === 3 && <Label x={x0 + i * bw + bw / 2} y={132} size={11} tone="ink">+ ½ FFN</Label>}
          </g>
        ))}
        <Label x={W / 2} y={190} size={11}>Block height ∝ time per token. Taller = slower but more faithful to the parent.</Label>
      </Svg>
      <div className="mt-3"><Slider label="Time budget" value={budget} min={3.6} max={8} step={0.1} onChange={setBudget} format={(v) => v.toFixed(1)} /></div>
      <Stats items={[["Time used (parent = 8)", sol.cost.toFixed(2)], ["Speedup", `${(8 / sol.cost).toFixed(2)}×`], ["Quality kept", `${sol.q.toFixed(1)}%`]]} />
      <p className="mt-2 text-center text-xs text-muted">Toy model with made-up costs and scores. Puzzle solves the same kind of problem for 80 layers × 54 variants with a mixed-integer program.</p>
    </div>
  );
}

const LUT_CODE = `
# Measured once per device: latency (ms) of each op at each layer's shape
lut = {("MB6 5x5", 112, 112, 24): 9.5, ("MB3 3x3", 112, 112, 24): 4.0, ...}

def predicted_latency(arch, lut):
    return sum(lut[(op, *layer_shape)] for op, layer_shape in arch)

# MnasNet-style reward: accuracy, nudged down when slower
# than the target T and up when faster
def reward(acc, lat_ms, T=75.0, w=-0.07):
    return acc * (lat_ms / T) ** w
`;

const PROXYLESS_CODE = `
# Differentiable search (ProxylessNAS / FBNet idea).
# Layer i holds logits a[i]; softmax gives p[i][j] for op j.
p = softmax(a, dim=-1)                  # [layers, ops]
expected_lat = (p * lut_latency).sum()  # sum p_ij * F(op_ij)
loss = cross_entropy(supernet(x, p), y) + lam * expected_lat
loss.backward()   # slow ops lose probability
`;

export default function Chapter() {
  return (
    <>
      <p>
        Everything in this lesson so far started from a network someone already designed and made it smaller: fewer weights (<em>Pruning: removing
        weights</em>), zeros the hardware can skip (<em>2:4 structured sparsity</em>), or a small student copying a big teacher (<em>Knowledge distillation</em>).
        This chapter asks a different question: <strong>what if the computer designed the network in the first place, for a specific chip?</strong> That is
        <strong> neural architecture search</strong> (NAS), and when the chip&apos;s real speed is part of the goal it is called <strong>hardware-aware NAS</strong>.
        By the end you will know why counting FLOPs is a poor guide to speed, how a search loop measures latency without running thousands of networks on a
        phone, how one trained &ldquo;supernet&rdquo; makes the search affordable, and how the same idea now carves faster LLMs out of big ones.
      </p>

      <h2>Why FLOPs are the wrong target</h2>
      <p>
        The obvious way to design a fast network is to count its arithmetic and keep it low. Early mobile networks did exactly that, with a measure called
        <strong> MACs</strong> (multiply-accumulates; one MAC is 2 FLOPs). But two networks with the same MAC count can run at very different speeds. The
        MnasNet paper (Tan et al., 2019) measured this on a Pixel 1 phone:
      </p>
      <Figure title="Same math, very different speed" caption="Click the three models inside the ochre band. They do almost the same number of MACs (564M–585M), yet NASNet-A takes 183 ms and MobileNetV1 113 ms. Then compare MnasNet-A1 with MobileNetV2 1.0: same MACs, same speed, but 3 points more accurate.">
        <FlopsVsLatency />
      </Figure>
      <p>
        You already know why from <em>The roofline model</em>: time is the <em>longer</em> of compute time and memory time, so an operation with few FLOPs
        per byte is limited by memory, not arithmetic. Mobile networks are built from two kinds of
        <Term tip="A convolution slides a small k×k window over an image and, at every pixel, multiplies the window by learned weights. It is the image-model cousin of a matrix multiplication."> convolution</Term>.
        A <strong>depthwise</strong> 3×3 convolution filters each channel on its own; a <strong>1×1</strong> (pointwise) convolution mixes channels at each
        pixel, which is a plain matrix multiply. Work out their intensity on a 56×56 image with 144 channels in FP16:
      </p>
      <ul>
        <li><strong>Depthwise 3×3:</strong> 56 × 56 × 144 × 9 ≈ 4.1M MACs. It reads the input and writes the output, 2 × 56 × 56 × 144 × 2 B ≈ 1.8 MB. That is about <strong>2.2 MACs per byte</strong>.</li>
        <li><strong>Full 3×3 convolution</strong> (every output channel looks at every input channel): 144 times more MACs, ≈ 585M, for roughly the same bytes plus 0.37 MB of weights: about <strong>270 MACs per byte</strong>.</li>
      </ul>
      <p>
        The depthwise layer saves 99% of the arithmetic but only a little of the memory traffic, so on a chip with a high ridge point it runs far below peak
        and its real time barely shrinks. On top of that come costs FLOPs never see: each layer is a separate kernel with its own launch overhead
        (<em>Launch overhead and CUDA graphs</em>), some operations have no fast kernel on a given chip, and whether a layer fuses with its neighbours depends
        on the compiler. The only honest answer to &ldquo;how fast is this network on this chip?&rdquo; is to <strong>run it there</strong>.
      </p>
      <Callout>
        FLOPs are a property of the network. Latency is a property of the network <em>on a chip, with a runtime, at a batch size</em>. Hardware-aware NAS
        optimises the second.
      </Callout>

      <h2>Design as a search</h2>
      <p>
        A <strong>search space</strong> is a menu of choices for every part of the network. A typical mobile space splits the network into 5 units of 2 to 4
        layers; each layer picks a kernel size (3, 5 or 7) and a width (an &ldquo;expansion ratio&rdquo; of 3, 4 or 6). That is 9 choices per layer. A unit
        of 2, 3 or 4 layers has 9² + 9³ + 9⁴ = 7,371 variants, and 5 independent units give 7,371⁵ ≈ 2 × 10¹⁹ networks. Training each one for even a minute
        would take longer than the age of the universe.
      </p>
      <p>
        So NAS needs three things: a space, a <strong>strategy</strong> that proposes promising candidates, and a cheap way to <strong>evaluate</strong> them.
        The first NAS systems spent tens of thousands of GPU-hours on this (ProxylessNAS lists NASNet-A at 48,000 and MnasNet at 40,000 GPU-hours), because
        every candidate was trained for a while. Hardware-aware NAS adds the chip at the evaluation step.
      </p>
      <Figure title="The real chip judges every design" caption="Step through the loop. Notice where the target chip enters: only in the evaluation step, but it changes which networks win.">
        <Loop />
      </Figure>
      <Analogy title="A chef designing a menu for one kitchen">
        <p>
          A chef designing a tasting menu can count ingredients (FLOPs), but what decides how fast the dishes go out is <em>this</em> kitchen: how many
          burners, how far the pantry is, which tools are missing. A dish that is quick in a restaurant with a wood oven is slow in one without. So the chef
          tries candidate dishes in the real kitchen and times them. The analogy breaks in one place: the chef can taste a dish at once, while knowing how
          accurate a network is costs training, which is why the accuracy side needs tricks of its own.
        </p>
      </Analogy>

      <h2>Putting the chip in the loop</h2>
      <p>
        MnasNet measured every sampled candidate on real Pixel phones. That works but is slow. The common shortcut is a <strong>latency lookup table</strong>:
        time each operation <em>once</em> on the device, at each shape it can appear at in the space, and predict a whole network&apos;s latency by adding up
        its layers. ProxylessNAS fitted such a predictor for the phone and reports an error of about 0.75 ms on networks that take around 80 ms.
      </p>
      <Figure title="Fast on a phone, slow on a GPU" caption="Click layers to change their operation, or pick a preset. Notice that 'Shallow and wide' has more MACs and is slower on the phone, yet faster on the GPU: on the GPU each layer has a near-fixed cost, so fewer, fatter layers win. Same networks, opposite ranking.">
        <LookupTable />
      </Figure>
      <p>
        This mirrors what ProxylessNAS found when it searched separately for each device: the GPU network came out <strong>shallower and wider</strong> with
        large 7×7 kernels, because a GPU has so much parallel hardware that a bigger layer costs little extra, while every additional layer is another
        sequential kernel. The phone network used smaller operations.
      </p>
      <Code title="latency from a lookup table, and a MnasNet-style reward">{LUT_CODE}</Code>
      <Callout kind="warn" title="Where a lookup table lies">
        Adding per-layer times assumes layers run one after another and never interact. Real runtimes fuse neighbouring layers, overlap memory copies with
        compute and keep data in cache between layers, so the sum can be off. Searches therefore re-measure their final candidates on the real device.
      </Callout>

      <h2>One score for two goals</h2>
      <p>
        A candidate now has two numbers, accuracy and latency, and the search needs one. MnasNet multiplies accuracy by a latency factor:
      </p>
      <Tex block>{"\\text{reward}(m) = \\text{ACC}(m) \\times \\left[\\frac{\\text{LAT}(m)}{T}\\right]^{w}"}</Tex>
      <p>
        with target <Tex>{"T = 75"}</Tex> ms and <Tex>{"w = -0.07"}</Tex>. The exponent is chosen so that being twice as slow costs about 5% of the reward
        (<Tex>{"2^{-0.07} \\approx 0.953"}</Tex>). <strong>Worked example.</strong> MnasNet-A1 itself, 75.2% at 78 ms: <Tex>{"0.752 \\times (78/75)^{-0.07} = 0.752 \\times 0.9973 \\approx 0.7499"}</Tex>.
        A candidate with 76.0% at 100 ms: <Tex>{"0.760 \\times (100/75)^{-0.07} = 0.760 \\times 0.9801 \\approx 0.7449"}</Tex>. The more accurate but slower
        network loses. With a <strong>hard</strong> constraint (no penalty below <Tex>{"T"}</Tex>, a steep one above) the search ignores everything over budget
        and squeezes all candidates up against the line.
      </p>
      <Figure title="A gentle penalty or a hard limit" caption="Move the latency slider across 75 ms in both modes. Notice the soft curve gently rewards being faster than the target and gently penalises being slower; the hard curve is flat and then falls off a cliff.">
        <Reward />
      </Figure>
      <p>
        The result of a search is not one network but a cloud of candidates. Those that no other candidate beats on <em>both</em> accuracy and latency form the
        <strong> Pareto front</strong>. Your latency budget then picks a point on it.
      </p>
      <Figure title="The best models sit on the edge" caption="Drag the budget. The circled point is the most accurate candidate that fits. Notice how it always sits on the dashed front, and how accuracy gains get smaller as the budget grows.">
        <Pareto />
      </Figure>
      <p>
        MnasNet&apos;s search (about 8,000 candidates, each trained for 5 epochs, 4.5 days on 64 TPUv2 chips) produced MnasNet-A1: 75.2% ImageNet top-1 at
        78 ms on the phone, 1.8× faster than MobileNetV2 1.4 with 0.5 points more accuracy.
      </p>

      <h2>Making search affordable: shared weights</h2>
      <p>
        Most of a search&apos;s cost is training candidates to find out how accurate they are. Two ideas cut this from tens of thousands of GPU-hours to a few hundred.
      </p>
      <h3>Differentiable search</h3>
      <p>
        ProxylessNAS and FBNet give every layer a probability for each candidate operation and train those probabilities with gradient descent, like weights.
        Latency is folded into the loss as an <em>expected</em> latency, <Tex>{"\\mathbb{E}[\\text{LAT}] = \\sum_j p_j\\,F(o_j)"}</Tex>, where <Tex>{"F(o_j)"}</Tex> is
        the lookup-table latency of operation <Tex>{"j"}</Tex>. That makes latency differentiable: a gradient step lowers the probability of slow operations
        unless they buy enough accuracy. ProxylessNAS searched in about 200 GPU-hours, roughly 200 times less than MnasNet.
      </p>
      <Code title="latency as a differentiable loss term (simplified)">{PROXYLESS_CODE}</Code>
      <h3>A supernet: train once, pick many</h3>
      <p>
        <strong>Once-for-All</strong> (Cai et al., 2020) goes further. It trains a single big network, the <strong>supernet</strong>, so that its
        <em> sub-networks</em> work well on their own: a smaller kernel is the centre of the big kernel, a narrower layer is its first channels, a shallower unit
        is its first layers. Training proceeds by &ldquo;progressive shrinking&rdquo;: first the full network, then also smaller kernels, then fewer layers, then
        fewer channels. Afterwards, evaluating any of its more than 10¹⁹ sub-networks costs one validation pass instead of a training run, and specialising for a
        new phone is a cheap search over a lookup table.
      </p>
      <Figure title="Every small network is a slice of the big one" caption="Choose a kernel size, width and depth. Notice that the sub-network never has weights of its own: it is a slice of the supernet's weights (red). This is why one training run serves every candidate.">
        <Supernet />
      </Figure>
      <Picture>
        <p>
          Picture one large block of weights with nested boxes drawn inside it, like Russian dolls. Every candidate network is one of the boxes. The search
          does not build networks; it chooses which box to cut out, using a table that says how long each box takes on your chip.
        </p>
      </Picture>
      <p>
        Once-for-All reports 80.0% ImageNet top-1 under 600M MACs, and at equal accuracy runs 1.5× faster than MobileNetV3 on measured latency.
      </p>

      <h2>One network per chip</h2>
      <p>
        If latency depends on the chip, the best network should too. ProxylessNAS searched three times, once each for a V100 GPU, a server CPU and a phone, then
        measured all three results on all three devices:
      </p>
      <Figure title="The best model depends on the device" caption="Switch the device. Notice the fastest model on each device is the one searched for it (dashed outline), while accuracy is almost the same for all three. The GPU model is the slowest of the three on the phone.">
        <Specialised />
      </Figure>
      <p>
        The phone-specialised model runs in 78 ms on the phone, while the GPU-specialised model takes 124 ms there, at about the same accuracy. On the GPU the
        order flips. There is no universally efficient architecture, only one that suits a given chip, runtime and batch size.
      </p>

      <h2>NAS for large language models</h2>
      <p>
        Nobody searches a 70B LLM from scratch: training even one candidate costs millions of GPU-hours. Instead, the modern recipe starts from a trained parent
        and searches over <strong>per-layer replacements</strong>, combining the ideas of the last three chapters: prune (shrink a block), distill (teach the new
        block to imitate the old one) and search (choose which block goes where).
      </p>
      <p>
        NVIDIA&apos;s <strong>Puzzle</strong> (Bercovich et al., 2024) is the clearest example. For every one of Llama 3.1 70B&apos;s 80 layers it offers 6
        attention options (GQA with 8, 4, 2 or 1 KV heads, a single linear layer, or nothing) and 9 FFN options (full width down to 10%, a linear layer, or
        nothing): 54 variants per layer and about 10¹³⁸ possible models. Each variant is trained cheaply in isolation to mimic its parent block
        (&ldquo;blockwise local distillation&rdquo;) and scored by how much quality the model loses when only that block is swapped. Then a
        <Term tip="An optimisation problem where some variables must be whole numbers (here: 0 or 1, 'use this variant in this layer or not'). Off-the-shelf solvers handle problems this size in seconds."> mixed-integer program</Term> picks
        one variant per layer to maximise quality subject to the hardware limits: memory (weights plus KV cache at the chosen batch size must fit the GPU) and a
        minimum throughput.
      </p>
      <Figure title="Slim the layers that matter least" caption="A toy version with 8 layers and 4 variants each. Lower the budget. Notice the search slims the unimportant outer layers first and protects the middle ones, the same pattern Puzzle found in Llama 3.1 70B. Scores are made up.">
        <PuzzleToy />
      </Figure>
      <p>
        The result, <strong>Llama-3.1-Nemotron-51B</strong>, fits on a single H100 and delivers 2.17× the parent&apos;s throughput on one H100 (compared with the
        parent at its best setting of 4 GPUs) while keeping 98.4% of its average benchmark accuracy, after under 50B tokens of distillation, against the
        parent&apos;s more than 15T of pre-training. The hardware connection is direct: fewer KV heads shrink the KV cache (<em>The KV cache</em>), so more
        users fit in a batch on one GPU; removed attention and slimmer FFNs mean fewer bytes of weights read per decode step (<em>Why decode is memory-bound</em>).
      </p>
      <DataTable
        head={["Work", "Search strategy", "How latency enters", "Result"]}
        rows={[
          ["MnasNet (2019)", "Reinforcement learning, ~8,000 candidates", "Measured on Pixel phones", "75.2% top-1 at 78 ms on phone"],
          ["ProxylessNAS (2019)", "Gradient-based, on the target task", "Differentiable expected latency", "Separate GPU/CPU/phone models; ~200 GPU-hours"],
          ["Once-for-All (2020)", "Train one supernet, then search sub-networks", "Latency lookup tables per device", "80.0% top-1 under 600M MACs"],
          ["Puzzle (2024)", "Per-layer variants + mixed-integer program", "Memory and throughput constraints on H100", "Nemotron-51B: 2.17× throughput, 98.4% accuracy kept"],
        ]}
      />
      <Callout kind="warn" title="A search is only as good as its measurement">
        A latency table is valid for the exact stack it was measured on. The same chip with a different runtime, precision, batch size or clock can reorder the
        candidates, and a model searched at batch 1 may be the wrong choice at batch 256. Re-measure when anything in the deployment stack changes. And the
        accuracy proxy (a few epochs, or inherited weights) only roughly ranks candidates; the winner must still be trained or distilled properly.
      </Callout>

      <Quiz
        q="Network A has 300M MACs and network B has 580M MACs. On the target phone, which is faster?"
        choices={["A, because it does about half the arithmetic", "B, because more MACs means better use of the hardware", "You cannot tell without measuring (or a latency table for that phone)", "They are the same speed"]}
        answer={2}
        explain="MACs ignore memory traffic, kernel launches, and which operations the chip runs well. NASNet-A (564M MACs) took 183 ms on a Pixel 1 while MobileNetV1 (575M) took 113 ms. Only a measurement on that device, or a table built from measurements, tells you."
      />
      <Quiz
        q="Why did ProxylessNAS's GPU-specialised network come out shallower and wider than its phone-specialised network?"
        choices={["GPUs have more memory", "On a GPU a wider layer costs little extra time, but every extra layer adds a sequential kernel", "GPUs cannot run 3×3 kernels", "The GPU search used a different dataset"]}
        answer={1}
        explain="A GPU has thousands of parallel lanes. A small layer leaves most of them idle, so making it wider or using a bigger kernel is nearly free, while each additional layer is another step that must wait for the previous one. A phone CPU has far less parallelism, so its time tracks the arithmetic more closely."
      />
      <Quiz
        q="With MnasNet's soft reward (T = 75 ms, w = −0.07), which candidate scores higher: 74.0% at 50 ms or 75.2% at 78 ms?"
        choices={["74.0% at 50 ms", "75.2% at 78 ms", "Exactly equal", "Neither: both are rejected"]}
        answer={0}
        explain="74.0% × (50/75)^−0.07 = 0.740 × 1.0288 ≈ 0.761, and 75.2% × (78/75)^−0.07 ≈ 0.750. So the faster, less accurate network wins here: the soft reward pays a bonus for coming in under the target, about 3% for being 1.5× faster."
      />

      <Recap items={[
        <>FLOPs or MACs do not predict speed: equal-MAC networks ran at 113 ms and 183 ms on the same phone, because of memory traffic, kernel overheads and operator support.</>,
        <>Hardware-aware NAS searches a space of candidate networks and scores each on accuracy <em>and</em> latency measured on the target chip, usually through a per-operation lookup table.</>,
        <>A reward such as accuracy × (latency / T)<sup>w</sup>, or a hard budget, turns two goals into one; the outcome is a Pareto front and the budget picks a point.</>,
        <>Weight sharing (differentiable search, Once-for-All supernets) cuts search cost from tens of thousands of GPU-hours to hundreds, because candidates inherit weights instead of training.</>,
        <>The best architecture is chip-specific, and for LLMs the same idea now runs per layer on a trained parent: Puzzle&apos;s Nemotron-51B gets 2.17× throughput on one H100 while keeping 98.4% accuracy.</>,
      ]} />
      <p>
        That ends the lesson on fewer weights. You can now remove weights one by one, in a pattern the hardware can skip, or in whole rows; train a small model to
        copy a big one; and let a search choose the shape that suits your chip.
      </p>
      <p>Next: <em>Draft and verify</em>, because you can also leave the model exactly as it is and make it take fewer steps.</p>
    </>
  );
}
