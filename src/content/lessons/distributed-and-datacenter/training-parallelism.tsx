"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Tex, Term, Analogy, Picture, Recap, Quiz, Stats, Choice, Box, Arrow,
  palette, fmt, type Tone,
} from "@/components/kit";
import { SplitGrid } from "@/components/figures/solids";
import { Picture3D } from "@/components/kit/picture3d";
import { OneStopsAll } from "@/components/figures/hardware";

/* =============================================================================
 * Training state per parameter, mixed-precision Adam (bytes).
 * ========================================================================== */
const PARTS: { key: string; label: string; bytes: number; tone: Tone }[] = [
  { key: "w", label: "BF16 weights", bytes: 2, tone: "clay" },
  { key: "g", label: "BF16 gradients", bytes: 2, tone: "ochre" },
  { key: "m", label: "FP32 master weights", bytes: 4, tone: "plum" },
  { key: "a1", label: "Adam momentum (FP32)", bytes: 4, tone: "blue" },
  { key: "a2", label: "Adam variance (FP32)", bytes: 4, tone: "teal" },
];

/* =============================================================================
 * Figure 1: training state laid out in 80 GB GPUs.
 * ========================================================================== */
const MODELS = { "8": 8.03e9, "70": 70.6e9, "405": 405e9 } as const;
type ModelKey = keyof typeof MODELS;

