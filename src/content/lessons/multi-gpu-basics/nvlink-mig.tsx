"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, Tabs, DataTable, palette, type Tone } from "@/components/kit";

function Topology() {
  const cx = 340, cy = 140, r = 100;
  const pos = Array.from({ length: 8 }).map((_, i) => [cx + r * Math.cos((i / 8) * 2 * Math.PI - Math.PI / 2) * 1.5, cy + r * Math.sin((i / 8) * 2 * Math.PI - Math.PI / 2)] as const);
  return (
    <Svg w={680} h={290} label="Eight GPUs connected through an NVSwitch so every pair has full bandwidth">
      {pos.map(([x, y], i) => <line key={i} x1={x} y1={y} x2={cx} y2={cy} stroke={palette.clay} strokeWidth={2.5} strokeOpacity={0.6} />)}
      <rect x={cx - 52} y={cy - 22} width={104} height={44} rx={10} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={cx} y={cy + 4} size={13} bold tone="ink">NVSwitch</Label>
      {pos.map(([x, y], i) => (
        <g key={i}>
          <rect x={x - 28} y={y - 16} width={56} height={32} rx={8} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
          <Label x={x} y={y + 4} size={12} bold tone="ink">GPU {i}</Label>
        </g>
      ))}
      <Label x={340} y={284} size={11}>Any GPU reaches any other at full link bandwidth, through the switch.</Label>
    </Svg>
  );
}

const links: [string, number][] = [["PCIe Gen5 x16 (~64 GB/s per direction)", 64], ["NVLink 4, H100 (~450 GB/s per direction)", 450], ["NVLink 5, Blackwell (~900 GB/s per direction)", 900]];

function LinkCompare() {
  const [mb, setMb] = useState(256);
  return (
    <div className="space-y-2">
      <Slider label="Message size" value={mb} min={1} max={2048} onChange={setMb} format={(v) => `${v} MB`} />
      {links.map(([n, bw]) => {
        const ms = (mb * 1e6) / (bw * 1e9) * 1000;
        return (
          <div key={n}>
            <div className="flex justify-between text-xs text-soft"><span>{n}</span><span className="font-mono text-ink">{ms.toFixed(2)} ms</span></div>
            <div className="h-3 rounded-full bg-sunken"><div className="h-3 rounded-full" style={{ width: `${Math.min(100, (ms / ((mb * 1e6) / 64e9 * 1000)) * 100)}%`, background: palette.clay, opacity: 0.7 }} /></div>
          </div>
        );
      })}
      <p className="text-xs text-muted">Peak numbers, one direction, ignoring latency and protocol overhead.</p>
    </div>
  );
}

const profiles: { name: string; per: number; max: number }[] = [
  { name: "1g.10gb", per: 1, max: 7 },
  { name: "2g.20gb", per: 2, max: 3 },
  { name: "3g.40gb", per: 3, max: 2 },
  { name: "7g.80gb", per: 7, max: 1 },
];
const tones: Tone[] = ["clay", "blue", "sage", "plum", "ochre", "teal", "clay"];

function Mig() {
  const [pi, setPi] = useState(1);
  const p = profiles[pi];
  const used = p.per * p.max;
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        {profiles.map((q, i) => (
          <button key={q.name} onClick={() => setPi(i)} className={`rounded-full border px-3 py-1 font-mono text-xs transition ${i === pi ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`}>{q.name}</button>
        ))}
      </div>
      <Svg w={680} h={150} label="A GPU divided into up to seven compute slices, grouped into isolated MIG instances">
        <rect x={20} y={20} width={640} height={96} rx={12} fill={palette.sunken} stroke={palette.line} />
        {Array.from({ length: 7 }).map((_, s) => {
          const inst = Math.floor(s / p.per);
          const live = inst < p.max && s < used;
          return <rect key={s} x={30 + s * 90.5} y={30} width={86} height={76} rx={8}
            fill={live ? palette[tones[inst % tones.length]] : palette.card} fillOpacity={live ? 0.35 : 0.5} stroke={live ? palette[tones[inst % tones.length]] : palette.line} strokeDasharray={live ? undefined : "4 4"} />;
        })}
        {Array.from({ length: p.max }).map((_, i) => (
          <Label key={i} x={30 + (i * p.per + p.per / 2) * 90.5 - 2} y={73} size={12} bold tone="ink">{`inst ${i + 1}`}</Label>
        ))}
        <Label x={340} y={140} size={11}>7 compute slices (SMs) and 8 memory slices; dashed = unused</Label>
      </Svg>
      <p className="mt-2 text-sm text-soft">{p.max} × <span className="font-mono text-ink">{p.name}</span> instance{p.max > 1 ? "s" : ""}, using {used} of 7 compute slices{used < 7 ? " (the rest sit idle)" : ""}. Each instance has its own SMs, cache and memory bandwidth, and a fault in one does not touch the others.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Two separate ideas live here. <strong>NVLink and NVSwitch</strong> join many GPUs so they behave like one larger machine.
        <strong> MIG</strong> does the opposite and carves one GPU into several smaller, isolated ones.
      </p>

      <h2>Scale-up links: NVLink and NVSwitch</h2>
      <p>
        PCIe, the standard link to a GPU, is built around a CPU-centred tree and offers tens of GB/s. Tensor parallelism and
        expert parallelism exchange data on every layer, so they need much more. NVLink is a GPU-to-GPU link roughly an order of magnitude faster
        than PCIe, and an <strong>NVSwitch</strong> chip lets every GPU in a group reach every other at full speed instead of through a ring or mesh.
        In an 8-GPU H100 server, each GPU has about 900 GB/s of total NVLink bandwidth (both directions); newer rack-scale systems
        extend the switched domain to 72 GPUs.
      </p>
      <Figure caption="An 8-GPU node with a fully connected switched fabric.">
        <Topology />
      </Figure>
      <Figure caption="Time to move one message over each link. This is the gap that makes TP impractical over PCIe.">
        <LinkCompare />
      </Figure>
      <Callout>
        The set of GPUs joined by a fast, switched fabric is the <strong>scale-up domain</strong>. Communication-heavy parallelism (TP, EP) should stay inside it;
        traffic between domains uses slower networks like InfiniBand or Ethernet (the scale-out network).
      </Callout>

      <h2>Slicing one GPU: MIG</h2>
      <p>
        A small model or low-traffic service may use a fraction of a big GPU. Multi-Instance GPU (MIG) on A100, H100 and later partitions the GPU in hardware into
        up to seven instances, each with dedicated compute, cache and memory bandwidth. Unlike simply running processes side by side, instances do not slow each other down,
        which gives predictable latency and clean multi-tenant isolation.
      </p>
      <Figure caption="Choose a profile (naming: compute slices g, memory GB). Profiles available vary by GPU.">
        <Mig />
      </Figure>
      <DataTable
        head={["", "NVLink / NVSwitch", "MIG"]}
        rows={[
          ["Direction", "Combine GPUs", "Divide a GPU"],
          ["Helps", "Models too big or slow for one GPU", "Many small workloads sharing one GPU"],
          ["Cost", "Switch hardware, power, limited domain size", "Fixed slice sizes; some slices may go unused"],
        ]}
      />
      <Callout kind="warn" title="Check your hardware">
        Bandwidth figures depend on the exact GPU and platform generation, and quoting “bidirectional” totals doubles the per-direction numbers. Always compare like with like.
      </Callout>
    </>
  );
}
