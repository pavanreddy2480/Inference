"use client";
import { useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Tex, Term, Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
  palette, type Tone,
} from "@/components/kit";
import { MemoryTowers } from "@/components/figures/solids";
import { HowManyGpus } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

/* =============================================================================
 * Figure 1: the same 3.35 TB/s built two ways: chips on a board vs stacks on silicon.
 * GDDR6X-class: 32-bit chips at 21 Gb/s -> 84 GB/s each -> 40 chips.
 * HBM3 (H100): 5 stacks x 1024 bits at ~5.2 Gb/s.
 * ========================================================================== */
function BoardVsStack() {
  const [mode, setMode] = useState<"board" | "stack">("board");
  const board = mode === "board";
  const cx = 330, cy = 150;
  // positions of 40 small chips in two rings around the GPU
  const chips: [number, number][] = [];
  for (let i = 0; i < 40; i++) {
    const ring = i < 22 ? 0 : 1;
    const n = ring === 0 ? 22 : 18;
    const k = ring === 0 ? i : i - 22;
    const a = (k / n) * Math.PI * 2 + (ring ? 0.17 : 0);
    const rx = ring === 0 ? 150 : 225, ry = ring === 0 ? 95 : 128;
    chips.push([+(cx + rx * Math.cos(a)).toFixed(1), +(cy + ry * Math.sin(a)).toFixed(1)]);
  }
  return (
    <div>
      <Choice label="Build 3.35 TB/s with" value={mode} onChange={setMode}
        options={[{ value: "board", label: "GDDR chips on a board" }, { value: "stack", label: "HBM stacks on silicon" }]} />
      <Svg w={660} h={300} label="Top view: a GPU surrounded by the memory needed for 3.35 TB/s, either 40 GDDR chips or five HBM stacks">
        {board ? (
          <g>
            <rect x={60} y={10} width={540} height={282} rx={10} fill={palette.sage} fillOpacity={0.07} stroke={palette.line} strokeDasharray="4 4" />
            <Label x={70} y={28} anchor="start" size={11}>circuit board</Label>
            {chips.map(([x, y], i) => (
              <g key={i}>
                <line x1={cx} y1={cy} x2={x} y2={y} stroke={palette.ochre} strokeOpacity={0.35} strokeWidth={1} />
                <rect x={x - 11} y={y - 8} width={22} height={16} rx={2} fill={palette.blue} fillOpacity={0.3} stroke={palette.blue} strokeWidth={1} />
              </g>
            ))}
            <rect x={cx - 52} y={cy - 36} width={104} height={72} rx={8} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} strokeWidth={1.5} />
            <Label x={cx} y={cy + 4} size={13} tone="ink" bold>GPU</Label>
          </g>
        ) : (
          <g>
            <rect x={60} y={10} width={540} height={282} rx={10} fill={palette.sage} fillOpacity={0.07} stroke={palette.line} strokeDasharray="4 4" />
            <Label x={70} y={28} anchor="start" size={11}>circuit board</Label>
            <rect x={200} y={78} width={260} height={144} rx={6} fill={palette.teal} fillOpacity={0.14} stroke={palette.teal} strokeWidth={1.2} />
            <Label x={330} y={240} size={11} tone="teal">silicon interposer (about 3 cm across)</Label>
            <rect x={262} y={92} width={136} height={116} rx={6} fill={palette.clay} fillOpacity={0.25} stroke={palette.clay} strokeWidth={1.5} />
            <Label x={330} y={154} size={13} tone="ink" bold>GPU</Label>
            {[[208, 94], [208, 134], [208, 174], [404, 94], [404, 134], [404, 174]].map(([x, y], i) => (
              <g key={i}>
                <rect x={x} y={y} width={48} height={34} rx={3} fill={i === 5 ? palette.sunken : palette.blue} fillOpacity={i === 5 ? 1 : 0.35}
                  stroke={i === 5 ? palette.line : palette.blue} strokeDasharray={i === 5 ? "3 3" : undefined} />
                <text x={x + 24} y={y + 21} textAnchor="middle" fontSize={11} fill={palette.ink}>{i === 5 ? "spare" : "HBM"}</text>
              </g>
            ))}
          </g>
        )}
      </Svg>
      <Stats items={board ? [
        ["Memory chips", "40 × 32-bit"], ["Data wires", "1,280 at 21 Gb/s"], ["Wire length", "centimetres"], ["I/O power, roughly", "≈ 200 W+"],
      ] : [
        ["Memory stacks", "5 × 1,024-bit"], ["Data wires", "5,120 at ≈ 5.2 Gb/s"], ["Wire length", "a few millimetres"], ["I/O power, roughly", "≈ 100 W"],
      ]} />
    </div>
  );
}

/* =============================================================================
 * Figure 2: build a stack, step by step (side view).
 * ========================================================================== */
const BUILD_STEPS = [
  { title: "One DRAM die", text: <>A DRAM die is a slab of silicon about the size of a fingernail, packed with billions of one-bit cells (a tiny capacitor and a switch each). On its own it is a normal memory chip, about 0.7 mm thick.</> },
  { title: "Thin it and drill it", text: <>The die is ground down to a few tens of micrometres, thinner than a hair, and filled with <strong>through-silicon vias</strong>: thousands of copper columns that pass straight through it, so signals can go up and down.</> },
  { title: "Stack eight (or twelve, or sixteen)", text: <>Dies are piled on top of each other. Tiny solder balls (<strong>microbumps</strong>) join the vias of one die to the next, so every die shares the same vertical highways.</> },
  { title: "Add the base die", text: <>At the bottom sits a <strong>base (logic) die</strong>. It holds the interface circuits, test logic and repair logic, and it talks to the GPU over 1,024 data wires (2,048 in HBM4).</> },
  { title: "Put it next to the GPU", text: <>The finished stack and the GPU are mounted side by side on a <strong>silicon interposer</strong>. The interposer carries thousands of short, fine wires between them, a few millimetres long.</> },
  { title: "Package it", text: <>The interposer sits on an organic <strong>package substrate</strong>, which fans the GPU&apos;s power and slower signals out to the board. Only power and a few hundred external links leave the package; the memory traffic never does.</> },
];

