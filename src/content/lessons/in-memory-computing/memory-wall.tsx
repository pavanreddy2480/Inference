"use client";
import { useState } from "react";
import { Callout, DataTable, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette } from "@/components/kit";

// Approximate 45 nm energies (Horowitz, ISSCC 2014), used only for ratios.
const MAC_PJ = 0.23; // 8-bit multiply (~0.2 pJ) + add (~0.03 pJ)
const DRAM_PJ_PER_BYTE = 640 / 4; // 32-bit DRAM access ~640 pJ
const SRAM_PJ_PER_BYTE = 5 / 4; // 32-bit read from an 8 KB SRAM ~5 pJ

function EnergySplit() {
  const [reuse, setReuse] = useState(1);
  const rows = [
    { name: "Weights from DRAM", move: DRAM_PJ_PER_BYTE / reuse },
    { name: "Weights from on-chip SRAM", move: SRAM_PJ_PER_BYTE / reuse },
  ];
  return (
    <div>
      <Slider label="MACs per weight fetched" value={Math.log2(reuse)} min={0} max={10} onChange={(v) => setReuse(2 ** v)} format={() => `${reuse}`} />
      <Svg w={600} h={150} label="Energy per MAC split into compute and data movement">
        {rows.map((r, i) => {
          const total = MAC_PJ + r.move;
          const cw = (MAC_PJ / total) * 400;
          const y = 20 + i * 62;
          return (
            <g key={r.name}>
              <Label x={20} y={y + 4} anchor="start" size={12} tone="ink" bold>{r.name}</Label>
              <rect x={20} y={y + 12} width={cw} height={22} rx={4} fill={palette.sage} fillOpacity={0.6} />
              <rect x={20 + cw} y={y + 12} width={400 - cw} height={22} rx={4} fill={palette.clay} fillOpacity={0.6} />
              <Label x={436} y={y + 28} anchor="start" size={12} tone="ink">{total.toFixed(total < 10 ? 2 : 0)} pJ/MAC</Label>
              <Label x={436} y={y + 44} anchor="start" size={11}>{Math.round((r.move / total) * 100)}% moving data</Label>
            </g>
          );
        })}
        <rect x={20} y={142} width={10} height={6} fill={palette.sage} fillOpacity={0.6} /><Label x={34} y={149} anchor="start" size={11}>compute</Label>
        <rect x={110} y={142} width={10} height={6} fill={palette.clay} fillOpacity={0.6} /><Label x={124} y={149} anchor="start" size={11}>fetching the weight</Label>
      </Svg>
    </div>
  );
}

