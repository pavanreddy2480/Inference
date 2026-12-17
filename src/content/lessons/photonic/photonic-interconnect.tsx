"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, DataTable, Figure, Slider, Svg, Label, Box, palette } from "@/components/kit";

function Packaging() {
  const row = (y: number, title: string, traceX2: number, traceLabel: string, optX: number, optLabel: string, fiberFrom: number, thick: number) => (
    <g>
      <Label x={20} y={y - 6} anchor="start" size={12} tone="ink" bold>{title}</Label>
      <Box x={30} y={y + 4} w={80} h={40} tone="blue" fill label="Switch / GPU" size={11} />
      <line x1={110} x2={traceX2} y1={y + 24} y2={y + 24} stroke={palette.clay} strokeWidth={thick} />
      <Label x={(110 + traceX2) / 2} y={y + 16} size={11}>{traceLabel}</Label>
      <Box x={optX} y={y + 8} w={90} h={32} tone="teal" fill label={optLabel} size={11} />
      <line x1={fiberFrom} x2={580} y1={y + 24} y2={y + 24} stroke={palette.sage} strokeWidth={2} strokeDasharray="2 5" />
      <Label x={540} y={y + 42} size={11}>fiber</Label>
    </g>
  );
  return (
    <Svg w={600} h={250} label="Three ways of attaching optics to a switch or GPU">
      {row(24, "Pluggable module at the faceplate", 330, "long copper trace on PCB (tens of cm)", 330, "Optical module", 420, 3)}
      {row(98, "Co-packaged optics (CPO)", 160, "mm-scale", 160, "Optical engine", 250, 2)}
      {row(172, "Optical I/O chiplet in the package", 128, "", 118, "Optical chiplet", 208, 1.5)}
      <Label x={300} y={242} size={11}>red = electrical SerDes channel (power rises with length), green = optical</Label>
    </Svg>
  );
}

const OPTS = [
  { name: "Pluggable optics", pj: 17, tone: "clay" as const },
  { name: "Linear-drive pluggable", pj: 10, tone: "ochre" as const },
  { name: "Co-packaged optics", pj: 6, tone: "sage" as const },
];

function PowerCalc() {
  const [links, setLinks] = useState(50);
  const kw = (pj: number) => (links * 1000 * 800e9 * 2 * pj * 1e-12) / 1000;
  const max = kw(OPTS[0].pj);
  return (
    <div>
      <Slider label="800G optical links" value={links} min={1} max={200} onChange={setLinks} format={(v) => `${v},000`} />
      <Svg w={600} h={140} label="Optical transceiver power for the same number of links">
        {OPTS.map((o, i) => {
          const v = kw(o.pj);
          return (
            <g key={o.name}>
              <Label x={20} y={30 + i * 40} anchor="start" size={12} tone="ink">{o.name} (~{o.pj} pJ/bit)</Label>
              <motion.rect x={20} y={38 + i * 40} height={16} rx={4} fill={palette[o.tone]} fillOpacity={0.6} animate={{ width: Math.max(2, (v / max) * 440) }} />
              <Label x={470} y={51 + i * 40} anchor="start" size={12} tone="ink">{v < 10 ? v.toFixed(1) : v.toFixed(0)} kW</Label>
            </g>
          );
        })}
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Computing with light is hard to scale, but <strong>moving data with light</strong> is already how every large AI cluster
        connects its racks. The open question is how close to the chip the optics can get, because that is where the next energy and
        bandwidth gains sit.
      </p>

      <h2>Why copper runs out</h2>
      <p>
        Electrical links push data through long traces via serializer/deserializer (SerDes) circuits. At the 100–200 Gb/s per
        lane rates of current accelerators and switches, signal loss grows quickly with distance, so each channel needs powerful
        equalisation, retimers and heavier connectors. Passive copper reaches only a metre or two inside a rack at these speeds,
        and anything farther needs optics.
      </p>
      <p>
        Today's optics are <strong>pluggable transceivers</strong> at the switch faceplate: the chip drives a long electrical
        channel to the module, which converts to light. A large share of the power goes into that electrical path and the
        digital signal processor (DSP) in the module, not the laser.
      </p>

      <h2>Moving the optics closer</h2>
      <Figure caption="The closer the optics, the shorter and cheaper the electrical channel. Optical I/O chiplets move the light interface onto the processor package itself.">
        <Packaging />
      </Figure>
      <DataTable
        head={["Approach", "Idea", "Status (approximate)"]}
        rows={[
          ["Pluggable optics", "Hot-swappable modules at the panel, with DSP", "Dominant deployed technology at 400G/800G; 1.6T arriving"],
          ["Linear-drive / LPO", "Drop the module DSP; rely on the host chip's SerDes", "Early deployments; limited reach and interop concerns"],
          ["Co-packaged optics (CPO)", "Optical engines placed on the switch's substrate, a few mm from the ASIC", "Broadcom and NVIDIA have announced CPO switches, with initial deployments from 2025–26; still early volume"],
          ["Optical I/O chiplets", "Light-based die-to-die and memory links in the processor package (Ayar Labs, Lightmatter and others)", "Prototypes, sampling and design wins; not yet in mainstream GPU packages"],
        ]}
      />

      <h2>What it buys</h2>
      <p>
        Vendors cite energy of roughly 15–20 pJ/bit for 800G pluggables, with CPO targeting about 5–7 pJ/bit and an additional gain
        from fewer lasers and fewer failure-prone modules. At cluster scale the difference is megawatts.
      </p>
      <Figure caption="Illustrative transceiver power for the same number of 800G links (two ends per link). Energy-per-bit values are rough vendor-range figures and include lasers only approximately.">
        <PowerCalc />
      </Figure>
      <ul>
        <li><strong>Bandwidth density:</strong> a package edge has limited room for electrical pins. Fibers and wavelength multiplexing deliver far more bandwidth per millimetre of edge, which matters for memory and scale-up links.</li>
        <li><strong>Reach:</strong> optics make links of metres to hundreds of metres cost about the same energy, which would let larger pods behave like one big accelerator.</li>
      </ul>
      <Callout kind="warn">
        CPO trades serviceability for efficiency. A failed laser or optical engine inside a package is harder to replace than a
        pluggable module, so vendors place lasers in external, swappable modules. Reliability, thermal management (optics dislike heat),
        testing and fiber attach at volume are the unresolved engineering problems, and the claimed savings are projections that
        depend on the specific system.
      </Callout>
      <Callout>
        Photonics will likely help AI first as the wires between chips, not as the multipliers inside them.
      </Callout>
    </>
  );
}
