"use client";
import { useMemo, useState } from "react";
import { motion } from "motion/react";
import {
  Callout, Figure, Slider, Stepper, Svg, Label, DataTable, Tex, Term, Analogy, Picture, Recap, Quiz, Stats, Choice, Bars,
  palette, type Tone,
} from "@/components/kit";
import { ReticleWall, SamePattern } from "@/components/figures/hardware";
import { Picture3D } from "@/components/kit/picture3d";

/* =============================================================================
 * Shared yield maths. Poisson model: Y = exp(-A * D0), A in cm^2.
 * ========================================================================== */
const yieldOf = (areaMm2: number, d0: number) => Math.exp(-(areaMm2 / 100) * d0);

/** Deterministic pseudo-random numbers (LCG) so server and browser agree. */
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(1664525, s) + 1013904223) >>> 0; return s / 4294967296; };
}

/* =============================================================================
 * Figure 1: a 300 mm wafer, tiled with big dies or quarter-size chiplets, with random defects.
 * ========================================================================== */
function Wafer() {
  const [mode, setMode] = useState<"big" | "small">("big");
  const [d0, setD0] = useState(0.1);
  const R = 150, EDGE = 3; // mm
  const S = 0.88; // px per mm
  const cx = 160, cy = 160;
  const side = mode === "big" ? Math.sqrt(814) : Math.sqrt(814 / 4);
  const { dies, defects } = useMemo(() => {
    const rnd = lcg(42);
    const nDef = Math.round(Math.PI * 15 * 15 * d0); // wafer area in cm^2 × D0
    const defects: [number, number][] = [];
    while (defects.length < nDef) {
      const x = (rnd() * 2 - 1) * R, y = (rnd() * 2 - 1) * R;
      if (x * x + y * y < (R - EDGE) ** 2) defects.push([x, y]);
    }
    const dies: { x: number; y: number; bad: boolean }[] = [];
    const n = Math.ceil(R / side) + 1;
    for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
      const x0 = i * side, y0 = j * side, x1 = x0 + side, y1 = y0 + side;
      const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
      if (corners.every(([x, y]) => x * x + y * y <= (R - EDGE) ** 2)) {
        const bad = defects.some(([dx, dy]) => dx >= x0 && dx < x1 && dy >= y0 && dy < y1);
        dies.push({ x: x0, y: y0, bad });
      }
    }
    return { dies, defects };
  }, [side, d0]);
  const good = dies.filter((d) => !d.bad).length;
  const sets = mode === "big" ? good : Math.floor(good / 4);
  return (
    <div>
      <Choice label="Cut the wafer into" value={mode} onChange={setMode}
        options={[{ value: "big", label: "814 mm² dies (one per GPU)" }, { value: "small", label: "≈ 204 mm² chiplets (four per GPU)" }]} />
      <Svg w={620} h={330} label="A 300 mm wafer tiled with dies; dies hit by a random defect are marked">
        <circle cx={cx} cy={cy} r={R * S} fill={palette.sunken} stroke={palette.line} strokeWidth={1.5} />
        {dies.map((d, i) => (
          <motion.rect key={`${mode}-${i}`} x={+(cx + d.x * S + 0.6).toFixed(1)} y={+(cy + d.y * S + 0.6).toFixed(1)}
            width={+(side * S - 1.2).toFixed(1)} height={+(side * S - 1.2).toFixed(1)} rx={1.5}
            initial={false} animate={{ fillOpacity: d.bad ? 0.55 : 0.3 }}
            fill={d.bad ? palette.clay : palette.sage} stroke={d.bad ? palette.clay : palette.sage} strokeWidth={0.8} />
        ))}
        {defects.map(([x, y], i) => <circle key={i} cx={+(cx + x * S).toFixed(1)} cy={+(cy + y * S).toFixed(1)} r={2.2} fill={palette.ink} />)}
        <Label x={cx} y={cy + R * S + 18} size={11}>300 mm wafer (seen from above)</Label>
        {/* legend */}
        <rect x={350} y={60} width={16} height={16} rx={2} fill={palette.sage} fillOpacity={0.3} stroke={palette.sage} />
        <Label x={374} y={73} anchor="start" size={12} tone="ink">good die</Label>
        <rect x={350} y={88} width={16} height={16} rx={2} fill={palette.clay} fillOpacity={0.55} stroke={palette.clay} />
        <Label x={374} y={101} anchor="start" size={12} tone="ink">die hit by a defect</Label>
        <circle cx={358} cy={124} r={3} fill={palette.ink} />
        <Label x={374} y={128} anchor="start" size={12} tone="ink">defect (dust, flaw)</Label>
        <Label x={350} y={170} anchor="start" size={12} tone="ink" bold>{mode === "big" ? "Each die is a whole GPU." : "Any four good chiplets"}</Label>
        <Label x={350} y={188} anchor="start" size={12} tone="ink" bold>{mode === "big" ? "One defect kills it." : "make one GPU."}</Label>
        <Label x={350} y={214} anchor="start" size={11}>Same defects in both views:</Label>
        <Label x={350} y={230} anchor="start" size={11}>only the cutting changes.</Label>
      </Svg>
      <div className="mt-2 space-y-2">
        <Slider label="Defect density" value={d0} min={0.03} max={0.3} step={0.01} onChange={setD0} format={(v) => `${v.toFixed(2)} /cm²`} />
      </div>
      <Stats items={[
        ["Whole dies on wafer", `${dies.length}`],
        ["Good dies", `${good} (${((good / dies.length) * 100).toFixed(0)}%)`],
        ["GPUs' worth of good silicon", `${sets}`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">Defect positions are pseudo-random and the defect density is illustrative (real values are not published). Square dies, 3 mm edge exclusion.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 2: yield curve, and the cost of a GPU's worth of good silicon.
 * ========================================================================== */
function YieldCost() {
  const [area, setArea] = useState(800);
  const [d0, setD0] = useState(0.1);
  const [pieces, setPieces] = useState(4);
  const [overhead, setOverhead] = useState(15);
  const yMono = yieldOf(area, d0), yChip = yieldOf(area / pieces, d0);
  // cost per good GPU's worth of silicon ∝ area / yield (wafer-edge losses ignored)
  const costMono = area / yMono;
  const costChip = (area * (1 + overhead / 100)) / yChip;
  const W = 620, H = 210, L = 50, B = 34, T = 14, RIGHT = 600;
  const X = (a: number) => L + ((a - 50) / 850) * (RIGHT - L);
  const Y = (v: number) => T + (1 - v) * (H - T - B);
  const pts = Array.from({ length: 35 }).map((_, i) => 50 + i * 25).map((a) => `${X(a).toFixed(1)},${Y(yieldOf(a, d0)).toFixed(1)}`).join(" ");
  return (
    <div>
      <Svg w={W} h={H + 12} label="Yield falls exponentially as die area grows; dots mark a whole die and one chiplet">
        {[0, 0.25, 0.5, 0.75, 1].map((v) => (
          <g key={v}><line x1={L} x2={RIGHT} y1={Y(v)} y2={Y(v)} stroke={palette.line} strokeOpacity={0.35} /><Label x={L - 6} y={Y(v) + 4} anchor="end" size={11}>{(v * 100).toFixed(0)}%</Label></g>
        ))}
        {[100, 300, 500, 700, 900].map((a) => <Label key={a} x={X(a)} y={H - 14} size={11}>{a}</Label>)}
        <Label x={(L + RIGHT) / 2} y={H + 6} size={12}>die area (mm²) · vertical: share of dies with no defect</Label>
        <line x1={X(858)} x2={X(858)} y1={T} y2={H - B} stroke={palette.plum} strokeDasharray="4 3" />
        <Label x={X(858) - 4} y={T + 12} anchor="end" size={11} tone="plum">reticle limit 858</Label>
        <polyline points={pts} fill="none" stroke={palette.ink} strokeWidth={2} />
        <motion.circle initial={false} animate={{ cx: X(area), cy: Y(yMono) }} r={7} fill={palette.clay} />
        <motion.circle initial={false} animate={{ cx: X(area / pieces), cy: Y(yChip) }} r={7} fill={palette.sage} />
        <motion.g initial={false} animate={{ x: X(area), y: Y(yMono) }}><Label x={0} y={-12} size={11} tone="clay" bold>whole die</Label></motion.g>
        <motion.g initial={false} animate={{ x: X(area / pieces), y: Y(yChip) }}><Label x={0} y={18} size={11} tone="sage" bold>one chiplet</Label></motion.g>
      </Svg>
      <div className="mt-3 space-y-2">
        <Slider label="Total compute silicon" value={area} min={200} max={850} step={10} onChange={setArea} format={(v) => `${v} mm²`} />
        <Slider label="Split into" value={pieces} min={2} max={8} onChange={setPieces} format={(v) => `${v} chiplets`} />
        <Slider label="Defect density" value={d0} min={0.03} max={0.3} step={0.01} onChange={setD0} format={(v) => `${v.toFixed(2)} /cm²`} />
        <Slider label="Extra area for die-to-die links" value={overhead} min={0} max={40} onChange={setOverhead} format={(v) => `+${v}%`} />
      </div>
      <Stats items={[
        ["Whole-die yield", `${(yMono * 100).toFixed(0)}%`],
        ["Chiplet yield", `${(yChip * 100).toFixed(0)}%`],
        ["Silicon cost, chiplets vs whole", `${((costChip / costMono) * 100).toFixed(0)}%`],
      ]} />
      <p className="mt-2 font-sans text-xs text-muted">Cost counts wafer area per good GPU only (area ÷ yield). Packaging, testing and assembly yield are left out, and they eat part of the saving.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 3: four ways to join dies (side views).
 * ========================================================================== */
type Pk = "organic" | "interposer" | "bridge" | "hybrid";
const PK: Record<Pk, { label: string; stats: [string, string][]; note: string }> = {
  organic: { label: "Organic substrate", note: "Dies sit apart on the package; wires run through the substrate. Cheap, but wires are coarse and long. Example: AMD EPYC CPU chiplets.",
    stats: [["Bump pitch", "≈ 100–130 µm"], ["Reach", "up to ≈ 25 mm"], ["Energy", "≈ 0.5 pJ/bit"], ["Density", "tens–hundreds GB/s per mm"]] },
  interposer: { label: "Silicon interposer", note: "Dies sit side by side on a slab of silicon wiring (2.5D). Fine wires everywhere, but the slab is big and costly. Example: H100 + HBM on CoWoS-S.",
    stats: [["Bump pitch", "≈ 25–55 µm"], ["Reach", "≈ 2 mm"], ["Energy", "≈ 0.25–0.3 pJ/bit"], ["Density", "up to ≈ 1.3 TB/s per mm"]] },
  bridge: { label: "Silicon bridge", note: "A small sliver of silicon is embedded only under the die edges that need fine wires. Interposer-class wires without a giant slab. Examples: Intel EMIB, TSMC CoWoS-L (B200).",
    stats: [["Bump pitch", "≈ 25–55 µm"], ["Reach", "≈ 2 mm"], ["Energy", "≈ 0.25–0.3 pJ/bit"], ["Density", "up to ≈ 1.3 TB/s per mm"]] },
  hybrid: { label: "3D hybrid bonding", note: "One die is flipped face-down onto another and copper pads fuse directly. Wires are micrometres long and spread over the whole face. Examples: MI300X compute dies on I/O dies, AMD 3D V-Cache.",
    stats: [["Pad pitch", "≈ 9 µm"], ["Reach", "vertical, µm"], ["Energy", "well under 0.1 pJ/bit"], ["Density", "spread over the whole area"]] },
};

function Joins() {
  const [k, setK] = useState<Pk>("interposer");
  const die = (x: number, y: number, w: number, label: string, tone: Tone = "clay") => (
    <g>
      <rect x={x} y={y} width={w} height={44} rx={5} fill={palette[tone]} fillOpacity={0.22} stroke={palette[tone]} strokeWidth={1.5} />
      <Label x={x + w / 2} y={y + 27} size={12} tone="ink" bold>{label}</Label>
    </g>
  );
  const bumps = (x0: number, x1: number, y: number, step: number) => Array.from({ length: Math.floor((x1 - x0) / step) + 1 }).map((_, i) => (
    <circle key={i} cx={x0 + i * step} cy={y} r={Math.min(3, step / 3)} fill={palette.ink} fillOpacity={0.55} />
  ));
  return (
    <div>
      <Choice value={k} onChange={setK} options={(Object.keys(PK) as Pk[]).map((v) => ({ value: v, label: PK[v].label }))} />
      <Svg w={620} h={220} label={`Side view: two dies joined by ${PK[k].label}`}>
        <rect x={30} y={170} width={560} height={30} rx={5} fill={palette.sunken} stroke={palette.line} />
        <Label x={310} y={190} size={11}>organic package substrate</Label>
        {k === "organic" && (
          <g>
            {die(80, 110, 170, "die A")}{die(370, 110, 170, "die B")}
            {bumps(90, 240, 160, 16)}{bumps(380, 530, 160, 16)}
            <path d="M235 162 L235 178 L385 178 L385 162" fill="none" stroke={palette.ochre} strokeWidth={2.5} />
            <Label x={310} y={105} size={11} tone="ochre" bold>wires run through the substrate</Label>
          </g>
        )}
        {k === "interposer" && (
          <g>
            <rect x={60} y={136} width={500} height={26} rx={4} fill={palette.teal} fillOpacity={0.22} stroke={palette.teal} />
            <Label x={480} y={153} size={11} tone="ink">silicon interposer</Label>
            {die(100, 80, 170, "die A")}{die(330, 80, 170, "die B")}
            {bumps(108, 262, 130, 8)}{bumps(338, 492, 130, 8)}
            {Array.from({ length: 5 }).map((_, i) => <line key={i} x1={250} x2={350} y1={142 + i * 3} y2={142 + i * 3} stroke={palette.ochre} strokeWidth={1.2} />)}
            <Label x={300} y={72} size={11} tone="ochre" bold>fine wires inside the silicon slab</Label>
          </g>
        )}
        {k === "bridge" && (
          <g>
            <rect x={60} y={136} width={500} height={26} rx={4} fill={palette.sunken} stroke={palette.line} />
            <rect x={240} y={140} width={140} height={18} rx={3} fill={palette.teal} fillOpacity={0.35} stroke={palette.teal} />
            <Label x={480} y={153} size={11}>organic layer</Label>
            {die(100, 80, 170, "die A")}{die(330, 80, 170, "die B")}
            {bumps(108, 262, 130, 14)}{bumps(338, 492, 130, 14)}
            {bumps(244, 268, 130, 6)}{bumps(334, 376, 130, 6)}
            {Array.from({ length: 3 }).map((_, i) => <line key={i} x1={252} x2={368} y1={145 + i * 4} y2={145 + i * 4} stroke={palette.ochre} strokeWidth={1.2} />)}
            <Label x={310} y={72} size={11} tone="teal" bold>small silicon bridge only under the facing edges</Label>
          </g>
        )}
        {k === "hybrid" && (
          <g>
            <rect x={120} y={112} width={380} height={50} rx={5} fill={palette.plum} fillOpacity={0.2} stroke={palette.plum} strokeWidth={1.5} />
            <Label x={310} y={150} size={12} tone="ink" bold>base die (I/O, cache)</Label>
            {die(140, 62, 160, "compute die")}{die(320, 62, 160, "compute die")}
            {Array.from({ length: 40 }).map((_, i) => <line key={i} x1={146 + i * 8.3} x2={146 + i * 8.3} y1={106} y2={112} stroke={palette.ochre} strokeWidth={1.4} />)}
            <Label x={310} y={52} size={11} tone="ochre" bold>copper pads fused face to face across the whole area</Label>
          </g>
        )}
      </Svg>
      <p className="mt-1 font-sans text-sm text-soft">{PK[k].note}</p>
      <Stats items={PK[k].stats} />
      <p className="mt-2 font-sans text-xs text-muted">Organic and interposer/bridge rows use the UCIe 1.0 standard- and advanced-package targets; hybrid-bonding values are approximate.</p>
    </div>
  );
}

/* =============================================================================
 * Figure 4: power to move 10 TB/s across a die boundary at different pJ/bit.
 * ========================================================================== */
function LinkPower() {
  const watts = (pj: number) => 10e12 * 8 * pj * 1e-12;
  return (
    <Bars format={(v) => `${v.toFixed(0)} W`} items={[
      { label: "Wires within one die (roughly 0.1 pJ/bit over a few mm)", value: watts(0.1), tone: "sage" },
      { label: "Advanced-package die-to-die link (UCIe-A, ≈ 0.25 pJ/bit)", value: watts(0.25), tone: "teal" },
      { label: "Standard-package die-to-die link (UCIe-S, ≈ 0.5 pJ/bit)", value: watts(0.5), tone: "blue" },
      { label: "Off-package high-speed serial link (roughly 5 pJ/bit)", value: watts(5), tone: "clay", note: "the kind of link that leaves a package for another chip; at 10 TB/s it would eat more than half a GPU's power" },
    ]} />
  );
}

/* =============================================================================
 * Figure 5: topologies for 16 nodes.
 * ========================================================================== */
type Topo = "bus" | "ring" | "mesh" | "xbar";
function topoStats(t: Topo) {
  const N = 16;
  const pos = Array.from({ length: N }, (_, i) => [i % 4, Math.floor(i / 4)]);
  const dist = (a: number, b: number) => {
    if (t === "bus" || t === "xbar") return 1;
    if (t === "ring") { const d = Math.abs(a - b); return Math.min(d, N - d); }
    return Math.abs(pos[a][0] - pos[b][0]) + Math.abs(pos[a][1] - pos[b][1]);
  };
  let sum = 0, mx = 0;
  for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) if (a !== b) { const d = dist(a, b); sum += d; mx = Math.max(mx, d); }
  const links = { bus: "1 shared wire", ring: "16 links", mesh: "24 links", xbar: "256 crosspoints" }[t];
  const bis = { bus: "1 (shared by all)", ring: "2 links", mesh: "4 links", xbar: "8 (everyone at once)" }[t];
  return { avg: sum / (N * (N - 1)), mx, links, bis };
}

function Topologies() {
  const [t, setT] = useState<Topo>("mesh");
  const st = topoStats(t);
  const node = (x: number, y: number, i: number) => (
    <g key={i}>
      <rect x={x - 13} y={y - 13} width={26} height={26} rx={6} fill={palette.card} stroke={palette.clay} strokeWidth={1.5} />
      <text x={x} y={y + 4} textAnchor="middle" fontSize={11} fill={palette.ink}>{i}</text>
    </g>
  );
  return (
    <div>
      <Choice label="Connect 16 tiles with a" value={t} onChange={setT}
        options={[{ value: "bus", label: "Bus" }, { value: "ring", label: "Ring" }, { value: "mesh", label: "2D mesh" }, { value: "xbar", label: "Crossbar" }]} />
      <Svg w={620} h={280} label={`Sixteen tiles connected by a ${t}`}>
        {t === "bus" && (
          <g>
            <line x1={40} x2={580} y1={150} y2={150} stroke={palette.ochre} strokeWidth={5} strokeOpacity={0.7} />
            <Label x={310} y={176} size={11} tone="ochre" bold>one shared wire: only one tile can talk at a time</Label>
            {Array.from({ length: 16 }).map((_, i) => {
              const x = 50 + i * 34, y = i % 2 ? 210 : 90;
              return <g key={i}><line x1={x} x2={x} y1={y} y2={150} stroke={palette.line} strokeWidth={1.5} />{node(x, y, i)}</g>;
            })}
          </g>
        )}
        {t === "ring" && (
          <g>
            <circle cx={310} cy={140} r={110} fill="none" stroke={palette.ochre} strokeWidth={2.5} strokeOpacity={0.7} />
            {Array.from({ length: 16 }).map((_, i) => {
              const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
              return node(+(310 + 110 * Math.cos(a)).toFixed(1), +(140 + 110 * Math.sin(a)).toFixed(1), i);
            })}
            <Label x={310} y={144} size={11} tone="ochre" bold>each tile talks to two neighbours</Label>
          </g>
        )}
        {t === "mesh" && (
          <g>
            {Array.from({ length: 16 }).map((_, i) => {
              const c = i % 4, r = Math.floor(i / 4), x = 220 + c * 60, y = 50 + r * 60;
              return (
                <g key={`l${i}`}>
                  {c < 3 && <line x1={x} x2={x + 60} y1={y} y2={y} stroke={palette.ochre} strokeWidth={2.5} strokeOpacity={0.7} />}
                  {r < 3 && <line x1={x} x2={x} y1={y} y2={y + 60} stroke={palette.ochre} strokeWidth={2.5} strokeOpacity={0.7} />}
                </g>
              );
            })}
            {Array.from({ length: 16 }).map((_, i) => node(220 + (i % 4) * 60, 50 + Math.floor(i / 4) * 60, i))}
            <Label x={310} y={262} size={11} tone="ochre" bold>each tile links to up to four neighbours</Label>
          </g>
        )}
        {t === "xbar" && (
          <g>
            {Array.from({ length: 16 }).map((_, i) => (
              <g key={i}>
                <line x1={150} x2={470} y1={40 + i * 13} y2={40 + i * 13} stroke={palette.ochre} strokeWidth={1} strokeOpacity={0.6} />
                <line x1={160 + i * 19.5} x2={160 + i * 19.5} y1={30} y2={240} stroke={palette.ochre} strokeWidth={1} strokeOpacity={0.6} />
              </g>
            ))}
            <Label x={140} y={140} anchor="end" size={11}>16 inputs</Label>
            <Label x={310} y={258} size={11}>16 outputs · a switch at every crossing (256 in all)</Label>
          </g>
        )}
      </Svg>
      <Stats items={[["Wiring", st.links], ["Farthest trip", `${st.mx} hop${st.mx > 1 ? "s" : ""}`], ["Average trip", `${st.avg.toFixed(2)} hops`], ["Links across the middle", st.bis]]} />
    </div>
  );
}

/* =============================================================================
 * Figure 6: XY routing on a 4x4 mesh (step-through).
 * ========================================================================== */
function MeshRoute() {
  const N = 4, gap = 90, ox = 130, oy = 40;
  const path: [number, number][] = [[0, 0], [1, 0], [2, 0], [3, 0], [3, 1], [3, 2]];
  const steps = [
    { title: "Inject", text: <>A core in the top-left tile needs data from the cache slice in the tile at column 3, row 2. It wraps the request in a <strong>packet</strong> with that address and hands it to its tile&apos;s router.</> },
    { title: "Travel along the row (X first)", text: <>Every router uses the same simple rule, <strong>dimension-ordered routing</strong>: move along X until the column matches, then along Y. No router needs a map of the chip, only a comparison of two numbers.</> },
    { title: "Turn once, travel down the column", text: <>At column 3 the packet turns and moves down. Because every packet turns from X to Y and never from Y back to X, packets can never wait on each other in a circle, so the network cannot deadlock.</> },
    { title: "Deliver: 5 hops", text: <>The packet arrives after 5 hops, the Manhattan distance |3 − 0| + |2 − 0|. Each hop costs a few clock cycles, so far tiles are slower to reach than near ones, and a link that many packets share becomes a queue.</> },
  ];
  const upto = [0, 3, 5, 5];
  return (
    <Stepper steps={steps} render={(s) => {
      const k = upto[s];
      const p = path[k];
      return (
        <Svg w={620} h={350} label="A packet crossing a 4 by 4 mesh network-on-chip using XY routing">
          {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => (
            <g key={`${r}${c}`}>
              {c < N - 1 && <line x1={ox + c * gap} y1={oy + r * gap} x2={ox + (c + 1) * gap} y2={oy + r * gap} stroke={palette.line} strokeWidth={2} />}
              {r < N - 1 && <line x1={ox + c * gap} y1={oy + r * gap} x2={ox + c * gap} y2={oy + (r + 1) * gap} stroke={palette.line} strokeWidth={2} />}
            </g>
          )))}
          {path.slice(0, k + 1).map((q, i) => i > 0 && (
            <line key={i} x1={ox + path[i - 1][0] * gap} y1={oy + path[i - 1][1] * gap} x2={ox + q[0] * gap} y2={oy + q[1] * gap} stroke={palette.clay} strokeWidth={4} />
          ))}
          {Array.from({ length: N }).flatMap((_, r) => Array.from({ length: N }).map((_, c) => {
            const src = r === 0 && c === 0, dst = r === 2 && c === 3;
            return (
              <g key={`n${r}${c}`}>
                <rect x={ox + c * gap - 22} y={oy + r * gap - 22} width={44} height={44} rx={8}
                  fill={src ? palette.clay : dst ? palette.sage : palette.card} fillOpacity={src || dst ? 0.3 : 1}
                  stroke={src ? palette.clay : dst ? palette.sage : palette.line} strokeWidth={1.5} />
                <text x={ox + c * gap} y={oy + r * gap + 4} textAnchor="middle" fontSize={11} fill={palette.muted}>{c},{r}</text>
              </g>
            );
          }))}
          <motion.circle initial={false} animate={{ cx: ox + p[0] * gap + 24, cy: oy + p[1] * gap - 24 }} transition={{ duration: 0.6 }} r={8} fill={palette.clay} stroke={palette.card} strokeWidth={2} />
          <Label x={ox} y={oy - 28} size={11} tone="clay" bold>source</Label>
          <Label x={ox + 3 * gap} y={oy + 2 * gap + 40} size={11} tone="sage" bold>destination</Label>
          <Label x={30} y={oy + 4} anchor="start" size={11}>tile =</Label>
          <Label x={30} y={oy + 18} anchor="start" size={11}>core +</Label>
          <Label x={30} y={oy + 32} anchor="start" size={11}>cache slice</Label>
          <Label x={30} y={oy + 46} anchor="start" size={11}>+ router</Label>
          <Label x={560} y={oy + 4} size={12} tone="ink" bold>hops</Label>
          <Label x={560} y={oy + 30} size={22} tone="clay" bold>{k}</Label>
        </Svg>
      );
    }} />
  );
}

/* ============================================================================= */
export default function Chapter() {
  return (
    <>
      <p>
        The last chapter put towers of memory around a compute die. Now look at the compute die itself. NVIDIA&apos;s B200 is sold as one GPU, and software sees one GPU. Under the lid, though, it is two separate pieces of silicon pushed against each other and
        joined by a link that carries 10 TB/s. AMD&apos;s MI300X, which you met in <em>AMD Instinct and ROCm</em>, goes further: twelve pieces of silicon, eight of them stacked on top of the other four. Why would anyone
        build a processor out of parts, when one piece would avoid every cable between them?
      </p>
      <p>
        This chapter answers that question in two halves. First, why big chips are split into <strong>chiplets</strong>: a limit on how large a die can be made,
        and the way defects make large dies expensive. Then how the pieces are joined back together, and how data finds its way around the inside of a chip on a
        <strong> network-on-chip</strong>. By the end you will be able to estimate the yield of a die, compare ways of joining dies, and see why the place a piece of
        data lives on a chip changes how fast you can reach it.
      </p>

      <h2>A die can only be so big: the reticle wall</h2>
      <p>
        Chips are printed by <Term tip="Lithography: projecting a circuit pattern through a mask onto a light-sensitive coating on the wafer, then etching it in.">lithography</Term>: light shines
        through a patterned mask onto a silicon wafer, one rectangle at a time, and the machine steps across the wafer printing the same rectangle again and again. The
        largest rectangle the optics can print sharply is called the <strong>reticle field</strong>: 26 × 33 mm, or 858 mm². No single die can be bigger than that.
      </p>

      <Figure title="The H100 already fills the frame" caption="Drawn to scale."><ReticleWall /></Figure>
      <p>
        AI chips hit this wall first. The H100 die is 814 mm², 95% of the field. For years each GPU generation got faster partly by getting bigger, and that road
        has ended. To keep adding transistors, you have to use more than one die.
      </p>

      <h2>Why big dies are expensive: yield</h2>
      <p>
        Even below the wall, big dies are costly. A 300 mm wafer carries a sprinkling of tiny flaws: a speck of dust, a crystal defect, a bad patch of etching. Any die
        that a flaw lands on is usually dead. If flaws are scattered at random with an average of <Tex>{"D_0"}</Tex> per square centimetre, the chance that a die of
        area <Tex>{"A"}</Tex> catches none of them is the <strong>yield</strong>:
      </p>
      <Tex block>{"Y = e^{-A\\,D_0}"}</Tex>
      <p>
        (This is the simplest standard model, called the Poisson model; real fabs use variants with the same shape.) The important part is that the area sits in the
        exponent, so yield falls off a cliff as dies grow. Look at the wafer below: the same defects land in the same places, and only the way you cut changes.
      </p>
      <Figure title="One speck kills one die" caption="Switch between big dies and quarter-size chiplets. The black dots do not move. Notice that one dot kills a whole 814 mm² GPU, but only a quarter of a GPU's worth of chiplets. Then raise the defect density and watch the big-die yield collapse much faster.">
        <Wafer />
      </Figure>
      <Picture3D scene="defects" title="The same dust ruins fewer small chips" caption="The specks are in the same places on both wafers. Count the dark chips on each side." />
      <h3>A worked example</h3>
      <p>
        Take <Tex>{"D_0 = 0.1"}</Tex> defects per cm², a plausible value for a mature process (real numbers are trade secrets). An 814 mm² die is 8.14 cm², so
        <Tex>{"\\;Y = e^{-0.814} \\approx 44\\%"}</Tex>. A quarter-size chiplet of 204 mm² has <Tex>{"Y = e^{-0.204} \\approx 82\\%"}</Tex>.
      </p>
      <p>
        Now count. A standard estimate of how many square dies fit on a round wafer of diameter <Tex>{"d"}</Tex> is
        <Tex>{"\\;\\pi (d/2)^2/A - \\pi d/\\sqrt{2A}"}</Tex> (the second term removes partial dies at the edge). For a 300 mm wafer:
      </p>
      <DataTable
        head={["", "Big die (814 mm²)", "Chiplet (204 mm²)"]}
        rows={[
          ["Dies per wafer", "≈ 63", "≈ 300"],
          ["Yield at 0.1 /cm²", "44%", "82%"],
          ["Good dies", "≈ 28", "≈ 245"],
          ["GPUs' worth of good silicon", "28", "61 (four chiplets each)"],
          ["Silicon cost per GPU, at an assumed $17,000 per wafer", "≈ $610", "≈ $280"],
        ]}
      />
      <p>
        The same wafer yields more than twice as many GPUs&apos; worth of working silicon. (The wafer price is an industry estimate for a leading-edge wafer, used only to put
        a scale on the ratio.) A second, quieter gain: chiplets are tested one by one before assembly, so you can sort them, pairing fast ones for premium products and
        selling the rest in cheaper ones.
      </p>
      <Figure title="Small dies waste less, up to a point" caption="Drag the total area towards the reticle limit and watch the red dot slide down the curve while the green chiplet dot stays high. Then raise the die-to-die overhead: past some point the extra silicon cancels the yield gain, which is why small chips stay whole.">
        <YieldCost />
      </Figure>
      <Callout kind="idea" title="Chiplets trade a yield problem for a packaging problem">
        Splitting a design into smaller dies multiplies the share of good silicon and breaks the reticle limit. The price is that the dies must be wired back
        together with links almost as fast and as cheap in energy as wires inside one die.
      </Callout>
      <p>Chiplets bring two more benefits beyond yield:</p>
      <ul>
        <li>
          <strong>Mix and match processes.</strong> Compute logic gains the most from the newest, most expensive process. Memory controllers, I/O and SRAM caches barely
          shrink, so they can be built on an older, cheaper node. MI300X does exactly this: compute dies on 5 nm, I/O and cache dies on 6 nm.
        </li>
        <li>
          <strong>Reuse.</strong> One small die design can be combined in different counts for different products. AMD&apos;s EPYC CPUs put anywhere from 2 to 12 identical
          8-core compute chiplets around one I/O die.
        </li>
      </ul>
      <Analogy title="Think of it like building with bricks instead of carving a statue">
        <p>
          Carving a huge statue from one block of marble is risky: one hidden crack anywhere and the whole block is wasted. Building the same shape from bricks, you
          throw away only the cracked bricks. But a brick wall needs mortar, and mortar is never as strong as solid stone. In chips, the mortar is the die-to-die link,
          and the rest of this chapter is about making the mortar nearly as good as the stone.
        </p>
      </Analogy>

      <h2>Joining the dies back together</h2>
      <p>
        A die-to-die link is judged by three numbers: how many bits per second it carries for each millimetre of die edge (its <em>shoreline density</em>), how many
        picojoules it spends per bit, and how much latency it adds. All three are set by how finely you can place connections, which depends on what the dies sit on.
        There are four main options, from cheapest to densest.
      </p>
      <Figure title="Four ways to join two dies" caption="Switch between the four ways of joining dies. Watch where the fine (orange) wires run, and compare the bump pitch and energy per bit underneath each picture.">
        <Joins />
      </Figure>
      <p>
        To make chiplets from different companies work together, the industry agreed on an open standard, <Term tip="Universal Chiplet Interconnect Express: an open die-to-die standard covering the electrical link and protocols, for both standard (organic) and advanced (silicon) packages.">UCIe</Term>.
        Its targets give a feel for the numbers: on a standard organic package about 0.5 pJ/bit with connections 100 to 130 µm apart; on an advanced (silicon) package about
        0.25 to 0.3 pJ/bit with connections 25 to 55 µm apart and up to about 1.3 TB/s for every millimetre of die edge; under 2 ns of added latency either way.
      </p>
      <h3>Worked example: why B200&apos;s link must be on silicon</h3>
      <p>
        B200&apos;s two dies exchange up to 10 TB/s so that each can use the other&apos;s cache and memory as if it were its own. Energy per second is bits per second times energy per bit:
      </p>
      <Tex block>{"10\\ \\tfrac{\\text{TB}}{\\text{s}} \\times 8\\ \\tfrac{\\text{bits}}{\\text{B}} \\times 0.25\\ \\tfrac{\\text{pJ}}{\\text{bit}} = 8\\times10^{13} \\times 0.25\\times10^{-12} \\approx 20\\ \\text{W}"}</Tex>
      <p>
        Twenty watts is affordable on a 1,000 W chip. The same traffic over the kind of serial link that connects separate packages, at a few pJ/bit, would cost hundreds of
        watts, and the shoreline could not fit the wires anyway.
      </p>
      <Figure title="Longer wires cost more power" caption="Each bar is the power needed to move 10 TB/s (B200's die-to-die traffic) at a given energy per bit. Notice that only silicon-class links keep it to tens of watts. Energy values are approximate.">
        <LinkPower />
      </Figure>

      <h2>Chiplets in today&apos;s AI chips</h2>
      <DataTable
        head={["Chip", "Pieces", "How they are joined", "What it buys"]}
        rows={[
          ["NVIDIA B200", "2 reticle-sized compute dies + 8 HBM3E stacks; 208 billion transistors", "Silicon bridges (CoWoS-L); 10 TB/s die-to-die (NV-HBI)", "About 2.6× the transistors of H100, past the reticle limit, still one CUDA device"],
          ["AMD MI300X", "8 compute dies (XCDs, 5 nm) on 4 I/O dies (6 nm) + 8 HBM3 stacks; 153 billion transistors", "3D stacking of compute on I/O; I/O dies side by side on a silicon interposer", "304 compute units, a 256 MB shared cache, 192 GB of HBM; cheap node for I/O"],
          ["AMD EPYC (CPU)", "Up to 12 eight-core dies + 1 I/O die", "Organic substrate", "One design scales from small to huge CPUs"],
        ]}
      />
      <p>
        Each MI300X compute die has 40 compute units, of which 38 are switched on. That is the yield idea once more, inside a die: build a few spare units, then switch
        off whichever ones a defect landed on. GPUs have always done this (the full GH100 design has 144 SMs; an H100 SXM ships with 132 enabled), and chiplets push the
        same logic one level up.
      </p>

      <h2>Inside a die: the network-on-chip</h2>
      <p>
        Now zoom into one die. An H100 has 132 SMs, an L2 cache split into many slices, and memory controllers along its edges. Any SM may need data from any cache slice.
        How do you wire hundreds of parts so that any one can reach any other?
      </p>
      <p>
        The oldest answer is a <strong>bus</strong>: one shared set of wires that everyone listens to, with one speaker at a time. That works for a handful of parts and
        collapses for hundreds. The opposite extreme, a <strong>crossbar</strong>, has a switch for every input–output pair, so everyone can talk at once, but its wiring grows
        with the square of the number of parts. Between them sit networks of small <strong>routers</strong>, where data travels in packets that hop from router to router, like
        a tiny internet on the chip. That is a <strong>network-on-chip (NoC)</strong>.
      </p>
      <Figure title="Four ways to connect 16 tiles" caption="Switch between four ways of connecting 16 tiles. Compare the wiring with the average trip and the links across the middle (how much traffic can cross from the left half to the right half at once). Notice the mesh sits between the cheap-but-jammed bus and the fast-but-huge crossbar.">
        <Topologies />
      </Figure>
      <p>
        Two numbers summarise a network. The <strong>average hop count</strong> sets typical latency. The <strong>bisection bandwidth</strong>, how much data can flow between the two
        halves of the chip at once, sets how much traffic it can carry when everyone talks. A 2D mesh of <Tex>{"k \\times k"}</Tex> tiles has an average trip of about
        <Tex>{"\\;2k/3"}</Tex> hops and <Tex>{"k"}</Tex> links across the middle. Both grow with the chip, and every link is short and between neighbours, which is why meshes
        are the default on many-core CPUs (Intel&apos;s server chips) and AI chips (Tenstorrent, and many NPUs). GPUs use their own variants, often crossbars between groups of SMs and L2 slices.
      </p>
      <p>
        How does a router choose the way? The usual rule is <strong>XY routing</strong>: go along the row (X) until you are in the right column, then along
        the column (Y). From tile (0, 0) to tile (2, 1), that is 2 hops along and 1 hop down, 3 hops in all. Because every packet turns the same way, packets
        can never end up waiting for each other in a circle.
      </p>
      <Figure title="First along the row, then down the column" caption="Step through one packet's trip. Watch it move along the row first and then down the column, and notice the hop counter: latency grows with distance.">
        <MeshRoute />
      </Figure>
      <Picture>
        <p>
          Picture a die as a city grid of identical blocks. Each block holds a few cores and a slice of cache, and at every corner stands a traffic officer (the router)
          who looks at a packet&apos;s address and waves it east, west, north or south. A chiplet package is several such cities joined by a few wide bridges; crossing a
          bridge is quick, but slower than crossing a street, and the bridges can jam.
        </p>
      </Picture>

      <h2>Near and far: distance now matters inside a chip</h2>
      <p>
        Once a chip is a network, not every byte is the same distance away. This is called <strong>non-uniform memory access</strong> (NUMA): reaching data near you is faster
        and cheaper than reaching data on the far side.
      </p>
      <ul>
        <li>
          <strong>Within a die.</strong> The H100&apos;s L2 cache is split into two halves. An SM reading data cached in the far half pays extra latency, and the hardware sometimes keeps
          copies in both halves to hide it.
        </li>
        <li>
          <strong>Across dies.</strong> On B200, each die sits next to four of the eight HBM stacks. A read of memory attached to the other die crosses the 10 TB/s link, which is fast
          but adds latency and energy. NVIDIA hides this so CUDA sees one GPU; the cost shows up only as slightly lower efficiency.
        </li>
        <li>
          <strong>Exposed to software.</strong> MI300X lets an administrator choose to present the chip as one GPU or split it into as many as eight smaller GPUs, one per compute die,
          and to split its memory so that each part uses the HBM nearest to it. Inference servers sometimes use the split mode to run several small models without
          their traffic crossing the chip.
        </li>
      </ul>
      <Callout kind="warn" title="The chip is not as uniform as the programming model">
        CUDA and ROCm present a GPU as one flat pool of cores and memory. Underneath, both a single die and a chiplet package are networks with near and far
        destinations. Most kernels never notice; the ones that move huge amounts of data across the chip (all-to-all shuffles, very large caches shared by every core)
        can lose a noticeable fraction of their speed to the trip.
      </Callout>

      <h2>What this means for inference</h2>
      <ul>
        <li><strong>More silicon per GPU.</strong> Chiplets are how accelerators keep growing past the reticle limit: B200 packs about 2.6× the transistors of H100 in one device.</li>
        <li><strong>Cheaper silicon.</strong> Small dies yield better and can be sorted, which lowers the cost of each GPU, and cost per token with it.</li>
        <li><strong>The same pattern at every scale.</strong> Split the work, then pay to connect the pieces: cores on a NoC, dies in a package, GPUs in a server (<em>NVLink, NVSwitch and MIG</em>), and racks in a datacenter (the next lesson).</li>
      </ul>

      <Quiz
        q="A design team can build a 600 mm² chip as one die or as two 300 mm² chiplets joined on a silicon bridge. Defect density is very low (0.02 per cm²). What is the strongest argument for staying with one die?"
        choices={[
          "One die cannot exceed the reticle limit",
          "At such a low defect density both options yield well (about 89% vs 94%), so the small yield gain may not pay for the die-to-die links and packaging",
          "Chiplets always yield worse than one die",
          "Silicon bridges cannot carry more than 1 TB/s",
        ]}
        answer={1}
        explain="e^(−6 × 0.02) ≈ 89% for one die; e^(−3 × 0.02) ≈ 94% for each half. The gain is small, while the split adds link area, packaging cost and some latency. Chiplets pay off when dies are big, defects are common, or the design simply will not fit in one reticle."
      />
      <Quiz
        q="In a 2D mesh with XY routing, a packet travels from tile (1, 3) to tile (4, 0). How many hops does it take, and which way does it go first?"
        choices={["3 hops, down first", "6 hops, along the row (X) first", "6 hops, along the column (Y) first", "4 hops, diagonally"]}
        answer={1}
        explain="The hop count is the Manhattan distance |4 − 1| + |0 − 3| = 6. Dimension-ordered routing always finishes the X direction before turning to Y, which rules out circular waits and therefore deadlock."
      />

      <Recap items={[
        <>A die cannot exceed the reticle field, about 26 × 33 mm (858 mm²); H100 already uses 814 mm².</>,
        <>Yield falls exponentially with area (<Tex>{"Y = e^{-AD_0}"}</Tex>), so several small dies give far more working silicon per wafer than one huge die.</>,
        <>Chiplets also let each part use the best process and be reused across products, but they need die-to-die links that are dense and cheap in energy.</>,
        <>Joining options run from organic substrates (≈ 0.5 pJ/bit) through silicon interposers and bridges (≈ 0.25 pJ/bit) to 3D hybrid bonding; B200&apos;s 10 TB/s link costs about 20 W.</>,
        <>Inside a die, a network-on-chip of routers (often a mesh with XY routing) connects cores, cache slices and memory controllers; latency grows with hop count.</>,
        <>Big chips are non-uniform: data on the far half of a die, or on another die, is slower to reach, even when software sees one device.</>,
      ]} />
      <p>
        You now know what is inside one big accelerator: towers of memory, several compute dies, and a small network joining it all. The next lesson steps
        outside the package and joins thousands of them.
      </p>

      <Figure title="Split the work, then pay to connect it" caption="Zoom out one step at a time."><SamePattern /></Figure>
      <p>Next: <em>How big models are trained</em>, because training is the job that first needed thousands of chips to act as one machine.</p>
    </>
  );
}
