"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Box, Arrow, Label, Tex, DataTable, fmt, palette, type Tone } from "@/components/kit";

function Pipeline() {
  return (
    <Svg w={640} h={250} label="Timeloop and Accelergy flow: workload, architecture and mapping go into Timeloop, which produces action counts; Accelergy converts them to energy">
      <Box x={10} y={14} w={140} h={46} label="Workload" sub="layer shapes, dtypes" tone="blue" />
      <Box x={10} y={84} w={140} h={46} label="Architecture" sub="levels, sizes, PE array" tone="ochre" />
      <Box x={10} y={154} w={140} h={46} label="Mapping" sub="tiles, loop order, spatial" tone="plum" />
      <Arrow x1={150} y1={37} x2={200} y2={92} /><Arrow x1={150} y1={107} x2={200} y2={107} /><Arrow x1={150} y1={177} x2={200} y2={122} />
      <Box x={200} y={72} w={130} h={70} label="Timeloop" sub="tile analysis" tone="clay" fill />
      <Arrow x1={330} y1={107} x2={380} y2={107} />
      <Label x={355} y={96} size={11}>action counts</Label>
      <Box x={380} y={72} w={120} h={70} label="Accelergy" sub="energy per action" tone="sage" fill />
      <Arrow x1={500} y1={107} x2={540} y2={107} />
      <Box x={540} y={52} w={92} h={110} label="" tone="line" />
      <Label x={586} y={78} size={12} tone="ink" bold>Latency</Label>
      <Label x={586} y={106} size={12} tone="ink" bold>Energy</Label>
      <Label x={586} y={134} size={12} tone="ink" bold>Utilisation</Label>
      <Label x={440} y={176} size={11}>reads/writes per level, MACs</Label>
      <Label x={320} y={236} size={11}>A mapper searches many mappings, calling this pipeline for each one.</Label>
    </Svg>
  );
}

const E = { mac: 1, rf: 1, buf: 6, dram: 200 }; // energy relative to one MAC (Eyeriss-style ratios)

function Calc() {
  const [te, setTe] = useState(6);
  const [P, setP] = useState(16);
  const [bw, setBw] = useState(32);
  const D = 2048;
  const T = 2 ** te;
  const macs = D ** 3;
  const dramAcc = (2 * macs) / T + D * D;
  const bufAcc = (2 * macs) / P + D * D;
  const rfAcc = 3 * macs;
  const parts: { name: string; e: number; tone: Tone }[] = [
    { name: "MACs", e: macs * E.mac, tone: "clay" },
    { name: "Register files", e: rfAcc * E.rf, tone: "ochre" },
    { name: "Global buffer", e: bufAcc * E.buf, tone: "blue" },
    { name: "DRAM", e: dramAcc * E.dram, tone: "plum" },
  ];
  const total = parts.reduce((s, p) => s + p.e, 0);
  const computeCycles = macs / (P * P);
  const memCycles = (dramAcc * 2) / bw;
  const lat = Math.max(computeCycles, memCycles);
  const fits = 3 * T * T * 2 <= 512 * 1024;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Tile size T" value={te} min={3} max={10} onChange={setTe} format={() => `${T}×${T}`} />
        <Slider label="PE array side P" value={P} min={4} max={64} step={4} onChange={setP} format={(v) => `${v}×${v}`} />
        <Slider label="DRAM bandwidth" value={bw} min={4} max={256} step={4} onChange={setBw} format={(v) => `${v} B/cycle`} />
      </div>
      <div className="mt-4 flex h-6 overflow-hidden rounded-lg">
        {parts.map((p) => (
          <motion.div key={p.name} style={{ background: palette[p.tone] }} animate={{ width: `${(p.e / total) * 100}%` }} title={p.name} />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-soft sm:grid-cols-4">
        {parts.map((p) => (
          <div key={p.name} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: palette[p.tone] }} />{p.name} {((p.e / total) * 100).toFixed(0)}%</div>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Energy / MAC", `${(total / macs).toFixed(1)}×`], ["Latency", `${fmt(lat, "cyc")}`], ["Bound", computeCycles >= memCycles ? "compute" : "memory"]].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{a}</div><div className="font-mono text-sm text-ink">{b}</div></div>
        ))}
      </div>
      {!fits && <p className="mt-2 text-center text-sm text-clay">A, B and C tiles need more than 512 KiB: this mapping would be rejected.</p>}
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        With thousands of mappings and hundreds of hardware configurations, we cannot build chips to test them. We need a model that, given a layer, a
        machine and a mapping, predicts latency and energy in milliseconds. <strong>Timeloop</strong> and <strong>Accelergy</strong> are the best-known open tools for that job.
      </p>

      <h2>Count the actions, then price them</h2>
      <p>
        The key insight is that for tensor workloads the loop nest fixes exactly how many times each tensor is read or written at each memory level, without simulating a cycle.
        Timeloop derives these <em>action counts</em> analytically from tile shapes and loop order. Accelergy then multiplies each count by the energy per action of that component,
        taken from a table or from plug-in estimators (for example SRAM models parameterised by size and width).
      </p>
      <Tex block>{"E_{\\text{total}} = \\sum_{\\text{level } \\ell}\\ \\sum_{\\text{action } a}\\ N_{\\ell,a}\\, e_{\\ell,a}\\qquad T = \\max\\Big(\\tfrac{\\text{MACs}}{\\text{PEs}},\\ \\max_\\ell \\tfrac{\\text{words moved at }\\ell}{\\text{bandwidth}_\\ell}\\Big)"}</Tex>
      <p>Latency assumes perfect overlap, so the slowest resource wins, just as the roofline model said.</p>
      <Figure caption="Inputs are three separate descriptions, which is what lets you vary one while holding the others fixed.">
        <Pipeline />
      </Figure>

      <h2>Why the memory hierarchy dominates energy</h2>
      <p>
        An arithmetic operation is cheap; the cost lies in where the operands come from. A commonly cited set of ratios from the Eyeriss work, relative to one MAC, is roughly:
      </p>
      <DataTable
        head={["Access", "Energy relative to a MAC"]}
        rows={[["MAC", "1×"], ["Register file (inside PE)", "~1×"], ["Neighbour PE (NoC)", "~2×"], ["Global buffer (SRAM, ~100 KB)", "~6×"], ["DRAM", "~200×"]]}
      />
      <p>Absolute numbers shift with process node and memory type, but this shape persists: each level out costs several times the one before.</p>

      <h2>Try it on a 2048³ GEMM</h2>
      <Figure caption="Toy model with the ratios above: C resident, A and B tiles reloaded from DRAM, spatial reuse across the P×P array. Real Timeloop models far more detail.">
        <Calc />
      </Figure>
      <p>
        Grow the tile and DRAM energy collapses; grow the array and buffer traffic falls. Shrink the bandwidth and the bound flips from compute to memory. Those are the
        interactions a mapper explores automatically.
      </p>

      <Callout>
        A cost model is useful for ranking designs, not for predicting an exact joule. Its value is that thousands of mappings can be compared in seconds, and that
        you can see which level a result comes from.
      </Callout>
      <Callout kind="warn">
        Analytical models assume regular, dense loop nests and ideal overlap. They miss sparsity, control overhead, bank conflicts and network congestion unless explicitly modelled,
        so calibrate against measurements before trusting absolute numbers.
      </Callout>
      <p>Next: sweep many designs with such a model and see which ones survive.</p>
    </>
  );
}
