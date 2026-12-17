"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, fmt, palette } from "@/components/kit";

/* ---- online softmax over a vector processed in blocks of 2 ---- */
const X = [1, 3, 2, 5, 4, 0];
const BLK = 2;
function onlineStates() {
  let m = -Infinity, d = 0;
  const out: { m: number; d: number; blk: number[] }[] = [];
  for (let i = 0; i < X.length; i += BLK) {
    const blk = X.slice(i, i + BLK);
    const mNew = Math.max(m, ...blk);
    d = (m === -Infinity ? 0 : d * Math.exp(m - mNew)) + blk.reduce((s, x) => s + Math.exp(x - mNew), 0);
    m = mNew;
    out.push({ m, d, blk });
  }
  return out;
}

function OnlineSoftmax() {
  const st = onlineStates();
  const steps = [
    ...st.map((s, i) => ({
      title: `Block ${i + 1}: see ${s.blk.join(", ")}`,
      text: i === 0
        ? "Start a running max m and running sum d. Subtract the max before exponentiating so nothing overflows."
        : "If the max grew, rescale the old sum by exp(old max − new max), then add this block's terms. No second pass over the earlier data.",
    })),
    { title: "Normalise", text: "With the final m and d, each output is exp(x − m) / d. These match a normal two-pass softmax exactly." },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = Math.min(s, st.length - 1);
      const cur = st[k];
      const seen = (k + 1) * BLK;
      const final = s === st.length;
      const maxV = Math.max(...X);
      return (
        <Svg w={600} h={210} label="Online softmax processing a vector block by block">
          {X.map((x, i) => {
            const visible = i < seen;
            const inBlk = Math.floor(i / BLK) === k && !final;
            return (
              <g key={i}>
                <motion.rect x={40 + i * 90} y={110 - x * 14} width={60} height={x * 14 + 2} rx={5}
                  animate={{ fillOpacity: visible ? 0.55 : 0.08, stroke: inBlk ? palette.clay : palette.line }}
                  fill={inBlk ? palette.clay : palette.blue} strokeWidth={inBlk ? 2.5 : 1} />
                <Label x={70 + i * 90} y={130} size={13} tone="ink" bold>{x}</Label>
                {final && <Label x={70 + i * 90} y={150} size={12} tone="sage" bold>{(Math.exp(x - cur.m) / cur.d).toFixed(3)}</Label>}
              </g>
            );
          })}
          <line x1={30} x2={570} y1={110} y2={110} stroke={palette.line} />
          <Label x={30} y={22} anchor="start" size={13} tone="ink" bold>running max m = {cur.m}</Label>
          <Label x={330} y={22} anchor="start" size={13} tone="ink" bold>running sum d = {cur.d.toFixed(3)}</Label>
          <Label x={30} y={190} anchor="start" size={12}>{final ? `Top row of numbers: softmax outputs (max input ${maxV}).` : `Processed ${seen} of ${X.length} values; only m and d are carried forward.`}</Label>
        </Svg>
      );
    }} />
  );
}

