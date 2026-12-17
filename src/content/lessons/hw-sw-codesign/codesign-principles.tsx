"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Callout, Figure, Slider, Svg, Label, Tex, DataTable, palette, fmt, type Tone } from "@/components/kit";

const formats: { name: string; s: number; e: number; m: number; note: string }[] = [
  { name: "FP16", s: 1, e: 5, m: 10, note: "16 bits" },
  { name: "BF16", s: 1, e: 8, m: 7, note: "16 bits" },
  { name: "FP8 E4M3", s: 1, e: 4, m: 3, note: "8 bits" },
  { name: "FP8 E5M2", s: 1, e: 5, m: 2, note: "8 bits" },
  { name: "FP4 E2M1", s: 1, e: 2, m: 1, note: "4 bits" },
];

function BitLayouts() {
  const cell = 24;
  const x0 = 100;
  return (
    <Svg w={560} h={formats.length * 40 + 50} label="Bit layouts of FP16, BF16, FP8 and FP4: sign, exponent and mantissa bits">
      {formats.map((f, r) => {
        const y = 12 + r * 40;
        let x = x0;
        const parts: [number, Tone][] = [[f.s, "ink"], [f.e, "clay"], [f.m, "blue"]];
        return (
          <g key={f.name}>
            <Label x={x0 - 10} y={y + 17} anchor="end" size={12} tone="ink" bold>{f.name}</Label>
            {parts.map(([n, tone], pi) => {
              const startX = x;
              x += n * cell;
              return Array.from({ length: n }).map((_, k) => (
                <motion.rect key={`${pi}-${k}`} initial={{ opacity: 0, scaleX: 0.6 }} whileInView={{ opacity: 1, scaleX: 1 }} viewport={{ once: true }}
                  x={startX + k * cell} y={y} width={cell - 3} height={24} rx={4} fill={palette[tone]} fillOpacity={tone === "ink" ? 0.35 : 0.5} stroke={palette[tone]} />
              ));
            })}
          </g>
        );
      })}
      <g transform={`translate(${x0} ${formats.length * 40 + 14})`}>
        <rect width={12} height={12} rx={3} fill={palette.ink} fillOpacity={0.35} /><Label x={18} y={11} anchor="start" size={11}>sign</Label>
        <rect x={70} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.5} /><Label x={88} y={11} anchor="start" size={11}>exponent (range)</Label>
        <rect x={210} width={12} height={12} rx={3} fill={palette.blue} fillOpacity={0.5} /><Label x={228} y={11} anchor="start" size={11}>mantissa (precision)</Label>
      </g>
    </Svg>
  );
}

function WeightCalc() {
  const [bits, setBits] = useState(16);
  const params = 70e9, bw = 3.35e12, hbm = 80e9;
  const bytes = (params * bits) / 8;
  const tps = bw / bytes;
  const fits = bytes < hbm * 0.9;
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {[16, 8, 4].map((b) => (
          <button key={b} onClick={() => setBits(b)} className={`rounded-full border px-3 py-1 text-sm transition ${bits === b ? "border-clay bg-clay/10 text-ink" : "border-line2 text-soft hover:bg-hover"}`}>{b}-bit weights</button>
        ))}
      </div>
      <Svg w={560} h={90} label="Weight bytes compared with one 80 GB GPU's memory">
        <rect x={20} y={20} width={520} height={30} rx={8} fill={palette.sunken} stroke={palette.line} />
        <motion.rect x={20} y={20} height={30} rx={8} fill={fits ? palette.sage : palette.clay} fillOpacity={0.5}
          animate={{ width: Math.min(520, (bytes / hbm) * 520) }} transition={{ type: "spring", stiffness: 120, damping: 20 }} />
        <Label x={20} y={72} anchor="start" size={12}>0</Label>
        <Label x={540} y={72} anchor="end" size={12}>80 GB HBM</Label>
        <Label x={280} y={40} size={13} tone="ink" bold>{fmt(bytes, "B")} of weights</Label>
      </Svg>
      <div className="mt-3 grid grid-cols-3 gap-3 text-center">
        {[["Weights", fmt(bytes, "B")], ["Fits on one 80 GB GPU?", fits ? "yes" : "no (needs 2+)"], ["Batch-1 decode ceiling", `${tps.toFixed(0)} tok/s`]].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">{k}</div><div className="font-mono text-sm text-ink">{v}</div></div>
        ))}
      </div>
    </div>
  );
}

