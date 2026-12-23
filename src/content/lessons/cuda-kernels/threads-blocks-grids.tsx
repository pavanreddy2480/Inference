"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Code, Figure, Slider, Stepper, Svg, Box, Arrow, Label, Tex, palette, type Tone,
  Analogy, Picture, Recap, Quiz, Stats, Choice, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";
import { BlockSizes } from "@/components/figures/basics";

const BLOCK_TONES: Tone[] = ["blue", "sage", "plum", "ochre"];

/* ----------------------------------------------------------------------------
 * 1. Host and device: the life of one CUDA program.
 * ------------------------------------------------------------------------- */
function HostDevice() {
  const steps = [
    { title: "Allocate memory on the GPU", text: <><code>cudaMalloc</code> reserves space in the GPU&apos;s own memory (HBM) for the three arrays. The CPU already has its copies, <code>h_a</code>, <code>h_b</code> and <code>h_c</code>, in ordinary system RAM. The two memories are separate.</> },
    { title: "Copy the inputs across", text: <><code>cudaMemcpy</code> sends <code>a</code> and <code>b</code> over the PCIe link. That link is slow next to HBM: roughly 64 GB/s each way on PCIe 5.0 ×16, against 3.35 TB/s inside an H100. Real servers copy the model once and keep it on the GPU.</> },
    { title: "Launch the kernel", text: <>The CPU sends a tiny message: &ldquo;run <code>add</code> with 4,096 blocks of 256 threads&rdquo;. The launch is <em>asynchronous</em>: the CPU does not wait, it goes straight on to its next line of code.</> },
    { title: "The GPU runs a million threads", text: <>The GPU hands blocks to its streaming multiprocessors (SMs). Every thread runs the same function on its own element: 4,096 × 256 = 1,048,576 threads, one per number.</> },
    { title: "Copy the result back", text: <>A second <code>cudaMemcpy</code> brings <code>c</code> home. This call <em>does</em> wait: it cannot start until the kernel has finished writing <code>c</code>. Then <code>cudaFree</code> releases the GPU memory.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const on = (from: number) => s >= from;
      const arr = (x: number, y: number, name: string, tone: Tone, filled: boolean, visible = true) => (
        <motion.g initial={false} animate={{ opacity: visible ? 1 : 0.15 }}>
          <motion.rect x={x} y={y} width={44} height={26} rx={5} stroke={palette[tone]} strokeWidth={1.5}
            initial={false} animate={{ fill: filled ? palette[tone] : palette.card, fillOpacity: filled ? 0.4 : 1 }} />
          <Label x={x + 22} y={y + 17} size={11} tone="ink" bold>{name}</Label>
        </motion.g>
      );
      return (
        <Svg w={640} h={250} label="A CPU with system RAM and a GPU with HBM, joined by a PCIe link; data is copied over, a kernel runs, and the result is copied back">
          <rect x={14} y={24} width={200} height={190} rx={12} fill={palette.card} stroke={palette.blue} strokeWidth={1.5} />
          <Label x={114} y={46} size={13} tone="ink" bold>CPU (the host)</Label>
          <rect x={30} y={120} width={168} height={80} rx={8} fill={palette.sunken} stroke={palette.line} />
          <Label x={114} y={138} size={11}>system RAM</Label>
          {arr(36, 152, "h_a", "blue", true)}
          {arr(92, 152, "h_b", "blue", true)}
          {arr(148, 152, "h_c", "clay", on(4))}
          <motion.g initial={false} animate={{ opacity: s === 2 ? 1 : 0.25 }}>
            <rect x={30} y={60} width={168} height={44} rx={8} fill={palette.clay} fillOpacity={0.12} stroke={palette.clay} />
            <Label x={114} y={78} size={11} tone="ink" bold>add&lt;&lt;&lt;4096, 256&gt;&gt;&gt;(…)</Label>
            <Label x={114} y={95} size={11}>{s >= 2 ? "sent; CPU carries on" : "launch"}</Label>
          </motion.g>

          <rect x={406} y={24} width={220} height={190} rx={12} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
          <Label x={516} y={46} size={13} tone="ink" bold>GPU (the device)</Label>
          <rect x={420} y={120} width={192} height={80} rx={8} fill={palette.sunken} stroke={palette.line} />
          <Label x={516} y={138} size={11}>HBM</Label>
          {arr(432, 152, "d_a", "blue", on(1), on(0))}
          {arr(494, 152, "d_b", "blue", on(1), on(0))}
          {arr(556, 152, "d_c", "clay", on(3), on(0))}
          {Array.from({ length: 12 }).map((_, i) => (
            <motion.rect key={i} x={424 + (i % 6) * 31} y={58 + Math.floor(i / 6) * 26} width={26} height={20} rx={4} stroke={palette.clay}
              initial={false} animate={{ fill: s === 3 ? palette.clay : palette.sunken, fillOpacity: s === 3 ? 0.55 : 1 }} transition={{ delay: s === 3 ? i * 0.04 : 0 }} />
          ))}
          <Label x={516} y={112} size={11}>SMs</Label>

          <line x1={214} y1={150} x2={406} y2={150} stroke={palette.line} strokeWidth={6} strokeLinecap="round" />
          <Label x={310} y={140} size={11} tone="ink" bold>PCIe link</Label>
          <Label x={310} y={176} size={11}>≈ 64 GB/s each way</Label>
          {s === 1 && <motion.circle key="h2d" r={8} cy={150} fill={palette.blue} initial={{ cx: 220, opacity: 0 }} animate={{ cx: 400, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9 }} />}
          {s === 2 && <motion.circle key="launch" r={6} cy={82} fill={palette.clay} initial={{ cx: 200, opacity: 0 }} animate={{ cx: 420, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.7 }} />}
          {s === 2 && <path d="M 200 82 L 420 82" stroke={palette.clay} strokeDasharray="4 4" fill="none" />}
          {s === 4 && <motion.circle key="d2h" r={8} cy={150} fill={palette.clay} initial={{ cx: 400, opacity: 0 }} animate={{ cx: 220, opacity: [0, 1, 1, 0] }} transition={{ duration: 0.9 }} />}
          <Label x={320} y={240} size={11}>Step {s + 1} of 5</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 2. The global index in one dimension, with a ragged tail.
 * ------------------------------------------------------------------------- */
function IndexDemo() {
  const [bd, setBd] = useState(64);
  const [n, setN] = useState(100);
  const [sel, setSel] = useState(70);
  const grid = Math.ceil(n / bd);
  const total = grid * bd;
  const t = Math.min(sel, total - 1);
  const blockIdx = Math.floor(t / bd), threadIdx = t % bd;
  const cw = 18;
  return (
    <div>
      <Svg w={640} h={Math.ceil(total / 32) * 22 + 60} label="Threads drawn as small squares, coloured by thread block; one row is a warp of 32; threads past n are idle">
        <Label x={30} y={18} anchor="start" size={11}>global thread index i → (each row of 32 = one warp)</Label>
        {Array.from({ length: 8 * 32 }).map((_, i) => {
          if (i >= total) return null;
          const b = Math.floor(i / bd);
          const r = Math.floor(i / 32), c = i % 32;
          const idle = i >= n;
          const me = i === t;
          return (
            <motion.rect key={i} x={30 + c * cw} y={28 + r * 22} width={cw - 3} height={18} rx={3}
              initial={false}
              animate={{ fill: idle ? palette.sunken : palette[BLOCK_TONES[b % 4]], fillOpacity: me ? 1 : idle ? 1 : 0.4 }}
              stroke={me ? palette.clay : idle ? palette.line : palette[BLOCK_TONES[b % 4]]} strokeWidth={me ? 2.5 : 0.8}
              strokeDasharray={idle && !me ? "2 2" : undefined} />
          );
        })}
        {Array.from({ length: Math.ceil(total / 32) }).map((_, r) => (
          <Label key={r} x={26} y={41 + r * 22} anchor="end" size={11}>{r * 32}</Label>
        ))}
        <Label x={30} y={Math.ceil(total / 32) * 22 + 46} anchor="start" size={12} tone="ink">
          {grid} block{grid > 1 ? "s" : ""} × {bd} threads = {total} threads for n = {n} elements · {total - n} idle (dashed)
        </Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Elements n" value={n} min={20} max={256} onChange={setN} />
        <Slider label="blockDim.x" value={bd} min={32} max={128} step={32} onChange={setBd} />
        <Slider label="Pick a thread" value={t} min={0} max={total - 1} onChange={setSel} format={(v) => `#${v}`} />
      </div>
      <div className="mt-3 rounded-xl bg-sunken p-3 text-center font-mono text-sm text-ink">
        i = blockIdx.x × blockDim.x + threadIdx.x = {blockIdx} × {bd} + {threadIdx} = <span style={{ color: palette.clay }}>{t}</span>
        <div className="mt-1 text-xs text-muted">
          warp {Math.floor(threadIdx / 32)} of block {blockIdx} · {t < n ? `works on element ${t}` : `i ≥ n, so the guard "if (i < n)" skips it`}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Two-dimensional blocks over a matrix.
 * ------------------------------------------------------------------------- */
const SHAPES = [
  { value: "4x4", label: "4 × 4", bx: 4, by: 4 },
  { value: "8x2", label: "8 × 2", bx: 8, by: 2 },
  { value: "2x8", label: "2 × 8", bx: 2, by: 8 },
  { value: "16x1", label: "16 × 1", bx: 16, by: 1 },
];
function Grid2D() {
  const W = 12, H = 7; // matrix: 7 rows × 12 columns
  const [shape, setShape] = useState("4x4");
  const [sel, setSel] = useState<[number, number]>([5, 9]); // [row, col]
  const { bx, by } = SHAPES.find((s) => s.value === shape)!;
  const gx = Math.ceil(W / bx), gy = Math.ceil(H / by);
  const cols = gx * bx, rows = gy * by;
  const cell = Math.min(30, Math.floor(600 / cols));
  const ch = Math.min(26, Math.floor(200 / rows));
  const [r, c] = [Math.min(sel[0], rows - 1), Math.min(sel[1], cols - 1)];
  const ox = 20, oy = 30;
  return (
    <div>
      <Choice label="blockDim (x × y)" value={shape} onChange={setShape} options={SHAPES.map((s) => ({ value: s.value, label: s.label }))} />
      <Svg w={640} h={oy + rows * ch + 34} label="A matrix covered by a 2D grid of 2D thread blocks; click a cell to see its indices">
        <Label x={ox} y={18} anchor="start" size={11}>x (columns) →</Label>
        {Array.from({ length: rows }).flatMap((_, rr) => Array.from({ length: cols }).map((_, cc) => {
          const inside = rr < H && cc < W;
          const b = Math.floor(cc / bx) + Math.floor(rr / by);
          const me = rr === r && cc === c;
          return (
            <motion.rect key={`${rr}-${cc}`} x={ox + cc * cell} y={oy + rr * ch} width={cell - 2} height={ch - 2} rx={3}
              style={{ cursor: "pointer" }} onClick={() => setSel([rr, cc])}
              initial={false}
              animate={{ fill: inside ? palette[BLOCK_TONES[b % 4]] : palette.sunken, fillOpacity: me ? 1 : inside ? 0.35 : 1 }}
              stroke={me ? palette.clay : palette.line} strokeWidth={me ? 2.5 : 0.6} strokeDasharray={inside ? undefined : "2 2"} />
          );
        }))}
        {Array.from({ length: gx + 1 }).map((_, i) => (
          <line key={"vx" + i} x1={ox + i * bx * cell - 1} x2={ox + i * bx * cell - 1} y1={oy - 2} y2={oy + rows * ch} stroke={palette.ink} strokeWidth={1.5} />
        ))}
        {Array.from({ length: gy + 1 }).map((_, i) => (
          <line key={"hy" + i} y1={oy + i * by * ch - 1} y2={oy + i * by * ch - 1} x1={ox - 2} x2={ox + cols * cell} stroke={palette.ink} strokeWidth={1.5} />
        ))}
        <Label x={ox} y={oy + rows * ch + 22} anchor="start" size={12} tone="ink">
          grid = {gx} × {gy} blocks of {bx} × {by} threads · matrix 12 × 7 · dashed cells are outside it
        </Label>
      </Svg>
      <div className="mt-3 rounded-xl bg-sunken p-3 text-center font-mono text-sm text-ink">
        col = blockIdx.x × blockDim.x + threadIdx.x = {Math.floor(c / bx)} × {bx} + {c % bx} = <span style={{ color: palette.clay }}>{c}</span>
        <br />
        row = blockIdx.y × blockDim.y + threadIdx.y = {Math.floor(r / by)} × {by} + {r % by} = <span style={{ color: palette.clay }}>{r}</span>
        <div className="mt-1 text-xs text-muted">{r < H && c < W ? `this thread computes element [${r}][${c}], address row × 12 + col = ${r * 12 + c}` : "outside the matrix: the guard skips it"}</div>
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Which index goes to threadIdx.x: coalesced vs strided access.
 * ------------------------------------------------------------------------- */
function Coalescing() {
  const [mode, setMode] = useState<"row" | "col">("row");
  const C = 32, R = 10, cw = 18, ch = 15, ox = 40, oy = 34;
  const good = mode === "row";
  const req = (r: number, c: number) => (good ? r === 3 : c === 5);
  const sectorHit = (r: number, c: number) => (good ? r === 3 : Math.floor(c / 8) === 0);
  const sectors = good ? 4 : 32;
  return (
    <div>
      <Choice label="threadIdx.x walks along" value={mode} onChange={setMode}
        options={[{ value: "row", label: "a row (column index)" }, { value: "col", label: "a column (row index)" }]} />
      <Svg w={640} h={232} label="One warp of 32 threads reading a row-major float matrix; touched 32-byte sectors are shaded">
        <Label x={ox} y={20} anchor="start" size={11}>row-major matrix of floats, 32 per row; thick lines = 32-byte sectors (8 floats)</Label>
        {Array.from({ length: R }).flatMap((_, r) => Array.from({ length: C }).map((_, c) => {
          const q = req(r, c), h = sectorHit(r, c);
          return (
            <motion.rect key={`${r}-${c}`} x={ox + c * cw} y={oy + r * ch} width={cw - 1} height={ch - 1}
              initial={false}
              animate={{ fill: q ? palette.clay : h ? palette.ochre : palette.sunken, fillOpacity: q ? 0.8 : h ? 0.3 : 1 }}
              stroke={palette.line} strokeWidth={0.4} />
          );
        }))}
        {[0, 1, 2, 3, 4].map((k) => (
          <line key={k} x1={ox + k * 8 * cw - 0.5} x2={ox + k * 8 * cw - 0.5} y1={oy - 2} y2={oy + R * ch + 2} stroke={palette.ink} strokeWidth={1.5} />
        ))}
        {Array.from({ length: R }).map((_, r) => <Label key={r} x={ox - 6} y={oy + r * ch + 11} anchor="end" size={11}>{r}</Label>)}
        {!good && <Label x={ox + 5 * cw + 8} y={oy + R * ch + 18} anchor="start" size={11} tone="ochre" bold>… and 22 more rows below, one sector each</Label>}
        <rect x={ox} y={200} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.8} />
        <Label x={ox + 18} y={210} anchor="start" size={11}>floats the warp asked for</Label>
        <rect x={ox + 200} y={200} width={12} height={12} rx={2} fill={palette.ochre} fillOpacity={0.3} />
        <Label x={ox + 218} y={210} anchor="start" size={11}>fetched anyway (same sector)</Label>
      </Svg>
      <Stats items={[["Bytes asked for", "128 B"], ["Sectors fetched", String(sectors)], ["Bytes moved", `${sectors * 32} B`], ["Efficiency", good ? "100%" : "12.5%"]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Blocks to SMs: waves and the tail effect (H100 SXM, 132 SMs).
 * ------------------------------------------------------------------------- */
function Waves() {
  const SMS = 132;
  const [blocks, setBlocks] = useState(300);
  const [per, setPer] = useState(1);
  const slots = SMS * per;
  const waves = Math.ceil(blocks / slots);
  const last = blocks - (waves - 1) * slots;
  const eff = blocks / (waves * slots);
  const busy = (i: number) => {
    // last wave: round-robin over SMs
    return Math.min(per, Math.floor(last / SMS) + (i < last % SMS ? 1 : 0));
  };
  const cs = 26, cols = 22;
  return (
    <div>
      <Svg w={640} h={236} label="The 132 SMs of an H100 during the last wave of a kernel; shaded SMs have work, empty ones sit idle">
        <Label x={30} y={18} anchor="start" size={11} tone="ink" bold>The last wave: {last} block{last > 1 ? "s" : ""} on 132 SMs</Label>
        {Array.from({ length: SMS }).map((_, i) => {
          const b = busy(i);
          return (
            <g key={i}>
              <motion.rect x={30 + (i % cols) * cs} y={30 + Math.floor(i / cols) * cs} width={cs - 4} height={cs - 4} rx={4}
                stroke={palette.clay} strokeWidth={0.8} initial={false}
                animate={{ fill: b > 0 ? palette.clay : palette.sunken, fillOpacity: b > 0 ? 0.15 + 0.6 * (b / per) : 1 }} />
            </g>
          );
        })}
        {Array.from({ length: Math.min(waves, 12) }).map((_, w) => {
          const fill = w < waves - 1 ? 1 : last / slots;
          const x = 30 + w * 48;
          return (
            <g key={"w" + w}>
              <rect x={x} y={214} width={44} height={14} rx={3} fill={palette.sunken} stroke={palette.line} />
              <motion.rect x={x} y={214} height={14} rx={3} fill={palette.clay} fillOpacity={0.6} initial={false} animate={{ width: 44 * fill }} />
            </g>
          );
        })}
        <Label x={30} y={206} anchor="start" size={11}>waves (bar = how full){waves > 12 ? ` · showing 12 of ${waves}` : ""}</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Blocks in the grid" value={blocks} min={1} max={1200} onChange={setBlocks} />
        <Slider label="Blocks that fit per SM" value={per} min={1} max={4} onChange={setPer} />
      </div>
      <Stats items={[["Slots per wave", String(slots)], ["Waves", String(waves)], ["Last wave full", `${Math.round((last / slots) * 100)}%`], ["SM time used", `${Math.round(eff * 100)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 6. Shared memory and __syncthreads: a block-level tree reduction.
 * ------------------------------------------------------------------------- */
const RED_X = [3, 1, 4, 1, 5, 9, 2, 6];
function reductionStates() {
  const out: number[][] = [RED_X.slice()];
  let cur = RED_X.slice();
  for (const s of [4, 2, 1]) {
    cur = cur.map((v, i) => (i < s ? v + cur[i + s] : v));
    out.push(cur.slice());
  }
  return out;
}
function Reduction() {
  const st = reductionStates();
  const strides = [0, 4, 2, 1, 0];
  const steps = [
    { title: "Each thread writes one value into shared memory", text: <>Eight threads, eight numbers. Thread <code>t</code> does <code>s[t] = x[t]</code>. Then <code>__syncthreads()</code>: nobody moves on until every thread has written, so the array is complete.</> },
    { title: "Stride 4: the first half adds the second half", text: <>Threads 0–3 each do <code>s[t] += s[t + 4]</code>. Threads 4–7 have nothing to do. Barrier again, so the next round sees finished sums.</> },
    { title: "Stride 2", text: <>Threads 0–1 add the next pair. Half the remaining threads drop out each round.</> },
    { title: "Stride 1", text: <>Thread 0 adds <code>s[1]</code>. Three rounds summed eight numbers; 1,024 numbers would take 10 rounds, not 1,023 additions in a row.</> },
    { title: "Thread 0 writes the answer", text: <>Only thread 0 stores <code>s[0]</code> to global memory. Without the barriers, thread 0 could read <code>s[4]</code> before thread 4 had written it and get garbage: a <em>race</em>.</> },
  ];
  return (
    <Stepper steps={steps} render={(s) => {
      const vals = st[Math.min(s, 3)];
      const stride = strides[s];
      const cw = 64, ox = 64, y = 84;
      return (
        <Svg w={640} h={190} label="Eight shared-memory slots being summed pairwise in rounds, with a barrier between rounds">
          <Label x={ox - 10} y={y + 26} anchor="end" size={11}>s[ ]</Label>
          {vals.map((v, i) => {
            const active = stride > 0 ? i < stride : s === 0 ? true : s === 4 ? i === 0 : false;
            const dead = s > 0 && stride > 0 && i >= 2 * stride;
            return (
              <g key={i}>
                <motion.rect x={ox + i * cw} y={y} width={cw - 8} height={40} rx={8} stroke={palette.line}
                  initial={false} animate={{ fill: active ? (s === 4 ? palette.sage : palette.clay) : palette.sunken, fillOpacity: active ? 0.45 : 1, opacity: dead ? 0.35 : 1 }} />
                <Label x={ox + i * cw + (cw - 8) / 2} y={y + 26} size={15} tone="ink" bold>{v}</Label>
                <Label x={ox + i * cw + (cw - 8) / 2} y={y + 60} size={11}>t{i}</Label>
              </g>
            );
          })}
          {stride > 0 && Array.from({ length: stride }).map((_, i) => {
            const x1 = ox + (i + stride) * cw + (cw - 8) / 2, x2 = ox + i * cw + (cw - 8) / 2;
            const lift = 30 + stride * 9;
            return <motion.path key={`${s}-${i}`} d={`M ${x1} ${y - 4} Q ${(x1 + x2) / 2} ${y - lift} ${x2 + 6} ${y - 6}`} fill="none" stroke={palette.clay} strokeWidth={1.6}
              markerEnd="url(#arrow)" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: i * 0.08 }} />;
          })}
          {s === 4 && <Label x={ox + 28} y={y - 14} size={12} tone="sage" bold>sum = 31 → global memory</Label>}
          <rect x={ox - 6} y={y + 72} width={8 * cw - 2} height={20} rx={6} fill={palette.plum} fillOpacity={s < 4 ? 0.15 : 0.04} stroke={palette.plum} strokeDasharray="4 3" />
          <Label x={ox + 4 * cw - 4} y={y + 86} size={11} tone="plum" bold>{s < 4 ? "__syncthreads(): everyone waits here" : "done"}</Label>
        </Svg>
      );
    }} />
  );
}

/* ----------------------------------------------------------------------------
 * 7. Launches are asynchronous: CPU and GPU timelines.
 * ------------------------------------------------------------------------- */
function AsyncTimeline() {
  const [mode, setMode] = useState<"async" | "sync">("async");
  const L = 4, LAT = 3, K = 16, SYNC = 6; // illustrative µs
  type Seg = { x: number; w: number; label: string };
  const cpu: Seg[] = [], gpu: Seg[] = [], wait: Seg[] = [];
  let tc = 0, tg = 0;
  for (let i = 0; i < 3; i++) {
    cpu.push({ x: tc, w: L, label: `launch ${i + 1}` });
    tc += L;
    const start = Math.max(tg, tc + LAT);
    gpu.push({ x: start, w: K, label: `kernel ${i + 1}` });
    tg = start + K;
    if (mode === "sync") { wait.push({ x: tc, w: tg - tc + SYNC, label: "wait" }); tc = tg + SYNC; }
  }
  const end = Math.max(tc, tg);
  const SC = 5.8;
  const sx = (t: number) => 100 + t * SC;
  const idle = end - 3 * K;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "async", label: "Launch and keep going" }, { value: "sync", label: "Synchronize after every kernel" }]} />
      <Svg w={640} h={170} label="Timeline of CPU launches and GPU kernels; with synchronization the GPU sits idle between kernels">
        <Label x={90} y={52} anchor="end" size={12} tone="ink" bold>CPU</Label>
        <Label x={90} y={112} anchor="end" size={12} tone="ink" bold>GPU</Label>
        <line x1={100} x2={630} y1={140} y2={140} stroke={palette.line} />
        {[0, 20, 40, 60, 80].map((t) => <Label key={t} x={sx(t)} y={156} size={11}>{t} µs</Label>)}
        {cpu.map((c, i) => (
          <motion.rect key={"c" + i} y={36} height={26} rx={4} fill={palette.blue} fillOpacity={0.5} initial={false} animate={{ x: sx(c.x), width: c.w * SC - 2 }} />
        ))}
        {wait.map((c, i) => (
          <motion.rect key={"w" + i} y={36} height={26} rx={4} fill={palette.sunken} stroke={palette.ochre} strokeDasharray="3 3" initial={{ opacity: 0 }} animate={{ x: sx(c.x), width: c.w * SC - 2, opacity: 1 }} />
        ))}
        {wait.length > 0 && <Label x={sx(wait[0].x) + (wait[0].w * SC) / 2} y={53} size={11} tone="ochre">waiting</Label>}
        {gpu.map((g, i) => (
          <g key={"g" + i}>
            <motion.rect y={96} height={26} rx={4} fill={palette.clay} fillOpacity={0.55} initial={false} animate={{ x: sx(g.x), width: g.w * SC - 2 }} />
            <motion.text y={113} fontSize={11} fill={palette.ink} textAnchor="middle" initial={false} animate={{ x: sx(g.x) + (g.w * SC) / 2 }}>kernel {i + 1}</motion.text>
          </g>
        ))}
      </Svg>
      <Stats items={[["Total time", `${end} µs`], ["GPU busy", `${3 * K} µs`], ["GPU idle", `${idle} µs (${Math.round((idle / end) * 100)}%)`]]} />
      <p className="mt-2 text-center text-xs text-muted">Timings are illustrative: launches of a few microseconds, kernels of 16 µs (a typical size for one small decode-step kernel).</p>
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last lesson described the machine: streaming multiprocessors, warps of 32 threads, four levels of memory and tensor cores.
        This chapter answers the next question: how do you, the programmer, <em>tell</em> that machine what to do? The
        answer is CUDA, NVIDIA&apos;s extension of C++, and its core idea fits in one sentence: you write the code for <strong>one thread</strong>,
        and ask for a million copies of it.
      </p>
      <p>
        By the end you will be able to read a real CUDA program line by line, work out which element each thread touches, choose a launch
        shape, and spot three classic mistakes (uncoalesced access, a half-empty last wave and a missing barrier) before they cost you speed.
        Every kernel in the rest of this lesson, from matrix multiply to fused attention, is built from these pieces.
      </p>

      <h2>Two computers in one box</h2>
      <p>
        A GPU server is really two computers. The <strong>host</strong> is the CPU with its system RAM. The <strong>device</strong> is the GPU
        with its own HBM. They are connected by a PCIe link and do not share memory by default: a pointer on one side means nothing on the other.
        A CUDA program is ordinary C++ running on the host that, at chosen moments, ships data over and asks the device to run a function.
      </p>
      <p>
        That function is called a <strong>kernel</strong>. It is marked <code>__global__</code>, it runs on the GPU, and it is launched with a
        special syntax, <code>name&lt;&lt;&lt;blocks, threads&gt;&gt;&gt;(arguments)</code>, that says how many copies to start.
      </p>
      <Figure title="Launch, carry on, then wait" caption="Step through one complete CUDA program: allocate, copy in, launch, run, copy out. Notice that the launch does not wait (step 3), while the final copy does (step 5).">
        <HostDevice />
      </Figure>
      <Code title="vector_add.cu: a complete program">{`
__global__ void add(const float* a, const float* b, float* c, int n) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;   // which element is mine?
    if (i < n) c[i] = a[i] + b[i];                   // guard the ragged end
}

int main() {
    int n = 1 << 20;                                 // about a million floats
    size_t bytes = n * sizeof(float);
    float *d_a, *d_b, *d_c;
    cudaMalloc(&d_a, bytes); cudaMalloc(&d_b, bytes); cudaMalloc(&d_c, bytes);

    cudaMemcpy(d_a, h_a, bytes, cudaMemcpyHostToDevice);   // host -> device
    cudaMemcpy(d_b, h_b, bytes, cudaMemcpyHostToDevice);

    int threads = 256;
    int blocks  = (n + threads - 1) / threads;       // round up: 4,096 blocks
    add<<<blocks, threads>>>(d_a, d_b, d_c, n);      // returns immediately

    cudaMemcpy(h_c, d_c, bytes, cudaMemcpyDeviceToHost);   // waits for the kernel
    cudaFree(d_a); cudaFree(d_b); cudaFree(d_c);
}
`}</Code>
      <p>
        Notice what the kernel does <em>not</em> contain: there is no loop over the million elements. The loop has been turned inside out.
        Instead of one worker visiting a million elements, a million workers each visit one, and the only thing that differs between them is
        the number each one computes on its first line.
      </p>

      <h2>Who am I? The thread index</h2>
      <p>
        Remember from <em>SIMT, warps and SMs</em> that threads come in groups. CUDA makes the grouping part of the program: threads are bundled
        into <strong>blocks</strong> (up to 1,024 threads each), and all the blocks of one launch form the <strong>grid</strong>. Inside the
        kernel, every thread can read three built-in variables:
      </p>

      <Picture3D scene="launch" title="Grid, block, warp, thread" caption="The red lines show where the large square came from. Real blocks usually have 128 or 256 threads." />
      <ul>
        <li><code>threadIdx.x</code>: my position inside my block (0 to <code>blockDim.x − 1</code>);</li>
        <li><code>blockIdx.x</code>: which block I belong to (0 to <code>gridDim.x − 1</code>);</li>
        <li><code>blockDim.x</code>: how many threads each block has (the same for all blocks).</li>
      </ul>
      <p>
        Combine them and every thread gets a unique global number, <Tex>{"i = \\text{blockIdx} \\times \\text{blockDim} + \\text{threadIdx}"}</Tex>,
        exactly like a seat number computed from a row number and a seat-in-row number.
      </p>
      <Figure title="Every thread finds its own number" caption="Drag the sliders. Each colour is one block; each row of 32 squares is one warp. Set n to 100 and watch the last block stick out past the data: those dashed threads must do nothing, which is what the if (i < n) guard is for.">
        <IndexDemo />
      </Figure>
      <p>
        The number of blocks is always rounded <em>up</em>, <Tex>{"\\lceil n / \\text{blockDim} \\rceil"}</Tex>, written in C as
        <code>(n + threads − 1) / threads</code>, so a few threads in the last block usually land past the end. Forget the guard and they
        write outside your array. On a GPU that is not always a crash; sometimes it silently corrupts a neighbouring tensor.
      </p>

      <h3>Two dimensions for two-dimensional data</h3>
      <p>
        Matrices and images are easier to think about in two dimensions, so blocks and grids can have an <code>x</code>, <code>y</code> (and
        <code> z</code>) shape, written with the <code>dim3</code> type. Each thread then gets a column from the <code>x</code> parts and a
        row from the <code>y</code> parts.
      </p>
      <Code title="2D launch over an M × N matrix">{`
__global__ void scale(float* A, int M, int N, float s) {
    int col = blockIdx.x * blockDim.x + threadIdx.x;   // x -> column
    int row = blockIdx.y * blockDim.y + threadIdx.y;   // y -> row
    if (row < M && col < N) A[row * N + col] *= s;      // row-major address
}

dim3 threads(16, 16);                                   // 256 threads per block
dim3 blocks((N + 15) / 16, (M + 15) / 16);
scale<<<blocks, threads>>>(A, M, N, 2.0f);
`}</Code>
      <Figure title="Blocks tile a 2D grid" caption="Pick a block shape, then click any cell. Thick lines are block boundaries. Try 8 × 2: the grid must stretch to 16 columns to cover 12, so a whole strip of threads falls outside the matrix.">
        <Grid2D />
      </Figure>
      <Picture>
        <p>
          A stadium. The grid is the whole stadium, a block is one section, a thread is one seat. Every seat has a ticket with the same
          instructions (&ldquo;hold up the card for your seat&rdquo;) and the seat number alone decides which card. No usher walks the
          rows; everybody acts at once, and the picture appears because each person knows their own number.
        </p>
      </Picture>

      <h2>The index also decides the speed</h2>
      <p>
        Which index you hand to <code>threadIdx.x</code> is not a matter of taste. Remember <strong>coalescing</strong> from <em>GPU memory
        hierarchy</em>: a warp that reads 32 neighbouring floats needs four 32-byte sectors; a warp that reads 32 floats from 32 different rows
        needs 32 sectors, and throws away seven-eighths of each. Your index line decides which of the two happens.
      </p>
      <Figure title="Neighbours should read neighbours" caption="Toggle the mapping. With threadIdx.x on the column index, a warp reads one tidy run of a row (4 sectors). With it on the row index, the warp reads down a column and touches 32 sectors to use 128 bytes.">
        <Coalescing />
      </Figure>
      <p>
        That is why the 2D kernel above puts <code>threadIdx.x</code> on the <em>column</em>: in a row-major matrix, consecutive columns are
        consecutive addresses. Swap the two lines and the kernel computes the same answer up to 8× slower, because it is memory-bound and now
        moves 8× the bytes. You will see this exact bug cost a factor of six in the next chapter.
      </p>

      <h2>Blocks are independent, so they run in waves</h2>
      <p>
        When you launch a grid, a hardware scheduler hands blocks to SMs. Remember from <em>Occupancy and divergence</em> that a block stays on its SM
        until it finishes, and that an SM holds as many blocks as its registers, shared memory and slots allow. As soon as a block finishes, the next waiting one takes its place.
      </p>
      <p>
        CUDA makes a promise in exchange: blocks may run in <strong>any order</strong>, at the same time or one after another, and must not wait
        for each other. That rule is what lets the same compiled kernel run on a laptop GPU with 20 SMs or an H100 SXM with 132: the scheduler
        packs the blocks into however many SMs exist.
      </p>
      <p>
        That is where the <strong>waves</strong> and the <strong>tail effect</strong> of that chapter come from. With one block per SM, an H100 runs 132 blocks per wave.
        Launch 133 and the second wave is a single block, running alone while 131 SMs wait. The number of blocks is yours to choose, so the tail is yours to avoid.
      </p>
      <Figure title="A few extra blocks cost a whole wave" caption="Drag the block count. At 264 blocks (exactly two waves) nothing is wasted. Now try 300: the third wave runs only 36 blocks and the GPU is used 76% of the time. Big grids hide the tail; small ones, common in decode, cannot.">
        <Waves />
      </Figure>

      <h2>Cooperating inside a block: shared memory and barriers</h2>
      <p>
        Independence is the rule between blocks; <em>inside</em> a block, threads can work together, through the on-chip
        <strong> shared memory</strong> you already know. You declare it with <code>__shared__</code>, and one block can have up to 227 KB of it on an H100.
      </p>
      <p>
        Sharing creates a timing problem: if one thread writes a value and another reads it, the reader must wait until the write has happened.
        <code> __syncthreads()</code> is a <strong>barrier</strong>, as in the tiled matmul you saw earlier: every thread of the block stops there until all of them have arrived. The
        classic use is a <strong>reduction</strong>, adding up many numbers with many threads.
      </p>
      <Figure title="Halve the threads, halve again, one sum" caption="Step through a block of eight threads summing eight numbers. Each round, half the threads add a partner's value; the dashed bar is the barrier that stops anyone reading a value that is not yet written.">
        <Reduction />
      </Figure>
      <Code title="block_sum.cu: one block sums blockDim.x numbers">{`
__global__ void block_sum(const float* x, float* out) {
    __shared__ float s[256];                         // one slot per thread
    int t = threadIdx.x;
    s[t] = x[blockIdx.x * blockDim.x + t];
    __syncthreads();                                 // all writes done

    for (int stride = blockDim.x / 2; stride > 0; stride /= 2) {
        if (t < stride) s[t] += s[t + stride];
        __syncthreads();                             // round finished
    }
    if (t == 0) out[blockIdx.x] = s[0];              // one result per block
}
`}</Code>
      <p>
        Each block writes one partial sum. To combine the partial sums of <em>different</em> blocks you either launch a second, tiny kernel or
        use an atomic add, because there is no barrier across blocks. Real kernels also replace the last five rounds, where only the 32 threads
        of one warp are left, with the <Term tip="__shfl_down_sync and __shfl_xor_sync let the 32 threads of a warp read each other's registers directly, without shared memory or a barrier.">warp shuffle</Term> instructions
        from <em>SIMT, warps and SMs</em>. <em>Softmax and fused attention</em> uses them for real.
      </p>
      <Callout kind="warn" title="A barrier everyone must reach">
        Never put <code>__syncthreads()</code> inside an <code>if</code> that only some threads of the block take. The threads that skip it
        never arrive, and the others wait forever, or the results are undefined. Keep the barrier outside the branch, as in the loop above.
      </Callout>

      <h2>Choosing a launch shape</h2>
      <p>Putting the pieces together gives a short checklist that works for most simple kernels:</p>

      <Figure title="Fill every warp" caption="Try 100, then 128. Red places are lanes with nothing to do."><BlockSizes /></Figure>
      <ul>
        <li><strong>Block size a multiple of 32</strong>, so no warp is partly empty. 128 or 256 threads is a sensible first choice.</li>
        <li><strong><code>threadIdx.x</code> on the fastest-changing address</strong> (the column of a row-major matrix), so warps coalesce.</li>
        <li><strong>Enough blocks for several full waves</strong>, or exactly a whole number of waves, so the tail is small. On an H100 that means
          many hundreds of blocks.</li>
        <li><strong>A guard</strong> for the ragged end, and barriers that every thread of the block reaches.</li>
      </ul>
      <p>
        For very large arrays, many kernels instead launch a fixed number of blocks (a few per SM) and let each thread walk the data with a
        <strong> grid-stride loop</strong>, <code>for (i = start; i &lt; n; i += gridDim.x * blockDim.x)</code>. The same kernel then works for
        any <code>n</code>, and the number of waves stays fixed.
      </p>
      <h2>The CPU does not wait for the GPU</h2>
      <p>
        One last piece of the programming model matters a great deal for inference. Launches are <strong>asynchronous</strong>: a launch only <em>enqueues</em> work. The CPU puts a
        command in a queue (a <strong>stream</strong>) and returns after a few microseconds, while the GPU executes queued kernels in order.
        The CPU can therefore race ahead and queue the next kernels while the GPU is still busy. Anything that makes the CPU wait for the GPU,
        such as copying a result back or calling <code>cudaDeviceSynchronize()</code>, breaks that overlap.
      </p>
      <Figure title="Do not wait after every launch" caption="Toggle the two styles. With asynchronous launches the GPU runs kernels back to back. Waiting after every kernel leaves the GPU idle for the launch and sync time each round.">
        <AsyncTimeline />
      </Figure>
      <p>
        Decoding one token of an LLM runs hundreds of small kernels. When each takes only tens of microseconds, the few microseconds the CPU
        needs per launch start to matter even without any synchronization, a problem that gets its own chapter, <em>Launch overhead and CUDA graphs</em>.
      </p>
      <Analogy title="A restaurant ticket rail">
        <p>
          The CPU is the waiter, the GPU is the kitchen. A good waiter clips order tickets to the rail (the stream) and goes back to the tables;
          the kitchen works through the rail in order. A waiter who stands at the pass after every ticket until the dish is ready keeps the
          kitchen idle while they walk back and forth. The analogy breaks in one way: the GPU kitchen is so fast that even the act of writing a
          ticket can become the bottleneck.
        </p>
      </Analogy>

      <Callout>
        A CUDA kernel is the body of a loop, written for one thread. The index arithmetic on its first line decides which data each thread
        touches, and that choice, more than the arithmetic, decides whether the kernel is fast: coalesced or strided, full waves or a long
        tail, private or shared.
      </Callout>

      <Quiz
        q="You launch add<<<(n + 255) / 256, 256>>> with n = 1,000. How many threads run, and how many must do nothing?"
        choices={["1,000 threads, none idle", "1,024 threads, 24 idle", "1,256 threads, 256 idle", "4 threads, each doing 250 elements"]}
        answer={1}
        explain="(1000 + 255) / 256 = 4 blocks in integer division, so 4 × 256 = 1,024 threads. Threads 1,000 to 1,023 fail the i < n guard and skip the work."
      />
      <Quiz
        q="A kernel reads a row-major matrix with row = blockIdx.x × blockDim.x + threadIdx.x and col = blockIdx.y. Why is it slow?"
        choices={[
          "Too few threads per block",
          "Neighbouring threads of a warp read from different rows, so each float needs its own 32-byte sector",
          "blockIdx.y cannot be used for columns",
          "The guard costs too much",
        ]}
        answer={1}
        explain="Neighbouring threads differ in row, and rows are a whole row-length apart in memory. The warp touches 32 sectors to use 128 bytes, an 8× waste of bandwidth. Put threadIdx.x on the column instead."
      />
      <Quiz
        q="An H100 has 132 SMs and your kernel fits one block per SM. Which grid wastes the most SM time?"
        choices={["132 blocks", "264 blocks", "140 blocks", "1,320 blocks"]}
        answer={2}
        explain="140 blocks is one full wave plus a second wave of only 8 blocks: two waves of time for 1.06 waves of work, about 53% use. 132, 264 and 1,320 are whole numbers of waves."
      />

      <Recap items={[
        <>A CUDA program runs on the CPU (host) and launches <strong>kernels</strong> on the GPU (device); the two have separate memories joined by a slow PCIe link.</>,
        <>A kernel is written for one thread. Threads form <strong>blocks</strong> (≤ 1,024 threads) and blocks form a <strong>grid</strong>; each thread finds its data with <code>blockIdx × blockDim + threadIdx</code>, plus a guard for the ragged end.</>,
        <>Put <code>threadIdx.x</code> on consecutive addresses so each warp&apos;s loads coalesce into a few 32-byte sectors.</>,
        <>Blocks are independent and run in <strong>waves</strong> over the SMs (132 on an H100 SXM); a partly filled last wave wastes the idle SMs.</>,
        <>Inside a block, threads cooperate through <strong>shared memory</strong> and <code>__syncthreads()</code> barriers; between blocks, they cannot wait for each other.</>,
        <>Launches are asynchronous; waiting on the GPU, or launching many tiny kernels, leaves it idle.</>,
      ]} />
      <p>Next: <em>Making a matrix multiply fast</em>, because a kernel that gives the right answer can still be a hundred times too slow, and the matrix multiply is where that hurts most.</p>
    </>
  );
}