function BuildStack() {
  return (
    <Stepper steps={BUILD_STEPS} render={(s) => {
      const dies = s >= 2 ? 8 : 1;
      const thin = s >= 1;
      const dieH = thin ? 12 : 34;
      const sx = 330, sw = 150;
      const baseY = s >= 3 ? 214 : 240;
      const topOf = (i: number) => baseY - (i + 1) * (dieH + (s >= 2 ? 4 : 0));
      return (
        <Svg w={660} h={300} label="Side view of an HBM stack being built: DRAM die, thinning and vias, stacking, base die, interposer and package">
          {/* zoomed view of cells, only before stacking */}
          <motion.g animate={{ opacity: s <= 1 ? 1 : 0 }}>
            <Label x={160} y={96} size={12} tone="ink" bold>zoom: rows of one-bit cells</Label>
            {Array.from({ length: 6 }).flatMap((_, r) => Array.from({ length: 10 }).map((_, c) => (
              <rect key={`${r}-${c}`} x={70 + c * 18} y={108 + r * 18} width={14} height={14} rx={2}
                fill={(r * 7 + c * 3) % 5 < 2 ? palette.blue : palette.sunken} fillOpacity={(r * 7 + c * 3) % 5 < 2 ? 0.45 : 1} stroke={palette.line} strokeWidth={0.6} />
            )))}
            <Label x={160} y={232} size={11}>filled = charged (1), empty = 0</Label>
            <line x1={252} y1={170} x2={sx - 6} y2={226} stroke={palette.muted} strokeDasharray="3 3" />
          </motion.g>
          {/* package & interposer */}
          <motion.g animate={{ opacity: s >= 5 ? 1 : 0 }}>
            <rect x={20} y={268} width={620} height={22} rx={5} fill={palette.sunken} stroke={palette.line} />
            <Label x={330} y={284} size={11}>package substrate (organic)</Label>
          </motion.g>
          <motion.g animate={{ opacity: s >= 4 ? 1 : 0 }}>
            <rect x={60} y={244} width={540} height={20} rx={4} fill={palette.teal} fillOpacity={0.2} stroke={palette.teal} />
            <Label x={500} y={258} size={11} tone="ink">silicon interposer</Label>
            <rect x={70} y={150} width={190} height={90} rx={8} fill={palette.clay} fillOpacity={0.2} stroke={palette.clay} strokeWidth={1.5} />
            <Label x={165} y={200} size={14} tone="ink" bold>GPU die</Label>
            {Array.from({ length: 9 }).map((_, i) => (
              <line key={i} x1={250} x2={sx + 10} y1={250 - i * 0.01} y2={250} stroke={palette.ink} strokeOpacity={0.5} strokeWidth={0.8}
                transform={`translate(0 ${(i - 4) * 1.4})`} />
            ))}
            <Label x={295} y={238} size={11} tone="ochre" bold>1,024 wires</Label>
          </motion.g>
          {/* base die */}
          <motion.g animate={{ opacity: s >= 3 ? 1 : 0 }}>
            <rect x={sx} y={baseY} width={sw} height={24} rx={3} fill={palette.plum} fillOpacity={0.3} stroke={palette.plum} />
            <Label x={sx + sw / 2} y={baseY + 16} size={11} tone="ink">base (logic) die</Label>
          </motion.g>
          {/* DRAM dies */}
          {Array.from({ length: dies }).map((_, i) => (
            <motion.rect key={i} x={sx + 4} width={sw - 8} rx={2} initial={false}
              animate={{ y: topOf(i) + (s >= 2 ? 4 : 0), height: dieH }} transition={{ duration: 0.5, delay: s === 2 ? i * 0.06 : 0 }}
              fill={palette.blue} fillOpacity={0.32} stroke={palette.blue} />
          ))}
          {/* TSVs */}
          {thin && [0.15, 0.32, 0.5, 0.68, 0.85].map((f) => (
            <line key={f} x1={sx + sw * f} x2={sx + sw * f} y1={topOf(dies - 1) + 4} y2={s >= 3 ? baseY : topOf(0) + 4 + dieH}
              stroke={palette.ochre} strokeWidth={2} />
          ))}
          {/* microbumps */}
          {s >= 2 && Array.from({ length: dies }).map((_, i) => [0.15, 0.32, 0.5, 0.68, 0.85].map((f) => (
            <circle key={`${i}-${f}`} cx={sx + sw * f} cy={topOf(i) + 2} r={1.8} fill={palette.ink} fillOpacity={0.6} />
          )))}
          {/* labels on the right */}
          <Label x={sx + sw + 14} y={topOf(dies - 1) + 14} anchor="start" size={12} tone="blue" bold>
            {dies === 1 ? (thin ? "thinned DRAM die" : "DRAM die (≈ 0.7 mm)") : "8 DRAM dies"}
          </Label>
          {thin && <Label x={sx + sw + 14} y={topOf(dies - 1) + 32} anchor="start" size={11} tone="ochre">orange: through-silicon vias</Label>}
          {s >= 2 && <Label x={sx + sw + 14} y={topOf(dies - 1) + 48} anchor="start" size={11}>dots: microbumps</Label>}
          {s >= 2 && <Label x={sx + sw / 2} y={topOf(dies - 1) - 4} size={11}>whole stack ≈ 0.7–0.8 mm tall</Label>}
        </Svg>
      );
    }} />
  );
}