function Sparsity() {
  const [pruned, setPruned] = useState(false);
  const vals = [0.8, -0.1, 0.05, -0.9, 0.3, 0.6, -0.02, 0.01];
  const keep = (g: number, i: number) => {
    const grp = vals.slice(g * 4, g * 4 + 4).map((v, k) => [Math.abs(v), k] as const).sort((a, b) => b[0] - a[0]).slice(0, 2).map((p) => p[1]);
    return grp.includes(i);
  };
  return (
    <div>
      <button onClick={() => setPruned(!pruned)} className="mb-3 rounded-full border border-line2 px-3 py-1 text-sm text-soft transition hover:bg-hover">{pruned ? "Show dense weights" : "Prune to 2:4"}</button>
      <Svg w={560} h={150} label="A row of 8 weights pruned to 2 nonzeros in every group of 4, plus 2-bit index metadata">
        {vals.map((v, i) => {
          const g = Math.floor(i / 4), k = i % 4;
          const kept = keep(g, k);
          const x = 30 + i * 62 + g * 20;
          return (
            <g key={i}>
              <motion.rect x={x} y={20} width={54} height={44} rx={8} stroke={palette.blue} strokeWidth={1.5}
                animate={{ fill: pruned && !kept ? palette.sunken : palette.blue, fillOpacity: pruned && !kept ? 1 : 0.3 }} />
              <motion.text x={x + 27} y={47} textAnchor="middle" fontSize={13} fill={palette.ink} animate={{ opacity: pruned && !kept ? 0.3 : 1 }}>{pruned && !kept ? "0" : v}</motion.text>
            </g>
          );
        })}
        {[0, 1].map((g) => <Label key={g} x={30 + g * 268 + 112} y={90} size={11}>group of 4</Label>)}
        <motion.g animate={{ opacity: pruned ? 1 : 0 }}>
          {[0, 1].map((g) => {
            const idx = [0, 1, 2, 3].filter((k) => keep(g, k));
            return <Label key={g} x={30 + g * 268 + 112} y={115} size={12} tone="clay" bold>stored: 2 values + indices {idx.join(",")}</Label>;
          })}
          <Label x={280} y={140} size={11}>Half the values, plus 2 bits of metadata per kept value; Sparse Tensor Cores skip the zeros.</Label>
        </motion.g>
      </Svg>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        <strong>Co-design</strong> means the model and the chip are shaped together. Decode is limited by bytes moved, so
        the cheapest speed-ups come from moving fewer bytes, and chips now ship hardware for exactly the formats and patterns that make that possible.
      </p>

      <h2>Fewer bits per number</h2>
      <p>
        A floating-point number splits its bits between an <strong>exponent</strong> (how large or small it can be) and a
        <strong> mantissa</strong> (how finely it is resolved). Dropping bits shrinks memory and, on hardware with native support,
        raises matrix throughput roughly in proportion.
      </p>
      <Figure caption="Same three fields, fewer bits. BF16 keeps FP32's range with less precision; FP8 and FP4 trade even more.">
        <BitLayouts />
      </Figure>
      <p>
        Hardware generations track this. NVIDIA Hopper added FP8 tensor cores, Blackwell added FP4 variants, and
        TPUs and other accelerators support INT8 and bfloat16. Alongside the formats comes <strong>block scaling</strong>: a group of
        roughly 16–32 values shares one extra scale factor, so 4-bit values can still cover a wide dynamic range (the idea behind the
        OCP “microscaling” MX formats and NVFP4).
      </p>

      <h3>Why it matters for decode</h3>
      <p>
        At small batch every weight is read once per token, so the speed limit is about <Tex>{"\\text{bandwidth} / \\text{weight bytes}"}</Tex>.
        Halving the bits roughly doubles that ceiling.
      </p>
      <Figure caption="A 70B-parameter model on one GPU with 3.35 TB/s HBM (H100-class), ignoring KV cache and scale overhead.">
        <WeightCalc />
      </Figure>

      <Callout kind="warn">
        Lower precision is not free accuracy. Weights tolerate 4 bits far better than activations or the KV cache do, outliers hurt, and
        each format needs a calibration or training recipe. Compute only speeds up if the chip has a matching tensor-core datatype.
      </Callout>

      <h2>Sparsity the hardware can exploit</h2>
      <p>
        Random sparsity is hard to accelerate: irregular indices wreck memory access. <strong>Structured sparsity</strong> constrains
        the pattern so hardware can handle it. NVIDIA's <em>2:4</em> format, supported since Ampere, requires at most 2 nonzeros in every group of 4 weights.
        The weights are stored compactly with small index metadata, and sparse tensor cores can reach up to roughly 2× the dense math rate.
      </p>
      <Figure caption="Pruning to 2:4 keeps the two largest-magnitude values in each group. Fine-tuning afterwards recovers most accuracy.">
        <Sparsity />
      </Figure>

      <h2>The design loop</h2>
      <p>Co-design runs in both directions:</p>
      <DataTable
        head={["Direction", "Example"]}
        rows={[
          ["Algorithm adapts to chip", "Quantization-aware training for FP8; pruning to 2:4; tile sizes matched to tensor-core shapes; FlashAttention blocked to fit SRAM."],
          ["Chip adapts to algorithm", "Transformer engines with FP8; hardware block-scaled FP4; large on-chip SRAM for attention; high-bandwidth memory because decode is bandwidth-bound."],
          ["Model architecture adapts to both", "Grouped-query attention and MLA shrink the KV cache; mixture-of-experts raises capacity without raising per-token FLOPs."],
        ]}
      />
      <Callout>
        Look for the bottleneck first (bytes or FLOPs), then pick the format, pattern or architecture change that attacks it and has native hardware support.
        Software tricks without hardware support often save memory but not time.
      </Callout>
      <p>Next lesson: the compilers that turn these ideas into actual kernels.</p>
    </>
  );
}