function StateInGpus() {
  const [m, setM] = useState<ModelKey>("70");
  const P = MODELS[m];
  const GB = 80e9;
  const total = 16 * P;
  const n = Math.ceil(total / GB);
  const cols = 15, cell = 34, gap = 4, x0 = 20, y0 = 30;
  // cumulative boundaries of each part, in bytes
  const bounds: { start: number; end: number; tone: Tone }[] = [];
  let acc = 0;
  for (const p of PARTS) { bounds.push({ start: acc, end: acc + p.bytes * P, tone: p.tone }); acc += p.bytes * P; }
  const rows = Math.ceil(n / cols);
  const h = y0 + rows * (cell + gap) + 6;
  return (
    <div>
      <Choice label="Model" value={m} onChange={setM} options={[{ value: "8", label: "Llama 3 8B" }, { value: "70", label: "Llama 3 70B" }, { value: "405", label: "Llama 3.1 405B" }]} />
      <Svg w={640} h={h} label={`Training state of a ${m}B model, laid out across 80 GB GPUs`}>
        <Label x={x0} y={18} anchor="start" size={12} tone="ink" bold>each square = one 80 GB GPU, filled with training state</Label>
        {Array.from({ length: n }).map((_, i) => {
          const x = x0 + (i % cols) * (cell + gap), y = y0 + Math.floor(i / cols) * (cell + gap);
          const lo = i * GB, hi = (i + 1) * GB;
          return (
            <g key={`${m}-${i}`}>
              <rect x={x} y={y} width={cell} height={cell} rx={4} fill={palette.sunken} stroke={palette.line} />
              {bounds.map((b, k) => {
                const s = Math.max(lo, b.start), e = Math.min(hi, b.end);
                if (e <= s) return null;
                const fy = y + ((s - lo) / GB) * cell, fh = ((e - s) / GB) * cell;
                return <rect key={k} x={x} y={+fy.toFixed(1)} width={cell} height={+fh.toFixed(1)} fill={palette[b.tone]} fillOpacity={0.55} />;
              })}
            </g>
          );
        })}
      </Svg>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 font-sans text-xs text-soft">
        {PARTS.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm" style={{ background: palette[p.tone], opacity: 0.7 }} />{p.label}: {p.bytes} B
          </span>
        ))}
      </div>
      <Stats items={[
        ["Parameters", `${(P / 1e9).toFixed(P < 1e10 ? 2 : 1)} billion`],
        ["Weights alone (BF16)", fmt(2 * P, "B")],
        ["Full training state", fmt(total, "B")],
        ["80 GB GPUs just to hold it", `${n}`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">Activations, communication buffers and fragmentation come on top of this.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 2: one data-parallel step on four GPUs (toy numbers).
 * ========================================================================== */
const DP_STEPS = [
  { title: "Same model, different data", text: <>Each of the four GPUs holds a full copy of the model (here one weight, <strong>w = 10</strong>) and receives a different slice of the batch.</> },
  { title: "Forward and backward, separately", text: <>Each GPU runs forward and backward on its own slice and gets its own gradient. Because the data differ, the gradients differ: 4, 2, 6 and 0.</> },
  { title: "All-reduce the gradients", text: <>The GPUs run an <strong>all-reduce</strong> that sums the gradients and divides by four. Every GPU ends with the same average, 3, exactly what one GPU would have computed on the whole batch.</> },
  { title: "Identical update", text: <>Every GPU applies the same update, w ← w − 0.5 × 3 = 8.5. The copies stay identical without ever sending weights, only gradients.</> },
];

function DataParallelStep() {
  const grads = [4, 2, 6, 0];
  return (
    <Stepper steps={DP_STEPS} render={(s) => (
      <Svg w={640} h={250} label="Four GPUs in a data-parallel training step">
        {grads.map((g, i) => {
          const x = 30 + i * 150;
          const w = s >= 3 ? "8.5" : "10";
          return (
            <g key={i}>
              <rect x={x} y={60} width={130} height={130} rx={10} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
              <Label x={x + 65} y={52} size={12} tone="ink" bold>GPU {i}</Label>
              {/* data slice */}
              <rect x={x + 12} y={16} width={106} height={20} rx={4} fill={palette.blue} fillOpacity={0.25} stroke={palette.blue} />
              <Label x={x + 65} y={30} size={11} tone="ink">data slice {i + 1}</Label>
              <motion.g initial={false} animate={{ scale: s === 3 ? [1, 1.08, 1] : 1 }} style={{ transformOrigin: `${x + 65}px 92px` }}>
                <rect x={x + 15} y={74} width={100} height={36} rx={6} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
                <Label x={x + 65} y={97} size={13} tone="ink" bold>w = {w}</Label>
              </motion.g>
              <motion.g initial={false} animate={{ opacity: s >= 1 ? 1 : 0.15 }}>
                <rect x={x + 15} y={124} width={100} height={36} rx={6} fill={s >= 2 ? palette.sage : palette.ochre} fillOpacity={0.22} stroke={s >= 2 ? palette.sage : palette.ochre} />
                <Label x={x + 65} y={147} size={13} tone="ink" bold>grad = {s >= 2 ? 3 : s === 0 ? "?" : g}</Label>
              </motion.g>
            </g>
          );
        })}
        <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0 }}>
          <path d="M95 195 Q95 225 320 225 Q545 225 545 195" fill="none" stroke={palette.sage} strokeWidth={2.5} />
          <path d="M245 195 L245 225 M395 195 L395 225" stroke={palette.sage} strokeWidth={2.5} />
          <Label x={320} y={244} size={12} tone="sage" bold>all-reduce: (4 + 2 + 6 + 0) / 4 = 3 on every GPU</Label>
        </motion.g>
      </Svg>
    )} />
  );
}

/* =============================================================================
 * Figure 3: ZeRO stages, four GPUs.
 * ========================================================================== */
function ZeroStages() {
  const [z, setZ] = useState(0);
  const [nd, setNd] = useState(64);
  const P = 70.6e9;
  const wB = z >= 3 ? 2 / nd : 2, gB = z >= 2 ? 2 / nd : 2, oB = z >= 1 ? 12 / nd : 12;
  const per = (wB + gB + oB) * P;
  const comm = z >= 3 ? "≈ 1.5× plain DP" : "same as plain DP";
  const H = 170; // px for 16 bytes
  const colH = (b: number) => (b / 16) * H;
  return (
    <div>
      <Choice label="ZeRO stage" value={z} onChange={setZ} options={[
        { value: 0, label: "Off (plain DP)" }, { value: 1, label: "1: optimizer" }, { value: 2, label: "2: + gradients" }, { value: 3, label: "3: + weights (FSDP)" }]} />
      <Svg w={640} h={250} label="Memory per GPU for each piece of training state, with and without ZeRO sharding, drawn for four GPUs">
        {[0, 1, 2, 3].map((g) => {
          const x = 40 + g * 150;
          const segs: { b: number; tone: Tone; label: string; sharded: boolean }[] = [
            { b: 12, tone: "plum", label: "optimizer 12 B", sharded: z >= 1 },
            { b: 2, tone: "ochre", label: "grads 2 B", sharded: z >= 2 },
            { b: 2, tone: "clay", label: "weights 2 B", sharded: z >= 3 },
          ];
          let y = 214;
          return (
            <g key={g}>
              <rect x={x} y={214 - H} width={110} height={H} rx={4} fill="none" stroke={palette.line} strokeDasharray="3 3" />
              {segs.map((sg, k) => {
                const full = colH(sg.b);
                const h = sg.sharded ? full / 4 : full;
                y -= h;
                return (
                  <motion.g key={k} initial={false} animate={{ opacity: 1 }}>
                    <motion.rect x={x} width={110} rx={3} initial={false} animate={{ y, height: Math.max(1, h - 1) }}
                      fill={palette[sg.tone]} fillOpacity={0.5} stroke={palette[sg.tone]} />
                    {h >= 14 && <motion.text x={x + 55} textAnchor="middle" fontSize={11} fill={palette.ink} initial={false} animate={{ y: y + h / 2 + 4 }}>
                      {sg.sharded ? `¼ of ${sg.label.split(" ")[0]}` : sg.label}
                    </motion.text>}
                  </motion.g>
                );
              })}
              <Label x={x + 55} y={234} size={12} tone="ink" bold>GPU {g}</Label>
            </g>
          );
        })}
        <Label x={20} y={30} anchor="start" size={11}>dashed box = 16 bytes per parameter (no sharding)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Data-parallel GPUs (for the numbers)" value={nd} min={4} max={512} step={4} onChange={setNd} />
      </div>
      <Stats items={[
        ["Bytes per parameter per GPU", `${(wB + gB + oB).toFixed(2)} B`],
        ["Llama 3 70B state per GPU", fmt(per, "B")],
        ["Fits in 80 GB (state only)?", per < 80e9 ? "yes" : "no"],
        ["Communication per step", comm],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">The picture always shows 4 GPUs so the slices stay visible; the numbers use the slider&apos;s count.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 4: one layer under tensor parallelism, with and without sequence parallelism.
 * ========================================================================== */
function TpLayer() {
  const [mode, setMode] = useState<"tp" | "sp">("tp");
  const sp = mode === "sp";
  type Blk = { w: number; label: string; tone: Tone; comm?: boolean };
  const fwd: Blk[] = sp
    ? [{ w: 40, label: "norm", tone: "sage" }, { w: 46, label: "AG", tone: "ochre", comm: true }, { w: 90, label: "attention", tone: "clay" }, { w: 46, label: "RS", tone: "ochre", comm: true },
       { w: 40, label: "norm", tone: "sage" }, { w: 46, label: "AG", tone: "ochre", comm: true }, { w: 110, label: "MLP", tone: "clay" }, { w: 46, label: "RS", tone: "ochre", comm: true }]
    : [{ w: 40, label: "norm", tone: "sage" }, { w: 90, label: "attention", tone: "clay" }, { w: 70, label: "all-reduce", tone: "ochre", comm: true },
       { w: 40, label: "norm", tone: "sage" }, { w: 110, label: "MLP", tone: "clay" }, { w: 70, label: "all-reduce", tone: "ochre", comm: true }];
  let x = 60;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "tp", label: "Tensor parallel" }, { value: "sp", label: "+ sequence parallel" }]} />
      <Svg w={640} h={170} label="Forward pass of one transformer layer on a tensor-parallel group: compute blocks and the collectives between them">
        <Label x={10} y={64} anchor="start" size={12} tone="ink" bold>forward</Label>
        {fwd.map((b, i) => {
          const el = (
            <g key={i}>
              <rect x={x} y={44} width={b.w - 4} height={34} rx={5} fill={palette[b.tone]} fillOpacity={b.comm ? 0.45 : 0.2} stroke={palette[b.tone]} />
              <Label x={x + (b.w - 4) / 2} y={65} size={11} tone="ink">{b.label}</Label>
            </g>
          );
          x += b.w;
          return el;
        })}
        <Label x={60} y={104} anchor="start" size={11}>
          {sp ? "AG = all-gather, RS = reduce-scatter: same bytes as an all-reduce, but norms and dropout now work on 1/8 of the tokens each"
            : "2 all-reduces in the forward pass, 2 more in the backward pass, for every layer and every micro-batch"}
        </Label>
        <Label x={60} y={124} anchor="start" size={11}>
          {sp ? "so their activations are sharded across the group too" : "the norms (and dropout) are repeated on every GPU, on all tokens"}
        </Label>
        <rect x={60} y={140} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
        <Label x={78} y={150} anchor="start" size={11}>matmuls split across the group</Label>
        <rect x={270} y={140} width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.45} stroke={palette.ochre} />
        <Label x={288} y={150} anchor="start" size={11}>collective over NVLink</Label>
        <rect x={450} y={140} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} />
        <Label x={468} y={150} anchor="start" size={11}>element-wise ops</Label>
      </Svg>
    </div>
  );
}

