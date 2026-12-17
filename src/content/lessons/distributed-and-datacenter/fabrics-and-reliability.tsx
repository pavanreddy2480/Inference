"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tex, palette } from "@/components/kit";

function LeafSpine() {
  const [dead, setDead] = useState<number | null>(null);
  const spines = [0, 1, 2, 3];
  const leaves = [0, 1, 2, 3];
  const sx = (i: number) => 110 + i * 150, lx = (i: number) => 110 + i * 150;
  const alive = spines.filter((s) => s !== dead);
  return (
    <div>
      <Svg w={680} h={300} label="Two-level leaf-spine network; clicking a spine switch simulates its failure">
        {spines.flatMap((s) => leaves.map((l) => (
          <line key={`${s}-${l}`} x1={sx(s)} y1={60} x2={lx(l)} y2={170} stroke={s === dead ? palette.line : palette.clay} strokeWidth={1.6}
            strokeOpacity={s === dead ? 0.25 : 0.5} strokeDasharray={s === dead ? "4 4" : undefined} />
        )))}
        {spines.map((s) => (
          <g key={s} onClick={() => setDead(dead === s ? null : s)} style={{ cursor: "pointer" }} role="button" aria-label={`Toggle failure of spine ${s + 1}`}>
            <rect x={sx(s) - 44} y={30} width={88} height={34} rx={8} fill={s === dead ? palette.sunken : palette.plum} fillOpacity={s === dead ? 1 : 0.25} stroke={s === dead ? palette.clay : palette.plum} strokeWidth={1.5} />
            <Label x={sx(s)} y={52} size={12} bold tone="ink">{s === dead ? "spine ✕" : `spine ${s + 1}`}</Label>
          </g>
        ))}
        {leaves.map((l) => (
          <g key={l}>
            <rect x={lx(l) - 44} y={170} width={88} height={34} rx={8} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} strokeWidth={1.5} />
            <Label x={lx(l)} y={192} size={12} bold tone="ink">leaf {l + 1}</Label>
            {[-30, -10, 10, 30].map((d) => (
              <g key={d}>
                <line x1={lx(l) + d} y1={204} x2={lx(l) + d} y2={236} stroke={palette.line} strokeWidth={1.4} />
                <rect x={lx(l) + d - 8} y={236} width={16} height={16} rx={3} fill={palette.sage} fillOpacity={0.4} stroke={palette.sage} />
              </g>
            ))}
          </g>
        ))}
        <Label x={340} y={282} size={11}>squares = GPUs/NICs. Click a spine to fail it.</Label>
      </Svg>
      <p className="mt-2 text-sm text-soft">
        {dead === null
          ? "All 4 spine switches are up: any two leaves have 4 equal-length paths, so traffic is spread (ECMP) and full bisection bandwidth is available."
          : `Spine ${dead + 1} is down. Every leaf pair still has ${alive.length} paths, so the fabric stays connected but with ${(alive.length / 4 * 100).toFixed(0)}% of its cross-leaf bandwidth. Jobs slow down, not stop (if routing reacts quickly).`}
      </p>
    </div>
  );
}