/* =============================================================================
 * Figure 3: floorplans of three real packages (simplified, not to scale).
 * ========================================================================== */
type Pkg = "h100" | "mi300x" | "b200";
const PKGS: Record<Pkg, { name: string; stats: [string, string][] }> = {
  h100: { name: "H100 SXM", stats: [["Compute dies", "1 (814 mm²)"], ["HBM stacks", "5 HBM3 (+1 spare site)"], ["Capacity", "80 GB"], ["Bandwidth", "3.35 TB/s"]] },
  mi300x: { name: "MI300X", stats: [["Compute dies", "8 XCDs on 4 I/O dies"], ["HBM stacks", "8 HBM3 × 24 GB"], ["Capacity", "192 GB"], ["Bandwidth", "5.3 TB/s"]] },
  b200: { name: "B200", stats: [["Compute dies", "2 reticle-sized"], ["HBM stacks", "8 HBM3E"], ["Capacity", "≈ 180–192 GB"], ["Bandwidth", "≈ 8 TB/s"]] },
};

function HbmTile({ x, y, w = 56, h = 40, spare = false }: { x: number; y: number; w?: number; h?: number; spare?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={4} fill={spare ? palette.sunken : palette.blue} fillOpacity={spare ? 1 : 0.32}
        stroke={spare ? palette.line : palette.blue} strokeDasharray={spare ? "3 3" : undefined} />
      <text x={x + w / 2} y={y + h / 2 + 4} textAnchor="middle" fontSize={11} fill={palette.ink}>{spare ? "spare" : "HBM"}</text>
    </g>
  );
}

function Floorplans() {
  const [p, setP] = useState<Pkg>("h100");
  return (
    <div>
      <Choice label="Package" value={p} onChange={setP} options={(Object.keys(PKGS) as Pkg[]).map((k) => ({ value: k, label: PKGS[k].name }))} />
      <Svg w={620} h={280} label={`Simplified top view of the ${PKGS[p].name} package: compute dies and HBM stacks on an interposer`}>
        <rect x={110} y={20} width={400} height={240} rx={10} fill={palette.teal} fillOpacity={0.1} stroke={palette.teal} />
        <Label x={310} y={274} size={11} tone="teal">interposer (simplified, not to scale)</Label>
        {p === "h100" && (
          <g>
            <rect x={210} y={40} width={200} height={200} rx={8} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} strokeWidth={1.5} />
            <Label x={310} y={136} size={14} tone="ink" bold>GH100 die</Label>
            <Label x={310} y={154} size={11}>one piece of silicon</Label>
            {[44, 112, 180].map((y, i) => <HbmTile key={`l${i}`} x={130} y={y} w={64} h={52} />)}
            {[44, 112, 180].map((y, i) => <HbmTile key={`r${i}`} x={426} y={y} w={64} h={52} spare={i === 2} />)}
          </g>
        )}
        {p === "mi300x" && (
          <g>
            {[0, 1].flatMap((r) => [0, 1].map((c) => {
              const x = 206 + c * 106, y = 40 + r * 104;
              return (
                <g key={`${r}${c}`}>
                  <rect x={x} y={y} width={100} height={96} rx={6} fill={palette.plum} fillOpacity={0.18} stroke={palette.plum} />
                  {[0, 1].map((k) => (
                    <rect key={k} x={x + 8} y={y + 8 + k * 42} width={84} height={36} rx={4} fill={palette.clay} fillOpacity={0.3} stroke={palette.clay} />
                  ))}
                  <text x={x + 50} y={y + 31} textAnchor="middle" fontSize={11} fill={palette.ink}>XCD</text>
                  <text x={x + 50} y={y + 73} textAnchor="middle" fontSize={11} fill={palette.ink}>XCD</text>
                </g>
              );
            }))}
            {[30, 84, 146, 200].map((y, i) => <HbmTile key={`l${i}`} x={130} y={y} w={64} h={46} />)}
            {[30, 84, 146, 200].map((y, i) => <HbmTile key={`r${i}`} x={426} y={y} w={64} h={46} />)}
            <Label x={310} y={16} size={11} tone="plum">purple: I/O dies underneath; red: compute dies stacked on top</Label>
          </g>
        )}
        {p === "b200" && (
          <g>
            {[0, 1].map((d) => (
              <g key={d}>
                <rect x={206 + d * 106} y={40} width={100} height={200} rx={8} fill={palette.clay} fillOpacity={0.22} stroke={palette.clay} strokeWidth={1.5} />
                <Label x={256 + d * 106} y={136} size={13} tone="ink" bold>die {d + 1}</Label>
              </g>
            ))}
            <rect x={302} y={70} width={14} height={140} rx={3} fill={palette.ochre} fillOpacity={0.5} stroke={palette.ochre} />
            <Label x={309} y={60} size={11} tone="ochre" bold>10 TB/s link</Label>
            {[30, 84, 146, 200].map((y, i) => <HbmTile key={`l${i}`} x={130} y={y} w={64} h={46} />)}
            {[30, 84, 146, 200].map((y, i) => <HbmTile key={`r${i}`} x={426} y={y} w={64} h={46} />)}
          </g>
        )}
      </Svg>
      <Stats items={PKGS[p].stats} />
    </div>
  );
}

/* =============================================================================
 * Figure 4: generations calculator: bandwidth, capacity, and the "sweep time".
 * ========================================================================== */
type Gen = "hbm2e" | "hbm3" | "hbm3e" | "hbm4";
const GENS: Record<Gen, { label: string; width: number; pin: number; gb: number[] }> = {
  hbm2e: { label: "HBM2e", width: 1024, pin: 3.2, gb: [16] },
  hbm3: { label: "HBM3", width: 1024, pin: 5.2, gb: [16, 24] },
  hbm3e: { label: "HBM3E", width: 1024, pin: 9.2, gb: [24, 36] },
  hbm4: { label: "HBM4", width: 2048, pin: 8, gb: [36, 48, 64] },
};

