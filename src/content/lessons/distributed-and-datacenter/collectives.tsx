"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Tex, palette } from "@/components/kit";

const N = 4;
const names = ["A", "B", "C", "D"];

/** Simulate ring all-reduce. cell[g][c] = set of contributing GPUs (sorted string). */
function simulate(step: number): string[][] {
  let cell: Set<number>[][] = Array.from({ length: N }, (_, g) => Array.from({ length: N }, () => new Set([g])));
  const clone = (c: Set<number>[][]) => c.map((r) => r.map((s) => new Set(s)));
  for (let s = 1; s <= step; s++) {
    const next = clone(cell);
    for (let g = 0; g < N; g++) {
      const to = (g + 1) % N;
      if (s <= N - 1) {
        const c = (((g - (s - 1)) % N) + N) % N; // reduce-scatter: send chunk, receiver adds
        cell[g][c].forEach((v) => next[to][c].add(v));
      } else {
        const k = s - N; // all-gather
        const c = (((g + 1 - k) % N) + N) % N;
        next[to][c] = new Set(cell[g][c]);
      }
    }
    cell = next;
  }
  return cell.map((r) => r.map((s) => [...s].sort().map((i) => names[i]).join("")));
}

function RingDemo() {
  const steps = [
    { title: "Start", text: "Four GPUs (A–D) each hold their own gradient vector, cut into four chunks. Goal: every GPU ends with the sum of all four vectors. A cell shows whose data it contains." },
    { title: "Reduce-scatter, round 1", text: "Each GPU sends one chunk to its right-hand neighbour, which adds it to its own copy. All links are busy at once." },
    { title: "Reduce-scatter, round 2", text: "Each GPU forwards a chunk that already includes some neighbours' contributions." },
    { title: "Reduce-scatter, round 3", text: "After N−1 rounds each GPU owns one chunk that is the complete sum (four letters: ABCD)." },
    { title: "All-gather, round 1", text: "Now the finished chunks circulate. Receivers overwrite instead of add." },
    { title: "All-gather, round 2", text: "Complete chunks keep travelling around the ring." },
    { title: "All-gather, round 3", text: "Every GPU holds every complete chunk: the all-reduce is done after 2(N−1) rounds." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const g = simulate(s);
      const gx = 120, cw = 100, rh = 52;
      return (
        <Svg w={620} h={250} label="Ring all-reduce state on four GPUs after each round">
          {[0, 1, 2, 3].map((c) => <Label key={c} x={gx + c * cw + 44} y={22} size={12} bold>chunk {c + 1}</Label>)}
          {g.map((row, i) => (
            <g key={i}>
              <Label x={gx - 14} y={64 + i * rh} anchor="end" size={13} bold tone="ink">GPU {names[i]}</Label>
              {row.map((txt, c) => {
                const full = txt.length === N;
                return (
                  <g key={c}>
                    <motion.rect x={gx + c * cw} y={40 + i * rh} width={88} height={38} rx={8} animate={{ fillOpacity: full ? 0.45 : 0.15 }} fill={full ? palette.sage : palette.blue} stroke={full ? palette.sage : palette.blue} strokeWidth={1.5} />
                    <Label x={gx + c * cw + 44} y={64 + i * rh} size={13} tone="ink" bold>{txt}</Label>
                  </g>
                );
              })}
            </g>
          ))}
          <Label x={310} y={246} size={11}>green = chunk fully reduced</Label>
        </Svg>
      );
    }} />
  );
}

function CostCalc() {
  const [n, setN] = useState(8);
  const [gb, setGb] = useState(10);
  const [bw, setBw] = useState(450);
  const t = (2 * (n - 1)) / n * (gb * 1e9) / (bw * 1e9);
  return (
    <div className="space-y-2">
      <Slider label="GPUs in ring" value={n} min={2} max={1024} onChange={setN} />
      <Slider label="Data per GPU" value={gb} min={0.1} max={100} step={0.1} onChange={setGb} format={(v) => `${v.toFixed(1)} GB`} />
      <Slider label="Link bandwidth" value={bw} min={10} max={900} step={10} onChange={setBw} format={(v) => `${v} GB/s`} />
      <div className="mt-3 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Traffic per GPU</div><div className="font-mono text-sm text-ink">{((2 * (n - 1)) / n * gb).toFixed(2)} GB</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Bandwidth-bound time</div><div className="font-mono text-sm text-ink">{(t * 1000).toFixed(1)} ms</div></div>
      </div>
      <p className="text-xs text-muted">Note how little the GPU count matters once n is above ~8: ring all-reduce is bandwidth-optimal. Latency grows with n, though (2(n−1) rounds), which this ignores.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Distributed training and TP inference are built from a handful of group-communication primitives called <strong>collectives</strong>.
        Libraries such as NCCL (NVIDIA), RCCL (AMD) and MPI implement them over NVLink, PCIe, InfiniBand and Ethernet.
      </p>

      <h2>The vocabulary</h2>
      <DataTable
        head={["Collective", "What happens", "Where used"]}
        rows={[
          ["Broadcast", "One GPU's data copied to all", "Initial weights"],
          ["Reduce-scatter", "Sum across GPUs; each GPU keeps one shard of the result", "ZeRO/FSDP gradients"],
          ["All-gather", "Each GPU's shard is copied to everyone", "FSDP weights before use"],
          ["All-reduce", "Sum across GPUs; everyone gets the full result", "DP gradients, TP layer outputs"],
          ["All-to-all", "Every GPU sends a distinct piece to every other", "MoE token routing"],
        ]}
      />
      <p>An all-reduce equals a reduce-scatter followed by an all-gather, which is exactly how the ring algorithm works.</p>

      <h2>Ring all-reduce</h2>
      <p>
        The naive approach funnels everything through one GPU, which then becomes the bottleneck. In a ring, each GPU only talks to its two neighbours and all links work
        simultaneously. Data is split into <Tex>{"N"}</Tex> chunks that rotate around the ring.
      </p>
      <Figure caption="Step through 4 GPUs. The simulation is computed, not scripted: each cell lists which GPUs' data it has absorbed.">
        <RingDemo />
      </Figure>

      <h2>Cost model</h2>
      <p>
        Each GPU sends and receives <Tex>{"2\\tfrac{N-1}{N} S"}</Tex> bytes for a message of size <Tex>{"S"}</Tex>, nearly <Tex>{"2S"}</Tex> regardless of <Tex>{"N"}</Tex>. A simple model adds a startup latency:
      </p>
      <Tex block>{"T \\approx 2(N-1)\\,\\alpha + 2\\,\\frac{N-1}{N}\\,\\frac{S}{\\beta}"}</Tex>
      <p>
        where <Tex>{"\\alpha"}</Tex> is per-hop latency and <Tex>{"\\beta"}</Tex> link bandwidth. Large messages are bandwidth-bound; small messages (like decode activations) are latency-bound, and long rings suffer.
        That is why NCCL also has <strong>tree</strong> algorithms (latency grows with log N) and hierarchical schemes that reduce inside a node first, then across nodes.
      </p>
      <Figure caption="Bandwidth term only. Compare 450 GB/s (NVLink-class) with 25–50 GB/s (network-class).">
        <CostCalc />
      </Figure>
      <Callout>
        Communication is hidden when it overlaps with compute: frameworks launch a layer's gradient all-reduce while the next layer's backward pass is still running.
        What matters is the time left <em>exposed</em>.
      </Callout>
      <p>Next: the physical networks that carry these collectives, and keeping a huge cluster alive.</p>
    </>
  );
}
