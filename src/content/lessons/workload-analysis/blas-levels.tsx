"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, MatrixGrid, Tex, DataTable, palette, fmt } from "@/components/kit";

const M0 = 4096, K0 = 4096, S = 2, RIDGE = 295; // 4096x4096 FP16 weight matrix; H100-ish ridge

function intensity(n: number) {
  return (2 * M0 * K0 * n) / (S * (M0 * K0 + K0 * n + M0 * n));
}

/** Weight matrix × N activation vectors: GEMV at N=1, GEMM as N grows. */
function GemvToGemm() {
  const [lg, setLg] = useState(0);
  const n = 2 ** lg;
  const gridN = Math.min(n, 6);
  const ai = intensity(n);

  const W = 600, H = 250;
  const cell = 24;
  // plot
  const PX = 330, PW = 250, PY = 20, PH = 170;
  const X = (v: number) => PX + (Math.log2(v) / 12) * PW;
  const Y = (v: number) => PY + (1 - (Math.log2(v) + 1) / 12) * PH; // 0.5 .. 2048
  const pts = Array.from({ length: 13 }, (_, i) => `${i === 0 ? "M" : "L"} ${X(2 ** i)} ${Y(intensity(2 ** i))}`).join(" ");

  return (
    <div>
      <Svg w={W} h={H} label="A weight matrix multiplied by N activation vectors, and the resulting arithmetic intensity curve">
        <MatrixGrid x={20} y={48} rows={6} cols={6} cell={cell} hl={() => "blue"} label="Weights W" />
        <Label x={178} y={48 + 72} size={20} tone="ink">×</Label>
        <MatrixGrid x={196} y={48} rows={6} cols={gridN} cell={cell} hl={() => "sage"} label={n === 1 ? "x (vector)" : "X (batch)"} />
        <Label x={20 + 72} y={48 + 6 * cell + 18} size={12} tone="ink" bold>each weight is used {n}×</Label>
        <Label x={20 + 72} y={48 + 6 * cell + 36} size={12}>{n === 1 ? "read once, used once: GEMV" : n < 16 ? "skinny GEMM" : "full GEMM"}</Label>

        {[1, 4, 16, 64, 256, 1024, 4096].map((v) => (
          <g key={v}>
            <line x1={X(v)} x2={X(v)} y1={PY} y2={PY + PH} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={X(v)} y={PY + PH + 16} size={11}>{v}</Label>
          </g>
        ))}
        {[1, 8, 64, 512].map((v) => (
          <g key={v}>
            <line x1={PX} x2={PX + PW} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} />
            <Label x={PX - 6} y={Y(v) + 4} anchor="end" size={11}>{v}</Label>
          </g>
        ))}
        <Label x={PX + PW / 2} y={PY + PH + 36} size={12} bold>N (vectors sharing the weights)</Label>
        <Label x={PX - 10} y={PY - 6} anchor="start" size={11} bold>FLOP/B</Label>
        <line x1={PX} x2={PX + PW} y1={Y(RIDGE)} y2={Y(RIDGE)} stroke={palette.ochre} strokeDasharray="5 4" strokeWidth={1.5} />
        <Label x={PX + PW} y={Y(RIDGE) - 5} anchor="end" size={11} tone="ochre" bold>ridge ≈ 295</Label>
        <path d={pts} fill="none" stroke={palette.ink} strokeWidth={2} />
        <motion.circle animate={{ cx: X(n), cy: Y(ai) }} r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} />
      </Svg>
      <div className="mt-2">
        <Slider label="N" value={lg} min={0} max={12} onChange={setLg} format={() => String(n)} />
      </div>
      <p className="mt-3 text-center text-sm text-soft">
        Intensity <span className="font-mono text-ink">{ai.toFixed(ai < 10 ? 2 : 0)} FLOP/B</span> ·{" "}
        {ai < RIDGE ? <span style={{ color: palette.clay }}>memory-bound</span> : <span style={{ color: palette.sage }}>compute-bound</span>}
        {" "}· weight matrix 4096×4096 in FP16 ({fmt(M0 * K0 * S, "B")})
      </p>
    </div>
  );
}