function PimSteps() {
  const steps = [
    { title: "Conventional: weights cross the bus", text: "A matrix–vector product reads every weight out of the DRAM bank and sends it over the memory interface to the processor, where each weight is used exactly once." },
    { title: "PIM: send the vector in", text: "The small input vector is broadcast to the bank. It is tiny compared with the weight matrix." },
    { title: "PIM: multiply next to the cells", text: "Multiply-accumulate units sit by the bank's sense amplifiers. Weight rows are read internally, over short wires and at the bank's wide internal bandwidth." },
    { title: "PIM: only results leave", text: "The output vector, a few values per row, goes back to the host. The weights never left the chip." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={600} h={190} label="Data path for a matrix-vector product, conventional versus processing-in-memory">
        <Box x={20} y={20} w={250} h={150} tone="blue" fill label="" />
        <Label x={145} y={42} size={12} tone="ink" bold>DRAM bank</Label>
        <Box x={40} y={55} w={210} h={50} tone="blue" label="Cell array: weight rows" />
        <Box x={40} y={120} w={210} h={38} tone="clay" fill label="PIM MAC units" active={s >= 1} />
        <Box x={430} y={50} w={150} h={90} tone="sage" fill label="Host CPU / GPU" sub="(vector, results)" />
        <Arrow x1={250} y1={80} x2={428} y2={80} active={s === 0} tone="clay" />
        <Label x={340} y={72} size={11}>all weights</Label>
        <Arrow x1={430} y1={130} x2={252} y2={139} active={s === 1} tone="sage" />
        <Label x={340} y={150} size={11}>input vector</Label>
        <Arrow x1={145} y1={106} x2={145} y2={118} active={s === 2} tone="clay" />
        <Arrow x1={252} y1={148} x2={428} y2={115} active={s === 3} tone="clay" dashed />
        <Label x={345} y={176} size={11}>results only</Label>
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Arithmetic is cheap; <strong>moving the operands is not</strong>. In modern accelerators the multiply-adders often wait
        for data, and when they do not wait, the energy still goes into wires and memory interfaces rather than math. This gap,
        the <strong>memory wall</strong>, is the motivation for every technique in this lesson.
      </p>

      <h2>Data movement dominates energy</h2>
      <p>
        Published circuit-level estimates (45 nm, from Horowitz, ISSCC 2014; absolute numbers are lower on modern nodes but the
        ratios have persisted) put an 8-bit multiply-accumulate at roughly 0.2 pJ, a 32-bit read from a small on-chip SRAM at
        roughly 5 pJ, and a 32-bit read from off-chip DRAM at roughly 640 pJ. Fetching one weight byte from DRAM costs hundreds
        of times more than using it.
      </p>
      <p>
        What matters is how many times each fetched weight is reused. Autoregressive decoding at batch size 1 is a matrix–vector
        product, so each weight is used once. Large batches or convolutions reuse each weight many times.
      </p>
      <Figure caption="Energy per 8-bit MAC (45 nm estimates). Drag reuse up and the DRAM row slowly recovers; with no reuse, nearly all energy is data movement.">
        <EnergySplit />
      </Figure>

      <Callout>
        The fix is not faster multipliers. It is to cut the distance and the number of times data travels:
        reuse on chip, or put the computation where the data already lives.
      </Callout>

      <h2>Processing in or near DRAM</h2>
      <p>
        <strong>Processing-in-memory (PIM)</strong> places arithmetic units inside the memory device. A DRAM chip has far more
        internal bandwidth, across all banks, than its external pins can carry, so units beside the banks can read weights at
        full internal rate and return only results.
      </p>
      <Figure caption="PIM for a matrix–vector product. The weight matrix is the big object; the vector and the results are small.">
        <PimSteps />
      </Figure>

      <p>The idea comes at several levels of integration:</p>
      <DataTable
        head={["Level", "Where compute sits", "Examples (status)"]}
        rows={[
          ["Near-cache / near-memory", "Logic die or cache slice next to memory, standard digital logic", "Logic base dies under HBM stacks; research compute caches"],
          ["Bank-level PIM", "Small MAC or ALU units at DRAM bank edges", "UPMEM DIMMs (commercial, niche); Samsung HBM-PIM and SK hynix GDDR6-AiM (prototypes and limited deployments)"],
          ["In-array DRAM tricks", "Bulk copy and bitwise AND/OR by activating several rows at once", "Research (e.g. RowClone, Ambit); not shipping in mainstream parts"],
        ]}
      />

      <h2>Why it is not everywhere yet</h2>
      <ul>
        <li><strong>Process mismatch.</strong> DRAM processes are optimised for dense, low-leakage capacitors, not fast logic. PIM units are slow and small compared with a GPU's tensor cores.</li>
        <li><strong>Heat and area.</strong> Logic in a stack competes with the memory for power budget and silicon.</li>
        <li><strong>Software.</strong> Data must be laid out across banks, and the host must orchestrate commands and coherence.</li>
        <li><strong>Narrow sweet spot.</strong> PIM helps most for memory-bound, low-reuse kernels such as batch-1 GEMV in decoding. Vendors report roughly 2x speedups and large energy savings on selected workloads; those are vendor-reported and workload specific. As batching raises reuse, GPUs become compute-bound and the advantage shrinks.</li>
      </ul>
      <Callout kind="warn">
        Arithmetic intensity (<Tex>{"\\text{FLOPs}/\\text{byte}"}</Tex>) decides whether PIM can help at all. Anything already compute-bound, such as prefill or large-batch GEMM, gains little.
      </Callout>
      <p>Next: doing the computation inside SRAM arrays, digitally.</p>
    </>
  );
}
