"use client";
import { useState, type ReactNode } from "react";
import {
  Callout, Figure, Code, DataTable, Slider, Stats, Choice, Tex, Analogy, Picture, Recap, Quiz, Term, Svg, Arrow, Label, palette, type Tone,
} from "@/components/kit";

/* ----------------------------------------------------------------------------
 * Widget 1: a chain of k elementwise ops over a [tokens x 4096] BF16 tensor,
 * run as k kernels or as one fused kernel. H100 SXM: 3.35 TB/s peak HBM.
 * Launch cost per kernel is illustrative (a few microseconds).
 * ------------------------------------------------------------------------- */
const HIDDEN = 4096;
const BW = 3.35e12;
const LAUNCH_US = 4;

function fmtBytes(b: number): string {
  if (b >= 1024 ** 3) return `${(b / 1024 ** 3).toFixed(2)} GiB`;
  if (b >= 1024 ** 2) return `${(b / 1024 ** 2).toFixed(1)} MiB`;
  return `${(b / 1024).toFixed(0)} KiB`;
}
function fmtUs(us: number): string {
  return us >= 1000 ? `${(us / 1000).toFixed(2)} ms` : us >= 10 ? `${us.toFixed(0)} µs` : `${us.toFixed(1)} µs`;
}

function FusionCalc() {
  const [k, setK] = useState(4);
  const [logT, setLogT] = useState(12); // tokens = 2^logT
  const [mode, setMode] = useState<"unfused" | "fused">("unfused");
  const tokens = Math.pow(2, logT);
  const tensor = tokens * HIDDEN * 2;
  const kernels = mode === "fused" ? 1 : k;
  const bytes = mode === "fused" ? 2 * tensor : 2 * k * tensor;
  const memUs = (bytes / BW) * 1e6;
  const launchUs = kernels * LAUNCH_US;
  const total = memUs + launchUs;
  const otherBytes = mode === "fused" ? 2 * k * tensor : 2 * tensor;
  const otherTotal = (otherBytes / BW) * 1e6 + (mode === "fused" ? k : 1) * LAUNCH_US;
  const speedup = mode === "fused" ? otherTotal / total : total / otherTotal;
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "unfused", label: `${k} separate kernels` }, { value: "fused", label: "One fused kernel" }]} />
      <div className="mt-3 space-y-2">
        <Slider label="Elementwise ops in the chain" value={k} min={2} max={8} onChange={setK} />
        <Slider label="Tokens in the batch" value={logT} min={0} max={14} onChange={setLogT} format={(v) => Math.pow(2, v).toLocaleString("en-US")} />
      </div>
      <Stats items={[
        ["One tensor", fmtBytes(tensor)],
        ["HBM traffic", fmtBytes(bytes)],
        ["Time moving bytes", fmtUs(memUs)],
        [`Launch cost, ${kernels} kernel${kernels > 1 ? "s" : ""}`, fmtUs(launchUs)],
        ["Total", fmtUs(total)],
        ["Fused is faster by", `${speedup.toFixed(1)}×`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Each unfused op reads one tensor and writes one; the fused kernel reads once and writes once. Hidden size 4096, BF16, peak H100 bandwidth of 3.35 TB/s (real kernels reach somewhat less).
        The {LAUNCH_US} µs per kernel for launch and the gap between kernels is illustrative.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * Widget 2: wave quantization and tile reuse for a GEMM on 132 SMs (H100 SXM).
 * Simplification: one output tile per SM at a time.
 * ------------------------------------------------------------------------- */
const SMS = 132;
const TILES: { value: string; label: string; bm: number; bn: number }[] = [
  { value: "64x64", label: "64 × 64", bm: 64, bn: 64 },
  { value: "128x128", label: "128 × 128", bm: 128, bn: 128 },
  { value: "128x256", label: "128 × 256", bm: 128, bn: 256 },
  { value: "16x128", label: "16 × 128", bm: 16, bn: 128 },
];

function WaveCalc() {
  const [t, setT] = useState("128x128");
  const [m, setM] = useState(4096);
  const [n, setN] = useState(4096);
  const tile = TILES.find((x) => x.value === t)!;
  const tm = Math.ceil(m / tile.bm), tn = Math.ceil(n / tile.bn);
  const tiles = tm * tn;
  const waves = tiles / SMS;
  const smUtil = tiles / (Math.ceil(waves) * SMS);
  const rowUse = m / (tm * tile.bm);
  const colUse = n / (tn * tile.bn);
  const intensity = (tile.bm * tile.bn) / (tile.bm + tile.bn); // FLOP per byte of A/B loaded, BF16
  const eff = smUtil * rowUse * colUse;
  return (
    <div>
      <Choice value={t} onChange={setT} label="Tile (BLOCK_M × BLOCK_N)" options={TILES.map((x) => ({ value: x.value, label: x.label }))} />
      <div className="mt-3 space-y-2">
        <Slider label="M (rows of the output: tokens in the batch)" value={m} min={16} max={8192} step={16} onChange={setM} />
        <Slider label="N (columns of the output)" value={n} min={256} max={16384} step={256} onChange={setN} />
      </div>
      <Stats items={[
        ["Output tiles", tiles.toLocaleString("en-US")],
        ["Waves over 132 SMs", waves.toFixed(2)],
        ["SM slots used", `${Math.round(smUtil * 100)}%`],
        ["Tile area holding real data", `${Math.round(rowUse * colUse * 100)}%`],
        ["Reuse: FLOP per byte loaded", intensity.toFixed(0)],
        ["Useful fraction of the work", `${Math.round(eff * 100)}%`],
      ]} />
      <p className="mt-3 font-sans text-xs text-muted">
        Simplified model: each of the 132 SMs works on one output tile at a time, so the GEMM runs in ceil(tiles / 132) waves. &ldquo;FLOP per byte loaded&rdquo; is BM·BN / (BM + BN) for BF16 inputs, a measure of how much
        each loaded byte is reused (bigger tiles reuse more). It ignores K, pipelining and the fact that small tiles can share an SM.
      </p>
    </div>
  );
}

const TRITON_TUNE = `@triton.autotune(
    configs=[
        triton.Config({"BLOCK_M": 128, "BLOCK_N": 256, "BLOCK_K": 64}, num_warps=8, num_stages=3),
        triton.Config({"BLOCK_M": 128, "BLOCK_N": 128, "BLOCK_K": 64}, num_warps=4, num_stages=4),
        triton.Config({"BLOCK_M": 64,  "BLOCK_N": 128, "BLOCK_K": 32}, num_warps=4, num_stages=4),
        triton.Config({"BLOCK_M": 16,  "BLOCK_N": 128, "BLOCK_K": 128}, num_warps=4, num_stages=5),
    ],
    key=["M", "N", "K"],        # re-tune whenever the shape changes; cache per shape
)
@triton.jit
def matmul_kernel(a_ptr, b_ptr, c_ptr, M, N, K, ...,
                  BLOCK_M: tl.constexpr, BLOCK_N: tl.constexpr, BLOCK_K: tl.constexpr):
    ...`;

/* ----------------------------------------------------------------------------
 * Static figures.
 * ------------------------------------------------------------------------- */

/* Four kinds of fusion: one panel per kind, each with a kernel box over HBM. */
function KindPanel({ x, n, title, tag, children }: { x: number; n: number; title: string; tag: string; children: ReactNode }) {
  return (
    <g>
      <Label x={x + 80} y={22} size={12} tone="ink" bold>{`${n}. ${title}`}</Label>
      <rect x={x + 10} y={34} width={140} height={140} rx={12} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
      {children}
      <Arrow x1={x + 50} y1={206} x2={x + 50} y2={178} tone="ochre" />
      <Arrow x1={x + 110} y1={176} x2={x + 110} y2={204} tone="ochre" />
      <Label x={x + 44} y={195} anchor="end" size={11}>read</Label>
      <Label x={x + 116} y={195} anchor="start" size={11}>write</Label>
      <rect x={x + 4} y={206} width={152} height={22} rx={5} fill={palette.ochre} fillOpacity={0.22} stroke={palette.ochre} />
      <Label x={x + 80} y={221} size={11} tone="ink">HBM</Label>
      <Label x={x + 80} y={248} size={11}>{tag}</Label>
    </g>
  );
}

function VText({ x, y, children }: { x: number; y: number; children: string }) {
  return <text x={x} y={y + 4} transform={`rotate(-90 ${x} ${y})`} textAnchor="middle" fontSize={11} fontWeight={600} fill={palette.ink}>{children}</text>;
}

function FusionKinds() {
  const px = (i: number) => 10 + i * 170;
  return (
    <Svg w={690} h={300} label="Four kinds of fusion side by side: elementwise chain, reduction, epilogue and prologue, and algorithmic fusion of attention">
      <KindPanel x={px(0)} n={1} title="Elementwise chain" tag="every compiler, easily">
        {["+b", "act", "×s", "+r"].map((t, k) => (
          <g key={t}>
            <circle cx={px(0) + 80 + (k - 1.5) * 32} cy={84} r={14} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} strokeWidth={1.5} />
            <Label x={px(0) + 80 + (k - 1.5) * 32} y={88} size={11} tone="ink">{t}</Label>
          </g>
        ))}
        <Label x={px(0) + 80} y={132} size={11}>each value stays</Label>
        <Label x={px(0) + 80} y={146} size={11}>in a register</Label>
      </KindPanel>
      <KindPanel x={px(1)} n={2} title="Reduction" tag="every compiler, with care">
        {Array.from({ length: 6 }).map((_, k) => (
          <g key={k}>
            <rect x={px(1) + 21 + k * 20} y={46} width={18} height={14} rx={3} fill={palette.blue} fillOpacity={0.35} stroke={palette.blue} />
            <rect x={px(1) + 21 + k * 20} y={112} width={18} height={14} rx={3} fill={palette.sage} fillOpacity={0.35} stroke={palette.sage} />
          </g>
        ))}
        <Label x={px(1) + 80} y={93} size={20} tone="ink" bold>Σ</Label>
        <Label x={px(1) + 100} y={92} size={11} anchor="start">→ scale</Label>
        <Label x={px(1) + 80} y={148} size={11}>one row = 8 KiB</Label>
        <Label x={px(1) + 80} y={162} size={11}>stays on chip</Label>
      </KindPanel>
      <KindPanel x={px(2)} n={3} title="Epilogue / prologue" tag="left: prologue · right: epilogue">
        <rect x={px(2) + 16} y={44} width={26} height={122} rx={5} fill={palette.blue} fillOpacity={0.2} stroke={palette.blue} />
        <VText x={px(2) + 29} y={105}>dequant INT4</VText>
        <rect x={px(2) + 47} y={44} width={66} height={122} rx={6} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} />
        <Label x={px(2) + 80} y={109} size={12} tone="ink" bold>matmul</Label>
        <rect x={px(2) + 118} y={44} width={26} height={122} rx={5} fill={palette.sage} fillOpacity={0.2} stroke={palette.sage} />
        <VText x={px(2) + 131} y={105}>+bias, GELU, cast</VText>
      </KindPanel>
      <KindPanel x={px(3)} n={4} title="Algorithmic" tag="humans first">
        {["QKᵀ", "softmax", "· V"].map((t, k) => (
          <g key={t}>
            <rect x={px(3) + 35} y={42 + k * 36} width={90} height={24} rx={6} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} />
            <Label x={px(3) + 80} y={58 + k * 36} size={12} tone="ink">{t}</Label>
            {k < 2 && <Arrow x1={px(3) + 80} y1={67 + k * 36} x2={px(3) + 80} y2={77 + k * 36} />}
          </g>
        ))}
        <Label x={px(3) + 80} y={160} size={11} tone="clay" bold>★ needs online softmax</Label>
      </KindPanel>
      <Arrow x1={20} y1={268} x2={672} y2={268} />
      <Label x={20} y={288} anchor="start" size={11}>found automatically</Label>
      <Label x={345} y={288} size={11} tone="ink">harder for a compiler to find on its own</Label>
      <Label x={672} y={288} anchor="end" size={11}>needed a new algorithm</Label>
    </Svg>
  );
}

