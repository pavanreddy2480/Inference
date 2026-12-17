"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Stepper, Svg, Box, Label, MatrixGrid, Tabs, Tex, fmt, palette } from "@/components/kit";

const A = [5, 3, 7, 2];
const B = [3, 6, 1, 2];
const bit = (v: number, k: number) => (v >> k) & 1;

function BitSerialAdd() {
  const steps = [
    { title: "Layout: one number per bit-line column", text: "Each column of the SRAM array holds one element, with its bits stored down the rows. Here four 4-bit values of A and B sit side by side. All columns work in lockstep." },
    { title: "Cycle 1: add bit 0", text: "Two rows (a0 and b0) are read at once. Because each bit-line senses the AND and NOR of the two cells, small logic at the column's sense amplifier can form the XOR sum and the carry. The sum bit is written back into row s0." },
    { title: "Cycle 2: add bit 1", text: "Same operation one row up, using the carry saved from the previous cycle in a per-column latch." },
    { title: "Cycle 3: add bit 2", text: "Still one row-pair per cycle, but every column advances together." },
    { title: "Cycle 4: add bit 3", text: "After n cycles all columns have n-bit results (a carry-out bit may need one extra cycle). Four additions took four cycles; 4,096 columns would take the same four." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = s - 1; // current bit
      const sums = A.map((a, i) => a + B[i]);
      const carryInto = (c: number, kk: number) => {
        // carry out of bit kk for column c
        const m = (1 << (kk + 1)) - 1;
        return ((A[c] & m) + (B[c] & m)) >> (kk + 1);
      };
      return (
        <Svg w={600} h={230} label="Bit-serial addition across four columns">
          <MatrixGrid x={30} y={40} rows={4} cols={4} cell={30} label="A (bit rows)"
            values={(r, c) => bit(A[c], r)} hl={(r) => (r === k ? "clay" : undefined)} />
          <MatrixGrid x={210} y={40} rows={4} cols={4} cell={30} label="B (bit rows)"
            values={(r, c) => bit(B[c], r)} hl={(r) => (r === k ? "clay" : undefined)} />
          <MatrixGrid x={390} y={40} rows={4} cols={4} cell={30} label="S = A + B"
            values={(r, c) => (r <= k ? bit(sums[c], r) : "·")} hl={(r) => (r === k ? "sage" : r < k ? "teal" : undefined)} />
          {[0, 1, 2, 3].map((r) => (
            <g key={r}>
              <Label x={20} y={60 + r * 30} anchor="end" size={11}>bit {r}</Label>
            </g>
          ))}
          <MatrixGrid x={390} y={190} rows={1} cols={4} cell={30} label=""
            values={(_, c) => (k >= 0 ? carryInto(c, k) : "·")} hl={() => (k >= 0 ? "ochre" : undefined)} />
          <Label x={380} y={209} anchor="end" size={11}>carry latch</Label>
          <Label x={30} y={200} anchor="start" size={12}>{k < 0 ? "No operation yet" : `Cycle ${s}: row pair ${k} in all 4 columns`}</Label>
        </Svg>
      );
    }} />
  );
}

function MacroDiagram() {
  return (
    <Svg w={600} h={250} label="Digital in-memory macro: weights in SRAM, input bits on wordlines, adder tree below">
      <Label x={300} y={18} size={12} tone="ink" bold>Weights stored in cells; one input bit per row per cycle</Label>
      {[0, 1, 2, 3].map((r) => (
        <g key={r}>
          <Label x={50} y={52 + r * 34} size={12} tone="ink">x{r}[t]</Label>
          <line x1={70} x2={90} y1={48 + r * 34} y2={48 + r * 34} stroke={palette.clay} strokeWidth={2} />
          {[0, 1, 2, 3].map((c) => (
            <g key={c}>
              <rect x={90 + c * 70} y={30 + r * 34} width={60} height={28} rx={5} fill={palette.card} stroke={palette.blue} strokeWidth={1.2} />
              <Label x={110 + c * 70} y={49 + r * 34} size={11} tone="ink">w</Label>
              <Label x={136 + c * 70} y={49 + r * 34} size={11}>AND</Label>
            </g>
          ))}
        </g>
      ))}
      {[0, 1, 2, 3].map((c) => (
        <g key={c}>
          <line x1={120 + c * 70} x2={120 + c * 70} y1={168} y2={188} stroke={palette.muted} strokeWidth={1.5} />
          <Box x={92 + c * 70} y={188} w={56} h={26} tone="teal" fill label="Σ tree" size={11} />
        </g>
      ))}
      <Label x={436} y={160} anchor="start" size={11}>each column: sum of 4 products</Label>
      <Box x={92} y={224} w={264} h={22} tone="sage" fill label="shift-and-add over input bits" size={11} />
      <Label x={380} y={240} anchor="start" size={11}>repeat once per input bit</Label>
    </Svg>
  );
}

