"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Svg, Label, DataTable, palette, type Tone } from "@/components/kit";

const layers: { name: string; tone: Tone; who: string; text: string }[] = [
  { name: "Framework op", tone: "ink", who: "PyTorch / JAX / TensorRT-LLM", text: "You call matmul or scaled_dot_product_attention. The framework picks a backend based on dtype, shape and hardware." },
  { name: "cuBLAS / cuDNN / cuBLASLt", tone: "blue", who: "Closed-source NVIDIA libraries", text: "Prebuilt, heavily tuned kernels plus a heuristic that selects among thousands of variants. cuBLASLt adds epilogues (bias, GELU) and FP8/FP4 paths. cuDNN covers convolution, normalisation and fused attention." },
  { name: "CUTLASS / CuTe", tone: "sage", who: "Open-source C++ templates", text: "The building blocks of those kernels, exposed as templates: tile shapes, pipeline stages, layouts, custom epilogues. You compose a kernel instead of writing every instruction." },
  { name: "Triton / hand-written CUDA", tone: "clay", who: "Your code", text: "Full control. Triton writes tiles at the block level and the compiler handles shared memory and scheduling; CUDA with PTX gives control of every instruction at the cost of effort." },
  { name: "PTX / SASS + tensor cores", tone: "plum", who: "The hardware", text: "mma / wgmma instructions, async copies and TMA. Everything above ends up here." },
];

function Stack() {
  const [sel, setSel] = useState(1);
  return (
    <div>
      <Svg w={600} h={250} label="Software stack from framework down to tensor-core instructions; click a layer">
        {layers.map((l, i) => (
          <g key={l.name} onClick={() => setSel(i)} style={{ cursor: "pointer" }}>
            <motion.rect x={20 + i * 12} y={10 + i * 46} width={560 - i * 24} height={38} rx={10} fill={palette[l.tone]}
              animate={{ fillOpacity: sel === i ? 0.3 : 0.1 }} stroke={palette[l.tone]} strokeWidth={sel === i ? 2.5 : 1.2} />
            <Label x={300} y={34 + i * 46} size={13} tone="ink" bold>{l.name}</Label>
          </g>
        ))}
        <Label x={300} y={246} size={11}>Higher = easier, lower = more control. Click a layer.</Label>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-4 font-sans text-sm leading-relaxed text-soft">
        <div className="font-semibold text-ink">{layers[sel].name} <span className="font-normal text-muted">· {layers[sel].who}</span></div>
        {layers[sel].text}
      </div>
    </div>
  );
}

function CutlassHierarchy() {
  const rows: { label: string; sub: string; tone: Tone; w: number }[] = [
    { label: "Threadblock tile", sub: "e.g. 128×256×64, staged in shared memory", tone: "blue", w: 520 },
    { label: "Warp tile", sub: "e.g. 64×64, accumulators in registers", tone: "sage", w: 380 },
    { label: "Instruction tile", sub: "e.g. 16×8×16 mma or 64×N wgmma", tone: "plum", w: 240 },
  ];
  return (
    <Svg w={600} h={170} label="CUTLASS tile hierarchy: threadblock tile contains warp tiles contain tensor-core instruction tiles">
      {rows.map((r, i) => (
        <g key={r.label}>
          <rect x={(600 - r.w) / 2} y={8 + i * 54} width={r.w} height={46} rx={10} fill={palette[r.tone]} fillOpacity={0.18} stroke={palette[r.tone]} strokeWidth={1.5} />
          <Label x={300} y={28 + i * 54} size={13} tone="ink" bold>{r.label}</Label>
          <Label x={300} y={44 + i * 54} size={11}>{r.sub}</Label>
        </g>
      ))}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        You now know what a fast GEMM and a fused attention kernel look like inside. In practice you rarely write them from
        scratch. The question is where on the ladder from library call to hand-tuned PTX a given operation belongs.
      </p>

      <h2>The ladder</h2>
      <Figure caption="Each layer is built from the one below it.">
        <Stack />
      </Figure>

      <h2>What each library is for</h2>
      <DataTable
        head={["Library", "Good at", "Limits"]}
        rows={[
          ["cuBLAS / cuBLASLt", "GEMM and batched GEMM across dtypes (FP16, BF16, FP8, INT8), common epilogues", "Fixed set of fusions; closed source; tuned for large, regular shapes"],
          ["cuDNN", "Convolutions, normalisation, fused attention (flash-style) engines", "Opaque graph API; behaviour varies by version and GPU"],
          ["CUTLASS / CuTe", "Custom GEMM-like kernels: grouped GEMM for MoE, odd dtypes, custom epilogues", "Steep learning curve; you still choose tile shapes"],
          ["Triton", "Fast iteration on fused element-wise, attention and quantised kernels", "Less control over scheduling than CUTLASS on the newest hardware features"],
        ]}
      />

      <h2>How CUTLASS thinks</h2>
      <p>
        CUTLASS expresses the tiling from the GEMM chapter as nested template parameters. A threadblock tile sits in shared memory;
        it is divided into warp tiles held in registers; each warp tile is walked by tensor-core instructions. Changing the
        tile sizes, the number of pipeline stages or the epilogue gives a different kernel from the same skeleton.
      </p>
      <Figure caption="Choosing these three tile levels, plus pipeline depth, is most of the tuning work.">
        <CutlassHierarchy />
      </Figure>

      <h2>When to leave the library</h2>
      <ul>
        <li><strong>Fusion the library lacks.</strong> GEMM followed by dequantisation, scaling and a custom activation; a library would run these as separate kernels with memory round-trips.</li>
        <li><strong>Unusual shapes.</strong> Decode-time GEMMs with a few rows, or MoE with many small expert GEMMs of different sizes. Grouped GEMM kernels exist precisely for this.</li>
        <li><strong>New dtypes or layouts.</strong> Block-scaled FP4, 4-bit weights with on-the-fly dequantisation, paged KV caches.</li>
        <li><strong>Hardware-specific scheduling.</strong> Persistent kernels, warp specialisation and TMA multicast on Hopper and Blackwell, which usually arrive in CUTLASS and FlashAttention before general libraries.</li>
      </ul>
      <Callout>
        Start with the library, profile, and write a kernel only where a measurable gap exists. A large share of the speedup in
        modern serving stacks comes from a few hand-tuned kernels (attention, grouped GEMM, quantised GEMM) wrapped around vendor GEMMs.
      </Callout>
      <Callout kind="warn">
        Library heuristics are tuned for typical shapes. Always benchmark your actual shapes: a call that hits 80% of peak at
        4096³ can be far lower at batch size 8.
      </Callout>
      <p>Next lesson: moving off GPUs, to hardware where the matrix multiply is built into the silicon layout itself.</p>
    </>
  );
}