/** Static comparison of the three levels' data-vs-work shape. */
function Levels() {
  const col = (x: number, title: string, op: string, work: string, data: string, ratio: string, tone: "clay" | "ochre" | "sage") => (
    <g key={title}>
      <rect x={x} y={10} width={180} height={190} rx={12} fill={palette.card} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + 90} y={34} size={14} tone="ink" bold>{title}</Label>
      <Label x={x + 90} y={54} size={12}>{op}</Label>
      <Label x={x + 90} y={92} size={12} tone="ink">work: {work}</Label>
      <Label x={x + 90} y={112} size={12} tone="ink">data: {data}</Label>
      <rect x={x + 20} y={130} width={140} height={32} rx={8} fill={palette[tone]} fillOpacity={0.2} />
      <Label x={x + 90} y={151} size={13} tone="ink" bold>{ratio}</Label>
      <Label x={x + 90} y={184} size={11}>{tone === "sage" ? "reuse grows with n" : "no reuse to exploit"}</Label>
    </g>
  );
  return (
    <Svg w={600} h={212} label="Work versus data for BLAS levels 1, 2 and 3">
      {col(10, "Level 1", "y ← αx + y", "O(n)", "O(n)", "FLOP/B ≈ O(1)", "clay")}
      {col(210, "Level 2", "y ← Ax", "O(n²)", "O(n²)", "FLOP/B ≈ O(1)", "ochre")}
      {col(410, "Level 3", "C ← AB", "O(n³)", "O(n²)", "FLOP/B ≈ O(n)", "sage")}
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Linear algebra libraries (BLAS) sort their routines into three levels. The levels are not about difficulty; they are about
        how much arithmetic you get for each number you load. That ratio decides whether a kernel can approach the chip's peak, and it is the reason
        the same matrix behaves so differently at batch size 1 and batch size 64.
      </p>

      <h2>Three levels, three ratios</h2>
      <ul>
        <li><strong>Level 1</strong> (vector–vector): <code>axpy</code>, dot products. Each element is loaded, used once or twice, and discarded.</li>
        <li><strong>Level 2</strong> (matrix–vector, <strong>GEMV</strong>): each matrix entry is loaded and used for exactly one multiply-add.</li>
        <li><strong>Level 3</strong> (matrix–matrix, <strong>GEMM</strong>): each entry of A is used once per column of B, and each entry of B once per row of A. Work grows as <Tex>{"n^3"}</Tex> while data grows as <Tex>{"n^2"}</Tex>.</li>
      </ul>
      <Figure caption="Only level 3 does asymptotically more work than data. Levels 1 and 2 are stuck at a constant number of FLOPs per byte.">
        <Levels />
      </Figure>

      <h2>From GEMV to GEMM</h2>
      <p>
        Take one weight matrix <Tex>{"W \\in \\mathbb{R}^{M\\times K}"}</Tex> and multiply it by <Tex>{"N"}</Tex> activation vectors at once. With <Tex>{"N=1"}</Tex> it is a GEMV;
        stacking the vectors into a matrix makes it a GEMM:
      </p>
      <Tex block>{"I(N) = \\frac{2MKN}{s\\,(MK + KN + MN)} \\;\\xrightarrow{\\;N \\ll M,K\\;}\\; \\frac{2N}{s}"}</Tex>
      <p>
        The weights dominate the byte count, and they are read once no matter how many vectors use them. So intensity rises almost linearly in <Tex>{"N"}</Tex> until the activations start to matter.
      </p>
      <Figure caption="Drag N. Each weight in the grid is reused N times; the dot walks up the intensity curve toward the compute roof.">
        <GemvToGemm />
      </Figure>

      <Callout>
        GEMV speed is set by memory bandwidth: time ≈ matrix bytes ÷ bandwidth, whatever the chip's FLOP rating. GEMM can run at the compute roof, but only once N is large enough
        to cross the ridge point (several hundred for current GPUs in FP16).
      </Callout>

      <h2>How GEMM actually achieves reuse</h2>
      <p>
        A GEMM kernel computes C in small <Tex>{"T\\times T"}</Tex> tiles. For one tile it streams a <Tex>{"T\\times K"}</Tex> strip of A and a <Tex>{"K\\times T"}</Tex> strip of B through fast on-chip memory
        and accumulates in registers. That is <Tex>{"2T^2K"}</Tex> FLOPs for <Tex>{"2TKs"}</Tex> bytes, an intensity of <Tex>{"T/s"}</Tex>
        <em> from main memory</em>. Bigger tiles mean more reuse, limited by registers and shared memory. This is why GEMM libraries are intricate and GEMV libraries mostly just stream.
      </p>

      <DataTable
        head={["Level", "Example", "FLOPs", "Data", "Typical bound"]}
        rows={[
          ["1", "dot, axpy", "O(n)", "O(n)", "Memory"],
          ["2", "GEMV", "O(n²)", "O(n²)", "Memory"],
          ["3", "GEMM", "O(n³)", "O(n²)", "Compute, if large enough"],
        ]}
      />

      <h2>Where this shows up in LLMs</h2>
      <ul>
        <li><strong>Prefill</strong> pushes thousands of prompt tokens through each weight matrix: a big GEMM, compute-bound.</li>
        <li><strong>Decode, one request</strong>: one token, so a GEMV over every weight matrix: memory-bound.</li>
        <li><strong>Decode, batched</strong>: the weight matmuls become skinny GEMMs with <Tex>{"N"}</Tex> = batch size, which is why batching raises throughput nearly for free.</li>
      </ul>
      <Callout kind="warn" title="Batching does not rescue attention">
        Weights are shared across requests; KV caches are not. Decode attention stays GEMV-like per sequence at any batch size, so its memory traffic grows with batch size and context length.
      </Callout>
      <p>Next, the roofline model turns these intensities into a performance ceiling.</p>
    </>
  );
}
