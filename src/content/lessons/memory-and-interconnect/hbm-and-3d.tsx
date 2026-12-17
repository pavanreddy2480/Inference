"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, DataTable, Tex, palette } from "@/components/kit";

function StackDiagram() {
  const dies = 8;
  return (
    <Svg w={680} h={300} label="Cross-section of an HBM stack beside a GPU on a silicon interposer">
      {/* package substrate */}
      <rect x={20} y={250} width={640} height={26} rx={6} fill={palette.sunken} stroke={palette.line} />
      <Label x={340} y={268} size={12}>package substrate</Label>
      {/* interposer */}
      <rect x={40} y={226} width={600} height={20} rx={4} fill={palette.teal} fillOpacity={0.25} stroke={palette.teal} />
      <Label x={340} y={240} size={11} tone="ink">silicon interposer: thousands of short wires</Label>
      {/* GPU die */}
      <rect x={60} y={150} width={250} height={72} rx={8} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={185} y={190} size={14} bold tone="ink">GPU die</Label>
      {/* HBM stack */}
      <rect x={390} y={196} width={150} height={26} rx={4} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
      <Label x={465} y={214} size={11} tone="ink">base (logic) die</Label>
      {Array.from({ length: dies }).map((_, i) => (
        <rect key={i} x={394} y={190 - i * 16} width={142} height={13} rx={3} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
      ))}
      <Label x={465} y={190 - dies * 16 - 8} size={12} bold tone="ink">8–12 stacked DRAM dies</Label>
      {/* TSVs */}
      {[410, 440, 470, 500, 520].map((x) => <line key={x} x1={x} x2={x} y1={190 - (dies - 1) * 16} y2={196} stroke={palette.ink} strokeWidth={1.5} strokeDasharray="2 3" />)}
      <Label x={600} y={140} size={11} anchor="middle">TSVs: vertical</Label>
      <Label x={600} y={155} size={11} anchor="middle">wires through</Label>
      <Label x={600} y={170} size={11} anchor="middle">each die</Label>
      <line x1={560} y1={150} x2={528} y2={130} stroke={palette.muted} markerEnd="url(#arrow)" />
      {/* wide bus */}
      <path d="M310 210 L390 210" stroke={palette.ink} strokeWidth={5} strokeOpacity={0.5} />
      <Label x={350} y={200} size={11} tone="ink" bold>1024-bit</Label>
    </Svg>
  );
}

function BwCalc() {
  const [stacks, setStacks] = useState(5);
  const [rate, setRate] = useState(5.2);
  const [width, setWidth] = useState(1024);
  const bw = (stacks * width * rate) / 8; // GB/s
  const gddr = (384 * 28) / 8; // GDDR-class 384-bit @ 28 Gb/s
  return (
    <div className="space-y-2">
      <Slider label="HBM stacks" value={stacks} min={1} max={8} onChange={setStacks} />
      <Slider label="Pin speed" value={rate} min={2} max={10} step={0.1} onChange={setRate} format={(v) => `${v.toFixed(1)} Gb/s`} />
      <Slider label="Interface width" value={width} min={512} max={2048} step={512} onChange={setWidth} format={(v) => `${v}-bit`} />
      <div className="mt-3 space-y-2">
        {[["This HBM config", bw, palette.clay], ["Fast GDDR, 384-bit @ 28 Gb/s", gddr, palette.blue]].map(([n, v, c]) => (
          <div key={n as string}>
            <div className="flex justify-between text-xs text-soft"><span>{n as string}</span><span className="font-mono text-ink">{((v as number) / 1000).toFixed(2)} TB/s</span></div>
            <div className="h-3 rounded-full bg-sunken"><div className="h-3 rounded-full" style={{ width: `${Math.min(100, ((v as number) / 8192) * 100)}%`, background: c as string, opacity: 0.7 }} /></div>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">Defaults (5 stacks × 1024 bit × ~5.2 Gb/s ≈ 3.3 TB/s) approximate an H100 SXM.</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Decode speed is set by how fast weights stream from memory, so the memory system is the headline spec of an AI accelerator.
        High Bandwidth Memory (HBM) gets its bandwidth not by running faster but by going <em>wider</em>, using 3D stacking.
      </p>

      <h2>Stack it, then place it next to the processor</h2>
      <p>
        Ordinary DRAM chips sit far from the processor on a circuit board and talk over a few dozen fast pins. HBM instead stacks
        8 to 12 thin DRAM dies on a base die and connects them with <strong>through-silicon vias (TSVs)</strong>, vertical wires etched
        through the silicon. The stack then sits millimetres from the GPU on a <strong>silicon interposer</strong>, whose fine wiring
        can afford a bus of 1024 signals per stack.
      </p>
      <Figure caption="Simplified cross-section. Stacking packs capacity into little area; the interposer makes a very wide, short, low-energy bus possible.">
        <StackDiagram />
      </Figure>

      <Callout>
        Bandwidth = interface width × pin speed. HBM has a bus 16 to 32 times wider than a GDDR chip and runs each pin slower, which
        delivers more bytes per second at lower energy per bit.
      </Callout>

      <Tex block>{"\\text{bandwidth} = \\frac{\\text{stacks} \\times \\text{width} \\times \\text{pin rate}}{8}"}</Tex>
      <Figure caption="Try six or eight stacks, or a 2048-bit interface (HBM4 doubles the width).">
        <BwCalc />
      </Figure>

      <h2>Generations (approximate)</h2>
      <DataTable
        head={["Generation", "Pin rate", "Per stack", "Example"]}
        rows={[
          ["HBM2e", "~3.2–3.6 Gb/s", "~0.4–0.46 TB/s", "A100 (80 GB)"],
          ["HBM3", "~5–6.4 Gb/s", "~0.65–0.8 TB/s", "H100 SXM"],
          ["HBM3E", "~8–9.6 Gb/s", "~1.0–1.2 TB/s", "H200, B200 class"],
          ["HBM4", "2048-bit interface", "≥ 1.5–2 TB/s", "Next-generation accelerators"],
        ]}
      />

      <h2>Why it is expensive and limited</h2>
      <ul>
        <li><strong>Capacity per package is small.</strong> Only a handful of stacks fit around the die, so 80–200 GB is typical, far less than a CPU server's DRAM.</li>
        <li><strong>Heat.</strong> Dies stacked on top of each other trap heat, which limits speed and height.</li>
        <li><strong>Packaging.</strong> Interposers and stack assembly (such as TSMC's CoWoS) are scarce, and have been a bottleneck in accelerator supply.</li>
        <li><strong>Few suppliers</strong> make HBM, and it costs several times more per GB than ordinary DRAM.</li>
      </ul>
      <Callout kind="warn" title="Numbers move">
        Specs vary by vendor, bin and generation; treat the table as ballpark. The structural point is stable: bandwidth scales with the number of
        wires, and 3D packaging is how you get a great many of them.
      </Callout>
      <p>Next: when the processor itself gets too large to build as one piece.</p>
    </>
  );
}
