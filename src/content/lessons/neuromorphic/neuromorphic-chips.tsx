"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, DataTable, Figure, Stepper, Svg, Arrow, Label, palette, type Tone, Tex,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Slider, Bars,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* A small labelled box with one bold line and optional grey lines. */
function Blk({ x, y, w, h, tone, lines, size = 12.5, dim = false }: {
  x: number; y: number; w: number; h: number; tone: Tone; lines: string[]; size?: number; dim?: boolean;
}) {
  const top = y + h / 2 - ((lines.length - 1) * 14) / 2 + 4;
  return (
    <motion.g initial={false} animate={{ opacity: dim ? 0.3 : 1 }} transition={{ duration: 0.3 }}>
      <rect x={x} y={y} width={w} height={h} rx={8} fill={palette[tone]} fillOpacity={0.14} stroke={palette[tone]} strokeWidth={1.5} />
      {lines.map((l, i) => (
        <text key={i} x={x + w / 2} y={top + i * 14} textAnchor="middle" fontSize={i === 0 ? size : 11} fontWeight={i === 0 ? 600 : 400}
          fill={i === 0 ? palette.ink : palette.muted}>{l}</text>
      ))}
    </motion.g>
  );
}

/* ----------------------------------------------------------------------------
 * 1. GPU organisation vs neuromorphic organisation.
 * ------------------------------------------------------------------------- */
