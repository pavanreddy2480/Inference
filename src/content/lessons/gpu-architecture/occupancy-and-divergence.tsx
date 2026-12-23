"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Stepper, Svg, Label, Code, Slider, Choice, Stats, Tex, Term,
  Picture, Recap, Quiz, palette, type Tone,
} from "@/components/kit";

/* H100 (compute capability 9.0) per-SM limits, from NVIDIA's Hopper tuning guide and CUDA programming guide. */
const SM = { warps: 64, blocks: 32, regs: 65536, smemKB: 228, reservedKB: 1, regUnit: 256 };

function occupancy(threads: number, regs: number, smem: number) {
  const wb = Math.ceil(threads / 32);
  const regsPerWarp = Math.ceil((regs * 32) / SM.regUnit) * SM.regUnit;
  const byWarps = Math.floor(SM.warps / wb);
  const byRegs = Math.floor(Math.floor(SM.regs / regsPerWarp) / wb);
  const bySmem = Math.floor(SM.smemKB / (smem + SM.reservedKB));
  const limits = [
    { name: "Warp slots", v: byWarps },
    { name: "Registers", v: byRegs },
    { name: "Shared memory", v: bySmem },
    { name: "Block slots", v: SM.blocks },
  ];
  const blocks = Math.max(0, Math.min(...limits.map((l) => l.v)));
  return { wb, regsPerWarp, blocks, warps: blocks * wb, limits };
}

/* ----------------------------------------------------------------------------
 * 1. Occupancy calculator.
 * ------------------------------------------------------------------------- */
