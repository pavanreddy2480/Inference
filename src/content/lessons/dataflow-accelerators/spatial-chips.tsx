"use client";
import { useState, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  Arrow, Box, Label, Svg, palette, type Tone,
  Analogy, Callout, Code, DataTable, Figure, Picture, Quiz, Recap, Slider, Stats, Tex, Term,
} from "@/components/kit";
import { Picture3D } from "@/components/kit/picture3d";

/* Public per-chip figures (vendor docs / papers):
 * H100 SXM: 80 GB HBM3, 3.35 TB/s.
 * Cerebras WSE-3: 44 GB on-wafer SRAM, 21 PB/s aggregate memory bandwidth (cerebras.ai).
 * GroqChip: 230 MB on-chip SRAM, about 80 TB/s on-die bandwidth (Groq product brief).
 * SambaNova SN40L socket: 520 MB SRAM, 64 GB HBM at about 1.8 TB/s, up to 1.5 TB DDR (arXiv 2405.07518). */
const CHIPS = [
  { name: "NVIDIA H100 SXM", where: "HBM", cap: 80e9, bw: 3.35e12 },
  { name: "Cerebras WSE-3 (one wafer)", where: "on-wafer SRAM", cap: 44e9, bw: 21e15 },
  { name: "GroqChip (LPU)", where: "on-chip SRAM", cap: 230e6, bw: 80e12 },
  { name: "SambaNova SN40L (one socket)", where: "HBM tier", cap: 64e9, bw: 1.8e12 },
];
const KV_70B = 327680; // Llama 3 70B, FP16: 320 KiB per token

function bytesStr(b: number) {
  if (b >= 1e12) return `${(b / 1e12).toFixed(1)} TB`;
  if (b >= 1e9) return `${(b / 1e9).toFixed(b >= 1e11 ? 0 : 1)} GB`;
  return `${(b / 1e6).toFixed(0)} MB`;
}