/* =============================================================================
 * Figure 5: pipeline schedules (GPipe vs 1F1B), simulated.
 * Forward = 1 unit, backward = 2 units.
 * ========================================================================== */
type Op = { kind: "F" | "B"; mb: number; start: number; end: number };
function simulate(p: number, m: number, sched: "gpipe" | "1f1b") {
  const orders: { kind: "F" | "B"; mb: number }[][] = [];
  for (let s = 0; s < p; s++) {
    const o: { kind: "F" | "B"; mb: number }[] = [];
    if (sched === "gpipe") {
      for (let j = 0; j < m; j++) o.push({ kind: "F", mb: j });
      for (let j = 0; j < m; j++) o.push({ kind: "B", mb: j });
    } else {
      const warm = Math.min(p - 1 - s, m);
      let f = 0, b = 0;
      for (; f < warm; f++) o.push({ kind: "F", mb: f });
      while (b < m) {
        if (f < m) { o.push({ kind: "F", mb: f }); f++; }
        o.push({ kind: "B", mb: b }); b++;
      }
    }
    orders.push(o);
  }
  const fDone: number[][] = Array.from({ length: p }, () => Array(m).fill(-1));
  const bDone: number[][] = Array.from({ length: p }, () => Array(m).fill(-1));
  const ops: Op[][] = Array.from({ length: p }, () => []);
  const idx = Array(p).fill(0), free = Array(p).fill(0);
  let progress = true;
  while (progress) {
    progress = false;
    for (let s = 0; s < p; s++) {
      while (idx[s] < orders[s].length) {
        const { kind, mb } = orders[s][idx[s]];
        let dep: number;
        if (kind === "F") dep = s === 0 ? 0 : fDone[s - 1][mb];
        else dep = s === p - 1 ? fDone[s][mb] : bDone[s + 1][mb];
        if (dep < 0) break;
        const start = Math.max(free[s], dep), end = start + (kind === "F" ? 1 : 2);
        ops[s].push({ kind, mb, start, end });
        if (kind === "F") fDone[s][mb] = end; else bDone[s][mb] = end;
        free[s] = end; idx[s]++; progress = true;
      }
    }
  }
  const total = Math.max(...free);
  // peak micro-batches whose activations are held on stage 0
  let peak = 0, live = 0;
  for (const o of ops[0]) { live += o.kind === "F" ? 1 : -1; peak = Math.max(peak, live); }
  return { ops, total, peak };
}

function PipelineSchedule() {
  const [p, setP] = useState(4);
  const [m, setM] = useState(4);
  const [sched, setSched] = useState<"gpipe" | "1f1b">("gpipe");
  const { ops, total, peak } = useMemo(() => simulate(p, m, sched), [p, m, sched]);
  const L = 70, W = 640, R = 620, rowH = 26;
  const u = (R - L) / total;
  const busy = 3 * m * p, bubble = 1 - busy / (total * p);
  return (
    <div>
      <Choice label="Schedule" value={sched} onChange={setSched} options={[{ value: "gpipe", label: "GPipe: all forwards, then all backwards" }, { value: "1f1b", label: "1F1B: one forward, one backward" }]} />
      <Svg w={W} h={p * rowH + 50} label="Timeline of pipeline stages: forward and backward blocks for each micro-batch, with idle gaps">
        {Array.from({ length: p }).map((_, s) => (
          <g key={s}>
            <rect x={L} y={10 + s * rowH} width={R - L} height={rowH - 4} rx={3} fill={palette.sunken} />
            <Label x={L - 8} y={10 + s * rowH + 16} anchor="end" size={11} tone="ink">stage {s}</Label>
            {ops[s].map((o, i) => {
              const x = L + o.start * u, w = (o.end - o.start) * u;
              return (
                <g key={i}>
                  <rect x={+x.toFixed(1)} y={10 + s * rowH} width={+Math.max(1, w - 1).toFixed(1)} height={rowH - 4} rx={2}
                    fill={o.kind === "F" ? palette.blue : palette.clay} fillOpacity={o.kind === "F" ? 0.45 : 0.5} />
                  {w >= 14 && <text x={+(x + w / 2).toFixed(1)} y={10 + s * rowH + 15} textAnchor="middle" fontSize={11} fill={palette.ink}>{o.mb + 1}</text>}
                </g>
              );
            })}
          </g>
        ))}
        <Label x={L} y={p * rowH + 30} anchor="start" size={11}>time →   blue = forward of micro-batch n (1 unit), red = backward (2 units), grey = idle (the bubble)</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Pipeline stages (p)" value={p} min={2} max={8} onChange={setP} />
        <Slider label="Micro-batches per step (m)" value={m} min={1} max={16} onChange={setM} />
      </div>
      <Stats items={[
        ["Idle share (bubble)", `${(bubble * 100).toFixed(0)}%`],
        ["Formula (p−1)/(m+p−1)", `${(((p - 1) / (m + p - 1)) * 100).toFixed(0)}%`],
        ["Activations held on stage 0", `${peak} micro-batch${peak > 1 ? "es" : ""}`],
      ]} />
    </div>
  );
}

/* =============================================================================
 * Figure 6: layout planner.
 * ========================================================================== */