function Throughput() {
  const [bits, setBits] = useState(8);
  const [lanes, setLanes] = useState(4096);
  const addCycles = bits + 1;
  const mulCycles = bits * bits + 3 * bits;
  return (
    <div className="space-y-2">
      <Slider label="Operand precision" value={bits} min={2} max={16} onChange={setBits} format={(v) => `${v} bit`} />
      <Slider label="Parallel columns" value={lanes} min={256} max={65536} step={256} onChange={setLanes} format={(v) => fmt(v)} />
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Add latency</div><div className="font-mono text-sm">≈ {addCycles} cycles</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Multiply latency</div><div className="font-mono text-sm">≈ {mulCycles} cycles</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Multiplies per cycle</div><div className="font-mono text-sm">{(lanes / mulCycles).toFixed(0)}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        An SRAM array is a grid of bit cells with a wordline per row and a bitline per column. <strong>Digital in-memory computing
        (digital IMC)</strong> adds a little logic at the array's edge so that reading many cells yields a computed result instead
        of raw bits. Everything stays exact binary logic, so there is no analog noise: the trade is area and speed, not accuracy.
      </p>

      <h2>Style 1: bit-serial compute in the array</h2>
      <p>
        Activate two wordlines together and each bitline settles to the AND of the two cells (its complement gives NOR). From
        AND/NOR you can build XOR, add, and eventually multiply. Data is stored <em>transposed</em>: one number per column, its bits
        down the rows. One operation then acts on a row-pair across every column at once, so a 4,096-column array performs 4,096
        additions in the time of one. This is the idea of research proposals such as compute caches and Neural Cache, which
        repurpose the SRAM already in a CPU's last-level cache.
      </p>
      <Figure caption="Bit-serial addition of A = [5,3,7,2] and B = [3,6,1,2]. Each cycle handles one bit position in all columns.">
        <BitSerialAdd />
      </Figure>
      <p>
        The cost is that an <Tex>{"n"}</Tex>-bit add takes about <Tex>{"n"}</Tex> cycles and an <Tex>{"n"}</Tex>-bit multiply about{" "}
        <Tex>{"n^2"}</Tex> cycles. The benefit is that precision is just a loop count: 4-bit weights need roughly a quarter of the
        multiply cycles of 8-bit ones, and any odd width is allowed.
      </p>
      <Figure caption="Latency grows quadratically with precision, but parallelism comes from the number of columns. Cycle counts are approximate.">
        <Throughput />
      </Figure>

      <h2>Style 2: weights stationary, inputs bit-serial</h2>
      <p>
        The other design stores the <strong>weights</strong> in the array and leaves them there, which is the right choice for
        inference. Input activations are streamed in one bit per cycle on the wordlines. Each cell (or a small gate beside it)
        ANDs the input bit with its stored weight bit, and an <strong>adder tree</strong> at each column sums the products. A
        shift-and-add stage combines the partial sums across input bits. Published digital CIM macros (many at ISSCC, in
        advanced nodes) use this style, and d-Matrix describes its Corsair accelerator as built on digital in-memory compute
        with SRAM. Treat vendor efficiency numbers as peak, macro-level figures rather than whole-system results.
      </p>
      <Figure caption="A digital CIM macro. The weights never move; input bits are broadcast and the adder trees reduce along columns.">
        <MacroDiagram />
      </Figure>

      <Tabs tabs={[
        { label: "Strengths", content: <ul className="list-disc space-y-1 pl-5 text-soft"><li>Exact results, so no retraining for noise and no ADC.</li><li>Scales with the process node, since it is ordinary CMOS logic.</li><li>Flexible precision, set by how many bit-cycles you run.</li></ul> },
        { label: "Limits", content: <ul className="list-disc space-y-1 pl-5 text-soft"><li>SRAM is large: roughly 6 transistors per bit, so capacity per area is far below DRAM.</li><li>Adder trees add area, so memory density drops compared with plain SRAM.</li><li>Models bigger than the on-chip SRAM still stream weights from DRAM or HBM, bringing the memory wall back.</li></ul> },
      ]} />

      <Callout kind="warn">
        Digital IMC saves the energy of moving weights between SRAM and a separate MAC array, but weight storage capacity is
        the binding constraint. Large language models need billions of weights, orders of magnitude beyond the SRAM on any one chip, so these designs target small models, edge devices or multi-chip SRAM-resident systems.
      </Callout>
      <p>Next: using the physics of the memory cell itself, in analog.</p>
    </>
  );
}