function Reliability() {
  const [gpus, setGpus] = useState(16384);
  const [mtbf, setMtbf] = useState(50000); // hours per GPU (all interruption causes)
  const [ckpt, setCkpt] = useState(120); // seconds
  const [interval, setIntervalMin] = useState(30); // minutes
  const clusterH = mtbf / gpus; // hours
  const M = clusterH * 3600;
  const tau = interval * 60;
  const lost = Math.min(1, ckpt / tau + tau / (2 * M));
  const opt = Math.sqrt(2 * ckpt * M) / 60;
  return (
    <div className="space-y-2">
      <Slider label="GPUs in the job" value={gpus} min={1024} max={131072} step={1024} onChange={setGpus} format={(v) => `${(v / 1024).toFixed(0)}K`} />
      <Slider label="Per-GPU MTBF" value={mtbf} min={10000} max={200000} step={5000} onChange={setMtbf} format={(v) => `${(v / 1000).toFixed(0)}k h`} />
      <Slider label="Checkpoint write time" value={ckpt} min={5} max={600} step={5} onChange={setCkpt} format={(v) => `${v} s`} />
      <Slider label="Checkpoint interval" value={interval} min={2} max={240} onChange={setIntervalMin} format={(v) => `${v} min`} />
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["Job interruption every", clusterH >= 1 ? `${clusterH.toFixed(1)} h` : `${(clusterH * 60).toFixed(0)} min`], ["Best interval ≈", `${opt.toFixed(0)} min`], ["Time lost to ckpt + redo", `${(lost * 100).toFixed(1)}%`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="text-xs text-muted">Model: lost ≈ C/τ + τ/(2M) for checkpoint cost C, interval τ and mean time between failures M. It ignores restart time, which adds more. The defaults are in the ballpark of what Meta reported for a 16K-GPU Llama 3 run (hundreds of interruptions over ~54 days); treat it as an illustration.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        At thousands of GPUs, two things dominate: the network must move gradients and activations without becoming the bottleneck, and something will
        always be broken. Systems at scale are designed around both facts.
      </p>

      <h2>The network: scale-up vs scale-out</h2>
      <p>
        Inside a node or rack, GPUs share a fast switched domain (NVLink). Between nodes, each GPU typically has its own network card (200–800 Gb/s) feeding an
        InfiniBand or RoCE Ethernet fabric. This scale-out network is usually a <strong>fat tree</strong> (also called leaf-spine or Clos): servers attach to leaf switches, and leaves
        connect to spines, so every pair of leaves has many equal paths.
      </p>
      <Figure caption="A two-level leaf-spine fabric. Failing a spine removes bandwidth but not connectivity.">
        <LeafSpine />
      </Figure>
      <ul>
        <li><strong>Bisection bandwidth:</strong> the bandwidth across the narrowest cut of the network. A full-bisection fat tree lets half the machines talk to the other half at full speed; cheaper <em>oversubscribed</em> designs cut it by a ratio.</li>
        <li><strong>Congestion and routing:</strong> collectives send huge, synchronized flows that hash poorly onto paths. Adaptive routing, congestion control and topology-aware job placement keep a few hot links from slowing the whole job.</li>
        <li><strong>Tail latency:</strong> a collective finishes only when its slowest link does, so one slow link delays every GPU.</li>
        <li>Larger clusters add more tiers (three levels) or alternative topologies such as rails (each GPU index uses its own network) to keep hop counts and cost under control.</li>
      </ul>

      <Callout>
        Synchronous training is as slow as its slowest component. Cluster design is mostly about eliminating stragglers.
      </Callout>

      <h2>Reliability: failure is routine</h2>
      <p>
        If one GPU fails on average every <Tex>{"M_{gpu}"}</Tex> hours, a job on <Tex>{"N"}</Tex> of them is interrupted about every <Tex>{"M_{gpu}/N"}</Tex> hours.
        Faults come from GPUs and their HBM, network links and optics, hosts, power and cooling, and silent data corruption. The defense is <strong>checkpointing</strong>: periodically save
        training state, and on failure restart from the last save.
      </p>
      <Figure caption="Try the defaults, then add GPUs. Checkpoint too rarely and failures waste work; checkpoint too often and saving wastes time.">
        <Reliability />
      </Figure>
      <p>Practical systems add:</p>
      <ul>
        <li>fast asynchronous checkpointing (write to local memory or NVMe first, drain to storage in the background);</li>
        <li>automatic detection, node eviction and restart with spare nodes held in reserve;</li>
        <li>health checks and burn-in before jobs start, and monitoring of stragglers, thermal throttling and link errors;</li>
        <li>for inference fleets, replication and load balancing, so a failure removes capacity instead of an entire job.</li>
      </ul>
      <Callout kind="warn" title="Silent errors">
        The worst failures do not crash anything: a faulty GPU can return slightly wrong numbers. Detecting them needs checks like loss spikes, gradient-norm monitoring and periodic cross-replica comparison.
      </Callout>
    </>
  );
}
