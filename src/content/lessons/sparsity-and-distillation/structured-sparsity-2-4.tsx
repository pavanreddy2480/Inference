"use client";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Tex, DataTable, palette } from "@/components/kit";

const w = [0.9, -0.1, 0.05, -0.7, 0.02, 0.6, -0.8, 0.1];
const keepIdx = [[0, 3], [5, 6]]; // indices (absolute) kept per group of 4
const kept = [0, 3, 5, 6];
const xs = ["x₀", "x₁", "x₂", "x₃", "x₄", "x₅", "x₆", "x₇"];

function Demo() {
  const steps = [
    { title: "A dense row of weights", text: "Eight FP16 weights, in two groups of four consecutive values." },
    { title: "Keep the 2 largest in each group of 4", text: "Pruning enforces the pattern: in every group of four, exactly two values are zero. This is done offline, then the model is fine-tuned to recover accuracy." },
    { title: "Compress", text: "Store only the two survivors per group, plus a 2-bit index for each saying which of the four slots it came from. This metadata is small: 4 bits per group." },
    { title: "Multiply: select, then compute", text: "For each group the tensor core uses the indices to pick the 2 matching activations out of 4, then does just 2 multiplies instead of 4." },
  ];
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={260} label="2:4 structured sparsity: pruning, compressing and selecting activations">
        {w.map((v, i) => {
          const isKept = kept.includes(i);
          const gx = 30 + i * 74 + (i >= 4 ? 20 : 0);
          const compressed = s >= 2;
          const slot = kept.indexOf(i);
          const cx = compressed && isKept ? 100 + slot * 90 + (slot >= 2 ? 40 : 0) : gx;
          const y = compressed ? 60 : 40;
          const dim = s >= 1 && !isKept;
          return (
            <motion.g key={i} animate={{ opacity: compressed && !isKept ? 0 : dim ? 0.3 : 1 }}>
              <motion.rect animate={{ x: cx, y }} width={62} height={40} rx={8} fill={palette.card} stroke={s >= 1 && isKept ? palette.sage : palette.line} strokeWidth={s >= 1 && isKept ? 2.5 : 1.5} />
              <motion.text animate={{ x: cx + 31, y: y + 25 }} textAnchor="middle" fontSize={14} fontWeight={600} fill={palette.ink}>{v}</motion.text>
            </motion.g>
          );
        })}
        {s < 2 && <><Label x={30 + 2 * 74 - 5 + 30} y={28} size={11}>group 1</Label><Label x={30 + 6 * 74 + 20 - 5 + 30} y={28} size={11}>group 2</Label></>}
        {s >= 2 && keepIdx.flat().map((k, slot) => (
          <g key={slot}>
            <rect x={100 + slot * 90 + (slot >= 2 ? 40 : 0) + 10} y={106} width={42} height={22} rx={5} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
            <Label x={100 + slot * 90 + (slot >= 2 ? 40 : 0) + 31} y={122} size={12} tone="ink">idx {k % 4}</Label>
          </g>
        ))}
        {s === 2 && <Label x={320} y={160} size={12}>2 values + 2 indices per 4 weights → 56% of the dense size</Label>}
        {s === 3 && (
          <g>
            {kept.map((k, slot) => {
              const x = 100 + slot * 90 + (slot >= 2 ? 40 : 0);
              return (
                <g key={slot}>
                  <rect x={x} y={170} width={62} height={34} rx={8} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={2} />
                  <Label x={x + 31} y={192} size={13} tone="ink" bold>{xs[k]}</Label>
                  <line x1={x + 31} x2={x + 31} y1={128} y2={170} stroke={palette.muted} strokeDasharray="3 3" />
                </g>
              );
            })}
            <Label x={320} y={232} size={12}>Activations x₁, x₂, x₄, x₇ are never used, and never multiplied.</Label>
          </g>
        )}
      </Svg>
    )} />
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Unstructured sparsity gives the best accuracy but no hardware can exploit it; structured pruning is easy for hardware but costs accuracy.
        <strong> 2:4 sparsity</strong> picks a pattern rigid enough for silicon and flexible enough for accuracy: <em>in every group of four consecutive weights, at most two are non-zero</em>.
      </p>

      <h2>The pattern, the format and the math</h2>
      <p>
        That is exactly 50% sparsity, but with a guarantee about where zeros fall, so the format can be fixed-size and the hardware can be simple.
        NVIDIA introduced it with the Ampere generation (A100) and kept it in Hopper and Blackwell tensor cores.
      </p>
      <Figure caption="One row, two groups. Weights are pruned by magnitude within each group, compressed with 2-bit indices, and the tensor core gathers only the needed activations.">
        <Demo />
      </Figure>

      <Callout>
        The hardware is a small multiplexer in front of the multiplier array. Metadata picks which two of four activations each stored weight meets, so a dense engine does the work of a matrix twice as large.
      </Callout>

      <h2>Storage arithmetic</h2>
      <p>For FP16, a group of 4 dense weights takes 64 bits. Compressed it takes <Tex>{"2 \\times 16 + 2 \\times 2 = 36"}</Tex> bits, so 56% of the size (for 8-bit weights: 24 vs 32 bits, 75%).</p>
      <DataTable
        head={["Per group of 4", "Value bits", "Index bits", "Total", "vs dense"]}
        rows={[["FP16 dense", "64", "0", "64", "100%"], ["FP16, 2:4", "32", "4", "36", "56%"], ["INT8 dense", "32", "0", "32", "100%"], ["INT8, 2:4", "16", "4", "20", "62.5%"]]}
      />

      <h2>What you actually get</h2>
      <ul>
        <li><strong>Math throughput</strong>: up to 2× on the sparse tensor cores, for matmuls whose weights follow the pattern.</li>
        <li><strong>Memory traffic</strong>: roughly 44% less weight data in FP16, which matters in decode where bandwidth is the limit.</li>
        <li><strong>End to end</strong>: typically well under 2× (commonly cited ranges are around 1.2–1.8×), because attention, norms, activations and the KV cache are untouched.</li>
        <li><strong>Accuracy</strong>: 50% is a lot to remove at once. Pruning is followed by fine-tuning, and one-shot methods (SparseGPT, Wanda) also support 2:4 targets with modest quality loss on large LLMs.</li>
        <li><strong>Stacks with quantization</strong>: 2:4 on INT8 or FP8 weights multiplies the savings, though accuracy margins shrink.</li>
      </ul>
      <Callout kind="warn">
        2:4 applies to <em>weights</em> in matmuls, with a fixed pattern and a specific compressed layout. Activations and the attention KV cache are dynamic and need other techniques.
        Check your serving stack supports sparse kernels before you invest in pruning.
      </Callout>
      <p>Next: instead of removing parts of a model, we teach a smaller one to imitate it.</p>
    </>
  );
}