function FitCalc() {
  const [params, setParams] = useState(70);
  const [bits, setBits] = useState(16);
  const [users, setUsers] = useState(8);
  const [ctxK, setCtxK] = useState(8);
  const weights = params * 1e9 * (bits / 8);
  // KV cache scaled from Llama 3 70B (320 KiB/token in FP16) by parameter count, kept in FP16.
  const kv = users * ctxK * 1024 * KV_70B * (params / 70);
  const total = weights + kv;
  return (
    <div>
      <div className="space-y-2">
        <Slider label="Model parameters" value={params} min={8} max={405} onChange={setParams} format={(v) => `${v} B`} />
        <Slider label="Bits per weight" value={bits} min={4} max={16} step={4} onChange={setBits} format={(v) => (v === 16 ? "16 (BF16)" : v === 8 ? "8 (FP8)" : v === 4 ? "4" : `${v}`)} />
        <Slider label="Users served at once" value={users} min={1} max={64} onChange={setUsers} />
        <Slider label="Context per user" value={ctxK} min={1} max={128} onChange={setCtxK} format={(v) => `${v}K tokens`} />
      </div>
      <Stats items={[
        ["Weights", bytesStr(weights)],
        ["KV cache (FP16)", bytesStr(kv)],
        ["Total to hold", bytesStr(total)],
      ]} />
      <div className="mt-4">
        <DataTable
          head={["Chip", "Fast memory per chip", "Chips just to hold it", "Memory time per token (each chip reads its slice)"]}
          rows={CHIPS.map((c) => {
            const n = Math.ceil(total / c.cap);
            const t = weights / n / c.bw; // seconds: each chip reads its share of the weights, all in parallel
            return [
              c.name,
              `${bytesStr(c.cap)} (${c.where})`,
              n.toLocaleString("en-US"),
              t >= 1e-3 ? `≈ ${(t * 1e3).toFixed(1)} ms` : `≈ ${(t * 1e6).toFixed(1)} µs`,
            ];
          })}
        />
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Figures. `Swatch` draws a small legend square; reused by every figure below.
 * ------------------------------------------------------------------------- */
function Swatch({ x, y, tone, children, dashed = false }: { x: number; y: number; tone: Tone; children: ReactNode; dashed?: boolean }) {
  return (
    <g>
      <rect x={x} y={y - 10} width={12} height={12} rx={2} fill={palette[tone]} fillOpacity={0.55} stroke={palette[tone]} strokeDasharray={dashed ? "3 2" : undefined} />
      <Label x={x + 18} y={y} anchor="start" size={11}>{children}</Label>
    </g>
  );
}

/** 1. The same three-step graph run in time (GPU) and in space. */
function TimeVsSpace() {
  const U = 22; // px per time unit, same on both sides
  const timeSegs: [string, number, Tone][] = [["A", 1, "clay"], ["w", 2, "ochre"], ["r", 2, "ochre"], ["B", 1, "clay"], ["w", 2, "ochre"], ["r", 2, "ochre"], ["C", 1, "clay"]];
  let acc = 0;
  const stations = ["A", "B", "C"];
  // snapshot at time 3: token 1 in C, 2 in B, 3 in A, 4 waiting
  const tokenAt = [{ t: 1, x: 575 }, { t: 2, x: 485 }, { t: 3, x: 395 }, { t: 4, x: 342 }];
  return (
    <Svg w={660} h={318} label="Left: a GPU runs operations A, B and C one after another with a write to HBM and a read back between each, about 11 time units. Right: a spatial chip has one station per operation, each with its own SRAM of weights; four tokens flow through in 6 units with no off-chip trips.">
      <line x1={330} y1={14} x2={330} y2={280} stroke={palette.line} strokeDasharray="3 4" />
      {/* ---- left: in time ---- */}
      <Label x={165} y={22} size={13} tone="ink" bold>In time (GPU)</Label>
      <Box x={60} y={38} w={210} h={44} label="compute (all of the chip)" tone="clay" fill />
      <Box x={60} y={150} w={210} h={40} label="HBM (off-chip)" tone="blue" fill />
      {[0, 1].map((k) => {
        const x = 98 + k * 110;
        return (
          <g key={k}>
            <Arrow x1={x} y1={84} x2={x} y2={146} tone="ochre" />
            <Arrow x1={x + 34} y1={148} x2={x + 34} y2={86} tone="ochre" />
            <Label x={x - 6} y={120} anchor="end" size={11} tone="ochre">write</Label>
            <Label x={x + 40} y={120} anchor="start" size={11} tone="ochre">read</Label>
          </g>
        );
      })}
      <Label x={165} y={212} size={11}>A → write → read → B → write → read → C</Label>
      {timeSegs.map(([n, d, t], i) => {
        const x = 30 + acc * U;
        acc += d;
        return (
          <g key={i}>
            <rect x={x} y={226} width={d * U - 2} height={20} rx={3} fill={palette[t]} fillOpacity={0.55} stroke={palette[t]} />
            <Label x={x + (d * U - 2) / 2} y={240} size={11} tone="ink">{n}</Label>
          </g>
        );
      })}
      <Label x={30} y={266} anchor="start" size={12} tone="ink" bold>≈ 11 units, 8 of them on memory trips</Label>
      {/* ---- right: in space ---- */}
      <Label x={495} y={22} size={13} tone="ink" bold>In space (spatial chip)</Label>
      {stations.map((s, i) => (
        <g key={s}>
          <Box x={362 + i * 90} y={38} w={66} h={44} label={s} sub={["matmul", "bias", "ReLU"][i]} tone="clay" fill />
          <rect x={372 + i * 90} y={84} width={46} height={30} rx={4} fill={palette.blue} fillOpacity={0.18} stroke={palette.blue} />
          <Label x={395 + i * 90} y={103} size={11} tone="ink">SRAM</Label>
          {i < 2 && <Arrow x1={430 + i * 90} y1={60} x2={450 + i * 90} y2={60} />}
        </g>
      ))}
      <Label x={485} y={132} size={11} tone="blue">each station keeps its own weights</Label>
      {tokenAt.map((k) => (
        <g key={k.t}>
          <circle cx={k.x} cy={k.t === 4 ? 60 : 160} r={10} fill={palette.clay} fillOpacity={k.t === 4 ? 0.25 : 0.7} stroke={palette.clay} />
          <Label x={k.x} y={(k.t === 4 ? 60 : 160) + 4} size={11} tone="ink" bold>{k.t}</Label>
        </g>
      ))}
      <Label x={485} y={188} size={11}>snapshot at time 3: tokens 1, 2, 3 under C, B, A; token 4 next in</Label>
      {Array.from({ length: 6 }).map((_, i) => (
        <g key={i}>
          <rect x={362 + i * U} y={226} width={U - 2} height={20} rx={3} fill={palette.clay} fillOpacity={0.55} stroke={palette.clay} />
          <Label x={362 + i * U + (U - 2) / 2} y={240} size={11} tone="ink">{i + 1}</Label>
        </g>
      ))}
      <Label x={362} y={266} anchor="start" size={12} tone="ink" bold>6 units, no off-chip trips</Label>
      <Swatch x={180} y={304} tone="clay">compute step</Swatch>
      <Swatch x={320} y={304} tone="ochre">trip to or from HBM (2 units)</Swatch>
    </Svg>
  );
}

/** 2. A diced wafer next to a wafer-scale engine, with a zoom on the core mesh. */
function WaferScale() {
  const R = 105, MM = R / 150; // px per mm on a 300 mm wafer
  const dw = 26 * MM, dh = 31.3 * MM; // ≈ 814 mm² die
  const cx1 = 125, cy = 175, cx2 = 350;
  const dies: { x: number; y: number }[] = [];
  for (let i = -6; i < 6; i++) for (let j = -5; j < 5; j++) {
    const x = cx1 + i * (dw + 1.5), y = cy + j * (dh + 1.5);
    const corners = [[x, y], [x + dw, y], [x, y + dh], [x + dw, y + dh]];
    if (corners.every(([a, b]) => (a - cx1) ** 2 + (b - cy) ** 2 < (R - 3) ** 2)) dies.push({ x: +x.toFixed(1), y: +y.toFixed(1) });
  }
  const hi = dies.reduce((a, d) => (Math.abs(d.x - cx1) + Math.abs(d.y - cy) < Math.abs(a.x - cx1) + Math.abs(a.y - cy) ? d : a), dies[0]);
  const sq = +(215 * MM).toFixed(1);
  const zx = 482, zy = 52, T = 50, G = 12; // zoom panel tiles
  const tile = (r: number, c: number) => ({ x: zx + 14 + c * (T + G), y: zy + 14 + r * (T + G) });
  const dead = { r: 1, c: 1 };
  return (
    <Svg w={680} h={340} label="Left: a 300 mm wafer diced into about 60 GPU-size dies, one highlighted as an H100-class die of about 814 square millimetres. Middle: the same wafer with one 46,225 square millimetre square kept whole as the WSE-3. Right: a zoom showing a 3 by 3 patch of tiles, each a core with its own SRAM and a router, linked to four neighbours, with one defective tile routed around.">
      <Label x={cx1} y={50} size={13} tone="ink" bold>Normal: dice the wafer</Label>
      <circle cx={cx1} cy={cy} r={R} fill={palette.sunken} stroke={palette.line} strokeWidth={1.5} />
      {dies.map((d, i) => (
        <rect key={i} x={d.x} y={d.y} width={+dw.toFixed(1)} height={+dh.toFixed(1)} rx={1.5}
          fill={d === hi ? palette.clay : palette.card} fillOpacity={d === hi ? 0.6 : 1} stroke={d === hi ? palette.clay : palette.line} strokeWidth={d === hi ? 1.5 : 0.8} />
      ))}
      <Label x={cx1} y={cy + R + 22} size={12} tone="clay" bold>H100-class die ≈ 814 mm²</Label>
      <Label x={cx1} y={cy + R + 38} size={11}>{dies.length} dies from one 300 mm wafer</Label>

      <Label x={cx2} y={50} size={13} tone="ink" bold>Cerebras: keep it whole</Label>
      <circle cx={cx2} cy={cy} r={R} fill={palette.sunken} stroke={palette.line} strokeWidth={1.5} />
      <rect x={cx2 - sq / 2} y={cy - sq / 2} width={sq} height={sq} rx={3} fill={palette.clay} fillOpacity={0.16} stroke={palette.clay} strokeWidth={1.8} />
      <Label x={cx2} y={cy - 8} size={14} tone="ink" bold>WSE-3</Label>
      <Label x={cx2} y={cy + 10} size={12} tone="ink">46,225 mm²</Label>
      <Label x={cx2} y={cy + 26} size={11}>one chip, ≈ 21.5 cm a side</Label>
      <rect x={cx2 + 34} y={cy - 64} width={20} height={20} fill="none" stroke={palette.ink} strokeWidth={1.2} />
      <line x1={cx2 + 54} y1={cy - 64} x2={zx} y2={zy} stroke={palette.muted} strokeDasharray="3 3" />
      <line x1={cx2 + 54} y1={cy - 44} x2={zx} y2={zy + 210} stroke={palette.muted} strokeDasharray="3 3" />
      <Label x={cx2} y={cy + R + 22} size={12} tone="ink" bold>≈ 57× the area of one die</Label>
      <Label x={cx2} y={cy + R + 38} size={11}>≈ 900,000 cores, 44 GB SRAM</Label>

      <rect x={zx} y={zy} width={186} height={210} rx={12} fill={palette.card} stroke={palette.line} strokeWidth={1.5} />
      <Label x={zx + 93} y={zy - 10} size={12} tone="ink" bold>zoom: 2D mesh of tiles</Label>
      {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => {
        const { x, y } = tile(r, c);
        const bad = r === dead.r && c === dead.c;
        return (
          <g key={`${r}${c}`} opacity={bad ? 0.45 : 1}>
            <rect x={x} y={y} width={T} height={T} rx={5} fill={palette.sunken} stroke={palette.line} />
            <rect x={x + 5} y={y + 5} width={20} height={20} rx={3} fill={palette.clay} fillOpacity={0.6} />
            <rect x={x + 5} y={y + 29} width={40} height={11} rx={2} fill={palette.blue} fillOpacity={0.55} />
            <circle cx={x + 37} cy={y + 15} r={6} fill={palette.plum} fillOpacity={0.6} />
            {bad && <path d={`M${x + 4} ${y + 4} L${x + T - 4} ${y + T - 4} M${x + T - 4} ${y + 4} L${x + 4} ${y + T - 4}`} stroke={palette.ink} strokeWidth={2} />}
          </g>
        );
      }))}
      {[0, 1, 2].flatMap((r) => [0, 1].map((c) => {
        const a = tile(r, c), skip = r === dead.r;
        return <line key={`h${r}${c}`} x1={a.x + T + 1} y1={a.y + T / 2} x2={a.x + T + G - 1} y2={a.y + T / 2} stroke={palette.plum} strokeWidth={2} opacity={skip ? 0.25 : 1} />;
      }))}
      {[0, 1].flatMap((r) => [0, 1, 2].map((c) => {
        const a = tile(r, c), skip = c === dead.c;
        return <line key={`v${r}${c}`} x1={a.x + T / 2} y1={a.y + T + 1} x2={a.x + T / 2} y2={a.y + T + G - 1} stroke={palette.plum} strokeWidth={2} opacity={skip ? 0.25 : 1} />;
      }))}
      {(() => {
        const a = tile(1, 0), b = tile(1, 2);
        const yTop = tile(0, 0).y + T + G / 2;
        return <path d={`M${a.x + T} ${a.y + 8} C${a.x + T + 6} ${yTop} ${b.x - 6} ${yTop} ${b.x} ${b.y + 8}`} fill="none" stroke={palette.ochre} strokeWidth={2} strokeDasharray="5 3" />;
      })()}
      <Label x={zx + 93} y={zy + 228} size={11} tone="ochre" bold>defect: routed around</Label>
      <Swatch x={482} y={312} tone="clay">core</Swatch>
      <Swatch x={540} y={312} tone="blue">SRAM</Swatch>
      <Swatch x={604} y={312} tone="plum">router</Swatch>
    </Svg>
  );
}