/* ---- traffic comparison ---- */
function Traffic() {
  const [e, setE] = useState(12); // seq = 2^e
  const [d, setD] = useState(128);
  const N = 2 ** e;
  const bytes = 2;
  const qkvo = 4 * N * d * bytes;
  const unfused = qkvo + 4 * N * N * bytes; // write S, read S, write P, read P (per head)
  const fused = qkvo;
  const sSize = N * N * bytes;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Sequence length N" value={e} min={8} max={17} onChange={setE} format={() => String(N)} />
        <Slider label="Head dimension" value={d} min={64} max={256} step={64} onChange={setD} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        {[["Score matrix (1 head)", fmt(sSize, "B")], ["HBM traffic, unfused", fmt(unfused, "B")], ["HBM traffic, fused", fmt(fused, "B")]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-sunken">
        <motion.div className="h-full bg-sage" animate={{ width: `${(fused / unfused) * 100}%` }} />
      </div>
      <p className="mt-2 text-center text-sm text-soft">Fused moves {(unfused / fused).toFixed(1)}× less data per head (FP16, causal mask ignored).</p>
    </div>
  );
}

function FusionDiagram() {
  return (
    <Svg w={620} h={260} label="Unfused attention writes the score matrix to HBM between kernels; fused attention keeps it on chip">
      <Label x={310} y={18} size={13} tone="ink" bold>Unfused: three kernels, intermediates in HBM</Label>
      <Box x={10} y={34} w={130} h={44} label="QKᵀ" sub="kernel 1" tone="blue" />
      <Box x={245} y={34} w={130} h={44} label="softmax" sub="kernel 2" tone="clay" />
      <Box x={480} y={34} w={130} h={44} label="P · V" sub="kernel 3" tone="plum" />
      <Arrow x1={140} y1={56} x2={245} y2={56} /><Arrow x1={375} y1={56} x2={480} y2={56} />
      <Label x={192} y={50} size={11}>S: N×N</Label><Label x={427} y={50} size={11}>P: N×N</Label>
      <rect x={10} y={92} width={600} height={18} rx={6} fill={palette.clay} fillOpacity={0.18} stroke={palette.clay} />
      <Label x={310} y={105} size={11} tone="ink">HBM: S and P are written, then read back</Label>

      <Label x={310} y={150} size={13} tone="ink" bold>Fused: one kernel, tiles stay in SRAM</Label>
      <rect x={10} y={162} width={600} height={64} rx={12} fill={palette.sage} fillOpacity={0.12} stroke={palette.sage} strokeWidth={1.5} />
      <Box x={24} y={174} w={120} h={40} label="S tile" sub="registers" tone="blue" fill />
      <Box x={252} y={174} w={120} h={40} label="online softmax" tone="clay" fill size={12} />
      <Box x={476} y={174} w={120} h={40} label="O += P·V" sub="registers" tone="plum" fill />
      <Arrow x1={144} y1={194} x2={252} y2={194} /><Arrow x1={372} y1={194} x2={476} y2={194} />
      <Label x={310} y={248} size={11}>Only Q, K, V are read and O written in HBM; N×N never leaves the chip.</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Attention is a matrix multiply, a softmax, and another matrix multiply. The softmax is cheap in FLOPs but sits between two
        GEMMs, and naive code pays for that with huge round-trips to memory. Fixing it is the textbook example of kernel fusion.
      </p>

      <h2>Softmax needs a max and a sum</h2>
      <p>
        For a row <Tex>{"x"}</Tex>, <Tex>{"\\mathrm{softmax}(x)_i = e^{x_i - m} / \\sum_j e^{x_j - m}"}</Tex> with <Tex>{"m=\\max_j x_j"}</Tex>. Subtracting
        <Tex>{"m"}</Tex> keeps the exponentials from overflowing. A direct implementation needs three passes over the row: max, sum, normalise.
        When the row has thousands of entries spread across many tiles, that is a lot of memory traffic.
      </p>
      <h3>Online softmax</h3>
      <p>
        The trick is to maintain the max and the sum <em>as you go</em>. When a new block raises the max from <Tex>{"m"}</Tex> to
        <Tex>{"m'"}</Tex>, the old sum is simply rescaled: <Tex>{"d' = d\\,e^{m-m'} + \\sum_{\\text{block}} e^{x-m'}"}</Tex>.
      </p>
      <Figure caption="Six values processed two at a time. Real kernels do exactly this per row, across tiles of keys.">
        <OnlineSoftmax />
      </Figure>

      <h2>Why attention needs fusing</h2>
      <p>
        With sequence length <Tex>{"N"}</Tex>, the score matrix <Tex>{"S=QK^\\top"}</Tex> has <Tex>{"N^2"}</Tex> entries <em>per head</em>. At
        <Tex>{"N=8192"}</Tex> in FP16 that is 128 MiB, and it is written by one kernel, read by the softmax, written again, and read by the
        second GEMM. The FLOPs are modest; the bytes are not.
      </p>
      <Figure caption="Fusion keeps the intermediate matrices in registers and shared memory.">
        <FusionDiagram />
      </Figure>

      <h2>FlashAttention: tiling plus online softmax</h2>
      <p>
        FlashAttention computes one block of queries at a time. It streams blocks of <Tex>{"K"}</Tex> and <Tex>{"V"}</Tex> through shared memory,
        computes a small tile of scores, updates the running max and sum for each query row, and updates the partial output with the
        same rescaling trick: <Tex>{"O \\leftarrow O\\,e^{m-m'} + P_{\\text{tile}} V_{\\text{tile}}"}</Tex>. Only the final output (and a small
        per-row statistic for the backward pass) ever goes to HBM.
      </p>
      <Figure caption="Per head, FP16. The N×N term is what fusion removes. Note that the FLOPs are unchanged; only memory traffic falls.">
        <Traffic />
      </Figure>

      <Callout>
        Fusion does not reduce arithmetic. It removes round-trips through slow memory, which is what bounded the kernel. The result is
        exact attention, not an approximation, and memory use becomes linear in <Tex>{"N"}</Tex> instead of quadratic.
      </Callout>
      <p>
        Later versions (FlashAttention-2 and -3) rebalance work across warps and, on Hopper, overlap softmax with tensor-core GEMMs using
        asynchronous instructions and warp specialisation. For decode, where one query attends to a long cache, variants such as
        flash-decoding also split the key dimension across thread blocks, since a single query row would otherwise leave most SMs idle.
      </p>
      <Callout kind="warn">
        Fused kernels are hard to write and tune by hand: tile shapes, pipelines and masks are all interacting. That is why most
        teams call library or compiler-generated versions, the topic of the next chapter.
      </Callout>
    </>
  );
}
