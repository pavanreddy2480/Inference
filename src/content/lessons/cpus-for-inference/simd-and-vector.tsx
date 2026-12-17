"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, Tabs, DataTable, Box, palette } from "@/components/kit";

/** Scalar vs SIMD: lanes of one vector register processed by one instruction. */
function LaneDemo() {
  const [width, setWidth] = useState(256);
  const [bits, setBits] = useState(32);
  const lanes = width / bits;
  const n = 64; // elements to add
  const instrs = Math.ceil(n / lanes);
  const W = 600, maxLanes = 64;
  const shown = Math.min(lanes, 32);
  const cw = (W - 80) / shown;
  return (
    <div>
      <Svg w={W} h={150} label="One vector register split into lanes, each lane holding one element">
        <Label x={20} y={24} anchor="start" size={12} bold tone="ink">{width}-bit register = {lanes} lanes of {bits} bits</Label>
        {Array.from({ length: shown }).map((_, i) => (
          <motion.rect key={`${width}-${bits}-${i}`} x={40 + i * cw} y={40} width={cw - 2} height={44} rx={4}
            fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} initial={{ opacity: 0, scaleY: 0.4 }} animate={{ opacity: 1, scaleY: 1 }} transition={{ delay: i * 0.01 }} />
        ))}
        {lanes > 32 && <Label x={W / 2} y={67} size={12} tone="ink">… {lanes} lanes (first 32 drawn)</Label>}
        <Label x={40} y={110} anchor="start" size={12}>One instruction: <tspan fontWeight="600" fill="var(--ink)">vaddps</tspan> adds all lanes at once</Label>
        <Label x={40} y={132} anchor="start" size={12}>Adding {n} elements takes {instrs} vector instruction{instrs > 1 ? "s" : ""} (scalar: {n})</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Register width" value={Math.log2(width)} min={7} max={9} onChange={(v) => setWidth(2 ** v)} format={() => `${width} bit`} />
        <Slider label="Element size" value={Math.log2(bits)} min={3} max={5} onChange={(v) => setBits(2 ** v)} format={() => (bits === 32 ? "FP32" : bits === 16 ? "16-bit" : "INT8")} />
      </div>
      <p className="mt-3 text-center text-sm text-muted">Speed-up over scalar ≈ <span className="font-mono text-ink">{lanes}×</span> (if memory keeps up). Max possible here: {maxLanes}×.</p>
    </div>
  );
}

function Vliw() {
  const slots = ["ALU", "ALU", "MUL", "LOAD", "STORE"];
  return (
    <Svg w={600} h={190} label="A VLIW bundle: one long instruction word holds one operation per functional unit, chosen by the compiler">
      <Label x={20} y={22} anchor="start" size={12} bold tone="ink">Bundle 1 (one cycle)</Label>
      {slots.map((s, i) => (
        <Box key={i} x={20 + i * 112} y={32} w={104} h={40} label={i === 1 ? "nop" : ["add", "", "mul", "ld", "st"][i]} sub={s} tone={i === 1 ? "line" : "clay"} fill active={i !== 1} />
      ))}
      <Label x={20} y={102} anchor="start" size={12} bold tone="ink">Bundle 2 (next cycle)</Label>
      {slots.map((s, i) => (
        <Box key={i} x={20 + i * 112} y={112} w={104} h={40} label={["add", "sub", "mul", "ld", "nop"][i]} sub={s} tone={i === 4 ? "line" : "blue"} fill active={i !== 4} />
      ))}
      <Label x={300} y={180} size={12}>The compiler fills slots. Unfillable slots become nops, wasted issue bandwidth.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        A CPU core spends most of its transistors on finding work, not doing it. <strong>SIMD</strong> (single instruction,
        multiple data) is the cheapest way to get more arithmetic per instruction, and it is where most CPU inference speed comes from.
      </p>

      <h2>One instruction, many lanes</h2>
      <p>
        A vector register is a wide register split into <strong>lanes</strong>. A vector instruction applies the same
        operation to every lane. A 256-bit register holds eight FP32 values or thirty-two INT8 values, so one add or fused
        multiply-add does 8 or 32 operations for the instruction-fetch cost of one.
      </p>
      <Figure caption="Change the register width and element size. Narrower numbers mean more lanes, one reason quantization helps CPUs.">
        <LaneDemo />
      </Figure>

      <DataTable
        head={["ISA extension", "Register width", "FP32 lanes"]}
        rows={[
          ["Arm NEON", "128 bit", "4"],
          ["x86 AVX2", "256 bit", "8"],
          ["x86 AVX-512", "512 bit", "16"],
          ["Arm SVE / RISC-V V", "implementation-defined (128–2048 bit)", "varies"],
        ]}
      />
      <p>
        Peak throughput of one core is <Tex>{"\\text{FLOP/s} = f \\times \\text{FMA units} \\times \\text{lanes} \\times 2"}</Tex>.
        For example, 3 GHz × 2 FMA units × 16 lanes × 2 ≈ 190 GFLOP/s per core in FP32 with AVX-512.
      </p>

      <h2>Matrix extensions and low precision</h2>
      <p>
        Inference mostly needs dot products of small integers. Instructions like x86 <code>VNNI</code> and Arm <code>SDOT</code> multiply
        groups of INT8 values and accumulate into INT32 in one lane op, giving roughly 4× the FP32 work per instruction. Newer
        extensions (Intel AMX, Arm SME) add small 2-D tile registers that compute a whole tile product per instruction, which is
        essentially a tiny matrix unit inside the core.
      </p>

      <Callout>
        SIMD only helps if the data is contiguous and the loop has no dependencies between iterations. Compilers
        auto-vectorize simple loops; hot inference kernels (GEMM, softmax, dequantization) are usually hand-written with
        intrinsics or generated by tools such as oneDNN or XNNPACK.
      </Callout>

      <h2>Vector versus VLIW</h2>
      <p>
        Out-of-order CPUs discover parallelism at run time with large scheduling hardware. A <strong>VLIW</strong> (very long instruction word)
        machine moves that job to the compiler: each instruction word explicitly names one operation per functional unit, and
        the hardware just issues it. This saves power and area, which is why VLIW appears in DSPs and NPUs (Qualcomm Hexagon is a well-known example),
        but performance depends on the compiler finding enough independent operations.
      </p>
      <Figure caption="VLIW bundles: parallelism is decided at compile time. Empty slots are wasted.">
        <Vliw />
      </Figure>
      <Callout kind="warn" title="Watch out">
        Wider vectors do not always run at full clock: some CPUs lower frequency under heavy AVX-512 load, and unaligned or
        strided data forces slow gather loads. Measure, do not assume the lane count.
      </Callout>
      <p>Next: using many cores at once, and what limits it.</p>
    </>
  );
}