function Planner() {
  const [params, setParams] = useState(70);
  const [tpE, setTpE] = useState(3);
  const [ppE, setPpE] = useState(1);
  const [dpE, setDpE] = useState(4);
  const [zero, setZero] = useState(1);
  const tp = 2 ** tpE, pp = 2 ** ppE, dp = 2 ** dpE;
  const P = params * 1e9;
  const wt = zero >= 3 ? 2 / dp : 2, gr = zero >= 2 ? 2 / dp : 2, op = zero >= 1 ? 12 / dp : 12;
  const perGpu = ((wt + gr + op) * P) / (tp * pp);
  const gpus = dp * pp * tp;
  const fits = perGpu < 80e9 * 0.6;
  const tpOk = tp <= 8;
  // picture: up to 8 replicas drawn, each pp × tp grid
  const shown = Math.min(dp, 8);
  const cell = Math.min(16, Math.floor(64 / pp), Math.floor(88 / tp));
  return (
    <div>
      <Svg w={640} h={150} label="GPUs arranged as data-parallel replicas, each a grid of pipeline stages by tensor-parallel shards">
        {Array.from({ length: shown }).map((_, d) => {
          const x0 = 16 + d * 78;
          return (
            <g key={d}>
              <rect x={x0} y={22} width={72} height={100} rx={6} fill="none" stroke={palette.line} />
              <Label x={x0 + 36} y={16} size={11} tone="ink">replica {d + 1}</Label>
              {Array.from({ length: pp }).flatMap((_, s) => Array.from({ length: tp }).map((_, t) => (
                <rect key={`${s}-${t}`} x={x0 + 36 - (pp * cell) / 2 + s * cell} y={72 - (tp * cell) / 2 + t * cell} width={cell - 2} height={cell - 2} rx={2}
                  fill={palette[(["clay", "blue", "sage", "plum", "ochre", "teal", "clay", "blue"] as Tone[])[s % 8]]} fillOpacity={0.55} />
              )))}
            </g>
          );
        })}
        <Label x={320} y={142} size={11}>{dp > 8 ? `showing 8 of ${dp} replicas · ` : ""}columns = pipeline stages · rows = tensor-parallel shards</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Model size" value={params} min={7} max={405} onChange={setParams} format={(v) => `${v}B`} />
        <Slider label="Tensor parallel (TP)" value={tpE} min={0} max={4} onChange={setTpE} format={() => String(tp)} />
        <Slider label="Pipeline parallel (PP)" value={ppE} min={0} max={4} onChange={setPpE} format={() => String(pp)} />
        <Slider label="Data parallel (DP)" value={dpE} min={0} max={7} onChange={setDpE} format={() => String(dp)} />
        <Slider label="ZeRO stage" value={zero} min={0} max={3} onChange={setZero} format={(v) => (v === 0 ? "off" : `stage ${v}`)} />
      </div>
      <Stats items={[
        ["GPUs", gpus.toLocaleString("en-US")],
        ["Training state per GPU", fmt(perGpu, "B")],
        ["Leaves room for activations?", fits ? "yes" : "no"],
        ["TP inside one 8-GPU server?", tpOk ? "yes" : "no: TP crosses the network"],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">“Room” means the state uses under 60% of an 80 GB GPU. Activations, buffers and fragmentation are not counted.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 7: how Llama 3 405B's 4D layout maps onto the hardware (static).
 * ========================================================================== */
function HardwareMap() {
  return (
    <Svg w={660} h={330} label="Llama 3 405B training layout: TP inside a server, pipeline stages across servers, data-parallel replicas across the cluster">
      {/* one server */}
      <rect x={20} y={30} width={150} height={120} rx={10} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
      <Label x={95} y={22} size={12} tone="ink" bold>one server = TP group</Label>
      {Array.from({ length: 8 }).map((_, i) => (
        <rect key={i} x={34 + (i % 4) * 32} y={44 + Math.floor(i / 4) * 34} width={26} height={26} rx={4} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />
      ))}
      <Label x={95} y={126} size={11} tone="clay" bold>8 GPUs on NVLink</Label>
      <Label x={95} y={141} size={11}>≈ 450 GB/s each way</Label>
      {/* pipeline of 16 servers */}
      <Arrow x1={176} y1={90} x2={210} y2={90} />
      <rect x={214} y={30} width={426} height={120} rx={10} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
      <Label x={427} y={22} size={12} tone="ink" bold>16 servers in a row = one pipeline (PP 16)</Label>
      {Array.from({ length: 16 }).map((_, i) => (
        <g key={i}>
          <rect x={226 + i * 25.5} y={60} width={20} height={36} rx={3} fill={palette.blue} fillOpacity={0.28} stroke={palette.blue} />
          {i < 15 && <line x1={246 + i * 25.5} x2={251.5 + i * 25.5} y1={78} y2={78} stroke={palette.ochre} strokeWidth={2} />}
        </g>
      ))}
      <Label x={427} y={118} size={11} tone="blue" bold>layers 1–8 on server 1, 9–16 on server 2, …</Label>
      <Label x={427} y={136} size={11}>activations hop between servers over InfiniBand (≈ 50 GB/s per GPU)</Label>
      {/* replicas */}
      <Arrow x1={427} y1={156} x2={427} y2={186} />
      {Array.from({ length: 4 }).map((_, k) => (
        <rect key={k} x={110 + k * 8} y={196 + k * 8} width={420} height={60} rx={10} fill={palette.card} stroke={palette.sage} strokeWidth={1.3} />
      ))}
      <Label x={344} y={238} size={12} tone="ink" bold>× 128 copies of that pipeline (DP 128, sharded FSDP-style)</Label>
      <Label x={344} y={256} size={11}>gradients reduced across copies once per step, overlapped with backward</Label>
      <Label x={330} y={300} size={13} tone="ink" bold>8 × 16 × 128 = 16,384 H100 GPUs</Label>
      <Label x={330} y={318} size={11}>chattiest split on the fastest wires, least chatty on the slowest</Label>
    </Svg>
  );
}

/* ============================================================================= */
export default function Chapter() {
  return (
    <>
      <p>
        The last two chapters built one big accelerator. How many of them does it take to train a big model? Meta trained Llama 3.1 405B
        on 15.6 trillion tokens. Remember from <em>Parameter and FLOP budget</em> that running a model costs about 2 FLOPs per parameter per token.
        Training costs about 6 FLOPs per parameter per token
        (2 for the forward pass and about 4 for the backward pass), so the whole run needed
      </p>
      <Tex block>{"6 \\times 405\\times10^{9} \\times 15.6\\times10^{12} \\approx 3.8\\times10^{25}\\ \\text{FLOPs}."}</Tex>
      <p>
        One H100 sustaining 400 TFLOP/s would need 3.8 × 10<sup>25</sup> / 4 × 10<sup>14</sup> ≈ 9.5 × 10<sup>10</sup> seconds: about <strong>3,000 years</strong>. And it could
        not even start, because, as you are about to see, the training state of a 405B model is 6.5 TB, more than 80 H100s&apos; worth of memory. Meta used up to 16,384 H100s at once.
      </p>
      <p>
        This chapter is about how one training job is split across thousands of GPUs. You met three of the splits in Part E for inference
        (<em>Tensor parallelism</em>, <em>Pipeline and expert parallelism</em>). Training reuses them, but it has two new problems: far more memory per parameter, and a backward
        pass that doubles the traffic. By the end you will be able to work out how much memory a training run needs, choose a layout for a given model and cluster,
        and read a real one like Llama 3&apos;s.
      </p>

      <h2>Why training needs so much memory</h2>
      <p>
        Remember the loop from <em>Training vs inference</em>. A training step has three phases. The <strong>forward pass</strong> runs a batch of text through the model and measures how wrong its predictions are (the loss). The
        <strong> backward pass</strong> works out, for every weight, which direction to nudge it to reduce the loss: its <strong>gradient</strong>. The <strong>optimizer step</strong>{" "}
        then nudges every weight. Inference only ever does the first phase. Training does all three, and each needs memory.
      </p>
      <p>
        The standard recipe is <Term tip="Training with BF16 for the matmuls but FP32 for the copy of the weights that is updated, so tiny updates are not rounded away.">mixed precision</Term> with
        the <Term tip="A popular optimizer that keeps two running averages per weight: the mean of recent gradients (momentum) and the mean of their squares (variance), and scales each step by them.">Adam</Term> optimizer.
        Count the bytes for one parameter:
      </p>
      <DataTable
        head={["What", "Format", "Bytes", "Why it is needed"]}
        rows={[
          ["Weight used in forward and backward", "BF16", "2", "the matmuls run in BF16 on the tensor cores"],
          ["Gradient", "BF16", "2", "produced by the backward pass"],
          ["Master weight", "FP32", "4", "updates are tiny; in BF16 they would round away to nothing"],
          ["Adam momentum", "FP32", "4", "running average of gradients"],
          ["Adam variance", "FP32", "4", "running average of squared gradients"],
          [<strong key="t">Total</strong>, "", <strong key="n">16</strong>, "8× the 2 bytes inference needs"],
        ]}
      />
      <p>
        Worked example: Llama 3 8B has 8.03 billion parameters, so 16 × 8.03 × 10<sup>9</sup> ≈ 128 GB. An 8B model you can serve from a laptop GPU in 4-bit needs more than one H100
        just to train. For 70B it is 1.13 TB; for 405B, 6.5 TB.
      </p>
      <Figure title="Training stores far more than the weights" caption="Pick a model. Each square is one 80 GB GPU, filled in order with the five kinds of training state. Notice that the BF16 weights, the only part inference needs, are a thin red slice; the FP32 optimizer state is three quarters of the total.">
        <StateInGpus />
      </Figure>
      <h3>Activations: the memory that grows with the batch</h3>
      <p>
        The backward pass needs the intermediate results of the forward pass (the <strong>activations</strong>) to compute gradients, so they must be kept until the backward pass
        reaches them. A widely used estimate (Korthikanti et al., 2022) is roughly 34 × <Tex>{"h"}</Tex> bytes per token per layer in BF16 when attention uses FlashAttention, where
        <Tex>{"\\;h"}</Tex> is the hidden size. For Llama 3 8B (<Tex>{"h = 4096"}</Tex>, 32 layers) and one 8,192-token sequence:
      </p>
      <Tex block>{"34 \\times 4096 \\times 32 \\times 8192 \\approx 36\\ \\text{GB}"}</Tex>
      <p>
        That is per sequence, on top of the 128 GB of state. The standard fix is <strong>activation checkpointing</strong> (also called recomputation): keep only each layer&apos;s input
        (2 × <Tex>{"h"}</Tex> bytes per token, about 2 GB here) and redo that layer&apos;s forward pass during backward. It trades about a third more compute for most of the memory.
      </p>

      <h2>Data parallelism: many copies, one model</h2>
      <p>
        The simplest split is <strong>data parallelism (DP)</strong>. Give every GPU a full copy of the model and a different slice of each batch. Each GPU computes gradients on its
        slice; then the GPUs average their gradients with an <strong>all-reduce</strong> (from <em>Collectives and NCCL</em>: everybody adds up, everybody gets the total) so they all apply the same update and stay identical.
      </p>
      <Figure title="Everyone shares their corrections" caption="Step through one training step on four GPUs. Notice that the gradients differ after step 2 but are identical after the all-reduce, so the weights never drift apart, even though no GPU ever sends its weights.">
        <DataParallelStep />
      </Figure>
      <p>
        Why is averaging correct? The loss of a batch is the average of the losses of its examples, and the gradient of an average is the average of the gradients. Four GPUs
        each handling a quarter of the batch, then averaging, compute exactly what one GPU would on the whole batch.
      </p>
      <h3>Worked example: the cost of the all-reduce</h3>
      <p>
        Train Llama 3 8B with plain DP. Its BF16 gradients are 16 GB. Recall that a ring all-reduce sends and receives about 2(N − 1)/N times the data per GPU, about 32 GB for large N.
        Over a 400 Gb/s network card (about 50 GB/s each way) that takes about 0.64 s. If the global batch is 4 million tokens shared by 512 GPUs, each step&apos;s compute is
      </p>
      <Tex block>{"\\frac{6 \\times 8\\times10^{9} \\times 4\\times10^{6}}{512 \\times 400\\times10^{12}} \\approx 0.94\\ \\text{s}."}</Tex>
      <p>
        Communication would add two thirds to every step if done after compute. Real frameworks hide most of it: gradients are grouped into <em>buckets</em>, and each bucket&apos;s all-reduce
        starts as soon as the backward pass has produced it, while the backward pass continues with earlier layers. DP is the cheapest dimension to communicate in, because it talks once per step.
      </p>
      <p>
        Its weakness is memory: every GPU holds all 16 bytes per parameter. DP alone cannot train even an 8B model on 80 GB GPUs.
      </p>

      <h2>ZeRO and FSDP: stop storing the same thing twice</h2>
      <p>
        Look at DP with 64 GPUs: 64 identical copies of the optimizer state, gradients and weights. That redundancy is pure waste. <strong>ZeRO</strong> (Zero Redundancy Optimizer, from
        Microsoft&apos;s DeepSpeed) removes it in three stages, and PyTorch&apos;s <strong>FSDP</strong> (Fully Sharded Data Parallel) implements the third:
      </p>
      <ul>
        <li><strong>Stage 1</strong> shards the optimizer state: each of <Tex>{"N"}</Tex> GPUs keeps the master weights and Adam moments for only 1/<Tex>{"N"}</Tex> of the parameters and updates only those.</li>
        <li><strong>Stage 2</strong> also shards gradients: the all-reduce becomes a <em>reduce-scatter</em>, so each GPU receives only the summed gradients for the slice it updates.</li>
        <li><strong>Stage 3 / FSDP</strong> also shards the weights: before each layer runs, the GPUs <em>all-gather</em> that layer&apos;s weights, use them, and throw them away again.</li>
      </ul>
      <Figure title="Stop keeping four copies" caption="Switch between ZeRO stages. Watch the purple optimizer block shrink to a quarter first, then the gradients, then the weights. Drag the GPU count and notice that stage 3 brings Llama 3 70B's 1.13 TB of state down to under 20 GB per GPU on 64 GPUs.">
        <ZeroStages />
      </Figure>
      <p>
        Worked example with Llama 3 70B on 64 GPUs: plain DP needs 1.13 TB per GPU. Stage 1 cuts it to 4 bytes full plus 12/64 bytes sharded per parameter, about 293 GB; stage 2 to about 155 GB;
        stage 3 to 1.13 TB / 64 ≈ 17.6 GB. The price of stage 3 is communication: the weights are gathered twice (forward and backward) and gradients reduce-scattered once, about
        1.5× the traffic of plain DP. Stages 1 and 2 cost no extra traffic at all, which is why they are almost always on.
      </p>
      <Callout kind="note" title="Sharding is not splitting the math">
        ZeRO and FSDP shard where state is <em>stored</em>, not how a layer is <em>computed</em>: every GPU still runs the whole layer on its own data, after gathering the weights. That is what
        separates them from tensor and pipeline parallelism, which split the computation itself.
      </Callout>

      <h2>Tensor parallelism: split every layer</h2>
      <p>
        FSDP fixes the memory of the state, but each GPU still computes whole layers on whole sequences, and holds those activations. <strong>Tensor parallelism (TP)</strong> splits the
        matrices of each layer across a group of GPUs, exactly as in <em>Tensor parallelism</em>: the first matmul of a block by columns, the second by rows, then one all-reduce adds
        the partial results. In training there are four such all-reduces per layer: two in the forward pass (after attention and after the MLP) and two matching ones in the backward pass.
      </p>
      <h3>Worked example: why TP stays inside a server</h3>
      <p>
        Llama 3 8B, TP 8, one 8,192-token sequence. Each all-reduce carries the layer&apos;s output, 8,192 × 4,096 × 2 bytes = 64 MB. Four per layer × 32 layers = 128 all-reduces, and a ring
        all-reduce on 8 GPUs pushes 2 × 7/8 = 1.75 times the data through each GPU&apos;s link: 128 × 64 MB × 1.75 ≈ 14 GB per sequence.
      </p>
      <ul>
        <li>On NVLink (about 450 GB/s each way): 14 / 450 ≈ 31 ms.</li>
        <li>Over the network (about 50 GB/s each way): 14 / 50 ≈ 280 ms.</li>
        <li>The compute for that sequence on 8 GPUs: 6 × 8 × 10<sup>9</sup> × 8,192 / (8 × 400 × 10<sup>12</sup>) ≈ 120 ms.</li>
      </ul>
      <p>
        On NVLink the communication is a quarter of the compute and can partly overlap with it. Over the network it would be more than twice the compute. TP talks every layer, so it
        lives inside one NVLink domain, almost always 8 GPUs.
      </p>
      <p>
        A refinement called <strong>sequence parallelism</strong> replaces each all-reduce with a reduce-scatter and an all-gather (which together move the same bytes) and, in between, lets
        the element-wise operations like normalization run on 1/8 of the tokens each. Their activations, which plain TP stores in full on every GPU, are then sharded too.
      </p>
      <Figure title="Split the repeated work too" caption="Switch between plain tensor parallelism and adding sequence parallelism. Notice that the number of bytes moved is the same, but the green element-wise blocks no longer repeat the same work on every GPU.">
        <TpLayer />
      </Figure>

      <h2>Pipeline parallelism: split the layers into stages</h2>
      <p>
        <strong>Pipeline parallelism (PP)</strong> gives each group of GPUs a run of consecutive layers, a <em>stage</em>, and passes activations from stage to stage. It talks only at stage
        boundaries, and only point to point, so it can cross the slower network between servers. As in inference, its problem is idle time. Stage 2 cannot start until stage 1 hands it something,
        and in training the backward pass then runs through the stages in reverse.
      </p>
      <p>
        The fix is to cut each batch into <Tex>{"m"}</Tex> <strong>micro-batches</strong> and stream them through. The idle time at the start (filling) and end
        (draining) of each step is called the <strong>bubble</strong>. With <Tex>{"p"}</Tex> stages and <Tex>{"m"}</Tex> micro-batches, the share of time wasted is
      </p>
      <Tex block>{"\\text{bubble} = \\frac{p - 1}{m + p - 1}"}</Tex>
      <p>
        Worked example: 4 stages and 4 micro-batches waste 3/7 ≈ 43% of the time. Raise the micro-batches to 16 and the waste falls to 3/19 ≈ 16%. So you want many micro-batches. But the
        simplest schedule, <strong>GPipe</strong>, runs all forwards before any backward, so the first stage must hold the activations of all <Tex>{"m"}</Tex> micro-batches at once.
        The <strong>1F1B</strong> schedule (one forward, one backward) starts each micro-batch&apos;s backward as early as possible. The bubble is the same, but no stage ever holds more
        than <Tex>{"p"}</Tex> micro-batches of activations.
      </p>
      <Figure title="More pieces shrink the bubble" caption="Drag the stages and micro-batches, then switch schedules. Watch the grey bubble at the start and end shrink as micro-batches grow. Notice that 1F1B leaves the bubble unchanged but caps the activations held on stage 0 at the number of stages.">
        <PipelineSchedule />
      </Figure>
      <p>
        Production systems go further. In an <em>interleaved</em> schedule each GPU holds several small, non-adjacent stages (say layers 1–2 and 17–18), which divides the bubble by the
        number of chunks per GPU at the cost of more messages. Llama 3 used an interleaved schedule, tuned so that the number of micro-batches need not be a multiple of the stage count.
      </p>
      <Analogy title="Think of it like a laundromat">
        <p>
          A wash–dry–fold line with one load leaves the dryer idle while the washer runs, and the folder idle until the very end: that is the bubble. With many loads, all three
          machines stay busy except at the start and end of the day. GPipe piles every washed load in a basket before drying anything (lots of baskets); 1F1B dries and folds each
          load as soon as possible, so only a few baskets are ever full. Same total time, far less floor space.
        </p>
      </Analogy>

      <h2>Two more splits: context and experts</h2>
      <p>
        <strong>Context parallelism (CP)</strong> splits one very long sequence across GPUs by position. Each GPU holds a chunk of the tokens and their activations; for attention, which needs
        every earlier token, the GPUs exchange keys and values (in a ring, or with an all-gather). Llama 3 switched it on (CP 16) only for the final stage of training, when sequences
        grew from 8,192 to 131,072 tokens and their activations would no longer fit.
      </p>
      <p>
        <strong>Expert parallelism (EP)</strong>, from <em>Pipeline and expert parallelism</em>, places the experts of a mixture-of-experts model on different GPUs and sends each token to its
        experts with an all-to-all. In training the all-to-all happens twice per MoE layer in the forward pass (dispatch and combine) and twice again in the backward pass. DeepSeek-V3
        (671B total parameters) was trained on 2,048 H800 GPUs with 16-way pipeline parallelism, 64-way expert parallelism spanning 8 servers, and ZeRO-1 data parallelism, and,
        unusually, no tensor parallelism at all.
      </p>
      <DataTable
        head={["Split", "What is divided", "Communication", "How often", "Where it goes"]}
        rows={[
          ["DP (+ ZeRO/FSDP)", "the batch; state sharded by ZeRO", "all-reduce, or reduce-scatter + all-gather", "once per step (FSDP: per layer)", "across the whole cluster"],
          ["TP (+ SP)", "each layer's matrices", "all-reduce, or reduce-scatter + all-gather", "4 per layer per micro-batch", "inside one NVLink domain"],
          ["PP", "the layers, into stages", "point-to-point activations", "at each stage boundary", "across servers"],
          ["CP", "a long sequence, by position", "keys and values exchanged", "every attention layer", "inside or near the NVLink domain"],
          ["EP", "the experts of MoE layers", "all-to-all", "4 per MoE layer per micro-batch", "inside or across servers"],
        ]}
      />

      <h2>Putting it together: which split goes where</h2>
      <p>
        Real runs combine the splits. People call this <em>4D parallelism</em>. Multiply them together and you get the number of GPUs: GPUs = TP × CP × PP × DP. The art is a matching problem between how chatty each split is
        and how fast each level of the hardware is:
      </p>

      <Picture3D scene="threeways" title="Three splits at the same time" caption="4 × 3 × 2 = 24 GPUs. Pick one and follow its three lines." />
      <ol>
        <li><strong>TP inside the server</strong>, because it talks every layer and needs NVLink.</li>
        <li><strong>PP across servers</strong>, because it sends only activations at stage boundaries, so enough stages to make the model fit.</li>
        <li><strong>CP or EP</strong> where the sequence length or the experts require it.</li>
        <li><strong>DP with ZeRO/FSDP for everything that is left</strong>, because it talks once per step and its traffic overlaps with compute. More DP means more throughput.</li>
      </ol>
      <Figure title="Combine three ways of splitting" caption="Choose a model and a layout. Watch the replicas and the grid inside each one, and the memory per GPU underneath. Try 405B: notice that it needs TP and PP together before any amount of data parallelism helps, and that TP above 8 spills out of a server.">
        <Planner />
      </Figure>
      <p>Meta published the exact layouts used for Llama 3 405B:</p>

      <Figure title="Multiply the three splits" caption="Drag to turn. The red and orange blocks together hold one copy of the model, and the blue ones hold the other copies."><SplitGrid /></Figure>
      <DataTable
        head={["GPUs", "TP", "CP", "PP", "DP", "Sequence", "TFLOP/s per GPU", "MFU"]}
        rows={[
          ["8,192", "8", "1", "16", "64", "8,192", "430", "43%"],
          ["16,384", "8", "1", "16", "128", "8,192", "400", "41%"],
          ["16,384", "8", "16", "16", "8", "131,072", "380", "38%"],
        ]}
      />
      <p>
        <Term tip="Model FLOPs utilization: the useful model FLOPs per second actually achieved, divided by the hardware's peak. Recomputation and communication don't count as useful.">MFU</Term> (model
        FLOPs utilization) is the fraction of the GPU&apos;s peak spent on the model&apos;s own math: 400 / 989 ≈ 40%. The other 60% goes to communication that could not be hidden, pipeline
        bubbles, memory-bound kernels and waiting. Doubling the GPUs from 8,192 to 16,384 lost about 7% per GPU, a typical price of scale.
      </p>
      <Figure title="The layout follows the wiring" caption="Read the layout from the inside out: 8 GPUs per server share a TP group on NVLink; 16 servers in a row form one pipeline; 128 such pipelines train on different data. Notice how each split lands on the level of hardware that suits its traffic.">
        <HardwareMap />
      </Figure>
      <p>
        A back-of-the-envelope check: at 400 TFLOP/s per GPU on 16,384 GPUs, 3.8 × 10<sup>25</sup> FLOPs take 3.8 × 10<sup>25</sup> / (16,384 × 4 × 10<sup>14</sup>) ≈ 5.8 × 10<sup>6</sup> s,
        about 67 days of pure compute. Parts of the run used fewer GPUs and parts had different efficiency, so treat this as an order-of-magnitude check, not a schedule.
      </p>
      <Picture>
        <p>
          Picture the cluster as a set of nested boxes. Inside each server, eight GPUs pass slices of every layer back and forth many times per millisecond. A row of servers forms
          an assembly line, handing activations down the line and gradients back up. Many identical assembly lines work on different pages of text and, once per step, agree on the
          average change to make. The fastest wires are inside the innermost box, and that is where the most talking happens.
        </p>
      </Picture>

      <h2>When one of 16,384 GPUs breaks</h2>
      <p>
        One more problem comes with scale: something is always broken. You saw in <em>HBM and 3D memory</em> that Meta counted 419 unexpected interruptions in 54 days of
        training Llama 3 405B. That is roughly one every three hours.
      </p>

      <Figure title="One broken GPU stops everyone" caption="Drag to watch the stop spread through a small cluster of 32 GPUs."><OneStopsAll /></Figure>
      <p>
        Because the parallel splits are tightly coupled, one failed GPU stalls the whole job: its TP partners wait for its all-reduce, its pipeline neighbours wait for its activations,
        and every DP replica waits at the next gradient sync. The job must stop, swap out the bad server and restart from the last <strong>checkpoint</strong>, a saved copy of all the
        training state (6.5 TB for 405B). How often to checkpoint, how to save 6.5 TB quickly, and how to find the broken part among thousands are topics of <em>Network fabrics and reliability</em>.
      </p>
      <Callout kind="warn" title="What this chapter simplified">
        Real frameworks (Megatron-LM, DeepSpeed, PyTorch FSDP and TorchTitan) add many refinements: FP8 matmuls, overlapping every collective with compute, uneven pipeline stages
        (the first and last stages also hold the embedding and output layers), and gradient accumulation across micro-batches. The memory numbers here also leave out activation
        buffers, communication buffers and fragmentation, which can add tens of percent.
      </Callout>

      <Quiz
        q="A team trains a 13B model with plain data parallelism on 64 GPUs of 80 GB and runs out of memory. Which single change fixes it with the least extra communication?"
        choices={[
          "Turn on ZeRO stage 1 (shard the optimizer state)",
          "Turn on ZeRO stage 3 (shard everything)",
          "Add tensor parallelism across two servers",
          "Use 128 data-parallel GPUs instead of 64, without ZeRO",
        ]}
        answer={0}
        explain="Plain DP needs 13B × 16 B = 208 GB per GPU. Stage 1 keeps 4 bytes per parameter in full (52 GB) and shards the 12 optimizer bytes over 64 GPUs (about 2.4 GB): about 54 GB, which fits with room for activations, at no extra traffic. Stage 3 would also fit but costs about 1.5× the traffic; TP across servers is slow; and more plain DP replicas do not reduce memory per GPU at all."
      />
      <Quiz
        q="A pipeline has 8 stages. How many micro-batches per step keep the bubble at or below 10%?"
        choices={["8", "32", "63", "80"]}
        answer={2}
        explain="Solve (p − 1)/(m + p − 1) ≤ 0.1 with p = 8: 7/(m + 7) ≤ 0.1 → m + 7 ≥ 70 → m ≥ 63. That is why real runs use interleaved schedules, which divide the bubble again, instead of relying on huge numbers of micro-batches."
      />
      <Quiz
        q="Why does Llama 3 use tensor parallelism of 8 and not 16, even though 16-way TP would halve the memory per GPU?"
        choices={[
          "Tensor parallelism only works with powers of 8",
          "An H100 server has 8 GPUs on NVLink; TP 16 would push four all-reduces per layer over the network, which is about 9× slower",
          "The model has only 8 attention heads",
          "TP 16 would use more memory, not less",
        ]}
        answer={1}
        explain="TP communicates every layer, so it needs the fastest link. Beyond 8 GPUs the traffic leaves the NVLink domain for InfiniBand at roughly 50 GB/s per GPU, and the worked example showed that communication would exceed compute. Memory is instead reduced with PP and FSDP, which tolerate slower links. (Rack-scale systems change this, as the next chapter shows.)"
      />

      <Recap items={[
        <>Training costs about 6 FLOPs per parameter per token and about 16 bytes of state per parameter (BF16 weights and gradients, FP32 master weights and two Adam moments), plus activations.</>,
        <>Data parallelism copies the model and averages gradients with one all-reduce per step; it is cheap to communicate but alone cannot fit big models.</>,
        <>ZeRO/FSDP shards the optimizer state, gradients and finally the weights across the data-parallel GPUs; stages 1–2 are free in traffic, stage 3 costs about 1.5×.</>,
        <>Tensor parallelism splits every layer and talks four times per layer, so it stays inside an NVLink domain; pipeline parallelism splits layers into stages, crosses servers, and wastes a bubble of (p − 1)/(m + p − 1).</>,
        <>Context parallelism splits long sequences and expert parallelism splits MoE experts; real runs multiply all of them (Llama 3 405B: TP 8 × PP 16 × DP 128 = 16,384 GPUs at about 40% MFU).</>,
        <>At this scale something fails every few hours, and one failure stalls the whole tightly coupled job.</>,
      ]} />
      <p>Next: <em>Rack-scale systems: NVL72 and pods</em>, which stretch the fast NVLink group from 8 GPUs to 72 and so change which splits can live where.</p>
    </>
  );
}
