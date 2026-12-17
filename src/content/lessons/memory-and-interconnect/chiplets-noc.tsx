"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Label, Tex, palette } from "@/components/kit";

function YieldChart() {
  const [area, setArea] = useState(800);
  const [d0, setD0] = useState(0.1); // defects per cm^2
  const y = (a: number) => Math.exp(-(a / 100) * d0);
  const yMono = y(area), yChip = y(area / 4);
  // cost per good silicon area ∝ area / yield
  const costMono = area / yMono, costChip = area / yChip; // four chiplets, each area/4 (silicon only)
  const W = 640, H = 220, L = 50, B = 36, T = 14;
  const X = (a: number) => L + ((a - 50) / 850) * (W - L - 14);
  const Y = (v: number) => T + (1 - v) * (H - T - B);
  const pts = Array.from({ length: 35 }).map((_, i) => 50 + i * 25).map((a) => `${X(a)},${Y(y(a))}`).join(" ");
  return (
    <div>
      <Svg w={680} h={H + 10} label="Die yield falls as die area grows">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}><line x1={L} x2={W} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 6} y={Y(v) + 4} anchor="end" size={11}>{(v * 100).toFixed(0)}%</Label></g>
        ))}
        {[100, 300, 500, 700, 900].map((a) => <Label key={a} x={X(a)} y={H - 16} size={11}>{a}</Label>)}
        <Label x={(L + W) / 2} y={H + 2} size={12} bold>Die area (mm²)</Label>
        <polyline points={pts} fill="none" stroke={palette.ink} strokeWidth={2.2} />
        <motion.circle animate={{ cx: X(area), cy: Y(yMono) }} r={7} fill={palette.clay} />
        <motion.circle animate={{ cx: X(area / 4), cy: Y(yChip) }} r={7} fill={palette.sage} />
        <motion.g animate={{ x: X(area) }}><Label x={0} y={Y(yMono) - 12} size={11} tone="clay" bold>one big die</Label></motion.g>
        <motion.g animate={{ x: X(area / 4) }}><Label x={0} y={Y(yChip) - 12} size={11} tone="sage" bold>one chiplet (¼)</Label></motion.g>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Total silicon area" value={area} min={200} max={850} step={10} onChange={setArea} format={(v) => `${v} mm²`} />
        <Slider label="Defect density" value={d0} min={0.03} max={0.3} step={0.01} onChange={setD0} format={(v) => `${v.toFixed(2)} /cm²`} />
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["Monolithic yield", `${(yMono * 100).toFixed(0)}%`], ["Chiplet yield", `${(yChip * 100).toFixed(0)}%`], ["Silicon cost ratio", `${(costMono / costChip).toFixed(2)}× for monolithic`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function Mesh() {
  const N = 4, gap = 100, ox = 90, oy = 30;
  // XY routing from (0,0) to (3,2)
  const path: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]];
  const steps = [
    { title: "Inject", text: "A core at the top-left tile produces a packet addressed to the tile at column 3, row 2. Each tile has a small router." },
    { title: "Route along X", text: "With dimension-ordered (XY) routing the packet first travels along the row until its column matches the destination." },
    { title: "Route along Y", text: "Then it turns once and travels along the column. Always going X before Y guarantees no cyclic dependency, so the network cannot deadlock." },
    { title: "Deliver", text: "5 hops later the packet arrives. Latency grows with distance, and links shared by many flows can congest." },
  ];
  const upto = [0, 3, 5, 5];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = upto[s];
      const p = path[k];
      return (
        <Svg w={540} h={330} label="Packet crossing a 4 by 4 mesh network-on-chip using XY routing">
          {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => (
            <g key={`${r}${c}`}>
              {c < N - 1 && <line x1={ox + c * gap} y1={oy + r * gap} x2={ox + (c + 1) * gap} y2={oy + r * gap} stroke={palette.line} strokeWidth={2} />}
              {r < N - 1 && <line x1={ox + c * gap} y1={oy + r * gap} x2={ox + c * gap} y2={oy + (r + 1) * gap} stroke={palette.line} strokeWidth={2} />}
            </g>
          )))}
          {path.slice(0, k + 1).map((q, i) => i > 0 && (
            <line key={i} x1={ox + path[i - 1][0] * gap} y1={oy + path[i - 1][1] * gap} x2={ox + q[0] * gap} y2={oy + q[1] * gap} stroke={palette.clay} strokeWidth={4} />
          ))}
          {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => {
            const src = r === 0 && c === 0, dst = r === 2 && c === 3;
            return <rect key={`n${r}${c}`} x={ox + c * gap - 18} y={oy + r * gap - 18} width={36} height={36} rx={8}
              fill={src ? palette.clay : dst ? palette.sage : palette.card} fillOpacity={src || dst ? 0.35 : 1} stroke={src ? palette.clay : dst ? palette.sage : palette.line} strokeWidth={1.5} />;
          }))}
          <Label x={ox} y={oy + 4} size={11} tone="ink" bold>src</Label>
          <Label x={ox + 3 * gap} y={oy + 2 * gap + 4} size={11} tone="ink" bold>dst</Label>
          <motion.circle animate={{ cx: ox + p[0] * gap, cy: oy + p[1] * gap }} r={9} fill={palette.clay} stroke={palette.card} strokeWidth={2} />
          <Label x={ox + 3 * gap + 60} y={oy + 4} size={11} anchor="start">tile = core + cache</Label>
        </Svg>
      );
    }} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Chip makers cannot build arbitrarily large dies: lithography limits a die to about 800 mm² (the “reticle limit”), and bigger dies
        are likelier to contain a defect. <strong>Chiplets</strong> split a design into several smaller dies in one package;
        a <strong>network-on-chip (NoC)</strong> connects the parts inside each die.
      </p>

      <h2>Why split: yield</h2>
      <p>
        If defects land randomly with density <Tex>{"D_0"}</Tex>, the chance that a die of area <Tex>{"A"}</Tex> is defect-free is roughly
        <Tex>{"e^{-A D_0}"}</Tex> (a standard Poisson model). Yield falls exponentially with area, so four small dies that are tested
        individually and combined from good ones waste much less silicon than one huge die.
      </p>
      <Figure caption="Black curve: yield vs area. The dots show the same total silicon built as one die versus quarter-size chiplets. Real defect densities are proprietary; these are illustrative.">
        <YieldChart />
      </Figure>
      <Callout>
        Chiplets turn a yield problem into a packaging problem: you must connect the dies with links that are nearly as fast and efficient as on-die wires.
      </Callout>

      <p>
        Examples: AMD's MI300X combines compute dies stacked on I/O dies with HBM around them; NVIDIA's Blackwell B200 joins two
        reticle-sized dies with a link of roughly 10 TB/s so the pair behaves as one GPU. Chiplets also let vendors mix process nodes
        (leading-edge for compute, older and cheaper for I/O) and reuse the same die across products.
      </p>

      <h2>Inside a die: networks-on-chip</h2>
      <p>
        With hundreds or thousands of cores, cache slices and memory controllers, a shared bus or all-to-all wiring would be too big and slow. Modern chips use
        a packet-switched network: each tile has a small router, and data hops from router to router. A 2D mesh is the simplest, with
        predictable wiring and bandwidth that grows with chip size.
      </p>
      <Figure caption="XY routing on a 4×4 mesh. Step through to follow the packet.">
        <Mesh />
      </Figure>
      <p>
        Chiplet-to-chiplet links (such as UCIe, an open standard, or vendor-specific die-to-die interfaces) extend this network across dies, but each crossing costs extra latency and energy.
        Software that is aware of the topology (placing communicating work on neighbouring tiles or on the same die) runs faster.
      </p>
      <Callout kind="warn" title="Not free">
        Die-to-die links are far more efficient than board-level links, but still slower and costlier than staying on one die. Splitting only wins when the yield and cost gains exceed that penalty.
      </Callout>
      <p>Next: links that connect whole GPUs, and slicing a single GPU into several.</p>
    </>
  );
}
