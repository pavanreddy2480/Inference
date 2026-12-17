"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Stepper, Svg, Label, Tex, MatrixGrid, DataTable, palette, fmt, type Tone } from "@/components/kit";

function TileMma() {
  const K = 4;
  const steps = [
    { title: "Start with C = 0 (FP32 accumulator)", text: "The output tile lives in registers, held in higher precision than the inputs." },
    { title: "Step k=1: C += A₁ · B₁", text: "One tensor-core instruction multiplies a small A tile by a small B tile (e.g. 16×16 by 16×8) and adds the result into C in a single operation." },
    { title: "Step k=2", text: "Slide along the K dimension: next A tile (to the right) and next B tile (down)." },
    { title: "Step k=3", text: "Accumulating in FP32 keeps rounding error small even though inputs are FP16, BF16 or FP8." },
    { title: "Step k=4: C is complete", text: "A large GEMM is just many of these tile operations, scheduled across warps and SMs." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = s - 1;
      const hlA = (_r: number, c: number): Tone | undefined => (k >= 0 && c === k ? "blue" : k >= 0 && c < k ? "line" : undefined);
      const hlB = (r: number, _c: number): Tone | undefined => (k >= 0 && r === k ? "sage" : k >= 0 && r < k ? "line" : undefined);
      const hlC = (): Tone | undefined => (s === 0 ? undefined : s === K + 1 ? "sage" : "clay");
      return (
        <Svg w={600} h={190} label="Matrix multiply accumulate over K, one small tile per tensor core instruction">
          <MatrixGrid x={30} y={40} rows={4} cols={K} cell={32} hl={hlA} label="A (M×K)" />
          <MatrixGrid x={230} y={10} rows={K} cols={4} cell={32} hl={hlB} label="B (K×N)" />
          <MatrixGrid x={430} y={40} rows={4} cols={4} cell={32} hl={hlC} label="C (M×N, FP32)" />
          <Label x={195} y={110} size={20} tone="ink">×</Label>
          <Label x={398} y={110} size={20} tone="ink">+=</Label>
          <motion.text x={300} y={184} textAnchor="middle" fontSize={12} fill={palette.muted} animate={{ opacity: 1 }}>{s === 0 ? "C cleared" : `tile ${Math.min(s, K)} of ${K} accumulated`}</motion.text>
        </Svg>
      );
    }} />
  );
}

const formats = [
  { n: "FP32 (CUDA cores)", t: 67, bits: 32 },
  { n: "TF32", t: 495, bits: 19 },
  { n: "FP16 / BF16", t: 990, bits: 16 },
  { n: "FP8 / INT8", t: 1979, bits: 8 },
];

function Throughput() {
  const [i, setI] = useState(2);
  const max = 1979;
  return (
    <div>
      <Svg w={600} h={200} label="Peak dense throughput of an H100 SXM by number format">
        {formats.map((f, k) => (
          <g key={f.n} onClick={() => setI(k)} style={{ cursor: "pointer" }}>
            <Label x={150} y={30 + k * 44} anchor="end" size={12} tone="ink" bold={k === i}>{f.n}</Label>
            <rect x={160} y={12 + k * 44} width={380} height={28} rx={6} fill={palette.sunken} />
            <motion.rect x={160} y={12 + k * 44} height={28} rx={6} fill={palette.clay} animate={{ width: (f.t / max) * 380, fillOpacity: k === i ? 0.75 : 0.3 }} />
            <Label x={166 + (f.t / max) * 380} y={31 + k * 44} anchor="start" size={12} tone="ink">{f.t} T</Label>
          </g>
        ))}
      </Svg>
      <p className="mt-2 text-center text-sm text-muted">
        {formats[i].n}: {fmt(formats[i].t * 1e12, "FLOP/s")}, i.e. {(formats[i].t / 67).toFixed(0)}× the FP32 CUDA-core rate; also {(32 / formats[i].bits).toFixed(1)}× fewer bytes per value than FP32.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Regular GPU lanes execute one scalar multiply-add each. Neural networks are almost entirely matrix multiplies, so since Volta (2017) NVIDIA
        added <strong>tensor cores</strong>: units that multiply small matrix tiles in a single instruction.
      </p>

      <h2>A matrix op as one instruction</h2>
      <p>
        A tensor core computes <Tex>{"D = A \\times B + C"}</Tex> on a tile, for example 16×8×16 elements, in a few cycles. Doing the same with scalar FMAs would take thousands of
        instructions, each fetching operands from the register file. The matrix unit reuses operands internally, so it does far more math per register read and per joule.
        On Hopper the instruction is issued by a group of four warps (a warpgroup) and can read operands straight from shared memory.
      </p>
      <Figure caption="A GEMM is built from many tile multiply-accumulates along K. The accumulator stays in registers.">
        <TileMma />
      </Figure>

      <h2>Mixed precision</h2>
      <p>
        Tensor cores take <em>low-precision inputs</em> and accumulate in <em>higher precision</em> (FP32 or at least wider than the input). Smaller inputs mean less data to
        move and more multipliers per area, so each halving of bit-width roughly doubles peak throughput.
      </p>
      <Figure caption="H100 SXM dense peaks, approximate (sparsity would double them). Click a bar.">
        <Throughput />
      </Figure>
      <DataTable
        head={["Format", "Bits", "Notes"]}
        rows={[
          ["FP16", "1 sign, 5 exp, 10 mantissa", "More precision, narrow range; needs loss scaling in training."],
          ["BF16", "1 sign, 8 exp, 7 mantissa", "Same range as FP32, so the default for training and serving."],
          ["FP8 (E4M3 / E5M2)", "8", "Hopper and later; needs per-tensor or per-block scale factors."],
          ["INT8 / INT4", "8 / 4", "Integer; scales applied outside the multiply."],
        ]}
      />
      <Callout>
        The ~30× gap between FP32 CUDA cores and FP8 tensor cores means an AI kernel that does not use tensor cores leaves almost all of the chip idle. It also means that once
        you do use them, the roofline ridge rises sharply: you need many more FLOPs per byte to stay compute-bound, so memory movement becomes the bottleneck. The next chapter is about that.
      </Callout>
      <Callout kind="warn">
        Peak numbers assume perfectly fed units. Real GEMMs reach roughly 60–80% of peak at best, and small or oddly shaped matrices (typical of decoding) do much worse.
      </Callout>
    </>
  );
}