/** 3. Groq's slices: data moves one column per cycle on a compiler-made timetable. */
const GROQ_COLS: [string, string, Tone][] = [
  ["MEM", "SRAM", "blue"], ["VXM", "vector", "clay"], ["MXM", "matrix", "clay"], ["SXM", "switch", "plum"],
  ["MXM", "matrix", "clay"], ["VXM", "vector", "clay"], ["MEM", "SRAM", "blue"],
];
function GroqSlices() {
  const [t, setT] = useState(0);
  const X0 = 40, CW = 82, Y0 = 62, H = 150;
  const cx = (i: number) => X0 + i * CW + CW / 2;
  return (
    <div>
      <Svg w={660} h={318} label="The GroqChip as vertical slices: memory, vector, matrix, switch, matrix, vector, memory. Instructions flow down each slice in a fixed order; data streams across the slices one hop per cycle, so the compiler knows where each value is on every cycle.">
        <Label x={330} y={18} size={12} tone="ink" bold>instructions issued in a fixed, compiler-chosen order</Label>
        {GROQ_COLS.map(([n, sub, tone], i) => (
          <g key={i}>
            <Arrow x1={cx(i)} y1={28} x2={cx(i)} y2={Y0 - 2} />
            <rect x={X0 + i * CW + 3} y={Y0} width={CW - 6} height={H} rx={6} fill={palette[tone]} fillOpacity={0.13} stroke={palette[tone]} strokeWidth={1.4} />
            <Label x={cx(i)} y={Y0 + 22} size={13} tone="ink" bold>{n}</Label>
            <Label x={cx(i)} y={Y0 + 38} size={11}>{sub}</Label>
          </g>
        ))}
        <Arrow x1={X0 + 8} y1={Y0 + 78} x2={X0 + 7 * CW - 8} y2={Y0 + 78} tone="clay" />
        <Arrow x1={X0 + 7 * CW - 8} y1={Y0 + 128} x2={X0 + 8} y2={Y0 + 128} tone="clay" />
        <Label x={330} y={Y0 + 106} size={11} tone="clay">data streams east / west, one hop per cycle</Label>
        {GROQ_COLS.map((_, i) => i !== t && <circle key={i} cx={cx(i)} cy={Y0 + 78} r={5} fill={palette.clay} fillOpacity={0.18} />)}
        <motion.circle initial={false} animate={{ cx: cx(t) }} cy={Y0 + 78} r={10} fill={palette.clay} stroke={palette.ink} strokeWidth={1.2} transition={{ duration: 0.35 }} />
        <line x1={X0} y1={244} x2={X0 + 7 * CW} y2={244} stroke={palette.line} />
        {GROQ_COLS.map((_, i) => (
          <g key={i}>
            <line x1={cx(i)} y1={238} x2={cx(i)} y2={250} stroke={i === t ? palette.clay : palette.line} strokeWidth={i === t ? 2.5 : 1} />
            <Label x={cx(i)} y={266} size={12} tone={i === t ? "clay" : "muted"} bold={i === t}>{i === 0 ? "t" : `t+${i}`}</Label>
          </g>
        ))}
        <Label x={X0} y={234} anchor="start" size={11}>clock</Label>
        <Label x={330} y={300} size={12} tone="ink">no caches, no arbitration: the compiler knows where every value is on every cycle</Label>
      </Svg>
      <div className="mt-2">
        <Slider label="Cycle" value={t} min={0} max={6} onChange={setT} format={(v) => (v === 0 ? "t" : `t + ${v}`)} />
      </div>
    </div>
  );
}

