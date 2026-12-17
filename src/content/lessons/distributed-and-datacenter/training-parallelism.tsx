"use client";
import { useState } from "react";
import { Callout, Figure, Slider, Svg, Label, DataTable, Tex, palette, fmt, type Tone } from "@/components/kit";

const stageTones: Tone[] = ["clay", "blue", "sage", "plum"];

function Grid3D({ dp, pp, tp }: { dp: number; pp: number; tp: number }) {
  const cell = 15, pw = pp * (cell + 3), ph = tp * (cell + 3);
  const pad = 14;
  const totalW = dp * (pw + pad) - pad;
  const x0 = Math.max(10, (680 - totalW) / 2);
  return (
    <Svg w={680} h={ph + 70} label="GPUs arranged as data-parallel replicas, each a grid of pipeline stages by tensor-parallel shards">
      {Array.from({ length: dp }).map((_, d) => (
        <g key={d}>
          <Label x={x0 + d * (pw + pad) + pw / 2} y={16} size={11} bold tone="ink">replica {d + 1}</Label>
          {Array.from({ length: pp }).flatMap((_, s) => Array.from({ length: tp }).map((_, t) => (
            <rect key={`${s}-${t}`} x={x0 + d * (pw + pad) + s * (cell + 3)} y={26 + t * (cell + 3)} width={cell} height={cell} rx={3}
              fill={palette[stageTones[s % 4]]} fillOpacity={0.55} stroke={palette[stageTones[s % 4]]} />
          )))}
        </g>
      ))}
      <Label x={340} y={ph + 52} size={12}>Columns = pipeline stages (colour). Rows = tensor-parallel shards. Each panel = one full copy of the model.</Label>
    </Svg>
  );
}

function Planner() {
  const [dpE, setDpE] = useState(1);
  const [ppE, setPpE] = useState(1);
  const [tpE, setTpE] = useState(2);
  const [zero, setZero] = useState(0);
  const [params, setParams] = useState(70);
  const dp = 2 ** dpE, pp = 2 ** ppE, tp = 2 ** tpE;
  const P = params * 1e9;
  // mixed-precision Adam: 2 B weights + 2 B grads + 12 B optimizer (fp32 master, m, v)
  const wt = zero >= 3 ? 2 / dp : 2;
  const gr = zero >= 2 ? 2 / dp : 2;
  const op = zero >= 1 ? 12 / dp : 12;
  const perGpu = ((wt + gr + op) * P) / (tp * pp);
  const gpus = dp * pp * tp;
  const fits = perGpu < 80e9 * 0.7;
  return (
    <div>
      <Grid3D dp={dp} pp={pp} tp={tp} />
      <div className="mt-3 space-y-2">
        <Slider label="Model size" value={params} min={7} max={405} onChange={setParams} format={(v) => `${v}B`} />
        <Slider label="Data parallel (DP)" value={dpE} min={0} max={3} onChange={setDpE} format={() => String(dp)} />
        <Slider label="Pipeline (PP)" value={ppE} min={0} max={2} onChange={setPpE} format={() => String(pp)} />
        <Slider label="Tensor (TP)" value={tpE} min={0} max={3} onChange={setTpE} format={() => String(tp)} />
        <Slider label="ZeRO stage" value={zero} min={0} max={3} onChange={setZero} format={(v) => (v === 0 ? "off" : `stage ${v}`)} />
      </div>
      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">GPUs</div><div className="font-mono text-sm text-ink">{gpus}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Weights+grads+optimizer / GPU</div><div className="font-mono text-sm text-ink">{fmt(perGpu, "B")}</div></div>
        <div className="rounded-xl bg-sunken p-3"><div className="text-xs text-muted">Fits 80 GB (with room for activations)?</div>
          <div className="text-sm font-medium" style={{ color: fits ? palette.sage : palette.clay }}>{fits ? "Yes" : "No"}</div></div>
      </div>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        Training needs far more memory than inference: besides weights it stores gradients and optimizer state, and it also needs
        enormous compute. No single GPU suffices, so large models are trained with several kinds of parallelism at once.
      </p>

      <h2>Four ways to divide the work</h2>
      <ul>
        <li><strong>Data parallelism (DP):</strong> every GPU holds a full model copy and trains on different data. Gradients are averaged with an all-reduce each step. Simple and scales throughput, but each GPU must hold the whole model.</li>
        <li><strong>Tensor parallelism (TP):</strong> split each layer's matrices across GPUs (as in the inference lesson). Frequent communication, so confined to an NVLink domain.</li>
        <li><strong>Pipeline parallelism (PP):</strong> assign consecutive layers to different GPUs and pass activations along, with microbatches to limit idle bubbles. Little communication, so it can span nodes.</li>
        <li><strong>Expert parallelism (EP):</strong> for mixture-of-experts models, place experts on different GPUs and route tokens with all-to-all.</li>
      </ul>
      <p>
        Real runs combine them as “3D parallelism” (DP × PP × TP, plus EP for MoE), mapping the chattiest dimension (TP) onto the fastest links and the least chatty (DP, PP) across nodes.
      </p>

      <h2>Why training memory is the problem</h2>
      <p>
        With mixed-precision Adam, each parameter costs about 2 bytes (weights) + 2 (gradients) + 12 (FP32 master copy and two moments) ≈ <strong>16 bytes</strong>, before
        counting activations. A 70B model needs over 1 TB of state, 14× its FP16 weights. <strong>ZeRO / FSDP</strong> removes DP's redundancy by sharding that state across the
        data-parallel group: stage 1 shards optimizer state, stage 2 adds gradients, stage 3 adds the weights themselves (gathered on demand).
      </p>
      <Tex block>{"\\text{bytes/GPU} \\approx \\frac{(2 + 2 + 12)\\,P}{TP \\cdot PP}\\ \\text{(with ZeRO, the sharded terms also divide by } DP\\text{)}"}</Tex>

      <Figure caption="Choose a layout and see the memory per GPU (activations, buffers and fragmentation excluded, so real needs are higher).">
        <Planner />
      </Figure>

      <DataTable
        head={["Dimension", "Communication", "Typical placement"]}
        rows={[
          ["TP", "All-reduce per layer, latency-critical", "Inside a node (NVLink)"],
          ["PP", "Activations between stages, point-to-point", "Across nodes"],
          ["DP / ZeRO", "Gradient all-reduce or reduce-scatter / all-gather per step", "Across the cluster, overlapped with compute"],
          ["EP", "All-to-all per MoE layer", "Within or across nodes"],
        ]}
      />
      <Callout>
        The recipe is a matching problem: fit the model in memory with the least communication, then spend remaining GPUs on data parallelism for throughput.
      </Callout>
      <p>Next: the collective operations that implement all this communication.</p>
    </>
  );
}