function OccupancyCalc() {
  const [threads, setThreads] = useState(256);
  const [regs, setRegs] = useState(64);
  const [smem, setSmem] = useState(16);
  const o = occupancy(threads, regs, smem);
  const minV = Math.min(...o.limits.map((l) => l.v));
  const use = [
    { name: "Warp slots", used: o.warps, cap: SM.warps, unit: "" },
    { name: "Registers", used: o.blocks * o.wb * o.regsPerWarp, cap: SM.regs, unit: "" },
    { name: "Shared memory", used: o.blocks * (smem + SM.reservedKB), cap: SM.smemKB, unit: " KB" },
    { name: "Block slots", used: o.blocks, cap: SM.blocks, unit: "" },
  ];
  const cw = 31, x0 = 120;
  return (
    <div>
      <Svg w={640} h={300} label="Sixty-four warp slots of one SM arranged by scheduler, filled by resident blocks, with bars showing how much of each resource is used">
        <Label x={20} y={16} anchor="start" size={12} bold tone="ink">64 warp slots (16 per scheduler)</Label>
        {Array.from({ length: 64 }).map((_, k) => {
          const sch = k % 4, slot = Math.floor(k / 4);
          const on = k < o.warps; const b = Math.floor(k / Math.max(1, o.wb));
          return (
            <motion.rect key={k} x={x0 + slot * cw} y={26 + sch * 26} width={cw - 4} height={20} rx={4} initial={false}
              animate={{ fill: on ? (b % 2 ? palette.sage : palette.teal) : palette.sunken, fillOpacity: on ? 0.55 : 1 }} stroke={palette.line} strokeWidth={0.8} />
          );
        })}
        {[0, 1, 2, 3].map((s) => <Label key={s} x={x0 - 8} y={40 + s * 26} anchor="end" size={11}>scheduler {s}</Label>)}
        {use.map((u, i) => {
          const f = Math.min(1, u.used / u.cap);
          const lim = o.limits[i].v === minV;
          const y = 146 + i * 36;
          return (
            <g key={u.name}>
              <Label x={x0 - 8} y={y + 14} anchor="end" size={12} tone={lim ? "clay" : "ink"} bold={lim}>{u.name}</Label>
              <rect x={x0} y={y} width={360} height={20} rx={5} fill={palette.sunken} />
              <motion.rect x={x0} y={y} height={20} rx={5} fill={lim ? palette.clay : palette.blue} fillOpacity={0.55} initial={false} animate={{ width: Math.max(1, f * 360) }} />
              <Label x={x0 + 370} y={y + 14} anchor="start" size={11}>{u.used.toLocaleString("en-US")}{u.unit} / {u.cap.toLocaleString("en-US")}{u.unit}{lim ? "  ← limit" : ""}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Threads per block" value={threads} min={32} max={1024} step={32} onChange={setThreads} />
        <Slider label="Registers / thread" value={regs} min={16} max={255} onChange={setRegs} />
        <Slider label="Shared mem / block" value={smem} min={0} max={227} onChange={setSmem} format={(v) => `${v} KB`} />
      </div>
      <Stats items={[["Blocks per SM", o.blocks], ["Resident warps", o.warps], ["Occupancy", `${((o.warps / 64) * 100).toFixed(0)}%`]]} />
      {o.blocks === 0 && <p className="mt-3 text-center text-sm font-medium text-clay">Not even one block fits: this launch would fail. Use fewer threads per block or fewer registers.</p>}
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 2. Waves and the tail.
 * ------------------------------------------------------------------------- */
function Waves() {
  const [g, setG] = useState(140);
  const [bps, setBps] = useState(1);
  const slots = 132 * bps;
  const waves = Math.ceil(g / slots);
  const eff = g / (waves * slots);
  const shown = Math.min(waves, 8);
  const W = 520, L = 90;
  return (
    <div>
      <Svg w={640} h={40 + shown * 28 + 20} label="Each row is one wave of blocks across all SMs; the last wave is often only partly full">
        <Label x={L} y={18} anchor="start" size={11}>{slots} block slots per wave (132 SMs × {bps})</Label>
        {Array.from({ length: shown }).map((_, w) => {
          const last = w === waves - 1;
          const fill = last ? (g - (waves - 1) * slots) / slots : 1;
          return (
            <g key={w}>
              <Label x={L - 8} y={44 + w * 28} anchor="end" size={11}>wave {w + 1}</Label>
              <rect x={L} y={28 + w * 28} width={W} height={22} rx={5} fill={palette.sunken} />
              <motion.rect x={L} y={28 + w * 28} height={22} rx={5} fill={last && fill < 1 ? palette.ochre : palette.sage} fillOpacity={0.6}
                initial={false} animate={{ width: Math.max(2, fill * W) }} />
              {last && fill < 1 && <Label x={L + fill * W + 6} y={44 + w * 28} anchor="start" size={11} tone="ochre" bold>{Math.round((1 - fill) * 132 * bps)} slots idle</Label>}
            </g>
          );
        })}
        {waves > shown && <Label x={L} y={40 + shown * 28 + 10} anchor="start" size={11}>… {waves - shown} more waves</Label>}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Blocks in the grid" value={g} min={1} max={1056} onChange={setG} />
        <Slider label="Blocks per SM" value={bps} min={1} max={4} onChange={setBps} />
      </div>
      <Stats items={[["Waves", waves], ["Slot use over the kernel", `${(eff * 100).toFixed(0)}%`], ["Time vs. perfect fit", `${(1 / eff).toFixed(2)}×`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 3. Achieved bandwidth vs occupancy (Little's law, from the previous chapter).
 * ------------------------------------------------------------------------- */
function OccVsBw() {
  const [warps, setWarps] = useState(16);
  const [mode, setMode] = useState<"f1" | "f4" | "v4">("f1");
  const per = { f1: 128, f4: 512, v4: 512 }[mode]; // bytes in flight per warp
  const need = 12.8 * 480;
  const f = (w: number) => Math.min(1, (w * per) / need);
  const W = 640, H = 250, L = 60, R = 20, T = 20, B = 46;
  const X = (w: number) => +(L + (w / 64) * (W - L - R)).toFixed(1);
  const Y = (v: number) => +(T + (1 - v) * (H - T - B)).toFixed(1);
  const path = (pp: number) => Array.from({ length: 65 }, (_, w) => `${w ? "L" : "M"} ${X(w)} ${Y(Math.min(1, (w * pp) / need))}`).join(" ");
  return (
    <div>
      <Choice value={mode} onChange={setMode} options={[{ value: "f1", label: "1 float per thread" }, { value: "f4", label: "4 independent floats" }, { value: "v4", label: "1 float4 load" }]} />
      <Svg w={W} h={H} label="Achieved fraction of HBM bandwidth as a function of resident warps per SM">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => <g key={v}><line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.3} /><Label x={L - 8} y={Y(v) + 4} anchor="end" size={11}>{v * 100}%</Label></g>)}
        {[0, 16, 32, 48, 64].map((w) => <Label key={w} x={X(w)} y={H - B + 16} size={11}>{w}</Label>)}
        <Label x={(L + W - R) / 2} y={H - 8} size={12} bold>resident warps per SM (occupancy = warps ÷ 64)</Label>
        <path d={path(128)} fill="none" stroke={palette.muted} strokeWidth={1.5} strokeDasharray="5 4" />
        <motion.path d={path(per)} fill="none" stroke={palette.ochre} strokeWidth={2.5} initial={false} animate={{ d: path(per) }} />
        <motion.circle r={7} fill={palette.clay} stroke="var(--card-strong)" strokeWidth={2} initial={false} animate={{ cx: X(warps), cy: Y(f(warps)) }} />
        <Label x={X(52)} y={Y(0.62)} size={11}>dashed: 1 float per thread</Label>
      </Svg>
      <div className="mt-3"><Slider label="Resident warps" value={warps} min={1} max={64} onChange={setWarps} /></div>
      <Stats items={[["Occupancy", `${((warps / 64) * 100).toFixed(0)}%`], ["Bytes in flight / SM", `${((warps * per) / 1024).toFixed(1)} KB`], ["Achieved bandwidth", `${(3.35 * f(warps)).toFixed(2)} TB/s`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 4. Divergence across a block of four warps.
 * ------------------------------------------------------------------------- */
function lcg(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const RAND = (() => { const r = lcg(11); return Array.from({ length: 128 }, () => r()); })();
const CONDS = [
  { id: "lane", label: "if (i % 2)", f: (i: number, _k: number) => i % 2 === 1 },
  { id: "warp", label: "if ((i / 32) % 2)", f: (i: number, _k: number) => Math.floor(i / 32) % 2 === 1 },
  { id: "lt", label: "if (i < k)", f: (i: number, k: number) => i < k },
  { id: "data", label: "if (x[i] > 0)", f: (i: number, _k: number) => RAND[i] > 0.5 },
];
function DivergenceGrid() {
  const [c, setC] = useState("lane");
  const [k, setK] = useState(80);
  const cond = CONDS.find((x) => x.id === c)!;
  const cw = 15, x0 = 70;
  const rows = [0, 1, 2, 3].map((w) => {
    const t = Array.from({ length: 32 }, (_, l) => cond.f(w * 32 + l, k));
    const n = t.filter(Boolean).length;
    return { t, n, passes: n === 0 || n === 32 ? 1 : 2 };
  });
  const passes = rows.reduce((a, r) => a + r.passes, 0);
  return (
    <div>
      <Choice value={c} onChange={setC} options={CONDS.map((x) => ({ value: x.id, label: <span className="font-mono text-xs">{x.label}</span> }))} />
      <Svg w={640} h={180} label="Four warps of 32 lanes; each lane coloured by which branch it takes; warps with mixed colours need two passes">
        {rows.map((r, w) => (
          <g key={w}>
            <Label x={x0 - 8} y={36 + w * 34} anchor="end" size={12} tone="ink" bold>warp {w}</Label>
            {r.t.map((on, l) => (
              <motion.rect key={l} x={x0 + l * cw} y={22 + w * 34} width={cw - 2} height={22} rx={3} initial={false}
                animate={{ fill: on ? palette.clay : palette.blue, fillOpacity: 0.55 }} />
            ))}
            <Label x={x0 + 32 * cw + 10} y={37 + w * 34} anchor="start" size={12} bold tone={r.passes > 1 ? "clay" : "sage"}>{r.passes > 1 ? "2 passes" : "1 pass"}</Label>
          </g>
        ))}
        <rect x={x0} y={162} width={12} height={12} rx={3} fill={palette.clay} fillOpacity={0.55} /><Label x={x0 + 18} y={172} anchor="start" size={11}>takes the if (A)</Label>
        <rect x={x0 + 140} y={162} width={12} height={12} rx={3} fill={palette.blue} fillOpacity={0.55} /><Label x={x0 + 158} y={172} anchor="start" size={11}>takes the else (B)</Label>
      </Svg>
      {c === "lt" && <div className="mt-2"><Slider label="k" value={k} min={0} max={128} onChange={setK} /></div>}
      <Stats items={[["Branch passes (4 warps)", `${passes} (best case 4)`], ["Lane utilisation in the branch", `${((4 / passes) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 5. Masks: step through one divergent if/else.
 * ------------------------------------------------------------------------- */
function MaskStepper() {
  const take = Array.from({ length: 32 }, (_, l) => RAND[l + 40] > 0.45);
  const steps = [
    { title: "Evaluate the condition", text: "All 32 lanes compute cond together. The result is a 32-bit mask: 1 for lanes that take the if." },
    { title: "Run A with the mask", text: "The warp issues A's instructions. Lanes with mask 0 are switched off: they occupy their slot in the datapath but write nothing." },
    { title: "Run B with the inverted mask", text: "Then the warp issues B's instructions for the other lanes. The two paths ran one after the other, so the branch cost A + B." },
    { title: "Reconverge", text: "After the if/else, all 32 lanes are active again and continue together. The compiler marks this reconvergence point." },
  ];
  const cw = 18, x0 = 66;
  return (
    <Stepper steps={steps} render={(s) => (
      <Svg w={640} h={180} label="A 32-lane warp, its branch mask, and which lanes are active in each pass">
        <Label x={x0 - 8} y={36} anchor="end" size={12} bold tone="ink">mask</Label>
        {take.map((t, l) => (
          <text key={l} x={x0 + l * cw + 8} y={36} textAnchor="middle" fontSize={12} fontFamily="var(--font-mono)" fill={s >= 0 ? palette.ink : palette.muted}>{t ? 1 : 0}</text>
        ))}
        {[{ name: "A", y: 54, on: (t: boolean) => t, tone: "clay" as Tone, active: s === 1 }, { name: "B", y: 92, on: (t: boolean) => !t, tone: "blue" as Tone, active: s === 2 }, { name: "after", y: 130, on: () => true, tone: "sage" as Tone, active: s === 3 }].map((row) => (
          <g key={row.name}>
            <Label x={x0 - 8} y={row.y + 18} anchor="end" size={12} bold tone={row.active ? "ink" : "muted"}>{row.name}</Label>
            {take.map((t, l) => (
              <motion.rect key={l} x={x0 + l * cw} y={row.y} width={cw - 3} height={26} rx={3} initial={false}
                animate={{ fill: palette[row.tone], fillOpacity: row.active ? (row.on(t) ? 0.65 : 0.06) : 0.08 }}
                stroke={row.active && row.on(t) ? palette[row.tone] : palette.line} strokeWidth={0.8} />
            ))}
          </g>
        ))}
        <Label x={320} y={174} size={11}>{s === 1 ? `${take.filter(Boolean).length} of 32 lanes active` : s === 2 ? `${take.filter((t) => !t).length} of 32 lanes active` : s === 3 ? "32 of 32 lanes active" : "mask computed; nothing run yet"}</Label>
      </Svg>
    )} />
  );
}

/* ----------------------------------------------------------------------------
 * 6. Loop divergence: uneven trip counts.
 * ------------------------------------------------------------------------- */
const LENS = (() => { const r = lcg(3); return Array.from({ length: 64 }, () => r()); })();
function LoopDivergence() {
  const [spread, setSpread] = useState(24);
  const [sorted, setSorted] = useState(false);
  const raw = LENS.map((u) => 4 + Math.round(Math.pow(u, 2) * spread));
  const lens = sorted ? raw.slice().sort((a, b) => a - b) : raw;
  const warpMax = [0, 1].map((w) => Math.max(...lens.slice(w * 32, w * 32 + 32)));
  const useful = lens.reduce((a, b) => a + b, 0);
  const paid = warpMax.reduce((a, m) => a + m * 32, 0);
  const maxAll = Math.max(...lens, 8);
  const cw = 9, x0 = 30, base = 170, sc = 140 / maxAll;
  return (
    <div>
      <Svg w={640} h={200} label="Sixty-four lanes in two warps, each bar the number of loop iterations that lane needs; each warp runs as long as its longest lane">
        {[0, 1].map((w) => (
          <g key={w}>
            <motion.rect x={x0 + w * 32 * cw + w * 14} width={32 * cw} rx={3} fill={palette.ochre} fillOpacity={0.12} initial={false}
              animate={{ y: base - warpMax[w] * sc, height: warpMax[w] * sc }} />
            <Label x={x0 + w * 32 * cw + w * 14 + 16 * cw} y={192} size={11}>warp {w}: runs {warpMax[w]} iterations</Label>
          </g>
        ))}
        {lens.map((n, i) => {
          const w = Math.floor(i / 32);
          return <motion.rect key={i} x={x0 + i * cw + w * 14} width={cw - 2} rx={1.5} fill={palette.clay} fillOpacity={0.65} initial={false} animate={{ y: base - n * sc, height: n * sc }} />;
        })}
        <Label x={634} y={20} anchor="end" size={11}>pale area = lanes idle while the longest lane finishes</Label>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Spread of lengths" value={spread} min={0} max={60} onChange={setSpread} />
        <Choice label="Assign work" value={sorted ? "s" : "r"} onChange={(v) => setSorted(v === "s")} options={[{ value: "r", label: "in arrival order" }, { value: "s", label: "sorted by length" }]} />
      </div>
      <Stats items={[["Useful lane-iterations", useful], ["Lane-iterations paid", paid], ["Utilisation", `${((useful / paid) * 100).toFixed(0)}%`]]} />
    </div>
  );
}

/* ----------------------------------------------------------------------------
 * 7. Causal masking at tile granularity.
 * ------------------------------------------------------------------------- */
function CausalTiles() {
  const [ls, setLs] = useState(11);
  const [tile, setTile] = useState(128);
  const seq = 2 ** ls;
  const n = seq / tile;
  const cs = 240 / n;
  const full = (n * (n - 1)) / 2, diag = n, skip = full;
  const wasted = (n * (tile * (tile - 1)) / 2) / ((n * (n - 1) / 2) * tile * tile + n * tile * tile);
  return (
    <div>
      <Svg w={640} h={290} label="The attention score matrix cut into tiles: tiles below the diagonal are computed in full, diagonal tiles need a per-element mask, tiles above are skipped">
        <Label x={130} y={16} size={12} bold tone="ink">{n} × {n} tiles of {tile} × {tile}</Label>
        {Array.from({ length: n * n }).map((_, k) => {
          const r = Math.floor(k / n), c = k % n;
          const kind = c < r ? "full" : c === r ? "diag" : "skip";
          return <rect key={k} x={+(10 + c * cs).toFixed(1)} y={+(26 + r * cs).toFixed(1)} width={+Math.max(0.6, cs - (n > 32 ? 0.4 : 1.5)).toFixed(1)} height={+Math.max(0.6, cs - (n > 32 ? 0.4 : 1.5)).toFixed(1)}
            fill={kind === "full" ? palette.sage : kind === "diag" ? palette.ochre : palette.sunken} fillOpacity={kind === "skip" ? 1 : 0.6} />;
        })}
        <Label x={130} y={284} size={11}>keys →   (queries ↓)</Label>
        {[["sage", "computed, no mask needed", full], ["ochre", "diagonal: computed, masked per element", diag], ["sunken", "skipped entirely (whole tile is future)", skip]].map(([t, txt, v], i) => (
          <g key={i}>
            <rect x={290} y={60 + i * 40} width={16} height={16} rx={3} fill={palette[t as Tone]} fillOpacity={t === "sunken" ? 1 : 0.6} stroke={palette.line} />
            <Label x={314} y={73 + i * 40} anchor="start" size={12} tone="ink">{txt}</Label>
            <Label x={314} y={90 + i * 40} anchor="start" size={11}>{(v as number).toLocaleString("en-US")} tiles</Label>
          </g>
        ))}
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Sequence length" value={ls} min={9} max={13} onChange={setLs} format={() => seq.toLocaleString("en-US")} />
        <Choice label="Tile size" value={tile} onChange={setTile} options={[{ value: 64, label: "64" }, { value: 128, label: "128" }]} />
      </div>
      <Stats items={[["Tiles skipped", `${((skip / (n * n)) * 100).toFixed(0)}%`], ["Work wasted on masked elements", `${(wasted * 100).toFixed(1)}%`]]} />
    </div>
  );
}

export default function Chapter() {
  return (
    <>
      <p>
        The last two chapters left two promises. From <em>SIMT, warps and SMs</em>: the GPU hides memory latency by switching between resident warps, so it needs
        enough of them. From <em>GPU memory hierarchy</em>: to stream HBM at full speed, each SM needs about 6 KB of data on its way at any moment. Both depend on a number you have
        not met yet: how many warps actually fit on an SM. That number is <strong>occupancy</strong>.
      </p>
      <p>
        There is a second way to waste the machine, even with plenty of warps. The 32 lanes of a warp share one instruction stream; if they want to do different
        things, some must sit idle. That is <strong>divergence</strong>. This chapter measures both, with a real calculator, and shows where each one shows up in inference kernels.
      </p>

      <h2>Occupancy: how many warps fit</h2>
      <p>
        <strong>Occupancy</strong> is the number of warps resident on an SM divided by the most it could hold, which is 64 on an H100. Blocks are the unit of
        placement: an SM accepts a whole block or none of it, and keeps it until every thread in it finishes. Each block claims a share of four finite
        resources, and the scarcest one decides how many blocks fit.
      </p>
      <ul>
        <li><strong>Warp slots</strong>: 64 per SM (2,048 threads).</li>
        <li><strong>Registers</strong>: 65,536 per SM. They are handed out per warp in chunks of 256, so a thread using 37 registers really costs 40.</li>
        <li><strong>Shared memory</strong>: up to 228 KB per SM, of which CUDA reserves 1 KB per block for itself.</li>
        <li><strong>Block slots</strong>: at most 32 blocks per SM.</li>
      </ul>
      <p>
        Work one example by hand: 256 threads per block (8 warps) and 64 registers per thread. One block needs <Tex>{"256 \\times 64 = 16{,}384"}</Tex> registers,
        so <Tex>{"65{,}536 / 16{,}384 = 4"}</Tex> blocks fit. That is 32 warps: 50% occupancy. Raise the kernel to 128 registers per thread and only 2 blocks fit, 25%.
        Drop it to 32 and the register file would allow 8 blocks, which also exactly fills the 64 warp slots: 100%.
      </p>
      <Figure title="Registers limit how many warps fit" caption="Defaults are 256 threads, 64 registers, 16 KB of shared memory: 50% occupancy, limited by registers. Drag registers up and down and watch the limit move; then try 1,024 threads with 100 registers, which does not fit at all. Limits are an H100's.">
        <OccupancyCalc />
      </Figure>
      <p>
        You control these numbers. Threads per block and shared memory are chosen at launch. Registers are chosen by the compiler, but you can cap them, and CUDA
        will compute occupancy for you:
      </p>
      <Code title="controlling and checking occupancy">{`
// promise at most 256 threads per block, and ask for at least 2 blocks per SM:
// the compiler then limits registers so that 2 blocks fit
__global__ void __launch_bounds__(256, 2) my_kernel(...) { ... }

int blocks;
cudaOccupancyMaxActiveBlocksPerMultiprocessor(&blocks, my_kernel, 256, smem_bytes);

// compile with -Xptxas -v to print registers per thread and any spills
`}</Code>
      <p>
        Capping registers has a price. If a kernel needs more registers than it is allowed, the compiler <strong>spills</strong> the extra values to
        <Term tip="Per-thread memory that physically lives in HBM (cached in L1 and L2). It is called local only because each thread sees its own copy."> local memory</Term>,
        which is really HBM. A few spills are harmless; many turn a fast kernel into a memory-bound one.
      </p>
      <Picture>
        <p>
          Picture each SM as a parking garage with four limits posted at the gate: 64 parking spaces (warp slots), a fuel budget (registers), a shared storage room
          (shared memory) and 32 tickets (block slots). Blocks arrive as convoys of cars that must all park together. Whichever limit runs out first closes the gate,
          even if the other three still have plenty of room.
        </p>
      </Picture>

      <h2>Waves: occupancy across the whole GPU</h2>
      <p>
        Occupancy per SM is half the story. The grid as a whole is handed out in <strong>waves</strong>: if each SM holds 2 blocks, the first 264 blocks start
        together on an H100&apos;s 132 SMs, and the rest wait for slots to free up. When the number of blocks is not a multiple of the wave size, the last wave runs
        partly empty. This <strong>tail effect</strong> matters most for small kernels, which is exactly what decode produces.
      </p>
      <Figure title="A nearly empty second wave" caption="Start at 140 blocks with 1 block per SM: the second wave runs 8 blocks while 124 SMs sit idle, so the kernel takes nearly twice as long as a perfect fit. Try 132, 264 and 133.">
        <Waves />
      </Figure>
      <p>
        In decode, a weight matrix-vector product for a small model may only produce a few hundred blocks, and an elementwise kernel on one token&apos;s
        activations even fewer. Kernels for this regime choose block counts to fill whole waves, split the reduction dimension across more blocks (<em>split-K</em>),
        or use a <strong>persistent</strong> design: launch exactly one wave and let each block loop over many tiles of work.
      </p>

      <h2>Is higher occupancy always better?</h2>
      <p>
        No, and this is the most common misunderstanding about occupancy. Warps are one way to have work in flight; independent instructions inside one warp are
        another. Recall Little&apos;s law from the previous chapter: what matters is the bytes in flight, not the number of warps that carry them.
      </p>
      <Figure title="More warps hide more waiting" caption="Each curve shows the fraction of HBM bandwidth one SM can pull as occupancy grows (toy model: 480-cycle latency, H100 numbers). With one float per thread you need about 48 warps; switch to four independent loads or one 16-byte load and 12 warps, under 20% occupancy, are already enough.">
        <OccVsBw />
      </Figure>
      <p>
        The fastest matrix-multiply and attention kernels exploit this on purpose. They give each thread many registers to hold a large tile of results, use most of
        shared memory for multi-stage input buffers, and fetch the next tile while computing on the current one. On a Hopper GPU, such a kernel often runs a single
        block of 8 to 12 warps per SM, roughly 12–19% occupancy, and still runs near peak. You will see how in the next lesson, <em>Writing fast GPU code</em>.
      </p>
      <Callout kind="warn" title="Occupancy is a diagnostic, not a score">
        Low occupancy is only a problem if the kernel is stalled waiting for latency and has no other source of independent work. If a profiler (a tool that measures what a kernel is waiting for) shows the warps are
        mostly stalled on memory and occupancy is low, raising occupancy (fewer registers, smaller tiles) is a good first try. If the kernel is already near the
        roofline, more occupancy will not help and may hurt, by forcing smaller tiles and less reuse.
      </Callout>

      <h2>Divergence: when lanes disagree</h2>
      <p>
        Now the second way to waste an SM. All 32 lanes of a warp issue the same instruction. If a branch sends some lanes one way and some the other, the warp cannot
        do both at once. It runs one path with the other lanes switched off, then the other path, then the lanes meet up again. This is <strong>branch divergence</strong>.
      </p>
      <Figure title="A split warp pays for both paths" caption="Step through one divergent if/else. Notice that the warp spends time on both A and B, and in each pass a part of the lanes does nothing.">
        <MaskStepper />
      </Figure>
      <p>
        The cost depends entirely on how the condition lines up with warps. Divergence happens <em>inside</em> a warp only; different warps can take different branches for free,
        because they are scheduled independently.
      </p>
      <Figure title="Branch by warp and nobody waits" caption="Try each condition on a block of 128 threads. Branching on lane parity makes every warp pay for both paths; branching on the warp index costs nothing; i < k only hurts the one warp that straddles k. Random data diverges almost everywhere. (Assumes A and B take equal time.)">
        <DivergenceGrid />
      </Figure>
      <p>
        Short branches are often not branches at all: the compiler turns <code>x = c ? a : b</code> into a <strong>select</strong> instruction that every lane runs,
        with no divergence. Divergence hurts when the branches are long, or when it hides in loops.
      </p>

      <h2>Loops diverge too</h2>
      <p>
        A loop whose trip count differs between lanes is a branch that repeats. The warp keeps looping until its <em>slowest</em> lane is done, and every finished
        lane waits with its mask off. This is the common case in inference: one lane per request with a different number of tokens, one thread per expert with a
        different number of routed tokens, a sampler that scans a different number of candidates for each request.
      </p>
      <Figure title="The longest loop holds up the warp" caption="Each bar is one lane's loop length (illustrative, seeded random). Widen the spread and utilisation falls; then sort the work by length so that each warp holds similar lanes, and most of it comes back.">
        <LoopDivergence />
      </Figure>
      <p>
        The fixes all share one idea: <strong>make neighbouring threads agree</strong>. Sort or bucket work by length or by branch before launching; give whole warps
        or blocks, not single lanes, to each variable-sized piece of work (a warp per request instead of a thread per request); and turn data-dependent branches into
        arithmetic where possible.
      </p>

      <h2>Where it shows up in inference</h2>
      <p>
        The best kernels push divergence up from lanes to whole blocks, where it is free. Causal attention is the textbook case. Remember from <em>Self-attention step by step</em> that
        every token scores every other token, which makes a big square table, and that a causal model may not look at future tokens, so about half of that table is not needed.
        Fast kernels cut the table into square tiles and give the tiles to different blocks. A naive kernel would compute every element and mask out the future
        ones lane by lane. Instead, whole tiles above the diagonal are skipped by the block that would have computed them, tiles below are computed with no mask at all, and
        only the tiles on the diagonal need a per-element mask.
      </p>
      <Figure title="Skip the tiles nobody needs" caption="Change the sequence length and the tile size. Almost half the tiles are skipped outright, and the per-element masking that remains wastes only a few percent of the computed work, less with longer sequences.">
        <CausalTiles />
      </Figure>
      <p>
        The same pattern runs through inference. Padded batches waste lanes on padding tokens, which is why serving systems pack variable-length sequences together
        instead. Mixture-of-experts layers sort tokens by expert before the expert matmuls, so that each block works on one expert. Dense GEMMs, the bulk of the FLOPs, have no
        divergence at all.
      </p>
      <Callout>
        A warp is efficient when it has company (enough resident warps or enough independent loads to hide latency) and when its 32 lanes agree (no divergence).
        Occupancy is about the first, divergence about the second, and the fix for both is usually in how work is laid out, not in the arithmetic.
      </Callout>

      <Quiz
        q="A kernel uses 128 threads per block, 96 registers per thread and no shared memory. How many blocks fit on an H100 SM, and what is the occupancy?"
        choices={["16 blocks, 100%", "5 blocks, 31%", "4 blocks, 25%", "8 blocks, 50%"]}
        answer={1}
        explain="One block needs 128 × 96 = 12,288 registers (96 is already a multiple of 8, so no rounding). 65,536 / 12,288 = 5.33, so 5 blocks fit: 5 × 4 = 20 warps out of 64, about 31%. Registers are the limit; warp slots would allow 16 blocks."
      />
      <Quiz
        q="Which branch causes no divergence at all in a block of 256 threads?"
        choices={["if (threadIdx.x % 2 == 0)", "if (threadIdx.x < 100)", "if (threadIdx.x / 32 == 3)", "if (input[threadIdx.x] > 0)"]}
        answer={2}
        explain="threadIdx.x / 32 is the warp index, so every lane in a warp gets the same answer. Parity splits every warp; < 100 splits the warp holding threads 96–127; data-dependent conditions usually split warps unless the data happens to be sorted."
      />
      <Quiz
        q="A memory-bound decode kernel runs at 25% occupancy and reaches 95% of HBM bandwidth. Should you try to raise its occupancy?"
        choices={[
          "Yes, low occupancy always means poor performance",
          "No: it is already near the bandwidth roof, so it has enough bytes in flight",
          "Yes, to reduce divergence",
          "No, because occupancy cannot be changed",
        ]}
        answer={1}
        explain="Occupancy is a means to hide latency. At 95% of peak bandwidth the kernel already has enough in flight (probably through wide or multiple loads per thread). More warps would not make HBM faster."
      />

      <Recap items={[
        <><strong>Occupancy</strong> = resident warps ÷ 64 on an H100. It is limited by whichever runs out first: warp slots, registers (65,536), shared memory (228 KB) or block slots (32).</>,
        <>Registers are usually the limit: 256 threads × 64 registers allows 4 blocks, 50%. Capping registers can cause spills to slow local memory.</>,
        <>Grids run in waves of (SMs × blocks per SM); a partly filled last wave wastes the GPU, which hurts small decode kernels most.</>,
        <>Higher occupancy is only one way to hide latency; wide loads and independent work per thread do the same, which is why top GEMM and attention kernels run at under 20%.</>,
        <><strong>Divergence</strong> serialises the paths of a branch inside a warp; loops run as long as their slowest lane. Make neighbouring threads agree, and push branching up to whole warps or blocks.</>,
      ]} />
      <p>Next: <em>Tensor cores and mixed precision</em>, because the lanes you have been filling do only a small part of the math; the matrix engines beside them do most of it.</p>
    </>
  );
}