/** 4. An RDU checkerboard with one decoder layer mapped as a pipeline, and the memory ladder that feeds it. */
const RDU_STAGES = ["QKV matmul", "attention", "out proj", "MLP up", "MLP down"];
const RDU_PATH: [number, number][] = [[0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [1, 5], [1, 4], [1, 3], [1, 2], [1, 1]];
function RduCheckerboard() {
  const X0 = 24, Y0 = 34, T = 44, PITCH = 50;
  const onPath = (r: number, k: number) => RDU_PATH.findIndex(([a, b]) => a === r && b === k);
  const ladder: [string, string, number, Tone][] = [
    ["SRAM 520 MB", "on chip, fastest", 120, "sage"],
    ["HBM 64 GB", "≈ 1.8 TB/s", 260, "blue"],
    ["DDR up to 1.5 TB", "≈ 200 GB/s, slowest", 400, "ochre"],
  ];
  return (
    <Svg w={660} h={390} label="A 4 by 8 checkerboard of PCU compute tiles and PMU memory tiles. A path through ten tiles runs one decoder layer as a pipeline: QKV matmul, attention, output projection, MLP up, MLP down. Below, the memory ladder: 520 MB SRAM, 64 GB HBM at about 1.8 TB/s, up to 1.5 TB DDR at about 200 GB/s.">
      <Label x={X0} y={20} anchor="start" size={12} tone="ink" bold>one SN40L-style grid (a small patch of it)</Label>
      {Array.from({ length: 4 }).flatMap((_, r) => Array.from({ length: 8 }).map((_, k) => {
        const pcu = (r + k) % 2 === 0;
        const tone: Tone = pcu ? "clay" : "blue";
        const p = onPath(r, k);
        return (
          <g key={`${r}${k}`}>
            <rect x={X0 + k * PITCH} y={Y0 + r * PITCH} width={T} height={T} rx={6} fill={palette[tone]} fillOpacity={p >= 0 ? 0.45 : 0.14}
              stroke={p >= 0 ? palette.ink : palette[tone]} strokeWidth={p >= 0 ? 1.6 : 1} />
            <Label x={X0 + k * PITCH + T / 2} y={Y0 + r * PITCH + T / 2 + 4} size={11} tone={p >= 0 ? "ink" : "muted"} bold={p >= 0}>
              {p >= 0 ? String(Math.floor(p / 2) + 1) : pcu ? "PCU" : "PMU"}
            </Label>
          </g>
        );
      }))}
      <Label x={440} y={48} anchor="start" size={12} tone="ink" bold>one decoder layer, one pipeline</Label>
      {RDU_STAGES.map((s, i) => (
        <g key={s}>
          <circle cx={450} cy={70 + i * 24} r={9} fill={palette.card} stroke={palette.ink} />
          <Label x={450} y={74 + i * 24} size={11} tone="ink" bold>{String(i + 1)}</Label>
          <Label x={466} y={74 + i * 24} anchor="start" size={12} tone="ink">{s}</Label>
        </g>
      ))}
      <Swatch x={440} y={210} tone="clay">PCU: compute</Swatch>
      <Swatch x={540} y={210} tone="blue">PMU: SRAM</Swatch>
      <Label x={440} y={232} anchor="start" size={11}>each stage: compute + memory tile</Label>
      <Label x={X0} y={262} anchor="start" size={12} tone="ink" bold>memory ladder per socket (bar length ~ log capacity)</Label>
      {ladder.map(([n, s, w, tone], i) => (
        <g key={n}>
          <rect x={X0} y={274 + i * 36} width={w} height={26} rx={5} fill={palette[tone]} fillOpacity={0.2} stroke={palette[tone]} />
          <Label x={X0 + 10} y={291 + i * 36} anchor="start" size={12} tone="ink" bold>{n}</Label>
          <Label x={X0 + w + 10} y={291 + i * 36} anchor="start" size={11}>{s}</Label>
        </g>
      ))}
      <Arrow x1={600} y1={360} x2={600} y2={240} />
      <Label x={608} y={300} anchor="start" size={11}>feeds</Label>
    </Svg>
  );
}

/** 5. Two goals: per-user speed (x) and throughput per dollar (y). Qualitative. */
function SpeedVsThroughput() {
  const X0 = 80, X1 = 620, Y0 = 40, Y1 = 270;
  const lx = (v: number) => +(X0 + ((Math.log10(v) - Math.log10(30)) / 2) * (X1 - X0)).toFixed(1);
  const clouds: { x: number; y: number; rx: number; ry: number; tone: Tone; label: string; dy: number }[] = [
    { x: 50, y: 80, rx: 50, ry: 26, tone: "blue", label: "GPU, large batch", dy: -34 },
    { x: 150, y: 222, rx: 46, ry: 22, tone: "blue", label: "GPU, batch 1", dy: 38 },
    { x: 1500, y: 160, rx: 70, ry: 30, tone: "clay", label: "SRAM spatial chips", dy: -40 },
  ];
  return (
    <Svg w={660} h={330} label="Illustrative scatter: x axis is tokens per second per user on a log scale from 30 to 3,000, y axis is total tokens per second per dollar. GPUs at large batch sit at low per-user speed and high throughput per dollar, GPUs at batch 1 at moderate speed and low throughput, SRAM spatial chips far right at moderate throughput.">
      <line x1={X0} y1={Y1} x2={X1} y2={Y1} stroke={palette.line} strokeWidth={1.5} />
      <line x1={X0} y1={Y1} x2={X0} y2={Y0 - 10} stroke={palette.line} strokeWidth={1.5} />
      {[30, 100, 300, 1000, 3000].map((v) => (
        <g key={v}>
          <line x1={lx(v)} y1={Y1} x2={lx(v)} y2={Y1 + 5} stroke={palette.line} />
          <Label x={lx(v)} y={Y1 + 19} size={11}>{v.toLocaleString("en-US")}</Label>
        </g>
      ))}
      <Label x={(X0 + X1) / 2} y={Y1 + 40} size={12} tone="ink">tokens per second per user (log scale) →</Label>
      <text x={34} y={(Y0 + Y1) / 2} transform={`rotate(-90 34 ${(Y0 + Y1) / 2})`} textAnchor="middle" fontSize={12} fill={palette.ink}>throughput per dollar →</text>
      {clouds.map((c) => (
        <g key={c.label}>
          <ellipse cx={lx(c.x)} cy={c.y} rx={c.rx} ry={c.ry} fill={palette[c.tone]} fillOpacity={0.2} stroke={palette[c.tone]} strokeWidth={1.5} />
          <Label x={lx(c.x)} y={c.y + c.dy} size={12} tone="ink" bold>{c.label}</Label>
        </g>
      ))}
      <Arrow x1={lx(140)} y1={196} x2={lx(60)} y2={110} tone="blue" />
      <Label x={lx(120) + 22} y={150} anchor="start" size={11} tone="blue">batching trades per-user speed</Label>
      <Label x={lx(120) + 22} y={165} anchor="start" size={11} tone="blue">for throughput</Label>
      <Label x={X1} y={Y0 - 14} anchor="end" size={11}>illustrative positions, not measurements</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter ended with a limit: when only a few tokens share each weight, no choice of what stays still can save you from reading
        every weight from memory. So here is a bolder question. What if the weights never left the chip at all?
      </p>
      <p>
        Take Llama 3 8B in BF16 on one H100, the running example from Part B. Every new token at batch size 1 has to read all 16 GB of weights from HBM.
        At 3.35 TB/s that takes about 4.8 ms, so no matter how clever the software, one user can get at most about 210 tokens per second. In 2024
        Cerebras announced that its system served the same model at about <strong>1,800 tokens per second</strong> for a single user, in full 16-bit
        precision. That is roughly nine times faster than the H100&apos;s memory ceiling.
      </p>
      <p>
        This is not a trick. It comes from a different way of building a chip, called <strong>spatial</strong> computing: instead of one processor
        doing step after step and fetching weights from far-away memory, the model is laid out across the silicon, each piece of hardware keeps its own
        slice of the weights right beside it, and data flows from one piece to the next. In this chapter you will work out by hand why that helps, then
        meet three companies that took the idea in three different directions (Cerebras, Groq and SambaNova), and finally see the bill: capacity, and
        the KV cache.
      </p>

      <h2>Programs in time, programs in space</h2>
      <p>
        Recall from <em>How a computer works</em> and <em>Memory hierarchy and the von Neumann bottleneck</em> how a normal processor runs a program: it fetches an
        instruction, fetches the data, computes, writes the result back, and moves on. A GPU does the same thing on a grand scale. As you saw in
        <em> One decode step on a GPU, kernel by kernel</em>, a transformer layer becomes a sequence of kernels (a matrix multiply, then a norm, then attention, then another
        matrix multiply), and between kernels the intermediate tensors usually go out to HBM and come back. The same silicon is reused over and over,
        one operation after another. We can call this a program <strong>in time</strong>.
      </p>
      <p>
        A spatial chip turns this sideways. Each operation in the graph gets its <em>own</em> patch of hardware, and the patches are wired together in
        the order of the graph. Data enters at one end and leaves at the other, like goods on a conveyor belt. Nothing is written back to a big shared
        memory in between. That is a program <strong>in space</strong>. You already know a small version: the systolic array in
        <em> How a systolic array computes</em> is a spatial design for one matrix multiply. Spatial chips apply the same idea to whole layers, or the whole model.
      </p>
      <Analogy title="One chef, or an assembly line">
        In the kitchen picture from Part A, a GPU is a superb chef with a huge team who cooks one recipe step for every order, puts the half-finished
        plates back in the walk-in pantry, then fetches them again for the next step. A spatial chip is an assembly line: station 1 chops, station 2 fries,
        station 3 plates, and each station keeps its own ingredients on its own shelf. A plate never goes back to the pantry. The analogy breaks in one
        important place: a real assembly line can only cook what it was laid out for. Changing the menu (a new model) means rebuilding the line,
        which on these chips is the compiler&apos;s job.
      </Analogy>

      <h3>A worked example: three operations, four tokens</h3>
      <p>
        Take a tiny graph with three steps per token: <strong>A</strong> (a matrix multiply), <strong>B</strong> (add a bias) and <strong>C</strong> (apply
        ReLU). Assume each step takes 1 time unit on its hardware, and that moving a result to or from off-chip memory costs 2 units. Four tokens
        arrive together.
      </p>
      <p>
        <strong>In time (GPU style):</strong> run kernel A for all four tokens, write the result to memory (2), read it back (2), run B, write (2), read (2), run C.
        Ignoring the parallelism inside each kernel, that is 3 compute units plus 8 units of memory traffic, about <strong>11 units</strong>, and most of it is waiting.
      </p>
      <p>
        <strong>In space:</strong> A, B and C each have their own station, wired in a row. Token 1 enters A at time 1, moves to B at time 2 and to C at
        time 3. Meanwhile token 2 follows one step behind:
      </p>
      <DataTable
        head={["Time", "Station A (matmul)", "Station B (bias)", "Station C (ReLU)", "Finished"]}
        rows={[
          ["1", "token 1", "·", "·", "–"],
          ["2", "token 2", "token 1", "·", "–"],
          ["3", "token 3", "token 2", "token 1", "token 1"],
          ["4", "token 4", "token 3", "token 2", "token 2"],
          ["5", "·", "token 4", "token 3", "token 3"],
          ["6", "·", "·", "token 4", "token 4"],
        ]}
      />
      <p>
        All four are done after <strong>6 units</strong>, and none of them touched off-chip memory. Once the line is full (time 3 and 4), every station is busy
        every step. This is the <em>pipelining</em> you met in <em>Doing many things at once</em>, done with whole operations instead of instruction stages.
        Two things made it work: each station had its weights and its input right beside it, and results moved directly to the next station.
      </p>
      <Figure title="Spread over space, the memory trips vanish" caption="Notice that the ochre memory trips, which make up most of the GPU's 11 units, simply disappear on the right: each station has its weights beside it and hands its result straight to the next.">
        <TimeVsSpace />
      </Figure>

      <h2>Why keeping weights on chip changes everything</h2>
      <p>
        The worked example hid the real win. For decode, the costly part is not the intermediate activations but the <strong>weights</strong>: from
        <em> Why decode is memory-bound</em>, each token must touch every weight once, and a GPU has to stream them all from HBM every step. If the weights
        already sit in SRAM next to the arithmetic units, that stream never happens. The speed limit becomes how fast each little SRAM can feed its
        neighbouring compute, and because there are hundreds of thousands of little SRAMs working at once, their <em>total</em> bandwidth is enormous.
      </p>
      <p>
        The rule from <em>Why decode is memory-bound</em> still applies; only the numbers change. At batch 1, the time to make one token is roughly
      </p>
      <Tex block>{"t_{\\text{token}} \\approx \\frac{\\text{bytes of weights read}}{\\text{memory bandwidth}}"}</Tex>
      <p>
        and the vendor numbers differ by orders of magnitude:
      </p>
      <DataTable
        head={["Chip", "Fast memory", "Capacity per chip", "Bandwidth to that memory"]}
        rows={[
          ["NVIDIA H100 SXM", "HBM3 (off-die)", "80 GB", "3.35 TB/s"],
          ["Cerebras WSE-3", "SRAM spread over the wafer", "44 GB", "21 PB/s (aggregate)"],
          ["GroqChip", "SRAM on the die", "230 MB", "about 80 TB/s"],
          ["SambaNova SN40L", "SRAM + HBM + DDR tiers", "520 MB / 64 GB / up to 1.5 TB", "HBM about 1.8 TB/s"],
        ]}
      />
      <p>
        Cerebras&apos;s 21 PB/s is about 6,000 times an H100&apos;s HBM (Cerebras quotes about 7,000× against 3 TB/s). Groq&apos;s on-die bandwidth is about 24 times
        an H100&apos;s. But look at the capacity column: Groq holds 230 <em>megabytes</em> per chip, about 350 times less than an H100. That single
        trade, bandwidth for capacity, is the theme of this chapter.
      </p>
      <Picture title="The core picture">
        A spatial chip is a city of tiny workshops, each with its own small storeroom of weights. Tokens travel the streets from workshop to workshop.
        Nobody drives to the giant warehouse out of town (HBM) for every token, so the city is very fast, but the storerooms are small, so a big model
        needs a very big city.
      </Picture>

      <h2>Cerebras: make the whole wafer one chip</h2>
      <p>
        Chips are made on round silicon wafers about 300 mm across, which are normally cut into dozens or hundreds of separate dies. An H100 die is about 814 mm².
        Cerebras does not cut the wafer. It keeps the largest square that fits as a single chip, the <strong>Wafer-Scale Engine</strong>. The third
        generation, WSE-3 (2024), measures 46,225 mm² (about 21.5 cm on a side) and, according to Cerebras, holds:
      </p>
      <ul>
        <li>4 trillion transistors on TSMC&apos;s 5 nm process,</li>
        <li>about 900,000 small AI cores, each with its own local SRAM and a router to its neighbours,</li>
        <li>44 GB of SRAM in total, with 21 PB/s of aggregate memory bandwidth,</li>
        <li>a peak of 125 PFLOP/s of AI compute (a vendor peak; Cerebras counts sparse arithmetic in this figure).</li>
      </ul>
      <p>
        The cores form a 2D mesh: each one talks directly to its four neighbours over on-wafer wires. Data moving across the wafer never leaves
        silicon, which is why communication is cheap. A CS-3 system packages one wafer with its power delivery and water cooling.
      </p>
      <Picture3D scene="wafer" title="A chip the size of a dinner plate" caption="Everything here is drawn to the same scale. Compare the big square with the normal GPU die beside it." />
      <Figure title="One chip as big as a wafer" caption="Notice the scale: the WSE-3 square is about as big as all the usable dies of a normal wafer put together, and every tiny core in it has its own SRAM, so a defect costs one tile, not the chip.">
        <WaferScale />
      </Figure>
      <h3>The yield problem</h3>
      <p>
        Every wafer has a few manufacturing defects. When a wafer is diced, a defect only kills the die it lands on. On a wafer-scale chip, a single
        defect could kill the whole thing. Cerebras&apos;s answer is redundancy: the cores are tiny, spare cores are built in, and the mesh is configured
        after testing to route around broken ones. Because each core is small, a defect costs a tiny fraction of the chip.
      </p>
      <h3>Running a model bigger than one wafer</h3>
      <p>
        44 GB is a lot of SRAM but not a lot of memory. Worked example with Llama 3.1 70B in 16-bit: 70.6 billion weights × 2 bytes ≈ 141 GB, and
        141 ÷ 44 ≈ 3.2, so you need <strong>four wafers</strong> just for the weights. Cerebras says 70B-class models &ldquo;fit on as few as four systems&rdquo;, split
        at layer boundaries: the first wafer holds roughly the first quarter of the layers, the next wafer the next quarter, and so on. A token&apos;s
        activations (only about 16 KB at <Tex>{"d_{\\text{model}} = 8192"}</Tex> in BF16) hop from wafer to wafer, which is cheap. At launch in August 2024, Cerebras
        reported about 450 tokens per second per user on this model, and later announcements claimed several times more after software improvements.
      </p>
      <p>
        For training, where the weights, gradients and optimizer state are far too big for SRAM, Cerebras uses the opposite mode, <strong>weight
        streaming</strong>: weights live in an external memory box (offered from 1.5 TB up to 1.2 PB) and are streamed onto the wafer layer by layer, while
        activations stay on the wafer. That is fine for training&apos;s huge batches, where each weight is used many times once it arrives, but it would
        throw away the bandwidth advantage at batch 1, which is why inference keeps the weights resident.
      </p>

      <h2>Groq: a chip where the compiler knows every cycle</h2>
      <p>
        Groq takes a different road. Its chip, originally called the Tensor Streaming Processor and now marketed as the <strong>LPU</strong> (language
        processing unit), is a normal-size die. The GroqChip has 230 MB of SRAM, runs at 900 MHz, and peaks at 750 TOPS INT8 and 188 TFLOP/s FP16
        (Groq and Argonne documentation). Its unusual part is not its size but its <strong>determinism</strong>.
      </p>
      <p>
        A GPU is full of hardware that decides things at run time: caches that may hit or miss, warp schedulers that pick which warp runs next,
        memory controllers that reorder requests. All of that makes the exact timing of any instruction unpredictable. As you saw in
        <em> Occupancy and divergence</em>, the GPU copes by keeping many warps in flight and hiding the delays. The GroqChip removes this machinery.
        There are no caches and no dynamic scheduling. The chip is organized as vertical <strong>slices</strong> of one kind each (memory, vector math,
        matrix math, data switching), and data streams horizontally across them, one hop per cycle, while instructions flow down each slice in
        lockstep.
      </p>
      <Figure title="The compiler knows where every value is" caption="Drag the cycle. Notice that the data value lands on a known column at every tick: the compiler fills in this grid of space (columns) by time (cycles) before the program runs.">
        <GroqSlices />
      </Figure>
      <p>
        Because every operation takes a known number of cycles, the compiler can plan the whole program ahead of time, cycle by cycle, like a train
        timetable. Groq extends this to many chips: the links between chips are also scheduled in advance, so a group of chips behaves like one big
        deterministic machine. The practical results are very low latency and almost no <Term tip="Tail latency: the slowest requests, often measured as the 99th percentile (p99). A system can have a good average but a bad tail.">tail latency</Term>:
        the same request takes the same time every run.
      </p>
      <h3>The cost: hundreds of chips</h3>
      <p>
        Now do the capacity arithmetic. Llama 3.1 70B in 16-bit is about 141 GB. At 230 MB per chip that is 141,000 ÷ 230 ≈ <strong>614 chips</strong>,
        before any KV cache, or roughly 300 in 8-bit. Groq has publicly described running Llama 2 70B across 576 chips (eight racks of 72). The weights are
        cut into thin slices across all those chips, and each token sweeps through them as a deterministic pipeline. That is a lot of silicon, power
        and floor space for one copy of a model; the design pays off only if those hundreds of chips stay busy, which means pipelining many requests
        through them.
      </p>
      <Callout kind="note" title="Industry note">
        In December 2025 NVIDIA agreed to license Groq&apos;s inference technology and hire several of its leaders, in a deal reported at about
        $20 billion. Whatever happens to the products, the ideas in this section (static scheduling, SRAM-resident weights) are now part of the
        mainstream conversation.
      </Callout>

      <h2>SambaNova: reconfigurable dataflow with a memory ladder</h2>
      <p>
        SambaNova&apos;s chip is the <strong>RDU</strong>, reconfigurable dataflow unit. Its fourth generation, the SN40L (described in the 2024 paper
        &ldquo;SambaNova SN40L: Scaling the AI Memory Wall with Dataflow and Composition of Experts&rdquo;), has two 5 nm dies per socket containing 1,040
        <strong> PCUs</strong> (pattern compute units: small SIMD and systolic-style engines) and 1,040 <strong>PMUs</strong> (pattern memory units: SRAM
        scratchpads with their own address logic), laid out as a checkerboard and joined by a programmable on-chip network. Peak BF16 compute is 638 TFLOP/s.
      </p>
      <p>
        The compiler takes a whole chunk of the graph (for example an entire decoder layer: projections, attention, MLP) and maps it onto the grid
        as one pipeline, exactly like stations A, B and C in the worked example. This is the operator fusion you met in <em>Models as computational graphs</em>,
        taken to the extreme: one &ldquo;kernel&rdquo; can span hundreds of operations. The paper reports 2× to 13× speedups from this fusion
        over running the same operations unfused.
      </p>
      <Figure title="One layer runs as one pipeline" caption="Notice that one whole decoder layer runs as a single pipeline across ten tiles, each stage pairing compute with its own SRAM, while the slower, larger tiers below feed it.">
        <RduCheckerboard />
      </Figure>
      <p>
        SambaNova does not try to keep everything in SRAM. Each socket has a three-level <strong>memory ladder</strong>: 520 MB of on-chip SRAM, 64 GB of
        HBM (about 1.8 TB/s) and up to 1.5 TB of plain DDR memory (about 200 GB/s). The idea, which the company calls <em>Composition of Experts</em>,
        is to keep many models (or many fine-tuned variants) parked in the cheap DDR tier and copy the one you need into HBM when a request
        arrives. The paper reports that switching models this way is about 15 to 31 times faster than on DGX systems, which must copy from host memory.
        It also reports, for an eight- or sixteen-socket system, Llama 3.1 70B at about 457 output tokens per second per user and Llama 3.1 405B at about 129.
      </p>

      <h2>Comparing the three</h2>
      <DataTable
        head={["", "Cerebras WSE-3", "Groq LPU", "SambaNova SN40L"]}
        rows={[
          ["Basic idea", "One wafer-size chip, 2D mesh of tiny cores", "Deterministic slices, compiler schedules every cycle", "Reconfigurable compute/memory tiles running fused pipelines"],
          ["Where weights live for inference", "On-wafer SRAM (44 GB per wafer)", "On-chip SRAM (230 MB per chip)", "HBM (64 GB) with SRAM staging; DDR for parked models"],
          ["Chips for Llama 3.1 70B, 16-bit", "≈ 4 wafers", "≈ 600 chips", "8–16 sockets in public results"],
          ["Main strength", "Huge bandwidth per user", "Predictable, low latency", "Fusion, many models per node"],
          ["Main constraint", "Wafer cost, power, cooling; capacity", "Capacity per chip; chip count", "HBM bandwidth like a GPU's; mapping complexity"],
        ]}
      />
      <Quiz
        q={<>A model has 30 GB of weights (16-bit). Which design can hold one complete copy on a single chip, with all weights read from SRAM?</>}
        choices={[<>GroqChip</>, <>Cerebras WSE-3</>, <>SambaNova SN40L, from its SRAM</>, <>None of them</>]}
        answer={1}
        explain={<>Only the wafer has enough SRAM: 44 GB ≥ 30 GB. A GroqChip holds 0.23 GB, so you would need about 130 of them. The SN40L&apos;s SRAM is 0.52 GB;
          it would keep the weights in its 64 GB HBM tier instead, which runs at HBM speed, not SRAM speed.</>}
      />

      <h2>The bill: capacity, and the KV cache</h2>
      <p>
        So far we have counted only weights. Recall from <em>The KV cache</em> that every user also needs memory for their keys and values, and that it
        grows with context. For Llama 3 70B in FP16 that is about 320 KiB per token. Eight users with 8,000 tokens of context each need
        8 × 8,192 × 320 KiB ≈ 21 GB, about half a wafer or about 90 extra GroqChips. A GPU stores the KV cache in its large HBM; an SRAM-only design must spend
        precious SRAM, or extra chips, on it. This is why spatial chips look best at small batches and moderate contexts, and why long-context,
        many-user serving pushes them towards more chips or towards a slower memory tier.
      </p>
      <p>
        Use the calculator below to feel the trade. It shows how many chips you need just to <em>hold</em> the model plus its KV cache, and a rough
        idealised memory time per token: if the weights are split evenly over that many chips and every chip reads its own slice at the same time, how long does that read take?
      </p>
      <Figure title="Long contexts need many small-memory chips" caption="Drag the model size and the context. Notice how the Groq chip count explodes with context, while the memory time per token on the SRAM chips stays in microseconds instead of milliseconds. The KV cache is scaled from Llama 3 70B (320 KiB per token in FP16) in proportion to parameter count: an approximation. Capacities and bandwidths are vendor figures.">
        <FitCalc />
      </Figure>
      <p>
        Read the last column carefully. On a GPU the weight read is milliseconds per token, so it <em>is</em> the speed limit. On the SRAM machines it
        shrinks to microseconds, because each chip holds only a small slice and reads it at SRAM speed. Memory stops being the bottleneck, and other things
        take over: the hops between chips, the pipeline through the layers, and the arithmetic. That is why measured speeds (hundreds to a few
        thousand tokens per second per user) are far below what this column suggests, yet still several times faster per user than a GPU.
      </p>
      <Callout kind="idea" title="The one-sentence summary">
        Spatial chips beat the memory wall by keeping weights in SRAM right beside the arithmetic and streaming activations between neighbours, which
        buys very high tokens per second per user; the price is capacity, so big models and long contexts need many chips, and everything depends on a
        compiler that can lay the model out well.
      </Callout>

      <h2>Where they win, where GPUs win</h2>
      <p>
        Recall from <em>Latency, throughput and cost</em> that &ldquo;fast&rdquo; can mean two things. <strong>Per-user speed</strong> (tokens per second for one
        stream) is what a chat user or an agent waiting on a long chain of calls feels. <strong>Throughput per dollar</strong> (tokens per second for the
        whole machine, divided by its cost) is what the bill reflects. A GPU at large batch reads its weights once and uses them for hundreds of users;
        from <em>Why batching works</em>, batching moves it towards the compute roof. Spatial chips need less batching to be efficient on bandwidth,
        but they need many more chips to hold a model.
      </p>
      <Figure title="Each side wins at something different" caption="Notice that the two chip families win on different axes: GPUs climb towards throughput per dollar by batching, SRAM spatial chips push far right on speed per user. Positions are illustrative.">
        <SpeedVsThroughput />
      </Figure>
      <p>
        Some practical points to weigh:
      </p>
      <ul>
        <li><strong>Model support.</strong> Each new architecture (a new attention variant, a new MoE router) needs compiler work before it runs well. GPUs get new models on day one.</li>
        <li><strong>Precision.</strong> SRAM is expensive, so these chips are pushed hard towards low-bit weights, which interacts with the accuracy questions from <em>Quantization basics</em>.</li>
        <li><strong>How you buy them.</strong> Most people use these chips as a cloud API rather than buying hardware, so the comparison is often price per million tokens and speed, not chips.</li>
      </ul>
      <Callout kind="warn" title="Treat headline numbers carefully">
        Tokens-per-second claims depend on the model, precision, prompt length, batch size and number of chips. Peak FLOP/s figures may count sparsity.
        Our bandwidth-over-bytes bound ignores compute, inter-chip links and pipeline bubbles. Compare like with like.
      </Callout>
      <Quiz
        q={<>A company serves a 70B model to thousands of users with short prompts and does not care much about per-user speed beyond reading speed (about 20 tokens/s). Which hardware argument is strongest?</>}
        choices={[
          <>Spatial SRAM chips, because their bandwidth per chip is far higher</>,
          <>GPUs with large batches, because many users share each weight read and HBM holds the KV cache cheaply</>,
          <>It makes no difference, since decode is memory-bound on all hardware</>,
        ]}
        answer={1}
        explain={<>When per-user speed is not the goal, the GPU&apos;s weakness at batch 1 does not matter. Large batches amortise each weight read across many users,
          and 80–192 GB of HBM per GPU holds a lot of KV cache. The spatial chips&apos; headline advantage is per-user speed, which this customer does not need.</>}
      />

      <h2>What the picture leaves out</h2>
      <p>
        The architectures here are simplified. Real Cerebras cores also have compute for sparse data, Groq&apos;s chips also have a host interface and
        chip-to-chip links that need their own schedule, and SambaNova&apos;s compiler decides how much of a layer to fuse based on how many tiles it has.
        All three depend on the same thing you will study in the lesson <em>Laying a layer out on a chip</em>: choosing how to lay a
        computation out over hardware. A short taste of what that looks like from the user&apos;s side, for a hosted spatial-chip API (they generally
        offer the same OpenAI-style interface as GPU services):
      </p>
      <Code title="Using a hosted spatial-chip service looks like any other API">{`from openai import OpenAI

# Base URL and model name are placeholders: each provider documents its own.
client = OpenAI(base_url="https://api.example-spatial-cloud.com/v1", api_key="...")
reply = client.chat.completions.create(
    model="llama-3.3-70b",
    messages=[{"role": "user", "content": "Explain systolic arrays in one line."}],
)
print(reply.choices[0].message.content)`}</Code>
      <p>
        The hardware is radical, but to most developers it is a URL. Its differences show up as speed, price, context limits and which models are on the menu.
      </p>

      <Recap items={[
        <>A GPU runs a model <em>in time</em>, one kernel after another, streaming weights from HBM; a spatial chip lays the model out <em>in space</em> and pipelines data between neighbouring units.</>,
        <>Keeping weights in SRAM beside the arithmetic removes the weight stream that makes GPU decode memory-bound, so per-user speed can be many times higher.</>,
        <>Cerebras keeps a whole wafer as one chip (44 GB SRAM, 21 PB/s); a 70B model in 16-bit needs about four wafers.</>,
        <>Groq removes caches and run-time scheduling so the compiler plans every cycle; 230 MB per chip means hundreds of chips per large model.</>,
        <>SambaNova fuses whole layers into pipelines on a grid of compute and memory tiles and adds an SRAM / HBM / DDR ladder to hold many models.</>,
        <>The price of all of them is capacity: weights plus KV cache decide the chip count, and GPUs still win on throughput per dollar at large batch.</>,
      ]} />
      <p>
        You now know the main ways to arrange numbers on a chip: hold one kind still in a grid, or spread the whole model over the silicon.
      </p>
      <p>
        Next: <em>AMD Instinct and ROCm</em>, because the next lesson looks at the chips you can rent or buy today, starting with the one closest to what you know.
      </p>
    </>
  );
}
