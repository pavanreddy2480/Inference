"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Box, Arrow, DataTable, palette } from "@/components/kit";

const rnd = (i: number) => { const x = Math.sin(i * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const CANDS = Array.from({ length: 44 }, (_, i) => {
  const lat = 4 + rnd(i + 1) * 36; // ms
  const acc = 70 + 9 * (1 - Math.exp(-lat / 14)) - rnd(i + 99) * 3.2;
  return { lat, acc };
});
const pareto = (pts: { lat: number; acc: number }[]) => pts.filter((p) => !pts.some((q) => q !== p && q.lat <= p.lat && q.acc >= p.acc)).sort((a, b) => a.lat - b.lat);
const FRONT = pareto(CANDS);

function Pareto() {
  const [budget, setBudget] = useState(15);
  const feas = CANDS.filter((c) => c.lat <= budget);
  const best = feas.reduce<typeof CANDS[number] | null>((b, c) => (!b || c.acc > b.acc ? c : b), null);
  const W = 640, H = 300, L = 55, R = 20, T = 20, B = 48;
  const X = (v: number) => L + ((v - 2) / 40) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - 66) / 14) * (H - T - B);
  return (
    <div>
      <Svg w={W} h={H} label="Candidate architectures plotted by latency and accuracy with the Pareto front and a latency budget">
        {[68, 72, 76, 80].map((a) => <g key={a}><line x1={L} x2={W - R} y1={Y(a)} y2={Y(a)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 8} y={Y(a) + 4} anchor="end" size={11}>{a}%</Label></g>)}
        {[10, 20, 30, 40].map((l) => <g key={l}><line x1={X(l)} x2={X(l)} y1={T} y2={H - B} stroke={palette.line} strokeOpacity={0.35} /><Label x={X(l)} y={H - B + 18} size={11}>{l}</Label></g>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Measured latency on target device (ms)</Label>
        <text transform={`translate(14 ${(T + H - B) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>Top-1 accuracy</text>
        <motion.rect animate={{ width: X(budget) - L }} x={L} y={T} height={H - T - B} fill={palette.sage} fillOpacity={0.12} />
        <motion.line animate={{ x1: X(budget), x2: X(budget) }} y1={T} y2={H - B} stroke={palette.sage} strokeWidth={2} />
        <path d={FRONT.map((p, i) => `${i ? "L" : "M"} ${X(p.lat)} ${Y(p.acc)}`).join(" ")} fill="none" stroke={palette.ink} strokeWidth={1.5} strokeDasharray="4 3" />
        {CANDS.map((c, i) => <circle key={i} cx={X(c.lat)} cy={Y(c.acc)} r={4.5} fill={c.lat <= budget ? palette.blue : palette.muted} fillOpacity={c.lat <= budget ? 0.85 : 0.35} />)}
        {best && <motion.circle animate={{ cx: X(best.lat), cy: Y(best.acc) }} r={9} fill="none" stroke={palette.clay} strokeWidth={3} />}
      </Svg>
      <div className="mt-3"><Slider label="Latency budget" value={budget} min={5} max={40} step={0.5} onChange={setBudget} format={(v) => `${v} ms`} /></div>
      <p className="mt-2 text-center text-sm text-soft">
        {best ? <>Best feasible: <span className="font-mono">{best.acc.toFixed(1)}%</span> at <span className="font-mono">{best.lat.toFixed(1)} ms</span> (circled). Dashed line = Pareto front.</> : "No candidate meets this budget."}
      </p>
    </div>
  );
}

function Loop() {
  const steps = [
    { title: "Search space", text: "Define choices: number of layers, channel widths, kernel sizes, expansion ratios, attention vs convolution per block. A space with 10²⁰ or more combinations is common." },
    { title: "Propose a candidate", text: "A search strategy (reinforcement learning, evolutionary search, differentiable relaxation or sampling from a trained supernet) picks an architecture." },
    { title: "Score accuracy and latency", text: "Accuracy comes from a proxy (short training, or weights inherited from a supernet). Latency is measured on the real device or looked up from a per-operator latency table." },
    { title: "Update the search", text: "Combine both numbers into a reward or constraint, for example maximise accuracy subject to latency ≤ budget, and steer the search toward better candidates." },
  ];
  const labels = ["Search space", "Search strategy", "Evaluate", "Reward"];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={170} label="Hardware-aware NAS loop">
        {labels.map((l, i) => <Box key={l} x={10 + i * 160} y={50} w={130} h={56} label={l} sub={["choices", "proposes", "acc + latency", "acc vs budget"][i]} tone={i === 2 ? "clay" : "blue"} fill={i === s} active={i === s} />)}
        {[0, 1, 2].map((i) => <Arrow key={i} x1={142 + i * 160} y1={78} x2={168 + i * 160} y2={78} active={i === s || i + 1 === s} />)}
        <path d="M 535 112 C 535 160, 205 160, 205 112" fill="none" stroke={palette.muted} strokeWidth={1.8} strokeDasharray="5 4" markerEnd="url(#arrow)" opacity={s === 3 ? 1 : 0.3} />
        <Label x={370} y={30} size={12}>repeat hundreds to thousands of times</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        So far we have compressed networks that humans designed. <strong>Neural architecture search</strong> (NAS) automates the design instead, and <em>hardware-aware</em> NAS includes the target chip in the objective,
        so the winning network is the fastest accurate one on <em>your device</em>, not on paper.
      </p>

      <h2>Why FLOPs are the wrong target</h2>
      <p>
        Early efficient models were designed to minimise FLOPs or parameter counts. But as the roofline chapter showed, speed depends on memory traffic, parallelism and kernel support:
        depthwise convolutions have few FLOPs but low arithmetic intensity, and run poorly on many accelerators. Two networks with equal FLOPs can differ in latency by 2× on one chip and be reversed on another.
        So hardware-aware NAS plugs <strong>measured latency</strong> into the search.
      </p>

      <h2>The search loop</h2>
      <Figure caption="Step through the loop. The evaluate stage is where hardware enters.">
        <Loop />
      </Figure>
      <p>
        Measuring every candidate on-device is slow, so common tricks are: a <strong>latency lookup table</strong> (measure each operator at each shape once, then sum along the network),
        a small learned latency predictor, or a hardware-in-the-loop service for the final candidates.
        Training every candidate is slow too: <strong>weight sharing</strong> trains one large &quot;supernet&quot; containing all candidates as sub-networks, as in Once-for-All, so evaluating a candidate costs a validation pass, not a training run.
      </p>

      <h2>Reading the result: the Pareto front</h2>
      <p>No single best network exists, only a trade-off. Candidates that no other candidate beats on both axes form the <strong>Pareto front</strong>; the budget picks the point you deploy.</p>
      <Figure caption="Synthetic candidates for one device. Drag the budget; the circled point is the most accurate network that fits.">
        <Pareto />
      </Figure>

      <DataTable
        head={["Work", "Idea"]}
        rows={[
          ["MnasNet", "Reinforcement-learning search with latency measured on a phone in the reward"],
          ["ProxylessNAS", "Searches directly on the target task and hardware with a latency model, differentiably"],
          ["Once-for-All", "Train one supernet; extract specialised sub-networks for many devices without retraining"],
          ["LLM-era variants", "Search per-layer width, heads or attention type under latency/memory budgets (e.g. NVIDIA's Puzzle/Minitron-style pruning-and-distillation pipelines)"],
        ]}
      />
      <Callout kind="warn">
        A latency model is only valid for the stack it was measured on: the same chip with a different runtime, batch size, precision or clock can reorder the candidates.
        Re-measure when anything in the deployment stack changes.
      </Callout>
    </>
  );
}
