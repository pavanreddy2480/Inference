"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt } from "@/components/kit";

/** Interactive log-log roofline. Axes: arithmetic intensity (FLOP/byte) vs attainable FLOP/s. */
function Roofline() {
  const [batch, setBatch] = useState(1);
  const [peakT, setPeakT] = useState(990); // TFLOP/s
  const [bwT, setBwT] = useState(3.35); // TB/s

  const peak = peakT * 1e12, bw = bwT * 1e12;
  const ridge = peak / bw;
  // Decode GEMV-style layer with FP16 weights: ~2*B FLOPs per 2 bytes of weight => AI ≈ B
  const ai = batch;
  const perf = Math.min(peak, bw * ai);
  const bound = ai < ridge ? "memory-bound" : "compute-bound";

  const W = 640, H = 340, L = 60, R = 20, T = 20, Bm = 50;
  const x0 = Math.log10(0.5), x1 = Math.log10(4096), y0 = 11, y1 = 15.5;
  const X = (v: number) => L + ((Math.log10(v) - x0) / (x1 - x0)) * (W - L - R);
  const Y = (v: number) => T + (1 - (Math.log10(v) - y0) / (y1 - y0)) * (H - T - Bm);
  const startAI = 0.5;
  const roof = `M ${X(startAI)} ${Y(bw * startAI)} L ${X(ridge)} ${Y(peak)} L ${X(4096)} ${Y(peak)}`;

  return (
    <div>
      <Svg w={W} h={H} label="Roofline plot: performance rises with arithmetic intensity until it hits the compute ceiling">
        {[1, 4, 16, 64, 256, 1024, 4096].map((v) => (
          <g key={v}><line x1={X(v)} x2={X(v)} y1={T} y2={H - Bm} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={X(v)} y={H - Bm + 18} size={11}>{v}</Label></g>
        ))}
        {[12, 13, 14, 15].map((e) => (
          <g key={e}><line x1={L} x2={W - R} y1={Y(10 ** e)} y2={Y(10 ** e)} stroke={palette.line} strokeOpacity={0.35} />
            <Label x={L - 8} y={Y(10 ** e) + 4} anchor="end" size={11}>{fmt(10 ** e, "")}</Label></g>
        ))}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>Arithmetic intensity (FLOP per byte moved)</Label>
        <text transform={`translate(14 ${(T + H - Bm) / 2}) rotate(-90)`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.muted}>FLOP/s</text>

        <motion.path d={roof} fill="none" stroke={palette.ink} strokeWidth={2.5} animate={{ d: roof }} />
        <Label x={X(ridge)} y={Y(peak) - 8} size={11} tone="clay" bold>ridge ≈ {ridge.toFixed(0)} FLOP/B</Label>

        <motion.line animate={{ x1: X(ai), x2: X(ai) }} y1={T} y2={H - Bm} stroke={palette.clay} strokeDasharray="4 4" />
        <motion.circle animate={{ cx: X(ai), cy: Y(perf) }} r={8} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>

      <div className="mt-4 space-y-2">
        <Slider label="Batch size (decode)" value={Math.log2(batch)} min={0} max={11} onChange={(v) => setBatch(2 ** v)} format={() => String(batch)} />
        <Slider label="Peak compute" value={peakT} min={100} max={2000} step={10} onChange={setPeakT} format={(v) => `${v} TFLOP/s`} />
        <Slider label="Memory bandwidth" value={bwT} min={0.5} max={8} step={0.05} onChange={setBwT} format={(v) => `${v.toFixed(2)} TB/s`} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Intensity", `${ai} FLOP/B`], ["Attainable", fmt(perf, "FLOP/s")], ["Utilization", `${((perf / peak) * 100).toFixed(1)}%`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <p className="mt-3 text-center text-sm font-medium" style={{ color: ai < ridge ? palette.clay : palette.sage }}>
        This layer is {bound}.
      </p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Before running anything, you can often predict how fast a kernel can go with two numbers from the chip and
        two numbers from the kernel. The <strong>roofline model</strong> is that prediction.
      </p>

      <h2>Two limits</h2>
      <p>A chip can only be slow for two reasons: it cannot do the arithmetic fast enough, or it cannot deliver the operands fast enough.</p>
      <ul>
        <li><strong>Peak compute</strong> <Tex>{"P"}</Tex>, in FLOP/s.</li>
        <li><strong>Memory bandwidth</strong> <Tex>{"B"}</Tex>, in bytes/s.</li>
      </ul>
      <p>
        A kernel has an <strong>arithmetic intensity</strong> <Tex>{"I"}</Tex>: how many FLOPs it performs for each byte it moves
        to or from main memory. Its best possible speed is then
      </p>
      <Tex block>{"\\text{attainable} = \\min\\bigl(P,\\; B \\times I\\bigr)"}</Tex>
      <p>
        Plotted on log axes, that is a slanted roof (bandwidth-limited) meeting a flat roof (compute-limited) at the
        <strong> ridge point</strong> <Tex>{"I^* = P / B"}</Tex>.
      </p>

      <Figure caption="Drag the batch size. The dot is one decode-step weight matrix in FP16 (intensity ≈ batch size). Defaults approximate an H100.">
        <Roofline />
      </Figure>

      <Callout>
        Left of the ridge, adding compute does nothing; only moving fewer bytes (or more bandwidth) helps. Right of it,
        bandwidth is irrelevant and only more FLOP/s helps. Knowing which side you are on tells you which optimizations are worth trying.
      </Callout>

      <h2>Why LLM decoding sits far left</h2>
      <p>
        Generating one token for one user multiplies a vector by every weight matrix. Each FP16 weight is read (2 bytes)
        and used for one multiply-add (2 FLOPs): intensity ≈ 1 FLOP/byte. An H100's ridge is around 300. Decoding at batch
        size 1 therefore uses well under 1% of the available compute.
      </p>
      <p>
        Batching changes this. With <Tex>{"B"}</Tex> requests in flight, the same weights are reused <Tex>{"B"}</Tex> times,
        so intensity grows roughly linearly with batch size. That is the single biggest reason serving systems batch requests.
      </p>

      <DataTable
        head={["Operation", "Intensity (FP16)", "Regime"]}
        rows={[
          ["Decode, batch 1 (GEMV)", "≈ 1", "Memory-bound"],
          ["Decode, batch 64", "≈ 64", "Memory-bound"],
          ["Prefill, 2k-token prompt (GEMM)", "≈ 1000+", "Compute-bound"],
          ["Large-batch training GEMM", "≈ 1000+", "Compute-bound"],
        ]}
      />

      <Callout kind="warn" title="Simplifications">
        The roofline ignores latency, caches, launch overhead and imperfect overlap, so real kernels land below the roof.
        It is an upper bound that tells you where to look, not a forecast.
      </Callout>
    </>
  );
}