function GenCalc() {
  const [g, setG] = useState<Gen>("hbm3");
  const [stacks, setStacks] = useState(5);
  const [capI, setCapI] = useState(0);
  const G = GENS[g];
  const cap = G.gb[Math.min(capI, G.gb.length - 1)];
  const perStack = (G.width * G.pin) / 8; // GB/s
  const bw = (perStack * stacks) / 1000; // TB/s
  const total = cap * stacks;
  const sweep = total / bw; // ms (GB / (TB/s) = ms)
  const maxBw = 16;
  return (
    <div>
      <Choice label="Generation" value={g} onChange={(v) => { setG(v); setCapI(0); }} options={(Object.keys(GENS) as Gen[]).map((k) => ({ value: k, label: GENS[k].label }))} />
      <div className="mt-3 space-y-2">
        <Slider label="Stacks around the die" value={stacks} min={1} max={8} onChange={setStacks} />
        <Slider label="GB per stack" value={Math.min(capI, G.gb.length - 1)} min={0} max={Math.max(1, G.gb.length - 1)} onChange={setCapI}
          format={(i) => `${G.gb[Math.min(i, G.gb.length - 1)]} GB`} />
      </div>
      <Svg w={620} h={110} label="Bandwidth and capacity bars for the chosen HBM configuration">
        <Label x={10} y={28} anchor="start" size={12} tone="ink" bold>bandwidth</Label>
        <rect x={110} y={14} width={480} height={20} rx={4} fill={palette.sunken} />
        <motion.rect x={110} y={14} height={20} rx={4} fill={palette.ochre} fillOpacity={0.7} initial={false} animate={{ width: Math.min(480, (bw / maxBw) * 480) }} />
        <Label x={596} y={28} anchor="end" size={11} tone="ink">{bw.toFixed(2)} TB/s</Label>
        <Label x={10} y={74} anchor="start" size={12} tone="ink" bold>capacity</Label>
        <rect x={110} y={60} width={480} height={20} rx={4} fill={palette.sunken} />
        <motion.rect x={110} y={60} height={20} rx={4} fill={palette.blue} fillOpacity={0.6} initial={false} animate={{ width: Math.min(480, (total / 512) * 480) }} />
        <Label x={596} y={74} anchor="end" size={11} tone="ink">{total} GB</Label>
        <Label x={110} y={104} anchor="start" size={11}>bars: 0 to 16 TB/s and 0 to 512 GB</Label>
      </Svg>
      <Stats items={[
        ["Per stack", `${(perStack / 1000).toFixed(2)} TB/s`],
        ["Width × pin rate", `${G.width} × ${G.pin} Gb/s`],
        ["Total bandwidth", `${bw.toFixed(2)} TB/s`],
        ["Total capacity", `${total} GB`],
        ["Read all of it once", `${sweep.toFixed(1)} ms`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">
        Pin rates are typical shipping values (HBM3E parts range from about 8 to 9.8 Gb/s; HBM4 is specified up to 8 Gb/s). Real GPUs sometimes run memory
        slower than the stack&apos;s rating.
      </p>
    </div>
  );
}

/* =============================================================================
 * Figure 5: stack yield: one bad layer scraps the whole tower.
 * ========================================================================== */
function StackYield() {
  const [layer, setLayer] = useState(99);
  const [height, setHeight] = useState(12);
  const [nStacks, setNStacks] = useState(8);
  const p = layer / 100;
  const stack = Math.pow(p, height + 1); // + base die / final bond
  const pkg = Math.pow(stack, nStacks);
  const pkgTested = Math.pow(0.999, nStacks);
  return (
    <div>
      <Svg w={620} h={190} label="A row of HBM stacks; each layer that fails is marked">
        {Array.from({ length: nStacks }).map((_, k) => {
          const x = 20 + k * 74;
          const lh = Math.min(10, 130 / (height + 1));
          return (
            <g key={k}>
              {Array.from({ length: height + 1 }).map((_, i) => {
                // deterministic "random" bad layer pattern: LCG
                const seed = ((k * 131 + i * 977 + layer * 7919) % 10007) / 10007;
                const bad = seed > p;
                return (
                  <rect key={i} x={x} y={160 - (i + 1) * lh} width={56} height={lh - 1.5} rx={1.5}
                    fill={i === 0 ? palette.plum : bad ? palette.clay : palette.blue} fillOpacity={bad ? 0.85 : 0.32}
                    stroke={i === 0 ? palette.plum : bad ? palette.clay : palette.blue} strokeWidth={0.6} />
                );
              })}
              <Label x={x + 28} y={178} size={11}>stack {k + 1}</Label>
            </g>
          );
        })}
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Chance each layer is good" value={layer} min={95} max={99.9} step={0.1} onChange={setLayer} format={(v) => `${v.toFixed(1)}%`} />
        <Slider label="DRAM dies per stack" value={height} min={4} max={16} step={4} onChange={setHeight} format={(v) => `${v}-high`} />
        <Slider label="Stacks per GPU" value={nStacks} min={1} max={8} onChange={setNStacks} />
      </div>
      <Stats items={[
        ["Good stacks", `${(stack * 100).toFixed(1)}%`],
        ["Package, untested stacks", `${(pkg * 100).toFixed(1)}%`],
        ["Package, stacks tested first", `≈ ${(pkgTested * 100).toFixed(1)}%`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">Illustrative yields. Red layers are the (pseudo-randomly placed) failures; purple is the base die. “Tested first” assumes known-good stacks with a 99.9% chance of surviving assembly.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 6: connection density by bonding method.
 * ========================================================================== */
function BondDensity() {
  return (
    <Bars log format={(v) => `${v.toLocaleString("en-US")} per mm²`} items={[
      { label: "Package balls to the board (≈ 1 mm pitch)", value: 1, tone: "muted", note: "how a CPU or GDDR chip meets the board" },
      { label: "Flip-chip bumps, die to substrate (≈ 130 µm)", value: 59, tone: "teal" },
      { label: "Microbumps, HBM die to die (≈ 40–55 µm)", value: 450, tone: "blue", note: "one connection per pitch², so halving the pitch gives 4× the wires" },
      { label: "Hybrid bonding, copper to copper (≈ 9 µm)", value: 12346, tone: "clay", note: "AMD 3D V-Cache; also used to bond MI300X compute dies onto I/O dies" },
    ]} />
  );
}

/* ============================================================================= */
export default function Chapter() {
  return (
    <>
      <p>
        Part F ended with co-design, and with one lesson above all: bytes are the scarce thing. So Part G, which zooms out from one chip to a whole
        datacenter, starts with the part that supplies those bytes. Lift the heatsink off an H100 and you see a large, shiny rectangle in the middle and a row of small rectangles along two of its sides. The big one is
        the GPU. The small ones are towers of memory chips, each a stack of eight or more dies about as tall as a credit card is thick. Those few square
        centimetres hold all 80 GB of the GPU&apos;s memory and deliver 3.35 TB/s.
      </p>
      <p>
        You already know the short version from <em>HBM controllers and async copy</em>: bandwidth is bus width times pin speed, and HBM wins by being
        wide. This chapter is about the physical object behind that formula. How do you build a stack of memory, why must it sit millimetres from the
        GPU, and why do those same choices limit how much memory an accelerator can have, how much power it burns, and how many accelerators the world
        can build? By the end you will be able to read an accelerator&apos;s memory spec and work out its bandwidth, capacity and decode floor by hand.
      </p>

      <h2>The problem: fast memory needs thousands of wires</h2>
      <p>
        Recall from <em>Why decode is memory-bound</em> that generating one token means reading every weight once. For decode, the memory system is the
        speed limit. So suppose you want 3.35 TB/s, the bandwidth of an H100. That is 3.35 × 10<sup>12</sup> bytes, or about 26.8 × 10<sup>12</sup> bits, every second.
        Each wire can carry only so many bits per second, so you need a certain number of wires.
      </p>
      <p>
        <strong>Option 1: ordinary graphics memory on the board.</strong> A fast GDDR6X chip has a 32-bit interface and each pin runs at about 21 Gb/s, so one
        chip gives 32 × 21 / 8 = 84 GB/s. To reach 3,350 GB/s you need 3,350 / 84 ≈ <strong>40 chips</strong>, wired to the GPU with 1,280 data wires
        across centimetres of circuit board. There is no room for 40 chips close enough to the GPU, and driving that many fast, long wires costs a great deal of power.
        That is why the biggest GDDR cards stop at 12 chips and about 1 TB/s.
      </p>
      <p>
        <strong>Option 2: stacks on silicon.</strong> Instead of spreading chips out, pile them up, and put the pile right next to the GPU, so the wires are a few
        millimetres long. Short wires can be packed tightly and need little energy to drive, so you can afford a lot of them: 1,024 per stack. Five stacks
        give 5,120 wires. Each runs at a gentle 5.2 Gb/s, and 5,120 × 5.2 / 8 ≈ 3,330 GB/s. Same bandwidth, a quarter of the pin speed, a fraction of the area.
      </p>
      <Figure title="A stack replaces dozens of chips" caption="Switch between the two designs. Notice how many chips the board version needs and how far they sit from the GPU. The stacked version reaches the same 3.35 TB/s with five towers a few millimetres away. Power figures are rough estimates at about 4 pJ/bit for HBM and twice that for board-level GDDR.">
        <BoardVsStack />
      </Figure>
      <p>
        The power numbers come from a simple product. Moving one bit across an interface costs some energy, measured in picojoules per bit (pJ/bit). HBM
        costs roughly 3 to 5 pJ/bit end to end; memory on a board costs about twice that because its wires are long. At 4 pJ/bit:
      </p>
      <Tex block>{"26.8\\times10^{12}\\ \\tfrac{\\text{bits}}{\\text{s}} \\times 4\\times10^{-12}\\ \\tfrac{\\text{J}}{\\text{bit}} \\approx 107\\ \\text{W}"}</Tex>
      <p>
        That is about one seventh of an H100&apos;s 700 W budget spent on moving bytes in and out of memory, and it would double with longer wires. HBM is
        the industry&apos;s best effort to shrink the cost of a fetch, and a fetch still costs far more than the multiply it feeds.
      </p>

      <h2>How a stack is built</h2>
      <p>
        An HBM stack is made of ordinary DRAM (the same capacitor-and-transistor cells you know) arranged in a new way. A <strong>die</strong> is one
        cut piece of silicon. The new part is how the DRAM dies connect to each other and to the outside world.
      </p>
      <Figure title="Build a memory tower" caption="Step through the build. Watch the die get thin, the orange vias appear, the stack grow, and finally the whole tower sit on the interposer beside the GPU. Notice in the last step that memory traffic never leaves the interposer.">
        <BuildStack />
      </Figure>
      <p>Three parts carry the weight:</p>
      <ul>
        <li>
          <strong><Term tip="Through-silicon via: a vertical copper column etched through a thinned die, carrying a signal or power from its bottom face to its top face.">Through-silicon vias</Term> (TSVs).</strong> A
          normal chip only has connections on one face. Drill thousands of holes through a thinned die, fill them with copper, and signals can pass straight
          up and down the stack. A stack has thousands of these vertical highways, shared by all the dies.
        </li>
        <li>
          <strong>Microbumps.</strong> Tiny solder balls, a few tens of micrometres apart, join each die&apos;s vias to the next die&apos;s. Their spacing (the <em>pitch</em>) decides how
          many connections fit in a square millimetre.
        </li>
        <li>
          <strong>The base die.</strong> The bottom die contains no memory cells. It holds the circuits that drive the 1,024 wires to the GPU, test and repair logic,
          and routing that splits the stack into many independent channels (16 in HBM3, 32 in HBM4).
        </li>
      </ul>
      <p>
        Capacity follows from simple multiplication. A DRAM die is rated in gigabits (Gb), and 8 bits make a byte:
      </p>
      <DataTable
        head={["Stack", "Die", "Dies", "Capacity per stack", "Where you meet it"]}
        rows={[
          ["HBM3, 8-high", "16 Gb", "8", "8 × 16 / 8 = 16 GB", "H100: 5 stacks = 80 GB"],
          ["HBM3, 12-high", "16 Gb", "12", "24 GB", "MI300X: 8 stacks = 192 GB"],
          ["HBM3E, 8-high", "24 Gb", "8", "24 GB", "B200: 8 stacks = 192 GB (≈ 180 GB usable)"],
          ["HBM3E, 12-high", "24 Gb", "12", "36 GB", "Blackwell Ultra: 8 stacks = 288 GB"],
          ["HBM4, 16-high", "32 Gb", "16", "64 GB", "JEDEC maximum (2025 standard)"],
        ]}
      />
      <p>
        Why not stack 30 dies? Because the whole tower has to fit under the same lid as the GPU, so the standard caps its height at roughly 0.7 to 0.8 mm. Twelve
        dies plus a base die in 0.72 mm leaves each die about 50 micrometres, including the bonding layer between dies. Sixteen dies squeeze that further, which is
        one reason the industry is moving to <strong>hybrid bonding</strong>, where copper pads are fused directly with no solder bump in between (more on it near the end of this chapter).
      </p>
      <Analogy title="Think of it like an apartment tower next to an office">
        <p>
          Spreading memory chips across a board is like housing a company&apos;s workers in bungalows across a suburb: each one commutes on its own road, and the roads take
          up more space than the houses. An HBM stack is an apartment tower built right next to the office: everyone takes the same lifts (the TSVs) down to a
          lobby (the base die), and a wide covered walkway (the interposer) crosses to the office door. The analogy breaks in one place: in a real tower, more floors
          make the lifts crowded, but in HBM the stack&apos;s 1,024 wires are fixed, so extra dies add capacity, not bandwidth.
        </p>
      </Analogy>

      <h2>The interposer: a circuit board made of silicon</h2>
      <p>
        A stack is useless unless 1,024 data wires (plus clocks, commands and power) can reach the GPU. On an ordinary circuit board, wires are about a tenth of a
        millimetre wide with similar gaps; even the organic package substrate under a chip manages only a few times better. Neither can fit thousands of wires
        into the few millimetres between a die edge and a stack.
      </p>
      <p>
        The trick is to make the board itself out of silicon. An <strong>interposer</strong> is a large, thin slab of silicon with no transistors, only layers of wiring
        made with chip-making tools. Its lines are about a micrometre wide, roughly a hundred times finer than a circuit board&apos;s, so thousands of them fit
        under the gap between the GPU and each stack. TSMC calls its version <Term tip="Chip-on-Wafer-on-Substrate: TSMC's family of 2.5D packaging, where dies sit on an interposer that sits on a package substrate.">CoWoS</Term> (chip on wafer on substrate), and it is
        used by nearly every big AI accelerator.
      </p>
      <p>
        The interposer has its own size limit. A chip-making machine exposes one rectangle at a time, about 26 × 33 mm (858 mm², the <em>reticle</em>; the next
        chapter explains it). An interposer is stitched from several exposures: TSMC&apos;s silicon <strong>CoWoS-S</strong> reaches about 3.3 reticles, roughly 2,700 mm².
        Bigger packages use <strong>CoWoS-L</strong>, which replaces the full silicon slab with a cheaper organic layer containing small silicon <em>bridges</em> only where fine wires are needed;
        it has been in volume production at 3.5 reticles since 2024. Interposer area decides how many stacks fit around the compute dies, and so it caps both capacity and bandwidth.
      </p>
      <Figure title="Towers crowd around every AI chip" caption="Switch between three real packages. Notice that every design rings its compute silicon with stacks, and that adding stacks needs a bigger interposer. Layouts are simplified and not to scale.">
        <Floorplans />
      </Figure>
      <p>
        This side-by-side arrangement is called <strong>2.5D packaging</strong>: the dies are not stacked on each other (that would be 3D), but they share a silicon
        layer that wires them as if they were on one chip. The HBM stack itself is true 3D, so an accelerator package is a 2.5D arrangement of 3D towers.
      </p>

      <p>
        Now put the pieces together. This is a tower and a processor cut open side by side, with the path of a single weight drawn in red:
      </p>
      <Picture3D scene="close" title="Follow one weight to the processor" caption="Tap 1 to 5 in order to follow one weight from its memory die to the processor. Shapes are simplified and not to scale." />
      <h2>Each generation: faster pins, then more wires</h2>
      <p>
        Every few years a new HBM generation raises the pin speed, and every so often it doubles the width. The bandwidth of one stack is always width × pin rate / 8:
      </p>

      <Figure title="More towers give speed, more layers give room" caption="Drag to turn. Adding layers makes the towers taller but not faster. Real chips often run slightly below this speed."><MemoryTowers /></Figure>
      <DataTable
        head={["Generation", "Width", "Typical pin rate", "Per stack", "Max stack", "Example"]}
        rows={[
          ["HBM2e", "1,024 bits", "≈ 3.2–3.6 Gb/s", "≈ 0.41–0.46 TB/s", "8-high, 16 GB", "A100 80 GB: 5 stacks, 2.0 TB/s"],
          ["HBM3", "1,024 bits", "≈ 5.2–6.4 Gb/s", "≈ 0.67–0.82 TB/s", "12-high, 24 GB", "H100 SXM: 5 stacks, 3.35 TB/s"],
          ["HBM3E", "1,024 bits", "≈ 8–9.8 Gb/s", "≈ 1.0–1.2 TB/s", "12-high, 36 GB", "H200: 6 stacks, 4.8 TB/s"],
          ["HBM4", "2,048 bits", "up to 8 Gb/s", "up to ≈ 2 TB/s", "16-high, 64 GB", "Next-generation accelerators"],
        ]}
      />
      <p>
        Worked example, H200: six HBM3E stacks at about 6.25 Gb/s give 6 × 1,024 × 6.25 / 8 = 4,800 GB/s, exactly the 4.8 TB/s on the datasheet (NVIDIA runs
        these stacks below their top rating). Its capacity is 141 GB, so reading all of it once takes 141 / 4.8 ≈ 29 ms.
      </p>
      <p>
        That last number deserves a name. Call it the <strong>sweep time</strong>: capacity ÷ bandwidth, the time to read every byte of memory once. A batch-1 decode step on a
        model that fills the memory can never be faster than the sweep time. Try the calculator below and watch what happens to the sweep time as you move
        between generations.
      </p>
      <Figure title="Speed and size grow together" caption="Pick a generation, the number of stacks and the stack capacity. Notice that bandwidth and capacity grow together, so the time to read all of memory once stays around 20–40 ms across generations.">
        <GenCalc />
      </Figure>
      <Callout kind="idea" title="Bandwidth comes from wires, capacity comes from floors">
        A stack&apos;s bandwidth is set by its bus width and pin speed; adding dies to the tower adds capacity but no bandwidth. An accelerator&apos;s totals are then set by how
        many stacks fit around its compute dies, which is a packaging question, not a memory question.
      </Callout>
      <p>
        The sweep time explains a quiet fact of the last few years. H100 (80 GB, 3.35 TB/s) sweeps in 24 ms; B200 (about 180 GB, 8 TB/s) in about 23 ms; Blackwell Ultra
        (288 GB, 8 TB/s) in 36 ms. Each generation lets you hold a bigger model on one GPU, but a model that fills the memory decodes no faster at batch 1. Speed per
        user comes from fewer bytes (quantization, MoE) or more GPUs sharing the read (tensor parallelism), not from a newer HBM alone.
      </p>

      <h2>What it costs: yield, heat and price</h2>
      <p>
        HBM is one of the most expensive parts of an accelerator, and for several years it, together with the interposer packaging, was the
        bottleneck on how many accelerators could be built at all. Three physical facts explain why.
      </p>
      <h3>One bad floor scraps the tower</h3>
      <p>
        Every die and every bond in a stack has to work. If each layer is good with probability <Tex>{"p"}</Tex>, a stack of <Tex>{"n"}</Tex> layers is good with
        probability <Tex>{"p^n"}</Tex>. Worked example: at 99% per layer, a 12-high stack plus its base die is good 0.99<sup>13</sup> ≈ 88% of the time. Now mount eight
        of them around a GPU without testing them: 0.88<sup>8</sup> ≈ 35% of finished packages would work, and every failure throws away a GPU die worth thousands of dollars.
      </p>
      <p>
        Two defences make this workable. Every stack is tested before assembly (only <Term tip="Known-good die (or stack): a part that has been fully tested before it is mounted, so a defect cannot spoil the expensive package around it.">known-good stacks</Term> are
        mounted), and each die carries spare rows and columns that the base die can swap in for broken ones. Both cost money: test time, spare silicon, and the
        stacks that are thrown away.
      </p>
      <Figure title="One bad layer ruins the stack" caption="Lower the per-layer yield or raise the stack height and watch red failed layers appear. Notice how fast the untested-package yield collapses with eight stacks, and how testing each stack first rescues it.">
        <StackYield />
      </Figure>
      <h3>Heat is trapped in the middle</h3>
      <p>
        A stack is a pile of warm slabs, and its heat can only leave through the top, into the heatsink. Every die passes its heat up through all the dies
        above it, so the lower dies run hotter. DRAM cells leak charge faster when hot and must be refreshed more often, which steals time from reads. And the stack sits a few millimetres
        from a 700 to 1,000 W compute die. Thermal limits are one reason pin speeds rise slowly and stack heights are capped.
      </p>
      <h3>Failures in the field</h3>
      <p>
        Packed this densely and run this hot, memory does fail. Meta&apos;s Llama 3 report counted the causes of 419 unexpected interruptions over 54 days of training on
        16,384 H100s: faulty GPUs caused 30.1% and <strong>HBM3 memory caused 17.2%</strong>, the second largest single cause. You will meet those numbers again in
        <em> Network fabrics and reliability</em>.
      </p>
      <Callout kind="warn" title="Scarce and few suppliers">
        Only three companies (SK hynix, Samsung and Micron) make HBM, and HBM costs several times more per gigabyte than ordinary DRAM. Interposer packaging capacity
        has also been scarce. Exact prices are not public, so treat any per-GB figure you read as an estimate; the structural point is that memory and packaging,
        not compute, have often limited accelerator supply.
      </Callout>

      <h2>Stacking other things: cache and logic</h2>
      <p>
        HBM is the best-known use of stacking, but the same idea, joining dies face to face with very short vertical wires, is spreading. What changes is the bonding
        method, and the number that matters is the pitch: one connection fits in each pitch × pitch square, so halving the pitch gives four times the wires per mm².
      </p>
      <Figure title="Finer joints, many more wires" caption="Each bar is how many connections fit in one square millimetre with a given bonding method. Log scale: each step is ×10. Notice the jump from microbumps to hybrid bonding, about 25×. Pitches are approximate.">
        <BondDensity />
      </Figure>
      <ul>
        <li>
          <strong>SRAM on logic.</strong> AMD&apos;s 3D V-Cache bonds a 64 MB SRAM die directly on top of a CPU die with copper-to-copper hybrid bonds about 9 µm apart. The extra cache
          behaves as if it were part of the chip underneath.
        </li>
        <li>
          <strong>Logic on logic.</strong> AMD&apos;s MI300X stacks its eight compute dies (5 nm) on top of four I/O dies (6 nm) that hold the 256 MB cache and the memory controllers.
          The next chapter explains why you would split a chip like this.
        </li>
        <li>
          <strong>Smarter base dies.</strong> In HBM4 the base die can be made on a logic process by a foundry, and vendors are starting to put custom logic there: memory controllers,
          or even simple compute, right under the memory. This is a first step towards putting the math next to the memory, which Part H is about.
        </li>
      </ul>
      <Picture>
        <p>
          Picture an accelerator package from the side. In the middle, the compute die. Beside it, towers of thin DRAM slabs threaded by copper lifts, each tower standing on
          a logic floor. Underneath them all, a silicon slab carrying thousands of hair-thin wires a few millimetres long. Bandwidth is the number of those wires times their
          speed; capacity is the number of floors times the floor size; and how many towers you can place is the size of the slab.
        </p>
      </Picture>

      <h2>What this means for inference</h2>
      <ul>
        <li><strong>Decode floor.</strong> Batch-1 decode time ≥ bytes read ÷ HBM bandwidth. For a model that fills memory, that is the sweep time, about 20–40 ms on recent GPUs.</li>
        <li><strong>Capacity sets the GPU count.</strong> A 405B model in BF16 is 810 GB: at least 11 H100s or 3 Blackwell Ultras just to hold the weights, before any KV cache.</li>
        <li><strong>Memory is a big share of power and cost.</strong> Roughly 100 W of an H100&apos;s 700 W goes to moving bytes at full bandwidth, and HBM is one of the most expensive parts on the bill of materials.</li>
        <li><strong>Packaging sets the ceiling.</strong> Interposer size limits how many stacks fit, which is why the largest chips now span more than one compute die, the subject of the next chapter.</li>
      </ul>

      <Quiz
        q="A vendor moves from 8-high to 12-high stacks of the same HBM3E dies, with the same number of stacks and the same pin speed. What happens?"
        choices={["Bandwidth rises by 50%", "Capacity rises by 50%, bandwidth stays the same", "Both rise by 50%", "Neither changes; only the base die matters"]}
        answer={1}
        explain="Each stack still has 1,024 data wires at the same speed, so bandwidth is unchanged. Each extra die adds 24 Gb (3 GB), so 12 dies hold 36 GB instead of 24 GB. That is why the sweep time grows: there is more to read through the same pipe."
      />
      <Quiz
        q="Why can't you get HBM's 1,024 wires per stack by putting the memory on an ordinary circuit board instead of an interposer?"
        choices={[
          "DRAM dies cannot run at 5 Gb/s off silicon",
          "Board wiring is roughly a hundred times coarser, so thousands of wires don't fit in the space, and the long traces would cost far more energy per bit",
          "Boards cannot carry digital signals faster than 1 Gb/s",
          "JEDEC forbids it",
        ]}
        answer={1}
        explain="It is a geometry and energy problem. A board's traces are about 100 µm wide; an interposer's about 1 µm. Only silicon wiring can squeeze thousands of connections into the few millimetres between die and stack, and short wires are also what keep HBM at a few pJ per bit."
      />
      <Quiz
        q="An accelerator has 8 HBM4 stacks of 48 GB at 8 Gb/s. Roughly what is its batch-1 decode floor for a model that fills its memory?"
        choices={["About 3 ms", "About 24 ms", "About 240 ms", "About 2.4 ms"]}
        answer={1}
        explain="Per stack: 2,048 × 8 / 8 = 2,048 GB/s ≈ 2 TB/s, so 8 stacks give about 16.4 TB/s. Capacity is 8 × 48 = 384 GB. Sweep time = 384 / 16.4 ≈ 23 ms. Doubling the width doubled bandwidth, but taller stacks doubled capacity too."
      />

      <Recap items={[
        <>HBM gets bandwidth from width: 1,024 wires per stack (2,048 in HBM4), possible only because the stack sits millimetres from the GPU on a silicon interposer.</>,
        <>A stack is thinned DRAM dies joined by through-silicon vias and microbumps on top of a logic base die; more dies add capacity, not bandwidth.</>,
        <>Per-stack bandwidth = width × pin rate / 8; capacity = dies × die size / 8. H100: 5 × 16 GB at 3.35 TB/s; B200: 8 stacks at about 8 TB/s.</>,
        <>Capacity ÷ bandwidth (the sweep time, about 20–40 ms) has stayed roughly flat across generations, so newer HBM alone does not make full-memory decode faster.</>,
        <>Stacking is expensive: yields multiply across layers, heat is trapped, interposer area is limited, and supply has been tight.</>,
        <>Finer bonding (microbumps → hybrid bonding) multiplies the connections per mm², enabling SRAM-on-logic and logic-on-logic stacks.</>,
      ]} />
      <p>
        Next: <em>Chiplets and networks-on-chip</em>, because the compute die in the middle of all those towers has also grown too large to make in one piece.
      </p>

      <Figure title="Memory size decides how many GPUs you need" caption="Pick a model and a GPU. The green level is the weights alone."><HowManyGpus /></Figure>
    </>
  );
}