/* A decoder block cut into fusion groups. */
const BLOCK_OPS: { n: string; t: Tone; g: number }[] = [
  { n: "RMSNorm", t: "sage", g: 0 },
  { n: "QKV matmul", t: "clay", g: 1 }, { n: "RoPE", t: "sage", g: 1 },
  { n: "attention", t: "plum", g: 2 },
  { n: "O matmul", t: "clay", g: 3 }, { n: "residual add", t: "sage", g: 3 }, { n: "RMSNorm", t: "sage", g: 3 },
  { n: "gate/up matmul", t: "clay", g: 4 }, { n: "SiLU · mul", t: "sage", g: 4 },
  { n: "down matmul", t: "clay", g: 5 }, { n: "residual add", t: "sage", g: 5 },
];
const GROUP_TEXT = [
  ["kernel 1 · RMSNorm", "(or folded into the QKV prologue)"],
  ["kernel 2 · QKV matmul", "+ RoPE in its epilogue"],
  ["kernel 3 · attention", "hand-written (FlashAttention)"],
  ["kernel 4 · O matmul", "+ residual add + RMSNorm"],
  ["kernel 5 · gate/up matmul", "+ SiLU · mul in its epilogue"],
  ["kernel 6 · down matmul", "+ residual add"],
];

function FusionPartition() {
  const ys: number[] = [];
  BLOCK_OPS.forEach((o, i) => ys.push(i === 0 ? 34 : ys[i - 1] + (o.g === BLOCK_OPS[i - 1].g ? 38 : 56)));
  const NX = 190, NW = 170, NH = 24;
  const groups = GROUP_TEXT.map((_, g) => {
    const idx = BLOCK_OPS.map((o, i) => (o.g === g ? i : -1)).filter((i) => i >= 0);
    return { top: ys[idx[0]] - 7, bot: ys[idx[idx.length - 1]] + NH + 7 };
  });
  const bounds = [groups[0].top - 12, ...groups.slice(1).map((g, i) => (groups[i].bot + g.top) / 2), groups[5].bot + 12];
  const H = groups[5].bot + 56;
  return (
    <Svg w={640} h={H} label="One decoder block as a column of eleven operators, outlined into six fusion groups; HBM is touched only between groups">
      <rect x={34} y={bounds[0] - 10} width={30} height={bounds[6] - bounds[0] + 20} rx={6} fill={palette.ochre} fillOpacity={0.2} stroke={palette.ochre} />
      <text x={49} y={(bounds[0] + bounds[6]) / 2} transform={`rotate(-90 49 ${(bounds[0] + bounds[6]) / 2})`} textAnchor="middle" fontSize={12} fontWeight={600} fill={palette.ink}>HBM</text>
      {groups.map((g, k) => (
        <g key={k}>
          <rect x={NX - 12} y={g.top} width={NW + 24} height={g.bot - g.top} rx={12} fill={k === 2 ? palette.plum : palette.sunken} fillOpacity={k === 2 ? 0.08 : 0.6}
            stroke={k === 2 ? palette.plum : palette.muted} strokeDasharray="5 4" strokeWidth={1.3} />
          <Label x={404} y={(g.top + g.bot) / 2 - 3} anchor="start" size={12} tone="ink" bold>{GROUP_TEXT[k][0]}</Label>
          <Label x={404} y={(g.top + g.bot) / 2 + 12} anchor="start" size={11}>{GROUP_TEXT[k][1]}</Label>
          {k === 2 && (
            <g>
              <path d={`M386,${(g.top + g.bot) / 2 - 4} v-4 a5,5 0 0 1 10,0 v4`} fill="none" stroke={palette.muted} strokeWidth={1.8} />
              <rect x={383} y={(g.top + g.bot) / 2 - 4} width={16} height={11} rx={2} fill={palette.muted} />
            </g>
          )}
        </g>
      ))}
      {bounds.map((b, k) => (
        <g key={k}>
          {k > 0 && <line x1={NX - 12} y1={b - 4} x2={70} y2={b - 4} stroke={palette.ochre} strokeWidth={1.8} markerEnd="url(#arrow)" />}
          {k < 6 && <line x1={66} y1={b + 4} x2={NX - 16} y2={b + 4} stroke={palette.ochre} strokeWidth={1.8} markerEnd="url(#arrow)" />}
        </g>
      ))}
      {BLOCK_OPS.map((o, i) => (
        <g key={i}>
          {i > 0 && <Arrow x1={NX + NW / 2} y1={ys[i - 1] + NH + 1} x2={NX + NW / 2} y2={ys[i] - 2} active={o.g === BLOCK_OPS[i - 1].g} />}
          <rect x={NX} y={ys[i]} width={NW} height={NH} rx={6} fill={palette[o.t]} fillOpacity={0.2} stroke={palette[o.t]} strokeWidth={1.4} />
          <Label x={NX + NW / 2} y={ys[i] + 16} size={12} tone="ink">{o.n}</Label>
        </g>
      ))}
      <Label x={70} y={H - 12} anchor="start" size={11}>ochre arrows: the only HBM round trips, one per group boundary</Label>
    </Svg>
  );
}

