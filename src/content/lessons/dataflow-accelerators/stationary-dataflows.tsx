"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Arrow, Tabs, DataTable, Tex, palette, type Tone } from "@/components/kit";

type Kind = "W" | "I" | "O" | "RS";
const cfg: Record<Kind, { slot: string; stay: string[]; tone: Tone; note: string }> = {
  W: { slot: "weight", stay: ["W"], tone: "blue", note: "Weights are loaded into each PE once. Inputs stream in, partial sums stream out and must be added up elsewhere." },
  O: { slot: "partial sum", stay: ["O"], tone: "sage", note: "Each PE owns one output and accumulates it locally, never moving it until finished. Weights and inputs both stream." },
  I: { slot: "input", stay: ["I"], tone: "plum", note: "Each PE holds an input value. Weights stream past, and partial sums are produced for many outputs." },
  RS: { slot: "filter row", stay: ["W"], tone: "clay", note: "Each PE holds one row of the filter and slides a row of the input past it; partial-sum rows accumulate vertically across PEs. Reuse is balanced across all three tensors." },
};

function Flow({ kind }: { kind: Kind }) {
  const c = cfg[kind];
  const xs = [30, 175, 320, 465];
  const arrows: { t: string; dx: number; tone: Tone; up?: boolean }[] = [
    { t: "W", dx: 20, tone: "blue" }, { t: "I", dx: 55, tone: "plum" }, { t: "O", dx: 90, tone: "sage", up: true },
  ];
  return (
    <div>
      <Svg w={600} h={230} label={`Dataflow diagram: ${c.slot} stays in each processing element`}>
        <rect x={20} y={8} width={560} height={36} rx={10} fill={palette.ochre} fillOpacity={0.15} stroke={palette.ochre} strokeWidth={1.5} />
        <Label x={300} y={31} size={13} tone="ink" bold>Global buffer (SRAM)</Label>
        {xs.map((x, i) => (
          <g key={i}>
            {arrows.map((a) => {
              const stationary = c.stay.includes(a.t);
              return a.up
                ? <g key={a.t}><Arrow x1={x + a.dx} y1={130} x2={x + a.dx} y2={46} dashed={stationary} tone={a.tone} />{i === 0 && <Label x={x + a.dx + 10} y={90} size={11} tone={a.tone} bold>psum</Label>}</g>
                : <g key={a.t}><Arrow x1={x + a.dx} y1={46} x2={x + a.dx} y2={130} dashed={stationary} tone={a.tone} />{i === 0 && <Label x={x + a.dx - 6} y={90} anchor="end" size={11} tone={a.tone} bold>{a.t === "W" ? "weight" : "input"}</Label>}</g>;
            })}
            <rect x={x} y={130} width={110} height={90} rx={10} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
            <Label x={x + 55} y={150} size={11}>PE {i + 1}</Label>
            <motion.rect x={x + 12} y={160} width={86} height={26} rx={6} fill={palette[c.tone]} fillOpacity={0.3} stroke={palette[c.tone]} />
            <Label x={x + 55} y={178} size={12} tone="ink" bold>{c.slot}</Label>
            <Label x={x + 55} y={210} size={11}>MAC</Label>
          </g>
        ))}
        <Label x={300} y={125} size={11}>dashed = fetched once and held</Label>
      </Svg>
      <p className="mt-2 text-sm text-soft">{c.note}</p>
    </div>
  );
}

