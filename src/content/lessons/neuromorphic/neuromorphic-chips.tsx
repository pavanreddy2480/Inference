"use client";
import { motion } from "motion/react";
import { Callout, DataTable, Figure, Stepper, Svg, Box, Arrow, Label, palette } from "@/components/kit";

function SpikeRoute() {
  const steps = [
    { title: "A neuron crosses threshold", text: "Inside core A, a neuron's membrane state reaches its threshold. Nothing else on the chip is active, so nothing else burns dynamic power." },
    { title: "An address event leaves the core", text: "The core emits a small packet, typically the source neuron's address (address-event representation), with no data payload for binary spikes." },
    { title: "The network routes it", text: "Routers forward the packet across the on-chip mesh, and across chips for large systems. Each core holds a routing table for which targets want this neuron's spikes." },
    { title: "Target cores look up synapses", text: "The receiving core fetches the synaptic weights for this source from its local memory and adds them to the target neurons' states. Only fan-out targets are touched." },
  ];
  const cores = [{ x: 40, y: 40, n: "Core A" }, { x: 250, y: 40, n: "Core B" }, { x: 460, y: 40, n: "Core C" }];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={210} label="Event routing between neuromorphic cores">
        {cores.map((c, i) => (
          <Box key={c.n} x={c.x} y={c.y} w={100} h={60} tone={i === 0 && s <= 1 ? "clay" : i > 0 && s === 3 ? "sage" : "line"} fill label={c.n} sub={i === 0 ? "neurons" : "neurons + synapses"} active={s === 0 ? i === 0 : true} />
        ))}
        <Box x={240} y={140} w={120} h={40} tone="blue" fill label="Router mesh" active={s >= 2} />
        <Arrow x1={90} y1={102} x2={260} y2={138} active={s >= 1} tone="clay" />
        <Arrow x1={330} y1={140} x2={300} y2={104} active={s === 3} tone="sage" />
        <Arrow x1={350} y1={150} x2={480} y2={104} active={s === 3} tone="sage" />
        {s === 1 && <motion.circle r={6} fill={palette.clay} initial={{ cx: 90, cy: 102 }} animate={{ cx: 250, cy: 136 }} transition={{ duration: 0.8 }} />}
        {s === 2 && <motion.circle r={6} fill={palette.clay} initial={{ cx: 250, cy: 138 }} animate={{ cx: 350, cy: 150 }} transition={{ duration: 0.8 }} />}
        <Label x={300} y={202} size={11}>{s === 0 ? "idle cores draw little dynamic power" : s === 3 ? "weights added to target neurons" : "spike packet in flight"}</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Neuromorphic chips are built around events instead of clocked dense arithmetic. Their cores hold neurons and synapses
        together in local memory, and communicate by small spike packets. Three research-driven families set the landscape.
      </p>

      <h2>Event-driven architecture</h2>
      <p>
        Most designs share a pattern: many small cores, each holding the state and incoming weights of a group of neurons, joined
        by a packet network. Memory sits next to compute, so there is no large shared weight store to stream. Cores run
        asynchronously or on coarse timestep ticks, and sleep when no events arrive.
      </p>
      <Figure caption="One spike's journey. Cost scales with the number of events and their fan-out, not with network size.">
        <SpikeRoute />
      </Figure>

      <h2>Three chips</h2>
      <DataTable
        head={["Chip", "Origin", "Key traits (approximate)"]}
        rows={[
          ["TrueNorth (2014)", "IBM, 28 nm", "4,096 cores, ~1M neurons, ~256M synapses. Fixed neuron model, no on-chip learning. Dozens of mW at real-time operation. Influential, but now historical."],
          ["Loihi 2 (2021)", "Intel, Intel 4", "Up to ~1M neurons and ~120M synapses per chip. Programmable neuron models, graded (multi-bit) spikes, on-chip learning rules. Research access via Intel's community; Hala Point stitches 1,152 chips to roughly 1.15B neurons."],
          ["SpiNNaker 2 (2020s)", "TU Dresden / SpiNNcloud, 22 nm", "Many ARM cores per chip with accelerators for sparse and dense math, plus dynamic voltage scaling. Software-defined neurons, so it handles hybrid spiking and non-spiking workloads. Commercialised via SpiNNcloud."],
        ]}
      />
      <p>
        These differ in philosophy. TrueNorth hard-wired a neuron model for low power. Loihi 2 keeps cores specialised but
        programmable. SpiNNaker uses general-purpose processors with network support, giving flexibility at lower efficiency.
        Smaller commercial parts for edge sensing, such as BrainChip Akida and SynSense devices, target always-on audio, vision
        and sensor tasks at milliwatt power.
      </p>

      <h2>What they are good at, honestly</h2>
      <ul>
        <li><strong>Strong:</strong> sparse temporal signals, event-camera processing, keyword spotting, low-latency control, and some optimisation and graph problems where Loihi has shown large energy and speed gains over CPUs in research benchmarks.</li>
        <li><strong>Weak:</strong> large dense models. Transformers and LLMs do not map naturally to sparse spikes, and the software ecosystem (frameworks such as Lava, Nengo, snnTorch) is small compared with PyTorch and CUDA.</li>
        <li><strong>Open questions:</strong> reported efficiency often compares against old or unoptimised baselines, and no neuromorphic system has displaced GPUs for mainstream AI inference.</li>
      </ul>
      <Callout kind="warn">
        Treat neuromorphic as a promising niche technology for sparse, real-time, power-limited workloads, not as a drop-in
        replacement for accelerators running dense networks.
      </Callout>
      <p>Next lesson: moving the matrix multiplication itself into light.</p>
    </>
  );
}
