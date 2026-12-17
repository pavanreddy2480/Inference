"use client";
import { useMemo, useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, palette } from "@/components/kit";

function LifPlot() {
  const [cur, setCur] = useState(1.4);
  const [thr, setThr] = useState(1);
  const [tau, setTau] = useState(20);
  const T = 120;
  const { path, spikes } = useMemo(() => {
    let v = 0;
    const pts: string[] = [];
    const sp: number[] = [];
    for (let t = 0; t <= T; t++) {
      v += (-v + cur) / tau;
      if (v >= thr) { sp.push(t); v = 0; }
      pts.push(`${t === 0 ? "M" : "L"}${50 + (t / T) * 520},${170 - (v / 2.5) * 140}`);
    }
    return { path: pts.join(" "), spikes: sp };
  }, [cur, thr, tau]);
  const ty = 170 - (thr / 2.5) * 140;
  return (
    <div>
      <Slider label="Input current I" value={cur} min={0} max={3} step={0.1} onChange={setCur} format={(v) => v.toFixed(1)} />
      <Slider label="Threshold" value={thr} min={0.5} max={2} step={0.1} onChange={setThr} format={(v) => v.toFixed(1)} />
      <Slider label="Leak time constant" value={tau} min={5} max={60} onChange={setTau} format={(v) => `${v} ms`} />
      <Svg w={600} h={210} label="Membrane potential of a leaky integrate-and-fire neuron">
        <line x1={50} x2={570} y1={170} y2={170} stroke={palette.line} />
        <line x1={50} x2={50} y1={20} y2={170} stroke={palette.line} />
        <line x1={50} x2={570} y1={ty} y2={ty} stroke={palette.ochre} strokeDasharray="5 4" />
        <Label x={566} y={ty - 6} anchor="end" size={11}>threshold</Label>
        <path d={path} fill="none" stroke={palette.blue} strokeWidth={2} />
        {spikes.map((t) => <line key={t} x1={50 + (t / T) * 520} x2={50 + (t / T) * 520} y1={20} y2={ty} stroke={palette.clay} strokeWidth={2} />)}
        <Label x={46} y={26} anchor="end" size={11}>v</Label>
        <Label x={310} y={196} size={11}>time (ms): red bars are output spikes</Label>
      </Svg>
      <div className="mt-2 rounded-xl bg-sunken p-3 text-center text-sm">
        {spikes.length} spikes in {T} ms · rate <span className="font-mono">{((spikes.length / T) * 1000).toFixed(0)} Hz</span>
        {cur <= thr && " · input too weak: leak wins, no spikes"}
      </div>
    </div>
  );
}

function EnergyBreakEven() {
  const [rate, setRate] = useState(0.1);
  const [steps, setSteps] = useState(4);
  const MAC = 4.6, AC = 0.9; // 32-bit float MAC vs add, 45 nm estimates (pJ)
  const snn = rate * steps * AC;
  const ratio = MAC / snn;
  return (
    <div>
      <Slider label="Spike probability / step" value={rate} min={0.01} max={1} step={0.01} onChange={setRate} format={(v) => v.toFixed(2)} />
      <Slider label="Timesteps per input" value={steps} min={1} max={32} onChange={setSteps} />
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">ANN per synapse</div><div className="font-mono text-sm">{MAC.toFixed(1)} pJ</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">SNN per synapse</div><div className="font-mono text-sm">{snn.toFixed(2)} pJ</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">SNN advantage</div><div className="font-mono text-sm">{ratio >= 1 ? `${ratio.toFixed(1)}x` : `${(1 / ratio).toFixed(1)}x worse`}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A conventional network passes dense real numbers between layers every step. A <strong>spiking neural network (SNN)</strong>
        passes brief binary events instead, and a neuron that receives nothing does nothing. Neuromorphic hardware tries to turn
        that silence into saved energy.
      </p>

      <h2>The leaky integrate-and-fire neuron</h2>
      <p>
        The simplest useful model keeps one state, a membrane potential <Tex>{"v"}</Tex>. Inputs push it up, a leak pulls it back
        toward rest, and when it crosses a threshold the neuron emits a spike and resets:
      </p>
      <Tex block>{"\\tau \\frac{dv}{dt} = -v + I(t), \\qquad v \\ge v_{th} \\Rightarrow \\text{spike},\\; v \\leftarrow 0"}</Tex>
      <p>
        Output rate rises with input strength, and a weak input never fires because the leak removes charge as fast as it
        arrives. The neuron therefore has <em>memory over time</em> (<Tex>{"\\tau"}</Tex>) built in.
      </p>
      <Figure caption="Constant input charges the membrane until it hits the threshold. Lower the current below threshold and it falls silent.">
        <LifPlot />
      </Figure>

      <h2>How information is carried</h2>
      <ul>
        <li><strong>Rate coding:</strong> value = spikes per window. Simple and robust, but needs many timesteps.</li>
        <li><strong>Temporal coding:</strong> value = when a spike occurs (e.g. earlier means stronger). Far fewer spikes, but harder to train and noisy to read.</li>
        <li><strong>Event sensors:</strong> event cameras and silicon cochleas already output sparse events, matching SNNs naturally.</li>
      </ul>

      <h2>Where the energy saving comes from</h2>
      <p>
        With binary spikes, a synapse needs only an <em>addition</em> of its weight when a spike arrives, not a multiply, and no
        work at all when there is no spike. But SNNs run over several timesteps. They win only when activity is sparse enough:
      </p>
      <Figure caption="Compute-only comparison per synapse using 45 nm energy estimates (32-bit float MAC ≈ 4.6 pJ, add ≈ 0.9 pJ).">
        <EnergyBreakEven />
      </Figure>
      <Callout kind="warn">
        This ignores memory access, the biggest cost on both sides, and neuron-state updates. Many published SNN-versus-ANN energy
        comparisons count only arithmetic, favour SNNs, and compare against unquantised ANNs. Against an int8 ANN on the same
        task, the gap often shrinks sharply.
      </Callout>

      <h2>Training</h2>
      <p>
        A spike is a step function, whose gradient is zero almost everywhere, so ordinary backpropagation fails. Common
        approaches:
      </p>
      <ul>
        <li><strong>Surrogate gradients:</strong> use the hard threshold in the forward pass, and a smooth stand-in derivative in the backward pass. Train unrolled over time (backprop through time). This is the most widely used method.</li>
        <li><strong>ANN-to-SNN conversion:</strong> train a normal network with ReLUs, then map activations to firing rates. Accurate, but needs many timesteps for precision.</li>
        <li><strong>Local plasticity (STDP):</strong> adjust a synapse from the relative timing of pre- and post-spikes. Biologically motivated and hardware-friendly; weaker accuracy on standard benchmarks.</li>
      </ul>
      <Callout>
        SNNs shine where inputs are already sparse events and latency and power are tight (always-on sensing, robotics). On
        mainstream deep-learning benchmarks they generally trail dense networks in accuracy, and spiking large language models
        remain research.
      </Callout>
      <p>Next: the chips built to run these networks.</p>
    </>
  );
}