function Util() {
  const [m, setM] = useState(256);
  const [k, setK] = useState(4096);
  const [n, setN] = useState(4096);
  const [p, setP] = useState(128);
  const sp = (a: number) => Math.min(a, p) / p;
  // Each dataflow maps two GEMM dims spatially; the third is streamed through a loaded array.
  const rows = [
    { name: "Weight stationary", note: "K×N in array, M streams", u: sp(k) * sp(n) * (m / (m + p)), tone: "blue" as Tone },
    { name: "Output stationary", note: "M×N in array, K streams", u: sp(m) * sp(n) * (k / (k + p)), tone: "sage" as Tone },
    { name: "Input stationary", note: "K×M in array, N streams", u: sp(k) * sp(m) * (n / (n + p)), tone: "plum" as Tone },
  ];
  const best = Math.max(...rows.map((r) => r.u));
  return (
    <div>
      <div className="space-y-2">
        <Slider label="M (tokens / batch)" value={Math.log2(m)} min={0} max={14} onChange={(v) => setM(2 ** v)} format={() => String(m)} />
        <Slider label="K (reduction)" value={Math.log2(k)} min={4} max={14} onChange={(v) => setK(2 ** v)} format={() => String(k)} />
        <Slider label="N (output features)" value={Math.log2(n)} min={4} max={14} onChange={(v) => setN(2 ** v)} format={() => String(n)} />
        <Slider label="Array side P" value={p} min={16} max={256} step={16} onChange={setP} format={(v) => `${v}×${v}`} />
      </div>
      <div className="mt-4 space-y-3">
        {rows.map((r) => (
          <div key={r.name}>
            <div className="flex justify-between text-sm"><span className="text-ink">{r.name} <span className="text-xs text-muted">{r.note}</span></span><span className="font-mono text-xs">{(r.u * 100).toFixed(0)}%{r.u === best ? " ★" : ""}</span></div>
            <div className="mt-1 h-3 overflow-hidden rounded-full bg-sunken"><motion.div className="h-full" style={{ background: palette[r.tone] }} animate={{ width: `${r.u * 100}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Every multiply-accumulate needs a weight, an input and a partial sum. In a spatial accelerator those values live in a
        small register file inside each processing element (PE), and moving them is far more expensive than computing with them. A
        <strong> dataflow</strong> is the choice of which one stays put while the others move.
      </p>

      <h2>Reuse is the whole game</h2>
      <p>
        For a layer <Tex>{"O_{mn}=\\sum_k I_{mk}W_{kn}"}</Tex>, each weight is used by all <Tex>{"M"}</Tex> rows, each input by all <Tex>{"N"}</Tex> columns, and each
        output sum by all <Tex>{"K"}</Tex> terms. You cannot keep everything near the multiplier at once. Pinning one operand in the PE exhausts its
        reuse locally; the other two travel. Reading a value from a PE's own register costs a small fraction of the energy of reading it from the
        global buffer, which in turn is much cheaper than DRAM.
      </p>

      <h2>The four classic dataflows</h2>
      <Figure caption="Pick a dataflow. Dashed arrows are the operand that stays; solid arrows are re-fetched or streamed.">
        <Tabs tabs={[
          { label: "Weight stationary", content: <Flow kind="W" /> },
          { label: "Output stationary", content: <Flow kind="O" /> },
          { label: "Input stationary", content: <Flow kind="I" /> },
          { label: "Row stationary", content: <Flow kind="RS" /> },
        ]} />
      </Figure>
      <DataTable
        head={["Dataflow", "Held in PE", "Pays for", "Example"]}
        rows={[
          ["Weight stationary", "Weights", "Moving inputs and partial sums", "TPU matrix unit, NVDLA"],
          ["Output stationary", "Partial sums", "Streaming both weights and inputs", "ShiDianNao-style designs"],
          ["Input stationary", "Input activations", "Streaming weights, moving partial sums", "SCNN (sparse)"],
          ["Row stationary", "A row of weights, sliding inputs", "Complex control and mapping", "Eyeriss (convolution)"],
        ]}
      />
      <p>
        Row stationary was designed for convolutions, where a filter row slides across an image row and every tensor has reuse. In the Eyeriss
        paper's energy comparison it came out ahead of the three simpler dataflows, because it balances reuse instead of maximising one kind.
        Transformers are dominated by plain matrix multiplies, so the simple three matter more.
      </p>

      <h2>Which one fits your shape?</h2>
      <p>
        The GEMM has three dimensions. A 2D array can hold two of them in space; the third streams through time and amortises the cost of
        loading the array. Each dataflow therefore needs a different dimension to be large. In this simplified model, utilisation is the product of how
        well the two spatial dimensions fill the array and a streaming term <Tex>{"R/(R+P)"}</Tex> for the third (fill and drain of a P-wide array).
      </p>
      <Figure caption="Simplified model; real designs add double-buffering and flexible mappings. Try M=1 (decode) and M=4096 (prefill).">
        <Util />
      </Figure>
      <p>
        With few tokens in flight (<Tex>{"M"}</Tex> small), every rigid array starves: weight stationary has nothing to stream through the loaded weights, and
        the other two cannot fill the array's <Tex>{"M"}</Tex> dimension. That is the dataflow view of why decode is inefficient on matrix engines and why batching matters.
      </p>
      <Callout>
        There is no best dataflow, only a best one for a given layer shape and memory hierarchy. Flexible accelerators let software choose per layer,
        which is exactly the mapping problem of the next lesson.
      </Callout>
      <Callout kind="warn">Real chips mix levels: for example weight stationary in the array, but output stationary in the accumulators outside it.</Callout>
      <p>Next: chips that push this idea to the extreme by making the dataflow the whole machine.</p>
    </>
  );
}