/* Tensor lifetimes: live memory per step, stacked. */
const LT_SIZE: Record<string, number> = { x: 64, xn: 64, gate: 224, up: 224, act: 224, down: 64, out: 64 };
const LT_TONE: Record<string, Tone> = { x: "blue", xn: "plum", gate: "ochre", up: "ochre", act: "clay", down: "sage", out: "sage" };
const ALIVE = [["x", "xn"], ["x", "xn", "gate"], ["x", "xn", "gate", "up"], ["x", "gate", "up", "act"], ["x", "act", "down"], ["x", "down", "out"]];
const ALIVE_FUSED = [["x", "xn"], ["x", "xn", "act"], ["x", "act", "down"], ["x", "down", "out"]];
const LT_BASE = 280, LT_K = 230 / 928;
const ly = (mib: number) => +(LT_BASE - mib * LT_K).toFixed(1);

function LiveColumn({ x, w, names, step, name }: { x: number; w: number; names: string[]; step: string; name: string }) {
  let acc = 0;
  return (
    <g>
      {names.map((n) => {
        const y0 = ly(acc + LT_SIZE[n]), h = +(LT_SIZE[n] * LT_K).toFixed(1);
        acc += LT_SIZE[n];
        return (
          <g key={n}>
            <rect x={x} y={y0} width={w} height={h - 1} rx={2} fill={palette[LT_TONE[n]]} fillOpacity={n === "up" ? 0.45 : 0.28} stroke={palette[LT_TONE[n]]} strokeWidth={1} />
            <Label x={x + w / 2} y={+(y0 + h / 2 + 4).toFixed(1)} size={11} tone="ink">{n}</Label>
          </g>
        );
      })}
      <Label x={x + w / 2} y={296} size={11} tone="ink" bold>{step}</Label>
      <Label x={x + w / 2} y={310} size={11}>{name}</Label>
    </g>
  );
}