function Organisation() {
  const [kind, setKind] = useState<"gpu" | "neuro">("gpu");
  return (
    <div>
      <Choice value={kind} onChange={setKind} label="Chip" options={[{ value: "gpu", label: "GPU" }, { value: "neuro", label: "Neuromorphic chip" }]} />
      <Svg w={640} h={280} label={kind === "gpu"
        ? "A GPU: one large block of compute cores fed by off-chip HBM holding all the weights, streamed in every step"
        : "A neuromorphic chip: a grid of small cores, each holding its own neurons and synapse weights, joined by routers that pass spike packets"}>
        {kind === "gpu" ? (
          <g>
            <Blk x={40} y={60} w={250} h={150} tone="clay" lines={["Compute cores", "thousands of ALUs,", "all busy every step", "small caches"]} />
            <Blk x={440} y={60} w={160} h={150} tone="blue" lines={["HBM", "80 GB, off the", "compute die", "holds all weights"]} />
            <line x1={300} x2={430} y1={120} y2={120} stroke={palette.ochre} strokeWidth={10} strokeOpacity={0.6} />
            <line x1={300} x2={430} y1={150} y2={150} stroke={palette.ochre} strokeWidth={10} strokeOpacity={0.6} />
            <Label x={365} y={104} size={11.5} tone="ochre" bold>3.35 TB/s</Label>
            <Label x={365} y={176} size={11} tone="ochre">weights stream in</Label>
            <Label x={365} y={190} size={11} tone="ochre">every step</Label>
            <Label x={320} y={250} size={11.5} tone="ink" bold>Memory is far away and shared; compute runs in lockstep on a clock.</Label>
          </g>
        ) : (
          <g>
            {Array.from({ length: 4 }).flatMap((_, r) => Array.from({ length: 6 }).map((_, c) => {
              const x = 60 + c * 90, y = 30 + r * 50;
              const lit = (r === 1 && c === 1) || (r === 2 && c === 4);
              return (
                <g key={`${r}-${c}`}>
                  {c < 5 && <line x1={x + 64} x2={x + 90} y1={y + 18} y2={y + 18} stroke={palette.line} strokeWidth={1.5} />}
                  {r < 3 && <line x1={x + 32} x2={x + 32} y1={y + 36} y2={y + 50} stroke={palette.line} strokeWidth={1.5} />}
                  <rect x={x} y={y} width={64} height={36} rx={6} fill={lit ? palette.clay : palette.card} fillOpacity={lit ? 0.18 : 1} stroke={lit ? palette.clay : palette.line} strokeWidth={1.3} />
                  <rect x={x + 5} y={y + 6} width={24} height={24} rx={3} fill={palette.plum} fillOpacity={0.25} />
                  <rect x={x + 33} y={y + 6} width={26} height={24} rx={3} fill={palette.blue} fillOpacity={0.25} />
                  <text x={x + 17} y={y + 22} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>N</text>
                  <text x={x + 46} y={y + 22} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>W</text>
                </g>
              );
            }))}
            <rect x={60} y={236} width={14} height={14} rx={3} fill={palette.plum} fillOpacity={0.25} />
            <Label x={80} y={247} anchor="start" size={11}>N: neuron states</Label>
            <rect x={200} y={236} width={14} height={14} rx={3} fill={palette.blue} fillOpacity={0.25} />
            <Label x={220} y={247} anchor="start" size={11}>W: that core&apos;s synapse weights</Label>
            <rect x={420} y={236} width={14} height={14} rx={3} fill={palette.clay} fillOpacity={0.4} />
            <Label x={440} y={247} anchor="start" size={11}>busy core (others idle)</Label>
            <Label x={320} y={272} size={11.5} tone="ink" bold>Memory sits inside every core; cores wake only when spikes arrive.</Label>
          </g>
        )}
      </Svg>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. One spike's journey across the chip (Stepper).
 * ------------------------------------------------------------------------- */
function SpikeRoute() {
  const steps = [
    { title: "A neuron crosses its threshold", text: <>Inside core A, neuron 37&apos;s membrane potential reaches its threshold. Every other core on the chip is idle and draws almost no dynamic power.</> },
    { title: "Core A sends an address event", text: <>The core does not send a value. It sends a tiny packet that says only &ldquo;core A, neuron 37 fired&rdquo;. This is the <strong>address-event representation</strong>: the address <em>is</em> the message.</> },
    { title: "Routers forward the packet", text: <>Each router looks up the source address in a table and forwards the packet towards every core that has synapses from neuron 37. Here that is cores B and C. On large systems packets also hop between chips.</> },
    { title: "Target cores add the weights", text: <>Cores B and C look up their own local weights for neuron 37 and add them to the potentials of their target neurons. Only the fan-out of this one neuron does any work.</> },
  ];
  const A = { x: 40, y: 50 }, B = { x: 470, y: 30 }, Cc = { x: 470, y: 150 };
  const R = [{ x: 210, y: 100 }, { x: 350, y: 100 }];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={250} label="A spike travels as an address packet from core A through two routers to cores B and C, which add their weights">
        <line x1={150} x2={R[0].x - 18} y1={95} y2={100} stroke={palette.line} strokeWidth={2} />
        <line x1={R[0].x + 18} x2={R[1].x - 18} y1={100} y2={100} stroke={palette.line} strokeWidth={2} />
        <line x1={R[1].x + 14} x2={B.x} y1={92} y2={65} stroke={palette.line} strokeWidth={2} />
        <line x1={R[1].x + 14} x2={Cc.x} y1={108} y2={175} stroke={palette.line} strokeWidth={2} />
        <Blk x={A.x} y={A.y} w={110} h={90} tone="clay" lines={["Core A", "neuron 37", s === 0 ? "v ≥ threshold!" : "fired"]} dim={s >= 2} />
        <Blk x={B.x} y={B.y} w={130} h={70} tone={s === 3 ? "sage" : "line"} lines={["Core B", s === 3 ? "adds its weights" : "idle"]} />
        <Blk x={Cc.x} y={Cc.y} w={130} h={70} tone={s === 3 ? "sage" : "line"} lines={["Core C", s === 3 ? "adds its weights" : "idle"]} />
        {R.map((r, i) => (
          <g key={i}>
            <circle cx={r.x} cy={r.y} r={18} fill={palette.teal} fillOpacity={s === 2 ? 0.3 : 0.1} stroke={palette.teal} strokeWidth={1.5} />
            <text x={r.x} y={r.y + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>R</text>
          </g>
        ))}
        <Label x={280} y={140} size={11}>routers</Label>
        {s === 1 && (
          <motion.g initial={{ x: 0 }} animate={{ x: 30 }} transition={{ duration: 0.8 }}>
            <rect x={150} y={150} width={140} height={36} rx={6} fill={palette.clay} fillOpacity={0.15} stroke={palette.clay} />
            <text x={220} y={166} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={palette.ink}>packet: A · 37</text>
            <text x={220} y={180} textAnchor="middle" fontSize={11} fill={palette.muted}>about 32 bits, no value</text>
          </motion.g>
        )}
        {s === 1 && <motion.circle r={7} fill={palette.clay} initial={{ cx: 150, cy: 95 }} animate={{ cx: 192, cy: 99 }} transition={{ duration: 0.8 }} />}
        {s === 2 && <motion.circle r={7} fill={palette.clay} initial={{ cx: 210, cy: 100 }} animate={{ cx: 350, cy: 100 }} transition={{ duration: 0.8 }} />}
        {s === 2 && <motion.circle r={6} fill={palette.clay} initial={{ cx: 350, cy: 100, opacity: 0 }} animate={{ cx: 466, cy: 66, opacity: 1 }} transition={{ duration: 0.6, delay: 0.8 }} />}
        {s === 2 && <motion.circle r={6} fill={palette.clay} initial={{ cx: 350, cy: 100, opacity: 0 }} animate={{ cx: 466, cy: 174, opacity: 1 }} transition={{ duration: 0.6, delay: 0.8 }} />}
        <Label x={320} y={240} size={11.5} tone="ink" bold>
          {s === 0 ? "one neuron fires; the rest of the chip sleeps" : s === 1 ? "only an address leaves the core" : s === 2 ? "routing tables decide who hears it" : "work = fan-out of this one spike"}
        </Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 3. A TrueNorth-style crossbar core, 4 axons x 4 neurons.
 * ------------------------------------------------------------------------- */
const XW = [
  [1, 0, 2, 0],
  [0, 1, 1, -1],
  [2, 0, 0, 1],
  [0, 2, -1, 1],
];
function Crossbar() {
  const [on, setOn] = useState([true, false, true, false]);
  const sums = [0, 1, 2, 3].map((c) => on.reduce((a, o, r) => a + (o ? XW[r][c] : 0), 0));
  const X0 = 200, Y0 = 50, C = 70;
  const ops = on.reduce((a, o, r) => a + (o ? XW[r].filter((v) => v !== 0).length : 0), 0);
  return (
    <div>
      <Svg w={640} h={410} label="A crossbar core: four input axons as rows, four neurons as columns, with a weight at each crossing. Active axons add their row of weights to the neurons">
        {[0, 1, 2, 3].map((c) => (
          <Label key={c} x={X0 + c * C + C / 2} y={Y0 - 14} size={12} tone="plum" bold>{`neuron ${c + 1}`}</Label>
        ))}
        {[0, 1, 2, 3].map((r) => {
          const y = Y0 + r * C + C / 2;
          return (
            <g key={r} onClick={() => setOn(on.map((v, k) => (k === r ? !v : v)))} style={{ cursor: "pointer" }}>
              <rect x={30} y={y - 18} width={130} height={36} rx={8} fill={on[r] ? palette.clay : palette.card} fillOpacity={on[r] ? 0.2 : 1} stroke={on[r] ? palette.clay : palette.line} strokeWidth={1.5} />
              <text x={95} y={y + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{`axon ${r + 1}: ${on[r] ? "spike" : "quiet"}`}</text>
              <line x1={160} x2={X0 + 4 * C} y1={y} y2={y} stroke={on[r] ? palette.clay : palette.line} strokeWidth={on[r] ? 2.5 : 1.2} />
            </g>
          );
        })}
        {[0, 1, 2, 3].map((c) => (
          <line key={c} x1={X0 + c * C + C / 2} x2={X0 + c * C + C / 2} y1={Y0} y2={Y0 + 4 * C + 10} stroke={palette.plum} strokeOpacity={0.5} strokeWidth={1.2} />
        ))}
        {XW.flatMap((row, r) => row.map((wv, c) => {
          const cx = X0 + c * C + C / 2, cy = Y0 + r * C + C / 2;
          if (wv === 0) return <circle key={`${r}-${c}`} cx={cx} cy={cy} r={3} fill={palette.line} />;
          return (
            <g key={`${r}-${c}`}>
              <circle cx={cx} cy={cy} r={15} fill={palette.card} />
              <circle cx={cx} cy={cy} r={15} fill={on[r] ? palette.clay : palette.card} fillOpacity={on[r] ? 0.3 : 1} stroke={on[r] ? palette.clay : palette.blue} strokeWidth={1.5} />
              <text x={cx} y={cy + 4} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>{wv > 0 ? `+${wv}` : wv}</text>
            </g>
          );
        }))}
        {sums.map((sm, c) => {
          const x = X0 + c * C + C / 2;
          const fire = sm >= 2;
          return (
            <g key={c}>
              <rect x={x - 28} y={Y0 + 4 * C + 14} width={56} height={40} rx={8} fill={fire ? palette.clay : palette.plum} fillOpacity={fire ? 0.3 : 0.12} stroke={fire ? palette.clay : palette.plum} strokeWidth={1.5} />
              <text x={x} y={Y0 + 4 * C + 39} textAnchor="middle" fontSize={13} fontWeight={600} fill={palette.ink}>{`v = ${sm}`}</text>
              <text x={x} y={Y0 + 4 * C + 72} textAnchor="middle" fontSize={11.5} fontWeight={600} fill={fire ? palette.clay : palette.muted}>{fire ? "fires!" : "quiet"}</text>
            </g>
          );
        })}
        <Label x={95} y={Y0 + 4 * C + 39} size={11}>threshold 2</Label>
        <Label x={95} y={Y0 - 14} size={11}>tap an axon</Label>
      </Svg>
      <Stats items={[["Axons spiking", `${on.filter(Boolean).length} of 4`], ["Synaptic additions", ops], ["Neurons firing", sums.filter((v) => v >= 2).length]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. The design spectrum: fixed function to fully programmable (static).
 * ------------------------------------------------------------------------- */
function Spectrum() {
  return (
    <Svg w={640} h={250} label="Three chips on a line from fixed-function to fully programmable: TrueNorth, Loihi 2 and SpiNNaker 2. Efficiency is highest on the left, flexibility on the right">
      <defs>
        <linearGradient id="nm-spec" x1="0" x2="1">
          <stop offset="0%" stopColor="var(--sage)" stopOpacity={0.5} />
          <stop offset="100%" stopColor="var(--blue)" stopOpacity={0.5} />
        </linearGradient>
      </defs>
      <rect x={40} y={110} width={560} height={12} rx={6} fill="url(#nm-spec)" />
      <Blk x={30} y={20} w={170} h={74} tone="sage" lines={["TrueNorth", "IBM, 2014", "one fixed neuron circuit"]} />
      <Blk x={235} y={20} w={170} h={74} tone="plum" lines={["Loihi 2", "Intel, 2021", "programmable neuron cores"]} />
      <Blk x={440} y={20} w={170} h={74} tone="blue" lines={["SpiNNaker 2", "Dresden, 2020s", "152 Arm CPU cores"]} />
      {[115, 320, 525].map((x) => <line key={x} x1={x} x2={x} y1={96} y2={110} stroke={palette.line} strokeWidth={1.5} />)}
      <Label x={40} y={150} anchor="start" size={12} tone="sage" bold>← more efficient per spike</Label>
      <Label x={600} y={150} anchor="end" size={12} tone="blue" bold>more flexible →</Label>
      <Label x={115} y={186} size={11}>neuron model in silicon,</Label>
      <Label x={115} y={200} size={11}>cannot learn on-chip</Label>
      <Label x={320} y={186} size={11}>neuron model as small programs,</Label>
      <Label x={320} y={200} size={11}>graded spikes, on-chip learning</Label>
      <Label x={525} y={186} size={11}>neurons are ordinary software,</Label>
      <Label x={525} y={200} size={11}>plus small matrix accelerators</Label>
      <Label x={320} y={238} size={11.5} tone="ink" bold>The same trade-off as CPU vs ASIC, applied to spikes.</Label>
    </Svg>
  );
}

/* ----------------------------------------------------------------------------
 * 5. How many Loihi 2 chips would it take just to hold a model's weights?
 * Loihi 2: 128 cores x 192 KiB = 24 MiB of on-chip memory (shared by neuron state,
 * synapses and routing, so this is an optimistic upper bound for weights).
 * ------------------------------------------------------------------------- */
function Capacity() {
  const [params, setParams] = useState(8);
  const [bits, setBits] = useState(8);
  const bytes = params * 1e9 * (bits / 8);
  const chipBytes = 128 * 192 * 1024;
  const chips = Math.ceil(bytes / chipBytes);
  const halas = chips / 1152;
  const h100 = Math.ceil(bytes / 80e9);
  const W = 520;
  const frac = Math.min(1, chips / 6000);
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Model size" value={params} min={0.1} max={70} step={0.1} onChange={setParams} format={(v) => `${v.toFixed(1)}B params`} />
        <Slider label="Bits per weight" value={bits} min={1} max={16} onChange={setBits} format={(v) => `${v} bits`} />
      </div>
      <Svg w={640} h={150} label="Number of Loihi 2 chips needed to hold the model's weights, compared with one Hala Point system of 1,152 chips">
        <rect x={60} y={50} width={W} height={34} rx={6} fill={palette.sunken} />
        <motion.rect x={60} y={50} height={34} rx={6} fill={palette.plum} fillOpacity={0.45} stroke={palette.plum}
          initial={false} animate={{ width: Math.max(3, frac * W) }} transition={{ duration: 0.3 }} />
        <line x1={60 + (1152 / 6000) * W} x2={60 + (1152 / 6000) * W} y1={40} y2={94} stroke={palette.ochre} strokeWidth={2} strokeDasharray="4 3" />
        <Label x={60 + (1152 / 6000) * W} y={32} size={11} tone="ochre" bold>one Hala Point (1,152 chips)</Label>
        <Label x={60} y={112} anchor="start" size={11}>0</Label>
        <Label x={60 + W} y={112} anchor="end" size={11}>6,000+ chips</Label>
        <Label x={320} y={138} size={11.5} tone="ink" bold>{`${chips.toLocaleString("en-US")} Loihi 2 chips just to store the weights`}</Label>
      </Svg>
      <Stats items={[
        ["Weights", bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${(bytes / 1e6).toFixed(0)} MB`],
        ["Loihi 2 chips (24 MiB each)", chips.toLocaleString("en-US")],
        ["Hala Point systems", halas.toFixed(2)],
        ["H100s (80 GB each)", h100],
      ]} />
      <p className="mt-2 font-sans text-sm text-muted">Optimistic: assumes every byte of each core&apos;s 192 KiB holds weights, while in practice it also holds neuron state and routing tables.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        In the last chapter you saw that spikes save energy only if two things hold: activity is sparse, and each
        spike&apos;s weight can be fetched cheaply. A GPU is built for the opposite world: dense blocks of numbers and a huge
        memory far from the arithmetic. So researchers have built chips around spikes instead. They are called
        <strong> neuromorphic</strong> chips (&ldquo;shaped like the brain&rdquo;), and three of them define the field: IBM&apos;s
        TrueNorth, Intel&apos;s Loihi 2 and the SpiNNaker 2 machine from Dresden and Manchester.
      </p>
      <p>
        This chapter explains the design ideas they share, walks a spike through a chip, opens up one core to see the
        arithmetic, then compares the three chips and their published results. It ends with an honest verdict on what they can
        and cannot do for AI inference today.
      </p>

      <h2>Four ideas behind every spiking chip</h2>
      <p>
        The enemy is the one you know well: compute and memory sit apart, and moving data between them costs more than computing on it. A GPU fights this with bandwidth (3.35 TB/s of HBM on
        an H100) and with batching, so each weight read is shared by many requests. Neuromorphic chips fight it differently,
        with four ideas:
      </p>

      <Picture3D scene="spikes" title="Most of the chip is resting" caption="A simplified chip with 49 cores. Only four of them have something to do." />
      <ol>
        <li><strong>Many small cores, each with its own memory.</strong> A core holds the state of a few hundred or thousand neurons <em>and</em> the weights of the synapses coming into them, in SRAM right next to the logic. There is no big shared weight memory to stream from.</li>
        <li><strong>Event-driven operation.</strong> A core does nothing until a spike arrives. Many designs have no global clock in the cores at all (they are <em>asynchronous</em>), or tick slowly, so idle cores burn almost no dynamic power.</li>
        <li><strong>Spikes travel as addresses.</strong> A spike carries no value, only the identity of the neuron that fired. The receiver looks up what that means.</li>
        <li><strong>A packet network for fan-out.</strong> One neuron may connect to thousands of others, spread across many cores. Routers copy spike packets to every core that needs them, using lookup tables.</li>
      </ol>
      <Figure title="Keep the weights beside the neurons" caption="Switch between the two chips. Notice where the weights live: in one big memory far from compute on the GPU, and split into small pieces inside every core on the neuromorphic chip, where only cores receiving spikes are busy.">
        <Organisation />
      </Figure>
      <Analogy title="Postal sorting offices, not a factory line">
        <p>
          A GPU is like a factory where every worker processes every item on a conveyor belt, all in step, fed from one giant
          warehouse. A neuromorphic chip is like a country of small post offices. Each office keeps its own files (weights)
          and sits idle until a letter arrives. A letter carries only a return address (&ldquo;neuron 37 fired&rdquo;); the
          receiving office looks up in its own files what to do about mail from that sender. Sorting centres (routers) copy
          and forward letters. The analogy holds well; where it breaks is speed: real letters are slow, while spike packets
          cross a chip in nanoseconds.
        </p>
      </Analogy>

      <h2>One spike&apos;s journey</h2>
      <p>
        The scheme for sending spikes is called the <strong>address-event representation (AER)</strong>, and it is decades old:
        the address of the neuron that fired is the whole message. Follow one spike through a chip.
      </p>
      <Figure title="A spike is only an address" caption="Step through. Notice that the packet carries only an address, that routers decide who receives it, and that only the cores holding synapses from neuron 37 do any work.">
        <SpikeRoute />
      </Figure>
      <p>
        Why go to this trouble? Compare the traffic for a layer of one million neurons, 2% of which fire in a time step. A dense
        design passes one million 8-bit activations: 8 million bits. An event-driven design sends 20,000 packets of about 32
        bits each (20 bits are enough to name one of a million neurons, plus some routing bits): about 640,000 bits, roughly 12
        times less. At 50% activity the event design sends 16 million bits and loses. The same sparsity rule from the previous
        chapter shows up again, now in the network instead of the arithmetic.
      </p>
      <p>
        There is a hidden cost on the receiving side: <strong>fan-out</strong>. If neuron 37 connects to 1,000 targets, its one
        packet becomes 1,000 weight lookups and 1,000 additions. The cost of a spike scales with how many synapses it reaches,
        so chips are rated in <strong>synaptic operations per second (SOPS)</strong>, one SOP being one spike crossing one
        synapse.
      </p>

      <h2>Inside a core: the crossbar</h2>
      <p>
        TrueNorth&apos;s cores show the arithmetic most plainly. Each core is a grid called a <strong>crossbar</strong>: 256
        input lines, called <strong>axons</strong>, run across as rows, and 256 neurons run down as columns. At each crossing a
        bit says whether that axon connects to that neuron; the weight comes from a small table in the neuron (each axon has a
        type, and each neuron stores one weight per type). The figure simplifies this to one weight per crossing. When a spike arrives on an axon,
        every neuron with a connection on that row adds the weight to its potential. In one time step, a core sums the rows of
        all axons that spiked, then each neuron checks its threshold.
      </p>
      <Figure title="One spike wakes one row" caption="Tap axons on and off. Notice that each spiking axon adds its whole row of weights into the neurons below, and only crossings on active rows do work. With axons 1 and 3 spiking, neuron 1 gets 1 + 2 = 3 and fires.">
        <Crossbar />
      </Figure>
      <p>
        Work it through for the starting state: axons 1 and 3 spike. Neuron 1 receives +1 from axon 1 and +2 from axon 3, total
        3, which crosses the threshold of 2, so it fires. Neuron 3 receives +2 from axon 1 and nothing from axon 3, so it fires
        too. Neuron 4 gets only +1 and stays quiet. The core did 4 additions, one per non-zero weight on an active row, instead
        of the 16 multiply-adds of a dense 4×4 layer. Notice this is a dot product, the same operation as a matrix-vector
        multiply, done row by row and only for rows that are non-zero.
      </p>
      <Callout kind="note">
        You met a crossbar in <em>Analog in-memory computing</em>, where the weights are stored as conductances and the
        sum happens as electric current. TrueNorth&apos;s crossbar is fully digital: the grid is a picture of the memory layout,
        and the additions are done by ordinary logic.
      </Callout>

      <h2>Three chips, three philosophies</h2>
      <p>
        All three chips use the ideas above. They differ in one big choice: how much of the neuron is fixed in silicon and how
        much is software. This is the same trade-off you met in <em>TPUs, Inferentia, Trainium and Gaudi</em> and <em>Cerebras, Groq and SambaNova</em>: a fixed-function
        design versus a programmable processor.
      </p>
      <Figure title="Low energy or easy to program" caption="Notice the trade-off running along the bar: TrueNorth bakes one neuron into silicon for the lowest energy, Loihi 2 lets you program the neuron, and SpiNNaker 2 runs neurons as ordinary software on Arm cores.">
        <Spectrum />
      </Figure>

      <h3>TrueNorth (IBM, 2014): the fixed-function pioneer</h3>
      <p>
        TrueNorth, described in <em>Science</em> in 2014, packs 4,096 crossbar cores of 256 neurons each onto one 28 nm chip
        with 5.4 billion transistors: about 1 million neurons and 256 million synapses. Its cores are asynchronous, and spikes
        are processed in 1 ms ticks to match biological speeds. Running a real-time video-recognition network on a 400×240
        stream at 30 frames per second, it drew about 63 mW. That is the power of a small LED.
      </p>
      <p>
        The price of that efficiency was rigidity. The neuron circuit is fixed, synapses are binary connections with a few
        shared weight values per neuron, and there is no learning on-chip: networks are trained elsewhere and squeezed into
        TrueNorth&apos;s constraints. IBM did not pursue it as a product, but it proved that a million-neuron event-driven chip
        could run at milliwatts and shaped every design since.
      </p>

      <h3>Loihi 2 (Intel, 2021): programmable neurons</h3>
      <p>
        Intel&apos;s Loihi 2 was one of the first chips made on the Intel 4 process. A 31 mm² die with about 2.3 billion
        transistors holds 128 neuromorphic cores, each with 192 KiB of memory, plus six small x86 cores for management and data
        movement. It supports up to about 1 million neurons and 120 million synapses. Three features matter:
      </p>
      <ul>
        <li><strong>Programmable neuron models.</strong> The neuron update is a small program (microcode), so you can run LIF, resonating neurons or sigma-delta neurons that send only changes, not just one baked-in circuit.</li>
        <li><strong>Graded spikes.</strong> A spike can carry an integer payload (messages up to 32 bits), instead of a single bit. This addresses the precision problem from the previous chapter: one graded spike can replace many binary ones.</li>
        <li><strong>On-chip learning.</strong> Synapses can update themselves with programmable local rules, such as variants of STDP.</li>
      </ul>
      <p>
        Intel builds Loihi 2 into larger systems. <strong>Hala Point</strong> (2024) combines 1,152 Loihi 2 chips into a box of six
        rack units, about the size of a microwave oven: 140,544 neuromorphic cores, about 1.15 billion neurons and 128 billion
        synapses, at up to 2,600 W. Intel programs these chips with Lava, an open-source framework, and makes them available
        mainly to research partners.
      </p>

      <h3>SpiNNaker 2 (TU Dresden, Manchester, SpiNNcloud): neurons as software</h3>
      <p>
        SpiNNaker takes the opposite approach to TrueNorth. Its first generation, from the University of Manchester, used 18 small
        Arm cores per chip and was built into a machine with about a million cores. SpiNNaker 2, made on GlobalFoundries&apos;
        22 nm FDX process, puts 152 Arm Cortex-M4F processor cores on each chip, each with 128 KB of SRAM, plus 2 GB of DRAM per
        chip. Neurons are ordinary programs on these cores, so any neuron model, or plain non-spiking code, can run.
      </p>
      <p>
        To claw back efficiency, each core has a small multiply-accumulate array for 8- and 16-bit matrix math, accelerators for
        exponentials and logarithms, random-number generators, and per-core dynamic voltage and frequency scaling: a quiet core
        lowers its clock and voltage. Boards carry 48 chips, and the system in Dresden, commercialised by SpiNNcloud, has about
        5 million cores across roughly 35,000 chips. The MAC arrays mean SpiNNaker 2 can run hybrid models, part spiking and part
        ordinary dense layers.
      </p>
      <DataTable
        head={["", "TrueNorth", "Loihi 2", "SpiNNaker 2"]}
        rows={[
          ["Year, maker", "2014, IBM", "2021, Intel", "2020s, TU Dresden / SpiNNcloud"],
          ["Process", "28 nm", "Intel 4", "22 nm FDX"],
          ["Cores per chip", "4,096 crossbar cores", "128 neuromorphic + 6 x86", "152 Arm Cortex-M4F"],
          ["Neurons per chip", "about 1 million", "up to about 1 million", "set by software"],
          ["Synapses per chip", "256 million", "about 120 million", "set by memory (2 GB DRAM per chip)"],
          ["Neuron model", "fixed circuit", "programmable microcode", "any program"],
          ["Spikes", "binary", "binary or graded (integer payload)", "any packet"],
          ["On-chip learning", "no", "yes, programmable rules", "yes, in software"],
          ["Largest system", "16-chip boards (research)", "Hala Point: 1,152 chips, 1.15B neurons", "about 5 million cores, 35,000 chips"],
        ]}
      />
      <p>
        Smaller commercial chips aim the same ideas at the edge: BrainChip&apos;s Akida, and SynSense&apos;s Speck, which puts an
        event camera and a spiking processor on one chip, target always-on vision, audio and sensor tasks at milliwatts.
      </p>

      <h2>Scale: how close to a brain?</h2>
      <p>
        Neuromorphic systems are often described by neuron counts, so it helps to see them on one scale. A human brain has about
        86 billion neurons and very roughly 100 trillion synapses.
      </p>
      <Figure title="Still about 1% of a brain" caption="Notice the log scale: each step is ten times more. Hala Point reaches about 1.3% of a human brain's neuron count, and about 0.1% of its synapses.">
        <Bars log format={(v) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : `${(v / 1e6).toFixed(0)}M`)} items={[
          { label: "TrueNorth, one chip", value: 1e6, tone: "sage" },
          { label: "Loihi 2, one chip", value: 1e6, tone: "plum" },
          { label: "Kapoho Point board (8 Loihi 2 chips)", value: 8e6, tone: "plum" },
          { label: "Hala Point (1,152 Loihi 2 chips)", value: 1.15e9, tone: "plum" },
          { label: "Human brain (approximate)", value: 86e9, tone: "teal" },
        ]} />
      </Figure>
      <p>
        Neuron counts make good headlines but say little about usefulness. A Loihi 2 neuron is far simpler than a biological
        one, and an LLM has no &ldquo;neurons&rdquo; in this sense at all. What matters for inference is how many weights a system
        can hold and how fast it can use them, which brings us to results.
      </p>

      <h2>What the results actually show</h2>
      <h3>Keyword spotting: a clean, honest comparison</h3>
      <p>
        One of the most careful early benchmarks (Blouw and colleagues, 2018) ran the same small keyword-spotting network, which
        listens for a spoken word, on several devices at batch size 1, as an always-on device would. Energy per inference:
      </p>
      <Figure title="Low energy, but only on small jobs" caption="Notice the log scale. At batch size 1 the first-generation Loihi used about 5 times less energy per inference than the Movidius stick and about 100 times less than the GPU of the time, at the same accuracy.">
        <Bars log format={(v) => `${v} mJ`} items={[
          { label: "GPU (Quadro K4000, 2013-era)", value: 29.8, tone: "clay" },
          { label: "CPU (Xeon E5-2630)", value: 6.3, tone: "clay" },
          { label: "Jetson TX1", value: 5.6, tone: "ochre" },
          { label: "Movidius Neural Compute Stick", value: 1.5, tone: "ochre" },
          { label: "Loihi (first generation)", value: 0.27, tone: "sage" },
        ]} />
      </Figure>
      <p>
        The paper is honest about its limits, and those limits teach the general lesson. The GPU and CPU were not built for
        batch 1: their energy per inference falls steeply with batching, which closes much of the gap, while Loihi and Movidius
        could only run batch 1. The GPU was also several generations old. The fair conclusion is narrow but real:
        <em> for a small, always-on, one-input-at-a-time task, a neuromorphic chip uses very little energy</em>.
      </p>

      <h3>Language models on Loihi 2</h3>
      <p>
        In 2025 Intel researchers ran a 370-million-parameter language model on Loihi 2. They did not use a transformer.
        They used a &ldquo;MatMul-free&rdquo; model, built from ternary weights and a recurrent design with element-wise
        updates, chosen because it maps onto neuromorphic cores. Their preliminary numbers: up to 3 times higher throughput and
        2 times less energy than transformer models on an edge GPU. That is promising, but notice the conditions: a small model,
        redesigned for the chip, compared against an edge GPU rather than a datacenter accelerator at large batch.
      </p>

      <h3>Reading efficiency claims</h3>
      <p>
        Intel quotes Hala Point at over 15 trillion 8-bit operations per second per watt (TOPS/W) on conventional deep
        networks. An H100 at its 1,979 dense INT8 TOPS and 700 W manages about 2.8 TOPS/W. Is Hala Point five times better? The
        footnote matters: Intel measured a multi-layer perceptron pruned to 10:1 sparsity, with sigma-delta neurons and about 10%
        activity, fed random noise. The H100 number is for dense math. The two numbers measure different things, so they
        cannot be compared directly.
      </p>
      <Callout kind="warn">
        When you read a neuromorphic efficiency claim, ask four questions. What was the baseline, and how old was it? What batch
        size did the baseline run at? Was the workload sparse, and would the baseline also benefit from that sparsity? Were
        memory, routing and idle power counted? Many headline ratios shrink sharply once these are equalised.
      </Callout>

      <h2>The honest verdict: too little memory for big models</h2>
      <p>
        So where do neuromorphic chips stand for AI inference? The single biggest obstacle is not the spikes. It is memory
        capacity. Weights live in small SRAMs next to the neurons, and that is exactly what makes each spike cheap. But SRAM is
        tiny. A Loihi 2 chip has 128 × 192 KiB = 24 MiB of core memory in total, for neuron state, weights and routing together.
        Llama 3 8B in INT8 is 8 GB. Work it out:
      </p>
      <Tex block>{"\\frac{8 \\times 10^{9}\\ \\text{bytes}}{24 \\times 1{,}048{,}576\\ \\text{bytes per chip}} \\approx 318\\ \\text{chips}"}</Tex>
      <p>
        That is more than 300 Loihi 2 chips just to hold the weights of a small LLM, even if every byte went to weights. A single
        H100 holds it in a tenth of its HBM. A 70B model would need more than two full Hala Point systems.
      </p>
      <Figure title="Even a small model needs dozens of chips" caption="Drag the model size and bits per weight. Notice that even a 1B model needs dozens of Loihi 2 chips, and that 70B models overflow a whole Hala Point system, while one or two H100s hold them.">
        <Capacity />
      </Figure>
      <Picture>
        <p>
          A neuromorphic chip is a city of tiny post offices, each holding a few files and waking only when mail arrives. That
          is wonderful when mail is rare and the files are few: sensors, control loops, small always-on models. It struggles
          when every office gets mail every moment (dense layers) and when the files would fill a warehouse (billions of
          weights). GPUs are the warehouse with a giant conveyor belt.
        </p>
      </Picture>
      <DataTable
        head={["What works today", "What is hype", "What blocks wider use"]}
        rows={[
          ["Always-on sensing at milliwatts: keyword spotting, gestures, event cameras", "Brain-scale neuron counts as a measure of intelligence", "Memory: megabytes of SRAM per chip, not gigabytes of HBM"],
          ["Low-latency control and robotics with sparse event input", "Efficiency ratios against old GPUs at batch 1", "Dense workloads (prefill, large batches) remove the sparsity advantage"],
          ["Some optimisation and sparse-coding problems, where research shows large energy gains over CPUs", "Sparse-network TOPS/W compared with dense GPU TOPS/W", "Software: Lava, snnTorch and friends are tiny next to PyTorch and CUDA"],
          ["Research into on-chip learning and new neuron models", "Neuromorphic chips replacing GPUs for LLM serving", "Models must be redesigned (ternary, recurrent, spiking) to fit the chip"],
        ]}
      />
      <p>
        The ideas outlast the chips, though. Doing work only when something changes, keeping weights next to compute, and
        sending small messages instead of dense tensors all reappear in mainstream designs: in activation sparsity, in the
        on-chip SRAM of Groq and Cerebras, and in the in-memory computing of the previous lesson.
      </p>

      <Quiz
        q="A layer has 1 million neurons. Spike packets are 32 bits; a dense design sends 8-bit activations. Above roughly what fraction of neurons firing per step does the event-driven design send more bits?"
        choices={["About 2%", "About 25%", "About 50%", "Never: spikes always send fewer bits"]}
        answer={1}
        explain="Dense: 1M × 8 = 8M bits. Event: f × 1M × 32 bits. They are equal at f = 8/32 = 25%. Above a quarter of neurons firing, the addresses cost more than just sending the values."
      />
      <Quiz
        q="Why does a neuromorphic chip struggle to hold an LLM, even though Hala Point has 1.15 billion neurons?"
        choices={[
          "Its neurons are too slow",
          "Weights live in small on-chip SRAMs (about 24 MiB per Loihi 2 chip), so billions of weights need hundreds or thousands of chips",
          "LLMs use floating point, which neuromorphic chips cannot represent at all",
          "Neuromorphic chips cannot do additions",
        ]}
        answer={1}
        explain="The design keeps weights beside each neuron to make spikes cheap, but SRAM is small. An 8 GB model needs about 318 Loihi 2 chips just for storage, versus a fraction of one GPU's HBM. Neuron counts do not measure weight capacity."
      />

      <Recap items={[
        <>Neuromorphic chips use many small cores that keep neuron state and weights in local SRAM, work only when spikes arrive, and send spikes as address packets through routers.</>,
        <>The cost of a spike is its fan-out: one synaptic operation per target, so efficiency depends on sparse activity.</>,
        <>TrueNorth fixed one neuron circuit in silicon for about 63 mW; Loihi 2 makes neurons programmable with graded spikes and on-chip learning; SpiNNaker 2 runs neurons as software on 152 Arm cores per chip.</>,
        <>Real wins are in small, sparse, always-on, batch-1 tasks; headline ratios often compare against old GPUs, small batches or dense baselines.</>,
        <>The main blocker for LLM inference is memory capacity: about 24 MiB per Loihi 2 chip means hundreds of chips for an 8B model.</>,
      ]} />
      <p>
        You now know what brain-like chips offer: very little energy when little happens, and no advantage when everything happens at once. Both lessons of
        Part H so far kept using electrons. The last lesson swaps them for light.
      </p>
      <p>Next: <em>MZI meshes and microrings</em>, because light can multiply and add as it travels, with no charge to push through wires.</p>
    </>
  );
}