function Lifetimes() {
  const main = ["norm", "gate", "up", "SiLU×up", "down", "add"];
  const fused = [["1", "norm"], ["2–4", "fused"], ["5", "down"], ["6", "add"]];
  return (
    <Svg w={660} h={320} label="Live memory at each of six steps of an MLP block, stacked by tensor; the peak is 736 MiB, and 352 MiB with a fused epilogue">
      <Label x={80} y={18} anchor="start" size={12} tone="ink" bold>Free each tensor after its last use</Label>
      <Label x={576} y={18} size={12} tone="ink" bold>Fused SiLU×up epilogue</Label>
      {[0, 352, 736, 928].map((v) => (
        <g key={v}>
          <line x1={76} x2={456} y1={ly(v)} y2={ly(v)} stroke={palette.line} strokeWidth={0.6} />
          <Label x={70} y={ly(v) + 4} anchor="end" size={11}>{v}</Label>
        </g>
      ))}
      <Label x={70} y={ly(928) - 14} anchor="end" size={11}>MiB</Label>
      <line x1={76} x2={456} y1={ly(928)} y2={ly(928)} stroke={palette.muted} strokeDasharray="4 4" />
      <Label x={80} y={ly(928) - 5} anchor="start" size={11}>one buffer per tensor, never reused: 928 MiB</Label>
      {ALIVE.map((a, i) => <LiveColumn key={i} x={82 + i * 62} w={54} names={a} step={`${i + 1}`} name={main[i]} />)}
      <line x1={76} x2={456} y1={ly(736)} y2={ly(736)} stroke={palette.clay} strokeWidth={1.8} strokeDasharray="6 4" />
      <Label x={456} y={ly(736) - 5} anchor="end" size={11} tone="clay" bold>peak 736 MiB</Label>
      <line x1={496} x2={656} y1={LT_BASE} y2={LT_BASE} stroke={palette.line} strokeWidth={0.6} />
      {ALIVE_FUSED.map((a, i) => <LiveColumn key={i} x={500 + i * 40} w={34} names={a} step={fused[i][0]} name={fused[i][1]} />)}
      <line x1={496} x2={656} y1={ly(352)} y2={ly(352)} stroke={palette.clay} strokeWidth={1.8} strokeDasharray="6 4" />
      <Label x={656} y={ly(352) - 5} anchor="end" size={11} tone="clay" bold>peak 352 MiB</Label>
    </Svg>
  );
}

/* Waves of tiles over 132 SMs. */
function SmGrid({ x, y, busy, cell = 14 }: { x: number; y: number; busy: number; cell?: number }) {
  return (
    <g>
      {Array.from({ length: 132 }).map((_, i) => (
        <rect key={i} x={x + (i % 12) * cell} y={y + Math.floor(i / 12) * cell} width={cell - 2} height={cell - 2} rx={2}
          fill={i < busy ? palette.clay : palette.sunken} fillOpacity={i < busy ? 0.6 : 1} stroke={palette.line} strokeWidth={0.6} />
      ))}
    </g>
  );
}

function WaveTiles() {
  return (
    <Svg w={660} h={250} label="Two grids of 132 SMs: 64 tiles leave 68 SMs idle, 128 tiles leave 4 idle; an inset shows a 128-row tile with only 16 real rows">
      <defs>
        <pattern id="fa-hatch" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1={0} y1={0} x2={0} y2={7} stroke={palette.muted} strokeWidth={2} strokeOpacity={0.45} />
        </pattern>
      </defs>
      <Label x={214} y={18} size={12} tone="ink" bold>2,048 × 1,024 output on 132 SMs</Label>
      <Label x={114} y={38} size={11} tone="ink">128 × 256 tiles: 64 tiles</Label>
      <SmGrid x={30} y={48} busy={64} />
      <Label x={114} y={222} size={12} tone="clay" bold>48% busy</Label>
      <Label x={114} y={238} size={11}>68 SMs idle</Label>
      <Label x={324} y={38} size={11} tone="ink">128 × 128 tiles: 128 tiles</Label>
      <SmGrid x={240} y={48} busy={128} />
      <Label x={324} y={222} size={12} tone="sage" bold>97% busy</Label>
      <Label x={324} y={238} size={11}>4 SMs idle</Label>
      <line x1={440} x2={440} y1={30} y2={240} stroke={palette.line} strokeWidth={0.8} />
      <Label x={556} y={18} size={12} tone="ink" bold>Decode: M = 16</Label>
      <Label x={556} y={38} size={11} tone="ink">one 128-row tile</Label>
      <rect x={500} y={48} width={112} height={154} rx={3} fill="url(#fa-hatch)" stroke={palette.line} />
      <rect x={500} y={48} width={112} height={19} rx={3} fill={palette.clay} fillOpacity={0.6} stroke={palette.clay} />
      <Label x={556} y={62} size={11} tone="ink">16 real rows</Label>
      <rect x={522} y={124} width={68} height={18} rx={4} fill={palette.card} />
      <Label x={556} y={137} size={11} tone="ink">padding</Label>
      <text x={488} y={125} transform="rotate(-90 488 125)" textAnchor="middle" fontSize={11} fill={palette.muted}>128 rows</text>
      <Label x={556} y={222} size={11} tone="clay" bold>M = 16: 87.5% of</Label>
      <Label x={556} y={238} size={11} tone="clay" bold>the tile is padding</Label>
    </Svg>
  );
}

/* One decode step as a kernel trace, before and after fusion. */
type TK = { w: number; c: boolean; n?: string };
const TRACE_LAYER: TK[] = [
  { w: 7, c: false }, { w: 38, c: true, n: "QKV" }, { w: 7, c: false }, { w: 48, c: true, n: "attn" }, { w: 30, c: true, n: "O" },
  { w: 7, c: false }, { w: 56, c: true, n: "gate/up" }, { w: 7, c: false }, { w: 44, c: true, n: "down" }, { w: 7, c: false },
];
const TRACE = [...TRACE_LAYER, ...TRACE_LAYER.slice(0, 5)];

function TraceRow({ y, before }: { y: number; before: boolean }) {
  let x = 40;
  const out: ReactNode[] = [];
  TRACE.forEach((k, i) => {
    if (k.c) {
      out.push(
        <g key={i}>
          <rect x={x} y={y} width={k.w} height={28} rx={3} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
          <Label x={x + k.w / 2} y={y + 18} size={11} tone="ink">{k.n}</Label>
        </g>,
      );
      x += k.w + (before ? 4 : 2);
    } else if (before) {
      for (let j = 0; j < 3; j++) {
        out.push(<rect key={`${i}-${j}`} x={x} y={y} width={6} height={28} rx={2} fill={palette.sage} fillOpacity={0.6} stroke={palette.sage} />);
        x += 6 + 4;
      }
    } else {
      out.push(<rect key={i} x={x} y={y} width={k.w} height={28} rx={2} fill={palette.sage} fillOpacity={0.6} stroke={palette.sage} />);
      x += k.w + 2;
    }
  });
  return <g opacity={before ? 0.5 : 1}>{out}</g>;
}

function CompilerVsHand() {
  return (
    <Svg w={660} h={214} label="A decode step as a row of kernels: before fusion many narrow compiler kernels with gaps, after fusion few narrow ones between the wide hand-written kernels">
      <Label x={40} y={38} anchor="start" size={12} tone="ink" bold>Before fusion (eager)</Label>
      <TraceRow y={46} before />
      <Label x={40} y={108} anchor="start" size={12} tone="ink" bold>After fusion (torch.compile)</Label>
      <TraceRow y={116} before={false} />
      <line x1={456} x2={636} y1={130} y2={130} stroke={palette.muted} strokeDasharray="4 4" markerEnd="url(#arrow)" markerStart="url(#arrow)" />
      <Label x={546} y={124} size={11}>time saved</Label>
      <Arrow x1={40} y1={162} x2={640} y2={162} />
      <Label x={640} y={156} anchor="end" size={11}>time</Label>
      <rect x={40} y={176} width={12} height={12} rx={2} fill={palette.sage} fillOpacity={0.6} stroke={palette.sage} />
      <Label x={58} y={186} anchor="start" size={11}>compiler-generated glue: norms, RoPE, residuals, activations, casts</Label>
      <rect x={40} y={194} width={12} height={12} rx={2} fill={palette.clay} fillOpacity={0.5} stroke={palette.clay} />
      <Label x={58} y={204} anchor="start" size={11}>hand-written or library kernels: attention, GEMMs, MoE</Label>
    </Svg>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last chapter showed three ways to build a compiler. What do they all do to make a model faster, and how much does it help?
      </p>
      <p>
        Open a profile of an unoptimized PyTorch model on a GPU and you will see two kinds of kernel. A few big ones, the matrix multiplies and attention, do almost all the arithmetic. Then many small ones:
        add a bias, apply an activation, add the residual, normalise, cast to a lower precision. Each small kernel does almost no math, yet together they can take a large share of the time.
        Look at memory too and you will find intermediates that live for a microsecond holding hundreds of megabytes. And look at the big GEMM kernels: their tile sizes were chosen for some
        other shape than yours.
      </p>
      <p>
        These are the three places where ML compilers earn their keep. <strong>Fusion</strong> removes the trips to memory between small operations. <strong>Memory planning</strong> lets short-lived tensors
        share space. <strong>Autotuning</strong> picks the tile sizes by measuring rather than guessing. This chapter works through each one with real numbers, so that you can predict when a compiler will help
        and by how much.
      </p>

      <h2>Fusion: stop paying for the round trip</h2>
      <p>
        You met the idea in <em>Models as computational graphs</em>: an unfused elementwise kernel reads its whole input from HBM, does one cheap operation per element, and writes the whole result back, only for the
        next kernel to read it again. Recall from <em>The roofline model</em> that an operation doing about one FLOP per two bytes sits far below the H100&rsquo;s ridge of about 295 FLOP/byte, so its time is set
        entirely by bytes moved. Fewer bytes, less time.
      </p>
      <p>
        Here is the arithmetic for a real case. During prefill of 4,096 tokens in a model with hidden size 4,096, one activation tensor in BF16 is{" "}
        <Tex>{"4096 \\times 4096 \\times 2 = 32"}</Tex> MiB. Take a chain of four elementwise operations (say: add bias, apply an activation, multiply by a scale, add the residual). Unfused, that is four kernels,
        each reading one tensor and writing one: <Tex>{"8 \\times 32 = 256"}</Tex> MiB of traffic, about 80 µs at 3.35 TB/s. Fused, one kernel reads once, keeps each value in a register through all four
        operations, and writes once: 64 MiB, about 20 µs. Four times less traffic, four times faster.
      </p>

      <Figure title="Fewer trips when steps are joined" caption="Drag the number of ops and the number of tokens, and switch between separate and fused kernels. At 4,096 tokens the time is all bytes, and fusing k ops saves about k×. Now drag tokens down to 1 (a decode step): the tensor is only 8 KiB, the bytes cost almost nothing, and the saving comes from launching one kernel instead of k.">
        <FusionCalc />
      </Figure>

      <p>
        That second regime matters for LLM serving. In decode, the activations are tiny, so each small kernel costs mostly its launch and the gap before the next one (recall <em>Launch overhead and CUDA graphs</em>).
        CUDA graphs shrink the launch cost but still run every kernel; fusion removes the kernels altogether. The two are complementary, which is why serving engines use both.
      </p>

      <h3>Four kinds of fusion</h3>
      <p>
        Not every fusion is a simple chain. Compilers distinguish a few patterns, in rough order of difficulty:
      </p>
      <DataTable
        head={["Kind", "Example", "What stays on chip", "Who does it"]}
        rows={[
          ["Elementwise chain (loop fusion)", "bias → GELU → scale → residual add", "each value, in a register", "every compiler, easily"],
          ["Reduction fusion", "RMSNorm, softmax: a row-wise sum feeding elementwise ops", "one row, in registers or shared memory", "every compiler, with care"],
          ["Epilogue / prologue fusion", "matmul then bias + activation + FP8 cast; or dequantize INT4 weights before the matmul", "the output tile (epilogue) or input tile (prologue)", "compilers with matmul templates; libraries like CUTLASS"],
          ["Algorithmic fusion", "attention as one kernel (FlashAttention)", "score tiles, with online softmax", "humans first; compilers only by pattern-matching to a hand kernel"],
        ]}
      />
      <p>
        Take <strong>RMSNorm</strong> as a worked reduction fusion. It computes <Tex>{"y = x \\,/\\, \\sqrt{\\operatorname{mean}(x^2) + \\epsilon} \\cdot g"}</Tex> for each row of 4,096 numbers. Written naively, that is five
        kernels: square, mean (a reduction), add ε and take the reciprocal square root, multiply, multiply by <Tex>{"g"}</Tex>. Counting full-tensor transfers: the square reads and writes (2), the mean reads (1, its output is tiny),
        the multiply reads <Tex>{"x"}</Tex> and writes (2), the multiply by <Tex>{"g"}</Tex> reads and writes (2): seven. A fused kernel gives each row to one thread block; the row is{" "}
        <Tex>{"4096 \\times 2 = 8"}</Tex> KiB, which fits easily on chip, so the block reads it once, reduces, scales, and writes once: two transfers, 3.5× less traffic.
      </p>
      <p>
        The <strong>epilogue</strong> case is the one that ties compilers to matmuls. A GEMM kernel finishes each output tile in registers; applying bias, activation and a cast right there, before the store, costs almost nothing.
        The <strong>prologue</strong> mirror image is how weight-only quantization gets its speed-up (recall <em>Running quantized models fast</em>): the INT4 weights are dequantized inside the matmul, never written out in BF16.
        And <strong>algorithmic</strong> fusion is where compilers stop: fusing attention required inventing online softmax (recall <em>FlashAttention</em>), a change to the math that no fusion pass would discover by itself.
      </p>

      <Figure title="From easy fusions to handmade ones" caption="Notice the trend from left to right: the first two patterns are found automatically, the epilogue needs matmul templates, and fusing attention took a new algorithm (online softmax). Every panel touches HBM only once in and once out.">
        <FusionKinds />
      </Figure>

      <h3>When fusing is a bad idea</h3>
      <p>
        If fusion only ever helped, a compiler would fuse the whole model into one kernel. It cannot, and the reasons are useful to know:
      </p>
      <ul>
        <li><strong>A value with several consumers.</strong> If a GELU output feeds three later operations, the compiler can either write it once and read it three times, or <em>recompute</em> the GELU inside each consumer.
          Recomputing a cheap elementwise op is usually a win (compute is nearly free in a memory-bound kernel). Recomputing a matmul never is.</li>
        <li><strong>Incompatible iteration shapes.</strong> A matmul is computed tile by tile over a 2-D output; a softmax wants whole rows; a transpose wants columns. Fusing them means one kernel must
          walk the data in a way that suits both, and often there is none.</li>
        <li><strong>Register and shared-memory pressure.</strong> Every operation added to a kernel can add live values. Past a point, the kernel needs more registers per thread, fewer warps fit on each SM
          (recall <em>Occupancy and divergence</em>), latency hiding suffers, or values spill to slow memory. A fused kernel can be slower than two unfused ones.</li>
        <li><strong>Global dependencies.</strong> Top-k over a vocabulary, sorting, or anything that needs the complete result of one operation before the next can start, cannot be streamed tile by tile.</li>
      </ul>
      <p>
        So a compiler&rsquo;s fusion pass is a <em>partitioning</em> problem: cut the graph into groups, each group becoming one kernel, to minimise total bytes moved subject to these constraints. XLA and
        TorchInductor (the compiler inside PyTorch, which the next chapter opens up) both use rule-based heuristics with a simple cost model (bytes saved versus risk) rather than an exact search.
      </p>

      <Figure title="Memory is touched only between groups" caption="Notice that each dashed group becomes one kernel, and HBM is touched only where two groups meet. Attention stays a hand-written kernel that the compiler calls rather than generates.">
        <FusionPartition />
      </Figure>

      <Quiz
        q="A fused kernel combines a GEMM with a long chain of elementwise ops in its epilogue. After fusing, the kernel is slower than the unfused version. Which explanation is most plausible?"
        choices={[
          "Fusion always increases HBM traffic",
          "The extra live values raised register use per thread, fewer warps fit per SM, and the GEMM's main loop lost the latency hiding it depended on",
          "Elementwise ops cannot run on the same SM as a matmul",
          "The GPU ran out of HBM capacity",
        ]}
        answer={1}
        explain={<>Fusion saves traffic but costs registers. A GEMM main loop is tuned for a particular register budget and occupancy; a heavy epilogue can push register use past a threshold, so fewer warps fit,
          or values spill to local memory. Compilers guard against this with limits on what they fuse into a GEMM, and autotuning (below) catches the cases the heuristics miss.</>}
      />

      <h2>Memory planning: let short-lived tensors share space</h2>
      <p>
        Fusion reduces the bytes that <em>move</em>. Memory planning reduces the bytes that must <em>exist</em> at once. Every intermediate tensor is needed only from the moment its producer writes it to the moment
        its last consumer reads it: its <strong>lifetime</strong>. Two tensors whose lifetimes do not overlap can use the same memory. Because the compiler sees the whole graph and (with static shapes) every size,
        it can work out all lifetimes and give every tensor a fixed offset in one big arena before the model ever runs. This is register allocation, but for tensors of hundreds of megabytes.
      </p>

      <h3>Worked example: one MLP block during prefill</h3>
      <p>
        Take the MLP of Llama 3 8B (hidden size 4,096, FFN size 14,336) processing a prompt of 8,192 tokens in BF16. Its tensors are:
      </p>
      <DataTable
        head={["Tensor", "Produced by", "Shape", "Size"]}
        rows={[
          ["x", "(input: the residual stream)", "8192 × 4096", "64 MiB"],
          ["xn", "RMSNorm(x)", "8192 × 4096", "64 MiB"],
          ["gate", "xn · W_gate", "8192 × 14336", "224 MiB"],
          ["up", "xn · W_up", "8192 × 14336", "224 MiB"],
          ["act", "SiLU(gate) × up", "8192 × 14336", "224 MiB"],
          ["down", "act · W_down", "8192 × 4096", "64 MiB"],
          ["out", "x + down", "8192 × 4096", "64 MiB"],
        ]}
      />
      <p>
        Now step through the six operations and list what must be alive during each one (its inputs, its output, and anything a later step still needs, like <code>x</code> for the residual):
      </p>
      <DataTable
        head={["Step", "Alive during the step", "Total"]}
        rows={[
          ["1. RMSNorm", "x, xn", "128 MiB"],
          ["2. gate matmul", "x, xn, gate", "352 MiB"],
          ["3. up matmul", "x, xn, gate, up", "576 MiB"],
          ["4. SiLU × up", "x, gate, up, act  (xn is dead)", "736 MiB"],
          ["5. down matmul", "x, act, down  (gate, up dead)", "352 MiB"],
          ["6. residual add", "x, down, out  (act dead)", "192 MiB"],
        ]}
      />
      <p>
        Without planning, each tensor gets its own buffer and keeps it: <Tex>{"64 \\times 4 + 224 \\times 3 = 928"}</Tex> MiB. Freeing each tensor after its last use lowers the peak to the largest row above,
        736 MiB, during step 4. Two more compiler tricks push it further:
      </p>
      <DataTable
        head={["Strategy", "Peak memory", "Peak happens at"]}
        rows={[
          ["One buffer per tensor, never reused", "928 MiB", "the end"],
          ["Reuse a buffer once its tensor is dead", "736 MiB", "step 4"],
          ["… and write act in place over gate (elementwise, same shape)", "576 MiB", "step 3"],
          ["… and fuse SiLU × up into the matmul epilogue (gate and up never stored)", "352 MiB", "steps 2–5"],
        ]}
      />
      <p>
        Notice how fusion and planning work together: the fused epilogue does not just save traffic, it deletes two 224 MiB tensors from existence. Now multiply by depth. Llama 3 8B has 32 layers. A naive
        allocator that kept every layer&rsquo;s intermediates around would need <Tex>{"32 \\times 928 \\approx 29"}</Tex> GiB, nearly twice the 16 GB of weights. A planner sees that layer 2 can reuse layer 1&rsquo;s space,
        so one layer&rsquo;s peak, a few hundred MiB, covers the whole model.
      </p>

      <Figure title="Tensors that never meet can share space" caption="Notice that the peak (736 MiB at step 4) is set by which tensors overlap in time, not by the 928 MiB sum of all of them. Fusing SiLU × up into the matmul epilogue removes gate and up altogether, and the peak falls to 352 MiB.">
        <Lifetimes />
      </Figure>

      <p>
        How much does this matter for LLM inference? Weights and the KV cache are usually the big consumers, so activations look small, until the prompt gets long. Peak activation memory grows with the number of tokens
        in one forward pass, which is one reason serving engines cap it with <em>Chunked prefill and mixed batches</em>. On phones, every hundred MiB counts. And static plans have a second benefit: if every tensor has a fixed
        address, the whole forward pass can be captured as a CUDA graph and replayed with no allocator calls at all.
      </p>

      <h2>Autotuning: measure, don&rsquo;t guess</h2>
      <p>
        A compiler has now decided <em>which</em> kernels to generate. For each matmul-like kernel there remains a set of numbers that decide its speed: the tile sizes <code>BLOCK_M</code>, <code>BLOCK_N</code>,
        <code> BLOCK_K</code>, how many warps work on a tile, how many pipeline stages of asynchronous copies to keep in flight (recall <em>HBM controllers and async copy</em>), whether to split the K dimension across blocks.
        The best values depend on the exact shape and the exact chip, and they pull in opposite directions. The clearest example of the tension is tile size.
      </p>

      <h3>Why bigger tiles are not always better</h3>
      <p>
        From <em>Loop nests and tiling</em>: a bigger output tile reuses each loaded byte more. For a <Tex>{"B_M \\times B_N"}</Tex> tile in BF16, the work per byte loaded is about{" "}
        <Tex>{"B_M B_N / (B_M + B_N)"}</Tex> FLOP/byte: 32 for 64 × 64, 64 for 128 × 128, 85 for 128 × 256. So bigger tiles push a GEMM toward the compute roof.
      </p>
      <p>
        But an H100 SXM has 132 SMs, and the output is split into tiles that are dealt out to them in <strong>waves</strong>. Take a 2,048 × 1,024 output. With 128 × 256 tiles there are{" "}
        <Tex>{"16 \\times 4 = 64"}</Tex> tiles: one wave in which 68 of the 132 SMs sit idle, only 48% of the chip used. With 128 × 128 tiles there are 128 tiles, which keeps 97% busy. With 64 × 64 tiles, 512 tiles: 3.9 waves, 97% busy,
        but half the reuse of 128 × 128. Then shrink <Tex>{"M"}</Tex> to 16, a decode batch: a 128-row tile is now seven-eighths padding, which is why decode GEMMs use tiles with a small <code>BLOCK_M</code>, or split K to make more tiles.
        This last effect is called <Term tip="When the number of tiles is not a multiple of the number of SMs, the last wave runs partly empty, wasting a share of the chip.">wave quantization</Term>, and it is invisible until you count.
      </p>

      <Figure title="A bad size wastes the last wave" caption="Choose a tile and drag M and N. Start at 4,096 × 4,096 with 128 × 128 (about 7.8 waves, almost no waste). Set M = 2,048 and N = 1,024 and compare 128 × 256 with 128 × 128. Then drag M down to 16 and watch the tile area holding real data collapse unless you pick the 16 × 128 tile.">
        <WaveCalc />
      </Figure>

      <Figure title="The biggest tile is not always the fastest" caption="Notice that the bigger tile leaves half the chip idle on this shape, while the smaller tile keeps 97% busy, and that at M = 16 a 128-row tile is mostly padding. The best tile depends on the matrix shape, not only on the chip.">
        <WaveTiles />
      </Figure>

      <h3>The search loop</h3>
      <p>
        With several interacting choices, each tied to the shape, the reliable method is the one from TVM in the previous chapter: propose candidates, run them on the real device, keep the fastest, and remember it for that shape.
        Triton exposes this directly. You list candidate configurations and the arguments that define a shape; the first call with a new shape benchmarks every candidate and caches the winner:
      </p>
      <Code title="Triton's autotuner: candidates plus a cache key">{TRITON_TUNE}</Code>
      <p>
        The same loop appears everywhere, with different ways of keeping it cheap. cuBLAS mostly uses built-in heuristics to pick an algorithm and offers measured selection through cuBLASLt. XLA benchmarks
        candidate GEMM configurations when it compiles for a GPU. TVM&rsquo;s tuners use a learned cost model to discard most candidates before measuring. TorchInductor&rsquo;s <code>max-autotune</code> mode does it for the kernels
        it generates, which is covered in <em>torch.compile and Triton</em>.
      </p>
      <p>
        A back-of-envelope cost: a modest Triton search over 3 choices of <code>BLOCK_M</code>, 3 of <code>BLOCK_N</code>, 2 of <code>BLOCK_K</code>, 2 warp counts and 3 stage counts is 108 configurations.
        If each takes about a second to compile and a few milliseconds to benchmark, tuning one shape costs about two minutes. A model with 20 distinct GEMM shapes and 8 batch-size buckets has 160 shapes, more than five hours,
        which is why results are cached on disk, why searches are pruned, and why serving systems tune only for the shapes they will really see.
      </p>

      <Callout kind="warn" title="Autotuning pitfalls">
        A timing is only as good as the benchmark (recall <em>Benchmarking and MLPerf</em>): tune with warm-up, a flushed L2 cache, and clocks that match production, or the winner may lose in real use. Results are specific to the shape,
        the GPU model, and even the driver version, so a cache built on one machine can mislead on another. Split-K and different tile orders change the order of floating-point additions, so two configurations can differ in the last bits.
        And dynamic shapes multiply the work: every new shape is either another tuning run or a fall-back to a generic configuration.
      </Callout>

      <Analogy title="Fitting a suit">
        <p>
          A library kernel is a suit off the rack: cut for an average shape, wearable by everyone, perfect for no one. Autotuning is a tailor who has a dozen patterns, tries each one on <em>you</em>, and writes down
          which fitted best so the next suit is quick. It is worth it for clothes you wear every day (the GEMMs in every layer), not for a costume you wear once (a shape that appears once a day). Where it breaks: a tailor
          measures you once, but a GPU kernel can behave differently under a different load or temperature, so a good tuner measures under realistic conditions.
        </p>
      </Analogy>

      <h2>Where compilers win, and where they don&rsquo;t</h2>
      <p>
        Put the three together and you can predict a compiler&rsquo;s payoff. It wins big on the <strong>glue</strong>: chains of elementwise ops, normalizations, activations, casts, and epilogues on matmuls, which hand-writing would
        require a separate kernel for each combination. It wins on <strong>memory</strong> wherever shapes are known. It wins on <strong>matching kernels to shapes</strong> by tuning.
      </p>
      <p>
        It does not, today, beat the best hand-written kernels on the heavy hitters: attention, low-precision GEMMs on the newest tensor cores, grouped GEMMs for mixture-of-experts. Those depend on algorithmic changes
        (online softmax), on hardware features that compilers support late (warp specialization, TMA), or on months of expert tuning. So production LLM engines use a mix. vLLM, for example, runs the model through
        <code> torch.compile</code> to fuse the glue and captures CUDA graphs, while calling hand-written kernels for attention and for quantized GEMMs.
      </p>

      <Figure title="Joined kernels leave fewer gaps" caption="Notice that fusion shrinks the many narrow compiler kernels and the gaps between them, while the few wide kernels (attention, GEMMs) are the same before and after: those come from experts. The trace is schematic, not measured.">
        <CompilerVsHand />
      </Figure>

      <Picture>
        <p>
          Picture the forward pass as a delivery route. Fusion means making fewer trips to the warehouse (HBM): load once, do every job, return once. Memory planning means parking each van in a space that another van just left,
          so the car park (memory) can be small. Autotuning means test-driving a dozen routes for each delivery address and remembering the fastest. The compiler does all three automatically for the small, routine deliveries;
          the few huge deliveries still get a hand-planned route.
        </p>
      </Picture>

      <Quiz
        q="A decode step at batch size 1 runs 300 tiny kernels, each moving a few KiB. A teammate proposes fusing them down to 60 kernels. Roughly what speed-up should you expect on that part of the step, and why?"
        choices={[
          "None: the bytes moved are the same",
          "About 5×, because at these sizes each kernel's time is dominated by launch and gap overhead, not by bytes",
          "About 300×, because fusion removes all memory traffic",
          "It will be slower, because fused kernels use more registers",
        ]}
        answer={1}
        explain={<>With a few KiB per kernel, moving the bytes takes nanoseconds; each kernel costs a few microseconds of launch and gap. Going from 300 to 60 kernels removes about four-fifths of that overhead, so roughly 5×.
          CUDA graphs would cut the per-kernel overhead further; fusion and graphs stack.</>}
      />

      <Recap
        items={[
          <>Fusion keeps intermediates on chip: for memory-bound chains the speed-up tracks the cut in bytes (k ops: about k×), and at decode sizes it also removes launch overhead.</>,
          <>Fusion comes in four kinds (elementwise, reduction, epilogue/prologue, algorithmic); the last one, like FlashAttention, needed a new algorithm that compilers do not invent.</>,
          <>Fusion is limited by multiple consumers, mismatched iteration shapes, register pressure and global dependencies, so compilers partition the graph with heuristics.</>,
          <>Memory planning reuses buffers across non-overlapping lifetimes: one Llama 3 8B MLP block at 8,192 tokens drops from 928 MiB to 736, and to 352 MiB with in-place writes and epilogue fusion.</>,
          <>Autotuning measures candidate configurations per shape and caches the winner, because tile reuse and wave quantization pull in opposite directions and the balance depends on shape and chip.</>,
        ]}
      />
      <p>Next: <em>torch.compile and Triton</em>, how PyTorch packages graph capture, fusion and autotuning into one call, and how Triton lets you write the tile-level kernels yourself.</p>
    </>
  );
}
